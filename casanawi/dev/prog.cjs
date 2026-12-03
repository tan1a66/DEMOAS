// Capturas a progresos exactos de la línea de tiempo (sin scroll, solo desarrollo)
//   node dev/prog.cjs <ancho> <alto> <dpr> <prefijo> p1,p2,...
const { chromium } = require('playwright');
(async () => {
  const [w, h, dpr, prefix, list] = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr, hasTouch: +w < 700, isMobile: +w < 700 });
  const logs = [];
  page.on('pageerror', (e) => logs.push('ERR ' + e.message));
  page.on('console', (m) => m.type() === 'error' && logs.push('console ' + m.text()));
  await page.goto('http://127.0.0.1:5190/?hq');
  await page.waitForFunction(() => window.__nawi?.paint, null, { timeout: 20000 });
  await page.waitForTimeout(2500);
  for (const p of list.split(',').map(Number)) {
    await page.evaluate((p) => {
      const { introTL, paint } = window.__nawi;
      introTL.scrollTrigger.disable(false, false);
      introTL.progress(p);
      paint.dryAll(Math.min(1, window.__nawi.S.brush));
    }, p);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${prefix}-${String(p).replace('.', '_')}.png` });
  }
  console.log(logs.join('\n') || 'nessun errore');
  await browser.close();
})();
