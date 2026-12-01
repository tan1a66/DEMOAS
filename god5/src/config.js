// Impostazioni da completare prima della pubblicazione.
export const CONFIG = {
  // SEGNAPOSTO: sostituire con l'indirizzo reale di GOD5.
  email: 'ciao@god5.example',

  // Se vuoto, il modulo apre la posta del visitatore (mailto) con il messaggio pronto.
  // Per ricevere i messaggi senza mailto: inserire l'URL di un servizio che accetta POST JSON
  // (es. Formspree, un endpoint proprio). Il corpo inviato è { name, email, dream, lang }.
  formEndpoint: '',

  // SEGNAPOSTO: link reali dei profili social.
  social: [
    { label: 'Instagram', href: 'https://www.instagram.com/' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/' },
  ],

  languages: ['it', 'en', 'es'],
  defaultLanguage: 'it',
};

// Qualità degli effetti: leggera su smartphone, piena su desktop.
export const QUALITY = {
  desktop: { dpr: 1.75, bigHand: 15000, smallHand: 8000, dream: 3600, stars: 520, inkScale: 0.5, octaves: 5 },
  mobile: { dpr: 1.35, bigHand: 6500, smallHand: 3600, dream: 1500, stars: 220, inkScale: 0.35, octaves: 3 },
};
