// Interfaz del pedido: "Agregar" y cantidades en las tarjetas, barra "Ver tu pedido",
// panel con el resumen (hoja desde abajo en el teléfono, panel lateral en escritorio)
// y el botón que abre WhatsApp con todo el pedido escrito.

import { gsap } from 'gsap';
import { cart, money, orderUrl } from './cart.js';
import { url } from './img.js';

const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const MINUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>';

// Controles de cantidad de una tarjeta del menú (los usa menu.js al pintar las tarjetas).
export function buyControl(item) {
  const q = cart.qty(item.id);
  return `
    <div class="buy-ctl${q ? ' has' : ''}" data-id="${item.id}">
      <button type="button" class="btn-add" data-act="add" aria-label="Agregar ${item.nombre} al pedido">${PLUS}<span>Agregar</span></button>
      <div class="stepper" role="group" aria-label="${item.nombre}: cantidad en tu pedido">
        <button type="button" data-act="dec" aria-label="Quitar un ${item.nombre}">${MINUS}</button>
        <output aria-live="polite">${q}</output>
        <button type="button" data-act="inc" aria-label="Agregar otro ${item.nombre}">${PLUS}</button>
      </div>
    </div>`;
}

function lineHTML(l) {
  const { item, qty, sub } = l;
  return `
    <li class="cart-line" data-id="${item.id}">
      <img src="${url(`menu-${item.id}`, 480)}" alt="" width="56" height="56" loading="lazy" decoding="async">
      <p class="cl-info"><b>${item.nombre}</b><small>${money(item.precio)} c/u</small></p>
      <div class="stepper stepper--sm" role="group" aria-label="${item.nombre}: cantidad">
        <button type="button" data-act="dec" aria-label="Quitar un ${item.nombre}">${MINUS}</button>
        <output>${qty}</output>
        <button type="button" data-act="inc" aria-label="Agregar otro ${item.nombre}">${PLUS}</button>
      </div>
      <span class="cl-sub">${money(sub)}</span>
    </li>`;
}

