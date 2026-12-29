"""Erfundene Beschriftungen erzeugen (Trainingsdaten der Schrifterkennung für Pläne). Nur ausgedachte Texte, keine echten Pläne."""
import io, random, subprocess, sys
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter
H, W = 24, 144
SCHWACH = .6   # Anteil kontrastarmer Beschriftungen
ZEICHEN = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ/.-:~"   # ~ = sonstiges Zeichen; Leerzeichen werden nicht gelesen. Klasse 0 = leer (CTC)
IDX = {c: i + 1 for i, c in enumerate(ZEICHEN)}
MAXL = 16
def fonts():
    L = subprocess.run(["fc-list", ":", "file", "family", "style"], capture_output=True, text=True).stdout.splitlines()
    gut, sel = ("Liberation Sans", "DejaVu Sans", "Inter", "Carlito", "FreeSans", "JetBrains Mono", "Liberation Mono", "DejaVu Sans Mono", "Loma", "FreeMono", "Liberation Serif"), []
    for z in L:
        f, _, rest = z.partition(": ")
        fam = rest.split(":")[0]
        if any(fam.split(",")[0].strip() == g for g in gut) and f.endswith((".ttf", ".otf")): sel.append((f, fam))
    return sorted(set(sel))
FONTS = None; ZW = {}
def font(r, gr):
    global FONTS
    if FONTS is None:
        FONTS = fonts()
        FONTS = [f for f, fam in FONTS for _ in range(6 if "Liberation Sans" in fam or "FreeSans" in fam else 2 if "DejaVu Sans" == fam else 1)]
    f = r.choice(FONTS)
    if (f, gr) not in ZW: ZW[(f, gr)] = ImageFont.truetype(f, gr)
    return ZW[(f, gr)]
def gerade(r, gr):
    font(r, gr); L = [f for f in dict.fromkeys(FONTS) if any(f.endswith(e) for e in ('LiberationSans-Regular.ttf', 'LiberationSans-Regular.ttf', 'LiberationSans-Bold.ttf', 'FreeSans.ttf', 'FreeSans.otf', 'DejaVuSans.ttf', 'Carlito-Regular.ttf'))]
    f = r.choice(L[:1] * 0 + L); ZW.setdefault((f, gr), ImageFont.truetype(f, gr)); return ZW[(f, gr)]
TYPEN = ["RAS","ORM","O/T","ION","TDM","TMM","DKM","LRM","LWM","FM","RMO","OT","MM","SIG","BMZ","FAT","FBF","FSD","FSE","FES","SAA","ZD","ZB","AB","A","B","MG","WC","EG","OG","KG"]
WORT = ["Flur","Lager","Büro","Umkleide","Halle","Technik","Raum","Treppe","Küche","Duschen","WC","Aufzug","Sichtbeton","Fliesen","Legende","Neubau","Bestand","Hinweis","Wand","Decke","Tür"]
def zahl(r, a, b, null):
    n = r.randint(a, b); s = str(n)
    if r.random() < .3: s = "".join(r.choice("5689") if c in "5689" or r.random() < .3 else c for c in s)   # leicht zu verwechselnde Ziffern öfter
    return s.zfill(null) if null else s
def text(r):
    p = r.random(); sp = lambda q=0.3: " " * (r.random() < q)
    if p < .32:
        t = r.choice("///////--.–") ; null = r.choice([0, 0, 2, 2, 3])
        a, b = zahl(r, 1, r.choice([9, 99, 99, 999, 2500]), null), zahl(r, 1, r.choice([9, 32, 99]), null)
        l = sp(.25); s = a + l + t + (l if r.random() < .8 else sp()) + b
        q = r.random()
        if q < .06: s = r.choice(["MG ", "Mg.", "MG"]) + s
        elif q < .14: s = r.choice(TYPEN[:14]) + " " + s
        elif q < .18: s = s + " " + r.choice(TYPEN[:14])
        return s
    if p < .74:
        v = r.choice(["K ", "K ", "K ", "K", "L", "L ", "LK ", "LS ", "LK", "LS", "", "", "", "Z", "LSP "])
        z = zahl(r, 1, r.choice([9, 20, 99]), r.choice([0, 0, 0, 2]))
        k = r.choice("AABB")
        return v + z + sp(.12) + k + sp(.5) + r.choice("/////-.") + sp(.15) + zahl(r, 1, r.choice([9, 20, 40, 99]), r.choice([0, 0, 0, 2]))
    if p < .79: return r.choice(TYPEN)
    if p < .84: return zahl(r, 1, 9999, 0)
    if p < .90: return "".join(r.choice("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ/.-") for _ in range(r.randint(2, 9)))
    if p < .93: return r.choice(["%d,%02d" % (r.randint(0, 30), r.randint(0, 99)), "%d.%02d" % (r.randint(0, 9), r.randint(0, 99)), "±0,00", "+%d,%02d" % (r.randint(1, 9), r.randint(0, 99)), "%d:%d" % (r.randint(1, 9), r.choice([50, 100, 200])), "%02d.%02d.%02d" % (r.randint(1, 28), r.randint(1, 12), r.randint(20, 27)), "%d m²" % r.randint(2, 99)])
    if p < .97: return r.choice(WORT)
    return ""
