// Convierte textos fijos del sitio en trazados SVG (contornos reales de Cormorant Garamond),
// para que la primera pantalla aparezca al instante sin esperar a la fuente web.
//   npm run glyphs  →  src/art/glyphs.json
import fs from 'node:fs';
import opentype from 'opentype.js';

const font = (w) =>
  opentype.loadSync(`node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-${w}-normal.woff`);

const TEXTS = [
  // nombre de la primera pantalla, como en su pantalla de inicio
  { id: 'casaNawi', text: 'Casa Näwi', weight: 500, size: 100, tracking: 0.012 },
];

const out = {};
for (const t of TEXTS) {
  const f = font(t.weight);
  let x = 0;
  let d = '';
  const glyphs = f.stringToGlyphs(t.text);
  glyphs.forEach((g, i) => {
    d += g.getPath(x, 0, t.size).toPathData(2);
    const kern = i < glyphs.length - 1 ? f.getKerningValue(g, glyphs[i + 1]) : 0;
    x += ((g.advanceWidth + kern) / f.unitsPerEm) * t.size + t.tracking * t.size;
  });
  const path = new opentype.Path();
  const bb = f.getPath(t.text, 0, 0, t.size).getBoundingBox();
  out[t.id] = { d, width: +x.toFixed(2), bbox: [bb.x1, bb.y1, bb.x2, bb.y2].map((v) => +v.toFixed(2)) };
}
fs.mkdirSync('src/art', { recursive: true });
fs.writeFileSync('src/art/glyphs.json', JSON.stringify(out, null, 1));
console.log(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, { len: v.d.length, bbox: v.bbox }])));
