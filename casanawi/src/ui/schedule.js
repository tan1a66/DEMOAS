// Horario de Casa Näwi. PROVISIONAL: confirmarlo con ellas y cambiarlo solo aquí (la agenda y
// Contacto salen de estos datos). 0 = domingo … 6 = sábado · [abre, cierra) en horas · sin entrada = cerrado.
export const HOURS = { 1: [10, 19], 2: [10, 19], 3: [10, 19], 4: [10, 19], 5: [10, 19], 6: [10, 15] };

// cuántos días se ven en la agenda
export const DAYS_AHEAD = 21;

const DAY_NAMES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const hh = (h) => `${String(h).padStart(2, '0')}:00`;
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// "Lunes a viernes, 10:00 a 19:00" · "Sábado, 10:00 a 15:00"
export const hoursLines = () => {
  const lines = [];
  const order = [1, 2, 3, 4, 5, 6, 0];
  for (let i = 0; i < order.length; ) {
    const h = HOURS[order[i]];
    let j = i;
    while (j + 1 < order.length && h && HOURS[order[j + 1]]?.join() === h.join()) j++;
    if (h) {
      const days = i === j ? DAY_NAMES[order[i]] : `${DAY_NAMES[order[i]]} a ${DAY_NAMES[order[j]]}`;
      lines.push(`${cap(days)}, ${hh(h[0])} a ${hh(h[1])}`);
    }
    i = j + 1;
  }
  return lines;
};
