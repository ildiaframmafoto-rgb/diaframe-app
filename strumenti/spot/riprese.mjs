import {createRequire} from 'module';import fs from 'fs';import path from 'path';import {server,OUT} from './prepara.mjs';
const require=createRequire(import.meta.url);const {chromium}=require('playwright');
const s=await server(8123),U='http://localhost:8123';const br=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const w=(n,d)=>fs.writeFileSync(path.join(OUT,n),Buffer.from(d.split(',')[1],'base64'));
const OP=[['Tramonto sui campi',70,50,1400,1000,'Lucia M.'],['Mare calmo',80,55,1400,960,'Lucia M.'],['Sole rosso',50,50,1200,1200,'Pietro V.'],['Betulle in autunno',70,50,1400,1000,'Lucia M.'],['Limoni',50,40,1300,1040,'Pietro V.'],['Il paese al mattino',80,55,1400,960,'Lucia M.'],['Composizione',50,60,1100,1320,'Pietro V.'],['Prima neve',90,60,1440,960,'Pietro V.']];
const AS=[['noce','NOCE 30','Cornice in noce naturale',30,24],['oro','ORO 45','Cornice foglia oro',45,32],['nero','NERO 25','Cornice nera opaca piatta',25,30],['bianco','BIANCO 30','Cornice bianca opaca',30,26],['rovere','ROVERE 20','Cornice in rovere chiaro piatta',20,30],['argento','ARGENTO 35','Cornice foglia argento',35,28]];
if(process.argv[2]!=='schermi'){
 const p=await br.newPage();p.on('console',m=>console.log('gen',m.text()));p.on('pageerror',e=>console.log('ERR',e.message));
 await p.goto(U+'/docs/img/icon-32.png');
 const r=await p.evaluate(async([U,OP,AS])=>{const A=await import(U+'/strumenti/spot/arte.js'),V=await import(U+'/docs/3d/viz.js'),o={};
  const d=new A.Disegno();d.to(1);o['disegno.jpg']=d.c.toDataURL('image/jpeg',.94);
  OP.forEach((x,i)=>o[`opera${i}.jpg`]=A.opera(i,x[3],x[4]).toDataURL('image/jpeg',.92));
  for(const a of AS)o[`asta-${a[0]}.jpg`]=A.asta(a[0]).toDataURL('image/jpeg',.93);
  const F=[[13,18,'noce',1],[10,15,'oro',4],[15,20,'bianco',0],[18,24,'nero',7],[13,18,'rovere',5],[20,25,'argento',2],[13,18,'bianco',5],[15,20,'oro',6]];
  for(let i=0;i<F.length;i++){const[a,b,t,k]=F[i],m=AS.find(x=>x[0]===t);const v=await V.renderViews({w:a,h:b,img:o[`opera${k}.jpg`],m:{foto:o[`asta-${t}.jpg`],fotoSeam:true,larg:18,alt:16,des:m[2],tinta:t==='oro'?'oro':''},g:true,wall:'#efece6'},{W:900,H:900});o[`pronta${i}.jpg`]=v[0].url}
  return o},[U,OP,AS]);
 for(const k in r)w(k,r[k]);await p.close();console.log(Object.keys(r).length,'immagini')}
