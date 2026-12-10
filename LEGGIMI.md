# Diaframe · app per Windows, Mac e Android

Questo progetto crea le app installabili di **Diaframe**, il gestionale della corniceria Il Diaframma.

Le app sono un "guscio": aprono la versione pubblicata di Diaframe
(`https://claude.ai/artifact/KYgVC4fMMSsT1LQX9JHR15`). Per questo:

- **le migliorie a Diaframe arrivano subito** su tutti i computer e telefoni, senza reinstallare nulla;
- l'archivio (clienti, articoli, lavori) è uno solo, quello dello studio;
- si entra con il proprio account Claude, che Antonio deve aver invitato a Diaframe.

## Cosa contiene

| File | A cosa serve |
|---|---|
| `main.js` | La finestra dell'app per Windows e Mac (Electron) |
| `offline.html` | Pagina mostrata quando manca internet |
| `capacitor.config.json` | L'app per Android (Capacitor) |
| `build/`, `resources/` | Icona dell'app e schermata iniziale |
| `.github/workflows/release.yml` | Costruisce gli installer su GitHub a ogni nuova versione |

## Pubblicare una nuova versione delle app

Serve solo quando cambia il guscio (icona, nome, menu). Le migliorie a Diaframe **non** lo richiedono.

1. In `package.json` aumenta `"version"`, per esempio da `1.0.0` a `1.0.1`.
2. Crea su GitHub una release con il tag `v1.0.1` (oppure chiedi a Claude Code di farlo).
3. In circa 15 minuti GitHub prepara:
   - `Diaframe-Setup-1.0.1.exe` per Windows;
   - `Diaframe-1.0.1-mac.dmg` per Mac;
   - `Diaframe-1.0.1-android.apk` per Android.
4. Copia i link dei tre file nel portale **Diaframe · Download riservato**, scheda «Versione e download», e premi «Pubblica la versione».

Le app per Windows e Mac già installate si aggiornano da sole: al riavvio propongono «Riavvia ora».

## Firma dell'app Android

Perché gli aggiornamenti Android si installino sopra la versione precedente, l'APK va firmato sempre con la stessa chiave.
Nelle impostazioni del repository → *Secrets and variables* → *Actions* servono questi quattro valori:

- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

Senza questi valori viene creato un APK di prova, che funziona ma non si aggiorna sopra quello vecchio.
**Conserva la chiave in un posto sicuro**: se la perdi, le app Android vanno disinstallate e reinstallate.

## iPhone e iPad

Apple non permette di installare app fuori dall'App Store senza un account sviluppatore.
Su iPhone e iPad Diaframe si usa da Safari, con «Aggiungi alla schermata Home»: si apre a schermo intero con la sua icona e si aggiorna da sola.

## Avvisi alla prima apertura

Gli installer non sono firmati con un certificato a pagamento. Per questo:

- **Windows** può mostrare «Windows ha protetto il PC»: scegli *Ulteriori informazioni* → *Esegui comunque*;
- **Mac**, la prima volta: clic destro sull'app → *Apri* → *Apri*.

Per togliere questi avvisi servono un certificato di firma Windows e un account Apple Developer (99 € l'anno).
