# SOMO · webinar 3D

Presentazione del webinar del 7 gennaio 2027. Funziona in locale, senza internet.

Due pagine:
- `index.html` · **il viaggio completo**: 66 fermate e 197 clic, tutti i contenuti del webinar. La Terra in scala vera
  (immagini satellitari, nuvole vere), voli tra i luoghi (Italia, globo, Yucatán, Dzilam, Bacalar, SOMO), la pianta 3D
  di SOMO con i lotti, i render e le foto messi dentro il mondo con la loro profondità. Motore in `src/tappe.js`,
  fermate e inquadrature in `src/viaggio.js`, testi in `content/it.js`.
- `bozza.html` · la prima versione a slide (capitoli 0–10), tenuta come riferimento per i contenuti.

Per aprirla senza Node: `npm run html` crea `esportazioni/somo-webinar.html`, un unico file da aprire con un doppio clic.

## Avviare

```bash
npm install
npm run dev
```

Poi apri http://localhost:5173 in Chrome, premi `F` per lo schermo intero e condividi la finestra su Zoom.
Per la versione definitiva: `npm run build` e `npm run preview` (http://localhost:4173).

## Tasti

| Tasto | Cosa fa |
|---|---|
| clic del mouse, `→` o spazio | avanti di un clic (cambia il testo, o vola alla fermata successiva) |
| clic destro o `←` | indietro |
| `Home` · `End` | inizio · ultima fermata (chiusura con il QR) |
| `E` | esplora con il mouse (gira, avvicina, sposta) la pianta 3D di SOMO e clicca i lotti; `→` o `Esc` per tornare al percorso |
| `H` | numero della fermata e cifre da verificare (bordo tratteggiato): lo vedi solo tu, se condividi la finestra non usarlo |
| `F` | schermo intero |

La pagina riempie tutta la finestra, come un sito: il mondo arriva ai bordi (anche sugli schermi 16:10 del Mac) e i
testi restano in un riquadro 16:9 al centro. In basso una linea sottile mostra a che punto del percorso sei.

Con il mouse, oltre al clic:
- **Render e foto:** muovendo il mouse la camera si guarda intorno dentro l'immagine (profondità vera, si vede la parallasse).
- **Documenti** (fermate con la scrivania: documenti, regime, permessi, notizie): i fogli si trascinano, un clic li apre in grande, un clic fuori li rimette sulla scrivania. Un clic sul piano vuoto della scrivania va avanti come al solito.

## Cosa si cambia e dove

- Testi, cifre, offerta, contatti: `content/it.js` (per lo spagnolo: copia in `content/es.js` e apri con `?lingua=es`).
- Stato dei lotti e data della disponibilità: `data/lotti.json`.
- Foto e render nuovi dentro il mondo: copia il .jpg in `public/img/`, prepara la profondità con
  `python3 tools/prepara_profondita.py nome` (gira in locale), poi aggiungilo in `src/viaggio.js`
  (`RENDER_MONDO` e i `passi` della fermata). La fermata `foto-yucatan` ha oggi Mérida, la costa e un cenote.
  Se è un render del progetto, aggiungi il nome in `src/immagini.js` (etichetta "Render illustrativo").
- Ordine delle fermate, inquadrature, render e foto di ogni fermata: `src/viaggio.js`. Per ogni fermata:
  - `aure: ['italia', 'yucatan', ...]` accende l'aura dei contorni dei paesi (contorni in `src/data/geo/aure.json`,
    rigenerati da Natural Earth con `python3 tools/prepara_aure.py`);
  - `scrivania: true` mette i documenti della schermata su una scrivania da toccare;
  - `pelle: 'legno'` mostra solo legno e parole: la camera si avvicina alla targa finché riempie lo schermo.
- I fogli e le targhe crescono a ogni clic con le voci che compaiono; le fonti arrivano con l'ultima voce.

## Esportare

- `npm run pdf`: PDF con una pagina per ogni step, in `esportazioni/`.
- `npm run record`: video 1920×1080 di tutto il percorso, in `esportazioni/` (lento: registra fotogramma per fotogramma).

Per gli export serve un browser: se hai Google Chrome lo usa; altrimenti una volta `npx playwright install chromium`.
