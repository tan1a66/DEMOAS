// Plugin Vite: scrive nell'HTML statico i testi italiani (fonte unica: src/i18n/it.js),
// così la pagina è completa e indicizzabile anche prima che parta il JavaScript.
//   {{chiave}}       -> testo con parole chiave (<em class="kw">)
//   {{attr:chiave}}  -> testo semplice, sicuro dentro un attributo
//   %FAVICON%        -> logo come data URI (funziona anche nel file unico di anteprima)
//   %EMAIL%          -> indirizzo di contatto (src/config.js)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import it from '../src/i18n/it.js';
import { CONFIG } from '../src/config.js';
import { escapeHtml, lookup, plain, rich } from '../src/i18n/format.js';

const logoPath = fileURLToPath(new URL('../public/logo.svg', import.meta.url));

export function i18nHtml() {
  return {
    name: 'god5-i18n-html',
    transformIndexHtml(html) {
      const favicon = 'data:image/svg+xml,' + encodeURIComponent(readFileSync(logoPath, 'utf8').trim());
      return html
        .replace(/\{\{attr:([\w.]+)\}\}/g, (_, key) => escapeHtml(plain(required(key))))
        .replace(/\{\{([\w.]+)\}\}/g, (_, key) => rich(required(key)))
        .replace(/%FAVICON%/g, favicon)
        .replace(/%EMAIL%/g, escapeHtml(CONFIG.email));
    },
  };
}

function required(key) {
  const value = lookup(it, key);
  if (typeof value !== 'string') throw new Error(`[i18n-html] testo mancante: ${key}`);
  return value;
}
