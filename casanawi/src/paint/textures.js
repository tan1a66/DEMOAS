// Texturas procedurales pequeñas: yeso de la pared (relieve, repetible) y cerdas del pincel.
const hash2 = (x, y, s) => {
  const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return h - Math.floor(h);
};

// Ruido de valor periódico (período p celdas en x, q en y)
const vnoise = (x, y, p, s, q = p) => {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const m = (a) => ((a % p) + p) % p;
  const n = (a) => ((a % q) + q) % q;
  const a = hash2(m(xi), n(yi), s);
  const b = hash2(m(xi + 1), n(yi), s);
  const c = hash2(m(xi), n(yi + 1), s);
  const d = hash2(m(xi + 1), n(yi + 1), s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

// Yeso: ondulación suave de llana + poro fino. R = altura.
export const plasterTexture = (N = 256) => {
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const v = y / N;
      let h = 0;
      let amp = 0.5;
      let f = 4;
      for (let o = 0; o < 5; o++) {
        h += amp * vnoise(u * f, v * f, f, o * 3.1);
        amp *= 0.5;
        f *= 2;
      }
      // marcas de llana: crestas alargadas y suaves
      const tr = vnoise(u * 3 + vnoise(u * 6, v * 6, 6, 9) * 0.6, v * 7, 3, 11, 7);
      h = h * 0.75 + Math.pow(1 - Math.abs(tr * 2 - 1), 3) * 0.25;
      // poro: puntitos hundidos
      const pore = hash2(x, y, 5) > 0.985 ? -0.18 : 0;
      const o = (y * N + x) * 4;
      data[o] = Math.max(0, Math.min(255, Math.round((h + pore) * 255)));
      data[o + 3] = 255;
    }
  return { data, w: N, h: N };
};

// Cerdas: surcos suaves a lo ancho del pincel (unos 14 en toda la textura; el shader usa
// unos 5 en el ancho de un trazo) que cambian despacio a lo largo del trazo. Se usa con mipmaps,
// así en las líneas finas los surcos se funden en vez de parpadear.
export const bristleTexture = (W = 128, H = 64) => {
  const data = new Uint8Array(W * H * 4);
  const G = 14;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const v = y / H;
      const drift = (vnoise(u * 4, v * 3, 4, 7, 3) - 0.5) * 0.35;
      const groove = 0.5 + 0.5 * Math.cos(2 * Math.PI * (u * G + drift));
      const amp = 0.45 + 0.55 * vnoise(u * G, v * 5, G, 2, 5); // cerdas que marcan más o menos
      const fine = vnoise(u * 48, v * 2, 48, 4, 2);
      const b = 0.5 + (groove - 0.5) * amp * 0.85 + (fine - 0.5) * 0.25;
      const o = (y * W + x) * 4;
      data[o] = Math.round(Math.max(0, Math.min(1, b)) * 255);
      data[o + 3] = 255;
    }
  return { data, w: W, h: H };
};
