// Genera i SEGNAPOSTO degli asset che mancano in /assets, con gli stessi nomi dei file veri.
// Non sovrascrive mai un file che esiste già (a meno di --force): quando arrivano
// le foto e le illustrazioni vere basta copiarle in /assets con lo stesso nome.
//
// Niente cibo disegnato: le pizze della hero (prod-01 … prod-08) sono SOLO foto vere
// ritagliate, e una foto del menù che manca è una scheda tipografica "Foto en camino".
//
//   node scripts/make-placeholders.mjs          crea solo i file mancanti
//   node scripts/make-placeholders.mjs --force  rigenera tutti i segnaposto
//   node scripts/make-placeholders.mjs --force "^logo"  solo i file che corrispondono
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
const lerp = (a, b, t) => a + (b - a) * t;

const svg = (w, h, body, defs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${body}</svg>`;

const FONT = 'Montserrat, Inter, DejaVu Sans, sans-serif';
const SCRIPT = 'Pinyon Script, DejaVu Serif, serif';
const label = (x, y, text, color, size = 16, anchor = 'start') =>
  `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="600" letter-spacing="2" fill="${color}" text-anchor="${anchor}">${text}</text>`;

/* --------------------------------------------- personaggi (incisione) */

const INK = C.bordeaux;
const ENGRAVE_DEFS = `
  <pattern id="hL" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(-38)"><rect width="9" height="9" fill="${C.paper}"/><line x1="0" y1="0" x2="0" y2="9" stroke="${INK}" stroke-width="1.3"/></pattern>
  <pattern id="hD" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-38)"><rect width="6" height="6" fill="${C.paper}"/><line x1="0" y1="0" x2="0" y2="6" stroke="${INK}" stroke-width="2"/></pattern>
  <pattern id="hX" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${C.paper}"/><line x1="0" y1="0" x2="0" y2="6" stroke="${INK}" stroke-width="1.8"/><line x1="0" y1="0" x2="6" y2="0" stroke="${INK}" stroke-width="1.8"/></pattern>
  <pattern id="hS" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-38)"><line x1="0" y1="0" x2="0" y2="5" stroke="${INK}" stroke-width="2.2"/></pattern>
  <pattern id="pin" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="${C.paper}"/><line x1="0" y1="0" x2="0" y2="16" stroke="${INK}" stroke-width="1.2"/><line x1="8" y1="0" x2="8" y2="16" stroke="${INK}" stroke-width="3.4"/></pattern>
  <pattern id="paper" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="${C.paper}"/></pattern>
  <clipPath id="shadeR" clipPathUnits="userSpaceOnUse"><path d="M30,-700C70,-480 110,-300 60,0L420,0L420,-700Z"/></clipPath>
  <linearGradient id="fadeG" x1="0" y1="0" x2="0" y2="1"><stop offset=".78" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
