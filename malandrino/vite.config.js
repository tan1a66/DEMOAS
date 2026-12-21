import { defineConfig } from 'vite';

// Indirizzo pubblico del sito, per l'anteprima dei link (og:image deve essere un URL assoluto).
// Su Vercel arriva da solo (dominio di produzione); altrimenti: SITE_URL=https://... npm run build
const siteUrl = (
  process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '')
).replace(/\/+$/, '');

const siteUrlPlugin = {
  name: 'site-url',
  transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', siteUrl),
};

export default defineConfig({
  plugins: [siteUrlPlugin],
  build: {
    // Los archivos de Vite van en /static para no confundirlos con la carpeta /assets de las fotos.
    assetsDir: 'static',
    target: 'es2020',
  },
  server: { host: true },
});
