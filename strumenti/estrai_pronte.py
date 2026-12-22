# Ricava le cornici pronte da un catalogo PDF tipo ZEP (nome modello, codici per misura, foto del modello).
# Uso: python3 strumenti/estrai_pronte.py catalogo.pdf pagina_da pagina_a uscita.json
import pymupdf, re, json, io, sys, base64, collections
from PIL import Image
d=pymupdf.open(sys.argv[1]);P0,P1=int(sys.argv[2]),int(sys.argv[3])
CODE=re.compile(r'^[A-Z]{1,4}\d{2,5}[A-Z0-9]{0,4}$');SIZE=re.compile(r'^\d+(?:[.,]\d+)?x\d+(?:[.,]\d+)?$')
def tinta(n,sec):
    u=' '+n.upper()+' '
    for k,v in [('BLACK','nero'),(' NERO','nero'),('WHITE','bianco'),('BIANC','bianco'),('GOLD','oro'),(' ORO','oro'),('SILVER','argento'),('ARGENT','argento'),('IVORY','avorio'),('CREAM','avorio'),('NATURAL','legno'),('WALNUT','legno'),('OAK','legno'),('BROWN','legno'),('WOOD','legno')]:
        if k in u:return v
    s=sec.lower()
    if 'argent' in s:return 'argento'
    if 'legno' in s:return 'legno'
    return ''
