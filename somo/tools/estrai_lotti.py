"""Estrae forme, m², prezzi e stato dei 200 lotti SOMO dalla pianta vettoriale ufficiale.

Uso (serve Python 3 con pymupdf e shapely: pip install pymupdf shapely):
    python3 somo/tools/estrai_lotti.py "SOMO - Disponibilidad - Euro - 17 NOV 26.pdf"

Scrive:
    somo/data/lotti.json        numero, m², prezzo, stato (il file da aggiornare prima di ogni webinar)
    somo/data/lotti-forme.json  poligoni dei lotti in metri (x = est, z = sud), per la scena 3D

Lo stato viene letto dai colori della tabella prezzi (verde = venduto, arancione = riservato).
Se la pianta disegnata dice altro, il lotto viene segnalato in uscita e in lotti.json ("verifica").
"""
import collections
import json
import pathlib
import re
import statistics
import sys

import pymupdf
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

GREEN = (0.584, 0.757, 0.12)
ORANGE = (0.978, 0.698, 0.202)
LOT_LINE_COLORS = ((0.504, 0.506, 0.506), (0.464, 0.464, 0.464))
PLAN_BOTTOM = 300  # y (pt) sotto cui inizia la tabella
TABLE_TOP = 330
BUFFERS = (0.2, 0.35, 0.5, 0.8)
# Decisioni confermate da Alessia (18/12/2026) sulle incongruenze della pianta del 17/11/2026:
# il lotto 139 è verde sulla pianta ma bianco in tabella -> non disponibile (venduto).
STATUS_OVERRIDES = {139: "venduto"}
# Il numero 50 compare due volte sulla pianta: si tiene solo la cella con l'area più vicina ai m² della tabella.
KEEP_DUPLICATE_LABELS = False
# Piccoli vuoti nel tracciato del sentiero tra i lotti 128-131 (pianta del 17/11/2026).
MANUAL_CONNECTORS = [((412.17, 237.66), (415.32, 239.02))]


def close(a, b, tol=0.01):
    return a is not None and all(abs(x - y) < tol for x, y in zip(a, b))


def bezier(p1, c1, c2, p2, steps=8):
    return [((1 - t) ** 3 * p1.x + 3 * (1 - t) ** 2 * t * c1.x + 3 * (1 - t) * t * t * c2.x + t ** 3 * p2.x,
             (1 - t) ** 3 * p1.y + 3 * (1 - t) ** 2 * t * c1.y + 3 * (1 - t) * t * t * c2.y + t ** 3 * p2.y)
            for t in (k / steps for k in range(steps + 1))]


def drawing_segments(d):
    segs = []
    for it in d["items"]:
        if it[0] == "l":
            segs.append([(it[1].x, it[1].y), (it[2].x, it[2].y)])
        elif it[0] == "c":
            segs.append(bezier(*it[1:5]))
        elif it[0] == "re":
            r = it[1]
            segs.append([(r.x0, r.y0), (r.x1, r.y0), (r.x1, r.y1), (r.x0, r.y1), (r.x0, r.y0)])
    return segs


def drawing_polygon(d):
    pts = [p for s in drawing_segments(d) for p in s]
    poly = Polygon(pts)
    return poly if poly.is_valid else poly.buffer(0)


PLAN_STROKES = {  # colore originale -> (colore, spessore in metri, opacità) nella pianta di base della scena
    (0.504, 0.506, 0.506): ("#6f6656", 0.9, 1.0),   # strade, bordi dei lotti, sentieri
    (0.464, 0.464, 0.464): ("#6f6656", 0.6, 1.0),
    (0.368, 0.407, 0.682): ("#55707a", 0.5, 0.8),   # parcheggio
    (0.113, 0.112, 0.107): ("#6f6656", 0.5, 0.7),   # tratteggi
}