/* archivio di prova: tutto inventato */
const L=U+'/lavoro/';const art=[];
AS.forEach(([t,cod,des,larg,alt],i)=>art.push({id:'a'+i,cod,des,um:'mt',larg,alt,tinta:t==='noce'||t==='rovere'?'legno':t,foto:L+`asta-${t}.jpg`,fotoAR:7,fotoSeam:true,pr2:[28,46,22,24,26,38][i],l2iva:true,giac:1,sez:'cornici'}));
[['Passepartout avorio','avorio','P01'],['Passepartout bianco','bianco','P02'],['Passepartout nero','nero','P03']].forEach(([des,tinta,cod],i)=>art.push({id:'p'+i,cod,des,um:'mq',tinta,pr2:30,l2iva:true,giac:1,sez:'pass'}));
art.push({id:'v1',cod:'V02',des:'FLOAT 2MM CHIARO',um:'mq',pr2:28,l2iva:true,giac:1,sez:'vetro'},{id:'v2',cod:'VM',des:'VETRO MUSEALE ANTIRIFLESSO',um:'mq',pr2:140,l2iva:true,giac:1,sez:'vetro'},{id:'s1',cod:'SUP',des:'Supporto in MDF',um:'mq',pr2:18,l2iva:true,giac:1,sez:'supporti'});
OP.forEach(([des,W,H,a,b,autore],i)=>i===3||art.push({id:'o'+i,cod:'OP'+i,des,autore,anno:2020+i%6,tecnica:'Olio su tela',misure:`${W}x${H}`,operaW:W,operaH:H,operaAR:a/b,um:'pz',foto:L+`opera${i}.jpg`,fotoT:L+`opera${i}.jpg`,pr2:180+i*45,l2iva:true,giac:1,sez:'opere',creato:Date.now()-i*864e5}));
[['13x18','legno'],['10x15','oro'],['15x20','bianco'],['18x24','nero'],['13x18','legno'],['20x25','argento'],['13x18','bianco'],['15x20','oro']].forEach(([m,t],i)=>art.push({id:'t'+i,cod:'CP'+(i+1),des:'Cornice da tavolo '+['noce','oro','bianca','nera','rovere','argento','bianca','oro'][i],misure:m,tinta:t,um:'pz',foto:L+`pronta${i}.jpg`,fotoT:L+`pronta${i}.jpg`,pr2:[14,16,15,18,14,22,13.5,19][i],l2iva:true,giac:1,sez:'tavolo'}));
async function app(vw,vh,mob){const c=await br.newContext({viewport:{width:vw,height:vh},deviceScaleFactor:mob?3:2,isMobile:!!mob,hasTouch:!!mob,serviceWorkers:'block'});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));
 await p.route(u=>u.hostname!=='localhost',r=>r.abort());await p.goto(U+'/docs/app/index.html');await p.waitForTimeout(2500);
 await p.evaluate(A=>{window.__A=A;document.getElementById('glog')?.remove();document.getElementById('intro')?.remove();document.documentElement.classList.add('guest','ospite');window.ADMIN=false;window.OSPITE=true;window.CLI=false;window.GUEST=true;window.PUBLOAD=1;
  __ev(`(()=>{const keep=['home','galleria','banco','pronte','catalogo','prova'];if(!VIEWS.some(v=>v[0]==='galleria'))VIEWS.splice(1,0,['galleria','Galleria']);VIEWS.splice(0,VIEWS.length,...VIEWS.filter(v=>keep.includes(v[0])));mode='guest';D.articoli=window.__A;S.nome='Il Diaframma';S.regInc={p:3,m:5,g:8};S.regBus={p:2,m:3,g:4};B.listino=2;B.tipo='parete';B.base=40;B.altezza=30;B.titolo='';B.img='${location.origin}/lavoro/disegno.jpg';B.righe=[{c:0,a:'NOCE 30'},{c:2,a:'V02'},{c:7,a:'SUP'}];B.pubP=1;B.pass=5;setStore();render()})()`)},art);
 p.go=async h=>{await p.evaluate(h=>{location.hash=h},h);await p.waitForTimeout(1800)};
 p.shot=async(n,o={})=>{await p.evaluate(()=>{document.getElementById('intro')?.remove();document.getElementById('glog')?.remove();document.querySelectorAll('.toast,#toast').forEach(e=>e.style.display='none')});await p.screenshot({path:path.join(OUT,n+'.jpg'),type:'jpeg',quality:92,...o});console.log(n)};return p}
const B=(p,s)=>p.evaluate(s=>{__ev(s+';saveB();render()')},s).then(()=>p.waitForTimeout(700));
const NOP='.ospr,.gpr,.rpz,.obp,.cprice,.pz{display:none!important}';
const AST=[['noce','NOCE 30'],['oro','ORO 45'],['nero','NERO 25'],['bianco','BIANCO 30']];
const PC=async()=>{const d=await app(1440,900);await d.addStyleTag({content:NOP});
 await d.go('inizio');await d.shot('pc-inizio');await d.go('galleria');await d.waitForTimeout(1200);await d.shot('pc-galleria');await d.go('pronte');await d.waitForTimeout(900);await d.shot('pc-pronte');
 await d.go('banco');for(const[n,c]of AST){await B(d,`B.righe[0].a='${c}'`);await d.shot('pc-banco-'+n)}
 const g=await d.evaluate(()=>__ev(`(()=>{B.righe[0].a='NOCE 30';B.regalo={inc:true,bus:true};const k=calc();return{svg:giftSVG(B,k,{an:true}),dur:giftDur(B)}})()`));fs.writeFileSync(path.join(OUT,'regalo.json'),JSON.stringify(g));console.log('regalo',g.dur);
 await d.evaluate(()=>{__ev("obOpen('o0')")});await d.waitForTimeout(3500);await d.shot('pc-museo');await d.close()};
const TEL=async()=>{const m=await app(393,852,true);await m.addStyleTag({content:NOP});
 await m.go('banco');for(const[n,c]of AST){await B(m,`B.righe[0].a='${c}'`);await m.shot('tel-banco-'+n)}
 const ph='data:image/jpeg;base64,'+fs.readFileSync(OUT+'/parete.jpg').toString('base64'),q=JSON.parse(fs.readFileSync(OUT+'/parete.json'));
 await m.evaluate(([ph,q])=>{window.__q={photo:ph,w:900,h:1200,a:q.a,b:q.b,ref:29.7,refSel:'a4l',pos:{x:450,y:480},step:'misura'}},[ph,q]);
 await m.go('prova');const su=()=>m.evaluate(()=>{const e=document.querySelector('.arBar');scrollTo(0,e.getBoundingClientRect().top+scrollY-66)}).then(()=>m.waitForTimeout(300));
 await B(m,"B.righe[0].a='NOCE 30';AR=window.__q");await su();await m.shot('tel-ar-misura');
 for(const[n,c]of AST){await B(m,`B.righe[0].a='${c}';AR={...window.__q,step:'posa'}`);await su();await m.shot('tel-ar-'+n)}await m.close()};
await Promise.all([PC(),TEL()]);await br.close();s.close();
