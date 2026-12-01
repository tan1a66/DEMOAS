// IV. Il ritorno del sogno: il testo scritto dal visitatore, grande e illuminato.
// Se non ha scritto nulla: "Il tuo sogno ti sta aspettando."
import { dreamState } from '../state.js';
import { i18n } from '../i18n/index.js';
import { escapeHtml } from '../i18n/format.js';
import { sampleElementText } from '../gl/sampleText.js';

export function initDreamReturn({ stage }) {
  const el = document.getElementById('c4-dream');
  const after = document.getElementById('c4-after');
  const back = document.getElementById('c4-back');
  // questi testi li gestisce questo modulo, non il cambio lingua generico
  [el, after, back].forEach((n) => delete n.dataset.i18n);

  const render = () => {
    const text = dreamState.text;
    el.classList.toggle('is-empty', !text);
    el.classList.toggle('is-long', text.length > 38 && text.length <= 80);
    el.classList.toggle('is-xlong', text.length > 80);
    if (text) {
      el.innerHTML = escapeHtml(text);
      after.textContent = i18n.t('c4.after');
      back.hidden = true;
    } else {
      el.innerHTML = i18n.rich('c4.empty');
      after.textContent = i18n.t('c4.emptyAfter');
      back.textContent = i18n.t('c4.emptyCta');
      back.hidden = false;
    }
    computeTargets();
  };

  // punti del testo verso cui la costellazione si ricompone
  const computeTargets = () => {
    if (!stage || !dreamState.text || !stage.dream.active) return;
    const { points } = sampleElementText(el, stage.dream.count, { step: window.innerWidth < 700 ? 2 : 3 });
    stage.dream.setTargets(points);
  };

  dreamState.onChange(render);
  i18n.onChange(render);
  let t = 0;
  window.addEventListener('resize', () => {
    clearTimeout(t);
    t = setTimeout(computeTargets, 200);
  });
  document.fonts?.ready.then(computeTargets);
  render();
  return { el, computeTargets };
}
