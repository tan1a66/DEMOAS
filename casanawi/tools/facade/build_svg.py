# facade_paths.json -> src/art/facade.svg (gruppi con id, inchiostro = currentColor)
# uso: python3 build_svg.py facade_paths.json ../../src/art/facade.svg
import json, sys, re
p = json.load(open(sys.argv[1]))
U = 3
ORDER = ['walls', 'sidewalk', 'planters', 'win_l', 'win_r', 'door', 'plants', 'sign']
out = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 924 818">',
       f'<g fill="currentColor" transform="matrix({1/U:.6f} 0 0 {-1/U:.6f} 0 818)">']
for k in ORDER:
    out.append(f'<g id="f-{k.replace("_", "-")}">')
    for al, d in p[k]:
        if not d: continue
        d = re.sub(r" -", "-", d); d = re.sub(r"([a-zA-Z]) ", r"\1", d)
        out.append(f'<path opacity="{al:.3g}" d="{d}"/>')
    out.append('</g>')
out.append('</g></svg>')
s = ''.join(out)
open(sys.argv[2], 'w').write(s)
print(len(s))
