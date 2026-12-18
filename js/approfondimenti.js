// ---------- Visualizzazioni avanzate
(function () {
  const num = (v) => { const n = +v; return v === null || v === '' || isNaN(n) ? null : n; };
  const it = (n) => d3.format(',')(n).replace(/,/g, '.');
  const it1 = (n) => d3.format(',.1f')(n).replace(/,/g, '#').replace('.', ',').replace(/#/g, '.');
  const AREE = ['Letteratura', 'Pensiero', 'Studio e critica', 'Scienze e medicina', 'Storia e società', 'Arte e musica', 'Altro'];
  const areaColor = (a) => { const i = AREE.indexOf(a); return i < 0 ? 'var(--cds-chart-muted)' : dash.colors[i % dash.colors.length]; };
  const reduceMotion = !window.matchMedia('(prefers-reduced-motion: no-preference)').matches;

  // Ipotesi fisse per le stime (scelte da Claude, dichiarate sulla pagina)
  const PAGINE_ORA = 40;          // velocità di lettura
  const ORE_GIORNO = 1;           // un'ora di lettura al giorno
  const CM_PAGINA = 0.005;        // spessore di una pagina (carta da 80 g ≈ 0,1 mm per foglio)
  const CM_COPERTINA = 0.3;       // copertine e dorso

  const valid = (r) => r.Autore && r.Autore !== 'Autori vari';

  function tooltip(host) {
    let tip = host.querySelector(':scope > .fx-tip');
    if (!tip) { tip = document.createElement('div'); tip.className = 'fx-tip'; tip.hidden = true; host.append(tip); }
    return {
      show(lines, x, y) {
        tip.replaceChildren(...lines.map((l, i) => { const d = document.createElement('div'); d.textContent = l; if (i === 0) d.className = 'fx-tip-h'; return d; }));
        tip.hidden = false;
        const w = host.clientWidth, tw = tip.offsetWidth, th = tip.offsetHeight;
        tip.style.left = `${Math.max(4, Math.min(w - tw - 4, x + 12))}px`;
        tip.style.top = `${Math.max(4, y - th - 10)}px`;
      },
      hide() { tip.hidden = true; },
    };
  }
  function failOrWait(el, d) {
    el.classList.remove('dash-skeleton');
    if (d.status === 'error') { el.replaceChildren(); const p = document.createElement('p'); p.className = 'err'; p.textContent = 'Non è stato possibile caricare questi dati.'; el.append(p); return true; }
    if (d.status !== 'ok' || !d.data || (Array.isArray(d.data) && !d.data.length)) { el.textContent = '—'; return true; }
    return false;
  }

  // ---------- Calcoli
  dash.calc('albero', {
    title: 'Mappa della casa', description: 'Libri per stanza, scaffale e genere.', inputs: ['catalogo'],
    fn: (libri) => {
      const m = d3.rollup(libri, (v) => ({ n: v.length, area: v[0].Area }), (r) => r.Stanza, (r) => r.Posizione, (r) => r.Genere);
      const out = [];
      m.forEach((ps, s) => ps.forEach((gs, p) => gs.forEach((o, g) => out.push({ Stanza: s, Posizione: p, Genere: g, Area: o.area, Libri: o.n }))));
      return out;
    },
  });

  dash.calc('autori_bolle', {
    title: 'Costellazione degli autori', description: 'Autori con almeno 3 libri, con la loro area prevalente.', inputs: ['catalogo'],
    fn: (libri) => {
      const m = d3.group(libri.filter(valid), (r) => r.Autore);
      return Array.from(m, ([Autore, v]) => {
        const aree = d3.rollups(v, (x) => x.length, (r) => r.Area).sort((a, b) => b[1] - a[1]);
        return { Autore, Libri: v.length, Area: aree[0][0] };
      }).filter((d) => d.Libri >= 3).sort((a, b) => b.Libri - a.Libri);
    },
  });

  dash.calc('lorenz', {
    title: 'Curva di concentrazione degli autori', description: 'Quota cumulata di libri coperta dagli autori, dal più presente al meno presente.', inputs: ['catalogo'],
    fn: (libri) => {
      const c = d3.rollups(libri.filter(valid), (v) => v.length, (r) => r.Autore).map((d) => d[1]).sort((a, b) => b - a);
      const tot = d3.sum(c), n = c.length;
      let cum = 0;
      const out = [{ Autori: 0, Libri: 0 }];
      c.forEach((x, i) => { cum += x; out.push({ Autori: ((i + 1) / n) * 100, Libri: (cum / tot) * 100 }); });
      return out;
    },
  });

  dash.calc('concentrazione', {
    title: 'Indici di concentrazione', description: 'Indice di Gini sul numero di libri per autore, quota dei primi autori, autori con un solo libro.', inputs: ['catalogo'],
    fn: (libri) => {
      const c = d3.rollups(libri.filter(valid), (v) => v.length, (r) => r.Autore).map((d) => d[1]).sort((a, b) => a - b);
      const n = c.length, tot = d3.sum(c);
      const gini = d3.sum(c, (x, i) => (2 * (i + 1) - n - 1) * x) / (n * tot);
      const desc = c.slice().reverse();
      const k = Math.ceil(n * 0.1);
      return [{
        gini: Math.round(gini * 100) / 100,
        top10_pct: Math.round((d3.sum(desc.slice(0, k)) / tot) * 100),
        singoli_pct: Math.round((c.filter((x) => x === 1).length / n) * 100),
        autori: n,
      }];
    },
  });

  dash.calc('diversita', {
    title: 'Varietà di ogni scaffale', description: 'Numero equivalente di generi (esponenziale dell\'entropia di Shannon): quanti generi in parti uguali darebbero la stessa varietà.', inputs: ['catalogo'],
    fn: (libri) => {
      const m = d3.group(libri, (r) => r.Posizione);
      return Array.from(m, ([Posizione, v]) => {
        const ps = d3.rollups(v, (x) => x.length, (r) => r.Genere).map((d) => d[1] / v.length);
        const H = -d3.sum(ps, (p) => p * Math.log(p));
        return { Posizione, Generi: Math.round(Math.exp(H) * 10) / 10, Libri: v.length, Distinti: ps.length };
      }).sort((a, b) => b.Generi - a.Generi);
    },
  });

  dash.calc('crescita', {
    title: 'Crescita del catalogo', description: 'Libri catalogati nel tempo, cumulati per data di inserimento.', inputs: ['catalogo'],
    fn: (libri) => {
      const m = d3.rollups(libri.filter((r) => r.Inserito), (v) => v.length, (r) => r.Inserito).sort((a, b) => d3.ascending(a[0], b[0]));
      let cum = 0;
      return m.map(([Data, n]) => { cum += n; return { Data, Nuovi: n, Totale: cum }; });
    },
  });

  dash.calc('stime', {
    title: 'Stime curiose', description: `Pagine mancanti stimate con la media; lettura a ${PAGINE_ORA} pagine l'ora per ${ORE_GIORNO} ora al giorno; spessore ${CM_PAGINA} cm a pagina più ${CM_COPERTINA} cm di copertina.`, inputs: ['catalogo'],
    fn: (libri) => {
      const pag = libri.map((r) => num(r.Pagine));
      const media = d3.mean(pag.filter((x) => x !== null));
      const tot = d3.sum(pag, (x) => (x === null ? media : x));
      const ore = tot / PAGINE_ORA;
      const cm = tot * CM_PAGINA + libri.length * CM_COPERTINA;
      return [{ pagine_stimate: Math.round(tot), ore: Math.round(ore), anni: Math.round((ore / ORE_GIORNO / 365) * 10) / 10, metri: Math.round(cm / 10) / 10 }];
    },
  });

  // ---------- Disegni: tessere
  function tile(calc, field, f) {
    return (el) => {
      const d = dash.data(calc);
      if (d.status !== 'loading') el.classList.remove('dash-skeleton');
      el.textContent = d.status === 'ok' && d.data && d.data[0] ? f(d.data[0][field]) : '—';
    };
  }
  dash.draw('s_ore', tile('stime', 'ore', it));
  dash.draw('s_anni', tile('stime', 'anni', it1));
  dash.draw('s_metri', tile('stime', 'metri', it1));
  dash.draw('s_gini', tile('concentrazione', 'gini', (v) => String(v).replace('.', ',')));
  dash.draw('c_top10', tile('concentrazione', 'top10_pct', String));
  dash.draw('c_singoli', tile('concentrazione', 'singoli_pct', String));

  // ---------- Legenda delle aree (pulsanti che evidenziano)
  const picked = new Set();
  const FX = window.FX = { picked, hover: null };
  function applyHighlight() {
    const active = FX.hover ? new Set([FX.hover]) : picked;
    document.querySelectorAll('.lb [data-area]').forEach((n) => {
      if (n.closest('.fx-legend')) return;
      n.style.opacity = active.size === 0 || active.has(n.getAttribute('data-area')) ? '' : '0.15';
    });
    document.querySelectorAll('.lb .fx-legend button').forEach((b) => {
      b.setAttribute('aria-pressed', picked.has(b.getAttribute('data-area')) ? 'true' : 'false');
    });
  }
  FX.apply = applyHighlight;
  dash.draw('legenda', (el) => {
    const d = dash.data('catalogo');
    el.replaceChildren();
    const present = d.status === 'ok' ? new Set(d.data.map((r) => r.Area)) : new Set(AREE);
    AREE.filter((a) => present.has(a)).forEach((a) => {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('data-area', a); b.setAttribute('aria-pressed', 'false');
      const sw = document.createElement('span'); sw.className = 'fx-sw'; sw.style.background = areaColor(a);
      b.append(sw, document.createTextNode(a));
      b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { FX.hover = a; applyHighlight(); } });
      b.addEventListener('pointerleave', () => { FX.hover = null; applyHighlight(); });
      b.addEventListener('click', () => { picked.has(a) ? picked.delete(a) : picked.add(a); FX.hover = null; applyHighlight(); });
      el.append(b);
    });
    applyHighlight();
  });

  // ---------- Treemap
  dash.draw('treemap', (el) => {
    const d = dash.data('albero');
    if (failOrWait(el, d)) return;
    const W = Math.max(280, el.clientWidth), H = Math.max(320, Math.min(560, W * 0.6));
    const root = d3.hierarchy({ children: Array.from(d3.group(d.data, (r) => r.Stanza, (r) => r.Posizione), ([s, ps]) => ({ name: s, children: Array.from(ps, ([p, gs]) => ({ name: p, children: gs.map((g) => ({ name: g.Genere, area: g.Area, value: g.Libri, pos: p })) })) })) })
      .sum((x) => x.value || 0).sort((a, b) => b.value - a.value);
    d3.treemap().size([W, H]).paddingOuter(3).paddingTop((n) => (n.depth === 1 ? 20 : n.depth === 2 ? 16 : 0)).paddingInner(1).round(true)(root);
    el.replaceChildren();
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img')
      .attr('aria-label', 'Mappa ad albero dei libri per stanza, scaffale e genere');
    const tip = tooltip(el);
    root.descendants().filter((n) => n.depth === 1 || n.depth === 2).forEach((n) => {
      svg.append('rect').attr('x', n.x0).attr('y', n.y0).attr('width', n.x1 - n.x0).attr('height', n.y1 - n.y0)
        .attr('fill', 'none').style('stroke', n.depth === 1 ? 'var(--color-fg-muted)' : 'var(--color-border-line)').attr('stroke-width', n.depth === 1 ? 1.5 : 1).attr('rx', 3);
      const label = `${n.data.name} · ${it(n.value)}`;
      const t = svg.append('text').attr('x', n.x0 + 5).attr('y', n.y0 + (n.depth === 1 ? 14 : 12)).attr('class', n.depth === 1 ? 'fx-tm-room' : 'fx-tm-shelf').text(label);
      const avail = n.x1 - n.x0 - 8;
      if (t.node().getComputedTextLength() > avail) { t.text(n.data.name.replace(/^.* · /, '')); if (t.node().getComputedTextLength() > avail) t.remove(); }
    });
    const leaves = svg.append('g').selectAll('g').data(root.leaves()).join('g').attr('transform', (n) => `translate(${n.x0},${n.y0})`).attr('data-area', (n) => n.data.area);
    leaves.append('rect').attr('width', (n) => Math.max(0, n.x1 - n.x0)).attr('height', (n) => Math.max(0, n.y1 - n.y0)).style('fill', (n) => areaColor(n.data.area)).attr('fill-opacity', 0.85).attr('rx', 2);
    leaves.each(function (n) {
      const w = n.x1 - n.x0, h = n.y1 - n.y0;
      if (w > 34 && h > 26) {
        const g = d3.select(this);
        const t = g.append('text').attr('x', 4).attr('y', 13).attr('class', 'fx-tm-leaf').text(n.data.name);
        if (t.node().getComputedTextLength() > w - 8) t.text(n.data.name.split(/[ ,]/)[0]);
        if (t.node().getComputedTextLength() > w - 8) t.remove();
        if (h > 40) g.append('text').attr('x', 4).attr('y', 27).attr('class', 'fx-tm-leaf fx-tm-num').text(n.value);
      }
    });
    leaves.on('pointermove', (e, n) => { const [x, y] = d3.pointer(e, el); tip.show([`${n.data.name}`, `${n.data.pos}`, `${it(n.value)} libri · ${Math.round((n.value / n.parent.value) * 100)}% dello scaffale`], x, y); })
      .on('pointerleave', () => tip.hide());
    FX.apply();
  });

  // ---------- Bolle degli autori
  dash.draw('bolle', (el) => {
    const d = dash.data('autori_bolle');
    if (failOrWait(el, d)) return;
    const W = Math.max(280, el.clientWidth), H = Math.max(320, Math.min(620, W * 0.75));
    const root = d3.pack().size([W, H]).padding(2)(d3.hierarchy({ children: d.data }).sum((x) => x.Libri || 0));
    el.replaceChildren();
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Autori con almeno tre libri, dimensione proporzionale al numero di libri');
    const tip = tooltip(el);
    const g = svg.selectAll('g').data(root.leaves()).join('g').attr('transform', (n) => `translate(${n.x},${n.y})`).attr('data-area', (n) => n.data.Area);
    const c = g.append('circle').style('fill', (n) => areaColor(n.data.Area)).attr('fill-opacity', 0.8).attr('r', (n) => n.r);
    if (!reduceMotion && !el.dataset.played) {
      el.dataset.played = '1';
      c.attr('r', 0).transition().duration(700).delay((n, i) => i * 8).ease(d3.easeCubicOut).attr('r', (n) => n.r);
    }
    g.each(function (n) {
      if (n.r < 17) return;
      const sur = n.data.Autore.split(',')[0].trim().split(' ').pop();
      const s = d3.select(this);
      const fs = Math.min(14, Math.max(9, n.r / 3.2));
      const t = s.append('text').attr('text-anchor', 'middle').attr('dy', n.r > 26 ? '-0.1em' : '0.35em').attr('class', 'fx-bub').style('font-size', `${fs}px`).text(sur);
      if (t.node().getComputedTextLength() > n.r * 1.9) { t.remove(); return; }
      if (n.r > 26) s.append('text').attr('text-anchor', 'middle').attr('dy', '1.1em').attr('class', 'fx-bub fx-bub-n').style('font-size', `${fs * 0.85}px`).text(n.data.Libri);
    });
    g.on('pointermove', (e, n) => { const [x, y] = d3.pointer(e, el); tip.show([n.data.Autore, `${n.data.Libri} libri · ${n.data.Area}`], x, y); }).on('pointerleave', () => tip.hide());
    FX.apply();
  });

  // ---------- Nuvola di punti: anno × pagine
  dash.draw('nuvola', (el) => {
    const d = dash.data('catalogo');
    if (failOrWait(el, d)) return;
    const pts = d.data.map((r) => ({ r, x: num(r.Anno), y: num(r.Pagine) })).filter((p) => p.x !== null && p.y !== null);
    const W = Math.max(280, el.clientWidth), H = Math.max(300, Math.min(460, W * 0.55));
    const m = { t: 10, r: 12, b: 30, l: 46 };
    const hash = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return ((h >>> 0) % 1000) / 1000 - 0.5; };
    const x = d3.scaleLinear().domain(d3.extent(pts, (p) => p.x)).nice().range([m.l, W - m.r]);
    const y = d3.scaleLog().domain([40, Math.max(2500, d3.max(pts, (p) => p.y))]).range([H - m.b, m.t]).clamp(true);
    pts.forEach((p) => { p.px = x(p.x + hash(p.r.Titolo) * 0.9); p.py = y(p.y); });
    el.replaceChildren();
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Ogni libro come punto: anno di edizione e numero di pagine');
    const xa = svg.append('g').attr('class', 'fx-axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(Math.max(3, Math.floor(W / 90))).tickFormat(d3.format('d')));
    const ya = svg.append('g').attr('class', 'fx-axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).tickValues([50, 100, 200, 500, 1000, 2000].filter((v) => v >= y.domain()[0] && v <= y.domain()[1])).tickFormat((v) => it(v)).tickSize(-(W - m.l - m.r)));
    ya.selectAll('line').style('stroke', 'var(--cds-chart-grid)'); ya.select('.domain').remove();
    xa.select('.domain').style('stroke', 'var(--cds-chart-axis)'); xa.selectAll('line').style('stroke', 'var(--cds-chart-axis)');
    svg.append('text').attr('class', 'fx-axlab').attr('x', m.l).attr('y', m.t + 2).attr('dx', 4).attr('dy', '0.8em').text('pagine (scala logaritmica)');
    svg.append('g').selectAll('circle').data(pts).join('circle').attr('cx', (p) => p.px).attr('cy', (p) => p.py).attr('r', W < 500 ? 2.4 : 3.2)
      .attr('data-area', (p) => p.r.Area).style('fill', (p) => areaColor(p.r.Area)).attr('fill-opacity', 0.7);
    const del = d3.Delaunay.from(pts, (p) => p.px, (p) => p.py);
    const tip = tooltip(el);
    const ring = svg.append('circle').attr('r', 6).attr('fill', 'none').style('stroke', 'var(--color-fg)').attr('stroke-width', 1.5).attr('visibility', 'hidden');
    svg.on('pointermove', (e) => {
      const [mx, my] = d3.pointer(e);
      const i = del.find(mx, my); const p = pts[i];
      if (!p || Math.hypot(p.px - mx, p.py - my) > 24) { tip.hide(); ring.attr('visibility', 'hidden'); return; }
      ring.attr('cx', p.px).attr('cy', p.py).attr('visibility', 'visible');
      const [hx, hy] = d3.pointer(e, el);
      tip.show([p.r.Titolo, p.r.Autore || 'autore non indicato', `${p.x} · ${it(p.y)} pagine`, `${p.r.Genere} · ${p.r.Posizione}`], hx, hy);
    }).on('pointerleave', () => { tip.hide(); ring.attr('visibility', 'hidden'); });
    FX.apply();
  });

  // ---------- Curva di Lorenz
  dash.draw('lorenz', (el) => {
    const d = dash.data('lorenz');
    if (failOrWait(el, d)) return;
    const W = Math.max(260, el.clientWidth), H = Math.min(320, Math.max(240, W * 0.7));
    const m = { t: 10, r: 14, b: 34, l: 40 };
    const x = d3.scaleLinear().domain([0, 100]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([0, 100]).range([H - m.b, m.t]);
    el.replaceChildren();
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Curva di concentrazione: quota di libri coperta dagli autori più presenti');
    const ya = svg.append('g').attr('class', 'fx-axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((v) => `${v}%`).tickSize(-(W - m.l - m.r)));
    ya.selectAll('line').style('stroke', 'var(--cds-chart-grid)'); ya.select('.domain').remove();
    const xa = svg.append('g').attr('class', 'fx-axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(5).tickFormat((v) => `${v}%`));
    xa.select('.domain').style('stroke', 'var(--cds-chart-axis)');
    svg.append('text').attr('class', 'fx-axlab').attr('x', (m.l + W - m.r) / 2).attr('y', H - 2).attr('text-anchor', 'middle').text('autori, dal più presente');
    svg.append('line').attr('x1', x(0)).attr('y1', y(0)).attr('x2', x(100)).attr('y2', y(100)).style('stroke', 'var(--cds-chart-reference)').attr('stroke-dasharray', '4 3');
    const area = d3.area().x((p) => x(p.Autori)).y0((p) => y(p.Autori)).y1((p) => y(p.Libri));
    svg.append('path').datum(d.data).attr('d', area).style('fill', dash.colors[0]).attr('fill-opacity', 0.15);
    svg.append('path').datum(d.data).attr('d', d3.line().x((p) => x(p.Autori)).y((p) => y(p.Libri))).attr('fill', 'none').style('stroke', dash.colors[0]).attr('stroke-width', 2);
    const tip = tooltip(el);
    const dot = svg.append('circle').attr('r', 4).style('fill', dash.colors[0]).attr('visibility', 'hidden');
    const bis = d3.bisector((p) => p.Autori).center;
    svg.on('pointermove', (e) => {
      const [mx] = d3.pointer(e); const p = d.data[bis(d.data, x.invert(mx))];
      if (!p) return;
      dot.attr('cx', x(p.Autori)).attr('cy', y(p.Libri)).attr('visibility', 'visible');
      const [hx, hy] = d3.pointer(e, el);
      tip.show([`Il primo ${Math.round(p.Autori)}% degli autori`, `scrive il ${Math.round(p.Libri)}% dei libri`], hx, hy);
    }).on('pointerleave', () => { tip.hide(); dot.attr('visibility', 'hidden'); });
  });

  // ---------- Varietà degli scaffali (lollipop)
  dash.draw('diversita', (el) => {
    const d = dash.data('diversita');
    if (failOrWait(el, d)) return;
    const rows = d.data;
    const W = Math.max(260, el.clientWidth), rowH = 26;
    const m = { t: 6, r: 40, b: 26, l: 100 };
    const H = m.t + m.b + rows.length * rowH;
    const x = d3.scaleLinear().domain([0, Math.ceil(d3.max(rows, (r) => r.Generi))]).range([m.l, W - m.r]);
    el.replaceChildren();
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Numero equivalente di generi per scaffale');
    const xa = svg.append('g').attr('class', 'fx-axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(5).tickSize(-(H - m.t - m.b)));
    xa.selectAll('line').style('stroke', 'var(--cds-chart-grid)'); xa.select('.domain').remove();
    const tip = tooltip(el);
    const g = svg.selectAll('g.row').data(rows).join('g').attr('class', 'row').attr('transform', (r, i) => `translate(0,${m.t + i * rowH + rowH / 2})`);
    g.append('text').attr('class', 'fx-lab').attr('x', m.l - 8).attr('dy', '0.35em').attr('text-anchor', 'end').text((r) => r.Posizione);
    g.append('line').attr('x1', x(0)).attr('x2', (r) => x(r.Generi)).style('stroke', dash.colors[1 % dash.colors.length]).attr('stroke-width', 2);
    g.append('circle').attr('cx', (r) => x(r.Generi)).attr('r', 6).style('fill', dash.colors[1 % dash.colors.length]);
    g.append('text').attr('class', 'fx-val').attr('x', (r) => x(r.Generi) + 10).attr('dy', '0.35em').attr('data-source', 'diversita').attr('data-field', 'Generi').attr('data-row', (r, i) => String(i)).text((r) => String(r.Generi).replace('.', ','));
    g.on('pointermove', (e, r) => { const [hx, hy] = d3.pointer(e, el); tip.show([r.Posizione, `${r.Distinti} generi diversi su ${r.Libri} libri`, `varietà pari a ${String(r.Generi).replace('.', ',')} generi in parti uguali`], hx, hy); }).on('pointerleave', () => tip.hide());
  });

  // ---------- Crescita del catalogo
  dash.draw('crescita', (el) => {
    const d = dash.data('crescita');
    if (failOrWait(el, d)) return;
    const pts = d.data.map((r) => ({ ...r, t: d3.utcParse('%Y-%m-%d')(r.Data) }));
    const W = Math.max(260, el.clientWidth), H = 230;
    const m = { t: 12, r: 16, b: 28, l: 46 };
    const x = d3.scaleUtc().domain(d3.extent(pts, (p) => p.t)).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([0, d3.max(pts, (p) => p.Totale)]).nice().range([H - m.b, m.t]);
    el.replaceChildren();
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Libri catalogati nel tempo');
    const mesi = d3.utcFormat('%b %Y');
    const MESI = { Jan: 'gen', Feb: 'feb', Mar: 'mar', Apr: 'apr', May: 'mag', Jun: 'giu', Jul: 'lug', Aug: 'ago', Sep: 'set', Oct: 'ott', Nov: 'nov', Dec: 'dic' };
    const fm = (t) => mesi(t).replace(/^[A-Za-z]{3}/, (s) => MESI[s] || s);
    const xa = svg.append('g').attr('class', 'fx-axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(Math.max(2, Math.floor(W / 110))).tickFormat(fm));
    xa.select('.domain').style('stroke', 'var(--cds-chart-axis)');
    const ya = svg.append('g').attr('class', 'fx-axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat((v) => it(v)).tickSize(-(W - m.l - m.r)));
    ya.selectAll('line').style('stroke', 'var(--cds-chart-grid)'); ya.select('.domain').remove();
    svg.append('path').datum(pts).attr('d', d3.area().curve(d3.curveStepAfter).x((p) => x(p.t)).y0(y(0)).y1((p) => y(p.Totale))).style('fill', dash.colors[2 % dash.colors.length]).attr('fill-opacity', 0.15);
    svg.append('path').datum(pts).attr('d', d3.line().curve(d3.curveStepAfter).x((p) => x(p.t)).y((p) => y(p.Totale))).attr('fill', 'none').style('stroke', dash.colors[2 % dash.colors.length]).attr('stroke-width', 2);
    const tip = tooltip(el);
    svg.selectAll('circle.pt').data(pts).join('circle').attr('class', 'pt').attr('cx', (p) => x(p.t)).attr('cy', (p) => y(p.Totale)).attr('r', 3.5).style('fill', dash.colors[2 % dash.colors.length]);
    const df = d3.utcFormat('%d/%m/%Y');
    const bis = d3.bisector((p) => p.t).center;
    svg.on('pointermove', (e) => { const [mx] = d3.pointer(e); const p = pts[bis(pts, x.invert(mx))]; if (!p) return; const [hx, hy] = d3.pointer(e, el); tip.show([df(p.t), `+${it(p.Nuovi)} libri`, `${it(p.Totale)} in totale`], hx, hy); })
      .on('pointerleave', () => tip.hide());
  });
})();
