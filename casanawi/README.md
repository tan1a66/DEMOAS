# CASA NÄWI — demo (proposta Alessia Studio)

Demo del sito di Casa Näwi, salón de belleza a Cuauhtémoc, Chihuahua, **già aperto** (spa e
barra de café arrivano più avanti). **Non è il sito ufficiale** (`noindex`). Testi in spagnolo del Messico,
registro "tú". Pensata prima per iPhone, curata allo stesso modo su desktop.

```bash
cd casanawi
npm install
npm run dev            # http://127.0.0.1:5190   (?static = senza animazioni, ?hq = qualità fissa)
npm run build          # sito in dist/ (per Vercel)
npm run build:preview  # UN solo file: dist-preview/index.html (si apre con doppio clic)
```

## Stato: passi 3 e 4 fatti (in revisione)
1. ~~Riepilogo delle demo precedenti~~
2. ~~Prima schermata + logo dipinto~~
3. **Facciata vettorializzata che diventa il menù** ← fatto
4. **Pagine segnaposto (Nuestra historia, Servicios, Reserva, Contacto) e footer** ← fatto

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
3. **La camera si allontana e il logo diventa l'insegna dell'edificio.** Il muro vino diventa
   carta crema: il papel si apre dal centro con un bordo sfrangiato. Davanti al bordo il vino si
   diluisce verso terracotta, come pigmento che l'acqua schiarisce; il logo dorato passa a
   inchiostro seppia poco prima che arrivi la carta.
4. **La facciata si disegna in inchiostro seppia**, dalla porta verso l'esterno: finestre, muri,
   fioriere, marciapiede. Alla fine crescono i cactus, dal basso. Ogni pixel ha il suo momento
   (`facade-field.png`) e il fronte dell'inchiostro è un po' più scuro, ancora bagnato. Sopra
   compare "Te esperamos" (corsivo), sotto "Cuauhtémoc, Chihuahua" (maiuscoletto).
   - L'ultimo tratto lo disegna lo shader. Poi subentra lo stesso disegno in SVG (più nitido)
     con una dissolvenza esatta: lo shader lascia solo l'inchiostro che manca, così la somma
     delle due immagini non si scurisce e non si schiarisce.

## La facciata come menù
- È **il disegno originale vettorializzato** (`src/art/facade.svg`, non ridisegnato a mano), in
  gruppi separati: muri e cornici, insegna, porta con lunetta, finestre con tende, fioriere,
  cactus e agavi, marciapiede. Gli script stanno in `tools/facade/` (vedi il README lì).
- Le destinazioni:

  | Elemento della facciata | Pagina |
  |---|---|
  | Insegna | NUESTRA HISTORIA |
  | Finestra sinistra | SERVICIOS |
  | Porta centrale | RESERVA (un po' più in evidenza, in terracotta) |
  | Finestra destra | CONTACTO |

  Le etichette sono in maiuscoletto spaziato, sempre visibili anche su telefono, su una
  pastiglia crema con un'**aura che pulsa piano** (una dopo l'altra) per invitare al clic;
  senza movimento l'aura resta ferma.
- **Hover / focus**:
  - l'arco si accende di una luce calda da dentro;
  - le linee del suo gruppo si ingrossano appena;
  - sotto l'etichetta si disegna una linea sottile.
- **Clic**: la camera vola dentro l'arco e passa un velo di carta. Si arriva alla pagina
  (`#/historia`, `#/servicios`, `#/reserva`, `#/contacto`, link diretti compresi). Tornando, la
  camera esce dall'arco fino a vedere tutta la facciata.
- Nelle pagine c'è un piccolo menù fisso: monogramma (torna alla facciata) + le 4 voci. Il
  pulsante WhatsApp flottante compare dopo l'apertura.

