// Pizzas flotantes de la hero, con profundidad:
// - 3 planos (cerca / medio / lejos): tamaño, nitidez, velocidad, opacidad y sombra distintos;
// - sombra suave (silueta desenfocada) que se desplaza con el movimiento, luz fija arriba;
// - rotación lenta + inclinación en perspectiva (rotateX / rotateY);
// - paralaje: ratón en escritorio, giroscopio en el teléfono (o movimiento automático lento);
// - nunca tapan el logo ni los botones (zonas protegidas);
// - siempre enteras: ninguna sale por los bordes de la hero (si no cabe, se hace más pequeña).
// Solo se animan transform y opacity; los filtros son estáticos y se pintan una sola vez.

import { gsap } from 'gsap';
import { meta, ratio, srcset, url } from '../img.js';

const LAYERS = {
  // Niente blur(): la profondità viene da misura, trasparenza, velocità e ombra.
  // (Su Safari un filtro blur su un elemento che si muove in 3D viene tagliato a rettangolo.)
  near: { size: 1, alpha: 1, speed: 1, par: 30, tilt: 12, shDist: 26, shAlpha: 0.34, z: 3, steam: true },
  mid: { size: 0.68, alpha: 0.95, speed: 0.7, par: 16, tilt: 9, shDist: 15, shAlpha: 0.26, z: 2 },
  far: { size: 0.44, alpha: 0.74, speed: 0.45, par: 7, tilt: 6, shDist: 8, shAlpha: 0.17, z: 1 },
};

