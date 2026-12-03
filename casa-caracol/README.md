# Casa Caracol · Isla Mujeres — sito immersivo (demo Alessia Studio)

Vite + Three.js (vanilla) + GSAP/ScrollTrigger. Mobile first (iPhone in verticale), funziona anche su desktop.
Regola: il 3D è la cornice, il contenuto sono le foto reali.

```bash
cd casa-caracol
npm install
npm run dev        # http://localhost:5173 (anche in rete locale: l'indirizzo "Network" si apre dall'iPhone)
npm run build      # produzione in dist/
npm run build:preview   # UN SOLO file HTML in dist-preview/index.html, da aprire con doppio clic (senza foto di public/)
```

## Deploy su Vercel
1. Importa il repository su Vercel.
2. **Root Directory: `casa-caracol`** (il resto lo legge da `vercel.json`: framework Vite, output `dist`).
3. Ogni push sul branch genera un'anteprima con il suo URL: è quello da aprire sull'iPhone.

## Storyboard attuale
1. Spiaggia vista dall'alto, conchiglia, onda, caustiche — "Acerca el oído"
2. Discesa fino alla corona di punte contro il cielo — "No es solo un caracol…"
3. **La conchiglia diventa la casa**: la camera risale come un drone, la conchiglia si gonfia e diventa il tetto, crescono casa, Caracolito (con la spirale), cupola a turbante, muri, oblò, balcone, pergola, ombrelloni, jacuzzi; la piscina si riempie, il mare si ritira, il giardino cresce — "…es donde vas a quedarte."
4. Arrivo dall'alto sul plastico 3D della proprietà, costruito sulla pianta reale misurata dalla foto aerea (la foto NON si vede nel sito: serve solo come riferimento e in `?debug` per allineare)
5. Appare il menu **Reservar · Contacto · Galería**; da lì in poi resta nel pulsante "Menú" della barra

## Stato
- [x] **Fase 1**: setup, loader con caustica, spiaggia (sabbia, onda, caustiche), discesa della camera, match cut con pannello di debug, audio del mare, ES/EN
- [x] **Fase 1b**: la conchiglia diventa la casa (plastico stilizzato), match cut sulla foto aerea, menu
- [x] Galería con le prime foto, sezione Historia (testo provvisorio, "en construcción")
- [x] Plastico fedele alle foto (spira a gradoni con corna, torre con oblò, arco con loggia, Caracolito, cupola), ombre del sole, meta tag di condivisione con `og.jpg` (la conchiglia sulla spiaggia, come all’apertura del sito)
- [ ] Fase 2: tunnel di madreperla + sezioni della casa con foto reali
- [ ] Fase 3: finale in spiaggia, CTA, meta tag/OG, versione statica senza WebGL, rifiniture di performance

## Dove si cambia cosa
| Cosa | File |
|---|---|
| Tutti i testi (ES/EN) | `src/i18n/translations.js` |
| Valori del match cut (camera, conchiglia, cielo) | `src/story/matchcut.js` |
| Lunghezza dei tratti di scroll, onda, caustiche, audio, WhatsApp | `src/config.js` |
| Forma della conchiglia procedurale | `CONCH` in `src/gl/shell.js` |
| Pezzi della casa (forme, finestre, vegetazione, tempi di crescita) | `src/gl/house.js` |
| Inquadratura iniziale, corona, percorso della camera | `INTRO`, `CROWN` e `PATH` in `src/story/rig.js` |

## Pannello di debug del match cut (`?debug`)
Apri `…/?debug`. Con **Fijar en el corte** attivo la casa è completa, la camera resta ferma nella posa del drone e la foto `aerial.jpg` si sovrappone:
- **Foto encima**: `mezcla` (trasparenza, regolabile con *Opacidad foto*), `bordes` (contorni della foto in magenta sopra il 3D: il modo più preciso), `parpadeo` (alterna 3D e foto).
- Regola **Cámara del dron** (posizione, rotazione, FOV della foto intera) finché il plastico coincide con la foto; se serve sposta i singoli pezzi in **Maqueta de la casa** (posizione, rotazione, scala di ogni edificio, piscina, pergola…).
- **Encuadre de la foto**: quanto della foto si vede sempre (`mínimo visible`) e dove si posiziona quando non riempie lo schermo (su iPhone resta un po' di plastico sopra e sotto, su desktop ai lati).
- **Copiar valores** copia il blocco pronto da incollare in `src/story/matchcut.js` (se il telefono non permette di copiare, **Ver valores** lo mostra in un riquadro).
- I valori restano salvati nel browser mentre lavori; **Volver a los valores del código** li azzera.

L'allineamento vale per qualsiasi schermo: il FOV si riferisce alla foto intera e la foto viene proiettata con la stessa camera, quindi ciò che allinei sull'iPhone resta allineato su desktop (cambia solo quanto della foto si vede ai lati o sopra/sotto).

Altri parametri utili per i test: `?lang=en`, `?reduced` (simula movimento ridotto), `?nogl` (simula assenza di WebGL).

## Foto incluse nel build (`src/assets/`)
- `src/assets/galeria/`: le foto della **Galería**, in ordine alfabetico (basta aggiungere o togliere file; le didascalie sono in `translations.js`, `gallery.c1`…)
- `src/assets/photos/aerial.jpg`: la foto aerea di riferimento, usata solo nel pannello `?debug` per confrontarla con il plastico

Le foto della galleria finiscono anche dentro l'HTML unico di `build:preview`.

## Asset (in `public/`)
Finché un file manca, il sito usa un segnaposto automatico:
- `photos/aerial.jpg` (foto del match cut, verticale, dal drone) → segnaposto generato dal plastico stesso, con le guide di ritaglio iPhone / 16:9
- `audio/sea.mp3` → mare sintetizzato in tempo reale, sincronizzato con l'onda
- `models/conch.glb` → conchiglia procedurale (strombo con corona di punte)

Foto previste: `aerial.jpg`, `spires-sky.jpg`, `entrance.jpg`, `living.jpg`, `kitchen.jpg`, `caracolito.jpg`, `pool.jpg`, `sea.jpg`, `bw-umbrella.jpg`, `models.jpg`.
