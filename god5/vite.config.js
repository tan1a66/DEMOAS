import { defineConfig } from 'vite';
import { i18nHtml } from './scripts/i18n-html.js';

export default defineConfig({
  base: './',
  resolve: { dedupe: ['three'] },
  plugins: [i18nHtml()],
  server: { host: 'localhost' },
  build: { target: 'es2020', chunkSizeWarningLimit: 900 },
});
