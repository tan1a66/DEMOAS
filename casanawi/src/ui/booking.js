// Agenda tu cita: ritual(es), día y hora → el mensaje se arma aquí, se muestra y se envía por WhatsApp.
// No hay sistema de citas detrás: es una solicitud que Casa Näwi confirma por WhatsApp.
import { openWa, waUrl } from './wa.js';
import { DAYS_AHEAD, HOURS, hoursLines } from './schedule.js';

const WEEKDAY = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const WEEKDAY_SHORT = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MONTH = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MONTH_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const SERVICE = { pedicure: 'pedicure', unas: 'uñas', cejas: 'cejas', pestanas: 'pestañas', maquillaje: 'maquillaje' };

const pad = (n) => String(n).padStart(2, '0');
const toIso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromIso = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const joinEs = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} y ${a[a.length - 1]}`);

// horas de un día; las que ya pasaron (o empiezan en menos de una hora) no se pueden elegir
const slotsFor = (date, now = new Date()) => {
  const h = HOURS[date.getDay()];
  if (!h) return [];
  const out = [];
  for (let t = h[0]; t < h[1]; t++) {
    const at = new Date(date);
    at.setHours(t, 0, 0, 0);
    out.push({ value: `${pad(t)}:00`, past: at - now < 60 * 60 * 1000 });
  }
  return out;
};

export const bookingMessage = ({ nombre = '', servicios = [], estilo = 'curva C', dia = '', hora = '' }) => {
  const items = servicios.map((k) =>
    k === 'pestanas' ? `pestañas (${estilo === 'ayuda' ? 'que me ayuden a elegir el estilo' : estilo})` : SERVICE[k]
  );
  let text = `Hola Casa Näwi${nombre ? `, soy ${nombre}` : ''}. Me gustaría agendar una cita${items.length ? ` para ${joinEs(items)}` : ''}`;
  if (!dia) return `${text}. ¿Qué días tienen disponibles?`;
  const d = fromIso(dia);
  text += ` el ${WEEKDAY[d.getDay()]} ${d.getDate()} de ${MONTH[d.getMonth()]}`;
  return hora ? `${text} a las ${hora}. ¿Tienen lugar?` : `${text}. ¿Qué horarios tienen?`;
};

const read = (form) => {
  const f = new FormData(form);
  return {
    nombre: (f.get('nombre') || '').toString().trim(),
    servicios: f.getAll('servicio'),
    estilo: f.get('estilo') || 'curva C',
    dia: f.get('dia') || '',
    hora: f.get('hora') || '',
  };
};

const markChecked = (root) => {
  for (const input of root.querySelectorAll('input[type="radio"], input[type="checkbox"]')) {
    input.closest('label')?.classList.toggle('is-checked', input.checked);
  }
};

const initAgenda = (form) => {
  const daysEl = form.querySelector('[data-days]');
  const timesEl = form.querySelector('[data-times]');
  const preview = form.querySelector('[data-preview]');
  const sealed = form.querySelector('.preview');
  const sub = form.querySelector('[data-sub="pestanas"]');
  const hint = form.querySelector('[data-hours]');
  if (hint) hint.textContent = `${hoursLines().join(' · ')}.`;

  const renderTimes = () => {
    const dia = new FormData(form).get('dia');
    timesEl.replaceChildren();
    if (!dia) return;
    const slots = slotsFor(fromIso(dia));
    if (!slots.some((s) => !s.past)) {
      timesEl.innerHTML = '<p class="times__empty">Ese día ya no hay horarios. Elige otro, por favor.</p>';
      return;
    }
    for (const s of slots) {
      const label = document.createElement('label');
      label.className = `chip${s.past ? ' is-disabled' : ''}`;
      label.innerHTML = `<input type="radio" name="hora" value="${s.value}"${s.past ? ' disabled' : ''} /><span>${s.value}</span>`;
      timesEl.append(label);
    }
  };

  const renderDays = () => {
    daysEl.replaceChildren();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let first = null;
    for (let i = 0; i < DAYS_AHEAD; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      const open = slotsFor(d).some((s) => !s.past);
      const label = document.createElement('label');
      label.className = `day${open ? '' : ' is-closed'}`;
      const name = `${WEEKDAY[d.getDay()]} ${d.getDate()} de ${MONTH[d.getMonth()]}${open ? '' : ', cerrado'}`;
      label.innerHTML =
        `<input type="radio" name="dia" value="${toIso(d)}"${open ? '' : ' disabled'} aria-label="${name}" />` +
        `<span aria-hidden="true"><small>${i === 0 ? 'hoy' : WEEKDAY_SHORT[d.getDay()]}</small><b>${d.getDate()}</b><small>${MONTH_SHORT[d.getMonth()]}</small></span>`;
      daysEl.append(label);
      if (open && !first) first = label.querySelector('input');
    }
    if (first) first.checked = true;
    renderTimes();
  };

  const sync = (e) => {
    if (e?.target?.name === 'dia') renderTimes();
    const data = read(form);
    if (sub) sub.hidden = !data.servicios.includes('pestanas');
    if (data.servicios.length) form.classList.remove('is-missing');
    markChecked(form);
    preview.textContent = bookingMessage(data);
    // con ritual, día, hora y nombre la carta queda lista: se sella con lacre
    sealed.classList.toggle('is-sealed', Boolean(data.servicios.length && data.dia && data.hora && data.nombre));
  };

  form.addEventListener('change', sync);
  form.addEventListener('input', sync);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = read(form);
    if (!data.servicios.length) {
      form.classList.add('is-missing');
      form.querySelector('input[name="servicio"]')?.focus();
      return;
    }
    openWa(bookingMessage(data));
  });
  renderDays();
  sync();

  return {
    // desde Servicios: llega con ese ritual (y, para pestañas, el estilo) ya elegido
    preselect(service, estilo) {
      for (const c of form.querySelectorAll('input[name="servicio"]')) c.checked = c.value === service;
      if (estilo) {
        const r = form.querySelector(`input[name="estilo"][value="${estilo}"]`);
        if (r) r.checked = true;
      }
      // al volver otro día, la agenda empieza en hoy
      if (!form.querySelector('input[name="dia"]:checked')) renderDays();
      sync();
    },
  };
};

export const initBooking = () => {
  for (const a of document.querySelectorAll('[data-wa]')) a.href = waUrl(a.dataset.wa);

  const list = document.querySelector('[data-hours-list]');
  if (list) list.innerHTML = hoursLines().join('<br />');

  const quick = document.getElementById('styles-quick');
  if (quick) {
    quick.addEventListener('change', () => markChecked(quick));
    markChecked(quick);
  }

  const form = document.getElementById('booking');
  const agenda = form ? initAgenda(form) : null;
  for (const a of document.querySelectorAll('[data-book]')) {
    a.addEventListener('click', () => {
      const service = a.dataset.book;
      const estilo = service === 'pestanas' ? quick?.querySelector('input:checked')?.value : null;
      agenda?.preselect(service, estilo);
    });
  }

  // "Avísame cuando abramos": sin servidor, se manda por WhatsApp con su nombre
  document.getElementById('notify')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = new FormData(e.target).get('nombre')?.toString().trim();
    openWa(`Hola Casa Näwi, soy ${name || 'yo'}. Avísenme cuando abran, por favor.`);
  });
};
