// Converte le immagini di /assets in WebP ottimizzati (in public/img/) in più misure
// per srcset, e scrive il manifest con dimensioni e misure disponibili
// (src/generated/assets.json) che il sito importa.
// Parte da solo prima di `npm run dev` e `npm run build`: chi sostituisce un asset
// non deve fare altro che copiare il file nuovo in /assets con lo stesso nome.

import { readdirSync, mkdirSync, statSync, existsSync, writeFileSync, readFileSync } from 'node:fs';
import { join, dirname, parse } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { PERSONAJE_TONO } from '../src/config.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'assets');
const OUT = join(ROOT, 'public', 'img');
const MANIFEST = join(ROOT, 'src', 'generated', 'assets.json');

// Larghezze generate per tipo di immagine (circa 1x e 2x della misura mostrata).
const WIDTHS = [
  [/^logo/, [360, 720]],
  [/^prod-/, [320, 640]],
  [/^plato-/, [480, 960]],
  [/^menu-/, [480, 800]],
  [/^personaje-/, [400, 800]],
  [/^historia-/, [480, 960]],
  [/^sello-/, [160, 320]],
  [/./, [640, 1280]],
];

// Ritratti dei personaggi: qualsiasi foto (anche a colori) diventa un bicromia del brand.
const TONI = {
  rojo: [[0, '#681410'], [0.42, '#8A2E24'], [1, '#F3F5E0']],
  bn: [[0, '#111111'], [1, '#F3F5E0']],
};
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function lutFor(stops) {
  const st = stops.map(([t, c]) => [t, hex(c)]);
  const lut = [];
  for (let v = 0; v < 256; v++) {
    let t = v / 255;
    t = t * 0.75 + t * t * (3 - 2 * t) * 0.25; // un po' di contrasto
    let k = 0;
    while (k < st.length - 2 && t > st[k + 1][0]) k++;
    const [t0, c0] = st[k];
    const [t1, c1] = st[k + 1];
    const u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
    lut.push(c0.map((c, i) => Math.round(c + (c1[i] - c) * u)));
  }
  return lut;
}
async function duotone(src, w, lut) {
  const { data, info } = await sharp(src)
    .resize({ width: w })
    .flatten({ background: '#F3F5E0' })
    .toColourspace('b-w')
    .normalise({ lower: 1, upper: 99 })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const px = Buffer.alloc(info.width * info.height * 3);
  for (let i = 0; i < info.width * info.height; i++) px.set(lut[data[i * info.channels]], i * 3);
  return sharp(px, { raw: { width: info.width, height: info.height, channels: 3 } });
}
// Ombre delle pizze già sfocate: un filtro blur() su un elemento che si muove in 3D,
// su Safari per iPhone, viene tagliato al bordo del riquadro (si vede un rettangolo).
// Qui la sagoma è sfocata una volta sola, con margine tutto intorno.
// Il file è largo SH_W px: SH_IN px di sagoma + SH_PAD px di margine per lato.
const SH_IN = 240;
const SH_PAD = 43; // ~3 deviazioni standard della sfocatura
const SH_SIGMA = 14;
const SH_W = SH_IN + 2 * SH_PAD;
async function shadow(src, out) {
  // 1) sagoma (canale alpha) alla larghezza SH_IN
  const a = await sharp(src).resize({ width: SH_IN }).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
  // 2) margine trasparente, costruito a mano, poi la sfocatura
  const W = a.info.width + 2 * SH_PAD;
  const H = a.info.height + 2 * SH_PAD;
  const padded = Buffer.alloc(W * H);
  for (let y = 0; y < a.info.height; y++) a.data.copy(padded, (y + SH_PAD) * W + SH_PAD, y * a.info.width, (y + 1) * a.info.width);
  const blurred = await sharp(padded, { raw: { width: W, height: H, channels: 1 } }).blur(SH_SIGMA).extractChannel(0).raw().toBuffer();
  await sharp({ create: { width: W, height: H, channels: 3, background: '#2A140C' } })
    .joinChannel(blurred, { raw: { width: W, height: H, channels: 1 } })
    .webp({ quality: 70, alphaQuality: 80, effort: 5 })
    .toFile(out);
  return { width: W, height: H };
}

