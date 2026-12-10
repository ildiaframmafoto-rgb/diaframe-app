# Diaframe · istruzioni per Claude Code

Progetto di **Il Diaframma** (Avigliano, PZ): gestionale per la corniceria e la sua versione pubblica per i collaboratori.
Il titolare è Antonio, che scrive in italiano: rispondi sempre in italiano, in modo semplice e senza gergo tecnico.

## Le parti del progetto

| Cartella | Cos'è |
|---|---|
| `sorgenti/diaframe-completo/` | Diaframe **completo** (clienti, lavori, prezzi, magazzino, fatture). Vive come artifact su claude.ai: https://claude.ai/artifact/KYgVC4fMMSsT1LQX9JHR15 (slug `9630e30b-4ada-4fa4-b21b-ac7ce00e50f4`). I dati stanno nel database dell'artifact, non qui. |
| `docs/` | Il **sito** su GitHub Pages: https://ildiaframmafoto-rgb.github.io/diaframe-app/ |
| `docs/index.html` | Area riservata: accesso con credenziali, download, `#admin` amministrazione |
| `docs/app/` | Diaframe per i collaboratori, **senza prezzi**. È generato: non modificarlo a mano |
| `docs/data/` | File **cifrati** (AES-GCM): accessi, catalogo, versione. Li scrive il pannello `#admin`. Non toccarli |
| `docs/df.js` | Cifratura e sessione condivise dal sito |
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

## Regole

- Il sito e le app per i collaboratori **non devono mai mostrare prezzi, costi, giacenze, fornitori, clienti o lavori**. `costruisci_sito.py` li nasconde; l'esportazione del catalogo (Diaframe → Impostazioni → «Esporta il catalogo per il sito») li toglie dai dati.
- Non committare mai dati in chiaro, password, la chiave Android (`*.jks`) o chiavi GitHub.
- I secret Android sono nelle impostazioni del repository: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
- Stile grafico: impostazione Apple (barra traslucida, carattere di sistema, azzurro #0071e3, schede arrotondate) con alcuni movimenti alla Nike. Logo: `sorgenti/diaframe-completo/img/`.
