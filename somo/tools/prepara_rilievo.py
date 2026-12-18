"""Rilievo vero (terra e fondali) per le mappe del plastico.

Uso: python3 somo/tools/prepara_rilievo.py cartella_cache
Scarica le tile di elevazione "terrarium" (Mapzen/AWS Terrain Tiles, dati aperti: SRTM, GEBCO, ETOPO1 e altri),
le ricampiona sugli stessi riquadri lon/lat delle texture di prepara_mappe.py e scrive
somo/public/mappe/rilievo-<nome>.png:
  R = altezza della terra, radice di (h / altezza_max)
  G = profondità del mare, radice di (-h / profondita_max)
I fondi scala vanno in somo/src/data/mappe.json (chiave "rilievo" di ogni texture).
Dipendenze: numpy, scipy, pillow, curl.
"""
import json, math, pathlib, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter

cache = pathlib.Path(sys.argv[1]); cache.mkdir(parents=True, exist_ok=True)
root = pathlib.Path(__file__).resolve().parent.parent
mappe_json = root / "src" / "data" / "mappe.json"
info = json.load(open(mappe_json))
URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"

# nome: (zoom delle tile, larghezza in pixel, altezza max m, profondità max m, sfocatura in pixel)
STRATI = {
    "mondo": (4, 4096, 6000, 7000, 0.8),
    "italia": (7, 2048, 3000, 4000, 0.6),
    "sardegna": (10, 2048, 1800, 3000, 0.8),
    "yucatan": (9, 2048, 1500, 4000, 0.8),
    "dzilam": (12, 2048, 40, 40, 1.0),
}

