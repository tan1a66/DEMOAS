import { defineConfig, mergeConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import base from './vite.config.js';

// UN SOLO archivo HTML autónomo (JS, CSS, fuentes e imágenes incrustados) para enseñar la demo
// sin servidor: basta con abrir dist-preview/index.html.   npm run build:preview
export default mergeConfig(
  base,
  defineConfig({
    plugins: [viteSingleFile()],
    build: { outDir: 'dist-preview', assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 5000 },
  })
);
