import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createPizzas } from './hero/pizzas.js';
import { runIntro } from './hero/intro.js';
import { mountGuilloche, placeGuilloche } from './hero/guilloche.js';
import { initMenu } from './menu.js';
import { initSections } from './sections.js';
import { initHours } from './hours.js';
import { initCart } from './cart-ui.js';

gsap.registerPlugin(ScrollTrigger);
gsap.config({ force3D: true });

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const withIntro = document.documentElement.classList.contains('intro');

// Al recargar, empezar siempre arriba (la intro es la primera impresión).
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
if (!location.hash) window.scrollTo(0, 0);

const hero = document.querySelector('.hero');
const heroLogo = document.getElementById('hero-logo');

// Filigrana guilloché dietro il sigillo (sotto le pizze).
const guilloche = mountGuilloche(document.getElementById('guilloche'));
const placeG = () => placeGuilloche(guilloche, heroLogo, hero, innerWidth >= 960 ? 1.95 : 1.8);
placeG();
let gT = 0;
addEventListener('resize', () => {
  cancelAnimationFrame(gT);
  gT = requestAnimationFrame(placeG);
});
document.fonts?.ready.then(placeG);
const pizzas = createPizzas({
  root: document.getElementById('pizzas'),
  hero,
  protect: [
    heroLogo,
    document.querySelector('.wordmark'),
    document.querySelector('.hero-nav'),
    document.querySelector('.hero-tagline'),
    document.querySelector('.hero-status'),
  ],
  reduceMotion: reduce,
});

const introDone = runIntro({ pizzas, withIntro }).then(() => {
  document.documentElement.classList.add('intro-done');
  ScrollTrigger.refresh();
});

// Enlaces internos (#menu, #ubicacion…): scroll suave por JS. En CSS no hay
// scroll-behavior: smooth porque frenaría las paradas de la rueda del menú.
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
  const id = a.getAttribute('href').slice(1);
  const target = id && document.getElementById(id);
  if (!target) return;
  e.preventDefault();
  target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  history.pushState(null, '', `#${id}`);
  if (a.classList.contains('skip-link')) {
    target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  }
});

initHours();
initMenu({ reduce });
initCart({ reduce });
initSections({ reduce, introDone });

// Si el usuario cambia el tamaño de letra o llegan las fuentes, recalcular posiciones.
document.fonts?.ready.then(() => ScrollTrigger.refresh());
