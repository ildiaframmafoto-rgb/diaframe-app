import {createRequire} from 'module';import fs from 'fs';import path from 'path';import {server,OUT} from './prepara.mjs';
const require=createRequire(import.meta.url);const {chromium}=require('playwright');const port=8200+Math.floor(Math.random()*700);const s=await server(port);
const br=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await br.newPage();p.on('console',m=>/ERR|rror/.test(m.text())&&console.log(m.text()));p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto(`http://localhost:${port}/strumenti/spot/prova.html`);await p.waitForFunction('window.ok',{timeout:20000});
const [sc,...ts]=process.argv.slice(2);
if(sc==='foto'){const r=await p.evaluate(async()=>{const f=await W.stanza();return{v:f.foto(900,1200,false),o:f.foto(1500,1000,true)}});fs.writeFileSync(OUT+'/parete.jpg',Buffer.from(r.v.url.split(',')[1],'base64'));fs.writeFileSync(OUT+'/parete.json',JSON.stringify({a:r.v.a,b:r.v.b}));console.log(r.v.a,r.v.b)}
else for(const t of ts){const t0=Date.now();const u=await p.evaluate(async([n,t])=>{const[b,x]=n.split('+');S[b]||(S[b]=await W[b](),await new Promise(r=>setTimeout(r,400)));S[b](+t,!!x);return document.getElementById('c').toDataURL('image/jpeg',.9)},[sc,t]);fs.writeFileSync(`${OUT}/_p-${sc}-${t}.jpg`,Buffer.from(u.split(',')[1],'base64'));console.log(sc,t,Date.now()-t0,'ms')}
await br.close();s.close();
