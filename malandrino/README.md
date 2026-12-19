# Malandrino Napoletano · demo sito (Alessia Studio)

Demo del sito per Malandrino Napoletano (Mérida, Yucatán). Testi del sito in spagnolo.
Stack: Vite + GSAP/ScrollTrigger, HTML/CSS/JS senza framework. Pagina `noindex`: è una demo.

## Avvio

```bash
npm install
npm run dev        # sviluppo (http://localhost:5173, anche dal telefono in rete locale)
npm run build      # build di produzione in dist/
npm run preview    # prova della build
```

`npm run dev` e `npm run build` convertono prima le immagini di `assets/` in WebP
(`public/img/`, larghezze fisse) con `scripts/optimize-assets.mjs`.

Aggiungi `?nointro` all'indirizzo per saltare l'intro mentre lavori.

## Pubblicazione su Vercel

Il sito sta nella cartella `malandrino/` del repository: su Vercel imposta
**Root Directory = `malandrino`**. Il resto (`vercel.json`: Vite, `npm run build`, `dist`, cache
delle immagini) è già configurato.

## Asset (`assets/`)

Per sostituire un file basta copiarne uno nuovo **con lo stesso nome** e rifare la build.

| File | Stato |
|---|---|
| `prod-01.png` … `prod-08.png` | **Foto vere** ritagliate dalle pagine del menù (sfondo trasparente). Sono le pizze che fluttuano nella hero e nella sezione Ordena. |
| `menu-[id].jpg` | **Foto vere** dal menù per 11 piatti. Segnaposto tipografico ("Foto en camino") per `menu-la-familia.jpg` e `menu-pizza-burger.jpg`. |
| `personaje-[id].jpg` (o `.png`) | Segnaposto "Foto del personaje": da sostituire con il ritratto del personaggio. Va bene qualsiasi foto, anche a colori: alla build diventa **rosso e bianco** (bordeaux e crema) o **bianco e nero**, a seconda di `PERSONAJE_TONO` in `src/config.js` (`'rojo'` o `'bn'`). Viene ritagliata in 4:5, quindi conviene un ritratto verticale col viso al centro. |
| `historia-01.jpg`, `historia-02.jpg` | Foto vere (mostrate in bianco e nero). `historia-03.jpg` è un segnaposto per il ritratto del pizzaiolo. |
| `logo.png` | **Segnaposto**: sigillo tipografico. Da sostituire con il logo vero (personaggio che lancia la pizza, sfondo trasparente). |
| `sello-cera.png` | Sigillo di ceralacca (ornamento, generato da `scripts/make-ornaments.mjs`). |

Gli `id` dei piatti sono in `src/data/menu.js` (es. `al-capone`, `el-rey-de-napoli`, `dona-denise`).

Nessun cibo è disegnato: `scripts/make-placeholders.mjs` crea solo i segnaposto che mancano
(logo, schede "Foto en camino", personaggi, foto Historia) e non sovrascrive mai i file esistenti
senza `--force`.

### Quando arriva il logo definitivo

1. Copia il logo in `assets/logo.png` (quadrato, sfondo trasparente).
2. In `src/hero/intro.js` imposta `LOGO_ENTRY = 'run'` (entra correndo invece di rotolare) e
   `TOSS_FROM` sul punto della mano/pizza del personaggio (frazione del riquadro, es. `{ x: 0.66, y: 0.2 }`).

## Dove si cambia cosa

- Testi, prezzi e ingredienti: `src/data/menu.js`
- Telefono, WhatsApp, Instagram, indirizzo e orari: `src/config.js`
- Colori e font: variabili all'inizio di `src/styles.css` (identità visiva del brief)
- Pizze della hero (posizioni, livelli di profondità): `SLOTS_MOBILE` / `SLOTS_WIDE` in `src/hero/pizzas.js`
- Filigrana guilloché: `src/hero/guilloche.js`

## Note

- Il link "Cómo llegar" è una ricerca su Google Maps dell'indirizzo: da verificare col cliente.
- Ritratti dei personaggi: foto di scena dei film e foto di attori sono protette (diritti dello
  studio e diritto d'immagine dell'attore; in Messico l'uso commerciale dell'immagine di una persona
  richiede il suo consenso). Per il sito pubblicato meglio foto con licenza, di pubblico dominio
  (es. foto storiche) o scatti propri con lo staff "in personaggio".
- Su desktop il pulsante WhatsApp fisso è sostituito da "Ordena" nella barra in alto.
- Con `prefers-reduced-motion` non c'è intro e le pizze restano ferme.
- I PNG dei ritagli sono stati fatti con `rembg` dalle foto del menù; per foto nuove servono PNG
  già scontornati (o lo stesso procedimento).
- Per rigenerare logo segnaposto e ornamenti in modo fedele servono i font Pinyon Script e
  Montserrat installati nel sistema.
