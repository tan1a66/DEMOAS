"""Maquette del sito dalla pianta vettoriale (public/img/pianta-base.svg).

Uso: python3 somo/tools/prepara_maquette.py
Riconosce nel disegno strade, cordoli, giardini, laghi, parcheggi, piazze, gazebo e il club;
scrive public/mappe/sito-base.png (il "terreno" dipinto del plastico) e src/data/maquette.json
(alberi, gazebo, sagoma del club, punti utili). Dipendenze: numpy, scipy, pillow, shapely, scikit-image.
I laghi sono indicati a mano (SEMI_ACQUA): nel disegno sono forme chiuse come i giardini.
"""
import json, math, pathlib, re
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import label, distance_transform_edt, binary_closing, binary_erosion, binary_dilation
from shapely.geometry import Polygon, Point
from skimage import measure

root = pathlib.Path(__file__).resolve().parent.parent
FORME = json.load(open(root / "data" / "lotti-forme.json"))
x0, z0, x1, z1 = FORME["pianta_base_svg"]["riquadro"]
S = 4  # pixel per metro
W, H = round((x1 - x0) * S), round((z1 - z0) * S)
px = lambda x, z: ((x - x0) * S, (z - z0) * S)

# Punti (metri della pianta: x verso est, z verso sud) dentro i laghi.
SEMI_ACQUA = [(-61.7, 34.4), (-143.0, -43.1), (110.0, -10.0), (280.0, 10.0)]
SEME_CLUB = (-36.7, -28.1)

svg = open(root / "public" / "img" / "pianta-base.svg").read()
tratti = []  # (stile, [polilinee])
for i, m in enumerate(re.finditer(r'<path[^>]*stroke="([^"]+)" stroke-width="([\d.]+)"[^>]*d="([^"]+)"', svg)):
    linee, cur = [], []
    for cmd, xs, zs in re.findall(r"([ML])\s*(-?[\d.]+)\s+(-?[\d.]+)", m.group(3)):
        if cmd == "M" and cur:
            linee.append(cur); cur = []
        cur.append((float(xs), float(zs)))
    if cur: linee.append(cur)
    tratti.append((m.group(1), float(m.group(2)), linee))

def disegna(filtro, larg):
    im = Image.new("L", (W, H), 0); d = ImageDraw.Draw(im)
    for colore, sw, linee in tratti:
        if not filtro(colore, sw): continue
        for l in linee:
            d.line([px(*p) for p in l], fill=255, width=max(1, round(larg or sw * S)), joint="curve")
    return np.asarray(im) > 0

linee = disegna(lambda c, sw: c == "#6f6656" and sw >= 0.6, 3)
tratteggio = disegna(lambda c, sw: not (c == "#6f6656" and sw >= 0.6), 2)

def poligono(punti):
    im = Image.new("L", (W, H), 0); ImageDraw.Draw(im).polygon([px(*p) for p in punti], fill=255)
    return np.asarray(im) > 0

dentro = poligono(FORME["perimetro"])
lotti = np.zeros((H, W), bool)
for poli in FORME["lotti"].values(): lotti |= poligono(poli)
parcheggio = binary_closing(tratteggio, iterations=10) & dentro

reg, n = label(~linee & dentro)
area = np.bincount(reg.ravel(), minlength=n + 1).astype(float)
area[0] = 0
spessore = np.zeros(n + 1)
dt = distance_transform_edt(~linee)
np.maximum.at(spessore, reg.ravel(), dt.ravel())
quota_lotto = np.bincount(reg.ravel(), weights=lotti.ravel(), minlength=n + 1) / np.maximum(area, 1)
quota_parch = np.bincount(reg.ravel(), weights=parcheggio.ravel(), minlength=n + 1) / np.maximum(area, 1)

TIPI = ["fuori", "strada", "cordolo", "lotto", "giardino", "acqua", "parcheggio", "piazza", "gazebo", "club"]
T = {t: i for i, t in enumerate(TIPI)}
tipo = np.full(n + 1, T["giardino"])
tipo[0] = T["fuori"]
strada = int(np.argmax(area))
seme = lambda x, z: reg[int((z - z0) * S), int((x - x0) * S)]
gazebo, piazze = [], []
props = {p.label: p for p in measure.regionprops(reg)}
for k in range(1, n + 1):
    a_m2 = area[k] / S ** 2
    if k == strada: tipo[k] = T["strada"]
    elif spessore[k] / S < 1.6: tipo[k] = T["cordolo"]
    elif quota_lotto[k] > 0.5: tipo[k] = T["lotto"]
    elif quota_parch[k] > 0.5 or a_m2 < 6: tipo[k] = T["parcheggio"]
    else:
        p = props[k]
        circ = 4 * math.pi * p.area / max(p.perimeter, 1) ** 2
        cz, cx = p.centroid
        if circ > 0.8 and 12 < a_m2 < 90:
            tipo[k] = T["gazebo"]; gazebo.append([round(cx / S + x0, 1), round(cz / S + z0, 1), round(math.sqrt(a_m2 / math.pi), 1)])
        elif circ > 0.8 and a_m2 >= 90:
            tipo[k] = T["piazza"]
