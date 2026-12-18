"""Immagini satellitari delle tappe: Sentinel-2 cloudless 2016 di EOX (licenza CC BY 4.0, uso commerciale
consentito citando la fonte: "Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH
(Contains modified Copernicus Sentinel data 2016 & 2017)").

Uso: python3 somo/tools/scarica_satellite.py [cartella_cache]
Scarica le tessere (Web Mercator), le unisce e le riproietta sul riquadro lon/lat di ogni tappa
(griglia regolare in gradi, come i rilievi). Scrive public/satellite/<tappa>.jpg e <tappa>-acqua.png
(maschera dell'acqua ricavata dai colori) e src/data/satellite.json. Le tessere restano nella cache:
serve la rete solo la prima volta. Dipendenze: numpy, scipy, pillow, curl.
"""
import json, math, pathlib, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter, binary_opening, binary_closing

root = pathlib.Path(__file__).resolve().parent.parent
cache = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else root / ".cache-satellite")
URL = "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg"

# riquadro [lon0, lat0, lon1, lat1], livello delle tessere, larghezza dell'immagine finale (px)
TAPPE = {
    "italia": ([6.2, 36.4, 18.8, 47.2], 9, 3072),
    "yucatan": ([-92.4, 18.3, -86.2, 23.2], 10, 3072),
    "somo": ([-88.985, 21.318, -88.80, 21.446], 14, 2560),
}

def tessera(lon, lat, z):
    n = 2 ** z
    x = (lon + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return x, y

def scarica(z, x, y):
    f = cache / f"{z}/{y}/{x}.jpg"
    if f.exists() and f.stat().st_size > 0: return f
    f.parent.mkdir(parents=True, exist_ok=True)
    for _ in range(4):
        r = subprocess.run(["curl", "-sf", "--max-time", "30", "-o", str(f), URL.format(z=z, x=x, y=y)])
        if r.returncode == 0 and f.stat().st_size > 0: return f
    raise RuntimeError(f"tessera {z}/{y}/{x} non scaricata")

info = {"_nota": "Generato da tools/scarica_satellite.py. Sentinel-2 cloudless 2016, EOX, CC BY 4.0.",
        "credito": "Sentinel-2 cloudless 2016 · s2maps.eu · EOX IT Services GmbH · Copernicus Sentinel data", "tappe": {}}
out_dir = root / "public" / "satellite"
out_dir.mkdir(parents=True, exist_ok=True)
for nome, ((lon0, lat0, lon1, lat1), z, larg) in TAPPE.items():
    xa, ya = tessera(lon0, lat1, z)
    xb, yb = tessera(lon1, lat0, z)
    tx0, ty0, tx1, ty1 = int(xa), int(ya), int(xb), int(yb)
    lista = [(z, x, y) for y in range(ty0, ty1 + 1) for x in range(tx0, tx1 + 1)]
    with ThreadPoolExecutor(8) as ex: list(ex.map(lambda a: scarica(*a), lista))
    mos = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256, 3), np.uint8)
    for (_, x, y) in lista:
        mos[(y - ty0) * 256:(y - ty0 + 1) * 256, (x - tx0) * 256:(x - tx0 + 1) * 256] = np.asarray(Image.open(cache / f"{z}/{y}/{x}.jpg").convert("RGB"))
    # griglia lon/lat regolare (proporzioni vere al centro del riquadro)
    kmx = (lon1 - lon0) * 111.32 * math.cos(math.radians((lat0 + lat1) / 2)); kmz = (lat1 - lat0) * 110.54
    alt = round(larg * kmz / kmx)
    lon = np.linspace(lon0, lon1, larg); lat = np.linspace(lat1, lat0, alt)
    LON, LAT = np.meshgrid(lon, lat)
    px = ((LON + 180) / 360 * 2 ** z - tx0) * 256 - 0.5
    py = ((1 - np.arcsinh(np.tan(np.radians(LAT))) / math.pi) / 2 * 2 ** z - ty0) * 256 - 0.5
    img = np.stack([map_coordinates(mos[..., c].astype(np.float32), [py, px], order=1, mode="nearest") for c in range(3)], -1)
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(out_dir / f"{nome}.jpg", quality=86, optimize=True, progressive=True)
    # acqua: il blu domina sul rosso e il verde non è quello della vegetazione
    R, G, B = (img[..., c] / 255 for c in range(3))
    acqua = (B > R + 0.03) & (B > G * 0.82) & ~((G > B) & (G > R * 1.15) & (R + G + B < 0.9))
    acqua = binary_closing(binary_opening(acqua, iterations=2), iterations=2)
    m = gaussian_filter(acqua.astype(np.float32), 1.2)
    Image.fromarray((m * 255).astype(np.uint8), "L").save(out_dir / f"{nome}-acqua.png", optimize=True)
    info["tappe"][nome] = {"file": f"satellite/{nome}.jpg", "acqua": f"satellite/{nome}-acqua.png",
                           "riquadro": [lon0, lat0, lon1, lat1], "larghezza": larg, "altezza": alt}
    print(nome, "tessere", len(lista), "immagine", larg, "x", alt, "acqua", round(float(acqua.mean()), 3))
json.dump(info, open(root / "src" / "data" / "satellite.json", "w"), indent=1)
