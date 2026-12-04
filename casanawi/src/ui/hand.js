// Letras "a mano" para la carta de Servicios: cada letra queda un poco girada, subida o bajada y
// de tamaño apenas distinto, como escrita con plumilla. Siempre igual (no al azar en cada visita).
// El texto de verdad queda para los lectores de pantalla; las letras sueltas van aria-hidden.

// número pseudoaleatorio estable a partir de un texto y una posición
const noise = (seed, i) => {
  const x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return x - Math.floor(x); // 0…1
};
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7);

const letters = (text, seed) => {
  const out = document.createElement('span');
  out.className = 'hand';
  out.setAttribute('aria-hidden', 'true');
  let i = 0;
  // cada palabra junta (que no se corte), las letras sueltas dentro
  for (const part of text.split(/(\s+)/)) {
    if (!part) continue;
    if (/^\s+$/.test(part)) {
      out.append(' ');
      continue;
    }
    const word = document.createElement('span');
    word.className = 'hand__w';
    for (const ch of part) {
      const l = document.createElement('span');
      l.textContent = ch;
      const r = noise(seed, i * 3) - 0.5;
      const y = noise(seed, i * 3 + 1) - 0.5;
      const s = noise(seed, i * 3 + 2) - 0.5;
      l.style.cssText = `--r:${(r * 6.5).toFixed(2)}deg;--y:${(y * 0.11).toFixed(3)}em;--s:${(1 + s * 0.08).toFixed(3)}`;
      word.append(l);
      i++;
    }
    out.append(word);
  }
  return out;
};

export const initHand = (root) => {
  if (!root) return;
  for (const el of root.querySelectorAll('[data-hand]')) {
    const text = el.textContent;
    const real = document.createElement('span');
    real.className = 'sr-only';
    real.textContent = text;
    el.replaceChildren(real, letters(text, hash(text)));
  }
};
