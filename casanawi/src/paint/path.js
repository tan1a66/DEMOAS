// Lectura mínima de trazados SVG (M, L, C, Z en coordenadas absolutas) y muestreo por longitud.

export const parsePath = (d) => {
  const toks = d.match(/[MLCZ]|-?\d*\.?\d+(?:e-?\d+)?/gi);
  const segs = [];
  let i = 0;
  let cur = [0, 0];
  let start = [0, 0];
  let cmd = 'M';
  const num = () => parseFloat(toks[i++]);
  while (i < toks.length) {
    if (/[MLCZ]/i.test(toks[i])) cmd = toks[i++].toUpperCase();
    if (cmd === 'M') {
      cur = [num(), num()];
      start = cur;
      cmd = 'L';
    } else if (cmd === 'L') {
      const p = [num(), num()];
      segs.push({ type: 'L', p0: cur, p1: p });
      cur = p;
    } else if (cmd === 'C') {
      const c1 = [num(), num()];
      const c2 = [num(), num()];
      const p = [num(), num()];
      segs.push({ type: 'C', p0: cur, c1, c2, p1: p });
      cur = p;
    } else if (cmd === 'Z') {
      if (cur[0] !== start[0] || cur[1] !== start[1]) segs.push({ type: 'L', p0: cur, p1: start });
      cur = start;
    }
  }
  return segs;
};

const bez = (s, t) => {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const e = t * t * t;
  return [a * s.p0[0] + b * s.c1[0] + c * s.c2[0] + e * s.p1[0], a * s.p0[1] + b * s.c1[1] + c * s.c2[1] + e * s.p1[1]];
};

// Polilínea fina del trazado
export const flatten = (d, n = 48) => {
  const pts = [];
  for (const s of parsePath(d)) {
    if (!pts.length) pts.push(s.p0);
    if (s.type === 'L') pts.push(s.p1);
    else for (let k = 1; k <= n; k++) pts.push(bez(s, k / n));
  }
  return pts;
};

// Puntos cada `step` unidades, con tangente y fracción recorrida (0..1)
export const resample = (pts, step) => {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = cum[cum.length - 1];
  const out = [];
  const n = Math.max(1, Math.ceil(L / step));
  let j = 1;
  for (let k = 0; k <= n; k++) {
    const target = (k / n) * L;
    while (j < cum.length - 1 && cum[j] < target) j++;
    const seg = cum[j] - cum[j - 1] || 1e-6;
    const t = Math.min(1, Math.max(0, (target - cum[j - 1]) / seg));
    const a = pts[j - 1];
    const b = pts[j];
    const tx = (b[0] - a[0]) / seg;
    const ty = (b[1] - a[1]) / seg;
    const tl = Math.hypot(tx, ty) || 1;
    out.push({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, tx: tx / tl, ty: ty / tl, s: L ? target / L : 0 });
  }
  return { pts: out, length: L };
};

export const pathLength = (d) => resample(flatten(d), 1).length;
