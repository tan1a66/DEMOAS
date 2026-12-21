// Il viaggio sul globo: una Terra sola, in scala vera, con le immagini satellitari di tutto il mondo, l'atmosfera
// e le nuvole vere. Si parte da SOMO, si sale fino a vedere la curva della Terra, si vola sull'Italia, poi sul
// globo intero fino allo Yucatán seguendo le rotte dirette, e si torna giù su SOMO: le cabañas, i lotti, il club.
// Testi: content/it.js (le schermate dei capitoli e TAPPE). Ordine e regia: src/viaggio.js. Tasti: → ← spazio, F schermo intero, H aiuto, E esplora.
import '@fontsource/cormorant-garamond/latin-400.css';
import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-400-italic.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import './tappe.css';

import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { risorsa } from './risorse.js';
import { campionatore } from './diorama.js';
import { rumoreNuvole } from './foto/nuvole.js';
import { ambienteGradiente } from './foto/cielo.js';
import { Terreno } from './foto/terreno.js';
import { SitoFoto, COLORI_LOTTI } from './foto/sito-foto.js';
import { creaForesta } from './foto/foresta.js';
import { RenderMondo } from './globo/render-mondo.js';
import { Composizione } from './globo/composizione.js';
import { R, KM, CENTRO, punto, soleIn } from './globo/geo3d.js';
import { materialeSuperficie, geometriaGlobo, geometriaToppa, uniformiLuce } from './globo/superficie.js';
import { creaNuvole, uniformiNuvole, impostaMaschera, QUOTA_NUVOLE } from './globo/nuvole-globo.js';
import { trasmissione, cielo as radianzaCielo } from './globo/atmosfera.js';
import { statoDaPunti, statoGeo, statoDaCamera, posaCamera, volo as pianoVolo } from './globo/volo.js';
import { creaRotta } from './globo/rotte.js';
import { creaAure } from './globo/aure.js';
import { preparaScrivania, nocePiano } from './scrivania.js';
import { LUCE, SERENO, ROTTE, CLUB, SOLE_SOMO } from './regia-foto.js';
import { VIAGGIO, RENDER_MONDO } from './viaggio.js';
import { LUOGHI, POSIZIONE_SOMO } from './regia.js';
import { conteggi, dataDisponibilita } from './sito.js';
import { fmt, creaSchermata, preparaQR } from './schermate.js';
import { RENDER as RENDER_IMG } from './immagini.js';
import MAPPE from './data/mappe.json';
import SAT from './data/satellite.json';
import GLOBO from './data/globo.json';

const LARGHEZZA = 1920, ALTEZZA = 1080, EASE = 'power3.inOut';
const moduli = import.meta.glob('../content/*.js', { eager: true });
const lingua = new URLSearchParams(location.search).get('lingua') || 'it';
const modulo = moduli[`../content/${lingua}.js`] || moduli['../content/it.js'];
const TAPPE = modulo.TAPPE, ETICHETTE = modulo.ETICHETTE, CONTATTI = modulo.CONTATTI;
const REGISTRA = new URLSearchParams(location.search).has('registra');

const $ = (s) => document.querySelector(s);
const palco = $('#palco'), livello = $('#didascalie'), etichettaRender = $('#etichetta-render'), hud = $('#hud');
const lente = document.createElement('div');
lente.id = 'lente';
palco.insertBefore(lente, livello);
const percorso = document.createElement('div');
percorso.id = 'percorso';
percorso.innerHTML = '<i></i>';
palco.insertBefore(percorso, $('#caricamento'));
const credito = $('#credito'), schedaLotto = $('#scheda-lotto');
document.title = TAPPE.titolo;
document.documentElement.lang = modulo.default?.lingua || 'it';
etichettaRender.textContent = TAPPE.render;
credito.textContent = TAPPE.credito;
$('#marchio').src = risorsa('img/somo-logo-sabbia.svg');
// la tavola a tutto schermo: un'impiallacciatura di rovere chiaro, fibre sottili e poco contrasto (disegnata una volta)
function legnoFine(W = 1920, H = 1080) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#DCC39E'); g.addColorStop(0.55, '#D1B48D'); g.addColorStop(1, '#C6A67F');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  let seme = 11;
  const rnd = () => (seme = (seme * 16807) % 2147483647) / 2147483647;
  const onda = (y0, f, amp, ph, px) => y0 + Math.sin(px * f + ph) * amp + Math.sin(px * f * 3.1 + ph * 2) * amp * 0.22;
  for (let i = 0; i < 34; i++) {                       // fasce larghe e morbide
    const y0 = rnd() * H, h = 18 + rnd() * 80, f = 0.0012 + rnd() * 0.002, amp = 4 + rnd() * 10, ph = rnd() * 6.3;
    x.fillStyle = rnd() < 0.55 ? `rgba(120, 80, 44, ${0.03 + rnd() * 0.045})` : `rgba(246, 230, 200, ${0.04 + rnd() * 0.05})`;
    x.beginPath();
    for (let px = 0; px <= W; px += 32) x.lineTo(px, onda(y0, f, amp, ph, px));
    for (let px = W; px >= 0; px -= 32) x.lineTo(px, onda(y0 + h, f, amp, ph, px));
    x.fill();
  }
  for (let i = 0; i < 1500; i++) {                     // le fibre
    const y0 = rnd() * H, a = 0.025 + rnd() * 0.07, scura = rnd() < 0.72;
    x.strokeStyle = scura ? `rgba(92, 58, 30, ${a})` : `rgba(255, 242, 220, ${a * 0.9})`;
    x.lineWidth = 0.5 + rnd() * 1.3;
    const f = 0.0012 + rnd() * 0.0025, amp = 2 + rnd() * 8, ph = rnd() * 6.3;
    x.beginPath();
    for (let px = -16; px <= W + 16; px += 24) { const y = onda(y0, f, amp, ph, px); if (px < 0) x.moveTo(px, y); else x.lineTo(px, y); }
    x.stroke();
  }
  return c.toDataURL('image/jpeg', 0.92);
}
document.documentElement.style.setProperty('--legno-fine', `url("${legnoFine()}")`);
document.documentElement.style.setProperty('--noce', `url("${nocePiano()}")`);
document.documentElement.style.setProperty('--legno-img', `url("${new URL(risorsa('img/legno.jpg'), location.href).href}")`);
if (REGISTRA) document.body.classList.add('registrazione');

// ───────────────────────────── scena e luce

const renderer = new THREE.WebGLRenderer({ canvas: $('#scena'), antialias: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = LUCE.esposizione;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.autoClear = false;

const scena = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, LARGHEZZA / ALTEZZA, 0.05, 9000);
// il sole per le cabañas e la vegetazione di SOMO (con le ombre); la superficie della Terra ha la sua luce (LU)
const sole = new THREE.DirectionalLight(0xffffff, LUCE.intensitaSole);
sole.castShadow = true;
sole.shadow.mapSize.set(4096, 4096);
sole.shadow.bias = -0.0002;
sole.shadow.normalBias = 0.0015;
scena.add(sole, sole.target);

const LU = uniformiLuce();
LU.uIntSole.value = LUCE.intensitaSole;
LU.uMie.value = LUCE.mie;
const RUM = { uRumore: { value: null }, uTempo: { value: 0 } };
let NU = null;
const composizione = new Composizione();
composizione.uniformi.uIntSole.value = LUCE.intensitaSole;
composizione.uniformi.uMie.value = LUCE.mie;
const renderMondo = new RenderMondo();
const rotte = [];

// ───────────────────────────── palco 1920×1080 e qualità adattiva

// Come un sito: il mondo riempie tutta la finestra, senza bande nere. I testi restano in un riquadro 16:9 al
// centro (1920×1080 "di palco", scalato per starci intero); legno, scrivania, logo e crediti arrivano ai bordi.
let sporco = true, rapportoMax = 1.25;
let scala = 1, PW = LARGHEZZA, PH = ALTEZZA;
const FOV = 34;
function adatta() {
  scala = Math.min(innerWidth / LARGHEZZA, innerHeight / ALTEZZA);
  PW = Math.max(LARGHEZZA, Math.round(innerWidth / scala));
  PH = Math.max(ALTEZZA, Math.round(innerHeight / scala));
  const ox = (PW - LARGHEZZA) / 2, oy = (PH - ALTEZZA) / 2;
  palco.style.width = `${PW}px`;
  palco.style.height = `${PH}px`;
  palco.style.transform = `scale(${scala})`;
  palco.style.setProperty('--fx', `${ox}px`);
  palco.style.setProperty('--fy', `${oy}px`);
  livello.style.left = `${ox}px`;
  livello.style.top = `${oy}px`;
  renderer.domElement.style.width = `${PW}px`;
  renderer.domElement.style.height = `${PH}px`;
  // più alta del 16:9 (i Mac sono 16:10): si tiene il campo orizzontale del 16:9 e si vede un po' più di cielo e di terra
  camera.aspect = PW / PH;
  const a16 = LARGHEZZA / ALTEZZA;
  camera.fov = camera.aspect < a16 ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * a16 / camera.aspect)) : FOV;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(rapportoMax, (window.devicePixelRatio || 1) * scala));
  renderer.setSize(PW, PH, false);
  const v = renderer.getDrawingBufferSize(new THREE.Vector2());
  composizione.dimensiona(v.x, v.y);
  rotte.forEach((r) => r.risoluzione(v.x, v.y));
  sporco = true;
}
addEventListener('resize', adatta);

// Se il Mac fatica (più di ~24 ms per fotogramma in movimento) si abbassa la risoluzione, una volta per tutte.
const qualita = { tempi: [], livello: 0 };
function misura(dt) {
  if (REGISTRA || qualita.livello >= 2 || dt > 200) return;
  qualita.tempi.push(dt);
  if (qualita.tempi.length < 40) return;
  const media = qualita.tempi.reduce((a, b) => a + b, 0) / qualita.tempi.length;
  qualita.tempi.length = 0;
  if (media < 24) return;
  qualita.livello++;
  rapportoMax = qualita.livello === 1 ? 1.0 : 0.8;
  adatta();
}

