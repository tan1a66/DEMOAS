# potrace per gruppo e livello di tono -> facade.svg (unità = px della foto ritagliata, 924×818)
import numpy as np, subprocess, re, sys, os
from PIL import Image
from groups import masks, H, W
U = 4
up = np.load('up.npy')
SM = float(os.environ.get('SMOOTH', '0'))
if SM: 
    from scipy import ndimage as nd
    up = nd.gaussian_filter(up, SM)
UU = int(os.environ.get('UU', '4'))
if UU != U:
    up = np.asarray(Image.fromarray(up.astype(np.float32), 'F').resize((W * UU, H * UU), Image.BILINEAR))
    U = UU
TH, CUM = [float(v) for v in os.environ.get('TH', '0.17,0.5,0.92').split(',')], [float(v) for v in os.environ.get('CUM', '0.3,0.64,0.98').split(',')]   # soglie sulla densità e opacità cumulative dell'inchiostro
LEVELS, prev = [], 0.0
for th, c in zip(TH, CUM):
    LEVELS.append((th, round(1 - (1 - c) / (1 - prev), 3)))
    prev = c
TURDS = [int(v) for v in (sys.argv[1] if len(sys.argv) > 1 else '3').split(',')] * 3
OPT = sys.argv[2] if len(sys.argv) > 2 else '0.35'
ALPHA = sys.argv[3] if len(sys.argv) > 3 else '1.0'
UNIT = sys.argv[4] if len(sys.argv) > 4 else '10'
g = masks()
gu = np.repeat(np.repeat(g, U, 0), U, 1)
ORDER = ['walls', 'sidewalk', 'planters', 'win_l', 'win_r', 'door', 'plants', 'sign']
os.makedirs('pt', exist_ok=True)
out = {}
for name in ORDER:
    out[name] = []
    for li, (th, al) in enumerate(LEVELS):
        m = (up > th) & (gu == name)
        Image.fromarray(((~m) * 255).astype(np.uint8)).convert('1').save(f'pt/{name}_{li}.pbm')
        svg = subprocess.run(['potrace', '-b', 'svg', '--flat', '-u', UNIT, '-t', str(TURDS[li]), '-O', OPT, '-a', ALPHA,
                              f'pt/{name}_{li}.pbm', '-o', '-'], capture_output=True, text=True).stdout
        ds = re.findall(r' d="([^"]+)"', svg)
        d = ' '.join(ds)
        d = re.sub(r'\s+', ' ', d).strip()
        out[name].append((al, d))
# trasformazione di potrace (-u 10, y in su) -> px della foto
tf = f'matrix({1 / (int(UNIT) * U)} 0 0 {-1 / (int(UNIT) * U)} 0 {H})'
parts = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}"><rect width="{W}" height="{H}" fill="#F2E8DA"/><g fill="#4A3328" transform="{tf}">']
total = 0
for name in ORDER:
    parts.append(f'<g id="f-{name}">')
    for al, d in out[name]:
        total += len(d)
        parts.append(f'<path fill-opacity="{al}" d="{d}"/>')
    parts.append('</g>')
parts.append('</g></svg>')
open('facade.svg', 'w').write(''.join(parts))
import json
json.dump({k: [[al, d] for al, d in v] for k, v in out.items()}, open('facade_paths.json', 'w'))
print('caratteri dei tracciati', total, {k: sum(len(d) for _, d in v) for k, v in out.items()})
