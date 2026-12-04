import gsap from 'gsap';
import { SHOWCASE } from '../data/content.js';
import { splitWords } from './split.js';

// Sección fijada "Servicios": una herramienta por servicio. Cada cambio es un corte dorado en
// diagonal que barre la pantalla; el texto sale y entra palabra por palabra con máscara.

const blank = (v) => (v === '___' ? '<span class="blank" aria-label="por confirmar">___</span>' : v);
const pad = (n) => String(n).padStart(2, '0');

export const initServices = ({ root, reduced, onFocus, onBook }) => {
  const list = root.querySelector('[data-svc-list]');
  const n = SHOWCASE.length;
  root.style.setProperty('--n', n);
  list.innerHTML = SHOWCASE.map(
    (s, i) => `
    <article class="svc__item" data-i="${i}" aria-label="${s.title.join(' ')}">
      <span class="svc__num">${pad(i + 1)} — ${pad(n)}</span>
      <h3 class="svc__name">${s.title.map((t) => `<span class="ln">${t}</span>`).join('')}</h3>
      <p class="svc__line">${s.line}</p>
      <dl class="svc__meta">
        <div><dt>Duración</dt><dd>${blank(s.duration)}</dd></div>
        <div><dt>Desde</dt><dd>$${blank(s.price)}</dd></div>
      </dl>
      <button class="btn btn--gold svc__cta" type="button" data-svc-book="${s.book}">
        <span>Reservar este servicio</span>
        <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
      </button>
    </article>`
  ).join('');

  const items = [...list.querySelectorAll('.svc__item')];
  const parts = items.map((it) => {
    const words = [...it.querySelectorAll('.svc__name .ln')].flatMap((ln) => splitWords(ln));
    const lineWords = splitWords(it.querySelector('.svc__line'));
    return {
      el: it,
      words,
      lineWords,
      rest: [it.querySelector('.svc__num'), it.querySelector('.svc__meta'), it.querySelector('.svc__cta')],
    };
  });
  list.addEventListener('click', (e) => {
    const b = e.target.closest('[data-svc-book]');
    if (b) onBook(b.dataset.svcBook);
  });

  const ghost = root.querySelector('.svc__ghost span');
  const countEl = root.querySelector('.svc__count b');
  const bar = root.querySelector('.svc__bar i');
  const wipeLine = root.querySelector('.svc__wipe-line');
  const wipePanel = root.querySelector('.svc__wipe-panel');

  if (reduced) {
    items.forEach((it) => it.classList.add('is-active'));
    return { setActive: () => {}, get current() { return -1; } };
  }

  // Estado inicial: todo oculto bajo la máscara
  parts.forEach((p) => {
    gsap.set([...p.words, ...p.lineWords], { yPercent: 115 });
    gsap.set(p.rest, { opacity: 0, y: 18 });
    p.el.setAttribute('aria-hidden', 'true');
  });
  gsap.set(ghost, { opacity: 0 });

  let current = -1;
  let tl = null;

  const showIn = (p, t, at) => {
    t.to(p.words, { yPercent: 0, duration: 1.05, ease: 'expo.out', stagger: 0.07 }, at);
    t.to(p.lineWords, { yPercent: 0, duration: 0.9, ease: 'expo.out', stagger: 0.018 }, at + 0.18);
    t.to(p.rest, { opacity: 1, y: 0, duration: 0.9, ease: 'expo.out', stagger: 0.08 }, at + 0.3);
  };
  const hideOut = (p, t, at, dir) => {
    t.to([...p.words, ...p.lineWords], { yPercent: dir > 0 ? -115 : 115, duration: 0.45, ease: 'power3.in', stagger: 0.008 }, at);
    t.to(p.rest, { opacity: 0, y: dir > 0 ? -12 : 12, duration: 0.35, ease: 'power2.in' }, at);
  };

  const setActive = (i, { instant = false } = {}) => {
    i = Math.max(-1, Math.min(n - 1, i));
    if (i === current) return;
    const prev = current;
    const dir = i > prev ? 1 : -1;
    current = i;
    tl?.kill();
    tl = gsap.timeline();

    items.forEach((it, k) => {
      it.classList.toggle('is-active', k === i);
      it.setAttribute('aria-hidden', String(k !== i));
    });
    // los que no participan quedan ocultos al instante
    parts.forEach((p, k) => {
      if (k !== i && k !== prev) {
        gsap.set([...p.words, ...p.lineWords], { yPercent: 115 });
        gsap.set(p.rest, { opacity: 0 });
      }
    });

    onFocus(i, prev, instant);

    if (i >= 0) {
      countEl.textContent = pad(i + 1);
      gsap.to(bar, { scaleX: (i + 1) / n, duration: instant ? 0 : 1.2, ease: 'power3.inOut' });
    }

    if (instant) {
      if (prev >= 0) {
        gsap.set([...parts[prev].words, ...parts[prev].lineWords], { yPercent: 115 });
        gsap.set(parts[prev].rest, { opacity: 0 });
      }
      if (i >= 0) {
        gsap.set([...parts[i].words, ...parts[i].lineWords], { yPercent: 0 });
        gsap.set(parts[i].rest, { opacity: 1, y: 0 });
        ghost.textContent = SHOWCASE[i].ghost;
        gsap.set(ghost, { opacity: 1 });
      }
      return;
    }

    // corte dorado diagonal (solo entre servicios, no al entrar)
    const swapAt = prev >= 0 ? 0.42 : 0;
    if (prev >= 0 && i >= 0) {
      const from = dir > 0 ? -75 : 75;
      tl.fromTo(wipeLine, { yPercent: 0, y: `${from}vmax`, opacity: 1 }, { y: `${-from}vmax`, duration: 1.15, ease: 'power3.inOut' }, 0);
      tl.fromTo(wipePanel, { y: `${from}vmax`, opacity: 1 }, { y: `${-from}vmax`, duration: 1.15, ease: 'power3.inOut' }, 0);
      tl.set([wipeLine, wipePanel], { opacity: 0 }, 1.16);
    }
    if (prev >= 0) hideOut(parts[prev], tl, 0, dir);
    tl.to(ghost, { opacity: 0, duration: 0.35, ease: 'power2.in' }, 0);
    if (i >= 0) {
      tl.call(() => (ghost.textContent = SHOWCASE[i].ghost), null, swapAt + 0.05);
      tl.fromTo(ghost, { opacity: 0, xPercent: dir * 6 }, { opacity: 1, xPercent: 0, duration: 1.6, ease: 'expo.out' }, swapAt + 0.1);
      gsap.set([...parts[i].words, ...parts[i].lineWords], { yPercent: dir > 0 ? 115 : -115 });
      showIn(parts[i], tl, swapAt + 0.12);
    }
  };

  return {
    setActive,
    get current() {
      return current;
    },
    count: n,
  };
};