for x, z in SEMI_ACQUA: tipo[seme(x, z)] = T["acqua"]
k_club = seme(*SEME_CLUB); tipo[k_club] = T["club"]

classe = tipo[reg]
# le linee prendono la classe della regione più vicina
_, (iz, ix) = distance_transform_edt(linee & dentro, return_indices=True)
classe = np.where(linee & dentro, classe[iz, ix], classe)
classe[~dentro] = T["fuori"]

COLORI = {
    "fuori": (0, 0, 0, 0), "strada": (214, 202, 180, 255), "cordolo": (240, 233, 219, 255),
    "lotto": (226, 214, 192, 255), "giardino": (201, 182, 146, 255), "acqua": (79, 135, 127, 255),
    "parcheggio": (205, 193, 171, 255), "piazza": (240, 233, 219, 255), "gazebo": (201, 182, 146, 255),
    "club": (240, 233, 219, 255),
}
rgba = np.zeros((H, W, 4), np.uint8)
for t, c in COLORI.items(): rgba[classe == T[t]] = c
# bordo interno dei laghi più scuro: l'acqua sta sotto il piano, come un incavo del plastico
acqua = classe == T["acqua"]
bordo = acqua & ~binary_erosion(acqua, iterations=6)
rgba[bordo] = (58, 108, 103, 255)
Image.fromarray(rgba, "RGBA").save(root / "public" / "mappe" / "sito-base.png", optimize=True)

# Sagoma del club (per l'estrusione).
mclub = binary_dilation(reg == k_club, iterations=2)
cont = max(measure.find_contours(mclub.astype(float), 0.5), key=len)
club = Polygon([(c / S + x0, r / S + z0) for r, c in cont]).simplify(0.8)

# Alberi: giardini e una fascia di giungla attorno al sito (campionamento a dischi di Poisson su griglia).
rng = np.random.default_rng(7)
def poisson(maschera, passo, prob=None):
    out = []
    g = passo / math.sqrt(2)
    for zz in np.arange(z0 - 260, z1 + 260, g):
        for xx in np.arange(x0 - 260, x1 + 260, g):
            x = xx + rng.uniform(0, g); z = zz + rng.uniform(0, g)
            if not maschera(x, z): continue
            if prob and rng.random() > prob(x, z): continue
            out.append((x, z))
    return out
giardino = binary_erosion(np.isin(classe, [T["giardino"]]), iterations=8)
def in_giardino(x, z):
    i, j = int((z - z0) * S), int((x - x0) * S)
    return 0 <= i < H and 0 <= j < W and giardino[i, j]
perim = Polygon(FORME["perimetro"])
def in_giungla(x, z):
    p = Point(x, z)
    return not perim.contains(p) and perim.exterior.distance(p) > 6 and perim.distance(p) < 200
# Giungla: piena fino a 80 m dal perimetro, poi si dirada; sfere più grandi che si toccano (chioma continua).
prob_giungla = lambda x, z: min(1.0, max(0.0, 1 - (perim.distance(Point(x, z)) - 80) / 120)) ** 0.7
alberi = [[round(x, 1), round(z, 1), round(float(rng.uniform(2.2, 3.6)), 1)] for x, z in poisson(in_giardino, 5.5)]
alberi += [[round(x, 1), round(z, 1), round(float(rng.uniform(4.2, 5.6)), 1)] for x, z in poisson(in_giungla, 9.0, prob_giungla)]
# versione fotorealistica: chiome più larghe e meno numerose (giungla vista dall'alto)
alberi_foto = [[round(x, 1), round(z, 1), round(float(rng.uniform(5.5, 8.0)), 1)] for x, z in poisson(in_giungla, 12.5, prob_giungla)]

