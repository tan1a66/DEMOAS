// Scultura della mano: superficie del campo (SDF) estratta con "surface nets"
// (un vertice per cella attraversata dalla superficie, un quadrilatero per spigolo),
// poi riportata esattamente sulla superficie e arricchita di normali morbide,
// occlusione ambientale e pesi delle ossa. Tutto calcolato in un worker.
import { createField, wristFade } from './field.js';

const CORNERS = [
  [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0],
  [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1],
];
const EDGES = [
  [0, 1], [2, 3], [4, 5], [6, 7],
  [0, 2], [1, 3], [4, 6], [5, 7],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

export function meshHand(skeleton, cell = 0.016, field = createField(skeleton)) {
  const { min, max } = field.bounds;
  const nx = Math.ceil((max[0] - min[0]) / cell) + 1;
  const ny = Math.ceil((max[1] - min[1]) / cell) + 1;
  const nz = Math.ceil((max[2] - min[2]) / cell) + 1;
  const at = (i, j, k) => i + nx * (j + ny * k);

  // 1. campo sulla griglia, a blocchi: lontano dalla superficie basta una stima,
  //    vicino si calcola esatto ma solo con le parti della mano che contano lì
  const values = new Float32Array(nx * ny * nz);
  const B = 4;
  const rb = (B * cell * Math.sqrt(3)) / 2;
  for (let k0 = 0; k0 < nz; k0 += B)
    for (let j0 = 0; j0 < ny; j0 += B)
      for (let i0 = 0; i0 < nx; i0 += B) {
        const k1 = Math.min(k0 + B, nz);
        const j1 = Math.min(j0 + B, ny);
        const i1 = Math.min(i0 + B, nx);
        const cxp = min[0] + ((i0 + i1 - 1) / 2) * cell;
        const cyp = min[1] + ((j0 + j1 - 1) / 2) * cell;
        const czp = min[2] + ((k0 + k1 - 1) / 2) * cell;
        const dc = field.nearest(cxp, cyp, czp);
        if (dc - 0.03 > rb) {
          for (let k = k0; k < k1; k++) for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) values[at(i, j, k)] = dc;
          continue;
        }
        field.focus(cxp, cyp, czp, dc + 2 * rb + 0.12);
        for (let k = k0; k < k1; k++)
          for (let j = j0; j < j1; j++)
            for (let i = i0; i < i1; i++) values[at(i, j, k)] = field.sdf(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
      }
  field.focusAll();

  // 2. un vertice per ogni cella attraversata
  const cx = nx - 1;
  const cy = ny - 1;
  const cz = nz - 1;
  const cellVert = new Int32Array(cx * cy * cz).fill(-1);
  const pos = [];
  const v = new Float32Array(8);
  for (let k = 0; k < cz; k++)
    for (let j = 0; j < cy; j++)
      for (let i = 0; i < cx; i++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          v[c] = values[at(i + CORNERS[c][0], j + CORNERS[c][1], k + CORNERS[c][2])];
          if (v[c] < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let sx = 0;
        let sy = 0;
        let sz = 0;
        let n = 0;
        for (const [a, b] of EDGES) {
          if (v[a] < 0 === v[b] < 0) continue;
          const t = v[a] / (v[a] - v[b]);
          sx += CORNERS[a][0] + (CORNERS[b][0] - CORNERS[a][0]) * t;
          sy += CORNERS[a][1] + (CORNERS[b][1] - CORNERS[a][1]) * t;
          sz += CORNERS[a][2] + (CORNERS[b][2] - CORNERS[a][2]) * t;
          n++;
        }
        cellVert[i + cx * (j + cy * k)] = pos.length / 3;
        pos.push(min[0] + (i + sx / n) * cell, min[1] + (j + sy / n) * cell, min[2] + (k + sz / n) * cell);
      }

  // 3. facce: un quadrilatero per ogni spigolo della griglia attraversato
  const index = [];
  const cv = (i, j, k) => (i < 0 || j < 0 || k < 0 || i >= cx || j >= cy || k >= cz ? -1 : cellVert[i + cx * (j + cy * k)]);
  const quad = (a, b, c, d, axis, outward) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    const ux = pos[b * 3] - pos[a * 3];
    const uy = pos[b * 3 + 1] - pos[a * 3 + 1];
    const uz = pos[b * 3 + 2] - pos[a * 3 + 2];
    const wx = pos[c * 3] - pos[a * 3];
    const wy = pos[c * 3 + 1] - pos[a * 3 + 1];
    const wz = pos[c * 3 + 2] - pos[a * 3 + 2];
    const nrm = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
    if (nrm[axis] * outward >= 0) index.push(a, b, c, a, c, d);
    else index.push(a, c, b, a, d, c);
  };
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const v0 = values[at(i, j, k)];
        const in0 = v0 < 0;
        if (i < nx - 1 && in0 !== values[at(i + 1, j, k)] < 0)
          quad(cv(i, j - 1, k - 1), cv(i, j, k - 1), cv(i, j, k), cv(i, j - 1, k), 0, in0 ? 1 : -1);
        if (j < ny - 1 && in0 !== values[at(i, j + 1, k)] < 0)
          quad(cv(i - 1, j, k - 1), cv(i, j, k - 1), cv(i, j, k), cv(i - 1, j, k), 1, in0 ? 1 : -1);
        if (k < nz - 1 && in0 !== values[at(i, j, k + 1)] < 0)
          quad(cv(i - 1, j - 1, k), cv(i, j - 1, k), cv(i, j, k), cv(i - 1, j, k), 2, in0 ? 1 : -1);
      }

  // 4. vertici sulla superficie esatta, normali, occlusione, ossa
  const count = pos.length / 3;
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const bones = new Float32Array(count * 2);
  const weight = new Float32Array(count);
  const ao = new Float32Array(count);
  const fade = new Float32Array(count);
  const p = [0, 0, 0];
  const g = [0, 0, 0];
  const sk = [0, 0, 0];
  for (let n = 0; n < count; n++) {
    p[0] = pos[n * 3];
    p[1] = pos[n * 3 + 1];
    p[2] = pos[n * 3 + 2];
    const ox = p[0];
    const oy = p[1];
    const oz = p[2];
    field.focus(ox, oy, oz, field.nearest(ox, oy, oz) + 0.32);
    field.project(p, 2);
    // nelle pieghe strette Newton può saltare: si resta vicini alla cella
    if (Math.hypot(p[0] - ox, p[1] - oy, p[2] - oz) > cell) {
      p[0] = ox;
      p[1] = oy;
      p[2] = oz;
    }
    field.grad(p[0], p[1], p[2], g);
    let occ = 0;
    for (let s = 1; s <= 5; s++) {
      const d = 0.022 * s;
      occ += (d - field.sdf(p[0] + g[0] * d, p[1] + g[1] * d, p[2] + g[2] * d)) / (1 << s);
    }
    field.focusAll();
    field.skin(p[0], p[1], p[2], sk);
    position.set(p, n * 3);
    normal.set(g, n * 3);
    bones[n * 2] = sk[0];
    bones[n * 2 + 1] = sk[1];
    weight[n] = sk[2];
    ao[n] = Math.min(1, Math.max(0, 1 - occ * 9));
    fade[n] = wristFade(p[0], skeleton.child);
  }

  return {
    count,
    position,
    normal,
    bones,
    weight,
    ao,
    fade,
    index: count > 65535 ? new Uint32Array(index) : new Uint16Array(index),
  };
}