// Envolvente convexa de la silueta de una pizza (canale alpha), in frazioni della larghezza e
// dell'altezza, centrata (-0.5 … 0.5). La hero la usa per sapere quanto spazio occupa la pizza
// quando ruota: molto meno del rettangolo della foto, perché le pizze sono tonde.
async function hull(src) {
  const { data, info } = await sharp(src).resize({ width: 200 }).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const pts = [];
  for (let y = 0; y < h; y++) {
    let x0 = -1;
    let x1 = -1;
    for (let x = 0; x < w; x++) {
      if (data[y * w + x] > 24) {
        if (x0 < 0) x0 = x;
        x1 = x;
      }
    }
    // angoli dei pixel, così l'envolvente contiene tutto il pixel
    if (x0 >= 0) pts.push([x0, y], [x1 + 1, y], [x0, y + 1], [x1 + 1, y + 1]);
  }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => {
    const out = [];
    for (const p of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  const ring = [...half(pts), ...half([...pts].reverse())];
  return ring.map(([x, y]) => [+(x / w - 0.5).toFixed(4), +(y / h - 0.5).toFixed(4)]);
}

const tono = TONI[PERSONAJE_TONO] ? PERSONAJE_TONO : 'rojo';
const LUT = lutFor(TONI[tono]);

mkdirSync(OUT, { recursive: true });
mkdirSync(dirname(MANIFEST), { recursive: true });

const previous = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : {};
const manifest = {};
let converted = 0;

const files = existsSync(SRC) ? readdirSync(SRC).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)) : [];

for (const file of files.sort()) {
  const src = join(SRC, file);
  const { name } = parse(file);
  const srcTime = statSync(src).mtimeMs;
  const meta = await sharp(src).metadata();
  const alpha = Boolean(meta.hasAlpha);
  // Sempre le stesse misure (anche se l'originale è più piccolo), così i nomi dei file
  // sono stabili e l'HTML può usarli direttamente.
  const widths = WIDTHS.find(([re]) => re.test(name))[1];
  const isChar = name.startsWith('personaje-');
  // ritagli (sfondo trasparente): pizze della hero e piatti della ruota del menù
  const isProd = /^(prod|plato)-/.test(name);
  // se cambia il tono, i ritratti vanno rifatti
  const stale = isChar && previous[name]?.tono !== tono;

  for (const w of widths) {
    const out = join(OUT, `${name}-${w}.webp`);
    if (!stale && existsSync(out) && statSync(out).mtimeMs >= srcTime) continue;
    if (isChar) await (await duotone(src, w, LUT)).webp({ quality: 78, effort: 5 }).toFile(out);
    else if (isProd)
      // ritagli: bordo pulito (alpha senza perdita) e un filo di nitidezza
      await sharp(src)
        .resize({ width: w })
        .sharpen({ sigma: 0.6 })
        .webp({ quality: 88, alphaQuality: 100, effort: 5 })
        .toFile(out);
    else
      await sharp(src)
        .resize({ width: w })
        .webp(alpha ? { quality: 82, alphaQuality: 90, effort: 5 } : { quality: 76, effort: 5 })
        .toFile(out);
    converted++;
  }
  manifest[name] = isChar ? { w: meta.width, h: meta.height, widths, alpha: false, tono } : { w: meta.width, h: meta.height, widths, alpha };
  // pizze della hero: forma reale per i calcoli di spazio
  if (name.startsWith('prod-') && alpha) manifest[name].hull = await hull(src);

  if (isProd) {
    const out = join(OUT, `${name}-sh-${SH_W}.webp`);
    let size = previous[`${name}-sh`];
    if (!size || !existsSync(out) || statSync(out).mtimeMs < srcTime) {
      const info = await shadow(src, out);
      size = { w: info.width, h: info.height };
      converted++;
    }
    // pad: margine in frazione della larghezza della sagoma (uguale in orizzontale e verticale)
    manifest[`${name}-sh`] = { w: size.w, h: size.h, widths: [SH_W], alpha: true, pad: SH_PAD / SH_IN };
  }
}

const json = JSON.stringify(manifest, null, 1);
if (json !== JSON.stringify(previous, null, 1)) writeFileSync(MANIFEST, json + '\n');
console.log(`Asset: ${files.length} immagini, ${converted} WebP generati (public/img).`);
