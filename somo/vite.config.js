import { defineConfig } from 'vite';

// base './' così la build in dist/ si apre anche da una cartella qualsiasi (npm run preview).
export default defineConfig({
  base: './',
  server: { port: 5173, host: true },
  build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 2000 },
});
