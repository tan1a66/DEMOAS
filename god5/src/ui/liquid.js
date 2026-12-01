// Testo vivo: al passaggio del cursore le parole chiave si distorcono appena, come liquido.
// Un solo filtro SVG (turbolenza + spostamento) animato mentre una parola è sotto il puntatore.
import { gsap } from 'gsap';

export function initLiquid() {
  const map = document.getElementById('liquid-map');
  const noise = document.getElementById('liquid-noise');
  if (!map || !noise) return;
  const state = { scale: 0, t: 0 };
  let active = null;
  let raf = 0;

  const tick = () => {
    state.t += 0.016;
    const fx = 0.011 + Math.sin(state.t * 1.7) * 0.003;
    const fy = 0.028 + Math.cos(state.t * 1.3) * 0.006;
    noise.setAttribute('baseFrequency', `${fx.toFixed(4)} ${fy.toFixed(4)}`);
    map.setAttribute('scale', state.scale.toFixed(2));
    if (active || state.scale > 0.05) raf = requestAnimationFrame(tick);
    else {
      raf = 0;
      document.querySelectorAll('.kw.is-liquid').forEach((el) => el.classList.remove('is-liquid'));
    }
  };

  const enter = (el) => {
    if (active && active !== el) active.classList.remove('is-liquid');
    active = el;
    el.classList.add('is-liquid');
    gsap.to(state, { scale: 22, duration: 0.5, ease: 'power2.out', overwrite: true });
    if (!raf) raf = requestAnimationFrame(tick);
  };
  const leave = (el) => {
    if (active !== el) return;
    active = null;
    gsap.to(state, { scale: 0, duration: 0.9, ease: 'power3.out', overwrite: true });
  };

  document.addEventListener(
    'pointerover',
    (e) => {
      if (e.pointerType === 'touch') return;
      const kw = e.target.closest?.('.kw');
      if (kw) enter(kw);
    },
    { passive: true },
  );
  document.addEventListener(
    'pointerout',
    (e) => {
      const kw = e.target.closest?.('.kw');
      if (kw && !kw.contains(e.relatedTarget)) leave(kw);
    },
    { passive: true },
  );
}
