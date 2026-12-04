# GOD5 — "Qual è il tuo sogno?"

Sito immersivo a capitoli (Vite + Three.js + GSAP ScrollTrigger + Lenis). Solo bianco, nero e grigi.

```bash
cd god5
npm install
npm run dev            # http://localhost:5173  (?lang=it|en|es, ?reduced, ?nogl, ?debug)
npm run build          # sito pubblicabile in dist/
npm run build:preview  # un solo file: dist-preview/index.html, si apre con doppio clic
npm run capture        # rigenera le immagini statiche delle mani e og.jpg (richiede Playwright)
```

## Il percorso
| Capitolo | Cosa succede |
| --- | --- |
| Preloader | Contatore 0→100; a 100 il cerchio nero del logo si espande e diventa l'ingresso |
| I. Apertura | Schermo nero: il cursore (o il dito, o una luce che vaga da sola su touch) è una luce vera che rivela la frase, parole sparse e scolpisce la mano di gesso. Scorrendo arriva "l'alba" e la frase si legge intera |
| II. La domanda | "Qual è il tuo sogno?" e un campo che è solo una linea bianca lampeggiante. All'invio le lettere si sciolgono in particelle che salgono e formano una costellazione unica per quella frase |
| III. Il percorso | Sezione bloccata che scorre in orizzontale: 01 Ascoltare, 02 Studiare, 03 Trasformare, 04 Crescere. La mano piccola (marmo nero) si avvicina tappa dopo tappa e si posa nella grande (gesso bianco), come nel logo |
| IV. Il ritorno | La costellazione si ricompone nel testo del sogno, grande e illuminato. Senza sogno: "Il tuo sogno ti sta aspettando." |
| V. Insieme | Inchiostro bianco: lo schermo passa al bianco, la mano grande si chiude sulla piccola. Modulo (nome, email, sogno precompilato) |
| Footer | Logo G◉D5 gigante tagliato dal bordo inferiore, contatti, social, lingua |

Tra un capitolo e l'altro: inchiostro nell'acqua (shader). Ovunque: grana animata, cursore personalizzato
("Inizia" sugli elementi cliccabili), bottoni magnetici, parole chiave con distorsione liquida, suono facoltativo
(spento di default, sintetizzato con Web Audio: nessun file audio).

## La mano grande: modello 3D reale
La mano bianca è la scansione **"Female hand" di deep3dstudio** (Sketchfab), resa in gesso bianco e nero.
Il file originale (14 MB) è ridotto a ~0,5 MB da `scripts/process-hand.py` (geometria già specchiata e posizionata,
pelle in bianco e nero con occlusione, mappa del rilievo):

```bash
python3 scripts/process-hand.py percorso/female_hand.glb   # richiede numpy e Pillow
```

**Licenza CC BY-NC 4.0: solo uso non commerciale, con attribuzione** (il credito è nel footer).
Per pubblicare il sito di GOD5 serve il permesso dell'autore o una licenza commerciale; in alternativa
`realHand: false` in `src/config.js` torna alla mano scolpita procedurale (senza vincoli). Prova: `?procedural`.

## Pubblicare su Vercel (con anteprima dei link)
L'anteprima su WhatsApp, iMessage e social (immagine `og.jpg`, titolo, descrizione) richiede l'indirizzo
completo del sito: è `siteUrl` in `src/config.js` (ora `https://god5.vercel.app`).

- **Caricando i file:** `npm run build:preview` e pubblicare **tutto** il contenuto di `dist-preview/`
  (`index.html`, `og.jpg`, `apple-touch-icon.png`, `logo.svg`, `robots.txt`, `sitemap.xml`), non solo l'HTML.
- **Collegando il repository GitHub:** Root Directory `god5`; `vercel.json` fa il resto (build Vite in `dist/`)
  e l'indirizzo del progetto viene preso da Vercel in automatico.

Se l'indirizzo cambia (dominio proprio), aggiornare `siteUrl`, `public/robots.txt` e `public/sitemap.xml`.
WhatsApp tiene in memoria le anteprime: per vedere quella nuova si può provare il link con `?v=2` in fondo.

## Da completare prima della pubblicazione
- **Licenza del modello della mano** (vedi sopra).
- `src/config.js`: link social reali ed eventuale `formEndpoint` (l'email è già quella di GOD5: god.unlimited.5s@gmail.com)
  (senza endpoint il modulo apre la posta del visitatore con il messaggio pronto).
- Logo: `public/logo.svg` e il simbolo `#mark-hands` in `index.html` sono ridisegnati a mano dall'immagine ricevuta:
  sostituirli con il file vettoriale ufficiale.
- Font: Instrument Serif e Inter Tight (OFL, subset latino, ~88 KB) al posto di PP Editorial New / Neue Montreal,
  che richiedono licenza. Per usarli: file in `src/assets/fonts/` e nomi in `src/styles/fonts.css`.
- SEO: con il dominio definitivo aggiungere `canonical`, URL assoluto di `og:image` e i link `hreflang`.

## Struttura
- `src/i18n/it.js`, `en.js`, `es.js`: tutti i testi. L'italiano viene scritto anche nell'HTML statico
  (plugin `scripts/i18n-html.js`), così la pagina è completa anche senza JavaScript. `*parola*` = parola chiave.
- `src/story.js`: regia dello scroll. Ogni tratto (capitolo fermo, transizione, percorso) ha un avanzamento 0..1;
  la somma è il "tempo del racconto" e la tabella `K` dice cosa fa la scena in ogni momento.
- `src/gl/hands/`: mani procedurali, nessun modello 3D da scaricare. Lo scheletro (`skeleton.js`) è fatto di capsule e
  `field.js` ne ricava un campo di distanza; nel worker `meshHand.js` estrae la superficie (surface nets) con occlusione
  ambientale e pesi delle ossa, `sampleHand.js` la polvere per la dissolvenza. `HandMesh.js` è il materiale (gesso / marmo
  nero, luce chiave, torcia, ombra di contatto, dissolvenza), `rig.js` anima le ossa.
- `src/gl/Dream.js` + `constellation.js` + `sampleText.js`: lettere → particelle → costellazione → testo.
- `src/gl/Ink.js`: shader dell'inchiostro (WebGL minimale, senza three.js).
- `src/ui/`: preloader, torcia, campo del sogno, ritorno del sogno, modulo, cursore, suono, grana, distorsione liquida.
- `dev/hands.html`: banco di prova delle mani (usato da `npm run capture`).

## Prestazioni e accessibilità
- Smartphone: sculture a maglia più larga (circa 25 mila triangoli invece di 75 mila), meno polvere, shader dell'inchiostro a 3 ottave e a risoluzione ridotta, pixel ratio limitato.
- Senza WebGL: immagini statiche delle mani (renderizzate dalla stessa scena) e transizioni in dissolvenza.
- `prefers-reduced-motion`: niente smooth scroll, pin, torcia o particelle; tutto leggibile e statico.
- Il testo diviso in parole resta leggibile ai lettori di schermo; campi con etichette ed errori annunciati;
  il sogno resta nel browser (sessionStorage) e non viene inviato a nessuno, se non dal modulo finale.
