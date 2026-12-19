// Il viaggio completo: tutte le fermate, in ordine, raggruppate per luogo.
// Dentro un luogo la camera si sposta di poco e cambia solo il testo; i voli lunghi sono solo tra un luogo e l'altro.
// I testi sono in content/it.js: `schermata` = id di una schermata dei capitoli, `tappa` = id di TAPPE.passi.
//
// Scena in scala vera (src/globo/geo3d.js): 1 unità = 100 m, x = est, y = alto, z = sud, origine su SOMO.
// camera:
//   { tappa, da, a, sx }  vicino a SOMO: da/a relativi al punto di riferimento della tappa:
//                         'somo' (il centro del sito), 'lotto' (il lotto 111), 'cabana', 'club' (il Club de Playa).
//   { geo: { lon, lat, km, rotta, incl }, sx }  da lontano: il punto guardato, la distanza in km, la rotta
//                         (gradi da nord) e l'inclinazione (0 = guarda giù).
//   { dallAlto: { lon, lat, km, rotta, giu }, sx }  la camera a una quota (km), guarda "giu" gradi sotto l'orizzonte.
//   sx: spostamento dell'inquadratura (frazione della larghezza, > 0 = il soggetto va a destra, il testo sta a sinistra).
// sole: [azimut, elevazione] nel punto guardato.
// volo: { picco (km, la distanza massima durante il volo), durata (s) }.
// render: nome di un render (RENDER_MONDO qui sotto): la foto diventa tridimensionale e prende il posto della scena.
// sito: { visibile, lotti, colori, evidenzia }: il progetto costruito (visibile 0 = il terreno com'è oggi).
// luoghi: segnaposti da accendere (src/regia.js, LUOGHI). rotte: i voli diretti Roma/Milano → Cancún.
// passi: { n: {...} } cambi di scena al clic n della stessa fermata (un altro render, il sito che cresce…).
// pelle: aspetto del testo, se non quello previsto dal tipo di schermata ('targa', 'foglio', 'cielo', 'render').

import { SOLE_SOMO } from './regia-foto.js';

const SOLE_GLOBO = [235, 52];
const SOLE_ITALIA = [228, 34];
const SOLE_YUC = [265, 30];

/** Intorno al sito, dal lato sud (il mare all'orizzonte): angolo in gradi (0 = da sud), distanza e quota in unità. */
const giro = (gradi, dist, quota, a = [0, 0, 0], sx = 0.28) => {
  const r = (gradi * Math.PI) / 180;
  return { tappa: 'somo', da: [Math.sin(r) * dist, quota, Math.cos(r) * dist], a, sx };
};
const geo = (lon, lat, km, rotta = 0, incl = 0, sx = 0.25) => ({ geo: { lon, lat, km, rotta, incl }, sx });

// Dove si riparte quando si lascia un render girato a terra (a terra il mondo non si guarda).
const SOPRA_SOMO = { tappa: 'somo', da: [0, 45, 55], a: [0, 0, -4] };
const SOPRA_DZILAM = { geo: { lon: -88.89, lat: 21.33, km: 9, rotta: 0, incl: 58 } };
const SOPRA_BACALAR = { geo: { lon: -88.37, lat: 18.64, km: 26, rotta: 20, incl: 52 } };
// Il punto (qualsiasi, a terra) da cui si guardano i render: la scena sotto non si vede.
const A_TERRA = { tappa: 'cabana', da: [0.12, 0.017, 0.16], a: [0, 0.035, 0], sx: 0 };

