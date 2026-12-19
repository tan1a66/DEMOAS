// Menú: pestañas Malandrinos / Delicias Dulces.
// Móvil: una tarjeta por pantalla con swipe horizontal (scroll-snap nativo). Al deslizar,
//   la foto y el personaje entran desde lados opuestos (transform ligado al scroll).
// Escritorio: tarjetas de tres columnas (foto · texto · personaje) que entran con ScrollTrigger.

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CATEGORIES, MENU } from './data/menu.js';
import { itemOrderUrl } from './config.js';
import { img } from './img.js';

const WA_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2a9.7 9.7 0 0 0-8.4 14.6L2.2 21.8l5.1-1.3A9.7 9.7 0 1 0 12 2.2zm0 17.7a8 8 0 0 1-4.1-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 19.9zm4.4-6c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8.9c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5a.9.9 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1 4.9 4.9 0 0 0 1 2.6 11.2 11.2 0 0 0 4.3 3.8c1.6.7 2.2.7 3 .6.5-.1 1.4-.6 1.6-1.1.2-.6.2-1 .1-1.1l-.5-.2z"/></svg>';

const pad = (n) => String(n).padStart(2, '0');

function cardHTML(item, i, total) {
  const meta = [`<span class="num">Nº ${pad(i + 1)}</span>`];
  if (item.especialidad)
    meta.push(`<span class="star"><img src="/img/logo-360.webp" width="20" height="20" alt="">★ Especialidad de la casa</span>`);
  if (item.vegetariano) meta.push('<span class="veg">Vegetariano</span>');
  return `
  <li class="card" data-id="${item.id}" aria-roledescription="tarjeta" aria-label="${i + 1} de ${total}: ${item.nombre}">
    <div class="card-visual">
      <div class="card-photo">
        <figure class="photo">${img(`menu-${item.id}`, { sizes: '(min-width: 960px) 30vw, 68vw', alt: `${item.nombre}, foto del producto`, lazy: i > 1 })}</figure>
        ${item.especialidad ? `<span class="seal" aria-hidden="true"><img src="/img/sello-cera-320.webp" srcset="/img/sello-cera-160.webp 160w, /img/sello-cera-320.webp 320w" sizes="120px" width="320" height="320" alt="" decoding="async"></span>` : ''}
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
        <a class="btn-pedir" href="${itemOrderUrl(item.nombre)}" target="_blank" rel="noopener" aria-label="Pedir ${item.nombre} por WhatsApp">${WA_ICON}<span>Pedir</span></a>
      </div>
    </div>
  </li>`;
}

