/* Diaframe sul sito: archivio su Firebase, accesso con nome utente e password, ruoli.
   Si carica prima dello script principale di Diaframe e ne sostituisce il collegamento all'archivio. */
const FBV = 'https://www.gstatic.com/firebasejs/10.14.1/';
const EMAIL_DOM = '@utenti.diaframe.app';
let FBX = null, FB_ROLE = null, FB_USER = null, FB_ME = null, FB_BOOT = false;
/* misura delle fasi di apertura (per capire dove si perde tempo; si legge in «Accessi») */
const FASI = []; let FASIOK = false;
function fase(n) { if (FASIOK || FASI.some(f => f.n === n)) return; FASI.push({ n, s: Math.round(performance.now() / 100) / 10 }); }
function fasiSalva() { if (FASIOK) return; FASIOK = true; try { const nv = performance.getEntriesByType('navigation')[0]; if (nv && nv.domContentLoadedEventEnd) FASI.unshift({ n: 'Pagina scaricata', s: Math.round(nv.domContentLoadedEventEnd / 100) / 10 }); FASI.sort((a, b) => a.s - b.s); const L = JSON.parse(localStorage.getItem('f28fasi') || '[]'); L.push({ d: Date.now(), w: innerWidth, f: FASI.slice() }); localStorage.setItem('f28fasi', JSON.stringify(L.slice(-5))); } catch (e) {} }
/* «Prova una cornice» senza accesso: indirizzo …/app/?prova (link e QR code) */
let FB_PROVA = /[?&]prova\b/.test(location.search);
/* «Scrivici» senza accesso: indirizzo …/app/?scrivi o pulsante nella pagina d'accesso (accesso anonimo solo in memoria, nessuna entrata nell'app) */
let FB_SCRIVI = /[?&]scrivi\b/.test(location.search);
/* buono del volantino: il QR porta …/app/?prova&buono=CODICE e il codice resta scritto sul dispositivo */
try { const m = location.search.match(/[?&]buono=([A-Za-z0-9_-]{2,20})/); if (m) localStorage.setItem('f28buono', m[1].toUpperCase()); } catch (e) {}
function buonoMio() { try { return localStorage.getItem('f28buono') || ''; } catch (e) { return ''; } }
/* a ospiti e clienti con il buono salvato: un messaggio di benvenuto una volta per sessione */
function buonoBenvenuto() {
  if (!(window.OSPITE || window.CLI) || typeof buonoOk !== 'function') return;
  try { if (sessionStorage.getItem('f28buonoV')) return; } catch (e) {}
  const c = buonoMio(); if (!c || !buonoOk() || c !== buonoS().cod) return;
  try { sessionStorage.setItem('f28buonoV', '1'); } catch (e) {}
  toast('Buono ' + c + ' attivo: ' + buonoTxt() + '. Lo usi con «Chiedi al negozio».');
  clearTimeout(toast.t); toast.t = setTimeout(() => { $('#toast').hidden = true; }, 9000);
}
let MIEI = [], RICH = [], FB_RQ = null, RICH_IDS = null;
/* avviso allo studio quando arriva una richiesta nuova mentre Diaframe è aperto (il numero resta su «Richieste» nel Menu) */
function rqAvviso() {
  const N = RICH.filter(r => r.stato === 'nuova' && RICH_IDS && !RICH_IDS.has(r.id));
  RICH_IDS = new Set(RICH.map(r => r.id));
  if (N.length) toast(N.length > 1 ? N.length + ' nuove richieste: le trovi in Menu → Richieste' : 'Nuova richiesta da ' + (N[0].nome || N[0].cliNome || 'un cliente') + ': la trovi in Menu → Richieste');
}

async function fbLoad() {
  if (FBX) return FBX;
  const cfg = window.DIAFRAME_FB;
  if (!cfg || !cfg.apiKey) throw new Error('config');
  fase('Inizio collegamento');
  const [A, U, F] = await Promise.all([import(FBV + 'firebase-app.js'), import(FBV + 'firebase-auth.js'), import(FBV + 'firebase-firestore.js')]);
  fase('Programmi di Firebase scaricati');
  const app = A.initializeApp(cfg);
  /* App Check: Firebase riconosce solo le richieste che arrivano dal vero sito di Diaframe (reCAPTCHA invisibile, nessun clic) */
  const ACK = window.DIAFRAME_APPCHECK;
  if (ACK && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && location.protocol === 'https:') {
    try { const C = await import(FBV + 'firebase-app-check.js'); C.initializeAppCheck(app, { provider: new C.ReCaptchaEnterpriseProvider(ACK), isTokenAutoRefreshEnabled: true }); }
    catch (e) { console.warn('App Check non attivo', e); }
    fase('Controllo App Check avviato');
  }
  let fs;
  /* niente copia salvata sul dispositivo: un telefono o un Mac rimasto spento giorni non deve mai riscrivere dati vecchi */
  try { fs = F.initializeFirestore(app, { localCache: F.memoryLocalCache() }); }
  catch (e) { fs = F.getFirestore(app); }
  try { indexedDB.deleteDatabase('firestore/[DEFAULT]/' + cfg.projectId + '/main'); } catch (e) {}
  FBX = { A, U, F, app, auth: U.getAuth(app), fs, cfg };
  return FBX;
}

/* Adattatore con la stessa forma del database di Claude usato da Diaframe. */
function fbAdapter() {
  const { F, fs } = FBX;
  const snapDoc = s => ({ exists: s.exists(), id: s.id, data: () => s.data() });
  const docApi = path => {
    const ref = F.doc(fs, path);
    return {
      set: v => svTrack(F.setDoc(ref, JSON.parse(JSON.stringify(v)))),
      /* scrive solo se nessun altro dispositivo ha cambiato il documento nel frattempo */
      setGuard: v => svTrack(F.runTransaction(fs, async t => {
        const s = await t.get(ref);
        const cur = s.exists() ? (+s.data().ts || 0) : 0;
        if (cur > (+v.ts || 0)) { const e = new Error('conflict'); e.code = 'conflict'; e.server = { ...s.data(), id: s.id }; throw e; }
        const o = JSON.parse(JSON.stringify({ ...v, ts: Math.max(Date.now(), cur + 1) }));
        t.set(ref, o); return o.ts;
      })),
      delete: () => svTrack(F.deleteDoc(ref)),
      get: async () => snapDoc(await F.getDoc(ref)),
      onSnapshot: (cb, err) => F.onSnapshot(ref, s => cb(snapDoc(s)), err)
    };
  };
  return {
    doc: docApi,
    collection: c => ({
      doc: id => docApi(c + '/' + id),
      onSnapshot: (cb, err) => F.onSnapshot(F.collection(fs, c), { includeMetadataChanges: true }, s => cb({ docs: s.docs.map(snapDoc), fromCache: s.metadata.fromCache }), err)
    })
  };
}

const fbEmail = u => DF.norm(u).replace(/[^a-z0-9._-]/g, '') + EMAIL_DOM;

async function fbFindEmail(u) {
  const { F, fs } = FBX;
  const s = await F.getDoc(F.doc(fs, 'login/' + DF.norm(u)));
  return s.exists() ? s.data().email : null;
}

/* ---------- collegamento ---------- */
async function connect() {
  try { await fbLoad(); }
  catch (e) { return fbScreen(e.message === 'config' ? 'Il sito non è ancora collegato al suo archivio.' : 'Non riesco a raggiungere l\'archivio: controlla la connessione e riprova.', 'msg'); }
  const { U } = FBX;
  U.onAuthStateChanged(FBX.auth, async user => {
    fase(user ? 'Accesso riconosciuto' : 'Nessun accesso salvato');
    if (FB_BOOT) return;
    if (FB_SCRIVI && (!user || user.isAnonymous)) {
      if (!user) { try { await U.setPersistence(FBX.auth, U.inMemoryPersistence); await U.signInAnonymously(FBX.auth); } catch (e) { FB_SCRIVI = false; fbLoginScreen('Il modulo per scriverci non è disponibile in questo momento: chiama lo studio.'); } return; }
      FB_USER = user; return fbScrivi();
    }
    if (!user && FB_PROVA) { FB_PROVA = false; try { await U.setPersistence(FBX.auth, U.browserSessionPersistence); await U.signInAnonymously(FBX.auth); return; } catch (e) { return fbLoginScreen('La prova senza accesso non è disponibile in questo momento.'); } }
    if (!user) { FB_USER = null; let m = ''; try { if (sessionStorage.getItem('f28uscito')) { m = 'Sei uscito da Diaframe su tutti i dispositivi: rientra con nome utente e password.'; sessionStorage.removeItem('f28uscito'); } } catch (e) {} return fbLoginScreen(m); }
    FB_USER = user;
    if (user.isAnonymous) { FB_ME = {}; FB_ROLE = 'ospite'; return fbStart(); }
    try {
      const { F, fs } = FBX;
      const s = await F.getDoc(F.doc(fs, 'ruoli/' + user.uid));
      FB_ME = s.exists() ? s.data() : null;
      FB_ROLE = FB_ME && FB_ME.ruolo;
      fase('Permessi letti');
      if (!FB_ROLE || FB_ROLE === 'revocato') { await U.signOut(FBX.auth); return fbLoginScreen('Questo accesso non è più attivo. Chiedi allo studio.'); }
      fbStart();
    } catch (e) { fbScreen('Non riesco a leggere i tuoi permessi: riprova fra poco.', 'msg'); }
  });
}

