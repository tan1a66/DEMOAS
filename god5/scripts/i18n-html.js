// Plugin Vite: scrive nell'HTML statico i testi italiani (fonte unica: src/i18n/it.js),
// così la pagina è completa e indicizzabile anche prima che parta il JavaScript.
//   {{chiave}}       -> testo con parole chiave (<em class="kw">)
//   {{attr:chiave}}  -> testo semplice, sicuro dentro un attributo
//   %FAVICON%        -> logo come data URI (funziona anche nel file unico di anteprima)
//   %EMAIL%          -> indirizzo di contatto (src/config.js)
//   %SITE%           -> indirizzo pubblico del sito, per l'anteprima dei link (WhatsApp, iMessage, social):
//                       SITE_URL, oppure su Vercel VERCEL_PROJECT_PRODUCTION_URL, oppure CONFIG.siteUrl.
//                       Senza indirizzo i blocchi <!--site-->…<!--/site--> vengono tolti e i percorsi restano relativi.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import it from '../src/i18n/it.js';
import { CONFIG } from '../src/config.js';
import { escapeHtml, lookup, plain, rich } from '../src/i18n/format.js';

const logoPath = fileURLToPath(new URL('../public/logo.svg', import.meta.url));

/** Indirizzo pubblico (senza "/" finale) o stringa vuota se non è noto. */
export function siteUrl(env = process.env) {
  const raw = env.SITE_URL || env.VERCEL_PROJECT_PRODUCTION_URL || CONFIG.siteUrl || env.VERCEL_URL || '';
  if (!raw) return '';
  return (/^https?:\/\//.test(raw) ? raw : `https://${raw}`).replace(/\/+$/, '');
}

export function i18nHtml() {
  return {
    name: 'god5-i18n-html',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => render(html),
    },
  };
}

function render(source) {
      const favicon = 'data:image/svg+xml,' + encodeURIComponent(readFileSync(logoPath, 'utf8').trim());
      const site = siteUrl();
      const html = site
        ? source.replace(/[ \t]*<!--\/?site-->\n/g, '')
        : source.replace(/[ \t]*<!--site-->[\s\S]*?<!--\/site-->\n/g, '');
      return html
        .replace(/\{\{attr:([\w.]+)\}\}/g, (_, key) => escapeHtml(plain(required(key))))
        .replace(/\{\{([\w.]+)\}\}/g, (_, key) => rich(required(key)))
        .replace(/%FAVICON%/g, favicon)
        .replace(/%EMAIL%/g, escapeHtml(CONFIG.email))
        .replace(/%SITE%/g, site || '.');
}

function required(key) {
  const value = lookup(it, key);
  if (typeof value !== 'string') throw new Error(`[i18n-html] testo mancante: ${key}`);
  return value;
}
