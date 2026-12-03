// La fachada de Casa Näwi, vectorizada de su propio dibujo (no redibujada): src/art/facade.svg.
// Unidades de fachada = px del dibujo original recortado (924 × 818).
import facadeUrl from './facade.svg?url';
import fieldUrl from './facade-field.png?url';

export const FACADE = { w: 924, h: 818 };

// El letrero dentro del dibujo: arco 442–482 × 63–120.5 · CASA 406–518.5 × 136–161 · NÄWI 386.5–538.5 × 179–213.5
export const SIGN_BOX = { x: 376, y: 52, w: 174, h: 172 };

// El logo pintado (unidades de logo) se convierte en el letrero: misma altura (cima del arco → base
// de NÄWI: 20 → 662 en el logo, 63 → 213.5 en el dibujo) y mismo eje vertical (321.5 ↔ 462).
const K = (662 - 20) / (213.5 - 63);
export const FACADE_IN_LOGO = { x: 321.5 - 462 * K, y: 20 - 63 * K, w: FACADE.w * K, h: FACADE.h * K, k: K };

// El menú: cuatro puertas, como los cuatro elementos. box = zona que se toca · label = centro de la
// etiqueta · glow = hueco que se ilumina por dentro · fly = punto hacia el que vuela la cámara.
export const ARCHES = [
  {
    id: 'historia',
    label: 'Nuestra historia',
    box: [372, 18, 552, 226],
    at: [462, 36],
    glow: 'M462 128m-112 0a112 84 0 1 0 224 0a112 84 0 1 0 -224 0Z',
    fly: [462, 120],
  },
  {
    id: 'servicios',
    label: 'Servicios',
    box: [90, 222, 354, 716],
    at: [222, 698],
    glow: 'M124 542V352A98 98 0 0 1 320 352V542Z',
    fly: [222, 400],
  },
  {
    id: 'reserva',
    label: 'Reserva',
    box: [366, 228, 558, 716],
    at: [462, 698],
    glow: 'M396 626V318A66 66 0 0 1 528 318V626Z',
    fly: [462, 440],
    main: true,
  },
  {
    id: 'contacto',
    label: 'Contacto',
    box: [570, 222, 836, 716],
    at: [703, 698],
    glow: 'M604 542V352A99 99 0 0 1 802 352V542Z',
    fly: [703, 400],
  },
];

// El SVG se pide una sola vez: lo usan el shader (como imagen) y el menú (en línea, para animarlo)
let svgText = null;
export const loadFacadeSvg = () => (svgText ??= fetch(facadeUrl).then((r) => r.text()));

const loadImage = (src) =>
  new Promise((res, rej) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });

// Para el shader: la tinta rasterizada en un lienzo cuadrado (potencia de 2) y el campo de tiempos
export const loadFacadeTextures = async (size) => {
  const text = await loadFacadeSvg();
  const blobUrl = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
  const [art, field] = await Promise.all([loadImage(blobUrl), loadImage(fieldUrl)]);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.drawImage(art, 0, 0, size, size);
  URL.revokeObjectURL(blobUrl);
  const signUv = [SIGN_BOX.x / FACADE.w, SIGN_BOX.y / FACADE.h, (SIGN_BOX.x + SIGN_BOX.w) / FACADE.w, (SIGN_BOX.y + SIGN_BOX.h) / FACADE.h];
  const R = FACADE_IN_LOGO;
  return { ink: c, field, rect: [R.x, R.y, R.w, R.h], signUv };
};
