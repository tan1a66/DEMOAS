// npm run record → esportazioni/somo-webinar.mp4 (1920×1080, 30 fps)
// Percorre tutti gli step come farebbe Alessia: ogni movimento viene registrato fotogramma per fotogramma
// con un orologio virtuale (il video è fluido anche se il computer è lento), poi ogni step resta fermo
// per --pausa secondi. Opzioni: --da N --a M (step, da 0), --pausa 3, --fps 30, --lingua it, --senza-build
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';
import ffmpeg from 'ffmpeg-static';
import { avvia, opzioni, intervallo, nomePasso, USCITA } from './comune.mjs';

const o = opzioni({ da: 0, a: -1, pausa: 3, fps: 30, lingua: 'it', minimo: 1.5, uscita: '' });
const { page, passi, chiudi } = await avvia(o);
const { da, a } = intervallo(o, passi);
const file = o.uscita || path.join(USCITA, da === 0 && a === passi.length - 1 ? 'somo-webinar.mp4' : `somo-webinar-${da}-${a}.mp4`);

const ff = spawn(ffmpeg, [
  '-y', '-loglevel', 'error',
  '-f', 'image2pipe', '-framerate', String(o.fps), '-vcodec', 'mjpeg', '-i', '-',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
  file,
], { stdio: ['pipe', 'inherit', 'inherit'] });

const scrivi = async (buf) => { if (!ff.stdin.write(buf)) await once(ff.stdin, 'drain'); };
const scatto = () => page.screenshot({ type: 'jpeg', quality: 92 });
const dt = 1 / o.fps;
let fotogrammi = 0;

for (let i = da; i <= a; i++) {
  console.log(nomePasso(passi[i], i));
  // Il primo step parte già in posizione; gli altri come durante il webinar (con il movimento).
  await page.evaluate(([i, subito]) => window.__somo.vai(i, subito), [i, i === da]);
  // Movimento: un fotogramma alla volta finché la scena si ferma (e almeno --minimo secondi per le scritte).
  for (let t = 0; ; t += dt) {
    await scrivi(await scatto()); fotogrammi++;
    const fermo = !(await page.evaluate((dt) => { window.__somo.avanzaTempo(dt); return window.__somo.inMovimento(); }, dt));
    if (fermo && t >= o.minimo) break;
  }
  // Pausa: l'immagine è ferma, la ripeto senza ridisegnare.
  const fermo = await scatto();
  for (let k = 0; k < Math.round(o.pausa * o.fps); k++) { await scrivi(fermo); fotogrammi++; }
}

ff.stdin.end();
await once(ff, 'close');
await chiudi();
console.log(`\n✓ ${file} · ${(fotogrammi / o.fps / 60).toFixed(1)} minuti`);