def tile_xy(lon, lat, z):
    n = 2 ** z
    lat = max(min(lat, 85.0511), -85.0511)
    x = (lon + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return x, y

def scarica(z, x, y):
    f = cache / f"{z}_{x}_{y}.png"
    if not f.exists() or f.stat().st_size == 0:
        subprocess.run(["curl", "-sf", "--retry", "3", "--max-time", "60", "-o", str(f), URL.format(z=z, x=x, y=y)], check=True)
    return f

def mosaico(bb, z):
    lon0, lat0, lon1, lat1 = bb
    x0, y0 = tile_xy(lon0, lat1, z); x1, y1 = tile_xy(lon1, lat0, z)
    tx0, ty0 = int(x0), int(y0); tx1, ty1 = min(int(x1), 2 ** z - 1), min(int(y1), 2 ** z - 1)
    elenco = [(x, y) for y in range(ty0, ty1 + 1) for x in range(tx0, tx1 + 1)]
    with ThreadPoolExecutor(12) as ex:
        files = list(ex.map(lambda t: scarica(z, *t), elenco))
    W, H = (tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256
    el = np.zeros((H, W), np.float32)
    for (x, y), f in zip(elenco, files):
        a = np.asarray(Image.open(f).convert("RGB"), np.float32)
        el[(y - ty0) * 256:(y - ty0 + 1) * 256, (x - tx0) * 256:(x - tx0 + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    print(f"  {len(elenco)} tile z{z}")
    return el, tx0, ty0

for nome, (z, larghezza, hmax, pmax, sigma) in STRATI.items():
    t = info["texture"][nome]
    bb = t["riquadro"]
    altezza = round(larghezza * t["altezza"] / t["larghezza"])
    print(nome, larghezza, "x", altezza)
    el, tx0, ty0 = mosaico(bb, z)
    lon0, lat0, lon1, lat1 = bb
    lons = lon0 + (np.arange(larghezza) + 0.5) / larghezza * (lon1 - lon0)
    lats = lat1 - (np.arange(altezza) + 0.5) / altezza * (lat1 - lat0)
    LON, LAT = np.meshgrid(lons, lats)
    n = 2 ** z
    X = (LON + 180) / 360 * n
    Y = (1 - np.arcsinh(np.tan(np.radians(np.clip(LAT, -85.05, 85.05)))) / np.pi) / 2 * n
    px = (X - tx0) * 256 - 0.5; py = (Y - ty0) * 256 - 0.5
    h = map_coordinates(el, [py, px], order=1, mode="nearest")
    if sigma: h = gaussian_filter(h, sigma)
    r = np.sqrt(np.clip(h / hmax, 0, 1)) * 255
    g = np.sqrt(np.clip(-h / pmax, 0, 1)) * 255
    img = np.stack([r, g, np.zeros_like(r)], -1).round().astype(np.uint8)
    file = f"mappe/rilievo-{nome}.png"
    Image.fromarray(img).save(root / "public" / file, optimize=True)
    t["rilievo"] = {"file": file, "larghezza": larghezza, "altezza": altezza, "altezza_max": hmax, "profondita_max": pmax}
    print(f"  h min {h.min():.0f} max {h.max():.0f} → {file}")

json.dump(info, open(mappe_json, "w"), indent=1, ensure_ascii=False)

# ── Costa di Dzilam dai dati di elevazione (Natural Earth a questa scala è troppo grossolana).
# Riscrive mappe/dzilam.png: R = distanza firmata dalla costa, G = distanza dalla costa in km (fasce del capitolo 4).
from scipy.ndimage import distance_transform_edt, label, binary_opening, binary_closing
nome = "dzilam"; t = info["texture"][nome]; bb = t["riquadro"]
W, H, ss = t["larghezza"], t["altezza"], 3
el, tx0, ty0 = mosaico(bb, 12)
lon0, lat0, lon1, lat1 = bb
lons = lon0 + (np.arange(W * ss) + 0.5) / (W * ss) * (lon1 - lon0)
lats = lat1 - (np.arange(H * ss) + 0.5) / (H * ss) * (lat1 - lat0)
LON, LAT = np.meshgrid(lons, lats)
n = 2 ** 12
X = (LON + 180) / 360 * n
Y = (1 - np.arcsinh(np.tan(np.radians(LAT))) / np.pi) / 2 * n
h = map_coordinates(el, [(Y - ty0) * 256 - 0.5, (X - tx0) * 256 - 0.5], order=1, mode="nearest")
terra = gaussian_filter(h, 1.5) > 0.5
terra = binary_closing(binary_opening(terra, iterations=2), iterations=2)
# acqua: tengo il mare aperto e le lagune grandi; i buchi piccoli diventano terra
acqua, k = label(~terra)
dim = np.bincount(acqua.ravel())
for i in range(1, k + 1):
    if dim[i] < 4000: terra[acqua == i] = True
isole, k = label(terra)
dim = np.bincount(isole.ravel())
for i in range(1, k + 1):
    if dim[i] < 300: terra[isole == i] = False
s = (distance_transform_edt(terra) - distance_transform_edt(~terra)).astype(np.float32)
off = ss // 2
RANGE = info["range_texel"]
r = np.clip(0.5 + s[off::ss, off::ss][:H, :W] / ss / (2 * RANGE), 0, 1)
lat_c = math.radians((lat0 + lat1) / 2)
km = ((lat1 - lat0) * 110.57 / (H * ss), (lon1 - lon0) * 111.32 * math.cos(lat_c) / (W * ss))
dkm = distance_transform_edt(terra, sampling=km)[off::ss, off::ss][:H, :W]
gch = np.sqrt(np.clip(dkm / info["distanza_max_km"], 0, 1))
Image.fromarray(np.dstack([np.round(r * 255), np.round(gch * 255), np.zeros_like(r)]).astype(np.uint8), "RGB").save(root / "public" / t["file"], optimize=True)
# costa a nord di SOMO (per controllo)
col = int((-88.893 - lon0) / (lon1 - lon0) * W * ss)
riga = np.argmax(~terra[:, col][::-1][:int((21.372 - lat0) / (lat1 - lat0) * H * ss)][::-1]) if False else None
lat_costa = [lats[j] for j in range(H * ss - 1, 0, -1) if lats[j] > 21.372 and not terra[j, col]]
print("dzilam: costa da elevazione; costa a nord di SOMO a lat", round(min(lat_costa), 4) if lat_costa else "?")
json.dump(info, open(mappe_json, "w"), indent=1, ensure_ascii=False)
