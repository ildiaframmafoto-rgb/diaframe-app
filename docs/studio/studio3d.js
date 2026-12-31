// Studio Il Diaframma in 3D: luci già calcolate nel file, quindi gira anche sul telefono.
import * as THREE from '../3d/three.module.min.js';
import { GLTFLoader } from './GLTFLoader.js';
export { THREE };
// Tono "fotografico" identico al rendering originale
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\( vec3 color \) \{[^}]*\}/, `
vec3 cvAg(vec3 x){vec3 x2=x*x,x4=x2*x2;return 15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;}
vec3 CustomToneMapping( vec3 color ) { vec3 l=color*toneMappingExposure;
l=mat3(.842479,.0423282,.0423757,.0784336,.8784686,.0784336,.0792237,.0791661,.879143)*l;
l=clamp(log2(max(l,1e-6)),-12.47393,4.026069);l=(l+12.47393)/16.499999;l=cvAg(l);
float y=dot(l,vec3(.2126,.7152,.0722));l=pow(max(l,0.),vec3(1.17));l=y+(l-y)*1.03;
l=mat3(1.196879,-.0528969,-.0529716,-.0980209,1.151903,-.0980435,-.0990297,-.0989612,1.1510737)*l;return pow(clamp(l,0.,1.),vec3(2.2)); }`);
const LM = { shell: 'lm_shell.jpg', furn: 'lm_furn.jpg' };
export async function caricaStudio(onProgress, base = new URL('./', import.meta.url).href) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1b1816);
  const tl = new THREE.TextureLoader();
  const scale = await (await fetch(base + 'luci.json')).json();
  const tex = {};
  await Promise.all(Object.entries(LM).map(async ([k, f]) => {
    const t = await tl.loadAsync(base + f); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.channel = 1; t.anisotropy = 4; tex[k] = t;
  }));
  const g = await new Promise((ok, no) => new GLTFLoader().load(base + 'studio.glb', ok, e => onProgress && onProgress(e.loaded, e.total), no));
  const quadri = [];
  g.scene.updateMatrixWorld(true);
  g.scene.traverse(o => {
    if (!o.isMesh) return;
    let k = null; for (let p = o; p; p = p.parent) if (/^(shell|furn|glow)/.test(p.name)) { k = p.name.match(/^(shell|furn|glow)/)[1]; break; }
    const m = o.material, n = m.name;
    if (k === 'glow' || !k) { o.material = new THREE.MeshBasicMaterial({ color: n.startsWith('lamp') ? new THREE.Color(3.0, 2.8, 2.55) : new THREE.Color(9, 8, 6.6), side: THREE.DoubleSide }); return; }
    if (m.map) m.map.anisotropy = 8;
    o.material = new THREE.MeshBasicMaterial({ name: n, map: m.map, color: m.color, side: THREE.DoubleSide, lightMap: tex[k], lightMapIntensity: scale[k] * Math.PI });
    if (n === 'steel' || n === 'alu') o.material = new THREE.MeshStandardMaterial({ name: n, color: 0xb9b6b0, roughness: .45, metalness: .25, side: THREE.DoubleSide });
    if (n.startsWith('A_')) { o.geometry.computeBoundingBox(); quadri.push(o); }
  });
  // queste luci toccano solo i metalli: tutto il resto ha la luce già calcolata
  scene.add(new THREE.HemisphereLight(0xfff1e2, 0x8a7c70, 1.5)); const sole = new THREE.DirectionalLight(0xfff1e2, 1.1); sole.position.set(-1, 2, 3); scene.add(sole);
  scene.add(g.scene);
  return { scene, quadri };
}
export function creaRenderer(canvas, dpr) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: !!window.CATTURA });
  r.setPixelRatio(dpr || Math.min(devicePixelRatio, 2)); r.toneMapping = THREE.CustomToneMapping; r.toneMappingExposure = 1.5; return r;
}
// x destra, y profondità (negativa verso l'ingresso), z altezza -> assi three
export const V = (x, y, z) => new THREE.Vector3(x, z, -y);
