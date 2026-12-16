/* Diaframe sul sito: archivio su Firebase, accesso con nome utente e password, ruoli.
   Si carica prima dello script principale di Diaframe e ne sostituisce il collegamento all'archivio. */
const FBV = 'https://www.gstatic.com/firebasejs/10.14.1/';
const EMAIL_DOM = '@utenti.diaframe.app';
let FBX = null, FB_ROLE = null, FB_USER = null, FB_ME = null, FB_BOOT = false;

async function fbLoad() {
  if (FBX) return FBX;
  const cfg = window.DIAFRAME_FB;
  if (!cfg || !cfg.apiKey) throw new Error('config');
  const [A, U, F] = await Promise.all([import(FBV + 'firebase-app.js'), import(FBV + 'firebase-auth.js'), import(FBV + 'firebase-firestore.js')]);
  const app = A.initializeApp(cfg);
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
      set: v => F.setDoc(ref, JSON.parse(JSON.stringify(v))),
      /* scrive solo se nessun altro dispositivo ha cambiato il documento nel frattempo */
      setGuard: v => F.runTransaction(fs, async t => {
        const s = await t.get(ref);
        const cur = s.exists() ? (+s.data().ts || 0) : 0;
        if (cur > (+v.ts || 0)) { const e = new Error('conflict'); e.code = 'conflict'; e.server = { ...s.data(), id: s.id }; throw e; }
        const o = JSON.parse(JSON.stringify({ ...v, ts: Math.max(Date.now(), cur + 1) }));
        t.set(ref, o); return o.ts;
      }),
      delete: () => F.deleteDoc(ref),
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
    if (FB_BOOT) return;
    if (!user) { FB_USER = null; let m = ''; try { if (sessionStorage.getItem('f28uscito')) { m = 'Sei uscito da Diaframe su tutti i dispositivi: rientra con nome utente e password.'; sessionStorage.removeItem('f28uscito'); } } catch (e) {} return fbLoginScreen(m); }
    FB_USER = user;
    try {
      const { F, fs } = FBX;
      const s = await F.getDoc(F.doc(fs, 'ruoli/' + user.uid));
      FB_ME = s.exists() ? s.data() : null;
      FB_ROLE = FB_ME && FB_ME.ruolo;
      if (!FB_ROLE || FB_ROLE === 'revocato') { await U.signOut(FBX.auth); return fbLoginScreen('Questo accesso non è più attivo. Chiedi allo studio.'); }
      fbStart();
    } catch (e) { fbScreen('Non riesco a leggere i tuoi permessi: riprova fra poco.', 'msg'); }
  });
}

