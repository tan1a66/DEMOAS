// La fachada como menú: el dibujo en SVG (el mismo que dibuja el shader), cuatro puertas que se
// pueden tocar, la luz cálida que se enciende dentro del arco y el vuelo de la cámara hacia él.
import gsap from 'gsap';
import { ARCHES, FACADE, loadFacadeSvg } from '../art/facade.js';

const pct = (v, total) => `${((v / total) * 100).toFixed(3)}%`;

export const createFacadeNav = ({ root, reduced, isReady, go }) => {
  const box = root.querySelector('.facade__box');
  const art = root.querySelector('.facade__art');
  const links = [...root.querySelectorAll('.arch')];
  const rect = { x: 0, y: 0, w: 1, h: 1 };

  // cada puerta ocupa su zona del dibujo; la etiqueta, debajo del arco (la del letrero, encima)
  for (const a of links) {
    const z = ARCHES.find((x) => x.id === a.dataset.arch);
    const [x0, y0, x1, y1] = z.box;
    Object.assign(a.style, { left: pct(x0, FACADE.w), top: pct(y0, FACADE.h), width: pct(x1 - x0, FACADE.w), height: pct(y1 - y0, FACADE.h) });
    const label = a.querySelector('.arch__label');
    label.style.left = pct(z.at[0] - x0, x1 - x0);
    label.style.top = pct(z.at[1] - y0, y1 - y0);
  }

  // el dibujo en línea (así cada grupo se puede iluminar y engrosar) + la luz de cada hueco
  // (después de la primera pantalla: el dibujo pesa y no hace falta hasta el final de la apertura)
  const whenLoaded = document.readyState === 'complete' ? Promise.resolve() : new Promise((r) => addEventListener('load', r, { once: true }));
  whenLoaded.then(loadFacadeSvg).then((text) => {
    art.innerHTML = text;
    const svg = art.querySelector('svg');
    svg.setAttribute('focusable', 'false');
    svg.insertAdjacentHTML(
      'afterbegin',
      '<defs><radialGradient id="f-glow-g" cx="50%" cy="60%" r="62%">' +
        '<stop offset="0" stop-color="#F8DCA8" stop-opacity=".95"/><stop offset=".55" stop-color="#F1C88C" stop-opacity=".5"/>' +
        '<stop offset="1" stop-color="#ECC087" stop-opacity="0"/></radialGradient></defs>' +
        `<g class="f-glows">${ARCHES.map((z) => `<path class="f-glow" data-glow="${z.id}" d="${z.glow}" fill="url(#f-glow-g)"/>`).join('')}</g>`
    );
  });

  let hot = null;
  const setHot = (id) => {
    if (id === hot) return;
    hot = id;
    for (const z of ARCHES) root.classList.toggle(`hot-${z.id}`, z.id === id);
  };
  for (const a of links) {
    const id = a.dataset.arch;
    a.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && setHot(id));
    a.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && setHot(null));
    a.addEventListener('focus', () => setHot(id));
    a.addEventListener('blur', () => setHot(null));
    a.addEventListener('click', (e) => {
      e.preventDefault();
      if (!isReady()) return;
      setHot(id);
      go(id, 'facade');
    });
  }

  // vuelo: el punto del arco va al centro de la pantalla mientras la cámara se acerca
  const flyTo = (id) => {
    const z = ARCHES.find((x) => x.id === id);
    const px = (z.fly[0] / FACADE.w) * rect.w;
    const py = (z.fly[1] / FACADE.h) * rect.h;
    gsap.set(box, { transformOrigin: `${px}px ${py}px` });
    return { x: innerWidth / 2 - (rect.x + px), y: innerHeight / 2 - (rect.y + py), scale: 7.5 };
  };

  let shown = -1;
  let artK = -1;
  let uiK = -1;
  return {
    place(r) {
      Object.assign(rect, r);
      Object.assign(box.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
    },
    // art: opacidad del dibujo en SVG · ui: textos y etiquetas · on: la capa existe
    update({ art: a, ui, on }) {
      if (+on !== shown) {
        shown = +on;
        root.classList.toggle('is-on', !!on);
      }
      const ak = Math.round(a * 1000) / 1000;
      if (ak !== artK) {
        artK = ak;
        art.style.opacity = String(ak);
      }
      const uk = Math.round(ui * 1000) / 1000;
      if (uk !== uiK) {
        uiK = uk;
        root.style.setProperty('--ui', String(uk));
        root.classList.toggle('is-live', uk > 0.6);
      }
    },
    // will-change: el dibujo se rasteriza una vez y la cámara solo lo escala (sin redibujar 7× más grande)
    fly(id) {
      if (reduced) return Promise.resolve();
      box.style.willChange = 'transform';
      return gsap.to(box, { ...flyTo(id), duration: 1.15, ease: 'power3.in' }).then();
    },
    // de vuelta: se empieza dentro del arco y la cámara sale hasta ver la fachada entera
    unfly(id) {
      setHot(null);
      if (reduced || !id) {
        gsap.set(box, { clearProps: 'transform' });
        return Promise.resolve();
      }
      box.style.willChange = 'transform';
      gsap.set(box, flyTo(id));
      return gsap
        .to(box, { x: 0, y: 0, scale: 1, duration: 1.2, ease: 'power3.out', clearProps: 'transform' })
        .then(() => (box.style.willChange = ''));
    },
    reset() {
      setHot(null);
      gsap.set(box, { clearProps: 'transform' });
      box.style.willChange = '';
    },
  };
};
