// Prepara las texturas del pincel a partir del logo (se hace una sola vez, en la CPU).
//
// Por cada capa (arco + brote, y rotulación) salen dos texturas:
//   campo  RGBA: R,G = momento en que llega la pintura (16 bits) · B = posición a lo ancho del
//               pincel (cerdas) · A = posición a lo largo del trazo (0 al apoyar, 1 al levantar)
//   forma  RGBA: R = forma final del logo (con antialias) · G = "cuerpo" de la pintura (más
//               gruesa en el centro del trazo, más fina hacia los bordes)
// El momento de cada píxel sale de "sellar" el pincel a lo largo de cada trazo, en orden.
import { ARCH_STROKES, LETTERING, LETTER_STROKES, PAINT_SPLIT, LAYERS } from '../art/logo.js';
import { flatten, resample, pathLength } from './path.js';

const pot = (n) => 2 ** Math.ceil(Math.log2(Math.max(2, n)));
const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const noise1 = (x) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash(i) * (1 - u) + hash(i + 1) * u;
};

// Las cerdas que se quedan atrás dibujan el frente irregular del trazo (en unidades de logo)
const JITTER_UNITS = 3;
const PAUSE_UNITS = 70; // una pausa de 1 equivale a recorrer 70 unidades (recargar el pincel)

class Layer {
  constructor(rect, k) {
    this.rect = rect;
    this.k = k;
    this.W = Math.ceil(rect.w * k);
    this.H = Math.ceil(rect.h * k);
    this.TW = pot(this.W);
    this.TH = pot(this.H);
    const n = this.W * this.H;
    this.T = new Float32Array(n).fill(2);
    this.V = new Float32Array(n).fill(0.5);
    this.S = new Float32Array(n);
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.W;
    this.canvas.height = this.H;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.ctx.setTransform(k, 0, 0, k, -rect.x * k, -rect.y * k);
    this.ctx.fillStyle = '#fff';
    this.ctx.strokeStyle = '#fff';
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
  }

  // Sella el pincel a lo largo de un trazo (puntos en unidades de logo)
  stamp(samples, t0, t1, rUnits, { sMax = 1, jitterT = 0, seed = 0 } = {}) {
    const { k, rect, W, H, T, V, S } = this;
    const r = rUnits * k + 1.25;
    const r2 = r * r;
    for (const p of samples) {
      const cx = (p.x - rect.x) * k;
      const cy = (p.y - rect.y) * k;
      const nx = -p.ty;
      const ny = p.tx;
      const t = t0 + (t1 - t0) * p.s;
      const x0 = Math.max(0, Math.floor(cx - r));
      const x1 = Math.min(W - 1, Math.ceil(cx + r));
      const y0 = Math.max(0, Math.floor(cy - r));
      const y1 = Math.min(H - 1, Math.ceil(cy + r));
      for (let y = y0; y <= y1; y++) {
        const dy = y + 0.5 - cy;
        let i = y * W + x0;
        for (let x = x0; x <= x1; x++, i++) {
          const dx = x + 0.5 - cx;
          if (dx * dx + dy * dy > r2) continue;
          if (T[i] <= t) continue;
          const v = Math.max(-1, Math.min(1, (dx * nx + dy * ny) / r)) * 0.5 + 0.5;
          const tt = t + jitterT * noise1(v * 7 + seed);
          if (tt < T[i]) {
            T[i] = tt;
            V[i] = v;
            S[i] = p.s * sMax;
          }
        }
      }
    }
  }

  // Un toque de pincel redondo (los puntos): crece desde el centro
  dab(x, y, rUnits, t0, t1) {
    const { k, rect, W, H, T, V, S } = this;
    const cx = (x - rect.x) * k;
    const cy = (y - rect.y) * k;
    const r = rUnits * k + 1.5;
    for (let py = Math.max(0, Math.floor(cy - r)); py <= Math.min(H - 1, Math.ceil(cy + r)); py++)
      for (let px = Math.max(0, Math.floor(cx - r)); px <= Math.min(W - 1, Math.ceil(cx + r)); px++) {
        const d = Math.hypot(px + 0.5 - cx, py + 0.5 - cy) / r;
        if (d > 1) continue;
        const i = py * W + px;
        const t = t0 + (t1 - t0) * d;
        if (t < T[i]) {
          T[i] = t;
          V[i] = 0.3 + d * 0.5; // surcos concéntricos: el pincel redondo apoyado
          S[i] = 0.5 * d;
        }
      }
  }

