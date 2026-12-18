// Scheda del libro: prestiti, rimessa a posto, spostamenti. Libri nuovi. Diario delle attività.
(function () {
  const S = window.LIB;
  const NUOVA = '__nuova__';
  const $ = (id) => document.getElementById(id);
  const fmtDate = (s) => (s ? `${String(s).slice(8, 10)}/${String(s).slice(5, 7)}/${String(s).slice(0, 4)}` : '');
  const giorni = (s) => {
    const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
    if (!y) return 0;
    const oggi = new Date(); oggi.setHours(0, 0, 0, 0);
    return Math.max(0, Math.round((oggi - new Date(y, m - 1, d)) / 86400000));
  };
  const quando = (s) => {
    const n = giorni(s);
    return n === 0 ? 'da oggi' : n === 1 ? 'da ieri' : n < 31 ? `da ${n} giorni` : `dal ${fmtDate(s)}`;
  };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  window.LIBUT = { fmtDate, giorni, quando, el };

  // ---------- Calcoli
  dash.calc('catalogo', { title: 'Catalogo', description: 'Il catalogo del Foglio Google.', inputs: ['libri'], fn: (libri) => libri });
  dash.calc('prestiti', {
    title: 'Libri in prestito', description: 'Libri presi e non ancora rimessi a posto.', inputs: ['catalogo'],
    fn: (cat) => cat.filter((r) => r.PrestatoA).sort((a, b) => d3.ascending(String(a.PrestatoDal), String(b.PrestatoDal))),
  });
  dash.calc('prestiti_n', { title: 'Fuori posto', description: 'Libri in prestito ora.', inputs: ['prestiti'], fn: (p) => p.length });
  dash.calc('lettori', {
    title: 'Chi legge di più', description: 'Prestiti registrati per persona.', inputs: ['storico'],
    fn: (st) => d3.rollups((st || []).filter((e) => e.Azione === 'prestito' && e.Persona), (v) => v.length, (e) => String(e.Persona).trim())
      .map(([Persona, Prestiti]) => ({ Persona, Prestiti })).sort((a, b) => b.Prestiti - a.Prestiti).slice(0, 10),
  });

  // ---------- Codice di famiglia e nome, ricordati su questo dispositivo
  const KEY = 'libreria-codice', PKEY = 'libreria-nome';
  const mem = { get: (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* niente */ } } };
  let codice = mem.get(KEY);
  const campiCodice = () => document.querySelectorAll('[data-codice]');
  campiCodice().forEach((c) => {
    c.value = codice;
    c.addEventListener('input', () => { codice = c.value.trim(); campiCodice().forEach((o) => { if (o !== c) o.value = c.value; }); });
    c.addEventListener('change', () => mem.set(KEY, codice));
  });
  const persona = $('lbg-persona');
  if (persona) persona.value = mem.get(PKEY);

  // ---------- Scheda
  const G = window.LBG = { sel: null, ultimoFocus: null };
  const byId = (id) => S.catalogo.find((r) => r.Id === id) || null;
  G.byId = byId;
  function show(group, which) {
    document.querySelectorAll(`[data-msg="${group}"]`).forEach((p) => { p.hidden = p.getAttribute('data-kind') !== which; });
  }
  function aggiornaScheda() {
    const r = G.sel ? byId(G.sel) : null;
    const pre = $('az-presta'), rim = $('az-rimetti');
    if (pre) pre.hidden = !r || !!r.PrestatoA;
    if (rim) rim.hidden = !r || !r.PrestatoA;
    document.querySelectorAll('[data-codice-mancante]').forEach((n) => { n.hidden = S.demo || !!codice; });
    S.disegna('scheda_info', 'scheda_dorso', 'pos_move');
  }
  G.apri = (id) => {
    G.sel = id;
    G.ultimoFocus = document.activeElement;
    show('sel', 'none');
    $('velo').hidden = false; $('scheda').hidden = false;
    document.body.style.overflow = 'hidden';
    aggiornaScheda();
    const c = $('scheda-chiudi'); if (c) c.focus();
  };
  G.chiudi = () => {
    if ($('scheda').hidden) return;
    $('velo').hidden = true; $('scheda').hidden = true;
    document.body.style.overflow = '';
    G.sel = null;
    if (G.ultimoFocus && G.ultimoFocus.focus) G.ultimoFocus.focus();
  };
  $('scheda-chiudi').addEventListener('click', G.chiudi);
  $('velo').addEventListener('click', G.chiudi);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') G.chiudi(); });
  dash.onData(() => { if (G.sel) aggiornaScheda(); });

  // ---------- Salvataggio
  const ERR = { codice: 'codice', dati: 'missing', libro: 'err', gia_prestato: 'gia', occupato: 'busy', non_vuoto: 'non_vuoto' };
  let occupato = false;
  async function salva(group, azione, dati, dopo) {
    if (occupato) return;
    if (!S.demo && !codice) {
      show(group, 'codice');
      document.querySelectorAll('[data-codice-mancante]').forEach((n) => { n.hidden = false; });
      const c = [...campiCodice()].find((x) => !x.closest('[hidden]')); if (c) c.focus();
      return;
    }
    occupato = true; show(group, 'saving');
    try {
      const j = await S.api(azione, { ...dati, codice });
      if (j && j.ok) {
        mem.set(KEY, codice);
        S.applica(j); show(group, S.demo ? 'demo' : 'ok'); if (dopo) dopo();
      } else {
        if (j && j.riga) S.applica(j);
        show(group, ERR[j && j.errore] || 'err');
      }
    } catch (e) {
      console.error(e); show(group, 'rete');
    }
    occupato = false;
  }

  $('lbg-presta').addEventListener('click', () => {
    const r = G.sel && byId(G.sel); const who = (persona ? persona.value : '').trim();
    if (!r) return;
    if (!who) { show('sel', 'missing'); if (persona) persona.focus(); return; }
    mem.set(PKEY, who);
    salva('sel', 'presta', { id: r.Id, persona: who });
  });
  $('lbg-restituisci').addEventListener('click', () => { const r = G.sel && byId(G.sel); if (r && r.PrestatoA) salva('sel', 'restituisci', { id: r.Id }); });
  G.restituisci = (id) => salva('fuori', 'restituisci', { id });
  G.salva = salva;
  G.mostra = show;
  G.eliminaScaffale = (posizione) => {
    if (!window.confirm(`Eliminare lo scaffale vuoto ${posizione}?`)) return;
    salva('elimina', 'elimina_scaffale', { posizione });
  };

  const movePos = $('lbg-move-pos'), moveNew = $('lbg-move-nuova');
  movePos.addEventListener('change', () => { moveNew.hidden = movePos.value !== NUOVA; if (!moveNew.hidden) moveNew.focus(); });
  $('lbg-sposta').addEventListener('click', () => {
    const r = G.sel && byId(G.sel);
    if (!r) return;
    let pos = movePos.value;
    if (pos === NUOVA) pos = moveNew.value.trim();
    if (!pos) { show('sel', 'missingpos'); return; }
    const p = S.posizione(pos);
    if (p && p.Posizione === r.Posizione) { show('sel', 'same'); return; }
    salva('sel', 'sposta', { id: r.Id, posizione: pos }, () => { movePos.value = ''; moveNew.value = ''; moveNew.hidden = true; });
  });

  // ---------- Aggiungi
  const addPos = $('lbg-add-pos'), addWrap = $('lbg-add-nuova-wrap');
  addPos.addEventListener('change', () => { addWrap.hidden = addPos.value !== NUOVA; });
  const addForm = $('lbg-add-form');
  addForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const v = (id) => (($(id) || {}).value || '').trim();
    const titolo = v('lbg-add-titolo');
    let pos = addPos.value;
    if (pos === NUOVA) pos = v('lbg-add-nuova');
    if (!titolo || !pos) { show('add', 'missing'); return; }
    salva('add', 'aggiungi', {
      titolo, autore: v('lbg-add-autore'), genere: v('lbg-add-genere'), posizione: pos,
      editore: v('lbg-add-editore'), anno: v('lbg-add-anno'), pagine: v('lbg-add-pagine'), lingua: v('lbg-add-lingua'),
    }, () => { addForm.reset(); addWrap.hidden = true; });
  });

  $('lbg-aggiorna').addEventListener('click', () => S.carica());

  // ---------- Disegni
  const opt = (text, value) => { const o = document.createElement('option'); o.textContent = text; o.value = value; return o; };
  function posOptions(sel, placeholder) {
    const keep = sel.value;
    const pos = S.stato === 'ok' ? S.posizioni() : [];
    const gruppi = d3.groups(pos, (p) => p.Stanza || 'Senza posto').sort((a, b) => String(a[0]).localeCompare(String(b[0]), 'it'));
    sel.replaceChildren(opt(placeholder, ''), ...gruppi.map(([stanza, ps]) => {
      const g2 = document.createElement('optgroup'); g2.label = stanza;
      ps.slice().sort((a, b) => String(a.Posizione).localeCompare(String(b.Posizione), 'it', { numeric: true }))
        .forEach((p) => g2.append(opt(p.Libreria ? `${String(p.Libreria).replace('Libreria', 'Libreria')}, scaffale ${p.Scaffale}` : stanza, p.Posizione)));
      return g2;
    }), opt('Un posto nuovo, scritto a mano…', NUOVA));
    sel.value = [...sel.options].some((o) => o.value === keep) ? keep : '';
  }
  dash.draw('pos_add', (sel) => posOptions(sel, 'Scegli lo scaffale'));
  dash.draw('pos_move', (sel) => posOptions(sel, 'Scegli il nuovo scaffale'));

  dash.draw('scheda_dorso', (d) => { const r = G.sel && byId(G.sel); d.style.background = r ? window.areaColor(r.Area) : 'transparent'; });
  dash.draw('scheda_info', (box) => {
    box.replaceChildren();
    const r = G.sel ? byId(G.sel) : null;
    if (!r) return;
    const h = el('h2', 'scheda-titolo', r.Titolo); h.id = 'scheda-titolo';
    box.append(h, el('p', 'scheda-autore', r.Autore || 'Autore non indicato'));
    const dove = el('div', 'scheda-dove');
    dove.append(el('div', 'etichetta', r.PrestatoA ? 'Il suo posto' : 'Lo trovi in'), el('div', 'posto', window.posLunga(r)));
    if (r.PrestatoA) dove.append(el('div', 'stato-fuori', `Ora ce l'ha ${r.PrestatoA}, ${quando(r.PrestatoDal)}.`));
    const vedi = el('a', 'link', 'Mostralo sullo scaffale');
    vedi.href = `#scaffali/${encodeURIComponent(r.Stanza)}`;
    vedi.addEventListener('click', () => { window.LBS.evidenzia = r.Id; G.chiudi(); });
    vedi.style.display = 'inline-block'; vedi.style.marginTop = '8px'; vedi.style.fontSize = '14px';
    dove.append(vedi);
    box.append(dove);
    const dl = el('dl', 'scheda-dati');
    [['Genere', r.Genere], ['Editore', r.Editore], ['Anno', r.Anno], ['Pagine', r.Pagine], ['Lingua', r.Lingua]].forEach(([k, v]) => {
      if (v === '' || v === null || v === undefined) return;
      dl.append(el('dt', '', k), el('dd', '', String(v)));
    });
    box.append(dl);
  });

  dash.draw('t_prestiti', (e) => { const d = dash.data('prestiti_n'); e.textContent = d.status === 'ok' ? String(d.data) : '—'; });
  dash.draw('nav_prestiti', (e) => { const d = dash.data('prestiti_n'); e.textContent = d.status === 'ok' && d.data ? String(d.data) : ''; });

  dash.draw('fuori_posto', (tb) => {
    const d = dash.data('prestiti');
    tb.replaceChildren();
    const vuota = (t) => { const tr = el('tr'); const td = el('td', 'vuoto', t); td.colSpan = 5; tr.append(td); tb.append(tr); };
    if (d.status === 'error') { vuota('Non è stato possibile caricare i prestiti.'); return; }
    if (d.status !== 'ok') return;
    if (!d.data.length) { vuota('Nessun libro in giro: sono tutti al loro posto.'); return; }
    d.data.forEach((r) => {
      const tr = el('tr');
      const t = el('td', 'titolo'); const a = el('button', 'link', r.Titolo); a.type = 'button'; a.style.textAlign = 'left'; a.style.font = 'inherit'; a.style.color = 'inherit';
      a.addEventListener('click', () => G.apri(r.Id)); t.append(a);
      const n = giorni(r.PrestatoDal);
      const c3 = el('td', n > 60 ? 'lbg-warn' : '', quando(r.PrestatoDal)); c3.title = fmtDate(r.PrestatoDal);
      const c5 = el('td'); const b = el('button', 'bottone bottone-secondario bottone-piccolo', 'Rimesso a posto'); b.type = 'button';
      b.addEventListener('click', () => G.restituisci(r.Id)); c5.append(b);
      tr.append(t, el('td', '', r.PrestatoA), c3, el('td', '', r.Posizione), c5); tb.append(tr);
    });
  });

  function voceDiario(e) {
    const li = el('li'); li.setAttribute('data-azione', e.Azione || '');
    li.append(el('span', 'quando', fmtDate(e.Data) + (String(e.Data).length > 10 ? `, ${String(e.Data).slice(11, 16)}` : '')));
    const tit = el('em', '', e.Titolo || 'un libro');
    const frase = { prestito: [`${e.Persona} ha preso `, tit, ''], restituzione: ['', tit, ` è tornato in ${e.A || 'libreria'}`], spostamento: ['', tit, ` è stato spostato da ${e.Da} a ${e.A}`], aggiunta: ['Aggiunto ', tit, e.A ? ` in ${e.A}` : ''],
      nuovo_scaffale: [`Nuovi scaffali: ${e.A}`, document.createTextNode(''), ''], scaffale_eliminato: [`Eliminato lo scaffale vuoto ${e.Da}`, document.createTextNode(''), ''] }[e.Azione] || ['', tit, ''];
    li.append(document.createTextNode(frase[0]), frase[1], document.createTextNode(frase[2]));
    return li;
  }
  const ordinati = (st) => st.map((e, i) => ({ e, i })).sort((a, b) => d3.descending(String(a.e.Data), String(b.e.Data)) || b.i - a.i).map((x) => x.e);
  dash.draw('attivita', (ol) => {
    const d = dash.data('storico');
    ol.replaceChildren();
    if (d.status !== 'ok') return;
    const rows = ordinati(d.data).slice(0, 30);
    if (!rows.length) { ol.append(el('li', 'vuoto', 'Ancora nessuna attività. Quando qualcuno prende, rimette a posto, sposta o aggiunge un libro, comparirà qui.')); return; }
    rows.forEach((e) => ol.append(voceDiario(e)));
  });
  dash.draw('recenti', (ol) => {
    const d = dash.data('storico');
    ol.replaceChildren();
    if (d.status !== 'ok') return;
    const rows = ordinati(d.data.filter((e) => e.Azione === 'aggiunta')).slice(0, 10);
    if (!rows.length) { ol.append(el('li', 'vuoto', 'Nessun libro aggiunto finora.')); return; }
    rows.forEach((e) => ol.append(voceDiario(e)));
  });

  dash.draw('lettori', (box) => {
    const d = dash.data('lettori');
    box.replaceChildren();
    if (d.status !== 'ok') return;
    if (!d.data.length) { box.append(el('p', 'nota', 'Comparirà con i primi prestiti.')); return; }
    const max = d3.max(d.data, (r) => r.Prestiti);
    d.data.forEach((r) => {
      const row = el('div', 'bar-row'); const track = el('div', 'bar-track'); const fill = el('div', 'bar-fill');
      fill.style.width = `${(r.Prestiti / max) * 100}%`; fill.style.background = 'var(--ottone)'; track.append(fill);
      row.append(el('div', 'bar-lab', r.Persona), track, el('div', 'bar-val', String(r.Prestiti))); box.append(row);
    });
  });

  dash.draw('agg_info', (e) => {
    e.textContent = S.demo ? 'Anteprima: le modifiche restano in questa pagina.' : S.aggiornato ? `Dati letti dal Foglio Google alle ${String(S.aggiornato.getHours()).padStart(2, '0')}:${String(S.aggiornato.getMinutes()).padStart(2, '0')}.` : '';
  });
})();
