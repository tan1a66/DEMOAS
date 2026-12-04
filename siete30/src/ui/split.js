// Divide un texto en palabras con máscara: <span class="w"><span>palabra</span></span>.
// Respeta <em> y <br>. Devuelve los spans interiores (los que se animan).
export const splitWords = (el) => {
  const walk = (node, inEm) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) frag.appendChild(document.createTextNode(' '));
          else {
            const w = document.createElement('span');
            w.className = 'w';
            const inner = document.createElement(inEm ? 'em' : 'span');
            inner.textContent = part;
            w.appendChild(inner);
            frag.appendChild(w);
          }
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') {
        if (n.tagName === 'EM') {
          walk(n, true);
          n.replaceWith(...n.childNodes);
        } else walk(n, inEm);
      }
    });
  };
  walk(el, false);
  return [...el.querySelectorAll('.w > *')];
};
