// Preloader: contatore 0 -> 100 in tipografia enorme. A 100 il cerchio nero del logo
// si espande fino a riempire lo schermo: è l'ingresso del sito.
import { gsap } from 'gsap';

export function runPreloader({ tasks, reduced, minDuration = 2200 }) {
  const root = document.getElementById('preloader');
  const num = document.getElementById('preloader-num');
  const disc = root.querySelector('.preloader__disc');
  const hands = root.querySelector('.preloader__hands');
  const mark = root.querySelector('.preloader__mark');
  const start = performance.now();
  let done = 0;
  const total = tasks.length;
  const counter = { v: 0 };

  tasks.forEach((p) =>
    Promise.resolve(p)
      .catch(() => {})
      .finally(() => done++),
  );

  return new Promise((resolve) => {
    const finish = () => {
      if (reduced) {
        gsap.to(root, {
          autoAlpha: 0,
          duration: 0.4,
          onComplete: () => {
            root.remove();
            resolve();
          },
        });
        return;
      }
      // il cerchio si espande e copre tutto: si entra nel buio
      const r = mark.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const far = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy));
      const scale = (far * 2) / r.width + 0.2;
      const tl = gsap.timeline({
        onComplete: () => {
          root.remove();
          resolve();
        },
      });
      tl.to(num, { yPercent: -8, opacity: 0, duration: 0.6, ease: 'power3.in' }, 0.05)
        .to(root.querySelectorAll('.preloader__top, .preloader__label'), { opacity: 0, duration: 0.4 }, 0)
        .to(hands, { scale: 2.6, opacity: 0, duration: 1.0, ease: 'power3.in' }, 0.1)
        .to(disc, { scale, duration: 1.25, ease: 'expo.inOut' }, 0.15)
        .set(root, { backgroundColor: 'transparent' })
        .to(root, { opacity: 0, duration: 0.5, ease: 'power1.out' });
    };

    const tick = () => {
      const elapsed = performance.now() - start;
      const real = total ? done / total : 1;
      // il contatore segue il caricamento vero, ma con un tempo minimo (è un momento, non un'attesa)
      const timeCap = Math.min(1, elapsed / minDuration);
      const target = Math.min(real, timeCap) * 100;
      counter.v += (target - counter.v) * (reduced ? 1 : 0.09);
      if (target >= 100 && counter.v > 99.4) counter.v = 100;
      num.textContent = String(Math.floor(counter.v));
      if (counter.v >= 100) {
        num.textContent = '100';
        setTimeout(finish, reduced ? 0 : 260);
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
