// Cursore personalizzato: un piccolo cerchio bianco (in "difference", leggibile su nero e su bianco)
// che si ingrandisce e mostra "Inizia" sopra gli elementi cliccabili.
// Più i bottoni magnetici, che si lasciano attrarre dal puntatore.
import { gsap } from 'gsap';
import { i18n } from '../i18n/index.js';

export const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2, moved: false };

export function initPointerTracking() {
  window.addEventListener(
    'pointermove',
    (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.moved = true;
    },
    { passive: true },
  );
}

export function initCursor() {
  const el = document.getElementById('cursor');
  const label = document.getElementById('cursor-label');
  document.documentElement.classList.add('has-cursor');
  const xTo = gsap.quickTo(el, 'x', { duration: 0.35, ease: 'power3.out' });
  const yTo = gsap.quickTo(el, 'y', { duration: 0.35, ease: 'power3.out' });
  gsap.set(el, { x: pointer.x, y: pointer.y });

  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch') return;
      xTo(e.clientX);
      yTo(e.clientY);
      el.classList.remove('is-hidden');
    },
    { passive: true },
  );
  document.addEventListener('pointerleave', () => el.classList.add('is-hidden'));

  const update = (target) => {
    const action = target?.closest?.('[data-cursor], a, button, [role="button"]');
    const text = target?.closest?.('input, textarea');
    el.classList.toggle('is-text', !!text && !action);
    if (action && !text) {
      const big = action.hasAttribute('data-cursor');
      // "plain": il bottone ha già la sua etichetta, il cursore si ingrandisce e basta
      const plain = action.dataset.cursor === 'plain';
      el.classList.toggle('is-hover', big);
      el.classList.toggle('is-plain', big && plain);
      el.classList.toggle('is-small', !big);
      if (big && !plain) label.textContent = i18n.t('cursor.start');
    } else {
      el.classList.remove('is-hover', 'is-small', 'is-plain');
    }
  };
  document.addEventListener('pointerover', (e) => update(e.target), { passive: true });
  i18n.onChange(() => (label.textContent = i18n.t('cursor.start')));
}

export function initMagnetic() {
  document.querySelectorAll('[data-magnetic]').forEach((el) => {
    const strength = el.classList.contains('btn-round') ? 0.42 : 0.3;
    const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'elastic.out(1, 0.45)' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'elastic.out(1, 0.45)' });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const r = el.getBoundingClientRect();
      xTo((e.clientX - (r.left + r.width / 2)) * strength);
      yTo((e.clientY - (r.top + r.height / 2)) * strength);
    });
    el.addEventListener('pointerleave', () => {
      xTo(0);
      yTo(0);
    });
  });
}
