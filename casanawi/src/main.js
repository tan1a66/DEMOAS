// Casa Näwi — apertura: la pantalla de inicio de la marca; el logo de arco pintado a mano sobre la
// pared de yeso vino, trazo a trazo, guiado por el scroll; la cámara se aleja, el logo se vuelve el
// letrero, la pared se vuelve papel y la fachada se dibuja en tinta sepia. La fachada es el menú.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { FRAMES, PAINT_SPLIT } from './art/logo.js';
import { FACADE_IN_LOGO, loadFacadeTextures } from './art/facade.js';
import { createFacadeNav } from './ui/facade-nav.js';
import { createPages } from './ui/pages.js';
import { initBooking } from './ui/booking.js';
import { initHand } from './ui/hand.js';
import { initNawi } from './ui/nawi.js';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

const html = document.documentElement;
const params = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || params.has('static');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const mobile = coarse || Math.min(innerWidth, innerHeight) < 700;
if (reduced) html.classList.add('rm');
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

const $ = (s) => document.querySelector(s);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const BOOT = performance.now();

// Fuentes y estilos no críticos, sin bloquear la primera pantalla
const stylesReady = import('./styles.js').then(() => html.classList.add('styled'));

// Largo de la apertura (en alturas de pantalla)
const INTRO_LEN = reduced ? 2.8 : mobile ? 7.6 : 8.8;
html.style.setProperty('--intro-len', String(INTRO_LEN * 100));

// ——— Scroll suave (solo ratón/trackpad; en el teléfono, el scroll nativo) ———
let lenis = null;
if (!reduced && finePointer) {
  lenis = new Lenis({ lerp: 0.075, wheelMultiplier: 0.9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
}
gsap.ticker.lagSmoothing(0);

// ——— Estado de la apertura (todo sale del progreso del scroll: rápido o hacia atrás, igual) ———
const S = { splash: 1, brush: 0, cam: 0, dolly: 0, pull: 0, paper: 0, sign: 0, draw: 0, ui: 0 };
const splash = $('#splash');
const hint = $('#hint');
const skip = $('#skip');
const canvas = $('#paint');
const stage = $('#stage');

const U = 16; // la línea de tiempo dura 16 unidades
const T = {
  splashOut: [0, 0.7],
  arch: [0.62, 5.6],
  cam: [5.1, 6.7],
  text: [6.1, 9.3],
  pull: [9.5, 12.0], // la cámara se aleja: el logo se vuelve el letrero del edificio
  paper: [10.2, 11.7], // la pared vino se vuelve papel crema, como tinta que se expande
  sign: [11.5, 12.1], // el logo pintado cede al letrero del dibujo
  draw: [11.7, 15.2], // la fachada se dibuja desde la puerta hacia afuera; al final crecen los cactus
  ui: [14.9, 16], // "Te esperamos", "Cuauhtémoc, Chihuahua" y las cuatro etiquetas
};

let introTL = null;
if (!reduced) {
  introTL = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '#intro',
      start: 'top top',
      end: 'bottom bottom',
      scrub: lenis ? 0.6 : 0.9,
      invalidateOnRefresh: true,
    },
  });
  const span = (k) => T[k][1] - T[k][0];
  introTL.set({}, {}, U);
  introTL.to(S, { splash: 0, duration: span('splashOut'), ease: 'power2.in' }, T.splashOut[0]);
  introTL.to(S, { brush: PAINT_SPLIT.arch[1], dolly: 1, duration: span('arch'), ease: 'sine.inOut' }, T.arch[0]);
  introTL.to(S, { cam: 1, duration: span('cam'), ease: 'power3.inOut' }, T.cam[0]);
  introTL.to(S, { brush: 1, duration: span('text'), ease: 'sine.inOut' }, T.text[0]);
  introTL.to(S, { pull: 1, duration: span('pull'), ease: 'power2.inOut' }, T.pull[0]);
  introTL.to(S, { paper: 1, duration: span('paper'), ease: 'sine.inOut' }, T.paper[0]);
  introTL.to(S, { sign: 1, duration: span('sign'), ease: 'sine.inOut' }, T.sign[0]);
  introTL.to(S, { draw: 1, duration: span('draw'), ease: 'none' }, T.draw[0]);
  introTL.to(S, { ui: 1, duration: span('ui'), ease: 'power1.out' }, T.ui[0]);
}