// I render e le foto che diventano tridimensionali (public/img + la profondità in public/profondita).
// modo 'suolo': ripreso dall'alto, si appoggia sul terreno; 'prof': la profondità stimata (vicino/lontano in unità).
const prof = (aggancio, opz = {}) => ({ camera: A_TERRA, modo: 'prof', vicino: 0.03, lontano: 0.55, cielo: 3, centro: [0.5, 0.55], respiro: 0.04, aggancio, ...opz });
export const RENDER_MONDO = {
  'somo-aereo': { camera: { tappa: 'somo', da: [0, 1.2, 6.54], a: [0, 0, 0], sx: 0 }, modo: 'suolo', cielo: 400, centro: [0.5, 0.42], respiro: 0.03 },
  'bungalow-1': prof(SOPRA_SOMO),
  'bungalow-2': prof(SOPRA_SOMO),
  'luogo-autentico': prof(SOPRA_SOMO, { lontano: 0.8 }),
  esperienziale: prof(SOPRA_SOMO, { lontano: 0.8 }),
  ingresso: prof(SOPRA_SOMO, { lontano: 0.7 }),
  materiali: prof(SOPRA_SOMO, { lontano: 0.3, cielo: 1.5 }),
  'club-ristoranti': prof(SOPRA_SOMO, { lontano: 0.5 }),
  'club-eventi': prof(SOPRA_SOMO, { lontano: 0.5 }),
  'beach-club-terrazza': prof(SOPRA_SOMO, { lontano: 0.9, cielo: 5 }),
  'spiaggia-1': prof(SOPRA_SOMO, { lontano: 2.5, cielo: 12 }),
  'spiaggia-2': prof(SOPRA_SOMO, { lontano: 2.5, cielo: 12 }),
  'laguna-pontile': prof(SOPRA_DZILAM, { lontano: 2.5, cielo: 12 }),
  fenicotteri: prof(SOPRA_DZILAM, { lontano: 2.5, cielo: 12 }),
  'cartello-dzilam': prof(SOPRA_DZILAM, { lontano: 1.2, cielo: 6, taglio: [0.5, 0.42] }),
  'laguna-barche': prof(SOPRA_DZILAM, { lontano: 2.5, cielo: 12 }),
  'indigo-render-1': prof(SOPRA_BACALAR, { lontano: 1.2, cielo: 6 }),
  'indigo-render-2': prof(SOPRA_BACALAR, { lontano: 1.2, cielo: 6 }),
  'indigo-render-3': prof(SOPRA_BACALAR, { lontano: 1.2, cielo: 6 }),
};

const SITO = { visibile: 1, lotti: 1, colori: 1 };
const LOTTO = { visibile: 1, lotti: 1, colori: 0, evidenzia: [111] };

