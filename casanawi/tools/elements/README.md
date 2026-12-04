# I quattro elementi

I disegni di Tierra, Agua, Aire e Fuego sono **ricalcati** dal post di Casa Näwi, non ridisegnati.

Servono Python 3 con numpy, scipy, scikit-image e Pillow, più `potrace`.

## Ricalco
```bash
python3 trace_el.py post.jpg    # → elements.json
```
`post.jpg` è lo screenshot del post con i quattro elementi. `B` contiene i riquadri di ogni icona
in quella foto: con un'altra immagine vanno rivisti.

Per ogni elemento si fa così:
1. Si calcola la densità del colore dell'icona rispetto alla carta.
2. Si ingrandisce ×8.
3. La forma piena si ottiene con potrace: è quella che si vede.
4. La linea centrale di ogni tratto (scheletro, rami potati) serve da maschera. Lungo quella linea
   il disegno "si traccia" con `stroke-dashoffset`.

## Ruota
```bash
python3 wheel.py ../../index.html
```
Ricostruisce `<div class="wheel">` in `index.html`: i quattro spicchi con grana, bordo inciso e
corona di tacche. Prende le icone dal markup attuale.

## Sigillo di ceralacca
```bash
python3 seal.py ../../src/art/monogram.json > sprite.svg
```
Stampa lo sprite (`<svg class="sprite">` con il simbolo `#seal`) che sta in fondo a `index.html`.
Il sigillo ha:
- il bordo irregolare della cera;
- un rilievo fatto con le luci SVG;
- un anello di puntini;
- la Ñ del monogramma in rilievo.

Si usa con `<svg class="seal"><use href="#seal"/></svg>`.
