// Resto de la página: barra superior, botón de WhatsApp fijo, entradas al hacer scroll,
// Ordena (pizzas con paralaje), mapa de Ubicación que se dibuja y Historia.

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { UBICACION } from './config.js';
import { img } from './img.js';
import { cart } from './cart.js';

export function initSections({ reduce, introDone }) {
  const hero = document.querySelector('.hero');
  const heroNav = document.querySelector('.hero-nav');
  const topbar = document.getElementById('topbar');
  const waBar = document.getElementById('wa-bar');
  const cartBar = document.getElementById('cart-bar');
  const desktop = matchMedia('(min-width: 960px)');

  /* ---------- barra superior: aparece al salir de la hero ---------- */
  ScrollTrigger.create({
    trigger: hero,
    start: 'bottom 35%',
    onEnter: () => topbar.classList.add('show'),
    onLeaveBack: () => topbar.classList.remove('show'),
  });

  /* ---------- WhatsApp fijo: siempre a mano, salvo cuando ya se ven los botones de la hero ----------
     Con algo en el pedido, en su lugar aparece la barra "Ver tu pedido" (en escritorio, siempre). */
  let navVisible = true;
  let ready = false;
  const syncWa = () => {
    const full = cart.count() > 0;
    waBar.classList.toggle('show', ready && !navVisible && !full);
    cartBar.classList.toggle('show', ready && full && (!navVisible || desktop.matches));
  };
  cart.on(syncWa);
  desktop.addEventListener?.('change', syncWa);
  new IntersectionObserver(
    ([e]) => {
      navVisible = e.isIntersecting;
      syncWa();
    },
    { threshold: 0.4 },
  ).observe(heroNav);
  introDone.then(() => {
    ready = true;
    syncWa();
  });

  /* ---------- Historia: fotos (en blanco y negro) ---------- */
  const captions = ['Detrás del horno', 'Manos a la masa', 'El pizzaiolo'];
  document.getElementById('historia-photos').innerHTML = [1, 2, 3]
    .map(
      (n, i) =>
        `<figure class="h-photo">${img(`historia-0${n}`, { sizes: '(min-width: 960px) 300px, 40vw', alt: `Foto en blanco y negro: ${captions[i].toLowerCase()}` })}<figcaption>${captions[i]}</figcaption></figure>`,
    )
    .join('');

  /* ---------- Ubicación ---------- */
  document.getElementById('maps-link').href = UBICACION.mapsUrl;

  if (reduce) return;

  /* ---------- entradas al hacer scroll ---------- */
  gsap.utils.toArray('[data-reveal]').forEach((el) => {
    gsap.from(el, {
      y: 40,
      autoAlpha: 0,
      duration: 1,
      ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 86%', once: true },
    });
  });

  /* ---------- Ordena: pizzas que flotan con el scroll ---------- */
  // en el teléfono el recorrido es corto: las pizzas no salen nunca de la sección (siempre enteras)
  const ordena = document.querySelector('.ordena');
  gsap.matchMedia().add({ desk: '(min-width: 960px)', phone: '(max-width: 959px)' }, (ctx) => {
    const k = ctx.conditions.desk ? 1 : 0.3;
    const st = { trigger: ordena, start: 'top bottom', end: 'bottom top', scrub: 0.8 };
    gsap.fromTo('.ordena-pizza--a', { yPercent: 30 * k, rotation: -25 }, { yPercent: -35 * k, rotation: 35, ease: 'none', scrollTrigger: st });
    gsap.fromTo('.ordena-pizza--b', { yPercent: 40 * k, rotation: 12 }, { yPercent: -30 * k, rotation: -14, ease: 'none', scrollTrigger: { ...st } });
  });

  /* ---------- Ubicación: el mapa se dibuja y cae el pin ---------- */
  const roads = gsap.utils.toArray('#ubi-map .roads path');
  roads.forEach((p) => {
    const len = p.getTotalLength();
    p.style.strokeDasharray = `${len}`;
    p.style.strokeDashoffset = `${len}`;
  });
  const mapTl = gsap.timeline({ scrollTrigger: { trigger: '#ubi-map', start: 'top 78%', once: true } });
  mapTl
    .to(roads, { strokeDashoffset: 0, duration: 1.4, ease: 'power2.inOut', stagger: 0.12 })
    .from('#ubi-map .labels text', { autoAlpha: 0, y: 8, duration: 0.5, stagger: 0.05 }, 0.6)
    .from('#ubi-pin', { y: -140, autoAlpha: 0, duration: 0.9, ease: 'bounce.out' }, 1.0)
    .fromTo('#ubi-pin', { scaleY: 1 }, { scaleY: 0.86, duration: 0.12, yoyo: true, repeat: 1, ease: 'power1.inOut' }, 1.62);

  /* ---------- Historia: las fotos caen sobre la mesa ---------- */
  gsap.from('.h-photo', {
    y: 90,
    rotation: (i) => [-16, 14, -10][i],
    autoAlpha: 0,
    duration: 1.1,
    ease: 'power3.out',
    stagger: 0.12,
    scrollTrigger: { trigger: '#historia-photos', start: 'top 85%', once: true },
  });
}
