// Menú: pestañas Malandrinos / Delicias Dulces.
// Móvil: las tarjetas van una tras otra en vertical (scroll normal); al aparecer, la foto y el
//   personaje entran desde lados opuestos.
// Escritorio: tarjetas de tres columnas (foto · texto · personaje) que entran igual con ScrollTrigger.

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CATEGORIES, MENU } from './data/menu.js';
import { buyControl } from './cart-ui.js';
import { img, srcset, url } from './img.js';

const pad = (n) => String(n).padStart(2, '0');

function cardHTML(item, i, total) {
  const meta = [`<span class="num">Nº ${pad(i + 1)}</span>`];
  if (item.especialidad)
    meta.push(`<span class="star"><img src="${url('logo', 360)}" width="20" height="20" alt="">★ Especialidad de la casa</span>`);
  if (item.vegetariano) meta.push('<span class="veg">Vegetariano</span>');
  return `
  <li class="card" data-id="${item.id}" aria-roledescription="tarjeta" aria-label="${i + 1} de ${total}: ${item.nombre}">
    <div class="card-visual">
      <div class="card-photo">
        <figure class="photo">${img(`menu-${item.id}`, { sizes: '(min-width: 960px) 30vw, 68vw', alt: `${item.nombre}, foto del producto`, lazy: i > 1 })}</figure>
        ${item.especialidad ? `<span class="seal" aria-hidden="true"><img src="${url('sello-cera', 320)}" srcset="${srcset('sello-cera')}" sizes="120px" width="320" height="320" alt="" decoding="async"></span>` : ''}
      </div>
      <div class="card-char" aria-hidden="true"><figure class="char-photo">${img(`personaje-${item.id}`, { sizes: '(min-width: 960px) 22vw, 44vw', lazy: i > 1 })}</figure></div>
    </div>
    <div class="card-info">
      <p class="card-meta">${meta.join('')}</p>
      <h4 class="card-name">${item.nombre}</h4>
      <p class="card-ing">${item.ingredientes}</p>
      ${item.nota ? `<p class="card-nota">${item.nota}</p>` : ''}
      <div class="card-buy">
        <span class="price"><small>$</small>${item.precio}</span>
        ${buyControl(item)}
      </div>
    </div>
  </li>`;
}

export function initMenu({ reduce }) {
  const tabs = [...document.querySelectorAll('#tabs [role="tab"]')];
  const ink = document.querySelector('.tab-ink');
  const track = document.getElementById('track');
  const title = document.getElementById('cat-title');
  const note = document.getElementById('cat-note');

  let current = 'malandrinos';
  let cards = [];
  let mm = null;

  function moveInk() {
    const btn = tabs.find((t) => t.dataset.cat === current);
    const host = btn.parentElement.getBoundingClientRect();
    const r = btn.getBoundingClientRect();
    ink.style.width = '100px';
    ink.style.transform = `translateX(${r.left - host.left - 1.5}px) scaleX(${r.width / 100})`;
  }

  function render() {
    const cat = CATEGORIES.find((c) => c.id === current);
    const list = MENU.filter((m) => m.cat === current);
    title.textContent = cat.title;
    note.textContent = cat.note;
    track.innerHTML = list.map((it, i) => cardHTML(it, i, list.length)).join('');
    cards = [...track.children].map((el) => ({
      el,
      photo: el.querySelector('.card-photo'),
      char: el.querySelector('.card-char'),
      info: el.querySelector('.card-info'),
    }));
    stampSeals();
    setupMotion();
  }

  /* ---------- sello de lacre: se "estampa" cuando la especialidad aparece ---------- */

  let stampIO = null;
  function stampSeals() {
    stampIO?.disconnect();
    const seals = [...track.querySelectorAll('.seal')];
    if (reduce || !('IntersectionObserver' in window)) {
      seals.forEach((el) => el.classList.add('stamped'));
      return;
    }
    stampIO = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add('stamped');
          stampIO.unobserve(e.target);
        }
      },
      { threshold: 0.85 },
    );
    seals.forEach((el) => stampIO.observe(el));
  }

  /* ---------- entradas al hacer scroll ---------- */

  function setupMotion() {
    mm?.revert();
    if (reduce) return;
    mm = gsap.matchMedia();
    mm.add({ desktop: '(min-width: 960px)', mobile: '(max-width: 959px)' }, (ctx) => {
      // en el teléfono, recorridos más cortos (la pantalla es estrecha)
      const k = ctx.conditions.desktop ? 1 : 0.6;
      for (const c of cards) {
        const tl = gsap.timeline({ scrollTrigger: { trigger: c.el, start: 'top 82%', once: true } });
        tl.from(c.photo, { x: -110 * k, rotation: -14 * k, autoAlpha: 0, duration: 1.1, ease: 'power3.out' })
          .from(c.char, { x: 110 * k, rotation: 8 * k, autoAlpha: 0, duration: 1.1, ease: 'power3.out' }, 0.08)
          .from(c.info.children, { y: 26 * k, autoAlpha: 0, duration: 0.8, ease: 'power3.out', stagger: 0.07 }, 0.18);
        // profundidad al hacer scroll: foto y personaje a distinta velocidad
        const scrub = { trigger: c.el, start: 'top bottom', end: 'bottom top', scrub: 0.6 };
        gsap.fromTo(c.char, { y: 50 * k }, { y: -50 * k, ease: 'none', scrollTrigger: scrub });
        gsap.fromTo(c.photo.firstElementChild, { y: 24 * k }, { y: -24 * k, ease: 'none', scrollTrigger: { ...scrub } });
      }
    });
    ScrollTrigger.refresh();
  }

  /* ---------- pestañas ---------- */

  function select(cat) {
    if (cat === current) return;
    current = cat;
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.cat === cat)));
    moveInk();
    const out = reduce ? 0 : 0.25;
    gsap.to([track, '#cat-head'], {
      autoAlpha: 0,
      y: 14,
      duration: out,
      ease: 'power2.in',
      onComplete: () => {
        render();
        // volver al inicio de la lista (medido sin el desplazamiento de la animación)
        const head = document.getElementById('cat-head');
        gsap.set([track, head], { y: 0 });
        if (head.getBoundingClientRect().top < 0) head.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        gsap.fromTo([track, '#cat-head'], { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: reduce ? 0 : 0.5, ease: 'power3.out', clearProps: 'transform' });
      },
    });
  }
  tabs.forEach((t) => t.addEventListener('click', () => select(t.dataset.cat)));
  tabs.forEach((t, i) =>
    t.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      next.focus();
      select(next.dataset.cat);
    }),
  );

  window.addEventListener('resize', moveInk);
  document.fonts?.ready.then(moveInk);

  render();
  moveInk();
}
