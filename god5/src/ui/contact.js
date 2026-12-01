// V. Invito: modulo essenziale. Senza un servizio configurato apre la posta del visitatore
// con il messaggio già pronto (mailto); con CONFIG.formEndpoint invia i dati in JSON.
import { CONFIG } from '../config.js';
import { dreamState } from '../state.js';
import { i18n } from '../i18n/index.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function initContact() {
  const form = document.getElementById('contact');
  const name = document.getElementById('f-name');
  const email = document.getElementById('f-email');
  const dream = document.getElementById('f-dream');
  const status = document.getElementById('contact-status');
  const note = document.getElementById('contact-note');
  const submit = form.querySelector('button[type="submit"]');

  // indirizzi e social
  document.querySelectorAll('[data-email]').forEach((a) => {
    a.href = `mailto:${CONFIG.email}`;
    a.textContent = CONFIG.email;
  });
  const social = document.getElementById('social');
  social.innerHTML = '';
  CONFIG.social.forEach(({ label, href }) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.className = 'link';
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = label;
    li.appendChild(a);
    social.appendChild(li);
  });
  note.hidden = !!CONFIG.formEndpoint;

  // il sogno scritto prima precompila il campo (finché il visitatore non lo cambia)
  let prefilled = '';
  const prefill = (text) => {
    if (!dream.value || dream.value === prefilled) {
      dream.value = text;
      prefilled = text;
    }
  };
  prefill(dreamState.text);
  dreamState.onChange(prefill);

  const fieldError = (input, key) => {
    const field = input.closest('.field');
    const out = document.getElementById(`${input.id}-error`);
    field.classList.toggle('is-invalid', !!key);
    input.setAttribute('aria-invalid', String(!!key));
    if (key) input.setAttribute('aria-describedby', out.id);
    else input.removeAttribute('aria-describedby');
    out.textContent = key ? i18n.t(key) : '';
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = { name: name.value.trim(), email: email.value.trim(), dream: dream.value.trim(), lang: i18n.lang };
    const nameErr = data.name ? null : 'form.errorName';
    const emailErr = EMAIL_RE.test(data.email) ? null : 'form.errorEmail';
    fieldError(name, nameErr);
    fieldError(email, emailErr);
    if (nameErr) return name.focus();
    if (emailErr) return email.focus();

    if (CONFIG.formEndpoint) {
      submit.disabled = true;
      status.textContent = i18n.t('form.sending');
      try {
        const res = await fetch(CONFIG.formEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error(String(res.status));
        status.textContent = i18n.t('form.success');
        form.reset();
      } catch {
        status.textContent = i18n.t('form.errorSend');
      } finally {
        submit.disabled = false;
      }
      return;
    }

    const lines = [
      i18n.t('mail.greeting'),
      '',
      `${i18n.t('mail.name')} ${data.name}.`,
      data.dream ? `${i18n.t('mail.dream')} ${data.dream}` : '',
      '',
      `${i18n.t('mail.email')} ${data.email}`,
    ].filter((l, i, arr) => l || arr[i - 1]);
    const subject = `${i18n.t('mail.subject')} — ${data.name}`;
    window.location.href = `mailto:${CONFIG.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
    status.textContent = i18n.t('form.mailtoDone');
  });

  // ricontrolla mentre si corregge
  [name, email].forEach((input) =>
    input.addEventListener('input', () => {
      if (input.closest('.field').classList.contains('is-invalid')) {
        const ok = input === email ? EMAIL_RE.test(input.value.trim()) : !!input.value.trim();
        if (ok) fieldError(input, null);
      }
    }),
  );
  i18n.onChange(() => {
    if (name.getAttribute('aria-invalid') === 'true') fieldError(name, 'form.errorName');
    if (email.getAttribute('aria-invalid') === 'true') fieldError(email, 'form.errorEmail');
    status.textContent = '';
  });
}
