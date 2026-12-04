import gsap from 'gsap';
import { LOCATIONS, LOCATION_IDS, waUrl, mapsDirections } from '../data/content.js';

// Sección "Sucursales": dos fichas que se cruzan con un fundido; el terciopelo de fondo pasa de
// teal (CDMX) a blush (Mérida). El mapa se carga solo cuando la sección se acerca.

const blank = (v) => v.replace(/___/g, '<span class="blank" aria-label="por confirmar">___</span>');
const TITLE = {
  cdmx: 'Lomas – <em>Virreyes</em>',
  merida: 'Mérida, <em>Yucatán</em>',
};
const ICON_WA = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-wa" /></svg>';
const ICON_PIN = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg>';

export const sedeMarkup = (id) => {
  const L = LOCATIONS[id];
  return `
  <article class="sede" data-sede="${id}" ${id === 'cdmx' ? '' : 'hidden'}>
    <p class="label sede__kicker">${L.name}</p>
    <h3 class="sede__name">${TITLE[id]}</h3>
    <address class="sede__addr">${L.address.map(blank).join('<br />')}</address>
    <dl class="sede__rows">
      <div><dt>Horario</dt><dd class="sede__hours">${L.hours.map(([d, h]) => `<span><span>${d}</span><span>${blank(h)}</span></span>`).join('')}</dd></div>
      <div><dt>Teléfono</dt><dd><a href="${L.phoneHref}">${L.phone}</a></dd></div>
      <div><dt>WhatsApp</dt><dd><a href="${waUrl(L.whatsapp, `Hola Siete 30, tengo una pregunta para la ${L.name}.`)}" target="_blank" rel="noopener">${L.whatsappLabel}</a></dd></div>
    </dl>
    <div class="sede__actions">
      <a class="btn btn--gold" href="${mapsDirections(L.mapsQuery)}" target="_blank" rel="noopener" data-magnetic>${ICON_PIN}<span>Cómo llegar</span></a>
      <button class="btn btn--ghost" type="button" data-book data-book-loc="${id}">Reservar aquí</button>
    </div>
  </article>`;
};

export const initSedes = ({ root, reduced, onSwitch }) => {
  const info = root.querySelector('[data-sede-info]');
  info.innerHTML = LOCATION_IDS.map(sedeMarkup).join('');
  const cards = Object.fromEntries([...info.querySelectorAll('.sede')].map((el) => [el.dataset.sede, el]));
  let current = 'cdmx';
  let tl = null;

  const show = (id, { instant = false } = {}) => {
    if (!cards[id] || id === current) return;
    const prev = cards[current];
    const next = cards[id];
    current = id;
    root.dataset.accent = LOCATIONS[id].accent;
    onSwitch?.(id);
    tl?.kill();
    if (instant || reduced) {
      prev.hidden = true;
      next.hidden = false;
      gsap.set([prev, next, ...next.children], { clearProps: 'all' });
      return;
    }
    tl = gsap.timeline();
    tl.to(prev.children, { opacity: 0, y: -10, duration: 0.35, ease: 'power2.in', stagger: 0.02 });
    tl.add(() => {
      prev.hidden = true;
      gsap.set(prev.children, { clearProps: 'all' });
      next.hidden = false;
    });
    tl.fromTo(next.children, { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.9, ease: 'expo.out', stagger: 0.06, clearProps: 'all' });
  };

  return {
    show,
    get current() {
      return current;
    },
  };
};