  // Los píxeles de la forma que ningún sello tocó (remates de las letras) toman el valor del
  // sello más cercano: transformada de distancia de dos pasadas que copia la etiqueta.
  propagate() {
    const { W, H, T, V, S } = this;
    const D = new Float32Array(W * H);
    for (let i = 0; i < D.length; i++) D[i] = T[i] < 2 ? 0 : 1e9;
    const relax = (i, j, c) => {
      if (D[j] + c < D[i]) {
        D[i] = D[j] + c;
        T[i] = T[j];
        V[i] = V[j];
        S[i] = S[j];
      }
    };
    const SQ = Math.SQRT2;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (x > 0) relax(i, i - 1, 1);
        if (y > 0) {
          relax(i, i - W, 1);
          if (x > 0) relax(i, i - W - 1, SQ);
          if (x < W - 1) relax(i, i - W + 1, SQ);
        }
      }
    for (let y = H - 1; y >= 0; y--)
      for (let x = W - 1; x >= 0; x--) {
        const i = y * W + x;
        if (x < W - 1) relax(i, i + 1, 1);
        if (y < H - 1) {
          relax(i, i + W, 1);
          if (x < W - 1) relax(i, i + W + 1, SQ);
          if (x > 0) relax(i, i + W - 1, SQ);
        }
      }
  }

  // Cuerpo de la pintura: distancia al borde de la forma (chaflán 1/√2), convertida en un
  // perfil redondeado: cordón en las líneas finas, meseta con hombros en los trazos gruesos.
  profile(alpha, radiusPx) {
    const { W, H } = this;
    const D = new Float32Array(W * H);
    for (let i = 0; i < D.length; i++) D[i] = alpha[i] < 128 ? alpha[i] / 255 : 1e9;
    const SQ = Math.SQRT2;
    const relax = (i, j, c) => {
      if (D[j] + c < D[i]) D[i] = D[j] + c;
    };
    for (let y = 1; y < H - 1; y++)
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        relax(i, i - 1, 1);
        relax(i, i - W, 1);
        relax(i, i - W - 1, SQ);
        relax(i, i - W + 1, SQ);
      }
    for (let y = H - 2; y > 0; y--)
      for (let x = W - 2; x > 0; x--) {
        const i = y * W + x;
        relax(i, i + 1, 1);
        relax(i, i + W, 1);
        relax(i, i + W + 1, SQ);
        relax(i, i + W - 1, SQ);
      }
    const out = new Float32Array(W * H);
    for (let i = 0; i < D.length; i++) {
      const x = Math.min(1, Math.max(0, D[i] / radiusPx));
      out[i] = alpha[i] ? 1 - (1 - x) * (1 - x) : 0;
    }
    return out;
  }

  encode(bodyRadiusUnits) {
    const { W, H, TW, TH, T, V, S } = this;
    const alpha = new Uint8Array(W * H);
    const img = this.ctx.getImageData(0, 0, W, H).data;
    for (let i = 0; i < alpha.length; i++) alpha[i] = img[i * 4 + 3];
    const body = this.profile(alpha, bodyRadiusUnits * this.k);
    const field = new Uint8Array(TW * TH * 4);
    const shape = new Uint8Array(TW * TH * 4);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const o = (y * TW + x) * 4;
        const q = T[i] < 2 ? Math.round(Math.min(1, Math.max(0, T[i])) * 65535) : 65535;
        field[o] = q >> 8;
        field[o + 1] = q & 255;
        field[o + 2] = Math.round(V[i] * 255);
        field[o + 3] = Math.round(S[i] * 255);
        shape[o] = alpha[i];
        shape[o + 1] = Math.round(body[i] * 255);
        shape[o + 3] = 255;
      }
    for (let o = 0; o < field.length; o += 4) if (field[o] === 0 && field[o + 1] === 0 && !shape[o]) field[o] = field[o + 1] = 255;
    return {
      field,
      shape,
      size: [TW, TH],
      rect: [this.rect.x, this.rect.y, this.rect.w, this.rect.h],
      uv: [W / TW, H / TH],
    };
  }
}

// ——— Arco y brote ———
const buildArch = (k) => {
  const L = new Layer(LAYERS.arch, k);
  const step = Math.max(0.35, 0.55 / k);
  // reparto del tiempo por longitud (más las pausas para recargar el pincel)
  const items = ARCH_STROKES.map((st) => ({
    st,
    len: st.kind === 'dot' ? 16 : pathLength(st.d),
    pause: (st.pause || 0) * PAUSE_UNITS,
  }));
  const total = items.reduce((a, it) => a + it.len + it.pause, 0);
  const [A0, A1] = PAINT_SPLIT.arch;
  const dTdL = (A1 - A0) / total;
  let acc = 0;
  items.forEach(({ st, len, pause }, n) => {
    acc += pause;
    const t0 = A0 + acc * dTdL;
    const t1 = A0 + (acc + len) * dTdL;
    acc += len;
    if (st.kind === 'dot') {
      L.ctx.beginPath();
      L.ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      L.ctx.fill();
      L.dab(st.x, st.y, st.r, t0, t1);
      return;
    }
    L.ctx.lineWidth = st.w;
    L.ctx.stroke(new Path2D(st.d));
    const { pts } = resample(flatten(st.d), step);
    // trazos con un extremo libre (tallo, nervios, base): el pincel se levanta y se nota
    const free = /^(tallo|nervio|base)/.test(st.id);
    L.stamp(pts, t0, t1, st.w * 0.5 + 0.6, { sMax: free ? 1 : 0.9, jitterT: JITTER_UNITS * dTdL, seed: n * 17.3 });
  });
  L.propagate();
  return L.encode(3.0);
};

