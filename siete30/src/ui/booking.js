import gsap from 'gsap';
import { LOCATIONS, LOCATION_IDS, SERVICES, BOOKING, serviceById, waUrl } from '../data/content.js';

// Reserva en 5 pasos: sucursal → servicio → día → hora → nombre y teléfono.
// Al confirmar se abre el WhatsApp de la sucursal elegida con el mensaje ya escrito
// (ningún dato pasa por este sitio). La disponibilidad es de muestra y determinista.

const fmtWeek = new Intl.DateTimeFormat('es-MX', { weekday: 'short' });
const fmtMonth = new Intl.DateTimeFormat('es-MX', { month: 'short' });
const fmtLong = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
const fmtShort = new Intl.DateTimeFormat('es-MX', { weekday: 'short', day: 'numeric', month: 'short' });
const clean = (s) => s.replace(/\./g, '');
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const SEDE_MSG = { cdmx: 'Virreyes (CDMX)', merida: 'Mérida' };
const PLACE = { cdmx: 'Lomas – Virreyes', merida: 'City 32 · Montebello' };

// Ocupación de muestra: pseudoaleatoria pero estable por sede + día + hora
const hash = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
};
const busy = (loc, day, m) => {
  const base = hash(`${loc}|${day}|${m}`);
  const peak = m >= 12 * 60 && m < 15 * 60 ? 0.14 : 0; // la media tarde se llena antes
  const weekend = new Date(day).getDay() === 6 ? 0.12 : 0;
  return base < 0.3 + peak + weekend;
};

const ICON_ARROW = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" /></svg>';