/* gli archivi arrivano insieme all'apertura: un solo disegno per fotogramma */
let FBR = 0, FBT = false;
/* registro dei tempi di apertura su questo dispositivo (ultimi 12) */
/* Copia completa dei dati (solo amministratore): da «Accessi» e, sull'app del Mac, ogni giorno in ~/Diaframe/BACKUP (ultimi 7) */
const bkOggi = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const bkNome = () => 'Diaframe-backup-' + bkOggi() + '.json';
function bkDati() { const dati = {}; COLS.forEach(c => { dati[c] = D[c]; }); dati.richieste = RICH; return JSON.stringify({ formato: 'diaframe-backup-1', creato: new Date().toISOString(), studio: S, dati }); }
let BKF = false;
async function fbAutoBk() { if (BKF || FB_ROLE !== 'admin' || !window.diaframeMac || typeof window.diaframeMac.backup !== 'function' || !loaded.S || !COLS.every(c => loaded[c])) return; if (ls.get('f28bk', '') === bkOggi()) return; BKF = true; try { const r = await window.diaframeMac.backup(bkDati()); ls.set('f28bk', bkOggi()); toast('Backup del giorno salvato nella cartella Diaframe/BACKUP'); } catch (e) { BKF = false; } }
function fbTempo() { if (FBT || !COLS.every(c => loaded[c])) return; FBT = true; fase('Tutto l\'archivio arrivato'); setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(() => { fase('Pagina disegnata con i dati'); fasiSalva(); })), 0); const sec = Math.round(performance.now() / 100) / 10; try { const L = JSON.parse(localStorage.getItem('f28tempi') || '[]'); L.push({ d: Date.now(), s: sec }); localStorage.setItem('f28tempi', JSON.stringify(L.slice(-12))); } catch (e) {} }
function fbFasiHTML() { let L = []; try { L = JSON.parse(localStorage.getItem('f28fasi') || '[]'); } catch (e) {} if (!L.length) return ''; const x = L[L.length - 1], dt = new Date(x.d); let p = 0; const n = v => String(v).replace('.', ','); return `<details style="margin:-10px 0 18px;font-size:13px"><summary class="mute">Ultima apertura nel dettaglio (${dt.toLocaleDateString('it-IT')} ${dt.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}, ${x.w <= 860 ? 'telefono' : 'computer'})</summary><table style="margin-top:6px;border-collapse:collapse">${x.f.map(f => { const d = Math.round((f.s - p) * 10) / 10; p = f.s; return `<tr><td style="padding:2px 12px 2px 0">${esc(f.n)}</td><td style="text-align:right;padding:2px 12px 2px 0"><b>${n(f.s)} s</b></td><td class="mute" style="text-align:right">+${n(d)} s</td></tr>`; }).join('')}</table></details>`; }
function fbTempiHTML() { let L = []; try { L = JSON.parse(localStorage.getItem('f28tempi') || '[]'); } catch (e) {} if (!L.length) return ''; const m = L.reduce((a, x) => a + x.s, 0) / L.length; return `<p class="mute" style="font-size:13px;margin:-6px 0 18px">Velocità su questo dispositivo: dati pronti in media in <b>${String(Math.round(m * 10) / 10).replace('.', ',')} s</b> (ultime ${L.length} aperture: ${L.slice(-6).map(x => String(x.s).replace('.', ',') + ' s').join(' · ')})</p>`; }
function fbRender() { if (FBR) return; FBR = requestAnimationFrame(() => { FBR = 0; render(); }); }
/* Se il canale continuo di Firebase si inceppa (capitava sul telefono: archivio fermo 30 s), dopo 4 s senza dati
   si chiude e si riapre l'archivio con il collegamento semplice (long polling), sempre in tempo reale. */
let FB_GOT = false, FB_LP = false, FB_WD = 0, FB_GEN = 0;
function fbGot() { if (FB_GOT) return; FB_GOT = true; clearTimeout(FB_WD); }
async function fbSwitch() {
  if (FB_GOT || FB_LP || navigator.onLine === false || !FBX) return;
  FB_LP = true; FB_GEN++;
  fase('Archivio fermo dopo 4 s: passo al collegamento semplice');
  try { await FBX.F.terminate(FBX.fs); } catch (e) {}
  try { FBX.fs = FBX.F.initializeFirestore(FBX.app, { localCache: FBX.F.memoryLocalCache(), experimentalForceLongPolling: true }); }
  catch (e) { console.warn('Collegamento semplice non disponibile', e); return; }
  if (FB_USER) fbStart();
}
function fbStart() {
  clearTimeout(FB_WD); if (!FB_GOT && !FB_LP) FB_WD = setTimeout(fbSwitch, 4000);
  const GEN = FB_GEN, errT = m => e => { if (GEN === FB_GEN) toast(m); };
  fase('Diaframe aperto');
  document.getElementById('glog')?.remove();
  const { F, fs } = FBX;
  BANCO_DOC = 'banchi/' + FB_USER.uid;
  document.documentElement.classList.toggle('guest', FB_ROLE === 'catalogo' || FB_ROLE === 'ospite');
  document.documentElement.classList.toggle('ospite', FB_ROLE === 'ospite');
  /* «Altri materiali» del banco: solo l'amministratore */
  window.ADMIN = FB_ROLE === 'admin';
  window.OSPITE = FB_ROLE === 'ospite';
  document.documentElement.classList.toggle('cli', FB_ROLE === 'cliente');
  window.CLI = FB_ROLE === 'cliente';
  document.documentElement.classList.toggle('isadmin', FB_ROLE === 'admin');
  window.GUEST = FB_ROLE === 'catalogo' || FB_ROLE === 'ospite';
  /* ospiti e clienti: niente Home né Catalogo (scelta di Antonio del 01/01/2027): la pagina iniziale è la schermata Opere / Su misura / Pronte */
  const keep = FB_ROLE === 'catalogo' ? ['home', 'galleria', 'banco', 'pronte', 'valestra', 'catalogo', 'prova'] : FB_ROLE === 'ospite' ? ['galleria', 'banco', 'pronte', 'valestra', 'prova'] : FB_ROLE === 'cliente' ? ['galleria', 'banco', 'pronte', 'valestra', 'prova', 'miei'] : null;
  if (FB_ROLE === 'cliente' && !VIEWS.some(v => v[0] === 'miei')) VIEWS.push(['miei', 'I miei lavori']);
  if (['admin', 'completo'].includes(FB_ROLE) && !VIEWS.some(v => v[0] === 'richieste')) VIEWS.splice(VIEWS.findIndex(v => v[0] === 'clienti') + 1, 0, ['richieste', 'Richieste']);
  if (!VIEWS.some(v => v[0] === 'galleria')) VIEWS.splice(1, 0, ['galleria', 'Galleria']);
  if (FB_ROLE === 'admin' && !VIEWS.some(v => v[0] === 'accessi')) VIEWS.push(['accessi', 'Accessi']);
  if (keep) VIEWS.splice(0, VIEWS.length, ...VIEWS.filter(v => keep.includes(v[0])));
  if (typeof view === 'string' && view !== 'inizio' && !view.startsWith('lavoro-') && !VIEWS.some(v => v[0] === view)) view = VIEWS.some(v => v[0] === 'home') ? 'home' : 'inizio';
  db = fbAdapter();
  if (FB_ROLE === 'ospite') {
    /* senza accesso: solo le aste disponibili, senza prezzi, costi, giacenze, fornitori, clienti o lavori; il banco resta sul dispositivo */
    mode = 'guest'; setStore(); B.listino = 2; B.cliente = '';
    F.onSnapshot(F.collection(fs, 'pubblico'), s => { fbGot(); D.articoli = s.docs.map(d => noCat({ ...d.data(), id: d.id })); window.PUBLOAD = 1; fbRender(); }, errT('Catalogo non disponibile'));
    F.onSnapshot(F.doc(fs, 'pubblico_info/studio'), s => { if (s.exists()) { S = { ...DEF, ...s.data() }; render(); setTimeout(buonoBenvenuto, 3600); } }, () => {});
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
    return render();
  }
  if (FB_ROLE === 'catalogo') {
    mode = 'guest'; setStore();
    F.onSnapshot(F.collection(fs, 'catalogo'), s => { fbGot(); D.articoli = s.docs.map(d => noCat({ ...d.data(), id: d.id })); fbRender(); }, errT('Catalogo non disponibile'));
    F.onSnapshot(F.doc(fs, 'catalogo_info/studio'), s => { if (s.exists()) { S = { ...DEF, ...s.data() }; fbCheckOut(); render(); } }, () => {});
    db.doc(BANCO_DOC).onSnapshot(s => { if (s.exists) { const d = s.data(); if (d.dev !== DEV && (+d.ts || 0) > (+B.ts || 0)) { B = { ...d, righe: (d.righe || []).map(r => ({ ...r })) }; render(); } } }, () => {});
    return render();
  }
  if (FB_ROLE === 'cliente') {
    mode = 'guest'; setStore(); B.listino = 2; B.cliente = '';
    F.onSnapshot(F.collection(fs, 'vetrina'), s => { fbGot(); D.articoli = s.docs.map(d => noCat({ ...d.data(), id: d.id })); window.PUBLOAD = 1; fbRender(); }, errT('Catalogo non disponibile'));
    F.onSnapshot(F.doc(fs, 'vetrina_info/studio'), s => { if (s.exists()) { S = { ...DEF, ...s.data() }; fbCheckOut(); render();  setTimeout(buonoBenvenuto, 3600); } }, () => {});
    if (FB_ME.cli) F.onSnapshot(F.doc(fs, 'miei/' + FB_ME.cli), s => { MIEI = s.exists() ? (s.data().lavori || []) : []; if (view === 'miei') render(); }, () => {});
    F.onSnapshot(F.query(F.collection(fs, 'richieste'), F.where('uid', '==', FB_USER.uid)), s => { RICH = s.docs.map(d => ({ ...d.data(), id: d.id })); if (view === 'miei') render(); }, () => {});
    db.doc(BANCO_DOC).onSnapshot(s => { if (s.exists) { const d = s.data(); if (d.dev !== DEV && (+d.ts || 0) > (+B.ts || 0)) { B = { ...d, righe: (d.righe || []).map(r => ({ ...r })), listino: 2, cliente: '' }; render(); } } }, () => {});
    return render();
  }
  mode = 'db'; setStore();
  F.onSnapshot(F.collection(fs, 'richieste'), s => { RICH = s.docs.map(d => ({ ...d.data(), id: d.id })); rqAvviso(); window.RICH_N = RICH.filter(r => r.stato === 'nuova').length; rqPulisci(); fbRender(); }, () => {});
  COLS.forEach(c => db.collection(c).onSnapshot(s => { if (s.fromCache && loaded[c]) return; if (!s.fromCache) { fbGot(); fase('Arrivati: ' + c); } D[c] = s.docs.map(d => noCat({ ...d.data(), id: d.id })); if (!s.fromCache) loaded[c] = 1; fbTempo(); fbAutoBk(); fbRender(); }, errT('Errore archivio: ' + c)));
  db.doc(BANCO_DOC).onSnapshot(s => { if (!s.exists) return; const d = s.data(); if (d.dev !== DEV && (+d.ts || 0) > (+B.ts || 0)) { B = { ...d, righe: (d.righe || []).map(r => ({ ...r })) }; ls.set('f28banco', B); if (view === 'banco' || view === 'prova') render(); } }, () => {});
  db.doc('config/studio').onSnapshot(s => { if (s.exists) S = { ...DEF, ...s.data() }; loaded.S = 1; fbCheckOut(); fbAutoBk(); render(); }, () => {});
  if (FB_ROLE === 'admin') F.onSnapshot(F.collection(fs, 'ruoli'), s => { FB_UTENTI = s.docs.map(d => ({ ...d.data(), uid: d.id })); if (view === 'accessi') render(); }, () => {});
}

