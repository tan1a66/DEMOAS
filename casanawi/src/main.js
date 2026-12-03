// Casa Näwi — apertura: la pantalla de inicio de la marca, y el logo de arco pintado a mano
// sobre la pared de yeso vino, trazo a trazo, guiado por el scroll.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { FRAMES, PAINT_SPLIT } from './art/logo.js';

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
const stylesReady = import('./styles.js');

// Largo de la apertura (en alturas de pantalla)
const INTRO_LEN = reduced ? 1.6 : mobile ? 4.6 : 5.4;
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
const S = { splash: 1, brush: 0, cam: 0, dolly: 0 };
const splash = $('#splash');
const hint = $('#hint');
const skip = $('#skip');
const canvas = $('#paint');

const U = 10; // la línea de tiempo dura 10 unidades
const T = {
  splashOut: [0, 0.7],
  arch: [0.62, 5.6],
  cam: [5.1, 6.7],
  text: [6.1, 9.3],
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
  introTL.set({}, {}, U);
  introTL.to(S, { splash: 0, duration: T.splashOut[1] - T.splashOut[0], ease: 'power2.in' }, T.splashOut[0]);
  introTL.to(S, { brush: PAINT_SPLIT.arch[1], dolly: 1, duration: T.arch[1] - T.arch[0], ease: 'sine.inOut' }, T.arch[0]);
  introTL.to(S, { cam: 1, duration: T.cam[1] - T.cam[0], ease: 'power3.inOut' }, T.cam[0]);
  introTL.to(S, { brush: 1, duration: T.text[1] - T.text[0], ease: 'sine.inOut' }, T.text[0]);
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

// ——— Cámara: del arco de cerca al logo completo ———
const view = { w: innerWidth, h: innerHeight };
const frame = (f, fw, fh, cy) => ({
  scale: Math.min((fw * view.w) / f.w, (fh * view.h) / f.h),
  fx: f.cx,
  fy: f.cy,
  cx: view.w / 2,
  cy: view.h * cy,
});
let close;
let full;
const layout = () => {
  view.w = innerWidth;
  view.h = innerHeight;
  close = frame(FRAMES.arch, view.w < 600 ? 0.66 : 0.5, 0.56, 0.475);
  full = frame(FRAMES.full, view.w < 600 ? 0.84 : 0.6, 0.66, 0.5);
};
layout();

const camera = () => {
  const c = S.cam;
  const scale = Math.exp(lerp(Math.log(close.scale * (1 + 0.035 * S.dolly)), Math.log(full.scale), c));
  return { scale, fx: lerp(close.fx, full.fx, c), fy: lerp(close.fy, full.fy, c), cx: lerp(close.cx, full.cx, c), cy: lerp(close.cy, full.cy, c) };
};

// ——— Motor de pintura (WebGL), justo después de la primera pantalla ———
let paint = null;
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
  if (reduced) {
    S.splash = 1;
    paint.dryAll(1);
  }
  canvas.classList.add('is-on');
  gsap.to(fadeIn, { v: 1, duration: reduced ? 0 : 1.4, ease: 'sine.inOut' });
};

const noWebGL = (err) => {
  console.warn('[Näwi] sin WebGL, versión estática:', err);
  html.classList.add('no-webgl');
  import('./art/fallback.js').then((m) => m.mountFallback($('#stage'), () => S));
};

startPaint().catch(noWebGL);

// ——— Saltar intro (y quien vuelve: el botón aparece antes) ———
const SEEN = 'casanawi:visto';
try {
  if (localStorage.getItem(SEEN)) skip.classList.add('is-back');
} catch {}
const introEnd = () => {
  const st = introTL?.scrollTrigger;
  return st ? st.end : 0;
};
skip.addEventListener('click', () => {
  hideHint();
  const end = introEnd();
  gsap.to(html, {
    opacity: 0.001,
    duration: 0.3,
    ease: 'power2.in',
    onComplete: () => {
      if (lenis) lenis.scrollTo(end, { immediate: true, force: true });
      else window.scrollTo(0, end);
      ScrollTrigger.update();
      introTL?.scrollTrigger?.getTween()?.progress(1);
      introTL?.progress(1);
      paint?.dryAll(1);
      gsap.to(html, { opacity: 1, duration: 0.6, ease: 'power2.out', delay: 0.05 });
    },
  });
});
ScrollTrigger.create({
  trigger: '#intro',
  // poco antes del final (el final exacto a veces no se alcanza): el logo ya está terminado
  start: 'bottom 112%',
  onEnter: () => {
    skip.style.opacity = '0';
    skip.style.pointerEvents = 'none';
    try {
      localStorage.setItem(SEEN, '1');
    } catch {}
  },
  onLeaveBack: () => {
    skip.style.opacity = '';
    skip.style.pointerEvents = '';
  },
});

// ——— Versión sin movimiento: la pantalla de inicio y, al bajar, el logo ya pintado y seco ———
if (reduced) {
  S.brush = 1;
  S.cam = 1;
  ScrollTrigger.create({
    trigger: '#intro',
    start: 'top+=40 top',
    onEnter: () => ((S.splash = 0), applySplash()),
    onLeaveBack: () => ((S.splash = 1), applySplash()),
  });
}

// ——— Cursor (solo ratón): un pequeño círculo dorado que crece sobre lo que se puede tocar ———
if (finePointer && !reduced) {
  stylesReady.then(() => import('./ui/cursor.js')).then((m) => m.initCursor());
}

// ——— Bucle ———
gsap.ticker.add((time) => {
  applySplash();
  if (!paint) return;
  const cam = camera();
  const st = paint.state;
  st.brush = S.brush;
  st.scale = cam.scale;
  st.focusX = cam.fx;
  st.focusY = cam.fy;
  st.centerX = cam.cx;
  st.centerY = cam.cy;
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
document.addEventListener('visibilitychange', () => paint && (paint.state.visible = !document.hidden));

if (import.meta.env.DEV) window.__nawi = { S, get paint() { return paint; }, ScrollTrigger, introTL };
