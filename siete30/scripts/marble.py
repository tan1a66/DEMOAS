# Mármol negro con vetas doradas (procedural) -> src/assets/marble.webp
# python3 scripts/marble.py
import numpy as np
from PIL import Image

W, H = 1600, 1000
rng = np.random.default_rng(730)

def value_noise(w, h, cell):
    gw, gh = w // cell + 2, h // cell + 2
    g = rng.random((gh, gw))
    ys, xs = np.mgrid[0:h, 0:w] / cell
    x0, y0 = xs.astype(int), ys.astype(int)
    fx, fy = xs - x0, ys - y0
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy)
    a = g[y0, x0]; b = g[y0, x0 + 1]; c = g[y0 + 1, x0]; d = g[y0 + 1, x0 + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy

def fbm(w, h, base, octaves=6):
    out = np.zeros((h, w)); amp = 1.0; tot = 0
    for o in range(octaves):
        out += value_noise(w, h, max(2, int(base / 2 ** o))) * amp
        tot += amp; amp *= 0.5
    return out / tot

n1 = fbm(W, H, 420)
n2 = fbm(W, H, 260)
ys, xs = np.mgrid[0:H, 0:W]
# vetas diagonales (mismo ángulo que el corte) deformadas por ruido
t = (xs * 0.62 - ys * 1.0) / 260.0
v1 = 1 - np.abs(np.sin(t * np.pi + n1 * 9.0))
v2 = 1 - np.abs(np.sin((xs * 0.3 + ys * 0.9) / 140.0 * np.pi + n2 * 12.0))
veins = np.clip(v1, 0, 1) ** 26 + 0.55 * np.clip(v2, 0, 1) ** 40
fine = fbm(W, H, 60, 4)
cloud = fbm(W, H, 700, 5)

base = np.stack([np.full((H, W), c) for c in (14, 13, 13)], -1).astype(float)
base += (cloud[..., None] - 0.5) * np.array([22, 20, 18]) + (fine[..., None] - 0.5) * 8
gold = np.array([201, 166, 107], float)
img = base * (1 - veins[..., None] * 0.85) + gold * veins[..., None] * 0.85
img = np.clip(img, 0, 255).astype(np.uint8)
Image.fromarray(img).save('src/assets/marble.webp', 'WEBP', quality=72, method=6)
print('ok')