def ziel(s):
    o = []
    for c in s:
        if c == " ": continue
        if c == "–": c = "-"
        o.append(IDX.get(c, IDX["~"]))
    return o[:MAXL]
def bild(r, s):
    gr = 56; dunkel = r.random() < .8
    grund = r.randint(90, 255) if dunkel else r.randint(20, 150)
    foto = r.random() < .35   # abfotografierter oder gescannter Plan: gerade Druckschrift, wenig Kontrast, weiches Rauschen
    schwach = foto or r.random() < SCHWACH; kon = r.randint(9, 34) if schwach else r.choice([r.randint(28, 70), r.randint(60, 200)])
    if schwach: grund = r.randint(45, 170)
    schrift = max(0, grund - kon) if dunkel else min(255, grund + kon)
    draw_cv = not foto and r.random() < .16
    rand_x, rand_o, rand_u = r.randint(2, 46), r.randint(1, 26), r.randint(1, 26)
    if draw_cv:
        ff = r.choice([cv2.FONT_HERSHEY_SIMPLEX, cv2.FONT_HERSHEY_SIMPLEX, cv2.FONT_HERSHEY_PLAIN, cv2.FONT_HERSHEY_DUPLEX]); dicke = r.randint(1, 5)
        sc = 1.9 if ff != cv2.FONT_HERSHEY_PLAIN else 3.6
        s2 = s.replace("–", "-"); s2 = "".join(c if ord(c) < 127 else "?" for c in s2)
        (tw, th), _ = cv2.getTextSize(s2 or "0", ff, sc, dicke); tw = max(tw, 40)
        a = np.full((th + rand_o + rand_u, tw + 2 * rand_x), 0, np.uint8)
        if s: cv2.putText(a, s2, (rand_x, rand_o + th), ff, sc, 255, dicke, cv2.LINE_AA)
        M = Image.fromarray(a)
    else:
        f = font(r, gr) if not foto else gerade(r, gr); b = f.getbbox(s or "0"); sper = r.choice([0, 0, 0, 1, 3])
        tw = (b[2] - b[0]) + sper * len(s); capo = f.getbbox("0A")[1]; capu = f.getbbox("0A")[3]; th = capu - capo
        M = Image.new("L", (max(30, tw) + 2 * rand_x, th + rand_o + rand_u), 0); d = ImageDraw.Draw(M)
        if sper:
            x = rand_x
            for c in s: d.text((x, rand_o - capo), c, font=f, fill=255); x += f.getlength(c) + sper
        else: d.text((rand_x - b[0], rand_o - capo), s, font=f, fill=255)
    dehn = r.uniform(.8, 1.15); M = M.resize((max(8, int(M.width * dehn)), M.height))
    m = np.asarray(M, np.float32) / 255
    a = grund + (schrift - grund) * m
    h, w = a.shape
    d_i = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(d_i)
    if r.random() < .5:   # Rahmen des Schilds und Umgebung
        t = r.randint(1, 6); far = r.randint(0, 110) if r.random() < .8 else r.randint(0, 255)
        o = [r.randint(-6, 7) for _ in range(4)]
        for k in range(t): d.rectangle((o[0] - k, o[1] - k, w - 1 - o[2] + k, h - 1 - o[3] + k), outline=far)
        if r.random() < .6:
            aussen = r.randint(170, 255)
            if o[0] - t > 0: d.rectangle((0, 0, o[0] - t, h), fill=aussen)
            if o[1] - t > 0: d.rectangle((0, 0, w, o[1] - t), fill=aussen)
            if o[2] - t > 0: d.rectangle((w - o[2] + t, 0, w, h), fill=aussen)
            if o[3] - t > 0: d.rectangle((0, h - o[3] + t, w, h), fill=aussen)
    if r.random() < .22:   # Linien der Zeichnung darüber
        for _ in range(r.randint(1, 3 if s else 9)):
            q = (r.randint(0, w), r.randint(0, h)); e = r.choice([(q[0], r.randint(0, h)), (r.randint(0, w), q[1]), (r.randint(0, w), r.randint(0, h))])
            if e[1] == q[1]: q = (0, r.choice([r.randint(0, max(1, rand_o)), h - r.randint(0, max(1, rand_u))])); e = (w, q[1])   # waagrecht nur am Rand
            d.line((q, e), fill=int(np.clip(grund - r.randint(20, 120), 0, 255)), width=r.randint(1, 4))
    i = d_i
    if r.random() < .7: i = i.rotate(r.uniform(-2.6, 2.6), Image.BILINEAR, fillcolor=grund)
    # Auflösung des Plans: Höhe der Schrift 6 bis 34 Bildpunkte
    he = r.choice([r.uniform(6.5, 12), r.uniform(9, 20), r.uniform(12, 34)]) ; f = he / 40
    if foto: he = r.uniform(8, 16); f = he / 40
    if foto: i = i.filter(ImageFilter.GaussianBlur(r.uniform(.45, .95) / f))
    elif r.random() < .7: i = i.filter(ImageFilter.GaussianBlur(r.uniform(0, 1.05) / f * (.5 if he < 9 else .75)))
    i = i.resize((max(6, round(i.width * f)), max(5, round(i.height * f))), r.choice([Image.BOX, Image.BILINEAR, Image.LANCZOS]))
    a = np.asarray(i, np.float32)
    if foto: n = cv2.GaussianBlur(np.random.normal(0, 1, a.shape), (0, 0), r.uniform(.6, 1.3)); a = a + n / max(1e-3, n.std()) * kon * r.uniform(.08, .42)
    elif r.random() < (.85 if schwach else .6):
        n = np.random.normal(0, r.uniform(1, max(1.5, min(14, kon * (.55 if schwach else .22)))), a.shape); a = a + (cv2.GaussianBlur(n, (0, 0), r.uniform(.5, 1.5)) * r.uniform(1.4, 2.8) if r.random() < .5 else n)   # Rauschen eines Fotos ist weich
    if r.random() < .3: a = a + np.linspace(0, r.uniform(-30, 30), a.shape[1])[None, :]
    a = np.clip(a, 0, 255).astype(np.uint8)
    if r.random() < .5:
        ok, b = cv2.imencode(".jpg", a, [cv2.IMWRITE_JPEG_QUALITY, r.randint(35, 95)]); a = cv2.imdecode(b, 0)
    return a
