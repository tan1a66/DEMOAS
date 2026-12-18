"""Mappe di profondità dei render, per farli diventare tridimensionali (leggero movimento di camera).

Uso: python3 somo/tools/prepara_profondita.py nome1 nome2 ...   (nomi delle immagini in public/img, senza .jpg)
Modello: Depth Anything V2 (Base), gira in locale sul computer: le immagini non vanno a servizi esterni.
Dipendenze: torch, transformers, pillow, numpy, scipy.
Scrive somo/public/profondita/<nome>.png (bianco = vicino).
"""
import pathlib, sys
import numpy as np
from PIL import Image
from scipy.ndimage import median_filter
from transformers import pipeline

root = pathlib.Path(__file__).resolve().parent.parent
stima = pipeline("depth-estimation", model="depth-anything/Depth-Anything-V2-Base-hf", device="cpu")
for nome in sys.argv[1:]:
    im = Image.open(root / "public" / "img" / f"{nome}.jpg").convert("RGB")
    d = np.asarray(stima(im)["predicted_depth"].squeeze().numpy(), np.float32)
    d = np.asarray(Image.fromarray(d).resize(im.size, Image.BICUBIC))
    lo, hi = np.percentile(d, 1), np.percentile(d, 99.5)
    d = np.clip((d - lo) / (hi - lo), 0, 1)
    d = median_filter(d, 5)
    Image.fromarray((d * 255).round().astype(np.uint8), "L").save(root / "public" / "profondita" / f"{nome}.png", optimize=True)
    print(nome, im.size)