## Pagine
- **Nuestra historia**: si scorre in verticale, normale, ma **la pagina corre in orizzontale**
  (una striscia fissa che scorre di lato, con una piccola sosta su ogni pannello per leggere e
  una linea di avanzamento in basso). I pannelli:
  1. "¿Y por qué Casa?": un **arco di casa disegnato a matita** (doppia linea, tratteggio, soglia,
     lampada che si accende) con dentro il titolo; intorno *cálido*, *cercano*, *detalles* e la
     frase "Casa Näwi es más que un spa…" scorrono a velocità diverse (parallasse);
  2. "¿Y por qué Näwi?": si conta in náhuatl (*ce, ome, eyi, näwi*) e *cuatro* è in corsivo;
  3. la **ruota dei quattro elementi** entra rotolando da destra e si ferma; a ogni pannello
     (Tierra, Agua, Aire, Fuego) gira di un quarto, lo spicchio in alto si ingrandisce, si colora
     di vino e il suo disegno si traccia;
  4. alla fine i quattro si uniscono ("Cuando los cuatro están en equilibrio, tú también.") e il
     sigillo di ceralacca al centro si preme di nuovo.

  I disegni degli elementi sono quelli di Casa Näwi, ricalcati dal loro post (`tools/elements/`).
  Senza movimento (o senza JavaScript) tutto sta in colonna e la ruota è ferma. Dopo la striscia:
  Jaqueline in bianco e nero dentro un arco, con la frase dei valori.
- **Servicios**: **una carta da bistrot francese disegnata a matita**, su carta crema con grana:
  doppia cornice a grafite, angoli a ricciolo, in testa l'insegna della facciata (CASA NÄWI con
  l'arco), "La carta de la casa", AGENDA *tu cita*.
  - **scritta "a mano"**: stesso carattere (Cormorant), ma ogni lettera è appena girata,
    spostata e ridimensionata (`src/ui/hand.js`, sempre uguale, non a caso a ogni visita) e
    l'inchiostro non è pieno: una maschera di grana e di "pressione" fa sì che la carta se ne
    mangi un po' (`mix-blend-mode: multiply`). È una maschera e non un filtro SVG perché su
    Safari i filtri sul testo HTML possono venire sfocati. Il testo vero resta per i lettori di
    schermo;
  - Pedicure, Manicure, Cejas, Pestañas, Maquillaje, con puntini guida e "Agendar": ognuno porta
    alla Reserva con quel servizio già scelto;
  - più in basso, nella stessa carta, *Muy pronto*: Faciales, Spa, Barra de café, ognuno con
    "Avísame" (messaggio WhatsApp);
  - in fondo alla carta i cactus e l'agave della facciata (ricalcati dal disegno, a matita);
  - la foto delle bevande come una polaroid sotto la carta (su desktop accanto).
- **Reserva** ("Agenda tu cita"):
  - uno o più servizi (per Pestañas anche lo stile: curva C, cat eye o "ayúdame a elegir"), il giorno nelle prossime tre settimane
    (domenica chiusa), l'ora tra quelle libere, il nome;
  - il messaggio si compone mentre si sceglie e si vede com'è, come una lettera. Quando ha
    servizio, giorno, ora e nome, ci si imprime sopra un sigillo di ceralacca rossa con la Ñ;
    "Enviar por WhatsApp" lo apre
    in WhatsApp. È una richiesta: Casa Näwi conferma per WhatsApp (non c'è un sistema di appuntamenti).
- **Contacto**:
  - Cuauhtémoc, Chihuahua ("Escríbenos y te mandamos la ubicación");
  - orario (lo stesso della Reserva);
  - Instagram @casanawi.mx;
  - WhatsApp.
- **Footer**: monogramma, Instagram, "Demo por Alessia Studio".

## Struttura
- `index.html`: splash (nome come tracciato), testo per i lettori di schermo.
- `src/art/monogram.json`: il monogramma ricalcato (un solo tracciato + i due punti) e le zone
  che dividono N e germoglio per l'animazione. Il plugin in `vite.config.js` lo trasforma in SVG
  dentro `index.html` al posto di `<!--MONOGRAM-->`.
- `src/critical.css`: stile e animazione della prima schermata, incorporati nell'HTML dallo stesso plugin.
- `src/main.js`: linea del tempo dello scroll (GSAP ScrollTrigger; Lenis solo con mouse o
  trackpad, sul telefono lo scroll nativo), camera, "Saltar intro", versione statica.
- `src/art/facade.js`: misure della facciata, posizione dell'insegna e i quattro archi (zona
  cliccabile, etichetta, luce, punto verso cui vola la camera).
- `src/ui/facade-nav.js`: la facciata-menù (SVG in linea, luce, volo).
- `src/ui/pages.js`: le pagine, il velo tra una e l'altra, i link diretti.
- `src/ui/nawi.js`: la Historia orizzontale (striscia, parallasse) e la ruota dei quattro elementi.
- `src/ui/booking.js`: "Agenda tu cita" (calendario, ore, messaggio) e i link "Agendar" della carta.
- `src/ui/hand.js`: le lettere "a mano" della carta (`data-hand`).
- `src/ui/schedule.js`: **l'orario** (vale per la Reserva e per Contacto).
- `src/ui/wa.js`: **il numero di WhatsApp**.
- `src/img/`: le foto (ritagliate dagli screenshot ricevuti). `pestanas.jpg` (prima/dopo) per ora
  non è usata.
