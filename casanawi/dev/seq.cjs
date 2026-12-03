// Recorre la apertura y saca capturas en varios puntos del scroll (solo desarrollo)
//   node dev/seq.cjs <ancho> <alto> <dpr> <prefijo> [p1,p2,...]
const { chromium } = require('playwright');
(async () => {
  const [w, h, dpr, prefix, list] = process.argv.slice(2);
  const ps = (list || '0,0.08,0.25,0.45,0.58,0.66,0.8,1').split(',').map(Number);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr, hasTouch: +w < 700, isMobile: +w < 700 });
  const logs = [];
  page.on('console', (m) => logs.push(m.text()));
  page.on('pageerror', (e) => logs.push('ERR ' + e.message));
  await page.goto('http://127.0.0.1:5190/' + (process.env.Q || ''));
  await page.waitForFunction(() => window.__nawi?.paint, null, { timeout: 15000 }).catch(() => logs.push('paint not ready'));
  await page.waitForTimeout(1600);
  for (const p of ps) {
    await page.evaluate((p) => {
      const st = window.__nawi.introTL.scrollTrigger;
      window.scrollTo(0, st.start + (st.end - st.start) * p);
    }, p);
    await page.waitForTimeout(+(process.env.WAIT || 1800));
    await page.screenshot({ path: `${prefix}-${String(p).replace('.', '_')}.png` });
  }
  console.log(logs.join('\n'));
  console.log(JSON.stringify(await page.evaluate(() => window.__nawi.paint?.info())));
  await browser.close();
})();
