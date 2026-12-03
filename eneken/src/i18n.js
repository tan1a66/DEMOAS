// Textos de la interfaz (ES / EN).
const DICT = {
  es: {
    'loader': 'Cargando',
    'nav': 'Secciones',
    'nav.nosotros': 'Enekén',
    'nav.vision': 'Historia',
    'nav.contacto': 'Contactos',
    'pin.hist': 'Historia',
    'pin.cont': 'Contactos',
    'back': 'Enekén',
    'back.aria': 'Volver al inicio',
    'back.more': 'Sigue para volver',
    'h1.k': 'Historia',
    'h2.k': 'El taller',
    'h2.p': 'Las piezas de madera se tallan a mano, aquí en el taller.',
    'h3.k': 'Obras',
    'h3.t': 'Proyectos',
    'lb.close': 'Cerrar',
    'lb.prev': 'Anterior',
    'lb.next': 'Siguiente',
    'nos.t': 'Enekén Studio',
    'nos.name': 'Miguel Tapia',
    'nos.role': 'Dirección',
    'vis.1': 'Tallamos.',
    'vis.2': 'La madera, la piedra, el muro, la luz.',
    'vis.3': 'Lo que el tiempo dejó, lo conservamos.',
    'vis.4': 'Lo que falta, lo esculpimos.',
    'con.k': 'Contactos',
    'con.cities': 'Mérida · CDMX',
    'credit': 'Demo conceptual por Alessia Studio',
    'title': 'Enekén Studio — Arquitectura escultórica. Mérida · CDMX.',
  },
  en: {
    'loader': 'Loading',
    'nav': 'Sections',
    'nav.nosotros': 'Enekén',
    'nav.vision': 'Story',
    'nav.contacto': 'Contact',
    'pin.hist': 'Story',
    'pin.cont': 'Contact',
    'back': 'Enekén',
    'back.aria': 'Back to the start',
    'back.more': 'Scroll on to return',
    'h1.k': 'Story',
    'h2.k': 'The workshop',
    'h2.p': 'The wooden pieces are carved by hand, here in the workshop.',
    'h3.k': 'Works',
    'h3.t': 'Projects',
    'lb.close': 'Close',
    'lb.prev': 'Previous',
    'lb.next': 'Next',
    'nos.t': 'Enekén Studio',
    'nos.name': 'Miguel Tapia',
    'nos.role': 'Director',
    'vis.1': 'We carve.',
    'vis.2': 'Wood, stone, wall, light.',
    'vis.3': 'What time left behind, we keep.',
    'vis.4': 'What is missing, we sculpt.',
    'con.k': 'Contact',
    'con.cities': 'Mérida · CDMX',
    'credit': 'Conceptual demo by Alessia Studio',
    'title': 'Enekén Studio — Sculptural architecture. Mérida · CDMX.',
  },
};

let lang = 'es';
try { const saved = localStorage.getItem('nkn-lang'); if (saved && DICT[saved]) lang = saved; } catch (e) { /* sin almacenamiento */ }

export const t = (k) => DICT[lang][k] ?? k;
export const getLang = () => lang;

export function applyI18n(root = document) {
  document.documentElement.lang = lang;
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  root.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
}

export function setLang(l) {
  if (!DICT[l]) return;
  lang = l;
  try { localStorage.setItem('nkn-lang', l); } catch (e) { /* sin almacenamiento */ }
  applyI18n();
}