- `tools/facade/`: vettorializzazione della facciata.
- `tools/elements/`: ricalco dei quattro elementi dal loro post, la ruota e il sigillo di
  ceralacca (`seal.py`, che usa il monogramma); come è fatta la vignetta di cactus della carta.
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
  calligrafico) solo per parole singole ("cuatro", "tu cita", "Muy pronto"). Tutti OFL, serviti dal sito.

## Movimento e accessibilità
- Easing lenti (`power3`, `expo`, `sine`), mai elastici; una sola cosa intensa per volta.
- `prefers-reduced-motion` (o `?static`): splash fermo e, scorrendo, prima il logo già dipinto e
  asciutto, poi la facciata già disegnata. Niente volo: le pagine si aprono con un velo breve.
- Senza WebGL: logo in SVG, la carta arriva con una dissolvenza e la facciata compare sfumando.
- Chi torna vede "Saltar intro" prima (`localStorage`).
- Cursore: piccolo cerchio dorato solo con il mouse.
- Su iPhone: `svh`/`lvh`, nessun salto quando appare o sparisce la barra di Safari, DPR limitato a 2.

## Da fare / da confermare
- **File originali**: il monogramma è ricalcato dalla foto del telefono. Il logo ad arco è una
  ricostruzione vettoriale dagli screenshot. La facciata è vettorializzata dal post "Coming soon"
  (≈ 900 px di larghezza): con `facade.png` originale il tratto verrebbe molto più nitido (vedi
  `tools/facade/README.md`). Anche le foto (Jaqueline, ciglia, bevande) sono ritagliate da
  screenshot: con gli originali si sostituiscono in `src/img/` con lo stesso nome.
- **WhatsApp**: numero segnaposto (`5210000000000`) finché non arriva quello vero. Si cambia
  solo in `src/ui/wa.js` (gli `href` in `index.html` servono solo senza JavaScript).
- **Orario**: segnaposto (lunedì–venerdì 10–19, sabato 10–15, domenica chiuso, un appuntamento
  ogni ora). Si cambia solo in `src/ui/schedule.js`.
- **Náhuatl**: "ce, ome, eyi, näwi" (uno, due, tre, quattro) e i significati degli elementi
  sono da confermare con loro.
- **Indirizzo**: per ora "Escríbenos y te mandamos la ubicación"; con l'indirizzo vero si mette
  in Contacto (con un link a Maps).
- **Descrizioni della carta** (una riga sotto ogni servizio): scritte da noi, da far rivedere.

## Anteprima del link
- `public/og-fachada.jpg` (1200×630): la facciata in inchiostro seppia su carta crema, "Te
  esperamos" in corsivo, "Cuauhtémoc, Chihuahua", doppia cornice a matita come la carta di
  Servicios, una luce calda dietro la porta. Si rifà con `npm run og` (`scripts/og.cjs`, tutto
  vettoriale da `src/art/facade.svg`, senza WebGL).
- `favicon.svg`, `favicon-32.png` e `apple-touch-icon.png` (monogramma oro su vino, `npm run icons`).
  Nel file unico (`build:preview`) le due favicon sono incorporate.
- I tag in `index.html` puntano a `https://casanawi-alessiastudio.vercel.app/`: se il progetto
  Vercel ha un altro nome, cambiare l'indirizzo lì.

**Per pubblicare su Vercel** (perché l'anteprima abbia l'immagine, `og-fachada.jpg` deve stare
sul sito accanto a `index.html`):
- meglio: importare il repository con *Root Directory* = `casanawi` (`vercel.json` fa già la
  build e pubblica `dist/`, immagine e icone comprese);
- oppure caricare **tutta la cartella** `dist/` (dopo `npm run build`) o `dist-preview/` (dopo
  `npm run build:preview`), non solo il file `index.html`.

WhatsApp, Facebook e gli altri ricordano a lungo l'anteprima di un indirizzo: dopo aver
pubblicato, per vederla subito si può condividere `…vercel.app/?v=2` oppure chiedere a Facebook
di rileggerla dal suo *Sharing Debugger*.
