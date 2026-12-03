// Iconos (favicon.svg, favicon-32.png, apple-touch-icon.png) a partir del monograma de index.html,
// y la imagen de vista previa del enlace (og.jpg, 1200×630) con el logo pintado y seco.
// Uso: con `npm run dev` en marcha →  node scripts/icons.cjs [url]
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const pub = path.join(root, 'public');
fs.mkdirSync(pub, { recursive: true });

// El dibujo del monograma, sin clases ni animaciones
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const art = html.match(/<g id="m-art">([\s\S]*?)<\/g>\s*<!-- luz/)[1]
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/\s(class|pathLength)="[^"]*"/g, '')
  .replace(/currentColor/g, '#E8CDB0')
  .replace(/\n\s+/g, '');

const icon = (pad) => {
  const s = 512;
  const w = s * (1 - pad * 2);
  const k = w / 410;
  const x = (s - 410 * k) / 2;
  const y = (s - 392 * k) / 2 + s * 0.01;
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

  // Vista previa del enlace: el logo ya pintado sobre la pared
  const url = process.argv[2] || 'http://127.0.0.1:5190/';
  const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await p.goto(url + '?hq', { waitUntil: 'load' });
  await p.waitForFunction(() => window.__nawi?.paint, null, { timeout: 20000 });
  await p.addStyleTag({ content: '.skip,.hint,.cursor{display:none!important}' });
  await p.evaluate(() => {
    const { introTL, paint } = window.__nawi;
    window.scrollTo(0, introTL.scrollTrigger.end);
    introTL.scrollTrigger.getTween()?.progress(1);
    introTL.progress(1);
    paint.dryAll(1);
  });
  await p.waitForTimeout(3500);
  await p.screenshot({ path: path.join(pub, 'og.jpg'), type: 'jpeg', quality: 88 });
  await b.close();
  console.log('ok: favicon.svg, favicon-32.png, apple-touch-icon.png, og.jpg');
})();
