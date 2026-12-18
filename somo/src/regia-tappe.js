// Regia delle tappe (versione 3D): dove stanno i diorami nel cielo, dove si mette la camera a ogni passo,
// cosa mostra la maquette e quale render si apre. I testi sono in content/it.js (TAPPE).
// Coordinate: unità della scena; nel diorama di SOMO 1 unità = 100 m.
// camera: { diorama, da: [x, y, z], a: [x, y, z] } relativi al centro del diorama ('lotto' = sul lotto 111),
//   sx: spostamento dell'inquadratura (frazione della larghezza, > 0 = il soggetto va a destra), ombra: mezza
//   larghezza dell'area delle ombre.
// testo: 'sinistra' (sul cielo, inchiostro), 'sinistra chiaro' (sopra la giungla), 'centro', 'render' (in basso, sulla foto).

export const DIORAMI = {
  somo: {
    livello: 'dzilam', regione: [-88.9094, 21.3645, -88.8766, 21.4075], larghezza: 34, segmenti: 240,
    posizione: [0, 0, 0], scalaAltezza: 0, base: 2.2,
    profondita: (km) => km * 9,                     // nessun dato di fondale qui: scende piano dalla riva
    fondali: [[0.6, -0.1], [1.8, -0.28], [3.2, -0.5]],
    acqua: '#53B6AC', acquaLato: '#3C9A93',
  },
  sardegna: {
    livello: 'sardegna', regione: [7.25, 38.55, 10.45, 41.45], larghezza: 38, segmenti: 300,
    posizione: [560, 22, -320], scalaAltezza: 0.0011, base: 2.4,
    fondali: [[60, -0.12], [200, -0.3], [1000, -0.7], [2000, -1.1], [2800, -1.45]],
    acqua: '#3E8F93', acquaLato: '#2E7377',
  },
  yucatan: {
    livello: 'yucatan', regione: [-91.6, 18.7, -86.4, 23.0], larghezza: 48, segmenti: 320,
    posizione: [240, 14, 230], scalaAltezza: 0.0014, base: 2.4,
    fondali: [[25, -0.1], [80, -0.24], [200, -0.42], [1000, -0.9], [3000, -1.5]],
    acqua: '#45A6A0', acquaLato: '#2F7F7B',
  },
};

// Giungla attorno ai diorami (colore della terra per quota e distanza dalla costa).
export const COLORI_TERRA = {
  spiaggia: '#EBDDBD',
  giungla: '#7A9066',
  giunglaScura: '#647C52',
  macchia: '#A3A574',
  roccia: '#B9AC8E',
  cima: '#DCD3C0',
};

const MAQUETTE = { pianta: 1, lotti: 1, villaggio: 1 };

export const PASSI_TAPPE = {
  arrivo: {
    camera: { diorama: 'somo', da: [24, 19, 72], a: [-2, -2.5, 2], sx: 0.21, ombra: 30 },
    scena: { ...MAQUETTE, colori: 0 }, testo: 'sinistra',
  },
  progetto: {
    camera: { diorama: 'somo', da: [6.5, 4.6, 31], a: [-0.6, 0, 9.5], sx: 0.15, ombra: 16 },
    scena: { ...MAQUETTE, colori: 0 }, testo: 'sinistra chiaro',
  },
  luogo: {
    camera: { diorama: 'somo', da: [2.2, 1.2, 20.5], a: [0.4, 0.1, 16.1], sx: 0, ombra: 10 },
    scena: { ...MAQUETTE, colori: 0 }, render: { nome: 'bungalow-1', entra: -0.1, ritardo: 1.1 }, testo: 'render',
  },
  'bel-progetto': {
    camera: { diorama: 'somo', da: [44, 48, 118], a: [0, 24, -10], sx: 0, ombra: 30 },
    scena: { ...MAQUETTE, colori: 0 }, render: { nome: null, esce: -0.12 }, testo: 'centro',
  },
  domanda: {
    camera: { diorama: 'sardegna', da: [-34, 24, 56], a: [3, -2, 1], sx: 0.25, ombra: 30 },
    scena: { ...MAQUETTE, colori: 0 }, testo: 'sinistra',
  },
  yucatan: {
    camera: { diorama: 'yucatan', da: [32, 34, 64], a: [-3, -3, 1], sx: 0.24, ombra: 34 },
    scena: { ...MAQUETTE, colori: 0 }, luoghi: ['merida', 'cancun', 'dzilam'], testo: 'sinistra',
  },
  disponibilita: {
    camera: { diorama: 'somo', da: [-5.5, 7.2, 27.5], a: [1.0, 0, 15.2], sx: 0.17, ombra: 12 },
    scena: { ...MAQUETTE, colori: 1 }, testo: 'sinistra chiaro',
  },
  'beach-club': {
    camera: { diorama: 'somo', da: [3.5, 2.6, -2.8], a: [0, 0, -8.6], sx: 0, ombra: 12 },
    scena: { ...MAQUETTE, colori: 1 }, render: { nome: 'beach-club-alto', entra: 0.08, ritardo: 1.4 }, testo: 'render',
  },
  prezzo: {
    camera: { diorama: 'lotto', da: [1.6, 0.8, 1.0], a: [0, 0.03, 0], sx: 0.2, ombra: 4 },
    scena: { ...MAQUETTE, colori: 0, evidenziaLotti: [111] }, render: { nome: null, esce: -0.1 }, testo: 'sinistra chiaro',
  },
};
