// Ornamenti grafici del sito (non sono foto: sono elementi di design generati in codice).
//   - public/ornaments/grain.png : grana di carta leggerissima, in ripetizione sugli sfondi
//   - assets/sello-cera.png      : sigillo di ceralacca bordeaux con la M in rilievo
// I file generati sono nel repository: rigenerare solo se si cambia il disegno.
// Per la M serve il font Pinyon Script installato nel sistema (Google Fonts).
//
//   node scripts/make-ornaments.mjs

import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/* ------------------------------------------------------------ grana carta */

async function grain() {
  const S = 180;
  const px = Buffer.alloc(S * S * 4);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < S * S; i++) {
    const v = rnd();
    // puntini scuri radi + velo chiaro: carta, non rumore digitale
    const dark = v > 0.93 ? 1 : 0;
    px[i * 4] = dark ? 104 : 255;
    px[i * 4 + 1] = dark ? 20 : 250;
    px[i * 4 + 2] = dark ? 16 : 240;
    px[i * 4 + 3] = dark ? Math.round(10 + rnd() * 16) : Math.round(rnd() * 22);
  }
  const out = join(ROOT, 'public/ornaments/grain.png');
  await sharp(px, { raw: { width: S, height: S, channels: 4 } }).blur(0.35).png({ compressionLevel: 9 }).toFile(out);
  return out;
}

/* ------------------------------------------------------ sigillo di ceralacca */

function seal() {
  const S = 800;
  const c = S / 2;
  // L'alfa del gruppo è la MAPPA DEI RILIEVI (più opaco = più alto); il filtro la illumina
  // e poi la colora di cera bordeaux.
  const defs = `
  <filter id="edge" x="-10%" y="-10%" width="120%" height="120%">
    <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="2" seed="11" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="44" xChannelSelector="R" yChannelSelector="G"/>
  </filter>
  <filter id="wax" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
    <feGaussianBlur in="SourceAlpha" stdDeviation="3.6" result="h"/>
    <feDiffuseLighting in="h" surfaceScale="12" diffuseConstant="1.22" lighting-color="#FFFFFF" result="diff">
      <feDistantLight azimuth="230" elevation="46"/>
    </feDiffuseLighting>
    <feSpecularLighting in="h" surfaceScale="12" specularConstant="0.7" specularExponent="28" lighting-color="#FFD9C8" result="spec">
      <feDistantLight azimuth="230" elevation="40"/>
    </feSpecularLighting>
    <feComponentTransfer in="SourceAlpha" result="mask"><feFuncA type="discrete" tableValues="0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1"/></feComponentTransfer>
    <feFlood flood-color="#8F2E24" result="col"/>
    <feComposite in="col" in2="mask" operator="in" result="base"/>
    <feBlend in="base" in2="diff" mode="multiply" result="lit0"/>
    <feComposite in="lit0" in2="mask" operator="in" result="lit"/>
    <feComposite in="spec" in2="mask" operator="in" result="specIn"/>
    <feComposite in="specIn" in2="lit" operator="arithmetic" k1="0" k2="0.6" k3="1" k4="0"/>
  </filter>
  <mask id="disc" maskUnits="userSpaceOnUse" x="0" y="0" width="${S}" height="${S}">
    <rect width="${S}" height="${S}" fill="#fff"/>
    <circle cx="${c}" cy="${c}" r="238" fill="#8C8C8C"/>
  </mask>
  <filter id="drop" x="-20%" y="-20%" width="140%" height="140%">
    <feGaussianBlur in="SourceAlpha" stdDeviation="8"/>
    <feOffset dx="5" dy="11" result="o"/>
    <feFlood flood-color="#3A0A06" flood-opacity=".34"/>
    <feComposite in2="o" operator="in"/>
    <feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>`;
  const relief = `
    <g mask="url(#disc)"><g filter="url(#edge)"><circle cx="${c}" cy="${c}" r="318" fill="#000" fill-opacity=".64"/></g></g>
    <circle cx="${c}" cy="${c}" r="224" fill="none" stroke="#000" stroke-opacity=".58" stroke-width="9"/>
    <circle cx="${c}" cy="${c}" r="198" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="5" stroke-dasharray="0.5 15" stroke-linecap="round"/>
    <g transform="translate(${c} ${c + 80 - 113}) skewX(16) translate(${-c} ${-(c + 80 - 113)})"><text x="${c - 56}" y="${c + 80}" font-family="Pinyon Script, DejaVu Serif, serif" font-size="310" fill="#000" fill-opacity=".72" text-anchor="middle">M</text></g>`;
  // M raddrizzata di 16° e centrata sul suo peso visivo (come nel logo provvisorio).
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}"><defs>${defs}</defs>
    <g filter="url(#drop)"><g filter="url(#wax)">${relief}</g></g></svg>`;
}

mkdirSync(join(ROOT, 'public/ornaments'), { recursive: true });
console.log(await grain());
const sealOut = join(ROOT, 'assets/sello-cera.png');
await sharp(Buffer.from(seal()), { density: 72 }).png({ compressionLevel: 9 }).toFile(sealOut);
console.log(sealOut);
