// Genera i SEGNAPOSTO degli asset che mancano in /assets, con gli stessi nomi dei file veri.
// Non sovrascrive mai un file che esiste già (a meno di --force): quando arrivano
// le foto e le illustrazioni vere basta copiarle in /assets con lo stesso nome.
//
// Niente cibo disegnato: le pizze della hero (prod-01 … prod-08) sono SOLO foto vere
// ritagliate, e una foto del menù che manca è una scheda tipografica "Foto en camino"
// (plato-[id].png, il ritaglio della ruota del menù: un disco di carta col nome).
//
//   node scripts/make-placeholders.mjs          crea solo i file mancanti
//   node scripts/make-placeholders.mjs --force  rigenera tutti i segnaposto
//   node scripts/make-placeholders.mjs --force "^logo"  solo i file che corrispondono
//   (i personaggi sono ritratti fotografici: personaje-[id].jpg o .png, colorati alla build)
//   ATTENZIONE: --force sovrascrive anche gli asset veri con lo stesso nome.
//
// Font: per un risultato fedele installare Pinyon Script e Montserrat (Google Fonts)
// nel sistema; senza, il testo usa un serif/sans di ripiego.

import { existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { MENU } from '../src/data/menu.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets');
const FORCE = process.argv.includes('--force');
const ONLY = process.argv.slice(2).find((a) => !a.startsWith('--'));
const FILTER = ONLY ? new RegExp(ONLY) : null;

const C = {
  cremaMenu: '#F3F5E0',
  cremaCalda: '#EDE6DA',
  bordeaux: '#8A2E24',
  bordeauxScuro: '#681410',
  terracotta: '#994D38',
  arancio: '#DEA367',
  oro: '#E8B84A',
  paper: '#F1E9DA',
};

/* ------------------------------------------------------------------ utilità */

const f = (n) => Math.round(n * 10) / 10;

