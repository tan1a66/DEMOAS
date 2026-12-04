import './styles.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { LOCATIONS, SERVICES, SHOWCASE, waUrl } from './data/content.js';
import { logoMarkup, layoutLogo, navMark } from './ui/logo.js';
import { splitWords } from './ui/split.js';
import { initServices } from './ui/services.js';
import { createBooking } from './ui/booking.js';
import { initSedes } from './ui/sedes.js';
import { runIntro } from './ui/intro.js';
import { initCursor } from './ui/cursor.js';
import { initWhatsApp } from './ui/whatsapp.js';

gsap.registerPlugin(ScrollTrigger);

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const html = document.documentElement;
const params = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || params.has('static');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const mobile3d = !finePointer || window.innerWidth < 760;
const sheetMQ = matchMedia('(max-width: 860px)');
if (reduced) html.classList.add('rm');
if (params.has('slow')) gsap.globalTimeline.timeScale(1 / (+params.get('slow') || 4)); // depuración de la intro
html.classList.add('js');
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

// ——— Scroll suave (Lenis sobre el ticker de GSAP) ———
let lenis = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.95, touchMultiplier: 1.1 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
const scrollY = () => window.scrollY || window.pageYOffset;
const jumpTo = (y) => (lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : window.scrollTo(0, y));

// ——— Logos ———
$('[data-logo="nav"]').innerHTML = navMark();
$('[data-logo="foot"]').innerHTML = logoMarkup({ cls: 'logo--foot', title: true });
const layoutLogos = () => $$('.nav__mark svg, .foot__mark svg').forEach((svg) => layoutLogo(svg));

// ——— Carta y pie ———
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" /></svg>';
$('[data-carta]').innerHTML = SERVICES.map(
  (s) => `<li class="carta__row"><button type="button" data-book data-book-svc="${s.id}" aria-label="Reservar ${s.name}">
    <span class="carta__name">${s.name}<span class="carta__note">${s.note}</span></span>
    <span class="carta__price"><small>Desde</small>$<span class="blank" aria-label="por confirmar">___</span></span>
    <span class="carta__go">${ARROW}</span>
  </button></li>`
).join('');
for (const id of Object.keys(LOCATIONS)) {
  const L = LOCATIONS[id];
  $(`[data-foot="${id}"]`).innerHTML = `<p class="label">${L.short} · ${L.branch}</p>
    ${L.address.map((a) => `<span>${a.replace('___', '<span class="blank">___</span>')}</span>`).join('')}
    <a href="${L.phoneHref}">Tel. ${L.phone}</a>
    <a href="${waUrl(L.whatsapp, `Hola Siete 30, tengo una pregunta para la ${L.name}.`)}" target="_blank" rel="noopener">WhatsApp ${L.whatsappLabel}</a>`;
}
$('[data-year]').textContent = String(new Date().getFullYear());

// ——— Sucursal elegida (compartida por hero, sucursales, reserva y WhatsApp) ———
let loc = null;
let mapApi = null;
const segs = $$('[data-loc-switch]');
const paintSegs = (id, all = true) => {
  segs.forEach((seg) => {
    if (!all && !seg.closest('#sucursales')) return;
    seg.dataset.sel = id;
    seg.querySelectorAll('[data-loc]').forEach((b) => {
      const attr = b.getAttribute('role') === 'tab' ? 'aria-selected' : 'aria-checked';
      b.setAttribute(attr, String(b.dataset.loc === id));
    });
  });
};
paintSegs('cdmx', false); // Sucursales muestra CDMX por defecto (sin contarla como elección)

const sedes = initSedes({ root: $('#sucursales'), reduced, onSwitch: (id) => mapApi?.show(id) });

const setLoc = (id, { from } = {}) => {
  if (!LOCATIONS[id]) return;
  loc = id;
  paintSegs(id);
  sedes.show(id);
  if (from !== 'booking') booking.setLoc(id);
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-loc-switch] [data-loc]');
  if (b) setLoc(b.dataset.loc);
});

// ——— Reserva (en móvil, hoja a pantalla completa) ———
const bkEl = $('#booking');
const bkHome = $('[data-booking-home]');
const sheet = $('#sheet');
const sheetPanel = $('[data-booking-sheet]');
let sheetOpen = false;
let lastFocus = null;

