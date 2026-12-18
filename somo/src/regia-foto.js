// Regia del viaggio fotorealistico: dove stanno le tappe sotto il mare di nuvole, la luce del tramonto,
// dove si mette la camera a ogni passo, quali luoghi si accendono e quale render si apre.
// I testi sono in content/it.js (TAPPE).
// Scena: x = est, y = alto, z = sud. A SOMO 1 unità = 100 m; l'Italia e lo Yucatán sono in scala ridotta,
// ognuno nel suo varco tra le nuvole. Le nuvole stanno tra 10 e 25 unità di quota.
// camera: { tappa, da, a, sx } con da/a relativi al punto di riferimento della tappa:
//   'somo' (il centro del sito), 'italia', 'yucatan', 'lotto' (il lotto 111), 'cabana', 'club' (il Club de Playa).
//   sx: spostamento dell'inquadratura (frazione della larghezza, > 0 = il soggetto va a destra).
// testo: 'targa' (targa di legno a sinistra), 'cielo' (frase grande nel cielo), 'apertura' (logo), 'render'.

export const SOLE = { azimut: 284, elevazione: 14 };           // luce d'oro del tardo pomeriggio, da ovest-nord-ovest

export const LUCE = {
  sole: '#FFD3A2', intensitaSole: 7.0,
  ambiente: { zenit: '#5F86B8', orizzonte: '#E9B98F', terra: '#6B6152', alone: '#FFB070' }, intensitaAmbiente: 0.95,
  esposizione: 0.95,
  // colori per acqua e nuvole (lineari dopo la conversione)
  cielo: { zenit: '#6E92C2', orizzonte: '#F2C49A', sole: '#FFD7A8' },
  nuvole: { sole: '#FFD6A6', cielo: '#9DB3D3', base: '#5E5A6A', nebbia: '#E9C7A6' },
  nebbia: { colore: '#E9C7A6', densita: 0.0011 },
};

export const NUVOLE = { base: 10, cima: 24, copertura: 0.74, scala: 0.017, sigma: 3.2 };

export const TAPPE_FOTO = {
  somo: {
    sat: 'somo', livello: 'dzilam', posizione: [0, 0, 0], larghezza: 192, segmenti: 420, scalaAltezza: 0, oceano: false, onde: 0.1, dettaglio: 1,
    // il varco: sito, paese e spiaggia; le nuvole tornano piene a 2,6 volte
    varco: { x: 8, z: 6, a: 44, b: 38, anello: 1.8, dentro: 0, bordo: 0.34 },
  },
  italia: {
    sat: 'italia', livello: 'italia', posizione: [1500, 0, -320], larghezza: 60, segmenti: 420, scalaAltezza: 0.00024, oceano: true, onde: 0.05,
    varco: { x: 0, z: 0, a: 27.5, b: 31.5, anello: 1.14, dentro: 0, bordo: 0.3 },
  },
  yucatan: {
    sat: 'yucatan', livello: 'yucatan', posizione: [330, 0, -90], larghezza: 60, segmenti: 380, scalaAltezza: 0.0009, oceano: true, onde: 0.05,
    varco: { x: 0, z: 0, a: 31, b: 24.5, anello: 1.18, dentro: 0, bordo: 0.3 },
  },
};

// Voli diretti verso Cancún (le rotte si disegnano durante il volo dall'Italia allo Yucatán).
export const ROTTE = [
  { da: 'roma', a: 'cancun' },
  { da: 'milano', a: 'cancun' },
];

// Il Club de Playa: il render dall'alto è appoggiato sulla costa (larghezza in unità, orientamento: il mare a destra).
export const CLUB = { lon: -88.87, larghezza: 3.6 };

export const PASSI_FOTO = {
  arrivo: {
    camera: { tappa: 'somo', da: [18, 58, 40], a: [3, 0, -4], sx: 0.2 }, testo: 'apertura', credito: true,
  },
  progetto: {
    camera: { tappa: 'somo', da: [9, 6.5, 15], a: [-0.4, 0, -0.6], sx: 0.17 }, testo: 'targa', credito: true,
  },
  luogo: {
    camera: { tappa: 'cabana', da: [0.42, 0.2, 0.55], a: [0, 0.04, 0], sx: 0 },
    render: { nome: 'bungalow-1', entra: -0.08, ritardo: 1.6, da: 'cabana' }, testo: 'render',
  },
  'bel-progetto': {
    camera: { tappa: 'somo', da: [30, 62, 120], a: [-30, 44, -60], sx: 0 }, render: { nome: null, esce: -0.1 }, testo: 'cielo',
  },
  domanda: {
    camera: { tappa: 'italia', da: [16, 74, 66], a: [1, 0, 3], sx: 0.22 }, luoghi: ['roma', 'milano'], testo: 'targa', credito: true,
  },
  yucatan: {
    camera: { tappa: 'yucatan', da: [14.2, 55, 35.7], a: [12, 0, -5], sx: 0.25 }, rotte: true,
    luoghi: ['merida', 'cancun', 'dzilam', 'golfo', 'caraibi'], testo: 'targa', credito: true,
  },
  disponibilita: {
    camera: { tappa: 'somo', da: [3.5, 5.2, 7.6], a: [0.2, 0, 0.2], sx: 0.18 }, sito: { lotti: 1, colori: 1 }, testo: 'targa', credito: true,
  },
  'beach-club': {
    camera: { tappa: 'club', da: [0.28, 3.3, 0], a: [0, 0, 0], sx: 0 }, sito: { lotti: 0 },
    render: { nome: 'beach-club-alto', entra: 0.04, ritardo: 2.2 }, testo: 'render',
  },
  prezzo: {
    camera: { tappa: 'lotto', da: [1.5, 1.9, 1.7], a: [0, 0, 0], sx: 0.2 }, sito: { lotti: 1, colori: 0, evidenzia: [111] },
    render: { nome: null, esce: -0.08 }, testo: 'targa', credito: true,
  },
};
