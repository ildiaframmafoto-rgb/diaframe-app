#!/usr/bin/env python3
"""Estrae le aste dai cataloghi PDF (Incom, Salvadori): codici, misure, colori e ritaglio automatico della foto.
Uso: estrai.py catalogo.pdf fornitore(incom|salvadori) cartella_uscita [pagine es. 1-40]"""
import sys, os, re, json, subprocess, html
import numpy as np, cv2

pdf, forn, out = sys.argv[1], sys.argv[2], sys.argv[3]
rng = sys.argv[4] if len(sys.argv) > 4 else None
os.makedirs(out + '/foto', exist_ok=True)
DPI = 110

def npages():
    t = subprocess.run(['pdfinfo', pdf], capture_output=True, text=True).stdout
    return int(re.search(r'Pages:\s+(\d+)', t).group(1))

def words(p):
    x = subprocess.run(['pdftotext', '-bbox', '-f', str(p), '-l', str(p), pdf, '-'], capture_output=True, text=True).stdout
    pg = re.search(r'<page width="([\d.]+)" height="([\d.]+)"', x)
    W, H = float(pg.group(1)), float(pg.group(2))
    ws = [(float(a), float(b), float(c), float(d), html.unescape(t)) for a, b, c, d, t in
          re.findall(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)</word>', x)]
    return W, H, ws

def render(p):
    base = f'/tmp/pg_{forn}'
    subprocess.run(['pdftoppm', '-f', str(p), '-l', str(p), '-r', str(DPI), '-singlefile', '-png', pdf, base], check=True)
    return cv2.imread(base + '.png')

def mergeline(ws, gap=6):
    """unisce parole vicine sulla stessa riga (es. '603' '/OP' -> '603/OP')"""
    ws = sorted(ws, key=lambda w: (round(w[1] / 3), w[0]))
    res = []
    for w in ws:
        if res and abs(res[-1][1] - w[1]) < 3 and w[0] - res[-1][2] < gap and (w[4].startswith('/') or res[-1][4].endswith('/')):
            a = res[-1]; res[-1] = (a[0], min(a[1], w[1]), w[2], max(a[3], w[3]), a[4] + w[4])
        else:
            res.append(w)
    return res

def mask_of(img, region):
    x0, y0, x1, y1 = region
    sub = img[y0:y1, x0:x1]
    lab = cv2.cvtColor(sub, cv2.COLOR_BGR2LAB).astype(np.int16)
    # colore di fondo: mediana dei bordi della zona foto, riga per riga (il fondo Salvadori sfuma)
    edge = np.concatenate([lab[:, :6], lab[:, -6:]], axis=1)
    bgrow = np.median(edge, axis=1)[:, None, :]
    dL = np.abs(lab[:, :, 0] - bgrow[:, :, 0]); dC = np.sqrt(((lab[:, :, 1:] - bgrow[:, :, 1:]) ** 2).sum(axis=2))
    m = ((dL > 42) | (dC > 11)).astype(np.uint8) * 255   # le ombre grigie non contano, il legno chiaro sì (è giallino)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((7, 7), np.uint8))   # via le lineette e il testo delle etichette
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((11, 11), np.uint8))
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)   # riempie i buchi delle finiture chiare
    cv2.drawContours(m, cs, -1, 255, -1)
    return m

def tinta(bgr):
    """colore medio -> tinta di Diaframe"""
    lab = cv2.cvtColor(np.uint8([[bgr]]), cv2.COLOR_BGR2LAB)[0, 0].astype(int)
    L, a, b = lab[0] * 100 / 255, lab[1] - 128, lab[2] - 128
    if L < 28: return 'nero'
    if L > 82 and abs(a) < 6 and abs(b) < 10: return 'bianco'
    if L > 74 and b >= 8 and b < 22 and a < 8: return 'avorio'
    if b > 22 and L > 55 and a < 12: return 'oro'
    if abs(a) < 5 and abs(b) < 6: return 'argento' if L > 60 else 'nero'
    return 'legno' if b > 8 else ''