const booking = createBooking({
  root: bkEl,
  reduced,
  onLocChange: (id) => setLoc(id, { from: 'booking' }),
  onRequestClose: () => closeSheet(),
});

const placeBooking = () => {
  const target = sheetMQ.matches ? sheetPanel : bkHome;
  if (bkEl.parentElement !== target) target.appendChild(bkEl);
  if (!sheetMQ.matches && sheetOpen) closeSheet();
};
placeBooking();

const openSheet = () => {
  if (sheetOpen) return;
  sheetOpen = true;
  lastFocus = document.activeElement;
  sheet.classList.add('is-open');
  sheet.setAttribute('aria-hidden', 'false');
  html.classList.add('sheet-open');
  lenis?.stop();
  setTimeout(() => $('.bk__close', bkEl)?.focus({ preventScroll: true }), 80);
};
function closeSheet() {
  if (!sheetOpen) return;
  sheetOpen = false;
  sheet.classList.remove('is-open');
  sheet.setAttribute('aria-hidden', 'true');
  html.classList.remove('sheet-open');
  lenis?.start();
  lastFocus?.focus?.({ preventScroll: true });
}
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && sheetOpen) closeSheet();
});

const openBooking = ({ svc, loc: l } = {}) => {
  if (l) setLoc(l);
  booking.start({ svc, loc: l || loc });
  if (sheetMQ.matches) openSheet();
  else goTo('reserva');
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-book]');
  if (!b) return;
  e.preventDefault();
  openBooking({ svc: b.dataset.bookSvc, loc: b.dataset.bookLoc });
});

// ——— WhatsApp flotante ———
initWhatsApp({ getLoc: () => loc, setLoc: (id) => setLoc(id) });

// ——— Servicios: el scroll elige el servicio; la herramienta enfocada vuela al centro ———
let stage = null;
const focusTweens = {};
const services = initServices({
  root: $('#servicios'),
  reduced,
  onFocus: (i) => {
    if (!stage) return;
    const active = i >= 0 ? SHOWCASE[i].tool : null;
    for (const id of Object.keys(stage.focus)) {
      focusTweens[id]?.kill();
      focusTweens[id] = gsap.to(stage.focus, { [id]: id === active ? 1 : 0, duration: 1.35, ease: 'power3.inOut' });
    }
  },
  onBook: (svc) => openBooking({ svc }),
});

// ——— Medidas de la página (para la coreografía 3D, Servicios y la navegación) ———
const docTop = (el) => el.getBoundingClientRect().top + scrollY();
let L = null;
const sectionsNav = [];
const measure = () => {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const svcEl = $('#servicios');
  const start = docTop(svcEl);
  const btn = $('#final-btn').getBoundingClientRect();
  L = {
    mobile: mobile3d,
    vw,
    vh,
    svc: { start, end: start + svcEl.offsetHeight - vh },
    final: { y: docTop($('#final')) },
    button: { x: btn.left + window.scrollX, y: btn.top + scrollY(), w: btn.width, h: btn.height },
    maxScroll: html.scrollHeight - vh,
  };
  sectionsNav.length = 0;
  for (const id of ['servicios', 'sucursales', 'reserva']) {
    const el = document.getElementById(id);
    const top = docTop(el);
    sectionsNav.push({ id, top, bottom: top + el.offsetHeight });
  }
  if (stage) {
    stage.setLayout(L);
    if (reduced) stage.renderOnce();
  }
};

const nav = $('#nav');
const navLinks = $$('.nav__links a');
const onScroll = () => {
  if (!L) return;
  const y = scrollY();
  nav.classList.toggle('is-solid', y > 40);
  const mid = y + L.vh * 0.45;
  const cur = sectionsNav.find((s) => mid >= s.top && mid < s.bottom)?.id;
  navLinks.forEach((a) => a.classList.toggle('is-active', a.dataset.nav === cur));
  if (!reduced) {
    const { start, end } = L.svc;
    const n = SHOWCASE.length;
    let i = -1;
    if (y >= start - L.vh * 0.3) i = Math.min(n - 1, Math.floor(Math.max(0, (y - start) / Math.max(1, end - start)) * n));
    if (i !== services.current) services.setActive(i);
  }
};
window.addEventListener('scroll', onScroll, { passive: true });

