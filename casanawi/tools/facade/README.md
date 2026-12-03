# Vettorializzazione della facciata

Questi script producono `src/art/facade.svg` (il disegno, in gruppi) e `src/art/facade-field.png`
(il momento in cui l'inchiostro arriva su ogni pixel, per lo shader). Il disegno è **ricalcato**,
non ridisegnato: ogni tratto viene dall'immagine.

Servono Python 3 con numpy, scipy e Pillow, `potrace` e Playwright (solo per `raster.cjs`).
Gli script lavorano nella cartella in cui si lanciano.

## Sorgente attuale
È il post "Coming soon" di Instagram: uno screenshot ritagliato a 924 px di larghezza, salvato come
`src.png`. Non è nel repository. Per questo `ink.py` e `clean.py` tolgono gli overlay di Instagram
(bolla e avatar in basso a sinistra, barra di scorrimento) e prolungano la diagonale del
marciapiede che la bolla copriva.

Con il file originale `facade.png` basta ritagliarlo togliendo la scritta "Coming soon" e il testo
in basso. Poi si saltano le maschere degli overlay in `ink.py` e il passo 2 di `clean.py`, e si
rivedono le coordinate di `groups.py`, `SIGN_BOX` e `ARCHES` (in `src/art/facade.js`). Il tratto
verrebbe molto più nitido.

## Passi
```bash
python3 ink.py          # densità d'inchiostro (carta normalizzata)            -> d.npy
python3 clean.py        # taglio, overlay tolti, diagonale prolungata          -> dc.npy
python3 sharpen.py 0.85 10   # ×4 + deconvoluzione Richardson–Lucy             -> up.npy
SMOOTH=1.5 UU=3 TH=0.075,0.18,0.48,0.88 CUM=0.15,0.36,0.72,1.0 \
  python3 trace.py 14,11,14,9 1.0 1.2 1   # potrace per gruppo e tono        -> facade_paths.json
python3 build_svg.py facade_paths.json ../../src/art/facade.svg
node raster.cjs ../../src/art/facade.svg k5.png 924 818 2
python3 field.py        # onde di disegno per gruppo                           -> facade-field.png
cp facade-field.png ../../src/art/
```

Le opzioni di `trace.py` sono queste:

- **Quattro livelli di tono.** Ogni livello ha una soglia sulla densità (`TH`) e un'opacità
  cumulativa (`CUM`). Così le mezzetinte del tratteggio restano leggere, come nell'originale: il
  tono medio coincide entro 2–3/255.
- **Pulizia delle macchie.** `turdsize` per livello, nel primo argomento.
- **Ottimizzazione delle curve.** `-O 1.0` e `-a 1.2`, nel secondo e terzo argomento.

`groups.py` definisce i gruppi:

- muri;
- marciapiede;
- fioriere;
- finestra sinistra e finestra destra;
- porta;
- cactus e agavi;
- insegna.

`field.py` decide l'ordine del disegno:

1. la porta;
2. le finestre;
3. i muri, insieme alle fioriere;
4. il marciapiede;
5. alla fine i cactus, che crescono dal basso.
