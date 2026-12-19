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
  // se cambia il tono, i ritratti vanno rifatti
  const stale = isChar && previous[name]?.tono !== tono;

  for (const w of widths) {
    const out = join(OUT, `${name}-${w}.webp`);
    if (!stale && existsSync(out) && statSync(out).mtimeMs >= srcTime) continue;
    if (isChar) await (await duotone(src, w, LUT)).webp({ quality: 78, effort: 5 }).toFile(out);
    else
      await sharp(src)
        .resize({ width: w })
        .webp(alpha ? { quality: 82, alphaQuality: 90, effort: 5 } : { quality: 76, effort: 5 })
        .toFile(out);
    converted++;
  }
  manifest[name] = isChar ? { w: meta.width, h: meta.height, widths, alpha: false, tono } : { w: meta.width, h: meta.height, widths, alpha };
}

const json = JSON.stringify(manifest, null, 1);
if (json !== JSON.stringify(previous, null, 1)) writeFileSync(MANIFEST, json + '\n');
console.log(`Asset: ${files.length} immagini, ${converted} WebP generati (public/img).`);