def normal(a):
    """wie im Programm (planlesen.js › eingabe): auf 24 Zeilen, höchstens 144 Spalten, Mittel 0, Streuung 1"""
    h, w = a.shape; nw = max(4, min(W, round(w * H / h)))
    b = cv2.resize(a, (nw, H), interpolation=cv2.INTER_AREA if h > H else cv2.INTER_LINEAR).astype(np.float32)
    b = (b - b.mean()) / max(2.0, b.std()); o = np.zeros((H, W), np.float32); o[:, :nw] = np.clip(b, -4, 4); return o
def einer(seed):
    r = random.Random(seed); np.random.seed(seed % (2 ** 32)); s = text(r)
    return s, bild(r, s)
def block(a):
    von, n = a; X = np.zeros((n, H, W), np.int8); Y = np.zeros((n, MAXL), np.int8)
    for i in range(n):
        s, b = einer(von + i); X[i] = np.round(normal(b) * 31); z = ziel(s); Y[i, :len(z)] = z
    return X, Y
if __name__ == "__main__":
    from multiprocessing import Pool
    n, von, aus = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
    with Pool(4) as p: R = p.map(block, [(von + i * 1000, 1000) for i in range(n // 1000)])
    np.savez(aus, X=np.concatenate([r[0] for r in R]), Y=np.concatenate([r[1] for r in R]))
