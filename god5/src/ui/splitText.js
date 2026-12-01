// Divide un titolo in parole dentro maschere (per rivelarle una a una).
// Il testo completo resta leggibile ai lettori di schermo in un nodo nascosto.

export function splitWords(el) {
  if (el.dataset.splitDone === el.innerHTML) return el.querySelectorAll('.wi');
  const source = el.cloneNode(true);
  const sr = document.createElement('span');
  sr.className = 'sr-only';
  sr.textContent = source.textContent;
  const visual = document.createElement('span');
  visual.setAttribute('aria-hidden', 'true');

  source.childNodes.forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      node.nodeValue.split(/(\s+)/).forEach((part, i) => {
        if (!part) return;
        if (/^\s+$/.test(part)) visual.appendChild(document.createTextNode(' '));
        else if (i === 0 && visual.lastChild && visual.lastChild.nodeType === Node.ELEMENT_NODE)
          // punteggiatura attaccata alla parola precedente ("sogno." / "sueño?")
          visual.lastChild.firstChild.appendChild(document.createTextNode(part));
        else visual.appendChild(wrap(document.createTextNode(part)));
      });
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      visual.appendChild(wrap(node.cloneNode(true)));
    }
  });

  el.textContent = '';
  el.append(sr, visual);
  el.dataset.splitDone = el.innerHTML;
  return el.querySelectorAll('.wi');
}

function wrap(content) {
  const outer = document.createElement('span');
  outer.className = 'w';
  const inner = document.createElement('span');
  inner.className = 'wi';
  inner.appendChild(content);
  outer.appendChild(inner);
  return outer;
}
