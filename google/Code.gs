/**
 * La mia libreria di casa — collegamento tra il sito e il Foglio Google.
 *
 * 1. Cambia il codice di famiglia qui sotto (chi lo conosce può salvare modifiche).
 * 2. Distribuisci > Nuova distribuzione > App web
 *    Esegui come: Me  ·  Chi ha accesso: Chiunque
 * 3. Copia l'URL dell'app web in js/config.js del sito.
 *
 * Il foglio deve avere tre schede: "Catalogo", "Storico" e "Scaffali", con le intestazioni nella prima riga.
 */

const CODICE_FAMIGLIA = 'cambia-questo-codice';

const FOGLIO_CATALOGO = 'Catalogo';
const FOGLIO_STORICO = 'Storico';
const FOGLIO_SCAFFALI = 'Scaffali';
const MAX_LEN = 200;

// ---------- Lettura (pubblica): restituisce catalogo e storico
function doGet() {
  try {
    return json_({ ok: true, catalogo: leggi_(FOGLIO_CATALOGO), storico: leggi_(FOGLIO_STORICO).slice(-500), scaffali: esiste_(FOGLIO_SCAFFALI) ? leggi_(FOGLIO_SCAFFALI) : [] });
  } catch (err) {
    return json_({ ok: false, errore: 'lettura', dettaglio: String(err) });
  }
}

