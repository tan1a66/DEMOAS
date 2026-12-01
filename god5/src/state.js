// Stato condiviso minimo: il sogno del visitatore.
// Resta solo nel browser (sessione corrente): non viene inviato a nessuno.
const KEY = 'god5.dream';
const listeners = new Set();

function read() {
  try {
    return sessionStorage.getItem(KEY) || '';
  } catch {
    return '';
  }
}

export const dreamState = {
  text: read(),
  /** true solo se il sogno è stato scritto in questa visita (e quindi è nel cielo) */
  launched: false,
  set(text, { launched = false } = {}) {
    this.text = text.trim();
    this.launched = launched;
    try {
      if (this.text) sessionStorage.setItem(KEY, this.text);
      else sessionStorage.removeItem(KEY);
    } catch {
      /* niente */
    }
    listeners.forEach((fn) => fn(this.text));
  },
  onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};
