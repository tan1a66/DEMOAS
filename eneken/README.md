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
- `?p=0.36` salta a un punto dello scroll (tappe: 0.36 Enekén Studio, 0.64 Historia, 0.98 Contacto) · `?k=0.3` congela l'entrata
- `?cam=px,py,pz,tx,ty,tz` camera fissa (revisione) · `?norender` prova dello scroll senza disegno
- `?fast` intro accelerata · `?debug` fps e oggetti in console · `?capture` orologio manuale (registrazione video)

## Stato
Ispirazione di esperienza: ORVAE (Undream Studio, Awwwards) — un mondo di architetture sopra le nuvole con tappe.
Qui il mondo è fatto con le opere di Enekén. **Lo scroll guida tutto**: senza scroll la camera è ferma; ogni tappa è
obbligatoria (un gesto porta al massimo alla tappa successiva, si riparte con un gesto nuovo a camera ferma).
- [x] **Caricamento** — logo in inchiostro su crema; la linea di base è la barra
- [x] **Entrata** — la carta si apre sulla cittadella sospesa sul banco di nuvole; scrollando si scende ai piedi della
      grande scala che sale dalle nuvole e la si risale
- [x] **Plaza 01 · Enekén Studio** — il salotto di Casa Skoura e la piscina, sulla terrazza aperta
- [x] **Scala** — dal salotto parte una lunga scala curva che sale di due piani fino al bastione dello studio
- [x] **Plaza 02 · Historia y visión** — dentro lo studio, sul suo bastione (altro piano, staccato dal salotto):
      tavolo con i plastici, le tavole alle pareti, il disco, la sfera e i totem di Miguel Tapia
- [x] **Plaza 03 · Contacto** — si esce lentamente dalla porta aperta, il drone sale sopra le piazze e scende sulla
      piazza alta: al centro la grande scultura di listoni di legno (l'agave di Enekén); mailto info@nkn.mx, Instagram
- [x] Cielo fotografico (Poly Haven, CC0), banco di nuvole volumetrico a strati, piante e alberi veri (Poly Haven, CC0)
- [x] Tappe raggiungibili anche dal menu, dai segnaposto e da tastiera (frecce, spazio); ES/EN
- [ ] Testi definitivi (per ora segnaposto: li manda Alessia)

## Struttura
- `src/logo-data.js` — il logo ricalcato: 7 forme separate (punto, gambo, 4 foglie, linea di base).
  Generato con `tools/trace_logo.py` dallo screenshot del profilo. Quando arriva il vettoriale originale basta sostituire i `d`.
- `src/gl/stool.js` — lo sgabello di tre tondi di legno
- `src/gl/sky.js` — cielo con nuvole
- `src/gl/courtyard.js` — Casa Skoura (misure dalla foto cenitale: piscina Ø 2,4 m come scala) e lo studio (`STUDIO`: posizione del bastione)
- `src/gl/world.js` — il castello: basamenti, scale (curve a gradini uguali), bastione dello studio, piazze, torri, mare di nuvole
- `src/gl/slats.js` — la scultura di listoni (l'agave del logo, come i Wall study di Miguel Tapia)
- `src/gl/plants3d.js` — piante e alberi veri (Poly Haven: anthurium, calathea, felce, pachira; CC0) · `tools/gltf2glb.py` li impacchetta in .glb
- `src/gl/water.js` — onde (GPU), superficie con rifrazione del vaso, riflesso del cielo, gocce
- `src/gl/plants.js` — piante tropicali instanziate · `src/gl/textures.js` — texture Poly Haven + gobo disegnati a mano
- `src/gl/director.js` — regia: percorso della camera (Hermite tra punti di passaggio, ferma sulle tappe) guidato dallo scroll
- `src/main.js` — caricamento, UI, scroll con tappe obbligatorie (Lenis `virtualScroll`)
- `src/gl/core.js` — renderer, qualità mobile/desktop, patch dei materiali (ombre di palma, chukum triplanare, caustiche, grana)

## Fonti e licenze
- Texture: Poly Haven (CC0) — `clay_plaster`, `clean_pebbles`, `rough_wood`; cielo `kloofendal_48d_partly_cloudy_puresky`
  (ridotto a 512 px e senza il disco solare con `tools/hdr_half.py`: il sole è una luce con ombre)
- Font: Cormorant e Archivo (SIL OFL), inclusi nel progetto
- Colori campionati dalle foto di Enekén e dal video di Casa Skoura in pieno sole
