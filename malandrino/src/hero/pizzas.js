// Pizzas flotantes de la hero, con profundidad:
// - 3 planos (cerca / medio / lejos): tamaño, nitidez, velocidad, opacidad y sombra distintos;
// - sombra suave (silueta desenfocada) que se desplaza con el movimiento, luz fija arriba;
// - deriva, balanceo e inclinación en perspectiva (rotateX / rotateY) que no paran nunca;
// - levitación: suben y bajan despacio (la sombra se aleja y se aclara cuando suben);
// - cada poco una pizza "se lanza" hacia la cámara, como en las manos del pizzaiolo;
// - paralaje: ratón en escritorio, giroscopio en el teléfono (o movimiento automático lento);
// - nunca tapan el logo ni los botones (zonas protegidas);
// - siempre enteras: ninguna sale por los bordes de la hero, ni siquiera en el punto más
//   extremo de su movimiento (cada una busca el sitio libre donde cabe más grande).
// Solo se animan transform y opacity; los filtros son estáticos y se pintan una sola vez.

import { gsap } from 'gsap';
import { meta, ratio, srcset, url } from '../img.js';

const LAYERS = {
  // Niente blur(): la profondità viene da misura, trasparenza, velocità e ombra.
  // (Su Safari un filtro blur su un elemento che si muove in 3D viene tagliato a rettangolo.)
  near: { size: 1, alpha: 1, speed: 1, par: 34, tilt: 15, shDist: 26, shAlpha: 0.34, z: 3, steam: true },
  mid: { size: 0.76, alpha: 0.96, speed: 0.8, par: 20, tilt: 12, shDist: 16, shAlpha: 0.27, z: 2 },
  far: { size: 0.54, alpha: 0.82, speed: 0.62, par: 9, tilt: 9, shDist: 9, shAlpha: 0.18, z: 1 },
};

// Movimiento (solo transform y opacity, ver render()). En el teléfono, un poco más contenido:
// cada píxel de movimiento es un píxel menos de pizza (tienen que caber enteras).
//   lift:  levitación, escala ± (la pizza sube y baja)
//   hop:   salto hacia la cámara, escala extra en el punto más alto
//   swing: balanceo extra (grados) de las dobladas durante el salto
//   shLev / shHop: cuánto se aleja la sombra al subir
//   gap:   separación mínima entre pizzas en reposo
//   mMin / mLo: deriva mínima garantizada (px por lado) en la dirección con más sitio / en la otra
const MOTION = {
  wide: { lift: 0.035, hop: 0.065, swing: 10, shLev: 0.3, shHop: 0.45, gap: 16, mMin: 22, mLo: 12 },
  phone: { lift: 0.03, hop: 0.055, swing: 7, shLev: 0.22, shHop: 0.38, gap: 5, mMin: 10, mLo: 3 },
};
for (const m of Object.values(MOTION)) {
  m.sMax = 1 + m.lift + m.hop; // escala máxima: se reserva su sitio al colocarlas
  m.shMax = 1 + m.shLev + m.shHop;
}
const HOP_EVERY = 1.5; // s entre un salto y el siguiente (cada vez una pizza distinta)
const HOP_DUR = 1.6; // s que dura un salto
// La inclinación 3D acerca un borde a la cámara (perspectiva): un 2 % de margen.
const TILT_K = 1.02;