// ---------- Scrittura (con codice)
function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, errore: 'richiesta' }); }
  if (!req || String(req.codice || '') !== CODICE_FAMIGLIA) return json_({ ok: false, errore: 'codice' });
  if (req.azione === 'verifica') return json_({ ok: true });

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return json_({ ok: false, errore: 'occupato' });
  try {
    switch (req.azione) {
      case 'presta': return json_(presta_(req));
      case 'restituisci': return json_(restituisci_(req));
      case 'sposta': return json_(sposta_(req));
      case 'aggiungi': return json_(aggiungi_(req));
      case 'crea_scaffali': return json_(creaScaffali_(req));
      case 'elimina_scaffale': return json_(eliminaScaffale_(req));
      default: return json_({ ok: false, errore: 'azione' });
    }
  } catch (err) {
    return json_({ ok: false, errore: 'scrittura', dettaglio: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function presta_(req) {
  const persona = testo_(req.persona);
  if (!persona) return { ok: false, errore: 'dati' };
  const r = trova_(req.id);
  if (!r) return { ok: false, errore: 'libro' };
  if (r.oggetto.PrestatoA) return { ok: false, errore: 'gia_prestato', riga: r.oggetto };
  const oggi = oggi_();
  scriviCampi_(r, { PrestatoA: persona, PrestatoDal: oggi });
  const evento = registra_({ Azione: 'prestito', Id: r.oggetto.Id, Titolo: r.oggetto.Titolo, Autore: r.oggetto.Autore, Persona: persona, Da: r.oggetto.Posizione });
  return { ok: true, riga: trova_(req.id).oggetto, evento: evento };
}

function restituisci_(req) {
  const r = trova_(req.id);
  if (!r) return { ok: false, errore: 'libro' };
  const persona = r.oggetto.PrestatoA;
  scriviCampi_(r, { PrestatoA: '', PrestatoDal: '' });
  const evento = registra_({ Azione: 'restituzione', Id: r.oggetto.Id, Titolo: r.oggetto.Titolo, Autore: r.oggetto.Autore, Persona: persona, A: r.oggetto.Posizione });
  return { ok: true, riga: trova_(req.id).oggetto, evento: evento };
}

function sposta_(req) {
  const p = posizione_(req.posizione);
  if (!p) return { ok: false, errore: 'dati' };
  const r = trova_(req.id);
  if (!r) return { ok: false, errore: 'libro' };
  const da = r.oggetto.Posizione;
  scriviCampi_(r, p);
  const nuovi = registraPosizione_(p);
  const evento = registra_({ Azione: 'spostamento', Id: r.oggetto.Id, Titolo: r.oggetto.Titolo, Autore: r.oggetto.Autore, Da: da, A: p.Posizione });
  return { ok: true, riga: trova_(req.id).oggetto, evento: evento, scaffali: nuovi };
}

function aggiungi_(req) {
  const titolo = testo_(req.titolo);
  const p = posizione_(req.posizione);
  if (!titolo || !p) return { ok: false, errore: 'dati' };
  const anno = parseInt(req.anno, 10), pagine = parseInt(req.pagine, 10);
  const genere = testo_(req.genere) || 'Altro / varie';
  const nuovo = Object.assign({
    Id: 'n' + Date.now(),
    Titolo: titolo,
    Autore: testo_(req.autore),
    Genere: genere,
    Area: AREE_[genere] || 'Altro',
    Editore: testo_(req.editore),
    Anno: anno > 1400 && anno < 2100 ? anno : '',
    Pagine: pagine > 0 && pagine < 20000 ? pagine : '',
    Lingua: testo_(req.lingua) || 'Italiano',
    Doppione: '',
    Mancanti: '',
    Inserito: oggi_(),
    PrestatoA: '',
    PrestatoDal: '',
  }, p);
  const sh = foglio_(FOGLIO_CATALOGO);
  const intest = intestazioni_(sh);
  sh.appendRow(intest.map(function (h) { return nuovo[h] !== undefined ? nuovo[h] : ''; }));
  const nuovi = registraPosizione_(p);
  const evento = registra_({ Azione: 'aggiunta', Id: nuovo.Id, Titolo: titolo, Autore: nuovo.Autore, A: p.Posizione });
  return { ok: true, riga: trova_(nuovo.Id).oggetto, evento: evento, scaffali: nuovi };
}

// ---------- Stanze e scaffali
// Tutte le posizioni conosciute: quelle registrate nella scheda Scaffali e quelle dei libri
function posizioniNote_() {
  const m = {};
  leggi_(FOGLIO_CATALOGO).forEach(function (r) { if (r.Posizione) m[r.Posizione] = { Stanza: r.Stanza, Libreria: r.Libreria, Scaffale: r.Scaffale, Posizione: r.Posizione }; });
  if (esiste_(FOGLIO_SCAFFALI)) leggi_(FOGLIO_SCAFFALI).forEach(function (r) { if (r.Posizione) m[r.Posizione] = r; });
  return Object.keys(m).map(function (k) { return m[k]; });
}
function registraPosizione_(p) {
  if (!esiste_(FOGLIO_SCAFFALI)) return [];
  const gia = leggi_(FOGLIO_SCAFFALI).some(function (r) { return r.Posizione === p.Posizione; });
  if (gia) return [];
  const riga = { Stanza: p.Stanza, Libreria: p.Libreria, Scaffale: p.Scaffale, Posizione: p.Posizione, Creato: oggi_() };
  const sh = foglio_(FOGLIO_SCAFFALI);
  sh.appendRow(intestazioni_(sh).map(function (h) { return riga[h] !== undefined ? riga[h] : ''; }));
  return [riga];
}
// req: stanza (esistente o nuova), libreria ('' o 'nuova' per una libreria nuova, altrimenti per esempio 'Libreria B'), quanti (1-20)
function creaScaffali_(req) {
  let stanza = testo_(req.stanza).replace(/[·,]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!stanza) return { ok: false, errore: 'dati' };
  stanza = stanza.charAt(0).toUpperCase() + stanza.slice(1);
  const quanti = Math.max(1, Math.min(20, parseInt(req.quanti, 10) || 1));
  const note = posizioniNote_().filter(function (r) { return String(r.Stanza).toLowerCase() === stanza.toLowerCase(); });
  if (note.length) stanza = note[0].Stanza;
  let lettera;
  const libReq = testo_(req.libreria);
  if (!libReq || libReq === 'nuova') {
    const usate = note.map(function (r) { return String(r.Libreria || '').replace('Libreria ', ''); }).filter(function (x) { return /^[A-Z]$/.test(x); });
    lettera = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter(function (c) { return usate.indexOf(c) < 0; })[0];
    if (!lettera) return { ok: false, errore: 'dati' };
  } else {
    lettera = libReq.replace('Libreria ', '').toUpperCase();
    if (!/^[A-Z]$/.test(lettera)) return { ok: false, errore: 'dati' };
  }
  const libreria = 'Libreria ' + lettera;
  const max = note.filter(function (r) { return r.Libreria === libreria; }).reduce(function (m, r) { return Math.max(m, Number(r.Scaffale) || 0); }, 0);
  const sh = foglio_(FOGLIO_SCAFFALI);
  const intest = intestazioni_(sh);
  const creati = [];
  for (let i = 1; i <= quanti; i++) {
    const n = max + i;
    const riga = { Stanza: stanza, Libreria: libreria, Scaffale: n, Posizione: stanza + ' · ' + lettera + n, Creato: oggi_() };
    sh.appendRow(intest.map(function (h) { return riga[h] !== undefined ? riga[h] : ''; }));
    creati.push(riga);
  }
  const descr = creati.length === 1 ? creati[0].Posizione : creati[0].Posizione + ' – ' + lettera + creati[creati.length - 1].Scaffale;
  const evento = registra_({ Azione: 'nuovo_scaffale', A: descr, Titolo: '' });
  return { ok: true, scaffali: creati, evento: evento };
}
// Elimina uno scaffale solo se è vuoto
function eliminaScaffale_(req) {
  const pos = testo_(req.posizione);
  if (!pos) return { ok: false, errore: 'dati' };
  const occupato = leggi_(FOGLIO_CATALOGO).some(function (r) { return r.Posizione === pos; });
  if (occupato) return { ok: false, errore: 'non_vuoto' };
  const sh = foglio_(FOGLIO_SCAFFALI);
  const intest = intestazioni_(sh);
  const col = intest.indexOf('Posizione');
  const vals = sh.getDataRange().getValues();
  for (let i = vals.length - 1; i >= 1; i--) {
    if (String(vals[i][col]) === pos) sh.deleteRow(i + 1);
  }
  const evento = registra_({ Azione: 'scaffale_eliminato', Da: pos, Titolo: '' });
  return { ok: true, rimosso: pos, evento: evento };
}

// ---------- Utilità
function esiste_(nome) { return !!SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nome); }
const AREE_ = {
  'Narrativa': 'Letteratura', 'Poesia': 'Letteratura', 'Teatro': 'Letteratura', 'Classici greci e latini': 'Letteratura', 'Ragazzi e fantasy': 'Letteratura',
  'Filosofia': 'Pensiero', 'Religione e spiritualità': 'Pensiero', 'Psicologia e psicanalisi': 'Pensiero',
  'Storia, politica e società': 'Storia e società', 'Biografie e memorie': 'Storia e società', 'Viaggi': 'Storia e società',
  'Scienze e matematica': 'Scienze e medicina', 'Medicina': 'Scienze e medicina',
  'Scolastici e manuali': 'Studio e critica', 'Critica letteraria e linguistica': 'Studio e critica',
  'Arte, musica e spettacolo': 'Arte e musica', 'Altro / varie': 'Altro',
};

function foglio_(nome) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nome);
  if (!sh) throw new Error('Manca la scheda ' + nome);
  return sh;
}
function intestazioni_(sh) {
  return sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (h) { return String(h).trim(); });
}
function valore_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, Session.getScriptTimeZone(), v.getHours() || v.getMinutes() ? 'yyyy-MM-dd HH:mm' : 'yyyy-MM-dd');
  return v;
}
function leggi_(nome) {
  const sh = foglio_(nome);
  const dati = sh.getDataRange().getValues();
  if (dati.length < 2) return [];
  const intest = dati[0].map(function (h) { return String(h).trim(); });
  return dati.slice(1).filter(function (r) { return r.some(function (c) { return c !== ''; }); }).map(function (r) {
    const o = {};
    intest.forEach(function (h, i) { if (h) o[h] = valore_(r[i]); });
    if (o.Id !== undefined) o.Id = String(o.Id);
    return o;
  });
}
function trova_(id) {
  const sh = foglio_(FOGLIO_CATALOGO);
  const intest = intestazioni_(sh);
  const col = intest.indexOf('Id');
  const n = sh.getLastRow() - 1;
  if (col < 0 || n < 1) return null;
  const ids = sh.getRange(2, col + 1, n, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) {
      const riga = i + 2;
      const vals = sh.getRange(riga, 1, 1, intest.length).getValues()[0];
      const o = {};
      intest.forEach(function (h, j) { if (h) o[h] = valore_(vals[j]); });
      o.Id = String(o.Id);
      return { sh: sh, riga: riga, intest: intest, oggetto: o };
    }
  }
  return null;
}
function scriviCampi_(r, campi) {
  Object.keys(campi).forEach(function (k) {
    const c = r.intest.indexOf(k);
    if (c >= 0) r.sh.getRange(r.riga, c + 1).setValue(campi[k]);
  });
}
function registra_(e) {
  const sh = foglio_(FOGLIO_STORICO);
  const intest = intestazioni_(sh);
  const ev = Object.assign({ Data: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm') }, e);
  sh.appendRow(intest.map(function (h) { return ev[h] !== undefined && ev[h] !== null ? ev[h] : ''; }));
  ev.id = 's' + sh.getLastRow();
  return ev;
}
// Testo pulito: niente formule (=, +, -, @ iniziali), lunghezza limitata
function testo_(v) {
  let s = String(v === undefined || v === null ? '' : v).replace(/[\r\n\t]+/g, ' ').trim().slice(0, MAX_LEN);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}
function oggi_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
}
// "Studio · A1" oppure "Camera, Libreria D scaffale 1" oppure "Camera"
function posizione_(v) {
  const t = testo_(v);
  if (!t) return null;
  let m = /^(.*) · ([A-Za-z]+)(\d+)$/.exec(t);
  if (!m) {
    const m2 = /^(.*?),?\s*Libreria\s+([A-Za-z]+)\s*(?:scaffale|ripiano)?\s*(\d+)$/i.exec(t);
    if (m2) m = [null, m2[1].trim(), m2[2], m2[3]];
  }
  if (m) {
    const stanza = m[1].charAt(0).toUpperCase() + m[1].slice(1);
    const lib = m[2].toUpperCase();
    return { Stanza: stanza, Libreria: 'Libreria ' + lib, Scaffale: Number(m[3]), Posizione: stanza + ' · ' + lib + m[3] };
  }
  const s = t.charAt(0).toUpperCase() + t.slice(1);
  return { Stanza: s, Libreria: '', Scaffale: '', Posizione: s };
}
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
