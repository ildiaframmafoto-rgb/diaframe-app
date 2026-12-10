import re,shutil,os,json
import pathlib
ROOT=pathlib.Path(__file__).resolve().parent.parent
SRC=str(ROOT/'sorgenti/diaframe-completo/index.html');OUT=str(ROOT/'docs');IMG=str(ROOT/'sorgenti/diaframe-completo')
h=open(SRC).read()
def R(a,b,n=1):
  global h
  assert h.count(a)>=1,('MISSING',a[:90]);h=h.replace(a,b,n)
# title / manifest
R('<title>Diaframe</title>','<title>Diaframe · Il Diaframma</title>\n<meta name="robots" content="noindex,nofollow">')
R('<link rel="manifest" href="manifest.json">','<link rel="manifest" href="../manifest.json">')
R('href="img/icon-32.png"','href="../img/icon-32.png"');R('href="img/icon-192.png"','href="../img/icon-192.png"');R('href="img/icon-180.png"','href="../img/icon-180.png"')
h=h.replace('src="img/','src="../img/').replace("'img/","'../img/").replace('href="img/','href="../img/')
# df.js before main script
R('<script>\n','<script src="../df.js"></script>\n<script>\nconst GUEST=true;document.documentElement.classList.add("guest");try{localStorage.setItem("f28guide","1")}catch(e){}\n',1)
# views
R("const VIEWS=[['home','Home'],","const VIEWS=[['home','Home'],['galleria','Galleria'],")
R("function render(){","VIEWS.splice(0,VIEWS.length,...VIEWS.filter(v=>['home','banco','catalogo','prova','galleria'].includes(v[0])));\nfunction vGalleria(){const L=D.articoli.filter(a=>sezOf(a)==='opere').sort((a,b)=>(a.des||'').localeCompare(b.des||''));return `<div class=\"head\"><div><h1>Galleria</h1><p>Opere d'arte dello studio Il Diaframma.</p></div></div>`+gallery(L)}\nfunction render(){")
R("m.innerHTML=({home:vHome,","m.innerHTML=({galleria:vGalleria,home:vHome,")
# guest: no editing, gallery link
R("if(a==='edit')return edit(t.dataset.c,id);","if(a==='edit')return;")
R("if(a==='goGal'){filt.sez='opere';location.hash='articoli';return}","if(a==='goGal'){location.hash='galleria';return}")
R("anteprima e prezzo cambiano mentre scegli","l\\'anteprima cambia mentre scegli")
# prices wrapped for hiding
R("' · '+eur(unitPrice(a,+B.listino))+'/'+esc(a.um)","'<span class=\"pz\"> · '+eur(unitPrice(a,+B.listino))+'/'+esc(a.um)+'</span>'")
R("${v==='cornice'&&+a.larg?nf(a.larg,0)+' mm · ':''}${eur(unitPrice(a,+B.listino))}/${esc(a.um)}","${v==='cornice'&&+a.larg?nf(a.larg,0)+' mm':''}<span class=\"pz\">${v==='cornice'&&+a.larg?' · ':''}${eur(unitPrice(a,+B.listino))}/${esc(a.um)}</span>")
R("<span class=\"tp\">${eur(unitPrice(a,+B.listino))}/${esc(a.um)}${on?","<span class=\"tp\"><span class=\"pz\">${eur(unitPrice(a,+B.listino))}/${esc(a.um)}</span>${on?")
# nav: replace guide button with logout
R("'<button class=\"gbtn\" data-a=\"guide\">Guida</button>'","'<button class=\"gbtn\" data-a=\"gOut\">Esci</button>'")
R(" if(a==='fmt'){"," if(a==='gOut'){DF.session.clear();location.reload();return}\n if(a==='fmt'){")
# connect replaced by guest boot
a=h.index('async function connect(){');b=h.index('\n/* ---------- utilità ---------- */',a)
h=h[:a]+r'''async function connect(){
 const K=DF.session.get();if(!K)return gLogin('');
 try{const d=await DF.openJSON(K,await DF.data('catalogo.json'));D.articoli=(d.articoli||[]).map(a=>({...a}));S={...DEF,...(d.S||{})};mode='guest';setStore();render()}
 catch(e){if(e.message==='missing'){mode='guest';setStore();render();toast('Il catalogo non è ancora stato pubblicato');return}DF.session.clear();gLogin('Accedi di nuovo.')}
}
function gLogin(msg){const el=document.createElement('div');el.id='glog';el.innerHTML=`<form id="glf" autocomplete="on"><img src="../img/mark-white.png" alt="" class="glm"><img src="../img/logo-word.png" alt="il diaframma" class="glw"><h1>Diaframe</h1><p>Entra con nome utente e password dello studio.</p><label>Nome utente<input id="glu" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required></label><label>Password<input id="glp" name="password" type="password" autocomplete="current-password" required></label><label class="glr"><input type="checkbox" id="glr" checked> Ricordami su questo dispositivo</label><div class="gle" role="alert">${esc(msg)}</div><button id="glb">Accedi</button></form>`;
 document.body.appendChild(el);el.querySelector('#glf').addEventListener('submit',async e=>{e.preventDefault();const b=el.querySelector('#glb'),er=el.querySelector('.gle');b.disabled=true;b.textContent='Verifica…';er.textContent='';
  try{const K=await DF.login(el.querySelector('#glu').value,el.querySelector('#glp').value);DF.session.set(K,el.querySelector('#glr').checked);el.remove();connect()}catch(x){er.textContent=x.message==='missing'?'Il sito non è ancora configurato.':'Credenziali non valide.';b.disabled=false;b.textContent='Accedi'}})}
'''+h[b:]
# setStore text
R("t.textContent=mode==='db'?'Archivio cloud sincronizzato':","t.textContent=mode==='guest'?'':mode==='db'?'Archivio cloud sincronizzato':")
# drop calendar/favicon anim references ok; intro texture path
h=h.replace("TX='foto/S-752-11.jpg'","TX='../img/intro-asta.jpg'")
h=h.replace("im.src='img/icon-anim.jpg'","im.src='../img/icon-anim.jpg'")
css='''<style>
/* ===== versione del sito: niente prezzi, niente gestione ===== */
html.guest .pz,html.guest .cbp,html.guest #bBar .abtn:not(.ghost),html.guest .st:has(#bSum),html.guest .st:has(#bCli),html.guest .mq,html.guest .cprice,html.guest .gpr,html.guest .arSum>div:last-child,html.guest .hquick,html.guest .fab,html.guest [data-a=newOpera],html.guest .heart,html.guest .xg,html.guest .xh,html.guest .presets,html.guest [data-a=bRow],html.guest .mrow .x,html.guest .gsold,html.guest .foot2 .fmute{display:none!important}
html.guest .gcard{cursor:default}
html.guest .cbar{grid-template-columns:minmax(0,1fr) auto}
html.guest .store{display:none}
#glog{position:fixed;inset:0;z-index:900;background:radial-gradient(ellipse at 50% 35%,#18181a,#000 70%);display:grid;place-items:center;padding:20px;overflow:auto}
#glf{width:min(400px,100%);color:#f5f5f7;text-align:center;font-family:var(--sf)}
.glm{width:96px;height:96px;display:block;margin:0 auto 14px}.glw{height:30px;display:block;margin:0 auto 26px}
#glf h1{font:800 44px/.9 var(--sf);text-transform:uppercase;letter-spacing:-.04em;margin:0 0 8px}
#glf p{color:#a1a1a6;margin:0 0 22px}
#glf label{display:block;text-align:left;font-size:12px;color:#a1a1a6;margin-bottom:12px}
#glf input:not([type=checkbox]){display:block;width:100%;margin-top:5px;background:#1d1d1f;border:1px solid #424245;color:#f5f5f7;border-radius:12px;padding:12px 14px;font-size:16px}
#glf input:focus{outline:0;border-color:#2997ff;box-shadow:0 0 0 3px rgba(41,151,255,.3)}
#glf .glr{display:flex;gap:8px;align-items:center;font-size:14px;color:#d2d2d7}#glf .glr input{width:18px;height:18px;accent-color:#2997ff}
.gle{color:#ff6961;min-height:20px;font-size:14px;margin:4px 0 10px}
#glb{width:100%;border:0;border-radius:980px;background:#2997ff;color:#fff;font:600 16px var(--sf);padding:13px;cursor:pointer}
#glb[disabled]{opacity:.6}
</style>
'''
i=h.rindex('</body>');h=h[:i]+css+h[i:]
os.makedirs(OUT+'/app',exist_ok=True);os.makedirs(OUT+'/img',exist_ok=True);os.makedirs(OUT+'/data',exist_ok=True)
open(OUT+'/app/index.html','w').write(h)
for f in ['logo-light.png','logo-dark.png','logo-word.png','mark-white.png','icon-32.png','icon-180.png','icon-192.png','icon-512.png','icon-anim.jpg']:
  shutil.copy(IMG+'/img/'+f,OUT+'/img/'+f)
shutil.copy(IMG+'/foto/S-752-11.jpg',OUT+'/img/intro-asta.jpg')
json.dump({"name":"Diaframe · Il Diaframma","short_name":"Diaframe","start_url":"./app/","scope":"./","display":"standalone","background_color":"#000000","theme_color":"#000000","icons":[{"src":"img/icon-192.png","sizes":"192x192","type":"image/png"},{"src":"img/icon-512.png","sizes":"512x512","type":"image/png","purpose":"any maskable"}]},open(OUT+'/manifest.json','w'),ensure_ascii=False)
open(OUT+'/.nojekyll','w').write('')
print('ok',len(h))
