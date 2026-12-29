/* Scene 3D dello spot (misure in cm) */
import * as THREE from '/docs/3d/three.module.min.js';
import {RoomEnvironment} from '/docs/3d/RoomEnvironment.js';
import {frameGroup,profileFn,loadTex,avgColor} from '/docs/3d/viz-x.js';
import {Disegno,rng} from './arte.js';
export {THREE};
const L='/lavoro/',cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
export const ease=t=>{t=cl(t);return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2},out=t=>1-Math.pow(1-cl(t),3),k=(t,a,b)=>cl((t-a)/(b-a));
let R,ENV;
export function avvia(cv,W,H){R=new THREE.WebGLRenderer({canvas:cv,antialias:true,preserveDrawingBuffer:true});R.setPixelRatio(1);R.setSize(W,H,false);R.outputColorSpace=THREE.SRGBColorSpace;R.toneMapping=THREE.NeutralToneMapping;R.toneMappingExposure=1;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFShadowMap;ENV=new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(),.04).texture;return R}
const M=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.8,...o});
const box=(w,h,d,m,x=0,y=0,z=0)=>{const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);b.position.set(x,y,z);b.castShadow=b.receiveShadow=true;return b};
function legno(base,chiaro,scuro,seme,W=2048,H=1024,assi=5){const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),r=rng(seme);
  for(let a=0;a<assi;a++){const y0=a*H/assi,h=H/assi;g.save();g.beginPath();g.rect(0,y0,W,h);g.clip();g.fillStyle=base;g.fillRect(0,y0,W,h);g.globalAlpha=.10+.14*r();g.fillStyle=r()<.5?chiaro:scuro;g.fillRect(0,y0,W,h);
    const cx=r()*W,cy=y0+h*(.3+.4*r());for(let i=0;i<150;i++){const y=y0+r()*h,d=(y-cy);g.globalAlpha=.05+.15*r();g.strokeStyle=r()<.7?scuro:chiaro;g.lineWidth=.6+r()*2.2;g.beginPath();for(let x=0;x<=W;x+=64){const u=(x-cx)/260,yy=y+Math.sign(d)*18*Math.exp(-u*u)*(1-Math.abs(d)/h)+Math.sin(x/170+a*3)*3;x?g.lineTo(x,yy):g.moveTo(x,yy)}g.stroke()}
    g.globalAlpha=.55;g.fillStyle=scuro;g.fillRect(0,y0,W,2.2);g.restore()}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t}
function sole(sc,pos,tgt,I,S,col=0xffe0b0,res=2048,rad=5){const d=new THREE.DirectionalLight(col,I);d.position.set(...pos);d.target.position.set(...tgt);d.castShadow=true;d.shadow.mapSize.set(res,res);const c=d.shadow.camera;c.left=-S;c.right=S;c.top=S;c.bottom=-S;c.near=1;c.far=700;d.shadow.radius=rad;d.shadow.bias=-.0006;d.shadow.normalBias=.06;sc.add(d,d.target);return d}
/* sagoma di finestra e foglie davanti al sole: si vede solo l'ombra */
function finestra(sc,sun,dist=.45,S=1){const g=new THREE.Group(),m=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:THREE.DoubleSide});const p=new THREE.Vector3().lerpVectors(sun.target.position,sun.position,dist);g.position.copy(p);g.lookAt(sun.target.position);
  const add=(w,h,x,y)=>{const b=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m);b.position.set(x*S,y*S,0);b.scale.setScalar(S);b.castShadow=true;g.add(b);return b};
  add(5,240,0,0);add(240,5,0,18);add(120,240,-122,0);add(120,240,122,0);add(300,90,0,-112);
  const f=[];const r=rng(9);const lf=new THREE.Shape();lf.moveTo(0,0);lf.quadraticCurveTo(5,9,0,21);lf.quadraticCurveTo(-5,9,0,0);const lg=new THREE.ShapeGeometry(lf);
  for(let i=0;i<22;i++){const b=new THREE.Mesh(lg,m);b.position.set((24+r()*34)*S,(-52+i*4+r()*6)*S,2);b.userData.a=-1.7+r()*3.2;b.userData.f=r()*6;b.scale.setScalar(S*(.7+r()*.6));b.castShadow=true;g.add(b);f.push(b)}
  sc.add(g);return t=>f.forEach(b=>b.rotation.z=b.userData.a+.09*Math.sin(t*1.5+b.userData.f))}