/* gli archivi arrivano insieme all'apertura: un solo disegno per fotogramma */
let FBR = 0, FBT = false;
/* registro dei tempi di apertura su questo dispositivo (ultimi 12) */
function fbTempo() { if (FBT || !COLS.every(c => loaded[c])) return; FBT = true; const sec = Math.round(performance.now() / 100) / 10; try { const L = JSON.parse(localStorage.getItem('f28tempi') || '[]'); L.push({ d: Date.now(), s: sec }); localStorage.setItem('f28tempi', JSON.stringify(L.slice(-12))); } catch (e) {} }
function fbTempiHTML() { let L = []; try { L = JSON.parse(localStorage.getItem('f28tempi') || '[]'); } catch (e) {} if (!L.length) return ''; const m = L.reduce((a, x) => a + x.s, 0) / L.length; return `<p class="mute" style="font-size:13px;margin:-6px 0 18px">Velocità su questo dispositivo: dati pronti in media in <b>${String(Math.round(m * 10) / 10).replace('.', ',')} s</b> (ultime ${L.length} aperture: ${L.slice(-6).map(x => String(x.s).replace('.', ',') + ' s').join(' · ')})</p>`; }
function fbRender() { if (FBR) return; FBR = requestAnimationFrame(() => { FBR = 0; render(); }); }
function fbStart() {
  document.getElementById('glog')?.remove();
  const { F, fs } = FBX;
  BANCO_DOC = 'banchi/' + FB_USER.uid;
  document.documentElement.classList.toggle('guest', FB_ROLE === 'catalogo');
  document.documentElement.classList.toggle('isadmin', FB_ROLE === 'admin');
  window.GUEST = FB_ROLE === 'catalogo';
  const keep = FB_ROLE === 'catalogo' ? ['home', 'galleria', 'banco', 'catalogo', 'prova'] : null;
  if (!VIEWS.some(v => v[0] === 'galleria')) VIEWS.splice(1, 0, ['galleria', 'Galleria']);
  if (FB_ROLE === 'admin' && !VIEWS.some(v => v[0] === 'accessi')) VIEWS.push(['accessi', 'Accessi']);
  if (keep) VIEWS.splice(0, VIEWS.length, ...VIEWS.filter(v => keep.includes(v[0])));
  db = fbAdapter();
  if (FB_ROLE === 'catalogo') {
    mode = 'guest'; setStore();
    F.onSnapshot(F.collection(fs, 'catalogo'), s => { D.articoli = s.docs.map(d => noCat({ ...d.data(), id: d.id })); fbRender(); }, () => toast('Catalogo non disponibile'));
    F.onSnapshot(F.doc(fs, 'catalogo_info/studio'), s => { if (s.exists()) { S = { ...DEF, ...s.data() }; fbCheckOut(); render(); } }, () => {});
    db.doc(BANCO_DOC).onSnapshot(s => { if (s.exists) { const d = s.data(); if (d.dev !== DEV && (+d.ts || 0) > (+B.ts || 0)) { B = { ...d, righe: (d.righe || []).map(r => ({ ...r })) }; render(); } } }, () => {});
    return render();
  }
  mode = 'db'; setStore();
  COLS.forEach(c => db.collection(c).onSnapshot(s => { if (s.fromCache && loaded[c]) return; D[c] = s.docs.map(d => noCat({ ...d.data(), id: d.id })); if (!s.fromCache) loaded[c] = 1; fbTempo(); fbRender(); }, () => toast('Errore archivio: ' + c)));
  db.doc(BANCO_DOC).onSnapshot(s => { if (!s.exists) return; const d = s.data(); if (d.dev !== DEV && (+d.ts || 0) > (+B.ts || 0)) { B = { ...d, righe: (d.righe || []).map(r => ({ ...r })) }; ls.set('f28banco', B); if (view === 'banco' || view === 'prova') render(); } }, () => {});
  db.doc('config/studio').onSnapshot(s => { if (s.exists) S = { ...DEF, ...s.data() }; loaded.S = 1; fbCheckOut(); render(); }, () => {});
  if (FB_ROLE === 'admin') F.onSnapshot(F.collection(fs, 'ruoli'), s => { FB_UTENTI = s.docs.map(d => ({ ...d.data(), uid: d.id })); if (view === 'accessi') render(); }, () => {});
}

