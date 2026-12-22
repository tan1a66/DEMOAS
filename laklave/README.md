# La Klave Dance · sito

Sito statico per **La Klave Dance**, scuola di ritmi cubani a Mérida, Yucatán
(@laklavedance_ · laklave.com · *Baila · Conecta · Vive*).

Nessuna build: si apre `index.html` e funziona. Il codice è leggibile e commentato.

## Come aprirlo

Il modo consigliato è un piccolo server locale nella cartella:

```bash
cd laklave
python3 -m http.server 8000
```

poi `http://localhost:8000` nel browser.

Aprendo il file con doppio clic (`file://`) il sito funziona comunque.
L'unica differenza è il medaglione 3D del footer: il browser non permette di
leggere `logo.webp` dentro WebGL da `file://`, quindi usa una faccia disegnata
al posto del logo vero.

Per pubblicarlo basta caricare la cartella così com'è su un qualsiasi hosting
statico (Netlify, Vercel, GitHub Pages, un FTP).

## File

| File | Cosa contiene |
| --- | --- |
| `index.html` | struttura, stile (CSS in testa), testi ES/EN, orari, prezzi, modulo, musica Web Audio, scroll, cursore |
| `gl.js` | la scena 3D: bambù, foglie, raggi, lucciole, claves 3D, medaglione del footer |
| `logo.webp` | logo (splash, barra, sticker, medaglione) |
| `grupo.jpg` | foto di gruppo (home e Nuestra historia) |
| `clase.jpg` | foto accanto al modulo di prenotazione |
| `salon.jpg`, `pareja.jpg` | foto piccole di Nuestra historia |

Librerie da CDN: Three.js r128 (cdnjs) e `BufferGeometryUtils.js`
(jsdelivr, three@0.128.0). Font: Bebas Neue e Outfit da Google Fonts.
Se il CDN non risponde o WebGL manca, il sito resta usabile sul gradiente,
senza 3D.

## Da completare

1. **Numero WhatsApp.** In `index.html` cerca `var WA = '';` e scrivi il
   numero con il prefisso del paese, solo cifre, per esempio `'529991234567'`.
   Finché è vuoto, WhatsApp chiede a chi mandare il messaggio.
2. **Immagini.** Quelle presenti sono **segnaposto** generate per il layout
   (si vede la scritta "Foto provisional"). Sostituiscile con gli originali
   in alta qualità **usando gli stessi nomi di file**: `logo.webp`,
   `grupo.jpg`, `salon.jpg`, `clase.jpg`, `pareja.jpg`. Non serve toccare il
   codice. Proporzioni consigliate: gruppo 3:2, salón e clase 4:3, pareja 4:5,
   logo quadrato su sfondo trasparente.
3. **Testo di Nuestra historia.** Il riquadro "Cómo empezó" ha un testo
   provvisorio. In `index.html` cerca `historia.boxText` (c'è una volta in
   spagnolo e una in inglese) e togli l'etichetta `historia.boxTag`
   ("Texto provisional") quando il testo è definitivo.

## Da confermare con la scuola

Questi contenuti sono **proposte** scritte per riempire il sito:

- le descrizioni dei corsi;
- i temi dei Talleres especiales;
- le offerte di Privadas y eventos e il sottotitolo "A tu medida";
- l'orario di Bachata y Cumbia, che ora dice "Por confirmar".

Tutti i testi stanno nell'oggetto `COURSES` e nei dizionari `I18N` di
`index.html`, in spagnolo e inglese.

**Data.** Il sito dice "Cursos 2026 · empiezan el 6 de julio" come da brief.
Oggi (21 dicembre 2026) quella data è passata. Conviene aggiornarla
(`home.boxBottom` e `historia.cap`, in ES ed EN) con la prossima data di inizio.

## Come modificare le cose più comuni

- **Prezzi:** array `PRICES` in `index.html`.
- **Orario:** `GRID` (lunedì–venerdì) e `SATURDAY` (sabato).
- **Corsi e classi prenotabili:** `COURSES` e `CLASSES`.
- **Colori del cielo per sezione:** `PALETTES` (centro, bordi, notte 0–1).
- **Testi ES/EN:** `I18N.es` e `I18N.en`. La lingua scelta resta salvata
  nel browser.
- **Invito finale "¿Bailamos?" nel footer:** chiavi `cta.*` in `I18N`.
- **Quantità di bambù e lucciole:** oggetto `Q` all'inizio di `gl.js`
  (valori separati per desktop e telefono).

## Note tecniche

- Le anteprime per i social (Open Graph) e i dati per Google (JSON-LD) in testa
  a `index.html` danno per scontato che il sito stia su `https://laklave.com/`.
  Se l'indirizzo cambia, aggiornali lì.
- I blocchi entrano con un'animazione quando arrivano nella finestra
  (attributi `data-stagger` e classe `rv`). Senza JavaScript o con il
  movimento ridotto si vedono subito, senza animazione.

- Le richieste del modulo restano solo nel browser di chi le compila, nella
  lista "Tus solicitudes". Il sito non ha un server: la prenotazione arriva
  alla scuola solo quando la persona preme "Enviar por WhatsApp".
- La musica è generata dal vivo con Web Audio: son cubano a 98 BPM in clave
  3-2 (clave, campana, shaker, conga, basso tumbao, montuno di piano). Parte
  solo dopo un clic, come richiedono i browser.
- Con `prefers-reduced-motion` le animazioni si fermano e la scena 3D resta
  ferma.
- Provato con Playwright a 1280 px e 390 px: nessun errore in console, sia
  con WebGL sia senza.
