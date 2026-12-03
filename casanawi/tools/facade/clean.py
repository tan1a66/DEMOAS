# Pulizia: taglio in basso (prima del testo), bordo morbido sotto la bolla, diagonale prolungata
import numpy as np
from PIL import Image
from scipy import ndimage as nd
d = np.load('d.npy')[:818].copy()
H, W = d.shape
yy, xx = np.mgrid[0:H, 0:W].astype(float)
# 1) zona coperta dalla bolla di Instagram: sfuma verso la carta
dist = np.minimum(np.clip(132 - xx, 0, None) * 0 + np.maximum(yy - 728, -1e9), 1e9)
inside = (xx < 132) & (yy > 728)
edt = nd.distance_transform_edt(~inside)
fade = np.clip(edt / 14.0, 0, 1)
fade = fade * fade * (3 - 2 * fade)
d *= np.where(inside, 0, fade)
# 2) diagonale sinistra: profilo trasversale medio della parte visibile, prolungato fin fuori dal disegno
x_at = lambda y: 139 - 1.52 * (y - 676)
prof = []
for y in range(696, 726):
    xc = x_at(y)
    xs = np.arange(int(xc) - 4, int(xc) + 5)
    prof.append(np.interp(np.arange(-4, 4.01, 0.25) + xc, xs, d[y, xs]))
prof = np.median(prof, 0)
off = np.arange(-4, 4.01, 0.25)
for y in range(722, H):
    xc = x_at(y)
    if xc < -4: break
    k = 1.0 - 0.32 * np.clip((y - 740) / 30, 0, 1)
    for x in range(max(0, int(xc) - 4), min(W, int(xc) + 6)):
        v = np.interp(x - xc, off, prof) * k
        d[y, x] = max(d[y, x], v)
np.save('dc.npy', d)
Image.fromarray((255 - d * 255).astype(np.uint8)).crop((0, 640, 300, 818)).resize((900, 534), Image.LANCZOS).save('dc_bl.png')
print(W, H)