export const VIAGGIO = [
  // ───────────── Apertura: SOMO
  { id: 'arrivo', tappa: 'arrivo', camera: geo(-88.89, 21.47, 30, 0, 74, 0), sole: SOLE_SOMO, pelle: 'apertura' },
  { id: 'progetto', tappa: 'progetto', render: 'somo-aereo' },
  { id: 'benvenuti', tappa: 'benvenuti', render: 'bungalow-1', pelle: 'render' },
  { id: 'bel-progetto', camera: { dallAlto: { lon: -89.6, lat: 19.9, km: 420, rotta: 52, giu: 12 }, sx: 0 }, sole: [255, 24], pelle: 'cielo' },

  // ───────────── 1. Italia dall'alto
  { id: 'domanda', camera: geo(12.2, 42.1, 2350, 0, 14, 0.24), sole: SOLE_ITALIA, luoghi: ['roma', 'milano'], volo: { picco: 9000, durata: 8 } },
  { id: 'tre-tappe', camera: geo(12.9, 42.6, 2050, 8, 22, 0.3), sole: SOLE_ITALIA, luoghi: ['roma', 'milano'] },

  // ───────────── 2. Il globo: le destinazioni a confronto
  { id: 'turismo-cambia', camera: geo(-8, 30, 13000, 0, 0, 0.27), sole: SOLE_GLOBO, volo: { durata: 7 } },
  { id: 'confronto', camera: geo(-38, 25, 16000, 0, 0, 0.2), sole: SOLE_GLOBO, volo: { durata: 5 } },
  { id: 'dest-yucatan', camera: geo(-89, 20.6, 8000, 0, 0, 0.3), sole: SOLE_GLOBO, luoghi: ['yucatan'], volo: { picco: 14000, durata: 5.5 } },
  { id: 'dest-punta-cana', camera: geo(-68.4, 18.6, 8000, 0, 0, 0.3), sole: SOLE_GLOBO, luoghi: ['puntacana'], volo: { picco: 9000, durata: 4.5 } },
  { id: 'dest-asia', camera: geo(110, 8, 9000, 0, 0, 0.3), sole: SOLE_GLOBO, luoghi: ['asia', 'filippine', 'bali', 'thailandia'], volo: { picco: 15000, durata: 7.5 } },
  { id: 'dest-paraguay', camera: geo(-57.6, -25.3, 8500, 0, 0, 0.3), sole: SOLE_GLOBO, luoghi: ['paraguay'], volo: { picco: 15000, durata: 7.5 } },
  { id: 'nessun-vincitore', camera: { dallAlto: { lon: -48, lat: -6, km: 16000, rotta: 0, giu: 71 }, sx: 0 }, sole: SOLE_GLOBO, volo: { durata: 5 } },
  { id: 'diversificare', camera: geo(-25, 22, 21000, 0, 0, 0.36), sole: SOLE_GLOBO, volo: { durata: 4 } },
  { id: 'tempesta', camera: geo(-76, 19, 3600, 0, 22, 0.08), sole: [250, 40], luoghi: ['puntacana', 'cancun'], volo: { picco: 16000, durata: 6.5 } },

  // ───────────── 3. Yucatán
  { id: 'applichiamo', camera: geo(-88.6, 20.7, 4200, 0, 10, 0.26), sole: SOLE_YUC, luoghi: ['yucatan'], volo: { durata: 4.5 } },
  { id: 'dove', camera: geo(-40, 33, 10500, 0, 0, 0.24), sole: SOLE_GLOBO, luoghi: ['roma', 'milano', 'cancun'], rotte: true, volo: { durata: 5.5 } },
  { id: 'risposte', camera: geo(-88.25, 20.75, 1180, 0, 18, 0.34), sole: SOLE_YUC, luoghi: ['merida', 'cancun', 'dzilam', 'golfo', 'caraibi'], volo: { picco: 11000, durata: 7 } },
  { id: 'foto-yucatan', camera: geo(-89.4, 20.95, 380, 0, 38, 0.3), sole: SOLE_YUC, luoghi: ['merida'] },

  // ───────────── 4. Dzilam e la costa
  { id: 'contesto', camera: geo(-88.87, 21.33, 30, 0, 46, 0.26), sole: SOLE_SOMO, luoghi: ['dzilam', 'riserva', 'golfo'], volo: { durata: 6 } },
  { id: 'natura', render: 'laguna-pontile', passi: { 1: { render: 'fenicotteri' } } },
  { id: 'offerta-esistente', render: 'cartello-dzilam', passi: { 1: { render: 'laguna-barche' } } },
  { id: 'chi-sceglie', camera: geo(-88.893, 21.375, 8, 0, 44, 0.34), sole: SOLE_SOMO, luoghi: ['dzilam'] },
  { id: 'prezzo-basso', camera: { dallAlto: { lon: -88.9, lat: 21.29, km: 3.2, rotta: 4, giu: 7 }, sx: 0 }, sole: SOLE_SOMO },

  // ───────────── 5. Il terreno com'è oggi (la selva, il progetto non c'è ancora)
  { id: 'cinque-verifiche', camera: giro(-50, 13, 8) },
  { id: 'tipi-terreno', camera: geo(-88.89, 21.335, 14, 0, 56, 0.3), sole: SOLE_SOMO, luoghi: ['golfo'] },
  { id: 'cinque-documenti', camera: giro(-35, 11, 7, [0, 0, 0], 0.32) },
  { id: 'compromesso', camera: giro(-20, 12, 10, [0, 0, 0], 0.38) },
  { id: 'regime', camera: giro(-5, 14, 8, [0, 0, 0], 0.3) },
  { id: 'permessi', camera: giro(10, 11, 6, [0, 0, 0], 0.32) },
  { id: 'esperto', camera: giro(25, 13, 8) },
  { id: 'errori', camera: giro(40, 14, 10, [0, 0, 0], 0.36) },

  // ───────────── 6. Chi c'è dietro: Bacalar e Ruiloba
  { id: 'chi-titolo', camera: geo(-88.5, 20.0, 950, 0, 12, 0.26), sole: SOLE_YUC, luoghi: ['dzilam', 'bacalar'], volo: { durata: 5 } },
  { id: 'jose-maria', camera: geo(-88.36, 18.66, 85, 340, 40, 0.08), sole: [255, 30], luoghi: ['bacalar'], volo: { durata: 5.5 } },
  { id: 'indigo', render: 'indigo-render-1', passi: { 1: { render: 'indigo-render-2' }, 2: { render: 'indigo-render-3' } } },
  { id: 'indigo-cantiere', camera: geo(-88.38, 18.68, 75, 20, 36, 0.08), sole: [255, 30], luoghi: ['bacalar'] },
  { id: 'ruiloba', camera: { tappa: 'somo', da: [-6, 22, 30], a: [0, 0, -2], sx: 0.1 }, sole: SOLE_SOMO, luoghi: ['ruiloba'], volo: { durata: 6.5 } },
  { id: 'notizie', camera: { tappa: 'somo', da: [6, 20, 28], a: [0, 0, -2], sx: 0.06 }, sole: SOLE_SOMO, luoghi: ['ruiloba'] },

  // ───────────── 7. Così nasce SOMO: i render
  { id: 'tendenze', camera: geo(-88.9, 21.45, 22, 8, 72, 0), sole: SOLE_SOMO },
  { id: 'luogo', render: 'luogo-autentico', pelle: 'render' },
  { id: 'esperienziale', render: 'esperienziale', pelle: 'render' },
  { id: 'il-progetto', render: 'somo-aereo', pelle: 'render' },

  // ───────────── 8. La pianta 3D (E per esplorarla)
  { id: 'mappa', camera: { tappa: 'somo', da: [1.5, 6.5, 7.5], a: [0.3, 0, 0], sx: 0.22 }, sole: SOLE_SOMO, sito: { visibile: 1, lotti: 1, colori: 0 } },
  { id: 'lotti', camera: { tappa: 'somo', da: [2.6, 3.9, 5.6], a: [0.3, 0, 0.3], sx: 0.2 }, sole: SOLE_SOMO, sito: SITO },
  { id: 'ingresso', render: 'ingresso', pelle: 'render' },
  { id: 'bungalow', render: 'bungalow-1', passi: { 1: { render: 'bungalow-2' } }, pelle: 'render' },
  { id: 'materiali', render: 'materiali', pelle: 'render' },   // la doccia (foto verticale) resta una stampa
  { id: 'club', render: 'club-ristoranti', passi: { 3: { render: 'club-eventi' } }, pelle: 'render' },

  // ───────────── 9. Il mare
  { id: 'beach-club', camera: { tappa: 'club', da: [0.28, 3.3, 0], a: [0, 0, 0], sx: 0 }, sole: SOLE_SOMO, sito: { visibile: 1, lotti: 0 }, passi: { 1: { render: 'beach-club-terrazza' } }, pelle: 'render' },
  { id: 'spiaggia', render: 'spiaggia-1', passi: { 1: { render: 'spiaggia-2' } }, pelle: 'render' },

  // ───────────── 10. I lavori (il terreno oggi; con la linea del tempo il progetto cresce)
  { id: 'progressi', camera: giro(-15, 8, 4, [0, 0, 0], 0) },
  { id: 'catasto', camera: giro(5, 8.5, 4.6, [0, 0, 0], 0) },
  { id: 'tempo', camera: { tappa: 'somo', da: [0, 7, 9.5], a: [0, 0, 3.2], sx: 0 }, sole: SOLE_SOMO, passi: { 1: { sito: { visibile: 1, lotti: 1, colori: 0 } } } },

  // ───────────── 11. Il lotto 111, l'offerta, la chiusura
  { id: 'tuo-investimento', camera: { tappa: 'somo', da: [0, 3.4, 15], a: [0, 2.0, -12], sx: 0 }, sole: SOLE_SOMO, sito: { visibile: 1, lotti: 0 } },
  { id: 'perche-adesso', camera: { tappa: 'lotto', da: [2.6, 3.2, 3.8], a: [0, 0, 0], sx: 0.3 }, sole: SOLE_SOMO, sito: SITO },
  { id: 'cosa-ottiene', camera: { tappa: 'lotto', da: [3.4, 2.8, 2.2], a: [0, 0, 0], sx: 0.3 }, sole: SOLE_SOMO, sito: SITO },
  { id: 'prezzo', camera: { tappa: 'lotto', da: [1.5, 1.9, 1.7], a: [0, 0, 0], sx: 0.22 }, sole: SOLE_SOMO, sito: LOTTO },
  { id: 'scenari', camera: { tappa: 'lotto', da: [0.4, 4.6, 3.4], a: [0, 0, 1.1], sx: 0 }, sole: SOLE_SOMO, sito: LOTTO },
  { id: 'proiezione', camera: { tappa: 'lotto', da: [-2.4, 3.0, 3.0], a: [0, 0, 0], sx: 0.34 }, sole: SOLE_SOMO, sito: LOTTO },
  { id: 'vantaggi', camera: { tappa: 'lotto', da: [-3.2, 2.6, 1.6], a: [0, 0, 0], sx: 0.33 }, sole: SOLE_SOMO, sito: LOTTO },
  { id: 'vantaggi-speciali', camera: { tappa: 'somo', da: [4.5, 6, 9], a: [0.5, 0, 0], sx: 0.36 }, sole: SOLE_SOMO, sito: SITO },
  { id: 'offerta', camera: { tappa: 'lotto', da: [2.0, 2.4, 2.4], a: [0, 0, 0], sx: 0.3 }, sole: SOLE_SOMO, sito: LOTTO },
  { id: 'passi', camera: { tappa: 'somo', da: [-3, 7, 10], a: [0, 0, 0], sx: 0.26 }, sole: SOLE_SOMO, sito: SITO },
  { id: 'prenotazioni', camera: { tappa: 'lotto', da: [1.2, 3.5, 3.0], a: [0, 0, 0], sx: 0.33 }, sole: SOLE_SOMO, sito: SITO },
  { id: 'finanziamento', camera: { tappa: 'somo', da: [3, 5, 9], a: [0, 0, 0], sx: 0.3 }, sole: SOLE_SOMO, sito: SITO },
  { id: 'garanzia', camera: { tappa: 'somo', da: [0, 4.5, 13], a: [0, 3.2, -12], sx: 0 }, sole: SOLE_SOMO, sito: { visibile: 1, lotti: 0 } },
  { id: 'chiusura', camera: { tappa: 'somo', da: [-2, 9, 13], a: [1, 2.5, -16], sx: 0 }, sole: SOLE_SOMO, sito: { visibile: 1, lotti: 0 }, volo: { durata: 6 } },
];
