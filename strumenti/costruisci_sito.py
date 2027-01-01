"""Rigenera docs/app/index.html (Diaframe sul sito, archivio su Firebase) da sorgenti/diaframe-completo/index.html."""
import re,shutil,os,json,pathlib
ROOT=pathlib.Path(__file__).resolve().parent.parent
SRC=ROOT/'sorgenti/diaframe-completo/index.html';OUT=ROOT/'docs';IMG=ROOT/'sorgenti/diaframe-completo'
h=SRC.read_text()
def R(a,b,n=1):
  global h
  assert h.count(a)>=1,('MANCA',a[:90]);h=h.replace(a,b,n)
R('<title>Diaframe</title>','<title>Diaframe · Il Diaframma</title>\n<meta name="robots" content="noindex,nofollow">')
R('<link rel="manifest" href="manifest.json">','<link rel="manifest" href="../manifest.json">')
h=h.replace('src="img/','src="../img/').replace("'img/","'../img/").replace('href="img/','href="../img/')
R('<script>\n{\n','<script src="../df.js"></script>\n<script src="../firebase-config.js"></script>\n<script>\n{\ndocument.documentElement.classList.add("site");window.GUEST=false;\n/* ---- fb.js ---- */\n'+(OUT/'fb.js').read_text()+'\n/* ---- fine fb.js ---- */\n',1)
# viste in più: galleria (tutti) e accessi (amministratore)
R("function render(){","function vGalleria(){const L=D.articoli.filter(a=>sezOf(a)==='opere').sort((a,b)=>(a.des||'').localeCompare(b.des||''));return `<div class=\"head\"><div><h1>Galleria</h1><p>Opere d'arte dello studio Il Diaframma.</p></div></div>`+gallery(L)}\nfunction render(){",1)
R("m.innerHTML=({inizio:vInizio,home:vHome,","m.innerHTML=({galleria:vGalleria,accessi:vAccessi,richieste:vRichieste,miei:vMiei,inizio:vInizio,home:vHome,")
R("if(a==='edit')return edit(t.dataset.c,id);","if(a==='edit'){if(window.GUEST||window.CLI)return;return edit(t.dataset.c,id)}")
R("if(a==='goGal'){filt.sez='opere';location.hash='articoli';return}","if(a==='goGal'){if(window.GUEST||window.CLI){location.hash='galleria';return}filt.sez='opere';location.hash='articoli';return}")
R("anteprima e prezzo cambiano mentre scegli","${window.GUEST?'l\\'anteprima cambia mentre scegli':'anteprima e prezzo cambiano mentre scegli'}")
R("(mDes(v,a)?esc(mDes(v,a))+' · ':'')+eur(unitShow(a,+B.listino))+'/'+esc(a.um)","(mDes(v,a)?esc(mDes(v,a)):'')+'<span class=\"pz\">'+(mDes(v,a)?' · ':'')+eur(unitShow(a,+B.listino))+'/'+esc(a.um)+'</span>'")
R("${v==='cornice'&&+a.larg?nf(a.larg,0)+' mm · ':''}${eur(unitShow(a,+B.listino))}/${esc(a.um)}","${v==='cornice'&&+a.larg?nf(a.larg,0)+' mm':''}<span class=\"pz\">${v==='cornice'&&+a.larg?' · ':''}${eur(unitShow(a,+B.listino))}/${esc(a.um)}</span>")
R("<span class=\"tp\">${eur(unitShow(a,+B.listino))}/${esc(a.um)}${on?","<span class=\"tp\"><span class=\"pz\">${eur(unitShow(a,+B.listino))}/${esc(a.um)}</span>${on?")
R("'<button class=\"gbtn\" data-a=\"guide\">Guida</button>'","(window.GUEST?'':'<button class=\"gbtn\" data-a=\"guide\">Guida</button>')+(window.OSPITE||mode!=='db'?'':'<button class=\"gbtn\" data-a=\"fbPw\">Cambia password</button>')+'<button class=\"gbtn\" data-a=\"gOut\">'+(window.OSPITE?'Accedi':'Esci')+'</button>'")
# il collegamento a Claude non serve: lo sostituisce fb.js
R("async function connect(){","async function connectClaude(){")
R("t.textContent=mode==='db'?'Archivio cloud sincronizzato':","t.textContent=mode==='guest'?'':mode==='db'?'Archivio sincronizzato':")
# Firebase si scarica subito, in parallelo con l'animazione iniziale
_pre='<link rel="preconnect" href="https://firestore.googleapis.com" crossorigin><link rel="preconnect" href="https://firebasestorage.googleapis.com" crossorigin>'+''.join(f'<link rel="modulepreload" href="https://www.gstatic.com/firebasejs/10.14.1/{m}.js" crossorigin>' for m in ['firebase-app','firebase-auth','firebase-firestore'])
assert '<head>' in h
h=h.replace('<head>','<head>'+_pre,1)
h=h.replace("im.src='img/icon-anim.jpg'","im.src='../img/icon-anim.jpg'")
h=h.replace("const IMGBASE='img/'","const IMGBASE='../img/'")
css='''<style>
/* ===== sul sito: senza le funzioni che richiedono Claude ===== */
html.site [data-a=calPush],html.site [data-a=calAll],html.site [data-a=calDel],html.site .tgl:has([data-a=calAuto]),html.site [data-a=fsAsk],html.site [data-a=expSito],html.site .devs,html.site .sect:has([data-a=expSito]),html.site .sect:has([data-a=calAuto]),html.site .sect:has(.devs){display:none!important}
/* ===== solo catalogo: niente prezzi, niente gestione ===== */
html.guest .pz,html.guest .cbp,html.guest #bBar .abtn:not(.ghost),html.guest .st:has(#bSum),html.guest .st:has(#bCli),html.guest .mq,html.guest .cprice,html.guest .gpr,html.guest .arSum>div:last-child,html.guest .hquick,html.guest .fab,html.guest [data-a=newOpera],html.guest .heart,html.guest .xg,html.guest .xh,html.guest .presets,html.guest [data-a=bRow],html.guest .mrow .x,html.guest .gsold,html.guest .foot2 .fmute{display:none!important}
html.guest .gcard{cursor:default}
html.guest .cbar{grid-template-columns:minmax(0,1fr) auto}
html.ospite .cbar{grid-template-columns:minmax(0,1fr) auto auto}
html.guest .store{display:none}
html.ospite #bBar .abtn.creq{display:inline-flex!important}
.ospr{display:none}html.ospite .ospr{display:flex;flex-direction:column;align-items:flex-end;line-height:1.15;white-space:nowrap}html.ospite .ospr small{font-size:11.5px;color:var(--mute)}html.ospite .ospr b{font-size:19px;letter-spacing:-.01em}
html.ospite .gpr{display:block!important}
#glog{position:fixed;inset:0;z-index:900;background:radial-gradient(ellipse at 50% 35%,#18181a,#000 70%);display:grid;place-items:center;padding:20px;overflow:auto}
#glf{width:min(400px,100%);color:#f5f5f7;text-align:center;font-family:var(--sf)}
.glm{width:96px;height:96px;display:block;margin:0 auto 14px}.glw{height:30px;display:block;margin:0 auto 26px}
#glf h1{font:800 44px/.9 var(--sf);text-transform:uppercase;letter-spacing:-.04em;margin:0 0 8px}
#glf p{color:#a1a1a6;margin:0 0 22px}
#glf label{display:block;text-align:left;font-size:12px;color:#a1a1a6;margin-bottom:12px}
#glf input:not([type=checkbox]):not([type=radio]),#glf textarea{display:block;width:100%;margin-top:5px;background:#1d1d1f;border:1px solid #424245;color:#f5f5f7;border-radius:12px;padding:12px 14px;font-size:16px}
#glf input:focus{outline:0;border-color:#2997ff;box-shadow:0 0 0 3px rgba(41,151,255,.3)}
#glf .glr{display:flex;gap:8px;align-items:center;font-size:14px;color:#d2d2d7}#glf .glr input{width:18px;height:18px;accent-color:#2997ff}
.gle{color:#ff6961;min-height:20px;font-size:14px;margin:4px 0 10px}
#glb{width:100%;border:0;border-radius:980px;background:#2997ff;color:#fff;font:600 16px var(--sf);padding:13px;cursor:pointer}
#glb[disabled]{opacity:.6}
#glprova,#glscrivi{width:100%;margin-top:12px;border:1px solid #424245;border-radius:18px;background:transparent;color:#f5f5f7;font:600 16px var(--sf);padding:12px 14px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px}
#glprova small,#glscrivi small{font:400 12.5px var(--sf);color:#a1a1a6}#glprova:hover,#glscrivi:hover{border-color:#86868b}#glprova[disabled],#glscrivi[disabled]{opacity:.6}
a#glprova,a#glb{text-decoration:none;box-sizing:border-box;display:block}a#glprova{display:flex}
#glf textarea{font:16px var(--sf);resize:vertical;min-height:96px}
.glsc{color-scheme:dark}.glsc>label,.glsc .rqinf{text-align:left}#glf .glok{align-items:flex-start;font-size:13px;line-height:1.35;margin:4px 0 0}#glf .glok input{margin-top:1px;flex:none}
#glf .rqinf{color:#a1a1a6;margin-bottom:12px}#glf .rqinf summary{color:#2997ff}#glf .rqinf div{background:#1c1c1e}#glf .rqinf p{margin:0 0 7px;color:#a1a1a6}
.glcat{border:0;padding:0;margin:0 0 14px;text-align:left;min-width:0}.glcat legend{font-size:12px;color:#a1a1a6;margin-bottom:6px;padding:0}
.glcat div{display:grid;grid-template-columns:1fr 1fr;gap:8px}#glf .glcat label{margin:0;position:relative;font-size:inherit}
.glcat input{position:absolute;opacity:0;inset:0;margin:0;cursor:pointer}.glcat span{display:block;border:1px solid #424245;border-radius:12px;padding:11px 8px;text-align:center;font-size:14.5px;line-height:1.2;color:#f5f5f7;overflow-wrap:anywhere}
.glcat input:checked+span{border-color:#2997ff;background:rgba(41,151,255,.18);font-weight:600}.glcat input:focus-visible+span{box-shadow:0 0 0 3px rgba(41,151,255,.35)}
.glback{display:inline-block;margin-top:14px;color:#2997ff;font-size:14px;text-decoration:none}
.rqinf{margin:8px 0 0;font-size:12.5px;color:var(--mute)}.rqinf summary{cursor:pointer;color:var(--blue,#0071e3);font-size:13px}.rqinf div{max-height:220px;overflow:auto;margin-top:6px;padding:10px 12px;border-radius:10px;background:light-dark(#f5f5f7,#1c1c1e)}.rqinf p{margin:0 0 7px}
.rqok{display:flex;gap:8px;align-items:flex-start;font-size:13px;color:var(--mute);margin:10px 0 0}.rqok input{margin-top:2px;flex:none;width:20px!important;height:20px!important;min-height:0!important;padding:0!important;accent-color:var(--blue,#0071e3)}
.rqo{font-size:12px;padding:1px 7px;border-radius:980px;background:light-dark(#fff4e5,#3a2a12);color:light-dark(#a05a00,#ffb340)}
/* Accessi: modulo che si adatta al telefono */
.accf{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px 14px;align-items:end}
.accf .f{min-width:0}.accf .f span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.accf input,.accf select{width:100%;min-width:0}
.accf .full{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:10px}
@media(max-width:900px){.accf{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:560px){.accf{grid-template-columns:1fr}.accf .full .btn{flex:1;justify-content:center}}
</style>
'''
i=h.rindex('</body>');h=h[:i]+css+h[i:]
os.makedirs(OUT/'app/foto',exist_ok=True);os.makedirs(OUT/'img',exist_ok=True)
(OUT/'app/index.html').write_text(h)
for f in ['logo-mark.png','logo-light.png','logo-dark.png','logo-word.png','mark-white.png','icon-32.png','icon-180.png','icon-192.png','icon-512.png','icon-anim.jpg','carta.webp','pieghe.webp','grafica-busta.webp']:
  shutil.copy(IMG/'img'/f,OUT/'img'/f)
for f in os.listdir(IMG/'foto'): shutil.copy(IMG/'foto'/f,OUT/'app/foto'/f)
json.dump({"name":"Diaframe · Il Diaframma","short_name":"Diaframe","start_url":"./app/","scope":"./","display":"standalone","background_color":"#000000","theme_color":"#000000","icons":[{"src":"img/icon-192.png","sizes":"192x192","type":"image/png"},{"src":"img/icon-512.png","sizes":"512x512","type":"image/png","purpose":"any maskable"}]},open(OUT/'manifest.json','w'),ensure_ascii=False)
(OUT/'.nojekyll').write_text('')
if not (OUT/'firebase-config.js').exists():(OUT/'firebase-config.js').write_text('/* Configurazione del progetto Firebase di Diaframe (non è segreta). */\nwindow.DIAFRAME_FB = null;\n')
print('ok',len(h))
