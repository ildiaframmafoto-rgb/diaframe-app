// Diaframe · app per Windows e Mac
// Apre la versione pubblicata di Diaframe: ogni miglioria pubblicata arriva subito,
// senza reinstallare. Il guscio dell'app si aggiorna da solo dalle release di GitHub.
const { app, BrowserWindow, shell, Menu, dialog, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const SOLO_APP = fs.readFileSync(path.join(__dirname, 'solo-app.js'), 'utf8');

const APP_URL = 'https://ildiaframmafoto-rgb.github.io/diaframe-app/app/';
// Indirizzi che restano dentro la finestra di Diaframe (accesso a Claude compreso).
const INTERNI = [
  /^https:\/\/ildiaframmafoto-rgb\.github\.io\/diaframe-app(\/|$)/i,
  /^https:\/\/([a-z0-9-]+\.)*claude\.ai(\/|$)/i,
  /^https:\/\/([a-z0-9-]+\.)*claudeusercontent\.com(\/|$)/i,
  /^https:\/\/([a-z0-9-]+\.)*anthropic\.com(\/|$)/i,
  /^https:\/\/accounts\.google\.com(\/|$)/i,
  /^https:\/\/appleid\.apple\.com(\/|$)/i
];
const interno = (u) => INTERNI.some((r) => r.test(u));

let win = null;

/* ---------- cartelle dei documenti (FATTURE, CATALOGHI, DIAFRAME-CATALOGHI, IMPORT) ---------- */
const SOTTO = ['FATTURE', 'CATALOGHI', 'DIAFRAME-CATALOGHI', 'IMPORT'];
const cfgFile = () => path.join(app.getPath('userData'), 'cartelle.json');
function radice() {
  try { const c = JSON.parse(fs.readFileSync(cfgFile(), 'utf8')); if (c.cartella && fs.existsSync(c.cartella)) return c.cartella; } catch (e) {}
  return path.join(app.getPath('home'), 'Diaframe');
}
const dentro = (p) => { const r = path.resolve(radice()) + path.sep; const x = path.resolve(p); return x.startsWith(r); };
const daDiaframe = (e) => /^https:\/\/ildiaframmafoto-rgb\.github\.io\/diaframe-app\//i.test((e.senderFrame && e.senderFrame.url) || '');
function elenca() {
  const root = radice(), files = [];
  if (!fs.existsSync(root)) return { root, files, manca: true };
  const nomi = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory());
  for (const d of nomi) {
    const tipo = SOTTO.find((s) => s === d.name.toUpperCase().replace(/\s+/g, '-').replace('DIAFRAME-GATALOGHI', 'DIAFRAME-CATALOGHI'));
    if (!tipo) continue;
    const giro = (dir, prof) => {
      for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
        if (f.name.startsWith('.')) continue;
        const p = path.join(dir, f.name);
        if (f.isDirectory() && prof < 3) giro(p, prof + 1);
        else if (f.isFile()) { const st = fs.statSync(p); files.push({ cartella: tipo, nome: f.name, path: p, size: st.size, mtime: Math.round(st.mtimeMs) }); }
      }
    };
    giro(path.join(root, d.name), 0);
  }
  return { root, files };
}
ipcMain.handle('cartelle:elenco', (e) => daDiaframe(e) ? elenca() : { root: '', files: [] });
ipcMain.handle('cartelle:leggi', (e, p) => {
  if (!daDiaframe(e) || !dentro(p)) throw new Error('fuori dalla cartella');
  const b = fs.readFileSync(p); return new Uint8Array(b.buffer, b.byteOffset, b.byteLength);
});
// Mette il file in una sottocartella con il nome del fornitore (es. FATTURE/Cornici Incom). Non cancella nulla.
ipcMain.handle('cartelle:archivia', (e, p, sotto) => {
  if (!daDiaframe(e) || !dentro(p)) throw new Error('fuori dalla cartella');
  const nome = String(sotto || '').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60);
  if (!nome) return { path: p };
  let dir = path.dirname(p);
  if (path.basename(dir).toLowerCase() === nome.toLowerCase()) return { path: p, mtime: Math.round(fs.statSync(p).mtimeMs) };
  dir = path.join(dir, nome); fs.mkdirSync(dir, { recursive: true });
  let dest = path.join(dir, path.basename(p)), k = 2;
  while (fs.existsSync(dest)) { const x = path.parse(p); dest = path.join(dir, x.name + ' (' + k++ + ')' + x.ext); }
  fs.renameSync(p, dest);
  return { path: dest, mtime: Math.round(fs.statSync(dest).mtimeMs) };
});
// Backup del giorno in BACKUP (dentro la cartella dei documenti): un file al giorno, tiene gli ultimi 7. Cancella solo i propri backup.
const BK_RE = /^Diaframe-backup-\d{4}-\d{2}-\d{2}\.json$/;
ipcMain.handle('backup:salva', (e, testo) => {
  if (!daDiaframe(e) || typeof testo !== 'string' || testo.length > 300 * 1024 * 1024 || !testo.startsWith('{"formato":"diaframe-backup-1"')) throw new Error('backup non valido');
  const dir = path.join(radice(), 'BACKUP'); fs.mkdirSync(dir, { recursive: true });
  const d = new Date(), nome = 'Diaframe-backup-' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '.json';
  const dest = path.join(dir, nome), tmp = dest + '.tmp';
  fs.writeFileSync(tmp, testo); fs.renameSync(tmp, dest);
  const tutti = fs.readdirSync(dir).filter((f) => BK_RE.test(f)).sort();
  tutti.slice(0, Math.max(0, tutti.length - 7)).forEach((f) => { try { fs.unlinkSync(path.join(dir, f)); } catch (x) {} });
  return { path: dest, tenuti: Math.min(7, tutti.length) };
});
ipcMain.handle('cartelle:scegli', async (e) => {
  if (!daDiaframe(e)) return null;
  const r = await dialog.showOpenDialog(win, { title: 'Cartella dei documenti di Diaframe', message: 'Scegli la cartella che contiene FATTURE, CATALOGHI e DIAFRAME-CATALOGHI', properties: ['openDirectory', 'createDirectory'], defaultPath: radice() });
  if (r.canceled || !r.filePaths[0]) return null;
  fs.writeFileSync(cfgFile(), JSON.stringify({ cartella: r.filePaths[0] }));
  return r.filePaths[0];
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });
  app.whenReady().then(() => {
    creaMenu();
    creaFinestra();
    controllaAggiornamenti();
  });
}

