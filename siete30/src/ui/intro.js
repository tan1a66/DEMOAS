import gsap from 'gsap';
import { logoMarkup, layoutLogo, CUT_ANGLE, CUT_DIR } from './logo.js';

// INTRO · EL CORTE (≤ 2.5 s, se puede saltar)
// Unas tijeras de oro cortan la pantalla en diagonal; la tela negra se abre con luz cálida,
// la herida se cierra hasta quedar como la barra del logo, el "30" negro se ensambla a contraluz,
// SIETE recibe un barrido metálico, SALÓN BOUTIQUE se curva y las herramientas salen del corte.
// Después el telón se abre por la misma diagonal y el logo vuela a la barra de navegación.

export const runIntro = ({ stage, reduced, mobile, nav, onReveal }) =>
  new Promise((resolve) => {
    const root = document.getElementById('intro');
    const q = (s) => root.querySelector(s);
    const cut = q('.intro__cut');
    const light = q('.intro__light');
    const halfA = q('.intro__half--a');
    const halfB = q('.intro__half--b');
    const edges = root.querySelectorAll('.intro__half i');
    const seam = q('.intro__seam');
    const halo = q('.intro__halo');
    const box = q('.intro__logo');
    const numA = q('.intro__num--a');
    const numB = q('.intro__num--b');
    const rest = q('.intro__rest');
    const skipBtn = q('.intro__skip');
    const html = document.documentElement;
    const canvas = document.getElementById('gl');
    const navMark = nav.querySelector('.nav__mark');

    // ——— Logo partido en dos capas (a cada lado de la barra) ———
    numA.innerHTML = logoMarkup({ parts: ['num'], cls: 'logo--intro', title: false, rim: true });
    numB.innerHTML = logoMarkup({ parts: ['num'], cls: 'logo--intro', title: false, rim: true });
    rest.innerHTML = logoMarkup({ parts: ['slash', 'siete', 'curve'], cls: 'logo--intro', title: false });
    const svgA = numA.querySelector('svg');
    const svgB = numB.querySelector('svg');
    const svgR = rest.querySelector('svg');

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const W = Math.round(Math.min(vw * 0.84, vh * 0.6, 660));
    box.style.setProperty('--logo-w', `${W}px`);
    const geo = layoutLogo(svgA);
    layoutLogo(svgB);
    layoutLogo(svgR, geo);
    gsap.set(box, { xPercent: -50, yPercent: -50, x: 0, y: 0, scale: 1 });
    const R0 = box.getBoundingClientRect();
    const C = { x: R0.left + (geo.zero.x / 1000) * W, y: R0.top + (geo.zero.y / 1000) * W };

    // Clip de cada mitad por la línea del corte (en % de la caja del logo)
    const Z = { x: geo.zero.x / 10, y: geo.zero.y / 10 };
    const N = { x: -CUT_DIR.y, y: CUT_DIR.x }; // normal (hacia abajo-derecha)
    const L = 400;
    const pt = (p) => `${p.x.toFixed(2)}% ${p.y.toFixed(2)}%`;
    const add = (a, d, k) => ({ x: a.x + d.x * k, y: a.y + d.y * k });
    const poly = (s) =>
      `polygon(${pt(add(Z, CUT_DIR, -L))}, ${pt(add(Z, CUT_DIR, L))}, ${pt(add(add(Z, CUT_DIR, L), N, s * L))}, ${pt(add(add(Z, CUT_DIR, -L), N, s * L))})`;
    numA.style.clipPath = poly(-1); // arriba-izquierda
    numB.style.clipPath = poly(1); // abajo-derecha

    // ——— Línea del corte en pantalla (cruza el cero del logo) ———
    const m = vh * 0.34 + 40;
    const slab = (c, d, lo, hi) => {
      if (Math.abs(d) < 1e-6) return [-1e9, 1e9];
      const a = (lo - c) / d;
      const b = (hi - c) / d;
      return a < b ? [a, b] : [b, a];
    };
    const [ax, bx] = slab(C.x, CUT_DIR.x, -m, vw + m);
    const [ay, by] = slab(C.y, CUT_DIR.y, -m, vh + m);
    const tMin = Math.max(ax, ay);
    const tMax = Math.min(bx, by);
    const P0 = add(C, CUT_DIR, tMin);
    const P1 = add(C, CUT_DIR, tMax);
    if (stage) stage.params.cutLine = { x0: P0.x, y0: P0.y, x1: P1.x, y1: P1.y };

    gsap.set(cut, { x: C.x, y: C.y, rotation: -CUT_ANGLE });
    gsap.set(halo, { x: R0.left + W / 2, y: R0.top + W * 0.45 });
    seam.style.left = `${tMin}px`;
    seam.style.width = `${tMax - tMin}px`;
    gsap.set(seam, { scaleX: 0, transformOrigin: '0% 50%' });

    const sweep = svgR.querySelector('linearGradient[id$="-sweep"]');
    const siete = svgR.querySelector('.logo__siete');
    const curve = svgR.querySelector('.logo__curve');
    const curvePath = curve.querySelector('textPath');
    const slash = svgR.querySelector('.logo__slash');
    gsap.set([siete, curve, slash], { opacity: 0 });
    gsap.set(curvePath, { attr: { startOffset: '62%' } });

    const tools = stage ? stage.tools.filter((t) => t.id !== 'scissors') : [];
    const P = stage?.params;

    html.classList.add('is-intro');
    if (stage && !reduced) canvas.classList.add('is-intro');
    root.hidden = false;

    let finished = false;
    let revealed = false;
    let tl = null;

    const emergeTools = (fast = false) => {
      if (!stage) return;
      P.intro = 'emerge';
      gsap.to(P, { scissorsBack: 1, duration: fast ? 1.2 : 1.8, ease: 'power3.inOut' });
      tools.forEach((t, i) =>
        gsap.to(t, {
          intro: 1,
          duration: fast ? 1.3 : 1.7,
          ease: 'expo.out',
          delay: i * (fast ? 0.04 : 0.075),
          onComplete: i === tools.length - 1 ? () => (P.intro = 'done') : null,
        })
      );
      if (!tools.length) gsap.delayedCall(1.9, () => (P.intro = 'done'));
    };

    const reveal = () => {
      if (revealed) return;
      revealed = true;
      html.classList.remove('is-intro');
      onReveal?.();
    };

    const cleanup = () => {
      root.hidden = true;
      root.style.opacity = '';
      canvas.classList.remove('is-intro');
      navMark.style.opacity = '';
      html.classList.remove('logo-flying');
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('wheel', onWheel);
      resolve();
    };

    // Saltar: se acelera hasta el estado final sin cortes bruscos
    const skip = () => {
      if (finished || revealed) return;
      finished = true;
      tl?.kill();
      if (stage && P.intro !== 'emerge' && P.intro !== 'done') emergeTools(true);
      reveal();
      gsap.to(root, { opacity: 0, duration: 0.6, ease: 'power2.out', onComplete: cleanup });
    };
    const onKey = (e) => {
      if (['Escape', 'Enter', ' ', 'Spacebar', 'ArrowDown', 'PageDown'].includes(e.key)) {
        e.preventDefault();
        skip();
      }
    };
    const onWheel = () => skip();
    window.addEventListener('keydown', onKey);
    window.addEventListener('wheel', onWheel, { passive: true });
    root.addEventListener('click', skip);
    skipBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      skip();
    });

    // ——— Movimiento reducido: el logo aparece con un fundido y la intro se retira ———
    if (reduced) {
      gsap.set(seam, { opacity: 0 });
      gsap.set([numA, numB], { opacity: 0 });
      gsap.set(halo, { opacity: 1 });
      tl = gsap.timeline({ onComplete: () => ((finished = true), cleanup()) });
      tl.to([numA, numB, siete, curve, slash], { opacity: 1, duration: 0.8, ease: 'power1.out' }, 0.1);
      tl.call(reveal, null, 1.5);
      tl.to(root, { opacity: 0, duration: 0.6, ease: 'power1.out' }, 1.5);
      return;
    }

    const gap = Math.min(vw, vh) * 0.055;
    const slideK = W * 0.16;
    if (stage) P.intro = 'cut';
    gsap.set(numA, { x: CUT_DIR.x * slideK, y: CUT_DIR.y * slideK });
    gsap.set(numB, { x: -CUT_DIR.x * slideK, y: -CUT_DIR.y * slideK });

    const u = { v: 0 };
    tl = gsap.timeline({ defaults: { overwrite: 'auto' } });

    // 1 · el corte
    tl.to(
      u,
      {
        v: 1.2,
        duration: 0.8,
        ease: 'power2.inOut',
        onUpdate: () => {
          if (stage) P.cutU = u.v;
          gsap.set(seam, { scaleX: Math.min(1, u.v) });
        },
      },
      0.05
    );
    // 2 · la tela se abre con luz cálida
    tl.to(halfA, { y: -gap, duration: 0.6, ease: 'power3.out' }, 0.68);
    tl.to(halfB, { y: gap, duration: 0.6, ease: 'power3.out' }, 0.68);
    tl.to(edges, { opacity: 1, duration: 0.4, ease: 'power1.out' }, 0.68);
    tl.to(light, { opacity: 1, scaleY: 0.26, duration: 0.55, ease: 'power3.out' }, 0.66);
    // en móvil el logo ocupa la pantalla: las herramientas salen cuando se abre el telón
    tl.call(() => stage && emergeStart(), null, mobile ? 1.9 : 0.86);
    // 3 · el "30" se ensambla a contraluz
    tl.to(halo, { opacity: 1, duration: 0.7, ease: 'power2.out' }, 0.95);
    tl.to([numA, numB], { opacity: 1, duration: 0.45, ease: 'power1.out' }, 1.0);
    tl.to([numA, numB], { x: 0, y: 0, duration: 0.75, ease: 'expo.out' }, 1.0);
    // 4 · la herida se cierra hasta ser la barra del logo
    tl.to([halfA, halfB], { y: 0, duration: 0.5, ease: 'power3.inOut' }, 1.18);
    tl.to(light, { scaleY: 0.03, opacity: 0.55, duration: 0.5, ease: 'power3.inOut' }, 1.18);
    tl.to(edges, { opacity: 0, duration: 0.4 }, 1.25);
    // 5 · SIETE con barrido metálico, SALÓN BOUTIQUE se curva
    tl.to(siete, { opacity: 1, duration: 0.45, ease: 'power1.out' }, 1.38);
    tl.fromTo(sweep, { attr: { x1: -700, x2: -300 } }, { attr: { x1: 1150, x2: 1550 }, duration: 0.85, ease: 'power2.inOut' }, 1.4);
    tl.to(curve, { opacity: 1, duration: 0.5, ease: 'power1.out' }, 1.5);
    tl.to(curvePath, { attr: { startOffset: '50%' }, duration: 0.7, ease: 'expo.out' }, 1.5);
    // 6 · la costura se recoge hasta la barra del cero
    tl.add(() => gsap.set(seam, { transformOrigin: `${-tMin}px 50%` }), 1.62);
    tl.to(seam, { scaleX: geo.slashLen * (W / 1000) / (tMax - tMin), duration: 0.5, ease: 'power3.inOut' }, 1.62);
    tl.to(slash, { opacity: 1, duration: 0.3 }, 1.95);
    tl.to(seam, { opacity: 0, duration: 0.3 }, 2.0);
    tl.to(light, { opacity: 0, duration: 0.4 }, 1.9);
    // 7 · las herramientas ya salen del corte (desde 0.86); el telón se abre por la diagonal
    tl.to(halfA, { yPercent: -101, duration: 1.0, ease: 'expo.inOut' }, 1.98);
    tl.to(halfB, { yPercent: 101, duration: 1.0, ease: 'expo.inOut' }, 1.98);
    tl.to(halo, { opacity: 0, duration: 0.8, ease: 'power2.inOut' }, 2.05);
    tl.call(() => { html.classList.remove('is-intro'); }, null, 2.1);
    tl.call(reveal, null, 2.32);
    // 8 · el logo vuela a la barra de navegación
    tl.add(() => flip(), 2.05);

    function emergeStart() {
      emergeTools(false);
    }

    function flip() {
      if (finished) return;
      html.classList.add('logo-flying');
      nav.style.transition = 'none';
      nav.style.transform = 'none';
      const Rn = navMark.getBoundingClientRect();
      nav.style.transform = '';
      void nav.offsetHeight;
      nav.style.transition = '';
      const s = Rn.width / W;
      const f = gsap.timeline({
        onComplete: () => {
          finished = true;
          cleanup();
        },
      });
      f.to(box, { x: Rn.left - R0.left, y: Rn.top - R0.top, scale: s, duration: 0.95, ease: 'power3.inOut' }, 0);
      f.to([siete, curve], { opacity: 0, duration: 0.35, ease: 'power1.in' }, 0);
      f.to([svgA, svgB], { '--logo-num': '#f4efe8', '--logo-rim-w': 0, duration: 0.6, ease: 'power1.inOut' }, 0.15);
      f.set(navMark, { opacity: 0 }, 0);
      f.add(() => html.classList.remove('logo-flying'), 0.8);
      f.to(navMark, { opacity: 1, duration: 0.2, ease: 'none' }, 0.8);
      f.to(box, { opacity: 0, duration: 0.2, ease: 'none' }, 0.9);
    }
  });