def plan_svg(drawings, to_m, path):
    """Pianta di base (solo linee, senza colori di stato), nelle stesse coordinate di lotti-forme.json."""
    parts, xs, ys = [], [], []
    for d in drawings:
        r = d["rect"]
        if r.y0 < 55 or r.y1 > PLAN_BOTTOM + 1 or (r.x1 < 245 and r.y0 > 240) or d["type"] not in ("s", "fs"):
            continue
        key = tuple(round(c, 3) for c in d["color"]) if d.get("color") else None
        style = PLAN_STROKES.get(key)
        if not style:
            continue
        for seg in drawing_segments(d):
            pts = [to_m(p) for p in seg]
            xs += [p[0] for p in pts]; ys += [p[1] for p in pts]
            parts.append((style, "M" + " L".join(f"{x:.2f} {y:.2f}" for x, y in pts)))
    x0, y0, x1, y1 = min(xs) - 5, min(ys) - 5, max(xs) + 5, max(ys) + 5
    groups = collections.defaultdict(list)
    for style, dd in parts:
        groups[style].append(dd)
    body = "".join(f'<path fill="none" stroke="{c}" stroke-width="{w}" stroke-opacity="{o}" stroke-linecap="round" stroke-linejoin="round" d="{" ".join(ds)}"/>'
                   for (c, w, o), ds in groups.items())
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0:.2f} {y0:.2f} {x1 - x0:.2f} {y1 - y0:.2f}" '
           f'width="{(x1 - x0) * 4:.0f}" height="{(y1 - y0) * 4:.0f}">{body}</svg>\n')
    pathlib.Path(path).write_text(svg)
    return [round(x0, 2), round(y0, 2), round(x1, 2), round(y1, 2)]


def read_table(page):
    text = page.get_text("text", clip=pymupdf.Rect(0, TABLE_TOP, page.rect.width, page.rect.height), sort=True)
    table = {}
    for m in re.finditer(r"(?<![\d.,])(\d{1,3})\s+(\d{3}\.\d\d)\s+€\s+([\d,]+\.\d\d)", text):
        table[int(m.group(1))] = {"m2": float(m.group(2)), "prezzo": float(m.group(3).replace(",", ""))}
    return table


def table_status(page, drawings):
    words = [w for w in page.get_text("words") if w[1] > TABLE_TOP and re.fullmatch(r"\d{1,3}", w[4])]
    status = {}
    for d in drawings:
        r = d["rect"]
        if r.y0 < TABLE_TOP or d.get("seqno", 1) == 0:  # seqno 0: disegnato sotto lo sfondo, non visibile
            continue
        name = "venduto" if close(d.get("fill"), GREEN) else "riservato" if close(d.get("fill"), ORANGE) else None
        if not name:
            continue
        cy = (r.y0 + r.y1) / 2
        hits = [w for w in words if r.x0 - 2 <= w[0] <= r.x0 + 25 and abs((w[1] + w[3]) / 2 - cy) < 3.5]
        for w in hits:
            status[int(w[4])] = name
    return status


def plan_labels(page):
    labels = []
    for w in page.get_text("words"):
        if 55 < w[3] < PLAN_BOTTOM and (w[3] - w[1]) < 8 and re.fullmatch(r"\d{1,3}", w[4]) and 1 <= int(w[4]) <= 200:
            labels.append((int(w[4]), (w[0] + w[2]) / 2, (w[1] + w[3]) / 2))
    return labels


def lot_cells(drawings):
    lines = [LineString(s) for d in drawings
             if d["rect"].y0 < PLAN_BOTTOM and d["type"] in ("s", "fs") and d.get("color")
             and any(close(d["color"], c) for c in LOT_LINE_COLORS)
             for s in drawing_segments(d)]
    lines += [LineString(c) for c in MANUAL_CONNECTORS]
    cells = {}
    for b in BUFFERS:
        merged = unary_union([ln.buffer(b, cap_style=2, join_style=2) for ln in lines])
        geoms = list(merged.geoms) if hasattr(merged, "geoms") else [merged]
        cells[b] = [Polygon(ring).buffer(b, join_style=2) for g in geoms for ring in g.interiors]
    return cells


