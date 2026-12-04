# Sigillo di ceralacca rossa con il monogramma: prints the sprite <svg> (defs + <symbol id="seal">).
import math, json, sys
mono = json.load(open(sys.argv[1]))
W, H = mono['viewBox'][2], mono['viewBox'][3]

def blob(R, parts, n=48):
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n
        r = R + 2.2 * math.sin(3 * t + 0.7) + 1.4 * math.sin(5 * t + 2.1) + 0.9 * math.sin(9 * t + 0.3) + 0.5 * math.sin(14 * t + 1.3)
        for c, w, h in parts:
            d = math.atan2(math.sin(t - c), math.cos(t - c))
            r += h * math.exp(-((d / w) ** 2))
        pts.append((r * math.sin(t), -r * math.cos(t)))
    # Catmull-Rom cerrado → Bézier
    f = lambda v: f'{v:.2f}'
    out = f'M{f(pts[0][0])} {f(pts[0][1])}'
    for i in range(n):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        out += f'C{f(c1[0])} {f(c1[1])} {f(c2[0])} {f(c2[1])} {f(p2[0])} {f(p2[1])}'
    return out + 'Z'

wax = blob(49, [(0.6, 0.2, 4.2), (2.3, 0.16, 3.2), (4.1, 0.24, 4.6), (5.4, 0.14, 2.8)])
mw = 46; mh = mw * H / W
sprite = f'''<svg class="sprite" width="0" height="0" aria-hidden="true" focusable="false"><defs>
<radialGradient id="wax-g" gradientUnits="userSpaceOnUse" cx="-16" cy="-20" r="80"><stop offset="0" stop-color="#b52b30"/><stop offset=".4" stop-color="#8d171d"/><stop offset=".8" stop-color="#651017"/><stop offset="1" stop-color="#47080d"/></radialGradient>
<radialGradient id="wax-w" gradientUnits="userSpaceOnUse" cx="-8" cy="-10" r="44"><stop offset="0" stop-color="#96202a"/><stop offset="1" stop-color="#701118"/></radialGradient>
<filter id="wax-bev" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">
<feGaussianBlur in="SourceAlpha" stdDeviation="3.2" result="b0"/>
<feTurbulence type="fractalNoise" baseFrequency=".07" numOctaves="2" seed="4" result="n"/>
<feComposite in="b0" in2="n" operator="arithmetic" k2="1" k3=".22" result="b"/>
<feSpecularLighting in="b" surfaceScale="5" specularConstant=".55" specularExponent="14" lighting-color="#ffd8c8" result="s"><feDistantLight azimuth="235" elevation="44"/></feSpecularLighting>
<feComposite in="s" in2="SourceAlpha" operator="in" result="s2"/>
<feComposite in="SourceGraphic" in2="s2" operator="arithmetic" k2="1" k3=".8"/></filter>
<filter id="wax-emb" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">
<feGaussianBlur in="SourceAlpha" stdDeviation=".8" result="b"/>
<feSpecularLighting in="b" surfaceScale="2.4" specularConstant=".95" specularExponent="20" lighting-color="#ffd2c2" result="s"><feDistantLight azimuth="235" elevation="36"/></feSpecularLighting>
<feComposite in="s" in2="SourceAlpha" operator="in" result="s2"/>
<feOffset in="SourceAlpha" dx="1" dy="1.3" result="o"/><feGaussianBlur in="o" stdDeviation=".8" result="ob"/>
<feFlood flood-color="#2a0306" flood-opacity=".6"/><feComposite in2="ob" operator="in" result="sh"/>
<feMerge><feMergeNode in="sh"/><feMergeNode in="SourceGraphic"/><feMergeNode in="s2"/></feMerge></filter>
<symbol id="seal" viewBox="-62 -62 124 124">
<path d="{wax}" fill="url(#wax-g)" filter="url(#wax-bev)"/>
<circle r="35" fill="url(#wax-w)"/>
<g fill="#821820" stroke="#821820" filter="url(#wax-emb)">
<circle r="35" fill="none" stroke-width="2.6"/>
<circle r="30" fill="none" stroke-width="1.5" stroke-dasharray="0 3.6" stroke-linecap="round"/>
<use href="#m-mark" x="{-mw/2:.2f}" y="{-mh/2 + 1:.2f}" width="{mw}" height="{mh:.2f}" stroke="none"/>
</g>
<ellipse cx="-22" cy="-29" rx="9" ry="3.2" transform="rotate(-38 -22 -29)" fill="#ffe3d6" opacity=".12"/>
</symbol></defs></svg>'''
print(sprite.replace('\n', ''))