// ───────────────────────────── ombra di foglie di palma (per le targhe di legno): disegnata una volta, sfocata

function ombraPalma() {
  const c = document.createElement('canvas');
  c.width = 900; c.height = 760;
  const x = c.getContext('2d');
  x.filter = 'blur(4px)';
  x.lineCap = 'round';
  x.strokeStyle = 'rgba(40, 28, 12, 0.92)';
  const fronda = (ox, oy, ang, len, curva) => {
    const n = 30;
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const px = ox + Math.cos(ang) * len * t, py = oy + Math.sin(ang) * len * t + t * t * len * curva;
      const l = len * 0.24 * Math.sin(Math.PI * (0.12 + t * 0.88));
      for (const lato of [-1, 1]) {
        const a = ang + lato * (1.25 - t * 0.5) + 0.25;
        x.beginPath();
        x.moveTo(px, py);
        x.quadraticCurveTo(px + Math.cos(a) * l * 0.55, py + Math.sin(a) * l * 0.55, px + Math.cos(a) * l, py + Math.sin(a) * l + l * 0.45);
        x.lineWidth = 9 * (1 - t * 0.55);
        x.stroke();
      }
    }
    x.beginPath();
    x.moveTo(ox, oy);
    for (let i = 1; i <= 20; i++) { const t = i / 20; x.lineTo(ox + Math.cos(ang) * len * t, oy + Math.sin(ang) * len * t + t * t * len * curva); }
    x.lineWidth = 5;
    x.stroke();
  };
  fronda(905, -30, 2.45, 640, 0.18);
  fronda(915, 60, 2.95, 560, 0.22);
  fronda(820, -60, 2.05, 520, 0.1);
  fronda(930, 200, 3.25, 380, 0.3);
  return c.toDataURL('image/png');
}

// ───────────────────────────── didascalie (targhe di legno, testo nel cielo)

function sostituisci(s = '') {
  const c = conteggi();
  return s.replace('{disponibili}', c.disponibili).replace('{riservati}', c.riservati)
    .replace('{venduti}', c.venduti).replace('{data}', dataDisponibilita(document.documentElement.lang));
}
const r = (n) => ` data-r="${n || 0}"`;

function didascalia(p, tipo = 'targa') {
  const el = document.createElement('section');
  el.className = `didascalia tipo-${tipo}`;
  const c = conteggi();
  const parti = [];
  if (p.logo) parti.push(`<img class="logo"${r(0)} src="${risorsa('img/somo-logo-sabbia.svg')}" alt="SOMO">`);
  if (p.sotto) parti.push(`<p class="sotto"${r(0)}>${fmt(p.sotto)}</p>`);
  if (p.sopra) parti.push(`<p class="sopra"${r(0)}>${fmt(sostituisci(p.sopra))}</p>`);
  if (p.frase) parti.push(`<h1 class="frase"${r(0)}>${fmt(p.frase)}</h1>`);
  if (p.titolo) parti.push(`<h1${r(0)}>${fmt(p.titolo)}</h1>`);
  if (p.numero) parti.push(`<p class="numero"${r(0)}>${fmt(sostituisci(p.numero))}</p>`);
  if (p.unita) parti.push(`<p class="unita"${r(0)}>${fmt(p.unita)}</p>`);
  if (p.testo) parti.push(`<p class="testo"${r(p.frase ? p.r : 0)}>${fmt(sostituisci(p.testo))}</p>`);
  if (p.tappe) parti.push(`<ol class="tappe"${r(p.r)}>${p.tappe.map((t) => `<li><span>${t.numero}</span>${fmt(t.titolo)}</li>`).join('')}</ol>`);
  if (p.legenda) {
    const voce = (stato, n, nome) => `<li><i style="background:${COLORI_LOTTI[stato]}"></i>${n} ${nome}</li>`;
    parti.push(`<ul class="legenda"${r(0)}>${voce('disponibile', c.disponibili, ETICHETTE.disponibili)}${voce('riservato', c.riservati, ETICHETTE.riservati)}${voce('venduto', c.venduti, ETICHETTE.venduti)}</ul>`);
  }
  if (p.dopo) parti.push(`<p class="dopo"${r(p.r)}>${fmt(p.dopo)}</p>`);
  if (p.aggiornamento) parti.push(`<p class="nota"${r(0)}>${fmt(sostituisci(p.aggiornamento))}</p>`);
  if (p.fonte) parti.push(`<p class="nota"${r(p.r)}>${fmt(p.fonte)}</p>`);
  const legno = tipo === 'targa' || tipo === 'render';
  el.innerHTML = `<div class="blocco pannello${legno ? ' targa' : ''}">${parti.join('')}</div>`;
  return el;
}

// Le schermate dei capitoli (content/it.js) sopra il mondo: legno inciso per i testi brevi, un foglio color
// sabbia per tabelle ed elenchi lunghi, il cielo per le frasi. Le foto restano fuori, come stampe appoggiate.
const SCHERMATE = Object.fromEntries((modulo.default?.capitoli || []).flatMap((c) => c.schermate.map((x) => [x.id, x])));
const PELLI = {
  frase: 'cielo', nascita: 'cielo', vuota: 'cielo', chiusura: 'chiusura',
  tabella: 'foglio', checklist: 'foglio', documenti: 'foglio', permessi: 'foglio', destinazione: 'foglio', dati: 'foglio',
  profili: 'foglio', scenari: 'foglio', grafico: 'foglio', vantaggi: 'foglio', speciali: 'foglio', offerta: 'foglio',
  prenotazioni: 'foglio', 'linea-tempo': 'foglio', tempesta: 'targa', fasce: 'targa', finanziamento: 'foglio', passi: 'foglio',
  tappe: 'foglio',
};
function schermataNelMondo(f) {
  const d0 = SCHERMATE[f.schermata || f.id];
  if (!d0) throw new Error(`Schermata mancante: ${f.schermata || f.id}`);
  // le foto che diventano tridimensionali non si ripetono come stampe
  const tridim = new Set([f.render, ...Object.values(f.passi || {}).map((x) => x.render)].filter(Boolean));
  const idImg = (im) => (typeof im === 'string' ? im : im.img);
  const dati = tridim.size && d0.immagini ? { ...d0, immagini: d0.immagini.filter((im) => !tridim.has(idImg(im))) } : d0;
  const s = creaSchermata(dati, ETICHETTE, CONTATTI);
  if (s.salta && !tridim.size) return null;
  let pelle = f.pelle || PELLI[d0.tipo] || 'targa';
  // elenchi numerati e testi lunghi: sul foglio, si leggono meglio che sul legno
  if (!f.pelle && pelle === 'targa' && (d0.numerato || (d0.testo || '').length + (d0.nota || '').length > 200)) pelle = 'foglio';
  const el = s.el;
  el.classList.add('didascalia', `pelle-${pelle}`, `tipo-${pelle}`);
  const blocco = document.createElement('div');
  blocco.className = `blocco pannello${pelle === 'targa' || pelle === 'render' ? ' targa' : pelle === 'foglio' ? ' foglio' : pelle === 'legno' ? ' targa legno-pieno' : ''}`;
  for (const ch of [...el.children]) if (!ch.matches('.media, .pila-media')) blocco.appendChild(ch);
  el.prepend(blocco);
  // sui fogli e sulle targhe le fonti chiudono l'elenco: compaiono con l'ultima voce, sotto di lei
  if ((pelle === 'foglio' || pelle === 'targa') && s.passi > 0) blocco.querySelectorAll('.fonti[data-r="0"]').forEach((x) => { x.dataset.r = String(s.passi); });
  blocco.querySelectorAll('.pila').forEach((x) => { x.classList.add('media', 'pila-media'); el.appendChild(x); });
  blocco.querySelectorAll('.immagini-colonna').forEach((x) => { if (x.querySelector('figure')) { x.classList.add('media'); el.appendChild(x); } else x.remove(); });
  el.querySelectorAll('.media').forEach((x) => x.classList.add(`n${x.querySelectorAll('figure').length}`));
  return { el, passi: s.passi };
}

// Le fermate (src/viaggio.js), i passi (un clic ciascuno) e le scene (camera, render, sito: cambiano solo quando serve).
const TAPPE_ID = Object.fromEntries(TAPPE.passi.map((p) => [p.id, p]));
/** La regia completa di una scena: un render porta con sé il punto da cui è ripreso. */
const scenaDi = (x) => (x.render ? { ...x, camera: RENDER_MONDO[x.render].camera, sole: x.sole || SOLE_SOMO } : x);
const fermate = [], passi = [], scene = [];
for (const f of VIAGGIO) {
  let el, n;
  if (f.tappa) {
    const p = TAPPE_ID[f.tappa];
    el = didascalia(p, f.pelle || 'targa');
    n = p.r || 0;
  } else {
    const x = schermataNelMondo(f);
    if (!x) continue;                       // per esempio la galleria delle foto dello Yucatán, finché è vuota
    ({ el, passi: n } = x);
  }
  el.dataset.fermata = f.id;
  // titoli e frasi entrano parola per parola
  el.querySelectorAll('.blocco h1[data-r], .blocco .frase[data-r]').forEach(spezzaParole);
  if (el.matches('.tipo-cielo, .tipo-apertura')) el.querySelectorAll('.blocco [data-r]').forEach((n) => { if (!n._parole && !n.matches('img') && n.textContent.trim()) spezzaParole(n); });
  el.style.visibility = 'hidden';
  el.querySelectorAll('[data-r]').forEach((q) => { q.style.opacity = 0; q._vis = false; });
  const pan = el.querySelector('.pannello');
  if (pan) { pan.style.opacity = 0; pan._vis = false; }
  livello.appendChild(el);
  // i documenti su una scrivania: si toccano, si spostano, si aprono
  if (f.scrivania) el._scrivania = preparaScrivania(el, () => scala);
  const k = fermate.length;
  const cambi = f.passi || {};
  const tot = Math.max(n, ...Object.keys(cambi).map(Number));
  let corrente = null;
  for (let rr = 0; rr <= tot; rr++) {
    if (rr === 0 || cambi[rr]) {
      const base = rr === 0 ? f : scene[corrente];
      scene.push(scenaDi({ ...base, ...(rr ? cambi[rr] : {}) }));
      corrente = scene.length - 1;
    }
    passi.push({ k, r: rr, s: corrente });
  }
  fermate.push({ f, el });
}

