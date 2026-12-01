// Campiona i pixel di un testo così come il browser lo ha impaginato
// (stesso font, stessi a capo): carattere per carattere, dalle posizioni reali nel DOM.

/**
 * @param {HTMLElement} el      elemento che contiene il testo
 * @param {number} count        numero di punti richiesti
 * @param {{step?: number}} opt passo di campionamento in px CSS
 * @returns {{ points: Float32Array, width: number, height: number }} punti relativi all'elemento (px CSS)
 */
export function sampleElementText(el, count, { step = 2 } = {}) {
  const box = el.getBoundingClientRect();
  const width = Math.max(1, Math.ceil(box.width));
  const height = Math.max(1, Math.ceil(box.height));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const style = getComputedStyle(el);
  ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'alphabetic';
  const m = ctx.measureText('Hg');
  const asc = m.fontBoundingBoxAscent || parseFloat(style.fontSize) * 0.8;
  const desc = m.fontBoundingBoxDescent || parseFloat(style.fontSize) * 0.2;

  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let node;
  while ((node = walker.nextNode())) {
    const text = node.nodeValue;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (!ch.trim()) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const r = range.getBoundingClientRect();
      if (!r.width) continue;
      const baseline = r.top - box.top + asc * (r.height / (asc + desc));
      ctx.fillText(ch, r.left - box.left, baseline);
    }
  }

  const data = ctx.getImageData(0, 0, width, height).data;
  const filled = [];
  for (let y = 0; y < height; y += step)
    for (let x = 0; x < width; x += step) if (data[(y * width + x) * 4 + 3] > 110) filled.push(x, y);

  const points = new Float32Array(count * 2);
  const n = filled.length / 2;
  for (let i = 0; i < count; i++) {
    const k = n ? Math.floor(Math.random() * n) : 0;
    points[i * 2] = n ? filled[k * 2] + (Math.random() - 0.5) * step : width / 2;
    points[i * 2 + 1] = n ? filled[k * 2 + 1] + (Math.random() - 0.5) * step : height / 2;
  }
  return { points, width, height };
}
