// Regia 3D: dove sta la camera in ogni capitolo e cosa si accende a ogni schermata.
// I testi sono in content/it.js; qui si usano solo gli id delle schermate.
//
// Posa della camera:
//   lon, lat  punto guardato
//   dist      distanza dal punto, in unità (1 unità ≈ 63,7 km)
//   incl      inclinazione in gradi (0 = dall'alto, 70 = quasi radente)
//   dir       direzione in gradi (0 = guarda verso nord)
//   t         0 = globo, 1 = mappa piana
//   sx, sy    sposta il punto guardato sullo schermo (frazione della larghezza/altezza),
//             per lasciare spazio al testo a sinistra.
//
// La camera si muove solo tra un capitolo e l'altro, con tre eccezioni volute:
// nel capitolo 1 il globo si gira verso ogni destinazione nominata, nel capitolo 7 la camera
// arretra per mostrare beach club e spiaggia sulla costa, e nella chiusura la camera sale.

export const POSIZIONE_SOMO = { lon: -88.893, lat: 21.382 }; // APPROSSIMATIVA: da confermare con le coordinate vere

export const LUOGHI = {
  // Marcatori sulla mappa (si accendono solo quando la regia li nomina).
  sardegna: { lon: 9.0, lat: 40.1, testo: 'Sardegna' },
  yucatan: { lon: -89.0, lat: 20.6, testo: 'Yucatán' },
  puntacana: { lon: -68.37, lat: 18.58, testo: 'Punta Cana' },
  asia: { lon: 112.0, lat: 5.0, testo: 'Sud-est asiatico' },
  filippine: { lon: 121.0, lat: 14.6, testo: 'Filippine', piccolo: true },
  bali: { lon: 115.2, lat: -8.4, testo: 'Bali', piccolo: true },
  thailandia: { lon: 100.5, lat: 13.75, testo: 'Thailandia', piccolo: true },
  paraguay: { lon: -57.6, lat: -25.3, testo: 'Paraguay' },
  merida: { lon: -89.62, lat: 20.97, testo: 'Mérida' },
  cancun: { lon: -86.85, lat: 21.16, testo: 'Cancún' },
  dzilam: { lon: -88.896, lat: 21.392, testo: 'Dzilam de Bravo', accento: true },
  riserva: { lon: -88.75, lat: 21.40, testo: 'Riserva di Dzilam' },
  bacalar: { lon: -88.39, lat: 18.68, testo: 'Bacalar' },
  ruiloba: { lon: -88.90, lat: 21.37, testo: 'Ruiloba · SOMO', accento: true },
  somo: { lon: POSIZIONE_SOMO.lon, lat: POSIZIONE_SOMO.lat, testo: 'SOMO', accento: true },
  italia: { lon: 12.5, lat: 41.9, testo: 'Italia' },
  roma: { lon: 12.4964, lat: 41.9028, testo: 'Roma' },
  milano: { lon: 9.19, lat: 45.4642, testo: 'Milano' },
  golfo: { lon: -88.2, lat: 22.45, testo: 'Golfo del Messico', mare: true },
  caraibi: { lon: -87.1, lat: 19.55, testo: 'Mar dei Caraibi', mare: true },
};

// Luci della costa sarda di notte (capitolo 0).
export const LUCI_SARDEGNA = [
  { lon: 9.11, lat: 39.22, forte: true },  // Cagliari
  { lon: 8.56, lat: 40.73 },               // Sassari
  { lon: 9.50, lat: 40.92 },               // Olbia
  { lon: 8.32, lat: 40.56 },               // Alghero
  { lon: 8.59, lat: 39.90 },               // Oristano
  { lon: 9.33, lat: 40.32 },               // Nuoro
  { lon: 8.53, lat: 39.17 },               // Carbonia
  { lon: 9.66, lat: 39.92 },               // Tortolì
];

// Punti della pianta (metri: x verso est, z verso sud, origine al centro dei lotti).
// APPROSSIMATIVI: il club è il rettangolo nel parco centrale; l'ingresso è una stima vicino al parcheggio.
export const PUNTI_SITO = {
  ingresso: { x: -300, z: 82, testo: 'Ingresso' },
  club: { x: -40, z: -44, testo: 'Club' },
  beachclub: { lon: -88.893, lat: 21.4098, testo: 'Beach Club' },
  spiaggia: { lon: -88.884, lat: 21.4116, testo: 'Spiaggia' },
};