const D=new Disegno(),DT=new THREE.CanvasTexture(D.c);DT.colorSpace=THREE.SRGBColorSpace;DT.anisotropy=8;let dp=-1;
const carta=p=>{if(p!==dp){tip=D.to(p)||tip;DT.needsUpdate=true;dp=p}return tip};let tip=[250,235];
function foglio(w=40,h=30,arr=.8){const g=new THREE.PlaneGeometry(w,h,40,30),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i)/w*2,y=p.getY(i)/h*2;p.setZ(i,arr*Math.max(0,Math.abs(x*y)-.42)**1.6*2+.05*Math.sin(x*3))}g.computeVertexNormals();const m=new THREE.Mesh(g,M(0xffffff,{map:DT,roughness:.95,side:THREE.DoubleSide}));m.rotation.x=-Math.PI/2;m.castShadow=m.receiveShadow=true;const G=new THREE.Group();G.add(m);return G}
function pastello(c){const g=new THREE.Group(),m=M(c,{roughness:.55}),w=M(new THREE.Color(c).multiplyScalar(.8),{roughness:.9});const a=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,1.4,24),m);a.position.y=1.9;const b=new THREE.Mesh(new THREE.CylinderGeometry(.46,.46,6,24),w);b.position.y=5.4;const t=new THREE.Mesh(new THREE.ConeGeometry(.42,1.2,24),m);t.rotation.x=Math.PI;t.position.y=.6;const e=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,.4,24),m);e.position.y=8.6;const s=new THREE.Mesh(new THREE.CylinderGeometry(.468,.468,.25,24),M(0x2a2521));s.position.y=3;const s2=s.clone();s2.position.y=7.9;g.add(a,b,t,e,s,s2);g.children.forEach(x=>{x.castShadow=x.receiveShadow=true});g.userData={m,w};return g}
const cam=(fov=30,ar=16/9)=>new THREE.PerspectiveCamera(fov,ar,.5,2000);
const nuova=(bg,ei)=>{const s=new THREE.Scene();s.environment=ENV;s.environmentIntensity=ei;s.background=new THREE.Color(bg);return s};

/* ---------- A. il tavolo e il disegno ---------- */
export function tavolo(){const s=nuova('#2a1a10',.32),c=cam();const T=legno('#a8744a','#d6a473','#5c3820',4);T.repeat.set(1.2,1.6);
  const tv=new THREE.Mesh(new THREE.PlaneGeometry(300,220),M(0xffffff,{map:T,roughness:.55}));tv.rotation.x=-Math.PI/2;tv.receiveShadow=true;s.add(tv);
  const f=foglio();f.position.y=.12;f.rotation.y=.05;s.add(f);
  const sun=sole(s,[-120,150,-70],[0,0,0],3.6,95);const vento=finestra(s,sun,.4,.75);s.add(new THREE.HemisphereLight(0xcfe0ff,0x6b4a30,.45));
  [['#c23b2e',-27,8,.5],['#2f6fb3',-29,1,1.1],['#4a9a50',27,-11,-.4],['#33302e',30,-2,.3],['#d8503f',25,17,2.1],['#f2c179',-24,-17,2.6]].forEach(([q,x,z,a])=>{const p=pastello(q);p.rotation.set(Math.PI/2,0,0);const G=new THREE.Group();G.add(p);G.position.set(x,.47,z);G.rotation.y=a;s.add(G)});
  const att=pastello('#f3b21b');s.add(att);const V=THREE.Vector3;
  return t=>{ // t: 0-9
    const pS=.115;const p=t<2.7?pS*k(t,.35,2.55):pS+(1-pS)*Math.pow(k(t,2.7,7.9),1.25);const q=carta(p);
    const v=new V((q[0]/1600-.5)*40,.2,(q[1]/1200-.5)*30).applyAxisAngle(new V(0,1,0),.05);const via=ease(k(t,2.5,3.3));
    att.position.set(v.x+via*26,v.y+via*30,v.z+via*20);att.rotation.set(.5+.05*Math.sin(t*9),0,-.55+.04*Math.sin(t*7));att.visible=t<3.35;
    const a=ease(k(t,1.7,6.2)),b=k(t,0,9);c.position.set(lerp(-9,0,a)+b*.8,lerp(17,72,a)-b*2,lerp(9,27,a));c.lookAt(lerp(-13,0,a),0,lerp(-8.5,.8,a));vento(t);R.render(s,c)}}

