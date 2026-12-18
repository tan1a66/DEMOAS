# SOMO · webinar 3D

Presentazione del webinar del 7 gennaio 2027. Funziona in locale, senza internet.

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
| `→` o spazio | avanti di uno step |
| `←` | indietro |
| `1`…`9` | capitoli 1–9 · `0` capitolo 10 · `Home` capitolo 0 (Sardegna) |
| `E` | nella pianta (capitolo 7): esplora il modellino con il mouse; `→` o `Esc` per tornare |
| `H` | indicatore del capitolo e cifre da verificare (bordo tratteggiato): lo vedi solo tu, se condividi la finestra non usarlo |
| `F` | schermo intero |

## Cosa si cambia e dove

- Testi, cifre, offerta, contatti: `content/it.js` (per lo spagnolo: copia in `content/es.js` e apri con `?lingua=es`).
- Stato dei lotti e data della disponibilità: `data/lotti.json`.
- Tue foto dello Yucatán e di Mérida: mettile in `public/foto/` e aggiungile in `content/it.js` (schermata `foto-yucatan`).
- Posizioni della camera e cosa si accende a ogni step: `src/regia.js`.

## Esportare

- `npm run pdf`: PDF con una pagina per ogni step, in `esportazioni/`.
- `npm run record`: video 1920×1080 di tutto il percorso, in `esportazioni/` (lento: registra fotogramma per fotogramma).

Per gli export serve un browser: se hai Google Chrome lo usa; altrimenti una volta `npx playwright install chromium`.