# ── Terreno fotorealistico del sito: ghiaia chiara, prato, sottobosco tropicale, pietra; acqua a parte.
F = 3  # pixel per metro
WF, HF = round((x1 - x0) * F), round((z1 - z0) * F)
cl = np.asarray(Image.fromarray(classe.astype(np.uint8)).resize((WF, HF), Image.NEAREST))
def rumore(scala, seme):
    r = np.random.default_rng(seme)
    g = r.random((HF // scala + 2, WF // scala + 2)).astype(np.float32)
    return np.asarray(Image.fromarray(g).resize((WF + scala, HF + scala), Image.BICUBIC))[:HF, :WF]
nz = 0.5 * rumore(2, 1) + 0.3 * rumore(8, 2) + 0.2 * rumore(40, 3) - 0.5
FOTO = {"fuori": (62, 74, 42), "strada": (214, 202, 172), "cordolo": (229, 221, 200), "lotto": (118, 136, 74),
        "giardino": (74, 94, 50), "acqua": (44, 92, 86), "parcheggio": (200, 188, 158), "piazza": (196, 181, 148),
        "gazebo": (206, 193, 162), "club": (196, 181, 148)}
VAR = {"fuori": 30, "strada": 26, "cordolo": 14, "lotto": 40, "giardino": 36, "acqua": 10, "parcheggio": 22,
       "piazza": 22, "gazebo": 16, "club": 22}
rgb = np.zeros((HF, WF, 3), np.float32)
for t, c in FOTO.items():
    m = cl == T[t]
    for k in range(3): rgb[..., k][m] = c[k] + nz[m] * VAR[t] * (1.15 if k == 1 and t in ("lotto", "giardino") else 1)
# bordo dei giardini più scuro (ombra del sottobosco) e solchi chiari sulle strade
from scipy.ndimage import gaussian_filter
giard = gaussian_filter((cl == T["giardino"]).astype(np.float32), 3 * F)
rgb *= (1 - 0.18 * np.clip(giard - (cl == T["giardino"]), 0, 1))[..., None]
Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save(root / "public" / "mappe" / "sito-foto.jpg", quality=84, optimize=True)
# maschere: R = acqua dei laghi, G = alfa (dentro il perimetro pieno, fuori sfuma in 60 m sul satellite (lì c'è la giungla in 3D)
dentroF = np.asarray(Image.fromarray(dentro).resize((WF, HF), Image.NEAREST))
dist = distance_transform_edt(~dentroF) / F
alfa = np.clip(1 - dist / 60, 0, 1) ** 1.5
acquaF = (cl == T["acqua"]).astype(np.float32)
Image.fromarray(np.stack([(gaussian_filter(acquaF, 0.8) * 255).astype(np.uint8), (alfa * 255).astype(np.uint8),
                          np.zeros_like(cl), np.full_like(cl, 255)], -1), "RGBA").save(root / "public" / "mappe" / "sito-maschere.png", optimize=True)

# Palme: lungo i cordoli delle strade, attorno ai laghi e qualcuna nei giardini.
cordolo = cl == T["cordolo"]
riva = binary_dilation(cl == T["acqua"], iterations=4 * F) & ~(cl == T["acqua"]) & ~(cl == T["strada"])
def in_maschera(mask):
    def f(x, z):
        i, j = int((z - z0) * F), int((x - x0) * F)
        return 0 <= i < HF and 0 <= j < WF and mask[i, j]
    return f
palme = [(x, z) for x, z in poisson(in_maschera(binary_dilation(cordolo, iterations=2)), 11.0)]
palme += [(x, z) for x, z in poisson(in_maschera(riva), 7.0)]
palme += [(x, z) for x, z in poisson(in_giardino, 16.0)]
palme = [[round(x, 1), round(z, 1), round(float(rng.uniform(7, 12)), 1), round(float(rng.uniform(0, 6.28)), 2)] for x, z in palme]

uscita = {
    "_nota": "Generato da tools/prepara_maquette.py. Metri della pianta: x verso est, z verso sud.",
    "base": {"file": "mappe/sito-base.png", "riquadro": [x0, z0, x1, z1]},
    "club": [[round(x, 1), round(z, 1)] for x, z in club.exterior.coords[:-1]],
    "gazebo": gazebo,
    "alberi": alberi,
    "foto": {"file": "mappe/sito-foto.jpg", "maschere": "mappe/sito-maschere.png"},
    "alberi_foto": alberi_foto,
    "palme": palme,
}
json.dump(uscita, open(root / "src" / "data" / "maquette.json", "w"), separators=(",", ":"))
conta = {t: int((tipo == T[t]).sum()) for t in TIPI}
print("palme", len(palme), "alberi_foto", len(alberi_foto)); print("regioni", n, conta, "gazebo", len(gazebo), "alberi", len(alberi), "club vertici", len(uscita["club"]))
