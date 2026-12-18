# La libreria di casa

Il sito della libreria di famiglia. Le pagine sono cinque:

- **Cerca:** trovi un libro per titolo o autore e vedi su quale scaffale si trova.
- **Scaffali:** ogni stanza disegnata come una libreria vera, un dorso per libro. Gli spazi tratteggiati sono i libri in prestito. Qui si creano anche stanze e scaffali nuovi.
- **Prestiti:** chi ha preso cosa e da quanto, con il diario di tutte le operazioni.
- **Aggiungi:** per inserire i libri nuovi.
- **Statistiche:** numeri e grafici sulla collezione.

Toccando un libro si apre la sua scheda. Da lì si può segnare "Lo prendo io", "L'ho rimesso a posto" oppure spostarlo su un altro scaffale.

**Come funziona.** Il sito sta su GitHub Pages ed è gratis. I dati stanno in un Foglio Google tuo, che resta privato: il sito lo legge e ci scrive passando da un piccolo script. Per vedere basta il link. Per salvare serve il codice di famiglia.

Servono circa 20 minuti, una volta sola. I passi vanno fatti in quest'ordine.

---

## Parte 1: il Foglio Google

1. Apri [drive.google.com](https://drive.google.com) con il tuo account Google.
2. Premi **+ Nuovo → Caricamento file** e scegli `Libreria - da importare in Google Fogli.xlsx`.
3. Fai doppio clic sul file caricato. Si apre in anteprima: in alto premi **Apri con Fogli Google**.
4. Premi **File → Salva come Fogli Google**. Si apre una copia nel formato di Google: d'ora in poi usa questa. Il file .xlsx su Drive puoi cancellarlo.
5. Rinomina il foglio, per esempio "Libreria di casa", cliccando sul titolo in alto a sinistra.
6. Controlla che in basso ci siano tre schede: **Catalogo** (i libri), **Storico** (il diario delle operazioni) e **Scaffali** (l'elenco di stanze e scaffali). Non rinominarle e non cambiare i titoli delle colonne nella prima riga.

## Parte 2: lo script che collega il sito al Foglio

1. Nel Foglio Google apri il menu **Estensioni → Apps Script**. Si apre una nuova scheda con un editor di codice.
2. In alto a sinistra clicca su "Progetto senza titolo" e chiamalo "Libreria".
3. Nell'editor c'è già un file `Codice.gs` con poche righe: selezionale tutte e cancellale.
4. Apri il file `google/Code.gs` di questa cartella con un editor di testo (Blocco note su Windows, TextEdit su Mac). Copia tutto e incollalo nell'editor di Apps Script.
5. Nella riga
   ```js
   const CODICE_FAMIGLIA = 'cambia-questo-codice';
   ```
   sostituisci `cambia-questo-codice` con il codice che darai alla famiglia, per esempio `scaffale-blu-1987`, lasciando gli apici. Cambialo **solo qui, nell'editor di Apps Script**: il file nella cartella del sito finirà su GitHub, dove è pubblico.
6. Premi l'icona del dischetto (**Salva progetto**).
7. In alto a destra premi **Esegui il deployment → Nuovo deployment**.
8. Accanto a "Seleziona tipo" premi l'ingranaggio e scegli **App web**. Poi compila così:
   - **Descrizione:** Libreria
   - **Esegui come:** *Io* (il tuo indirizzo)
   - **Chi ha accesso:** *Chiunque*
9. Premi **Esegui il deployment** e poi **Autorizza accesso**, scegliendo il tuo account.
   Google mostra l'avviso "Google non ha verificato questa app": compare perché lo script l'hai creato tu. Premi **Avanzate → Vai a Libreria (non sicuro) → Consenti**.
10. Copia l'**URL dell'app web**. È lungo e finisce con `/exec`. Tienilo da parte.
11. Per controllare, incolla l'URL nella barra del browser: deve comparire un testo che comincia con `{"ok":true,"catalogo":[{"Id":...`.

## Parte 3: il sito su GitHub

### 3a. Crea l'account e il repository

1. Vai su [github.com](https://github.com) e premi **Sign up**. Scegli il nome utente con cura: farà parte dell'indirizzo del sito, per esempio `rossi-famiglia.github.io`.
2. Una volta entrato, premi il **+** in alto a destra e poi **New repository**.
3. Compila così:
   - **Repository name:** `libreria`. Questo nome comparirà nell'indirizzo.
   - **Public**. Con il piano gratuito GitHub Pages funziona solo con i repository pubblici. Il Foglio Google resta comunque privato.
   - Lascia tutto il resto com'è e premi **Create repository**.

### 3b. Carica i file

1. Sul computer, estrai lo zip `libreria-di-casa-sito.zip`: ottieni una cartella `libreria-di-casa`.
2. Nella pagina del repository appena creato premi il link **uploading an existing file**.
3. Apri la cartella `libreria-di-casa`, seleziona **tutto quello che c'è dentro** (`index.html`, `README.md`, `css`, `js`, `google`) e trascinalo nella pagina di GitHub. Trascina il contenuto, non la cartella stessa.
4. Aspetta che la lista dei file finisca di caricarsi, poi premi **Commit changes** in fondo.

### 3c. Collega il sito allo script

1. Nel repository apri la cartella **js** e poi il file **config.js**.
2. Premi la matita in alto a destra (**Edit this file**).
3. Incolla l'URL della Parte 2 tra i due apici, così:
   ```js
   window.CONFIG = {
     API_URL: 'https://script.google.com/macros/s/AKfy.../exec',
   };
   ```
4. Premi **Commit changes…** e di nuovo **Commit changes**.

### 3d. Accendi GitHub Pages

1. Nel repository premi **Settings**, l'ingranaggio nella barra in alto.
2. Nel menu a sinistra premi **Pages**.
3. Alla voce **Build and deployment → Source** scegli **Deploy from a branch**.
4. Alla voce **Branch** scegli **main** e la cartella **/ (root)**, poi premi **Save**.
5. Aspetta uno o due minuti e ricarica la pagina. In alto compare "Your site is live at…" con l'indirizzo, per esempio `https://rossi-famiglia.github.io/libreria/`.

Apri l'indirizzo: devi vedere "Quale libro cerchi?" e il numero dei libri. Inserisci il codice di famiglia in fondo alla pagina, poi prova a prendere un libro e a rimetterlo a posto. Nel Foglio Google, alla scheda **Storico**, devono comparire due righe nuove.

Ora puoi mandare l'indirizzo e il codice di famiglia a chi vuoi. Sul telefono, "Aggiungi alla schermata Home" crea un'icona come quella di un'app.

---

## Uso di tutti i giorni

- **Trovare un libro:** scrivi in **Cerca** parte del titolo o il cognome dell'autore. Gli accenti non contano.
- **Prenderlo:** tocca il libro, scrivi il tuo nome e premi **Lo prendo io**.
- **Rimetterlo a posto:** apri la scheda del libro e premi **L'ho rimesso a posto**, oppure usa la pagina **Prestiti**.
- **Spostarlo:** nella scheda scegli il nuovo scaffale e premi **Sposta**. Per uno scaffale che non esiste ancora scegli "Nuova posizione…" e scrivi per esempio `Camera, Libreria D scaffale 1`.
- **Aggiungere un libro:** usa la pagina **Aggiungi**.
- **Creare una stanza o degli scaffali:** nella pagina **Scaffali** apri **Aggiungi una stanza o degli scaffali**. Scegli una stanza esistente o "Una stanza nuova…", poi una libreria esistente (per aggiungerle ripiani) o una libreria nuova, e quanti scaffali vuoi. Le librerie prendono le lettere A, B, C… e gli scaffali i numeri 1, 2, 3… Gli scaffali nuovi compaiono subito, vuoti, e si possono scegliere quando sposti o aggiungi un libro.
- **Eliminare uno scaffale creato per sbaglio:** sotto ogni scaffale vuoto c'è **Elimina questo scaffale**. Gli scaffali con dei libri non si possono eliminare: prima sposta i libri altrove.

Ogni telefono e computer ricorda il codice e il nome inseriti la prima volta.

## Correggere a mano

Il Foglio Google è il catalogo vero e proprio. Puoi correggere un genere, un autore o un titolo direttamente lì. Per togliere un libro cancella la sua riga. Il sito mostra le modifiche alla successiva apertura, oppure quando premi **Aggiorna i dati** in fondo alla pagina.

Se sposti un libro a mano nel Foglio, aggiorna insieme **Posizione** (per esempio `Studio · A1`), **Stanza**, **Libreria** e **Scaffale**. Non modificare mai la colonna **Id**. Puoi anche aggiungere scaffali a mano nella scheda **Scaffali**, scrivendo la posizione nello stesso formato.

## Se cambi lo script, per esempio il codice di famiglia

1. Modifica e salva in Apps Script.
2. Premi **Esegui il deployment → Gestisci deployment**.
3. Premi la matita, alla voce **Versione** scegli **Nuova versione** e premi **Esegui il deployment**.

L'URL resta lo stesso: il sito non va toccato.

## Se cambi il sito

Nel repository apri il file da cambiare, premi la matita, modifica e premi **Commit changes**. Il sito si aggiorna in un minuto o due. Se non vedi la modifica, ricarica la pagina con Ctrl+F5 (Cmd+Shift+R su Mac).

## Chi vede cosa

- **Chi ha l'indirizzo del sito** vede il catalogo, dove si trova ogni libro e chi l'ha preso. Il sito chiede ai motori di ricerca di non comparire nei risultati, ma l'indirizzo non è segreto: mandalo solo a chi vuoi.
- **Solo chi conosce il codice** può salvare. Il codice esiste solo dentro lo script.
- **Il Foglio Google resta privato.** Nessuno lo vede se non lo condividi tu.

## Problemi comuni

| Cosa vedi | Cosa fare |
|---|---|
| "Il sito non è ancora collegato al Foglio Google" | `js/config.js` non contiene l'URL, oppure la modifica non è stata salvata con "Commit changes". |
| "Non riesco a leggere il Foglio Google" | Apri l'URL dello script nel browser. Se ti chiede di accedere, nel deployment "Chi ha accesso" non è *Chiunque*: crea un nuovo deployment. |
| "Per salvare serve il codice di famiglia" anche se l'hai inserito | Il codice non coincide con quello dello script. Maiuscole e minuscole contano. |
| Hai cambiato lo script ma non succede nulla | Serve una **Nuova versione** del deployment: vedi sopra. |
| La pagina di GitHub dà errore 404 | Aspetta qualche minuto dopo aver attivato Pages e controlla che `index.html` sia nella cartella principale del repository, non dentro un'altra cartella. |

## Cosa c'è nella cartella

```
index.html              le pagine del sito
css/stile.css           colori e caratteri
js/config.js            l'indirizzo dello script (da compilare)
js/dash.js              carica i dati e tiene aggiornati i grafici
js/scaffali.js          ricerca e scaffali disegnati
js/gestione.js          scheda del libro, prestiti, spostamenti, libri nuovi
js/grafici.js           numeri e grafici della collezione
js/approfondimenti.js   curiosità e grafici avanzati
js/app.js               passaggio da una pagina all'altra
js/d3.min.js            libreria per i grafici (D3, licenza ISC)
google/Code.gs          lo script da incollare nel Foglio Google
```
