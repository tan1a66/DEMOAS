// "¿Y por qué Näwi?": una rueda de cuatro spicchi (tierra, agua, aire, fuego) que gira con el scroll.
// Se cuenta ce, ome, eyi, näwi: cada número trae su spicchio arriba, que crece y dibuja su elemento.
// La rueda nunca se queda quieta mientras se baja, pero se detiene casi en cada spicchio. Al final
// los cuatro se juntan, en equilibrio. Sin movimiento (o sin JS): la rueda quieta y la lista debajo.
const STEPS = 4.4; // 4 spicchi + el equilibrio
const HOLD = 0.6; // parte de cada paso en que la rueda casi se detiene
const DRIFT = 0.18; // cuánto gira aun en la pausa

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export const initNawi = ({ reduced }) => {
  const root = document.getElementById('nawi');
  if (!root || reduced) return { refresh() {} };
  root.classList.add('is-story');
  const track = root.querySelector('.nawi__track');
  const rot = root.querySelector('.wheel__rot');
  const ticks = root.querySelector('.wheel__ticks');
  const sps = [...root.querySelectorAll('.sp')];
  const zooms = sps.map((sp) => sp.querySelector('.sp__zoom'));
  const els = [...root.querySelectorAll('.el')];
  const counts = [...root.querySelectorAll('.nawi__count li')];
  const coda = root.querySelector('.nawi__coda');

  let current = -2;
  const set = (i) => {
    if (i === current) return;
    current = i;
    els.forEach((el, k) => el.classList.toggle('is-on', k === i));
    coda.classList.toggle('is-on', i === 4);
    root.classList.toggle('is-balanced', i === 4);
    counts.forEach((c, k) => {
      c.classList.toggle('is-on', k === i || i === 4);
      c.classList.toggle('is-past', k < i);
    });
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
    const vh = innerHeight;
    // llegando: la rueda entra girando y el primer spicchio crece cuando el escenario ya se ve
    const enter = ease(clamp01(1 - r.top / (vh * 0.6)));
    const s = clamp01(-r.top / Math.max(1, r.height - vh)) * STEPS;
    const k = Math.floor(s);
    const pos = Math.min(3, k + ease(clamp01((s - k - HOLD) / (1 - HOLD))));
    const balance = ease(clamp01((s - 3.7) / 0.45));

    const turn = (1 - DRIFT) * pos + DRIFT * (s - HOLD / 2);
    const angle = -90 * turn + (1 - enter) * 55;
    rot.style.transform = `rotate(${angle.toFixed(2)}deg)`;
    // la corona de tacas gira al revés, más despacio
    ticks.style.transform = `rotate(${(-angle * 0.35).toFixed(2)}deg)`;
    sps.forEach((sp, j) => {
      const near = clamp01(1 - Math.abs(pos - j) * 1.7) * enter;
      const z = near + (0.3 - near) * balance;
      const t = near + (1 - near) * balance;
      sp.style.setProperty('--t', t.toFixed(3));
      sp.style.setProperty('--z', z.toFixed(3));
      // crece desde el centro del spicchio (no desde el eje): se sale de la rueda y tapa a los vecinos
      zooms[j].style.transform = `translate(0px, ${(-6 * z).toFixed(2)}px) scale(${(1 + 0.3 * z).toFixed(4)})`;
    });

    if (balance > 0.5) set(4);
    else set(enter < 0.5 ? -1 : Math.round(pos));
  };
  const onScroll = () => {
    if (!raf) raf = requestAnimationFrame(measure);
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  return {
    // al volver a la página, los dibujos se trazan otra vez
    refresh() {
      sps.forEach((sp) => sp.classList.remove('is-drawn'));
      current = -2;
      onScroll();
    },
  };
};
