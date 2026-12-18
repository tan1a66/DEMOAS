// Geometria del mondo: un'unica superficie che passa da globo a mappa piana.
//
// Ogni punto (lon, lat) è proiettato con la proiezione azimutale equidistante centrata su SOMO:
// (x, y) in unità, x verso est e y verso nord. La superficie poi viene "piegata" su una sfera
// di raggio R / (1 - t): con t = 0 è il globo esatto, con t = 1 è la mappa piana.
// Coordinate del mondo three.js: X = est, Y = alto, Z = sud (il nord è -Z). L'origine è SOMO.

export const R = 100;                       // raggio della Terra in unità
export const UNITA_PER_METRO = R / 6371000; // 1 unità ≈ 63,7 km
const G = Math.PI / 180;

export let CENTRO = { lon: -88.893, lat: 21.372 };
let U0, E0, N0;

export function impostaCentro(lon, lat) {
  CENTRO = { lon, lat };
  U0 = versore(lon, lat);
  E0 = [-Math.sin(lon * G), Math.cos(lon * G), 0];
  N0 = [-Math.sin(lat * G) * Math.cos(lon * G), -Math.sin(lat * G) * Math.sin(lon * G), Math.cos(lat * G)];
}
impostaCentro(CENTRO.lon, CENTRO.lat);

function versore(lon, lat) {
  const cl = Math.cos(lat * G);
  return [cl * Math.cos(lon * G), cl * Math.sin(lon * G), Math.sin(lat * G)];
}

/** lon/lat in gradi → [x est, y nord] in unità, proiezione azimutale equidistante centrata su SOMO. */
export function azimutale(lon, lat) {
  const p = versore(lon, lat);
  const cosc = p[0] * U0[0] + p[1] * U0[1] + p[2] * U0[2];
  const e = p[0] * E0[0] + p[1] * E0[1] + p[2] * E0[2];
  const n = p[0] * N0[0] + p[1] * N0[1] + p[2] * N0[2];
  const s = Math.hypot(e, n);
  if (s < 1e-15) return [0, 0];
  const c = Math.atan2(s, cosc);
  return [(R * c * e) / s, (R * c * n) / s];
}

/** Distanza angolare dal centro, in gradi (serve per scartare la zona dell'antipode in modalità piana). */
export function distanzaAngolare(lon, lat) {
  const p = versore(lon, lat);
  const cosc = p[0] * U0[0] + p[1] * U0[1] + p[2] * U0[2];
  return Math.acos(Math.max(-1, Math.min(1, cosc))) / G;
}

function sinc(x) {
  return Math.abs(x) < 1e-4 ? 1 - (x * x) / 6 : Math.sin(x) / x;
}

/** Curvatura per il valore di appiattimento t (0 globo, 1 piano). */
export const curvatura = (t) => Math.max(0, 1 - t) / R;

/**
 * Piega il punto azimutale (x, y) sulla superficie con curvatura k, alzato di h unità.
 * Restituisce posizione e normale (array di 3 numeri). Stessa formula dello shader in mappa.js.
 */
export function piega(x, y, k, h = 0) {
  const d = Math.hypot(x, y);
  const th = d * k;
  const s = sinc(th);
  const hs = sinc(th * 0.5);
  const scende = d * th * 0.5 * hs * hs;
  const dx = d > 0 ? x / d : 0;
  const dy = d > 0 ? y / d : 0;
  const st = Math.sin(th);
  const n = [dx * st, Math.cos(th), -dy * st];
  return { p: [x * s + n[0] * h, -scende + n[1] * h, -y * s + n[2] * h], n };
}

/** Posizione e assi locali (alto, nord, est) del punto lon/lat sulla superficie con appiattimento t. */
export function punto(lon, lat, t, h = 0) {
  const k = curvatura(t);
  const [x, y] = azimutale(lon, lat);
  const { p, n } = piega(x, y, k, h);
  const dl = 0.002;
  const a = azimutale(lon, lat + dl), b = azimutale(lon, lat - dl);
  const pa = piega(a[0], a[1], k).p, pb = piega(b[0], b[1], k).p;
  let nord = [pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]];
  const dot = nord[0] * n[0] + nord[1] * n[1] + nord[2] * n[2];
  nord = [nord[0] - dot * n[0], nord[1] - dot * n[1], nord[2] - dot * n[2]];
  const l = Math.hypot(...nord) || 1;
  nord = [nord[0] / l, nord[1] / l, nord[2] / l];
  // est = nord × alto
  const est = [
    nord[1] * n[2] - nord[2] * n[1],
    nord[2] * n[0] - nord[0] * n[2],
    nord[0] * n[1] - nord[1] * n[0],
  ];
  return { p, alto: n, nord, est };
}

/** Arco di cerchio massimo tra due punti, come lista di [lon, lat]. */
export function arcoGeodetico(a, b, passi = 128) {
  const pa = versore(a.lon, a.lat), pb = versore(b.lon, b.lat);
  const om = Math.acos(Math.max(-1, Math.min(1, pa[0] * pb[0] + pa[1] * pb[1] + pa[2] * pb[2])));
  const out = [];
  for (let i = 0; i <= passi; i++) {
    const f = i / passi;
    const s1 = Math.sin((1 - f) * om) / Math.sin(om), s2 = Math.sin(f * om) / Math.sin(om);
    const v = [s1 * pa[0] + s2 * pb[0], s1 * pa[1] + s2 * pb[1], s1 * pa[2] + s2 * pb[2]];
    out.push([Math.atan2(v[1], v[0]) / G, Math.asin(Math.max(-1, Math.min(1, v[2]))) / G]);
  }
  return out;
}

/** Distanza in km tra due punti lon/lat. */
export function distanzaKm(a, b) {
  const pa = versore(a.lon, a.lat), pb = versore(b.lon, b.lat);
  return Math.acos(Math.max(-1, Math.min(1, pa[0] * pb[0] + pa[1] * pb[1] + pa[2] * pb[2]))) * 6371;
}
