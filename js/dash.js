// Motore della pagina: carica i dati dal Foglio Google, calcola le statistiche e ridisegna i grafici.
(function () {
  const CFG = window.CONFIG || {};
  const S = window.LIB = {
    catalogo: [], storico: [], scaffali: [], stato: 'loading', demo: !CFG.API_URL,
    aggiornato: null,
  };
  const calcs = {}, draws = {};
  let cache = {};
  const dash = window.dash = {
    colors: ['var(--c0)', 'var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)'],
    calc(id, o) { calcs[id] = o; },
    data(id) {
      if (S.stato === 'loading') return { status: 'loading', data: id in calcs ? null : [] };
      if (S.stato === 'error') return { status: 'error', data: id in calcs ? null : [] };
      if (id === 'libri') return { status: 'ok', data: S.catalogo };
      if (id === 'storico') return { status: 'ok', data: S.storico };
      if (!calcs[id]) return { status: 'missing', data: [] };
      if (!(id in cache)) {
        try { cache[id] = calcs[id].fn(...calcs[id].inputs.map((i) => dash.data(i).data)); }
        catch (e) { console.error('Calcolo', id, e); cache[id] = null; }
      }
      return { status: cache[id] === null ? 'error' : 'ok', data: cache[id] };
    },
    draw(name, fn) { if (fn) draws[name] = { fn, made: new Map() }; else run(name); },
    onData(fn) { onData.push(fn); fn(); },
    params: () => ({}), setParams() {}, resetParams() {}, setLink() {}, refresh() {},
  };
  const onData = [];
  function run(name) {
    const d = draws[name]; if (!d) return;
    document.querySelectorAll(`[data-draw="${name}"]`).forEach((el) => {
      if (el.closest('[hidden]')) return; // ciò che non si vede si disegna quando compare
      try {
        if (typeof d.fn === 'function') { d.fn(el); return; }
        if (!d.made.has(el)) { el.replaceChildren(); d.made.set(el, d.fn.mount ? d.fn.mount(el) : undefined); }
        if (d.fn.update) d.fn.update(el, d.made.get(el));
      } catch (e) { console.error('Disegno', name, e); }
    });
  }
  function runAll() {
    onData.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
    Object.keys(draws).forEach(run);
  }
  S.cambiato = () => { cache = {}; runAll(); };
  S.runAll = runAll;
  S.disegna = (...nomi) => nomi.forEach(run);

  function banner(kind) {
    document.querySelectorAll('[data-banner]').forEach((b) => { b.hidden = b.getAttribute('data-banner') !== kind; });
  }

  // Una data può arrivare come "2026-12-18" o, se il foglio la tratta come data, come ora ISO: la riportiamo al giorno locale
  const pad0 = (n) => String(n).padStart(2, '0');
  function giorno(v) {
    if (!v) return '';
    const s = String(v);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const d = new Date(s);
    return isNaN(d) ? s : `${d.getFullYear()}-${pad0(d.getMonth() + 1)}-${pad0(d.getDate())}`;
  }
  S.giorno = giorno;

  // ---------- Caricamento
  S.carica = async function () {
    if (S.demo) {
      if (window.DATI_ANTEPRIMA) {
        S.catalogo = window.DATI_ANTEPRIMA.catalogo.map((r) => ({ ...r }));
        S.storico = (window.DATI_ANTEPRIMA.storico || []).slice();
        S.scaffali = (window.DATI_ANTEPRIMA.scaffali || []).map((r) => ({ ...r }));
        S.stato = 'ok'; banner('demo');
      } else { S.stato = 'error'; banner('config'); }
      S.cambiato(); return;
    }
    try {
      const res = await fetch(CFG.API_URL, { method: 'GET', redirect: 'follow' });
      const j = await res.json();
      if (!j.ok) throw new Error(j.errore || 'lettura');
      S.catalogo = j.catalogo.map((r) => ({ ...r, Id: String(r.Id), Inserito: giorno(r.Inserito), PrestatoDal: giorno(r.PrestatoDal) }));
      S.scaffali = j.scaffali || [];
      S.storico = (j.storico || []).map((e) => ({ ...e, Data: e.Data && /T/.test(e.Data) ? `${giorno(e.Data)} ${new Date(e.Data).toTimeString().slice(0, 5)}` : e.Data }));
      S.stato = 'ok'; S.aggiornato = new Date(); banner('ok');
    } catch (e) {
      console.error(e);
      if (S.stato !== 'ok') S.stato = 'error';
      banner('rete');
    }
    S.cambiato();
  };

  // Tutte le posizioni: quelle registrate (anche vuote) e quelle dei libri
  S.posizioni = function () {
    const m = new Map();
    S.scaffali.forEach((r) => { if (r.Posizione) m.set(String(r.Posizione), { Stanza: r.Stanza, Libreria: r.Libreria || '', Scaffale: r.Scaffale || '', Posizione: String(r.Posizione) }); });
    S.catalogo.forEach((r) => { if (r.Posizione && !m.has(String(r.Posizione))) m.set(String(r.Posizione), { Stanza: r.Stanza, Libreria: r.Libreria || '', Scaffale: r.Scaffale || '', Posizione: String(r.Posizione) }); });
    return Array.from(m.values());
  };

  // ---------- Scrittura: verso il Foglio Google, o in memoria nell'anteprima
  S.api = async function (azione, dati) {
    if (S.demo) return simula(azione, dati);
    const res = await fetch(CFG.API_URL, { method: 'POST', redirect: 'follow', body: JSON.stringify({ ...dati, azione }) });
    return res.json();
  };

  // Stessa logica dello script Google, per provare il sito senza collegarlo
  const AREE = {
    'Narrativa': 'Letteratura', 'Poesia': 'Letteratura', 'Teatro': 'Letteratura', 'Classici greci e latini': 'Letteratura', 'Ragazzi e fantasy': 'Letteratura',
    'Filosofia': 'Pensiero', 'Religione e spiritualità': 'Pensiero', 'Psicologia e psicanalisi': 'Pensiero',
    'Storia, politica e società': 'Storia e società', 'Biografie e memorie': 'Storia e società', 'Viaggi': 'Storia e società',
    'Scienze e matematica': 'Scienze e medicina', 'Medicina': 'Scienze e medicina',
    'Scolastici e manuali': 'Studio e critica', 'Critica letteraria e linguistica': 'Studio e critica',
    'Arte, musica e spettacolo': 'Arte e musica', 'Altro / varie': 'Altro',
  };
  S.posizione = function (v) {
    const t = String(v || '').trim().replace(/\s+/g, ' ');
    if (!t) return null;
    let m = /^(.*) · ([A-Za-z]+)(\d+)$/.exec(t);
    if (!m) { const m2 = /^(.*?),?\s*Libreria\s+([A-Za-z]+)\s*(?:scaffale|ripiano)?\s*(\d+)$/i.exec(t); if (m2) m = [null, m2[1].trim(), m2[2], m2[3]]; }
    if (m) {
      const st = m[1].charAt(0).toUpperCase() + m[1].slice(1), lib = m[2].toUpperCase();
      return { Stanza: st, Libreria: `Libreria ${lib}`, Scaffale: Number(m[3]), Posizione: `${st} · ${lib}${m[3]}` };
    }
    const s = t.charAt(0).toUpperCase() + t.slice(1);
    return { Stanza: s, Libreria: '', Scaffale: '', Posizione: s };
  };
  const pad = (n) => String(n).padStart(2, '0');
  const oggi = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const adesso = () => { const d = new Date(); return `${oggi()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  function simula(azione, q) {
    if (azione === 'verifica') return { ok: true };
    const ev = (e) => ({ id: `s${Date.now()}`, Data: adesso(), ...e });
    const r = S.catalogo.find((x) => x.Id === String(q.id));
    if (azione === 'presta') {
      if (!q.persona) return { ok: false, errore: 'dati' };
      if (!r) return { ok: false, errore: 'libro' };
      if (r.PrestatoA) return { ok: false, errore: 'gia_prestato', riga: r };
      return { ok: true, riga: { ...r, PrestatoA: q.persona, PrestatoDal: oggi() }, evento: ev({ Azione: 'prestito', Id: r.Id, Titolo: r.Titolo, Autore: r.Autore, Persona: q.persona, Da: r.Posizione }) };
    }
    if (azione === 'restituisci') {
      if (!r) return { ok: false, errore: 'libro' };
      return { ok: true, riga: { ...r, PrestatoA: '', PrestatoDal: '' }, evento: ev({ Azione: 'restituzione', Id: r.Id, Titolo: r.Titolo, Autore: r.Autore, Persona: r.PrestatoA, A: r.Posizione }) };
    }
    if (azione === 'sposta') {
      const p = S.posizione(q.posizione);
      if (!p) return { ok: false, errore: 'dati' };
      if (!r) return { ok: false, errore: 'libro' };
      return { ok: true, riga: { ...r, ...p }, evento: ev({ Azione: 'spostamento', Id: r.Id, Titolo: r.Titolo, Autore: r.Autore, Da: r.Posizione, A: p.Posizione }) };
    }
    if (azione === 'aggiungi') {
      const p = S.posizione(q.posizione);
      if (!q.titolo || !p) return { ok: false, errore: 'dati' };
      const anno = parseInt(q.anno, 10), pag = parseInt(q.pagine, 10);
      const genere = q.genere || 'Altro / varie';
      const riga = { Id: `n${Date.now()}`, Titolo: q.titolo, Autore: q.autore || '', Genere: genere, Area: AREE[genere] || 'Altro', ...p,
        Editore: q.editore || '', Anno: anno > 1400 && anno < 2100 ? anno : '', Pagine: pag > 0 && pag < 20000 ? pag : '',
        Lingua: q.lingua || 'Italiano', Doppione: '', Mancanti: '', Inserito: oggi(), PrestatoA: '', PrestatoDal: '' };
      return { ok: true, riga, evento: ev({ Azione: 'aggiunta', Id: riga.Id, Titolo: riga.Titolo, Autore: riga.Autore, A: p.Posizione }) };
    }
    if (azione === 'crea_scaffali') {
      let stanza = String(q.stanza || '').replace(/[·,]/g, ' ').replace(/\s+/g, ' ').trim();
      if (!stanza) return { ok: false, errore: 'dati' };
      stanza = stanza.charAt(0).toUpperCase() + stanza.slice(1);
      const quanti = Math.max(1, Math.min(20, parseInt(q.quanti, 10) || 1));
      const note = S.posizioni().filter((r) => String(r.Stanza).toLowerCase() === stanza.toLowerCase());
      if (note.length) stanza = note[0].Stanza;
      let lettera;
      if (!q.libreria || q.libreria === 'nuova') {
        const usate = note.map((r) => String(r.Libreria).replace('Libreria ', '')).filter((x) => /^[A-Z]$/.test(x));
        lettera = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').find((c) => !usate.includes(c));
      } else lettera = String(q.libreria).replace('Libreria ', '').toUpperCase();
      const libreria = `Libreria ${lettera}`;
      const max = note.filter((r) => r.Libreria === libreria).reduce((m, r) => Math.max(m, Number(r.Scaffale) || 0), 0);
      const creati = Array.from({ length: quanti }, (_, i) => ({ Stanza: stanza, Libreria: libreria, Scaffale: max + i + 1, Posizione: `${stanza} · ${lettera}${max + i + 1}`, Creato: oggi() }));
      const descr = creati.length === 1 ? creati[0].Posizione : `${creati[0].Posizione} – ${lettera}${creati[creati.length - 1].Scaffale}`;
      return { ok: true, scaffali: creati, evento: ev({ Azione: 'nuovo_scaffale', A: descr }) };
    }
    if (azione === 'elimina_scaffale') {
      if (S.catalogo.some((r) => r.Posizione === q.posizione)) return { ok: false, errore: 'non_vuoto' };
      return { ok: true, rimosso: q.posizione, evento: ev({ Azione: 'scaffale_eliminato', Da: q.posizione }) };
    }
    return { ok: false, errore: 'azione' };
  }

  // Applica al catalogo in memoria il risultato di un salvataggio
  S.applica = function (j) {
    if (j.riga) {
      const riga = { ...j.riga, Id: String(j.riga.Id), Inserito: giorno(j.riga.Inserito), PrestatoDal: giorno(j.riga.PrestatoDal) };
      const i = S.catalogo.findIndex((x) => x.Id === riga.Id);
      if (i >= 0) S.catalogo[i] = riga; else S.catalogo.push(riga);
    }
    if (j.scaffali && j.scaffali.length) S.scaffali.push(...j.scaffali);
    if (j.rimosso) S.scaffali = S.scaffali.filter((r) => String(r.Posizione) !== j.rimosso);
    if (j.evento) S.storico.push(j.evento);
    S.cambiato();
  };

  window.addEventListener('DOMContentLoaded', () => {
    runAll();
    S.carica();
    let w = window.innerWidth, t;
    window.addEventListener('resize', () => { if (window.innerWidth === w) return; w = window.innerWidth; clearTimeout(t); t = setTimeout(runAll, 150); });
    // Ricarica i dati quando si torna sulla pagina dopo un po', per vedere le modifiche degli altri
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && !S.demo && S.aggiornato && Date.now() - S.aggiornato > 60000) S.carica();
    });
  });
})();