const applySplash = () => {
  const k = S.splash;
  splash.style.opacity = k.toFixed(3);
  splash.style.transform = k < 1 ? `scale(${(0.94 + 0.06 * k).toFixed(4)})` : '';
  splash.style.visibility = k <= 0.001 ? 'hidden' : '';
};

// La pista "Desliza" se va con el primer gesto
let hintGone = false;
const hideHint = () => {
  if (hintGone) return;
  hintGone = true;
  gsap.to(hint, { opacity: 0, duration: 0.6, ease: 'power2.out' });
};
ScrollTrigger.create({ start: 8, onEnter: hideHint });

// ——— Cámara: del arco de cerca al logo completo, y del logo a la fachada entera ———
const view = { w: innerWidth, h: innerHeight };
const frame = (f, fw, fh, cy) => ({
  scale: Math.min((fw * view.w) / f.w, (fh * view.h) / f.h),
  fx: f.cx,
  fy: f.cy,
  cx: view.w / 2,
  cy: view.h * cy,
});
const FR = FACADE_IN_LOGO;
const FACADE_FRAME = { cx: FR.x + FR.w / 2, cy: FR.y + FR.h / 2, w: FR.w, h: FR.h };
let close;
let full;
let fac;
let anchorEnd; // dónde queda en pantalla el centro del logo cuando la fachada está entera
const layout = () => {
  view.w = innerWidth;
  view.h = innerHeight;
  const narrow = view.w < 600;
  close = frame(FRAMES.arch, narrow ? 0.66 : 0.5, 0.56, 0.475);
  full = frame(FRAMES.full, narrow ? 0.84 : 0.6, 0.66, 0.5);
  fac = frame(FACADE_FRAME, narrow ? 0.96 : 0.66, narrow ? 0.56 : 0.6, narrow ? 0.5 : 0.515);
  anchorEnd = { x: fac.cx + (full.fx - fac.fx) * fac.scale, y: fac.cy + (full.fy - fac.fy) * fac.scale };
  nav.place({
    x: fac.cx + (FR.x - fac.fx) * fac.scale,
    y: fac.cy + (FR.y - fac.fy) * fac.scale,
    w: FR.w * fac.scale,
    h: FR.h * fac.scale,
  });
};

const camera = () => {
  const c = S.cam;
  let scale = Math.exp(lerp(Math.log(close.scale * (1 + 0.035 * S.dolly)), Math.log(full.scale), c));
  const cam = { scale, fx: lerp(close.fx, full.fx, c), fy: lerp(close.fy, full.fy, c), cx: lerp(close.cx, full.cx, c), cy: lerp(close.cy, full.cy, c) };
  const k = S.pull;
  if (k > 0) {
    // el centro del logo viaja en línea recta en pantalla mientras la escala baja (en logaritmo)
    cam.scale = Math.exp(lerp(Math.log(scale), Math.log(fac.scale), k));
    cam.fx = full.fx;
    cam.fy = full.fy;
    cam.cx = lerp(full.cx, anchorEnd.x, k);
    cam.cy = lerp(full.cy, anchorEnd.y, k);
  }
  return cam;
};

// ——— Las páginas y la fachada-menú ———
const nawi = initNawi({ reduced });
initBooking();
initHand(document.querySelector('.carta'));
const pages = createPages({
  reduced,
  lenis,
  ready: stylesReady,
  onShowIntro: () => showIntro(),
  onHideIntro: () => hideIntro(),
  onShow: (id) => id === 'historia' && nawi.refresh(),
});
const nav = createFacadeNav({
  root: $('#facade'),
  reduced,
  isReady: () => S.ui > 0.6,
  go: (id, from) => pages.open(id, { from }),
});
pages.setNav(nav);
layout();

