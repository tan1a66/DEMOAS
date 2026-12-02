// TODOS los textos del sitio, en un solo archivo.
// Para cambiar una frase basta con editarla aquí (ES = idioma por defecto).
// Las claves se usan en el HTML con data-i18n="clave" (texto) o
// data-i18n-aria="clave" (aria-label de botones).

export const TRANSLATIONS = {
  es: {
    brand: 'Casa Caracol',
    'nav.book': 'Reservar',
    'sound.on': 'Activar el sonido del mar',
    'sound.off': 'Silenciar el sonido del mar',
    'sound.silentHint': '¿No oyes el mar? Revisa que el iPhone no esté en silencio.',

    // 0 · Intro en la playa
    'intro.title': 'Acerca el oído',
    'intro.tap': 'Toca para escuchar el mar',
    'intro.tapDesktop': 'Haz clic para escuchar el mar',
    'intro.scroll': 'Desliza',
    'intro.scrollDesktop': 'Desplázate',
    'intro.skip': 'Ver la casa',

    // 1 · Descenso
    'descent.line': 'No es solo un caracol…',

    // 2 · Match cut
    'cut.line': '…es donde vas a quedarte.',

    // Menú (aparece cuando la concha se ha convertido en la casa)
    'menu.book': 'Reservar',
    'menu.contact': 'Contacto',
    'menu.gallery': 'Galería',
    'menu.label': 'Menú',
    'menu.open': 'Abrir el menú',
    'menu.close': 'Cerrar el menú',

    // Galería
    'gallery.kicker': 'Galería',
    'gallery.title': 'La casa',
    'gallery.c1': 'La casa entre palmeras',
    'gallery.c2': 'Desde la piscina',
    'gallery.c3': 'La espira y su ventana',
    'gallery.c4': 'La espiral del Caracolito',
    'gallery.c5': 'Fachada al mediodía',
    'gallery.c6': 'Corona de puntas',
    'gallery.c7': 'Tumbonas junto al agua',
    'gallery.c8': 'El mar detrás de las palmeras',
    'gallery.c9': 'Desde el cielo',

    // Historia (EN CONSTRUCCIÓN: texto provisional, a confirmar con los propietarios)
    'history.kicker': 'Historia',
    'history.wip': 'En construcción',
    'history.title': 'Dos hermanos, una concha',
    'history.p1': 'Casa Caracol nació de los hermanos Ocampo: Eduardo, arquitecto, y Octavio, pintor.',
    'history.p2': 'Eduardo imaginó una casa sin esquinas, como el interior de una concha. Octavio llenó sus paredes con su obra.',
    'history.note': 'Texto provisional: a confirmar con los propietarios.',

    // Contacto (datos provisionales)
    'contact.kicker': 'Contacto',
    'contact.title': 'Escríbenos directo, sin intermediarios',
    'contact.place': 'Isla Mujeres, Quintana Roo, México',
    'contact.note': 'Datos provisionales: a confirmar con los propietarios.',

    // Segmentos de reemplazo (fotos que aún faltan)
    'placeholder.label': 'foto pendiente',
  },

  en: {
    brand: 'Casa Caracol',
    'nav.book': 'Book',
    'sound.on': 'Turn on the sound of the sea',
    'sound.off': 'Mute the sound of the sea',
    'sound.silentHint': "Can't hear the sea? Make sure your iPhone isn't on silent.",

    'intro.title': 'Hold it to your ear',
    'intro.tap': 'Tap to hear the sea',
    'intro.tapDesktop': 'Click to hear the sea',
    'intro.scroll': 'Swipe',
    'intro.scrollDesktop': 'Scroll',
    'intro.skip': 'See the house',

    'descent.line': "It's not just a shell…",

    'cut.line': "…it's where you'll stay.",

    'menu.book': 'Book',
    'menu.contact': 'Contact',
    'menu.gallery': 'Gallery',
    'menu.label': 'Menu',
    'menu.open': 'Open the menu',
    'menu.close': 'Close the menu',

    'gallery.kicker': 'Gallery',
    'gallery.title': 'The house',
    'gallery.c1': 'The house among the palms',
    'gallery.c2': 'From the pool',
    'gallery.c3': 'The spire and its window',
    'gallery.c4': 'The Caracolito spiral',
    'gallery.c5': 'Facade at noon',
    'gallery.c6': 'Crown of spikes',
    'gallery.c7': 'Loungers by the water',
    'gallery.c8': 'The sea beyond the palms',
    'gallery.c9': 'From the sky',

    'history.kicker': 'History',
    'history.wip': 'Work in progress',
    'history.title': 'Two brothers, one shell',
    'history.p1': 'Casa Caracol was born from the Ocampo brothers: Eduardo, an architect, and Octavio, a painter.',
    'history.p2': 'Eduardo imagined a house without corners, like the inside of a shell. Octavio filled its walls with his work.',
    'history.note': 'Provisional text: to be confirmed with the owners.',

    'contact.kicker': 'Contact',
    'contact.title': 'Write to us directly, no middlemen',
    'contact.place': 'Isla Mujeres, Quintana Roo, Mexico',
    'contact.note': 'Provisional details: to be confirmed with the owners.',

    'placeholder.label': 'photo pending',
  },
};

export const DEFAULT_LANG = 'es';
