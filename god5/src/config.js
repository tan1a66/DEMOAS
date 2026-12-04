// Impostazioni da completare prima della pubblicazione.
export const CONFIG = {
  // Indirizzo pubblico del sito: serve all'anteprima dei link (WhatsApp, iMessage, social),
  // che vuole l'immagine con l'indirizzo completo. Su Vercel con build da Git vale quello del progetto.
  siteUrl: 'https://god5.vercel.app',

  // Indirizzo di contatto di GOD5 (modulo, link "Scrivici", footer).
  email: 'god.unlimited.5s@gmail.com',

  // Se vuoto, il modulo apre la posta del visitatore (mailto) con il messaggio pronto.
  // Per ricevere i messaggi senza mailto: inserire l'URL di un servizio che accetta POST JSON
  // (es. Formspree, un endpoint proprio). Il corpo inviato è { name, email, dream, lang }.
  formEndpoint: '',

  // SEGNAPOSTO: link reali dei profili social.
  social: [
    { label: 'Instagram', href: 'https://www.instagram.com/' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/' },
  ],

  // Mano grande da modello 3D reale ("Female hand" di deep3dstudio, Sketchfab).
  // ATTENZIONE: licenza CC BY-NC 4.0 = solo uso NON commerciale, con attribuzione.
  // Per pubblicare il sito di GOD5 serve il permesso dell'autore (o una licenza commerciale).
  // false = torna alla mano scolpita procedurale (nessun vincolo di licenza).
  realHand: true,

  languages: ['it', 'en', 'es'],
  defaultLanguage: 'it',
};

// Qualità degli effetti: leggera su smartphone, piena su desktop.
export const QUALITY = {
  desktop: { dpr: 1.6, cell: 0.016, dust: 9000, dream: 3600, stars: 520, inkScale: 0.5, octaves: 5 },
  mobile: { dpr: 1.5, cell: 0.024, dust: 3500, dream: 1500, stars: 220, inkScale: 0.35, octaves: 3 },
};
