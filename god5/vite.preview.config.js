import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { i18nHtml } from './scripts/i18n-html.js';

// Un solo file HTML autonomo (JS, CSS, font e immagini incorporati):
// si apre con doppio clic, senza server.   npm run build:preview  ->  dist-preview/index.html
export default defineConfig({
  base: './',
  resolve: { dedupe: ['three'] },
  plugins: [i18nHtml({ inlineImages: true }), viteSingleFile()],
  build: {
    outDir: 'dist-preview',
    target: 'es2020',
    assetsInlineLimit: 100_000_000,
    chunkSizeWarningLimit: 5000,
  },
});
