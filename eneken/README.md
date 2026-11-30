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
- `?p=0.36` salta a un punto dello scroll (0.36 la home, 0.98 la fine della strada) · `?b=hist|cont` sceglie la strada · `?k=0.3` congela l'entrata
- `?cam=px,py,pz,tx,ty,tz` camera fissa (revisione) · `?norender` prova dello scroll senza disegno
- `?fast` intro accelerata · `?debug` fps e oggetti in console · `?capture` orologio manuale (registrazione video)

## Stato
Ispirazione di esperienza: ORVAE (Undream Studio, Awwwards) — un mondo di architetture sopra le nuvole.
**Tre bastioni** (pianta in `src/gl/layout.js`): si sale dalle nuvole alla **home** (il logo di Enekén fatto con
7 lastre di legno); da lì si diramano due scale: a sinistra la **storia** (l'ufficio di Enekén — per ora lo studio,
in attesa del materiale dell'ufficio), a destra i **contatti** (il salotto di Casa Skoura con la piscina).
- [x] **Entrata** — la carta si apre direttamente sulla grande scala che sale dalle nuvole (nessuna panoramica);
      scrollando la si risale fino alla home
- [x] **Scroll** — guida tutto; senza scroll la camera è ferma; ogni tappa è obbligatoria (un gesto arriva al
      massimo alla tappa successiva); alla home si va avanti solo scegliendo una strada
- [x] **Scelta della strada** — un tocco su una scala (o sulla sua annotazione, o ←/→ da tastiera) la accende:
      i gradini si illuminano e compare «Toca otra vez…»; un secondo tocco (o Invio) conferma e il drone la sale
- [x] **Contatti al tramonto** — salendo verso i contatti il sole scende e si scalda: cielo, nuvole, nebbia,
      riflesso della piscina e ombre lunghe
- [x] Il drone ripercorre sempre le scale; tornando indietro con lo scroll si riscende alla home
- [x] Titoli centrati nel carattere della intro (Cormorant, maiuscole spaziate); annotazioni sulle scale come in
      una tavola di progetto (numero in corsivo, filo sottile)
- [x] Cielo fotografico (Poly Haven, CC0), banco di nuvole volumetrico a strati, piante e alberi veri (Poly Haven, CC0)
- [ ] L'ufficio di Enekén (storia) e i testi definitivi: li manda Alessia

## Struttura
- `src/logo-data.js` — il logo ricalcato: 7 forme separate (punto, gambo, 4 foglie, linea di base).
  Generato con `tools/trace_logo.py` dallo screenshot del profilo. Quando arriva il vettoriale originale basta sostituire i `d`.
- `src/gl/stool.js` — lo sgabello di tre tondi di legno
- `src/gl/sky.js` — cielo con nuvole
- `src/gl/courtyard.js` — Casa Skoura (misure dalla foto cenitale, poi ingrandita di `PIT_K`) e lo studio (`STUDIO`: posizione del bastione)
- `src/gl/world.js` — il castello: basamenti, scale (curve a gradini uguali), bastione dello studio, piazze, torri, mare di nuvole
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
