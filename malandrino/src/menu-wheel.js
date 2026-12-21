// La rueda del menú: una por categoría.
//
// Los platos (fotos reales recortadas, sin marco) están sobre un círculo. La sección se queda
// fija mientras se hace scroll y el scroll hace girar la rueda, con una parada por plato:
//   parada 0  la rueda entera, pequeña, alrededor del título de la categoría;
//   parada k  zoom sobre el plato k: grande y flotando despacio, con sus datos y "Agregar"
//             debajo (teléfono) o a la derecha (escritorio, el plato a la izquierda del nombre).
// Los vecinos quedan fuera de la pantalla en cada parada: ningún plato se ve cortado quieto.
//
// Todo se calcula a partir de un solo número, p (0 … N), que sale del scroll.

import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { meta, ratio, srcset, url } from './img.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const rad = (d) => (d * Math.PI) / 180;

export function createWheel({ root, items, onActive }) {
  const N = items.length;
  const STEP = 360 / N; // grados entre plato y plato
  const stage = root;
  const canvas = stage.querySelector('.wheel-dial');
  const ctx = canvas.getContext('2d');
  const intro = stage.querySelector('.wheel-intro');
  const probeT = stage.querySelector('.wheel-probe--t');
  const probeB = stage.querySelector('.wheel-probe--b');
  const infoBox = stage.querySelector('.wheel-info');
  const infos = [...infoBox.children];
  const dishes = [...stage.querySelectorAll('.dish')].map((el, i) => ({
    el,
    body: el.querySelector('.dish-body'),
    sh: el.querySelector('.dish-sh'),
    ar: ratio(`plato-${items[i].id}`),
    z: -1,
    tilt: Math.sin(i * 2.3 + 1) * 7, // inclinación propia en la vista de la rueda
    phase: i * 1.7,
  }));

  let G = null; // geometría (layout)
  let st = null;
  let target = 0;
  let pv = 0;
  let time = 0;
  let last = 0;
  let raf = 0;
  let visible = false;
  let active = -1;

  /* ---------------------------------------------------------------- geometría */

  function layout() {
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    const desktop = W >= 960;
    // espacio ocupado arriba (barra + pestañas) y abajo (botón de WhatsApp): lo dice el CSS
    const T = probeT.offsetHeight || 120;
    const B = probeB.offsetHeight || 24;

    // los datos del plato: el más alto de todos fija el espacio que ocupan
    let infoH = 0;
    for (const li of infos) infoH = Math.max(infoH, li.offsetHeight);
    infoBox.style.height = `${infoH}px`;

    let S1, F, R1, focusA, C0, R0, ex, ey, maxH;
    if (!desktop) {
      const zoneTop = T + 4;
      const zoneBot = H - B - infoH - 6;
      const zoneH = Math.max(120, zoneBot - zoneTop);
      // el plato es más ancho que alto (≈ 1,35:1): su alto visible es ≈ S1 / 1,35
      S1 = Math.min(W * 0.88, zoneH * 1.22, 520);
      maxH = zoneH * 0.9;
      F = { x: W / 2, y: zoneTop + zoneH / 2 };
      focusA = -90; // el plato activo está arriba de la rueda
      R1 = W * 1.3 + S1 * 0.3;
      const oTop = T + 8;
      const oBot = H - B - 8;
      C0 = { x: W / 2, y: (oTop + oBot) / 2 };
      R0 = Math.min(W * 0.355, (oBot - oTop) * 0.3);
      ex = 1;
      ey = clamp(((oBot - oTop) * 0.4) / R0, 1, 1.45); // pantalla vertical: rueda ovalada
      infoBox.style.top = `${H - B - infoH}px`;
    } else {
      const zoneH = H - T - B;
      S1 = Math.min(W * 0.42, zoneH * 1.05, 720);
      maxH = zoneH * 0.86;
      F = { x: Math.max(W * 0.29, S1 * 0.5 + 40), y: T + zoneH / 2 };
      focusA = 0; // el plato activo está a la derecha de la rueda, la rueda gira a su izquierda
      R1 = H * 1.05;
      C0 = { x: W / 2, y: T + zoneH / 2 };
      R0 = Math.min(W * 0.24, zoneH * 0.38);
      ex = clamp((W * 0.33) / R0, 1, 1.35); // pantalla horizontal: rueda ovalada a lo ancho
      ey = 1;
      infoBox.style.top = `${T + zoneH / 2 - infoH / 2}px`;
    }
    const s0 = Math.min(((TAU * R0) / N) * 0.86, R0 * (N < 6 ? 0.8 : 0.66));
    // con un número par de platos, la rueda empieza girada media parada: así queda libre
    // la franja central para el título
    const startA = -90 + (N % 2 === 0 ? STEP / 2 : 0);

    G = { W, H, desktop, S1, F, R1, focusA, C0, R0, ex, ey, s0, startA };

    // tamaño real de cada plato = el de la parada (S1); en las demás se escala hacia abajo.
    // Los platos redondos son más altos: en su parada se achican hasta caber en alto.
    for (const d of dishes) {
      d.el.style.width = `${S1}px`;
      d.el.style.height = `${S1 / d.ar}px`;
      d.fit = Math.min(1, maxH / (S1 / d.ar));
    }

    // el título va en la franja horizontal libre más alta entre los platos de la rueda
    const tw = intro.offsetWidth;
    const th = intro.offsetHeight;
    let above = -Infinity;
    let below = Infinity;
    for (let i = 0; i < N; i++) {
      const a = rad(startA + i * STEP);
      const x = R0 * ex * Math.cos(a);
      const y = R0 * ey * Math.sin(a);
      const hw = s0 / 2;
      const hh = s0 / dishes[i].ar / 2;
      if (Math.abs(x) - hw > tw / 2 + 6) continue; // no se cruza con el título
      if (y < 0) above = Math.max(above, y + hh);
      else below = Math.min(below, y - hh);
    }
    let cy = 0;
    if (Number.isFinite(above) && Number.isFinite(below)) cy = (above + below) / 2;
    G.intro = { x: C0.x - tw / 2, y: C0.y + cy - th / 2 };

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    G.dialKey = '';
    draw(pv, time, true);
  }

  /* ------------------------------------------------------------------ dibujo */

  function wheelAt(p) {
    const t = easeInOut(clamp(p, 0, 1));
    const a = Math.max(0, p - 1); // índice del plato activo (continuo)
    const R = G.R0 * (G.R1 / G.R0) ** t;
    const ex = lerp(G.ex, 1, t);
    const ey = lerp(G.ey, 1, t);
    const phi = lerp(G.startA, G.focusA, t); // ángulo del punto de enfoque
    const fo = {
      x: G.C0.x + G.R0 * G.ex * Math.cos(rad(G.startA)),
      y: G.C0.y + G.R0 * G.ey * Math.sin(rad(G.startA)),
    };
    const f = { x: lerp(fo.x, G.F.x, t), y: lerp(fo.y, G.F.y, t) };
    const C = { x: f.x - R * ex * Math.cos(rad(phi)), y: f.y - R * ey * Math.sin(rad(phi)) };
    return { t, a, R, ex, ey, rho: phi - a * STEP, C };
  }

  function draw(p, now, force = false) {
    if (!G) return;
    const w = wheelAt(p);
    const { t, a, R, ex, ey, rho, C } = w;

    // platos
    for (let i = 0; i < N; i++) {
      const d = dishes[i];
      const ang = rad(rho + i * STEP);
      let k = i - a;
      k -= Math.round(k / N) * N; // la rueda da la vuelta: el último es vecino del primero
      const ak = Math.abs(k);
      const focus = clamp(1 - ak, 0, 1);
      const size = lerp(G.s0, lerp(G.S1 * 0.5, G.S1 * d.fit, focus), t);
      const op = lerp(1, ak <= 1 ? 1 - 0.45 * ak : Math.max(0, 0.55 - (ak - 1) * 1.4), t);
      const x = C.x + R * ex * Math.cos(ang);
      const y = C.y + R * ey * Math.sin(ang);
      const sc = size / G.S1;
      // flota despacio: más el plato enfocado
      const lift = Math.sin(now * 0.8 + d.phase) * lerp(2.5, 7, focus * t);
      const rot = lerp(d.tilt, k * 24, t) + Math.sin(now * 0.45 + d.phase) * lerp(1.5, 3, focus * t);
      const hidden = op < 0.01;
      if (hidden !== d.hidden) {
        d.hidden = hidden;
        d.el.style.visibility = hidden ? 'hidden' : '';
      }
      if (hidden && !force) continue;
      d.el.style.opacity = op.toFixed(3);
      d.el.style.transform = `translate3d(${(x - G.S1 / 2).toFixed(1)}px,${(y - G.S1 / d.ar / 2).toFixed(1)}px,0) scale(${sc.toFixed(4)})`;
      d.body.style.transform = `translate3d(0,${(-lift / sc).toFixed(1)}px,0) rotate(${rot.toFixed(2)}deg)`;
      // la sombra se queda en la mesa: cuando el plato sube, se abre y se aclara
      const shk = 1 + lift * 0.006;
      d.sh.style.transform = `translate3d(0,${(G.S1 * 0.06).toFixed(1)}px,0) rotate(${(rot * 0.6).toFixed(2)}deg) scale(${shk.toFixed(3)})`;
      d.sh.style.opacity = (0.95 - lift * 0.03).toFixed(3);
      const z = Math.round(focus * 10) + 1;
      if (z !== d.z) {
        d.z = z;
        d.el.style.zIndex = z;
      }
    }

    // título de la categoría (parada 0)
    const io = 1 - smooth(0, 0.42, p);
    intro.style.opacity = io.toFixed(3);
    intro.style.visibility = io < 0.01 ? 'hidden' : '';
    intro.style.transform = `translate3d(${G.intro.x.toFixed(1)}px,${(G.intro.y - p * 40).toFixed(1)}px,0) scale(${(1 - p * 0.08).toFixed(3)})`;

    // datos del plato: entran desde abajo, salen hacia arriba
    const show = smooth(0.55, 1, p);
    for (let i = 0; i < N; i++) {
      const k = i - a;
      const op = show * clamp(1 - Math.abs(k) * 2.4, 0, 1);
      const li = infos[i];
      const on = op > 0.5;
      if (on !== li._on) {
        li._on = on;
        li.classList.toggle('is-on', on);
      }
      if (op < 0.005 && li._op < 0.005 && !force) continue;
      li._op = op;
      li.style.opacity = op.toFixed(3);
      li.style.transform = `translate3d(0,${(k * 28).toFixed(1)}px,0)`;
    }

    const now0 = p < 0.5 ? -1 : clamp(Math.round(a), 0, N - 1);
    if (now0 !== active) {
      active = now0;
      onActive?.(active);
    }

    drawDial(w, force);
  }

  // la rueda dibujada: doble filete y marcas como el bisel de un reloj (girando con los platos)
  function drawDial({ R, ex, ey, rho, C, t }, force) {
    const key = `${C.x.toFixed(1)},${C.y.toFixed(1)},${R.toFixed(1)},${rho.toFixed(2)},${ex.toFixed(3)},${ey.toFixed(3)}`;
    if (!force && key === G.dialKey) return;
    G.dialKey = key;
    const { W, H } = G;
    ctx.clearRect(0, 0, W, H);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(153, 77, 56, 0.34)';
    ctx.beginPath();
    ctx.ellipse(C.x, C.y, R * ex, R * ey, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(153, 77, 56, 0.18)';
    ctx.beginPath();
    ctx.ellipse(C.x, C.y, R * ex + 5, R * ey + 5, 0, 0, TAU);
    ctx.stroke();

    // marcas: 6 por parada, la de la parada es un rombo
    const SUB = 6;
    ctx.strokeStyle = 'rgba(153, 77, 56, 0.42)';
    ctx.fillStyle = 'rgba(153, 77, 56, 0.55)';
    ctx.beginPath();
    for (let j = 0; j < N * SUB; j++) {
      const a = rad(rho + (j * STEP) / SUB + STEP / 2); // entre plato y plato
      const cx = C.x + R * ex * Math.cos(a);
      const cy = C.y + R * ey * Math.sin(a);
      if (cx < -20 || cx > W + 20 || cy < -20 || cy > H + 20) continue;
      let nx = Math.cos(a) / ex;
      let ny = Math.sin(a) / ey;
      const nl = Math.hypot(nx, ny) || 1;
      nx /= nl;
      ny /= nl;
      if (j % SUB === 0) {
        const s = 3.2;
        ctx.moveTo(cx + nx * 2.5 + nx * s, cy + ny * 2.5 + ny * s);
        ctx.lineTo(cx + nx * 2.5 - ny * s, cy + ny * 2.5 + nx * s);
        ctx.lineTo(cx + nx * 2.5 - nx * s, cy + ny * 2.5 - ny * s);
        ctx.lineTo(cx + nx * 2.5 + ny * s, cy + ny * 2.5 - nx * s);
        ctx.closePath();
      } else {
        const len = j % (SUB / 2) === 0 ? 7 : 4;
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + nx * len, cy + ny * len);
      }
    }
    ctx.fill();
    ctx.stroke();
  }

  /* ------------------------------------------------------------------- bucle */

  function frame(ts) {
    raf = 0;
    const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016;
    last = ts;
    time += dt;
    pv += (target - pv) * (1 - Math.exp(-dt * 10));
    if (Math.abs(target - pv) < 0.0004) pv = target;
    draw(pv, time);
    if (visible) raf = requestAnimationFrame(frame);
  }
  function start() {
    if (raf || !visible) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  }

  const io = new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting;
      if (visible) start();
    },
    { rootMargin: '10% 0px' },
  );
  io.observe(stage);

  /* ------------------------------------------------------------------ scroll */

  const stepPx = () => window.innerHeight * (window.innerWidth >= 960 ? 0.72 : 0.62);
  st = ScrollTrigger.create({
    trigger: stage,
    start: 'top top',
    end: () => `+=${Math.round(N * stepPx())}`,
    pin: true,
    pinSpacing: true,
    anticipatePin: 1,
    invalidateOnRefresh: true,
    snap: {
      snapTo: 1 / N, // una parada por plato
      duration: { min: 0.3, max: 0.75 },
      delay: 0.08,
      ease: 'power2.inOut',
    },
    onUpdate: (self) => {
      target = self.progress * N;
      start();
    },
    onRefreshInit: () => {
      G = null;
    },
    onRefresh: (self) => {
      layout();
      target = self.progress * N;
      pv = target;
      draw(pv, time, true);
    },
  });

  // con el teclado: si el foco llega a los datos de otro plato, la rueda gira hasta él
  infoBox.addEventListener('focusin', (e) => {
    const li = e.target.closest('.winfo');
    const i = infos.indexOf(li);
    if (i < 0 || i === active) return;
    window.scrollTo({ top: stopTop(i + 1), behavior: 'smooth' });
  });

  // posición de scroll de la parada k (0 = la rueda entera)
  function stopTop(k) {
    return Math.round(st.start + ((st.end - st.start) * k) / N);
  }

  return {
    st,
    stopTop,
    dishEl: (id) => dishes[items.findIndex((it) => it.id === id)]?.el,
  };
}

// HTML de un plato de la rueda (foto recortada + sombra ya difuminada)
export function dishHTML(item, i) {
  const name = `plato-${item.id}`;
  const m = meta(name);
  const sh = meta(`${name}-sh`);
  return `
    <div class="dish" style="--pad:${sh ? sh.pad : 0}">
      <div class="dish-sh">${sh ? `<img src="${url(`${name}-sh`, sh.widths[0])}" alt="" draggable="false" decoding="async">` : ''}</div>
      <div class="dish-body">
        ${m ? `<img class="dish-img" src="${url(name, m.widths[m.widths.length - 1])}" srcset="${srcset(name)}" sizes="(min-width: 960px) 42vw, 88vw" width="${m.w}" height="${m.h}" alt="${item.nombre}" draggable="false" decoding="async"${i > 2 ? ' loading="lazy"' : ''}>` : ''}
      </div>
    </div>`;
}
