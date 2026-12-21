// Anteprima di condivisione e icone (non sono foto: sono composizioni generate in codice
// con il logo e i ritagli veri delle pizze).
//   - public/og.jpg              1200×630: anteprima del link su WhatsApp, Instagram, Facebook…
//   - public/apple-touch-icon.png 180×180: icona "Aggiungi a Home" su iPhone
//   - public/icon-192.png, public/icon-512.png: icone del manifest (Android)
// Da rilanciare quando arriva il logo vero (assets/logo.png):
//
//   npm run og
//
// Servono i font Montserrat e Pinyon Script installati nel sistema (Google Fonts).

import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { guillocheSVG } from '../src/hero/guilloche.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const A = (f) => join(ROOT, 'assets', f);
const OUT = (f) => join(ROOT, 'public', f);

const C = {
  crema: '#EDE6DA',
  cremaMenu: '#F3F5E0',
  bordeaux: '#8A2E24',
  scuro: '#681410',
  terracotta: '#994D38',
};
const W = 1200;
const H = 630;

const svg = (w, h, body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`);

// Pizza ritagliata con la sua ombra morbida (stessa idea della hero), ruotata.
async function pizza(file, width, rot) {
  const body = await sharp(A(file)).resize({ width }).rotate(rot, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const { width: w, height: h } = await sharp(body).metadata();
  const pad = 40;
  const sw = w + pad * 2;
  const sh = h + pad * 2;
  // margine trasparente costruito a mano (extend non accetta un alpha a un solo canale)
  const a = await sharp(body).extractChannel(3).raw().toBuffer();
  const padded = Buffer.alloc(sw * sh);
  for (let y = 0; y < h; y++) a.copy(padded, (y + pad) * sw + pad, y * w, y * w + w);
  const alpha = await sharp(padded, { raw: { width: sw, height: sh, channels: 1 } }).blur(13).extractChannel(0).raw().toBuffer();
  const rgba = Buffer.alloc(sw * sh * 4);
  for (let i = 0; i < sw * sh; i++) {
    rgba[i * 4] = 42;
    rgba[i * 4 + 1] = 20;
    rgba[i * 4 + 2] = 12;
    rgba[i * 4 + 3] = Math.round(alpha[i] * 0.42);
  }
  const shadow = await sharp(rgba, { raw: { width: sw, height: sh, channels: 4 } }).png().toBuffer();
  return { body, shadow, w, h, pad };
}

async function og() {
  const grain = await sharp(join(ROOT, 'public/ornaments/grain.png')).toBuffer();
  const cx = W / 2;
  const logoSize = 232;
  const logoY = 46;
  const logoCy = logoY + logoSize / 2;

  // filigrana dietro al sigillo
  const g = guillocheSVG()
    .replace('<svg ', `<svg x="${cx - 190}" y="${logoCy - 190}" width="380" height="380" color="${C.terracotta}" opacity="0.42" `)
    .replace(/ aria-hidden="true" focusable="false"/, '')
    .replace(/ vector-effect="non-scaling-stroke"/g, '');

  const frame = `
    <rect x="18.5" y="18.5" width="${W - 37}" height="${H - 37}" fill="none" stroke="${C.terracotta}" stroke-opacity="0.55" stroke-width="1"/>
    <rect x="26.5" y="26.5" width="${W - 53}" height="${H - 53}" fill="none" stroke="${C.terracotta}" stroke-opacity="0.3" stroke-width="1"/>`;
  const vignette = `
    <defs><radialGradient id="v" cx="50%" cy="46%" r="75%">
      <stop offset="55%" stop-color="${C.bordeaux}" stop-opacity="0"/>
      <stop offset="100%" stop-color="${C.bordeaux}" stop-opacity="0.12"/>
    </radialGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#v)"/>`;

  const orn = (y) => `
    <g transform="translate(${cx - 92} ${y - 10})" fill="none" stroke="${C.terracotta}" stroke-width="1" stroke-linecap="round">
      <path d="M4 10H58"/><path d="M126 10H180"/>
      <path d="M58 10c6 0 9-5 14-5s6 5 2 5-6-3-2-3"/><path d="M126 10c-6 0-9-5-14-5s-6 5-2 5 6-3 2-3"/>
      <path d="M92 2l8 8-8 8-8-8z"/>
      <path d="M92 6l4 4-4 4-4-4z" fill="${C.terracotta}" stroke="none"/>
      <circle cx="79" cy="10" r="1.4" fill="${C.terracotta}" stroke="none"/><circle cx="105" cy="10" r="1.4" fill="${C.terracotta}" stroke="none"/>
    </g>`;

  const text = `
    <text x="${cx}" y="364" text-anchor="middle" font-family="Montserrat" font-weight="700" font-size="76" letter-spacing="3" fill="${C.bordeaux}">MALANDRINO</text>
    <text x="${cx + 6}" y="404" text-anchor="middle" font-family="Montserrat" font-weight="600" font-size="19" letter-spacing="12" fill="${C.bordeaux}">NAPOLETANO</text>
    <text x="${cx}" y="476" text-anchor="middle" font-family="Pinyon Script" font-size="50" fill="${C.scuro}">Un pedazo de Napoli en Mérida</text>
    ${orn(514)}
    <text x="${cx + 2}" y="560" text-anchor="middle" font-family="Montserrat" font-weight="600" font-size="15" letter-spacing="4.2" fill="${C.terracotta}">PIDE POR WHATSAPP · ENTREGA A DOMICILIO EN MÉRIDA</text>`;

  // pizze vere ai lati, che escono dalla cornice (mai sopra al testo)
  const spots = [
    // pizzas enteras, dentro de la imagen (nada cortado en los bordes)
    { f: 'prod-01.png', w: 250, rot: -12, x: 34, y: 34 },
    { f: 'prod-04.png', w: 230, rot: 14, x: 46, y: 392 },
    { f: 'prod-08.png', w: 262, rot: 9, x: 906, y: 40 },
    { f: 'prod-05.png', w: 236, rot: -14, x: 924, y: 384 },
  ];
  const layers = [];
  for (const s of spots) {
    const p = await pizza(s.f, s.w, s.rot);
    layers.push({ input: p.shadow, left: s.x - p.pad + 10, top: s.y - p.pad + 22 });
    layers.push({ input: p.body, left: s.x, top: s.y });
  }
  // sharp non accetta livelli che escono dalla tela: li ritaglio io
  const clipped = [];
  for (const l of layers) {
    const m = await sharp(l.input).metadata();
    const x0 = Math.max(0, l.left);
    const y0 = Math.max(0, l.top);
    const x1 = Math.min(W, l.left + m.width);
    const y1 = Math.min(H, l.top + m.height);
    if (x1 <= x0 || y1 <= y0) continue;
    const input = await sharp(l.input).extract({ left: x0 - l.left, top: y0 - l.top, width: x1 - x0, height: y1 - y0 }).toBuffer();
    clipped.push({ input, left: x0, top: y0 });
  }

  const logo = await sharp(A('logo.png')).resize(logoSize).toBuffer();
  await sharp({ create: { width: W, height: H, channels: 3, background: C.crema } })
    .composite([
      { input: grain, tile: true, left: 0, top: 0 },
      { input: svg(W, H, vignette + g + frame) },
      ...clipped,
      { input: logo, left: cx - logoSize / 2, top: logoY },
      { input: svg(W, H, text) },
    ])
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(OUT('og.jpg'));
}

// Icona: il sigillo su crema, con un filo di cornice.
async function icon(size, file) {
  const logo = await sharp(A('logo.png')).resize(Math.round(size * 0.84)).toBuffer();
  const off = Math.round(size * 0.08);
  await sharp({ create: { width: size, height: size, channels: 3, background: C.crema } })
    .composite([{ input: logo, left: off, top: off }])
    .png({ compressionLevel: 9 })
    .toFile(OUT(file));
}

await og();
await icon(180, 'apple-touch-icon.png');
await icon(192, 'icon-192.png');
await icon(512, 'icon-512.png');
console.log('og.jpg + icone in public/');
