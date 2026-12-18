// Avvio, caricamento, navigazione da tastiera.
import '@fontsource/cormorant-garamond/latin-400.css';
import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-400-italic.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import './stile.css';

import * as THREE from 'three';
import gsap from 'gsap';
import { Mondo, LARGHEZZA, ALTEZZA, EASE } from './mondo.js';
import { creaSchermata, preparaQR, percorsoImmagine } from './schermate.js';
import { risorsa } from './risorse.js';
import { CAPITOLI, SCHERMATE, SCENA_BASE, POSE } from './regia.js';
import { Esplora } from './esplora.js';

// Lingua: ?lingua=es carica content/es.js (se esiste).
const moduli = import.meta.glob('../content/*.js', { eager: true });
const lingua = new URLSearchParams(location.search).get('lingua') || 'it';
const modulo = moduli[`../content/${lingua}.js`] || moduli['../content/it.js'];
const CONTENUTO = modulo.default, CONTATTI = modulo.CONTATTI, ETICHETTE = modulo.ETICHETTE;

const $ = (s) => document.querySelector(s);
const palco = $('#palco');
const livelloSchermate = $('#schermate');
const colonna = $('#colonna');
const velo = $('#velo');
const sfondo = $('#sfondo');
const hud = $('#hud');

document.title = CONTENUTO.titolo;
document.documentElement.lang = CONTENUTO.lingua || 'it';
$('#caricamento-testo').textContent = ETICHETTE.caricamento;
const REGISTRAZIONE = new URLSearchParams(location.search).has('registra');
if (REGISTRAZIONE) document.body.classList.add('registrazione');

// ───────────────────────────── palco 1920×1080 adattato alla finestra

let scala = 1;
function adatta() {
  scala = Math.min(innerWidth / LARGHEZZA, innerHeight / ALTEZZA);
  palco.style.transform = `translate(${(innerWidth - LARGHEZZA * scala) / 2}px, ${(innerHeight - ALTEZZA * scala) / 2}px) scale(${scala})`;
  mondo.dimensiona(Math.min(1.5, (window.devicePixelRatio || 1) * scala));
}

const mondo = new Mondo($('#scena'), $('#etichette'));
window.__mondo = mondo; // utile per il debug dalla console
addEventListener('resize', adatta);

// ───────────────────────────── orologio (virtuale durante la registrazione)

let orologioManuale = null;
const ora = () => (orologioManuale !== null ? orologioManuale : gsap.ticker.time);
let vivoFino = 0;
const tieniVivo = (s) => { vivoFino = Math.max(vivoFino, ora() + s); };

function ciclo() {
  if (mondo.sporco || ora() < vivoFino || esplora.attiva) mondo.disegna();
}

// ───────────────────────────── schermate e passi

const capitoli = CONTENUTO.capitoli.map((cap) => ({
  ...cap,
  schermate: [],
}));
const passi = []; // { c, s, r }
let etichetteTappe = [];

function costruisci() {
  CONTENUTO.capitoli.forEach((cap, c) => {
    for (const dati of cap.schermate) {
      const sch = creaSchermata(dati, ETICHETTE, CONTATTI);
      if (sch.salta) continue;
      sch.dati = dati;
      sch.el.style.visibility = 'hidden';
      sch.el.querySelectorAll('[data-r]').forEach((n) => { n.style.opacity = 0; n._vis = false; });
      livelloSchermate.appendChild(sch.el);
      const s = capitoli[c].schermate.push(sch) - 1;
      for (let r = 0; r <= sch.passi; r++) passi.push({ c, s, r });
    }
  });
  // Etichette delle tappe sull'arco del ritorno (capitolo "come").
  const come = CONTENUTO.capitoli.find((k) => k.id === 'come');
  const sp = come && come.schermate.find((k) => k.tipo === 'passi');
  if (sp) etichetteTappe = sp.voci.map((v) => (v.numero ? v.numero.replace(/\D/g, '') : ''));
}

function statoScena(p) {
  const cap = capitoli[p.c], sch = cap.schermate[p.s];
  const rc = CAPITOLI[cap.id] || {}, rs = SCHERMATE[sch.dati.id] || {};
  const stato = { ...SCENA_BASE, ...(rc.scena || {}), ...(rs.scena || {}), ...((rs.passi && rs.passi[p.r]) || {}) };
  if (stato.velo === 0 && sch.velo) stato.velo = sch.velo;
  if (stato.velo > 0.5) stato.luoghi = []; // sotto una frase i marcatori distraggono
  return { stato, posa: rs.posa || rc.posa, durata: rs.durataScena };
}

let attuale = -1;
let posaAttuale = null;
let schermataAttuale = null;
const fmtHud = (p) => {
  const cap = capitoli[p.c];
  return `${p.c} · ${cap.nome} — ${p.s + 1}/${cap.schermate.length} · ${p.r + 1}/${cap.schermate[p.s].passi + 1}`;
};

