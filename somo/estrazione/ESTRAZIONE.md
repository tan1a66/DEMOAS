# SOMO: estrazione dai PDF (giro 0, prima del codice)

## Pianta e lotti (`SOMO - Disponibilidad - Euro - 17 NOV 26.pdf`)
- 200 lotti in tabella; prezzo = m² × 154 € per tutti; superficie totale dei lotti 87.490,58 m².
- Stato letto dai colori della tabella: 169 disponibili, 14 riservati, 17 venduti.
  Dopo la tua decisione sul lotto 139 (venduto): **168 disponibili, 14 riservati, 18 venduti**.
  - Riservati: 20, 72, 85, 93, 94, 96, 104, 108, 132, 142, 158, 162, 169, 175
  - Venduti: 18, 21, 22, 73, 86, 89, 97, 102, 103, 110, 122, 123, 133, 136, 139, 154, 170, 177
- Forme dei 200 lotti ricavate dai tracciati vettoriali (scala 1 pt = 1,42 m; nord 3,5° a destra della verticale).
- `somo/data/lotti.json`: un lotto per riga, si cambia `stato` (disponibile / riservato / venduto) e la data `aggiornamento`.
- `somo/data/lotti-forme.json`: poligoni in metri per la scena 3D.
- `somo/tools/estrai_lotti.py`: rigenera entrambi i file da un nuovo PDF di disponibilità.
- Controllo visivo: `controllo-lotti.png`.

### Da chiarire
- **Lotto 139**: disponibile in tabella, verde (venduto) sulla pianta. In `lotti.json` resta disponibile, con il campo `verifica`.
- **Numero 50 ripetuto**: sulla pianta ci sono due celle con il 50 (blocco ovest accanto al 51, e angolo sud-est dopo il 49). In tabella c'è un solo lotto 50 (480,50 m²). La cella ovest misura 480 m², quindi le ho dato il 50; la cella d'angolo è salvata come `50-bis` e non viene mostrata finché non sappiamo cos'è.
- Nel PDF c'è una riga arancione per il lotto 51 disegnata sotto lo sfondo, quindi invisibile: ignorata.
- Tre lotti hanno un'area disegnata diversa dai m² della tabella (59, 130, 163): uso sempre i m² della tabella.

## Webinar (`Webinar_SOMO_IT_comprimido.pdf`)
- 54 pagine, 241 immagini (114 foto/render utili, 6 doppioni).
- Nessun link nel PDF: i video delle slide 7 e 11 sono solo copertine.
- Logo: vettoriale pulito dalla pianta (`somo-logo.svg`, monocolore, colore via CSS).
- Scelta per capitolo: `immagini-capitoli-0-4.jpg`, `immagini-capitoli-5-10.jpg`.
