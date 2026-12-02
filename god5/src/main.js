import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { env } from './env.js';
import { apply as applyLanguage, bindLanguageButtons } from './i18n/index.js';
import { initCursor, initMagnetic, initPointerTracking } from './ui/cursor.js';
import { initGrain } from './ui/grain.js';
import { initLiquid } from './ui/liquid.js';
import { initSound } from './ui/sound.js';
import { runPreloader } from './ui/preloader.js';
import { createTorch } from './ui/torch.js';
import { initDreamInput } from './ui/dreamInput.js';
import { initDreamReturn } from './ui/dreamReturn.js';
import { initContact } from './ui/contact.js';
import { initStory } from './story.js';
import { dreamState } from './state.js';
import HandWorker from './gl/hands/handWorker.js?worker&inline';

import stillApart from './assets/fallback/hands-apart.jpg';
import stillJoined from './assets/fallback/hands-joined.jpg';
import stillLight from './assets/fallback/hands-light.jpg';
import handBinUrl from './assets/hand/hand.bin?url';
import handAlbedoUrl from './assets/hand/hand-albedo.jpg';
import handNormalUrl from './assets/hand/hand-normal.jpg';
import handMeta from './assets/hand/hand.json';
import { CONFIG } from './config.js';

gsap.registerPlugin(ScrollTrigger);
const html = document.documentElement;
const TEST = new URLSearchParams(location.search);
const clock0 = performance.now();
const now = () => (performance.now() - clock0) / 1000;

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

/** Sculture delle mani, costruite nel worker (o qui, se i worker non sono disponibili).
 *  Piano B a cascata: scultura -> polvere (se lo shader non va) -> immagini statiche (se la costruzione fallisce). */
async function loadHands(stage) {
  const q = env.quality;
  const t0 = performance.now();
  // mano grande: il modello reale (se attivo e caricabile), altrimenti quella procedurale
  let real = null;
  if (CONFIG.realHand && !TEST.has('procedural')) {
    try {
      const { loadRealHand } = await import('./gl/hands/HandReal.js');
      real = await loadRealHand({ binUrl: handBinUrl, albedoUrl: handAlbedoUrl, normalUrl: handNormalUrl, meta: handMeta });
      document.getElementById('hand-credit')?.removeAttribute('hidden');
    } catch (err) {
      console.warn('[GOD5] modello della mano non disponibile, uso la mano procedurale:', err);
    }
  }
  const jobs = [
    ...(real ? [] : [{ id: 'big', side: 1, cell: q.cell, dust: q.dust, seed: 3 }]),
    { id: 'small', side: -1, child: true, cell: q.cell * 1.35, dust: Math.round(q.dust * 0.6), seed: 5 },
  ];
  return new Promise((resolve) => {
    let settled = false;
    let worker = null;
    const finish = () => {
      settled = true;
      clearTimeout(timer);
      worker?.terminate();
      resolve();
    };
    const fail = (why) => {
      if (settled) return;
      console.warn('[GOD5] mani 3D non disponibili, uso le immagini statiche:', why);
      env.stills = true;
      html.classList.add('no-hands');
      setupStills();
      finish();
    };
    const done = (result) => {
      if (settled) return;
      try {
        const t1 = performance.now();
        stage.setHands(result, real);
        const ok = stage.checkHands() && !TEST.has('dust');
        if (!ok) {
          console.warn('[GOD5] scultura non disegnabile su questo dispositivo: mani di polvere.');
          stage.hands.setDustOnly(true);
        }
        if (env.debug) console.info(`[GOD5] mani: costruzione ${Math.round(t1 - t0)} ms, verifica ${Math.round(performance.now() - t1)} ms, scultura ${ok ? 'ok' : 'no'}`);
        finish();
      } catch (err) {
        fail(err);
      }
    };
    const local = async () => {
      try {
        const { buildHands } = await import('./gl/hands/handWorker.js');
        done(buildHands(jobs));
      } catch (err) {
        fail(err);
      }
    };
    const timer = setTimeout(() => fail('tempo scaduto'), 25000);
    if (TEST.has('nohands')) return fail('prova');
    try {
      worker = new HandWorker();
      worker.onmessage = (e) => done(e.data.result);
      worker.onerror = (e) => {
        e.preventDefault?.();
        worker.terminate();
        worker = null;
        local();
      };
      worker.postMessage({ jobs });
    } catch {
      local();
    }
  });
}

