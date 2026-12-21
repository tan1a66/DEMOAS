// Crea un unico file HTML autosufficiente (dist/malandrino-demo.html) a partire dalla build:
// CSS, JS, immagini e font sono incorporati, quindi si apre con un doppio clic, anche senza internet.
//   npm run build:single
//
// Ogni immagine è incorporata una volta sola, nella larghezza più grande fino a MAX_W
// (window.__IMG, letto da src/img.js); le <img> della pagina la ricevono al caricamento.
// I font vengono scaricati da Google Fonts (solo latin e latin-ext); senza rete resta il link.
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const OUT = join(DIST, 'malandrino-demo.html');
const MAX_W = 960;
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

const read = (p) => readFileSync(join(DIST, p));
const dataUri = (buf, type) => `data:${type};base64,${buf.toString('base64')}`;

// --- immagini: una per nome ---------------------------------------------------------------
const manifest = JSON.parse(readFileSync(join(ROOT, 'src/generated/assets.json'), 'utf8'));
const IMG = {};
// le foto con cornice del menù (menu-*.jpg) restano in /assets come originali, ma il sito
// mostra i ritagli (plato-*.png): non servono nel file unico
const UNUSED = /^menu-/;
for (const [name, m] of Object.entries(manifest)) {
  if (UNUSED.test(name)) continue;
  const fit = m.widths.filter((w) => w <= MAX_W);
  const w = fit.length ? Math.max(...fit) : Math.min(...m.widths);
  IMG[name] = dataUri(read(`img/${name}-${w}.webp`), 'image/webp');
}
const nameOf = (path) => path.match(/^\/img\/(.+)-\d+\.webp$/)?.[1];

// --- font -----------------------------------------------------------------------------------
async function inlineFonts(href) {
  const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
  const css = await (await fetch(href, { headers: { 'User-Agent': UA } })).text();
  // Google mette il nome del sottoinsieme in un commento prima di ogni @font-face
  const blocks = [...css.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*(@font-face\s*\{[^}]*\})/g)]
    .filter(([, subset]) => subset === 'latin' || subset === 'latin-ext')
    .map(([, , block]) => block);
  if (!blocks.length) throw new Error('nessun @font-face');
  const out = [];
  for (const block of blocks) {
    const src = block.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.woff2)\)/)?.[1];
    if (!src) continue;
    const buf = Buffer.from(await (await fetch(src)).arrayBuffer());
    out.push(block.replace(src, dataUri(buf, 'font/woff2')));
  }
  return out.join('\n');
}

// --- pagina ---------------------------------------------------------------------------------
let html = read('index.html').toString();

const cssHref = html.match(/<link rel="stylesheet"[^>]*href="(\/static\/[^"]+\.css)"[^>]*>/);
const jsSrc = html.match(/<script type="module"[^>]*src="(\/static\/[^"]+\.js)"[^>]*><\/script>/);
if (!cssHref || !jsSrc) throw new Error('CSS o JS della build non trovati in dist/index.html');

let css = read(cssHref[1].slice(1)).toString();
css = css.replace(/url\((['"]?)\/ornaments\/([\w.-]+\.png)\1\)/g, (_, q, f) => `url(${dataUri(read(`ornaments/${f}`), 'image/png')})`);

// lo script non deve chiudere il tag <script> per errore
const js = read(jsSrc[1].slice(1)).toString().replace(/<\/script/gi, '<\\/script');

html = html
  .replace(/\s*<link rel="preload" as="image"[^>]*>/g, '')
  .replace(/\s*<link rel="preconnect"[^>]*>/g, '')
  // file aperto dal disco: niente manifest, e l'anteprima del link serve solo online
  .replace(/\s*<link rel="manifest"[^>]*>/g, '')
  .replace(/\s*<meta property="og:(?:url|image)" content="\/[^"]*"[^>]*>/g, '')
  .replace(/<link rel="apple-touch-icon" href="\/([\w.-]+\.png)"/, (_, f) => `<link rel="apple-touch-icon" href="${dataUri(read(f), 'image/png')}"`)
  .replace(/\s(?:srcset|imagesrcset)="[^"]*\/img\/[^"]*"/g, '')
  .replace(/<link rel="icon"([^>]*)href="(\/img\/[^"]+)"/, (_, a, p) => `<link rel="icon"${a}href="${IMG[nameOf(p)]}"`)
  .replace(/\ssrc="(\/img\/[^"]+)"/g, (_, p) => {
    if (!IMG[nameOf(p)]) throw new Error(`immagine senza manifest: ${p}`);
    return ` src="${BLANK}" data-inline="${nameOf(p)}"`;
  })
  .replace(cssHref[0], () => `<style>\n${css}\n</style>`)
  .replace(
    jsSrc[0],
    () => `<script>window.__IMG=${JSON.stringify(IMG)};</script>\n    <script type="module">\n${js}\n</script>`,
  )
  .replace(
    '</body>',
    () => `<script>document.querySelectorAll('img[data-inline]').forEach(function (el) { el.src = window.__IMG[el.dataset.inline]; });</script>\n</body>`,
  );

const fontLink = html.match(/<link[^>]*href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"[^>]*>/s);
if (fontLink) {
  try {
    const fonts = await inlineFonts(fontLink[1].replace(/&amp;/g, '&'));
    html = html.replace(fontLink[0], () => '').replace('<style>\n', () => `<style>\n${fonts}\n`);
  } catch (e) {
    console.warn(`Font non incorporati (${e.message}): resta il link a Google Fonts.`);
  }
}

const left = html.match(/["(]\/(?:img|static|ornaments)\/[^")]*|"\/[\w.-]+\.(?:png|jpg|webmanifest)"/g);
if (left) throw new Error(`riferimenti non incorporati: ${[...new Set(left)].join(', ')}`);

writeFileSync(OUT, html);
console.log(`${OUT}: ${(statSync(OUT).size / 1024 / 1024).toFixed(1)} MB, ${Object.keys(IMG).length} immagini`);
