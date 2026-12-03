# Momento in cui l'inchiostro arriva su ogni pixel della facciata (0..1 del disegno), per lo shader.
# Dentro ogni gruppo: un'onda che parte da un punto e corre più veloce lungo le linee che sulla carta
# (Dijkstra con partenza su ogni pixel = distanza dall'origine · KE, passo lungo l'inchiostro = KG).
import numpy as np, heapq, json
from PIL import Image
from scipy import ndimage as nd
from groups import masks, H, W, SIGN
paper = np.array([0xF2, 0xE8, 0xDA], float); ink = np.array([0x4A, 0x33, 0x28], float)
im = np.asarray(Image.open('k5.png').convert('RGB'), float)
a2 = np.clip(((paper - im) @ (paper - ink)) / ((paper - ink) @ (paper - ink)), 0, 1)
a = a2.reshape(H, 2, W, 2).max((1, 3))
inkm = a > 0.08
g = masks()
KE, KG = 1.0, 0.33
SCHED = {
    'door': ((462, 236), 0.0, 0.26),
    'win_l': ((222, 230), 0.15, 0.52),
    'win_r': ((703, 230), 0.15, 0.52),
    'walls': ((462, 226), 0.30, 0.74),
    'planters': (None, 0.50, 0.74),
    'sidewalk': ((462, 664), 0.58, 0.85),
}
T = np.full((H, W), np.nan)
N8 = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]
def dijkstra(sel, origin_fn):
    ys, xs = np.nonzero(sel)
    dist = np.full((H, W), np.inf)
    hp = []
    for y, x in zip(ys, xs):
        d0 = KE * origin_fn(x, y)
        dist[y, x] = d0
        hp.append((d0, y, x))
    heapq.heapify(hp)
    while hp:
        d, y, x = heapq.heappop(hp)
        if d > dist[y, x]: continue
        for dy, dx in N8:
            yy, xx = y + dy, x + dx
            if 0 <= yy < H and 0 <= xx < W and sel[yy, xx]:
                nd_ = d + KG * (1.4142 if dx and dy else 1.0)
                if nd_ < dist[yy, xx]:
                    dist[yy, xx] = nd_
                    heapq.heappush(hp, (nd_, yy, xx))
    return dist
for name, (o, t0, t1) in SCHED.items():
    sel = inkm & (g == name)
    if name == 'planters':
        # dalle estremità vicine alla porta verso l'esterno
        fn = lambda x, y: abs(x - 384) if x < 462 else abs(x - 540)
    else:
        fn = lambda x, y, o=o: np.hypot(x - o[0], y - o[1])
    dist = dijkstra(sel, fn)
    v = dist[sel]
    lo, hi = v.min(), np.percentile(v, 99.5)
    T[sel] = t0 + (t1 - t0) * np.clip((v - lo) / (hi - lo), 0, 1)
    print(name, sel.sum(), 'pixel')
# piante: crescono dalla base, prima quelle vicine alla porta
sel = inkm & (g == 'plants')
ys, xs = np.nonzero(sel)
start = 0.70 + 0.1 * np.abs(xs - 462) / 440
T[sel] = np.clip(start + 0.2 * (628 - ys) / 196, 0, 1)
# insegna: c'è già (dissolvenza a parte)
x0, y0, x1, y1 = SIGN
T[y0:y1, x0:x1][inkm[y0:y1, x0:x1]] = 0
# fuori dall'inchiostro: il valore dell'inchiostro più vicino (per il campionamento bilineare)
has = ~np.isnan(T)
idx = nd.distance_transform_edt(~has, return_distances=False, return_indices=True)
Tf = T[idx[0], idx[1]]
img = np.round(Tf * 255).astype(np.uint8)
Image.fromarray(img, 'L').save('facade-field.png', optimize=True)
vis = np.stack([img * has, img * has, (255 - img) * has], -1).astype(np.uint8)
Image.fromarray(vis).save('field_vis.png')
print('ok', img.shape)
