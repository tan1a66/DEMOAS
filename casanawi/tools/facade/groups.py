# Gruppi della facciata (coordinate della foto ritagliata, 924×818): solo per separare, niente ridisegno.
import numpy as np
from PIL import Image, ImageDraw
H, W = 818, 924

# cactus colonnari che salgono davanti alle finestre (rettangoli arrotondati generosi)
CACTI = [
    (43, 530, 64, 628), (64, 460, 90, 628), (86, 508, 109, 628), (125, 440, 160, 628), (205, 548, 231, 628),
    (290, 520, 319, 628), (318, 572, 338, 628), (336, 548, 357, 628),
    (573, 566, 595, 628), (604, 496, 633, 628), (632, 569, 652, 628), (711, 542, 738, 628),
    (794, 432, 828, 628), (836, 506, 863, 628), (857, 559, 880, 628),
]
PLANT_ZONES = [(40, 553, 372, 626), (556, 553, 884, 626)]
PLANTERS = [(14, 606, 384, 680), (540, 606, 910, 680)]
SIGN = (376, 52, 550, 224)
DOOR = (368, 228, 556, 660)
WIN_L = (92, 222, 352, 556)
WIN_R = (572, 222, 834, 556)
SIDEWALK_Y = 668

def masks():
    yy, xx = np.mgrid[0:H, 0:W]
    box = lambda b: (xx >= b[0]) & (yy >= b[1]) & (xx < b[2]) & (yy < b[3])
    g = np.full((H, W), 'walls', dtype=object)
    g[box(WIN_L)] = 'win_l'
    g[box(WIN_R)] = 'win_r'
    g[box(DOOR)] = 'door'
    g[box(SIGN)] = 'sign'
    for b in PLANTERS: g[box(b)] = 'planters'
    g[(yy >= SIDEWALK_Y) | ((yy >= 652) & (xx > 384) & (xx < 540))] = 'sidewalk'
    for b in PLANT_ZONES + CACTI: g[box(b)] = 'plants'
    return g

if __name__ == '__main__':
    g = masks()
    cols = {'walls': (200, 200, 200), 'win_l': (120, 160, 255), 'win_r': (120, 200, 255), 'door': (255, 160, 90), 'sign': (255, 90, 90),
            'planters': (180, 140, 90), 'sidewalk': (150, 150, 150), 'plants': (80, 190, 90)}
    d = np.load('dc.npy')
    rgb = np.zeros((H, W, 3))
    for k, c in cols.items(): rgb[g == k] = c
    out = 255 - (255 - rgb) * 0.35
    out = out * (1 - d[..., None] * 0.85)
    Image.fromarray(out.clip(0, 255).astype(np.uint8)).save('groups.png')
