// Genera le immagini statiche delle mani (fallback senza WebGL / animazioni ridotte)
// e l'immagine di anteprima social, renderizzandole dalla stessa scena 3D.
//   npm run capture
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';

// Playwright non è una dipendenza del progetto: si usa quello installato nel sistema (npx playwright).
const { chromium } = createRequire(import.meta.url)('playwright');

const root = fileURLToPath(new URL('..', import.meta.url));
const out = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
mkdirSync(out('src/assets/fallback'), { recursive: true });

const server = await createServer({ root, configFile: false, server: { port: 5191, strictPort: true }, logLevel: 'error' });
await server.listen();
const base = 'http://localhost:5191/dev/hands.html';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
// le pagine aspettano il worker delle sculture: margine ampio

const shots = [
  { file: 'src/assets/fallback/hands-apart.jpg', q: 'a=0&small=0&yaw=-0.25&x=0.15', w: 1600, h: 1000 },
  { file: 'src/assets/fallback/hands-joined.jpg', q: 'a=1&yaw=0.05&x=0.15', w: 1600, h: 1000 },
  { file: 'src/assets/fallback/hands-light.jpg', q: 'a=1&close=1&light=1&yaw=-0.1&x=0.15', w: 1600, h: 1000 },
];
for (const s of shots) {
  const page = await browser.newPage({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: 1 });
  await page.goto(`${base}?dpr=1.6&${s.q}`);
  await page.waitForSelector('body[data-ready]', { timeout: 60000 });
  await page.waitForTimeout(200);
  await page.screenshot({ path: out(s.file), type: 'jpeg', quality: 78 });
  await page.close();
  console.log('ok', s.file);
}

// anteprima social 1200x630: le mani, la domanda, il nome
{
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.goto(`${base}?dpr=1.4&a=1&yaw=0.05&x=0.55&y=0.05`);
  await page.waitForSelector('body[data-ready]', { timeout: 60000 });
  await page.addStyleTag({
    content: `
      @font-face { font-family: 'IS'; src: url('/src/assets/fonts/instrument-serif-latin-400-italic.woff2'); font-style: italic; }
      @font-face { font-family: 'IT'; src: url('/src/assets/fonts/inter-tight-latin-wght-normal.woff2'); }
      .og { position: fixed; inset: 0; padding: 64px 72px; display: flex; flex-direction: column; justify-content: space-between; color: #f2f2f2; }
      .og b { font: 600 18px/1 'IT'; letter-spacing: .2em; }
      .og h1 { margin: 0; font: italic 400 96px/0.95 'IS'; max-width: 7ch; }
      .og p { margin: 0; font: 400 16px/1.4 'IT'; color: #9d9d9d; letter-spacing: .02em; }`,
  });
  await page.evaluate(() => {
    const d = document.createElement('div');
    d.className = 'og';
    d.innerHTML = '<b>GOD5</b><h1>Qual è il tuo sogno?</h1><p>Ogni grande cosa è iniziata da un sogno.</p>';
    document.body.appendChild(d);
    return document.fonts.ready;
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: out('public/og.jpg'), type: 'jpeg', quality: 82 });
  console.log('ok public/og.jpg');
}

await browser.close();
await server.close();
