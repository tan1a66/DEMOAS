import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// UN SOLO archivo HTML autónomo (JS, CSS y fuentes incrustados) para enseñar la demo sin servidor:
// basta con abrir dist-preview/index.html con doble clic. (El mapa necesita internet para las teselas.)
//   npm run build:preview
export default defineConfig({
  resolve: { dedupe: ['three'] },
  plugins: [viteSingleFile()],
  build: {
    outDir: 'dist-preview',
    assetsInlineLimit: 100_000_000,
    chunkSizeWarningLimit: 5000,
    target: 'es2020',
  },
});