let legnoChiuso = -1e9;

// ── Le entrate: niente scatti. Le parole si sciolgono da un velo sfocato, una dopo l'altra; i testi si scoprono
// con una sfumatura che scorre; le stampe si posano; i pannelli scendono piano e un riflesso di luce li attraversa.
function spezzaParole(n) {
  if (n._parole) return;
  const parole = [];
  (function giro(nodo) {
    for (const c of [...nodo.childNodes]) {
      if (c.nodeType === 3) {
        const frag = document.createDocumentFragment();
        for (const p of c.textContent.split(/(\s+)/)) {
          if (!p) continue;
          if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); continue; }
          const w = document.createElement('span');
          w.className = 'parola-v';
          w.textContent = p;
          frag.appendChild(w);
          parole.push(w);
        }
        c.replaceWith(frag);
      } else if (c.nodeType === 1 && !c.matches('img, svg, br')) giro(c);
    }
  })(n);
  n._parole = parole;
}
function rivelaVoce(n, ritardo) {
  if (n._parole && n._parole.length) {
    gsap.set(n, { opacity: 1, y: 0 });
    gsap.fromTo(n._parole, { opacity: 0, y: '0.32em', filter: 'blur(10px)' },
      { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.5, delay: ritardo, ease: 'power3.out', stagger: Math.min(0.075, 0.9 / n._parole.length), clearProps: 'filter' });
    return;
  }
  if (n.matches('img.logo')) {
    gsap.fromTo(n, { opacity: 0, scale: 1.07, filter: 'blur(16px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 2.6, delay: ritardo, ease: 'power3.out', clearProps: 'filter' });
    return;
  }
  if (n.matches('figure, .figura, img, .pila') || n.querySelector(':scope > img')) {
    gsap.fromTo(n, { opacity: 0, y: 46, scale: 1.035, filter: 'blur(10px)' }, { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 1.6, delay: ritardo, ease: 'expo.out', clearProps: 'filter' });
    return;
  }
  n.classList.add('svela');
  gsap.fromTo(n, { opacity: 0, y: 14, filter: 'blur(6px)', '--m': 0 },
    { opacity: 1, y: 0, filter: 'blur(0px)', '--m': 1, duration: 1.3, delay: ritardo, ease: 'power3.out', clearProps: 'filter', onComplete: () => n.classList.remove('svela') });
}
function mostraVoceSubito(n, vis) {
  n.classList.remove('svela');
  gsap.set(n, { opacity: vis ? 1 : 0, y: 0, scale: 1, filter: 'none', '--m': 1 });
  if (n._parole) gsap.set(n._parole, { opacity: 1, y: 0, filter: 'none' });
}
/** Un riflesso di luce che attraversa una volta il legno o la carta appena posati. */
function luccica(pan, ritardo, durata = 1.9) {
  let r = pan.querySelector(':scope > .riflesso');
  if (!r) { r = document.createElement('i'); r.className = 'riflesso'; pan.appendChild(r); }
  gsap.killTweensOf(r);
  gsap.fromTo(r, { xPercent: -110 }, { xPercent: 175, duration: durata, delay: ritardo, ease: 'power2.inOut' });
}
const lastra = (el, pan) => pan.classList.contains('targa') || pan.classList.contains('foglio') || el.classList.contains('tipo-chiusura');

/**
 * Fogli e targhe crescono con le voci: le voci non ancora dette non occupano spazio, così al primo clic non si
 * vede un foglio grande e vuoto. Il pannello resta fermo dove starà alla fine e si allunga verso il basso.
 */
function ancoraPannello(el, pan) {
  if (pan._ancorato) return;
  pan._ancorato = true;
  const re = el.getBoundingClientRect(), rp = pan.getBoundingClientRect();
  const k = re.width / LARGHEZZA || 1;
  pan.style.top = `${(rp.top - re.top) / k}px`;
  pan.style.bottom = 'auto';
  pan.style.translate = 'none';
}
const cresce = (pan) => !!pan && !pan.classList.contains('legno-pieno') && (pan.classList.contains('foglio') || pan.classList.contains('targa'));
function voceDentro(pan, n) { return !!pan && pan.contains(n); }

function mostraScheda(el, rr, ritardo, istantaneo) {
  const targa = el.querySelector('.pannello');
  const pieno = targa && targa.classList.contains('legno-pieno');
  const cresc = cresce(targa);
  if (cresc) ancoraPannello(el, targa);
  const h0 = cresc && targa._vis ? targa.offsetHeight : 0;
  if (cresc) {
    el.querySelectorAll('[data-r]').forEach((n) => {
      if (voceDentro(targa, n)) n.style.display = Number(n.dataset.r) <= rr ? '' : 'none';
    });
    const h1 = targa.offsetHeight;
    gsap.killTweensOf(targa, 'height');
    if (h0 && !istantaneo && Math.abs(h1 - h0) > 1) gsap.fromTo(targa, { height: h0 }, { height: h1, duration: 0.8, ease: EASE, clearProps: 'height' });
    else gsap.set(targa, { clearProps: 'height' });
  }
  let attesa = 0;
  if (targa && !targa._vis) {
    targa._vis = true;
    gsap.killTweensOf(targa);
    if (istantaneo) gsap.set(targa, { opacity: 1, x: 0, y: 0, scale: 1, filter: 'none' });
    else if (pieno && performance.now() - legnoChiuso < 900) {
      // da una tavola di legno all'altra: il legno resta, cambiano solo le parole
      gsap.fromTo(targa, { opacity: 0, scale: 1, y: 0, filter: 'none' }, { opacity: 1, duration: 0.6, delay: 0.1, ease: EASE });
      attesa = 0.2;
    } else if (pieno) {
      // la camera si avvicina alla targa finché il legno riempie lo schermo, poi la luce scorre sul legno
      gsap.fromTo(targa, { opacity: 0, scale: 0.34, x: 0, y: 0, filter: 'none' }, { opacity: 1, duration: 0.6, delay: ritardo, ease: 'power1.out' });
      gsap.to(targa, { scale: 1, duration: 1.9, delay: ritardo, ease: 'expo.inOut' });
      luccica(targa, ritardo + 1.3, 2.6);
      attesa = 1.0;
    } else if (lastra(el, targa)) {
      // si posa: scende di poco, si mette a fuoco, poi un riflesso la attraversa
      gsap.fromTo(targa, { opacity: 0, x: 0, y: 34, scale: 0.982, filter: 'blur(12px)' },
        { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 1.5, delay: ritardo, ease: 'expo.out', clearProps: 'filter' });
      luccica(targa, ritardo + 0.5);
      attesa = 0.35;
    } else gsap.fromTo(targa, { opacity: 0 }, { opacity: 1, duration: 0.5, delay: ritardo, ease: 'power2.out' });
  }
  let k = 0;
  el.querySelectorAll('[data-r]').forEach((n) => {
    const vis = Number(n.dataset.r) <= rr;
    if (vis === n._vis) return;
    n._vis = vis;
    gsap.killTweensOf(n);
    if (n._parole) gsap.killTweensOf(n._parole);
    if (istantaneo) mostraVoceSubito(n, vis);
    else if (vis) rivelaVoce(n, ritardo + attesa + 0.13 * k++);
    else gsap.to(n, { opacity: 0, filter: 'blur(4px)', duration: 0.35, ease: 'power2.in', onComplete: () => gsap.set(n, { filter: 'none' }) });
  });
}
function nascondiScheda(el, istantaneo) {
  const targa = el.querySelector('.pannello');
  if (targa && targa.classList.contains('legno-pieno')) {
    // si esce attraversando il legno: un poco più vicino, poi trasparente
    if (targa._vis) legnoChiuso = performance.now();
    targa._vis = false; gsap.killTweensOf(targa);
    gsap.to(targa, { opacity: 0, scale: 1.06, duration: istantaneo ? 0 : 0.8, ease: 'power2.in' });
  } else if (targa) {
    // si dissolve: un poco più su, un poco più lontana, fuori fuoco
    targa._vis = false; gsap.killTweensOf(targa);
    if (istantaneo) gsap.set(targa, { opacity: 0, filter: 'none' });
    else gsap.to(targa, { opacity: 0, y: -14, scale: 0.988, filter: 'blur(8px)', duration: 0.65, ease: 'power2.in', onComplete: () => gsap.set(targa, { filter: 'none' }) });
  }
  el.querySelectorAll('[data-r]').forEach((n) => {
    n._vis = false; gsap.killTweensOf(n);
    if (n._parole) gsap.killTweensOf(n._parole);
    if (istantaneo) mostraVoceSubito(n, false);
    else gsap.to(n, { opacity: 0, filter: 'blur(5px)', duration: 0.5, ease: 'power2.in', onComplete: () => gsap.set(n, { filter: 'none' }) });
  });
}


// ───────────────────────────── SOMO: il sito sul terreno e il render del club sulla costa

const sito = new SitoFoto();
const rif = {};                                  // punti di riferimento della camera vicino a SOMO
let drappo = null, nuvole = null, foresta = null, aure = null;

function costaA(t, lon) {
  let ultimo = POSIZIONE_SOMO.lat;
  for (let lat = POSIZIONE_SOMO.lat; lat < SAT.tappe.somo.riquadro[3]; lat += 0.0001) {
    const [x, z] = t.locale(lon, lat);
    if (t._campiona(x / t.W + 0.5, z / t.D + 0.5).terra < 0.5) return ultimo;
    ultimo = lat;
  }
  return ultimo;
}

function creaDrappo(t, tex) {
  // la riva alla longitudine del club e l'andamento della costa lì attorno
  const latA = costaA(t, CLUB.lon - 0.006), latB = costaA(t, CLUB.lon + 0.006), lat = costaA(t, CLUB.lon);
  const [ax, az] = t.locale(CLUB.lon - 0.006, latA), [bx, bz] = t.locale(CLUB.lon + 0.006, latB);
  const lungo = new THREE.Vector3(bx - ax, 0, bz - az).normalize();          // la costa verso est
  const mare = new THREE.Vector3(lungo.z, 0, -lungo.x);                         // perpendicolare, verso il mare (nord)
  const [sx, sz] = t.locale(CLUB.lon, lat);
  const W = CLUB.larghezza, H = W * tex.image.height / tex.image.width;
  // nel render la spiaggia è all'81% della larghezza: il centro dell'immagine sta più nell'entroterra
  const centro = new THREE.Vector3(sx, 0.0065, sz).addScaledVector(mare, -(0.81 - 0.5) * W);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  // Il drappo passa poi per la saturazione e il tone mapping (ACES) della composizione: qui si applica
  // l'inverso, così sul terreno ha gli stessi colori del render a tutto schermo e il passaggio non si vede.
  const ACES_IN = new THREE.Matrix3().set(0.59719, 0.35458, 0.04823, 0.07600, 0.90834, 0.01566, 0.02840, 0.13383, 0.83777);
  const ACES_OUT = new THREE.Matrix3().set(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602);
  const m = new THREE.ShaderMaterial({
    uniforms: {
      uImg: { value: tex }, uK: { value: 1 }, uAlfa: { value: 0 }, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 },
      uInIn: { value: ACES_IN.clone().invert() }, uOutIn: { value: ACES_OUT.clone().invert() },
      uEspo: { value: LUCE.esposizione }, uSat: { value: composizione.uniformi.uSaturazione.value },
    },
    // il terreno sulla riva è più alto del drappo: si disegna sopra (dall'alto davanti non c'è altro)
    transparent: true, depthWrite: false, depthTest: false, fog: true,
    vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vM;
      void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vM = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `uniform sampler2D uImg; uniform float uK, uAlfa, fogDensity, uEspo, uSat; uniform vec3 fogColor; uniform mat3 uInIn, uOutIn;
      varying vec2 vUv; varying vec3 vM;
      vec3 inversoFit(vec3 y) {
        y = clamp(y, 0.0, 0.985);
        vec3 A = y * 0.983729 - 1.0, B = y * 0.4329510 - 0.0245786, C = y * 0.238081 + 0.000090537;
        return (-B - sqrt(max(B * B - 4.0 * A * C, 0.0))) / (2.0 * A);
      }
      void main() {
        vec2 e = min(vUv, 1.0 - vUv);
        float a = smoothstep(0.0, 0.07, e.x) * smoothstep(0.0, 0.09, e.y);
        vec3 c = uInIn * inversoFit(uOutIn * texture2D(uImg, vUv).rgb);
        c = max(c, 0.0) * 0.6 / uEspo;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = max(mix(vec3(l), c, 1.0 / uSat), 0.0) * uK;
        float d = length(cameraPosition - vM), f = 1.0 - exp(-fogDensity * fogDensity * d * d);
        if (uAlfa < 0.002) discard;
        gl_FragColor = vec4(mix(c, fogColor, f), a * uAlfa);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), m);
  // asse x dell'immagine → verso il mare, asse y (in alto nell'immagine) → ovest lungo la costa
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(mare, lungo.clone().negate(), new THREE.Vector3(0, 1, 0)));
  mesh.position.copy(centro);
  mesh.userData.angolo = Math.atan2(-lungo.z, lungo.x);   // per inquadrarlo dritto (vedi posaDi)
  mesh.renderOrder = 3;
  t.gruppo.add(mesh);
  return mesh;
}

// ───────────────────────────── segnaposti (Roma, Milano, Cancún, Mérida, Dzilam…)

const segnaposti = Object.entries(LUOGHI).map(([id, l]) => {
  const el = document.createElement('div');
  el.className = `marcatore${l.accento ? ' accento' : ''}${l.mare ? ' mare' : ''}`;
  el.innerHTML = `<i></i><span>${l.testo}</span>`;
  el.style.opacity = 0;
  $('#etichette').appendChild(el);
  const p = punto(l.lon, l.lat, l.mare ? 0 : 0.3);
  return { id, l, el, vis: 0, p, su: p.clone().sub(CENTRO).normalize() };
});
function mostraLuoghi(ids, istantaneo, ritardo = 1.2) {
  const attivi = ids || [];
  for (const s of segnaposti) {
    const on = attivi.includes(s.id);
    gsap.to(s, { vis: on ? 1 : 0, duration: istantaneo ? 0 : 0.6, delay: on && !istantaneo ? ritardo : 0, ease: EASE, overwrite: 'auto' });
  }
}
const _v = new THREE.Vector3();
function aggiornaSegnaposti() {
  for (const s of segnaposti) {
    // dietro la curva della Terra non si vede
    const sopra = _v.copy(camera.position).sub(s.p).dot(s.su) > 0;
    const o = sopra ? s.vis : 0;
    s.el.style.opacity = o;
    if (o < 0.001) continue;
    _v.copy(s.p).project(camera);
    const x = (_v.x * 0.5 + 0.5) * PW, y = (-_v.y * 0.5 + 0.5) * PH;
    s.el.style.transform = `translate(${x}px, ${y}px)`;
  }
}

// ───────────────────────────── camera e voli

let st = null, voloAttivo = null, respiro = null, passoAttuale = -1, schedaAttuale = null;
const bersaglio = new THREE.Vector3();

function posaDi(regia) {
  const c = regia.camera;
  let s;
  if (c.geo) s = statoGeo({ ...c.geo, sx: c.sx });
  else if (c.dallAlto) s = statoDaCamera({ ...c.dallAlto, sx: c.sx });
  else {
    const base = rif[c.tappa];
    // sul club le coordinate seguono la costa: x lungo la riva verso est, z verso l'entroterra
    const giro = c.tappa === 'club' && drappo ? drappo.userData.angolo : 0;
    const Y = new THREE.Vector3(0, 1, 0);
    s = statoDaPunti(base.clone().add(new THREE.Vector3(...c.da).applyAxisAngle(Y, giro)),
      base.clone().add(new THREE.Vector3(...c.a).applyAxisAngle(Y, giro)), c.sx || 0);
  }
  s.sole = regia.sole || SOLE_SOMO;
  return s;
}

function applicaCamera() {
  if (!esplora.attiva) posaCamera(st, camera, bersaglio);
  camera.setViewOffset(PW, PH, -(esplora.attiva ? 0 : st.sx) * LARGHEZZA, 0, PW, PH);
  const dc = camera.position.distanceTo(CENTRO), alt = Math.max(dc - R, 0.001);
  const dist = esplora.attiva ? camera.position.distanceTo(esplora.controlli.target) : st.D;
  camera.near = THREE.MathUtils.clamp(Math.min(alt * 0.5, dist * 0.05), 0.003, 2e5);
  // fino all'orizzonte (più le nuvole quando ci sono): oltre c'è solo il cielo, lo disegna l'atmosfera
  camera.far = Math.sqrt(Math.max(dc * dc - R * R, 1)) * 1.03 + 60 + (NU && NU.uNuvoleAlfa.value > 0 ? 3000 : 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

/** Dopo l'arrivo su un render: una carrellata lentissima in avanti (la profondità del render si vede). */
function avviaRespiro(frazione) {
  if (respiro) { respiro.kill(); respiro = null; }
  if (!frazione || REGISTRA) return;
  respiro = gsap.to(st, { D: st.D * (1 - frazione), duration: 16, ease: 'sine.inOut', onUpdate: () => { sporco = true; } });
  tieniVivo(16.5);
}
const aggiornaSito = () => { renderer.shadowMap.needsUpdate = true; sporco = true; if (foresta) foresta.uSito.value = sito.locale.visible ? sito.locale.scale.y : 0; };

function vola(arrivo, istantaneo, opz = {}) {
  if (voloAttivo) voloAttivo.kill();
  if (respiro) { respiro.kill(); respiro = null; }
  const respira = () => avviaRespiro(opz.respiro);
  if (istantaneo || !st) {
    st = { ...arrivo };
    if (opz.progresso) opz.progresso(1);
    sporco = true;
    respira();
    return 0;
  }
  const piano = pianoVolo(st, arrivo, { picco: opz.picco ? opz.picco * KM : 0, durata: opz.durata });
  // come attraverso un obiettivo: i bordi si scuriscono appena mentre si vola, e si riaprono all'arrivo
  const d = piano.durata;
  gsap.killTweensOf(lente);
  if (d > 1.6) gsap.timeline().to(lente, { opacity: 1, duration: d * 0.4, ease: 'sine.inOut' }).to(lente, { opacity: 0, duration: d * 0.5, ease: 'sine.inOut' }, d * 0.5);
  const f = { t: 0 };
  voloAttivo = gsap.to(f, {
    t: 1, duration: piano.durata, ease: 'none',
    onUpdate: () => { st = piano.stato(f.t); if (opz.progresso) opz.progresso(st.avanzamento); sporco = true; },
    onComplete: () => { st = { ...arrivo }; voloAttivo = null; sporco = true; respira(); },
  });
  return piano.durata;
}

// ───────────────────────────── luce: il sole viene dalla tappa guardata, il cielo si calcola con l'atmosfera

const _sole = new THREE.Vector3(), soleOmbra = new THREE.Vector3();
let tabellaCielo = null;
/** Luce del cielo (irradianza sul suolo) e colore del cielo riflesso dall'acqua, per elevazioni del sole da -10° a 90°. */
function preparaCielo() {
  tabellaCielo = [];
  for (let el = -10; el <= 90; el += 5) {
    const s = new THREE.Vector3(0, Math.sin(el * Math.PI / 180), -Math.cos(el * Math.PI / 180));
    const E = [0, 0, 0], rif = [0, 0, 0];
    let n = 0;
    for (let a = 0; a < 8; a++) for (const h of [8, 30, 55, 80]) {
      const az = (a / 8) * Math.PI * 2, e = h * Math.PI / 180;
      const d = new THREE.Vector3(Math.sin(az) * Math.cos(e), Math.sin(e), -Math.cos(az) * Math.cos(e));
      const L = radianzaCielo(0.05, d, s, LUCE.intensitaSole, LUCE.mie, 16);
      // pesi per l'integrale sull'emisfero (coseno)
      const w = Math.sin(e) * Math.cos(e);
      for (let k = 0; k < 3; k++) { E[k] += L[k] * w; if (h === 30) rif[k] += L[k] / 8; }
      n += w;
    }
    tabellaCielo.push({ E: E.map((x) => (x / n) * Math.PI), rif });
  }
}
function cieloPer(mu) {
  const el = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(mu, -1, 1)) * 180 / Math.PI, -10, 90);
  const i = Math.min(tabellaCielo.length - 2, Math.floor((el + 10) / 5)), f = (el + 10) / 5 - i;
  const a = tabellaCielo[i], b = tabellaCielo[i + 1];
  return { E: a.E.map((x, k) => x + (b.E[k] - x) * f), rif: a.rif.map((x, k) => x + (b.rif[k] - x) * f) };
}

// Le toppe di dettaglio si accendono avvicinandosi (quote in unità: KM per chilometro)
let toppe = null;
function aggiornaToppe() {
  if (!toppe) return;
  const alt = camera.position.distanceTo(CENTRO) - R;
  const di = 1 - THREE.MathUtils.smoothstep(alt, 4200 * KM, 7500 * KM), dy = 1 - THREE.MathUtils.smoothstep(alt, 2600 * KM, 4800 * KM);
  toppe.italia.material.uniforms.uDettaglio.value = di;
  toppe.yucatan.material.uniforms.uDettaglio.value = dy;
  // spente del tutto, sotto c'è il globo identico
  toppe.italia.visible = di > 0.001;
  toppe.yucatan.visible = dy > 0.001;
  const U = toppe.globo.material.uniforms;
  if (toppe.italia.visible) U.uRitaglio0.value.fromArray(toppe.italia.userData.box); else U.uRitaglio0.value.set(0, 0, 0, 0);
  if (toppe.yucatan.visible) U.uRitaglio1.value.fromArray(toppe.yucatan.userData.box); else U.uRitaglio1.value.set(0, 0, 0, 0);
}

function aggiornaLuce() {
  const [az, el] = st.sole || SOLE_SOMO;
  soleIn(st.lon, st.lat, az, el, _sole);
  LU.uSole.value.copy(_sole);
  composizione.uniformi.uSole.value.copy(_sole);
  const c = cieloPer(Math.sin(el * Math.PI / 180));
  LU.uAmbiente.value.setRGB(...c.E);
  LU.uCielo.value.setRGB(...c.rif);
  // il sole su SOMO (le cabañas, le palme): il colore che arriva attraverso l'atmosfera
  if (rif.somo) {
    const mu = _sole.y;
    const T = trasmissione(0.01, Math.max(mu, 0.0005), LUCE.mie);
    sole.color.setRGB(T[0], T[1], T[2]);
    sole.intensity = LUCE.intensitaSole * THREE.MathUtils.smoothstep(mu, -0.01, 0.02);
    sole.target.position.copy(rif.somo);
    sole.position.copy(rif.somo).addScaledVector(_sole, 60);
    sole.target.updateMatrixWorld();
    sole.updateMatrixWorld();
    if (camera.position.distanceTo(rif.somo) < 400 && _sole.angleTo(soleOmbra) > 0.003) {
      renderer.shadowMap.needsUpdate = true;
      soleOmbra.copy(_sole);
    }
  }
  if (foresta && rif.somo) foresta.mesh.visible = camera.position.distanceTo(rif.somo) < 220;
  // le nuvole si vedono solo da in alto
  if (NU) {
    const altKm = (camera.position.distanceTo(CENTRO) - R) / KM;
    // a media quota restano velate (da vicino un banco pieno sembra una macchia): piene solo dallo spazio
    NU.uNuvoleAlfa.value = THREE.MathUtils.smoothstep(altKm, 140, 650) * (0.62 + 0.38 * THREE.MathUtils.smoothstep(altKm, 1600, 6000));
    nuvole.visible = NU.uNuvoleAlfa.value > 0.001;
  }
}

// ───────────────────────────── passi

let orologioManuale = null;
const ora = () => (orologioManuale !== null ? orologioManuale : gsap.ticker.time);
let vivoFino = 0;
const tieniVivo = (s) => { vivoFino = Math.max(vivoFino, ora() + s); };

function puntoSchermo(v) {
  applicaCamera();
  const q = v.clone().project(camera);
  return [q.x * 0.5 + 0.5, q.y * 0.5 + 0.5];
}

/** Cambia camera, render, sito, segnaposti e rotte. Restituisce dopo quanto far comparire il testo. */
function cambiaScena(regia, prima, avanti, istantaneo) {
  const arrivo = posaDi(regia);
  const nomeR = regia.render || null, nomeV = renderMondo.attuale;
  const RN = nomeR ? RENDER_MONDO[nomeR] : null, RV = nomeV ? RENDER_MONDO[nomeV] : null;
  const agganciaV = RV ? RV.aggancio : null, agganciaN = RN ? RN.aggancio : null;   // render a terra
  const respiroN = RN ? RN.respiro ?? 0.035 : 0;
  const ferma = !!prima && !nomeR && !nomeV && JSON.stringify(prima.camera) === JSON.stringify(regia.camera);
  let durata = 0, ritR = 0;
  if (!istantaneo && nomeV && nomeR) {
    // da un render all'altro: niente mondo in mezzo, si entra nel nuovo mentre il vecchio avanza e si dissolve
    ritR = 0.1;
    if (nomeV !== nomeR) {
      renderMondo.mostra(nomeR, { ritardo: ritR, durata: 2.3, entrata: 'schermo', uscita: 'schermo', camera, pronto: () => avviaRespiro(respiroN) });
      vola(arrivo, true, {});
      if (respiro) { respiro.kill(); respiro = null; }
    }
    durata = 0.4;
  } else if (!istantaneo && nomeR && agganciaN) {
    // dal mondo dentro una foto ripresa a terra: la camera si tuffa in avanti verso il luogo e, mentre è ancora in moto,
    // la foto si condensa davanti (anche lei avanza): i due movimenti sono uno solo e il colore passa dall'uno all'altra
    if (respiro) { respiro.kill(); respiro = null; }
    if (voloAttivo) { voloAttivo.kill(); voloAttivo = null; }
    const tuffo = gsap.to(st, { D: st.D * (RN.tuffo ?? 0.5), duration: 3.4, ease: 'power2.in', onUpdate: () => { sporco = true; } });
    ritR = 0.5;
    renderMondo.mostra(nomeR, { ritardo: ritR, durata: 2.8, entrata: 'schermo', pronto: () => { tuffo.kill(); vola(arrivo, true, { respiro: respiroN }); } });
    durata = 0.6;
  } else {
    if (nomeV && !istantaneo) {
      renderMondo.mostra(null, { uscita: agganciaV ? 'schermo' : 'mondo', camera });
      if (agganciaV) st = { ...posaDi({ camera: agganciaV, sole: regia.sole }) };
    }
    // una tavola di legno copre il mondo: la camera resta dov'è (il volo si fa dopo, verso la fermata seguente)
    const legno = (regia.pelle === 'legno' || regia.scrivania) && !istantaneo;
    durata = ferma || legno ? 0 : vola(arrivo, istantaneo, { ...(avanti ? regia.volo : {}), respiro: nomeR && !agganciaN ? respiroN : 0 });
    if (nomeR) {
      ritR = istantaneo ? 0 : Math.max(0, durata - 1.15);
      renderMondo.mostra(nomeR, { istantaneo, ritardo: ritR, durata: 2.1, entrata: 'mondo' });
    } else if (istantaneo) renderMondo.mostra(null, { istantaneo });
  }
  tieniVivo(durata + 1);

  // i voli diretti Roma/Milano → Cancún: si disegnano all'arrivo, poi restano finché la fermata li vuole
  const conRotte = !!regia.rotte;
  rotte.forEach((x) => {
    gsap.killTweensOf(x);
    if (conRotte && (!prima || !prima.rotte) && !istantaneo) {
      x._alfa = 1; x.alfa(1); x.progresso(0); x._p = 0;
      gsap.to(x, { _p: 1, duration: 3.4, delay: Math.max(0.2, durata * 0.55), ease: 'power2.inOut', onUpdate: () => { x.progresso(x._p); sporco = true; } });
      tieniVivo(durata + 4);
    } else {
      if (conRotte) x.progresso(1);
      const al = conRotte ? 1 : 0;
      if (istantaneo) { x._alfa = al; x.alfa(al); } else gsap.to(x, { _alfa: al, duration: 1, ease: EASE, onUpdate: () => { x.alfa(x._alfa); sporco = true; } });
    }
  });
  // il render del club sulla costa compare solo quando ci si va (da lontano sembrerebbe una toppa)
  // entrando in un render dal club il drappo resta: la camera si tuffa verso di lui mentre la foto si condensa
  const suClub = !!(regia.camera && regia.camera.tappa === 'club') || (!!nomeR && !!drappo && drappo.material.uniforms.uAlfa.value > 0.5);
  if (drappo) gsap.to(drappo.material.uniforms.uAlfa, { value: suClub ? 1 : 0, duration: istantaneo ? 0 : suClub ? 1.2 : 0.8, ease: EASE, overwrite: 'auto' });
  sito.imposta({ lotti: 0, colori: 0, ...(regia.sito || {}) }, istantaneo);
  const conSito = !!(regia.sito && regia.sito.visibile);
  sito.mostra(conSito, { istantaneo, ritardo: conSito ? Math.max(0, durata - 2.0) : 0, aggiorna: aggiornaSito });
  mostraLuoghi(nomeR ? [] : regia.luoghi, istantaneo, Math.max(0.3, durata - 0.9));
  if (aure) aure.mostra(nomeR ? [] : regia.aure || [], { istantaneo, ritardo: Math.max(0.2, durata - 1.4) });
  gsap.to(credito, { autoAlpha: nomeR ? 0 : 1, duration: istantaneo ? 0 : 0.8, ease: EASE });

  let ritardoTesto = istantaneo ? 0 : Math.max(0.3, durata - 1.1);
  if (nomeR) { tieniVivo(ritR + 2.6); if (!istantaneo) ritardoTesto = ritR + 1.4; } else tieniVivo(1.4);
  // "Render illustrativo" sui render (non sulle foto vere)
  const conEtichetta = (!!nomeR && RENDER_IMG.has(nomeR)) || (suClub && !nomeR);
  palco.classList.toggle('con-etichetta', conEtichetta);
  gsap.to(etichettaRender, { autoAlpha: conEtichetta ? 1 : 0, duration: istantaneo ? 0 : 0.8, delay: conEtichetta && !istantaneo ? ritardoTesto : 0, ease: EASE });
  return ritardoTesto;
}

function vai(i, { istantaneo = false } = {}) {
  i = Math.max(0, Math.min(passi.length - 1, i));
  if (i === passoAttuale) return;
  if (esplora.attiva) esciEsplora(true);
  const da = passi[passoAttuale], a = passi[i];
  const avanti = !da || i > passoAttuale;
  passoAttuale = i;
  const f = fermate[a.k].f;
  let ritardo = 0;
  if (!da || da.s !== a.s) ritardo = cambiaScena(scene[a.s], da ? scene[da.s] : null, avanti, istantaneo);
  const el = fermate[a.k].el;
  if (schedaAttuale !== el) {
    if (schedaAttuale) {
      const vecchia = schedaAttuale;
      nascondiScheda(vecchia, istantaneo);
      if (vecchia._scrivania) vecchia._scrivania.esce(istantaneo);
      gsap.delayedCall(istantaneo ? 0 : 0.75, () => { if (schedaAttuale !== vecchia) vecchia.style.visibility = 'hidden'; });
    }
    schedaAttuale = el;
    el.style.visibility = 'visible';
    if (el._scrivania) el._scrivania.entra(istantaneo);
    mostraScheda(el, a.r, el._scrivania ? Math.min(ritardo, 0.5) : ritardo, istantaneo);
  } else {
    mostraScheda(el, a.r, istantaneo || !da || da.s === a.s ? 0 : 0.5, istantaneo);
  }
  hud.textContent = `${a.k + 1}/${fermate.length} · ${f.id}${a.r ? ` (${a.r + 1})` : ''} · ${i + 1}/${passi.length}${qualita.livello ? ` · q${qualita.livello}` : ''}`;
  document.body.dataset.passo = f.id;
  gsap.to(percorso.firstChild, { scaleX: passi.length > 1 ? i / (passi.length - 1) : 1, duration: istantaneo ? 0 : 1.6, ease: 'expo.inOut', overwrite: 'auto' });
}

// ───────────────────────────── esplorazione (E): vicino a SOMO giri, avvicini, clicchi un lotto

const euro = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const esplora = { attiva: false, controlli: null, salvata: null };
function entraEsplora() {
  if (esplora.attiva || voloAttivo || renderMondo.attuale || !rif.somo) return;
  if (camera.position.distanceTo(rif.somo) > 300) return;
  esplora.attiva = true;
  esplora.salvata = { ...st };
  const c = new OrbitControls(camera, palco);
  c.target.copy(bersaglio);
  c.enableDamping = true; c.dampingFactor = 0.08; c.rotateSpeed = 0.45; c.zoomSpeed = 0.6; c.panSpeed = 0.6;
  const d = camera.position.distanceTo(bersaglio);
  c.minDistance = d * 0.12; c.maxDistance = d * 1.8;
  c.maxPolarAngle = THREE.MathUtils.degToRad(84);
  c.addEventListener('change', () => { sporco = true; });
  esplora.controlli = c;
  palco.classList.add('esplora');
  sito.imposta({ lotti: 1, colori: 1 });
  sito.mostra(1, { aggiorna: aggiornaSito });
  gsap.to([livello, '#etichette'], { autoAlpha: 0, duration: 0.6, ease: EASE });
}
function esciEsplora(istantaneo = false) {
  if (!esplora.attiva) return;
  const qui = statoDaPunti(camera.position.clone(), esplora.controlli.target.clone(), 0);
  qui.sole = esplora.salvata.sole;
  esplora.attiva = false;
  esplora.controlli.dispose();
  esplora.controlli = null;
  palco.classList.remove('esplora');
  gsap.to(schedaLotto, { autoAlpha: 0, duration: 0.3, ease: EASE });
  gsap.to([livello, '#etichette'], { autoAlpha: 1, duration: istantaneo ? 0 : 0.6, ease: EASE });
  const regia = scene[passi[passoAttuale].s];
  sito.imposta({ lotti: 0, colori: 0, ...(regia.sito || {}) }, istantaneo);
  sito.mostra(!!(regia.sito && regia.sito.visibile), { istantaneo, aggiorna: aggiornaSito });
  st = qui;
  tieniVivo(vola(esplora.salvata, istantaneo) + 0.5);
}

const raggio = new THREE.Raycaster();
palco.addEventListener('click', (e) => {
  if (!esplora.attiva || !sito.riempimento) return;
  const b = palco.getBoundingClientRect();
  const x = ((e.clientX - b.left) / b.width) * 2 - 1, y = -((e.clientY - b.top) / b.height) * 2 + 1;
  raggio.setFromCamera(new THREE.Vector2(x, y), camera);
  const hit = raggio.intersectObject(sito.riempimento, false)[0];
  if (!hit) { gsap.to(schedaLotto, { autoAlpha: 0, duration: 0.3, ease: EASE }); return; }
  const l = sito.lotti[sito.riempimento.geometry.attributes.lotto.getX(hit.face.a)];
  const statoNome = { disponibile: ETICHETTE.disponibile, riservato: ETICHETTE.riservato }[l.dati.stato] || ETICHETTE.venduto;
  schedaLotto.innerHTML = `<p class="numero">${l.n}</p><p>${euro.format(l.dati.m2)} ${ETICHETTE.metriQuadri}</p>`
    + `<p>${euro.format(l.dati.prezzo)} €</p><p><i style="display:inline-block;width:22px;height:22px;border-radius:4px;margin-right:12px;vertical-align:-3px;background:${COLORI_LOTTI[l.dati.stato] || COLORI_LOTTI.venduto}"></i>${statoNome}</p>`;
  const px = THREE.MathUtils.clamp((x * 0.5 + 0.5) * PW + 30, 20, PW - 420);
  const py = THREE.MathUtils.clamp((-y * 0.5 + 0.5) * PH - 120, 20, PH - 300);
  gsap.killTweensOf(schedaLotto);
  gsap.set(schedaLotto, { x: px, y: py + 12 });
  gsap.to(schedaLotto, { y: py, autoAlpha: 1, duration: 0.5, ease: EASE });
});

// ───────────────────────────── il mouse: clic = avanti, clic destro = indietro (i tasti restano)
// Gli oggetti che si toccano (documenti sulla scrivania, i lotti in esplorazione) hanno data-tocca e non fanno avanzare.
const cursore = document.createElement('div');
cursore.className = 'cursore';
cursore.innerHTML = '<span class="anello"></span><span class="parola"></span>';
document.body.appendChild(cursore);
const cx = gsap.quickTo(cursore, 'x', { duration: 0.35, ease: 'power3.out' }), cy = gsap.quickTo(cursore, 'y', { duration: 0.35, ease: 'power3.out' });
let premuto = null, fermoCursore = null;
const toccabile = (el) => el && el.closest && el.closest('[data-tocca]');
addEventListener('pointermove', (e) => {
  cx(e.clientX); cy(e.clientY);
  const b = palco.getBoundingClientRect();
  renderMondo.guarda(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
  document.body.classList.add('mouse-vivo');
  const t = toccabile(e.target);
  cursore.dataset.modo = t ? t.dataset.tocca : esplora.attiva ? 'esplora' : 'avanti';
  cursore.querySelector('.parola').textContent = t ? (t.dataset.parola || '') : '';
  clearTimeout(fermoCursore);
  fermoCursore = setTimeout(() => document.body.classList.remove('mouse-vivo'), 2600);
});
addEventListener('pointerdown', (e) => { premuto = { x: e.clientX, y: e.clientY, t: performance.now() }; cursore.classList.add('giu'); });
addEventListener('pointerup', () => cursore.classList.remove('giu'));
addEventListener('click', (e) => {
  if (e.button !== 0 || esplora.attiva || toccabile(e.target)) return;
  if (premuto && Math.hypot(e.clientX - premuto.x, e.clientY - premuto.y) > 8) return;   // era un trascinamento
  vai(passoAttuale + 1);
});
addEventListener('contextmenu', (e) => { e.preventDefault(); if (!esplora.attiva) vai(passoAttuale - 1); });

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  if (esplora.attiva && (k === 'Escape' || k === 'ArrowRight' || k === ' ' || k === 'PageDown' || k === 'e' || k === 'E')) {
    e.preventDefault(); esciEsplora(); return;
  }
  if (k === 'ArrowRight' || k === ' ' || k === 'PageDown') { e.preventDefault(); if (!e.repeat) vai(passoAttuale + 1); }
  else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); if (!e.repeat) vai(passoAttuale - 1); }
  else if (k === 'Home') vai(0);
  else if (k === 'End') vai(passi.length - 1);
  else if (k === 'f' || k === 'F') {
    if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {});
  } else if (k === 'h' || k === 'H') document.body.classList.toggle('h');
  else if (k === 'e' || k === 'E') entraEsplora();
});


// ───────────────────────────── disegno: scena (HDR, con la profondità) → atmosfera e composizione → render

function disegna() {
  if (esplora.controlli) esplora.controlli.update();
  applicaCamera();
  aggiornaToppe();
  aggiornaLuce();
  aggiornaSegnaposti();
  RUM.uTempo.value = ora();
  // mentre un render compare o sparisce il mondo si disegna in una texture, e i due si fondono (render-mondo.js)
  const fondi = renderMondo.inPassaggio();
  if (!renderMondo.coprente() || voloAttivo || esplora.attiva) {
    renderer.setRenderTarget(composizione.rt);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    renderer.render(scena, camera);
    composizione.disegna(renderer, camera, CENTRO, fondi ? composizione.quadro() : null);
  } else {
    renderer.setRenderTarget(null);
    renderer.clear();
  }
  renderMondo.disegna(renderer, camera, composizione.rt.width, composizione.rt.height, fondi ? composizione.rtQuadro.texture : null,
    { tempo: ora(), fermo: !voloAttivo && !esplora.attiva, vivo: !REGISTRA });
  sporco = false;
}

let ultimo = performance.now(), dispari = false;
function ciclo() {
  const adesso = performance.now(), dt = adesso - ultimo;
  ultimo = adesso;
  if (sporco || ora() < vivoFino || esplora.attiva) { misura(dt); disegna(); return; }
  // da fermo bastano 30 fotogrammi al secondo per l'acqua che si muove piano
  dispari = !dispari;
  if (dispari) disegna();
}

// ───────────────────────────── caricamento

const RENDER = Object.keys(RENDER_MONDO);
const SOMO_T = { sat: 'somo', livello: 'dzilam', segmenti: 420, onde: 0.1, dettaglio: 1 };

async function carica() {
  const barra = $('#caricamento-barra i');
  $('#caricamento-testo').textContent = ETICHETTE.caricamento;
  const im = {}, tex = {};
  const immagini = {
    mondo: GLOBO.strati.mondo.file, mondoAcq: GLOBO.strati.mondo.acqua, demMondo: MAPPE.texture.mondo.rilievo.file,
    europa: GLOBO.strati.europa.file, europaAcq: GLOBO.strati.europa.acqua,
    messico: GLOBO.strati.messico.file, messicoAcq: GLOBO.strati.messico.acqua,
    italia: SAT.tappe.italia.file, italiaAcq: SAT.tappe.italia.acqua, demItalia: MAPPE.texture.italia.rilievo.file, costaItalia: MAPPE.texture.italia.file,
    yucatan: SAT.tappe.yucatan.file, yucatanAcq: SAT.tappe.yucatan.acqua, demYucatan: MAPPE.texture.yucatan.rilievo.file, costaYucatan: MAPPE.texture.yucatan.file,
    dzilam: GLOBO.strati.dzilam.file, dzilamAcq: GLOBO.strati.dzilam.acqua,
    somo: SAT.tappe.somo.file, demSomo: MAPPE.texture.dzilam.rilievo.file, costaSomo: MAPPE.texture.dzilam.file,
    nuvole: GLOBO.nuvole.file,
  };
  let fatti = 0;
  const totali = Object.keys(immagini).length + 4 + RENDER.length * 2 + 6;
  const avanza = () => { fatti++; barra.style.transform = `scaleX(${Math.min(1, fatti / totali)})`; };
  const immagine = (src) => new Promise((ok, ko) => {
    const x = new Image();
    x.onload = () => { avanza(); ok(x); };
    x.onerror = () => ko(new Error(`Immagine mancante: ${src}`));
    x.src = risorsa(src);
  });
  const loader = new THREE.TextureLoader();
  const caricaTexture = (url) => new Promise((ok, ko) => loader.load(risorsa(url), (t) => { avanza(); ok(t); }, undefined, ko));
  const daImmagine = (x) => { const t = new THREE.Texture(x); t.needsUpdate = true; return t; };
  const pFont = Promise.all([
    document.fonts.load('400 72px "Cormorant Garamond"'), document.fonts.load('500 72px "Cormorant Garamond"'),
    document.fonts.load('italic 400 72px "Cormorant Garamond"'), document.fonts.load('400 32px Inter'), document.fonts.load('500 32px Inter'),
    document.fonts.load('600 32px Inter'),
  ]).then(avanza);
  await Promise.all([
    ...Object.entries(immagini).map(([k, f]) => immagine(f).then((x) => { im[k] = x; })),
    caricaTexture(SAT.tappe.somo.acqua).then((t) => { tex.somoAcq = t; }),
    caricaTexture('mappe/sito-foto.jpg').then((t) => { tex.sitoFoto = t; }),
    caricaTexture('mappe/sito-maschere.png').then((t) => { tex.sitoMaschere = t; }),
    caricaTexture('img/beach-club-alto.jpg').then((t) => { tex.club = t; }),
    ...RENDER.flatMap((n) => [immagine(`img/${n}.jpg`).then((x) => { im[`r:${n}`] = x; }),
      immagine(`profondita/${n}.png`).then((x) => { im[`p:${n}`] = x; })]),
    pFont,
  ]);
  // il QR della chiusura (WhatsApp, o la prenotazione se c'è il link)
  const qr = await preparaQR(CONTATTI);
  livello.querySelectorAll('.qr').forEach((q) => { if (!q.querySelector('svg')) q.insertAdjacentHTML('afterbegin', qr); });
  // le stampe nei pannelli (documenti, permessi, foto dei lavori…): pronte prima di partire
  await Promise.all([...livello.querySelectorAll('img')].map((x) => (x.decode ? x.decode().catch(() => {}) : null)));
  await new Promise((ok) => setTimeout(ok, 0));
  RUM.uRumore.value = rumoreNuvole(64);
  avanza();
  document.documentElement.style.setProperty('--ombra-palma', `url(${ombraPalma()})`);
  preparaCielo();
  avanza();

  // ── la luce del cielo per le cabañas: dallo stesso modello dell'atmosfera, a SOMO, con il sole di SOMO
  const soleS = new THREE.Vector3(Math.sin(SOLE_SOMO[0] * Math.PI / 180) * Math.cos(SOLE_SOMO[1] * Math.PI / 180), Math.sin(SOLE_SOMO[1] * Math.PI / 180),
    -Math.cos(SOLE_SOMO[0] * Math.PI / 180) * Math.cos(SOLE_SOMO[1] * Math.PI / 180));
  const Lc = (az, el) => {
    const d = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    return radianzaCielo(0.05, d, soleS, LUCE.intensitaSole, LUCE.mie, 20);
  };
  const media = (lista) => lista.reduce((a, b) => a.map((x, k) => x + b[k] / lista.length), [0, 0, 0]);
  const zen = Lc(0, 1.45), orz = media([0, 1, 2, 3, 4, 5, 6, 7].map((a) => Lc(a * Math.PI / 4, 0.12)));
  const verso = Lc(SOLE_SOMO[0] * Math.PI / 180, 0.1);
  const col = (v) => new THREE.Color().setRGB(v[0], v[1], v[2]);
  const alone = verso.map((x, k) => Math.max(0, x - orz[k]));
  scena.environment = ambienteGradiente(renderer, { zenit: col(zen), orizzonte: col(orz), terra: col(orz.map((x) => x * 0.25)), alone: col(alone) }, soleS, 1);
  scena.environmentIntensity = LUCE.intensitaAmbienteSito;
  avanza();

  // ── la Terra: il globo intero e le toppe di dettaglio
  const T = (k, dati = false) => { const t = daImmagine(im[k]); if (dati) t.colorSpace = THREE.NoColorSpace; return t; };
  NU = uniformiNuvole(T('nuvole', true));
  SERENO.forEach((m, i) => impostaMaschera(NU, i, m.lon, m.lat, m.raggio, m.sfuma));
  const luce = { ...LU, ...NU };
  const G = GLOBO.strati;
  // le toppe di dettaglio ripetono sotto di sé gli strati del globo: ai loro bordi sono identiche al globo, niente riquadro
  const S_MONDO = { sat: T('mondo'), acqua: T('mondoAcq'), box: G.mondo.riquadro, sfuma: 0, dem: { tex: T('demMondo'), box: MAPPE.texture.mondo.riquadro, altMax: MAPPE.texture.mondo.rilievo.altezza_max, profMax: MAPPE.texture.mondo.rilievo.profondita_max } };
  const S_EUROPA = { sat: T('europa'), acqua: T('europaAcq'), box: G.europa.riquadro, sfuma: 2.5 };
  const S_MESSICO = { sat: T('messico'), acqua: T('messicoAcq'), box: G.messico.riquadro, sfuma: 1.6 };
  const matGlobo = materialeSuperficie([S_MONDO, S_EUROPA, S_MESSICO], luce, { ritagli: 2 });
  const globo = new THREE.Mesh(geometriaGlobo(512, 256), matGlobo);
  globo.position.copy(CENTRO);
  globo.renderOrder = -3;
  scena.add(globo);
  avanza();

  // Italia: con il rilievo vero (Alpi e Appennini, un po' esagerato), che si spegne verso i bordi
  const LI = MAPPE.texture.italia, boxI = SAT.tappe.italia.riquadro, sfI = 0.7;
  const demI = campionatore(im.demItalia);
  const quotaI = (lon, lat) => {
    const r = demI((lon - LI.riquadro[0]) / (LI.riquadro[2] - LI.riquadro[0]), (LI.riquadro[3] - lat) / (LI.riquadro[3] - LI.riquadro[1]), 0);
    const ex = Math.min(lon - boxI[0], boxI[2] - lon) * Math.cos(lat * Math.PI / 180), ey = Math.min(lat - boxI[1], boxI[3] - lat);
    const w = THREE.MathUtils.smoothstep(ex, 0, sfI) * THREE.MathUtils.smoothstep(ey, 0, sfI);
    return r * r * LI.rilievo.altezza_max * 0.01 * 1.8 * w;
  };
  const gI = geometriaToppa(boxI, 400, 344, quotaI);
  const italia = new THREE.Mesh(gI, materialeSuperficie([
    S_MONDO, S_EUROPA,
    { dettaglio: true, sat: T('italia'), acqua: T('italiaAcq'), box: boxI, sfuma: 1.8, dem: { tex: T('demItalia', true), box: LI.riquadro, altMax: LI.rilievo.altezza_max, profMax: LI.rilievo.profondita_max }, costa: { tex: T('costaItalia', true) } },
  ], luce, { bordo: true }));
  italia.position.copy(gI.userData.centro);
  italia.renderOrder = -2;
  scena.add(italia);
  avanza();

  // Yucatán e la costa di Dzilam (sotto SOMO): piatti, appena sotto il livello di SOMO
  const LY = MAPPE.texture.yucatan, boxY = SAT.tappe.yucatan.riquadro;
  const gY = geometriaToppa(boxY, 440, 360, () => -0.03);
  const yucatan = new THREE.Mesh(gY, materialeSuperficie([
    S_MONDO, S_MESSICO,
    { dettaglio: true, sat: T('yucatan'), acqua: T('yucatanAcq'), box: boxY, sfuma: 1.2, dem: { tex: T('demYucatan', true), box: LY.riquadro, altMax: LY.rilievo.altezza_max, profMax: LY.rilievo.profondita_max }, costa: { tex: T('costaYucatan', true) } },
    { dettaglio: true, sat: T('dzilam'), acqua: T('dzilamAcq'), box: G.dzilam.riquadro, sfuma: 0.14 },
  ], luce, { bordo: true }));
  yucatan.position.copy(gY.userData.centro);
  yucatan.renderOrder = -2;
  scena.add(yucatan);
  italia.userData.box = boxI; yucatan.userData.box = boxY;
  toppe = { italia, yucatan, globo };
  avanza();

  aure = creaAure(scena, camera);
  nuvole = creaNuvole(geometriaGlobo(256, 128, R + QUOTA_NUVOLE), LU, NU, RUM.uRumore.value);
  nuvole.position.copy(CENTRO);
  scena.add(nuvole);

  // ── SOMO: la tappa di dettaglio (Sentinel-2 a 10 m), con la curvatura della Terra e i bordi sfumati
  const L = MAPPE.texture[SOMO_T.livello], S = SAT.tappe.somo;
  const cS = cieloPer(Math.sin(SOLE_SOMO[1] * Math.PI / 180));
  const tS = new Terreno({
    regione: S.riquadro, sfera: true, unitaPerKm: KM, curvatura: R, bordo: 0.12,
    livello: { riquadro: L.riquadro, altezza_max: L.rilievo.altezza_max, profondita_max: L.rilievo.profondita_max },
    segmenti: SOMO_T.segmenti, scalaAltezza: 0,
    dem: campionatore(im.demSomo), costa: campionatore(im.costaSomo),
    tex: { sat: daImmagine(im.somo), acqua: tex.somoAcq, dem: daImmagine(im.demSomo), costa: daImmagine(im.costaSomo) },
    oceano: false, nuvole: RUM, sole: soleS,
    cieloColori: { zenit: col(zen), orizzonte: col(cS.rif), sole: col(trasmissione(0.01, soleS.y, LUCE.mie)).multiplyScalar(2) },
    onde: SOMO_T.onde, dettaglio: SOMO_T.dettaglio,
  });
  scena.add(tS.gruppo);
  tS.gruppo.updateMatrixWorld(true);

  const satS = campionatore(im.somo);
  const [mx, mz] = tS.locale(POSIZIONE_SOMO.lon, POSIZIONE_SOMO.lat);
  const nord = sito.locale.rotation.y;
  const coloreSat = (px, pz) => {
    const x = mx + (px * Math.cos(nord) + pz * Math.sin(nord)) * 0.01, z = mz + (-px * Math.sin(nord) + pz * Math.cos(nord)) * 0.01;
    const u = x / tS.W + 0.5, v = z / tS.D + 0.5;
    return new THREE.Color().setRGB(satS(u, v, 0), satS(u, v, 1), satS(u, v, 2), THREE.SRGBColorSpace);
  };
  sito.costruisci({
    tex: { foto: tex.sitoFoto, maschere: tex.sitoMaschere }, uRumore: RUM.uRumore, coloreSat,
    cielo: { zenit: col(zen), orizzonte: col(cS.rif), sole: col(verso) }, sole: soleS, uTempo: RUM.uTempo,
  });
  sito.gruppo.position.set(mx, 0.0102, mz);
  sito.gruppo.scale.setScalar(0.01);
  tS.gruppo.add(sito.gruppo);
  // la selva vera intorno (e sul sito, finché il progetto non cresce)
  foresta = creaForesta({
    sat: satS, acqua: campionatore(tex.somoAcq.image), W: tS.W, D: tS.D, area: [mx - 15, mz - 20, mx + 15, mz + 14], passo: 0.11,
    curvatura: R, dentro: (px, pz) => sito.pesoGiungla((px - mx) / 0.01, (pz - mz) / 0.01), uRumore: RUM.uRumore,
  });
  tS.gruppo.add(foresta.mesh);
  console.log('foresta', foresta.conta);
  sito.gruppo.traverse((o) => {
    if (!o.isMesh) return;
    const sovrapposto = o === sito.riempimento || o === sito.bordo;
    o.castShadow = !sovrapposto && !o.material.transparent;
    o.receiveShadow = !sovrapposto;
  });
  drappo = creaDrappo(tS, tex.club);
  scena.updateMatrixWorld(true);
  avanza();

  // ── punti di riferimento della camera vicino a SOMO
  rif.somo = sito.gruppo.getWorldPosition(new THREE.Vector3());
  rif.lotto = sito.centro(111, 0.6);
  // la cabaña del render: sul bordo sud del sito, verso il centro (la camera arriva da sud-est)
  const voto = (l) => l.centro[1] - 0.4 * Math.abs(l.centro[0] - 60);
  const candidata = sito.lotti.filter((l) => l.n !== 111).reduce((m, l) => (voto(l) > voto(m) ? l : m));
  rif.cabana = sito.centro(candidata.n, 3);
  rif.club = drappo.getWorldPosition(new THREE.Vector3());

  // ── i render nel mondo: ognuno nel punto da cui è ripreso (la stessa inquadratura del suo passo)
  for (const [nome, r] of Object.entries(RENDER_MONDO)) {
    const c = camera.clone();
    c.clearViewOffset();
    posaCamera(posaDi({ camera: r.camera, sole: SOLE_SOMO }), c);
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    renderMondo.aggiungi(nome, im[`r:${nome}`], im[`p:${nome}`], c, { ...r, quotaSuolo: r.quotaSuolo ?? rif.somo.y });
  }

  // ── ombre sul sito (si ricalcolano solo se il sole cambia)
  const sc = sole.shadow.camera;
  sc.left = -6.5; sc.right = 6.5; sc.top = 4.5; sc.bottom = -4.5; sc.near = 20; sc.far = 100;
  sc.updateProjectionMatrix();

  // ── rotte dirette verso Cancún
  ROTTE.forEach((r0) => {
    const r = creaRotta(LUOGHI[r0.da], LUOGHI[r0.a]);
    scena.add(r.gruppo);
    rotte.push(r);
  });
  avanza();

  adatta();
  vai(0, { istantaneo: true });
  disegna();
  renderer.compile(scena, camera);
  disegna();
  gsap.ticker.add(ciclo);
  gsap.to('#caricamento', { autoAlpha: 0, duration: 1.2, ease: EASE, delay: 0.2 });
}

// ───────────────────────────── interfaccia per gli export (scripts/) e per le prove

window.__somo = {
  pronto: carica().catch((e) => { console.error(e); $('#caricamento-testo').textContent = `Errore: ${e.message}`; throw e; }),
  passi: () => passi.map((p) => ({ c: p.k, s: 0, r: p.r, id: fermate[p.k].f.id, capitolo: 'viaggio', render: scene[p.s].render || null })),
  vai: (i, istantaneo = false) => { vai(i, { istantaneo }); },
  passo: () => passoAttuale,
  sguardo: (x, y, liberta = 0) => { renderMondo.sguardo.set(x, y); renderMondo.mira.set(x, y); renderMondo.liberta = liberta; disegna(); },
  tempoManuale: () => {
    if (orologioManuale !== null) return;
    gsap.killTweensOf('#caricamento');
    gsap.set('#caricamento', { autoAlpha: 0 });
    orologioManuale = gsap.ticker.time;
    gsap.ticker.remove(gsap.updateRoot);
    gsap.ticker.remove(ciclo);
  },
  avanzaTempo: (dt) => {
    orologioManuale += dt;
    gsap.updateRoot(orologioManuale);
    disegna();
  },
  inMovimento: () => ora() < vivoFino,
  // fotogrammi di un passaggio: dal passo i (fermo) al passo i+1, ai tempi dati (secondi)
  passaggio: async (i, tempi, scatta) => {
    vai(i, { istantaneo: true });
    window.__somo.avanzaTempo(4);   // il passo i si assesta (dissolvenze, sito)
    vai(i + 1);
    let t = 0;
    for (const x of tempi) { window.__somo.avanzaTempo(x - t); t = x; await scatta(x); }
  },
  stato: () => ({ ...st }),
  imposta: (s) => { st = { ...st, ...s }; disegna(); },
  posa: (regia) => posaDi(regia),
  rif: () => Object.fromEntries(Object.entries(rif).map(([k, v]) => [k, v.toArray()])),
  luce: (o) => {
    if (o.esposizione != null) renderer.toneMappingExposure = o.esposizione;
    if (o.sole != null) { LU.uIntSole.value = o.sole; composizione.uniformi.uIntSole.value = o.sole; }
    if (o.solePlacca != null) sole.intensity = o.solePlacca;
    if (o.ambiente != null) scena.environmentIntensity = o.ambiente;
    if (o.mie != null) { LU.uMie.value = o.mie; composizione.uniformi.uMie.value = o.mie; }
    if (o.luminosita != null) LU.uLuminosita.value = o.luminosita;
    if (o.rilievo != null) LU.uRilievo.value = o.rilievo;
    if (o.club != null) drappo.material.uniforms.uK.value = o.club;
    if (o.foschia != null) composizione.uniformi.uFoschia.value = o.foschia;
    disegna();
  },
};