const svg = (w, h, body, defs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${body}</svg>`;

const FONT = 'Montserrat, Inter, DejaVu Sans, sans-serif';
const SCRIPT = 'Pinyon Script, DejaVu Serif, serif';
const label = (x, y, text, color, size = 16, anchor = 'start') =>
  `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="600" letter-spacing="2" fill="${color}" text-anchor="${anchor}">${text}</text>`;

/* ------------------------------------- personaggi: foto che manca (ritratto) */

// Segnaposto del ritratto fotografico del personaggio (4:5), in scala di grigi: alla build
// optimize-assets.mjs lo colora come le foto vere (rosso e bianco o bianco e nero).
function personaje(item) {
  const W = 800;
  const H = 1000;
  const defs = `<radialGradient id="v" cx="50%" cy="42%" r="70%"><stop offset="0" stop-color="#E4E4E4"/><stop offset=".7" stop-color="#BDBDBD"/><stop offset="1" stop-color="#8E8E8E"/></radialGradient>`;
  let b = `<rect width="${W}" height="${H}" fill="url(#v)"/>`;
  b += `<rect x="34" y="34" width="${W - 68}" height="${H - 68}" fill="none" stroke="#5A5A5A" stroke-width="2"/>`;
  b += `<rect x="46" y="46" width="${W - 92}" height="${H - 92}" fill="none" stroke="#5A5A5A" stroke-width="1" opacity=".6"/>`;
  b += `<text x="${W / 2}" y="${H / 2 - 10}" font-family="${SCRIPT}" font-size="104" fill="#2A2A2A" text-anchor="middle">${item.nombre.replace(/&/g, '&amp;')}</text>`;
  b += `<path d="M${W / 2 - 80},${H / 2 + 40}H${W / 2 + 80}" stroke="#3A3A3A" stroke-width="2"/>`;
  b += `<text x="${W / 2}" y="${H / 2 + 98}" font-family="${FONT}" font-weight="600" font-size="26" letter-spacing="9" fill="#2A2A2A" text-anchor="middle">FOTO DEL PERSONAJE</text>`;
  b += label(W / 2, H - 76, `personaje-${item.id}`, '#3A3A3A', 17, 'middle');
  return svg(W, H, b, defs);
}

/* ------------------------------------------------------------------ logo */

// Sello tipográfico provvisorio (nessuna figura): disco crema, anello terracotta con
// MALANDRINO in alto e NAPOLETANO in basso (entrambi leggibili), monogramma in corsivo.
// Larghezze indicative di Montserrat SemiBold (em) per spaziare le lettere sull'arco.
const GLYPH = { M: 0.86, A: 0.72, L: 0.56, N: 0.76, D: 0.76, R: 0.68, I: 0.29, O: 0.8, P: 0.66, E: 0.6, T: 0.6 };
function arcText(word, { c, r, size, ls, bottom, color }) {
  const adv = [...word].map((ch) => ((GLYPH[ch] || 0.66) * size + ls) / r);
  const span = adv.reduce((t, v) => t + v, 0) - ls / r;
  let acc = 0;
  let out = '';
  [...word].forEach((ch, i) => {
    const mid = acc + ((GLYPH[ch] || 0.66) * size) / r / 2;
    acc += adv[i];
    const off = (mid - span / 2) * (180 / Math.PI);
    const a = bottom ? 90 - off : -90 + off;
    const rad = (a * Math.PI) / 180;
    const x = c + r * Math.cos(rad);
    const y = c + r * Math.sin(rad);
    const rot = bottom ? a - 90 : a + 90;
    out += `<text x="${f(x)}" y="${f(y)}" transform="rotate(${f(rot)} ${f(x)} ${f(y)})" font-family="${FONT}" font-weight="600" font-size="${size}" fill="${color}" text-anchor="middle" dominant-baseline="central">${ch}</text>`;
  });
  return out;
}
// La M di Pinyon Script è molto inclinata e pesa a destra: la raddrizziamo di 16° e la
// spostiamo perché il suo centro visivo cada sul centro del sigillo (misurato sul glifo).
function monogram({ cx, base, size, fill, opacity = 1 }) {
  const gy = base - size * 0.365; // centro verticale del glifo
  const x = cx - size * 0.182;
  return `<g transform="translate(${f(cx)} ${f(gy)}) skewX(16) translate(${f(-cx)} ${f(-gy)})"><text x="${f(x)}" y="${f(base)}" font-family="${SCRIPT}" font-size="${size}" fill="${fill}" fill-opacity="${opacity}" text-anchor="middle">M</text></g>`;
}
function logo() {
  const S = 900;
  const c = S / 2;
  const T = C.terracotta;
  const D = C.bordeauxScuro;
  const ringT = { c, r: 352, size: 54, ls: 14, color: T };
  let b = '';
  b += `<circle cx="${c}" cy="${c}" r="436" fill="${C.cremaMenu}"/>`;
  b += `<circle cx="${c}" cy="${c}" r="428" fill="none" stroke="${T}" stroke-width="12"/>`;
  b += `<circle cx="${c}" cy="${c}" r="408" fill="none" stroke="${T}" stroke-width="2.5"/>`;
  b += `<circle cx="${c}" cy="${c}" r="296" fill="none" stroke="${T}" stroke-width="2.5"/>`;
  b += `<circle cx="${c}" cy="${c}" r="282" fill="${C.cremaCalda}" opacity=".55"/>`;
  b += arcText('MALANDRINO', { ...ringT, bottom: false });
  b += arcText('NAPOLETANO', { ...ringT, bottom: true });
  for (const x of [c - 352, c + 352]) b += `<text x="${x}" y="${c}" font-family="DejaVu Sans, sans-serif" font-size="40" fill="${C.oro}" text-anchor="middle" dominant-baseline="central">★</text>`;
  // monogramma
  b += monogram({ cx: c, base: c + 86, size: 340, fill: D });
  b += `<path d="M${c - 140},${c + 124}H${c + 140}" stroke="${T}" stroke-width="2.5"/>`;
  b += `<text x="${c}" y="${c + 172}" font-family="${FONT}" font-weight="600" font-size="28" letter-spacing="8" fill="${C.bordeaux}" text-anchor="middle">HORNO DE LEÑA</text>`;
  b += `<text x="${c}" y="${c - 182}" font-family="${FONT}" font-weight="600" font-size="24" letter-spacing="8" fill="${C.bordeaux}" text-anchor="middle">MÉRIDA</text>`;
  return svg(S, S, b);
}

/* ------------------------------------------ foto del menù che manca (JPG) */

// Scheda tipografica, nessun cibo disegnato: nome del piatto e "Foto en camino".
function menuPhoto(item) {
  const W = 1000;
  const H = 1220;
  let b = `<rect width="${W}" height="${H}" fill="${C.cremaMenu}"/>`;
  b += `<rect x="46" y="46" width="${W - 92}" height="${H - 92}" fill="none" stroke="${C.terracotta}" stroke-width="3"/>`;
  b += `<rect x="62" y="62" width="${W - 124}" height="${H - 124}" fill="none" stroke="${C.terracotta}" stroke-width="1.2" opacity=".6"/>`;
  b += `<text x="${W / 2}" y="${H / 2 - 40}" font-family="${SCRIPT}" font-size="118" fill="${C.bordeauxScuro}" text-anchor="middle">${item.nombre.replace(/&/g, '&amp;')}</text>`;
  b += `<path d="M${W / 2 - 90},${H / 2 + 20}H${W / 2 + 90}" stroke="${C.terracotta}" stroke-width="2"/>`;
  b += `<text x="${W / 2}" y="${H / 2 + 86}" font-family="${FONT}" font-weight="600" font-size="30" letter-spacing="10" fill="${C.bordeaux}" text-anchor="middle">FOTO EN CAMINO</text>`;
  b += label(W / 2, H - 96, `menu-${item.id}.jpg`, C.terracotta, 18, 'middle').replace('fill=', 'opacity=".6" fill=');
  return svg(W, H, b);
}

/* ------------------------- piatto ritagliato che manca (PNG trasparente) */

// Il piatto della ruota del menù è un ritaglio senza cornice. Se manca, un disco di carta
// con il nome e "Foto en camino" (nessun cibo disegnato), con la stessa sagoma tonda.
function platoPhoto(item) {
  const W = 960;
  const H = 700;
  const cx = W / 2;
  const cy = H / 2;
  let b = `<ellipse cx="${cx}" cy="${cy}" rx="${W / 2 - 8}" ry="${H / 2 - 8}" fill="${C.cremaMenu}"/>`;
  b += `<ellipse cx="${cx}" cy="${cy}" rx="${W / 2 - 30}" ry="${H / 2 - 30}" fill="none" stroke="${C.terracotta}" stroke-width="2.5" stroke-dasharray="2 10" stroke-linecap="round"/>`;
  b += `<text x="${cx}" y="${cy - 10}" font-family="${SCRIPT}" font-size="128" fill="${C.bordeauxScuro}" text-anchor="middle">${item.nombre.replace(/&/g, '&amp;')}</text>`;
  b += `<path d="M${cx - 80},${cy + 34}H${cx + 80}" stroke="${C.terracotta}" stroke-width="2"/>`;
  b += `<text x="${cx}" y="${cy + 92}" font-family="${FONT}" font-weight="600" font-size="28" letter-spacing="10" fill="${C.bordeaux}" text-anchor="middle">FOTO EN CAMINO</text>`;
  b += label(cx, H - 70, `plato-${item.id}.png`, C.terracotta, 18, 'middle').replace('fill=', 'opacity=".6" fill=');
  return svg(W, H, b);
}

/* ---------------------------------- historia: foto del pizzaiolo che manca */

function historia(n) {
  const W = 900;
  const H = 1100;
  let b = `<rect width="${W}" height="${H}" fill="#2B2B2B"/>`;
  b += `<rect x="40" y="40" width="${W - 80}" height="${H - 80}" fill="none" stroke="#8C8C8C" stroke-width="2"/>`;
  b += `<text x="${W / 2}" y="${H / 2 - 20}" font-family="${SCRIPT}" font-size="120" fill="#E6E6E6" text-anchor="middle">El pizzaiolo</text>`;
  b += `<text x="${W / 2}" y="${H / 2 + 60}" font-family="${FONT}" font-weight="600" font-size="26" letter-spacing="9" fill="#BDBDBD" text-anchor="middle">FOTO EN BLANCO Y NEGRO</text>`;
  b += label(W / 2, H - 80, `historia-0${n}.jpg`, '#9A9A9A', 18, 'middle');
  return svg(W, H, b);
}

/* ----------------------------------------------------------------- output */

async function write(file, svgText, kind) {
  const path = join(OUT, file);
  if (FILTER && !FILTER.test(file)) return false;
  if (existsSync(path) && !FORCE) return false;
  const img = sharp(Buffer.from(svgText), { density: 72 });
  if (kind === 'jpg') await img.flatten({ background: '#2a1a12' }).jpeg({ quality: 82, mozjpeg: true }).toFile(path);
  else await img.png({ compressionLevel: 9, palette: false }).toFile(path);
  return true;
}

mkdirSync(OUT, { recursive: true });
let made = 0;
made += (await write('logo.png', logo(), 'png')) ? 1 : 0;
for (const item of MENU) {
  made += (await write(`menu-${item.id}.jpg`, menuPhoto(item), 'jpg')) ? 1 : 0;
  made += (await write(`plato-${item.id}.png`, platoPhoto(item), 'png')) ? 1 : 0;
  // il ritratto vero può essere .jpg o .png: se ce n'è uno, niente segnaposto
  const other = ['png', 'jpeg', 'webp'].some((x) => existsSync(join(OUT, `personaje-${item.id}.${x}`)));
  if (!other) made += (await write(`personaje-${item.id}.jpg`, personaje(item), 'jpg')) ? 1 : 0;
}
for (const n of [1, 2, 3]) made += (await write(`historia-0${n}.jpg`, historia(n), 'jpg')) ? 1 : 0;
const missingProd = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `prod-0${n}.png`).filter((p) => !existsSync(join(OUT, p)));
if (missingProd.length) console.warn(`Mancano foto vere ritagliate: ${missingProd.join(', ')} (nessun segnaposto disegnato)`);
console.log(`Segnaposto creati: ${made} (in ${OUT})`);
