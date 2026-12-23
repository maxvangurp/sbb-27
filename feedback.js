// Feedback en akkoord voor de klantpagina Spelen bij Beelen (kopie van PowerHuys, 21 dec 2026): tekst, inspreken en akkoordvinkjes.
// Klantsleutel 'sbb': moet in _config/klanten.json van de bucket staan (node scripts/klantfeedback-klant.mjs sbb), anders 400 'onbekende klant'.
// Opslag via de Edge Function klantfeedback (Aizy). Elementen: [data-item] krijgt een feedbackknop, input[data-akkoord] een akkoordvinkje.
(() => {
  const API = 'https://dswcmplccvxbyrhcicrp.supabase.co/functions/v1/klantfeedback';
  const KLANT = window.FB_KLANT || 'sbb';
  const pagina = location.pathname;
  let data = { feedback: [], akkoord: {} };

  const css = `
  .fb-knop{display:inline-flex;align-items:center;gap:8px;margin-top:10px;background:var(--g);color:var(--c);border:0;border-radius:999px;font:400 18px Londrina,IS,sans-serif;letter-spacing:.02em;padding:9px 18px 8px;cursor:pointer}
  .fb-knop:hover{background:#304A53}.fb-knop .n{background:var(--r);color:var(--g);border-radius:999px;padding:1px 8px;font-size:13px}
  .fb-zwevend{position:fixed;right:20px;bottom:20px;z-index:50;box-shadow:0 10px 30px rgba(0,0,0,.25);background:var(--goud);color:var(--g);font-size:21px;padding:13px 24px 12px}.fb-zwevend:hover{background:#f6dc93}
  .fb-lijst{margin:10px 0 0;padding:0;list-style:none;max-width:70ch}.fb-lijst li{background:#fff;border-left:4px solid var(--goud);padding:8px 12px;margin:6px 0;font-size:15px}
  .fb-lijst small{display:block;color:#5b6b6f;font-size:12px}.fb-lijst audio{display:block;margin-top:6px;height:34px;box-shadow:none}
  .fb-modal{position:fixed;inset:0;background:rgba(38,54,59,.6);display:none;align-items:center;justify-content:center;z-index:100;padding:16px}
  .fb-modal.open{display:flex}.fb-doos{background:var(--c);color:var(--g);width:min(560px,100%);border-radius:14px;padding:24px;box-shadow:0 30px 80px rgba(0,0,0,.4)}
  .fb-doos h3{margin:0 0 4px;font:400 32px/1 Londrina,IS,sans-serif}.fb-doos .over{font-size:14px;color:#5b6b6f;margin:0 0 14px}
  .fb-doos input,.fb-doos textarea{width:100%;font:16px IS,sans-serif;padding:10px 12px;border:2px solid #c9d6cf;border-radius:8px;background:#fff;color:var(--g)}
  .fb-doos textarea{min-height:130px;margin-top:10px;resize:vertical}.fb-rij{display:flex;gap:10px;align-items:center;margin-top:12px;flex-wrap:wrap}
  .fb-mic{background:var(--m);color:var(--g)}.fb-mic.aan{background:var(--r);animation:fbp 1.2s infinite}@keyframes fbp{50%{opacity:.6}}
  .fb-stuur{background:var(--g)}.fb-weg{background:transparent;color:var(--g);border:2px solid var(--g)}.fb-status{font-size:14px;color:#5b6b6f}
  .fb-wie{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 8px}.fb-wie-g{width:86px;font:600 12px IS,sans-serif;color:#5b6b6f}@media(max-width:520px){.fb-wie-g{width:100%}}.fb-wie button{font:600 14px IS,sans-serif;padding:7px 12px;border-radius:999px;border:2px solid var(--g);background:#fff;color:var(--g);cursor:pointer}
  .fb-wie button.aan{background:var(--g);color:var(--c)}.fb-wie-l{font:600 13px IS,sans-serif;color:#5b6b6f;margin:0 0 6px}
  .fb-naam[hidden]{display:none}.fb-goed{background:#fff;color:var(--g);border:2px solid var(--g);margin-left:8px}.fb-goed:hover{background:var(--m)}
  .fb-wiebox .fb-doos{width:min(440px,100%)}
  .fb-ak{display:inline-flex;align-items:center;gap:10px;cursor:pointer;font:400 19px Londrina,IS,sans-serif;letter-spacing:.02em}
  .fb-ak input{width:26px;height:26px;accent-color:#26363B;cursor:pointer}.fb-ak small{font:12px IS,sans-serif;color:#5b6b6f;letter-spacing:0;display:block}`;
  document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`);

  const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const tijd = (t) => new Date(t).toLocaleString('nl-NL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const naamOpslag = () => localStorage.getItem('sbb-naam') || '';
  // Wie geeft de feedback: alleen een naamveld (geen vooringevulde namen van contactpersonen in een klantstuk).
  const wieHtml = `<p class="fb-wie-l">Naam</p><input class="fb-naam" placeholder="Naam" autocomplete="name">`;
  function koppelWie(doos) {
    const inp = doos.querySelector('.fb-naam');
    return { vul: () => { inp.value = naamOpslag(); }, naam: () => inp.value.trim() };
  }

  // ---------- Modal ----------
  document.body.insertAdjacentHTML('beforeend', `<div class="fb-modal" role="dialog" aria-modal="true"><div class="fb-doos">
    <h3>Feedback</h3><p class="over"></p>
    ${wieHtml}
    <textarea class="fb-tekst" placeholder="Typ hier de feedback, of druk op Inspreken en praat gewoon."></textarea>
    <div class="fb-rij"><button class="fb-knop fb-mic" type="button">Inspreken</button><span class="fb-status"></span></div>
    <div class="fb-rij"><button class="fb-knop fb-stuur" type="button">Versturen</button><button class="fb-knop fb-weg" type="button">Annuleren</button></div>
  </div></div>`);
  const M = document.querySelector('.fb-modal'), tx = M.querySelector('.fb-tekst'), W = koppelWie(M), st = M.querySelector('.fb-status'), mic = M.querySelector('.fb-mic');
  let item = '', rec = null, herk = null, stukken = [], audioType = '', basisTekst = '';

  const open = (it) => { item = it; M.querySelector('.over').textContent = it ? `Over: ${it}` : 'Algemene feedback op deze pagina'; W.vul(); tx.value = ''; st.textContent = ''; stukken = []; M.classList.add('open'); tx.focus(); };
  const sluit = () => { stopOpname(); M.classList.remove('open'); };

  // Kleine keuze "wie ben je" voor akkoord, gewenst budget en Goed zo (zonder het tekstvak).
  document.body.insertAdjacentHTML('beforeend', `<div class="fb-modal fb-wiebox" role="dialog" aria-modal="true"><div class="fb-doos"><h3>Van wie komt dit?</h3><p class="over">Een naam is genoeg, dan weten we bij wie we terugkomen.</p>${wieHtml}<div class="fb-rij"><button class="fb-knop fb-stuur" type="button">Verder</button><button class="fb-knop fb-weg" type="button">Annuleren</button></div></div></div>`);
  const WB = document.querySelector('.fb-wiebox'), W2 = koppelWie(WB);
  const kiesNaam = () => naamOpslag() ? Promise.resolve(naamOpslag()) : new Promise((klaar) => {
    W2.vul(); WB.classList.add('open');
    const af = (n) => { WB.classList.remove('open'); if (n) localStorage.setItem('sbb-naam', n); klaar(n); };
    WB.querySelector('.fb-stuur').onclick = () => W2.naam() && af(W2.naam());
    WB.querySelector('.fb-weg').onclick = () => af('');
  });
  M.querySelector('.fb-weg').onclick = sluit;
  M.addEventListener('click', (e) => { if (e.target === M) sluit(); });

  // ---------- Inspreken: spraak naar tekst (waar de browser het kan) + opname als back-up ----------
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  async function startOpname() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg'].find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
      rec = new MediaRecorder(stream, audioType ? { mimeType: audioType } : undefined);
      audioType = rec.mimeType || audioType || 'audio/webm';
      stukken = [];
      rec.ondataavailable = (e) => e.data.size && stukken.push(e.data);
      rec.onstop = () => stream.getTracks().forEach((t) => t.stop());
      rec.start();
    } catch (e) { st.textContent = 'Geen toegang tot de microfoon. Typen kan altijd.'; return; }
    if (SR) {
      herk = new SR(); herk.lang = 'nl-NL'; herk.continuous = true; herk.interimResults = true;
      basisTekst = tx.value ? tx.value.trim() + ' ' : '';
      herk.onresult = (e) => { let s = ''; for (let i = 0; i < e.results.length; i++) s += e.results[i][0].transcript; tx.value = basisTekst + s; };
      herk.onend = () => { if (rec && rec.state === 'recording') try { herk.start(); } catch {} };
      try { herk.start(); } catch {}
      st.textContent = 'Luistert… de tekst verschijnt hierboven.';
    } else st.textContent = 'Neemt op… (deze browser zet spraak niet om in tekst; het spraakbericht komt wel mee).';
    mic.classList.add('aan'); mic.textContent = '■ Stop';
  }
  function stopOpname() {
    if (herk) { const h = herk; herk = null; h.onend = null; try { h.stop(); } catch {} }
    if (rec && rec.state === 'recording') rec.stop();
    mic.classList.remove('aan'); mic.textContent = 'Inspreken';
    if (stukken.length || rec) st.textContent = 'Opname klaar. Pas de tekst aan als dat nodig is en verstuur.';
  }
  mic.onclick = () => (mic.classList.contains('aan') ? stopOpname() : startOpname());

  const naarB64 = (blob) => new Promise((r) => { const f = new FileReader(); f.onload = () => r(String(f.result).split(',')[1]); f.readAsDataURL(blob); });
  M.querySelector('.fb-stuur').onclick = async () => {
    stopOpname();
    await new Promise((r) => setTimeout(r, 300));
    const tekst = tx.value.trim();
    const blob = stukken.length ? new Blob(stukken, { type: audioType }) : null;
    if (!W.naam()) { st.textContent = 'Vul eerst een naam in, dan weten we bij wie we terugkomen.'; return; }
    if (!tekst && !blob) { st.textContent = 'Typ of spreek eerst iets in.'; return; }
    localStorage.setItem('sbb-naam', W.naam());
    st.textContent = 'Versturen…';
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ klant: KLANT, soort: 'feedback', item, naam: W.naam(), tekst, audio: blob ? await naarB64(blob) : undefined, audioType, pagina }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).fout || r.status);
      st.textContent = 'Dank, ontvangen.';
      await laad();
      setTimeout(sluit, 900);
    } catch (e) { st.textContent = `Versturen lukte niet (${e.message}). Probeer het nog eens.`; }
  };

  // ---------- Knoppen en bestaande feedback per onderdeel ----------
  function teken() {
    document.querySelectorAll('[data-item]').forEach((el) => {
      const it = el.dataset.itemLive || el.dataset.item;
      let k = el.querySelector(':scope > .fb-blok');
      if (!k) { k = document.createElement('div'); k.className = 'fb-blok'; el.appendChild(k); }
      const mijn = data.feedback.filter((f) => f.item === it);
      k.innerHTML = `<button class="fb-knop" type="button" title="Feedback op ${esc(it)}">Feedback geven${mijn.length ? ` <span class="n">${mijn.length}</span>` : ''}</button><button class="fb-knop fb-goed" type="button" title="Eén klik: dit is goed zo">✓ Goed zo</button>` +
        (mijn.length ? `<ul class="fb-lijst">${mijn.map((f) => `<li>${esc(f.tekst) || '<i>Spraakbericht</i>'}<small>${esc(f.naam || 'Anoniem')} · ${tijd(f.tijd)}</small>${f.audioUrl ? `<audio controls preload="none" src="${esc(f.audioUrl)}"></audio>` : ''}</li>`).join('')}</ul>` : '');
      k.querySelector('button').onclick = () => open(it);
      k.querySelector('.fb-goed').onclick = async (e) => {
        const b = e.currentTarget, naam = await kiesNaam(); if (!naam) return;
        b.disabled = true; b.textContent = 'Bezig…';
        try {
          const r = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ klant: KLANT, soort: 'feedback', item: it, naam, tekst: 'Goed zo, akkoord op deze versie.', pagina }) });
          if (!r.ok) throw new Error(r.status);
          await laad();
        } catch { alert('Opslaan lukte niet. Probeer het nog eens.'); b.disabled = false; b.textContent = '✓ Goed zo'; }
      };
    });
    document.querySelectorAll('input[data-akkoord]').forEach((cb) => {
      const a = data.akkoord[cb.dataset.akkoord];
      cb.checked = !!(a && a.waarde);
      const info = cb.parentElement.querySelector('small');
      const klaar = cb.dataset.akkoord.startsWith('Klaar · ');
      if (info) info.textContent = a ? `${a.waarde ? (klaar ? 'Afgevinkt' : 'Akkoord') : (klaar ? 'Teruggezet' : 'Ingetrokken')} · ${a.naam || 'Anoniem'} · ${tijd(a.tijd)}` : '';
    });
    document.querySelectorAll('[data-gewenst]').forEach((el) => {
      const it = 'Gewenst budget · ' + el.dataset.gewenst;
      const l = data.feedback.filter((f) => f.item === it).sort((x, y) => new Date(x.tijd) - new Date(y.tijd)).pop();
      const info = el.querySelector('small');
      if (info) info.textContent = l ? `${l.tekst} · ${l.naam || 'Anoniem'} · ${tijd(l.tijd)}` : '';
    });
    document.dispatchEvent(new CustomEvent('fb-klaar', { detail: data }));
  }
  document.addEventListener('change', async (e) => {
    const cb = e.target.closest && e.target.closest('input[data-akkoord]');
    if (!cb) return;
    const naam = await kiesNaam();
    if (!naam) { cb.checked = !cb.checked; return; }
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ klant: KLANT, soort: 'akkoord', item: cb.dataset.akkoord, waarde: cb.checked, naam, pagina }) });
      if (!r.ok) throw new Error(r.status);
      data.akkoord = (await r.json()).akkoord; teken();
    } catch { cb.checked = !cb.checked; alert('Opslaan lukte niet. Probeer het nog eens.'); }
  });

  // Gewenst budget: opgeslagen als feedback op 'Gewenst budget · <regel>'.
  document.addEventListener('click', async (e) => {
    const k = e.target.closest && e.target.closest('.gw-stuur');
    if (!k) return;
    const el = k.closest('[data-gewenst]'), inp = el.querySelector('input');
    const bedrag = inp.value.replace(/[^0-9,.]/g, '').trim();
    if (!bedrag) { inp.focus(); return; }
    const naam = await kiesNaam();
    if (!naam) return;
    k.disabled = true; k.textContent = 'Bezig…';
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ klant: KLANT, soort: 'feedback', item: 'Gewenst budget · ' + el.dataset.gewenst, naam, tekst: `Gewenst: € ${bedrag} per dag`, pagina }) });
      if (!r.ok) throw new Error(r.status);
      inp.value = ''; await laad();
    } catch { alert('Opslaan lukte niet. Probeer het nog eens.'); }
    k.disabled = false; k.textContent = 'Doorgeven';
  });

  async function laad() {
    try { const r = await fetch(`${API}?klant=${KLANT}`); if (r.ok) data = await r.json(); } catch {}
    teken();
  }
  window.fbHerteken = teken;

  const z = document.createElement('button');
  z.className = 'fb-knop fb-zwevend'; z.type = 'button'; z.textContent = 'Feedback geven';
  // Andere naam kiezen kan altijd in het feedbackvenster; daar staat de keuze bovenaan.
  z.onclick = () => open('');
  document.body.appendChild(z);
  laad();
})();