/* ---------- catalogo pubblico, senza prezzi, per chi ha solo il catalogo ---------- */
const CAT_K = ['cod', 'des', 'um', 'larg', 'tinta', 'stile', 'essenza', 'sez', 'autore', 'tecnica', 'tiratura', 'misure', 'nuovo', 'fotoAR', 'foto', 'pref', 'anno', 'operaW', 'operaH', 'operaCornice', 'operaParete', 'operaSala', 'fotoCat', 'operaAR', 'fotoT', 'profFoto', 'profH', 'profB', 'fotoSeam', 'telaio', 'tser', 'lung', 'tipoAcc', 'artigiano', 'lama', 'lungT', 'manico', 'serieN', 'incis', 'ctipo', 'sog', 'coll', 'creato'];
/* nelle copie pubbliche (catalogo, vetrina, pubblico) la descrizione non nomina i fornitori */
const FORN_GEN = /^(arte|legno|oro|argento|cornici|cornice|srl|s\.r\.l\.?|spa|s\.p\.a\.?|snc|sas|trade|group|italia|di|e|&)$/i;
function fornParole() { const w = new Set(['incom', 'paglia', 'salvadori', 'mascagni', 'pozzi', 'vetrotecni', 'nielsen', 'larson', 'roma moulding']); (D.fornitori || []).forEach(f => [f.sigla].forEach(x => String(x || '').split(/\s+/).forEach(p => { p = p.replace(/[^\p{L}\p{N}'-]/gu, ''); if (p.length >= 4 && !FORN_GEN.test(p)) w.add(p.toLowerCase()); }))); return [...w]; }
function senzaForn(t) { let s = String(t || ''); fornParole().forEach(p => { s = s.replace(new RegExp('(^|[^\\p{L}])' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=$|[^\\p{L}])', 'giu'), '$1'); }); return s.replace(/\(\s*\)/g, '').replace(/\s+([,.)])/g, '$1').replace(/\(\s+/g, '(').replace(/\s{2,}/g, ' ').trim(); }
function catProj(a) { const o = {}; CAT_K.forEach(k => { if (a[k] != null && a[k] !== '') o[k] = a[k]; }); if (o.des && sezOf(a) !== 'opere') o.des = senzaForn(o.des) || o.cod; o.sez = sezOf(a); if (o.sez === 'opere') o.giac = +a.giac > 0 ? 1 : 0; return o; }
function catSync(a) { if (mode !== 'db' || !FBX || !a || !a.id) return; FBX.F.setDoc(FBX.F.doc(FBX.fs, 'catalogo/' + a.id), JSON.parse(JSON.stringify(catProj(a)))).catch(() => {}); vetSync(a); pubSync(a); }
/* ---------- «Prova una cornice» senza accesso: solo aste e opere disponibili in negozio, senza prezzi né quantità ---------- */
/* le aste senza prezzo (né Listino 2) non si mostrano agli ospiti; «da prezzare» vuol dire solo che manca il Listino 1 */
const vlPriv = a => a && sezOf(a) === 'coltelli' && a.ctipo === 'priv';
const pubOk = a => a && +a.giac > 0 && (sezOf(a) !== 'cornici' || l2Iva(a) > 0);
/* prezzo al pubblico (Listino 2 IVA inclusa) solo se l'asta ha un prezzo: serve per la forbice indicativa al banco e per le opere in galleria */
function pubProj(a) { const o = catProj(a); delete o.pref; o.giac = 1; if (vetOk(a) && !vlPriv(a)) { o.pr2 = l2Iva(a); o.l2iva = true; if (+a.iva) o.iva = +a.iva; } return o; }
function pubSync(a) { if (mode !== 'db' || !FBX || !a || !a.id) return; const r = FBX.F.doc(FBX.fs, 'pubblico/' + a.id); (pubOk(a) ? FBX.F.setDoc(r, JSON.parse(JSON.stringify(pubProj(a)))) : FBX.F.deleteDoc(r)).catch(() => {}); }
const PUB_S = () => VET_S.filter(k => k !== 'esciTutti').concat('piva');
function pubInfo() { if (mode !== 'db' || !FBX) return; const o = {}; PUB_S().forEach(k => { if (S[k] != null) o[k] = S[k]; }); FBX.F.setDoc(FBX.F.doc(FBX.fs, 'pubblico_info/studio'), JSON.parse(JSON.stringify(o))).catch(() => {}); }
function catDel(id) { if (mode !== 'db' || !FBX) return; FBX.F.deleteDoc(FBX.F.doc(FBX.fs, 'catalogo/' + id)).catch(() => {}); FBX.F.deleteDoc(FBX.F.doc(FBX.fs, 'vetrina/' + id)).catch(() => {}); FBX.F.deleteDoc(FBX.F.doc(FBX.fs, 'pubblico/' + id)).catch(() => {}); }

/* ---------- vista cliente: vetrina con i prezzi al pubblico (solo articoli con giacenza) e lavori del cliente ----------
   Nessun costo, fornitore o quantità: «giac» vale sempre 1 (vuol dire solo «in vendita»). */
const vetOk = a => a && +a.giac > 0 && (l2Iva(a) > 0 || vlPriv(a));
function vetProj(a) { const o = catProj(a); o.giac = 1; if (!vlPriv(a)) { o.pr2 = l2Iva(a); o.l2iva = true; if (+a.iva) o.iva = +a.iva; } return JSON.parse(JSON.stringify(o)); }
function vetSync(a) { if (mode !== 'db' || !FBX || !a || !a.id) return; const r = FBX.F.doc(FBX.fs, 'vetrina/' + a.id); (vetOk(a) ? FBX.F.setDoc(r, vetProj(a)) : FBX.F.deleteDoc(r)).catch(() => {}); }
const VET_S = ['nome', 'indirizzo', 'cap', 'citta', 'prov', 'tel', 'email', 'pass', 'sfrido', 'areaMin', 'soggetti', 'tinte', 'esciTutti', 'iva', 'ora', 'minuti', 'arrot', 'giorni', 'regS1', 'regS2', 'regInc', 'regBus', 'bStart', 'catDef', 'artisti', 'buonoOn', 'buonoCod', 'buonoPerc', 'buonoMin', 'buonoScad', 'valStoria', 'valArtNome', 'valArtBio', 'valArtFoto'];
function vetInfo() { if (mode !== 'db' || !FBX) return; const o = {}; VET_S.forEach(k => { if (S[k] != null) o[k] = S[k]; }); FBX.F.setDoc(FBX.F.doc(FBX.fs, 'vetrina_info/studio'), JSON.parse(JSON.stringify(o))).catch(() => {}); }
function miProj(cid) {
  const L = D.commesse.filter(c => c.cliente === cid && c.stato !== 'annullato').sort((a, b) => (+b.num || 0) - (+a.num || 0)).map(c => { const t = tot(c); return { num: c.num, stato: c.stato, ricevuto: c.ricevuto || '', consegna: c.consegna || '', righe: (c.righe || []).map(r => { const v = r.cfg && typeof vizFromCfg === 'function' ? vizFromCfg(r.cfg, r.cfg.img) : null; return v ? { d: r.descr || '', q: +r.q || 1, viz: v } : { d: r.descr || '', q: +r.q || 1 }; }), tot: t.tot, acconto: +c.acconto || 0, saldo: t.saldo }; });
  return JSON.parse(JSON.stringify({ lavori: L, agg: Date.now() }));
}
function miSync(o, prev) { if (mode !== 'db' || !FBX) return; new Set([o && o.cliente, prev && prev.cliente].filter(Boolean)).forEach(cid => FBX.F.setDoc(FBX.F.doc(FBX.fs, 'miei/' + cid), miProj(cid)).catch(() => {})); }
async function vetAll() {
  const { F, fs } = FBX; let b = F.writeBatch(fs), n = 0, k = 0;
  const old = (await F.getDocs(F.collection(fs, 'vetrina'))).docs.map(d => d.id), keep = new Set();
  for (const a of D.articoli) { if (!vetOk(a)) continue; keep.add(a.id); b.set(F.doc(fs, 'vetrina/' + a.id), vetProj(a)); n++; if (++k % 400 === 0) { await b.commit(); b = F.writeBatch(fs); } }
  for (const id of old) if (!keep.has(id)) { b.delete(F.doc(fs, 'vetrina/' + id)); if (++k % 400 === 0) { await b.commit(); b = F.writeBatch(fs); } }
  for (const cid of new Set(FB_UTENTI.filter(x => x.ruolo === 'cliente' && x.cli).map(x => x.cli))) { b.set(F.doc(fs, 'miei/' + cid), miProj(cid)); if (++k % 400 === 0) { await b.commit(); b = F.writeBatch(fs); } }
  await b.commit(); vetInfo();
  /* copia per «Prova una cornice» (senza accesso): a parte, così un errore qui non ferma la vetrina */
  try {
    b = F.writeBatch(fs); k = 0;
    const oldP = (await F.getDocs(F.collection(fs, 'pubblico'))).docs.map(d => d.id), keepP = new Set();
    for (const a of D.articoli) { if (!pubOk(a)) continue; keepP.add(a.id); b.set(F.doc(fs, 'pubblico/' + a.id), JSON.parse(JSON.stringify(pubProj(a)))); if (++k % 400 === 0) { await b.commit(); b = F.writeBatch(fs); } }
    for (const id of oldP) if (!keepP.has(id)) { b.delete(F.doc(fs, 'pubblico/' + id)); if (++k % 400 === 0) { await b.commit(); b = F.writeBatch(fs); } }
    await b.commit(); pubInfo();
  } catch (e) { toast('Copia per la prova senza accesso non aggiornata: pubblica le nuove regole di Firebase'); }
  return n;
}
function catInfo() { if (mode !== 'db' || !FBX) return; const o = {}; ['nome', 'indirizzo', 'cap', 'citta', 'prov', 'tel', 'email', 'pass', 'sfrido', 'areaMin', 'soggetti', 'tinte', 'esciTutti', 'artisti', 'valStoria', 'valArtNome', 'valArtBio', 'valArtFoto'].forEach(k => { if (S[k] != null) o[k] = S[k]; }); FBX.F.setDoc(FBX.F.doc(FBX.fs, 'catalogo_info/studio'), o).catch(() => {}); vetInfo(); pubInfo(); }
async function catAll() { const { F, fs } = FBX; let n = 0; let b = F.writeBatch(fs); for (const a of D.articoli) { b.set(F.doc(fs, 'catalogo/' + a.id), JSON.parse(JSON.stringify(catProj(a)))); if (++n % 400 === 0) { await b.commit(); b = F.writeBatch(fs); } } await b.commit(); catInfo(); return n; }

/* ---------- schermate di accesso ---------- */
function fbScreen(html, kind) {
  let el = document.getElementById('glog');
  if (!el) { el = document.createElement('div'); el.id = 'glog'; document.body.appendChild(el); }
  el.innerHTML = kind === 'msg' ? `<div id="glf"><img src="../img/mark-white.png" alt="" class="glm"><img src="../img/logo-word.png" alt="il diaframma" class="glw"><p>${esc(html)}</p><button id="glb" onclick="location.reload()">Riprova</button></div>` : html;
  return el;
}
async function fbLoginScreen(msg) {
  let first = false;
  try { const { F, fs } = FBX; first = !(await F.getDoc(F.doc(fs, 'sistema/admin'))).exists(); } catch (e) {}
  const el = fbScreen(`<form id="glf" autocomplete="on"><img src="../img/mark-white.png" alt="" class="glm"><img src="../img/logo-word.png" alt="il diaframma" class="glw"><h1>Diaframe</h1>
   <p>${first ? 'Primo avvio: crea l\'account da amministratore. Sarai l\'unico a poter dare gli accessi.' : 'Entra con nome utente e password dello studio.'}</p>
   <label>Nome utente<input id="glu" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
   <label>Password<input id="glp" name="password" type="password" autocomplete="${first ? 'new-password' : 'current-password'}" required minlength="${first ? 8 : 1}"></label>
   ${first ? '<label>Ripeti la password<input id="glp2" type="password" autocomplete="new-password" required></label>' : '<label class="glr"><input type="checkbox" id="glr" checked> Ricordami su questo dispositivo</label>'}
   <div class="gle" role="alert">${esc(msg)}</div><button id="glb">${first ? 'Crea l\'amministratore' : 'Accedi'}</button>${first ? '' : '<button type="button" id="glprova">Prova una cornice<small>Senza accesso: catalogo, configuratore e prova a parete</small></button>'}</form>`);
  el.querySelector('#glprova')?.addEventListener('click', async () => { const b = el.querySelector('#glprova'); b.disabled = true; try { await FBX.U.setPersistence(FBX.auth, FBX.U.browserSessionPersistence); await FBX.U.signInAnonymously(FBX.auth); } catch (x) { b.disabled = false; el.querySelector('.gle').textContent = 'La prova senza accesso non è disponibile in questo momento.'; } });
  el.querySelector('#glscrivi')?.addEventListener('click', async () => { const b = el.querySelector('#glscrivi'); b.disabled = true; FB_SCRIVI = true; try { await FBX.U.setPersistence(FBX.auth, FBX.U.inMemoryPersistence); await FBX.U.signInAnonymously(FBX.auth); } catch (x) { FB_SCRIVI = false; b.disabled = false; el.querySelector('.gle').textContent = 'Il modulo per scriverci non è disponibile in questo momento: chiama lo studio.'; } });
  el.querySelector('#glf').addEventListener('submit', async e => {
    e.preventDefault();
    const b = el.querySelector('#glb'), er = el.querySelector('.gle'), u = DF.norm(el.querySelector('#glu').value), p = el.querySelector('#glp').value;
    b.disabled = true; er.textContent = '';
    const { U, F, fs, auth } = FBX;
    try {
      if (first) {
        if (!/^[a-z0-9._-]{3,}$/.test(u)) throw new Error('Nome utente: almeno 3 caratteri tra lettere, numeri, punto e trattino');
        if (p !== el.querySelector('#glp2').value) throw new Error('Le due password non coincidono');
        const email = fbEmail(u);
        FB_BOOT = true;
        const c = await U.createUserWithEmailAndPassword(auth, email, p);
        const bt = F.writeBatch(fs);
        bt.set(F.doc(fs, 'sistema/admin'), { uid: c.user.uid });
        bt.set(F.doc(fs, 'ruoli/' + c.user.uid), { u, nome: 'Amministratore', ruolo: 'admin', email, creato: Date.now() });
        bt.set(F.doc(fs, 'login/' + u), { email });
        await bt.commit();
        location.reload();
        return;
      }
      await U.setPersistence(auth, el.querySelector('#glr').checked ? U.browserLocalPersistence : U.browserSessionPersistence);
      const email = await fbFindEmail(u);
      if (!email) throw new Error('cred');
      await U.signInWithEmailAndPassword(auth, email, p);
      try { localStorage.setItem('f28entrata', 'nuovo'); } catch (e) {}
    } catch (x) {
      FB_BOOT = false;
      const c = x && x.code || '';
      er.textContent = x.message === 'cred' || /invalid-credential|wrong-password|user-not-found|invalid-email/.test(c) ? 'Credenziali non valide.' : /too-many-requests/.test(c) ? 'Troppi tentativi: riprova fra qualche minuto.' : /network/.test(c) ? 'Nessuna connessione.' : /weak-password/.test(c) ? 'La password deve avere almeno 8 caratteri.' : (x.message || 'Errore');
      b.disabled = false;
    }
  });
}
/* «Esci da tutti i dispositivi»: chi è entrato prima di quel momento deve rientrare */
let FB_OUTING = false;
function fbCheckOut() {
  const t = +(S && S.esciTutti) || 0; if (!t || !FB_USER || FB_OUTING) return;
  let v = ''; try { v = localStorage.getItem('f28entrata') || ''; } catch (x) {}
  if (v === 'nuovo') { try { localStorage.setItem('f28entrata', String(t)); } catch (x) {} return; }
  if ((+v || 0) >= t) return;
  FB_OUTING = true; try { localStorage.removeItem('f28entrata'); } catch (x) {}
  FBX.U.signOut(FBX.auth).catch(() => {}).finally(() => { try { sessionStorage.setItem('f28uscito', '1'); } catch (x) {} location.reload(); });
}
async function fbLogout() { try { await FBX.U.signOut(FBX.auth); } catch (e) {} location.reload(); }

/* ---------- vista Accessi (solo amministratore) ---------- */
let FB_UTENTI = [], FB_NEW = null;
const RUOLI = [['completo', 'Completo · prezzi, clienti, lavori'], ['catalogo', 'Solo catalogo · senza prezzi'], ['cliente', 'Cliente · prezzi al pubblico e i suoi lavori'], ['admin', 'Amministratore']];
const fbCliOpts = sel => '<option value="">— scegli il cliente —</option>' + [...D.clienti].sort((a, b) => (a.nome || '').localeCompare(b.nome || '')).map(c => `<option value="${esc(c.id)}" ${c.id === sel ? 'selected' : ''}>${esc(c.nome)}${c.citta ? ' · ' + esc(c.citta) : ''}</option>`).join('');
function vAccessi() {
  if (FB_ROLE !== 'admin') return '<div class="empty">Solo l\'amministratore gestisce gli accessi.</div>';
  const L = FB_UTENTI.filter(x => x.ruolo !== 'revocato').sort((a, b) => (a.nome || a.u).localeCompare(b.nome || b.u));
  return `<div class="head"><div><h1>Accessi</h1><p>Chi può entrare in Diaframe e cosa vede. Le credenziali le crei tu e le comunichi tu.</p></div><div class="tools"><button class="btn" data-a="fbLight" title="Sposta le foto degli articoli dall'archivio a file WebP su Storage: Diaframe si apre molto più in fretta">Alleggerisci l'archivio${(()=>{const n=D.articoli.filter(x=>isData(x.foto)||isData(x.profFoto)).length;return n?' · '+n:''})()}</button><button class="btn del" data-a="fbAllOut" title="Tutti i dispositivi, compreso questo, dovranno rientrare con nome utente e password">Esci da tutti i dispositivi</button><button class="btn" data-a="fbCatAll" title="Rigenera il catalogo senza prezzi da tutti gli articoli">Aggiorna catalogo pubblico</button><button class="btn" data-a="fbBackup" title="Scarica in un file tutti i dati di Diaframe, impostazioni comprese, per poterli ripristinare">Scarica copia completa</button></div></div>
  ${fbTempiHTML()}${fbFasiHTML()}
  ${FB_NEW ? `<div class="panel" style="margin-bottom:18px"><b>Credenziali pronte: comunicale tu alla persona</b><p style="margin:6px 0">Sito: <b>${esc(location.origin + location.pathname.replace(/app\/?$/, ''))}</b><br>Nome utente <b>${esc(FB_NEW.u)}</b> · Password <b>${esc(FB_NEW.p)}</b></p><p class="mute" style="font-size:13px;margin:0 0 8px">La password non si può rivedere: copiala adesso.</p><button class="btn sm" data-a="fbCopy">Copia</button></div>` : ''}
  <div class="panel" style="margin-bottom:22px"><form id="fbUf" class="form accf"><label class="f"><span>Nome utente</span><input id="fbU" autocapitalize="none" spellcheck="false" placeholder="es. nicola" required></label><label class="f"><span>Password</span><input id="fbP" required minlength="8" autocomplete="new-password" autocapitalize="none" spellcheck="false"></label><label class="f"><span>Nome e ruolo (per te)</span><input id="fbN" placeholder="es. Nicola · laboratorio"></label><label class="f"><span>Cosa vede</span><select id="fbR">${RUOLI.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label><label class="f full" id="fbCw" hidden><span>Scheda cliente collegata (vedrà i suoi lavori)</span><select id="fbC">${fbCliOpts('')}</select></label><div class="full tools"><button type="button" class="btn sm" data-a="fbGen">Genera password</button><button class="btn pri">Crea credenziali</button></div></form></div>
  ${L.length ? `<div class="tbl"><table class="stack"><thead><tr><th>Persona</th><th>Nome utente</th><th>Cosa vede</th><th>Creato</th><th></th></tr></thead><tbody>${L.map(x => `<tr><td data-l="Persona"><b>${esc(x.nome || '—')}</b>${x.ruolo === 'cliente' ? `<br><span class="mute" style="font-size:12.5px">Scheda: ${esc((cli(x.cli) || {}).nome || x.cliNome || 'non collegata')}</span>` : ''}</td><td data-l="Nome utente">${esc(x.u)}</td><td data-l="Cosa vede">${x.uid === FB_USER.uid ? 'Amministratore (tu)' : `<select data-fbr="${esc(x.uid)}" style="width:auto">${RUOLI.map(([k, l]) => `<option value="${k}" ${x.ruolo === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`}</td><td data-l="Creato" class="mute">${x.creato ? new Date(x.creato).toLocaleDateString('it-IT') : ''}</td><td style="text-align:right;white-space:nowrap">${x.uid === FB_USER.uid ? '' : `<button class="btn sm" data-a="fbReset" data-id="${esc(x.uid)}">Nuova password</button> <button class="btn sm del" data-a="fbRevoke" data-id="${esc(x.uid)}">Revoca</button>`}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Nessuna persona.</div>'}`;
}
function fbGenPw() { const W = ['cornice', 'asta', 'vetro', 'tela', 'oro', 'noce', 'acero', 'luce', 'ombra', 'telaio', 'colore', 'quadro', 'tufo', 'sasso', 'argento', 'gesso']; const r = n => crypto.getRandomValues(new Uint32Array(1))[0] % n; return W[r(16)] + '-' + W[r(16)] + '-' + (100 + r(900)); }
async function fbCreate(u, p, nome, ruolo, emailIdx, cid) {
  const { A, U, F, fs, cfg } = FBX;
  const email = emailIdx ? DF.norm(u) + '.' + emailIdx + EMAIL_DOM : fbEmail(u);
  const sec = A.initializeApp(cfg, 'crea-' + Date.now());
  try {
    const sa = U.getAuth(sec);
    const c = await U.createUserWithEmailAndPassword(sa, email, p);
    const bt = F.writeBatch(fs);
    const c0 = cid ? cli(cid) : null;
    bt.set(F.doc(fs, 'ruoli/' + c.user.uid), { u, nome, ruolo, email, creato: Date.now(), ...(ruolo === 'cliente' ? { cli: cid, cliNome: c0 ? c0.nome : '' } : {}) });
    if (ruolo === 'cliente') bt.set(F.doc(fs, 'miei/' + cid), miProj(cid));
    bt.set(F.doc(fs, 'login/' + u), { email });
    await bt.commit();
    await U.signOut(sa);
  } finally { try { await A.deleteApp(sec); } catch (e) {} }
}
document.addEventListener('submit', async e => {
  if (e.target.id !== 'fbUf') return;
  e.preventDefault();
  const u = DF.norm($('#fbU').value), p = $('#fbP').value, ruolo = $('#fbR').value, cid = ruolo === 'cliente' ? $('#fbC').value : '';
  if (ruolo === 'cliente' && !cid) return toast('Scegli la scheda del cliente da collegare');
  const nome = $('#fbN').value.trim() || (cid ? (cli(cid) || {}).nome || '' : '');
  if (!/^[a-z0-9._-]{3,}$/.test(u)) return toast('Nome utente: almeno 3 caratteri tra lettere, numeri, punto e trattino');
  if (p.length < 8) return toast('La password deve avere almeno 8 caratteri');
  if (FB_UTENTI.some(x => x.u === u && x.ruolo !== 'revocato')) return toast('Questo nome utente esiste già');
  try { const n = FB_UTENTI.filter(x => x.u === u).length; await fbCreate(u, p, nome, ruolo, n || 0, cid); if (ruolo === 'cliente') vetInfo(); FB_NEW = { u, p }; render(); }
  catch (x) { toast(/email-already-in-use/.test(x.code || '') ? 'Nome utente già usato in passato: scegline un altro' : 'Non riuscito: ' + (x.message || x)); }
}, true);
document.addEventListener('change', async e => {
  if (e.target.id === 'fbR') { const w = $('#fbCw'); if (w) w.hidden = e.target.value !== 'cliente'; return; }
  const id = e.target.dataset && e.target.dataset.fbr; if (!id) return;
  const x = FB_UTENTI.find(z => z.uid === id);
  if (e.target.value === 'cliente' && !(x && x.cli)) { e.target.value = x ? x.ruolo : 'completo'; return toast('Per un cliente crea un accesso nuovo e scegli la sua scheda'); }
  const { F, fs } = FBX; try { await F.updateDoc(F.doc(fs, 'ruoli/' + id), { ruolo: e.target.value }); toast('Permessi aggiornati'); } catch (x) { toast('Non riuscito'); }
}, true);
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-a]'); if (!t) return; const a = t.dataset.a;
  if (a === 'gOut' || a === 'fbOut') { e.stopImmediatePropagation(); if (typeof svBusy === 'function' && svBusy()) return ask('Ci sono modifiche non ancora salvate su Firebase. Uscire comunque? Andrebbero perse.', fbLogout, 'Esci comunque'); return fbLogout(); }
  if (a === 'edit' && window.CLI) { e.stopImmediatePropagation(); return; }
  if (!a.startsWith('fb')) return;
  e.stopImmediatePropagation();
  const { F, fs } = FBX || {};
  if (a === 'fbGen') { $('#fbP').value = fbGenPw(); return; }
  if (a === 'fbCopy' && FB_NEW) { navigator.clipboard.writeText(`Diaframe · ${location.origin + location.pathname.replace(/app\/?$/, '')}\nNome utente: ${FB_NEW.u}\nPassword: ${FB_NEW.p}`).then(() => toast('Copiate'), () => toast('Copia non riuscita')); return; }
  if (a === 'fbLight') { return alleggerisci(); }
  if (a === 'fbAllOut') { ask('Far uscire Diaframe da tutti i dispositivi, compreso questo? Tutti dovranno rientrare con nome utente e password.', async () => { S.esciTutti = Date.now(); await saveS(); toast('Fatto: tutti i dispositivi escono'); fbCheckOut(); }, 'Esci da tutti'); return; }
  if (a === 'fbBackup') { if (!COLS.every(c => loaded[c])) return toast('Aspetta che l\'archivio sia caricato'); const n = bkNome(), u = URL.createObjectURL(new Blob([bkDati()], { type: 'application/json' })), l = document.createElement('a'); l.href = u; l.download = n; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); toast('Scaricato ' + n); return; }
  if (a === 'fbCatAll') { toast('Aggiorno catalogo e vetrina…'); try { const n = await catAll(); let v = 0; try { v = await vetAll(); } catch (x) {} toast('Catalogo aggiornato: ' + n + ' articoli · vetrina clienti: ' + v); } catch (x) { toast('Non riuscito'); } return; }
  if (a === 'fbReq' || a === 'fbReqA') return fbReqOpen(a === 'fbReq' ? 'banco' : 'asta', t.dataset.cod);
  if (a === 'fbReqSend') return fbReqSend(t);
  if (a === 'fbPw') return fbPwOpen();
  if (a === 'fbPwSave') return fbPwSave(t);
  if (a === 'fbMiDet') { const j = MIEI.find(x => String(x.num) === t.dataset.n); if (j) return detOpen((j.righe || []).map((r, k) => ({ title: 'Lavoro n. ' + j.num, sub: r.d, tab: 'Riga ' + (k + 1), viz: r.viz })).filter(x => x.viz)); return; }
  if (a === 'fbRqBanco' || a === 'fbRqDone' || a === 'fbRqDel') {
    const r = RICH.find(z => z.id === t.dataset.id); if (!r) return; const ref = F.doc(fs, 'richieste/' + r.id);
    if (a === 'fbRqDel') return ask('Eliminare la richiesta «' + r.titolo + '»?', async () => { try { await F.deleteDoc(ref); toast('Richiesta eliminata'); } catch (x) { toast('Non riuscito'); } });
    if (r.stato === 'nuova') F.updateDoc(ref, { stato: 'presa', presa: Date.now() }).catch(() => {});
    if (a === 'fbRqDone') return toast('Segnata come presa in carico');
    if (r.banco) { B = { ...B, ...JSON.parse(JSON.stringify(r.banco)), cliente: r.cli || '', ts: Date.now() }; }
    else if (r.cod && art(r.cod)) { B.cliente = r.cli || ''; setMat('cornice', r.cod); }
    else B.cliente = r.cli || '';
    saveB(); toast('Richiesta aperta al banco: controlla e premi «Aggiungi a un lavoro»'); location.hash = 'banco'; return;
  }
  if (a === 'fbRevoke' || a === 'fbReset') {
    const x = FB_UTENTI.find(z => z.uid === t.dataset.id); if (!x) return;
    if (a === 'fbRevoke') return ask('Revocare l\'accesso a ' + (x.nome || x.u) + '?', async () => { const bt = F.writeBatch(fs); bt.update(F.doc(fs, 'ruoli/' + x.uid), { ruolo: 'revocato' }); bt.delete(F.doc(fs, 'login/' + x.u)); await bt.commit(); FB_NEW = null; toast('Accesso revocato'); }, 'Revoca');
    return ask('Creare una nuova password per ' + (x.nome || x.u) + '? Quella vecchia smetterà di funzionare.', async () => {
      const p = fbGenPw(); const n = FB_UTENTI.filter(z => z.u === x.u).length;
      try { await F.updateDoc(F.doc(fs, 'ruoli/' + x.uid), { ruolo: 'revocato' }); await fbCreate(x.u, p, x.nome || '', x.ruolo, n, x.cli || ''); FB_NEW = { u: x.u, p }; render(); }
      catch (z) { toast('Non riuscito: ' + (z.message || z)); }
    }, 'Crea');
  }
}, true);

/* ---------- file su Firebase Storage (foto delle aste, fatture e cataloghi originali) ----------
   Funziona solo se nel progetto Firebase è attivo Storage (piano Blaze). Restituisce l'indirizzo del file, o '' se non riesce. */
let FBST = null;
async function fbStorage() {
  if (FBST) return FBST;
  await fbLoad();
  const S = await import(FBV + 'firebase-storage.js');
  FBST = { S, st: S.getStorage(FBX.app) };
  return FBST;
}
/* cancella un file di Storage dal suo indirizzo (solo amministratore); false se non riesce */
async function fbDelUrl(url) {
  if (!url || FB_ROLE !== 'admin') return false;
  try { const { S, st } = await fbStorage(); await S.deleteObject(S.ref(st, url)); return true; } catch (e) { return false; }
}
async function fbUpload(path, blob) {
  if (!FB_USER || !['admin', 'completo'].includes(FB_ROLE)) return '';
  const { S, st } = await fbStorage();
  const ref = S.ref(st, path);
  await S.uploadBytes(ref, blob, { ...(/^aste\//.test(path) ? { cacheControl: 'public, max-age=31536000, immutable' } : {}), contentType: blob.type || (/\.pdf$/i.test(path) ? 'application/pdf' : /\.jpe?g$/i.test(path) ? 'image/jpeg' : /\.html?$/i.test(path) ? 'text/html' : 'application/octet-stream') });
  return await S.getDownloadURL(ref);
}

/* ---------- «Scrivici»: richiesta di chi non ha l'accesso, dalla pagina d'accesso ---------- */
const SCR_CAT = [['misura', 'Cornice su misura'], ['opera', 'Opera d\'arte'], ['pronta', 'Cornice pronta'], ['altro', 'Altro']];
const SCR_LIM = 3;
function scrConta() { try { const o = JSON.parse(localStorage.getItem('f28scr') || 'null'), d = new Date().toDateString(); return o && o.d === d ? o.n : 0; } catch (e) { return 0; } }
async function fbScrivi() {
  try { const s = await FBX.F.getDoc(FBX.F.doc(FBX.fs, 'pubblico_info/studio')); if (s.exists()) S = { ...DEF, ...s.data() }; } catch (e) {}
  const el = fbScreen(`<form id="glf" class="glsc" novalidate autocomplete="on"><img src="../img/mark-white.png" alt="" class="glm"><img src="../img/logo-word.png" alt="il diaframma" class="glw"><h1>Scrivici</h1>
   <p>Ti ricontattiamo noi al più presto.${S.tel ? ' Se preferisci, chiama il ' + esc(S.tel) + '.' : ''}</p>
   <fieldset class="glcat"><legend>Di cosa hai bisogno?</legend><div>${SCR_CAT.map(([k, l]) => `<label><input type="radio" name="sccat" value="${k}"><span>${esc(l)}</span></label>`).join('')}</div></fieldset>
   <label>Nome e cognome<input id="scNome" maxlength="60" autocomplete="name" required></label>
   <label>Telefono<input id="scTel" type="tel" maxlength="20" autocomplete="tel" inputmode="tel" required></label>
   <label>Email (facoltativa)<input id="scMail" type="email" maxlength="100" autocomplete="email" inputmode="email" autocapitalize="none" spellcheck="false"></label>
   <label>Messaggio<textarea id="scMsg" rows="4" maxlength="500" placeholder="Es. vorrei incorniciare una stampa 50 × 70 cm, o sapere se un'opera è ancora disponibile…"></textarea></label>
   <label class="glr glok"><input type="checkbox" id="scOk"> Ho letto l'informativa e acconsento a essere ricontattato da Il Diaframma su questa richiesta.</label>${rqInformativa()}
   <div class="gle" role="alert"></div><button id="glb">Invia il messaggio</button><a class="glback" href="./">Torna all'accesso</a></form>`);
  el.querySelector('#glf').addEventListener('submit', async e => {
    e.preventDefault();
    const q = x => el.querySelector(x), er = q('.gle'), b = q('#glb'), fail = m => { er.textContent = m; b.disabled = false; };
    const cat = (q('input[name=sccat]:checked') || {}).value, nome = q('#scNome').value.replace(/\s+/g, ' ').trim(), tel = q('#scTel').value.replace(/[^\d+ ]/g, '').trim(), email = q('#scMail').value.trim().toLowerCase(), msg = q('#scMsg').value.trim().slice(0, 500);
    er.textContent = '';
    if (!cat) return fail('Scegli di cosa hai bisogno');
    if (nome.length < 2) return fail('Scrivi nome e cognome');
    if (!/^[+]?[0-9 ]{6,20}$/.test(tel)) return fail('Scrivi un numero di telefono valido');
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail('Controlla l\'email');
    if (!q('#scOk').checked) return fail('Serve il consenso per essere ricontattato');
    if (scrConta() >= SCR_LIM) return fail('Hai già scritto ' + SCR_LIM + ' volte oggi: chiama lo studio' + (S.tel ? ' al ' + S.tel : ''));
    b.disabled = true;
    const { F, fs } = FBX, uid = FB_USER.uid, id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), lr = F.doc(fs, 'limiti/' + uid);
    try {
      const l = await F.getDoc(lr), d = l.exists() ? l.data() : null, nuovo = !d || !d.t || Date.now() - d.t.toMillis() >= 864e5;
      if (!nuovo && d.n >= SCR_LIM) return fail('Hai già scritto ' + SCR_LIM + ' volte oggi: chiama lo studio' + (S.tel ? ' al ' + S.tel : ''));
      const o = { tipo: 'msg', cat, titolo: 'Scrivici · ' + SCR_CAT.find(x => x[0] === cat)[1], righe: [], totale: 0, msg, nome, tel, uid, ospite: true, consenso: true, creato: Date.now(), stato: 'nuova' };
      if (email) o.email = email;
      const bt = F.writeBatch(fs);
      bt.set(lr, nuovo ? { n: 1, t: F.serverTimestamp() } : { n: d.n + 1, t: d.t });
      bt.set(F.doc(fs, 'richieste/' + id), o);
      await bt.commit();
      try { localStorage.setItem('f28scr', JSON.stringify({ d: new Date().toDateString(), n: scrConta() + 1 })); } catch (x) {}
      fbScreen(`<div id="glf"><img src="../img/mark-white.png" alt="" class="glm"><img src="../img/logo-word.png" alt="il diaframma" class="glw"><h1>Grazie</h1><p>Abbiamo ricevuto il tuo messaggio: lo studio ti ricontatta al numero ${esc(tel)}.</p><a id="glb" href="./">Torna all'accesso</a><a id="glprova" href="./?prova">Prova una cornice<small>Senza accesso: catalogo, configuratore e prova a parete</small></a></div>`);
    } catch (x) { fail('Invio non riuscito: riprova fra poco o chiama lo studio' + (S.tel ? ' al ' + S.tel : '')); }
  });
}

/* ---------- «I miei lavori» (cliente) e «Richieste» (studio) ---------- */
const RQ_ST = { nuova: 'Nuova', presa: 'Presa in carico' };
const fbDt = t => t ? new Date(t).toLocaleString('it-IT', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
const fbD = d => d ? new Date(d + (String(d).length === 10 ? 'T12:00' : '')).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
function rqCard(r, adm) {
  const c = adm ? cli(r.cli) : null;
  return `<article class="rq${r.stato === 'nuova' ? ' new' : ''}"><div class="rqh"><b>${esc(r.titolo || 'Richiesta')}</b><span class="rqs ${r.stato}">${adm ? RQ_ST[r.stato] || r.stato : r.stato === 'nuova' ? 'Inviata' : 'Presa in carico'}</span></div>
  <p class="mute rqm">${adm ? `<b>${esc(c ? c.nome : r.cliNome || r.nome || 'Cliente')}</b>${c && c.tel ? ' · ' + esc(c.tel) : r.tel ? ' · <a href="tel:' + esc(r.tel.replace(/ /g, '')) + '">' + esc(r.tel) + '</a>' : ''}${r.email ? ' · <a href="mailto:' + esc(r.email) + '">' + esc(r.email) + '</a>' : ''}${r.ospite ? ' · <span class="rqo">senza accesso</span>' : ''} · ` : ''}${fbDt(r.creato)}</p>
  ${adm && r.buono ? `<p class="rqbu">Buono <b>${esc(r.buono)}</b> · ${typeof buonoNota === 'function' ? buonoNota(r.cli, r.tel) : ''}</p>` : !adm && r.buono ? `<p class="rqbu">Buono <b>${esc(r.buono)}</b> indicato</p>` : ''}
  ${(r.righe || []).length ? `<ul class="rql">${r.righe.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
  ${+r.totale ? `<p class="rqt"><b>${eur(r.totale)}</b> <span class="mute">IVA inclusa, prezzo al momento della richiesta</span></p>` : ''}
  ${r.msg ? `<blockquote class="rqq">${esc(r.msg)}</blockquote>` : ''}
  ${adm ? `<div class="tools">${r.tipo === 'msg' ? '' : `<button class="btn sm pri" data-a="fbRqBanco" data-id="${esc(r.id)}">Apri al banco</button>`}${c ? `<button class="btn sm" data-a="edit" data-c="clienti" data-id="${esc(c.id)}">Scheda cliente</button>` : ''}${r.stato === 'nuova' ? `<button class="btn sm" data-a="fbRqDone" data-id="${esc(r.id)}">Presa in carico</button>` : ''}<button class="btn sm del" data-a="fbRqDel" data-id="${esc(r.id)}">Elimina</button></div>` : ''}</article>`;
}
function vRichieste() {
  const L = [...RICH].sort((a, b) => (b.stato === 'nuova') - (a.stato === 'nuova') || (+b.creato || 0) - (+a.creato || 0)), n = L.filter(r => r.stato === 'nuova').length;
  return `<div class="head"><div><h1>Richieste</h1><p>Arrivano dai clienti con l'accesso, da chi prova una cornice senza accesso e dal modulo «Scrivici» della pagina d'accesso. ${n ? pl(n, 'nuova', 'nuove') + '.' : 'Nessuna nuova.'} Con «Apri al banco» la richiesta diventa un preventivo da aggiungere a un lavoro.</p></div></div>`
    + (L.length ? `<div class="rqg">${L.map(r => rqCard(r, true)).join('')}</div>` : '<div class="empty">Nessuna richiesta. Le crei tu le credenziali dei clienti in «Accessi», ruolo «Cliente».</div>');
}
const MI_ST = { preventivo: 'Preventivo', lavorazione: 'In lavorazione', pronto: 'Pronto da ritirare', consegnato: 'Consegnato' };
function vMiei() {
  const nome = FB_ME && (FB_ME.cliNome || FB_ME.nome) || '';
  const R0 = [...RICH].sort((a, b) => (+b.creato || 0) - (+a.creato || 0));
  return `<div class="head"><div><h1>I miei lavori</h1><p>${nome ? 'Ciao ' + esc(nome.split(' ')[0]) + '. ' : ''}Qui vedi i lavori che hai allo studio Il Diaframma e a che punto sono.</p></div><div class="tools"><a class="btn pri" href="#banco">Configura una cornice</a></div></div>
  ${MIEI.length ? `<div class="mig">${MIEI.map(j => `<article class="mij ${j.stato}"><div class="rqh"><b>Lavoro n. ${esc(j.num)}</b><span class="rqs ${j.stato}">${MI_ST[j.stato] || esc(j.stato)}</span></div>
    <p class="mute rqm">Ricevuto il ${fbD(j.ricevuto)}${j.stato !== 'consegnato' && j.consegna ? ' · consegna prevista il <b>' + fbD(j.consegna) + '</b>' : ''}</p>
    ${(j.righe || []).length ? `<ul class="rql">${j.righe.map(r => `<li>${r.q > 1 ? r.q + ' × ' : ''}${esc(r.d)}</li>`).join('')}</ul>` : ''}${(j.righe || []).some(r => r.viz) ? `<p><button class="btn sm" data-a="fbMiDet" data-n="${esc(j.num)}">Anteprime da vicino</button></p>` : ''}
    <table class="mit"><tr><td>Totale</td><td class="num">${eur(j.tot)}</td></tr>${+j.acconto ? `<tr><td>Acconto versato</td><td class="num">${eur(j.acconto)}</td></tr>` : ''}${j.stato !== 'consegnato' ? `<tr class="t"><td>Da saldare</td><td class="num">${eur(j.saldo)}</td></tr>` : ''}</table></article>`).join('')}</div>` : '<div class="empty">Non ci sono ancora lavori a tuo nome.</div>'}
  ${R0.length ? `<h2 class="mih">Le tue richieste</h2><div class="rqg">${R0.map(r => rqCard(r, false)).join('')}</div>` : ''}`;
}
/* richiesta senza accesso: al massimo 3 al giorno per dispositivo (contatore «limiti» controllato da Firebase) */
async function fbReqOspite(btn) {
  if (!FB_RQ) return;
  const nome = ($('#rqNome').value || '').replace(/\s+/g, ' ').trim(), tel = ($('#rqTel').value || '').replace(/[^\d+ ]/g, '').trim(), msg = ($('#rqMsg').value || '').trim().slice(0, 500);
  if (nome.length < 2) return toast('Scrivi nome e cognome');
  if (!/^[+]?[0-9 ]{6,20}$/.test(tel)) return toast('Scrivi un numero di telefono valido');
  if (!$('#rqOk').checked) return toast('Serve il consenso per essere ricontattato');
  const bu = rqBuonoLeggi(); if (bu === null) return toast('Codice sconto non valido o scaduto');
  btn.disabled = true;
  const { F, fs } = FBX, uid = FB_USER.uid, id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), lr = F.doc(fs, 'limiti/' + uid);
  try {
    const l = await F.getDoc(lr), d = l.exists() ? l.data() : null, nuovo = !d || !d.t || Date.now() - d.t.toMillis() >= 864e5;
    if (!nuovo && d.n >= 3) { btn.disabled = false; return toast('Hai già inviato 3 richieste oggi: chiama lo studio' + (S.tel ? ' al ' + S.tel : '')); }
    const o = { tipo: FB_RQ.tipo, titolo: String(FB_RQ.titolo || '').slice(0, 120), righe: (FB_RQ.righe || []).slice(0, 12).map(x => String(x).slice(0, 200)), totale: 0, msg, nome, tel, uid, ospite: true, consenso: true, creato: Date.now(), stato: 'nuova' };
    if (FB_RQ.banco) o.banco = FB_RQ.banco; if (FB_RQ.cod) o.cod = String(FB_RQ.cod).slice(0, 60); if (bu) o.buono = bu;
    const b = F.writeBatch(fs);
    b.set(lr, nuovo ? { n: 1, t: F.serverTimestamp() } : { n: d.n + 1, t: d.t });
    b.set(F.doc(fs, 'richieste/' + id), JSON.parse(JSON.stringify(o)));
    await b.commit(); FB_RQ = null; close(); toast('Richiesta inviata: lo studio ti ricontatta al numero indicato');
  } catch (x) { btn.disabled = false; toast('Invio non riuscito: riprova fra poco'); }
}
/* richiesta dal configuratore («banco») o da un'asta del catalogo («asta») */
function fbReqOpen(kind, cod, extra) {
  if (!window.CLI && !window.OSPITE) return;
  let it;
  if (kind === 'banco') {
    const k = calc(), a = isPronta() ? art(B.pronta) : art(curM('cornice'));
    const righe = [`Misure ${nf(B.base, 1)} × ${nf(B.altezza, 1)} cm${isT() ? ' · da tavolo' : ''}${k.q > 1 ? ' · ' + k.q + ' pezzi' : ''}`, ...k.lines.filter(l => l.a).map(l => `${l.c.n}: ${l.a.cod} · ${cut(l.a.des || '', 60)}`)];
    const banco = {}; ['tipo', 'tmode', 'pronta', 'base', 'altezza', 'orient', 'q', 'min', 'soggetto', 'righe', 'tamb', 'regalo', 'pass', 'passMode', 'pextra', 'pt', 'pb', 'pl', 'pr'].forEach(x => { if (B[x] !== undefined) banco[x] = B[x]; });
    it = { tipo: 'banco', titolo: a ? 'Cornice ' + a.cod + ' · ' + nf(B.base, 1) + ' × ' + nf(B.altezza, 1) + ' cm' : 'Cornice su misura ' + nf(B.base, 1) + ' × ' + nf(B.altezza, 1) + ' cm', righe, totale: r2(k.lordo * k.q), banco: JSON.parse(JSON.stringify(banco)) };
  } else {
    const a = art(cod); if (!a) return;
    it = { tipo: 'asta', cod: a.cod, titolo: 'Asta ' + a.cod, righe: [cut(a.des || '', 80) + (+a.larg ? ' · ' + nf(a.larg, 0) + ' mm' : '')], totale: 0 };
  }
  if (extra && extra.titolo) it.titolo = cut(extra.titolo, 120);
  if (extra && Array.isArray(extra.righe) && extra.righe.length) it.righe = extra.righe.slice(0, 12).map(x => cut(String(x), 120));
  if (window.OSPITE) it.totale = 0;
  FB_RQ = it;
  modal(`<header><h2>Chiedi al negozio</h2><button class="x" data-a="close" aria-label="Chiudi">×</button></header>
  <p class="mute" style="margin-top:0">La richiesta arriva allo studio Il Diaframma, che ti risponde${S.tel ? ' (oppure chiama il ' + esc(S.tel) + ')' : ''}.</p>
  <div class="rq" style="margin-bottom:14px"><div class="rqh"><b>${esc(it.titolo)}</b></div><ul class="rql">${it.righe.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${it.totale ? `<p class="rqt"><b>${eur(it.totale)}</b> <span class="mute">IVA inclusa</span></p>` : ''}</div>
  ${window.OSPITE ? `<div class="form" style="grid-template-columns:1fr 1fr;margin-bottom:10px"><label class="f"><span>Nome e cognome</span><input id="rqNome" maxlength="60" autocomplete="name" required></label><label class="f"><span>Telefono</span><input id="rqTel" type="tel" maxlength="20" autocomplete="tel" inputmode="tel" required></label></div>` : ''}
  ${rqBuonoF(it)}
  <label class="f"><span>Messaggio (facoltativo)</span><textarea id="rqMsg" rows="3" maxlength="${window.OSPITE ? 500 : 1000}" placeholder="Es. vorrei passare sabato mattina, o preferisco un colore più scuro…"></textarea></label>
  ${window.OSPITE ? `<label class="rqok"><input type="checkbox" id="rqOk"> Ho letto l'informativa e acconsento a essere ricontattato da Il Diaframma su questa richiesta. Nome e telefono servono solo a questo.</label>${rqInformativa()}` : ''}
  <div class="foot"><button class="btn" data-a="close">Annulla</button><button class="btn pri" data-a="fbReqSend">Invia la richiesta</button></div>`);
}
/* campo del buono nel modulo: solo cornici su misura e cornici pronte, finché il buono vale */
function rqBuonoOk(it) { if (typeof buonoOk !== 'function' || !buonoOk()) return false; if (it.tipo === 'banco') return true; const a = it.cod && art(it.cod); return !!a && sezOf(a) === 'tavolo'; }
function rqBuonoF(it) {
  if (!rqBuonoOk(it)) return '';
  return `<label class="f rqbuf"><span>Codice sconto (facoltativo)</span><input id="rqBuono" maxlength="20" autocapitalize="characters" spellcheck="false" value="${esc(buonoMio())}" placeholder="Es. ${esc(buonoS().cod)}"><small>Buono di benvenuto: ${esc(buonoTxt())}. Lo sconto si applica in negozio.</small></label>`;
}
/* legge il codice scritto: '' se vuoto, null se sbagliato */
function rqBuonoLeggi() {
  const el = $('#rqBuono'); if (!el) return '';
  const v = el.value.trim().toUpperCase(); if (!v) return '';
  if (v !== buonoS().cod || !buonoOk()) return null;
  try { localStorage.setItem('f28buono', v); } catch (e) {}
  return v;
}
/* Privacy: le richieste senza accesso (nome e telefono) si cancellano da sole dopo 12 mesi, come dice l'informativa */
const RQ_GIORNI = 365; let RQ_PUL = 0;
function rqPulisci() {
  if (Date.now() - RQ_PUL < 36e5 || !FBX) return; RQ_PUL = Date.now();
  const lim = Date.now() - RQ_GIORNI * 864e5;
  RICH.filter(r => r.ospite && +r.creato && +r.creato < lim).forEach(r => FBX.F.deleteDoc(FBX.F.doc(FBX.fs, 'richieste/' + r.id)).catch(() => {}));
}
function rqInformativa() {
  const T = 'Studio Fotografico Il Diaframma', ind = [S.indirizzo, [S.cap, S.citta, S.prov ? '(' + S.prov + ')' : ''].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  return `<details class="rqinf"><summary>Leggi l'informativa sulla privacy</summary><div>
  <p><b>Chi tratta i dati.</b> ${esc(T)}${ind ? ', ' + esc(ind) : ''}${S.piva ? ', P.IVA ' + esc(S.piva) : ''}${S.email ? ', ' + esc(S.email) : ''}${S.tel ? ', tel. ' + esc(S.tel) : ''}.</p>
  <p><b>Quali dati.</b> Nome, telefono, l'email se la scrivi, il messaggio e la cornice che hai configurato.</p>
  <p><b>Perché.</b> Solo per risponderti e prepararti un preventivo (base: la tua richiesta e il tuo consenso, art. 6.1 a e b del Regolamento UE 2016/679). Non li usiamo per pubblicità e non li cediamo a nessuno.</p>
  <p><b>Dove e per quanto.</b> Sono conservati sui server protetti di Google Firebase, che li tratta per nostro conto con le garanzie previste dal Regolamento; il sito usa reCAPTCHA di Google per bloccare i robot. Le richieste si cancellano da sole dopo 12 mesi.</p>
  <p><b>I tuoi diritti.</b> Puoi chiedere in ogni momento di vedere, correggere o cancellare i tuoi dati e ritirare il consenso, scrivendo o telefonando ai recapiti qui sopra. Puoi anche rivolgerti al Garante per la protezione dei dati personali (www.garanteprivacy.it).</p>
  <p><b>Se non li dai.</b> Senza nome e telefono non possiamo ricontattarti.</p></div></details>`;
}
/* Cambia la propria password: chiede quella attuale (Firebase la vuole per sicurezza) e la nuova, almeno 10 caratteri */
function fbPwOpen() {
  if (!FB_USER || FB_USER.isAnonymous) return;
  if (typeof navClose === 'function') navClose();
  modal(`<header><h2>Cambia password</h2><button class="x" data-a="close" aria-label="Chiudi">×</button></header>
  <p class="mute" style="margin-top:0">Accesso di <b>${esc(FB_ME && FB_ME.u || '')}</b>. Usa almeno 10 caratteri, meglio una frase facile da ricordare (es. «cornice-blu-del-1985»).</p>
  <div class="form" style="grid-template-columns:1fr"><label class="f"><span>Password attuale</span><input id="pwOld" type="password" autocomplete="current-password"></label>
  <label class="f"><span>Nuova password</span><input id="pwNew" type="password" autocomplete="new-password" minlength="10"></label>
  <label class="f"><span>Ripeti la nuova password</span><input id="pwNew2" type="password" autocomplete="new-password" minlength="10"></label></div>
  <div class="foot"><button class="btn" data-a="close">Annulla</button><button class="btn pri" data-a="fbPwSave">Cambia password</button></div>`);
  setTimeout(() => { const i = $('#pwOld'); i && i.focus(); }, 50);
}
async function fbPwSave(btn) {
  const o = $('#pwOld').value, n = $('#pwNew').value, n2 = $('#pwNew2').value;
  if (!o) return toast('Scrivi la password attuale');
  if (n.length < 10) return toast('La nuova password deve avere almeno 10 caratteri');
  if (n !== n2) return toast('Le due password nuove non sono uguali');
  if (n === o) return toast('La nuova password deve essere diversa da quella attuale');
  btn.disabled = true;
  const { U } = FBX;
  try {
    await U.reauthenticateWithCredential(FB_USER, U.EmailAuthProvider.credential(FB_USER.email, o));
    await U.updatePassword(FB_USER, n);
    close(); toast('Password cambiata. Dalla prossima volta usa quella nuova su tutti i dispositivi');
  } catch (e) {
    btn.disabled = false;
    const c = e && e.code || '';
    toast(/wrong-password|invalid-credential|invalid-login/.test(c) ? 'La password attuale non è giusta' : /too-many-requests/.test(c) ? 'Troppi tentativi: riprova fra qualche minuto' : /weak-password/.test(c) ? 'Password troppo debole: allungala' : 'Non riuscito: riprova');
  }
}
async function fbReqSend(btn) {
  if (window.OSPITE) return fbReqOspite(btn);
  if (!FB_RQ || !FB_ME || !FB_ME.cli) return toast('Il tuo accesso non è collegato a una scheda: chiedi allo studio');
  const bu = rqBuonoLeggi(); if (bu === null) return toast('Codice sconto non valido o scaduto');
  btn.disabled = true;
  const { F, fs } = FBX, id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const o = { ...FB_RQ, ...(bu ? { buono: bu } : {}), msg: ($('#rqMsg') || {}).value ? $('#rqMsg').value.trim().slice(0, 1000) : '', uid: FB_USER.uid, cli: FB_ME.cli, cliNome: FB_ME.cliNome || FB_ME.nome || '', creato: Date.now(), stato: 'nuova' };
  try { await F.setDoc(F.doc(fs, 'richieste/' + id), JSON.parse(JSON.stringify(o))); FB_RQ = null; close(); toast('Richiesta inviata allo studio: la trovi in «I miei lavori»'); }
  catch (x) { btn.disabled = false; toast('Invio non riuscito: riprova fra poco'); }
}
