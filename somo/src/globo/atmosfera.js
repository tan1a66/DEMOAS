// L'atmosfera terrestre: diffusione singola di Rayleigh (il blu del cielo) e di Mie (la foschia), in km.
// La stessa fisica dà il cielo visto da terra, l'alone azzurro del globo visto dallo spazio, la foschia
// sulle cose lontane e il colore della luce del sole (dorata quando è bassa). Le profondità ottiche verso il sole
// usano l'approssimazione della funzione di Chapman di C. Schüler (GPU Pro 3), senza un secondo ciclo.
// Qui c'è il codice GLSL e lo stesso calcolo in JavaScript (per la luce delle cabañas e la mappa d'ambiente).
import * as THREE from 'three';

export const ATMO = {
  RP: 6371, RA: 6471, HR: 8, HM: 1.25,
  BR: [5.8e-3, 13.5e-3, 33.1e-3], BM: 0.024, G: 0.78,
};

export const GLSL_ATMO = /* glsl */ `
const float A_RP = ${ATMO.RP.toFixed(1)}, A_RA = ${ATMO.RA.toFixed(1)}, A_HR = ${ATMO.HR.toFixed(2)}, A_HM = ${ATMO.HM.toFixed(2)};
const vec3 A_BR = vec3(${ATMO.BR.map((x) => x.toExponential(3)).join(', ')});
uniform float uMie;           // diffusione di Mie al suolo (1/km): più alta = più foschia
float chapman(float X, float h, float c) {
  float s = sqrt(X + h);
  if (c >= 0.0) return s / (s * c + 1.0) * exp(-h);
  float x0 = sqrt(max(1.0 - c * c, 0.0)) * (X + h);
  return 2.0 * sqrt(x0) * exp(X - x0) - s / (1.0 - s * c) * exp(-h);
}
// trasparenza dell'atmosfera da una quota (km) verso una direzione (coseno dallo zenit); 0 se la Terra fa ombra
vec3 trasmissione(float h, float c) {
  float r = A_RP + h;
  if (c < 0.0 && r * sqrt(max(1.0 - c * c, 0.0)) < A_RP) return vec3(0.0);
  float tR = A_HR * chapman(A_RP / A_HR, h / A_HR, c);
  float tM = A_HM * chapman(A_RP / A_HM, h / A_HM, c);
  return exp(-(A_BR * tR + uMie * 1.11 * tM));
}
// luce del sole al suolo con il bordo morbido del disco (niente terminatore tagliato col coltello)
vec3 luceSole(float h, float c) {
  return trasmissione(h, max(c, 0.0005)) * smoothstep(-0.012, 0.01, c);
}
`;

const exp3 = (v) => v.map(Math.exp);

function chapman(X, h, c) {
  const s = Math.sqrt(X + h);
  if (c >= 0) return (s / (s * c + 1)) * Math.exp(-h);
  const x0 = Math.sqrt(Math.max(1 - c * c, 0)) * (X + h);
  return 2 * Math.sqrt(x0) * Math.exp(X - x0) - (s / (1 - s * c)) * Math.exp(-h);
}

export function trasmissione(h, c, mie = ATMO.BM) {
  const r = ATMO.RP + h;
  if (c < 0 && r * Math.sqrt(Math.max(1 - c * c, 0)) < ATMO.RP) return [0, 0, 0];
  const tR = ATMO.HR * chapman(ATMO.RP / ATMO.HR, h / ATMO.HR, c);
  const tM = ATMO.HM * chapman(ATMO.RP / ATMO.HM, h / ATMO.HM, c);
  return exp3(ATMO.BR.map((b) => -(b * tR + mie * 1.11 * tM)));
}

/**
 * Radianza del cielo (lineare, senza il disco del sole) vista da una quota h (km) in una direzione.
 * dir e sole sono versori nel sistema locale (y = alto). Usato per la luce d'ambiente delle cabañas.
 */
export function cielo(h, dir, sole, intensita, mie = ATMO.BM, passi = 24) {
  const o = new THREE.Vector3(0, ATMO.RP + h, 0), d = dir.clone().normalize();
  const b = o.dot(d), cA = o.lengthSq() - ATMO.RA * ATMO.RA;
  const disc = b * b - cA;
  if (disc < 0) return [0, 0, 0];
  let t1 = -b + Math.sqrt(disc);
  const cP = o.lengthSq() - ATMO.RP * ATMO.RP, dP = b * b - cP;
  if (dP > 0 && -b - Math.sqrt(dP) > 0) t1 = -b - Math.sqrt(dP);
  const ds = t1 / passi;
  const mu = d.dot(sole);
  const fR = (3 / (16 * Math.PI)) * (1 + mu * mu);
  const g = ATMO.G, fM = (3 / (8 * Math.PI)) * ((1 - g * g) * (1 + mu * mu)) / ((2 + g * g) * Math.pow(1 + g * g - 2 * g * mu, 1.5));
  let odR = 0, odM = 0;
  const sR = [0, 0, 0], sM = [0, 0, 0];
  const p = new THREE.Vector3();
  for (let i = 0; i < passi; i++) {
    p.copy(o).addScaledVector(d, (i + 0.5) * ds);
    const r = p.length(), hh = r - ATMO.RP;
    const dR = Math.exp(-hh / ATMO.HR) * ds, dM = Math.exp(-hh / ATMO.HM) * ds;
    const Tl = trasmissione(hh, p.dot(sole) / r, mie);
    const tv = ATMO.BR.map((bb) => Math.exp(-(bb * (odR + dR * 0.5) + mie * 1.11 * (odM + dM * 0.5))));
    for (let k = 0; k < 3; k++) { sR[k] += tv[k] * Tl[k] * dR; sM[k] += tv[k] * Tl[k] * dM; }
    odR += dR; odM += dM;
  }
  return [0, 1, 2].map((k) => intensita * (sR[k] * ATMO.BR[k] * fR + sM[k] * mie * fM));
}
