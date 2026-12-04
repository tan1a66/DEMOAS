// Iconos (favicon.svg, favicon-32.png, apple-touch-icon.png) a partir del monograma calcado
// (src/art/monogram.json). La vista previa del enlace la hace scripts/og.cjs.
// Uso: node scripts/icons.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const pub = path.join(root, 'public');
fs.mkdirSync(pub, { recursive: true });

// El dibujo del monograma, sin clases ni animaciones
const mono = JSON.parse(fs.readFileSync(path.join(root, 'src/art/monogram.json'), 'utf8'));
const [, , MW, MH] = mono.viewBox;
const art =
  `<g fill="#E8CDB0"><path fill-rule="evenodd" d="${mono.body}"/>` +
  mono.dots.map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`).join('') +
  '</g>';

const icon = (pad) => {
  const s = 512;
  const w = s * (1 - pad * 2);
  const k = w / MW;
  const x = (s - MW * k) / 2;
  const y = (s - MH * k) / 2 + s * 0.01;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}"><rect width="${s}" height="${s}" rx="${s * 0.22}" fill="#5A0B12"/><g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k.toFixed(4)})">${art}</g></svg>`;
};

fs.writeFileSync(path.join(pub, 'favicon.svg'), icon(0.12));

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const shot = async (svg, size, file, square) => {
    const p = await b.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    const s = square ? svg.replace(/rx="[^"]*"/, 'rx="0"') : svg;
    await p.setContent(`<style>html,body{margin:0;background:#5A0B12}svg{display:block;width:${size}px;height:${size}px}</style>${s}`);
    await p.screenshot({ path: path.join(pub, file), omitBackground: !square });
    await p.close();
  };
  await shot(icon(0.1), 32, 'favicon-32.png', false);
  await shot(icon(0.16), 180, 'apple-touch-icon.png', true); // iOS redondea las esquinas

  await b.close();
  console.log('ok: favicon.svg, favicon-32.png, apple-touch-icon.png');
})();
