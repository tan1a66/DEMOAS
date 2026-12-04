// Datos de Siete 30 Salón Boutique. Todo lo que el salón debe confirmar está marcado con PENDIENTE.
// Los marcadores "___" se pintan en la web como un hueco dorado (clase .blank), a propósito.

export const BRAND = {
  name: 'Siete 30 Salón Boutique',
  instagram: 'https://www.instagram.com/siete30salon/',
  instagramHandle: '@siete30salon',
  instagramFollowers: '94K',
  threads: 'https://www.threads.com/@siete30salon',
};

// Accent de cada sede (terciopelo de sus sillones): CDMX = teal, Mérida = blush.
export const LOCATIONS = {
  cdmx: {
    id: 'cdmx',
    short: 'CDMX',
    name: 'Sucursal Virreyes',
    branch: 'Virreyes',
    city: 'Ciudad de México',
    address: ['Pedregal 49', 'Lomas – Virreyes', 'Ciudad de México'],
    phone: '55 5540 4825',
    phoneHref: 'tel:+525555404825',
    whatsapp: '525560668642', // +52 55 6066 8642
    whatsappLabel: '+52 55 6066 8642',
    // PENDIENTE: horario real
    hours: [
      ['Lunes a sábado', '___ – ___'],
      ['Domingo', '___ – ___'],
    ],
    // Coordenadas aproximadas (calle Pedregal, Lomas Virreyes). PENDIENTE: confirmar el punto exacto.
    coords: [-99.2071, 19.4249],
    mapsQuery: 'Pedregal 49, Lomas - Virreyes, Molino del Rey, Ciudad de México',
    accent: 'teal',
  },
  merida: {
    id: 'merida',
    short: 'Mérida',
    name: 'Sucursal Mérida',
    branch: 'City 32',
    city: 'Mérida, Yucatán',
    // PENDIENTE: dirección completa (local, calle y número) dentro de City 32
    address: ['City 32 · ___', 'Montebello', 'Mérida, Yucatán'],
    phone: '999 913 8571',
    phoneHref: 'tel:+529999138571',
    whatsapp: '529993425418', // +52 999 342 5418
    whatsappLabel: '+52 999 342 5418',
    hours: [
      ['Lunes a sábado', '___ – ___'],
      ['Domingo', '___ – ___'],
    ],
    // Aproximadas: plaza City 32, Av. García Lavín (Montebello). PENDIENTE: confirmar.
    coords: [-89.5985, 21.0272],
    mapsQuery: 'City 32, Av. García Lavín, Montebello, Mérida, Yucatán',
    accent: 'blush',
  },
};

export const LOCATION_IDS = ['cdmx', 'merida'];

// Carta completa (paso 2 de la reserva). PENDIENTE: duraciones y precios reales.
export const SERVICES = [
  { id: 'balayage', name: 'Balayage', note: 'Color pintado a mano', duration: '___', price: '___' },
  { id: 'color', name: 'Color', note: 'Tono global, retoque o gloss', duration: '___', price: '___' },
  { id: 'extensiones', name: 'Extensiones', note: 'Largo y volumen invisibles', duration: '___', price: '___' },
  { id: 'headspa', name: 'Head Spa', note: 'Ritual para el cuero cabelludo', duration: '___', price: '___' },
  { id: 'corte', name: 'Corte y peinado', note: 'Diseñado para tu rostro', duration: '___', price: '___' },
  { id: 'tratamientos', name: 'Tratamientos', note: 'Hidratación y reconstrucción', duration: '___', price: '___' },
  { id: 'manicure', name: 'Manicure', note: 'Manos impecables', duration: '___', price: '___' },
  { id: 'pedicure', name: 'Pedicure', note: 'Pies listos para lucirse', duration: '___', price: '___' },
];

export const serviceById = (id) => SERVICES.find((s) => s.id === id);

// Sección fijada "Servicios": una herramienta presenta cada servicio.
// `book` = servicio que queda preseleccionado en la reserva.
export const SHOWCASE = [
  {
    tool: 'colorBrush',
    title: ['Balayage', '& Color'],
    line: 'Color pintado a mano, con luz justo donde tu rostro la pide.',
    duration: '___',
    price: '___',
    book: 'balayage',
    ghost: 'Luz',
  },
  {
    tool: 'extension',
    title: ['Extensiones'],
    line: 'Largo y volumen que se mueven contigo y nadie nota.',
    duration: '___',
    price: '___',
    book: 'extensiones',
    ghost: 'Largo',
  },
  {
    tool: 'mist',
    title: ['Head Spa'],
    line: 'Limpieza profunda, vapor y masaje. Una pausa total para tu cuero cabelludo.',
    duration: '___',
    price: '___',
    book: 'headspa',
    ghost: 'Pausa',
  },
  {
    tool: 'scissors',
    title: ['Corte', 'y peinado'],
    line: 'Un corte pensado para tu rostro, tu textura y tu día a día.',
    duration: '___',
    price: '___',
    book: 'corte',
    ghost: 'Forma',
  },
  {
    tool: 'polish',
    title: ['Manicure', '& Pedicure'],
    line: 'Manos y pies impecables, con un acabado que dura.',
    duration: '___',
    price: '___',
    book: 'manicure',
    ghost: 'Brillo',
  },
];

// Reserva: franjas de 30 min de 10:00 a 19:30. La disponibilidad es de muestra (determinista por día y sede).
export const BOOKING = {
  days: 14,
  firstSlot: 10 * 60,
  lastSlot: 19 * 60 + 30,
  step: 30,
  todayMarginMin: 60, // hoy: solo horarios con al menos 1 h de margen
};

export const waUrl = (number, text) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
export const mapsDirections = (q) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`;