// ——— Rotulación ———
const measureLetters = (spec, ctx) => {
  const M = 200; // se mide en grande para tener precisión
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.font = `${LETTERING.weight} ${M}px ${LETTERING.font}`;
  const capRatio = ctx.measureText('H').actualBoundingBoxAscent / M;
  const size = spec.cap / capRatio;
  const s = size / M;
  const ls = [...spec.text].map((ch) => {
    const m = ctx.measureText(ch);
    return { ch, adv: m.width * s, l: m.actualBoundingBoxLeft * s, r: m.actualBoundingBoxRight * s, asc: m.actualBoundingBoxAscent * s, desc: m.actualBoundingBoxDescent * s };
  });
  ctx.restore();
  // ancho natural de tinta y espacio extra para llegar al ancho del logo
  let x = 0;
  ls.forEach((l) => {
    l.pen = x;
    x += l.adv;
  });
  const first = ls[0].pen - ls[0].l;
  const last = ls[ls.length - 1].pen + ls[ls.length - 1].r;
  const extra = (spec.width - (last - first)) / (ls.length - 1);
  const left = spec.cx - spec.width / 2;
  ls.forEach((l, i) => {
    l.pen = left + (l.pen - first) + extra * i;
    l.x0 = l.pen - l.l;
    l.x1 = l.pen + l.r;
    l.y0 = spec.baseline - l.asc;
    l.y1 = spec.baseline + Math.max(0, l.desc);
  });
  return { letters: ls, size };
};

const buildText = (k) => {
  const L = new Layer(LAYERS.text, k);
  const step = Math.max(0.35, 0.55 / k);
  const words = [
    { spec: LETTERING.casa, span: PAINT_SPLIT.casa },
    { spec: LETTERING.nawi, span: PAINT_SPLIT.nawi },
  ];
  let seed = 3;
  let umlaut = null;
  for (const { spec, span } of words) {
    const { letters, size } = measureLetters(spec, L.ctx);
    L.ctx.font = `${LETTERING.weight} ${size}px ${LETTERING.font}`;
    // trazos de cada letra en unidades de logo
    const strokes = letters.map((l) =>
      LETTER_STROKES[l.ch].map((d) => {
        const pts = flatten(d, 24).map(([u, v]) => [l.x0 + u * (l.x1 - l.x0), l.y0 + v * (spec.baseline - l.y0)]);
        return pts;
      })
    );
    const lens = strokes.map((ss) => ss.map((pts) => resample(pts, 1).length));
    const pause = 0.25 * PAUSE_UNITS * (spec.cap / 140);
    const total = lens.flat().reduce((a, b) => a + b, 0) + pause * (letters.length - 1);
    const dTdL = (span[1] - span[0]) / total;
    let acc = 0;
    const r = spec.cap * 0.115;
    letters.forEach((l, li) => {
      L.ctx.fillText(l.ch, l.pen, spec.baseline);
      if (li > 0) acc += pause;
      strokes[li].forEach((pts, si) => {
        const len = lens[li][si];
        const t0 = span[0] + acc * dTdL;
        const t1 = span[0] + (acc + len) * dTdL;
        acc += len;
        L.stamp(resample(pts, step).pts, t0, t1, r, { sMax: 0.9, jitterT: JITTER_UNITS * (spec.cap / 140) * dTdL, seed: seed++ * 9.1 });
      });
    });
    if (spec === LETTERING.nawi) umlaut = letters[LETTERING.umlaut.letter];
  }
  // los dos puntos de la Ä, al final
  const u = LETTERING.umlaut;
  const cx = (umlaut.x0 + umlaut.x1) / 2;
  const half = (umlaut.x1 - umlaut.x0) * u.gap * 0.5;
  const y = umlaut.y0 + u.dy;
  const [U0, U1] = PAINT_SPLIT.umlaut;
  [cx - half, cx + half].forEach((x, i) => {
    L.ctx.beginPath();
    L.ctx.arc(x, y, u.r, 0, Math.PI * 2);
    L.ctx.fill();
    L.dab(x, y, u.r, U0 + ((U1 - U0) * i) / 2, U0 + ((U1 - U0) * (i + 1)) / 2);
  });
  L.propagate();
  return L.encode(4.2);
};

// k = píxeles de textura por unidad de logo en cada capa
export const buildFields = ({ archK, textK }) => {
  const t = performance.now();
  const arch = buildArch(archK);
  const text = buildText(textK);
  return { arch, text, ms: Math.round(performance.now() - t) };
};
