// La pianta del castello: tre bastioni e le scale che li uniscono.
//
//      STORIA (l'ufficio)              CONTATTI (divano e piscina)
//              \                         /
//               \_______ HOME _________/        ← la piazza del logo di legno
//                          |
//                 scala d'ingresso dalle nuvole
//
// Dalla home si diramano due scale: a sinistra sale alla storia, a destra ai contatti.
import * as THREE from 'three';

export const CLOUD_Y = -13;     // sommità del banco di nuvole (circa)
export const BASE = -20;        // fondo dei basamenti (nascosto nelle nuvole)

// il salotto di Casa Skoura resta al centro del mondo (la piscina è il riferimento dell'acqua)
export const P1 = { x: 0, y: 0, z: -1, r: 10 };          // CONTATTI
export const H = { x: -14, y: -4, z: 20, r: 7 };          // HOME: il logo di legno
export const PS = { x: -32, y: 3.2, z: -8, r: 12 };        // STORIA: l'edificio di Enekén e, dietro, il taller

// curva di Bézier quadratica sul piano, percorsa a velocità costante (u = frazione della lunghezza)
export function flatCurve(S, C, E) {
  const raw = (t, o) => o.set((1 - t) ** 2 * S.x + 2 * (1 - t) * t * C.x + t * t * E.x, 0, (1 - t) ** 2 * S.z + 2 * (1 - t) * t * C.z + t * t * E.z);
  const n = 256, lut = [0], a = new THREE.Vector3(), b = new THREE.Vector3();
  raw(0, a);
  for (let i = 1; i <= n; i++) { raw(i / n, b); lut.push(lut[i - 1] + a.distanceTo(b)); a.copy(b); }
  const length = lut[n];
  const at = (u, o = new THREE.Vector3()) => {
    const L = Math.min(1, Math.max(0, u)) * length;
    let i = 1; while (i < n && lut[i] < L) i++;
    const f = (L - lut[i - 1]) / Math.max(1e-9, lut[i] - lut[i - 1]);
    return raw((i - 1 + f) / n, o);
  };
  return { at, length };
}

// scala da un bastione A (uscita con direzione b: 0 = nord, positivo verso est) a un bastione B
function branch(A, b, B, w = 4.2) {
  const d = new THREE.Vector3(Math.sin(b), 0, -Math.cos(b));
  const S = new THREE.Vector3(A.x, 0, A.z).addScaledVector(d, A.r - 0.1);
  const u = new THREE.Vector3(S.x - B.x, 0, S.z - B.z).normalize();
  const E = new THREE.Vector3(B.x, 0, B.z).addScaledVector(u, B.r - 0.1);
  const C = S.clone().addScaledVector(d, S.distanceTo(E) * 0.5);
  return { S, C, E, w, y0: A.y, y1: B.y, arrive: u };
}
export const HIST_STAIR = branch(H, -0.44, PS);   // a sinistra: la storia
export const CONT_STAIR = branch(H, 0.44, P1);    // a destra: i contatti
// la grande scala d'ingresso: sale dal mare di nuvole fino al bordo sud della home
const EH = new THREE.Vector3(H.x, 0, H.z + H.r - 0.1);
export const ENTRY_STAIR = {
  S: new THREE.Vector3(EH.x + 10.5, 0, EH.z + 17), C: new THREE.Vector3(EH.x + 0.3, 0, EH.z + 9.5), E: EH,
  w: 5.2, y0: CLOUD_Y + 1.2, y1: H.y,
};

// lo studio (l'ufficio) sul suo bastione: la facciata guarda la scala che arriva
export const STUDIO = {
  x: PS.x, y: PS.y, z: PS.z, zc: -13.8,   // il centro del bastione cade a metà tra l'edificio e il capannone dietro
  rot: Math.atan2(HIST_STAIR.arrive.x, HIST_STAIR.arrive.z),
};

// angolo nel piano delle forme estruse (x, -z) di una direzione del mondo
export const shapeAngle = (dx, dz) => Math.atan2(-dz, dx);
