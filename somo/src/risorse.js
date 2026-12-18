// Nel file HTML unico (npm run html) immagini e texture sono incluse nel file stesso:
// window.__RISORSE associa il percorso ('img/x.jpg') al contenuto. Altrimenti si usa il percorso.
export const risorsa = (percorso) => (window.__RISORSE && window.__RISORSE[percorso]) || percorso;
