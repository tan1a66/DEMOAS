// Intro de la hero (≈3,5 s; se acelera al primer toque, scroll o tecla):
// 1. el logo entra en escena con un rebote (rodando si es el sello redondo,
//    corriendo con saltitos si es el personaje) y se asienta;
// 2. lanza la pizza al aire: sube girando, "explota" y de ahí salen las pizzas flotantes;
// 3. aparece MALANDRINO NAPOLETANO; 4. los 4 botones en secuencia y la frase en cursiva.

import { gsap } from 'gsap';

// Cómo entra el logo: 'roll' para el sello redondo provisional, 'run' para el logo
// definitivo con el personaje que lanza la pizza.
const LOGO_ENTRY = 'roll';
// Punto del logo desde el que sale la pizza (fracción del cuadro del logo).
// Con el logo definitivo: la mano / la pizza del personaje (p. ej. { x: 0.66, y: 0.2 }).
const TOSS_FROM = { x: 0.5, y: 0.34 };

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const timeout = (p, ms) => Promise.race([p, wait(ms)]);

function splitChars(el) {
  const text = el.textContent.trim();
  el.innerHTML = `<span class="wm-line">${[...text].map((c) => `<span class="ch">${c}</span>`).join('')}</span>`;
  return el.querySelectorAll('.ch');
}