// ——— Navegación: si el salto es largo, la tela se cierra en diagonal y se vuelve a abrir ———
const veil = $('#veil');
const vA = $('.veil__a');
const vB = $('.veil__b');
const vS = $('.veil__seam');
gsap.set(vA, { yPercent: -102 });
gsap.set(vB, { yPercent: 102 });
let veilTl = null;
const destOf = (id) => {
  if (id === 'top') return 0;
  if (id === 'servicios') return Math.ceil(L.svc.start) + 2;
  if (id === 'final') return L.maxScroll;
  return Math.max(0, docTop(document.getElementById(id)) - (id === 'reserva' && !sheetMQ.matches ? 0 : 0));
};
function goTo(id) {
  if (!L) return;
  const dest = Math.min(destOf(id), L.maxScroll);
  const dist = Math.abs(dest - scrollY());
  if (reduced) {
    window.scrollTo(0, dest);
    return;
  }
  if (dist < L.vh * 1.6) {
    lenis.scrollTo(dest, { duration: 1.4, easing: (x) => 1 - Math.pow(1 - x, 4) });
    return;
  }
  if (veilTl?.isActive()) return;
  veil.classList.add('is-on');
  veilTl = gsap
    .timeline({ onComplete: () => veil.classList.remove('is-on') })
    .to([vA, vB], { yPercent: 0, duration: 0.55, ease: 'power3.in' }, 0)
    .to(vS, { opacity: 1, duration: 0.18 }, 0.42)
    .add(() => {
      jumpTo(dest);
      onScroll();
    }, 0.58)
    .to(vA, { yPercent: -102, duration: 1.0, ease: 'expo.out' }, 0.72)
    .to(vB, { yPercent: 102, duration: 1.0, ease: 'expo.out' }, 0.72)
    .to(vS, { opacity: 0, duration: 0.5 }, 0.72);
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-nav]');
  if (!a) return;
  e.preventDefault();
  goTo(a.dataset.nav);
});

// ——— Hero y revelados al hacer scroll ———
const heroWords = splitWords($('.hero__title'));
const heroBits = $$('.hero__eyebrow, .hero__sub, .hero__cta, .hero__loc, .hero__foot');
if (!reduced) {
  gsap.set(heroWords, { yPercent: 115 });
  gsap.set(heroBits, { opacity: 0, y: 26 });
}
const revealHero = () => {
  if (reduced) return;
  gsap.to(heroWords, { yPercent: 0, duration: 1.45, ease: 'expo.out', stagger: 0.065, delay: 0.12 });
  gsap.to(heroBits, { opacity: 1, y: 0, duration: 1.25, ease: 'expo.out', stagger: 0.08, delay: 0.42, clearProps: 'transform' });
};

const setupReveals = () => {
  if (reduced) return;
  $$('.sec-title, .final__title').forEach((t) => {
    const words = splitWords(t);
    gsap.set(words, { yPercent: 115 });
    ScrollTrigger.create({
      trigger: t,
      start: 'top 88%',
      once: true,
      onEnter: () => gsap.to(words, { yPercent: 0, duration: 1.3, ease: 'expo.out', stagger: 0.06 }),
    });
  });
  const fadeUp = (targets, trigger, opts = {}) => {
    if (!targets.length) return;
    gsap.set(targets, { opacity: 0, y: 30 });
    ScrollTrigger.create({
      trigger,
      start: opts.start || 'top 85%',
      once: true,
      onEnter: () => gsap.to(targets, { opacity: 1, y: 0, duration: 1.2, ease: 'expo.out', stagger: opts.stagger ?? 0.08, delay: opts.delay ?? 0.15, clearProps: 'transform' }),
    });
  };
  $$('.sec-head').forEach((h) => fadeUp($$('.eyebrow, .sec-sub', h), h));
  fadeUp($$('.carta__row'), $('.carta__list'), { stagger: 0.05 });
  fadeUp($$('.sedes .seg, .sedes__grid'), $('.sedes .seg'), { stagger: 0.12 });
  fadeUp($$('.reserva__slot, .reserva__teaser'), $('.reserva__head'), { start: 'top 70%' });
  fadeUp($$('.final .eyebrow, .final__btn-wrap, .final__ig'), $('.final__title'), { stagger: 0.12 });
};

