// Genera la nuvola di particelle di una mano: punti sulla superficie di una SDF
// (unione morbida di capsule), con normale, ossa per lo skinning e valori casuali.
// Il modello 3D è quindi procedurale: zero byte da scaricare.
import { BONE_COUNT } from './skeleton.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

export function sampleHand(skeleton, count, seed = 1) {
  const { prims, bones } = skeleton;
  const P = prims.length;
  // primitive in array piatti per velocità
  const A = new Float64Array(P * 3);
  const BA = new Float64Array(P * 3);
  const BB = new Float64Array(P); // |b-a|^2
  const R0 = new Float64Array(P);
  const DR = new Float64Array(P);
  const groupOf = [];
  prims.forEach((p, i) => {
    A.set(p.a, i * 3);
    BA[i * 3] = p.b[0] - p.a[0];
    BA[i * 3 + 1] = p.b[1] - p.a[1];
    BA[i * 3 + 2] = p.b[2] - p.a[2];
    BB[i] = BA[i * 3] ** 2 + BA[i * 3 + 1] ** 2 + BA[i * 3 + 2] ** 2;
    R0[i] = p.r0;
    DR[i] = p.r1 - p.r0;
    groupOf.push(p.group);
  });
  const palmIdx = [];
  const chains = {};
  groupOf.forEach((g, i) => {
    if (g === 'palm') palmIdx.push(i);
    else (chains[g] = chains[g] || []).push(i);
  });
  const chainList = Object.entries(chains).map(([g, idx]) => ({ idx, k: g === 'thumb' ? 0.085 : 0.045 }));
  const dist = new Float64Array(P);

  const capsule = (i, x, y, z) => {
    const px = x - A[i * 3];
    const py = y - A[i * 3 + 1];
    const pz = z - A[i * 3 + 2];
    let h = (px * BA[i * 3] + py * BA[i * 3 + 1] + pz * BA[i * 3 + 2]) / BB[i];
    h = h < 0 ? 0 : h > 1 ? 1 : h;
    const dx = px - BA[i * 3] * h;
    const dy = py - BA[i * 3 + 1] * h;
    const dz = pz - BA[i * 3 + 2] * h;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - (R0[i] + DR[i] * h);
  };

  const sdf = (x, y, z) => {
    let palm = 1e9;
    for (let n = 0; n < palmIdx.length; n++) palm = smin(palm, capsule(palmIdx[n], x, y, z), 0.09);
    let d = palm;
    for (let c = 0; c < chainList.length; c++) {
      const { idx, k } = chainList[c];
      let f = capsule(idx[0], x, y, z);
      for (let n = 1; n < idx.length; n++) f = smin(f, capsule(idx[n], x, y, z), 0.03);
      d = Math.min(d, smin(palm, f, k));
    }
    return d;
  };

  const E = 0.0016;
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
  };

  // scelta delle primitive in proporzione alla superficie
  const weights = prims.map((p, i) => {
    const len = Math.sqrt(BB[i]);
    const r = p.r0 + DR[i] * 0.5;
    const w = 2 * Math.PI * r * len + 2 * Math.PI * r * r;
    if (p.b[0] < -1) return w * 0.35; // il polso è lungo e sfuma: meno punti
    return p.group === 'palm' ? w * 1.5 : w; // il palmo perde punti nelle sovrapposizioni
  });
  const total = weights.reduce((s, w) => s + w, 0);
  const cdf = [];
  let acc = 0;
  weights.forEach((w, i) => {
    acc += w;
    cdf[i] = acc / total;
  });
  cdf[cdf.length - 1] = 1;

  // ossa: figli di ciascuna, per fondere le articolazioni
  const children = bones.map(() => []);
  bones.forEach((b, i) => b.parent >= 0 && children[b.parent].push(i));
  const boneDist = new Float64Array(BONE_COUNT);

  const rnd = mulberry32(seed);
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const boneIdx = new Float32Array(count * 2);
  const weight = new Float32Array(count);
  const rand = new Float32Array(count * 4);
  const fade = new Float32Array(count);
  const g = [0, 0, 0];

  let n = 0;
  let attempts = 0;
  const maxAttempts = count * 8;
  while (n < count && attempts < maxAttempts) {
    attempts++;
    const u = rnd();
    let pi = 0;
    while (cdf[pi] < u) pi++;
    const t = rnd();
    // direzione casuale uniforme
    const zz = rnd() * 2 - 1;
    const th = rnd() * Math.PI * 2;
    const rr = Math.sqrt(1 - zz * zz);
    const r = R0[pi] + DR[pi] * t;
    let x = A[pi * 3] + BA[pi * 3] * t + rr * Math.cos(th) * r;
    let y = A[pi * 3 + 1] + BA[pi * 3 + 1] * t + rr * Math.sin(th) * r;
    let z = A[pi * 3 + 2] + BA[pi * 3 + 2] * t + zz * r;

    if (sdf(x, y, z) < -0.03) continue; // dentro un'altra parte: scartato
    for (let it = 0; it < 3; it++) {
      const d = sdf(x, y, z);
      grad(x, y, z, g);
      x -= g[0] * d;
      y -= g[1] * d;
      z -= g[2] * d;
    }
    if (Math.abs(sdf(x, y, z)) > 0.004) continue;

    // il polso sfuma
    const f = 1 - smooth(-0.42, -0.95, x);
    if (rnd() > 0.08 + 0.92 * f) continue;

    grad(x, y, z, g);

    // skinning: osso più vicino + eventuale osso adiacente
    for (let i = 0; i < P; i++) dist[i] = capsule(i, x, y, z);
    boneDist.fill(1e9);
    for (let i = 0; i < P; i++) {
      const b = prims[i].bone;
      if (dist[i] < boneDist[b]) boneDist[b] = dist[i];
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
    const w = second === best ? 0 : 0.5 * clamp01(1 - (secondD - boneDist[best]) / 0.07);

    // leggero spessore: i punti non stanno tutti sulla stessa pelle
    const jitter = (rnd() - 0.35) * 0.012;
    position[n * 3] = x + g[0] * jitter;
    position[n * 3 + 1] = y + g[1] * jitter;
    position[n * 3 + 2] = z + g[2] * jitter;
    normal[n * 3] = g[0];
    normal[n * 3 + 1] = g[1];
    normal[n * 3 + 2] = g[2];
    boneIdx[n * 2] = best;
    boneIdx[n * 2 + 1] = second;
    weight[n] = w;
    rand[n * 4] = rnd();
    rand[n * 4 + 1] = rnd();
    rand[n * 4 + 2] = rnd();
    rand[n * 4 + 3] = rnd();
    fade[n] = f;
    n++;
  }

  return {
    count: n,
    position: position.subarray(0, n * 3),
    normal: normal.subarray(0, n * 3),
    bones: boneIdx.subarray(0, n * 2),
    weight: weight.subarray(0, n),
    rand: rand.subarray(0, n * 4),
    fade: fade.subarray(0, n),
  };
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
function smooth(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}
