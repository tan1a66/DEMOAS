// Imagen de vista previa del enlace (WhatsApp, iMessage, Facebook…): public/og-fachada.jpg, 1200×630.
// La fachada de Casa Näwi en tinta sepia sobre papel crema, "Te esperamos" y el lugar, dentro de un
// doble marco a lápiz, como la carta de Servicios. Todo vectorial (src/art/facade.svg), sin WebGL.
//      node scripts/og.cjs        (o npm run og)
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const font = (f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(root, 'node_modules', f)).toString('base64')})`;

const facade = read('src/art/facade.svg').replace('<svg ', '<svg class="facade" ');
// grano de papel y "grafito" para el marco (los mismos que en el sitio)
const paper = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .29 0 0 0 0 .2 0 0 0 0 .157 0 0 0 .07 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;
const grit = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.75' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -2.4 1.85'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;
const corner =
  '<svg class="corner" viewBox="0 0 44 44"><g fill="none" stroke="currentColor" stroke-linecap="round"><path d="M3 41V17C3 9 9 3 17 3H41" stroke-width="1.1"/><path d="M9 35C9.5 20 20 9.5 35 9" stroke-width=".7"/><path d="M15 15c3-4 9-4 9 1s-6 5-7 1" stroke-width=".8"/></g><circle cx="9" cy="9" r="1.6" fill="currentColor"/></svg>';

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Allura;src:${font('@fontsource/allura/files/allura-latin-400-normal.woff2')}}
@font-face{font-family:Manrope;font-weight:200 800;src:${font('@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2')}}
html,body{margin:0}
body{position:relative;width:1200px;height:630px;overflow:hidden;color:#4a3328;
  background:${paper},radial-gradient(70% 80% at 50% 45%,#f8f0e4 0%,#f2e8da 60%,#e9dccb 100%);}
.frame{position:absolute;pointer-events:none;-webkit-mask:${grit};mask:${grit}}
.f1{inset:20px;border:1.6px solid rgba(74,51,40,.7)}
.f2{inset:28px;border:1px solid rgba(74,51,40,.5)}
.corner{position:absolute;width:56px;height:56px;color:rgba(74,51,40,.75)}
.tl{top:38px;left:38px}.tr{top:38px;right:38px;transform:scaleX(-1)}
.bl{bottom:38px;left:38px;transform:scaleY(-1)}.br{bottom:38px;right:38px;transform:scale(-1)}
.hello{position:absolute;left:0;right:0;top:44px;margin:0;text-align:center;font-family:Allura;font-size:76px;line-height:1;color:#b8735e}
.glow{position:absolute;border-radius:50%;background:radial-gradient(closest-side,rgba(255,226,170,.85),rgba(248,214,150,.45) 45%,rgba(241,200,140,0) 100%)}
.g1{left:543px;top:262px;width:114px;height:190px}
.g2{left:410px;top:250px;width:140px;height:170px;opacity:.75}
.g3{left:650px;top:250px;width:140px;height:170px;opacity:.75}
.facade{position:absolute;left:50%;top:132px;height:418px;width:auto;transform:translateX(-50%)}
.place{position:absolute;left:0;right:0;top:566px;margin:0;text-align:center;font-family:Manrope;font-weight:600;font-size:14px;
  letter-spacing:.42em;text-indent:.42em;text-transform:uppercase;color:rgba(74,51,40,.8)}
</style></head><body>
<div class="frame f1"></div><div class="frame f2"></div>
${['tl', 'tr', 'bl', 'br'].map((c) => corner.replace('class="corner"', `class="corner ${c}"`)).join('')}
<p class="hello">Te esperamos</p>
<i class="glow g1"></i><i class="glow g2"></i><i class="glow g3"></i>
${facade}
<p class="place">Cuauhtémoc, Chihuahua</p>
</body></html>`;

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await p.setContent(html, { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  const out = path.join(root, 'public', 'og-fachada.jpg');
  await p.screenshot({ path: out, type: 'jpeg', quality: 90 });
  await b.close();
  console.log('ok:', path.relative(root, out), `${Math.round(fs.statSync(out).size / 1024)} KB`);
})();
