// Grana da pellicola: una piccola tessera di rumore generata al volo (niente immagini da scaricare),
// ripetuta su un livello che si sposta a scatti.
export function initGrain() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    // granelli chiari radi su fondo scuro: il nero resta profondo
    const g = Math.pow(Math.random(), 3.2) * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = g;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const el = document.querySelector('.fx-grain');
  el.style.backgroundImage = `url(${c.toDataURL('image/png')})`;
}