export const LOTTO_RIFERIMENTO = 111; // 234,32 m², usato come esempio nell'investimento

// Arco del volo: andata Sardegna → Yucatán, ritorno Yucatán → Italia.
export const ARCHI = {
  andata: { da: { lon: 9.11, lat: 39.22 }, a: { lon: -88.89, lat: 21.39 } },
  ritorno: { da: { lon: -88.89, lat: 21.39 }, a: { lon: 9.19, lat: 45.46 } },
};

export const POSE = {
  sardegna: { lon: 9.05, lat: 40.05, dist: 9.5, incl: 18, dir: 0, t: 0, sx: 0.2, sy: 0 },
  globo: { lon: -40, lat: 30, dist: 330, incl: 0, dir: 0, t: 0, sx: 0.18, sy: 0 },
  globoYucatan: { lon: -82, lat: 18, dist: 350, incl: 0, dir: 0, t: 0, sx: 0.26, sy: 0 },
  globoPuntaCana: { lon: -66, lat: 14, dist: 350, incl: 0, dir: 0, t: 0, sx: 0.26, sy: 0 },
  globoAsia: { lon: 112, lat: 6, dist: 350, incl: 0, dir: 0, t: 0, sx: 0.26, sy: 0 },
  globoParaguay: { lon: -58, lat: -22, dist: 350, incl: 0, dir: 0, t: 0, sx: 0.26, sy: 0 },
  yucatan: { lon: -88.7, lat: 20.1, dist: 17, incl: 18, dir: 0, t: 1, sx: 0.22, sy: 0 },
  dzilam: { lon: -88.9, lat: 21.28, dist: 0.75, incl: 48, dir: 0, t: 1, sx: 0.2, sy: 0.05 },
  fasce: { lon: -88.9, lat: 21.30, dist: 0.95, incl: 64, dir: 180, t: 1, sx: 0.22, sy: 0.08 },
  penisola: { lon: -88.6, lat: 20.0, dist: 15, incl: 26, dir: 10, t: 1, sx: 0.2, sy: 0 },
  arrivo: { lon: -88.893, lat: 21.37, dist: 0.2, incl: 50, dir: -3.5, t: 1, sx: 0.2, sy: 0.04 },
  pianta: { lon: -88.8932, lat: 21.3722, dist: 0.029, incl: 46, dir: -3.5, t: 1, sx: 0.16, sy: 0.0 },
  costa: { lon: -88.890, lat: 21.391, dist: 0.125, incl: 45, dir: -3.5, t: 1, sx: 0.18, sy: 0 },
  orizzonte: { lon: -88.8932, lat: 21.3700, dist: 0.021, incl: 68, dir: -3.5, t: 1, sx: 0, sy: 0.3 },
  ritorno: { lon: -40, lat: 32, dist: 300, incl: 0, dir: 0, t: 0, sx: 0.2, sy: 0 },
  chiusura: { lon: -25, lat: 36, dist: 580, incl: 0, dir: 0, t: 0, sx: 0.07, sy: 0 },
};

// Stato della scena: valori di partenza, poi ogni capitolo, schermata e passo lo modificano.
export const SCENA_BASE = {
  notte: 0,
  arco: 0,          // 0..1 avanzamento dell'andata
  ritorno: 0,       // 0..1 avanzamento del ritorno
  tappe: -1,        // tappe accese sull'arco del ritorno (capitolo 10)
  luoghi: [],       // marcatori visibili
  fascia: -1,       // tipo di terreno evidenziato (0..3)
  pianta: 0,
  lotti: 0,
  punto: null,      // punto della pianta evidenziato
  evidenziaLotti: null,
  sfondo: null,     // immagine a tutto schermo (capitolo 9)
  velo: 0,          // oscura il 3D per le frasi
};

export const CAPITOLI = {
  sardegna: { posa: 'sardegna', scena: { notte: 1 } },
  volo: { posa: 'globo', scena: { arco: 1 } },
  yucatan: { posa: 'yucatan', scena: {} },
  dzilam: { posa: 'dzilam', scena: { luoghi: ['dzilam'] } },
  verificare: { posa: 'fasce', scena: {} },
  chi: { posa: 'penisola', scena: {} },
  nasce: { posa: 'arrivo', scena: {} },
  pianta: { posa: 'pianta', scena: { pianta: 1, lotti: 1 } },
  progressi: { posa: 'orizzonte', scena: { pianta: 1, lotti: 1 } },
  investimento: { posa: 'orizzonte', scena: { pianta: 1, lotti: 1, sfondo: 'interno-bungalow' } },
  come: { posa: 'ritorno', scena: { arco: 1, ritorno: 1 } },
};