out=[];foto={};stats=collections.Counter()
for pn in range(P0,P1+1):
    pg=d[pn-1];W=pg.rect.width
    lines=[]
    for b in pg.get_text('dict')['blocks']:
        if b['type']!=0:continue
        for l in b['lines']:
            for s in l['spans']:
                t=s['text'].strip()
                if t:lines.append(dict(t=t,x=s['bbox'][0],y=s['bbox'][1],x1=s['bbox'][2],y1=s['bbox'][3],sz=s['size'],f=s['font']))
    sec=''
    for s in lines:
        if '•' in s['t'] and s['sz']<8:sec=re.sub(r'^\[\d+\]\s*','',s['t'].split('•')[0].strip()).capitalize();break
    names=[s for s in lines if 12.5<s['sz']<15 and not s['t'].isdigit() and not CODE.match(s['t'])]
    codes=[s for s in lines if CODE.match(s['t']) and 'Bo' in s['f']]
    small=[s for s in lines if s['sz']<11 and s not in codes]
    if not names or not codes:continue
    # merge name spans on same line close together
    names.sort(key=lambda s:(round(s['y']/3),s['x']));N=[]
    for s in names:
        if N and abs(N[-1]['y']-s['y'])<3 and -1<s['x']-N[-1]['x1']<12:N[-1]['t']+=' '+s['t'];N[-1]['x1']=s['x1']
        else:N.append(dict(s))
    for n in N:n['codes']=[]
    for c in codes:
        cand=[n for n in N if n['y']<c['y']+2 and c['y']-n['y']<140 and -25<c['x']-n['x']<470]
        if not cand:stats['codice senza nome']+=1;continue
        n=min(cand,key=lambda n:((c['y']-n['y'])+0.15*abs(c['x']-n['x'])));
        # row tokens to the right on same line
        row=sorted([s for s in small if abs(s['y']-c['y'])<3 and s['x']>c['x1']-1 and s['x']-c['x1']<120],key=lambda s:s['x'])
        toks=' '.join(s['t'] for s in row)
        under=[s for s in small if 6<s['y']-c['y']<16 and s['x']>c['x1'] and s['x']-c['x1']<120 and SIZE.match(s['t'].replace(' ','')) and not any(abs(k['y']-s['y'])<3 and 0<s['x']-k['x1']<120 for k in codes)]
        n['codes'].append(dict(cod=c['t'],toks=toks,est=under[0]['t'] if under else ''))
    # images
    ims=[im['bbox'] for im in pg.get_image_info() ]
    ims=[pymupdf.Rect(b)&pg.rect for b in ims]
    ims=[r for r in ims if r.width>=95 and r.height>=95 and r.width*r.height>=12000]
    U=[]
    for r in sorted(ims,key=lambda r:-r.get_area()):
        for u in U:
            if (u&r).get_area()>0.6*r.get_area():u|=r;break
        else:U.append(pymupdf.Rect(r))
    N=[n for n in N if n['codes']]
    pairs=[]
    for i,n in enumerate(N):
        blk=pymupdf.Rect(n['x'],n['y'],max(n['x1'],n['x']+120),n['y']+12*len(n['codes'])+20)
        for j,u in enumerate(U):
            dx=max(u.x0-blk.x1,blk.x0-u.x1,0);dy=max(u.y0-blk.y1,blk.y0-u.y1,0)
            dist=(dx*dx+dy*dy)**.5
            if dist>160:continue
            pairs.append((dist+(30 if (u.y0+u.y1)/2>n['y'] else 0)-u.get_area()/8000,i,j))
    pairs.sort();ni={};uj=set()
    for dist,i,j in pairs:
        if i in ni or j in uj:continue
        ni[i]=j;uj.add(j)
    for i,n in enumerate(N):
        if i not in ni:
            c=[p for p in pairs if p[1]==i]
            if c:ni[i]=c[0][2]
    for i,n in enumerate(N):
        nome=re.sub(r'\s+',' ',n['t']).strip();key=f"p{pn}-{re.sub(r'[^A-Z0-9]+','-',nome.upper()).strip('-')}"
        if i in ni:
            r=U[ni[i]];z=2.4
            pix=pg.get_pixmap(matrix=pymupdf.Matrix(z,z),clip=r,alpha=False)
            im=Image.open(io.BytesIO(pix.tobytes('png')));im.thumbnail((640,640))
            bo=io.BytesIO();im.save(bo,'WEBP',quality=76,method=4);foto[key]='data:image/webp;base64,'+base64.b64encode(bo.getvalue()).decode()
        else:stats['senza foto']+=1
        for c in n['codes']:
            t=c['toks'];mult=re.match(r'^(\d+)\s*x(?=\s|$)',t)
            if mult:t=t[mult.end():]
            m=re.findall(r'\d+(?:[.,]\d+)?\s*x\s*\d+(?:[.,]\d+)?',t);m=[re.sub(r'\s','',v) for v in m]
            mis=m[-1] if m else '';pp=m[0] if len(m)>=2 and '/' in t else ''
            if not mis:stats['senza misura']+=1
            des='Cornice '+(f'{mult.group(1)}×' if mult else '')+(mis+' ' if mis else '')+nome.title()+(f' con passepartout {pp}' if pp else '')+(f' · esterno {c["est"]} cm' if c['est'] else '')
            e=dict(cod=c['cod'],codForn=c['cod'],des=des,serie=nome.title(),finitura=sec,tinta=tinta(nome,sec),misure=mis.replace(',','.'),pagina=str(pn),modello=key)
            if pp:e['pp']=pp
            if mult:e['multi']=int(mult.group(1))
            if key in foto:e['fk']=key
            out.append(e)
    stats['pagine']+=1
seen=set();dup=0;O=[]
for e in out:
    if e['cod'] in seen:dup+=1;continue
    seen.add(e['cod']);O.append(e)
stats['codici doppi tolti']=dup
pkg=dict(formato='diaframe-catalogo-1',tipo='pronte',fornitore='ZEP',ditta='ZEP',piva='',catalogo='ZEP 2026-27 · Cornici pronte',pdf='ZEP_CATALOGUE_26-27.pdf',aste=O,foto=foto)
json.dump(pkg,open(sys.argv[4],'w'),ensure_ascii=False,separators=(',',':'))
print(dict(stats),'articoli',len(O),'modelli',len({e['modello'] for e in O}),'foto',len(foto))
