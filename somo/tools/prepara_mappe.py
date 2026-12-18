"""Prepara le texture delle mappe (una volta sola, prima della presentazione).

Uso: python3 somo/tools/prepara_mappe.py cartella_con_i_geojson
Servono ne_50m_land.geojson, ne_10m_land.geojson, ne_10m_minor_islands.geojson
(Natural Earth, dominio pubblico). Dipendenze: shapely, numpy, scipy, pillow.

Ogni texture copre un riquadro lon/lat (equirettangolare). Canale R: distanza firmata
dalla costa (terra > 0.5, mare < 0.5), così la costa resta netta a qualsiasi zoom.
Per Dzilam il canale G contiene la distanza dalla costa in km (radice di d/40 km),
usata per le fasce dei tipi di terreno nel capitolo 4.
Scrive somo/public/mappe/*.png e somo/src/data/mappe.json.
"""
import json, math, pathlib, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt
from shapely.geometry import shape, box
from shapely.ops import unary_union

src = pathlib.Path(sys.argv[1])
root = pathlib.Path(__file__).resolve().parent.parent
out_img = root / "public" / "mappe"
out_img.mkdir(parents=True, exist_ok=True)

RANGE = 6.0          # texel di distanza codificati in R (±RANGE)
DIST_MAX_KM = 40.0   # fondo scala del canale G

def load(name):
    return [shape(f["geometry"]) for f in json.load(open(src / name))["features"]]

def polys_of(g):
    if g.is_empty:
        return []
    if g.geom_type == "Polygon":
        return [g]
    return [p for p in getattr(g, "geoms", []) if p.geom_type == "Polygon"]

def raster(geom, bb, w, h):
    lon0, lat0, lon1, lat1 = bb
    img = Image.new("1", (w, h), 0)
    d = ImageDraw.Draw(img)
    sx, sy = w / (lon1 - lon0), h / (lat1 - lat0)
    tr = lambda ring: [((x - lon0) * sx, (lat1 - y) * sy) for x, y in ring.coords]
    for p in polys_of(geom):
        d.polygon(tr(p.exterior), fill=1)
        for r in p.interiors:
            d.polygon(tr(r), fill=0)
    return np.array(img, dtype=bool)

def sdf(mask):
    inside = distance_transform_edt(mask).astype(np.float32)
    outside = distance_transform_edt(~mask).astype(np.float32)
    return inside - outside  # > 0 terra

def make(name, geom, bb, w, h, ss, distanza=False):
    lon0, lat0, lon1, lat1 = bb
    clip = box(*bb)
    g = geom.intersection(clip) if not clip.contains(geom) else geom
    m = raster(g, bb, w * ss, h * ss)
    s = sdf(m)
    off = ss // 2
    s = s[off::ss, off::ss][:h, :w] / ss
    r = np.clip(0.5 + s / (2 * RANGE), 0, 1)
    chans = [np.round(r * 255).astype(np.uint8)]
    if distanza:
        lat_c = math.radians((lat0 + lat1) / 2)
        km_x = (lon1 - lon0) * 111.32 * math.cos(lat_c) / (w * ss)
        km_y = (lat1 - lat0) * 110.57 / (h * ss)
        dkm = distance_transform_edt(m, sampling=(km_y, km_x)).astype(np.float32)
        dkm = dkm[off::ss, off::ss][:h, :w]
        gch = np.sqrt(np.clip(dkm / DIST_MAX_KM, 0, 1))
        chans.append(np.round(gch * 255).astype(np.uint8))
        chans.append(np.zeros_like(chans[0]))
        Image.fromarray(np.dstack(chans), "RGB").save(out_img / f"{name}.png", optimize=True)
    else:
        Image.fromarray(chans[0], "L").save(out_img / f"{name}.png", optimize=True)
    size = (out_img / f"{name}.png").stat().st_size // 1024
    print(f"{name}: {w}x{h} (x{ss}) {size} KB")
    return {"file": f"mappe/{name}.png", "riquadro": list(bb), "larghezza": w, "altezza": h,
            "distanza": distanza}

world = unary_union(load("ne_50m_land.geojson"))
land10 = unary_union(load("ne_10m_land.geojson") + load("ne_10m_minor_islands.geojson"))

def region(bb):
    clip = box(*bb).buffer(0.5)
    return land10.intersection(clip)

mappe = {"range_texel": RANGE, "distanza_max_km": DIST_MAX_KM, "texture": {}}
mappe["texture"]["mondo"] = make("mondo", world, (-180, -90, 180, 90), 4096, 2048, 2)
bb = (-93.5, 16.5, -85.5, 23.8)
mappe["texture"]["yucatan"] = make("yucatan", region(bb), bb, 4096, 3740, 1)
bb = (-89.6, 20.9, -88.2, 21.75)
mappe["texture"]["dzilam"] = make("dzilam", region(bb), bb, 2048, 1240, 3, distanza=True)
bb = (7.2, 38.4, 10.5, 41.6)
mappe["texture"]["sardegna"] = make("sardegna", region(bb), bb, 2048, 2048, 2)
bb = (6.0, 36.0, 19.0, 47.5)
mappe["texture"]["italia"] = make("italia", region(bb), bb, 2048, 1812, 2)

(root / "src" / "data" / "mappe.json").write_text(json.dumps(mappe, indent=1))
print("ok")
