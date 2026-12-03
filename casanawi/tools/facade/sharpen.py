# Riaffila il tratteggio: ingrandimento ×U e deconvoluzione di Richardson–Lucy (sfocatura gaussiana stimata)
import numpy as np, sys
from PIL import Image
from scipy import ndimage as nd
U = 4
SIG = float(sys.argv[1]) if len(sys.argv) > 1 else 0.85   # px della foto
IT = int(sys.argv[2]) if len(sys.argv) > 2 else 10
d = np.load('dc.npy').astype(np.float32)
H, W = d.shape
obs = np.asarray(Image.fromarray(d, 'F').resize((W * U, H * U), Image.BICUBIC)).clip(0, None) + 1e-3
s = SIG * U
est = obs.copy()
for i in range(IT):
    conv = nd.gaussian_filter(est, s)
    est *= nd.gaussian_filter(obs / np.maximum(conv, 1e-4), s)
est = nd.gaussian_filter(est, 0.6)
np.save('up.npy', est.astype(np.float32))
print('percentili', np.percentile(est, [50, 80, 90, 95, 99]).round(3))
crop = est[440 * 2:1200 * 2, 180 * 2:800 * 2] if False else est[int(220 * U):int(560 * U), int(90 * U):int(360 * U)]
Image.fromarray((255 - np.clip(crop, 0, 1) * 255).astype(np.uint8)).resize((crop.shape[1] // 2, crop.shape[0] // 2), Image.LANCZOS).save('sharp_win.png')