/* ---------- B. il cassetto ---------- */
export function cassetto(){const s=nuova('#0a0705',.22),c=cam(32);const W1=legno('#7a4b2c','#a9744b','#3a2112',21,2048,1024,1),W2=legno('#b28a5c','#d9b88c','#7a5836',8,1024,512,1);
  const top=M(0xffffff,{map:W1,roughness:.5}),din=M(0xffffff,{map:W2,roughness:.8});
  const mob=new THREE.Group();mob.add(box(150,3.2,90,top,0,13,-45),box(150,2.4,1.2,top,0,10.4,-1),box(40,60,2,top,-54,-18,-1.2),box(40,60,2,top,54,-18,-1.2),box(150,120,2,top,0,-62,-1.2));s.add(mob);
  const dr=new THREE.Group(),w=66,d=48;dr.add(box(w,1,d,din,0,0,-d/2),box(1.4,8.5,d,din,-w/2,4,-d/2),box(1.4,8.5,d,din,w/2,4,-d/2),box(w,8.5,1.4,din,0,4,-d),box(w+2,10.4,1.8,top,0,4,.2));
  const kn=new THREE.Mesh(new THREE.SphereGeometry(1.9,32,24),M(0xb58b3e,{metalness:.8,roughness:.3}));kn.position.set(0,4.4,3.2);kn.castShadow=true;dr.add(kn);
  const TL=new THREE.TextureLoader();const ft=(n,x,z,a,wv,hv,y)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(wv,.06,hv),M('#f3efe6'));m.position.set(x,y,z);m.rotation.y=a;m.castShadow=m.receiveShadow=true;const t=TL.load(L+n);t.colorSpace=THREE.SRGBColorSpace;const q=new THREE.Mesh(new THREE.PlaneGeometry(wv-1.2,hv-1.2),M(0xdccfb8,{map:t}));q.rotation.x=-Math.PI/2;q.position.y=.04;q.receiveShadow=true;m.add(q);dr.add(m)};
  ft('opera5.jpg',-23,-37,.35,15,10.5,.7);ft('opera1.jpg',22,-12,-.3,15,10.5,.65);ft('opera7.jpg',24,-34,.18,15,10.5,.7);
  const kv=M(0x9c8a5e,{metalness:.85,roughness:.35}),kg=new THREE.Group(),an=new THREE.Mesh(new THREE.TorusGeometry(1.5,.32,12,32),kv);an.rotation.x=Math.PI/2;kg.add(an,box(6,.45,.5,kv,4.4,0,0),box(.5,.45,1.6,kv,6.8,0,.8),box(.5,.45,1.3,kv,5.6,0,.7));kg.position.set(-26,1,-8);kg.rotation.y=.7;dr.add(kg);
  const f=foglio(40,30,.9);f.position.set(0,1.3,-24);f.rotation.y=-.09;dr.add(f);s.add(dr);
  const sun=sole(s,[-70,130,95],[0,0,12],3.2,85);const hm=new THREE.HemisphereLight(0xdfe8ff,0x4a3322,.4);s.add(hm);
  return (t,apre)=>{carta(1); // chiude: t 0-4.2   riapre: t 0-4.5
    let o,li;if(!apre){o=1-ease(k(t,.9,3.1));li=1-.93*ease(k(t,2.2,3.7));const b=k(t,0,4.2);c.position.set(0,74-b*6,58-b*2);c.lookAt(0,0,lerp(17,9,ease(k(t,.9,3.4))))}
    else{o=ease(k(t,.5,2.6));li=.05+1.15*ease(k(t,.6,2.7));const b=ease(k(t,1.6,4.6));c.position.set(0,lerp(68,44,b),lerp(56,31,b));c.lookAt(0,0,lerp(9,25,ease(k(t,.4,3.4))))}
    dr.position.z=lerp(-.4,47,o);sun.intensity=3.4*li;sun.color.set(apre?0xffdca6:0xe8e4e0);hm.intensity=.45*li;s.environmentIntensity=.24*li;R.render(s,c)}}