export function initMenu({ reduce }) {
  const tabs = [...document.querySelectorAll('#tabs [role="tab"]')];
  const ink = document.querySelector('.tab-ink');
  const track = document.getElementById('track');
  const carousel = document.getElementById('carousel');
  const title = document.getElementById('cat-title');
  const note = document.getElementById('cat-note');
  const nowEl = document.getElementById('pager-now');
  const totalEl = document.getElementById('pager-total');
  const [prevBtn, nextBtn] = document.querySelectorAll('.pager-btn');
  const hint = document.getElementById('swipe-hint');
  const isDesktop = () => matchMedia('(min-width: 960px)').matches;

  let current = 'malandrinos';
  let cards = [];
  let mm = null;
  let enter = { v: 0 }; // entrada inicial del carrusel (1 → 0)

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
    totalEl.textContent = pad(list.length);
    stampSeals();
    carousel.scrollLeft = 0;
    updateCarousel();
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

  /* ---------- móvil: transform ligado al scroll ---------- */

  let raf = 0;
  function updateCarousel() {
    raf = 0;
    if (isDesktop()) return;
    const w = carousel.clientWidth || 1;
    const pos = carousel.scrollLeft / w;
    const idx = Math.round(pos);
    nowEl.textContent = pad(Math.min(cards.length, idx + 1));
    prevBtn.disabled = idx <= 0;
    nextBtn.disabled = idx >= cards.length - 1;
    if (pos > 0.05) hint.classList.add('hide');
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      let p = i - pos + enter.v; // 0 = centrada; 1 = una a la derecha
      if (reduce) p = 0;
      if (Math.abs(p) > 1.6) continue;
      const a = Math.abs(p);
      // la foto llega desde un lado, el personaje desde el opuesto
      c.photo.style.transform = `translate3d(${(p * 42).toFixed(2)}%,0,0) rotate(${(p * 9).toFixed(2)}deg)`;
      c.photo.style.opacity = Math.max(0, 1 - a * 0.55).toFixed(3);
      c.char.style.transform = `translate3d(${(-p * 78).toFixed(2)}%,${(a * 8).toFixed(2)}%,0) rotate(${(-p * 7).toFixed(2)}deg)`;
      c.char.style.opacity = Math.max(0, 1 - a * 1.15).toFixed(3);
      c.info.style.transform = `translate3d(${(p * 16).toFixed(2)}%,0,0)`;
      c.info.style.opacity = Math.max(0, 1 - a * 0.9).toFixed(3);
    }
  }
  carousel.addEventListener('scroll', () => raf || (raf = requestAnimationFrame(updateCarousel)), { passive: true });

  const go = (dir) => {
    const w = carousel.clientWidth;
    const idx = Math.round(carousel.scrollLeft / w) + dir;
    carousel.scrollTo({ left: Math.max(0, Math.min(cards.length - 1, idx)) * w, behavior: reduce ? 'auto' : 'smooth' });
  };
  prevBtn.addEventListener('click', () => go(-1));
  nextBtn.addEventListener('click', () => go(1));
  carousel.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') go(1);
    if (e.key === 'ArrowLeft') go(-1);
  });

  /* ---------- animaciones por tamaño de pantalla ---------- */

  function clearInline() {
    for (const c of cards) for (const el of [c.photo, c.char, c.info]) el.style.cssText = '';
  }

  function setupMotion() {
    mm?.revert();
    mm = gsap.matchMedia();
    mm.add({ desktop: '(min-width: 960px)', mobile: '(max-width: 959px)' }, (ctx) => {
      const { desktop } = ctx.conditions;
      if (desktop) {
        clearInline();
        if (reduce) return;
        for (const c of cards) {
          const tl = gsap.timeline({ scrollTrigger: { trigger: c.el, start: 'top 82%', once: true } });
          tl.from(c.photo, { x: -110, rotation: -14, autoAlpha: 0, duration: 1.1, ease: 'power3.out' })
            .from(c.char, { x: 110, rotation: 8, autoAlpha: 0, duration: 1.1, ease: 'power3.out' }, 0.08)
            .from(c.info.children, { y: 26, autoAlpha: 0, duration: 0.8, ease: 'power3.out', stagger: 0.07 }, 0.18);
          // profundidad al hacer scroll: foto y personaje a distinta velocidad
          gsap.fromTo(c.char, { y: 50 }, { y: -50, ease: 'none', scrollTrigger: { trigger: c.el, start: 'top bottom', end: 'bottom top', scrub: 0.6 } });
          gsap.fromTo(c.photo.firstElementChild, { y: 24 }, { y: -24, ease: 'none', scrollTrigger: { trigger: c.el, start: 'top bottom', end: 'bottom top', scrub: 0.6 } });
        }
      } else {
        clearInline();
        updateCarousel();
        if (reduce) return;
        // entrada del carrusel cuando aparece en pantalla
        enter.v = 0.9;
        updateCarousel();
        gsap.to(enter, {
          v: 0,
          duration: 1.3,
          ease: 'power3.out',
          onUpdate: updateCarousel,
          scrollTrigger: { trigger: carousel, start: 'top 75%', once: true },
        });
      }
      return () => {
        enter.v = 0;
      };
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
        // en escritorio, volver al inicio de la lista
        const menuTop = document.getElementById('cat-head').getBoundingClientRect().top;
        if (menuTop < 0) document.getElementById('cat-head').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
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

  window.addEventListener('resize', () => {
    moveInk();
    updateCarousel();
  });
  document.fonts?.ready.then(moveInk);

  render();
  moveInk();
}
