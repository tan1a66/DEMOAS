// Recorrido real del menú (solo desarrollo): scroll hasta el final, hover, clic en un arco, página, vuelta
//   node dev/nav.cjs <ancho> <alto> <dpr> <prefijo> [historia|servicios|reserva|contacto]
const { chromium } = require('playwright');
(async () => {
  const [w, h, dpr, prefix, arch = 'reserva'] = process.argv.slice(2);
  const mob = +w < 700;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr, hasTouch: mob, isMobile: mob });
  const logs = [];
  page.on('pageerror', (e) => logs.push('ERR ' + e.message));
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && logs.push(m.type() + ' ' + m.text()));
  await page.goto('http://127.0.0.1:5190/?hq');
  await page.waitForFunction(() => window.__nawi?.paint, null, { timeout: 20000 });
  await page.waitForTimeout(1500);
  // scroll a saltos (rápido) hasta el final
  const H = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  for (let y = 0; y <= H; y += Math.round(H / 12)) {
    await page.evaluate((y) => window.scrollTo(0, y), y);
    await page.waitForTimeout(120);
  }
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${prefix}-end.png` });
  const sel = `.arch[data-arch="${arch}"]`;
  if (!mob) {
    await page.hover(`.arch[data-arch="servicios"]`);
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${prefix}-hover.png` });
  }
  await page.click(sel);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${prefix}-fly.png` });
  await page.waitForTimeout(2200);
  await page.screenshot({ path: `${prefix}-page.png` });
  await page.screenshot({ path: `${prefix}-pagefull.png`, fullPage: true });
  console.log('hash', await page.evaluate(() => location.hash), 'title', await page.title());
  // volver con el monograma
  await page.click('#mini .mark, #mini a[href="#/"], #mini a:first-child');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${prefix}-back.png` });
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${prefix}-back2.png` });
  console.log('hash', await page.evaluate(() => location.hash), 'scrollY', await page.evaluate(() => scrollY));
  console.log(logs.join('\n') || 'nessun errore');
  await browser.close();
})();
