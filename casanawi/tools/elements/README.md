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

## Vignetta della carta (Servicios)
```bash
python3 vignette.py piante.png > vignette.svgfrag
```
I cactus e l'agave in fondo alla carta di Servicios vengono dalla facciata: `piante.png` è il
gruppo `#f-plants` di `src/art/facade.svg` disegnato in nero su bianco, viewBox `140 436 150 196`,
a 1200×1568 px. Lo script toglie la linea del davanzale che attraversa le piante, ritaglia il
cactus alto e il muro, arrotonda la cima del cactus piccolo e ricalca con potrace. Il risultato
(`<svg class="menu__vig">`) va al suo posto in `index.html`. La grana a matita la dà il filtro
`#pencil-fill`.