// ——— Motor de pintura (WebGL), justo después de la primera pantalla ———
let paint = null;
let facadeGL = false; // la fachada la dibuja el shader (si no, el SVG aparece con un fundido)
const fadeIn = { v: 0 };

const startPaint = async () => {
  await stylesReady;
  await Promise.race([document.fonts.load(`600 100px "Cormorant Garamond"`, 'CASANAWI'), wait(2500)]);
  // la entrada del monograma dura ~2 s: el cálculo del pincel espera a que termine
  const since = performance.now() - BOOT;
  if (!reduced && since < 2100) await wait(2100 - since);
  const { buildFields } = await import('./paint/field.js');
  const { createPaint } = await import('./paint/paint.js');
  const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 2 : 1.75);
  // resolución de las texturas: la mayor a la que se verá cada capa
  const maxClose = Math.max(close.scale * 1.04, full.scale);
  const fields = buildFields({ archK: Math.min(3.4, maxClose * dpr), textK: Math.min(3, full.scale * dpr * 1.05) });
  if (import.meta.env.DEV) console.info('[Näwi] pincel listo en', fields.ms, 'ms');
  paint = createPaint(canvas, { fields, mobile, wine: [0x5a / 255, 0x0b / 255, 0x12 / 255], adaptive: !params.has('hq') });
  if (reduced) paint.dryAll(1);
  canvas.classList.add('is-on');
  gsap.to(fadeIn, { v: 1, duration: reduced ? 0 : 1.4, ease: 'sine.inOut' });
  // la fachada para el shader, mientras se pinta el logo (tamaño: el que tendrá en pantalla)
  if (!reduced) {
    const need = FR.w * fac.scale * dpr;
    loadFacadeTextures(need > 1150 ? 2048 : 1024)
      .then((f) => (facadeGL = paint.setFacade(f)))
      .catch((e) => console.warn('[Näwi] fachada sin shader:', e));
  }
};

const noWebGL = (err) => {
  console.warn('[Näwi] sin WebGL, versión estática:', err);
  html.classList.add('no-webgl');
  import('./art/fallback.js').then((m) => m.mountFallback(stage, () => S));
};

if (!pages.startsOnPage) startPaint().catch(noWebGL);

// ——— Saltar intro (y quien vuelve: el botón aparece antes) ———
const SEEN = 'casanawi:visto';
try {
  if (localStorage.getItem(SEEN)) skip.classList.add('is-back');
} catch {}
const introEnd = () => {
  const st = introTL?.scrollTrigger;
  return st ? st.end : document.documentElement.scrollHeight - innerHeight;
};
const jumpToEnd = () => {
  const end = introEnd();
  // Lenis guarda el largo de la página: al volver de una página (más corta) hay que medirlo de nuevo
  lenis?.resize();
  if (lenis) lenis.scrollTo(end, { immediate: true, force: true });
  else window.scrollTo(0, end);
  ScrollTrigger.update();
  introTL?.scrollTrigger?.getTween()?.progress(1);
  introTL?.progress(1);
  paint?.dryAll(1);
};
skip.addEventListener('click', () => {
  hideHint();
  gsap.to(html, {
    opacity: 0.001,
    duration: 0.3,
    ease: 'power2.in',
    onComplete: () => {
      if (!paint && !pages.startsOnPage) startPaint().catch(noWebGL);
      jumpToEnd();
      gsap.to(html, { opacity: 1, duration: 0.6, ease: 'power2.out', delay: 0.05 });
    },
  });
});
ScrollTrigger.create({
  trigger: '#intro',
  // poco antes del final (el final exacto a veces no se alcanza): la fachada ya está dibujada
  start: 'bottom 112%',
  onEnter: () => {
    html.classList.add('intro-done');
    try {
      localStorage.setItem(SEEN, '1');
    } catch {}
  },
  onLeaveBack: () => html.classList.remove('intro-done'),
});

// Volver de una página a la fachada: la apertura ya terminada, sin volver a pintar
const showIntro = () => {
  stage.style.visibility = '';
  if (paint) paint.state.visible = true;
  if (!paint) startPaint().catch(noWebGL);
  introTL?.scrollTrigger?.enable(false, false);
  ScrollTrigger.refresh();
  if (reduced) setReducedStep(2);
  jumpToEnd();
  html.classList.add('intro-done');
};
const hideIntro = () => {
  introTL?.scrollTrigger?.disable(false, false);
  stage.style.visibility = 'hidden';
  if (paint) paint.state.visible = false;
};

