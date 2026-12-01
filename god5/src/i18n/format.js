// Formattazione dei testi, condivisa tra il browser e il plugin Vite che scrive l'HTML statico.
// Nei testi, *parola* indica una parola chiave: diventa <em class="kw">parola</em>
// (serif corsivo, distorsione liquida al passaggio del cursore).

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => ESC[c]);

export const plain = (value) => String(value).replace(/\*/g, '');

export const rich = (value) =>
  escapeHtml(value).replace(/\*([^*]+)\*/g, '<em class="kw">$1</em>');

export const lookup = (dict, key) =>
  key.split('.').reduce((node, part) => (node == null ? undefined : node[part]), dict);
