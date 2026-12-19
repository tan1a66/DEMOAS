"""Immagini per il globo: il mondo intero e gli strati intermedi tra il globo e le tappe.
Stessa fonte delle tappe: Sentinel-2 cloudless 2016 di EOX (CC BY 4.0, uso commerciale consentito citando
"Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 & 2017)").
Nuvole: mappa delle nuvole 8k di Solar System Scope (CC BY 4.0, "Solar System Scope"), ridotta e in scala di grigi.

Uso: python3 -I somo/tools/scarica_globo.py [cartella_cache]
Scrive public/globo/<strato>.jpg, <strato>-acqua.png (maschera dell'acqua dai colori), nuvole.jpg e src/data/globo.json.
Ogni strato è su una griglia lon/lat regolare (il mondo: equirettangolare 2:1). Dipendenze: numpy, scipy, pillow, curl.
"""
import json, math, pathlib, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter, binary_opening, binary_closing

root = pathlib.Path(__file__).resolve().parent.parent
cache = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else root / ".cache-satellite")
URL = "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg"
NUVOLE = "https://www.solarsystemscope.com/textures/download/8k_earth_clouds.jpg"
LAT_MAX = 85.0511

# riquadro [lon0, lat0, lon1, lat1], livello delle tessere, larghezza finale (px), altezza (None = proporzioni vere)
STRATI = {
    "mondo": ([-180, -90, 180, 90], 4, 4096, 2048),
    "europa": ([-12, 29, 40, 58], 7, 4096, None),
    "messico": ([-100, 12, -74, 31], 8, 3584, None),
    "dzilam": ([-89.75, 20.85, -87.95, 21.85], 11, 2560, None),
}

def ty(lat, z):
    lat = max(-LAT_MAX, min(LAT_MAX, lat))
    return (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * 2 ** z

def scarica(z, x, y):
    f = cache / f"{z}/{y}/{x}.jpg"
    if f.exists() and f.stat().st_size > 0: return f
    f.parent.mkdir(parents=True, exist_ok=True)
    for _ in range(4):
        r = subprocess.run(["curl", "-sf", "--max-time", "40", "-o", str(f), URL.format(z=z, x=x, y=y)])
        if r.returncode == 0 and f.stat().st_size > 0: return f
    raise RuntimeError(f"tessera {z}/{y}/{x} non scaricata")

out_dir = root / "public" / "globo"
out_dir.mkdir(parents=True, exist_ok=True)
info = {"_nota": "Generato da tools/scarica_globo.py. Sentinel-2 cloudless 2016 (EOX, CC BY 4.0); nuvole Solar System Scope (CC BY 4.0).",
        "strati": {}}
for nome, ((lon0, lat0, lon1, lat1), z, larg, alt) in STRATI.items():
    n = 2 ** z
    tx0, tx1 = int((lon0 + 180) / 360 * n), min(n - 1, int((lon1 + 180) / 360 * n - 1e-9))
    ty0, ty1 = int(ty(lat1, z)), min(n - 1, int(ty(lat0, z) - 1e-9))
    lista = [(z, x, y) for y in range(ty0, ty1 + 1) for x in range(tx0, tx1 + 1)]
    with ThreadPoolExecutor(8) as ex: list(ex.map(lambda a: scarica(*a), lista))
    mos = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256, 3), np.uint8)
    for (_, x, y) in lista:
        mos[(y - ty0) * 256:(y - ty0 + 1) * 256, (x - tx0) * 256:(x - tx0 + 1) * 256] = np.asarray(Image.open(cache / f"{z}/{y}/{x}.jpg").convert("RGB"))
    if alt is None:
        kmx = (lon1 - lon0) * 111.32 * math.cos(math.radians((lat0 + lat1) / 2)); kmz = (lat1 - lat0) * 110.54
        alt = round(larg * kmz / kmx)
    # centri dei pixel su una griglia lon/lat regolare
    lon = lon0 + (np.arange(larg) + 0.5) / larg * (lon1 - lon0)
    lat = lat1 - (np.arange(alt) + 0.5) / alt * (lat1 - lat0)
    LON, LAT = np.meshgrid(lon, np.clip(lat, -LAT_MAX, LAT_MAX))
    px = ((LON + 180) / 360 * n - tx0) * 256 - 0.5
    py = ((1 - np.arcsinh(np.tan(np.radians(LAT))) / math.pi) / 2 * n - ty0) * 256 - 0.5
    # ridurre con un filtro (il mosaico può avere più pixel dell'immagine finale)
    passo = max(1.0, (tx1 - tx0 + 1) * 256 / larg)
    sorgente = mos.astype(np.float32)
    if passo > 1.3: sorgente = np.stack([gaussian_filter(sorgente[..., c], passo * 0.45) for c in range(3)], -1)
    img = np.stack([map_coordinates(sorgente[..., c], [py, px], order=1, mode="nearest") for c in range(3)], -1)
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(out_dir / f"{nome}.jpg", quality=84, optimize=True, progressive=True)
    R, G, B = (img[..., c] / 255 for c in range(3))
    acqua = (B > R + 0.03) & (B > G * 0.82) & ~((G > B) & (G > R * 1.15) & (R + G + B < 0.9))
    acqua = binary_closing(binary_opening(acqua, iterations=1), iterations=2)
    m = gaussian_filter(acqua.astype(np.float32), 1.0)
    Image.fromarray((m * 255).astype(np.uint8), "L").save(out_dir / f"{nome}-acqua.png", optimize=True)
    info["strati"][nome] = {"file": f"globo/{nome}.jpg", "acqua": f"globo/{nome}-acqua.png",
                            "riquadro": [lon0, lat0, lon1, lat1], "larghezza": larg, "altezza": alt}
    print(nome, "tessere", len(lista), "immagine", larg, "x", alt, "acqua", round(float(acqua.mean()), 3),
          "kB", (out_dir / f"{nome}.jpg").stat().st_size // 1024)

# nuvole: 8192x4096 → 4096x2048, luminanza (la mappa è bianca sul nero)
f = cache / "nuvole-8k.jpg"
if not f.exists():
    subprocess.run(["curl", "-sf", "--max-time", "120", "-o", str(f), NUVOLE], check=True)
nv = Image.open(f).convert("L").resize((4096, 2048), Image.LANCZOS)
nv.save(out_dir / "nuvole.jpg", quality=86, optimize=True, progressive=True)
info["nuvole"] = {"file": "globo/nuvole.jpg", "larghezza": 4096, "altezza": 2048,
                  "credito": "Nuvole: Solar System Scope (CC BY 4.0)"}
print("nuvole kB", (out_dir / "nuvole.jpg").stat().st_size // 1024, "media", round(float(np.asarray(nv).mean()), 1))
json.dump(info, open(root / "src" / "data" / "globo.json", "w"), indent=1)