// ——— Versión sin movimiento: pantalla de inicio → logo pintado y seco → fachada ya dibujada ———
const setReducedStep = (n) => {
  S.splash = n === 0 ? 1 : 0;
  S.brush = 1;
  S.cam = 1;
  S.pull = n === 2 ? 1 : 0;
  S.paper = S.sign = S.draw = S.ui = n === 2 ? 1 : 0;
  html.classList.toggle('intro-done', n === 2);
  applySplash();
};
if (reduced) {
  setReducedStep(0);
  ScrollTrigger.create({
    trigger: '#intro',
    start: 'top+=40 top',
    onEnter: () => setReducedStep(1),
    onLeaveBack: () => setReducedStep(0),
  });
  ScrollTrigger.create({
    trigger: '#intro',
    start: () => `top+=${Math.round(innerHeight * 1.1)} top`,
    onEnter: () => setReducedStep(2),
    onLeaveBack: () => setReducedStep(1),
  });
}

// ——— Cursor (solo ratón): un pequeño círculo dorado que crece sobre lo que se puede tocar ———
if (finePointer && !reduced) {
  stylesReady.then(() => import('./ui/cursor.js')).then((m) => m.initCursor());
}

// ——— Bucle ———
const paperBg = $('#paper-bg');
gsap.ticker.add((time) => {
  applySplash();
  // la fachada en SVG toma el relevo del shader en cuanto está entera (es la misma imagen): se funde
  // encima en el último tramo y el shader deja solo la tinta que falta, así no hay salto de nitidez
  const over = clamp01((S.draw - 0.965) / 0.033);
  const drawn = over >= 1;
  const glFacade = facadeGL && paint && !paint.lost;
  nav.update({ art: reduced ? (S.draw > 0.5 ? 1 : 0) : glFacade ? over * over * (3 - 2 * over) : clamp01((S.draw - 0.05) / 0.5), ui: S.ui, on: S.draw > 0.001 });
  html.classList.toggle('on-facade', S.ui > 0.6);
  html.classList.toggle('on-paper', S.paper > 0.5);
  if (!paint) {
    // sin WebGL: el papel llega como un fundido
    paperBg.style.opacity = S.paper.toFixed(3);
    return;
  }
  paperBg.style.opacity = paint.lost ? S.paper.toFixed(3) : '0';
  const cam = camera();
  const st = paint.state;
  st.brush = S.brush;
  st.scale = cam.scale;
  st.focusX = cam.fx;
  st.focusY = cam.fy;
  st.centerX = cam.cx;
  st.centerY = cam.cy;
  st.paper = S.paper;
  st.signMix = S.sign;
  st.draw = S.draw;
  st.facadeOn = drawn ? 0 : 1;
  st.svgOver = over * over * (3 - 2 * over);
  // sin movimiento: el logo ya pintado solo aparece cuando se va la pantalla de inicio
  st.fade = reduced ? fadeIn.v * (S.splash < 0.5 ? 1 : 0) : fadeIn.v;
  paint.frame(time);
});

let resizeT = 0;
const onResize = () => {
  clearTimeout(resizeT);
  resizeT = setTimeout(() => {
    // solo cambios reales (girar el teléfono), no la barra de Safari que aparece y desaparece
    if (Math.abs(innerWidth - view.w) < 2 && Math.abs(innerHeight - view.h) < 140) return paint?.resize();
    layout();
    paint?.resize();
    ScrollTrigger.refresh();
  }, 150);
};
addEventListener('resize', onResize);
addEventListener('orientationchange', onResize);
document.addEventListener('visibilitychange', () => paint && (paint.state.visible = !document.hidden && !html.classList.contains('on-page')));

pages.start();

if (import.meta.env.DEV) window.__nawi = { S, get paint() { return paint; }, ScrollTrigger, introTL, nav, pages };
