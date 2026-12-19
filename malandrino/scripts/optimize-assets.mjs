// Converte le immagini di /assets in WebP ottimizzati (in public/img/) in più misure
// per srcset, e scrive il manifest con dimensioni e misure disponibili
// (src/generated/assets.json) che il sito importa.
// Parte da solo prima di `npm run dev` e `npm run build`: chi sostituisce un asset
// non deve fare altro che copiare il file nuovo in /assets con lo stesso nome.

import { readdirSync, mkdirSync, statSync, existsSync, writeFileSync, readFileSync } from 'node:fs';
import { join, dirname, parse } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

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

  for (const w of widths) {
    const out = join(OUT, `${name}-${w}.webp`);
    if (existsSync(out) && statSync(out).mtimeMs >= srcTime) continue;
    await sharp(src)
      .resize({ width: w })
      .webp(alpha ? { quality: 82, alphaQuality: 90, effort: 5 } : { quality: 76, effort: 5 })
      .toFile(out);
    converted++;
  }
  manifest[name] = { w: meta.width, h: meta.height, widths, alpha };
}

const json = JSON.stringify(manifest, null, 1);
if (json !== JSON.stringify(previous, null, 1)) writeFileSync(MANIFEST, json + '\n');
console.log(`Asset: ${files.length} immagini, ${converted} WebP generati (public/img).`);