`;

// Una forma "incisa": base chiara, tratteggio, lato in ombra più fitto, contorno.
const ink = (d, fill = 'hL', { shadow = 'hS', stroke = 5 } = {}) =>
  `<path d="${d}" fill="url(#${fill})"/>${shadow ? `<path d="${d}" fill="url(#${shadow})" clip-path="url(#shadeR)" opacity=".75"/>` : ''}<path d="${d}" fill="none" stroke="${INK}" stroke-width="${stroke}" stroke-linejoin="round" stroke-linecap="round"/>`;
const line = (d, w = 4) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

// Busto in coordinate locali: x -300..300, y -700..0 (0 = base).
function bust(o = {}) {
  const fem = o.female;
  const sw = fem ? 250 : 300; // mezza larghezza spalle
  const headR = fem ? [84, 106] : [94, 118];
  const hy = fem ? -430 : -440;
  let out = '';
  // spalle / busto
  const torso = `M${-sw},0L${-sw + 12},-150C${-sw + 22},-230 ${-sw + 80},-262 -120,-282L-55,-300L55,-300L120,-282C${sw - 80},-262 ${sw - 22},-230 ${sw - 12},-150L${sw},0Z`;
  if (o.cape) {
    out += ink(`M${-sw - 40},0L${-sw - 20},-170C${-sw},-260 -160,-300 -60,-310L60,-310C160,-300 ${sw},-260 ${sw + 20},-170L${sw + 40},0Z`, 'hX');
    // ermellino
    out += ink(`M-170,-300C-120,-250 -70,-230 0,-226C70,-230 120,-250 170,-300C150,-330 -150,-330 -170,-300Z`, 'paper', { shadow: null });
    for (let i = 0; i < 9; i++) out += `<path d="M${-140 + i * 35},-272l0,16" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`;
  }
  const suitFill = o.outfit === 'pin' ? 'pin' : o.outfit === 'tux' ? 'hD' : o.outfit === 'leather' ? 'hX' : o.outfit === 'shirt' ? 'hL' : o.outfit === 'dress' ? 'hD' : 'hL';
  if (!o.cape) out += ink(torso, suitFill);
  // camicia / scollatura
  if (fem) {
    out += ink(`M-150,-250C-90,-170 90,-170 150,-250L120,-282L55,-300L-55,-300L-120,-282Z`, 'paper', { shadow: null, stroke: 4 });
  } else if (!o.cape) {
    out += ink(`M-55,-300L0,-140L55,-300Z`, 'paper', { shadow: null, stroke: 4 });
    if (o.outfit !== 'shirt' && o.outfit !== 'leather') {
      // revers
      out += ink(`M-120,-282L-55,-300L-8,-150L-60,-110L-90,-200Z`, suitFill === 'pin' ? 'hL' : 'hD', { stroke: 4 });
      out += ink(`M120,-282L55,-300L8,-150L60,-110L90,-200Z`, suitFill === 'pin' ? 'hL' : 'hD', { stroke: 4 });
    }
    if (o.outfit === 'leather') {
      out += ink(`M-110,-285L-50,-300L-20,-200L-70,-150Z`, 'hD', { stroke: 4 });
      out += ink(`M110,-285L50,-300L20,-200L70,-150Z`, 'hD', { stroke: 4 });
    }
    if (o.vest) {
      out += ink(`M-70,-260L0,-140L70,-260L80,0L-80,0Z`, 'hD', { stroke: 4 });
      for (let i = 0; i < 4; i++) out += `<circle cx="0" cy="${-110 + i * 30}" r="6" fill="${INK}"/>`;
    }
    if (o.double) for (let i = 0; i < 2; i++) for (const x of [-40, 40]) out += `<circle cx="${x}" cy="${-90 + i * 50}" r="8" fill="${INK}"/>`;
  }
  // collo
  out += ink(`M-42,-292L-40,-360L40,-360L42,-292C20,-282 -20,-282 -42,-292Z`, 'hL', { stroke: 4 });
  // cravatta / papillon
  if (o.tie) out += ink(`M-16,-292L16,-292L24,-160L0,-118L-24,-160Z`, 'hD', { shadow: null, stroke: 4 }) + ink(`M-20,-300L20,-300L14,-276L-14,-276Z`, 'hD', { shadow: null, stroke: 4 });
  if (o.bowtie) out += ink(`M0,-292L-52,-316L-52,-268Z`, 'hD', { shadow: null, stroke: 4 }) + ink(`M0,-292L52,-316L52,-268Z`, 'hD', { shadow: null, stroke: 4 }) + `<circle cx="0" cy="-292" r="10" fill="${INK}"/>`;
  if (o.neckerchief) out += ink(`M-60,-300L60,-300L0,-215Z`, 'hD', { shadow: null, stroke: 4 });
  if (o.scarf) out += ink(`M-60,-300C-50,-240 -40,-150 -30,-40L10,-40C0,-150 -10,-240 -14,-300Z`, 'paper', { shadow: null, stroke: 4 }) + ink(`M60,-300C50,-240 45,-180 40,-90L72,-90C76,-180 80,-240 80,-296Z`, 'paper', { shadow: null, stroke: 4 });
  if (o.apron) out += ink(`M-120,-120L120,-120L130,0L-130,0Z`, 'paper', { shadow: null, stroke: 4 }) + line(`M-110,-120L-70,-290M110,-120L70,-290`, 5);
  if (o.shawl) out += ink(`M${-sw},-60C${-sw + 30},-230 -150,-290 -60,-300C-20,-220 20,-220 60,-300C150,-290 ${sw - 30},-230 ${sw},-60C200,-10 120,-80 0,-60C-120,-80 -200,-10 ${-sw},-60Z`, 'hX', { stroke: 4 });
  if (o.pearls) for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const x = lerp(-70, 70, t);
    const y = -290 + Math.sin(t * Math.PI) * 50;
    out += `<circle cx="${f(x)}" cy="${f(y)}" r="9" fill="${C.paper}" stroke="${INK}" stroke-width="3"/>`;
  }
  if (o.rose) out += `<g transform="translate(-170,-190)"><circle r="26" fill="url(#hD)" stroke="${INK}" stroke-width="4"/><path d="M-12,-4C-12,-16 12,-16 12,-4C12,8 -6,10 -6,0C-6,-6 4,-6 4,0" fill="none" stroke="${C.paper}" stroke-width="3"/><path d="M8,22l24,26M-4,24l-22,20" stroke="${INK}" stroke-width="4"/></g>`;
  if (o.collar) out += ink(`M-150,-270L-60,-300L-75,-430L-150,-380Z`, 'hD', { stroke: 4 }) + ink(`M150,-270L60,-300L75,-430L150,-380Z`, 'hD', { stroke: 4 });
  // orecchie e testa
  out += ink(`M${-headR[0] + 6},${hy + 10}c-28,-8 -30,40 -2,44Z`, 'hL', { stroke: 4 });
  out += ink(`M${headR[0] - 6},${hy + 10}c28,-8 30,40 2,44Z`, 'hL', { stroke: 4 });
  const head = `M0,${hy - headR[1]}C${headR[0] * 0.75},${hy - headR[1]} ${headR[0]},${hy - headR[1] * 0.5} ${headR[0]},${hy}C${headR[0]},${hy + headR[1] * 0.6} ${headR[0] * 0.5},${hy + headR[1]} 0,${hy + headR[1]}C${-headR[0] * 0.5},${hy + headR[1]} ${-headR[0]},${hy + headR[1] * 0.6} ${-headR[0]},${hy}C${-headR[0]},${hy - headR[1] * 0.5} ${-headR[0] * 0.75},${hy - headR[1]} 0,${hy - headR[1]}Z`;
  out += ink(head, 'paper', { shadow: 'hS' });
  // naso e accenni del volto (senza tratti riconoscibili)
  out += line(`M6,${hy - 10}C14,${hy + 20} 18,${hy + 34} 4,${hy + 40}`, 4);
  if (o.mustache) out += `<path d="M-48,${hy + 60}C-28,${hy + 44} -6,${hy + 52} 0,${hy + 58}C6,${hy + 52} 28,${hy + 44} 48,${hy + 60}C30,${hy + 70} 10,${hy + 68} 0,${hy + 64}C-10,${hy + 68} -30,${hy + 70} -48,${hy + 60}Z" fill="${INK}"/>`;
  else out += line(`M-22,${hy + 66}Q0,${hy + 74} 22,${hy + 66}`, 3.5);
  if (o.glasses) out += `<rect x="-78" y="${hy - 28}" width="66" height="38" rx="14" fill="url(#hD)" stroke="${INK}" stroke-width="5"/><rect x="12" y="${hy - 28}" width="66" height="38" rx="14" fill="url(#hD)" stroke="${INK}" stroke-width="5"/>` + line(`M-12,${hy - 12}H12`, 5);
  if (o.earrings) out += `<circle cx="${-headR[0] - 4}" cy="${hy + 62}" r="9" fill="${C.paper}" stroke="${INK}" stroke-width="3"/><circle cx="${headR[0] + 4}" cy="${hy + 62}" r="9" fill="${C.paper}" stroke="${INK}" stroke-width="3"/>`;
  // capelli / cappelli
  const top = hy - headR[1];
  switch (o.hat) {
    case 'fedora':
    case 'fedoraLow': {
      const low = o.hat === 'fedoraLow' ? 26 : 0;
      out += `<path d="M${-headR[0]},${hy - 40 + low}H${headR[0]}V${hy - 10 + low}H${-headR[0]}Z" fill="url(#hS)" opacity=".9"/>`;
      out += ink(`M-106,${top + 58 + low}C-112,${top - 24 + low} -84,${top - 74 + low} 0,${top - 64 + low}C84,${top - 74 + low} 112,${top - 24 + low} 106,${top + 58 + low}Z`, 'hD');
      out += ink(`M-112,${top + 34 + low}H112V${top + 58 + low}H-112Z`, 'hX', { shadow: null, stroke: 4 });
      out += ink(`M-190,${top + 64 + low}C-150,${top + 92 + low} 150,${top + 92 + low} 190,${top + 64 + low}C160,${top + 38 + low} -160,${top + 38 + low} -190,${top + 64 + low}Z`, 'hD', { stroke: 5 });
      out += line(`M-44,${top - 58 + low}Q0,${top - 30 + low} 44,${top - 58 + low}`, 4);
      break;
    }
    case 'cap':
      out += ink(`M-104,${top + 66}C-112,${top - 6} 70,${top - 34} 112,${top + 26}C162,${top + 34} 196,${top + 50} 192,${top + 66}C110,${top + 84} -30,${top + 84} -104,${top + 66}Z`, 'hX');
      out += line(`M100,${top + 30}C80,${top + 52} 50,${top + 64} 10,${top + 70}`, 4);
      break;
    case 'crown': {
      let d = `M-100,${top + 40}L-104,${top - 64}L-62,${top - 8}L-30,${top - 92}L0,${top - 20}L30,${top - 92}L62,${top - 8}L104,${top - 64}L100,${top + 40}Z`;
      out += ink(d, 'hL');
      out += ink(`M-104,${top + 14}H104V${top + 44}H-104Z`, 'hD', { shadow: null, stroke: 4 });
      for (const x of [-60, 0, 60]) out += `<circle cx="${x}" cy="${top + 29}" r="9" fill="${C.paper}" stroke="${INK}" stroke-width="3"/>`;
      for (const [x, y] of [[-104, top - 64], [-30, top - 92], [30, top - 92], [104, top - 64]]) out += `<circle cx="${x}" cy="${y}" r="9" fill="${C.paper}" stroke="${INK}" stroke-width="4"/>`;
      break;
    }
    case 'toque':
      out += ink(`M-96,${top + 44}C-150,${top + 30} -150,${top - 70} -84,${top - 80}C-80,${top - 140} 10,${top - 150} 30,${top - 100}C80,${top - 140} 160,${top - 90} 120,${top - 30}C150,${top} 130,${top + 40} 96,${top + 44}Z`, 'paper', { shadow: 'hS' });
      out += ink(`M-98,${top + 10}H98V${top + 52}H-98Z`, 'hL', { shadow: null, stroke: 4 });
      out += line(`M-40,${top - 80}C-30,${top - 40} -30,${top - 10} -36,${top + 10}M40,${top - 70}C50,${top - 30} 44,${top - 10} 40,${top + 10}`, 3.5);
      break;
    case 'beret':
      out += ink(`M-118,${top + 50}C-140,${top - 40} 110,${top - 70} 150,${top + 10}C140,${top + 44} -40,${top + 70} -118,${top + 50}Z`, 'hD');
      out += `<path d="M10,${top - 46}l6,-22" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>`;
      out += ink(`M-90,${top + 60}C-110,${top + 120} -110,${top + 200} -90,${hy + 70}L-70,${hy + 60}C-80,${top + 160} -70,${top + 100} -60,${top + 66}Z`, 'hD', { stroke: 3 });
      break;
    case 'bun':
      out += ink(`M-54,${top - 6}a54,48 0 1,1 108,0a54,48 0 1,1 -108,0Z`, 'hD');
      out += ink(`M${-headR[0] - 6},${hy + 10}C${-headR[0] - 20},${top - 30} ${headR[0] + 20},${top - 30} ${headR[0] + 6},${hy + 10}C${headR[0] - 10},${top + 50} ${-headR[0] + 10},${top + 50} ${-headR[0] - 6},${hy + 10}Z`, 'hD');
      out += line(`M-50,${top + 20}C-20,${top + 4} 20,${top + 4} 50,${top + 20}`, 3);
      break;
    case 'scarf':
      out += ink(`M${-headR[0] - 18},${hy + 40}C${-headR[0] - 34},${top - 50} ${headR[0] + 34},${top - 50} ${headR[0] + 18},${hy + 40}C${headR[0]},${hy - 40} ${-headR[0]},${hy - 40} ${-headR[0] - 18},${hy + 40}Z`, 'hX');
      out += ink(`M${headR[0] + 10},${hy + 50}L${headR[0] + 70},${hy + 120}L${headR[0] + 20},${hy + 130}Z`, 'hX', { stroke: 4 });
      break;
    case 'slick':
      out += ink(`M${-headR[0] - 4},${hy + 4}C${-headR[0] - 10},${top - 30} ${headR[0] + 10},${top - 34} ${headR[0] + 4},${hy - 6}C${headR[0] - 20},${top + 30} -30,${top + 26} ${-headR[0] - 4},${hy + 4}Z`, 'hD');
      out += line(`M-60,${top + 10}C-20,${top - 10} 30,${top - 8} 80,${top + 20}M-70,${top + 30}C-20,${top + 10} 30,${top + 12} 86,${top + 40}`, 3);
      break;
    default:
      break;
  }
  return out;
}

const FIGURES = {
  'don-malandrino': [{ hat: 'fedora', outfit: 'pin', tie: true, mustache: true }],
  'la-familia': [
    { x: -215, y: 40, s: 0.62, female: true, hat: 'bun', pearls: true, earrings: true, outfit: 'dress' },
    { x: 215, y: 60, s: 0.56, hat: 'slick', outfit: 'shirt', neckerchief: true },
    { x: 0, y: 0, s: 0.8, hat: 'cap', outfit: 'shirt', vest: true, mustache: true },
  ],
  'don-vito': [{ hat: 'fedora', outfit: 'tux', bowtie: true, rose: true, mustache: true }],
  'al-capone': [{ hat: 'fedora', outfit: 'hL', double: true, scarf: true }],
  'il-padrino': [{ hat: 'slick', outfit: 'tux', bowtie: true, rose: true }],
  'el-rey-de-napoli': [{ hat: 'crown', cape: true, mustache: true }],
  corleone: [{ hat: 'cap', outfit: 'shirt', vest: true, mustache: true }],
  'al-pacino': [{ hat: 'slick', outfit: 'leather', glasses: true }],
  'pizza-burger': [{ hat: 'toque', outfit: 'shirt', neckerchief: true, apron: true, mustache: true }],
  'dona-denise': [{ female: true, hat: 'bun', pearls: true, earrings: true, outfit: 'dress' }],
  'el-secreto': [{ hat: 'fedoraLow', outfit: 'hL', collar: true }],
  'bonny-e-clide': [
    { x: -150, y: 30, s: 0.74, female: true, hat: 'beret', pearls: true, outfit: 'dress' },
    { x: 150, y: 0, s: 0.8, hat: 'fedora', outfit: 'pin', tie: true },
  ],
  'la-patrona': [{ female: true, hat: 'scarf', shawl: true, apron: true, earrings: true, outfit: 'dress' }],
};

function personaje(item) {
  const W = 800;
  const H = 1000;
  const figs = FIGURES[item.id] || [{ hat: 'fedora', outfit: 'pin', tie: true }];
  let body = '';
  for (const fg of figs) {
    const s = fg.s || 1;
    body += `<g transform="translate(${W / 2 + (fg.x || 0)},${H - 40 + (fg.y || 0)}) scale(${s})">${bust(fg)}</g>`;
  }
  const defs = ENGRAVE_DEFS + `<mask id="fade" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="url(#fadeG)"/></mask>`;
  const b = `<g mask="url(#fade)">${body}</g>` + label(W / 2, H - 14, `personaje-${item.id}.png`, INK, 15, 'middle').replace('fill=', 'opacity=".55" fill=');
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
  made += (await write(`personaje-${item.id}.png`, personaje(item), 'png')) ? 1 : 0;
}
for (const n of [1, 2, 3]) made += (await write(`historia-0${n}.jpg`, historia(n), 'jpg')) ? 1 : 0;
const missingProd = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `prod-0${n}.png`).filter((p) => !existsSync(join(OUT, p)));
if (missingProd.length) console.warn(`Mancano foto vere ritagliate: ${missingProd.join(', ')} (nessun segnaposto disegnato)`);
console.log(`Segnaposto creati: ${made} (in ${OUT})`);
