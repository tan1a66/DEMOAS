import { applyTranslations } from '../i18n/index.js';

// Galería: las fotos de src/assets/galeria/ (orden alfabético) + la aérea al final.
// Dos fotos pasan de blanco y negro a color con el scroll.
const FILES = import.meta.glob('../assets/galeria/*.{jpg,jpeg,png,webp}', { eager: true, import: 'default' });
const AERIAL = import.meta.glob('../assets/photos/aerial.{jpg,jpeg,png,webp}', { eager: true, import: 'default' });

const BW = new Set([7, 8]); // tumbonas y palmeras con el mar

export const initGallery = ({ ScrollTrigger }) => {
  const grid = document.getElementById('gallery-grid');
  if (!grid) return;
  const items = Object.keys(FILES)
    .sort()
    .map((k) => FILES[k]);
  const aerial = Object.values(AERIAL)[0];
  if (aerial) items.push(aerial);

  items.forEach((url, i) => {
    const n = i + 1;
    const fig = document.createElement('figure');
    fig.className = `gallery__item gallery__item--${n}${BW.has(n) ? ' is-bw' : ''}`;
    const img = new Image();
    img.src = url;
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    const cap = document.createElement('figcaption');
    cap.dataset.i18n = `gallery.c${n}`;
    fig.append(img, cap);
    grid.appendChild(fig);
  });
  applyTranslations(grid);
  // el texto alternativo sigue al pie de foto
  const syncAlt = () => grid.querySelectorAll('figure').forEach((f) => f.querySelector('img').setAttribute('alt', f.querySelector('figcaption').textContent));
  syncAlt();
  new MutationObserver(syncAlt).observe(grid, { subtree: true, characterData: true, childList: true });

  // aparición suave al entrar en pantalla
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      }),
    { rootMargin: '0px 0px -8% 0px' },
  );
  grid.querySelectorAll('.gallery__item').forEach((f) => io.observe(f));

  // blanco y negro → color con el scroll
  grid.querySelectorAll('.is-bw img').forEach((img) => {
    img.style.filter = 'grayscale(1)';
    ScrollTrigger.create({
      trigger: img,
      start: 'top 88%',
      end: 'center 40%',
      scrub: true,
      onUpdate: (self) => {
        img.style.filter = `grayscale(${(1 - self.progress).toFixed(3)})`;
      },
    });
  });

  // foto de la sección Historia
  const hist = document.getElementById('history-img');
  const spire = Object.keys(FILES).find((k) => k.includes('06-espira'));
  if (hist && spire) hist.src = FILES[spire];
};

// URL de una foto incluida en el build (src/assets/photos), si existe.
const BUNDLED = import.meta.glob('../assets/photos/*.{jpg,jpeg,png,webp}', { eager: true, import: 'default' });
export const bundledPhoto = (file) => BUNDLED[`../assets/photos/${file}`] || null;
