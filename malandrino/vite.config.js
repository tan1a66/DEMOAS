import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    // Los archivos de Vite van en /static para no confundirlos con la carpeta /assets de las fotos.
    assetsDir: 'static',
    target: 'es2020',
  },
  server: { host: true },
});
