// La scrivania: nelle fermate con i documenti, i fogli stanno su un piano di noce sotto una luce calda.
// Si spostano trascinandoli, si aprono con un clic (vengono al centro, grandi), un altro clic li rimette giù.
// Il clic sul piano (fuori dai fogli) fa avanzare come sempre: i fogli hanno data-tocca.
import gsap from 'gsap';

let primo = 50;

/** Trasforma le immagini di una scheda (dentro .media) in fogli sulla scrivania. */
export function preparaScrivania(el, scala) {
  const figure = [...el.querySelectorAll('.media figure.figura')];
  if (!figure.length) return null;
  const piano = document.createElement('div');
  piano.className = 'scrivania';
  piano.innerHTML = '<div class="luce-scrivania"></div>';
  const velo = document.createElement('div');
  velo.className = 'velo-scrivania';
  velo.dataset.tocca = 'chiudi'; velo.dataset.parola = 'Chiudi';
  const carte = figure.map((fig, i) => {
    const c = document.createElement('div');
    c.className = 'carta';
    // data-tocca sta sul foglio intero: con il puntatore catturato il clic arriva al foglio, non all'immagine
    c.dataset.tocca = 'apri'; c.dataset.parola = 'Apri';
    c.appendChild(fig);
    piano.appendChild(c);
    return c;
  });
  piano.appendChild(velo);
  el.querySelectorAll('.media').forEach((m) => m.remove());
  el.prepend(piano);
  el.classList.add('con-scrivania');

  let aperta = null, disposta = false;

  /** Le posizioni: sparse nella parte libera del piano (a destra della scheda), un poco ruotate. */
  function disponi() {
    if (disposta) return;
    disposta = true;
    const blocco = el.querySelector('.blocco');
    const x0 = blocco ? Math.min(1100, blocco.offsetLeft + blocco.offsetWidth + 70) : 820;
    const area = { x0, x1: 1850, y0: 120, y1: 980 };
    const n = carte.length;
    const col = n <= 2 ? n : n <= 4 ? 2 : 3, righe = Math.ceil(n / col);
    const cw = (area.x1 - area.x0) / col, ch = (area.y1 - area.y0) / righe;
    const larg = Math.min(n === 1 ? 520 : 400, cw * 0.86);
    carte.forEach((c, i) => {
      const k = i % col, j = Math.floor(i / col);
      const a = Math.sin(i * 12.9898 + 4.1) * 43758.5453, rnd = a - Math.floor(a);
      const b = Math.sin(i * 78.233 + 1.7) * 12543.123, rnd2 = b - Math.floor(b);
      const cx = area.x0 + cw * (k + 0.5) + (rnd - 0.5) * cw * 0.16;
      const cy = area.y0 + ch * (j + 0.5) + (rnd2 - 0.5) * ch * 0.14;
      c.style.width = `${larg}px`;
      c._base = { left: cx, top: cy, rotation: (rnd - 0.5) * 9, scale: 1 };
      gsap.set(c, { xPercent: -50, yPercent: -50, ...c._base, zIndex: 10 + i });
    });
  }

  function apri(c) {
    if (aperta && aperta !== c) chiudi(aperta);
    aperta = c;
    c.classList.add('aperta');
    c.dataset.tocca = 'chiudi'; c.dataset.parola = 'Chiudi';
    c._base = { left: gsap.getProperty(c, 'left'), top: gsap.getProperty(c, 'top'), rotation: gsap.getProperty(c, 'rotation'), scale: 1 };
    const s = Math.min(1500 / c.offsetWidth, 960 / c.offsetHeight);
    gsap.set(c, { zIndex: 1000 });
    el.classList.add('scrivania-aperta');   // il foglio aperto e il velo passano sopra la scheda di testo
    gsap.to(c, { left: 960, top: 540, rotation: 0, scale: s, duration: 0.9, ease: 'power3.inOut' });
    gsap.to(velo, { autoAlpha: 1, duration: 0.6, ease: 'power2.out' });
  }
  function chiudi(c) {
    c.classList.remove('aperta');
    c.dataset.tocca = 'apri'; c.dataset.parola = 'Apri';
    if (aperta === c) aperta = null;
    gsap.to(c, { ...c._base, duration: 0.8, ease: 'power3.inOut', onComplete: () => gsap.set(c, { zIndex: ++primo }) });
    gsap.to(velo, { autoAlpha: 0, duration: 0.5, ease: 'power2.inOut' });
    gsap.delayedCall(0.8, () => { if (!aperta) el.classList.remove('scrivania-aperta'); });
  }
  velo.addEventListener('click', () => { if (aperta) chiudi(aperta); });

  for (const c of carte) {
    let presa = null, appena = false;
    c.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || c.classList.contains('aperta')) return;
      c.setPointerCapture(e.pointerId);
      presa = { x: e.clientX, y: e.clientY, l: gsap.getProperty(c, 'left'), t: gsap.getProperty(c, 'top'), mosso: false, s: scala() };
      gsap.set(c, { zIndex: ++primo });
      c.classList.add('sollevata');
      gsap.to(c, { scale: 1.035, duration: 0.25, ease: 'power2.out' });
    });
    c.addEventListener('pointermove', (e) => {
      if (!presa) return;
      const dx = (e.clientX - presa.x) / presa.s, dy = (e.clientY - presa.y) / presa.s;
      if (Math.hypot(dx, dy) > 6) presa.mosso = true;
      if (presa.mosso) gsap.set(c, { left: presa.l + dx, top: presa.t + dy });
    });
    const lascia = () => {
      if (!presa) return;
      const mosso = presa.mosso;
      presa = null;
      c.classList.remove('sollevata');
      gsap.to(c, { scale: 1, duration: 0.35, ease: 'power2.out' });
      if (mosso) c._base = { left: gsap.getProperty(c, 'left'), top: gsap.getProperty(c, 'top'), rotation: gsap.getProperty(c, 'rotation'), scale: 1 };
      else { apri(c); appena = true; }
    };
    c.addEventListener('pointerup', lascia);
    c.addEventListener('pointercancel', lascia);
    c.addEventListener('click', () => {
      if (appena) { appena = false; return; }
      if (c.classList.contains('aperta')) chiudi(c);
    });
  }

  return {
    entra(istantaneo) {
      disponi();
      gsap.killTweensOf(piano);
      piano.style.pointerEvents = 'auto';
      if (istantaneo) gsap.set(piano, { opacity: 1, scale: 1 });
      else gsap.fromTo(piano, { opacity: 0, scale: 1.08 }, { opacity: 1, scale: 1, duration: 1.2, ease: 'power3.out' });
    },
    esce(istantaneo) {
      if (aperta) chiudi(aperta);
      gsap.killTweensOf(piano);
      piano.style.pointerEvents = 'none';   // il piano che svanisce non deve trattenere i clic
      gsap.to(piano, { opacity: 0, duration: istantaneo ? 0 : 0.45, ease: 'power2.in' });
    },
  };
}

