# Enekén Studio — demo 3D (proposta Alessia Studio)

Demo di sito per Enekén Studio (@nkn.studio), Mérida · CDMX. Vite + Three.js + GSAP ScrollTrigger + Lenis.
**Per ora solo uso locale/presentazione: il deploy su Vercel si fa quando lo decide Alessia.**

```bash
cd eneken
npm install
npm run dev            # http://localhost:5173
npm run build:preview  # un solo file: dist-preview/index.html (si apre con doppio clic)
```

Parametri utili nell'URL:
- `?p=0.36` salta a un punto dello scroll (0.36 la home; storia 0.72 / 0.8 / 0.98; contatti 0.98) · `?b=hist|cont` sceglie la strada · `?k=0.3` congela l'entrata
- `?cam=px,py,pz,tx,ty,tz` camera fissa (revisione) · `?norender` prova dello scroll senza disegno
- `?fast` intro accelerata · `?debug` fps e oggetti in console · `?capture` orologio manuale (registrazione video)

## Stato
Ispirazione di esperienza: ORVAE (Undream Studio, Awwwards) — un mondo di architetture sopra le nuvole.
**Tre bastioni** (pianta in `src/gl/layout.js`): si sale dalle nuvole alla **home** (il logo di Enekén fatto con
7 lastre di legno, e sotto solo il nome). Da lì due scale che pulsano di luce: un tocco e si sale.
- [x] **Entrata** — la carta si apre direttamente sulla grande scala che sale dalle nuvole; scrollando si arriva alla home
- [x] **Scale della home** — restano del loro colore; un'aura calda pulsa intorno e invita a toccarle
- [x] **Scroll** — guida tutto e risponde sempre: senza scroll la camera è ferma; un colpo (anche con l'inerzia)
      si ferma sulla tappa successiva, chi continua a scrollare riparte dopo un attimo, un tocco nuovo riparte subito.
      Il volo dopo il tocco su una scala si interrompe scrollando. Dove la strada finisce lo scroll dà sempre un segno: alla
      home le scale si accendono; alla fine di un percorso (le opere, il salotto) chi continua a scrollare riempie
      l'anello della freccia («Sigue para volver») e, quando è pieno, torna al logo di legno
- [x] **Historia** — l'edificio di Enekén ricostruito dal video e dalle foto dello studio (`src/gl/office.js`):
      cemento a vista in casseri di tavole; su strada il bovindo con le veneziane, il portone grigio con le punte,
      l'ingresso rientrato con le palme; sul fianco il vetrocemento 4 × 5 con la finestra, la scala con il parapetto a
      gradoni (parte più indietro e sale alla porta sotto la pensilina), la grata con le ante, la finestra con la grata,
      il finestrone. Il taller è fuori, nascosto dietro l'edificio, su un bastione più grande: un capannone con colonne
      d'acciaio, tetto di lamiera con i lucernari, il fianco in lamiera e sul fondo la gelosia di mattoni; si entra dal
      lato aperto, passando lungo la scala. Tre tappe: 1 fuori, il fianco della scala (il capannone si vede dietro);
      2 nel taller (Miguel Tapia, il ceppo con la testa scolpita, la "I" arrugginita, ceppi, attrezzi); 3 su per la
      scala, nell'ufficio sotto il tetto a falde con l'oblò: gli scaffali zincati con i plastici e i progetti (ogni quadro
      apre la sua galleria). Dentro anche il lungo tavolo chiaro, le sedie bianche, le piante, la vetrata a capanna e la
      sala davanti con il tavolo tondo e la lampada di carta
- [x] **Contactos** — il salotto di Casa Skoura con la piscina, al tramonto
- [x] **Apertura** — sulla scala, prima di salire: «Mérida · CDMX / Arquitectura escultórica» e «Desliza para subir»
- [x] **Caricamento** — il logo si disegna con la carica reale, sotto il contatore 000 → 100
- [x] **Capitoli** — nella storia, sul bordo destro: 01 Historia · 02 El taller · 03 Obras (si toccano per saltare)
- [x] **Testi** — le parole entrano una dopo l'altra; l'etichetta del capitolo si apre da sinistra
- [x] **Cursore** (solo mouse) — punto e anello; sulle scale dice «Subir», sui quadri «Ver» (e il quadro si stacca)
- [x] **Accessibilità e robustezza** — meno movimento per chi lo chiede (`prefers-reduced-motion`), focus visibile,
      testi letti dai lettori di schermo, favicon e anteprima per i social, messaggio con i contatti senza WebGL
- [x] **Prestazioni** — i pezzi statici con lo stesso materiale si uniscono (`src/gl/merge.js`): da ~900 a 35–120
      chiamate di disegno per fotogramma, a parità di immagine
- [x] **Freccia** — fuori dalla home riporta subito al logo di legno (la carta si chiude e si riapre), senza rifare le scale; anche Esc
- [ ] Testi definitivi (per ora segnaposto: li manda Alessia)

## Struttura
- `src/logo-data.js` — il logo ricalcato: 7 forme separate (punto, gambo, 4 foglie, linea di base).
  Generato con `tools/trace_logo.py` dallo screenshot del profilo. Quando arriva il vettoriale originale basta sostituire i `d`.
- `src/gl/stool.js` — lo sgabello di tre tondi di legno
- `src/gl/sky.js` — cielo con nuvole
- `src/gl/courtyard.js` — Casa Skoura (misure dalla foto cenitale, poi ingrandita di `PIT_K`) e lo studio (`STUDIO`: posizione del bastione)
- `src/gl/world.js` — il castello: basamenti, scale (curve a gradini uguali), bastione dello studio, piazze, torri, mare di nuvole
- `src/gl/office.js` — l'edificio della storia (dal video): taller, ufficio, parete dei progetti · `src/gl/obras.js` — i progetti e le loro foto
- `src/gl/sculpture.js` — la scultura: il logo di Enekén fatto con 7 lastre di legno (contorni levigati), il punto su un perno d'acciaio
- `src/gl/plants3d.js` — piante e alberi veri (Poly Haven: anthurium, calathea, felce, pachira; CC0) · `tools/gltf2glb.py` li impacchetta in .glb
- `src/gl/water.js` — onde (GPU), superficie con rifrazione del vaso, riflesso del cielo, gocce
- `src/gl/plants.js` — piante tropicali instanziate · `src/gl/textures.js` — texture Poly Haven + gobo disegnati a mano
- `src/gl/director.js` — regia: percorso della camera (Hermite tra punti di passaggio, ferma sulle tappe) guidato dallo scroll
- `src/main.js` — caricamento, UI, scroll con tappe obbligatorie (Lenis `virtualScroll`)
- `src/gl/core.js` — renderer, qualità mobile/desktop, patch dei materiali (ombre di palma, chukum triplanare, caustiche, grana)

## Fonti e licenze
- Texture: Poly Haven (CC0) — `clay_plaster`, `clean_pebbles`, `rough_wood`; cielo `kloofendal_48d_partly_cloudy_puresky`
  (ridotto a 512 px e senza il disco solare con `tools/hdr_half.py`: il sole è una luce con ombre)
- Font: Cormorant (titoli) e Archivo (testi), SIL OFL, inclusi nel progetto
- Colori campionati dalle foto di Enekén e dal video di Casa Skoura in pieno sole
