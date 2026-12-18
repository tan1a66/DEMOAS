"""Ritaglia i dati Natural Earth (dominio pubblico) per la presentazione, una volta sola.

Uso: python3 somo/tools/prepara_geo.py cartella_con_i_geojson
Servono ne_50m_land.geojson, ne_10m_land.geojson, ne_10m_minor_islands.geojson
da https://github.com/nvkelso/natural-earth-vector/tree/master/geojson
Scrive somo/src/data/geo/*.json (anelli [lon, lat] arrotondati).
"""
import json, pathlib, sys
from shapely.geometry import shape, box, mapping
from shapely.ops import unary_union

src = pathlib.Path(sys.argv[1])
out = pathlib.Path(__file__).resolve().parent.parent / "src" / "data" / "geo"
out.mkdir(parents=True, exist_ok=True)

def load(name):
    return [shape(f["geometry"]) for f in json.load(open(src / name))["features"]]

def rings(geom, digits, min_area=0.0):
    polys = [geom] if geom.geom_type == "Polygon" else list(getattr(geom, "geoms", []))
    res = []
    for p in polys:
        if p.geom_type != "Polygon" or p.area < min_area:
            continue
        res.append([[[round(x, digits), round(y, digits)] for x, y in r.coords] for r in [p.exterior, *p.interiors]])
    return res

def write(name, polys, note):
    data = {"fonte": "Natural Earth (dominio pubblico)", "nota": note, "poligoni": polys}
    (out / name).write_text(json.dumps(data, separators=(",", ":")))
    print(name, len(polys), "poligoni", (out / name).stat().st_size // 1024, "KB")

world = unary_union(load("ne_50m_land.geojson")).simplify(0.03)
write("mondo-50m.json", rings(world, 2, 0.02), "terre emerse 1:50m semplificate, per la texture del globo")

land10 = load("ne_10m_land.geojson") + load("ne_10m_minor_islands.geojson")
for name, bb, note in [
    ("sardegna-10m.json", (7.2, 38.4, 10.5, 41.6), "Sardegna e Corsica meridionale, 1:10m"),
    ("italia-10m.json", (6.0, 36.0, 19.0, 47.5), "Italia, 1:10m semplificata"),
    ("yucatan-10m.json", (-93.5, 16.5, -85.5, 23.8), "Penisola dello Yucatán, 1:10m"),
]:
    clip = box(*bb)
    g = unary_union([geom.intersection(clip) for geom in land10 if geom.intersects(clip)])
    if name.startswith("italia"):
        g = g.simplify(0.01)
    write(name, rings(g, 4, 1e-6), note)
