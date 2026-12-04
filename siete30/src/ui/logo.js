// Logo de Siete 30 reconstruido en SVG (no había logo.png): "30" en Bodoni de alto contraste,
// una barra diagonal fina que atraviesa el cero (el gesto de EL CORTE), "SIETE" en oro dentro
// del 30 y "SALÓN BOUTIQUE" sobre una curva.
//
// La barra se calcula a partir de la caja real del "0" una vez cargada la fuente, así siempre
// pasa por su centro. El mismo ángulo se usa en la intro y en los cortes entre servicios.

export const CUT_ANGLE = 62; // grados sobre la horizontal (sube hacia la derecha)
const RAD = (CUT_ANGLE * Math.PI) / 180;
export const CUT_DIR = { x: Math.cos(RAD), y: -Math.sin(RAD) }; // en pantalla (y hacia abajo)

const VB = 1000;
const NUM_SIZE = 640;
const BASE = 640; // línea base de los números

let uid = 0;

// Partes del logo: { num } = los números, { siete, curve, slash } = el resto.
// `parts`: qué capas incluir (para la intro se dibujan por separado).
export const logoMarkup = ({ parts = ['num', 'slash', 'siete', 'curve'], cls = '', title = true, rim = false } = {}) => {
  const id = `lg${++uid}`;
  const has = (p) => parts.includes(p);
  return `
<svg class="logo ${cls}" viewBox="0 0 ${VB} ${VB}" ${title ? 'role="img" aria-label="Siete 30 Salón Boutique"' : 'aria-hidden="true"'} data-logo-id="${id}"${rim ? ` style="--logo-rim:url(#${id}-rim)"` : ''}>
  <defs>
    <linearGradient id="${id}-gold" gradientUnits="userSpaceOnUse" x1="200" y1="0" x2="800" y2="0">
      <stop offset="0" stop-color="#8E6B37"/>
      <stop offset="0.32" stop-color="#C9A66B"/>
      <stop offset="0.5" stop-color="#F6E3B4"/>
      <stop offset="0.68" stop-color="#C9A66B"/>
      <stop offset="1" stop-color="#8E6B37"/>
    </linearGradient>
    <linearGradient id="${id}-sweep" gradientUnits="userSpaceOnUse" x1="-700" y1="0" x2="-300" y2="0">
      <stop offset="0" stop-color="#FFF4D8" stop-opacity="0"/>
      <stop offset="0.5" stop-color="#FFF8E8" stop-opacity="1"/>
      <stop offset="1" stop-color="#FFF4D8" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="${id}-rim" gradientUnits="userSpaceOnUse" x1="150" y1="150" x2="850" y2="700">
      <stop offset="0" stop-color="#E8CB8E"/>
      <stop offset="0.5" stop-color="#7A5C2E"/>
      <stop offset="1" stop-color="#E8CB8E"/>
    </linearGradient>
    <path id="${id}-arc" d="M 214 726 A 330 330 0 0 0 786 726" fill="none"/>
    <filter id="${id}-glow" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="9"/>
    </filter>
  </defs>
  ${
    has('num')
      ? `<g class="logo__num">
    <text class="logo__3" x="300" y="${BASE}" font-size="${NUM_SIZE}" text-anchor="middle">3</text>
    <text class="logo__0" x="690" y="${BASE}" font-size="${NUM_SIZE}" text-anchor="middle">0</text>
  </g>`
      : ''
  }
  ${
    has('slash')
      ? `<g class="logo__slash">
    <line class="logo__slash-glow" x1="0" y1="0" x2="0" y2="0" filter="url(#${id}-glow)"/>
    <line class="logo__slash-line" x1="0" y1="0" x2="0" y2="0"/>
  </g>`
      : ''
  }
  ${
    has('siete')
      ? `<g class="logo__siete">
    <text class="logo__siete-base" x="500" y="420" text-anchor="middle" fill="url(#${id}-gold)">SIETE</text>
    <text class="logo__siete-sweep" x="500" y="420" text-anchor="middle" fill="url(#${id}-sweep)">SIETE</text>
  </g>`
      : ''
  }
  ${
    has('curve')
      ? `<text class="logo__curve" text-anchor="middle"><textPath href="#${id}-arc" startOffset="50%">SALÓN BOUTIQUE</textPath></text>`
      : ''
  }
</svg>`;
};

// Mide el "3" y el "0", los junta con un kerning elegante, centra el conjunto y traza la barra.
// Devuelve la geometría en coordenadas del viewBox (para alinear el corte de pantalla con el cero).
// `base`: geometría ya medida en otro SVG (para capas sin números, como la barra de la intro).
export const layoutLogo = (svg, base = null) => {
  const t3 = svg.querySelector('.logo__3');
  const t0 = svg.querySelector('.logo__0');
  const geo = base ? { ...base, zero: { ...base.zero } } : { zero: { x: 690, y: 420, h: 480, w: 330 }, slashLen: 620, vb: VB };
  if (t3 && t0) {
    try {
      t3.setAttribute('x', 0);
      t0.setAttribute('x', 0);
      const b3 = t3.getBBox();
      const b0 = t0.getBBox();
      const gap = -NUM_SIZE * 0.035;
      const total = b3.width + gap + b0.width;
      const left = (VB - total) / 2;
      const x3 = left + b3.width / 2;
      const x0 = left + b3.width + gap + b0.width / 2;
      t3.setAttribute('x', x3.toFixed(1));
      t0.setAttribute('x', x0.toFixed(1));
      const bb = t0.getBBox();
      geo.zero = { x: bb.x + bb.width / 2, y: bb.y + bb.height / 2, h: bb.height, w: bb.width };
      geo.top = Math.min(b3.y, bb.y);
      geo.bottom = Math.max(b3.y + b3.height, bb.y + bb.height);
    } catch {
      /* svg oculto: se queda la geometría por defecto */
    }
  }
  geo.slashLen = geo.zero.h * 1.32;
  const svgLines = svg.querySelectorAll('.logo__slash line');
  const hx = (CUT_DIR.x * geo.slashLen) / 2;
  const hy = (CUT_DIR.y * geo.slashLen) / 2;
  svgLines.forEach((l) => {
    l.setAttribute('x1', (geo.zero.x - hx).toFixed(1));
    l.setAttribute('y1', (geo.zero.y - hy).toFixed(1));
    l.setAttribute('x2', (geo.zero.x + hx).toFixed(1));
    l.setAttribute('y2', (geo.zero.y + hy).toFixed(1));
  });
  return geo;
};

// Monograma pequeño para la barra de navegación (mismo dibujo, sin curva).
export const navMark = () => logoMarkup({ parts: ['num', 'slash'], cls: 'logo--nav', title: false });
