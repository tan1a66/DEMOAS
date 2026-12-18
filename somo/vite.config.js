import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Due pagine: index.html = il viaggio (pezzo campione), bozza.html = la prima versione a slide.
const PAGINE = { index: resolve(__dirname, 'index.html'), bozza: resolve(__dirname, 'bozza.html') };

// base './' così la build in dist/ si apre anche da una cartella qualsiasi (npm run preview).
// Modalità 'singola' (npm run html): tutto in un unico file HTML, vedi scripts/html-singolo.mjs.
export default defineConfig(({ mode }) => ({
  base: './',
  server: { port: 5173, host: true },
  build: mode === 'singola'
    ? {
        outDir: 'dist-singola',
        assetsInlineLimit: 100_000_000,
        cssCodeSplit: false,
        modulePreload: false,
        copyPublicDir: false,
        chunkSizeWarningLimit: 5000,
        rollupOptions: { input: PAGINE[process.env.SOMO_PAGINA || 'index'], output: { inlineDynamicImports: true } },
      }
    : { assetsInlineLimit: 0, chunkSizeWarningLimit: 2000, rollupOptions: { input: PAGINE } },
}));
