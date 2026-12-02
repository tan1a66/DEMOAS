// Regia dello scroll: il racconto a capitoli.
// Ogni tratto di scroll (capitolo fermo, transizione d'inchiostro, percorso orizzontale…)
// ha un avanzamento 0..1; la loro somma è il "tempo del racconto" s (0..10),
// da cui derivano, fotogramma per fotogramma, tutti i parametri della scena.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { splitWords } from './ui/splitText.js';
import { i18n } from './i18n/index.js';
import { chime, whoosh } from './ui/sound.js';
import { dreamState } from './state.js';

// interpolazione tra chiavi, morbida (smoothstep) in ogni tratto
function kf(s, keys) {
  if (s <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [s1, v1] = keys[i];
    if (s <= s1) {
      const [s0, v0] = keys[i - 1];
      const t = (s - s0) / (s1 - s0 || 1);
      return v0 + (v1 - v0) * t * t * (3 - 2 * t);
    }
  }
  return keys[keys.length - 1][1];
}

const K = {
  torchMix: [[0, 1], [0.62, 1], [1.05, 0]],
  dawn: [[0.32, 0], [0.88, 1]],
  invert: [[7.45, 0], [7.52, 1]],
  alphaBig: [[0, 0.85], [1.2, 0.6], [2, 0.32], [3.0, 0.38], [3.75, 1], [5.2, 1], [6.0, 0.24], [7.0, 0.3], [7.5, 1], [8.6, 0.85], [9.15, 0]],
  scatterBig: [[0, 0], [0.9, 0], [1.7, 0.42], [2.9, 0.46], [3.8, 0.03], [4.3, 0], [5.4, 0], [6.1, 0.12], [6.9, 0.14], [7.55, 0]],
  alphaSmall: [[3.95, 0], [4.2, 1], [5.4, 1], [6.0, 0.24], [7.0, 0.3], [7.5, 1], [8.6, 0.85], [9.15, 0]],
  scatterSmall: [[3.95, 0.35], [4.2, 0], [5.4, 0], [6.1, 0.12], [6.9, 0.14], [7.55, 0]],
  approach: [[4.0, 0], [4.25, 0.18], [4.5, 0.45], [4.75, 0.76], [5.0, 1]],
  close: [[5.0, 0], [6.6, 0.12], [7.5, 0.75], [8.3, 1]],
  x: [[0, 1.0], [0.9, 0.95], [1.4, 0], [3.4, 0.95], [5.05, 0.95], [5.7, 0], [7.3, 0], [7.75, 1.7], [9.2, 1.7]],
  y: [[0, -0.15], [1.5, 0.15], [3.4, 0.05], [5.5, 0.05], [6.5, -0.1], [7.3, -0.1], [7.75, -0.3], [9.6, -0.1]],
  camDist: [[0, 4.6], [1.4, 6.6], [3.5, 6.1], [5.2, 5.7], [6.2, 8.4], [7.0, 8.6], [7.6, 6.2], [9.6, 7]],
  yaw: [[0, -0.32], [1.5, 0.18], [3.6, -0.3], [5.0, 0.06], [6, 0], [7.5, -0.12], [9.6, 0.12]],
  pitch: [[0, 0.06], [3.6, -0.05], [5.0, 0.02], [9.6, 0.04]],
  starsAlpha: [[0.6, 0], [1.6, 0.85], [5.4, 0.65], [6.8, 0.6], [7.42, 0]],
  dreamAlpha: [[0, 1], [6.9, 1], [7.45, 0]],
  recompose: [[6.0, 0], [6.62, 1]],
  dreamDom: [[6.55, 0], [6.75, 1]],
};

const INK = [
  { ink: [0.018, 0.018, 0.018], rim: [0.62, 0.62, 0.62], a: [0.18, 0.82], b: [0.82, 0.12], seed: 1.3 },
  { ink: [0.018, 0.018, 0.018], rim: [0.6, 0.6, 0.6], a: [0.88, 0.2], b: [0.15, 0.9], seed: 4.1 },
  { ink: [0.018, 0.018, 0.018], rim: [0.6, 0.6, 0.6], a: [0.5, -0.15], b: [0.5, 1.15], seed: 7.7 },
  { ink: [0.95, 0.95, 0.95], rim: [0.28, 0.28, 0.28], a: [0.62, 0.5], b: [0.4, 0.45], seed: 2.9 },
];

