import { setLang, getLang, onLangChange, t } from '../i18n/index.js';
import { ENV } from '../core/env.js';
import { CONFIG } from '../config.js';

// Barra superior: logo, ES/EN, botón de sonido y "Reservar".

const toastEl = () => document.getElementById('toast');
let toastTimer = 0;

export const showToast = (text, ms = 4200) => {
  const el = toastEl();
  if (!el) return;
  el.textContent = text;
  el.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-on'), ms);
};

export const whatsappUrl = () => {
  const msg = getLang() === 'en' ? 'Hello! I would like to book Casa Caracol.' : '¡Hola! Quiero reservar Casa Caracol.';
  return `https://wa.me/${CONFIG.whatsapp.number}?text=${encodeURIComponent(msg)}`;
};

export const initNav = ({ audio }) => {
  const nav = document.getElementById('nav');
  const langButtons = document.querySelectorAll('[data-lang]');
  const syncLang = () => {
    langButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === getLang())));
  };
  langButtons.forEach((b) =>
    b.addEventListener('click', (ev) => {
      ev.stopPropagation();
      setLang(b.dataset.lang);
    }),
  );
  onLangChange(syncLang);
  syncLang();

  // Reservar directo (WhatsApp, sin Airbnb): barra, menú y contacto
  const bookLinks = ['nav-book', 'menu-book', 'contact-wa'].map((id) => document.getElementById(id)).filter(Boolean);
  const syncBook = () => {
    bookLinks.forEach((a) => {
      a.href = whatsappUrl();
      a.target = '_blank';
      a.rel = 'noopener';
    });
  };
  onLangChange(syncBook);
  syncBook();

  // Menú: botón en la barra (aparece cuando el menú ya se ha mostrado en la historia)
  const menuBtn = document.getElementById('nav-menu');
  const setMenuOpen = (open) => {
    document.documentElement.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.dataset.i18nAria = open ? 'menu.close' : 'menu.open';
    menuBtn.setAttribute('aria-label', t(menuBtn.dataset.i18nAria));
  };
  menuBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    setMenuOpen(!document.documentElement.classList.contains('menu-open'));
  });
  document.querySelectorAll('#menu a').forEach((a) => a.addEventListener('click', () => setMenuOpen(false)));
  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') setMenuOpen(false);
  });

  const sound = document.getElementById('sound');
  let hinted = false;
  const syncSound = (playing) => {
    sound.classList.toggle('is-playing', playing);
    sound.setAttribute('aria-pressed', String(playing));
    sound.dataset.i18nAria = playing ? 'sound.off' : 'sound.on';
    sound.setAttribute('aria-label', t(sound.dataset.i18nAria));
    // en iPhone el interruptor de silencio apaga el audio web: se avisa una vez
    if (playing && ENV.ios && !hinted) {
      hinted = true;
      setTimeout(() => showToast(t('sound.silentHint')), 900);
    }
  };
  audio.onChange(syncSound);
  onLangChange(() => syncSound(audio.playing));
  sound.addEventListener('click', (ev) => {
    ev.stopPropagation();
    audio.toggle();
  });

  requestAnimationFrame(() => nav.classList.add('is-ready'));
  return { setMenuOpen, showMenuButton: () => nav.classList.add('has-menu') };
};
