// Sin WebGL (o si el teléfono pierde el contexto): el logo de arco en SVG, ya pintado.
import { LOGO_BOX, ARCH_STROKES, LETTERING } from './logo.js';
import gsap from 'gsap';

export const logoSvg = () => {
  let h = '';
  for (const st of ARCH_STROKES) {
    if (st.kind === 'dot') h += `<circle cx="${st.x}" cy="${st.y}" r="${st.r}" fill="currentColor"/>`;
    else h += `<path d="${st.d}" fill="none" stroke="currentColor" stroke-width="${st.w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  const t = (o, txt) =>
    `<text x="${o.cx}" y="${o.baseline}" text-anchor="middle" font-family="Cormorant Garamond, serif" font-weight="600" font-size="${(o.cap / 0.63).toFixed(1)}" fill="currentColor" textLength="${o.width}" lengthAdjust="spacing">${txt}</text>`;
  h += t(LETTERING.casa, 'CASA') + t(LETTERING.nawi, 'NÄWI');
  return `<svg viewBox="0 0 ${LOGO_BOX.w} ${LOGO_BOX.h}" role="img" aria-label="Casa Näwi">${h}</svg>`;
};

export const mountFallback = (stage, getState) => {
  const el = document.createElement('div');
  el.className = 'logo-fallback';
  el.innerHTML = logoSvg();
  stage.appendChild(el);
  gsap.ticker.add(() => {
    const s = getState();
    el.style.opacity = String(Math.min(1, Math.max(0, (1 - s.splash) * 1.4 - 0.2)));
  });
};