export const createBooking = ({ root, reduced, onLocChange, onRequestClose, onStepChange }) => {
  const $ = (s) => root.querySelector(s);
  const $$ = (s) => [...root.querySelectorAll(s)];
  const state = { step: 1, loc: null, svc: null, day: null, time: null, name: '', tel: '' };

  // ——— Opciones ———
  $('[data-bk-locs]').innerHTML = LOCATION_IDS.map((id) => {
    const L = LOCATIONS[id];
    return `<button type="button" class="opt opt--loc" role="radio" aria-checked="false" data-loc="${id}">
      <span class="opt__city">${L.short}</span>
      <span class="opt__place">${L.name}</span>
      <span class="opt__addr">${PLACE[id]}<br />Tel. ${L.phone}</span>
    </button>`;
  }).join('');
  $('[data-bk-locs]').setAttribute('role', 'radiogroup');
  $('[data-bk-locs]').setAttribute('aria-label', 'Sucursal');

  $('[data-bk-svcs]').innerHTML = SERVICES.map(
    (s) => `<button type="button" class="opt opt--svc" role="radio" aria-checked="false" data-svc="${s.id}">
      <span class="opt__name">${s.name}</span>
      <span class="opt__meta">${s.note} · Desde $<span class="blank">___</span></span>
    </button>`
  ).join('');
  $('[data-bk-svcs]').setAttribute('role', 'radiogroup');
  $('[data-bk-svcs]').setAttribute('aria-label', 'Servicio');

  const days = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = 0; i < BOOKING.days; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    days.push(d);
  }
  const dayKey = (d) => d.toISOString().slice(0, 10);
  $('[data-bk-days]').innerHTML = days
    .map((d, i) => {
      const top = i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : clean(fmtWeek.format(d));
      return `<button type="button" class="day" role="option" aria-selected="false" data-day="${i}" aria-label="${cap(fmtLong.format(d))}">
        <small>${top}</small><b>${d.getDate()}</b><small>${clean(fmtMonth.format(d))}</small>
      </button>`;
    })
    .join('');

  // ——— Lectura y pintado ———
  const slotsFor = (loc, dayIdx) => {
    const d = days[dayIdx];
    const now = new Date();
    const isToday = dayIdx === 0;
    const limit = now.getHours() * 60 + now.getMinutes() + BOOKING.todayMarginMin;
    const out = [];
    for (let m = BOOKING.firstSlot; m <= BOOKING.lastSlot; m += BOOKING.step) {
      const past = isToday && m < limit;
      out.push({ m, label: hhmm(m), free: !past && !busy(loc || 'cdmx', dayKey(d), m) });
    }
    return out;
  };

  const renderTimes = () => {
    const box = $('[data-bk-times]');
    const label = $('[data-bk-daylabel]');
    if (state.day == null) {
      box.innerHTML = '';
      label.textContent = '';
      return;
    }
    const d = days[state.day];
    label.textContent = `${cap(fmtLong.format(d))} · ${LOCATIONS[state.loc]?.name || ''}`;
    const slots = slotsFor(state.loc, state.day);
    if (state.time && !slots.find((s) => s.label === state.time && s.free)) state.time = null;
    const free = slots.filter((s) => s.free).length;
    box.innerHTML = free
      ? slots
          .map(
            (s, k) =>
              `<button type="button" class="slot" role="option" style="--i:${k}" data-time="${s.label}" ${s.free ? '' : 'disabled aria-disabled="true"'} aria-selected="${s.label === state.time}">${s.label}</button>`
          )
          .join('')
      : `<p class="bk__empty">Hoy ya no quedan horarios. Elige otro día.</p>`;
  };

  const steps = $$('.bk__step');
  // siempre con fecha explícita ("el viernes 4 de diciembre"), también para hoy y mañana
  const dayLabel = () => (state.day == null ? '' : `el ${fmtLong.format(days[state.day]).replace(',', '')}`);
  const complete = (k) =>
    ({ 1: !!state.loc, 2: !!state.svc, 3: state.day != null, 4: !!state.time, 5: state.name.trim().length > 1 && digits(state.tel).length >= 10 })[k];
  const firstIncomplete = () => [1, 2, 3, 4, 5].find((k) => !complete(k)) || 5;
  const digits = (s) => String(s || '').replace(/\D/g, '');

  const paint = () => {
    $$('[data-loc]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.loc === state.loc)));
    $$('[data-svc]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.svc === state.svc)));
    $$('[data-day]').forEach((b) => b.setAttribute('aria-selected', String(+b.dataset.day === state.day)));
    $$('[data-time]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.time === state.time)));

    const sum = {
      loc: state.loc ? `${LOCATIONS[state.loc].short} · ${LOCATIONS[state.loc].branch}` : '',
      svc: state.svc ? serviceById(state.svc).name : '',
      day: state.day != null ? cap(clean(fmtShort.format(days[state.day]))) : '',
      time: state.time ? `${state.time} h` : '',
      name: state.name.trim(),
    };
    Object.entries(sum).forEach(([k, v]) => {
      const dd = $(`[data-sum="${k}"]`);
      dd.textContent = v || '—';
      dd.classList.toggle('is-set', !!v);
      dd.parentElement.classList.toggle('is-set', !!v);
    });
    $('[data-bk-mini]').textContent = [sum.loc && LOCATIONS[state.loc].short, sum.svc, sum.day, state.time].filter(Boolean).join(' · ');

    // progreso
    const reach = firstIncomplete();
    $$('.bk__progress li').forEach((li) => {
      const k = +li.dataset.p;
      li.classList.toggle('is-current', k === state.step);
      li.classList.toggle('is-done', complete(k) && k !== state.step);
      li.querySelector('button').disabled = k > reach && !complete(k);
    });
    root.dataset.step = String(state.step);
    const next = $('[data-bk-next]');
    const label = $('[data-bk-next-label]');
    if (state.step === 5) {
      label.textContent = 'Confirmar por WhatsApp';
      next.disabled = false;
    } else {
      label.textContent = 'Continuar';
      next.disabled = !complete(state.step);
    }
  };

  // ——— Navegación entre pasos ———
  let animating = null;
  const go = (k, { instant = false } = {}) => {
    k = Math.max(1, Math.min(6, k));
    const from = state.step;
    if (k === from && !instant) return;
    const dir = k >= from ? 1 : -1;
    state.step = k;
    if (k === 4) renderTimes();
    paint();
    const outEl = steps.find((s) => +s.dataset.s === from);
    const inEl = steps.find((s) => +s.dataset.s === k);
    animating?.kill();
    steps.forEach((s) => {
      if (s !== inEl && s !== outEl) s.hidden = true;
    });
    onStepChange?.(k);
    const scroller = root.closest('.sheet') ? root.querySelector('.bk__body') : null;
    if (instant || reduced || outEl === inEl) {
      if (outEl) outEl.hidden = outEl !== inEl;
      inEl.hidden = false;
      gsap.set(inEl, { clearProps: 'all' });
      if (scroller) scroller.scrollTop = 0;
      return;
    }
    animating = gsap.timeline();
    animating.to(outEl, { opacity: 0, x: -28 * dir, duration: 0.28, ease: 'power2.in' });
    animating.add(() => {
      outEl.hidden = true;
      gsap.set(outEl, { clearProps: 'all' });
      inEl.hidden = false;
      if (scroller) scroller.scrollTop = 0;
    });
    animating.fromTo(inEl, { opacity: 0, x: 34 * dir }, { opacity: 1, x: 0, duration: 0.75, ease: 'expo.out', clearProps: 'transform' });
    const kids = inEl.querySelectorAll('.opt, .day, .slot, .field, .bk__done-actions > *');
    if (kids.length) animating.fromTo(kids, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.7, ease: 'expo.out', stagger: Math.min(0.035, 0.5 / kids.length), clearProps: 'all' }, '<0.05');
    if (k === 3) animating.add(() => scrollDayIntoView(), '<');
  };
  const scrollDayIntoView = () => {
    if (state.day == null) return;
    const el = $(`[data-day="${state.day}"]`);
    const strip = $('[data-bk-days]');
    strip.scrollTo({ left: Math.max(0, el.offsetLeft - 40), behavior: 'smooth' });
  };

  let autoT = 0;
  const advance = () => {
    clearTimeout(autoT);
    autoT = setTimeout(() => go(firstIncomplete()), reduced ? 0 : 340);
  };

  // ——— Eventos ———
  root.addEventListener('click', (e) => {
    const t = e.target;
    const loc = t.closest('[data-loc]');
    if (loc && root.contains(loc)) {
      setLoc(loc.dataset.loc, { notify: true });
      advance();
      return;
    }
    const svc = t.closest('[data-svc]');
    if (svc) {
      state.svc = svc.dataset.svc;
      paint();
      advance();
      return;
    }
    const day = t.closest('[data-day]');
    if (day) {
      state.day = +day.dataset.day;
      renderTimes();
      paint();
      advance();
      return;
    }
    const time = t.closest('[data-time]');
    if (time && !time.disabled) {
      state.time = time.dataset.time;
      paint();
      advance();
      return;
    }
    const goBtn = t.closest('[data-go]');
    if (goBtn && !goBtn.disabled) {
      go(+goBtn.dataset.go);
      return;
    }
    if (t.closest('[data-bk-back]')) {
      go(state.step - 1);
      return;
    }
    if (t.closest('[data-bk-next]')) {
      if (state.step < 5) go(state.step + 1);
      else confirm();
      return;
    }
    if (t.closest('[data-bk-restart]')) {
      state.svc = null;
      state.day = null;
      state.time = null;
      go(state.loc ? 2 : 1);
      return;
    }
    if (t.closest('[data-bk-close]')) onRequestClose?.();
  });

  const form = $('[data-bk-form]');
  const fName = form.elements.nombre;
  const fTel = form.elements.tel;
  form.addEventListener('input', () => {
    state.name = fName.value;
    state.tel = fTel.value;
    fName.closest('.field').classList.remove('is-error');
    fTel.closest('.field').classList.remove('is-error');
    form.querySelectorAll('.field__err').forEach((e) => (e.hidden = true));
    paint();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    confirm();
  });

  const message = () => {
    const s = serviceById(state.svc).name;
    let m = `Hola Siete 30, quiero reservar ${s} en la sucursal ${SEDE_MSG[state.loc]} ${dayLabel()} a las ${state.time}. Mi nombre es ${state.name.trim()}.`;
    const tel = digits(state.tel);
    if (tel) m += ` Mi teléfono es ${tel.length === 10 ? `${tel.slice(0, 2)} ${tel.slice(2, 6)} ${tel.slice(6)}` : state.tel.trim()}.`;
    return m;
  };

  const confirm = () => {
    const missing = [1, 2, 3, 4].find((k) => !complete(k));
    if (missing) {
      go(missing);
      return;
    }
    let ok = true;
    if (state.name.trim().length < 2) {
      fName.closest('.field').classList.add('is-error');
      fName.closest('.field').querySelector('.field__err').hidden = false;
      ok = false;
    }
    if (digits(state.tel).length < 10) {
      fTel.closest('.field').classList.add('is-error');
      fTel.closest('.field').querySelector('.field__err').hidden = false;
      ok = false;
    }
    if (!ok) {
      (state.name.trim().length < 2 ? fName : fTel).focus();
      return;
    }
    const url = waUrl(LOCATIONS[state.loc].whatsapp, message());
    $('[data-bk-wa]').href = url;
    $('[data-bk-done-loc]').textContent = LOCATIONS[state.loc].name;
    window.open(url, '_blank', 'noopener');
    go(6);
  };

  // ——— API ———
  const setLoc = (loc, { notify = false } = {}) => {
    if (!LOCATIONS[loc]) return;
    state.loc = loc;
    if (state.day != null) renderTimes();
    paint();
    if (notify) onLocChange?.(loc);
  };

  // Abre la reserva con lo que ya sabemos (servicio y/o sucursal) en el primer paso pendiente
  const start = ({ svc, loc } = {}) => {
    if (state.step === 6) {
      state.svc = null;
      state.day = null;
      state.time = null;
    }
    if (loc) setLoc(loc);
    if (svc && serviceById(svc)) state.svc = svc;
    paint();
    go(firstIncomplete(), { instant: true });
  };

  paint();
  go(1, { instant: true });

  return { start, setLoc, state, go, message };
};

export const nextArrow = ICON_ARROW;