export function initStory({ env, stage, ink, torch, dreamInput, dreamReturn }) {
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  const motion = !env.reducedMotion;
  const html = document.documentElement;
  const segs = [];
  const seg = (vars) => {
    const st = ScrollTrigger.create(vars);
    segs.push(st);
    return st;
  };

  // ---------------- struttura dello scroll ----------------
  const track = document.getElementById('c3-track');
  const panels = [...track.children];
  let trackTween = null;

  if (motion) {
    seg({ trigger: '#c1', start: 'top top', end: '+=120%', pin: true, anticipatePin: 1 });
    seg({ trigger: '#c2', start: 'top bottom', end: 'top top' });
    seg({ trigger: '#c2', start: 'top top', end: '+=110%', pin: true, anticipatePin: 1 });
    seg({ trigger: '#c3', start: 'top bottom', end: 'top top' });
    trackTween = gsap.to(track, {
      x: () => -(track.scrollWidth - window.innerWidth),
      ease: 'none',
      scrollTrigger: {
        trigger: '#c3',
        start: 'top top',
        end: () => '+=' + (track.scrollWidth - window.innerWidth),
        pin: true,
        scrub: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
      },
    });
    segs.push(trackTween.scrollTrigger);
    seg({ trigger: '#c4', start: 'top bottom', end: 'top top' });
    seg({ trigger: '#c4', start: 'top top', end: '+=140%', pin: true, anticipatePin: 1 });
    seg({ trigger: '#c5', start: 'top bottom', end: 'top top' });
    seg({ trigger: '#c5', start: 'top top', end: 'bottom bottom' });
    seg({ trigger: '#footer', start: 'top bottom', end: 'bottom bottom' });
  }

  // ---------------- testi rivelati parola per parola ----------------
  let textCtx = null;
  const buildText = () => {
    textCtx?.revert();
    textCtx = gsap.context(() => {
      document.querySelectorAll('[data-split]').forEach((el) => {
        const words = splitWords(el);
        if (!motion) return;
        const inTrack = el.closest('.c3__track');
        const panel = el.closest('.panel');
        const isStep = panel?.classList.contains('panel--step');
        gsap.set(words, { yPercent: 115 });
        const anim = gsap.to(words, { yPercent: 0, duration: 1.15, ease: 'expo.out', stagger: 0.07, paused: true });
        if (inTrack && isStep) {
          ScrollTrigger.create({
            trigger: panel,
            containerAnimation: trackTween,
            start: 'left 62%',
            onEnter: () => anim.play(),
            onLeaveBack: () => anim.reverse(),
          });
        } else {
          const section = el.closest('.chapter');
          ScrollTrigger.create({
            trigger: section,
            start: section.id === 'c5' ? 'top 35%' : 'top 30%',
            onEnter: () => anim.play(),
            onLeaveBack: () => anim.reverse(),
          });
        }
      });

      if (!motion) return;
      // corpo delle tappe e numeri giganti (parallasse dentro il binario orizzontale)
      panels.forEach((panel) => {
        if (!panel.classList.contains('panel--step')) return;
        const num = panel.querySelector('.step__num');
        const bits = panel.querySelectorAll('.step__label, .step__text, .step__detail');
        gsap.fromTo(
          num,
          { xPercent: 28 },
          {
            xPercent: -18,
            ease: 'none',
            scrollTrigger: { trigger: panel, containerAnimation: trackTween, start: 'left right', end: 'right left', scrub: true },
          },
        );
        gsap.set(bits, { opacity: 0, y: 24 });
        ScrollTrigger.create({
          trigger: panel,
          containerAnimation: trackTween,
          start: 'left 55%',
          onEnter: () => gsap.to(bits, { opacity: 1, y: 0, duration: 1, stagger: 0.08, ease: 'power3.out', overwrite: true }),
          onLeaveBack: () => gsap.to(bits, { opacity: 0, y: 24, duration: 0.5, overwrite: true }),
        });
      });
      // capitoli: elementi secondari che arrivano con calma
      [
        ['#c2', '.c2__stage .kicker, .dream__meta, .dream__privacy'],
        ['#c3', '.panel--intro .kicker, .c3__intro, .scroll-cue--h'],
        ['#c4', '.c4__stage .kicker, .c4__label, .c4__after, .c4__back'],
        ['#c5', '.c5__inner .kicker, .c5__lead, .contact .field, .contact__foot, .c5__direct'],
      ].forEach(([sec, sel]) => {
        const els = document.querySelectorAll(sel);
        gsap.set(els, { opacity: 0, y: 18 });
        ScrollTrigger.create({
          trigger: sec,
          start: sec === '#c5' ? 'top 30%' : 'top 25%',
          onEnter: () => gsap.to(els, { opacity: 1, y: 0, duration: 1.1, stagger: 0.07, delay: 0.25, ease: 'power3.out', overwrite: true }),
          onLeaveBack: () => gsap.to(els, { opacity: 0, y: 18, duration: 0.4, overwrite: true }),
        });
      });
    });
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
  };
  buildText();
  i18n.onChange(() => requestAnimationFrame(buildText));

  // ---------------- indicatori: capitolo, avanzamento ----------------
  const chapterNum = document.getElementById('chapter-num');
  const chapterLabel = document.getElementById('chapter-label');
  const railFill = document.getElementById('rail-fill');
  const c3Fill = document.getElementById('c3-fill');
  const ticks = [...document.querySelectorAll('.c3__tick')];
  const c4Dream = document.getElementById('c4-dream');
  const c1 = document.getElementById('c1');
  let chapter = -1;
  const setChapter = (i, animate = true) => {
    if (i === chapter) return;
    const first = chapter < 0;
    chapter = i;
    const apply = () => {
      chapterNum.textContent = String(i + 1).padStart(2, '0');
      chapterLabel.textContent = i18n.t('nav.chapters')[i];
    };
    if (!animate || first || !motion) apply();
    else
      gsap
        .timeline()
        .to(chapterLabel, { yPercent: -60, opacity: 0, duration: 0.25, ease: 'power2.in', onComplete: apply })
        .fromTo(chapterLabel, { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.45, ease: 'power3.out' });
    if (!first) chime(i);
  };
  i18n.onChange(() => (chapterLabel.textContent = i18n.t('nav.chapters')[chapter]));

  // in assenza di movimento: capitolo corrente da IntersectionObserver
  if (!motion) {
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) setChapter(['c1', 'c2', 'c3', 'c4', 'c5'].indexOf(e.target.id), false);
        }),
      { rootMargin: '-45% 0px -45% 0px' },
    );
    ['c1', 'c2', 'c3', 'c4', 'c5'].forEach((id) => io.observe(document.getElementById(id)));
  }

  // ---------------- immagini statiche (senza WebGL) ----------------
  const stills = document.querySelectorAll('.stills__img');
  const setStill = (name) => stills.forEach((img) => img.classList.toggle('is-on', img.dataset.still === name));

  // ---------------- stato per fotogramma ----------------
  const state = {
    invert: 0,
    torchX: 0,
    torchY: 0,
    torchR: 300,
    torchMix: 0,
    camX: 0,
    camY: 0,
    camDist: 6,
    lookY: 0,
    starsAlpha: 0,
    dreamAlpha: 1,
    recompose: 0,
    textX: 0,
    textY: 0,
    skyShift: 0,
    hands: { approach: 0, close: 0, scatterBig: 0, scatterSmall: 0, alphaBig: 1, alphaSmall: 0, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, scale: 1, invert: 0 },
  };
  let lastInk = -1;
  let lastInkHalf = false;
  let focusedQuestion = false;
  const inkFade = document.getElementById('ink-fade');
  let lastS = -1;

  const storyTime = () => (motion ? segs.reduce((sum, st) => sum + st.progress, 0) : 0);

  const frame = (time, dt) => {
    const s = storyTime();
    const sm = motion ? s : 0;
    const wide = Math.min(1, Math.max(0, (window.innerWidth / window.innerHeight - 0.75) / 0.85));

    // capitolo corrente e barra
    if (motion) setChapter(s < 1.5 ? 0 : s < 3.5 ? 1 : s < 5.5 ? 2 : s < 7.5 ? 3 : 4);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    railFill.style.transform = `scaleY(${(max > 0 ? window.scrollY / max : 0).toFixed(4)})`;

    // percorso orizzontale: barra e tappe
    if (motion) {
      const p = segs[4].progress;
      c3Fill.style.transform = `scaleX(${p.toFixed(4)})`;
      ticks.forEach((t, i) => t.classList.toggle('is-on', p >= (i + 1) / 4 - 0.12));
    }

    // tema chiaro (ultimo capitolo e footer)
    const invert = motion ? kf(sm, K.invert) : 0;
    html.classList.toggle('is-light', motion ? invert > 0.5 : false);

    // torcia
    const torchActive = motion && s < 1.25;
    const dawn = motion ? kf(s, K.dawn) : 1;
    torch?.update(time, dt, { active: torchActive, dawn });

    // la domanda: il campo si offre (solo desktop, senza scroll del browser)
    if (motion && !env.touch && dreamInput) {
      const inQuestion = s > 2.02 && s < 2.9;
      if (inQuestion && !focusedQuestion) dreamInput.focus();
      if (!inQuestion && focusedQuestion && document.activeElement === dreamInput.input) dreamInput.input.blur();
      focusedQuestion = inQuestion;
    }

    // il sogno nel capitolo IV
    if (motion && env.gl && dreamState.text && stage?.dream.active) {
      c4Dream.style.opacity = kf(s, K.dreamDom).toFixed(3);
    } else c4Dream.style.opacity = '';

    // inchiostro tra i capitoli
    if (motion) {
      const inkSegs = [1, 3, 5, 7];
      let active = -1;
      let p = 0;
      inkSegs.forEach((k, i) => {
        const pr = segs[k].progress;
        if (pr > 0 && pr < 1) {
          active = i;
          p = pr;
        }
      });
      if (active !== lastInk) {
        if (active >= 0) whoosh(0.8);
        lastInk = active;
      }
      const half = p > 0.5;
      if (active >= 0 && half !== lastInkHalf) lastInkHalf = half;
      if (ink) ink.render(active >= 0 ? p : 0, INK[Math.max(active, 0)], time);
      else {
        const o = active >= 0 ? 1 - Math.abs(p * 2 - 1) : 0;
        inkFade.style.opacity = (o * o).toFixed(3);
        inkFade.style.background = active === 3 ? 'var(--white)' : 'var(--black)';
      }
    }

    // immagini statiche al posto del 3D
    if (!env.gl || env.stills) {
      const name = !motion ? null : s < 4.4 ? 'apart' : s < 7.5 ? 'joined' : 'light';
      if (name) setStill(name);
    }

    if (!stage) {
      lastS = s;
      return;
    }

    // ---- scena 3D ----
    state.invert = invert;
    state.torchX = torch ? torch.x : 0;
    state.torchY = torch ? torch.y : 0;
    state.torchR = torch ? torch.r * 1.15 : 0;
    state.torchMix = kf(s, K.torchMix);
    state.torchOn = torch ? torch.on : 1;
    state.camDist = kf(s, K.camDist);
    state.camX = 0;
    state.camY = 0;
    state.lookY = 0;
    state.starsAlpha = kf(s, K.starsAlpha);
    state.dreamAlpha = kf(s, K.dreamAlpha);
    state.recompose = kf(s, K.recompose);
    state.skyShift = s * 0.04;
    if (s > 5.3 && s < 7.6) {
      const r = c4Dream.getBoundingClientRect();
      state.textX = r.left;
      state.textY = r.top;
    }
    const h = state.hands;
    h.approach = kf(s, K.approach);
    h.close = kf(s, K.close);
    h.scatterBig = kf(s, K.scatterBig);
    h.scatterSmall = kf(s, K.scatterSmall);
    // su schermi stretti, nell'invito le mani restano un'eco dietro il modulo
    // su schermi stretti le mani stanno dietro al testo: in apertura e nell'invito restano un'eco
    const formDim = 1 - (1 - wide) * Math.max(kf(s, [[7.7, 0], [8.1, 0.82]]), kf(s, [[0, 0.3], [1.3, 0.3], [1.6, 0]]));
    h.alphaBig = kf(s, K.alphaBig) * formDim;
    h.alphaSmall = kf(s, K.alphaSmall) * formDim;
    h.x = kf(s, K.x) * wide;
    h.y = kf(s, K.y) + (1 - wide) * (s > 3.4 && s < 5.6 ? 0.55 : 0);
    h.yaw = kf(s, K.yaw);
    h.pitch = kf(s, K.pitch);
    h.scale = 1;
    h.spread = 0.5 + 0.5 * wide;
    h.invert = invert;
    stage.render(state, time);
    lastS = s;
  };

  return { frame, kf, K, segs };
}
