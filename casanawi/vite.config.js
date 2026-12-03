import { defineConfig } from 'vite';
import fs from 'node:fs';

const read = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const SPROUT = ['stem', 'center', 'left', 'right'];

// Monograma de la pantalla de inicio (src/art/monogram.json, calcado de su foto): un solo trazado,
// recortado en zonas para animarlo (la N se dibuja, el brote crece hoja por hoja) y la luz que pasa.
const monogramSvg = (m) => {
  const [, , W, H] = m.viewBox;
  const o = m.origin;
  const sprout = (k) =>
    `<use class="m-sp m-sp--${k}" href="#m-body" clip-path="url(#m-c-${k})" style="transform-origin:${o[k][0]}px ${o[k][1]}px"/>`;
  return [
    `<svg class="mono" viewBox="0 0 ${W} ${H}" focusable="false" aria-hidden="true"><defs>`,
    `<path id="m-body" pathLength="1" fill-rule="evenodd" d="${m.body}"/>`,
    `<clipPath id="m-c-n"><path clip-rule="evenodd" d="${m.clip.n}"/></clipPath>`,
    ...SPROUT.map((k) => `<clipPath id="m-c-${k}"><path d="${m.clip[k]}"/></clipPath>`),
    '<linearGradient id="m-sweep-g" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#FFF4E2" stop-opacity="0"/>',
    '<stop offset="0.5" stop-color="#FFF4E2" stop-opacity="0.9"/><stop offset="1" stop-color="#FFF4E2" stop-opacity="0"/></linearGradient>',
    `<mask id="m-mask" maskUnits="userSpaceOnUse" x="-20" y="-20" width="${W + 40}" height="${H + 40}"><use href="#m-art" style="color:#fff"/></mask>`,
    `<symbol id="m-mark" viewBox="0 0 ${W} ${H}"><use href="#m-body"/>${m.dots.map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`).join('')}</symbol>`,
    '</defs><g id="m-art" fill="currentColor">',
    ...m.dots.map(([cx, cy, r], i) => `<circle class="m-dot${i ? ' m-dot--2' : ''}" cx="${cx}" cy="${cy}" r="${r}"/>`),
    '<use class="m-n" href="#m-body" clip-path="url(#m-c-n)"/>',
    ...SPROUT.map(sprout),
    `</g><g mask="url(#m-mask)"><rect class="m-sweep" x="-70" y="-20" width="70" height="${H + 40}" fill="url(#m-sweep-g)"/></g></svg>`,
  ].join('');
};

// Inserta en index.html el CSS de la primera pantalla (src/critical.css), el monograma y los
// trazados de los textos fijos (src/art/glyphs.json): la primera pantalla no espera a nada.
const firstScreen = () => ({
  name: 'nawi-first-screen',
  transformIndexHtml(html) {
    const g = JSON.parse(read('./src/art/glyphs.json'));
    const mono = JSON.parse(read('./src/art/monogram.json'));
    const css = read('./src/critical.css');
    return html
      .replace('<!--CRITICAL_CSS-->', css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' '))
      .replace('<!--MONOGRAM-->', monogramSvg(mono))
      .replace(/<!--GLYPH:(\w+)-->/g, (_, id) => g[id]?.d || '');
  },
});

export default defineConfig({
  plugins: [firstScreen()],
  server: { host: '127.0.0.1', port: 5190 },
  build: { chunkSizeWarningLimit: 800 },
});
