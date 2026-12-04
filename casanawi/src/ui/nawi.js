// Historia en una franja horizontal: se baja y la página corre de lado.
// Paneles: ¿Y por qué Casa? · ¿Y por qué Näwi? · Tierra · Agua · Aire · Fuego · equilibrio.
// La rueda de los cuatro elementos vive en el panel de Tierra: entra rodando desde la derecha, se
// queda y, con cada elemento que llega, gira y hace crecer su spicchio (que dibuja su elemento).
// Al final los cuatro se juntan y el sello de lacre del centro se vuelve a sellar.
// Sin movimiento (o sin JS): todo en columna y la rueda quieta.
const HOLD = 0.38; // parte de cada paso en que la franja se detiene (para leer)
const WHEEL_AT = 2; // panel de Tierra

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export const initNawi = ({ reduced }) => {
  const root = document.getElementById('hz');
  if (!root || reduced) return { refresh() {} };
  root.classList.add('is-story');
  const track = root.querySelector('.hz__track');
  const stage = root.querySelector('.hz__stage');
  const strip = root.querySelector('.hz__strip');
  const panels = [...root.querySelectorAll('.hz__panel')];
  const wheel = root.querySelector('.wheel');
  const rot = root.querySelector('.wheel__rot');
  const ticks = root.querySelector('.wheel__ticks');
  const sps = [...root.querySelectorAll('.sp')];
  const zooms = sps.map((sp) => sp.querySelector('.sp__zoom'));
  const bar = root.querySelector('.hz__bar');
  const last = panels.length - 1;

  let current = -2;
  const set = (i) => {
    if (i === current) return;
    current = i;
    root.classList.toggle('is-balanced', i === 4);
    if (i < 0 || i > 3) return;
    // el spicchio que crece va encima de los otros; su dibujo empieza en el cuadro siguiente
    const sp = sps[i];
    rot.append(sp);
    requestAnimationFrame(() => sp.classList.add('is-drawn'));
  };

  let raf = 0;
  const measure = () => {
    raf = 0;
    if (!track.offsetParent) return;
    const r = track.getBoundingClientRect();
    const vw = stage.clientWidth;
    const p = clamp01(-r.top / Math.max(1, r.height - innerHeight));
    const s = p * (last + HOLD);
    const k = Math.floor(s);
    const pos = Math.min(last, k + ease(clamp01((s - k - HOLD) / (1 - HOLD))));

    strip.style.transform = `translate3d(${(-pos * vw).toFixed(1)}px,0,0)`;
    panels.forEach((el, i) => {
      const o = Math.max(-1, Math.min(1, i - pos));
      el.style.setProperty('--o', o.toFixed(3));
      el.style.setProperty('--oa', Math.abs(o).toFixed(3));
    });
    bar.style.setProperty('--p', p.toFixed(3));

    // la rueda: llega con la franja (rodando) y desde Tierra se queda en su sitio
    const e = pos - WHEEL_AT; // -1…0 llega · 0…3 elementos · 3…4 equilibrio
    wheel.style.transform = `translate3d(${(Math.max(0, e) * vw).toFixed(1)}px,0,0)`;
    const D = wheel.clientWidth * (200 / 262);
    const roll = (vw / (Math.PI * D)) * 360;
    const step = Math.min(3, Math.max(0, e));
    const balance = ease(clamp01(e - 3));
    const angle = e < 0 ? -e * roll : -90 * step - 45 * balance;
    rot.style.transform = `rotate(${angle.toFixed(2)}deg)`;
    // la corona de tacas gira al revés, más despacio
    ticks.style.transform = `rotate(${(-angle * 0.35).toFixed(2)}deg)`;
    const arrived = clamp01(1 + e * 1.4);
    sps.forEach((sp, j) => {
      const near = clamp01(1 - Math.abs(step - j) * 1.7) * arrived;
      const z = near + (0.3 - near) * balance;
      const t = near + (1 - near) * balance;
      sp.style.setProperty('--t', t.toFixed(3));
      sp.style.setProperty('--z', z.toFixed(3));
      // crece desde el centro del spicchio: se sale de la rueda y tapa a los vecinos
      zooms[j].style.transform = `translate(0px, ${(-6 * z).toFixed(2)}px) scale(${(1 + 0.3 * z).toFixed(4)})`;
    });

    if (balance > 0.5) set(4);
    else set(e < -0.3 ? -1 : Math.round(step));
  };
  const onScroll = () => {
    if (!raf) raf = requestAnimationFrame(measure);
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  return {
    // al abrir la página: el arco de Casa se dibuja y los dibujos de la rueda se trazan otra vez
    refresh() {
      root.classList.remove('is-shown');
      sps.forEach((sp) => sp.classList.remove('is-drawn'));
      current = -2;
      onScroll();
      requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('is-shown')));
    },
  };
};
