// Menú: Malandrinos y Delicias Dulces, una categoría detrás de otra.
//
// Con animaciones: cada categoría es una RUEDA (menu-wheel.js). La sección se queda fija y
//   el scroll la hace girar, con una parada por plato: zoom sobre el plato, sus datos y "Agregar".
// Con movimiento reducido: lista vertical de tarjetas, sin movimiento.
// Las pestañas no cambian el contenido: llevan a la categoría y marcan dónde estás.
// Los platos son fotos reales recortadas (plato-[id].png), sin marco.

import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CATEGORIES, MENU } from './data/menu.js';
import { buyControl } from './cart-ui.js';
import { img, url } from './img.js';
import { createWheel, dishHTML } from './menu-wheel.js';

const pad = (n) => String(n).padStart(2, '0');

function metaHTML(item, i) {
  const meta = [`<span class="num">Nº ${pad(i + 1)}</span>`];
  if (item.especialidad)
    meta.push(`<span class="star"><img src="${url('logo', 360)}" width="20" height="20" alt="">★ Especialidad de la casa</span>`);
  if (item.vegetariano) meta.push('<span class="veg">Vegetariano</span>');
  return `<p class="card-meta">${meta.join('')}</p>`;
}

function textHTML(item) {
  return `
      <p class="card-ing">${item.ingredientes}</p>
      ${item.nota ? `<p class="card-nota">${item.nota}</p>` : ''}
      <div class="card-buy">
        <span class="price"><small>$</small>${item.precio}</span>
        ${buyControl(item)}
      </div>`;
}

// retrato del personaje; en las especialidades, con el sello de lacre en la esquina
const portrait = (item, sizes, seal = false) =>
  `<figure class="char-photo" aria-hidden="true">${img(`personaje-${item.id}`, { sizes })}${
    seal && item.especialidad ? `<span class="seal"><img src="${url('sello-cera', 320)}" width="320" height="320" alt="" decoding="async"></span>` : ''
  }</figure>`;

/* ------------------------------------------------------------------ la rueda */

function wheelHTML(cat, list) {
  return `
  <section class="cat wheel" id="cat-${cat.id}" data-cat="${cat.id}" aria-label="${cat.title}">
    <i class="wheel-probe wheel-probe--t" aria-hidden="true"></i><i class="wheel-probe wheel-probe--b" aria-hidden="true"></i>
    <canvas class="wheel-dial" aria-hidden="true"></canvas>
    <div class="wheel-dishes" aria-hidden="true">${list.map(dishHTML).join('')}</div>
    <div class="wheel-intro">
      <h3 class="cat-title">${cat.title}</h3>
      ${cat.note ? `<p class="cat-note">${cat.note}</p>` : ''}
      <p class="wheel-hint" aria-hidden="true"><span></span>Desliza</p>
    </div>
    <ol class="wheel-info">
      ${list
        .map(
          (item, i) => `
      <li class="winfo" data-id="${item.id}">
        <div class="winfo-head">
          <div>${metaHTML(item, i)}<h4 class="card-name">${item.nombre}</h4></div>
          ${portrait(item, '(min-width: 960px) 140px, 84px', true)}
        </div>
        ${textHTML(item)}
      </li>`,
        )
        .join('')}
    </ol>
  </section>`;
}

/* ---------------------------------------- lista (movimiento reducido) */

function listHTML(cat, list) {
  return `
  <section class="cat cat-list" id="cat-${cat.id}" data-cat="${cat.id}" aria-labelledby="cat-${cat.id}-t">
    <div class="cat-head">
      <h3 class="cat-title" id="cat-${cat.id}-t">${cat.title}</h3>
      ${cat.note ? `<p class="cat-note">${cat.note}</p>` : ''}
    </div>
    <ol class="track">
      ${list
        .map(
          (item, i) => `
      <li class="card" data-id="${item.id}">
        <div class="card-visual">
          <div class="card-dish">
            ${img(`plato-${item.id}`, { sizes: '(min-width: 960px) 34vw, 80vw', alt: item.nombre })}
            ${item.especialidad ? `<span class="seal stamped" aria-hidden="true"><img src="${url('sello-cera', 320)}" width="320" height="320" alt=""></span>` : ''}
          </div>
          <div class="card-char">${portrait(item, '(min-width: 960px) 22vw, 30vw')}</div>
        </div>
        <div class="card-info">
          ${metaHTML(item, i)}
          <h4 class="card-name">${item.nombre}</h4>
          ${textHTML(item)}
        </div>
      </li>`,
        )
        .join('')}
    </ol>
  </section>`;
}

/* ------------------------------------------------------------------ montaje */

export function initMenu({ reduce }) {
  const body = document.getElementById('menu-body');
  const tabs = [...document.querySelectorAll('#tabs button')];
  const ink = document.querySelector('.tab-ink');
  let current = '';

  const groups = CATEGORIES.map((cat) => ({ cat, list: MENU.filter((m) => m.cat === cat.id) }));
  body.innerHTML = groups.map(({ cat, list }) => (reduce ? listHTML(cat, list) : wheelHTML(cat, list))).join('');

  const wheels = {};
  if (!reduce) {
    for (const { cat, list } of groups) {
      const root = document.getElementById(`cat-${cat.id}`);
      const seals = [...root.querySelectorAll('.winfo')].map((li) => li.querySelector('.seal'));
      wheels[cat.id] = createWheel({
        root,
        items: list,
        onActive: (i) => {
          if (i >= 0) seals[i]?.classList.add('stamped'); // el sello se estampa al llegar
        },
      });
    }
  }

  /* ---------- pestañas: llevan a la categoría y marcan dónde estás ---------- */

  function moveInk() {
    const btn = tabs.find((t) => t.dataset.cat === current) || tabs[0];
    const host = btn.parentElement.getBoundingClientRect();
    const r = btn.getBoundingClientRect();
    ink.style.width = '100px';
    ink.style.transform = `translateX(${r.left - host.left - 1.5}px) scaleX(${r.width / 100})`;
  }
  function setCurrent(cat) {
    if (cat === current) return;
    current = cat;
    tabs.forEach((t) => t.setAttribute('aria-current', String(t.dataset.cat === cat)));
    moveInk();
  }

  function go(cat) {
    window.scrollTo({ top: startOf(cat), behavior: reduce ? 'auto' : 'smooth' });
  }
  const tabsOffset = () => {
    const wrap = document.querySelector('.tabs-wrap');
    return parseFloat(getComputedStyle(wrap).top) + wrap.offsetHeight;
  };
  tabs.forEach((t) => t.addEventListener('click', () => go(t.dataset.cat)));

  // la pestaña marcada sigue al scroll: la categoría que ocupa el centro de la pantalla
  const startOf = (cat) => {
    const w = wheels[cat];
    return w ? w.stopTop(0) : document.getElementById(`cat-${cat}`).getBoundingClientRect().top + scrollY - tabsOffset();
  };
  let starts = [];
  const track = () => {
    const y = scrollY + innerHeight * 0.5;
    let cat = groups[0].cat.id;
    for (const [id, top] of starts) if (y >= top) cat = id;
    setCurrent(cat);
  };
  ScrollTrigger.addEventListener('refresh', () => {
    starts = groups.map(({ cat }) => [cat.id, startOf(cat.id)]);
    track();
  });
  window.addEventListener('scroll', track, { passive: true });

  setCurrent(groups[0].cat.id);
  window.addEventListener('resize', moveInk);
  document.fonts?.ready.then(moveInk);

  return { dishFor: (id) => Object.values(wheels).map((w) => w.dishEl(id)).find(Boolean) };
}