function mostraElementi(sch, r, ritardo, istantaneo) {
  let k = 0;
  sch.el.querySelectorAll('[data-r]').forEach((n) => {
    const vis = Number(n.dataset.r) <= r;
    if (vis === n._vis) return;
    n._vis = vis;
    gsap.killTweensOf(n);
    if (istantaneo) gsap.set(n, { opacity: vis ? 1 : 0, y: 0 });
    else if (vis) gsap.fromTo(n, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.6, delay: ritardo + 0.08 * k++, ease: EASE });
    else gsap.to(n, { opacity: 0, duration: 0.3, ease: EASE });
  });
}

function nascondiSchermata(sch, istantaneo) {
  sch.el.querySelectorAll('[data-r]').forEach((n) => {
    if (!n._vis) return;
    n._vis = false;
    gsap.killTweensOf(n);
    if (istantaneo) gsap.set(n, { opacity: 0 });
    else gsap.to(n, { opacity: 0, duration: 0.35, ease: EASE });
  });
  gsap.delayedCall(istantaneo ? 0 : 0.4, () => { if (schermataAttuale !== sch) sch.el.style.visibility = 'hidden'; });
}

/** Precarica (decodifica) le immagini della schermata successiva, per non avere scatti. */
function preparaProssima(i) {
  const p = passi[i + 1];
  if (!p) return;
  const sch = capitoli[p.c].schermate[p.s];
  sch.el.querySelectorAll('img').forEach((im) => im.decode && im.decode().catch(() => {}));
}

function vai(i, { istantaneo = false } = {}) {
  i = Math.max(0, Math.min(passi.length - 1, i));
  if (i === attuale) return;
  if (esplora.attiva) esplora.esci(true);
  const da = passi[attuale], a = passi[i];
  attuale = i;
  const cap = capitoli[a.c], sch = cap.schermate[a.s];
  const cambiaCapitolo = !da || da.c !== a.c;
  const cambiaSchermata = cambiaCapitolo || da.s !== a.s;
  const { stato, posa, durata } = statoScena(a);

  // Camera: si muove solo se la posa cambia (di norma tra i capitoli).
  let ritardo = 0;
  if (posa !== posaAttuale) {
    mondo.vai(posa, { istantaneo });
    posaAttuale = posa;
    ritardo = istantaneo ? 0 : 1.15;
    tieniVivo(2.5);
  }
  mondo.imposta(stato, { istantaneo, durata: durata || (cambiaCapitolo ? 1.6 : 1.0) });
  tieniVivo((durata || 1.6) + 0.5);

  // Velo, sfondo e colonna.
  const d = istantaneo ? 0 : 0.8;
  gsap.to(velo, { opacity: stato.velo, duration: d, ease: EASE, overwrite: 'auto' });
  if (stato.sfondo) sfondo.querySelector('img').src = percorsoImmagine(stato.sfondo);
  gsap.to(sfondo, { opacity: stato.sfondo ? 1 : 0, duration: istantaneo ? 0 : 1.2, ease: EASE, overwrite: 'auto' });

  if (cambiaSchermata) {
    if (schermataAttuale && schermataAttuale !== sch) nascondiSchermata(schermataAttuale, istantaneo);
    schermataAttuale = sch;
    sch.el.style.visibility = 'visible';
    gsap.to(colonna, { width: sch.colonna, opacity: sch.colonna ? 1 : 0, duration: istantaneo ? 0 : 0.6, ease: EASE, overwrite: 'auto' });
    mostraElementi(sch, a.r, istantaneo ? 0 : Math.max(ritardo, da ? 0.35 : 0), istantaneo);
  } else {
    mostraElementi(sch, a.r, 0, istantaneo);
  }
  hud.textContent = fmtHud(a);
  document.body.dataset.capitolo = cap.id;
  preparaProssima(i);
}

function vaiCapitolo(c) {
  const i = passi.findIndex((p) => p.c === c);
  if (i >= 0) vai(i);
}

// ───────────────────────────── tastiera

const esplora = new Esplora(mondo, palco, $('#scheda-lotto'), ETICHETTE, () => scala);

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  if (esplora.attiva && (k === 'Escape' || k === 'ArrowRight' || k === ' ' || k === 'PageDown')) {
    e.preventDefault();
    esplora.esci();
    mostraOverlay(true);
    return;
  }
  if (k === 'ArrowRight' || k === ' ' || k === 'PageDown') { e.preventDefault(); if (!e.repeat) vai(attuale + 1); }
  else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); if (!e.repeat) vai(attuale - 1); }
  else if (/^[0-9]$/.test(k)) vaiCapitolo(k === '0' ? 10 : Number(k));
  else if (k === 'Home') vaiCapitolo(0);
  else if (k === 'End') vai(passi.length - 1);
  else if (k === 'f' || k === 'F') {
    if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {});
  } else if (k === 'h' || k === 'H') document.body.classList.toggle('h');
  else if ((k === 'e' || k === 'E') && mondo.sito.stato.lotti > 0.5 && !document.body.dataset.capitolo.startsWith('invest')) {
    esplora.entra();
    mostraOverlay(false);
    tieniVivo(1);
  }
});

