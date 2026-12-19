// Filigrana guilloché (come nelle banconote e nei quadranti degli orologi): bande di
// linee sinusoidali sfasate che si intrecciano attorno al sigillo. Generata qui, una volta,
// come SVG inline: nessun file da scaricare, nitida a qualsiasi densità di pixel.

const f = (n) => n.toFixed(1);

// Una banda: `lines` curve r(θ) = R + A·sin(nθ + φ), con φ distribuito su mezzo periodo.
function band({ R, A, n, lines, sw }) {
  const steps = n * 16;
  let d = '';
  for (let j = 0; j < lines; j++) {
    const ph = (j / lines) * Math.PI;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const r = R + A * Math.sin(n * t + ph);
      d += `${i ? 'L' : 'M'}${f(r * Math.cos(t))},${f(r * Math.sin(t))}`;
    }
  }
  return `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${sw}" vector-effect="non-scaling-stroke"/>`;
}

const ring = (r, sw) => `<circle r="${r}" fill="none" stroke="currentColor" stroke-width="${sw}" vector-effect="non-scaling-stroke"/>`;

export function guillocheSVG() {
  return (
    `<svg viewBox="-500 -500 1000 1000" aria-hidden="true" focusable="false">` +
    ring(296, 0.8) +
    band({ R: 322, A: 14, n: 40, lines: 10, sw: 0.55 }) +
    ring(346, 0.6) +
    band({ R: 398, A: 34, n: 26, lines: 14, sw: 0.5 }) +
    ring(444, 0.6) +
    band({ R: 470, A: 12, n: 54, lines: 8, sw: 0.45 }) +
    ring(492, 0.5) +
    `</svg>`
  );
}

// Monta la filigrana dentro `el` (vuoto).
export function mountGuilloche(el) {
  el.innerHTML = `<div class="guilloche-spin">${guillocheSVG()}</div>`;
  return el;
}

// Centra la filigrana sul logo (posizione di layout, senza transform) e la dimensiona.
export function placeGuilloche(el, logo, hero, scale = 1.85) {
  let x = 0;
  let y = 0;
  for (let n = logo; n && n !== hero; n = n.offsetParent) {
    x += n.offsetLeft;
    y += n.offsetTop;
  }
  const size = logo.offsetWidth * scale;
  el.style.width = `${size}px`;
  el.style.height = `${size}px`;
  el.style.left = `${x + logo.offsetWidth / 2 - size / 2}px`;
  el.style.top = `${y + logo.offsetHeight / 2 - size / 2}px`;
}
