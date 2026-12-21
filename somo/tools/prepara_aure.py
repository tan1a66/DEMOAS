"""I contorni dei paesi messi in evidenza sul globo (l'aura): src/data/geo/aure.json.
Uso: python3 somo/tools/prepara_aure.py ne_50m_admin_0_countries.geojson ne_10m_admin_1_states_provinces.geojson
Fonte: Natural Earth (dominio pubblico), github.com/nvkelso/natural-earth-vector (cartella geojson).
Per ogni aura: gli anelli esterni (lon, lat), semplificati, e il riquadro.
"""
import json, pathlib, sys
from shapely.geometry import shape, box, mapping
from shapely.ops import unary_union

root = pathlib.Path(__file__).resolve().parent.parent
paesi = json.load(open(sys.argv[1], encoding="utf-8"))["features"]
stati = json.load(open(sys.argv[2], encoding="utf-8"))["features"]

def paese(iso):
    return [shape(f["geometry"]) for f in paesi if f["properties"].get("ADM0_A3") == iso]

def stato(paese_iso, nomi):
    return [shape(f["geometry"]) for f in stati
            if f["properties"].get("adm0_a3") == paese_iso and f["properties"].get("name") in nomi]

AURE = {
    "italia": (paese("ITA"), None, 0.02),
    "dominicana": (paese("DOM"), None, 0.01),
    "paraguay": (paese("PRY"), None, 0.02),
    "filippine": (paese("PHL"), None, 0.03),
    "thailandia": (paese("THA"), None, 0.02),
    "bali": (paese("IDN"), (114.3, -9.0, 115.8, -7.9), 0.005),
    # la penisola: Yucatán, Campeche e Quintana Roo insieme (un solo contorno)
    "yucatan": (stato("MEX", {"Yucatán", "Campeche", "Quintana Roo"}), None, 0.01),
}

out = {"fonte": "Natural Earth (dominio pubblico): paesi 1:50m, stati del Messico 1:10m", "aure": {}}
for nome, (geoms, ritaglio, tol) in AURE.items():
    g = unary_union(geoms)
    if ritaglio:
        g = g.intersection(box(*ritaglio))
    g = g.simplify(tol, preserve_topology=True)
    poligoni = list(g.geoms) if g.geom_type == "MultiPolygon" else [g]
    poligoni = [p for p in poligoni if p.area > 0.002]          # niente isolotti minuscoli
    anelli = [[[round(x, 3), round(y, 3)] for x, y in p.exterior.coords] for p in poligoni]
    b = unary_union(poligoni).bounds
    out["aure"][nome] = {"riquadro": [round(v, 2) for v in b], "anelli": anelli}
    print(nome, len(anelli), sum(len(a) for a in anelli), [round(v, 1) for v in b])

(root / "src" / "data" / "geo" / "aure.json").write_text(json.dumps(out, separators=(",", ":")), encoding="utf-8")
