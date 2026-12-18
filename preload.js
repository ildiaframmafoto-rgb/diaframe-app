// Diaframe · ponte tra la pagina di Diaframe e le cartelle del Mac/PC.
// La pagina può solo elencare, leggere e archiviare i file della cartella dei documenti scelta (di solito ~/Diaframe).
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('diaframeMac', {
  list: () => ipcRenderer.invoke('cartelle:elenco'),
  read: (p) => ipcRenderer.invoke('cartelle:leggi', p),
  archivia: (p, sotto) => ipcRenderer.invoke('cartelle:archivia', p, sotto),
  pick: () => ipcRenderer.invoke('cartelle:scegli'),
  backup: (testo) => ipcRenderer.invoke('backup:salva', testo),
  avvisoUscita: true
});
