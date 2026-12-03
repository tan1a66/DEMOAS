# Densità d'inchiostro dalla foto della facciata: carta normalizzata, overlay di Instagram tolti
import numpy as np
from PIL import Image
from scipy import ndimage as nd
im = np.asarray(Image.open('src.png').convert('RGB'), float) / 255
H, W, _ = im.shape
L = im @ np.array([0.299, 0.587, 0.114])
# carta: massimo locale levigato (l'inchiostro è più scuro della carta)
bg = nd.maximum_filter(nd.median_filter(L, 5), 31)
bg = nd.gaussian_filter(bg, 12)
n = np.clip(L / bg, 0, 1.2)
print('carta', np.percentile(bg, [5, 50, 95]).round(3), 'n', np.percentile(n, [1, 5, 25, 50]).round(3))
d = np.clip((0.985 - n) / (0.985 - 0.30), 0, 1)
# overlay: bolla + avatar in basso a sinistra, barra di scorrimento a destra
yy, xx = np.mgrid[0:H, 0:W]
mask = ((xx < 132) & (yy > 728)) | ((xx > 904) & (yy > 400) & (yy < 570))
d[mask] = 0
np.save('d.npy', d)
Image.fromarray((255 - d * 255).astype(np.uint8)).save('d.png')
print(W, H, 'ink>0.2', (d > 0.2).mean().round(3), 'ink>0.5', (d > 0.5).mean().round(3))
