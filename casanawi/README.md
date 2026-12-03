# CASA NÄWI — demo (proposta Alessia Studio)

Demo del sito di Casa Näwi, salón de belleza, spa e barra de café che apre **muy pronto** a
Cuauhtémoc, Chihuahua. **Non è il sito ufficiale** (`noindex`). Testi in spagnolo del Messico,
registro "tú". Pensata prima per iPhone, curata allo stesso modo su desktop.

```bash
cd casanawi
npm install
npm run dev            # http://127.0.0.1:5190   (?static = senza animazioni, ?hq = qualità fissa)
npm run build          # sito in dist/ (per Vercel)
npm run build:preview  # UN solo file: dist-preview/index.html (si apre con doppio clic)
```

## Stato: passo 2 di 4 (in revisione su iPhone)
1. ~~Riepilogo delle demo precedenti~~
2. **Prima schermata + logo dipinto** ← fatto, da provare sul telefono
3. Facciata vettorializzata da `facade.png` che diventa il menù
4. Pagine segnaposto (Nuestra historia, Servicios, Reserva, Contacto) e footer

## Apertura
1. **Splash = la loro schermata del telefono**: vino, monogramma dorato, "Casa Näwi". È
   nell'HTML stesso (CSS critico in linea, testo già convertito in tracciati), quindi appare
   subito, senza caricamento. Il monogramma è **ricalcato dalla foto della loro schermata**
   (non ridisegnato a mano): contorni sub-pixel, aste rese verticali, curve di Bézier entro
   0,25 px dal bordo della foto, punti come cerchi perfetti; verificato rifacendo la sfocatura
   della foto e confrontando pixel per pixel. Sta in `src/art/monogram.json`. Entrata ≤ 2 s: i due punti cadono come gocce, la N si disegna
   con un filo d'oro e si riempie, il germoglio cresce foglia per foglia, passa una luce
   dorata. In basso "Desliza" con la linea verticale; in alto "Saltar intro".
2. **Il logo ad arco dipinto da un pennello invisibile**, guidato dallo scroll, tratto per
   tratto nell'ordine vero del disegno: arco, base, punto, foglia centrale, stelo, coppie di
   foglie con le nervature; poi la camera si allontana e il pennello scrive CASA, NAWI e la
   dieresi.
   - Shader WebGL (`src/paint/`): maschera del tratto + rilievo (cordone arrotondato e solchi
     delle setole) + passaggio bagnato → asciutto.
   - Fresca: lucida, con un riflesso che scorre. Asciutta: satinata, un po' più scura e opaca.
     Luce radente che si muove piano sull'intonaco vino; piccola ombra del rilievo.
   - Il frente del pennello è irregolare (setole), le estremità libere si sfrangiano. Niente
     gocce, niente pennello visibile.
   - Tutto dipende solo dalla posizione dello scroll: veloce, indietro o a scatti, il
     risultato è lo stesso.

## Struttura
- `index.html`: splash (nome come tracciato), testo per i lettori di schermo.
- `src/art/monogram.json`: il monogramma ricalcato (un solo tracciato + i due punti) e le zone
  che dividono N e germoglio per l'animazione. Il plugin in `vite.config.js` lo trasforma in SVG
  dentro `index.html` al posto di `<!--MONOGRAM-->`.
- `src/critical.css`: stile e animazione della prima schermata, incorporati nell'HTML dallo stesso plugin.
- `src/main.js`: linea del tempo dello scroll (GSAP ScrollTrigger; Lenis solo con mouse o
  trackpad, sul telefono lo scroll nativo), camera, "Saltar intro", versione statica.
- `src/art/logo.js`: geometria del logo e ordine dei tratti (`ARCH_STROKES`, `LETTER_STROKES`).
- `src/paint/field.js`: calcola sulla CPU, una volta sola, in che momento il pennello passa
  su ogni pixel (≈ 0,2–0,4 s, dopo lo splash).
- `src/paint/paint.js` + `shaders.js`: il rendering. Disegna solo quando qualcosa cambia;
  la qualità si abbassa da sola se il telefono fatica; se il contesto WebGL si perde o non
  c'è WebGL, si usa `src/art/fallback.js` (logo SVG).
- `scripts/glyphs.mjs`: rigenera i tracciati di "Casa Näwi" (`npm run glyphs`).
- `scripts/icons.cjs`: favicon e apple-touch-icon dal monogramma (`npm run icons`); con `--og`
  anche `og.jpg` (serve `npm run dev` avviato).
- `dev/`: pagine e script di prova (catture con Playwright: `node dev/seq.cjs 390 844 2 /tmp/m`).

## Colori e caratteri
- Vino `#5A0B12` (muro e splash), granate `#3A1214`, oro-crema `#E8CDB0` (pittura, testi),
  terracotta `#B8735E`, sabbia `#D8C5AE`, carta crema `#F2E8DA`, inchiostro seppia `#4A3328`.
  Niente bianco né nero puri.
- **Cormorant Garamond** per titoli e logo, **Manrope** per i testi, **Allura** (corsivo
  calligrafico) solo per parole singole ("cuatro", "Muy pronto"). Tutti OFL, serviti dal sito.

## Movimento e accessibilità
- Easing lenti (`power3`, `expo`, `sine`), mai elastici; una sola cosa intensa per volta.
- `prefers-reduced-motion` (o `?static`): splash fermo e, scorrendo, logo già dipinto e asciutto.
- Chi torna vede "Saltar intro" prima (`localStorage`).
- Cursore: piccolo cerchio dorato solo con il mouse.
- Su iPhone: `svh`/`lvh`, nessun salto quando appare o sparisce la barra di Safari, DPR limitato a 2.

## Da fare / da confermare
- **File originali**: il monogramma è ricalcato dalla foto del telefono; il logo ad arco è ancora
  una ricostruzione vettoriale dagli screenshot ricevuti in chat. Con i file veri (`splash.png`,
  `monogram.png`, `logo-embossed.png`, `facade.png`, `jaqueline.jpg`, `lashes-before-after.jpg`,
  `drinks.jpg`) in `casanawi/assets/`: si ricalcano di nuovo a piena risoluzione, si prende il vino
  esatto da `splash.png` e si vettorializza la facciata (passo 3).
- WhatsApp: numero segnaposto finché non arriva quello vero.
- Indirizzo: "muy pronto".

## Anteprima del link
`public/og.jpg` (1200×630, il logo dipinto), `favicon.svg`, `favicon-32.png` e
`apple-touch-icon.png` (monogramma oro su vino). I tag in `index.html` puntano a
`https://casanawi-alessiastudio.vercel.app/`: se il progetto Vercel ha un altro nome, cambiare
l'indirizzo lì.

**Per pubblicare su Vercel**: importare il repository con *Root Directory* = `casanawi` e nome
progetto `casanawi-alessiastudio` (`vercel.json` fa già la build), oppure caricare la cartella
`dist/` dopo `npm run build`. Se si carica solo il file di `dist-preview/`, il link arriva senza
anteprima.