function creaFinestra() {
  win = new BrowserWindow({
    width: 1320,
    height: 880,
    minWidth: 380,
    minHeight: 560,
    title: 'Diaframe',
    backgroundColor: '#000000',
    icon: path.join(__dirname, 'build', 'icon.png'),
    show: false,
    webPreferences: {
      partition: 'persist:diaframe',
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });
  win.once('ready-to-show', () => win.show());
  // Modifiche non ancora salvate su Firebase: chiede prima di chiudere.
  win.webContents.on('will-prevent-unload', e => {
    const r = dialog.showMessageBoxSync(win, { type: 'warning', buttons: ['Resta in Diaframe', 'Chiudi comunque'], defaultId: 0, cancelId: 0, message: 'Ci sono modifiche non ancora salvate', detail: 'Diaframe le sta ancora mandando a Firebase. Se chiudi adesso potrebbero andare perse.' });
    if (r === 1) e.preventDefault();
  });

  // Link esterni (fornitori, Google Calendar, ecc.) nel browser del computer.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (interno(url)) return { action: 'allow' };
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!interno(url)) { e.preventDefault(); if (/^https?:\/\//i.test(url)) shell.openExternal(url); }
  });
  // Senza internet: pagina di cortesia con «Riprova».
  win.webContents.on('did-fail-load', (_e, code, _desc, url, isMain) => {
    if (isMain && code !== -3) win.loadFile(path.join(__dirname, 'offline.html'), { query: { url: url || APP_URL } });
  });
  // Mostra solo Diaframe, senza l'interfaccia di Claude intorno.
  const inietta = () => { const u = win.webContents.getURL(); if (/^https:\/\/claude\.ai\//.test(u)) win.webContents.executeJavaScript(SOLO_APP).catch(() => {}); };
  win.webContents.on('did-finish-load', inietta);
  win.webContents.on('did-navigate-in-page', inietta);
  win.loadURL(APP_URL);
}

function creaMenu() {
  const mac = process.platform === 'darwin';
  const t = [
    ...(mac ? [{ label: 'Diaframe', submenu: [{ role: 'about', label: 'Informazioni su Diaframe' }, { type: 'separator' }, { role: 'hide', label: 'Nascondi Diaframe' }, { role: 'hideOthers', label: 'Nascondi altre' }, { type: 'separator' }, { role: 'quit', label: 'Esci da Diaframe' }] }] : []),
    { label: 'Modifica', submenu: [{ role: 'undo', label: 'Annulla' }, { role: 'redo', label: 'Ripeti' }, { type: 'separator' }, { role: 'cut', label: 'Taglia' }, { role: 'copy', label: 'Copia' }, { role: 'paste', label: 'Incolla' }, { role: 'selectAll', label: 'Seleziona tutto' }] },
    { label: 'Vista', submenu: [
      { label: 'Cartella dei documenti…', click: async () => { const r = await dialog.showOpenDialog(win, { title: 'Cartella dei documenti di Diaframe', properties: ['openDirectory', 'createDirectory'], defaultPath: radice() }); if (!r.canceled && r.filePaths[0]) fs.writeFileSync(cfgFile(), JSON.stringify({ cartella: r.filePaths[0] })); } },
      { label: 'Home di Diaframe', accelerator: 'CmdOrCtrl+H', click: () => win && win.loadURL(APP_URL) },
      { role: 'reload', label: 'Ricarica' },
      { type: 'separator' },
      { role: 'resetZoom', label: 'Dimensione reale' }, { role: 'zoomIn', label: 'Ingrandisci' }, { role: 'zoomOut', label: 'Riduci' },
      { type: 'separator' }, { role: 'togglefullscreen', label: 'Schermo intero' }
    ] },
    { label: 'Aiuto', submenu: [
      { label: 'Cerca aggiornamenti', click: () => controllaAggiornamenti(true) },
      { label: 'Versione ' + app.getVersion(), enabled: false }
    ] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(t));
}

function controllaAggiornamenti(manuale) {
  if (!app.isPackaged) return;
  let updater;
  try { updater = require('electron-updater').autoUpdater; } catch (e) { return; }
  updater.autoDownload = true;
  updater.on('update-downloaded', (info) => {
    dialog.showMessageBox(win, {
      type: 'info', buttons: ['Riavvia ora', 'Più tardi'], defaultId: 0,
      title: 'Aggiornamento pronto',
      message: 'È pronta la versione ' + info.version + ' dell\'app Diaframe.',
      detail: 'Si installa al riavvio.'
    }).then((r) => { if (r.response === 0) updater.quitAndInstall(); });
  });
  if (manuale) {
    updater.once('update-not-available', () => dialog.showMessageBox(win, { type: 'info', message: 'Hai già l\'ultima versione dell\'app.' }));
    updater.once('error', () => dialog.showMessageBox(win, { type: 'warning', message: 'Non riesco a controllare gli aggiornamenti adesso.' }));
  }
  updater.checkForUpdates().catch(() => {});
}
