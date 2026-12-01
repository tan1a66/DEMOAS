import it from './it.js';
import en from './en.js';
import es from './es.js';
import { CONFIG } from '../config.js';
import { lookup, plain, rich } from './format.js';

const DICTS = { it, en, es };
const listeners = new Set();
const STORE_KEY = 'god5.lang';

function initialLanguage() {
  const fromUrl = new URLSearchParams(location.search).get('lang');
  if (fromUrl && DICTS[fromUrl]) return fromUrl;
  try {
    const saved = localStorage.getItem(STORE_KEY);
    if (saved && DICTS[saved]) return saved;
  } catch {
    /* archiviazione non disponibile */
  }
  for (const l of navigator.languages || [navigator.language]) {
    const short = (l || '').slice(0, 2).toLowerCase();
    if (DICTS[short]) return short;
  }
  return CONFIG.defaultLanguage;
}

export const i18n = {
  lang: initialLanguage(),
  get dict() {
    return DICTS[this.lang];
  },
  t(key) {
    return lookup(DICTS[this.lang], key) ?? lookup(it, key) ?? key;
  },
  rich(key) {
    return rich(this.t(key));
  },
  plain(key) {
    return plain(this.t(key));
  },
  onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  set(lang) {
    if (!DICTS[lang] || lang === this.lang) return;
    this.lang = lang;
    try {
      localStorage.setItem(STORE_KEY, lang);
    } catch {
      /* niente */
    }
    apply();
    listeners.forEach((fn) => fn(lang));
  },
};

/** Scrive i testi della lingua corrente nel DOM. */
export function apply() {
  const d = i18n;
  document.documentElement.lang = d.lang;
  document.title = d.plain('meta.title');
  document.querySelector('meta[name="description"]')?.setAttribute('content', d.plain('meta.description'));
  document.querySelector('meta[property="og:title"]')?.setAttribute('content', d.plain('meta.title'));
  document.querySelector('meta[property="og:description"]')?.setAttribute('content', d.plain('meta.description'));
  document.querySelector('meta[property="og:locale"]')?.setAttribute('content', d.t('meta.locale'));

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const html = d.rich(el.dataset.i18n);
    if (el.dataset.i18nRendered !== html) {
      el.innerHTML = html;
      el.dataset.i18nRendered = html;
    }
  });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => el.setAttribute('aria-label', d.plain(el.dataset.i18nAria)));
  document.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === d.lang)));
}

export function bindLanguageButtons() {
  document.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => i18n.set(b.dataset.lang)));
}
