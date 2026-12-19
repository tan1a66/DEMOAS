// <img> responsive a partir del manifest generado por scripts/optimize-assets.mjs.
import manifest from './generated/assets.json';

export const meta = (name) => manifest[name] || null;
export const ratio = (name) => {
  const m = manifest[name];
  return m ? m.w / m.h : 1;
};
// Nel file HTML unico (npm run build:single) le immagini sono incorporate in window.__IMG:
// una sola larghezza per immagine, quindi niente srcset.
const INLINE = typeof window !== 'undefined' ? window.__IMG : undefined;

export const url = (name, w) => INLINE?.[name] ?? `/img/${name}-${w}.webp`;
export const srcset = (name) =>
  INLINE ? '' : (manifest[name]?.widths || []).map((w) => `${url(name, w)} ${w}w`).join(', ');

export function img(name, { sizes = '100vw', alt = '', cls = '', lazy = true, priority = false, attrs = '' } = {}) {
  const m = manifest[name];
  if (!m) return `<span class="img-missing ${cls}">${name}</span>`;
  return (
    `<img class="${cls}" src="${url(name, m.widths[0])}" srcset="${srcset(name)}" sizes="${sizes}"` +
    ` width="${m.w}" height="${m.h}" alt="${alt}" decoding="async"` +
    `${lazy ? ' loading="lazy"' : ''}${priority ? ' fetchpriority="high"' : ''} ${attrs}>`
  );
}
