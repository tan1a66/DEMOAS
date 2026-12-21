// "Abierto ahora · cierra a las 10 PM" / "Cerrado · abre hoy a las 7 PM", con la hora de Mérida
// (no la del teléfono de quien mira). Rellena los elementos con [data-status].

import { HORARIO } from './config.js';

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const clock = new Intl.DateTimeFormat('en-US', {
  timeZone: HORARIO.zona,
  weekday: 'short',
  hour: 'numeric',
  minute: 'numeric',
  hourCycle: 'h23',
});

// día de la semana (0 = domingo) y minutos desde medianoche, en Mérida
export function meridaNow(date = new Date()) {
  const part = (type) => clock.formatToParts(date).find((p) => p.type === type).value;
  return { day: WEEK.indexOf(part('weekday')), min: (Number(part('hour')) % 24) * 60 + Number(part('minute')) };
}

// 19 * 60 → "7 PM" · 19 * 60 + 30 → "7:30 PM"
export const hora = (m) => {
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${((h + 11) % 12) + 1}${mm ? `:${String(mm).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
};

export function status(date = new Date()) {
  const { day, min } = meridaNow(date);
  const { dias, abre, cierra } = HORARIO;
  if (dias.includes(day) && min >= abre && min < cierra) {
    const left = cierra - min;
    return { open: true, text: left <= 30 ? `Abierto · cierra en ${left} min` : `Abierto ahora · cierra a las ${hora(cierra)}` };
  }
  // próxima apertura: hoy (si aún no abre), mañana o el próximo día con servicio
  for (let i = 0; i < 8; i++) {
    const d = (day + i) % 7;
    if (!dias.includes(d) || (i === 0 && min >= abre)) continue;
    const cuando = i === 0 ? 'hoy' : i === 1 ? 'mañana' : `el ${DIAS[d]}`;
    return { open: false, text: `Cerrado · abre ${cuando} a las ${hora(abre)}`, cuando };
  }
  return { open: false, text: 'Cerrado' };
}

export function initHours() {
  const paint = () => {
    const s = status();
    document.documentElement.dataset.open = s.open ? 'si' : 'no';
    document.querySelectorAll('[data-status]').forEach((el) => {
      el.classList.toggle('is-open', s.open);
      el.classList.toggle('is-closed', !s.open);
      const t = el.querySelector('.status-text') || el;
      if (t.textContent !== s.text) t.textContent = s.text;
    });
  };
  paint();
  setInterval(paint, 30000);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && paint());
  return paint;
}
