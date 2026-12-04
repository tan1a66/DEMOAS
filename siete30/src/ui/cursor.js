// Cursor de escritorio: anillo dorado con inercia + punto preciso. El anillo crece sobre
// enlaces y botones. Solo con ratón (en táctil no existe).
export const initCursor = (onMove) => {
  const root = document.querySelector('.cursor');
  const ring = root.querySelector('.cursor__ring');
  const dot = root.querySelector('.cursor__dot');
  document.body.classList.add('has-cursor');
  const p = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const r = { x: p.x, y: p.y };
  let seen = false;

  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      p.x = e.clientX;
      p.y = e.clientY;
      if (!seen) {
        r.x = p.x;
        r.y = p.y;
        seen = true;
      }
      root.classList.remove('is-hidden');
      dot.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
      onMove?.(p.x, p.y, true);
    },
    { passive: true }
  );
  document.documentElement.addEventListener('pointerleave', () => {
    root.classList.add('is-hidden');
    onMove?.(-9999, -9999, false);
  });
  document.addEventListener('pointerover', (e) => {
    const link = e.target.closest('a, button, input, label, [role="radio"], [role="option"], [role="tab"]');
    root.classList.toggle('is-link', !!link && !link.disabled);
  });
  window.addEventListener('pointerdown', () => root.classList.add('is-down'));
  window.addEventListener('pointerup', () => root.classList.remove('is-down'));

  return (dt) => {
    const k = 1 - Math.exp(-dt * 14);
    r.x += (p.x - r.x) * k;
    r.y += (p.y - r.y) * k;
    ring.style.transform = `translate3d(${r.x.toFixed(2)}px, ${r.y.toFixed(2)}px, 0)`;
  };
};
