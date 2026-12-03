// Cursor (solo ratón): un pequeño círculo dorado que sigue al puntero con un poco de inercia
// y crece, casi transparente, sobre enlaces, botones y arcos.
import gsap from 'gsap';

export const initCursor = () => {
  const root = document.createElement('div');
  root.className = 'cursor';
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = '<div class="cursor__ring"></div>';
  document.body.appendChild(root);
  document.body.classList.add('has-cursor');
  const xTo = gsap.quickTo(root, 'x', { duration: 0.45, ease: 'power3.out' });
  const yTo = gsap.quickTo(root, 'y', { duration: 0.45, ease: 'power3.out' });
  let seen = false;
  addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      if (!seen) {
        gsap.set(root, { x: e.clientX, y: e.clientY });
        seen = true;
      }
      xTo(e.clientX);
      yTo(e.clientY);
      root.classList.add('is-on');
    },
    { passive: true }
  );
  document.addEventListener('pointerleave', () => root.classList.remove('is-on'));
  document.addEventListener('pointerover', (e) => {
    root.classList.toggle('is-link', !!e.target.closest('a, button, [data-arch]'));
  });
};