/** Il piano: noce scuro, fibre sottili (disegnato una volta). */
export function nocePiano(W = 1920, H = 1080) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#5A3D27'); g.addColorStop(0.5, '#4B3220'); g.addColorStop(1, '#3B271A');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  let seme = 29;
  const rnd = () => (seme = (seme * 16807) % 2147483647) / 2147483647;
  const onda = (y0, f, amp, ph, px) => y0 + Math.sin(px * f + ph) * amp + Math.sin(px * f * 2.7 + ph * 1.6) * amp * 0.3;
  for (let i = 0; i < 30; i++) {
    const y0 = rnd() * H, h = 20 + rnd() * 90, f = 0.001 + rnd() * 0.002, amp = 5 + rnd() * 12, ph = rnd() * 6.3;
    x.fillStyle = rnd() < 0.6 ? `rgba(20, 10, 4, ${0.06 + rnd() * 0.08})` : `rgba(140, 96, 60, ${0.05 + rnd() * 0.06})`;
    x.beginPath();
    for (let px = 0; px <= W; px += 32) x.lineTo(px, onda(y0, f, amp, ph, px));
    for (let px = W; px >= 0; px -= 32) x.lineTo(px, onda(y0 + h, f, amp, ph, px));
    x.fill();
  }
  for (let i = 0; i < 1600; i++) {
    const y0 = rnd() * H, a = 0.04 + rnd() * 0.1, scura = rnd() < 0.7;
    x.strokeStyle = scura ? `rgba(18, 9, 3, ${a})` : `rgba(170, 120, 78, ${a * 0.7})`;
    x.lineWidth = 0.5 + rnd() * 1.4;
    const f = 0.001 + rnd() * 0.0024, amp = 2 + rnd() * 9, ph = rnd() * 6.3;
    x.beginPath();
    for (let px = -16; px <= W + 16; px += 24) { const y = onda(y0, f, amp, ph, px); if (px < 0) x.moveTo(px, y); else x.lineTo(px, y); }
    x.stroke();
  }
  return c.toDataURL('image/jpeg', 0.9);
}