// ——— Botones magnéticos y cursor (solo escritorio) ———
let cursorTick = null;
if (finePointer && !reduced) {
  $$('[data-magnetic]').forEach((el) => {
    const xTo = gsap.quickTo(el, 'x', { duration: 0.8, ease: 'power3.out' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.8, ease: 'power3.out' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      xTo((e.clientX - (r.left + r.width / 2)) * 0.26);
      yTo((e.clientY - (r.top + r.height / 2)) * 0.3);
    });
    el.addEventListener('pointerleave', () => {
      xTo(0);
      yTo(0);
    });
  });
  cursorTick = initCursor((x, y, active) => {
    if (!stage) return;
    stage.mouse.x = x;
    stage.mouse.y = y;
    stage.mouse.active = active;
  });
}

// ——— Giroscopio (móvil): las herramientas se inclinan con el teléfono ———
if (!finePointer && !reduced && 'DeviceOrientationEvent' in window) {
  const onOrient = (e) => {
    if (!stage || e.gamma == null) return;
    stage.mouse.gyro = true;
    stage.mouse.gx = Math.max(-1, Math.min(1, e.gamma / 30));
    stage.mouse.gy = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
  };
  const D = window.DeviceOrientationEvent;
  if (typeof D.requestPermission === 'function') {
    const ask = () =>
      D.requestPermission()
        .then((r) => r === 'granted' && window.addEventListener('deviceorientation', onOrient))
        .catch(() => {});
    window.addEventListener('touchend', ask, { once: true });
  } else window.addEventListener('deviceorientation', onOrient);
}

// ——— Mapa (se carga al acercarse a Sucursales) ———
ScrollTrigger.create({
  trigger: '#sucursales',
  start: 'top 180%',
  once: true,
  onEnter: () =>
    import('./ui/map.js')
      .then((m) => m.initMap($('#map'), { mobile: mobile3d, loc: sedes.current }))
      .then((api) => (mapApi = api))
      .catch(() => {
        /* sin red o sin WebGL: se queda el mapa ilustrado */
      }),
});

// ——— 3D ———
const canvas = $('#gl');
const hasWebGL = (() => {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
})();
const stageP = hasWebGL
  ? import('./three/stage.js')
      .then((m) => m.createStage({ canvas, mobile: mobile3d, reduced }))
      .catch((err) => {
        console.warn('3D desactivado:', err);
        return null;
      })
  : Promise.resolve(null);
if (!hasWebGL) canvas.hidden = true;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fontsReady = Promise.race([document.fonts?.ready ?? Promise.resolve(), wait(2500)]);

gsap.ticker.add((time, dtMs) => {
  const dt = dtMs / 1000;
  cursorTick?.(dt);
  if (stage && !reduced) stage.tick(dt);
});

// ——— Arranque ———
let lastW = window.innerWidth;
let lastH = window.innerHeight;
const onResize = () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (w === lastW && Math.abs(h - lastH) < 140) return; // barra del navegador en móvil
  lastW = w;
  lastH = h;
  placeBooking();
  layoutLogos();
  stage?.resize();
  ScrollTrigger.refresh();
  measure();
  onScroll();
};
let rT = 0;
window.addEventListener('resize', () => {
  clearTimeout(rT);
  rT = setTimeout(onResize, 160);
});

const boot = async () => {
  await fontsReady;
  layoutLogos();
  // si el 3D tarda (red lenta), la intro no lo espera más de 3.5 s
  stage = await Promise.race([stageP, wait(3500).then(() => null)]);
  measure();
  setupReveals();
  ScrollTrigger.refresh();
  measure();
  onScroll();

  if (!stage) {
    stageP.then((s) => {
      if (!s) return;
      stage = s;
      measure();
      if (reduced) return;
      s.params.intro = 'emerge';
      gsap.to(s.params, { scissorsBack: 1, duration: 1.4, ease: 'power3.inOut' });
      s.tools.forEach((t, i) => gsap.to(t, { intro: 1, duration: 1.5, ease: 'expo.out', delay: i * 0.05 }));
      services.current >= 0 && services.setActive(services.current, { instant: true });
    });
  }

  await runIntro({ stage, reduced, mobile: mobile3d, nav, onReveal: revealHero });
  lenis?.start();
  measure();
  // Carga tardía de imágenes y fuentes puede mover la página: recalculamos una vez más
  window.addEventListener('load', () => {
    ScrollTrigger.refresh();
    measure();
  });
};
boot();

// Ayuda para pruebas automáticas
window.__siete30 = { lenis, booking, goTo, setLoc, openBooking, get stage() { return stage; }, get layout() { return L; } };
