# Iconos de los cuatro elementos, ricalcati dal post di Casa Näwi (img06): forma piena (potrace) +
# linea centrale di ogni tratto (scheletro) per la maschera che "disegna" l'icona.
import numpy as np, subprocess, re, json, sys
from PIL import Image
from scipy import ndimage as nd
from skimage.morphology import skeletonize, remove_small_objects
im = np.asarray(Image.open(sys.argv[1] if len(sys.argv) > 1 else 'post.jpg').convert('RGB'), float)
B = {'tierra': (368, 588, 558, 660), 'agua': (372, 772, 548, 864), 'aire': (366, 962, 552, 1058), 'fuego': (412, 1158, 512, 1282)}
S = 8
out = {}
for k, (x0, y0, x1, y1) in B.items():
    c = im[y0:y1, x0:x1]
    h, w = c.shape[:2]
    bg = np.median(np.concatenate([c[0], c[-1], c[:, 0], c[:, -1]]), 0)
    ic = np.array([194., 130., 115.])
    v = ic - bg
    a = np.clip(((c - bg) @ v) / (v @ v), 0, 1.2)
    A = np.asarray(Image.fromarray(a.astype(np.float32), 'F').resize((w * S, h * S), Image.BICUBIC))
    A = nd.gaussian_filter(A, 2.2)
    bw = A > 0.4
    bw = remove_small_objects(bw, max_size=60 * S)
    # potrace (nero = forma)
    Image.fromarray(((~bw) * 255).astype(np.uint8)).convert('1').save(f'{k}.pbm')
    svg = subprocess.run(['potrace', '-b', 'svg', '--flat', '-u', '1', '-t', '20', '-O', '0.6', '-a', '1.1', f'{k}.pbm', '-o', '-'], capture_output=True, text=True).stdout
    tf = re.search(r'<g transform="([^"]+)"', svg).group(1)
    d = ' '.join(re.findall(r'<path d="([^"]+)"', svg))
    # scheletro → rami (polilinee) in unità della foto
    sk = skeletonize(bw)
    pts = set(zip(*np.nonzero(sk)))
    nb = lambda p: [(p[0] + dy, p[1] + dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if (dy or dx) and (p[0] + dy, p[1] + dx) in pts]
    deg = {p: len(nb(p)) for p in pts}
    nodes = {p for p in pts if deg[p] != 2}
    seen = set()
    branches = []
    for n in nodes:
        for q in nb(n):
            if (n, q) in seen: continue
            path = [n, q]
            prev, cur = n, q
            while cur not in nodes:
                nxt = [r for r in nb(cur) if r != prev and r not in path[-3:]]
                if not nxt: break
                prev, cur = cur, nxt[0]
                path.append(cur)
            seen.add((n, q)); seen.add((path[-1], path[-2]))
            branches.append(path)
    # anelli senza nodi (non dovrebbero esserci)
    # potatura: rami corti che finiscono in una punta libera
    def length(p): return sum(np.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) for i in range(1, len(p)))
    keep = []
    for b in branches:
        L = length(b) / S
        free = deg[b[0]] == 1 or deg[b[-1]] == 1
        if free and L < 5: continue
        if L < 1.5: continue
        keep.append(b)
    # spessore medio del tratto (px foto)
    thick = bw.sum() / max(1, sk.sum()) / S
    def rdp(P, eps):
        P = np.asarray(P, float)
        if len(P) < 3: return P
        st, en = P[0], P[-1]
        dv = en - st; nrm = np.hypot(*dv) or 1
        dist = np.abs(dv[0] * (P[:, 1] - st[1]) - dv[1] * (P[:, 0] - st[0])) / nrm
        i = dist.argmax()
        if dist[i] > eps: return np.vstack([rdp(P[:i + 1], eps)[:-1], rdp(P[i:], eps)])
        return np.vstack([st, en])
    strokes = []
    for b in keep:
        P = np.array([(x / S, y / S) for y, x in b])
        # verso: da sinistra a destra; il fuoco dal basso verso l'alto
        if k == 'fuego':
            if P[0, 1] < P[-1, 1]: P = P[::-1]
        elif P[0, 0] > P[-1, 0]: P = P[::-1]
        Q = rdp(P, 0.35)
        strokes.append({'d': 'M' + ' '.join(f'{x:.1f} {y:.1f}' for x, y in Q), 'x': float(P[0, 0]), 'y': float(P[0, 1]), 'len': float(length(b) / S)})
    strokes.sort(key=(lambda s: -s['y']) if k == 'fuego' else (lambda s: s['x']))
    out[k] = {'w': w, 'h': h, 'tf': tf, 'scale': 1 / S, 'fill': d, 'strokes': strokes, 'thick': float(thick)}
    print(k, w, h, 'rami', len(branches), '→', len(keep), 'spessore', round(thick, 2), 'fill', len(d))
json.dump(out, open('elements.json', 'w'))
