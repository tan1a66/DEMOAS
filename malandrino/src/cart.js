// Pedido (carrito): cantidades por producto y datos de entrega, guardados en el teléfono
// (localStorage) para que no se pierdan al recargar. El pedido se envía como un único
// mensaje de WhatsApp ya escrito.

import { MENU } from './data/menu.js';
import { waUrl } from './config.js';

const KEY = 'malandrino-pedido-v1';
const byId = new Map(MENU.map((m) => [m.id, m]));

const empty = () => ({ items: {}, entrega: 'domicilio', nombre: '', direccion: '', notas: '' });
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (!s || typeof s !== 'object') return empty();
    const items = {};
    for (const [id, q] of Object.entries(s.items || {})) if (byId.has(id) && q > 0) items[id] = Math.min(20, q | 0);
    return { ...empty(), ...s, items };
  } catch {
    return empty();
  }
}

let state = load();
const subs = new Set();
function commit() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* modo privado: el pedido vive solo en esta visita */
  }
  subs.forEach((fn) => fn(state));
}

export const cart = {
  on(fn) {
    subs.add(fn);
    return () => subs.delete(fn);
  },
  qty: (id) => state.items[id] || 0,
  set(id, q) {
    if (!byId.has(id)) return;
    const n = Math.max(0, Math.min(20, q | 0));
    if (n) state.items[id] = n;
    else delete state.items[id];
    commit();
  },
  add(id, d = 1) {
    this.set(id, this.qty(id) + d);
  },
  clear() {
    state.items = {};
    state.notas = '';
    commit();
  },
  field: (k) => state[k],
  setField(k, v) {
    state[k] = v;
    commit();
  },
  // en el orden del menú
  lines: () =>
    MENU.filter((m) => state.items[m.id]).map((m) => ({ item: m, qty: state.items[m.id], sub: m.precio * state.items[m.id] })),
  count: () => Object.values(state.items).reduce((a, b) => a + b, 0),
  total: () => cart.lines().reduce((a, l) => a + l.sub, 0),
};

export const money = (n) => `$${n.toLocaleString('es-MX')}`;

export function message() {
  const lines = cart.lines();
  const out = ['Hola Malandrino! Quiero hacer un pedido 🍕', ''];
  for (const l of lines) out.push(`• ${l.qty} × ${l.item.nombre} — ${money(l.sub)}`);
  out.push('', `*Subtotal: ${money(cart.total())}*`);
  const domicilio = state.entrega !== 'recoger';
  out.push(`Entrega: ${domicilio ? 'a domicilio' : 'paso a recoger'}`);
  if (state.nombre.trim()) out.push(`Nombre: ${state.nombre.trim()}`);
  if (domicilio && state.direccion.trim()) out.push(`Dirección: ${state.direccion.trim()}`);
  if (state.notas.trim()) out.push(`Notas: ${state.notas.trim()}`);
  return out.join('\n');
}

export const orderUrl = () => waUrl(message());
