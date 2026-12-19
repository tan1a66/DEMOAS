// I voli della camera, come in Google Earth: la camera guarda sempre un punto della Terra da una distanza, con una
// direzione (rotta, da nord) e un'inclinazione (0 = guarda giù). Tra due inquadrature si segue il percorso
// "zoom e spostamento" di van Wijk e Nuij (2003): ci si allontana quanto basta, ci si sposta, ci si riavvicina,
// a velocità percepita costante. Il nord resta in alto, niente avvitamenti, niente picchiate.
import * as THREE from 'three';
import { R, CENTRO as CENTRO_T, punto, geo, assi, angolo, lungoArco } from './geo3d.js';

const G = Math.PI / 180;

/** Inquadratura → stato canonico { lon, lat, h, D, H, tau, sx } (h e D in unità, angoli in radianti). */
export function statoDaPunti(da, a, sx = 0) {
  const g = geo(a);
  const l = a.clone().sub(da);
  const D = l.length();
  l.multiplyScalar(1 / D);
  const { E, N, U } = assi(g.lon, g.lat);
  const tau = Math.acos(THREE.MathUtils.clamp(-l.dot(U), -1, 1));
  const H = Math.atan2(l.dot(E), l.dot(N));
  return { lon: g.lon, lat: g.lat, h: g.quota, D, H, tau, sx };
}

export function statoGeo({ lon, lat, km, rotta = 0, incl = 0, sx = 0, quota = 0 }) {
  return { lon, lat, h: quota, D: km * 10, H: rotta * G, tau: incl * G, sx };
}

const _r = new THREE.Vector3(), _u = new THREE.Vector3(), _l = new THREE.Vector3(), _m = new THREE.Matrix4();

/** Mette la camera nello stato st (posizione e orientamento). Restituisce il punto guardato. */
export function posaCamera(st, camera, bersaglio = new THREE.Vector3()) {
  const { E, N, U } = assi(st.lon, st.lat);
  punto(st.lon, st.lat, st.h, bersaglio);
  const sH = Math.sin(st.H), cH = Math.cos(st.H), sT = Math.sin(st.tau), cT = Math.cos(st.tau);
  _l.set(0, 0, 0).addScaledVector(E, sT * sH).addScaledVector(N, sT * cH).addScaledVector(U, -cT);
  camera.position.copy(bersaglio).addScaledVector(_l, -st.D);
  _r.set(0, 0, 0).addScaledVector(E, cH).addScaledVector(N, -sH);
  _u.crossVectors(_r, _l).normalize();
  _m.makeBasis(_r, _u, _l.clone().negate());
  camera.quaternion.setFromRotationMatrix(_m);
  return bersaglio;
}

/** Il percorso di van Wijk e Nuij tra due "larghezze di vista" w0, w1 a distanza u1. */
export function zoomSpostamento(u1, w0, w1, rho = 1.42) {
  const r2 = rho * rho, r4 = r2 * r2;
  if (u1 < 1e-4 * Math.max(w0, w1)) {
    const S = Math.abs(Math.log(w1 / w0)) / rho, k = Math.sign(w1 - w0);
    return { S, u: () => 0, w: (s) => w0 * Math.exp(k * rho * s), picco: Math.max(w0, w1) };
  }
  const b0 = (w1 * w1 - w0 * w0 + r4 * u1 * u1) / (2 * w0 * r2 * u1);
  const b1 = (w1 * w1 - w0 * w0 - r4 * u1 * u1) / (2 * w1 * r2 * u1);
  const r0 = Math.log(-b0 + Math.sqrt(b0 * b0 + 1)), r1 = Math.log(-b1 + Math.sqrt(b1 * b1 + 1));
  const S = (r1 - r0) / rho;
  const u = (s) => (w0 / r2) * Math.cosh(r0) * Math.tanh(rho * s + r0) - (w0 / r2) * Math.sinh(r0);
  const w = (s) => (w0 * Math.cosh(r0)) / Math.cosh(rho * s + r0);
  const picco = r0 < 0 && r1 > 0 ? w0 * Math.cosh(r0) : Math.max(w0, w1);
  return { S, u, w, picco };
}

