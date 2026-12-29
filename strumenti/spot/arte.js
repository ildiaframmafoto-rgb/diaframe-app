/* Immagini originali dello spot, tutte disegnate dal programma: il disegno del bambino, le opere e le aste di prova. */
export function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const lerp=(a,b,t)=>a+(b-a)*t;
/* ---------- disegno del bambino (1600x1200) come elenco di tratti di pastello ---------- */
export function tratti(){
  const R=rng(7),S=[];
  const st=(c,w,p,g)=>S.push({c,w,p,g});
  const wob=(p,a=5)=>p.map(([x,y])=>[x+(R()-.5)*a,y+(R()-.5)*a]);
  const line=(x0,y0,x1,y1,n=8)=>Array.from({length:n+1},(_,i)=>[lerp(x0,x1,i/n),lerp(y0,y1,i/n)]);
  const curve=(f,n=40)=>Array.from({length:n+1},(_,i)=>f(i/n));
  const poly=(P)=>P.slice(1).flatMap((q,i)=>line(P[i][0],P[i][1],q[0],q[1],6));
  const hill=x=>860-150*Math.sin(x/1600*Math.PI*.95+.15)-30*Math.sin(x/210);
  // collina
  st('#3f8f4a',13,wob(curve(t=>[40+t*1520,hill(40+t*1520)],60),7),'collina');
  for(let i=0;i<4;i++){const z=[];for(let k=0;k<=64;k++){const x=50+k*(i===3?18:23.6)+(R()-.5)*12,y0=hill(x)+18+i*78,y1=Math.min(1150,y0+88);z.push([x,k%2?y1:y0])}st(i%2?'#5aa856':'#4a9a50',15,wob(z,10),'prato')}
  // casa
  const cx=360,cy=hill(360)+10;
  st('#8a4b2a',11,wob(poly([[cx-105,cy],[cx-105,cy-170],[cx+105,cy-170],[cx+105,cy],[cx-105,cy]]),6),'casa');
  {const z=[];for(let k=0;k<=22;k++)z.push([cx-92+k*8.4,k%2?cy-14:cy-158]);st('#f2c179',13,wob(z,7),'casa')}
  st('#c23b2e',14,wob(poly([[cx-140,cy-165],[cx,cy-290],[cx+140,cy-165],[cx-140,cy-165]]),6),'casa');
  {const z=[];for(let k=0;k<=18;k++){const x=cx-112+k*12.4,h=1-Math.abs(x-cx)/140;z.push([x,k%2?cy-176:cy-172-108*h])}st('#d8503f',14,wob(z,6),'casa')}
  st('#5a2f1c',10,wob(poly([[cx-28,cy],[cx-28,cy-82],[cx+28,cy-82],[cx+28,cy]]),4),'casa');
  st('#2f6fb3',9,wob(poly([[cx+48,cy-88],[cx+48,cy-132],[cx+88,cy-132],[cx+88,cy-88],[cx+48,cy-88]]),4),'casa');
  // sole
  st('#f3b21b',16,wob(curve(t=>{const a=t*Math.PI*2*5,r=12+t*84;return[250+Math.cos(a)*r,235+Math.sin(a)*r]},130),6),'sole');
  for(let i=0;i<11;i++){const a=i/11*6.283+.2;st('#f3b21b',13,wob(line(250+Math.cos(a)*128,235+Math.sin(a)*128,250+Math.cos(a)*(178+R()*22),235+Math.sin(a)*(178+R()*22),4),5),'sole')}
  // nuvole
  for(const[x,y,s]of[[640,190,1],[900,300,.7]])st('#6aa9dc',12,wob(curve(t=>{const a=t*Math.PI*2;return[x+Math.cos(a)*105*s*(1+.12*Math.cos(5*a)),y+Math.sin(a)*48*s*(1+.22*Math.cos(5*a))]},60),5),'nuvole');
  // albero
  const ax=1370,ay=hill(1370)+14;st('#7a4a28',22,wob(line(ax,ay,ax+4,ay-130),6),'albero');
  st('#2f7f42',18,wob(curve(t=>{const a=t*Math.PI*2*5,r=10+t*82;return[ax+Math.cos(a)*r,ay-190+Math.sin(a)*r]},110),12),'albero');
  // due persone per mano: il grande e il piccolo
  const omino=(x,h,col,pan)=>{const y=hill(x)+6,k=h;const T='persone';
    st('#33302e',9,wob(curve(t=>{const a=t*6.283-1.57;return[x+Math.cos(a)*30*k,y-215*k+Math.sin(a)*32*k]},26),3),T);
    st('#33302e',7,[[x-10*k,y-222*k],[x-9*k,y-218*k]],T);st('#33302e',7,[[x+11*k,y-222*k],[x+12*k,y-218*k]],T);
    st('#c23b2e',6,wob(curve(t=>[x-13*k+t*27*k,y-204*k+Math.sin(t*3.14)*9*k],10),1),T);
    const z=[];for(let j=0;j<=12;j++)z.push([x+(j%2?1:-1)*(26+j*.6)*k,y-(178-j*7.6)*k]);st(col,13,wob(z,3),T);
    st(pan,12,wob(line(x-12*k,y-84*k,x-20*k,y,5),4),T);st(pan,12,wob(line(x+12*k,y-84*k,x+20*k,y,5),4),T);return[x,y]};
  const a=omino(850,1.12,'#2f6fb3','#33302e'),b=omino(1010,.74,'#d8503f','#2f6fb3');
  st('#33302e',9,wob(line(878,a[1]-180,930,a[1]-104,5),4),'persone');st('#33302e',9,wob(line(992,b[1]-122,930,a[1]-104,5),4),'persone');
  st('#33302e',9,wob(line(822,a[1]-180,782,a[1]-108,5),4),'persone');st('#33302e',9,wob(line(1030,b[1]-124,1082,b[1]-186,5),4),'persone');
  // aquilone
  const K=[[1290,150],[1385,262],[1265,408],[1180,250],[1290,150]];
  const fil=(P,c)=>{const z=[],[A,B2,C]=P;for(let k=0;k<=14;k++){const t=k/14,p=[lerp(A[0],C[0],t),lerp(A[1],C[1],t)],q=[lerp(B2[0],C[0],t),lerp(B2[1],C[1],t)];z.push(k%2?p:q)}st(c,14,wob(z,5),'aquilone')};
  fil([K[0],K[1],[1278,262]],'#f3b21b');fil([K[1],[1278,262],K[2]],'#c23b2e');fil([K[2],[1278,262],K[3]],'#f3b21b');fil([K[3],[1278,262],K[0]],'#2f6fb3');
  st('#33302e',10,wob(poly(K),3),'aquilone');st('#33302e',7,wob(poly([K[0],K[2]]),3),'aquilone');st('#33302e',7,wob(poly([K[3],K[1]]),3),'aquilone');
  st('#33302e',5,curve(t=>[lerp(1265,1082,t)+46*Math.sin(t*3.1),lerp(408,b[1]-186,t)+20*Math.sin(t*6)],40),'filo');
  st('#d8503f',8,wob(curve(t=>[1265+t*150,408+34*Math.sin(t*14)+t*60],40),3),'filo');
  // firma storta
  const L=(x,P)=>st('#1f4f8f',10,wob(P.map(([u,v])=>[x+u*34,1108-v*50]),2),'firma');
  L(1290,[[0,0],[.45,1],[.9,0]]);L(1290,[[.2,.4],[.72,.4]]);L(1336,[[0,0],[0,1],[.75,0],[.75,1]]);L(1378,[[0,0],[0,1],[.75,0],[.75,1]]);L(1420,[[0,0],[.45,1],[.9,0]]);L(1420,[[.2,.4],[.72,.4]]);
  const pr=S.filter(s=>s.g==='sole');S.splice(0,S.length,...pr,...S.filter(s=>s.g!=='sole'));
  for(const s of S){let l=0;s.d=[0];for(let i=1;i<s.p.length;i++){l+=Math.hypot(s.p[i][0]-s.p[i-1][0],s.p[i][1]-s.p[i-1][1]);s.d.push(l)}s.L=Math.max(l,30)}
  return S;
}
export class Disegno{
  constructor(){this.c=document.createElement('canvas');this.c.width=1600;this.c.height=1200;this.g=this.c.getContext('2d',{willReadFrequently:true});this.S=tratti();this.tot=this.S.reduce((a,s)=>a+s.L**.72,0);
    this.grain=new Float32Array(256*256);const R=rng(3);for(let i=0;i<65536;i++)this.grain[i]=R();this.reset()}
  reset(){const g=this.g,R=rng(5);g.globalAlpha=1;g.fillStyle='#f6f0e2';g.fillRect(0,0,1600,1200);
    for(let i=0;i<26000;i++){g.globalAlpha=.05+.05*R();g.fillStyle=R()<.5?'#cdbf9f':'#ffffff';g.fillRect(R()*1600,R()*1200,1+R()*2.4,1+R()*1.6)}g.globalAlpha=1;this.k=0;this.pos=0;this.R=rng(11)}
  /* disegna fino alla frazione p (0-1); restituisce la punta del pastello */
  to(p){let target=p*this.tot,acc=0,tip=null;if(target<(this.done||0))this.reset();this.done=target;
    for(let i=0;i<this.S.length;i++){const s=this.S[i],w=s.L**.72;const upto=Math.min(1,Math.max(0,(target-acc)/w));
      if(upto>0&&i>=this.k){const from=i===this.k?this.pos:0;tip=this.seg(s,from*s.L,upto*s.L);if(upto>=1){this.k=i+1;this.pos=0}else{this.k=i;this.pos=upto}}
      acc+=w;if(acc>target)break}
    return tip}
  seg(s,a,b){const g=this.g,R=this.R,step=2.2;g.fillStyle=s.c;let j=1,x=s.p[0][0],y=s.p[0][1];
    for(let l=a;l<=b;l+=step){while(j<s.p.length-1&&s.d[j]<l)j++;const l0=s.d[j-1],l1=s.d[j]||1,t=l1>l0?Math.min(1,(l-l0)/(l1-l0)):0;x=lerp(s.p[j-1][0],s.p[j][0],t);y=lerp(s.p[j-1][1],s.p[j][1],t);
      for(let k=0;k<s.w*1.7;k++){const an=R()*6.283,r=Math.sqrt(R())*s.w*.56,px=x+Math.cos(an)*r,py=y+Math.sin(an)*r,n=this.grain[(((py/1.7)&255)<<8)|((px/1.7)&255)];if(n<.27)continue;g.globalAlpha=.22+.5*n;g.fillRect(px,py,1.9,1.9)}}
    g.globalAlpha=1;return[x,y]}
}
/* ---------- opere di prova ---------- */
function pennella(g,W,H,R,col,x,y,l,w,a){g.save();g.translate(x,y);g.rotate(a);for(let k=0;k<w;k+=1.6){g.globalAlpha=.10+.34*R();g.strokeStyle=col;g.lineWidth=1.8;const o=(R()-.5)*l*.35;g.beginPath();g.moveTo(-l/2+o,k-w/2);g.quadraticCurveTo(0,k-w/2+(R()-.5)*5,l/2+o,k-w/2+(R()-.5)*3);g.stroke()}g.restore()}
const mix=(a,b,t)=>{const p=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),A=p(a),B=p(b);return'#'+A.map((v,i)=>Math.max(0,Math.min(255,Math.round(lerp(v,B[i],t)))).toString(16).padStart(2,'0')).join('')};
export function opera(k,W,H){const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),R=rng(100+k*17);
  const campi=[
    (u,v)=>{const h=.44+.07*Math.sin(u*5+1)+.03*Math.sin(u*13),h2=.62+.06*Math.sin(u*4+3),h3=.8+.05*Math.sin(u*6);const sun=Math.hypot(u-.68,(v-.26)*H/W);return v<h?(sun<.055?'#fff3cf':mix(mix('#e98a4b','#f6cf8a',v/h),'#fbe3b0',Math.max(0,1-sun*3.4))):v<h2?mix('#7b6a9b','#a77f94',(v-h)*5):v<h3?mix('#c98a3a','#8a7a35',(v-h2)*5):mix('#5b6b2c','#3c4a22',(v-h3)*5)},
    (u,v)=>{const s=.46;return v<s?mix('#8fb6cf','#eadfcb',v/s):mix(mix('#3f8ea0','#1e4f6d',(v-s)*1.9),'#e8f0ea',Math.max(0,Math.sin(v*70+u*9+Math.sin(u*14)*2)-.72)*1.5)},
    (u,v)=>{const t=Math.hypot(u-.5,(v-.5)*H/W);return t<.2?mix('#d9482f','#f08a4a',t*4):v>.66?mix('#23314f','#33507a',u):mix('#ead9b8','#d8b98a',v)},
    (u,v)=>{const tr=[.12,.27,.39,.58,.71,.88].some((x,i)=>Math.abs(u-x-.01*Math.sin(v*6+i))<.014+.006*(i%2));return tr?mix('#e9e4da','#59524c',Math.abs(Math.sin(v*34+u*50))**6):v>.8?mix('#b5652a','#7a3d1d',(v-.8)*4):mix('#e5b04a','#c5682c',Math.abs(Math.sin(u*11)*Math.cos(v*9)))},
    (u,v)=>{for(const[x,y,r]of[[.36,.56,.15],[.58,.6,.14],[.47,.46,.13]]){const d=Math.hypot(u-x,(v-y)*H/W);if(d<r)return mix('#fff0a0','#d99b16',Math.min(1,Math.hypot(u-x+.05,(v-y)*H/W+.05)/r))}return v>.68?mix('#dfe5e6','#9fb3bd',(v-.68)*3):mix('#2c5a73','#3f7a8a',v)},
    (u,v)=>{const n=[[.1,.62],[.2,.5],[.32,.56],[.44,.4],[.55,.32],[.66,.44],[.78,.52],[.9,.6]];for(const[x,y]of n)if(Math.abs(u-x)<.065&&v>y&&v<.82){const wx=((u-x+.065)*30)%1.3,wy=((v-y)*18)%1.6;return wx>.5&&wx<.8&&wy>.7&&wy<1.2?'#5b4a3c':mix(x*10%2<1?'#efd9b0':'#e2b98a','#b98a5e',Math.max(0,(u-x)*7+.2))}return v<.82?mix('#7fa9c9','#f2e3c8',v*1.2):mix('#7c8a45','#51612f',(v-.82)*5)},
    (u,v)=>{const q=(Math.floor(u*4)+Math.floor(v*5)*3)%7;return['#e9e1d0','#d8c9a8','#20304a','#c4553a','#e9e1d0','#d9a441','#7f9a93'][q]},
    (u,v)=>{const m=.55-.3*Math.exp(-(((u-.45)/.16)**2))-.17*Math.exp(-(((u-.8)/.12)**2))+.02*Math.sin(u*40);return v<m?mix('#24345c','#d59a8f',v/m):v<m+.09?'#f1eee9':v<.76?mix('#5a6d8d','#35496b',(v-m)*3):mix('#1f2f4d','#4b6489',(v-.76)*3)}
  ];const f=campi[k%campi.length];
  g.fillStyle=f(.5,.9);g.fillRect(0,0,W,H);
  for(const[n,l,w]of[[1500,150,34],[3200,80,18],[5200,42,9]])for(let i=0;i<n;i++){const u=R(),v=R();pennella(g,W,H,R,mix(f(u,v),R()<.5?'#ffffff':'#1a1a1a',R()*.12),u*W,v*H,l*(.6+R()*.7)*W/1000,w*W/1000,(R()-.5)*(k===3?2.6:.5))}
  g.globalAlpha=1;return c}
