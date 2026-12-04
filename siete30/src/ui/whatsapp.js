import gsap from 'gsap';
import { LOCATIONS, waUrl } from '../data/content.js';

// Botón flotante de WhatsApp. Si ya elegiste sucursal, abre directamente su chat;
// si no, pregunta antes: CDMX o Mérida.
const MSG = (id) => `Hola Siete 30, me gustaría información de la ${LOCATIONS[id].name}.`;

export const initWhatsApp = ({ getLoc, setLoc }) => {
  const btn = document.getElementById('wa-btn');
  const pick = document.getElementById('wa-pick');
  let open = false;

  const toggle = (v) => {
    open = v;
    btn.setAttribute('aria-expanded', String(v));
    if (v) {
      pick.hidden = false;
      gsap.fromTo(pick, { opacity: 0, y: 12, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.55, ease: 'expo.out' });
      gsap.fromTo(pick.querySelectorAll('button'), { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.5, ease: 'expo.out', stagger: 0.06, delay: 0.05 });
      pick.querySelector('button').focus({ preventScroll: true });
    } else {
      gsap.to(pick, { opacity: 0, y: 8, duration: 0.25, ease: 'power2.in', onComplete: () => (pick.hidden = true) });
    }
  };
  const go = (id) => window.open(waUrl(LOCATIONS[id].whatsapp, MSG(id)), '_blank', 'noopener');

  btn.addEventListener('click', () => {
    const loc = getLoc();
    if (loc && !open) go(loc);
    else toggle(!open);
  });
  pick.addEventListener('click', (e) => {
    const b = e.target.closest('[data-wa-loc]');
    if (!b) return;
    setLoc(b.dataset.waLoc);
    toggle(false);
    go(b.dataset.waLoc);
  });
  document.addEventListener('pointerdown', (e) => {
    if (open && !e.target.closest('#wa')) toggle(false);
  });
  window.addEventListener('keydown', (e) => {
    if (open && e.key === 'Escape') {
      toggle(false);
      btn.focus();
    }
  });
};