/** Il rho che porta il percorso a una larghezza massima (per vedere tutto il globo tra Italia e Messico). */
function rhoPerPicco(u1, w0, w1, picco) {
  let lo = 0.3, hi = 8;
  for (let i = 0; i < 50; i++) {
    const m = (lo + hi) / 2;
    if (zoomSpostamento(u1, w0, w1, m).picco < picco) lo = m; else hi = m;
  }
  return (lo + hi) / 2;
}

const angoloBreve = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const liscio = (t) => t * t * (3 - 2 * t);

/**
 * Il volo da A a B: restituisce { durata, stato(t) } con t tra 0 e 1 (già con partenza e arrivo dolci).
 * opz.picco: larghezza massima (unità); opz.durata: durata fissa (secondi).
 */
export function volo(A, B, opz = {}) {
  const u1 = angolo(A, B) * R;
  const w0 = A.D, w1 = B.D;
  const rho = opz.picco ? rhoPerPicco(u1, w0, w1, opz.picco) : opz.rho || 1.42;
  const P = zoomSpostamento(u1, w0, w1, rho);
  const wRif = Math.max(w0, w1);
  const durata = opz.durata || THREE.MathUtils.clamp(1.7 + P.S * 0.72, 2.2, 8.5);
  const dH = angoloBreve(A.H, B.H);
  const stato = (t) => {
    // partenza e arrivo morbidi (accelerazione e frenata sinusoidali)
    const e = 0.5 - 0.5 * Math.cos(Math.PI * THREE.MathUtils.clamp(t, 0, 1));
    const s = e * P.S;
    const fu = u1 > 0 ? THREE.MathUtils.clamp(P.u(s) / u1, 0, 1) : e;
    const w = P.w(s);
    const pos = lungoArco(A, B, fu);
    const f = liscio(e);
    // più si sale, più la camera guarda giù: dall'alto niente orizzonti che girano
    const g = THREE.MathUtils.clamp(1 - Math.log(w / wRif) / Math.log(3.5), 0, 1);
    return {
      lon: pos.lon, lat: pos.lat, h: THREE.MathUtils.lerp(A.h, B.h, fu), D: w,
      H: A.H + dH * f, tau: THREE.MathUtils.lerp(A.tau, B.tau, f) * g, sx: THREE.MathUtils.lerp(A.sx, B.sx, liscio(THREE.MathUtils.clamp((e - 0.3) / 0.7, 0, 1))),
      sole: A.sole && B.sole ? [A.sole[0] + angoloBreve(A.sole[0] * G, B.sole[0] * G) / G * f, THREE.MathUtils.lerp(A.sole[1], B.sole[1], f)] : B.sole,
      avanzamento: fu, larghezza: w,
    };
  };
  return { durata, stato, S: P.S, picco: P.picco };
}

/** Inquadratura data dalla camera: lon/lat sotto la camera, quota (km), rotta e quanti gradi guarda sotto l'orizzonte. */
export function statoDaCamera({ lon, lat, km, rotta = 0, giu = 20, sx = 0 }) {
  const p = punto(lon, lat, km * 10);
  const { E, N, U } = assi(lon, lat);
  const h = rotta * G, gi = giu * G;
  const l = new THREE.Vector3().addScaledVector(E, Math.sin(h) * Math.cos(gi)).addScaledVector(N, Math.cos(h) * Math.cos(gi)).addScaledVector(U, -Math.sin(gi));
  // dove il raggio tocca la Terra
  const o = p.clone().sub(CENTRO_T), b = o.dot(l), c = o.lengthSq() - R * R, dsc = b * b - c;
  const t = dsc > 0 ? -b - Math.sqrt(dsc) : km * 10;
  return statoDaPunti(p, p.clone().addScaledVector(l, t), sx);
}