function setupStills() {
  const box = document.getElementById('stills');
  const tasks = [];
  [
    ['apart', stillApart],
    ['joined', stillJoined],
    ['light', stillLight],
  ].forEach(([name, src]) => {
    const img = new Image();
    img.className = 'stills__img';
    img.alt = '';
    img.decoding = 'async';
    img.dataset.still = name;
    img.src = src;
    box.appendChild(img);
    tasks.push(img.decode().catch(() => {}));
  });
  if (env.reducedMotion) box.querySelector('[data-still="joined"]').classList.add('is-on');
  return tasks;
}

/** Restituisce al cielo un sogno scritto prima di ricaricare la pagina. */
function restoreDream(stage) {
  if (!stage || !dreamState.text) return;
  const n = stage.dream.count;
  const starts = new Float32Array(n * 2);
  const delays = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    starts[i * 2] = Math.random() * innerWidth;
    starts[i * 2 + 1] = Math.random() * innerHeight * 0.5;
  }
  stage.dream.launch({ starts, delays, text: dreamState.text, aspect: innerWidth / innerHeight, time: now() - 30 });
}

function bindAnchors(lenis) {
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href').slice(1);
    const target = id ? document.getElementById(id) : null;
    if (!target) return;
    e.preventDefault();
    const focusTarget = () => {
      const f = target.querySelector('h1, h2, textarea') || target;
      if (!f.hasAttribute('tabindex') && !/TEXTAREA|INPUT/.test(f.tagName)) f.setAttribute('tabindex', '-1');
      f.focus({ preventScroll: true });
    };
    if (lenis) {
      // l'inizio di un capitolo fermo (pinned) è l'inizio del suo spazio di scroll
      const y = id === 'c1' ? 0 : target.parentElement.classList.contains('pin-spacer') ? target.parentElement.offsetTop : target.offsetTop;
      lenis.scrollTo(y, { duration: Math.min(3.2, 1.2 + Math.abs(window.scrollY - y) / 4000), onComplete: focusTarget });
    } else {
      target.scrollIntoView();
      focusTarget();
    }
  });
}

async function boot() {
  html.classList.toggle('reduced', env.reducedMotion);
  html.classList.add(env.gl ? 'has-gl' : 'no-gl');
  if (env.touch) html.classList.add('is-touch');

  applyLanguage();
  bindLanguageButtons();
  initPointerTracking();
  initGrain();
  initSound();
  initContact();
  if (!env.touch && !env.reducedMotion) {
    initCursor();
    initMagnetic();
    initLiquid();
  }

  const tasks = [document.fonts ? document.fonts.ready : Promise.resolve()];
  let stage = null;
  let ink = null;
  if (env.gl) {
    try {
      const { Stage } = await import('./gl/Stage.js');
      const { Ink } = await import('./gl/Ink.js');
      stage = new Stage(document.getElementById('gl'), env.quality);
      ink = new Ink(document.getElementById('ink'), env.quality);
      tasks.push(loadHands(stage));
    } catch (err) {
      console.warn('[GOD5] WebGL non disponibile, uso le immagini statiche.', err);
      stage = null;
      ink = null;
      env.gl = false;
      html.classList.replace('has-gl', 'no-gl');
    }
  }
  if (!stage) tasks.push(...setupStills());

  const dreamInput = initDreamInput({ stage, reduced: env.reducedMotion, getTime: now });
  const dreamReturn = initDreamReturn({ stage });
  restoreDream(stage);
  dreamReturn.computeTargets();

  let lenis = null;
  if (!env.reducedMotion) {
    lenis = new Lenis({ duration: 1.25, smoothWheel: true, wheelMultiplier: 0.9, touchMultiplier: 1.4 });
    lenis.stop();
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  bindAnchors(lenis);

  const torch = env.reducedMotion ? null : createTorch({ touch: env.touch });
  const story = initStory({ env, stage, ink, torch, dreamInput, dreamReturn });

  let last = now();
  const loop = () => {
    const t = now();
    const dt = Math.min(0.1, t - last);
    last = t;
    story.frame(t, dt);
  };
  gsap.ticker.add(loop);

  const onResize = () => {
    stage?.resize();
    ink?.resize();
  };
  let rt = 0;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(onResize, 120);
  });

  if (env.debug) window.__god5 = { lenis, stage, story, ScrollTrigger, env, dreamState };

  await runPreloader({ tasks, reduced: env.reducedMotion });
  html.classList.remove('is-loading');
  lenis?.start();
  ScrollTrigger.refresh();

  // la luce si accende
  if (torch) {
    gsap.to(torch, { on: 1, duration: 2.4, ease: 'power2.inOut' });
    gsap.from('.c1 .kicker, .c1__hint, .c1 .scroll-cue', { opacity: 0, y: 12, duration: 1.4, stagger: 0.15, delay: 0.6, ease: 'power3.out' });
  }
  document.body.dataset.ready = '1';
}

boot();
