// Polvere della mano: punti sulla superficie del campo (SDF), con normale, ossa e valori casuali.
// Serve quando la scultura si dissolve: i frammenti restano nell'aria.
import { createField, wristFade } from './field.js';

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

export function sampleHand(skeleton, count, seed = 1, field = createField(skeleton)) {
  const { prims } = skeleton;
  const weights = prims.map((p) => {
    const len = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]);
    const r = (p.r0 + p.r1) / 2;
    const w = 2 * Math.PI * r * len + 2 * Math.PI * r * r;
    if (p.b[0] < -1) return w * 0.35;
    return p.group === 'palm' ? w * 1.5 : w;
  });
  const total = weights.reduce((s, w) => s + w, 0);
  const cdf = [];
  let acc = 0;
  weights.forEach((w, i) => (cdf[i] = (acc += w) / total));
  cdf[cdf.length - 1] = 1;

  const rnd = mulberry32(seed);
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const boneIdx = new Float32Array(count * 2);
  const weight = new Float32Array(count);
  const rand = new Float32Array(count * 4);
  const fade = new Float32Array(count);
  const g = [0, 0, 0];
  const sk = [0, 0, 0];
  const p = [0, 0, 0];

  let n = 0;
  let attempts = 0;
  while (n < count && attempts++ < count * 8) {
    const u = rnd();
    let pi = 0;
    while (cdf[pi] < u) pi++;
    const pr = prims[pi];
    const t = rnd();
    const zz = rnd() * 2 - 1;
    const th = rnd() * Math.PI * 2;
    const rr = Math.sqrt(1 - zz * zz);
    const r = pr.r0 + (pr.r1 - pr.r0) * t;
    p[0] = pr.a[0] + (pr.b[0] - pr.a[0]) * t + rr * Math.cos(th) * r;
    p[1] = pr.a[1] + (pr.b[1] - pr.a[1]) * t + rr * Math.sin(th) * r;
    p[2] = pr.a[2] + (pr.b[2] - pr.a[2]) * t + zz * r;
    field.focus(p[0], p[1], p[2], field.nearest(p[0], p[1], p[2]) + 0.3);
    if (field.sdf(p[0], p[1], p[2]) < -0.035) continue;
    field.project(p, 3);
    if (Math.abs(field.sdf(p[0], p[1], p[2])) > 0.004) continue;
    const f = wristFade(p[0], skeleton.child);
    if (rnd() > 0.08 + 0.92 * f) continue;
    field.grad(p[0], p[1], p[2], g);
    field.skin(p[0], p[1], p[2], sk);
    const jitter = (rnd() - 0.35) * 0.012;
    position.set([p[0] + g[0] * jitter, p[1] + g[1] * jitter, p[2] + g[2] * jitter], n * 3);
    normal.set(g, n * 3);
    boneIdx[n * 2] = sk[0];
    boneIdx[n * 2 + 1] = sk[1];
    weight[n] = sk[2];
    rand.set([rnd(), rnd(), rnd(), rnd()], n * 4);
    fade[n] = f;
    n++;
  }
  field.focusAll();
  return {
    count: n,
    position: position.slice(0, n * 3),
    normal: normal.slice(0, n * 3),
    bones: boneIdx.slice(0, n * 2),
    weight: weight.slice(0, n),
    rand: rand.slice(0, n * 4),
    fade: fade.slice(0, n),
  };
}
