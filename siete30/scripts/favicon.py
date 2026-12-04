# Genera public/favicon.svg: el "30" de Bodoni Moda convertido a trazos (no depende de la fuente)
# con la barra diagonal dorada a 62° atravesando el cero. Uso: python3 scripts/favicon.py
import math, os
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen

here = os.path.dirname(__file__)
font = TTFont(os.path.join(here, '..', 'src', 'fonts', 'bodoni-moda-opsz.woff2'))
font = instantiateVariableFont(font, {'wght': 640, 'opsz': 28})
gs = font.getGlyphSet()
cmap = font.getBestCmap()

def outline(ch, dx, s):
    g = gs[cmap[ord(ch)]]
    bp = BoundsPen(gs); g.draw(bp)
    sp = SVGPathPen(gs)
    # y hacia abajo: escala s, volteo vertical, desplazamiento dx
    g.draw(TransformPen(sp, (s, 0, 0, -s, dx, 0)))
    return sp.getCommands(), bp.bounds, g.width

S = 64
upm = font['head'].unitsPerEm
s = 44 / upm * 1.0  # tamaño de los números
c3, b3, w3 = outline('3', 0, s)
c0, b0, w0 = outline('0', 0, s)
gap = -0.03 * upm
# anchura visual del conjunto (cajas de tinta)
ink3 = b3[2] - b3[0]
ink0 = b0[2] - b0[0]
total = (ink3 + gap + ink0) * s
x3 = (S - total) / 2 - b3[0] * s
x0 = x3 + (b3[2] + gap - b0[0]) * s
top = max(b3[3], b0[3]); bot = min(b3[1], b0[1])
h = (top - bot) * s
base = (S + h) / 2 + bot * s  # línea base para centrar verticalmente
c3, _, _ = outline('3', x3, s)
c0, _, _ = outline('0', x0, s)
zx = x0 + (b0[0] + b0[2]) / 2 * s
zy = base - (b0[1] + b0[3]) / 2 * s
L = (b0[3] - b0[1]) * s * 1.3 / 2
a = math.radians(62)
x1, y1 = zx - math.cos(a) * L, zy + math.sin(a) * L
x2, y2 = zx + math.cos(a) * L, zy - math.sin(a) * L

svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S} {S}">
  <rect width="{S}" height="{S}" rx="14" fill="#0B0B0C"/>
  <g transform="translate(0 {base:.2f})" fill="#F4EFE8"><path d="{c3}"/><path d="{c0}"/></g>
  <line x1="{x1:.2f}" y1="{y1:.2f}" x2="{x2:.2f}" y2="{y2:.2f}" stroke="#E8CB8E" stroke-width="2.6" stroke-linecap="round"/>
</svg>
'''
out = os.path.join(here, '..', 'public', 'favicon.svg')
os.makedirs(os.path.dirname(out), exist_ok=True)
open(out, 'w').write(svg)
print('ok', out, len(svg))