def crops(img, region, labels, scale, page, prefix):
    """assegna a ogni etichetta l'asta (blob) più vicina e la ritaglia"""
    m = mask_of(img, region)
    x0, y0 = region[0], region[1]
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    comps = [i for i in range(1, n) if st[i, 4] > 0.004 * m.size]
    res = {}
    if not comps: return res
    pts = {i: np.column_stack(np.where(lab[::3, ::3] == i)) * 3 for i in comps}
    for code, (lx, ly) in labels.items():
        px, py = lx * scale - x0, ly * scale - y0
        best = min(comps, key=lambda i: np.min((pts[i][:, 1] - px) ** 2 + (pts[i][:, 0] - py) ** 2))
        x, y, w, h = st[best, :4]
        if w * h > 0.22 * m.size:
            q = pts[best][np.argmin((pts[best][:, 1] - px) ** 2 + (pts[best][:, 0] - py) ** 2)]
            R = int(0.16 * max(m.shape)); cy, cx = q
            x, y = max(0, cx - R), max(0, cy - R); w, h = min(m.shape[1] - x, 2 * R), min(m.shape[0] - y, 2 * R)
        pad = 10
        X0, Y0 = max(0, x - pad), max(0, y - pad); X1, Y1 = min(m.shape[1], x + w + pad), min(m.shape[0], y + h + pad)
        sub = img[y0 + Y0:y0 + Y1, x0 + X0:x0 + X1].copy()
        mk = (lab[Y0:Y1, X0:X1] == best)
        mk = cv2.dilate(mk.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)
        col = np.median(sub[mk], axis=0) if mk.any() else np.array([128, 128, 128])
        sub[~mk] = 255
        s = min(1.0, 520 / max(sub.shape[:2]))
        sub = cv2.resize(sub, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
        fn = f'{prefix}_{re.sub("[^A-Za-z0-9]+", "-", code)}.jpg'
        cv2.imwrite(f'{out}/foto/{fn}', sub, [cv2.IMWRITE_JPEG_QUALITY, 82])
        res[code] = {'foto': fn, 'tinta': tinta(col), 'pagina': page}
    return res

def tnome(n):
    n = n.lower()
    for k, t in [('nero', 'nero'), ('bianc', 'bianco'), ('avorio', 'avorio'), ('panna', 'avorio'), ('oro', 'oro'), ('argent', 'argento'),
                 ('noce', 'legno'), ('rovere', 'legno'), ('legno', 'legno'), ('ciliegio', 'legno'), ('wenge', 'legno'), ('teak', 'legno')]:
        if k in n: return t
    return ''

def num(s):
    try: return float(s.replace(',', '.'))
    except: return None

ART = {}
GN = {}
IDX = {}
if forn == 'incom':
    full = subprocess.run(['pdftotext', '-layout', pdf, '-'], capture_output=True, text=True).stdout
    for m in re.finditer(r'(\d{1,3})\s*-\s*Art\.+\s*([0-9A-Z][0-9A-Z\-]*)', full):
        IDX.setdefault(int(m.group(1)), m.group(2))
if forn == 'salvadori':
    full = subprocess.run(['pdftotext', '-layout', pdf, '-'], capture_output=True, text=True).stdout
    for m in re.finditer(r'/(\d{3,4})\s*-\s*([^/\n]+?)(?=\s{2,}|\s*/\d{3,4}\s*-|\n|$)', full):
        GN.setdefault(m.group(1), m.group(2).strip())

def incom(p):
    W, H, ws = words(p)
    img = render(p); sc = img.shape[1] / W
    band = H * 0.82
    low = [w for w in ws if w[1] > band and 'cornici' not in w[4].lower() and 'incom' not in w[4].lower()]
    ser = [w for w in low if re.fullmatch(r'\d{2,4}[A-Z]{0,3}', w[4]) and w[0] < W * 0.25 and (w[3] - w[1]) > 9]
    if not ser and p not in IDX: return
    serie = IDX.get(p) or ser[0][4]
    sx = ser[0][2] if ser else W * 0.12
    nums = [w for w in low if (not ser or w is not ser[0]) and num(w[4]) is not None and w[0] > sx and w[0] < W * 0.6]
    L = Hh = B = None
    if nums:
        top = min(nums, key=lambda w: w[1]); L = num(top[4]); rest = [w for w in nums if w is not top]
        if rest:
            Hh = num(min(rest, key=lambda w: w[0])[4])
            if len(rest) > 1: B = num(max(rest, key=lambda w: w[0])[4])
    lab = {}
    for w in mergeline([w for w in ws if w[1] < band and w[1] > H * 0.08]):
        t = w[4].replace(' ', '')
        ok = (re.fullmatch(r'[0-9A-Z]{1,5}(/[0-9A-Z]{1,4})?', t) and (re.search(r'\d', t) or '/' in t or t in ('NAT', 'METAL'))
              and not re.fullmatch(r'\d{4,}', t) and t.replace('-', '') != serie.replace('-', ''))
        if ok:
            lab[t] = (w[0], (w[1] + w[3]) / 2)   # estremo sinistro dell'etichetta: lì parte la lineetta
    lab.pop(serie, None)
    if not lab: return
    region = (0, int(H * 0.08 * sc), img.shape[1], int(band * sc))
    cr = crops(img, region, lab, sc, p, f'INC-{serie}')
    for v, info in cr.items():
        cod = f'{serie}-{v}'
        ART[cod] = {'cod': cod, 'codForn': ('I' + serie.replace('-', '') + v.replace('/', '')).upper(), 'forn': 'Incom', 'serie': serie, 'finitura': v,
                    'des': f'Cornice Incom {serie} finitura {v}', 'larg': L, 'alt': Hh, 'batt': B, **info}

def salvadori(p):
    W, H, ws = words(p)
    txt = subprocess.run(['pdftotext', '-layout', '-f', str(p), '-l', str(p), pdf, '-'], capture_output=True, text=True).stdout
    spec = {}
    for m in re.finditer(r'(\d{4})/\s*>\s*L([\d.,]+)\s*H([\d.,]+)\s*B([\d.,]+)', txt):
        spec[m.group(1)] = (num(m.group(2)), num(m.group(3)), num(m.group(4)))
    names = {}
    for m in re.finditer(r'/(\d{3,4})\s*-\s*([^/\n]+?)(?=\s{2,}|\s*/\d{3,4}\s*-|\n|$)', txt):
        names.setdefault(m.group(1), m.group(2).strip())
    lab = {}
    for w in ws:
        if re.fullmatch(r'\d{4}/\d{3,4}', w[4]):
            lab[w[4]] = ((w[0] + w[2]) / 2, (w[1] + w[3]) / 2)
    if not lab: return
    img = render(p); sc = img.shape[1] / W
    # la foto è la parte alta della pagina: fino al primo riquadro tecnico (testo 'L.. H.. B..')
    spec_y = [w[1] for w in ws if re.fullmatch(r'\d{4}/', w[4])]
    bottom = min(spec_y) - 12 if spec_y and min(spec_y) > H * 0.4 else H * 0.97
    region = (int(W * 0.04 * sc), int(H * 0.02 * sc), int(W * 0.97 * sc), int(bottom * sc))
    cr = crops(img, region, lab, sc, p, 'SAL')
    for cod, info in cr.items():
        s, v = cod.split('/')
        L, Hh, B = spec.get(s, (None, None, None))
        nm = names.get(v, '') or GN.get(v, '')
        info['tinta'] = tnome(nm) or info['tinta']
        ART[cod] = {'cod': cod, 'codForn': cod, 'forn': 'Salvadori', 'serie': s, 'finitura': v,
                    'des': f'Cornice Salvadori {s}' + (f' · {nm}' if nm else f' finitura {v}'), 'larg': L, 'alt': Hh, 'batt': B, **info}
    # varianti elencate nelle schede ma non fotografate su questa pagina: le aggiungo senza foto
    for s in spec:
        for v, nm in names.items():
            c = f'{s}/{v}'
            if c not in ART and re.search(rf'{s}/\s*>.*?(?:\n.*?){{0,8}}/{v}\s*-', txt):
                L, Hh, B = spec[s]
                ART[c] = {'cod': c, 'codForn': c, 'forn': 'Salvadori', 'serie': s, 'finitura': v, 'des': f'Cornice Salvadori {s} · {nm}',
                          'larg': L, 'alt': Hh, 'batt': B, 'foto': '', 'tinta': '', 'pagina': p}

N = npages()
a, b = (1, N) if not rng else map(int, rng.split('-'))
for p in range(a, b + 1):
    try:
        (incom if forn == 'incom' else salvadori)(p)
    except Exception as e:
        print('pagina', p, 'errore', e, file=sys.stderr)
    if p % 20 == 0: print(forn, p, '/', N, len(ART), flush=True)
dims = {}
for x in ART.values():
    if x.get('larg'): dims.setdefault(x['serie'], (x['larg'], x['alt'], x['batt']))
for x in ART.values():
    if not x.get('larg') and x['serie'] in dims: x['larg'], x['alt'], x['batt'] = dims[x['serie']]
json.dump(list(ART.values()), open(f'{out}/{forn}.json', 'w'), ensure_ascii=False, indent=0)
print('fatto', forn, len(ART), 'aste,', sum(1 for x in ART.values() if x['foto']), 'con foto')
