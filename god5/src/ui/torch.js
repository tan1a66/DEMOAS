// Torcia nel buio: il cursore (o il dito) è una luce che rivela parole e frammenti della mano.
// Su touch, se nessuno tocca lo schermo, la luce si muove da sola, lentamente.
import { pointer } from './cursor.js';

export function createTorch({ touch }) {
  const section = document.getElementById('c1');
  const lit = [section.querySelector('.c1__title--lit'), section.querySelector('.c1__fragments')];
  const glow = document.querySelector('.torch-glow');
  const t = {
    x: window.innerWidth * 0.3,
    y: window.innerHeight * 0.5,
    tx: window.innerWidth * 0.3,
    ty: window.innerHeight * 0.5,
    r: 0,
    on: 0, // accensione (0..1), animata dopo il preloader
    lastInput: -1e9,
  };

  const onTouch = (e) => {
    const p = e.touches?.[0];
    if (!p) return;
    t.tx = p.clientX;
    t.ty = p.clientY;
    t.lastInput = performance.now();
  };
  window.addEventListener('touchstart', onTouch, { passive: true });
  window.addEventListener('touchmove', onTouch, { passive: true });

  t.update = (time, dt, { active, dawn }) => {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const now = performance.now();
    if (touch) {
      if (now - t.lastInput > 2600) {
        // vaga da sola, lentamente, sopra la frase
        t.tx = W * (0.5 + 0.34 * Math.sin(time * 0.33));
        t.ty = H * (0.46 + 0.2 * Math.sin(time * 0.51 + 1.2));
      }
    } else if (pointer.moved) {
      t.tx = pointer.x;
      t.ty = pointer.y;
    } else {
      // nessun movimento ancora: la luce passa sulla frase e sulla mano
      t.tx = W * (0.46 + 0.26 * Math.sin(time * 0.32));
      t.ty = H * (0.48 + 0.1 * Math.sin(time * 0.55));
    }
    const k = 1 - Math.exp(-dt * (touch ? 3.5 : 7));
    t.x += (t.tx - t.x) * k;
    t.y += (t.ty - t.y) * k;
    const flicker = 1 + 0.025 * Math.sin(time * 7.3) + 0.018 * Math.sin(time * 12.9 + 1.3);
    const base = Math.min(W, H) * (touch ? 0.36 : 0.26) * flicker;
    t.r = (base + dawn * Math.hypot(W, H) * 1.4) * t.on;

    if (!active) {
      glow.style.opacity = '0';
      return;
    }
    section.style.setProperty('--mr', `${t.r.toFixed(1)}px`);
    section.style.setProperty('--dawn', dawn.toFixed(3));
    for (const el of lit) {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${(t.x - r.left).toFixed(1)}px`);
      el.style.setProperty('--my', `${(t.y - r.top).toFixed(1)}px`);
    }
    glow.style.transform = `translate3d(${t.x.toFixed(1)}px, ${t.y.toFixed(1)}px, 0)`;
    glow.style.opacity = String((t.on * (1 - dawn)).toFixed(3));
  };
  return t;
}