// Posiciones (fracción de la hero). Todas son fotos reales recortadas (prod-01 … prod-08).
// Móvil vertical: la columna central ocupa todo el ancho, así que las pizzas viven en la
// franja de arriba (band 'top': y = fracción del espacio sobre el logo), a los lados del
// sello ('side': y = fracción de la hero) y en la franja de abajo ('bottom': fracción del
// espacio bajo la frase). Ninguna se corta: place() las encoge hasta que caben enteras.
// spin: solo las pizzas abiertas vistas desde arriba giran completas; las dobladas se mecen.
const SLOTS_MOBILE = [
  { img: 'prod-01', layer: 'near', x: 0.13, y: 0.5, band: 'top' },
  { img: 'prod-03', layer: 'far', x: 0.5, y: 0.45, band: 'top', spin: true },
  { img: 'prod-02', layer: 'near', x: 0.87, y: 0.5, band: 'top' },
  // debajo del ecuador del sello, donde el círculo deja más sitio a los lados
  { img: 'prod-06', layer: 'mid', x: 0.1, y: 0.4, band: 'side' },
  { img: 'prod-07', layer: 'mid', x: 0.9, y: 0.4, band: 'side' },
  { img: 'prod-04', layer: 'mid', x: 0.12, y: 0.5, band: 'bottom' },
  { img: 'prod-08', layer: 'far', x: 0.5, y: 0.55, band: 'bottom' },
  { img: 'prod-05', layer: 'mid', x: 0.88, y: 0.5, band: 'bottom' },
];
const SLOTS_WIDE = [
  { img: 'prod-01', layer: 'near', x: 0.15, y: 0.28 },
  { img: 'prod-04', layer: 'mid', x: 0.1, y: 0.73 },
  { img: 'prod-03', layer: 'far', x: 0.31, y: 0.1, spin: true },
  { img: 'prod-06', layer: 'near', x: 0.85, y: 0.7 },
  { img: 'prod-02', layer: 'mid', x: 0.87, y: 0.25 },
  { img: 'prod-08', layer: 'far', x: 0.68, y: 0.09 },
  { img: 'prod-05', layer: 'far', x: 0.28, y: 0.92 },
  { img: 'prod-07', layer: 'far', x: 0.71, y: 0.93 },
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Il sigillo segnaposto è rotondo: gli angoli del suo riquadro restano liberi per le pizze.
// Con il logo definitivo (se non è un cerchio) mettere false.
const LOGO_ROUND = true;
// distanza minima dal bordo della hero (px)
const EDGE = 4;

// Caja de layout (sin transforms) de un elemento respecto a la hero.
function layoutBox(el, root) {
  let x = 0;
  let y = 0;
  let n = el;
  while (n && n !== root) {
    x += n.offsetLeft;
    y += n.offsetTop;
    n = n.offsetParent;
  }
  return { l: x, t: y, r: x + el.offsetWidth, b: y + el.offsetHeight };
}

export function createPizzas({ root, hero, protect, reduceMotion }) {
  const isTouch = matchMedia('(hover: none) and (pointer: coarse)').matches;
  let W = 0;
  let H = 0;
  let items = [];
  let rects = [];
  let running = false;
  let started = false;
  let builds = 0;
  let mob = 1;
  const bands = { top: 0, bottom: 0 };
  let time = 0;
  let last = 0;
  const ptr = { x: 0, y: 0, tx: 0, ty: 0, mode: isTouch ? 'auto' : 'mouse' };
  const origin = { x: 0, y: 0 };

  function build() {
    builds++;
    const wide = W / H > 0.9 || W >= 900;
    const slots = wide ? SLOTS_WIDE : SLOTS_MOBILE;
    const base = wide ? clamp(Math.min(W * 0.2, H * 0.36), 200, 340) : clamp(Math.min(W * 0.3, H * 0.17), 90, 160);
    // En el teléfono todo se mueve menos: hay poco sitio alrededor del logo, y cada píxel de
    // movimiento es un píxel menos de pizza (tienen que caber enteras).
    mob = wide ? 1 : 0.15;
    root.innerHTML = '';
    items = slots.map((s, i) => {
      const L = LAYERS[s.layer];
      const ar = ratio(s.img); // ancho / alto
      // Mismo "peso" visual para todas: las alargadas un poco más anchas.
      const w = base * L.size * Math.sqrt(ar / 1.15);
      const h = w / ar;
      const el = document.createElement('div');
      el.className = `pz pz--${s.layer}`;
      // ombra già sfocata (scripts/optimize-assets.mjs), con margine --pad intorno alla sagoma
      const sh = meta(`${s.img}-sh`);
      el.style.cssText = `width:${w}px;height:${h}px;z-index:${L.z};--sa:${L.shAlpha};--pad:${sh ? sh.pad : 0}`;
      const pick = w > 300 ? 640 : 320;
      const src = url(s.img, pick);
      const set = srcset(s.img);
      const imgTag = `<img src="${src}" srcset="${set}" sizes="${Math.round(w)}px" alt="" draggable="false" decoding="async">`;
      el.innerHTML =
        `<div class="pz-sh">${sh ? `<img src="${url(`${s.img}-sh`, sh.widths[0])}" alt="" draggable="false" decoding="async">` : ''}</div>` +
        `<div class="pz-body">${imgTag}</div>` +
        (L.steam && !reduceMotion ? '<span class="pz-steam"><i></i><i></i><i></i></span>' : '');
      root.appendChild(el);
      const seed = i * 1.618;
      const spin = !!s.spin;
      return {
        el,
        sh: el.children[0],
        body: el.children[1],
        L,
        w,
        h,
        ar,
        sx: s.x * W,
        sy: slotY(s),
        x: s.x * W,
        y: slotY(s),
        amp: wide ? Math.min(W, H) * 0.035 * L.speed + 6 : Math.min(W, H) * 0.006 * L.speed + 2,
        par: L.par * mob,
        // en el teléfono la sombra cae más cerca (las pizzas son pequeñas y el sitio, poco)
        shDist: L.shDist * (wide ? 1 : 0.45),
        f: [0.11 + (i % 3) * 0.03, 0.07 + (i % 4) * 0.02, 0.09 + (i % 2) * 0.03, 0.05 + (i % 5) * 0.015].map((v) => v * (0.6 + L.speed * 0.6)),
        ph: [seed, seed * 2.1, seed * 3.7, seed * 5.3],
        // fotos reales: las dobladas casi derechas (la luz de la foto sigue siendo creíble)
        rot0: spin ? ((i * 47) % 360) - 180 : ((i * 37) % 44) - 22,
        spin,
        spinSpeed: (i % 2 ? 1 : -1) * (4 + L.speed * 6),
        wob: 7 + (i % 3) * 3,
        // Solo la primera maquetación (la de la intro) sale desde la pizza lanzada.
        k: started || builds > 1 ? 1 : 0,
        alpha: L.alpha,
      };
    });
  }

  function slotY(s) {
    if (s.band === 'top') return bands.top * s.y;
    if (s.band === 'bottom') return bands.bottom + (H - bands.bottom) * s.y;
    return s.y * H;
  }

  // Extensión (media caja) de una pieza girada `deg`, con margen interior (bordes transparentes).
  function extent(it, deg, k = 1) {
    const a = (deg * Math.PI) / 180;
    const c = Math.abs(Math.cos(a));
    const s = Math.abs(Math.sin(a));
    const hw = (it.w / 2) * 0.93 * k;
    const hh = (it.h / 2) * 0.93 * k;
    return [hw * c + hh * s, hw * s + hh * c];
  }

  // Empuja el centro (x, y) fuera de las zonas protegidas (rectángulos y, si es redondo, el sello).
  function resolve(x, y, ex, ey) {
    for (let pass = 0; pass < 3; pass++) {
      for (const R of rects) {
        if (R.circle) {
          // punto de la pieza más cercano al centro del sello
          const qx = clamp(R.cx, x - ex, x + ex);
          const qy = clamp(R.cy, y - ey, y + ey);
          let dx = qx - R.cx;
          let dy = qy - R.cy;
          let d = Math.hypot(dx, dy);
          if (d >= R.r) continue;
          if (d < 0.001) {
            dx = x - R.cx || 0.001;
            dy = y - R.cy;
            d = Math.hypot(dx, dy);
            const push = R.r + Math.max(ex, ey) - d;
            x += (dx / d) * push;
            y += (dy / d) * push;
          } else {
            x += (dx / d) * (R.r - d);
            y += (dy / d) * (R.r - d);
          }
          continue;
        }
        const ox = Math.min(x + ex - R.l, R.r - (x - ex));
        const oy = Math.min(y + ey - R.t, R.b - (y - ey));
        if (ox <= 0 || oy <= 0) continue;
        if (ox < oy) x += x < (R.l + R.r) / 2 ? -ox : ox;
        else y += y < (R.t + R.b) / 2 ? -oy : oy;
      }
    }
    return [x, y];
  }

  function hits(x, y, ex, ey) {
    return rects.some((R) => {
      if (R.circle) return Math.hypot(clamp(R.cx, x - ex, x + ex) - R.cx, clamp(R.cy, y - ey, y + ey) - R.cy) < R.r - 0.5;
      return x + ex > R.l + 0.5 && x - ex < R.r - 0.5 && y + ey > R.t + 0.5 && y - ey < R.b - 0.5;
    });
  }

  // Mantiene la pieza (y su sombra, que cae hacia abajo) dentro de la hero.
  function bound(x, y, ex, ey, it) {
    const sx = it.shDist * 0.5;
    const sb = it.shDist * 1.1;
    const x0 = EDGE + ex + sx;
    const x1 = W - EDGE - ex - sx;
    const y0 = EDGE + ey;
    const y1 = H - EDGE - ey - sb;
    return [x0 <= x1 ? clamp(x, x0, x1) : W / 2, y0 <= y1 ? clamp(y, y0, y1) : H / 2];
  }
  const fits = (x, y, ex, ey, it) => {
    const [bx, by] = bound(x, y, ex, ey, it);
    return Math.abs(bx - x) < 0.5 && Math.abs(by - y) < 0.5 && !hits(x, y, ex, ey);
  };

  function measure() {
    W = hero.clientWidth;
    H = hero.clientHeight;
    const wide = W / H > 0.9 || W >= 900;
    const pad = wide ? Math.max(10, W * 0.02) : 5;
    const boxes = protect.map((el) => el && layoutBox(el, hero)).filter(Boolean);
    bands.top = Math.min(...boxes.map((r) => r.t));
    bands.bottom = Math.max(...boxes.map((r) => r.b));
    rects = boxes.map((r, i) =>
      i === 0 && LOGO_ROUND
        ? { circle: true, cx: (r.l + r.r) / 2, cy: (r.t + r.b) / 2, r: (Math.min(r.r - r.l, r.b - r.t) / 2) * 0.97 + pad }
        : { l: r.l - pad, t: r.t - pad, r: r.r + pad, b: r.b + pad },
    );
  }

  // Coloca cada pieza: posición base ya alejada de las zonas protegidas y de los bordes con el
  // margen de su deriva + paralaje, para que el movimiento no las haga entrar ni salir nunca.
  // Si no cabe entera en su sitio, se reduce un poco y se vuelve a probar.
  function place() {
    for (const it of items) {
      const m = it.amp + it.par + 2;
      let fit = 1;
      for (let tries = 0; tries < 14; tries++) {
        const [ex, ey] = it.spin ? [it.w * 0.47 * fit, it.h * 0.47 * fit] : extent(it, Math.abs(it.rot0) + it.wob, fit);
        let [x, y] = [it.sx, it.sy];
        for (let pass = 0; pass < 4; pass++) {
          [x, y] = resolve(x, y, ex + m, ey + m);
          [x, y] = bound(x, y, ex + m, ey + m, it);
        }
        [it.x, it.y] = [x, y];
        if (fits(x, y, ex + m, ey + m, it)) break;
        fit *= 0.9;
      }
      if (fit < 1) {
        it.w *= fit;
        it.h *= fit;
        it.el.style.width = `${it.w}px`;
        it.el.style.height = `${it.h}px`;
      }
    }
  }

  function layout() {
    measure();
    build();
    place();
    render(0);
  }

  function render(dt) {
    time += dt;
    const t = time;
    // paralaje suavizado
    if (!reduceMotion) {
      if (ptr.mode === 'auto') {
        ptr.tx = Math.sin(t * 0.33) * 0.55;
        ptr.ty = Math.sin(t * 0.27 + 1) * 0.45;
      }
      const e = 1 - Math.exp(-dt * 4.5);
      ptr.x += (ptr.tx - ptr.x) * e;
      ptr.y += (ptr.ty - ptr.y) * e;
    }
    const lightX = W * 0.35;
    const lightY = -H * 0.5;
    for (const it of items) {
      const { L, f, ph } = it;
      const k = it.k;
      const move = reduceMotion ? 0 : 1;
      const dx = it.amp * (Math.sin(t * f[0] * 6.28 + ph[0]) * 0.65 + Math.sin(t * f[1] * 6.28 + ph[1]) * 0.35) * move;
      const dy = it.amp * (Math.cos(t * f[2] * 6.28 + ph[2]) * 0.65 + Math.sin(t * f[3] * 6.28 + ph[3]) * 0.35) * move;
      const px = ptr.x * it.par * move;
      const py = ptr.y * it.par * move;
      let angle = it.rot0 + (it.spin ? t * it.spinSpeed : Math.sin(t * 0.21 + ph[1]) * it.wob) * move;
      let cx = it.x + dx + px;
      let cy = it.y + dy + py;
      // red de seguridad: si algo entrara en una zona protegida o saliera por un borde, se corrige
      const [ex, ey] = it.spin ? [it.w * 0.47, it.h * 0.47] : extent(it, angle);
      [cx, cy] = resolve(cx, cy, ex, ey);
      [cx, cy] = bound(cx, cy, ex, ey, it);
      // intro: salen todas del punto donde explota la pizza lanzada
      let scale = 1;
      let alpha = it.alpha;
      if (k < 1) {
        cx = origin.x + (cx - origin.x) * k;
        cy = origin.y + (cy - origin.y) * k;
        scale = Math.max(0.001, k);
        angle += (1 - k) * 420;
        alpha *= Math.min(1, k * 2.2);
      }
      const tiltX = (Math.sin(t * 0.5 + ph[2]) * 0.35 - ptr.y) * L.tilt * move;
      const tiltY = (Math.cos(t * 0.4 + ph[3]) * 0.35 + ptr.x) * L.tilt * move;
      // sombra: alejada de la luz y menos desplazada por el paralaje (está "en el fondo")
      let vx = cx - lightX;
      let vy = cy - lightY;
      const len = Math.hypot(vx, vy) || 1;
      vx /= len;
      vy /= len;
      const sx = vx * it.shDist - px * 0.55;
      const sy = vy * it.shDist * 1.15 - py * 0.55;
      it.el.style.transform = `translate3d(${(cx - it.w / 2).toFixed(1)}px,${(cy - it.h / 2).toFixed(1)}px,0) scale(${scale.toFixed(3)})`;
      it.el.style.opacity = alpha.toFixed(3);
      it.sh.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0) rotate(${angle.toFixed(2)}deg) scale(0.97)`;
      it.body.style.transform = `perspective(900px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg) rotate(${angle.toFixed(2)}deg)`;
    }
  }

  const tick = () => {
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    render(dt);
  };

  function start() {
    if (running || reduceMotion) return;
    running = true;
    last = performance.now();
    gsap.ticker.add(tick);
  }
  function stop() {
    if (!running) return;
    running = false;
    gsap.ticker.remove(tick);
  }

  /* ---------- entrada: paralaje ---------- */

  if (!reduceMotion) {
    if (!isTouch) {
      window.addEventListener(
        'pointermove',
        (e) => {
          if (e.pointerType !== 'mouse') return;
          ptr.mode = 'mouse';
          ptr.tx = clamp((e.clientX / window.innerWidth) * 2 - 1, -1, 1);
          ptr.ty = clamp((e.clientY / window.innerHeight) * 2 - 1, -1, 1);
        },
        { passive: true },
      );
    } else {
      setupGyro(ptr);
    }
  }

  /* ---------- tamaño y visibilidad ---------- */

  let resizeT = 0;
  let lastW = 0;
  const onResize = () => {
    // En iPhone la barra de Safari cambia la altura al hacer scroll: solo re-maquetar si
    // cambia el ancho (giro) o la altura de forma importante.
    const w = hero.clientWidth;
    const h = hero.clientHeight;
    if (w === lastW && Math.abs(h - H) < 80) return;
    lastW = w;
    clearTimeout(resizeT);
    resizeT = setTimeout(layout, 120);
  };
  window.addEventListener('resize', onResize, { passive: true });
  lastW = hero.clientWidth;

  new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop()), { threshold: 0 }).observe(hero);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

  return {
    layout,
    start,
    items: () => items,
    // Pone las pizzas en el punto de partida (la pizza lanzada) para la intro.
    setOrigin(x, y) {
      origin.x = x;
      origin.y = y;
    },
    markStarted() {
      started = true;
      for (const it of items) it.k = 1;
    },
    renderNow: () => render(0),
  };
}

/* ---------- giroscopio (iPhone pide permiso con un toque) ---------- */

function setupGyro(ptr) {
  let base = null;
  let gotEvent = false;
  const onOrient = (e) => {
    if (e.beta == null || e.gamma == null) return;
    gotEvent = true;
    ptr.mode = 'gyro';
    const angle = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
    let x = e.gamma;
    let y = e.beta;
    if (angle === 90) [x, y] = [e.beta, -e.gamma];
    else if (angle === -90 || angle === 270) [x, y] = [-e.beta, e.gamma];
    if (!base) base = { x, y };
    // se re-centra despacio: no importa cómo sostengas el teléfono
    base.x += (x - base.x) * 0.01;
    base.y += (y - base.y) * 0.01;
    ptr.tx = clamp((x - base.x) / 18, -1, 1);
    ptr.ty = clamp((y - base.y) / 18, -1, 1);
  };
  const listen = () => {
    window.addEventListener('deviceorientation', onOrient, { passive: true });
    setTimeout(() => {
      if (!gotEvent) ptr.mode = 'auto';
    }, 1500);
  };
  const DOE = window.DeviceOrientationEvent;
  if (!DOE) return;
  if (typeof DOE.requestPermission === 'function') {
    // iOS 13+: solo se puede pedir dentro de un gesto del usuario.
    const ask = () => {
      window.removeEventListener('touchend', ask);
      window.removeEventListener('click', ask);
      DOE.requestPermission()
        .then((state) => state === 'granted' && listen())
        .catch(() => {});
    };
    window.addEventListener('touchend', ask, { passive: true });
    window.addEventListener('click', ask);
  } else {
    listen();
  }
}
