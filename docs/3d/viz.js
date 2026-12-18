/* Diaframe · inquadrature 3D della cornice (vista intera, angolo, tre quarti, profilo, passepartout e vetro).
   La cornice si costruisce con la foto vera dell'asta, larghezza e altezza del profilo, tagli a 45°,
   luce dall'alto a sinistra e ombra sul muro. Tutto avviene nel browser: niente esce dallo studio.

   viz = { w, h            misure dell'opera (cm)
           img             foto dell'opera (indirizzo o data URL), facoltativa
           m: { foto, fotoAR, fotoSeam, larg (mm), alt (mm), tinta, col, des, stile }
           p: { col, cm } | null     passepartout (colore e bordo in cm)
           g: true|false            vetro
           wall            colore del muro }                                                    */
import * as THREE from './three.module.min.js';
import { RoomEnvironment } from './RoomEnvironment.js';

let R = null, ENV = null;
const TEX = new Map();

function renderer(W, H) {
  if (!R) {
    R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
    R.outputColorSpace = THREE.SRGBColorSpace;
    R.toneMapping = THREE.ACESFilmicToneMapping;
    R.toneMappingExposure = .92;
    R.shadowMap.enabled = true;
    R.shadowMap.type = THREE.PCFSoftShadowMap;
    const pm = new THREE.PMREMGenerator(R);
    ENV = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  }
  R.setPixelRatio(1);
  R.setSize(W, H, false);
  return R;
}

async function loadTex(src, mirror) {
  if (!src) return null;
  const key = src + (mirror ? '#m' : '');
  if (TEX.has(key)) return TEX.get(key);
  let url = src;
  try {
    if (!/^data:|^blob:/.test(src)) {
      /* la copia già mostrata nella pagina (Galleria, miniature) non ha il permesso di lettura: in quel caso si riscarica */
      let r = await fetch(src, { mode: 'cors' }).catch(() => null);
      if (!r || !r.ok) r = await fetch(src, { mode: 'cors', cache: 'reload' });
      if (!r.ok) throw 0;
      url = URL.createObjectURL(await r.blob());
    }
    const t = await new THREE.TextureLoader().loadAsync(url);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = mirror ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.anisotropy = 8;
    TEX.set(key, t);
    return t;
  } catch (e) { TEX.set(key, null); return null; }
}

/* colore medio della foto dell'asta: serve per i fianchi della cornice */
function avgColor(tex, fallback) {
  try {
    const im = tex.image, c = document.createElement('canvas'); c.width = 16; c.height = 16;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0, 16, 16);
    const d = g.getImageData(0, 0, 16, 16).data; let r = 0, gg = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; }
    return new THREE.Color(`rgb(${Math.round(r / n)},${Math.round(gg / n)},${Math.round(b / n)})`);
  } catch (e) { return new THREE.Color(fallback || '#8a6a45'); }
}

/* forma del profilo (0 = bordo interno, 1 = bordo esterno), altezza relativa */
function profileFn(m) {
  const d = ((m.des || '') + ' ' + (m.stile || '')).toLowerCase();
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  if (/piatt|cubott|box|cassett|filo|liscia/.test(d)) return s => 1 - .05 * (1 - sm(0, .06, s)) - .05 * sm(.94, 1, s);
  if (/tond|bomb|baull|mezzo ?tondo/.test(d)) return s => .62 + .38 * Math.sin(Math.PI * Math.min(1, s * .9 + .05));
  if (/scav|gola|cavett|concav/.test(d)) return s => .9 - .28 * Math.sin(Math.PI * s) + .08 * s;
  /* sagomata classica: sale dal filo interno verso l'esterno, poi si arrotonda */
  return s => .5 + .5 * sm(0, .72, s) - .08 * sm(.86, 1, s) + .04 * Math.sin(s * Math.PI * 3) * (1 - s);
}

