// Logo de arco de Casa Näwi (arco + brote + CASA / NÄWI), en "unidades de logo".
// Proporciones tomadas del logo grabado de la marca (publicación 9/9 de @casanawi.mx) y del
// avatar de Instagram. Cuando llegue el original (assets/logo-embossed.png) se recalcan los
// trazos con scripts/trace.py: la estructura (orden de pintura, grosores) se queda igual.
//
// Cada trazo lleva el orden real en que lo pintaría un rotulista: primero el arco (lado izquierdo
// de abajo arriba, la curva, el lado derecho hacia abajo, la base), luego el punto, la hoja
// central, el tallo, las hojas por pares; después CASA, NÄWI y al final los dos puntos de la Ä.

export const LOGO_BOX = { w: 645, h: 680 };

// Arco
const AX0 = 205;
const AX1 = 438;
const ACX = (AX0 + AX1) / 2; // 321.5
const AR = (AX1 - AX0) / 2; // 116.5
const ATOP = 20;
const ASPRING = ATOP + AR; // donde empieza la curva
const ABASE = 368;
const K = 0.5523 * AR;

export const ARCH_LINE = 6;
export const LEAF_LINE = 4.4;

const f = (n) => +n.toFixed(2);
const P = (x, y) => `${f(x)} ${f(y)}`;

// Hoja en forma de almendra, de la base a la punta (contorno cerrado en un solo trazo).
// bend > 0 curva la hoja hacia arriba (como las del logo).
export const leafPath = (bx, by, tx, ty, widthK = 0.36, bend = 0.12) => {
  const dx = tx - bx;
  const dy = ty - by;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  const w = len * widthK * 0.5;
  // curvatura: desplaza la espina hacia la normal que apunta hacia arriba
  const up = ny < 0 ? 1 : -1;
  const bx2 = nx * up * len * bend;
  const by2 = ny * up * len * bend;
  const a1 = [bx + dx * 0.3 + nx * w * 1.25 + bx2, by + dy * 0.3 + ny * w * 1.25 + by2];
  const a2 = [bx + dx * 0.78 + nx * w * 0.85 + bx2 * 0.6, by + dy * 0.78 + ny * w * 0.85 + by2 * 0.6];
  const b2 = [bx + dx * 0.78 - nx * w * 0.85 + bx2 * 0.6, by + dy * 0.78 - ny * w * 0.85 + by2 * 0.6];
  const b1 = [bx + dx * 0.3 - nx * w * 1.25 + bx2, by + dy * 0.3 - ny * w * 1.25 + by2];
  return `M${P(bx, by)} C${P(...a1)} ${P(...a2)} ${P(tx, ty)} C${P(...b2)} ${P(...b1)} ${P(bx, by)}`;
};

// Nervadura: de la base hacia la punta, siguiendo la curva
export const veinPath = (bx, by, tx, ty, bend = 0.12, k = 0.72) => {
  const dx = tx - bx;
  const dy = ty - by;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  const up = ny < 0 ? 1 : -1;
  const ex = bx + dx * k + nx * up * len * bend * 0.55;
  const ey = by + dy * k + ny * up * len * bend * 0.55;
  const cx = bx + dx * 0.45 + nx * up * len * bend * 0.9;
  const cy = by + dy * 0.45 + ny * up * len * bend * 0.9;
  return `M${P(bx, by)} C${P(cx, cy)} ${P(cx, cy)} ${P(ex, ey)}`;
};

// Brote dentro del arco
const STEM_X = ACX;
const LEAF_TOP = { base: [STEM_X, 190], tip: [STEM_X, 96] };
const PAIRS = [
  { base: [STEM_X, 250], l: [254, 170], r: [389, 170] },
  { base: [STEM_X, 318], l: [254, 241], r: [389, 241] },
];
export const DOT = { x: STEM_X, y: 72, r: 7.5 };

