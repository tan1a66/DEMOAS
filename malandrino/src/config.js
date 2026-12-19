// Datos de contacto y enlaces del negocio.

export const PHONE_DISPLAY = '+52 999 227 1008';
export const PHONE_TEL = 'tel:+529992271008';
export const WHATSAPP = '529992271008';

// Enlace general para pedir (texto fijo indicado por el cliente).
export const ORDER_URL = 'https://wa.me/529992271008?text=Hola%20Malandrino!%20Quiero%20hacer%20un%20pedido';

// Enlace "Pedir" de cada producto, con el mensaje ya escrito.
export const itemOrderUrl = (nombre) =>
  `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Hola Malandrino! Quiero pedir un ${nombre} 🍕`)}`;

export const INSTAGRAM = { handle: '@malandrino_napoletano', url: 'https://www.instagram.com/malandrino_napoletano/' };

// Ubicación (de la gráfica "Ubicación Malandrina" del cliente).
export const UBICACION = {
  lugar: 'La Gran Manada',
  calle: 'Calle 33A entre 56 y 58',
  colonia: 'Col. San Juan Bautista',
  horario: 'Lun - Sáb | 7PM a 10PM',
  // Búsqueda en Google Maps: cambiar por el enlace exacto del lugar cuando lo tengamos.
  mapsUrl:
    'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent('La Gran Manada, Calle 33A entre 56 y 58, San Juan Bautista, Mérida, Yucatán'),
};

// Retratos de los personajes (personaje-[id].jpg / .png): se colorean al construir el sitio.
// 'rojo' = rojo y blanco (bordeaux y crema de la marca) · 'bn' = blanco y negro.
export const PERSONAJE_TONO = 'rojo';
