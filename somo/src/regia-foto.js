// Regia del viaggio sul globo: dove si mette la camera a ogni passo, da dove viene il sole, quali luoghi si
// accendono e quale render si apre. I testi sono in content/it.js (TAPPE).
// Scena in scala vera (src/globo/geo3d.js): 1 unità = 100 m, x = est, y = alto, z = sud, origine su SOMO.
// camera:
//   { tappa, da, a, sx }  vicino a SOMO: da/a in unità relativi al punto di riferimento della tappa:
//                         'somo' (il centro del sito), 'lotto' (il lotto 111), 'cabana', 'club' (il Club de Playa).
//   { geo: { lon, lat, km, rotta, incl }, sx }  da lontano: il punto guardato, la distanza in km, la rotta
//                         (gradi da nord) e l'inclinazione (0 = guarda giù).
//   { dallAlto: { lon, lat, km, rotta, giu }, sx }  la camera a una quota (km), guarda "giu" gradi sotto l'orizzonte.
//   sx: spostamento dell'inquadratura (frazione della larghezza, > 0 = il soggetto va a destra).
// sole: [azimut, elevazione] nel punto guardato (tra un passo e l'altro si passa con dolcezza).
// volo: { picco (km, la distanza massima durante il volo), durata (s) }.
// testo: 'targa', 'cielo' (frase grande nel cielo), 'apertura' (logo), 'render'.

export const SOLE_SOMO = [284, 17];           // luce d'oro del tardo pomeriggio, da ovest-nord-ovest

export const LUCE = {
  intensitaSole: 10,          // la stessa per la superficie, le nuvole e l'atmosfera
  esposizione: 1.0,
  mie: 0.022,                 // foschia (diffusione di Mie al suolo, 1/km)
  intensitaAmbienteSito: 1.0, // luce del cielo sulle cabañas
};

// Cielo sereno sopra le tappe (km): le nuvole vere restano tutto intorno.
export const SERENO = [
  { lon: 12.4, lat: 42.4, raggio: 620, sfuma: 420 },
  { lon: -88.7, lat: 20.6, raggio: 560, sfuma: 420 },
  { lon: -90.9, lat: 22.4, raggio: 360, sfuma: 320 },
];

// Voli diretti verso Cancún (le rotte si disegnano durante il volo dall'Italia allo Yucatán).
export const ROTTE = [
  { da: 'roma', a: 'cancun' },
  { da: 'milano', a: 'cancun' },
];

// Il Club de Playa: il render dall'alto è appoggiato sulla costa (larghezza in unità, orientamento: il mare a destra).
export const CLUB = { lon: -88.87, larghezza: 3.6 };

export const PASSI_FOTO = {
  arrivo: {
    // in alto sopra la costa, verso nord: il mare, l'orizzonte e la luce d'oro da sinistra; SOMO in basso al centro
    camera: { geo: { lon: -88.89, lat: 21.47, km: 30, rotta: 0, incl: 74 }, sx: 0 }, sole: SOLE_SOMO, testo: 'apertura', credito: true,
  },
  progetto: {
    // il punto da cui è ripreso il render aereo di SOMO (verso nord, il mare all'orizzonte): ci si scende e il
    // render si materializza sul terreno
    camera: { tappa: 'somo', da: [0, 1.2, 6.54], a: [0, 0, 0], sx: 0 }, sole: SOLE_SOMO, testo: 'targa',
    render: { nome: 'somo-aereo', modo: 'suolo', cielo: 400, centro: [0.5, 0.42], respiro: 0.03 },
  },
  luogo: {
    // giù tra le cabañas, ad altezza d'occhio: il render della cabaña prende il posto della scena
    camera: { tappa: 'cabana', da: [0.12, 0.017, 0.16], a: [0, 0.035, 0], sx: 0 }, sole: SOLE_SOMO,
    render: {
      nome: 'bungalow-1', modo: 'prof', vicino: 0.03, lontano: 0.55, cielo: 3, centro: [0.5, 0.55], respiro: 0.04,
      // dal mondo ci si arriva (e se ne riparte) da qui, in alto sopra SOMO: a terra il mondo non si guarda
      aggancio: { tappa: 'somo', da: [0, 45, 55], a: [0, 0, -4] },
    }, testo: 'render',
  },
  'bel-progetto': {
    // in alto sopra lo Yucatán: la curva della Terra, l'atmosfera azzurra e lo spazio, lo sguardo verso l'Atlantico
    camera: { dallAlto: { lon: -89.6, lat: 19.9, km: 420, rotta: 52, giu: 12 }, sx: 0 }, sole: [255, 24],
    testo: 'cielo',
  },
  domanda: {
    camera: { geo: { lon: 12.2, lat: 42.1, km: 2350, rotta: 0, incl: 14 }, sx: 0.22 }, sole: [228, 34],
    luoghi: ['roma', 'milano'], testo: 'targa', credito: true,
  },
  yucatan: {
    camera: { geo: { lon: -88.25, lat: 20.75, km: 1180, rotta: 0, incl: 18 }, sx: 0.25 }, sole: [265, 30],
    volo: { picco: 24000, durata: 8.5 }, rotte: true,
    luoghi: ['merida', 'cancun', 'dzilam', 'golfo', 'caraibi'], testo: 'targa', credito: true,
  },
  disponibilita: {
    camera: { tappa: 'somo', da: [3.5, 5.2, 7.6], a: [0.2, 0, 0.2], sx: 0.18 }, sole: SOLE_SOMO, sito: { lotti: 1, colori: 1, visibile: 1 }, testo: 'targa', credito: true,
  },
  'beach-club': {
    camera: { tappa: 'club', da: [0.28, 3.3, 0], a: [0, 0, 0], sx: 0 }, sole: SOLE_SOMO, sito: { lotti: 0, visibile: 1 },
    testo: 'render',
  },
  prezzo: {
    camera: { tappa: 'lotto', da: [1.5, 1.9, 1.7], a: [0, 0, 0], sx: 0.2 }, sole: SOLE_SOMO, sito: { lotti: 1, colori: 0, evidenzia: [111], visibile: 1 },
    testo: 'targa', credito: true,
  },
};