// Trazos en orden de pintura. kind: 'line' (trazo con pincel) | 'dot' (punto, un toque)
export const ARCH_STROKES = [
  // el arco: lado izquierdo de abajo arriba, la curva, lado derecho hacia abajo
  {
    id: 'arco',
    w: ARCH_LINE,
    d: `M${P(AX0, ABASE)} L${P(AX0, ASPRING)} C${P(AX0, ASPRING - K)} ${P(ACX - K, ATOP)} ${P(ACX, ATOP)} C${P(ACX + K, ATOP)} ${P(AX1, ASPRING - K)} ${P(AX1, ASPRING)} L${P(AX1, ABASE)}`,
  },
  { id: 'base', w: ARCH_LINE, d: `M${P(AX0 - 1, ABASE)} L${P(AX1 + 1, ABASE)}`, pause: 0.35 },
  { id: 'punto', kind: 'dot', ...DOT, pause: 0.5 },
  { id: 'hoja-central', w: LEAF_LINE, d: leafPath(...LEAF_TOP.base, ...LEAF_TOP.tip, 0.34, 0), pause: 0.35 },
  { id: 'tallo', w: LEAF_LINE, d: `M${P(STEM_X, 190)} L${P(STEM_X, ABASE - 2)}` },
  ...PAIRS.flatMap((p, i) => [
    { id: `hoja-${i}-izq`, w: LEAF_LINE, d: leafPath(...p.base, ...p.l), pause: 0.3 },
    { id: `nervio-${i}-izq`, w: LEAF_LINE * 0.8, d: veinPath(...p.base, ...p.l), pause: 0.12 },
    { id: `hoja-${i}-der`, w: LEAF_LINE, d: leafPath(...p.base, ...p.r), pause: 0.3 },
    { id: `nervio-${i}-der`, w: LEAF_LINE * 0.8, d: veinPath(...p.base, ...p.r), pause: 0.12 },
  ]),
];

// Rotulación: CASA (pequeña, muy espaciada) y NÄWI (grande). Medidas del logo grabado.
export const LETTERING = {
  font: '"Cormorant Garamond"',
  weight: 600,
  casa: { text: 'CASA', cx: ACX, baseline: 466, cap: 50, width: 352 },
  nawi: { text: 'NAWI', cx: ACX, baseline: 662, cap: 140, width: 606 },
  // los dos puntos de la Ä: se pintan al final, como último toque
  umlaut: { letter: 1, dy: -26, gap: 0.3, r: 9.5 },
};

// Esqueletos de cada letra para el orden de pintura (coordenadas 0..1 dentro de la caja de tinta
// de la letra: x de izquierda a derecha, y de la altura de mayúscula a la línea base).
export const LETTER_STROKES = {
  C: ['M.9 .17 C.66 -.04 .1 0 .07 .5 C.05 .96 .62 1.04 .92 .83'],
  A: ['M.04 .99 L.5 .02', 'M.5 .02 L.96 .99', 'M.26 .66 L.74 .66'],
  S: ['M.84 .13 C.62 -.05 .16 0 .17 .26 C.19 .54 .83 .45 .85 .74 C.87 1.03 .34 1.06 .12 .86'],
  N: ['M.09 .02 L.09 .99', 'M.09 .02 L.91 .99', 'M.91 .99 L.91 .02'],
  W: ['M.03 .02 L.27 .99 L.5 .16 L.73 .99 L.97 .02'],
  I: ['M.5 .02 L.5 .99'],
};

// Reparto del tiempo de pintura (0..1): el arco y el brote, luego las letras
export const PAINT_SPLIT = { arch: [0, 0.54], casa: [0.58, 0.7], nawi: [0.72, 0.97], umlaut: [0.975, 1] };

// Caja de cada capa (en unidades de logo, con margen) para las texturas del pincel
export const LAYERS = {
  arch: { x: AX0 - 24, y: ATOP - 24, w: AX1 - AX0 + 48, h: ABASE - ATOP + 48 },
  text: { x: 0, y: 395, w: LOGO_BOX.w, h: 285 },
};

// Encuadres de la cámara (centro en unidades de logo)
export const FRAMES = {
  arch: { cx: ACX, cy: (ATOP + ABASE) / 2, w: AX1 - AX0, h: ABASE - ATOP },
  full: { cx: LOGO_BOX.w / 2, cy: 352, w: LOGO_BOX.w, h: 690 },
};
