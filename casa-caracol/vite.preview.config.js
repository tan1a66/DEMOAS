import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Genera UN SOLO archivo HTML autónomo (JS, CSS, fuentes incrustados) para ver la demo
// sin servidor: basta con abrir dist-preview/index.html con doble clic.
//   npm run build:preview
// Las fotos de public/photos no se incluyen: se ven los segmentos de reemplazo.
export default defineConfig({
  appType: 'mpa',
  resolve: { dedupe: ['three'] },
  plugins: [viteSingleFile()],
  build: {
    outDir: 'dist-preview',
    target: 'es2020',
    assetsInlineLimit: 100_000_000,
    chunkSizeWarningLimit: 5000,
  },
});
