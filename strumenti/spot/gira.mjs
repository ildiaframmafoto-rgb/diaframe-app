/* node gira.mjs <pezzo> <pezzi>   oppure   node gira.mjs t 1.5 8 22 …  (provini) */
import {createRequire} from 'module';import fs from 'fs';import {server,OUT} from './prepara.mjs';
const require=createRequire(import.meta.url);const {chromium}=require('playwright');const port=8200+process.pid%1500,s=await server(port);
const br=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await br.newPage({viewport:{width:1920,height:1080}});p.on('console',m=>/ERR|rror/.test(m.text())&&console.log(m.text()));p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto(`http://localhost:${port}/strumenti/spot/film.html`);await p.waitForFunction('window.ok',{timeout:60000});
const FPS=30,N=1800,[a,b,...x]=process.argv.slice(2);const dir=OUT+'/fot';fs.mkdirSync(dir,{recursive:true});
const L=a==='t'?[b,...x].map(Number):Array.from({length:Math.ceil((N-+a)/+b)},(_,i)=>+a+i*+b);
for(const v of L){const t=a==='t'?v:v/FPS,f=a==='t'?`${OUT}/_f-${String(v).padStart(5,'0')}.jpg`:`${dir}/${String(v).padStart(5,'0')}.jpg`;if(a!=='t'&&fs.existsSync(f))continue;await p.evaluate(t=>seek(t),t);await p.screenshot({path:f,type:'jpeg',quality:94})}
await br.close();s.close();console.log('fatto',a);