export function initCart({ reduce }) {
  const root = document.documentElement;
  const sheet = document.getElementById('cart');
  const panel = sheet.querySelector('.cart-panel');
  const bar = document.getElementById('cart-bar');
  const barIcon = bar.querySelector('.cart-bar-icon');
  const countEl = document.getElementById('cart-count');
  const barSub = document.getElementById('cart-bar-sub');
  const barTotal = document.getElementById('cart-bar-total');
  const linesEl = document.getElementById('cart-lines');
  const emptyEl = document.getElementById('cart-empty');
  const form = document.getElementById('cart-form');
  const totalEl = document.getElementById('cart-total');
  const send = document.getElementById('cart-send');
  const sentNote = document.getElementById('cart-sent');

  /* ---------- pintar ---------- */
  let lastCount = cart.count();
  let lastSig = null;
  function paint() {
    const n = cart.count();
    const total = money(cart.total());
    countEl.textContent = n;
    barSub.textContent = `${n} ${n === 1 ? 'producto' : 'productos'}`;
    barTotal.textContent = total;
    totalEl.textContent = total;
    root.classList.toggle('has-cart', n > 0);
    // le righe si ridisegnano solo se cambiano i prodotti (non mentre si scrive nel modulo)
    const lines = cart.lines();
    const sig = lines.map((l) => `${l.item.id}:${l.qty}`).join();
    if (sig !== lastSig) linesEl.innerHTML = lines.map(lineHTML).join('');
    lastSig = sig;
    emptyEl.hidden = n > 0;
    form.hidden = n === 0;
    send.classList.toggle('is-disabled', n === 0);
    send.setAttribute('aria-disabled', n === 0 ? 'true' : 'false');
    send.href = n ? orderUrl() : '#menu';
    document.querySelectorAll('.buy-ctl').forEach((el) => {
      const q = cart.qty(el.dataset.id);
      el.classList.toggle('has', q > 0);
      el.querySelector('output').textContent = q;
    });
    if (n > lastCount && !reduce) gsap.fromTo(countEl, { scale: 1.6 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' });
    lastCount = n;
  }
  cart.on(paint);

  /* ---------- formulario (se guarda mientras se escribe) ---------- */
  form.entrega.value = cart.field('entrega');
  form.nombre.value = cart.field('nombre');
  form.direccion.value = cart.field('direccion');
  form.notas.value = cart.field('notas');
  const syncEntrega = () => sheet.classList.toggle('is-recoger', form.entrega.value === 'recoger');
  syncEntrega();
  form.addEventListener('input', (e) => {
    const { name, value } = e.target;
    if (['entrega', 'nombre', 'direccion', 'notas'].includes(name)) cart.setField(name, value);
    if (name === 'entrega') syncEntrega();
  });
  form.addEventListener('submit', (e) => e.preventDefault());

  /* ---------- cantidades (tarjetas y panel) ---------- */
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const id = btn.closest('[data-id]')?.dataset.id;
    if (!id) return;
    const act = btn.dataset.act;
    if (act === 'add' || act === 'inc') {
      if (act === 'add' && !reduce) fly(btn, id);
      cart.add(id, 1);
      // tras "Agregar", el foco pasa al "+" (el botón "Agregar" desaparece)
      if (act === 'add') btn.parentElement.querySelector('[data-act="inc"]')?.focus({ preventScroll: true });
    } else if (act === 'dec') cart.add(id, -1);
  });

  // una miniatura del producto vuela hasta la bolsa de la barra
  function fly(from, id) {
    const card = from.closest('.card');
    const src = card?.querySelector('.photo img')?.currentSrc || url(`menu-${id}`, 480);
    const a = from.getBoundingClientRect();
    // la barra puede estar entrando: se apunta a su posición final
    const r = barIcon.getBoundingClientRect();
    const ty = new DOMMatrix(getComputedStyle(bar).transform).m42;
    const shown = bar.classList.contains('show');
    const tx = r.left + r.width / 2;
    const tyEnd = r.top + r.height / 2 - (shown ? 0 : ty);
    const dot = document.createElement('img');
    dot.className = 'fly-dot';
    dot.src = src;
    dot.alt = '';
    document.body.appendChild(dot);
    const x0 = a.left + a.width / 2 - 28;
    const y0 = a.top + a.height / 2 - 28;
    gsap.set(dot, { x: x0, y: y0, scale: 0.4, opacity: 0 });
    gsap
      .timeline({ onComplete: () => dot.remove() })
      .to(dot, { scale: 1, opacity: 1, y: y0 - 50, duration: 0.25, ease: 'power2.out' })
      .to(dot, { x: tx - 28, duration: 0.6, ease: 'power1.inOut' }, 0.15)
      .to(dot, { y: tyEnd - 28, duration: 0.6, ease: 'power2.in' }, 0.15)
      .to(dot, { scale: 0.3, opacity: 0, duration: 0.2, ease: 'power1.in' }, 0.62);
  }

  /* ---------- abrir / cerrar ---------- */
  let lastFocus = null;
  function open() {
    if (!sheet.hidden) return;
    lastFocus = document.activeElement;
    sentNote.hidden = true;
    sheet.hidden = false;
    root.classList.add('cart-open');
    bar.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(() => {
      sheet.classList.add('open');
      panel.focus({ preventScroll: true });
    });
  }
  function close() {
    if (sheet.hidden) return;
    sheet.classList.remove('open');
    root.classList.remove('cart-open');
    bar.setAttribute('aria-expanded', 'false');
    const done = () => {
      sheet.hidden = true;
      lastFocus?.focus?.({ preventScroll: true });
    };
    if (reduce) done();
    else setTimeout(done, 420);
  }
  bar.addEventListener('click', open);
  sheet.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) close();
  });
  document.addEventListener('keydown', (e) => {
    if (sheet.hidden) return;
    if (e.key === 'Escape') close();
    // el foco se queda dentro del panel
    if (e.key === 'Tab') {
      const f = [...panel.querySelectorAll('button, a[href], input, textarea')].filter((el) => !el.closest('[hidden]') && el.offsetParent !== null);
      if (!f.length) return;
      const [first, last] = [f[0], f[f.length - 1]];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  // Con algo en el pedido, los botones "Ordena" abren el pedido en lugar del mensaje genérico.
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-order]');
    if (!a || cart.count() === 0) return;
    e.preventDefault();
    open();
  });

  send.addEventListener('click', (e) => {
    if (cart.count() === 0) {
      e.preventDefault();
      close();
      return;
    }
    send.href = orderUrl();
    sentNote.hidden = false;
  });
  document.getElementById('cart-clear').addEventListener('click', () => {
    cart.clear();
    form.notas.value = '';
  });

  paint();
  return { open, close };
}
