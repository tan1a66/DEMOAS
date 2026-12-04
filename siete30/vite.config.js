import { defineConfig } from 'vite';

export default defineConfig({
  resolve: { dedupe: ['three'] },
  server: { host: 'localhost' },
  // three.js y MapLibre van en chunks aparte y se cargan bajo demanda: es normal que pesen > 500 kB
  build: { chunkSizeWarningLimit: 1100, target: 'es2020' },
});
