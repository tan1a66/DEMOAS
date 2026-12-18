// npm run pdf → esportazioni/somo-webinar.pdf, una pagina per ogni step (16:9).
// Opzioni: --da N --a M (step, da 0), --lingua it, --senza-build, --immagini (salva anche i jpg)
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { avvia, opzioni, intervallo, nomePasso, USCITA } from './comune.mjs';

const o = opzioni({ da: 0, a: -1, lingua: 'it', uscita: '', immagini: false });
const { page, passi, chiudi } = await avvia(o);
const { da, a } = intervallo(o, passi);
const file = o.uscita || path.join(USCITA, da === 0 && a === passi.length - 1 ? 'somo-webinar.pdf' : `somo-webinar-${da}-${a}.pdf`);

const pdf = await PDFDocument.create();
pdf.setTitle('SOMO · Webinar');
const L = 960, H = 540; // punti tipografici: 16:9, l'immagine dentro è 1920×1080

for (let i = da; i <= a; i++) {
  console.log(nomePasso(passi[i], i));
  await page.evaluate((i) => {
    window.__somo.vai(i, true);
    for (let k = 0; k < 6; k++) window.__somo.avanzaTempo(0.5); // scritte e luce già al loro posto
  }, i);
  const jpg = await page.screenshot({ type: 'jpeg', quality: 85 });
  if (o.immagini) {
    const cartella = path.join(USCITA, 'immagini');
    mkdirSync(cartella, { recursive: true });
    const p = passi[i];
    writeFileSync(path.join(cartella, `${String(i).padStart(3, '0')}-${p.capitolo}-${p.id}-${p.r}.jpg`), jpg);
  }
  const img = await pdf.embedJpg(jpg);
  pdf.addPage([L, H]).drawImage(img, { x: 0, y: 0, width: L, height: H });
}

writeFileSync(file, await pdf.save());
await chiudi();
console.log(`\n✓ ${file} · ${a - da + 1} pagine`);