/* ---------- strisce delle aste di prova (in alto il bordo esterno) ---------- */
export function asta(t){const W=1400,H=200,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),R=rng(t.length*31+t.charCodeAt(0));
  const P={oro:['#d6a640','#f7dd92','#7d5517'],noce:['#7a4a2a','#a56f42','#3d2213'],nero:['#24221f','#4a4641','#0e0d0c'],bianco:['#ece8df','#ffffff','#c2bcae'],rovere:['#c79b62','#e2c08d','#8a6236'],argento:['#b4b7bb','#f1f2f4','#6d7076']}[t];
  const prof=v=>t==='oro'||t==='argento'?.5+.5*Math.sin(v*15.7+.6)*(.55+.45*Math.cos(v*3)):.55+.35*Math.sin(v*3.1)-.1*Math.sin(v*22);
  for(let y=0;y<H;y++){const q=prof(y/H);g.fillStyle=q>.5?mix(P[0],P[1],(q-.5)*1.5):mix(P[2],P[0],Math.max(0,q*2));g.fillRect(0,y,W,1)}
  if(t==='noce'||t==='rovere')for(let i=0;i<520;i++){const y=R()*H,a=R()*W,l=200+R()*700;g.globalAlpha=.05+R()*.17;g.strokeStyle=R()<.65?P[2]:P[1];g.lineWidth=.6+R()*1.8;for(const o of[0,-W]){g.beginPath();g.moveTo(a+o,y);g.bezierCurveTo(a+o+l*.3,y+(R()-.5)*10,a+o+l*.7,y+(R()-.5)*10,a+o+l,y);g.stroke()}}
  else for(let i=0;i<(t==='oro'||t==='argento'?3200:900);i++){g.globalAlpha=.03+R()*.1;g.fillStyle=R()<.5?P[2]:P[1];g.beginPath();g.ellipse(R()*W,R()*H,1+R()*7,.6+R()*2.2,R(),0,7);g.fill()}
  if(t==='oro')for(let i=0;i<9;i++){g.globalAlpha=.16;g.fillStyle='#6b2d14';g.fillRect(i*156+R()*30,0,1.6,H)}
  g.globalAlpha=1;return c}
