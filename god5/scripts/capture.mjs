// Genera le immagini statiche delle mani (fallback senza WebGL / animazioni ridotte)
// e l'immagine di anteprima social, renderizzandole dalla stessa scena 3D.
//   npm run capture
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdirSync, readFileSync } from 'node:fs';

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

// anteprima dei link 1200x630 (WhatsApp, iMessage, social): logo, la domanda, le mani
{
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.goto(`${base}?dpr=1.5&a=1&yaw=0.08&x=0.62&y=0.02&dist=5.6`);
  await page.waitForSelector('body[data-ready]', { timeout: 60000 });
  await page.addStyleTag({
    content: `
      @font-face { font-family: 'IS'; src: url('/src/assets/fonts/instrument-serif-latin-400-italic.woff2'); font-style: italic; }
      @font-face { font-family: 'ISR'; src: url('/src/assets/fonts/instrument-serif-latin-400-normal.woff2'); }
      @font-face { font-family: 'IT'; src: url('/src/assets/fonts/inter-tight-latin-wght-normal.woff2'); }
      .og { position: fixed; inset: 0; padding: 58px 68px; display: flex; flex-direction: column; justify-content: space-between; color: #f2f2f2; }
      .og .brand { display: flex; align-items: center; gap: 16px; font: 600 20px/1 'IT'; letter-spacing: .22em; }
      .og .brand img { width: 46px; height: 46px; filter: invert(1); }
      .og h1 { margin: 0; font: 400 104px/0.92 'ISR'; letter-spacing: -0.01em; max-width: 6.6ch; }
      .og h1 em { font-family: 'IS'; font-style: italic; }
      .og p { margin: 0; font: 400 19px/1.4 'IT'; color: #a8a8a8; letter-spacing: .01em; }
      .og p span { color: #6b6b6b; margin-left: 14px; }`,
  });
  await page.evaluate(() => {
    const d = document.createElement('div');
    d.className = 'og';
    d.innerHTML =
      '<div class="brand"><img src="/public/logo.svg" alt=""><span>GOD5</span></div>' +
      '<h1>Qual è il tuo <em>sogno</em>?</h1>' +
      '<p>Ogni grande cosa è iniziata da un sogno.<span>god5.vercel.app</span></p>';
    document.body.appendChild(d);
    return Promise.all([document.fonts.ready, d.querySelector('img').decode()]);
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: out('public/og.jpg'), type: 'jpeg', quality: 84 });
  console.log('ok public/og.jpg');
}

// icona per iPhone (schermata Home, iMessage): il logo su fondo chiaro
{
  const page = await browser.newPage({ viewport: { width: 180, height: 180 }, deviceScaleFactor: 1 });
  const svg = 'data:image/svg+xml,' + encodeURIComponent(readFileSync(out('public/logo.svg'), 'utf8'));
  await page.setContent(`<body style="margin:0;width:180px;height:180px;background:#f2f2f2;display:grid;place-items:center"><img src="${svg}" width="150" height="150"></body>`);
  await page.waitForTimeout(200);
  await page.screenshot({ path: out('public/apple-touch-icon.png') });
  console.log('ok public/apple-touch-icon.png');
}

await browser.close();
await server.close();
