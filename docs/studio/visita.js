import { THREE, caricaStudio, creaRenderer, V } from './studio3d.js';
const PUNTI = {
  ingresso: [V(2.0, -8.7, 1.62), V(2.05, 0, 1.42)],
  sinistra: [V(2.95, -6.9, 1.6), V(.1, -3.4, 1.55)],
  fondo: [V(1.15, -4.6, 1.72), V(2.5, 0, 1.5)],
  destra: [V(1.05, -6.4, 1.6), V(4.1, -3.2, 1.5)]
};
export async function avviaVisita(box, { onStato } = {}) {
  const cv = box.querySelector('canvas');
  const { scene, quadri } = await caricaStudio((a, b) => onStato && onStato('carico', b ? a / b : 0));
  const r = creaRenderer(cv), cam = new THREE.PerspectiveCamera(50, 1, .05, 40);
  const fermo = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let pos = PUNTI.ingresso[0].clone(), yaw = 0, pit = 0, volo = null, ultimo = -1e9, attivo = true, vy = 0;
  const angoli = (p, t) => { const d = t.clone().sub(p).normalize(); return [Math.atan2(-d.x, -d.z), Math.asin(d.y)]; };
  [yaw, pit] = angoli(...PUNTI.ingresso);
  const misura = () => { const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; r.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < 1 ? 66 : w / h < 1.5 ? 56 : 48; cam.updateProjectionMatrix(); };
  const ro = new ResizeObserver(misura); ro.observe(box); misura();
  function vola(p, t, ms = 2200) {
    let [y1, p1] = angoli(p, t); const dy = ((y1 - yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    volo = { a: pos.clone(), b: p.clone(), y0: yaw, y1: yaw + dy, p0: pit, p1, t: performance.now(), ms: fermo ? 1 : ms }; ultimo = performance.now() + ms;
  }
  let giu = null;
  cv.addEventListener('pointerdown', e => { giu = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => {
    if (!giu) return; const k = cam.fov * Math.PI / 180 / box.clientHeight * 1.15;
    volo = null; vy = (e.clientX - giu.x) * k; yaw += vy; pit = THREE.MathUtils.clamp(pit + (e.clientY - giu.y) * k, -.75, .55); giu.x = e.clientX; giu.y = e.clientY; ultimo = performance.now();
  });
  const su = e => {
    if (!giu) return; const click = Math.hypot(e.clientX - giu.x0, e.clientY - giu.y0) < 7; giu = null; if (!click || e.type === 'pointercancel') return;
    const b = cv.getBoundingClientRect(), rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam);
    const h = rc.intersectObjects(scene.children, true)[0]; if (h && h.object.material.name.startsWith('A_')) guarda(h.object);
  };
  cv.addEventListener('pointerup', su); cv.addEventListener('pointercancel', su);
  function guarda(o) {
    const bb = new THREE.Box3().setFromObject(o), c = bb.getCenter(new THREE.Vector3()), s = bb.getSize(new THREE.Vector3());
    const na = o.geometry.attributes.normal, n = new THREE.Vector3(na.getX(0), na.getY(0), na.getZ(0)).transformDirection(o.matrixWorld); n.y = 0; n.normalize();
    if (n.dot(V(2, -4, 1.5).sub(c)) < 0) n.negate();
    const w = Math.max(s.x, s.z), t = Math.tan(cam.fov * Math.PI / 360), d = Math.max(.9, s.y / 2 / t * 1.75, w / 2 / t / cam.aspect * 1.35);
    vola(c.clone().addScaledVector(n, d), c); onStato && onStato('opera');
  }
  const ck = new THREE.Clock();
  r.setAnimationLoop(() => {
    if (!attivo || document.hidden) return; const now = performance.now(), dt = Math.min(ck.getDelta(), .05);
    if (volo) { let u = Math.min(1, (now - volo.t) / volo.ms); const e = u * u * u * (u * (6 * u - 15) + 10); pos.lerpVectors(volo.a, volo.b, e); yaw = volo.y0 + (volo.y1 - volo.y0) * e; pit = volo.p0 + (volo.p1 - volo.p0) * e; if (u === 1) volo = null; }
    else if (!giu) { yaw += vy; vy *= Math.pow(.02, dt); if (!fermo && now - ultimo > 2500) yaw += Math.cos(now / 6000) * .012 * dt; }
    cam.position.copy(pos); cam.rotation.set(pit, yaw, 0, 'YXZ'); r.render(scene, cam);
  });
  onStato && onStato('pronto');
  return {
    vai(k) { vola(...PUNTI[k]); }, attiva(v) { attivo = v; if (v) { ck.getDelta(); misura(); } }, cam,
    // libera la memoria della scheda grafica quando si chiude la visita
    chiudi() { attivo = false; r.setAnimationLoop(null); ro.disconnect(); scene.traverse(o => { if (o.isMesh) { o.geometry.dispose(); const m = o.material; if (m.map) m.map.dispose(); if (m.lightMap) m.lightMap.dispose(); m.dispose(); } }); r.dispose(); r.forceContextLoss(); }
  };
}