/* ---------- catalogo pubblico, senza prezzi, per chi ha solo il catalogo ---------- */
const CAT_K = ['cod', 'des', 'um', 'larg', 'tinta', 'stile', 'essenza', 'sez', 'autore', 'tecnica', 'misure', 'nuovo', 'fotoAR', 'foto', 'pref', 'anno', 'operaW', 'operaH', 'operaCornice', 'operaParete', 'operaSala', 'fotoCat', 'operaAR', 'fotoT', 'profFoto', 'profH', 'profB'];
function catProj(a) { const o = {}; CAT_K.forEach(k => { if (a[k] != null && a[k] !== '') o[k] = a[k]; }); o.sez = sezOf(a); if (o.sez === 'opere') o.giac = +a.giac > 0 ? 1 : 0; return o; }
function catSync(a) { if (mode !== 'db' || !FBX || !a || !a.id) return; FBX.F.setDoc(FBX.F.doc(FBX.fs, 'catalogo/' + a.id), JSON.parse(JSON.stringify(catProj(a)))).catch(() => {}); }
function catDel(id) { if (mode !== 'db' || !FBX) return; FBX.F.deleteDoc(FBX.F.doc(FBX.fs, 'catalogo/' + id)).catch(() => {}); }
function catInfo() { if (mode !== 'db' || !FBX) return; const o = {}; ['nome', 'indirizzo', 'cap', 'citta', 'prov', 'tel', 'email', 'pass', 'sfrido', 'areaMin', 'soggetti', 'tinte', 'esciTutti'].forEach(k => { if (S[k] != null) o[k] = S[k]; }); FBX.F.setDoc(FBX.F.doc(FBX.fs, 'catalogo_info/studio'), o).catch(() => {}); }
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
   <div class="gle" role="alert">${esc(msg)}</div><button id="glb">${first ? 'Crea l\'amministratore' : 'Accedi'}</button></form>`);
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
const RUOLI = [['completo', 'Completo · prezzi, clienti, lavori'], ['catalogo', 'Solo catalogo · senza prezzi'], ['admin', 'Amministratore']];
function vAccessi() {
  if (FB_ROLE !== 'admin') return '<div class="empty">Solo l\'amministratore gestisce gli accessi.</div>';
  const L = FB_UTENTI.filter(x => x.ruolo !== 'revocato').sort((a, b) => (a.nome || a.u).localeCompare(b.nome || b.u));
  return `<div class="head"><div><h1>Accessi</h1><p>Chi può entrare in Diaframe e cosa vede. Le credenziali le crei tu e le comunichi tu.</p></div><div class="tools"><button class="btn" data-a="fbLight" title="Sposta le foto degli articoli dall'archivio a file WebP su Storage: Diaframe si apre molto più in fretta">Alleggerisci l'archivio${(()=>{const n=D.articoli.filter(x=>isData(x.foto)||isData(x.profFoto)).length;return n?' · '+n:''})()}</button><button class="btn del" data-a="fbAllOut" title="Tutti i dispositivi, compreso questo, dovranno rientrare con nome utente e password">Esci da tutti i dispositivi</button><button class="btn" data-a="fbCatAll" title="Rigenera il catalogo senza prezzi da tutti gli articoli">Aggiorna catalogo pubblico</button></div></div>
  ${fbTempiHTML()}
  ${FB_NEW ? `<div class="panel" style="margin-bottom:18px"><b>Credenziali pronte: comunicale tu alla persona</b><p style="margin:6px 0">Sito: <b>${esc(location.origin + location.pathname.replace(/app\/?$/, ''))}</b><br>Nome utente <b>${esc(FB_NEW.u)}</b> · Password <b>${esc(FB_NEW.p)}</b></p><p class="mute" style="font-size:13px;margin:0 0 8px">La password non si può rivedere: copiala adesso.</p><button class="btn sm" data-a="fbCopy">Copia</button></div>` : ''}
  <div class="panel" style="margin-bottom:22px"><form id="fbUf" class="form accf"><label class="f"><span>Nome utente</span><input id="fbU" autocapitalize="none" spellcheck="false" placeholder="es. nicola" required></label><label class="f"><span>Password</span><input id="fbP" required minlength="8" autocomplete="new-password" autocapitalize="none" spellcheck="false"></label><label class="f"><span>Nome e ruolo (per te)</span><input id="fbN" placeholder="es. Nicola · laboratorio"></label><label class="f"><span>Cosa vede</span><select id="fbR">${RUOLI.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label><div class="full tools"><button type="button" class="btn sm" data-a="fbGen">Genera password</button><button class="btn pri">Crea credenziali</button></div></form></div>
  ${L.length ? `<div class="tbl"><table class="stack"><thead><tr><th>Persona</th><th>Nome utente</th><th>Cosa vede</th><th>Creato</th><th></th></tr></thead><tbody>${L.map(x => `<tr><td data-l="Persona"><b>${esc(x.nome || '—')}</b></td><td data-l="Nome utente">${esc(x.u)}</td><td data-l="Cosa vede">${x.uid === FB_USER.uid ? 'Amministratore (tu)' : `<select data-fbr="${esc(x.uid)}" style="width:auto">${RUOLI.map(([k, l]) => `<option value="${k}" ${x.ruolo === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`}</td><td data-l="Creato" class="mute">${x.creato ? new Date(x.creato).toLocaleDateString('it-IT') : ''}</td><td style="text-align:right;white-space:nowrap">${x.uid === FB_USER.uid ? '' : `<button class="btn sm" data-a="fbReset" data-id="${esc(x.uid)}">Nuova password</button> <button class="btn sm del" data-a="fbRevoke" data-id="${esc(x.uid)}">Revoca</button>`}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Nessuna persona.</div>'}`;
}
function fbGenPw() { const W = ['cornice', 'asta', 'vetro', 'tela', 'oro', 'noce', 'acero', 'luce', 'ombra', 'telaio', 'colore', 'quadro', 'tufo', 'sasso', 'argento', 'gesso']; const r = n => crypto.getRandomValues(new Uint32Array(1))[0] % n; return W[r(16)] + '-' + W[r(16)] + '-' + (100 + r(900)); }
async function fbCreate(u, p, nome, ruolo, emailIdx) {
  const { A, U, F, fs, cfg } = FBX;
  const email = emailIdx ? DF.norm(u) + '.' + emailIdx + EMAIL_DOM : fbEmail(u);
  const sec = A.initializeApp(cfg, 'crea-' + Date.now());
  try {
    const sa = U.getAuth(sec);
    const c = await U.createUserWithEmailAndPassword(sa, email, p);
    const bt = F.writeBatch(fs);
    bt.set(F.doc(fs, 'ruoli/' + c.user.uid), { u, nome, ruolo, email, creato: Date.now() });
    bt.set(F.doc(fs, 'login/' + u), { email });
    await bt.commit();
    await U.signOut(sa);
  } finally { try { await A.deleteApp(sec); } catch (e) {} }
}
document.addEventListener('submit', async e => {
  if (e.target.id !== 'fbUf') return;
  e.preventDefault();
  const u = DF.norm($('#fbU').value), p = $('#fbP').value, nome = $('#fbN').value.trim(), ruolo = $('#fbR').value;
  if (!/^[a-z0-9._-]{3,}$/.test(u)) return toast('Nome utente: almeno 3 caratteri tra lettere, numeri, punto e trattino');
  if (p.length < 8) return toast('La password deve avere almeno 8 caratteri');
  if (FB_UTENTI.some(x => x.u === u && x.ruolo !== 'revocato')) return toast('Questo nome utente esiste già');
  try { const n = FB_UTENTI.filter(x => x.u === u).length; await fbCreate(u, p, nome, ruolo, n || 0); FB_NEW = { u, p }; render(); }
  catch (x) { toast(/email-already-in-use/.test(x.code || '') ? 'Nome utente già usato in passato: scegline un altro' : 'Non riuscito: ' + (x.message || x)); }
}, true);
document.addEventListener('change', async e => {
  const id = e.target.dataset && e.target.dataset.fbr; if (!id) return;
  const { F, fs } = FBX; try { await F.updateDoc(F.doc(fs, 'ruoli/' + id), { ruolo: e.target.value }); toast('Permessi aggiornati'); } catch (x) { toast('Non riuscito'); }
}, true);
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-a]'); if (!t) return; const a = t.dataset.a;
  if (a === 'gOut' || a === 'fbOut') { e.stopImmediatePropagation(); return fbLogout(); }
  if (!a.startsWith('fb')) return;
  e.stopImmediatePropagation();
  const { F, fs } = FBX || {};
  if (a === 'fbGen') { $('#fbP').value = fbGenPw(); return; }
  if (a === 'fbCopy' && FB_NEW) { navigator.clipboard.writeText(`Diaframe · ${location.origin + location.pathname.replace(/app\/?$/, '')}\nNome utente: ${FB_NEW.u}\nPassword: ${FB_NEW.p}`).then(() => toast('Copiate'), () => toast('Copia non riuscita')); return; }
  if (a === 'fbLight') { return alleggerisci(); }
  if (a === 'fbAllOut') { ask('Far uscire Diaframe da tutti i dispositivi, compreso questo? Tutti dovranno rientrare con nome utente e password.', async () => { S.esciTutti = Date.now(); await saveS(); toast('Fatto: tutti i dispositivi escono'); fbCheckOut(); }, 'Esci da tutti'); return; }
  if (a === 'fbCatAll') { toast('Aggiorno il catalogo…'); try { const n = await catAll(); toast('Catalogo aggiornato: ' + n + ' articoli'); } catch (x) { toast('Non riuscito'); } return; }
  if (a === 'fbRevoke' || a === 'fbReset') {
    const x = FB_UTENTI.find(z => z.uid === t.dataset.id); if (!x) return;
    if (a === 'fbRevoke') return ask('Revocare l\'accesso a ' + (x.nome || x.u) + '?', async () => { const bt = F.writeBatch(fs); bt.update(F.doc(fs, 'ruoli/' + x.uid), { ruolo: 'revocato' }); bt.delete(F.doc(fs, 'login/' + x.u)); await bt.commit(); FB_NEW = null; toast('Accesso revocato'); }, 'Revoca');
    return ask('Creare una nuova password per ' + (x.nome || x.u) + '? Quella vecchia smetterà di funzionare.', async () => {
      const p = fbGenPw(); const n = FB_UTENTI.filter(z => z.u === x.u).length;
      try { await F.updateDoc(F.doc(fs, 'ruoli/' + x.uid), { ruolo: 'revocato' }); await fbCreate(x.u, p, x.nome || '', x.ruolo, n); FB_NEW = { u: x.u, p }; render(); }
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
async function fbUpload(path, blob) {
  if (!FB_USER || !['admin', 'completo'].includes(FB_ROLE)) return '';
  const { S, st } = await fbStorage();
  const ref = S.ref(st, path);
  await S.uploadBytes(ref, blob, { ...(/^aste\//.test(path) ? { cacheControl: 'public, max-age=31536000, immutable' } : {}), contentType: blob.type || (/\.pdf$/i.test(path) ? 'application/pdf' : /\.jpe?g$/i.test(path) ? 'image/jpeg' : /\.html?$/i.test(path) ? 'text/html' : 'application/octet-stream') });
  return await S.getDownloadURL(ref);
}
