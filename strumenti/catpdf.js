/* Lettore di cataloghi PDF di Diaframe: codici, serie, finiture, misure (L/H/B) e pagina. Niente foto. */
async function catPdfRead(lib,data,prog){
 const doc=await lib.getDocument({data,isEvalSupported:false,disableFontFace:true}).promise,N=doc.numPages,P=[];
 const num=s=>{const v=parseFloat(String(s).replace(',','.'));return isFinite(v)&&/^\d+([.,]\d+)?$/.test(String(s))?v:null};
 for(let p=1;p<=N;p++){const pg=await doc.getPage(p),vp=pg.getViewport({scale:1}),tc=await pg.getTextContent(),W=vp.width,H=vp.height,ws=[];
  for(const it of tc.items){const s=it.str;if(!s||!s.trim())continue;const h=Math.hypot(it.transform[2],it.transform[3])||it.height||8,x=it.transform[4],yb=H-it.transform[5],w=it.width||s.length*h*.5,cw=w/Math.max(1,s.length);
   let i=0;for(const part of s.split(/(\s+)/)){if(part.trim())ws.push([x+i*cw,yb-h,x+(i+part.length)*cw,yb,part]);i+=part.length}}
  /* pezzi della stessa parola scritti separati (es. «6011/» + «770»): li riunisco */
  ws.sort((a,b)=>a[3]-b[3]||a[0]-b[0]);for(let i=ws.length-1;i>0;i--){const a=ws[i-1],b=ws[i];if(Math.abs(a[3]-b[3])<1.5&&b[0]-a[2]<(b[3]-b[1])*.12&&b[0]>=a[0]){a[2]=b[2];a[4]+=b[4];ws.splice(i,1)}}
  /* righe di testo, come «pdftotext -layout» */
  const R=[];[...ws].sort((a,b)=>a[3]-b[3]||a[0]-b[0]).forEach(w=>{const r=R.find(r=>Math.abs(r.y-w[3])<3);if(r)r.w.push(w);else R.push({y:w[3],w:[w]})});
  const txt=R.sort((a,b)=>a.y-b.y).map(r=>{r.w.sort((a,b)=>a[0]-b[0]);let s='',e=null;for(const w of r.w){if(e!=null){const g=w[0]-e,ch=(w[3]-w[1])*.5;s+=g>ch*1.6?'   ':g>ch*.15?' ':''}s+=w[4];e=w[2]}return s}).join('\n');
  P.push({p,W,H,ws,txt});if(prog&&p%5===0)prog(p,N);pg.cleanup&&pg.cleanup()}
 const full=P.map(x=>x.txt).join('\n');
 const forn=(full.match(/salvadori/gi)||[]).length>(full.match(/incom/gi)||[]).length?'salvadori':/incom/i.test(full)?'incom':'';
 const ART=new Map();
 const tnome=n=>{n=(n||'').toLowerCase();for(const[k,t]of [['nero','nero'],['bianc','bianco'],['avorio','avorio'],['panna','avorio'],['oro','oro'],['argent','argento'],['noce','legno'],['rovere','legno'],['legno','legno'],['ciliegio','legno'],['wenge','legno'],['teak','legno']])if(n.includes(k))return t;return ''};
 if(forn==='incom'){const IDX={};for(const m of full.matchAll(/(\d{1,3})\s*-\s*Art\.+\s*([0-9A-Z][0-9A-Z\-]*)/g))if(!(+m[1] in IDX))IDX[+m[1]]=m[2];
  const merge=ws=>{const L=[...ws].sort((a,b)=>a[1]-b[1]||a[0]-b[0]),out=[];for(const w of L){const l=out[out.length-1];if(l&&Math.abs(l[1]-w[1])<3&&w[0]-l[2]<6){l[2]=w[2];l[3]=Math.max(l[3],w[3]);l[4]+=' '+w[4]}else out.push([...w])}return out};
  for(const{p,W,H,ws}of P){const band=H*.82,low=ws.filter(w=>w[1]>band&&!/cornici|incom/i.test(w[4]));
   const ser=low.filter(w=>/^\d{2,4}[A-Z]{0,3}$/.test(w[4])&&w[0]<W*.25&&(w[3]-w[1])>9);if(!ser.length&&!IDX[p])continue;
   const serie=IDX[p]||ser[0][4],sx=ser.length?ser[0][2]:W*.12;const nums=low.filter(w=>(!ser.length||w!==ser[0])&&num(w[4])!=null&&w[0]>sx&&w[0]<W*.6);
   let L=null,Hh=null,B=null;if(nums.length){const top=nums.reduce((a,b)=>b[1]<a[1]?b:a);L=num(top[4]);const rest=nums.filter(w=>w!==top);if(rest.length){Hh=num(rest.reduce((a,b)=>b[0]<a[0]?b:a)[4]);if(rest.length>1)B=num(rest.reduce((a,b)=>b[0]>a[0]?b:a)[4])}}
   const lab=new Set();for(const w of merge(ws.filter(w=>w[1]<band&&w[1]>H*.08))){const t=w[4].replace(/ /g,'');
    if(/^[0-9A-Z]{1,5}(\/[0-9A-Z]{1,4})?$/.test(t)&&(/\d/.test(t)||t.includes('/')||t==='NAT'||t==='METAL')&&!/^\d{4,}$/.test(t)&&t.replace(/-/g,'')!==serie.replace(/-/g,''))lab.add(t)}
   lab.delete(serie);for(const v of lab){const cod=serie+'-'+v;ART.set(cod,{cod,codForn:('I'+serie.replace(/-/g,'')+v.replace(/\//g,'')).toUpperCase(),serie,finitura:v,des:`Cornice Incom ${serie} finitura ${v}`,larg:L,alt:Hh,batt:B,tinta:'',pagina:String(p)})}}}
 else if(forn==='salvadori'){const GN={};for(const m of full.matchAll(/\/(\d{3,4})\s*-\s*([^/\n]+?)(?=\s{2,}|\s*\/\d{3,4}\s*-|\n|$)/g))if(!(m[1] in GN))GN[m[1]]=m[2].trim();
  for(const{p,ws,txt}of P){const spec={};for(const m of txt.matchAll(/(\d{4})\/\s*>\s*L([\d.,]+)\s*H([\d.,]+)\s*B([\d.,]+)/g))spec[m[1]]=[num(m[2]),num(m[3]),num(m[4])];
   const names={};for(const m of txt.matchAll(/\/(\d{3,4})\s*-\s*([^/\n]+?)(?=\s{2,}|\s*\/\d{3,4}\s*-|\n|$)/g))if(!(m[1] in names))names[m[1]]=m[2].trim();
   const lab=new Set(ws.filter(w=>/^\d{4}\/\d{3,4}$/.test(w[4])).map(w=>w[4]));
   const add=(cod,nm)=>{const[s,v]=cod.split('/'),[L,Hh,B]=spec[s]||[null,null,null];ART.set(cod,{cod,codForn:cod,serie:s,finitura:v,des:`Cornice Salvadori ${s}`+(nm?` · ${nm}`:` finitura ${v}`),larg:L,alt:Hh,batt:B,tinta:tnome(nm),pagina:String(p)})};
   for(const c of lab)add(c,names[c.split('/')[1]]||GN[c.split('/')[1]]||'');
   for(const s in spec)for(const v in names){const c=s+'/'+v;if(!ART.has(c)&&new RegExp(s+'/\\s*>.*?(?:\\n.*?){0,8}/'+v+'\\s*-').test(txt))add(c,names[v])}}}
 const dims={};for(const x of ART.values())if(x.larg&&!(x.serie in dims))dims[x.serie]=[x.larg,x.alt,x.batt];
 for(const x of ART.values())if(!x.larg&&dims[x.serie])[x.larg,x.alt,x.batt]=dims[x.serie];
 return{forn,pagine:N,aste:[...ART.values()]}}
if(typeof module!=='undefined')module.exports=catPdfRead;