export const SCHERMATE = {
  // 0 · Sardegna: la luce sale lentamente mentre compare la domanda.
  notte: { scena: { notte: 1 } },
  domanda: { scena: { notte: 0.45 }, durataScena: 7 },
  'tre-tappe': { scena: { notte: 0 }, durataScena: 4 },
  'bel-progetto': { scena: { notte: 0 } },

  // 1 · Volo
  'turismo-cambia': { scena: { arco: 1, luoghi: ['sardegna', 'yucatan'] }, durataScena: 2.2 },
  confronto: { scena: { luoghi: ['yucatan', 'puntacana', 'asia', 'paraguay'] } },
  'dest-yucatan': { posa: 'globoYucatan', scena: { luoghi: ['yucatan'] } },
  'dest-punta-cana': { posa: 'globoPuntaCana', scena: { arco: 0, luoghi: ['puntacana'] } },
  'dest-asia': { posa: 'globoAsia', scena: { arco: 0, luoghi: ['filippine', 'bali', 'thailandia'] } },
  'dest-paraguay': { posa: 'globoParaguay', scena: { arco: 0, luoghi: ['paraguay'] } },
  'nessun-vincitore': { scena: { luoghi: ['yucatan', 'puntacana', 'asia', 'paraguay'] } },
  diversificare: {},
  tempesta: {},

  // 2 · Yucatán
  applichiamo: { scena: { luoghi: ['yucatan'] } },
  dove: { scena: { luoghi: ['merida', 'cancun', 'dzilam'] } },
  risposte: {
    scena: { luoghi: ['dzilam'] },
    passi: [
      {},
      { luoghi: ['dzilam'] },
      { luoghi: ['cancun', 'merida', 'dzilam'] },
      { luoghi: ['dzilam'] },
      { luoghi: ['dzilam', 'riserva'] },
      { luoghi: ['merida', 'dzilam'] },
    ],
  },

  // 3 · Dzilam
  contesto: { scena: { luoghi: ['dzilam', 'riserva'] } },

  // 4 · Verificare: le fasce si accendono una alla volta.
  'tipi-terreno': { scena: { luoghi: ['dzilam'] }, passi: [{}, { fascia: 0 }, { fascia: 1 }, { fascia: 2 }, { fascia: 3 }] },

  // 5 · Chi c'è dietro
  'jose-maria': { scena: { luoghi: ['bacalar'] } },
  indigo: { scena: { luoghi: ['bacalar'] } },
  'indigo-cantiere': { scena: { luoghi: ['bacalar'] } },
  ruiloba: { scena: { luoghi: ['ruiloba'] } },

  // 6 · Nasce SOMO
  tendenze: { scena: { luoghi: [] } },
  'il-progetto': { scena: { luoghi: ['somo'] } },

  // 7 · Pianta: il foglio si stende, poi salgono i lotti, poi si accendono i luoghi nominati.
  mappa: { scena: { pianta: 1, lotti: 0 } },
  lotti: { scena: { pianta: 1, lotti: 1 } },
  ingresso: { scena: { punto: 'ingresso' } },
  bungalow: { scena: { evidenziaLotti: [111] } },
  materiali: {},
  club: { scena: { punto: 'club' } },
  // Beach club e spiaggia sono sulla costa, fuori dalla pianta: la camera arretra per mostrarli.
  'beach-club': { posa: 'costa', scena: { punto: 'beachclub', luoghi: ['somo'] } },
  spiaggia: { posa: 'costa', scena: { punto: 'spiaggia', luoghi: ['somo'] } },

  // 10 · Come investire: le tappe si accendono sull'arco del ritorno.
  passi: { passi: [{ tappe: -1 }, { tappe: 0 }, { tappe: 1 }, { tappe: 2 }, { tappe: 3 }, { tappe: 4 }, { tappe: 5 }, { tappe: 6 }] },
  chiusura: { posa: 'chiusura', scena: { ritorno: 1, luoghi: ['italia'] } },
};

// Tipi di terreno: distanza dalla costa in km (le fasce sono indicative, per far capire la logica).
export const FASCE_KM = [
  [0, 0.35],
  [0.35, 1.4],
  [2, 5],
  [20, 35],
];
