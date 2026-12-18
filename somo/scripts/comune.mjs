// Parti comuni a registra.mjs e esporta-pdf.mjs: build, server locale, browser, attesa del caricamento.
import { build, preview } from 'vite';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const RADICE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const USCITA = path.join(RADICE, 'esportazioni');

// Opzioni da riga di comando: --da 10 --a 40 --pausa 3 --fps 30 --lingua it --senza-build
export function opzioni(predefinite) {
  const o = { ...predefinite };
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    if (!a[i].startsWith('--')) continue;
    const chiave = a[i].slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    const valore = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true;
    o[chiave] = typeof o[chiave] === 'number' ? Number(valore) : valore;
  }
  return o;
}

export async function avvia(o) {
  if (!o.senzaBuild) {
    console.log('· build');
    await build({ root: RADICE, logLevel: 'warn' });
  }
  const server = await preview({ root: RADICE, logLevel: 'warn', preview: { port: 4180, strictPort: false, open: false } });
  const url = server.resolvedUrls.local[0];

  const { chromium } = await import('playwright');
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome' }); // Chrome installato sul Mac: usa la scheda video
  } catch {
    const linux = process.platform === 'linux';
    browser = await chromium.launch({
      args: linux ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : [],
    });
  }
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('Errore nella pagina:', e.message));
  await page.goto(`${url}?registra&lingua=${o.lingua}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__somo && window.__somo.pronto, null, { timeout: 60000 });
  await page.evaluate(() => window.__somo.pronto);
  await page.evaluate(() => window.__somo.tempoManuale());
  const passi = await page.evaluate(() => window.__somo.passi());

  mkdirSync(USCITA, { recursive: true });
  const chiudi = async () => {
    await browser.close();
    await new Promise((r) => server.httpServer.close(r));
  };
  return { page, passi, chiudi };
}

export function intervallo(o, passi) {
  const da = Math.max(0, o.da);
  const a = Math.min(passi.length - 1, o.a < 0 ? passi.length - 1 : o.a);
  return { da, a };
}

export const nomePasso = (p, i) => `${String(i + 1).padStart(3, '0')} · cap. ${p.c} · ${p.id}${p.r ? ` (${p.r + 1})` : ''}`;