export async function runIntro({ pizzas, withIntro }) {
  const root = document.documentElement;
  const hero = document.querySelector('.hero');
  const logoBox = document.getElementById('hero-logo');
  const run = logoBox.querySelector('.logo-run');
  const squash = logoBox.querySelector('.logo-squash');
  const logoImg = logoBox.querySelector('.logo-img');
  const toss = document.getElementById('toss');
  const wmTop = document.querySelector('.wm-top');
  const wmSub = document.querySelector('.wm-sub');
  const nav = [...document.querySelectorAll('.hero-nav a')];
  const tagline = document.querySelector('.hero-tagline');
  const heroStatus = document.querySelector('.hero-status');
  const hint = document.querySelector('.scroll-hint');
  const guilloche = document.getElementById('guilloche');
  const frame = document.getElementById('hero-frame');
  const chars = splitChars(wmTop);

  // Fuentes y logo listos antes de medir (evita saltos en el rótulo).
  await timeout(Promise.all([document.fonts?.ready, logoImg.decode?.().catch(() => {})]), 1000);

  if (!withIntro) {
    pizzas.markStarted();
    pizzas.layout();
    pizzas.start();
    root.classList.remove('intro');
    return;
  }

  pizzas.layout();

  const W = hero.clientWidth;
  const H = hero.clientHeight;
  const lw = logoBox.offsetWidth;
  const lh = logoBox.offsetHeight;
  // posición del logo dentro de la hero (sin transforms)
  let lx = 0;
  let ly = 0;
  for (let n = logoBox; n && n !== hero; n = n.offsetParent) {
    lx += n.offsetLeft;
    ly += n.offsetTop;
  }
  const tw = lw * 0.34;
  const hx = lw * TOSS_FROM.x - tw / 2;
  const hy = lh * TOSS_FROM.y - tw / 2;
  const apexY = Math.max(H * 0.08, 30) - ly - tw / 2; // cerca de la parte alta de la pantalla
  const apexX = lw * 0.5 - tw / 2 + lw * 0.06;
  pizzas.setOrigin(lx + apexX + tw / 2, ly + apexY + tw / 2);

  // estado inicial explícito y fuera la clase del <head>
  const fromX = -(lx + lw * 1.15);
  const roll = LOGO_ENTRY === 'roll';
  // rodando: el giro corresponde a la distancia recorrida (sin patinar)
  const rollDeg = roll ? (fromX / (Math.PI * lw)) * 360 : 9;
  gsap.set(run, { x: fromX, y: 0, rotation: rollDeg, opacity: 1 });
  gsap.set(chars, { yPercent: 118, rotation: 8 });
  gsap.set([wmTop], { opacity: 1 });
  gsap.set([wmSub, tagline, hint, heroStatus].filter(Boolean), { opacity: 0 });
  gsap.set(nav, { autoAlpha: 0, y: 22, scale: 0.94 });
  gsap.set(guilloche, { opacity: 0, scale: 0.62, rotation: -50 });
  gsap.set(frame, { opacity: 0, scale: 1.035 });
  root.classList.remove('intro');
  pizzas.start();

  const items = pizzas.items();
  const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

  // 1 · entra en escena
  if (roll) {
    tl.to(run, { x: 0, rotation: 0, duration: 1.1, ease: 'back.out(1.2)' }, 0)
      .to(run, { y: -lh * 0.1, duration: 0.2, ease: 'sine.out', repeat: 3, yoyo: true }, 0.02)
      .to(squash, { scaleX: 1.1, scaleY: 0.9, duration: 0.12, ease: 'power2.out' }, 0.86)
      .to(squash, { scaleX: 1, scaleY: 1, duration: 0.6, ease: 'elastic.out(1, 0.4)' }, 0.98);
  } else {
    tl.to(run, { x: 0, duration: 1.05, ease: 'back.out(1.15)' }, 0)
      .to(run, { y: -lh * 0.06, duration: 0.13, ease: 'sine.out', repeat: 5, yoyo: true }, 0)
      .to(run, { rotation: -7, duration: 0.3, ease: 'power2.out' }, 0.72)
      .to(run, { rotation: 0, duration: 0.8, ease: 'elastic.out(1, 0.45)' }, 1.0)
      .to(squash, { scaleX: 1.12, scaleY: 0.88, duration: 0.12, ease: 'power2.out' }, 0.95)
      .to(squash, { scaleX: 1, scaleY: 1, duration: 0.6, ease: 'elastic.out(1, 0.4)' }, 1.07);
  }

  // la filigrana se despliega cuando el sello se asienta
  tl.to(guilloche, { opacity: 1, scale: 1, rotation: 0, duration: 1.9, ease: 'expo.out' }, 0.82)
    .to(frame, { opacity: 1, scale: 1, duration: 1.4, ease: 'expo.out' }, 1.1);

  // 2 · lanza la pizza
  tl.addLabel('toss', 1.42)
    .to(squash, { scaleY: 0.9, scaleX: 1.06, duration: 0.16, ease: 'power2.in' }, 'toss')
    .to(squash, { scaleY: 1.08, scaleX: 0.95, duration: 0.14 }, 'toss+=0.16')
    .to(squash, { scaleY: 1, scaleX: 1, duration: 0.55, ease: 'elastic.out(1, 0.5)' }, 'toss+=0.3')
    .fromTo(toss, { x: hx, y: hy, scale: 0.5, rotation: 0, opacity: 0 }, { opacity: 1, duration: 0.06, ease: 'none' }, 'toss+=0.2')
    .to(toss, { x: apexX, y: apexY, scale: 0.85, rotation: 620, duration: 0.62, ease: 'power2.out' }, 'toss+=0.2')
    .addLabel('burst', 'toss+=0.8')
    .to(toss, { scale: 1.6, opacity: 0, duration: 0.3, ease: 'power2.out' }, 'burst')
    .to(items, { k: 1, duration: 1.15, ease: 'back.out(1.35)', stagger: { each: 0.055, from: 'random' } }, 'burst-=0.04');

  // 3 · el rótulo
  tl.to(chars, { yPercent: 0, rotation: 0, duration: 0.7, ease: 'power4.out', stagger: 0.035 }, 'toss+=0.32')
    .fromTo(wmSub, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.6 }, 'toss+=0.72');

  // 4 · los 4 botones y la frase
  tl.to(nav, { autoAlpha: 1, y: 0, scale: 1, duration: 0.6, ease: 'back.out(1.7)', stagger: 0.08 }, 'burst+=0.3')
    .fromTo(tagline, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.7 }, 'burst+=0.62')
    .fromTo(heroStatus, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.6 }, 'burst+=0.8')
    .to(hint, { opacity: 1, duration: 0.6 }, 'burst+=0.95');

  // Saltar: al primer toque / scroll / tecla la intro termina en un instante.
  const skip = () => {
    tl.timeScale(6);
    off();
  };
  const evs = ['pointerdown', 'touchstart', 'wheel', 'keydown', 'scroll'];
  const off = () => evs.forEach((e) => window.removeEventListener(e, skip));
  evs.forEach((e) => window.addEventListener(e, skip, { passive: true, once: true }));

  await tl.then();
  off();
  pizzas.markStarted();
  gsap.set(toss, { opacity: 0 });
}
