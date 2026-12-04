# Rebuilds <div class="wheel">…</div> in index.html: textured wedges (grain, shading, engraved rim,
# dotted inner arc), a tick ring and a soft shadow for the zoomed wedge. Icons are taken from the
# current markup (the traced drawings of Casa Näwi).
import re, sys, math
path = sys.argv[1]
html = open(path, encoding='utf-8').read()
a = html.index('<div class="wheel" aria-hidden="true">')
b = html.index('</svg></div>', a) + len('</svg></div>')
old = html[a:b]
icons = re.findall(r'<svg x="[^"]+" y="[^"]+" width="[^"]+" height="[^"]+" viewBox="([^"]+)" overflow="visible">(.*?)</svg></g></g></g>', old, re.S)
assert len(icons) == 4, len(icons)
names = ['Tierra', 'Agua', 'Aire', 'Fuego']

R, r0, g = 100, 27, 1.7
f = lambda v: f'{v:.2f}'.rstrip('0').rstrip('.')
def pt(r, deg):
    t = math.radians(deg)
    return f'{f(r*math.sin(t))} {f(-r*math.cos(t))}'
half = lambda r, extra=0: 45 - math.degrees(math.asin(g / r)) - extra
ao, ai = half(R), half(r0)
wedge = f'M{pt(r0,-ai)}L{pt(R,-ao)}A{R} {R} 0 0 1 {pt(R,ao)}L{pt(r0,ai)}A{r0} {r0} 0 0 0 {pt(r0,-ai)}Z'
arc = lambda r, h: f'M{pt(r,-h)}A{r} {r} 0 0 1 {pt(r,h)}'
# borde grabado: dos arcos finos y un peine de tacas, como el trazo a pluma de sus dibujos
rim = arc(89.5, half(89.5, 2.5)) + arc(92.5, half(92.5, 2)) + ''.join(
    f'M{pt(94.5, d)}L{pt(98, d)}' for d in [x * 3 - 42 for x in range(29)]
)
dots = arc(32, half(32, 4))

def grain(rgb, alpha, freq):
    r, gg, bb = rgb
    return ("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E"
            f"%3CfeTurbulence type='fractalNoise' baseFrequency='{freq}' numOctaves='3' stitchTiles='stitch'/%3E"
            f"%3CfeColorMatrix values='0 0 0 0 {r} 0 0 0 0 {gg} 0 0 0 0 {bb} 0 0 0 {alpha} 0'/%3E%3C/filter%3E"
            "%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")

defs = (
    '<defs>'
    f'<path id="sp-arc" d="{arc(79, 40)}"/>'
    f'<path id="sp-wedge" d="{wedge}"/>'
    f'<pattern id="sp-grain-d" patternUnits="userSpaceOnUse" width="54" height="54"><image href="{grain((.23,.07,.08), .5, .9)}" width="54" height="54"/></pattern>'
    f'<pattern id="sp-grain-l" patternUnits="userSpaceOnUse" width="54" height="54"><image href="{grain((.95,.86,.74), .42, .9)}" width="54" height="54"/></pattern>'
    '<radialGradient id="sp-shade" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="100">'
    '<stop offset=".3" stop-color="#3a1214" stop-opacity="0"/><stop offset="1" stop-color="#3a1214" stop-opacity=".2"/></radialGradient>'
    '<filter id="sp-blur" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="5"/></filter>'
    '</defs>'
)
ticks = ''.join(
    (f'M{pt(110, d)}L{pt(117 if d % 45 == 0 else 113.5, d)}') for d in range(0, 360, 5)
)
BW, BH, CY = 66, 42, -53
sp = []
for i, ((vb, inner), name) in enumerate(zip(icons, names)):
    sp.append(
        f'<g class="sp" style="--a:{i*90}deg" transform="rotate({i*90})"><g class="sp__zoom">'
        '<use class="sp__shadow" href="#sp-wedge" filter="url(#sp-blur)"/>'
        '<use class="sp__shape" href="#sp-wedge"/>'
        '<use class="sp__tex sp__tex--shade" href="#sp-wedge" fill="url(#sp-shade)"/>'
        '<use class="sp__tex sp__tex--d" href="#sp-wedge" fill="url(#sp-grain-d)"/>'
        '<use class="sp__tex sp__tex--l" href="#sp-wedge" fill="url(#sp-grain-l)"/>'
        f'<path class="sp__rim" d="{rim}"/><path class="sp__dots" d="{dots}"/>'
        f'<text class="sp__name"><textPath href="#sp-arc" startOffset="50%" text-anchor="middle">{name.upper()}</textPath></text>'
        f'<g class="sp__up"><svg x="{-BW/2}" y="{CY-BH/2}" width="{BW}" height="{BH}" viewBox="{vb}" overflow="visible">{inner}</svg></g>'
        '</g></g>'
    )
wheel = (
    '<div class="wheel" aria-hidden="true">'
    '<svg class="wheel__svg" viewBox="-131 -131 262 262">' + defs +
    f'<g class="wheel__ticks"><circle r="110"/><circle r="121"/><path d="{ticks}"/></g>'
    '<g class="wheel__rot">' + ''.join(sp) + '</g>'
    '<circle class="wheel__hub" r="20"/><circle class="wheel__hub2" r="15.5"/>'
    '<g class="wheel__dots"><circle cx="0" cy="-7" r="1.8"/><circle cx="7" cy="0" r="1.8"/><circle cx="0" cy="7" r="1.8"/><circle cx="-7" cy="0" r="1.8"/></g>'
    '</svg></div>'
)
html = html[:a] + wheel + html[b:]
open(path, 'w', encoding='utf-8').write(html)
print('ok', len(old), '->', len(wheel))
