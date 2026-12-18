// npm run html → esportazioni/somo-webinar.html (il viaggio)
// npm run html -- --pagina bozza → esportazioni/somo-bozza.html (la prima versione a slide)
// npm run html -- --tutte → senza misurare: tutte le immagini nominate nel codice
// Un unico file con dentro tutto (codice, font, texture, immagini): si apre con un doppio clic,
// senza Node.js e senza internet. Opzione: --uscita percorso/file.html
import { build } from 'vite';
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { RADICE, USCITA, opzioni, avvia } from './comune.mjs';

const o = opzioni({ uscita: '', pagina: 'index', lingua: 'it', tutte: false });

// Le immagini che il viaggio carica davvero: si apre la pagina in un browser e si leggono le richieste
// (i testi e le mappe nominano anche file della vecchia versione a slide, che qui non servono).
async function immaginiUsate() {
  if (o.tutte || o.pagina !== 'index') return null;
  try {
    console.log('· misura delle immagini usate');
    const { page, passi, chiudi } = await avvia(o);
    for (let i = 0; i < passi.length; i++) await page.evaluate((k) => { window.__somo.vai(k, true); window.__somo.avanzaTempo(4); }, i);
    const nomi = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => new URL(e.name).pathname.replace(/^\//, '')));
    await chiudi();
    return new Set(nomi);
  } catch (e) {
    console.warn(`  (misura non riuscita: ${e.message}; includo tutte le immagini nominate nel codice)`);
    return null;
  }
}
const usate = await immaginiUsate();

process.env.SOMO_PAGINA = o.pagina;
const DIST = path.join(RADICE, 'dist-singola');
console.log('· build');
await build({ root: RADICE, mode: 'singola', logLevel: 'warn' });

let html = readFileSync(path.join(DIST, `${o.pagina}.html`), 'utf8');
const leggi = (rel) => readFileSync(path.join(DIST, rel.replace(/^\.\//, '')), 'utf8');

// Codice e stile dentro la pagina.
let js = '';
html = html.replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>\s*/g, (_, src) => { js += leggi(src); return ''; });
html = html.replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_, href) => `<style>${leggi(href)}</style>`);

// Immagini e texture della cartella public/, come data URI.
const TIPI = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const risorse = {};
const PUBLIC = path.join(RADICE, 'public');
(function scorri(dir) {
  for (const nome of readdirSync(dir)) {
    const file = path.join(dir, nome);
    if (statSync(file).isDirectory()) { scorri(file); continue; }
    const tipo = TIPI[path.extname(nome).toLowerCase()];
    if (!tipo) continue;
    const rel = path.relative(PUBLIC, file).split(path.sep).join('/');
    // Solo le immagini che la pagina usa (il nome del file compare nel codice o nell'HTML).
    const radice = path.basename(nome, path.extname(nome));
    if (usate ? !usate.has(rel) && !html.includes(rel) : !js.includes(radice) && !html.includes(rel)) continue;
    risorse[rel] = `data:${tipo};base64,${readFileSync(file).toString('base64')}`;
  }
})(PUBLIC);

// Riferimenti scritti direttamente nell'HTML (logo della schermata di caricamento).
html = html.replace(/src="((?:img|mappe|foto)\/[^"]+)"/g, (m, rel) => (risorse[rel] ? `src="${risorse[rel]}"` : m));

const codice = `<script>window.__RISORSE=${JSON.stringify(risorse)};</script>\n<script type="module">${js.replace(/<\/script/gi, '<\\/script')}</script>\n`;
html = html.replace('</body>', () => `${codice}</body>`); // funzione: il codice contiene $& e $' che replace interpreterebbe

mkdirSync(USCITA, { recursive: true });
const file = o.uscita || path.join(USCITA, o.pagina === 'index' ? 'somo-webinar.html' : `somo-${o.pagina}.html`);
writeFileSync(file, html);
console.log(`✓ ${file} · ${(Buffer.byteLength(html) / 1048576).toFixed(1)} MB · ${Object.keys(risorse).length} immagini`);
