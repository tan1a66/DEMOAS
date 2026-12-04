import { defineConfig, mergeConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import fs from 'node:fs';
import base from './vite.config.js';

// Los iconos de la pestaña, dentro del archivo (así también los tiene si se sube solo index.html).
// La vista previa del enlace (og-fachada.jpg) no se puede incrustar: tiene que ir al lado.
const dataUri = (f, type) => `data:${type};base64,${fs.readFileSync(new URL(`./public/${f}`, import.meta.url)).toString('base64')}`;
const inlineIcons = () => ({
  name: 'nawi-inline-icons',
  transformIndexHtml: {
    order: 'post',
    handler: (html) =>
      html
        .replace(/href="\.?\/favicon\.svg"/, `href="${dataUri('favicon.svg', 'image/svg+xml')}"`)
        .replace(/href="\.?\/favicon-32\.png"/, `href="${dataUri('favicon-32.png', 'image/png')}"`),
  },
});

// UN SOLO archivo HTML autónomo (JS, CSS, fuentes e imágenes incrustados) para enseñar la demo
// sin servidor: basta con abrir dist-preview/index.html.   npm run build:preview
export default mergeConfig(
  base,
  defineConfig({
    plugins: [inlineIcons(), viteSingleFile()],
    build: { outDir: 'dist-preview', assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 5000 },
  })
);
