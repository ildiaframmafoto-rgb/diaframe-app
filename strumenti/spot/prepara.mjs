/* 1. crea le immagini  2. apre Diaframe come ospite con un archivio di prova  3. fotografa le schermate */
import {createRequire} from 'module';import http from 'http';import fs from 'fs';import path from 'path';
const require=createRequire(import.meta.url);const {chromium}=require('playwright');
export const ROOT=path.resolve(import.meta.dirname,'../..'),OUT=process.env.SPOT_OUT||path.join(ROOT,'strumenti/spot/lavoro');
fs.mkdirSync(OUT,{recursive:true});
const MT={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.css':'text/css'};
export function server(port){return new Promise(ok=>{const s=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]),x3=u.endsWith('/viz-x.js');if(x3)u=u.replace('viz-x','viz');const base=u.startsWith('/lavoro/')?OUT+u.slice(7):ROOT+u;let f=path.normalize(base);
  if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
  let b=fs.readFileSync(f);
  if(u.endsWith('/docs/app/index.html'))b=b.toString().replace('window.GUEST=false;','window.GUEST=false;window.__ev=s=>eval(s);').replace(/<link rel="modulepreload"[^>]*>/g,'');
  if(x3)b=b.toString()+'\nexport {frameGroup,profileFn,loadTex,avgColor};';
  if(u.endsWith('/firebase-config.js'))b='window.DIAFRAME_FB=null;';
  r.writeHead(200,{'content-type':MT[path.extname(f)]||'application/octet-stream','access-control-allow-origin':'*'});r.end(b)}).listen(port,()=>ok(s))})}
