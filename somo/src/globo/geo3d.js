// Il mondo in scala vera: la Terra è una sfera di raggio 6371 km e 1 unità della scena = 100 m.
// Sistema della scena centrato su SOMO (il centro della tappa di SOMO, al livello del mare):
//   x = est, y = alto, z = sud. Il centro della Terra è in (0, -R, 0).
// Vicino a SOMO i numeri restano piccoli (precisione al centimetro per le cabañas); l'Italia e lo Yucatán
// si guardano da centinaia di chilometri, dove la precisione dei float a 32 bit basta e avanza.
import * as THREE from 'three';
import SAT from '../data/satellite.json';

export const KM = 10;                       // unità per km
export const R = 6371 * KM;                 // raggio della Terra in unità
const G = Math.PI / 180;

const [s0, a0, s1, a1] = SAT.tappe.somo.riquadro;
export const ORIGINE = { lon: (s0 + s1) / 2, lat: (a0 + a1) / 2 };

// base locale all'origine, in coordinate terrestri (ECEF, asse z verso il polo nord)
const ecef = (lon, lat, r = 1) => {
  const cl = Math.cos(lat * G);
  return new THREE.Vector3(cl * Math.cos(lon * G), cl * Math.sin(lon * G), Math.sin(lat * G)).multiplyScalar(r);
};
const U0 = ecef(ORIGINE.lon, ORIGINE.lat);
const E0 = new THREE.Vector3(-Math.sin(ORIGINE.lon * G), Math.cos(ORIGINE.lon * G), 0);
const N0 = new THREE.Vector3().crossVectors(U0, E0);
// dalla Terra alla scena: x = E, y = U, z = -N (matrice di rotazione, colonne = assi della Terra nella scena)
const A = new THREE.Matrix3().set(E0.x, E0.y, E0.z, U0.x, U0.y, U0.z, -N0.x, -N0.y, -N0.z);
const AT = A.clone().transpose();

export const CENTRO = new THREE.Vector3(0, -R, 0);
/** L'asse dei poli (verso nord) nella scena. */
export const POLO = new THREE.Vector3(0, 0, 1).applyMatrix3(A).normalize();

/** Direzione dal centro della Terra (versore) nella scena. */
export function versore(lon, lat, out = new THREE.Vector3()) {
  return out.copy(ecef(lon, lat)).applyMatrix3(A);
}

/** lon, lat in gradi e quota in unità → punto della scena. */
export function punto(lon, lat, quota = 0, out = new THREE.Vector3()) {
  return versore(lon, lat, out).multiplyScalar(R + quota).add(CENTRO);
}

/** Punto della scena → { lon, lat, quota }. */
export function geo(p) {
  const d = p.clone().sub(CENTRO);
  const r = d.length();
  const q = d.multiplyScalar(1 / r).applyMatrix3(AT);
  return { lon: Math.atan2(q.y, q.x) / G, lat: Math.asin(THREE.MathUtils.clamp(q.z, -1, 1)) / G, quota: r - R };
}

/** Assi locali (est, nord, alto) nella scena, per un punto a lon/lat. */
export function assi(lon, lat) {
  const U = versore(lon, lat);
  const E = new THREE.Vector3().crossVectors(POLO, U);
  if (E.lengthSq() < 1e-12) E.set(1, 0, 0);
  E.normalize();
  const N = new THREE.Vector3().crossVectors(U, E).normalize();
  return { E, N, U };
}

/** Distanza angolare (radianti) tra due punti lon/lat. */
export function angolo(a, b) {
  return versore(a.lon, a.lat).angleTo(versore(b.lon, b.lat));
}

/** Direzione verso il sole in un punto: azimut da nord in senso orario ed elevazione, in gradi. */
export function soleIn(lon, lat, azimut, elevazione, out = new THREE.Vector3()) {
  const { E, N, U } = assi(lon, lat);
  const az = azimut * G, el = elevazione * G;
  return out.set(0, 0, 0).addScaledVector(E, Math.sin(az) * Math.cos(el)).addScaledVector(N, Math.cos(az) * Math.cos(el))
    .addScaledVector(U, Math.sin(el)).normalize();
}

/** Coordinate lon/lat di un punto lungo l'arco di cerchio massimo da a a b (f tra 0 e 1). */
export function lungoArco(a, b, f) {
  const va = versore(a.lon, a.lat), vb = versore(b.lon, b.lat);
  const om = va.angleTo(vb);
  if (om < 1e-9) return { lon: a.lon, lat: a.lat };
  const s = Math.sin(om);
  const v = va.multiplyScalar(Math.sin((1 - f) * om) / s).addScaledVector(vb, Math.sin(f * om) / s);
  const q = v.normalize().applyMatrix3(AT);
  return { lon: Math.atan2(q.y, q.x) / G, lat: Math.asin(THREE.MathUtils.clamp(q.z, -1, 1)) / G };
}
