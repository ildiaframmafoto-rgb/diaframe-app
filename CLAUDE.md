# Diaframe · istruzioni per Claude Code

Progetto di **Il Diaframma** (Avigliano, PZ): gestionale per la corniceria e la sua versione pubblica per i collaboratori.
Il titolare è Antonio, che scrive in italiano: rispondi sempre in italiano, in modo semplice e senza gergo tecnico.
**Prima di ogni miglioria o modifica fai sempre domande a scelta multipla** (con l'opzione consigliata indicata) e procedi solo dopo le risposte di Antonio.

## Le parti del progetto

| Cartella | Cos'è |
|---|---|
| `sorgenti/diaframe-completo/` | **Sorgente** di Diaframe (clienti, lavori, prezzi, magazzino, fatture). La copia su claude.ai (slug `9630e30b-4ada-4fa4-b21b-ac7ce00e50f4`) è solo un archivio vecchio: non si usa più. |
| `docs/` | Il **sito** su GitHub Pages: https://ildiaframmafoto-rgb.github.io/diaframe-app/ |
| `docs/index.html` | Area riservata: accesso e download delle app |
| `docs/app/` | Diaframe sul sito. È **generato** da `strumenti/costruisci_sito.py`: non modificarlo a mano |
| `docs/fb.js` | Archivio su Firebase (Firestore), accesso con nome utente, ruoli, vista «Accessi», catalogo senza prezzi |
| `docs/firebase-config.js` | Configurazione pubblica del progetto Firebase |
| `firestore.rules` | Regole di sicurezza da incollare in Firebase → Firestore → Regole |
| `storage.rules` | Regole dei file (foto aste, fatture e cataloghi originali) da incollare in Firebase → Storage → Regole |
| `preload.js` | Ponte dell'app Mac/PC verso la cartella dei documenti (di solito `~/Diaframe` con FATTURE, CATALOGHI, DIAFRAME-CATALOGHI, IMPORT) |
| `strumenti/estrai_catalogo.py` | Ricava aste, misure e foto da un catalogo PDF (Incom, Salvadori) e prepara il file `.json` da importare in Diaframe |
| `main.js`, `offline.html`, `package.json` | App Windows e Mac (Electron) |
| `capacitor.config.json`, `android-src/` | App Android (Capacitor) |
| `.github/workflows/` | `release.yml` costruisce le tre app; `mac.yml` solo il Mac |
| `strumenti/costruisci_sito.py` | Rigenera `docs/app/index.html` da `sorgenti/diaframe-completo/index.html` |

## Come si lavora

1. **Modifiche a Diaframe**: modifica `sorgenti/diaframe-completo/index.html`.
   - Per aggiornare la versione completa su Claude, ripubblica quel file nell'artifact con lo strumento degli artifact (se disponibile in questa sessione), oppure chiedi ad Antonio di farlo da una chat di Claude.
   - Poi esegui `python3 strumenti/costruisci_sito.py` e committa `docs/app/`: il sito e le app si aggiornano da soli.
2. **Nuova versione delle app** (solo se cambiano icona, nome, menu, indirizzo): aumenta `version` in `package.json`, committa, e avvia il workflow «Nuova versione di Diaframe» (Actions → Run workflow). Gli installer finiscono nella release `v<versione>` con nomi fissi (`Diaframe-Setup.exe`, `Diaframe-mac.dmg`, `Diaframe-android.apk`), quindi i link `releases/latest/download/…` del sito restano validi.
3. Se il Mac resta in coda, avvia «Solo app per Mac» indicando la versione.

## Fatture e cataloghi

- **Fatture dei fornitori**: «Carico merce» le legge da sola (XML, anteprima HTML della fattura elettronica, PDF con righe «codice descrizione quantità prezzo [sconto] importo»), anche più di una insieme. Il carico aumenta le giacenze, aggiorna i costi e dà il prezzo alle aste «da prezzare». L'originale va su Firebase Storage (`fatture/<fornitore>/…`) se Storage è attivo.
- **Cataloghi**: `python3 strumenti/estrai_catalogo.py <pdf> incom|salvadori <uscita>` poi si impacchetta in `{formato:'diaframe-catalogo-1', fornitore, ditta, piva, catalogo, aste:[…foto in data URL]}` e si importa da «Articoli e aste» → «Importa catalogo», oppure si mette in `~/Diaframe/IMPORT` e l'app Mac lo propone da sola.
- **Sincronizza catalogo** (Articoli): Diaframe legge da solo il PDF nel browser (`catPdfRead`, copia di prova in `strumenti/catpdf.js`): Incom, Salvadori (novità e catalogo generale) e Paglia (indice per referenza + quote del disegno; le quote doppie del PDF si scartano) collaudati, altri fornitori con lettura generica «da verificare». Il PDF va su Storage (`cataloghi/pdf/`), le aste in «Cataloghi fornitori» (`catAdd`), poi messaggio in basso (nessuna notifica né permesso del browser: su richiesta di Antonio). Si importano una alla volta (`catOne`, `catMan:true`).
- Le aste importate senza prezzo hanno `daPrezzare:true`; il codice del fornitore è in `codForn` (Incom: «I» + serie + finitura senza «/»). `ckFind` e `ckSerie` abbinano le righe delle fatture.

## Prezzi

- **Listino 2** (privati) è il prezzo **IVA inclusa**: si calcola da solo dal costo, `costo × 2 + IVA`, arrotondato ai 50 centesimi (`l2From`), ogni volta che cambia il costo (scheda, «Prezza» in blocco, carico merce). Gli articoli hanno `l2iva:true`; il banco usa `unitPrice` (netto = Listino 2 / (1+IVA)) e poi aggiunge l'IVA, quindi il totale torna uguale. Per mostrare un prezzo usa `unitShow`/`l2Iva`.
- **Listino 1** (rivenditori) è senza IVA e lo scrive Antonio.

## Archivio e permessi

- I dati stanno su **Firebase** (Firestore). Accesso con nome utente → `login/{utente}` dà l'indirizzo interno `…@utenti.diaframe.app`.
- Ruoli in `ruoli/{uid}`: `admin` (tutto + «Accessi»), `completo` (prezzi, clienti, lavori, magazzino), `catalogo` (solo configuratore, catalogo, prova a parete e galleria, **senza prezzi**), `cliente` (con `cli` = id della scheda in Clienti: catalogo, configuratore, prova a parete e galleria **con il prezzo al pubblico**, più «I miei lavori» e «Chiedi al negozio»), `revocato`.
- **Vista cliente**: legge solo `vetrina/` (articoli con giacenza > 0, prezzo e non «da prezzare»; `pr2` = Listino 2 IVA inclusa, `giac` sempre 1, niente costi/fornitori/quantità), `vetrina_info/studio` (dati del negozio e impostazioni di calcolo), `miei/{cli}` (copia ridotta dei suoi lavori) e le sue `richieste/`. `fb.js` aggiorna vetrina (`vetSync`) a ogni salvataggio di un articolo e `miei` (`miSync`) a ogni salvataggio di un lavoro; «Aggiorna catalogo pubblico» in Accessi rigenera tutto (`vetAll`). Le richieste arrivano nella pagina «Richieste» (studio), «Apri al banco» le carica nel banco con il cliente già scelto.
- **«Prova una cornice» senza accesso (ospite)**: pulsante nella pagina d'accesso o indirizzo `…/app/?prova` (QR da stampare). Accesso anonimo di Firebase (`signInAnonymously`, sessione che finisce chiudendo la scheda), `FB_ROLE='ospite'`, `html.guest.ospite`, `window.OSPITE`: Home, Galleria, Banco, Catalogo, Prova a parete. **Prezzi**: al banco solo una forbice indicativa «da … a … €» (±10% arrotondato ai 5 €, regalo compreso, `ospForbice`/`ospPrezzo` nella barra, «confermato in negozio»), mai il prezzo esatto a schermo; «scegli la cornice» se manca la cornice e «su richiesta» se un materiale scelto non ha prezzo (`ospSenzaPrezzo`: le aste «da prezzare» non hanno `pr2` in `pubblico`); la guida di benvenuto non compare a ospiti e clienti; nessun prezzo nel catalogo; le opere in galleria mostrano il loro prezzo (`.gpr`). Legge solo `pubblico/` (aste e opere con giacenza > 0, `pubProj` = `catProj` senza preferiti, `giac` sempre 1, `pr2` Listino 2 IVA inclusa solo se `vetOk`; mai costi, fornitori, quantità) e `pubblico_info/studio` (`PUB_S()` = impostazioni della vetrina); `fb.js` li aggiorna con `pubSync`/`pubInfo` e «Aggiorna catalogo pubblico» (`vetAll`). Il banco resta sul dispositivo. «Chiedi al negozio» chiede nome, telefono e consenso (`fbReqOspite`): massimo 3 richieste al giorno per dispositivo con il contatore `limiti/{uid}` scritto nello stesso invio; le regole (`richiestaOspite`) accettano solo i campi previsti. Nella pagina «Richieste» compaiono con «senza accesso» e il telefono. Serve l'accesso anonimo attivo in Firebase → Authentication.
- Chi ha il ruolo `catalogo` legge solo `catalogo/` e `catalogo_info/`: copie senza prezzi che `fb.js` aggiorna a ogni salvataggio di un articolo. Le regole in `firestore.rules` impediscono il resto: se aggiungi collezioni, aggiornale.

## Regole

- **Versione dei dati (`ts`)**: in `clienti`, `fornitori`, `articoli`, `commesse`, `ordini`, `carichi` Firebase accetta una modifica solo se `ts` è più alto di quello salvato (`firestore.rules`). L'app lo fa da sola con `setGuard` in `save()`; chi modifica i dati da fuori (console, REST) deve aumentare `ts`. Niente cache persistente di Firestore e niente conversioni automatiche all'avvio: un dispositivo con dati vecchi non deve mai riscriverli. Il recupero point-in-time (7 giorni) è attivo.

- **Foto**: le foto degli articoli sono file WebP su Storage (`aste/<id>/…`), con miniatura in `fotoT`; nell'articolo resta solo il collegamento. `save()` carica da solo ogni foto nuova (`fotoUp`); «Accessi» → «Alleggerisci l'archivio» sposta quelle rimaste come testo. Non rimettere foto in data URL nei documenti.
- **Fluidità**: elenchi a blocchi (`LIM`, `BLIM`), ricerca con attesa (`FT`), tendina clienti riempita all'apertura (`cliFill`), ridisegni di Firebase raggruppati (`fbRender`). Registro dei tempi di apertura in «Accessi».

- Per il ruolo `catalogo` **non devono mai comparire prezzi, costi, giacenze, fornitori, clienti o lavori**: né a schermo (CSS `html.guest`) né nei dati (`catProj` in `fb.js`).
- Non committare mai dati in chiaro, password, la chiave Android (`*.jks`) o chiavi GitHub.
- I secret Android sono nelle impostazioni del repository: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
- **Impostazioni → «Scarica Diaframe»** (`dlSect`): link fissi `releases/latest/download/…` per Mac, Windows, Android e il sito per iPhone; la versione si legge da GitHub, «Questo dispositivo» evidenziato, «Copia i link da mandare».
- **Modifica di un lavoro**: ogni riga fatta al banco salva la configurazione in `cfg` (`bCfg`); «Modifica» nella riga (`rowEdit`) la riapre al banco con `B.edit`, e «Aggiorna lavoro n. X» (`rowUpd`) sostituisce la riga. Se il lavoro è già scaricato, il magazzino si corregge con la differenza dei materiali. Le righe vecchie senza `cfg` si ricostruiscono dalla descrizione (`cfgFromRow`).
- **Impostazioni → «Settaggi»**: «Prezzi e calcolo» (IVA, manodopera, sfrido…), «Materiali predefiniti del banco» (`S.bStart` = righe di partenza di «Ricomincia», `S.catDef` = articolo proposto per ogni voce, letti da `bStart()`/`catDef()`; mai usare `CATDEF` direttamente; se il codice di fabbrica non è in archivio `DEFFIND` cerca l'articolo giusto, per il vetro «FLOAT 2MM CHIARO» V02). I vetri del banco sono solo lastre (`isGlass`: sezione vetro, non a pezzo né a metro). e «Confezione regalo» (`S.regS1`/`regS2` soglie in cm sul lato lungo esterno, `S.regInc`/`regBus` = prezzi IVA inclusa per piccola/media/grande). Al banco `B.regalo={inc,bus}` entra in `calc()` (`k.reg`) e nella descrizione; nel lavoro «+ Confezione regalo» aggiunge una riga. I clienti la vedono solo se i prezzi ci sono.
- **Anteprima della confezione regalo** (`giftSVG`, al banco anche per i clienti), proposta «B · Illustrazione elegante» scelta da Antonio: pacco in vista 3/4 (fronte, fianco, lato superiore) con la carta vera `img/carta.webp` (foglio da 32,04 × 20,02 cm, scala reale in cm), grinze leggere `img/pieghe.webp`, rilievo della cornice sotto la carta, pieghe e nastro adesivo sul fianco, **nastro rosso** verticale (niente bollino); busta disegnata in plastica grigio chiaro con manico fustellato e la grafica delle buste piccole `img/grafica-busta.webp`; il pacco entra tra retro e davanti della busta e spunta dall'alto. Fondo chiaro con cerchio rosato. Movimento con SMIL (`giftSVG(b,k,{an:true})`): la carta si piega sulla cornice (foglio sotto, lembo sinistro, lembo destro, chiusure, nastro rosso, poi lo spessore), quindi il pacco scende nella busta aperta e la plastica si assesta; `giftDur` dà la durata. Sul computer si vede nell'anteprima in alto (`GIFTANIM`, `GIFTEND` la rimette ferma); sullo **smartphone** (≤860px, `giftPhone`) compare per 3-4 secondi a tutto schermo con sfondo sfocato (`giftOverlay`, `#giftOv`, tocco per chiudere). Toccando Incarto/Busta la pagina **non si sposta**: `regT` tiene ferma la sezione «Confezione regalo». Gli id dentro `giftSVG` devono restare tutti diversi (un id doppio annulla il ritaglio dei lembi). «Vedi la cornice / Vedi il regalo» (`GIFTVIEW`).
- **Foto delle aste caricate a mano**: da ora (non sulle aste già in archivio, su richiesta di Antonio) `seamStrip` in `efDraw` le ripulisce da sola: luce uniforme lungo la striscia, estremi scuri tagliati, estremi uniti con una sfumatura; l'articolo ha `fotoSeam:true` e `photoMould`/le miniature la ripetono dritta, senza specchio (le foto vecchie e quelle dei cataloghi restano a specchio). Nella scheda «Usa la foto originale / Ripulisci la foto» (`EF.raw`).
- **Salvataggio**: ogni modifica (articoli, lavori, clienti, carico merce…) va subito su Firebase e arriva in tempo reale sugli altri dispositivi. Ogni scrittura dell'adattatore in `fb.js` passa da `svTrack` (conteggio `SV`). Nella tendina «Menu» c'è «Salva e verifica» (`salvaTutto`): manda subito il banco (`bFlush`), aspetta la conferma di Firebase (fino a 20 s) e mostra lo stato con il pallino (`#svSt`: verde salvato, arancione in corso, rosso errore). Se ci sono scritture in sospeso (`svBusy`) il browser e «Esci» chiedono conferma; nell'app Mac/PC l'avviso arriva da `main.js` (`will-prevent-unload`) solo dalla versione con `avvisoUscita` in `preload.js`.
- **WhatsApp «Pronto da ritirare»**: quando un lavoro passa a «Pronto da ritirare» (`setStato`), `waOpen` apre WhatsApp (`wa.me`, numero da `waNum`, prefisso 39 se manca) con il messaggio già scritto (`waMsg`: nome, «il suo lavoro è pronto da ritirare presso …», saldo se c'è, **senza numero del lavoro**); Antonio preme solo Invia. Ogni avviso si registra in `c.wa` (orari) e nel lavoro compare «Avvisato su WhatsApp il …» con «Rimanda su WhatsApp» (`waSend`). Non è un invio automatico via API (scelta di Antonio).
- Gli elenchi a blocchi caricano altre righe solo dal pulsante `button.more[data-a=more]`: non usare la classe `more` per altro (faceva ridisegnare il banco all'infinito).
- **Menù in alto**: solo Home, Banco, Lavori, Clienti, Articoli (`NAVMAIN`); le altre sezioni, Guida ed Esci stanno nella tendina «Menu» (`#navMenu`), che prende il nome della sezione aperta. Con 6 sezioni o meno (ruolo `catalogo`) restano tutte nella barra.
- Stile grafico: impostazione Apple (barra traslucida, carattere di sistema, azzurro #0071e3, schede arrotondate) con alcuni movimenti alla Nike. Logo: `sorgenti/diaframe-completo/img/`.
