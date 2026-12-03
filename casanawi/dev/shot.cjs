// Captura rápida de un archivo HTML o URL (solo desarrollo):
//   node dev/shot.cjs <url|archivo.html> <salida.png> [ancho] [alto] [escala] [espera ms]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const [src, out, w = 800, h = 800, dpr = 1, waitMs = 300] = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr });
  const url = /^https?:/.test(src) ? src : 'file://' + path.resolve(src);
  await page.goto(url);
  await page.waitForTimeout(+waitMs);
  await page.screenshot({ path: out });
  await browser.close();
})();