// Posiciones (fracción de la hero). Todas son fotos reales recortadas (prod-01 … prod-08).
// Móvil vertical: la columna central ocupa todo el ancho, así que las pizzas viven en la
// franja de arriba (band 'top': y = fracción del espacio sobre el logo), a los lados del
// sello ('side': y = fracción de la hero) y en la franja de abajo ('bottom': fracción del
// espacio bajo la frase). Ninguna se corta: place() las encoge hasta que caben enteras.
// spin: solo las pizzas abiertas vistas desde arriba giran completas; las dobladas se mecen.
// Las posiciones son solo el punto de partida: place() busca cerca el sitio libre donde cada
// pizza cabe más grande (en el teléfono, sobre todo las esquinas que deja el sello redondo).
const SLOTS_MOBILE = [
  { img: 'prod-01', layer: 'near', x: 0.15, y: 0.6, band: 'top' },
  { img: 'prod-03', layer: 'far', x: 0.5, y: 0.4, band: 'top', spin: true },
  { img: 'prod-02', layer: 'near', x: 0.85, y: 0.6, band: 'top' },
  // debajo del ecuador del sello, donde el círculo deja más sitio a los lados
  { img: 'prod-06', layer: 'mid', x: 0.13, y: 0.4, band: 'side' },
  { img: 'prod-07', layer: 'mid', x: 0.87, y: 0.4, band: 'side' },
  { img: 'prod-04', layer: 'mid', x: 0.13, y: 0.5, band: 'bottom' },
  { img: 'prod-08', layer: 'far', x: 0.5, y: 0.55, band: 'bottom' },
  { img: 'prod-05', layer: 'mid', x: 0.87, y: 0.5, band: 'bottom' },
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
  let M = MOTION.wide;
  const bands = { top: 0, bottom: 0 };
  let time = 0;
  let last = 0;
  const ptr = { x: 0, y: 0, tx: 0, ty: 0, mode: isTouch ? 'auto' : 'mouse' };
  const origin = { x: 0, y: 0 };

  function build() {
    builds++;
    const wide = W / H > 0.9 || W >= 900;
    const slots = wide ? SLOTS_WIDE : SLOTS_MOBILE;
    // tamaño deseado; place() lo reduce solo si en ningún sitio cercano cabe entera
    const base = wide ? clamp(Math.min(W * 0.235, H * 0.42), 220, 400) : clamp(Math.min(W * 0.36, H * 0.2), 100, 190);
    // En el teléfono el paralaje es más corto: hay poco sitio alrededor del logo.
    mob = wide ? 1 : 0.4;
    M = wide ? MOTION.wide : MOTION.phone;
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
      // en el teléfono el recorrido es más corto, así que un poco más deprisa
      const sp = (0.75 + L.speed * 0.35) * (wide ? 1 : 1.3);
      return {
        el,
        // silueta real (envolvente convexa, de scripts/optimize-assets.mjs)
        hull: meta(s.img)?.hull || null,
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
        // deriva (x / y) y paralaje: place() los ajusta al sitio libre que tiene cada una
        ax: 0,
        ay: 0,
        par: 0,
        // en el teléfono la sombra cae más cerca (las pizzas son pequeñas y el sitio, poco)
        shDist: L.shDist * (wide ? 1 : 0.36),
        // frecuencias de la deriva (Hz): ciclos de 5-9 s, distintos para cada pizza
        f: [0.12 + (i % 3) * 0.025, 0.075 + (i % 4) * 0.02, 0.105 + (i % 2) * 0.03, 0.06 + (i % 5) * 0.015].map((v) => v * sp),
        ph: [seed, seed * 2.1, seed * 3.7, seed * 5.3],
        // fotos reales: las dobladas casi derechas (la luz de la foto sigue siendo creíble)
        rot0: spin ? ((i * 47) % 360) - 180 : wide ? ((i * 37) % 36) - 18 : ((i * 37) % 17) - 8,
        spin,
        spinSpeed: (i % 2 ? 1 : -1) * (10 + L.speed * 8),
        // balanceo: amplitud (grados) y velocidad (rad/s, un vaivén cada 8-11 s)
        wob: wide ? 9 + (i % 3) * 3 : 7 + (i % 3) * 1.5,
        wr: (0.58 + (i % 4) * 0.08) * sp,
        // levitación (un ciclo cada 5-7 s) e inclinación 3D
        wl: 0.95 + (i % 3) * 0.18,
        wt: [0.75 + (i % 3) * 0.12, 0.62 + (i % 4) * 0.1],
        persp: Math.max(260, w * 2.8),
        hopAt: -99,
        hopDir: i % 2 ? 1 : -1,
        hidden: false,
        // Solo la primera maquetación (la de la intro) sale desde la pizza lanzada.
        k: started || builds > 1 ? 1 : 0,
        alpha: L.alpha,
      };
    });
    items.forEach(setSilhouette);
  }

  function setSilhouette(it) {
    it.sil = silhouette(it);
    it.silF = Float32Array.from(it.sil.flat());
  }

  function slotY(s) {
    if (s.band === 'top') return bands.top * s.y;
    if (s.band === 'bottom') return bands.bottom + (H - bands.bottom) * s.y;
    return s.y * H;
  }

  // Separación de las muestras del contorno (px): 3 px en el teléfono, algo más en las pizzas
  // grandes del escritorio. Los choques con el sello dejan media separación de margen.
  const spacing = (it) => Math.max(3, Math.min(it.w, it.h) / 45);

  // Silueta de la pizza en px (sin girar), con las aristas largas subdivididas: así un borde
  // recto (el doblez del panuozzo) también cuenta en los choques con el sello.
  function silhouette(it) {
    const sp = spacing(it);
    const H = it.hull || [[-0.465, -0.465], [0.465, -0.465], [0.465, 0.465], [-0.465, 0.465]];
    const pts = [];
    for (let i = 0; i < H.length; i++) {
      const [u0, v0] = H[i];
      const [u1, v1] = H[(i + 1) % H.length];
      const x0 = u0 * it.w;
      const y0 = v0 * it.h;
      const x1 = u1 * it.w;
      const y1 = v1 * it.h;
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / sp));
      for (let j = 0; j < n; j++) pts.push([x0 + ((x1 - x0) * j) / n, y0 + ((y1 - y0) * j) / n]);
    }
    return pts;
  }

  // Puntos de la silueta girada `deg` y escalada `k` (más el margen de la perspectiva 3D).
  function pose(it, deg, k) {
    const a = (deg * Math.PI) / 180;
    const c = Math.cos(a) * k * TILT_K;
    const s = Math.sin(a) * k * TILT_K;
    return it.sil.map(([x, y]) => [x * c - y * s, x * s + y * c]);
  }

  // Extensión (media caja) de una pieza girada `deg` y escalada `k`.
  function extent(it, deg, k = 1) {
    let mx = 0;
    let my = 0;
    for (const [x, y] of pose(it, deg, k)) {
      mx = Math.max(mx, Math.abs(x));
      my = Math.max(my, Math.abs(y));
    }
    return [mx, my];
  }

  // Envolvente convexa de una nube de puntos (cadena monótona).
  function convex(pts) {
    const P = [...pts].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (list) => {
      const out = [];
      for (const q of list) {
        while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop();
        out.push(q);
      }
      out.pop();
      return out;
    };
    return [...half(P), ...half(P.reverse())];
  }

  // Todo el espacio que barre la pizza en su movimiento (todos los ángulos del balanceo y del
  // salto, escala máxima), como contorno denso + media caja. `fit` es su tamaño relativo.
  function envelope(it, fit) {
    const k = fit * M.sMax;
    let ring;
    if (it.spin) {
      let r = 0;
      for (const [x, y] of it.sil) r = Math.max(r, Math.hypot(x, y));
      r *= k * TILT_K;
      ring = Array.from({ length: 48 }, (_, j) => [r * Math.cos((j * Math.PI) / 24), r * Math.sin((j * Math.PI) / 24)]);
    } else {
      const range = it.wob + M.swing;
      const cloud = [];
      for (let j = 0; j <= 12; j++) cloud.push(...pose(it, it.rot0 - range + (range * j) / 6, k));
      ring = convex(cloud);
    }
    // contorno denso
    const sp = spacing(it) * fit;
    const pts = [];
    for (let i = 0; i < ring.length; i++) {
      const [x0, y0] = ring[i];
      const [x1, y1] = ring[(i + 1) % ring.length];
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / sp));
      for (let j = 0; j < n; j++) pts.push([x0 + ((x1 - x0) * j) / n, y0 + ((y1 - y0) * j) / n]);
    }
    let ex = 0;
    let ey = 0;
    for (const [x, y] of pts) {
      ex = Math.max(ex, Math.abs(x));
      ey = Math.max(ey, Math.abs(y));
    }
    return { ex, ey, pts, tol: sp / 2 };
  }

  // ¿Queda el contorno `pts` (en (x, y), con una deriva de ±mx / ±my) fuera del sello?
  // Se mide con la silueta real: una pizza redonda puede acercarse al sello por la esquina
  // de su caja, que está vacía.
  function clearOfSeal(x, y, env, mx, my, R) {
    const { pts } = env;
    const r2 = (R.r + env.tol) ** 2;
    const cx = R.cx - x;
    const cy = R.cy - y;
    for (const [px, py] of pts) {
      const dx = Math.max(Math.abs(cx - px) - mx, 0);
      const dy = Math.max(Math.abs(cy - py) - my, 0);
      if (dx * dx + dy * dy < r2) return false;
    }
    return true;
  }

  // Red de seguridad de cada fotograma: empuja el centro (x, y) fuera de las zonas protegidas.
  // P: silueta plana [x0, y0, x1, y1, …]; kc / ks: su giro y escala actuales (coseno / seno ya
  // multiplicados por la escala); ex / ey: su media caja.
  function resolve(x, y, ex, ey, P, kc, ks) {
    for (let pass = 0; pass < 3; pass++) {
      for (const R of rects) {
        if (R.circle) {
          // la caja ni lo roza: nada que hacer
          const qx = clamp(R.cx, x - ex, x + ex);
          const qy = clamp(R.cy, y - ey, y + ey);
          if (Math.hypot(qx - R.cx, qy - R.cy) >= R.r) continue;
          // punto de la silueta más cercano al centro del sello
          let best = Infinity;
          let bx = 0;
          let by = 0;
          for (let j = 0; j < P.length; j += 2) {
            const vx = x + P[j] * kc - P[j + 1] * ks - R.cx;
            const vy = y + P[j] * ks + P[j + 1] * kc - R.cy;
            const d = vx * vx + vy * vy;
            if (d < best) {
              best = d;
              bx = vx;
              by = vy;
            }
          }
          best = Math.sqrt(best);
          if (best >= R.r) continue;
          const d = best || 0.001;
          x += (bx / d) * (R.r - best);
          y += (by / d) * (R.r - best);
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

  // Mantiene la pieza (y su sombra, que cae hacia abajo) dentro de la hero.
  function bound(x, y, ex, ey, it, shf = M.shMax) {
    const sx = it.shDist * 0.5 * shf;
    const sb = it.shDist * 1.1 * shf;
    const x0 = EDGE + ex + sx;
    const x1 = W - EDGE - ex - sx;
    const y0 = EDGE + ey;
    const y1 = H - EDGE - ey - sb;
    return [x0 <= x1 ? clamp(x, x0, x1) : W / 2, y0 <= y1 ? clamp(y, y0, y1) : H / 2];
  }

  // ¿Cabe la envolvente `env` en (x, y), con una deriva de ±mx / ±my, sin salir de la hero ni
  // tocar ninguna zona protegida?
  function fits(x, y, env, mx, my, it) {
    const ex = env.ex + mx;
    const ey = env.ey + my;
    const [bx, by] = bound(x, y, ex, ey, it);
    if (Math.abs(bx - x) > 0.01 || Math.abs(by - y) > 0.01) return false;
    for (const R of rects) {
      if (R.circle) {
        const qx = clamp(R.cx, x - ex, x + ex);
        const qy = clamp(R.cy, y - ey, y + ey);
        if (Math.hypot(qx - R.cx, qy - R.cy) >= R.r + env.tol) continue;
        if (!clearOfSeal(x, y, env, mx, my, R)) return false;
        continue;
      }
      if (x + ex > R.l && x - ex < R.r && y + ey > R.t && y - ey < R.b) return false;
    }
    return true;
  }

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

  // Coloca cada pieza. Busca, cerca de su posición de partida, el sitio libre donde cabe más
  // grande con todo su movimiento (balanceo, levitación, salto) sin tocar zonas protegidas,
  // bordes ni otras pizzas; luego la centra en ese hueco y usa el sitio que sobra para la
  // deriva y el paralaje. Si no cabe en ningún sitio ni pequeña, se oculta.
  function place() {
    const wide = W / H > 0.9 || W >= 900;
    const { gap, mMin, mLo } = M;
    const cap = wide ? Math.min(W, H) * 0.05 + 8 : Math.min(W, H) * 0.035 + 6; // deriva máxima
    const step = Math.max(4, Math.round(Math.min(W, H) / 80));
    const reach = wide ? Math.min(W, H) * 0.34 : W * 0.36;
    const placed = [];
    const clash = (x, y, rx, ry) =>
      placed.some((p) => Math.abs(p.x - x) < p.rx + rx + gap && Math.abs(p.y - y) < p.ry + ry + gap);
    const order = items.map((_, i) => i).sort((a, b) => items[b].w - items[a].w);
    for (const i of order) {
      const it = items[i];
      const cands = [];
      for (let y = EDGE; y <= H - EDGE; y += step) {
        for (let x = EDGE; x <= W - EDGE; x += step) {
          const d = Math.hypot(x - it.sx, (y - it.sy) * 1.2);
          if (d <= reach) cands.push([d, x, y]);
        }
      }
      cands.sort((p, q) => p[0] - q[0]);
      // ¿Hay sitio para el tamaño 0,94^n? Devuelve el candidato más cercano a su posición.
      const probe = (n, strict) => {
        const fit = 0.94 ** n;
        const env = envelope(it, fit);
        const [rx, ry] = extent(it, it.rot0, fit);
        for (const [, x, y] of cands) {
          if (strict && clash(x, y, rx, ry)) continue;
          // deriva mínima: amplia en una dirección (la que tenga sitio), corta en la otra
          const m = fits(x, y, env, mMin, mLo, it) ? [mMin, mLo] : fits(x, y, env, mLo, mMin, it) ? [mLo, mMin] : null;
          if (m) return { x, y, fit, env, rx, ry, strict, m };
        }
        return null;
      };
      // el tamaño más grande que cabe (búsqueda binaria: si cabe grande, cabe más pequeña);
      // primero sin tocar a las demás, y si no hay manera, se permite que se crucen un poco
      let spot = null;
      for (const strict of [true, false]) {
        const nMax = strict ? 12 : 19;
        spot = probe(nMax, strict);
        if (!spot) continue;
        let lo = 0;
        let hi = nMax;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          const sp = probe(mid, strict);
          if (sp) {
            hi = mid;
            spot = sp;
          } else lo = mid + 1;
        }
        break;
      }
      if (!spot) {
        it.hidden = true;
        it.el.style.display = 'none';
        continue;
      }
      let { x, y } = spot;
      const { env, rx, ry } = spot;
      const lim = cap + it.L.par * mob + 2;
      const [m0x, m0y] = spot.m;
      const free = (px, py) => fits(px, py, env, m0x, m0y, it) && (!spot.strict || !clash(px, py, rx, ry));
      // hueco libre a cada lado: se centra en él y lo que sobra es movimiento
      const st = wide ? 2 : 1;
      const room = (dx, dy) => {
        let n = 0;
        while (n < lim && free(x + dx * (n + st), y + dy * (n + st))) n += st;
        return n;
      };
      const [l, r] = [room(-1, 0), room(1, 0)];
      x += (r - l) / 2;
      const [u, d] = [room(0, -1), room(0, 1)];
      y += (d - u) / 2;
      let mx = m0x + Math.min(l + r, 2 * lim) / 2;
      let my = m0y + Math.min(u + d, 2 * lim) / 2;
      // la deriva mueve en x e y a la vez: comprobar también las esquinas de su recorrido
      const all = () => fits(x, y, env, mx, my, it) && (!spot.strict || !clash(x, y, rx + mx - m0x, ry + my - m0y));
      while (!all() && (mx > m0x || my > m0y)) {
        mx = Math.max(m0x, mx - st);
        my = Math.max(m0y, my - st);
      }
      it.x = x;
      it.y = y;
      it.par = Math.min(it.L.par * mob, Math.min(mx, my) * 0.45);
      it.ax = clamp(mx - it.par - 2, 0, cap);
      it.ay = clamp(my - it.par - 2, 0, cap);
      if (spot.fit < 1) {
        it.w *= spot.fit;
        it.h *= spot.fit;
        it.persp = Math.max(260, it.w * 2.8);
        it.el.style.width = `${it.w}px`;
        it.el.style.height = `${it.h}px`;
        setSilhouette(it);
      }
      placed.push({ x, y, rx, ry });
    }
  }

  function layout() {
    measure();
    build();
    place();
    render(0);
  }

  let hopClock = 1.2;
  const easeInOut = (u) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);

  function render(dt) {
    time += dt;
    const t = time;
    const move = reduceMotion ? 0 : 1;
    // paralaje suavizado
    if (!reduceMotion) {
      if (ptr.mode === 'auto') {
        ptr.tx = Math.sin(t * 0.45) * 0.6;
        ptr.ty = Math.sin(t * 0.37 + 1) * 0.5;
      }
      const e = 1 - Math.exp(-dt * 4.5);
      ptr.x += (ptr.tx - ptr.x) * e;
      ptr.y += (ptr.ty - ptr.y) * e;
    }
    // salto: cada HOP_EVERY s (más o menos) una pizza distinta se lanza hacia la cámara
    if (!reduceMotion && started && dt > 0) {
      hopClock -= dt;
      if (hopClock <= 0) {
        hopClock = HOP_EVERY * (0.8 + Math.random() * 0.4);
        const pool = items.filter((it) => !it.hidden && t - it.hopAt > HOP_DUR + 2.5);
        if (pool.length) pool[(Math.random() * pool.length) | 0].hopAt = t;
      }
    }
    const lightX = W * 0.35;
    const lightY = -H * 0.5;
    for (const it of items) {
      if (it.hidden) continue;
      const { L, f, ph } = it;
      const k = it.k;
      const dx = it.ax * (Math.sin(t * f[0] * 6.28 + ph[0]) * 0.65 + Math.sin(t * f[1] * 6.28 + ph[1]) * 0.35) * move;
      const dy = it.ay * (Math.cos(t * f[2] * 6.28 + ph[2]) * 0.65 + Math.sin(t * f[3] * 6.28 + ph[3]) * 0.35) * move;
      const px = ptr.x * it.par * move;
      const py = ptr.y * it.par * move;
      // levitación (0 abajo … 1 arriba) y salto (campana suave 0 → 1 → 0)
      const lev = move ? 0.5 + 0.5 * Math.sin(t * it.wl + ph[0] * 1.3) : 0.5;
      const u = (t - it.hopAt) / HOP_DUR;
      const inHop = u > 0 && u < 1;
      const hop = inHop ? Math.sin(Math.PI * u) ** 2 : 0;
      // en el salto la abierta da una vuelta entera; las dobladas se balancean
      const turn = !inHop ? 0 : it.spin ? 360 * easeInOut(u) : M.swing * it.hopDir * Math.sin(2 * Math.PI * u) * Math.sin(Math.PI * u);
      let angle = it.rot0 + (it.spin ? t * it.spinSpeed : Math.sin(t * it.wr + ph[1]) * it.wob) * move + turn;
      const sc = 1 + M.lift * (2 * lev - 1) + M.hop * hop;
      const shf = 1 + M.shLev * lev + M.shHop * hop;
      let cx = it.x + dx + px;
      let cy = it.y + dy + py;
      // red de seguridad con la postura real: si algo entrara en una zona protegida o saliera
      // por un borde, se corrige
      const ar = (angle * Math.PI) / 180;
      const kc = Math.cos(ar) * sc * TILT_K;
      const ks = Math.sin(ar) * sc * TILT_K;
      const P = it.silF;
      let ex = 0;
      let ey = 0;
      for (let j = 0; j < P.length; j += 2) {
        const qx = Math.abs(P[j] * kc - P[j + 1] * ks);
        const qy = Math.abs(P[j] * ks + P[j + 1] * kc);
        if (qx > ex) ex = qx;
        if (qy > ey) ey = qy;
      }
      [cx, cy] = resolve(cx, cy, ex, ey, P, kc, ks);
      [cx, cy] = bound(cx, cy, ex, ey, it, shf);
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
      // inclinación 3D: vaivén propio + paralaje + un gesto hacia la cámara en el salto
      const tiltX = clamp(Math.sin(t * it.wt[0] + ph[2]) * 0.6 - ptr.y - hop * 0.7, -1.3, 1.3) * L.tilt * move;
      const tiltY = clamp(Math.cos(t * it.wt[1] + ph[3]) * 0.6 + ptr.x + hop * 0.5 * it.hopDir, -1.3, 1.3) * L.tilt * move;
      // sombra: alejada de la luz, más lejos y más clara cuanto más sube la pizza,
      // y menos desplazada por el paralaje (está "en el fondo")
      let vx = cx - lightX;
      let vy = cy - lightY;
      const len = Math.hypot(vx, vy) || 1;
      vx /= len;
      vy /= len;
      const sx = vx * it.shDist * shf - px * 0.55;
      const sy = vy * it.shDist * 1.15 * shf - py * 0.55;
      const shScale = 0.97 + 0.04 * lev + 0.07 * hop;
      it.el.style.transform = `translate3d(${(cx - it.w / 2).toFixed(1)}px,${(cy - it.h / 2).toFixed(1)}px,0) scale(${scale.toFixed(3)})`;
      it.el.style.opacity = alpha.toFixed(3);
      it.sh.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0) rotate(${angle.toFixed(2)}deg) scale(${shScale.toFixed(3)})`;
      it.sh.style.opacity = (1 - 0.22 * lev - 0.4 * hop).toFixed(3);
      it.body.style.transform = `perspective(${it.persp.toFixed(0)}px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg) rotate(${angle.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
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