/* ---------- cornice smontabile ---------- */
const ASTE={noce:['noce',3,2.4,'classica noce',.55,0],oro:['oro',4,3,'classica oro',.3,.75],nero:['nero',2.6,3,'piatta nera',.42,0],bianco:['bianco',3,2.6,'classica bianca',.6,0],rovere:['rovere',2.6,3,'piatta rovere',.6,0]};
async function cornice(n,w,h,ps){const[tx,lw,al,des,ro,me]=ASTE[n],t=await loadTex(L+`asta-${tx}.jpg`,false);const fm=new THREE.MeshStandardMaterial({map:t,roughness:ro,metalness:me,envMapIntensity:me?1.5:.8,side:THREE.DoubleSide}),sm=new THREE.MeshStandardMaterial({color:avgColor(t,'#8a6a45').multiplyScalar(.7),roughness:.7,metalness:me*.6,side:THREE.DoubleSide});
  const v={m:{des,foto:tx}},Wi=w+2*ps-1,Hi=h+2*ps-1,zA=Math.max(.3,profileFn(v.m)(0)*al-.7);return{g:frameGroup(v,fm,sm,Wi,Hi,lw,al,zA),zA,Wi,Hi,lw,al}}
function passe(w,h,ps,col='#f7f3ea'){const W=w+2*ps,H=h+2*ps,g=new THREE.Group(),sp=new THREE.Shape();sp.moveTo(-W/2,-H/2);sp.lineTo(W/2,-H/2);sp.lineTo(W/2,H/2);sp.lineTo(-W/2,H/2);const o=new THREE.Path(),a=w/2-.4,b=h/2-.4;o.moveTo(-a,-b);o.lineTo(-a,b);o.lineTo(a,b);o.lineTo(a,-b);sp.holes.push(o);
  const m=new THREE.Mesh(new THREE.ExtrudeGeometry(sp,{depth:.16,bevelEnabled:true,bevelSize:.14,bevelThickness:.1,bevelSegments:1}),M(col,{roughness:.95}));m.castShadow=m.receiveShadow=true;g.add(m);return g}
const quadro=(w,h)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),M(0xffffff,{map:DT,roughness:.9,side:THREE.DoubleSide}));m.castShadow=m.receiveShadow=true;return m};

/* ---------- C. da vicino: la cornice nel buio, poi si apre nei suoi strati ---------- */
export async function vicino(){const s=nuova('#08080a',.42),c=cam(28),w=40,h=30,ps=5;const G=new THREE.Group();s.add(G);
  const N=['noce','oro','nero','bianco'],F={};for(const n of N){F[n]=await cornice(n,w,h,ps);G.add(F[n].g)}
  const pa=passe(w,h,ps),q=quadro(w,h),ve=new THREE.Mesh(new THREE.PlaneGeometry(w+2*ps-.8,h+2*ps-.8),new THREE.MeshPhysicalMaterial({color:0xcfe6ff,transparent:true,opacity:.1,roughness:.03,clearcoat:1,clearcoatRoughness:.02,envMapIntensity:2.4,side:THREE.DoubleSide,depthWrite:false})),bk=box(w+2*ps-.8,h+2*ps-.8,.4,M(0x7d6246,{roughness:.9}));
  const ed=new THREE.LineSegments(new THREE.EdgesGeometry(ve.geometry),new THREE.LineBasicMaterial({color:0xcfe6ff,transparent:true,opacity:.0}));ve.add(ed);G.add(pa,q,ve,bk);
  const l1=sole(s,[-60,80,90],[0,0,0],1.75,55,0xfff0dc,2048,4),l2=new THREE.SpotLight(0xbfd4ff,9000,0,.6,.9);l2.position.set(90,30,60);s.add(l2);s.add(new THREE.HemisphereLight(0xffffff,0x222226,.25));const l3=new THREE.PointLight(0xffe2b8,900);s.add(l3);
  const V=THREE.Vector3;
  return t=>{carta(1); // 0-7.5
    const n=t<.75?'noce':t<1.5?'oro':t<2.25?'nero':t<3?'bianco':'noce';N.forEach(x=>F[x].g.visible=x===n);const f=F[n];const e=ease(k(t,3.5,5.2))-ease(k(t,6.5,7.45));
    f.g.position.z=e*17;ve.position.z=f.zA+.45+e*34;ed.material.opacity=e*.7;pa.position.z=f.zA+.08+e*4.5;q.position.z=f.zA-e*11;bk.position.z=.1-e*27;
    if(t<3){const u=(t%.75)/.75,i=Math.floor(t/.75),x=-(25+f.lw*.5),y=20;G.rotation.set(0,0,0);const P=[[[x-9,y+7,17],[x+4,y-3,1]],[[x+6,y-34,13],[x+2,y-22,1]],[[-x+9,y+4,15],[-x-4,y-4,1]],[[-8,-27,14],[2,-20,1]]][i];c.position.set(P[0][0]+u*4,P[0][1]-u*1.6,P[0][2]+u*1.5);c.lookAt(P[1][0]+u*3.4,P[1][1]-u*1.4,P[1][2]);l3.position.set(P[0][0]-14+u*34,P[0][1]+12,20);l3.intensity=n==='nero'?4200:900}
    else{const a=k(t,3,7.5);G.rotation.set(.10*e,lerp(-.42,.0,ease(k(t,3,3.6)))-.74*e+.1*Math.sin(a*3),0);c.position.set(-15*e,4+4*e,lerp(128,134,a)+66*e);c.lookAt(-15*e,4+3*e,2);l3.position.set(-40+80*a,30,50);l3.intensity=900}
    R.render(s,c);G.updateMatrixWorld();const pr=(x,y,z)=>{const v=new V(x,y,z).applyMatrix4(G.matrixWorld).project(c);return[(v.x+1)*960,(1-v.y)*540]};
    return{e,et:{vetro:pr(-14,-20,ve.position.z),cornice:pr(-14,23.5,f.g.position.z+2),pass:pr(20,20,pa.position.z),opera:pr(0,15,q.position.z),fondo:pr(14,-20,bk.position.z)}}}}

