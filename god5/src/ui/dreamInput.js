// "Qual è il tuo sogno?": un campo minimale, solo una linea bianca che lampeggia.
// All'invio le lettere si dissolvono in particelle di luce che salgono nel cielo.
import { gsap } from 'gsap';
import { dreamState } from '../state.js';
import { i18n } from '../i18n/index.js';
import { sampleElementText } from '../gl/sampleText.js';
import { sparkle } from './sound.js';
import { escapeHtml } from '../i18n/format.js';

export function initDreamInput({ stage, reduced, getTime }) {
  const form = document.getElementById('dream-form');
  const input = document.getElementById('dream-input');
  const mirror = document.getElementById('dream-mirror');
  const sent = document.getElementById('dream-sent');
  let busy = false;

  const render = () => {
    const v = input.value;
    const caret = input.selectionStart ?? v.length;
    const focused = document.activeElement === input || !v;
    mirror.innerHTML =
      escapeHtml(v.slice(0, caret)) +
      (focused ? '<span class="dream__caret"></span>' : '') +
      escapeHtml(v.slice(caret)) +
      '​';
    form.classList.toggle('has-text', v.trim().length > 0);
  };

  ['input', 'focus', 'blur', 'keyup', 'click', 'select'].forEach((ev) => input.addEventListener(ev, render));
  document.addEventListener('selectionchange', () => document.activeElement === input && render());
  input.addEventListener('input', () => {
    form.classList.remove('is-sent');
    if (input.value.includes('\n')) input.value = input.value.replace(/\n+/g, ' ');
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      form.requestSubmit();
    }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim().replace(/\s+/g, ' ');
    if (!text) {
      input.focus();
      return;
    }
    if (!busy) launch(text);
  });

  function launch(text) {
    busy = true;
    // lettera per lettera: ognuna parte con un ritardo che dipende dalla sua posizione
    mirror.innerHTML = [...input.value]
      .map((ch) => (ch === ' ' ? ' ' : `<span class="ch">${escapeHtml(ch)}</span>`))
      .join('');
    const box = mirror.getBoundingClientRect();
    const chars = [...mirror.querySelectorAll('.ch')];
    const delayOf = (x, y) => ((x - box.left) / Math.max(box.width, 1)) * 0.9 + ((y - box.top) / Math.max(box.height, 1)) * 0.25;

    if (stage && !reduced) {
      const n = stage.dream.count;
      const { points } = sampleElementText(mirror, n, { step: 2 });
      const starts = new Float32Array(n * 2);
      const delays = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = box.left + points[i * 2];
        const y = box.top + points[i * 2 + 1];
        starts[i * 2] = x;
        starts[i * 2 + 1] = y;
        delays[i] = delayOf(x, y) + Math.random() * 0.22;
      }
      stage.dream.launch({ starts, delays, text, aspect: innerWidth / innerHeight, time: getTime() });
    }

    if (reduced) {
      gsap.set(chars, { opacity: 0 });
    } else {
      chars.forEach((c) => {
        const r = c.getBoundingClientRect();
        gsap.to(c, {
          opacity: 0,
          y: -14,
          filter: 'blur(6px)',
          duration: 0.5,
          ease: 'power2.in',
          delay: delayOf(r.left + r.width / 2, r.top + r.height / 2),
        });
      });
    }
    sparkle();
    form.classList.add('is-sent');
    dreamState.set(text, { launched: true });

    const done = () => {
      input.value = '';
      input.blur();
      render();
      sent.textContent = i18n.t('c2.sent');
      if (!reduced) gsap.fromTo(sent, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 1, ease: 'power3.out' });
      busy = false;
    };
    setTimeout(done, reduced ? 50 : 1700);
  }

  i18n.onChange(() => {
    if (sent.textContent) sent.textContent = i18n.t('c2.sent');
  });
  render();
  return { focus: () => input.focus({ preventScroll: true }), input };
}
