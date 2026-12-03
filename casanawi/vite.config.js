import { defineConfig } from 'vite';
import fs from 'node:fs';

// Inserta en index.html el CSS de la primera pantalla (src/critical.css) y los trazados de los
// textos fijos (src/art/glyphs.json): la primera pantalla no espera a ningún archivo ni fuente.
const glyphs = () => ({
  name: 'nawi-glyphs',
  transformIndexHtml(html) {
    const g = JSON.parse(fs.readFileSync(new URL('./src/art/glyphs.json', import.meta.url)));
    const css = fs.readFileSync(new URL('./src/critical.css', import.meta.url), 'utf8');
    return html
      .replace('<!--CRITICAL_CSS-->', css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' '))
      .replace(/<!--GLYPH:(\w+)-->/g, (_, id) => g[id]?.d || '');
  },
});

export default defineConfig({
  plugins: [glyphs()],
  server: { host: '127.0.0.1', port: 5190 },
  build: { chunkSizeWarningLimit: 800 },
});