/* ---------- D. la stanza ---------- */
export async function stanza(){const s=nuova('#d9cbb8',.42),c=cam(30);
  const pc=document.createElement('canvas');pc.width=pc.height=1024;const g=pc.getContext('2d'),r=rng(77);g.fillStyle='#e9dfd0';g.fillRect(0,0,1024,1024);for(let i=0;i<5200;i++){g.globalAlpha=.014;g.fillStyle=r()<.5?'#fff':'#a58f74';const a=r()*1024,b=r()*1024,q=6+r()*46;g.beginPath();g.ellipse(a,b,q,q*.35,r()*3,0,7);g.fill()}
  const pt=new THREE.CanvasTexture(pc);pt.colorSpace=THREE.SRGBColorSpace;pt.wrapS=pt.wrapT=THREE.RepeatWrapping;pt.repeat.set(4,3);
  const wall=new THREE.Mesh(new THREE.PlaneGeometry(700,420),M(0xffffff,{map:pt,roughness:.97}));wall.receiveShadow=true;wall.position.y=20;s.add(wall);
  const W=legno('#8d5b37','#ba865a','#4a2c17',33,2048,512,1),wm=M(0xffffff,{map:W,roughness:.5}),dk=M(0x2b2622,{roughness:.6});
  s.add(box(170,4,38,wm,0,-52,20),box(166,16,36,wm,0,-62,20),box(1.2,13,.8,dk,0,-62,38.6),box(4,60,4,wm,-78,-98,34),box(4,60,4,wm,78,-98,34));for(const x of[-41,41]){const q=new THREE.Mesh(new THREE.SphereGeometry(1.3,20,16),M(0xb58b3e,{metalness:.8,roughness:.3}));q.position.set(x,-62,39.6);q.castShadow=true;s.add(q)}
  const zoc=box(700,14,2.4,M('#f4eee3'),0,-125,1.2);s.add(zoc);const pav=new THREE.Mesh(new THREE.PlaneGeometry(700,300),M(0xffffff,{map:legno('#a9794e','#cfa277','#6b4426',12),roughness:.5}));pav.rotation.x=-Math.PI/2;pav.position.set(0,-132,150);pav.receiveShadow=true;s.add(pav);
  // lampada
  const la=new THREE.Group(),ott=M(0xb08a44,{metalness:.85,roughness:.3});const cy=(a,b,h,m,y)=>{const q=new THREE.Mesh(new THREE.CylinderGeometry(a,b,h,48,1),m);q.position.y=y;q.castShadow=q.receiveShadow=true;return q};la.add(cy(7,7.6,1.6,ott,.8),cy(.8,.8,26,ott,14));const pl=new THREE.Mesh(new THREE.CylinderGeometry(9.5,14,17,48,1,true),new THREE.MeshStandardMaterial({color:0xf3e2c2,emissive:0xffb765,emissiveIntensity:.0,roughness:.9,side:THREE.DoubleSide}));pl.position.y=33;pl.castShadow=true;la.add(pl);la.position.set(-58,-50,20);s.add(la);const lp=new THREE.PointLight(0xffb867,0,0,1.8);lp.position.set(-58,-16,24);s.add(lp);
  // vaso con rami
  const vp=[[0,0],[5,0],[7.6,4],[8,9],[5.6,16],[3.2,20],[3.8,23]].map(p=>new THREE.Vector2(...p));const va=new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(vp).getPoints(40),48),M('#5f7f86',{roughness:.45,side:THREE.DoubleSide}));va.position.set(56,-50,20);va.castShadow=va.receiveShadow=true;s.add(va);
  const rm=M('#5a4630'),fo=M('#6f8453',{side:THREE.DoubleSide,roughness:.8}),ls=new THREE.Shape();ls.moveTo(0,0);ls.quadraticCurveTo(2,3,0,7.4);ls.quadraticCurveTo(-2,3,0,0);const lg=new THREE.ShapeGeometry(ls),rr=rng(5);
  for(let i=0;i<6;i++){const dx=(i-2.5)*6+rr()*3,hh=26+rr()*17,cu=new THREE.QuadraticBezierCurve3(new THREE.Vector3(56,-30,20),new THREE.Vector3(56+dx*.3,-14,20+rr()*5),new THREE.Vector3(56+dx,-28+hh,18+rr()*10));const tb=new THREE.Mesh(new THREE.TubeGeometry(cu,18,.24,6),rm);tb.castShadow=true;s.add(tb);for(let j=3;j<12;j++){const p=cu.getPoint(j/11.2),q=new THREE.Mesh(lg,fo);q.position.copy(p);q.rotation.set(rr()*.9-.4,rr()*2-1,(j%2?1:-1)*(.7+rr()*.6));q.castShadow=true;q.receiveShadow=true;s.add(q)}}
  // libri e pastelli
  [['#8c3b2e',24,3],['#33507a',21,2.6],['#d8b46a',18,2.2]].reduce((y,[q,w,h],i)=>{const b=box(w,h,15,M(q,{roughness:.85}),12+i,y+h/2,22);b.rotation.y=.06*(i-1);s.add(b);return y+h},-50);
  [['#c23b2e',.2],['#f3b21b',.7],['#2f6fb3',-.2]].forEach(([q,a],i)=>{const p=pastello(q),G=new THREE.Group();p.rotation.x=Math.PI/2;G.add(p);G.position.set(-20+i*4,-49.5,27);G.rotation.y=a+1.2;s.add(G)});
  // foglio A4 per la misura
  const a4=new THREE.Mesh(new THREE.PlaneGeometry(29.7,21),M('#ffffff'));a4.position.set(0,8,.3);a4.visible=false;s.add(a4);
  const fr=new THREE.Group(),C=await cornice('noce',40,30,5),q=quadro(40,30),pa=passe(40,30,5);q.position.z=C.zA;pa.position.z=C.zA+.08;fr.add(C.g,q,pa);fr.position.set(0,12,.4);s.add(fr);
  const sun=sole(s,[-190,120,230],[0,0,0],3,150,0xffdcae,2048,4),vento=finestra(s,sun,.42,1.05);const hm=new THREE.HemisphereLight(0xe8efff,0x8d6b4a,.75);s.add(hm);
  const f=t=>{carta(1);fr.visible=true;a4.visible=false;const a=k(t,0,5.25),b=out(a);sun.position.set(-190+a*36,120+a*10,230);pl.material.emissiveIntensity=.55;lp.intensity=1500;fr.rotation.z=0;c.aspect=16/9;c.fov=30;c.updateProjectionMatrix();c.position.set(lerp(-34,0,b),lerp(-6,6,b),lerp(262,150,b));c.lookAt(lerp(-6,0,b),lerp(-14,8,b),0);vento(t);R.render(s,c)};
  /* foto della parete vuota per «Prova a parete»: restituisce anche gli estremi del foglio A4 */
  f.foto=(W,H,con)=>{fr.visible=!!con;a4.visible=!con;R.setSize(W,H,false);c.aspect=W/H;c.fov=40;c.updateProjectionMatrix();c.position.set(0,-8,250);c.lookAt(0,-8,0);vento(1);sun.position.set(-190,120,230);pl.material.emissiveIntensity=.5;lp.intensity=1300;R.render(s,c);const p=x=>{const v=new THREE.Vector3(x,8,.3).project(c);return{x:(v.x+1)/2*W,y:(1-v.y)/2*H}};return{url:R.domElement.toDataURL('image/jpeg',.93),a:p(-14.85),b:p(14.85)}};
  return f}
