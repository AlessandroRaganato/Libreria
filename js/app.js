// Navigazione tra le pagine del sito (indirizzi con #)
(function () {
  const S = window.LIB;
  const PAGINE = ['cerca', 'scaffali', 'prestiti', 'aggiungi', 'statistiche'];
  let attuale = null;
  function vai() {
    const [p, sub] = decodeURIComponent(location.hash.replace(/^#/, '')).split('/');
    const pagina = PAGINE.includes(p) ? p : 'cerca';
    document.querySelectorAll('[data-page]').forEach((s) => { s.hidden = s.getAttribute('data-page') !== pagina; });
    document.querySelectorAll('[data-nav]').forEach((a) => {
      if (a.getAttribute('data-nav') === pagina) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    if (pagina === 'scaffali' && sub) window.LBS.stanza = sub;
    if (pagina === 'statistiche') {
      const s = sub === 'curiosita' ? 'curiosita' : 'collezione';
      document.querySelectorAll('[data-subpage]').forEach((d) => { d.hidden = d.getAttribute('data-subpage') !== s; });
      document.querySelectorAll('[data-sub]').forEach((a) => {
        if (a.getAttribute('data-sub') === s) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
    }
    const titoli = { cerca: 'Cerca', scaffali: 'Scaffali', prestiti: 'Prestiti', aggiungi: 'Aggiungi un libro', statistiche: 'Statistiche' };
    document.title = `${titoli[pagina]} · La libreria di casa`;
    if (window.LBG) window.LBG.chiudi();
    const cambio = attuale !== pagina;
    attuale = pagina;
    requestAnimationFrame(() => {
      S.runAll();
      if (cambio) window.scrollTo(0, 0);
      if (cambio && pagina === 'cerca') { const i = document.getElementById('cerca-input'); if (i && window.matchMedia('(pointer: fine)').matches) i.focus(); }
    });
  }
  window.addEventListener('hashchange', vai);
  vai();
})();
