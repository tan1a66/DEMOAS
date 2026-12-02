"""Prepara il modello di mano reale (GLB) per il sito: geometria leggera già posizionata + due texture.

    python3 scripts/process-hand.py percorso/female_hand.glb

Uscita in src/assets/hand/:
  hand.bin        posizioni, normali, tangenti, uv (float32) + indici (uint16)
  hand.json       conteggi e note
  hand-albedo.jpg pelle in bianco e nero con l'occlusione incorporata
  hand-normal.jpg rilievo della pelle (pieghe, pori)

Il modello viene specchiato (pollice a sinistra, come nel logo), centrato sul palmo e scalato
alle unità della scena (mano piccola, nebbia e luci restano allineate).
Richiede Python 3 con numpy e Pillow.

Modello originale: "Female hand" di deep3dstudio (Sketchfab), licenza CC BY-NC 4.0:
uso NON commerciale e con attribuzione. Per la pubblicazione serve il permesso dell'autore.
"""
import json
import struct
import sys
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent.parent / 'src' / 'assets' / 'hand'
TEX = 1536  # lato delle texture

# allineamento: palmo (centro) -> origine, polso ~ -0.45, punta del medio ~ 1.35 (unità della scena)
SCALE = 0.111
CENTER = np.array([-0.6, 12.5, 2.24])  # nello spazio del modello (dopo la matrice del nodo radice)
WRIST_Y, FADE_END_Y = 8.6, 3.2  # il polso sfuma verso il basso


def read_glb(path):
    b = path.read_bytes()
    off, chunks = 12, []
    while off < len(b):
        clen, _ = struct.unpack('<I4s', b[off:off + 8])
        chunks.append(b[off + 8:off + 8 + clen])
        off += 8 + clen
    return json.loads(chunks[0]), chunks[1]


def accessor(g, binc, i):
    ct = {5126: np.float32, 5123: np.uint16, 5125: np.uint32}
    nc = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
    a = g['accessors'][i]
    bv = g['bufferViews'][a['bufferView']]
    dt, n = ct[a['componentType']], nc[a['type']]
    size = np.dtype(dt).itemsize * n
    stride = bv.get('byteStride', 0) or size
    start = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    raw = np.frombuffer(binc, np.uint8, stride * a['count'], start).reshape(a['count'], stride)
    return raw[:, :size].copy().view(dt).reshape(a['count'], n)


def image(g, binc, tex_index):
    img = g['images'][g['textures'][tex_index]['source']]
    bv = g['bufferViews'][img['bufferView']]
    data = binc[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
    return Image.open(BytesIO(data))


def main():
    g, binc = read_glb(SRC)
    prim = g['meshes'][0]['primitives'][0]
    at = prim['attributes']
    P = accessor(g, binc, at['POSITION']).astype(np.float64)
    N = accessor(g, binc, at['NORMAL']).astype(np.float64)
    T = accessor(g, binc, at['TANGENT']).astype(np.float64)
    UV = accessor(g, binc, at['TEXCOORD_0']).astype(np.float64)
    I = accessor(g, binc, prim['indices']).reshape(-1).astype(np.int64)

    M = np.array(g['nodes'][0]['matrix']).reshape(4, 4).T
    R = M[:3, :3]
    P = P @ R.T + M[:3, 3]
    N = N @ R.T
    T[:, :3] = T[:, :3] @ R.T

    fade = np.clip((P[:, 1] - FADE_END_Y) / (WRIST_Y - FADE_END_Y), 0, 1)
    fade = fade * fade * (3 - 2 * fade)

    # specchio (pollice a sinistra), centro sul palmo, scala della scena
    mirror = np.array([-1.0, 1.0, 1.0])
    P = (P - CENTER) * mirror * SCALE
    N = N * mirror
    T[:, :3] = T[:, :3] * mirror
    T[:, 3] = -T[:, 3]
    I = I.reshape(-1, 3)[:, ::-1].reshape(-1)  # lo specchio inverte il verso dei triangoli

    OUT.mkdir(parents=True, exist_ok=True)
    n = len(P)
    blob = b''.join(
        a.astype(np.float32).tobytes() for a in (P, N, T, UV, fade.reshape(-1, 1))
    ) + I.astype(np.uint16).tobytes()
    (OUT / 'hand.bin').write_bytes(blob)
    (OUT / 'hand.json').write_text(json.dumps({
        'count': n,
        'indices': int(len(I)),
        'layout': 'position f32x3, normal f32x3, tangent f32x4, uv f32x2, fade f32x1, index u16',
        'credit': 'Female hand, deep3dstudio (Sketchfab), CC BY-NC 4.0',
    }, indent=1))

    # pelle in bianco e nero: luminanza della foto, normalizzata (pelle media ~0.8) e occlusione incorporata
    diffuse = np.asarray(image(g, binc, 0).convert('RGB').resize((TEX, TEX), Image.LANCZOS), dtype=np.float64) / 255
    lum = diffuse @ np.array([0.2126, 0.7152, 0.0722])
    lum = lum / np.median(lum) * 0.8
    occ_tex = g['materials'][0].get('occlusionTexture')
    if occ_tex:
        ao = np.asarray(image(g, binc, occ_tex['index']).convert('RGB').resize((TEX, TEX), Image.LANCZOS), dtype=np.float64)[..., 0] / 255
        lum = lum * (ao ** 0.6)
    Image.fromarray(np.clip(lum * 255, 0, 255).astype(np.uint8), 'L').save(OUT / 'hand-albedo.jpg', quality=84, optimize=True)

    normal = image(g, binc, g['materials'][0]['normalTexture']['index']).convert('RGB').resize((TEX, TEX), Image.LANCZOS)
    normal.save(OUT / 'hand-normal.jpg', quality=88, subsampling=0, optimize=True)

    for f in sorted(OUT.iterdir()):
        print(f'{f.name:18s} {f.stat().st_size / 1024:8.1f} KB')
    print('vertici', n, 'triangoli', len(I) // 3)


if __name__ == '__main__':
    main()
