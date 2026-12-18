// Numeri chiave, ricerca e grafici principali
const num = (v) => { const n = +v; return v === null || v === '' || isNaN(n) ? null : n; };
const fmt = d3.format(',');
const it = (n) => fmt(n).replace(/,/g, '.');
window.LB = { num, it };

function countBy(rows, key) {
  const m = d3.rollup(rows.filter((r) => r[key]), (v) => v.length, (r) => r[key]);
  return Array.from(m, ([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n);
}

dash.calc('kpi', {
  title: 'Numeri chiave',
  description: 'Totali e medie calcolati sul catalogo pulito.',
  inputs: ['catalogo'],
  fn: (libri) => {
    const pag = libri.map((r) => num(r.Pagine)).filter((x) => x !== null);
    const anni = libri.map((r) => num(r.Anno)).filter((x) => x !== null);
    const gen = countBy(libri, 'Genere');
    const sca = countBy(libri, 'Posizione');
    const aut = countBy(libri.filter((r) => r.Autore !== 'Autori vari'), 'Autore');
    return [{
      libri: libri.length,
      autori: new Set(libri.map((r) => r.Autore).filter((a) => a && a !== 'Autori vari')).size,
      scaffali: new Set(libri.map((r) => r.Posizione)).size,
      pagine: d3.sum(pag),
      pagine_medie: Math.round(d3.mean(pag)),
      anno_medio: Math.round(d3.mean(anni)),
      stranieri: libri.filter((r) => r.Lingua && r.Lingua !== 'Italiano').length,
      top_genere: gen[0].k,
      top_genere_pct: Math.round((gen[0].n / libri.length) * 100),
      top_scaffale: sca[0].k,
      top_autore: aut[0].k,
    }];
  },
});

dash.calc('per_scaffale', {
  title: 'Libri per scaffale', description: 'Conteggio dei libri per posizione.', inputs: ['catalogo'],
  fn: (libri) => {
    const m = d3.rollup(libri, (v) => ({ n: v.length, stanza: v[0].Stanza }), (r) => r.Posizione);
    return Array.from(m, ([Posizione, o]) => ({ Posizione, Stanza: o.stanza, Libri: o.n }))
      .sort((a, b) => d3.ascending(a.Stanza, b.Stanza) || d3.ascending(a.Posizione, b.Posizione));
  },
});

dash.calc('per_genere', {
  title: 'Libri per genere', description: 'Conteggio per genere stimato.', inputs: ['catalogo'],
  fn: (libri) => countBy(libri, 'Genere').map((d) => ({ Genere: d.k, Libri: d.n })),
});

dash.calc('matrice', {
  title: 'Generi per scaffale', description: 'Libri per scaffale (righe) e genere (colonne).', inputs: ['catalogo'],
  fn: (libri) => {
    const gens = countBy(libri, 'Genere').map((d) => d.k);
    const pos = Array.from(new Set(libri.map((r) => r.Posizione))).sort();
    return pos.map((p) => {
      const row = { Posizione: p };
      const sub = libri.filter((r) => r.Posizione === p);
      gens.forEach((g) => { row[g] = sub.filter((r) => r.Genere === g).length; });
      return row;
    });
  },
});

dash.calc('top_autori', {
  title: 'Autori più presenti', description: 'Primi 15 autori per numero di libri, esclusi gli "Autori vari".', inputs: ['catalogo'],
  fn: (libri) => countBy(libri.filter((r) => r.Autore !== 'Autori vari'), 'Autore').slice(0, 15).map((d) => ({ Autore: d.k, Libri: d.n })),
});

dash.calc('top_editori', {
  title: 'Editori più presenti', description: 'Primi 12 editori per numero di libri.', inputs: ['catalogo'],
  fn: (libri) => countBy(libri, 'Editore').slice(0, 12).map((d) => ({ Editore: d.k, Libri: d.n })),
});

dash.calc('decenni', {
  title: 'Edizioni per decennio', description: "Libri per decennio dell'anno di edizione.", inputs: ['catalogo'],
  fn: (libri) => {
    const m = d3.rollup(libri.filter((r) => num(r.Anno) !== null), (v) => v.length, (r) => Math.floor(num(r.Anno) / 10) * 10);
    return Array.from(m, ([d, n]) => ({ Decennio: `anni ${String(d).slice(2)}`, Inizio: d, Libri: n }))
      .sort((a, b) => a.Inizio - b.Inizio).map((d) => ({ Decennio: d.Inizio >= 2000 ? `${d.Inizio}–${d.Inizio + 9}` : d.Decennio, Libri: d.Libri }));
  },
});

dash.calc('fasce', {
  title: 'Libri per lunghezza', description: 'Libri per fascia di pagine.', inputs: ['catalogo'],
  fn: (libri) => {
    const B = [[0, 150, 'fino a 150'], [151, 300, '151–300'], [301, 500, '301–500'], [501, 800, '501–800'], [801, 1e9, 'oltre 800']];
    const p = libri.map((r) => num(r.Pagine)).filter((x) => x !== null);
    return B.map(([a, b, l]) => ({ Fascia: l, Libri: p.filter((x) => x >= a && x <= b).length }));
  },
});

dash.calc('incompleti', {
  title: 'Schede incomplete per scaffale', description: 'Percentuale di libri con almeno un dato mancante.', inputs: ['catalogo'],
  fn: (libri) => {
    const m = d3.rollup(libri, (v) => ({ n: v.length, k: v.filter((r) => r.Mancanti).length }), (r) => r.Posizione);
    return Array.from(m, ([Posizione, o]) => ({ Posizione, Incomplete: o.k, Totale: o.n, Percentuale: Math.round((o.k / o.n) * 100) }))
      .sort((a, b) => b.Percentuale - a.Percentuale);
  },
});

dash.calc('stanze', {
  title: 'Generi principali per stanza', description: 'Primi tre generi di ogni stanza.', inputs: ['catalogo'],
  fn: (libri) => {
    const out = [];
    countBy(libri, 'Stanza').forEach(({ k: s, n: tot }) => {
      countBy(libri.filter((r) => r.Stanza === s), 'Genere').slice(0, 3).forEach((g) => out.push({ Stanza: s, Genere: g.k, Libri: g.n, Totale: tot }));
    });
    return out;
  },
});

function bars(el, id, labKey, valKey, opts = {}) {
  const d = dash.data(id);
  el.classList.remove('dash-skeleton');
  if (d.status === 'error') { el.replaceChildren(); const p = document.createElement('p'); p.className = 'err'; p.textContent = 'Non è stato possibile caricare questi dati.'; el.append(p); return; }
  if (d.status !== 'ok' || !d.data) { el.textContent = '—'; return; }
  const rows = d.data;
  const max = opts.max ?? d3.max(rows, (r) => r[valKey]);
  el.replaceChildren();
  let lastGroup = null;
  rows.forEach((r, i) => {
    if (opts.group && r[opts.group] !== lastGroup) {
      lastGroup = r[opts.group];
      const g = document.createElement('div'); g.className = 'grp';
      g.textContent = opts.groupLabel ? opts.groupLabel(r) : lastGroup; el.append(g);
    }
    const row = document.createElement('div'); row.className = 'bar-row';
    const lab = document.createElement('div'); lab.className = 'bar-lab'; lab.textContent = r[labKey]; lab.title = r[labKey];
    const track = document.createElement('div'); track.className = 'bar-track';
    const fill = document.createElement('div'); fill.className = 'bar-fill';
    fill.style.width = `${max ? (r[valKey] / max) * 100 : 0}%`;
    fill.style.background = opts.color ? opts.color(r) : dash.colors[0];
    track.append(fill);
    const val = document.createElement('div'); val.className = 'bar-val';
    val.textContent = opts.suffix ? `${r[valKey]}${opts.suffix}` : window.LB.it(r[valKey]);
    val.dataset.source = id; val.dataset.field = valKey; val.dataset.row = String(i);
    row.append(lab, track, val); el.append(row);
  });
}

dash.draw('per_scaffale', (el) => {
  const rooms = ['Sala', 'Stanza bianca', 'Studio'];
  bars(el, 'per_scaffale', 'Posizione', 'Libri', { color: (r) => dash.colors[rooms.indexOf(r.Stanza) % dash.colors.length] });
});
dash.draw('per_genere', (el) => bars(el, 'per_genere', 'Genere', 'Libri'));
dash.draw('top_autori', (el) => bars(el, 'top_autori', 'Autore', 'Libri'));
dash.draw('top_editori', (el) => bars(el, 'top_editori', 'Editore', 'Libri'));
dash.draw('decenni', (el) => bars(el, 'decenni', 'Decennio', 'Libri'));
dash.draw('fasce', (el) => bars(el, 'fasce', 'Fascia', 'Libri'));
dash.draw('incompleti', (el) => bars(el, 'incompleti', 'Posizione', 'Percentuale', { max: 100, suffix: '%', color: () => 'var(--color-warn)' }));
dash.draw('stanze', (el) => bars(el, 'stanze', 'Genere', 'Libri', { group: 'Stanza', groupLabel: (r) => `${r.Stanza} · ${window.LB.it(r.Totale)} libri` }));

function kpiDraw(field, f = (v) => window.LB.it(v)) {
  return (el) => {
    const d = dash.data('kpi');
    if (d.status !== 'loading') el.classList.remove('dash-skeleton');
    el.textContent = d.status === 'ok' && d.data && d.data[0] ? f(d.data[0][field]) : '—';
  };
}
['libri', 'autori', 'pagine', 'stranieri'].forEach((k) => dash.draw('t_' + k, kpiDraw(k)));
dash.draw('t_media', kpiDraw('pagine_medie'));
dash.draw('t_anno', kpiDraw('anno_medio', (v) => String(v)));
dash.draw('k_libri', kpiDraw('libri'));
dash.draw('k_scaffali', kpiDraw('scaffali', (v) => String(v)));
dash.draw('k_topgen', kpiDraw('top_genere', (v) => String(v).toLowerCase()));
dash.draw('k_topgenpct', kpiDraw('top_genere_pct', (v) => String(v)));
dash.draw('k_topscaf', kpiDraw('top_scaffale', (v) => String(v)));
dash.draw('k_topaut', kpiDraw('top_autore', (v) => String(v)));

dash.draw('matrice', (el) => {
  const d = dash.data('matrice');
  el.classList.remove('dash-skeleton');
  if (d.status === 'error') { el.replaceChildren(); const p = document.createElement('p'); p.className = 'err'; p.textContent = 'Non è stato possibile caricare questi dati.'; el.append(p); return; }
  if (d.status !== 'ok' || !d.data || !d.data.length) { el.textContent = '—'; return; }
  const rows = d.data;
  const gens = Object.keys(rows[0]).filter((k) => k !== 'Posizione');
  const max = d3.max(rows, (r) => d3.max(gens, (g) => r[g]));
  const table = document.createElement('table'); table.className = 'heat';
  table.dataset.source = 'matrice'; table.dataset.rowKey = 'Posizione';
  const thead = table.createTHead(); const hr = thead.insertRow();
  const h0 = document.createElement('th'); h0.className = 'rowh'; h0.textContent = 'Scaffale'; h0.dataset.field = 'Posizione'; hr.append(h0);
  gens.forEach((g) => { const th = document.createElement('th'); th.textContent = g; th.dataset.field = g; hr.append(th); });
  const tb = table.createTBody();
  rows.forEach((r) => {
    const tr = tb.insertRow();
    const c0 = tr.insertCell(); c0.className = 'rowh'; c0.textContent = r.Posizione;
    gens.forEach((g) => {
      const c = tr.insertCell(); const v = r[g];
      c.textContent = v || '';
      const t = max ? v / max : 0;
      c.style.background = v ? `color-mix(in srgb, ${dash.colors[0]} ${Math.round(12 + t * 88)}%, transparent)` : 'transparent';
      c.style.color = t > 0.5 ? 'var(--color-bg)' : 'var(--color-fg)';
      c.title = `${r.Posizione} · ${g}: ${v}`;
    });
  });
  el.replaceChildren(table);
});

dash.draw('find', {
  mount: (el) => {
    const inp = document.getElementById('cerca-input');
    if (inp) inp.addEventListener('input', () => { dash.draw('find'); dash.draw('find_count'); });
    return {};
  },
  update: (el) => {
    const d = dash.data('catalogo');
    el.replaceChildren();
    if (d.status !== 'ok') return;
    const inp = document.getElementById('cerca-input');
    const q = (inp ? inp.value : '').trim().toLowerCase();
    if (q.length < 2) return;
    d.data.filter((r) => `${r.Titolo} ${r.Autore}`.toLowerCase().includes(q)).slice(0, 100).forEach((r) => {
      const tr = document.createElement('tr');
      tr.dataset.key = encodeURIComponent(r.Id);
      [['Titolo', ''], ['Autore', ''], ['Posizione', 'pos'], ['Genere', '']].forEach(([k, cls]) => {
        const td = document.createElement('td'); td.textContent = r[k] || ''; if (cls) td.className = cls;
        if (k === 'Posizione' && r.PrestatoA) { const w = document.createElement('div'); w.className = 'lbg-warn'; w.textContent = `in prestito a ${r.PrestatoA}`; td.append(w); }
        tr.append(td);
      });
      const tdb = document.createElement('td');
      const b = document.createElement('button'); b.type = 'button'; b.className = 'lbg-btn lbg-btn-sm'; b.textContent = 'Gestisci';
      b.addEventListener('click', () => window.LBG && window.LBG.select(r.Id));
      tdb.append(b); tr.append(tdb);
      el.append(tr);
    });
  },
});
dash.draw('find_count', (el) => {
  const d = dash.data('catalogo');
  const inp = document.getElementById('cerca-input');
  const q = (inp ? inp.value : '').trim().toLowerCase();
  if (d.status !== 'ok') { el.textContent = ''; return; }
  if (q.length < 2) { el.textContent = 'Inizia a scrivere per cercare tra i libri.'; return; }
  const n = d.data.filter((r) => `${r.Titolo} ${r.Autore}`.toLowerCase().includes(q)).length;
  el.textContent = n === 0 ? 'Nessun libro trovato.' : n > 100 ? `${n} risultati, mostrati i primi 100.` : `${n} ${n === 1 ? 'risultato' : 'risultati'}.`;
});