/* un lato della cornice, costruito come «lato alto»: filo interno a y = yi, lungo da -a a +a */
function sideGeom(pts, a, yi, uScale, withUV) {
  const n = pts.length, pos = [], uv = [], idx = [];
  let tot = 0; const arc = [0];
  for (let j = 1; j < n; j++) { tot += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]); arc.push(tot); }
  for (let j = 0; j < n; j++) {
    const [x, z] = pts[j], y = yi + x, xs = -(a + x), xe = a + x;
    pos.push(xs, y, z, xe, y, z);
    const v = withUV ? 1 - arc[j] / (tot || 1) : 0;
    uv.push(xs / uScale, v, xe / uScale, v);
  }
  for (let j = 0; j < n - 1; j++) { const i = j * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function frameGroup(v, faceMat, sideMat, Wi, Hi, L, Hh, zArt) {
  const grp = new THREE.Group(), f = profileFn(v.m), N = 22;
  /* frontale: dal filo esterno al filo interno (la foto dell'asta ha in alto il bordo esterno) */
  const front = [];
  for (let k = 0; k <= N; k++) { const s = 1 - k / N; front.push([s * L, Hh * f(s)]); }
  const inner = [[0, Hh * f(0)], [0, zArt - .05]];
  const outer = [[L, 0], [L, Hh * f(1)]];
  const ti = faceMat.map && faceMat.map.image, ar = Math.max(.5, ti && ti.width ? ti.width / ti.height : +v.m.fotoAR || 4), uS = L * ar;
  const sides = [[Wi / 2, Hi / 2, 0], [Wi / 2, Hi / 2, Math.PI], [Hi / 2, Wi / 2, -Math.PI / 2], [Hi / 2, Wi / 2, Math.PI / 2]];
  for (const [a, yi, rot] of sides) {
    for (const [pts, mat, uvOn] of [[front, faceMat, true], [inner, sideMat, false], [outer, sideMat, false]]) {
      const g = sideGeom(pts, a, yi, uS, uvOn); g.rotateZ(rot);
      const me = new THREE.Mesh(g, mat); me.castShadow = true; me.receiveShadow = true; grp.add(me);
    }
    /* giunto a 45°: una linea sottile più scura */
  }
  return grp;
}

function artTexture(tex) {
  if (tex) return tex;
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 512, 512); gr.addColorStop(0, '#efe9df'); gr.addColorStop(1, '#ddd4c6');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  g.fillStyle = 'rgba(0,0,0,.18)'; g.font = '600 34px -apple-system,Segoe UI,Helvetica,Arial'; g.textAlign = 'center'; g.fillText('La tua opera', 256, 266);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* l'immagine dell'opera riempie il riquadro (come «cover») */
function coverUV(tex, w, h) {
  if (!tex || !tex.image || !tex.image.width) return;
  const ia = tex.image.width / tex.image.height, ba = w / h;
  tex.repeat.set(1, 1); tex.offset.set(0, 0);
  if (ia > ba) { tex.repeat.x = ba / ia; tex.offset.x = (1 - tex.repeat.x) / 2; }
  else { tex.repeat.y = ia / ba; tex.offset.y = (1 - tex.repeat.y) / 2; }
}

export async function renderViews(v, opt = {}) {
  const W = opt.W || 1200, H = opt.H || 900;
  const w = Math.max(5, +v.w || 30), h = Math.max(5, +v.h || 40);
  const pc = v.p ? Math.max(0, +v.p.cm || 0) : 0;
  /* bordi del passepartout (uguali, oppure più alto sotto / liberi) */
  const ps = v.p && v.p.sides ? v.p.sides : { t: pc, b: pc, l: pc, r: pc };
  const Wi = w + ps.l + ps.r, Hi = h + ps.t + ps.b;           /* interno cornice (opera + passepartout) */
  const cx = (ps.l - ps.r) / 2, cy = (ps.b - ps.t) / 2;        /* centro della finestra sull'opera */
  const L = Math.max(.8, (+v.m.larg || 30) / 10);              /* larghezza del profilo in cm */
  const Hh = (+v.m.alt > 0 ? +v.m.alt / 10 : Math.min(4.5, Math.max(1.4, L * .65)));
  const lip = Math.min(1.1, Math.max(.35, Hh * .32));
  const f0 = profileFn(v.m)(0) * Hh, zArt = Math.max(.3, f0 - lip);
  const ov = .5;                                               /* la battuta copre mezzo centimetro */
  const Fw = Wi - 2 * ov, Fh = Hi - 2 * ov, Wo = Fw + 2 * L, Ho = Fh + 2 * L;

  const rd = renderer(W, H);
  const sc = new THREE.Scene();
  sc.environment = ENV; sc.environmentIntensity = .55; sc.background = new THREE.Color(v.wall || '#ece8e1');

  const mirror = !v.m.fotoSeam;
  const [mt, at] = await Promise.all([loadTex(v.m.foto, mirror), loadTex(v.img, false)]);
  const d = ((v.m.des || '') + ' ' + (v.m.tinta || '')).toLowerCase();
  const metal = /oro|gold|argent|silver|bronz|rame|foglia|metal/.test(d), lacc = /lacc|lucid/.test(d);
  const faceMat = new THREE.MeshStandardMaterial({ map: mt || null, color: mt ? 0xffffff : new THREE.Color(v.m.col || '#8a6a45'),
    roughness: metal ? .32 : lacc ? .28 : .62, metalness: metal ? .55 : 0, envMapIntensity: metal ? 1.1 : .55, side: THREE.DoubleSide });
  const sideCol = mt ? avgColor(mt, v.m.col).multiplyScalar(.72) : new THREE.Color(v.m.col || '#8a6a45').multiplyScalar(.75);
  const sideMat = new THREE.MeshStandardMaterial({ color: sideCol, roughness: .7, metalness: metal ? .3 : 0, side: THREE.DoubleSide });

  /* muro e luce */
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(Wo * 8 + 200, Ho * 8 + 200), new THREE.MeshStandardMaterial({ color: new THREE.Color(v.wall || '#ece8e1'), roughness: .96 }));
  wall.position.z = -.35; wall.receiveShadow = true; sc.add(wall);
  sc.add(new THREE.HemisphereLight(0xffffff, 0x8a8178, .3));
  const D0 = Math.max(Wo, Ho);
  const sun = new THREE.DirectionalLight(0xfff1de, 2.6);
  sun.position.set(-D0 * .7, D0 * 1.2, D0 * .95); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02; sun.shadow.radius = 9; sun.shadow.blurSamples = 16;
  const sh = sun.shadow.camera, SB = D0 * 2.2 + 60; sh.left = -SB; sh.right = SB; sh.top = SB; sh.bottom = -SB; sh.near = 1; sh.far = D0 * 6 + 200;
  sc.add(sun); sc.add(sun.target);

  /* cornice */
  sc.add(frameGroup(v, faceMat, sideMat, Fw, Fh, L, Hh, zArt));
  /* fondo dietro (chiude la vista di profilo) */
  /* il fondo resta sempre dietro l'opera (con le aste basse copriva la foto) */
  const bd = Math.max(.04, Math.min(.3, zArt - .1));
  const back = new THREE.Mesh(new THREE.BoxGeometry(Wo - .2, Ho - .2, bd), new THREE.MeshStandardMaterial({ color: 0x6b5a48, roughness: .9 }));
  back.position.z = bd / 2; back.castShadow = true; sc.add(back);

  /* opera */
  const atx = artTexture(at); coverUV(atx, w, h);
  const art = new THREE.Mesh(new THREE.PlaneGeometry(w + (v.p ? .6 : 0), h + (v.p ? .6 : 0)), new THREE.MeshStandardMaterial({ map: atx, roughness: .85 }));
  art.position.set(cx, cy, zArt); art.receiveShadow = true; sc.add(art);

  /* passepartout con taglio smussato */
  let zTop = zArt + .02;
  if ((ps.t || ps.b || ps.l || ps.r) && v.p) {
    const t = .16, b = .18; zTop = zArt + t;
    const sp = new THREE.Shape(); sp.moveTo(-Wi / 2, -Hi / 2); sp.lineTo(Wi / 2, -Hi / 2); sp.lineTo(Wi / 2, Hi / 2); sp.lineTo(-Wi / 2, Hi / 2);
    const ho = new THREE.Path(); const hw = w / 2 + b, hh = h / 2 + b;
    ho.moveTo(cx - hw, cy - hh); ho.lineTo(cx - hw, cy + hh); ho.lineTo(cx + hw, cy + hh); ho.lineTo(cx + hw, cy - hh); sp.holes.push(ho);
    const pm = new THREE.Mesh(new THREE.ShapeGeometry(sp), new THREE.MeshStandardMaterial({ color: new THREE.Color(v.p.col || '#f4f1ea'), roughness: .92 }));
    pm.position.z = zTop; pm.receiveShadow = true; pm.castShadow = true; sc.add(pm);
    /* smusso bianco: dal foro in alto alla finestra sull'opera */
    const core = new THREE.MeshStandardMaterial({ color: 0xfbf9f3, roughness: .9, side: THREE.DoubleSide });
    const q = (a, b2, c, d2) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b2, ...c, ...a, ...c, ...d2].map((n, i) => i % 3 === 0 ? n + cx : i % 3 === 1 ? n + cy : n), 3)); g.computeVertexNormals(); const me = new THREE.Mesh(g, core); me.receiveShadow = true; sc.add(me); };
    const z1 = zTop, z0 = zArt + .01, x0 = w / 2, y0 = h / 2;
    q([-hw, hh, z1], [hw, hh, z1], [x0, y0, z0], [-x0, y0, z0]);
    q([hw, -hh, z1], [-hw, -hh, z1], [-x0, -y0, z0], [x0, -y0, z0]);
    q([-hw, -hh, z1], [-hw, hh, z1], [-x0, y0, z0], [-x0, -y0, z0]);
    q([hw, hh, z1], [hw, -hh, z1], [x0, -y0, z0], [x0, y0, z0]);
  }
  /* vetro: quasi invisibile, si vede solo nei riflessi */
  if (v.g) {
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(Wi, Hi), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .07, roughness: .02, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 2.2, depthWrite: false }));
    gl.position.z = zTop + .12; sc.add(gl);
  }

  /* inquadrature */
  const cam = new THREE.PerspectiveCamera(30, W / H, .5, 5000);
  const fit = (hgt, wid) => Math.max(hgt, wid / (W / H)) / 2 / Math.tan(THREE.MathUtils.degToRad(15));
  const dist = fit(Ho, Wo) * 1.22;
  const shots = [];
  const shot = (key, label, pos, tgt, fov = 30) => { cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(...pos); cam.lookAt(...tgt); rd.render(sc, cam); shots.push({ key, label, url: rd.domElement.toDataURL('image/jpeg', .9) }); };
  shot('intera', 'Vista intera', [0, Ho * .02, dist], [0, 0, 0]);
  const ax = -Wo / 2 + L * .55, ay = Ho / 2 - L * .55, kc = Math.min(70, Math.max(16, L * 6 + Math.min(w, h) * .12));
  shot('angolo', 'Angolo', [ax - kc * .32, ay + kc * .26, Hh + kc], [ax + L * .9, ay - L * .9, Hh * .4], 32);
  const a3 = THREE.MathUtils.degToRad(38);
  shot('tre', 'Tre quarti', [Math.sin(a3) * dist * 1.04, Ho * .06, Math.cos(a3) * dist * 1.04], [0, 0, 0]);
  /* profilo: l'angolo in alto a destra visto quasi di lato, per leggere lo spessore e lo stacco dal muro */
  const kp = Math.min(90, Math.max(20, L * 9 + Hh * 4 + 10)), pt = [Wo / 2 - L * .3, Ho / 2 - Math.min(Ho * .25, kp * .35), Hh * .5];
  shot('profilo', 'Profilo', [pt[0] + kp * .93, pt[1] + kp * .22, pt[2] + kp * .3], pt, 34);
  if (v.p || v.g) {
    /* angolo in basso a destra della finestra: smusso del passepartout, filo della cornice e riflesso del vetro */
    const pr = Math.max(ps.r, ps.b), kq = Math.min(45, Math.max(14, pr * 2.2 + L * 2 + 6)), tq = [cx + w / 2 + ps.r * .45, cy - h / 2 - ps.b * .45, zArt];
    shot('dettaglio', v.p && v.g ? 'Passepartout e vetro' : v.p ? 'Passepartout' : 'Vetro', [tq[0] - kq * .55, tq[1] - kq * .5, tq[2] + kq * .85], tq, 36);
  }
  /* pulizia */
  sc.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== faceMat && o.material !== sideMat) o.material.dispose(); });
  faceMat.dispose(); sideMat.dispose(); if (!at && atx) atx.dispose();
  return shots;
}
