// Ricerca e scaffali disegnati come dorsi di libri
(function () {
  const S = window.LIB;
  const { el, quando } = window.LIBUT;
  const AREE = ['Letteratura', 'Pensiero', 'Studio e critica', 'Scienze e medicina', 'Storia e società', 'Arte e musica', 'Altro'];
  window.areaColor = (a) => { const i = AREE.indexOf(a); return dash.colors[i < 0 ? 6 : i]; };
  window.posLunga = (r) => {
    if (r.Libreria) return `${r.Stanza}, ${String(r.Libreria).replace('Libreria', 'libreria')}, scaffale ${r.Scaffale}`;
    return r.Stanza || r.Posizione || 'posizione non indicata';
  };
  const B = window.LBS = { stanza: null, evidenzia: null };
  const it = (n) => d3.format(',')(n).replace(/,/g, '.');
  const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const hash = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return ((h >>> 0) % 1000) / 1000; };
  const stanze = () => {
    const m = new Map();
    S.posizioni().forEach((p) => { const k = p.Stanza || 'Senza posto'; if (!m.has(k)) m.set(k, 0); });
    S.catalogo.forEach((r) => { const k = r.Stanza || 'Senza posto'; m.set(k, (m.get(k) || 0) + 1); });
    return Array.from(m, ([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n || String(a.k).localeCompare(String(b.k), 'it'));
  };
  window.LBS_stanze = stanze;

  // ---------- Cerca
  const input = document.getElementById('cerca-input');
  let indice = null, indiceDi = null;
  function cerca(q) {
    if (indiceDi !== S.catalogo) { indice = S.catalogo.map((r) => ({ r, t: norm(`${r.Titolo} ${r.Autore}`) })); indiceDi = S.catalogo; }
    const parole = norm(q).split(/\s+/).filter(Boolean);
    return indice.filter((x) => parole.every((p) => x.t.includes(p))).map((x) => x.r)
      .sort((a, b) => Number(!norm(a.Titolo).startsWith(norm(q))) - Number(!norm(b.Titolo).startsWith(norm(q))) || String(a.Titolo).localeCompare(String(b.Titolo), 'it'));
  }
  const domanda = () => (input ? input.value.trim() : '');
  if (input) input.addEventListener('input', () => S.disegna('risultati', 'cerca_conta', 'suggerimenti'));

  dash.draw('sottotitolo', (p) => {
    if (S.stato !== 'ok') { p.textContent = ''; return; }
    const st = stanze(), n = S.catalogo.length, scaf = S.posizioni().length;
    const fuori = S.catalogo.filter((r) => r.PrestatoA).length;
    p.textContent = `${it(n)} libri su ${scaf} scaffali in ${st.length} stanze. ` +
      (fuori === 0 ? 'In questo momento sono tutti al loro posto.' : fuori === 1 ? 'In questo momento uno è in prestito.' : `In questo momento ${fuori} sono in prestito.`);
  });

  dash.draw('cerca_conta', (p) => {
    const q = domanda();
    if (S.stato !== 'ok' || q.length < 2) { p.textContent = ''; return; }
    const n = cerca(q).length;
    p.textContent = n === 0 ? 'Nessun libro trovato. Prova con un\'altra parola del titolo o con il cognome dell\'autore.' : n === 1 ? 'Un libro trovato.' : n > 60 ? `${it(n)} libri trovati: ecco i primi 60.` : `${n} libri trovati.`;
  });

  dash.draw('risultati', (ol) => {
    ol.replaceChildren();
    const q = domanda();
    if (S.stato !== 'ok' || q.length < 2) return;
    cerca(q).slice(0, 60).forEach((r) => {
      const li = el('li', 'risultato'); const b = el('button'); b.type = 'button';
      const sp = el('span', 'r-dorso'); sp.style.background = window.areaColor(r.Area);
      const dove = el('span', 'r-dove');
      if (r.PrestatoA) { dove.append(el('b', 'r-fuori', `Ce l'ha ${r.PrestatoA}`), document.createTextNode(quando(r.PrestatoDal))); }
      else if (r.Libreria) { dove.append(el('b', '', r.Stanza), document.createTextNode(`${String(r.Libreria).replace('Libreria', 'libreria')}, scaffale ${r.Scaffale}`)); }
      else dove.append(el('b', '', r.Stanza || r.Posizione || '—'));
      b.append(sp, el('span', 'r-titolo', r.Titolo), dove, el('span', 'r-autore', r.Autore || 'autore non indicato'));
      b.addEventListener('click', () => window.LBG.apri(r.Id));
      li.append(b); ol.append(li);
    });
  });

  dash.draw('suggerimenti', (box) => {
    box.replaceChildren();
    if (S.stato !== 'ok' || domanda().length >= 2) return;
    box.append(el('h2', '', 'Oppure sfoglia una stanza'));
    const g = el('div', 'stanze-riepilogo'); g.style.marginTop = '14px';
    stanze().forEach(({ k, n }) => {
      const a = el('a', 'stanza-card'); a.href = `#scaffali/${encodeURIComponent(k)}`;
      const libri = S.catalogo.filter((r) => (r.Stanza || 'Senza posto') === k);
      const scaf = S.posizioni().filter((p) => (p.Stanza || 'Senza posto') === k).length;
      if (!n) a.classList.add('vuota');
      a.append(el('h3', '', k), el('p', '', `${n ? (n === 1 ? 'un libro' : `${it(n)} libri`) : 'Ancora vuota'}, ${scaf === 1 ? 'uno scaffale' : `${scaf} scaffali`}`));
      const md = el('div', 'mini-dorsi'); md.setAttribute('aria-hidden', 'true');
      const passo = Math.max(1, Math.ceil(libri.length / 70));
      libri.filter((_, i) => i % passo === 0).forEach((r) => { const i = el('i'); i.style.background = window.areaColor(r.Area); i.style.height = `${55 + hash(String(r.Titolo)) * 45}%`; md.append(i); });
      a.append(md); g.append(a);
    });
    box.append(g);
  });

  // ---------- Scaffali
  dash.draw('stanze_tab', (box) => {
    box.replaceChildren();
    if (S.stato !== 'ok') return;
    const st = stanze();
    if (!B.stanza || !st.some((s) => s.k === B.stanza)) B.stanza = st.length ? st[0].k : null;
    st.forEach(({ k, n }) => {
      const b = el('button', '', `${k} (${it(n)})`); b.type = 'button'; b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(k === B.stanza));
      b.addEventListener('click', () => { location.hash = `#scaffali/${encodeURIComponent(k)}`; });
      box.append(b);
    });
  });

  dash.draw('legenda_dorsi', (box) => {
    box.replaceChildren();
    const presenti = new Set(S.catalogo.map((r) => r.Area));
    AREE.filter((a) => presenti.has(a)).forEach((a) => { const s = el('span'); const i = el('i'); i.style.background = window.areaColor(a); s.append(i, document.createTextNode(a)); box.append(s); });
    const s = el('span'); s.append(el('i', 'vuoto'), document.createTextNode('In prestito')); box.append(s);
  });

  dash.draw('dorsi', (box) => {
    box.replaceChildren();
    if (S.stato !== 'ok' || !B.stanza) return;
    const libri = S.catalogo.filter((r) => (r.Stanza || 'Senza posto') === B.stanza);
    const pagMedia = d3.mean(S.catalogo, (r) => (+r.Pagine > 0 ? +r.Pagine : undefined)) || 300;
    const tip = el('div', 'dorso-tip'); tip.hidden = true;
    const posti = S.posizioni().filter((p) => (p.Stanza || 'Senza posto') === B.stanza);
    const perPos = d3.group(libri, (r) => String(r.Posizione));
    const librerie = d3.groups(posti, (p) => p.Libreria || '').sort((a, b) => String(a[0]).localeCompare(String(b[0]), 'it'));
    let trovato = null;
    librerie.forEach(([lib, lp]) => {
      const blocco = el('div', 'mobile-libreria');
      if (lib) blocco.append(el('h2', '', lib));
      lp.slice().sort((a, b) => (+a.Scaffale || 0) - (+b.Scaffale || 0)).map((p) => [p.Scaffale, perPos.get(p.Posizione) || [], p]).forEach(([sc, sr, posto]) => {
        if (!sr.length) {
          const rip = el('div', 'ripiano');
          const nome = el('div', 'ripiano-nome'); const t = el('span'); t.append(el('b', '', sc ? `Scaffale ${sc}` : 'Senza scaffale'), document.createTextNode(', vuoto')); nome.append(t);
          const v = el('div', 'ripiano-vuoto'); v.append(el('span', '', 'Nessun libro, per ora.'));
          const x = el('button', 'link', 'Elimina questo scaffale'); x.type = 'button';
          x.addEventListener('click', () => window.LBG.eliminaScaffale(posto.Posizione));
          v.append(x); rip.append(nome, v); blocco.append(rip);
          return;
        }
        const rip = el('div', 'ripiano');
        const nome = el('div', 'ripiano-nome');
        const fuori = sr.filter((r) => r.PrestatoA).length;
        const t = el('span'); t.append(el('b', '', sc ? `Scaffale ${sc}` : 'Senza scaffale'), document.createTextNode(`, ${it(sr.length)} libri`));
        nome.append(t, el('span', '', fuori ? `${fuori} in prestito` : ''));
        const fila = el('div', 'dorsi');
        fila.setAttribute('aria-label', `${lib} scaffale ${sc}: ${sr.length} libri`);
        sr.slice().sort((a, b) => String(a.Autore || '~').localeCompare(String(b.Autore || '~'), 'it')).forEach((r) => {
          const d = el('div', 'dorso' + (r.PrestatoA ? ' fuori' : ''));
          const pag = +r.Pagine > 0 ? +r.Pagine : pagMedia;
          d.style.flexGrow = String(Math.max(0.45, Math.min(3, Math.sqrt(pag / 300))));
          d.style.height = `${62 + hash(String(r.Titolo)) * 38}%`;
          d.style.background = window.areaColor(r.Area);
          if (B.evidenzia === r.Id) { d.classList.add('trovato', 'attivo'); trovato = d; }
          d.addEventListener('pointerenter', () => {
            tip.replaceChildren(el('b', '', r.Titolo), document.createTextNode(r.Autore || ''), ...(r.PrestatoA ? [el('div', 'r-fuori', `Ce l'ha ${r.PrestatoA}`)] : []));
            tip.hidden = false;
            const bb = box.getBoundingClientRect(), db = d.getBoundingClientRect();
            const x = Math.min(bb.width - tip.offsetWidth - 4, Math.max(4, db.left - bb.left - tip.offsetWidth / 2 + db.width / 2));
            tip.style.left = `${x}px`; tip.style.top = `${db.top - bb.top - tip.offsetHeight - 14}px`;
          });
          d.addEventListener('pointerleave', () => { tip.hidden = true; });
          d.addEventListener('click', () => { tip.hidden = true; window.LBG.apri(r.Id); });
          fila.append(d);
        });
        rip.append(nome, fila); blocco.append(rip);
      });
      box.append(blocco);
    });
    box.append(tip);
    if (trovato) {
      const t = trovato; B.evidenzia = null;
      requestAnimationFrame(() => t.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
      setTimeout(() => t.classList.remove('attivo'), 2500);
    }
  });
})();

// ---------- Nuove stanze e scaffali
(function () {
  const S = window.LIB;
  const NUOVA = '__nuova__';
  const $ = (id) => document.getElementById(id);
  const opt = (text, value) => { const o = document.createElement('option'); o.textContent = text; o.value = value; return o; };
  const LETTERE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const pulisci = (t) => { const s = String(t || '').replace(/[·,]/g, ' ').replace(/\s+/g, ' ').trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; };
  function scelta() {
    const sel = $('scaf-stanza');
    const nuova = sel && sel.value === NUOVA;
    let stanza = nuova ? pulisci(($('scaf-stanza-nuova') || {}).value) : (sel ? sel.value : '');
    const esistente = window.LBS_stanze().find((x) => String(x.k).toLowerCase() === stanza.toLowerCase());
    if (esistente) stanza = esistente.k;
    const posti = S.posizioni().filter((p) => p.Stanza === stanza);
    const libVal = ($('scaf-libreria') || {}).value || 'nuova';
    const usate = posti.map((p) => String(p.Libreria).replace('Libreria ', '')).filter((x) => /^[A-Z]$/.test(x));
    const lettera = libVal === 'nuova' ? LETTERE.find((c) => !usate.includes(c)) : libVal.replace('Libreria ', '');
    const max = posti.filter((p) => p.Libreria === `Libreria ${lettera}`).reduce((m, p) => Math.max(m, +p.Scaffale || 0), 0);
    const quanti = Math.max(1, Math.min(20, parseInt(($('scaf-quanti') || {}).value, 10) || 1));
    return { stanza, nuova, libVal, lettera, max, quanti, posti };
  }
  dash.draw('scaf_stanze', (sel) => {
    const keep = sel.value;
    sel.replaceChildren(...window.LBS_stanze().map((x) => opt(x.k, x.k)), opt('Una stanza nuova…', NUOVA));
    sel.value = [...sel.options].some((o) => o.value === keep) ? keep : (window.LBS.stanza || sel.options[0].value);
    const w = $('scaf-stanza-nuova-wrap'); if (w) w.hidden = sel.value !== NUOVA;
  });
  dash.draw('scaf_librerie', (sel) => {
    const keep = sel.value;
    const c = scelta();
    const libs = d3.rollups(c.posti.filter((p) => p.Libreria), (v) => v.length, (p) => p.Libreria).sort((a, b) => String(a[0]).localeCompare(String(b[0]), 'it'));
    const usate = libs.map(([l]) => String(l).replace('Libreria ', ''));
    const prossima = LETTERE.find((x) => !usate.includes(x));
    sel.replaceChildren(
      ...libs.map(([l, n]) => opt(`${l}, che ha ${n === 1 ? 'uno scaffale' : `${n} scaffali`}`, l)),
      opt(c.posti.length ? `Nuova libreria (${prossima})` : `Libreria ${prossima}`, 'nuova'),
    );
    sel.value = [...sel.options].some((o) => o.value === keep) ? keep : 'nuova';
  });
  dash.draw('scaf_anteprima', (p) => {
    p.replaceChildren();
    const c = scelta();
    if (!c.stanza) { p.textContent = 'Scrivi il nome della stanza.'; return; }
    const nomi = Array.from({ length: c.quanti }, (_, i) => `${c.lettera}${c.max + i + 1}`);
    p.append(document.createTextNode(c.quanti === 1 ? 'Verrà creato lo scaffale ' : 'Verranno creati gli scaffali '), el('b', '', `${c.stanza} · ${nomi.join(', ')}`), document.createTextNode('.'));
  });
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  const ridisegna = () => S.disegna('scaf_librerie', 'scaf_anteprima');
  const st = $('scaf-stanza');
  if (st) st.addEventListener('change', () => { const w = $('scaf-stanza-nuova-wrap'); if (w) w.hidden = st.value !== NUOVA; if (st.value === NUOVA) $('scaf-stanza-nuova').focus(); ridisegna(); });
  ['scaf-stanza-nuova', 'scaf-quanti'].forEach((id) => { const x = $(id); if (x) x.addEventListener('input', ridisegna); });
  const lib = $('scaf-libreria'); if (lib) lib.addEventListener('change', () => S.disegna('scaf_anteprima'));
  const det = $('nuovo-scaffale'); if (det) det.addEventListener('toggle', () => { if (det.open) S.disegna('scaf_stanze', 'scaf_librerie', 'scaf_anteprima'); });
  const form = $('scaf-form');
  if (form) form.addEventListener('submit', (e) => {
    e.preventDefault();
    const c = scelta();
    if (!c.stanza) { window.LBG.mostra('scaf', 'missing'); return; }
    window.LBG.salva('scaf', 'crea_scaffali', { stanza: c.stanza, libreria: c.libVal, quanti: c.quanti }, () => {
      $('scaf-quanti').value = '1'; $('scaf-stanza-nuova').value = '';
      location.hash = `#scaffali/${encodeURIComponent(c.stanza)}`;
      setTimeout(() => { const s2 = $('scaf-stanza'); if (s2) { s2.value = c.stanza; } const w = $('scaf-stanza-nuova-wrap'); if (w) w.hidden = true; ridisegna(); }, 50);
    });
  });
})();