function mostraOverlay(vis) {
  gsap.to([livelloSchermate, colonna, '#etichette'], { autoAlpha: vis ? 1 : 0, duration: 0.6, ease: EASE });
  gsap.to(mondo.posa, {
    sx: vis ? (POSE[posaAttuale]?.sx || 0) : 0, sy: vis ? (POSE[posaAttuale]?.sy || 0) : 0,
    duration: 1.2, ease: EASE, onUpdate: () => { mondo.sporco = true; },
  });
}

// ───────────────────────────── caricamento

async function carica() {
  const barra = $('#caricamento-barra i');
  const loader = new THREE.TextureLoader();
  let fatti = 0, totali = 0;
  const avanza = () => { fatti++; barra.style.transform = `scaleX(${fatti / totali})`; };

  await preparaQR(CONTATTI);
  costruisci();

  const urlImmagini = new Set([risorsa('img/somo-logo-sabbia.svg')]);
  livelloSchermate.querySelectorAll('img').forEach((im) => urlImmagini.add(im.getAttribute('src')));
  for (const s of Object.values(SCHERMATE)) if (s.scena?.sfondo) urlImmagini.add(percorsoImmagine(s.scena.sfondo));
  for (const s of Object.values(CAPITOLI)) if (s.scena?.sfondo) urlImmagini.add(percorsoImmagine(s.scena.sfondo));

  const immagini = [...urlImmagini];
  totali = immagini.length + 11 + 2;
  const decodifica = (src) => new Promise((ok) => {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { avanza(); ok(im); });
    im.onerror = () => { console.warn('Immagine mancante:', src); avanza(); ok(null); };
    im.src = src;
  });
  const tenute = []; // tieni in memoria le immagini decodificate
  const pImmagini = Promise.all(immagini.map((s) => decodifica(s).then((im) => tenute.push(im))));
  const caricaTexture = (url) => new Promise((ok, ko) => loader.load(risorsa(url), (t) => { avanza(); ok(t); }, undefined, ko));
  const caricaImmagine = (url) => decodifica(risorsa(url));
  const pFont = Promise.all([
    document.fonts.load('400 72px "Cormorant Garamond"'), document.fonts.load('500 72px "Cormorant Garamond"'),
    document.fonts.load('italic 400 72px "Cormorant Garamond"'),
    document.fonts.load('400 32px Inter'), document.fonts.load('500 32px Inter'), document.fonts.load('600 32px Inter'),
  ]).then(() => { avanza(); avanza(); });

  await Promise.all([mondo.carica(caricaTexture, caricaImmagine), pImmagini, pFont]);
  window.__immagini = tenute;
  mondo.impostaTappe(etichetteTappe);

  adatta();
  // Prepara shader e texture sulla GPU prima di partire.
  vai(0, { istantaneo: true });
  mondo.disegna();
  mondo.renderer.compile(mondo.scene, mondo.camera);
  mondo.scene.traverse((o) => { if (o.material?.uniforms?.uMappa) mondo.renderer.initTexture(o.material.uniforms.uMappa.value); });
  mondo.disegna();
  gsap.ticker.add(ciclo);
  gsap.to('#caricamento', { autoAlpha: 0, duration: 0.8, ease: EASE, delay: 0.2 });
}

// ───────────────────────────── interfaccia per registrazione video e PDF (scripts/)

window.__somo = {
  pronto: carica().catch((e) => { console.error(e); $('#caricamento-testo').textContent = `Errore: ${e.message}`; throw e; }),
  passi: () => passi.map((p) => ({ ...p, id: capitoli[p.c].schermate[p.s].dati.id, capitolo: capitoli[p.c].id })),
  vai: (i, istantaneo = false) => { vai(i, { istantaneo }); },
  /** Passa al tempo manuale: da qui in poi il tempo avanza solo con avanzaTempo(). */
  tempoManuale: () => {
    if (orologioManuale !== null) return;
    orologioManuale = gsap.ticker.time;
    gsap.ticker.remove(gsap.updateRoot);
    gsap.ticker.remove(ciclo);
  },
  avanzaTempo: (dt) => {
    orologioManuale += dt;
    gsap.updateRoot(orologioManuale);
    mondo.disegna();
  },
  inMovimento: () => ora() < vivoFino,
};
