// Campo di distanza (SDF) della mano: unione morbida di capsule con un minimo di anatomia
// (falangi più piene al centro, pieghe alle articolazioni, palmo appiattito, cuscinetti).
// Usato sia per la scultura (mesh) sia per la polvere (particelle). Nessuna dipendenza.
import { BONE_COUNT } from './skeleton.js';

const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function createField(skeleton) {
  const { prims, bones } = skeleton;
  const P = prims.length;
  const A = new Float64Array(P * 3);
  const BA = new Float64Array(P * 3);
  const BB = new Float64Array(P);
  const R0 = new Float64Array(P);
  const DR = new Float64Array(P);
  const BULGE = new Float64Array(P);
  const FLAT = new Float64Array(P);
  prims.forEach((p, i) => {
    A.set(p.a, i * 3);
    BA[i * 3] = p.b[0] - p.a[0];
    BA[i * 3 + 1] = p.b[1] - p.a[1];
    BA[i * 3 + 2] = p.b[2] - p.a[2];
    BB[i] = BA[i * 3] ** 2 + BA[i * 3 + 1] ** 2 + BA[i * 3 + 2] ** 2;
    R0[i] = p.r0;
    DR[i] = p.r1 - p.r0;
    // polpastrelli: le falangi sono più piene sul lato del palmo, tra una piega e l'altra
    BULGE[i] = p.group === 'palm' ? 0 : p.group === 'thumb' ? 0.08 : 0.1;
    // sezioni ellittiche, come in una mano vera: palmo e polso piatti, dita più larghe che spesse
    const forearm = p.b[0] < -1;
    FLAT[i] = p.group === 'palm' ? (forearm ? 1.32 : 1.42) : p.group === 'thumb' ? 1.08 : 1.16;
  });

  const palmIdx = [];
  const chains = {};
  prims.forEach((p, i) => {
    if (p.group === 'palm') palmIdx.push(i);
    else (chains[p.group] = chains[p.group] || []).push(i);
  });
  const chainList = Object.entries(chains).map(([g, idx]) => ({ idx, k: g === 'thumb' ? 0.09 : 0.05 }));

  const capsule = (i, x, y, z) => {
    const px = x - A[i * 3];
    const py = (y - A[i * 3 + 1]) * FLAT[i];
    const pz = z - A[i * 3 + 2];
    const bx = BA[i * 3];
    const by = BA[i * 3 + 1] * FLAT[i];
    const bz = BA[i * 3 + 2];
    let h = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz);
    h = h < 0 ? 0 : h > 1 ? 1 : h;
    const dx = px - bx * h;
    const dy = py - by * h;
    const dz = pz - bz * h;
    // il cuscinetto c'è solo dal lato del palmo (-Y): la sagoma laterale resta pulita
    const palmSide = py < 0 ? Math.min(1, -py / (R0[i] * FLAT[i] * 0.8)) : 0;
    const r = (R0[i] + DR[i] * h) * (1 + BULGE[i] * Math.sin(Math.PI * h) * palmSide);
    return (Math.sqrt(dx * dx + dy * dy + dz * dz) - r) / (1 + (FLAT[i] - 1) * 0.5);
  };

  // "fuoco": in ogni zona contano solo le parti vicine (stesso risultato, molto meno calcolo)
  let actPalm = palmIdx;
  let actChains = chainList;
  const nearest = (x, y, z) => {
    let m = 1e9;
    for (let i = 0; i < P; i++) m = Math.min(m, capsule(i, x, y, z));
    return m;
  };
  /** Limita il campo alle parti entro `reach` da (x,y,z). Esatto finché i punti valutati restano vicini. */
  const focus = (x, y, z, reach) => {
    actPalm = palmIdx.filter((i) => capsule(i, x, y, z) < reach);
    actChains = [];
    for (const c of chainList) {
      const idx = c.idx.filter((i) => capsule(i, x, y, z) < reach);
      if (idx.length) actChains.push({ idx, k: c.k });
    }
  };
  const focusAll = () => {
    actPalm = palmIdx;
    actChains = chainList;
  };

  // incavo del palmo (solo nella mano adulta): una sfera sottratta dolcemente dal lato del palmo
  const hollow = skeleton.child ? null : [0.0, -0.3, 0.0 * skeleton.side, 0.235];
  const sdf = (x, y, z) => {
    let palm = 1e9;
    for (let n = 0; n < actPalm.length; n++) palm = smin(palm, capsule(actPalm[n], x, y, z), 0.09);
    let d = palm;
    for (let c = 0; c < actChains.length; c++) {
      const { idx, k } = actChains[c];
      let f = capsule(idx[0], x, y, z);
      for (let n = 1; n < idx.length; n++) f = smin(f, capsule(idx[n], x, y, z), 0.016);
      d = Math.min(d, smin(palm, f, k));
    }
    if (hollow) {
      const hs = Math.hypot(x - hollow[0], y - hollow[1], z - hollow[2]) - hollow[3];
      d = -smin(-d, hs, 0.1);
    }
    return d;
  };

  const E = 0.0015;
  const grad = (x, y, z, out) => {
    const a = sdf(x + E, y - E, z - E);
    const b = sdf(x - E, y - E, z + E);
    const c = sdf(x - E, y + E, z - E);
    const d = sdf(x + E, y + E, z + E);
    out[0] = a - b - c + d;
    out[1] = -a - b + c + d;
    out[2] = -a + b - c + d;
    const l = Math.hypot(out[0], out[1], out[2]) || 1;
    out[0] /= l;
    out[1] /= l;
    out[2] /= l;
    return out;
  };

  /** Porta un punto sulla superficie (qualche passo di Newton). */
  const project = (p, steps = 3) => {
    const g = [0, 0, 0];
    for (let i = 0; i < steps; i++) {
      const d = sdf(p[0], p[1], p[2]);
      grad(p[0], p[1], p[2], g);
      p[0] -= g[0] * d;
      p[1] -= g[1] * d;
      p[2] -= g[2] * d;
    }
    return p;
  };

  // skinning: osso più vicino + osso adiacente, fuso in una fascia di 0.07
  const children = bones.map(() => []);
  bones.forEach((b, i) => b.parent >= 0 && children[b.parent].push(i));
  const boneDist = new Float64Array(BONE_COUNT);
  const skin = (x, y, z, out) => {
    boneDist.fill(1e9);
    for (let i = 0; i < P; i++) {
      const d = capsule(i, x, y, z);
      const b = prims[i].bone;
      if (d < boneDist[b]) boneDist[b] = d;
    }
    let best = 0;
    for (let b = 1; b < BONE_COUNT; b++) if (boneDist[b] < boneDist[best]) best = b;
    const near = children[best].slice();
    if (bones[best].parent >= 0) near.push(bones[best].parent);
    let second = best;
    let secondD = 1e9;
    for (const b of near)
      if (boneDist[b] < secondD) {
        secondD = boneDist[b];
        second = b;
      }
    out[0] = best;
    out[1] = second;
    out[2] = second === best ? 0 : 0.5 * clamp01(1 - (secondD - boneDist[best]) / 0.07);
    return out;
  };

  // limiti della mano (senza il polso lungo, che comunque sfuma)
  const bounds = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] };
  prims.forEach((p) => {
    const r = Math.max(p.r0, p.r1) * 1.2 + 0.05;
    for (const e of [p.a, p.b])
      for (let k = 0; k < 3; k++) {
        bounds.min[k] = Math.min(bounds.min[k], e[k] - r);
        bounds.max[k] = Math.max(bounds.max[k], e[k] + r);
      }
  });
  // il polso sfuma: la mano piccola ha un braccio più lungo, che esce tra pollice e indice come nel logo
  bounds.min[0] = Math.max(bounds.min[0], skeleton.child ? -1.45 : -1.02);

  return { sdf, grad, project, skin, capsule, bounds, prims, nearest, focus, focusAll };
}

export const wristFade = (x, child = false) => {
  const a = child ? -0.7 : -0.38;
  const b = child ? -1.4 : -0.98;
  const t = clamp01((x - a) / (b - a));
  return 1 - t * t * (3 - 2 * t);
};