def main(pdf_path):
    root = pathlib.Path(__file__).resolve().parent.parent
    page = pymupdf.open(pdf_path)[0]
    drawings = page.get_drawings()
    table = read_table(page)
    assert len(table) == 200, f"tabella: trovati {len(table)} lotti invece di 200"
    t_status = table_status(page, drawings)
    labels = plan_labels(page)
    cells = lot_cells(drawings)
    fills = [("venduto" if close(d.get("fill"), GREEN) else "riservato", drawing_polygon(d)) for d in drawings
             if 60 < d["rect"].y1 and d["rect"].y0 < PLAN_BOTTOM and d["rect"].x0 > 100 and d["rect"].width < 60
             and (close(d.get("fill"), GREEN) or close(d.get("fill"), ORANGE)) and len(d["items"]) > 1]

    def cell_at(b, x, y):
        inside = [c for c in cells[b] if c.contains(Point(x, y))]
        return min(inside, key=lambda c: c.area) if inside else None

    # scala: mediana m² / area disegnata, sui lotti con una cella univoca
    ratios = []
    for n, x, y in labels:
        c = cell_at(0.8, x, y)
        if c is not None and c.area < 600:
            ratios.append(table[n]["m2"] / c.area)
    m2_per_pt2 = statistics.median(ratios)

    chosen = {}
    seen = collections.Counter()
    for n, x, y in sorted(labels, key=lambda l: abs(table[l[0]]["m2"] / ((cell_at(0.2, l[1], l[2]) or Point(0, 0).buffer(1)).area * m2_per_pt2) - 1)):
        seen[n] += 1
        if seen[n] > 1 and not KEEP_DUPLICATE_LABELS:
            print(f"numero {n} ripetuto sulla pianta: tenuta una sola cella (quella con l'area più vicina alla tabella)")
            continue
        key = n if seen[n] == 1 else f"{n}-bis"
        candidates = []
        for b in BUFFERS:
            c = cell_at(b, x, y)
            if c is None:
                continue
            others = sum(1 for m, xx, yy in labels if (m, xx, yy) != (n, x, y) and c.contains(Point(xx, yy)))
            candidates.append((others, c))
        for _, f in fills:
            if f.contains(Point(x, y)):
                rest = [cell_at(0.2, xx, yy) for m, xx, yy in labels if m != n and f.contains(Point(xx, yy))]
                g = f
                for r in rest:
                    if r is not None and r.area < f.area:
                        g = g.difference(r.buffer(0.2))
                if g.geom_type == "MultiPolygon":
                    g = max(g.geoms, key=lambda p: p.area)
                candidates.append((0, g))
        err = lambda c: abs(table[n]["m2"] / (c[1].area * m2_per_pt2) - 1) + c[0]
        chosen[key] = (min(candidates, key=err)[1], (x, y))

    # stato disegnato sulla pianta, per il controllo incrociato
    plan_status = {}
    for key, (_, (x, y)) in chosen.items():
        hit = [s for s, f in fills if f.contains(Point(x, y))]
        plan_status[key] = hit[0] if hit else "disponibile"

    # trasformazione in metri: origine al centro dei lotti, x = est, z = sud (y della pianta)
    m_per_pt = m2_per_pt2 ** 0.5
    allb = unary_union([c for c, _ in chosen.values()]).bounds
    ox, oy = (allb[0] + allb[2]) / 2, (allb[1] + allb[3]) / 2
    to_m = lambda p: [round((p[0] - ox) * m_per_pt, 2), round((p[1] - oy) * m_per_pt, 2)]

    forme, report = {}, []
    for key, (cell, _) in sorted(chosen.items(), key=lambda kv: (int(str(kv[0]).split("-")[0]), str(kv[0]))):
        poly = cell.buffer(-0.35, join_style=2).buffer(0.35, join_style=2)
        if poly.geom_type == "MultiPolygon":
            poly = max(poly.geoms, key=lambda p: p.area)
        poly = poly.simplify(0.12, preserve_topology=True)
        ring = list(poly.exterior.coords)[:-1]
        forme[str(key)] = [to_m(p) for p in ring]
        n = int(str(key).split("-")[0])
        drawn = cell.area * m2_per_pt2
        if abs(drawn / table[n]["m2"] - 1) > 0.15:
            report.append(f"lotto {key}: area disegnata {drawn:.0f} m² contro {table[n]['m2']} m² in tabella")

    lotti, disagreements = [], []
    for n in range(1, 201):
        s_tab = t_status.get(n, "disponibile")
        item = {"n": n, "m2": table[n]["m2"], "prezzo": table[n]["prezzo"], "stato": STATUS_OVERRIDES.get(n, s_tab)}
        if plan_status.get(n, s_tab) != s_tab:
            disagreements.append((n, s_tab, plan_status[n]))
            if n not in STATUS_OVERRIDES:
                item["verifica"] = f"in tabella {s_tab}, sulla pianta {plan_status[n]}"
        lotti.append(item)

    north = None
    for d in drawings:
        r = d["rect"]
        if d["type"] == "s" and r.x1 < 50 and 240 < r.y0 and r.y1 < 300 and len(d["items"]) == 1 and d["items"][0][0] == "l":
            a, b = d["items"][0][1], d["items"][0][2]
            top, bottom = (a, b) if a.y < b.y else (b, a)
            import math
            north = round(math.degrees(math.atan2(top.x - bottom.x, bottom.y - top.y)), 1)

    date = re.search(r"Actualizaci[oó]n:\s*([^\n]+)", page.get_text())
    counts = collections.Counter(l["stato"] for l in lotti)
    out_status = {
        "_come_aggiornare": "Prima di ogni webinar cambia solo il campo 'stato' dei lotti: disponibile, riservato o venduto.",
        "fonte": pathlib.Path(pdf_path).name.replace("efcc4f52-", ""),
        "aggiornamento_pianta": date.group(1).strip() if date else None,
        "prezzo_m2": 154,
        "valuta": "EUR",
        "lotti": lotti,
    }
    svg_box = plan_svg(drawings, to_m, root / "public" / "img" / "pianta-base.svg")
    boundary = max((d for d in drawings if d["type"] == "s" and d["rect"].y0 < PLAN_BOTTOM and d.get("color")
                    and close(d["color"], LOT_LINE_COLORS[0])), key=lambda d: d["rect"].width * d["rect"].height)
    out_shapes = {
        "_nota": "Poligoni ricavati dai tracciati vettoriali della pianta ufficiale. Metri; x = est (destra sulla pianta), z = sud (in basso sulla pianta); origine al centro dell'insieme dei lotti.",
        "metri_per_punto_pdf": round(m_per_pt, 4),
        "nord_gradi_dalla_verticale": north,
        "pianta_base_svg": {"file": "img/pianta-base.svg", "riquadro": svg_box},
        "perimetro": [to_m(p) for seg in drawing_segments(boundary) for p in seg],
        "lotti": forme,
    }
    data = root / "data"
    data.mkdir(exist_ok=True)
    head = {k: v for k, v in out_status.items() if k != "lotti"}
    body = ",\n".join("    " + json.dumps(l, ensure_ascii=False) for l in lotti)
    text = json.dumps(head, ensure_ascii=False, indent=2)[:-2] + ',\n  "lotti": [\n' + body + "\n  ]\n}\n"
    json.loads(text)
    (data / "lotti.json").write_text(text, encoding="utf-8")
    (data / "lotti-forme.json").write_text(json.dumps(out_shapes, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

    print(f"lotti: {len(lotti)}  disponibili {counts['disponibile']}  riservati {counts['riservato']}  venduti {counts['venduto']}")
    print(f"superficie totale lotti: {sum(l['m2'] for l in lotti):,.2f} m²  scala {m_per_pt:.4f} m/pt  nord {north}°")
    print("numeri ripetuti sulla pianta:", [k for k in forme if "bis" in k])
    for n, a, b in disagreements:
        print(f"DISCORDANZA lotto {n}: tabella {a}, pianta {b}" + (f" -> deciso: {STATUS_OVERRIDES[n]}" if n in STATUS_OVERRIDES else ""))
    for r in report:
        print("AREA:", r)


if __name__ == "__main__":
    main(sys.argv[1])
