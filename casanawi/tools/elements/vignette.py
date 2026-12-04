"""Vignetta della carta di Servicios: i cactus e l'agave della facciata, a matita.

Uso:  python3 vignette.py piante.png > vignette.svgfrag

piante.png è il gruppo `#f-plants` di src/art/facade.svg disegnato in nero su bianco con
viewBox "140 436 150 196" a 1200×1568 px (per esempio con Playwright). Lo script:
1. soglia a metà;
2. cancella la linea del davanzale (righe 956–980) dove non la attraversa una pianta;
3. ritaglia (via il cactus alto e il muro a sinistra) e arrotonda la cima del cactus piccolo,
   che la linea tagliava;
4. ricalca con potrace e stampa <svg class="menu__vig"> con un solo tracciato (viewBox 0 0 1100 688).
"""
import re
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image

SILL = (956, 980)
CROP = (880, 1568, 100, 1200)  # y0, y1, x0, x1
CAP = (528, 128, 54, 64)  # centro e raggi della cima del cactus piccolo (nel ritaglio)


def clean(src):
    a = np.array(Image.open(src).convert('L')) < 128
    b = a.copy()
    for y in range(*SILL):
        for x in range(b.shape[1]):
            if b[y, x] and not (a[948:954, x].any() and a[982:988, x].any()):
                b[y, x] = False
    y0, y1, x0, x1 = CROP
    sub = b[y0:y1, x0:x1].copy()
    orig = sub.copy()
    cx, cy, rx, ry = CAP
    yy, xx = np.mgrid[0:sub.shape[0], 0:sub.shape[1]]
    r = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
    dome = (r <= 1) & (yy < cy)
    sub[dome] = True
    core = dome & (xx >= 500) & (xx <= 556) & (yy >= 60)
    sub[core] = orig[core] | (r > 0.75)[core]  # le righe chiare della cima restano
    sub[:320, :32] = False
    sub[:12, :] = False
    return sub


def trace(bits):
    with tempfile.TemporaryDirectory() as d:
        Image.fromarray(~bits).convert('1').save(f'{d}/v.pbm')
        subprocess.run(['potrace', f'{d}/v.pbm', '-s', '-t', '6', '-a', '1.1', '-O', '0.6', '-o', f'{d}/v.svg'], check=True)
        svg = open(f'{d}/v.svg').read()
    ds = re.findall(r'<path d="([^"]+)"', svg)
    return re.sub(r'\s+', ' ', ' '.join(ds)).strip()


if __name__ == '__main__':
    bits = clean(sys.argv[1])
    h, w = bits.shape
    d = trace(bits)
    print(f'<svg class="menu__vig pencil-fill" viewBox="0 0 {w} {h}" aria-hidden="true">'
          f'<path fill="currentColor" transform="translate(0 {h}) scale(.1 -.1)" d="{d}" /></svg>')
