// Le tappe del viaggio in 3D: diorami di territorio vero che galleggiano sopra un mare di nuvole,
// la camera che vola dall'uno all'altro, la maquette di SOMO con il villaggio, i render che si aprono in profondità.
// Testi: content/it.js (TAPPE). Regia: src/regia-tappe.js. Tasti: → ← spazio, F schermo intero, H aiuto, E esplora.
import '@fontsource/cormorant-garamond/latin-400.css';
import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-400-italic.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import './tappe.css';

import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { risorsa } from './risorse.js';
import { Diorama, campionatore } from './diorama.js';
import { creaCielo, creaNuvole, SOLE_NUVOLE, COLORI_CIELO } from './cielo.js';
import { Maquette, COLORI_MAQUETTE } from './maquette.js';
import { Render3D } from './render3d.js';
import { DIORAMI, PASSI_TAPPE, COLORI_TERRA } from './regia-tappe.js';
import { LUOGHI, POSIZIONE_SOMO } from './regia.js';
import { conteggi, dataDisponibilita } from './sito.js';
import { fmt } from './schermate.js';
import MAPPE from './data/mappe.json';
import FORME from '../data/lotti-forme.json';

const LARGHEZZA = 1920, ALTEZZA = 1080, EASE = 'power3.inOut';
const moduli = import.meta.glob('../content/*.js', { eager: true });
const lingua = new URLSearchParams(location.search).get('lingua') || 'it';
const modulo = moduli[`../content/${lingua}.js`] || moduli['../content/it.js'];
const TAPPE = modulo.TAPPE, ETICHETTE = modulo.ETICHETTE;

const $ = (s) => document.querySelector(s);
const palco = $('#palco'), livello = $('#didascalie'), etichettaRender = $('#etichetta-render'), hud = $('#hud');
document.title = TAPPE.titolo;
document.documentElement.lang = modulo.default?.lingua || 'it';
etichettaRender.textContent = TAPPE.render;
if (new URLSearchParams(location.search).has('registra')) document.body.classList.add('registrazione');

// ───────────────────────────── scena

const renderer = new THREE.WebGLRenderer({ canvas: $('#scena'), antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.autoClear = false;
const scena = new THREE.Scene();
const ORIZZONTE = new THREE.Color(COLORI_CIELO.orizzonte);
scena.fog = new THREE.Fog(ORIZZONTE, 160, 1100);
const camera = new THREE.PerspectiveCamera(34, LARGHEZZA / ALTEZZA, 0.05, 9000);
const render3d = new Render3D();

// Tramonto da ovest-nord-ovest: ombre lunghe e calde.
const SOLE = new THREE.Vector3(-0.72, 0.36, -0.34).normalize();
const cielo = creaCielo();
cielo.material.uniforms.uSole.value.copy(SOLE);
SOLE_NUVOLE.value.copy(SOLE);
scena.add(cielo);
scena.add(new THREE.HemisphereLight('#FFF1DC', '#9C8E72', 1.35));
const sole = new THREE.DirectionalLight('#FFE2BC', 2.9);
sole.castShadow = true;
sole.shadow.mapSize.set(4096, 4096);
sole.shadow.bias = -0.0003;
sole.shadow.normalBias = 0.02;
scena.add(sole, sole.target);

function ombraSu(centro, mezza) {
  sole.target.position.copy(centro);
  sole.position.copy(centro).addScaledVector(SOLE, 200);
  const c = sole.shadow.camera;
  c.left = c.bottom = -mezza; c.right = c.top = mezza; c.near = 100; c.far = 320;
  c.updateProjectionMatrix();
  sole.target.updateMatrixWorld();
}

// ───────────────────────────── palco 1920×1080

let scala = 1, sporco = true;
function adatta() {
  scala = Math.min(innerWidth / LARGHEZZA, innerHeight / ALTEZZA);
  palco.style.transform = `translate(${(innerWidth - LARGHEZZA * scala) / 2}px, ${(innerHeight - ALTEZZA * scala) / 2}px) scale(${scala})`;
  renderer.setPixelRatio(Math.min(1.5, (window.devicePixelRatio || 1) * scala));
  renderer.setSize(LARGHEZZA, ALTEZZA, false);
  sporco = true;
}
addEventListener('resize', adatta);

// ───────────────────────────── diorami, nuvole, maquette

const diorami = {};
const maquette = new Maquette();

function coloreTerra(nome) {
  const c = (h) => new THREE.Color(h), T = COLORI_TERRA;
  if (nome === 'somo') return (h, d) => (d < 0.05 ? c(T.spiaggia) : c(T.giungla));
  if (nome === 'yucatan') {
    return (h, d) => {
      if (d < 0.5) return c(T.spiaggia);
      return c(T.giungla).lerp(c(T.macchia), THREE.MathUtils.smoothstep(h, 80, 300));
    };
  }
  return (h, d) => {                                         // Sardegna: macchia, roccia, cime chiare
    if (d < 0.35 && h < 20) return c(T.spiaggia);
    const k = c(T.macchia).lerp(c(T.giunglaScura), THREE.MathUtils.smoothstep(h, 120, 500));
    k.lerp(c(T.roccia), THREE.MathUtils.smoothstep(h, 700, 1100));
    return k.lerp(c(T.cima), THREE.MathUtils.smoothstep(h, 1250, 1600));
  };
}
function coloreFondale(p) {
  const a = new THREE.Color('#E6DABA'), b = new THREE.Color('#A8CDBF'), cc = new THREE.Color('#3D7B7C'), d = new THREE.Color('#244F55');
  if (p < 40) return a.lerp(b, p / 40);
  if (p < 600) return b.lerp(cc, (p - 40) / 560);
  return cc.lerp(d, Math.min(1, (p - 600) / 2000));
}

/** Giungla di tutto il diorama di SOMO: chiome a grappolo (fuori dalla maquette, che ha i suoi alberi). */
function giungla(d) {
  const rnd = mulberry(5), m4 = new THREE.Matrix4(), col = new THREE.Color();
  const toni = ['#71885E', '#7F9669', '#667E55', '#8A9F72'];
  const [sx, sz] = d.locale(POSIZIONE_SOMO.lon, POSIZIONE_SOMO.lat);
  const nord = THREE.MathUtils.degToRad(FORME.nord_gradi_dalla_verticale);
  const dentroSito = (x, z) => {                                // ellisse della maquette (lotti + fascia di giungla)
    const dx = (x - sx) * 100, dz = (z - sz) * 100;
    const lx = dx * Math.cos(nord) + dz * Math.sin(nord), lz = -dx * Math.sin(nord) + dz * Math.cos(nord);
    return (lx / 560) ** 2 + (lz / 330) ** 2 < 1;
  };
  const punti = [];
  const passo = 0.22;
  for (let z = -d.D / 2 + 0.2; z < d.D / 2 - 0.2; z += passo) {
    for (let x = -d.W / 2 + 0.2; x < d.W / 2 - 0.2; x += passo) {
      const px = x + (rnd() - 0.5) * passo, pz = z + (rnd() - 0.5) * passo;
      const u = px / d.W + 0.5, v = pz / d.D + 0.5;
      const s = d._campiona(u, v);
      if (s.terra < 0.99 || s.dKm < 0.09 || dentroSito(px, pz)) continue;
      if (rnd() < 0.12) continue;                               // qualche radura
      punti.push([px, s.y, pz, 0.1 + rnd() * 0.07]);
    }
  }
  const inst = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: false }), punti.length);
  punti.forEach(([x, y, z, r], i) => {
    m4.makeScale(r, r * 0.85, r).setPosition(x, y + r * 0.7, z);
    inst.setMatrixAt(i, m4);
    inst.setColorAt(i, col.set(toni[i % toni.length]));
  });
  inst.castShadow = inst.receiveShadow = true;
  return inst;
}

function mulberry(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ───────────────────────────── didascalie

function sostituisci(s = '') {
  const c = conteggi();
  return s.replace('{disponibili}', c.disponibili).replace('{riservati}', c.riservati)
    .replace('{venduti}', c.venduti).replace('{data}', dataDisponibilita(document.documentElement.lang));
}
const r = (n) => ` data-r="${n || 0}"`;

function didascalia(p) {
  const regia = PASSI_TAPPE[p.id] || {};
  const el = document.createElement('section');
  el.className = `didascalia ${regia.testo || 'sinistra'}`;
  const c = conteggi();
  const parti = [];
  if (p.logo) parti.push(`<img class="logo"${r(0)} src="${risorsa('img/somo-logo-inchiostro.svg')}" alt="SOMO">`);
  if (p.sotto) parti.push(`<p class="sotto"${r(0)}>${fmt(p.sotto)}</p>`);
  if (p.sopra) parti.push(`<p class="sopra"${r(0)}>${fmt(sostituisci(p.sopra))}</p>`);
  if (p.frase) parti.push(`<h1 class="frase"${r(0)}>${fmt(p.frase)}</h1>`);
  if (p.titolo) parti.push(`<h1${r(0)}>${fmt(p.titolo)}</h1>`);
  if (p.numero) parti.push(`<p class="numero"${r(0)}>${fmt(sostituisci(p.numero))}</p>`);
  if (p.testo) parti.push(`<p class="testo"${r(p.frase ? p.r : 0)}>${fmt(sostituisci(p.testo))}</p>`);
  if (p.tappe) parti.push(`<ol class="tappe"${r(p.r)}>${p.tappe.map((t) => `<li><span>${t.numero}</span>${fmt(t.titolo)}</li>`).join('')}</ol>`);
  if (p.legenda) {
    const voce = (stato, n, nome) => `<li><i style="background:${COLORI_MAQUETTE[stato]}"></i>${n} ${nome}</li>`;
    parti.push(`<ul class="legenda"${r(0)}>${voce('disponibile', c.disponibili, ETICHETTE.disponibili)}${voce('riservato', c.riservati, ETICHETTE.riservati)}${voce('venduto', c.venduti, ETICHETTE.venduti)}</ul>`);
  }
  if (p.dopo) parti.push(`<p class="dopo"${r(p.r)}>${fmt(p.dopo)}</p>`);
  if (p.aggiornamento) parti.push(`<p class="nota"${r(0)}>${fmt(sostituisci(p.aggiornamento))}</p>`);
  if (p.fonte) parti.push(`<p class="nota"${r(p.r)}>${fmt(p.fonte)}</p>`);
  el.innerHTML = `<div class="blocco">${parti.join('')}</div>`;
  el.style.visibility = 'hidden';
  el.querySelectorAll('[data-r]').forEach((n) => { n.style.opacity = 0; n._vis = false; });
  return el;
}

const passi = [];
const schede = [];
TAPPE.passi.forEach((p, k) => {
  const el = didascalia(p);
  livello.appendChild(el);
  schede.push(el);
  for (let rr = 0; rr <= (p.r || 0); rr++) passi.push({ k, r: rr });
});

function mostraElementi(el, rr, ritardo, istantaneo) {
  let k = 0;
  el.querySelectorAll('[data-r]').forEach((n) => {
    const vis = Number(n.dataset.r) <= rr;
    if (vis === n._vis) return;
    n._vis = vis;
    gsap.killTweensOf(n);
    if (istantaneo) gsap.set(n, { opacity: vis ? 1 : 0, y: 0 });
    else if (vis) gsap.fromTo(n, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.6, delay: ritardo + 0.1 * k++, ease: EASE });
    else gsap.to(n, { opacity: 0, duration: 0.3, ease: EASE });
  });
}

// ───────────────────────────── segnaposti sui diorami (Mérida, Cancún, Dzilam…)

const segnaposti = Object.entries(LUOGHI).map(([id, l]) => {
  const el = document.createElement('div');
  el.className = `marcatore${l.accento ? ' accento' : ''}`;
  el.innerHTML = `<i></i><span>${l.testo}</span>`;
  el.style.opacity = 0;
  $('#etichette').appendChild(el);
  return { id, l, el, vis: 0, p: new THREE.Vector3() };
});
let luoghiAttivi = [];
function mostraLuoghi(ids, dioramaNome, istantaneo, ritardo = 1.2) {
  luoghiAttivi = ids || [];
  for (const s of segnaposti) {
    const on = luoghiAttivi.includes(s.id);
    if (on) diorami[dioramaNome].punto(s.l.lon, s.l.lat, 0.05, s.p);
    gsap.to(s, { vis: on ? 1 : 0, duration: istantaneo ? 0 : 0.6, delay: on && !istantaneo ? ritardo : 0, ease: EASE, onUpdate: () => { sporco = true; } });
  }
}
function aggiornaSegnaposti() {
  const v = new THREE.Vector3();
  for (const s of segnaposti) {
    s.el.style.opacity = s.vis;
    if (s.vis < 0.001) continue;
    v.copy(s.p).project(camera);
    const x = (v.x * 0.5 + 0.5) * LARGHEZZA, y = (-v.y * 0.5 + 0.5) * ALTEZZA;
    s.el.style.transform = `translate(${x}px, ${y}px)`;
  }
}

// ───────────────────────────── camera e voli

const cam = { p: new THREE.Vector3(), a: new THREE.Vector3(), sx: 0 };
let volo = null, passoAttuale = -1, schedaAttuale = null, centroLotto = new THREE.Vector3();

function posaDi(regia) {
  const c = regia.camera;
  const base = c.diorama === 'lotto' ? centroLotto : new THREE.Vector3(...DIORAMI[c.diorama].posizione);
  return {
    p: base.clone().add(new THREE.Vector3(...c.da)), a: base.clone().add(new THREE.Vector3(...c.a)), sx: c.sx || 0,
    diorama: c.diorama === 'lotto' ? 'somo' : c.diorama, ombra: c.ombra || 30, centro: base.clone(),
  };
}

function applicaCamera() {
  camera.position.copy(cam.p);
  camera.lookAt(cam.a);
  camera.setViewOffset(LARGHEZZA, ALTEZZA, -cam.sx * LARGHEZZA, 0, LARGHEZZA, ALTEZZA);
  const d = cam.p.distanceTo(cam.a);
  camera.near = Math.max(0.02, d * 0.02);
  camera.far = 9000;
  camera.updateProjectionMatrix();
}

/** Volo tra due tappe: si stacca e sale, attraversa il cielo sopra le nuvole, scende sulla tappa. */
function rotta(da, arrivo) {
  const su = new THREE.Vector3(0, 1, 0);
  const lontano = da.p.distanceTo(arrivo.p);
  const via = da.p.clone().sub(da.a).setY(0).normalize();
  const arr = arrivo.p.clone().sub(arrivo.a).setY(0).normalize();
  const p1 = da.p.clone().addScaledVector(via, 18).addScaledVector(su, 14);
  const p3 = arrivo.p.clone().addScaledVector(arr, 40).addScaledVector(su, 18);
  const meta = p1.clone().lerp(p3, 0.5);
  meta.y = Math.max(p1.y, p3.y) + 10 + lontano * 0.02;
  return new THREE.CatmullRomCurve3([da.p.clone(), p1, meta, p3, arrivo.p.clone()], false, 'centripetal');
}

let dioramaAttuale = null;
function vola(arrivo, istantaneo) {
  if (volo) volo.kill();
  const da = { p: cam.p.clone(), a: cam.a.clone(), sx: cam.sx };
  const cambia = dioramaAttuale && arrivo.diorama !== dioramaAttuale;
  dioramaAttuale = arrivo.diorama;
  if (istantaneo) {
    cam.p.copy(arrivo.p); cam.a.copy(arrivo.a); cam.sx = arrivo.sx;
    ombraSu(arrivo.centro, arrivo.ombra);
    sporco = true;
    return 0;
  }
  const lontano = da.p.distanceTo(arrivo.p);
  const percorso = (cambia || lontano > 60) ? rotta(da, arrivo) : null;
  const durata = percorso ? THREE.MathUtils.clamp(2.6 + lontano / 450, 2.8, 4.2) : 2;
  const f = { v: 0 };
  let ombraFatta = false;
  volo = gsap.to(f, {
    v: 1, duration: durata, ease: EASE,
    onUpdate: () => {
      const t = f.v;
      if (percorso) {
        cam.p.copy(percorso.getPointAt(t));
        // durante il volo lo sguardo va avanti lungo la rotta, alle estremità sulle due tappe
        const avanti = percorso.getPointAt(Math.min(1, t + 0.12));
        const w = THREE.MathUtils.smoothstep(t, 0, 0.3) * (1 - THREE.MathUtils.smoothstep(t, 0.7, 1));
        cam.a.copy(da.a).lerp(arrivo.a, THREE.MathUtils.smoothstep(t, 0.2, 0.85)).lerp(avanti.setY(avanti.y - 6), w * 0.85);
      } else {
        cam.p.lerpVectors(da.p, arrivo.p, t);
        cam.a.lerpVectors(da.a, arrivo.a, t);
      }
      cam.sx = THREE.MathUtils.lerp(da.sx, arrivo.sx, t);
      if (!ombraFatta && t > 0.5) { ombraSu(arrivo.centro, arrivo.ombra); ombraFatta = true; }
      sporco = true;
    },
    onComplete: () => { ombraSu(arrivo.centro, arrivo.ombra); volo = null; sporco = true; },
  });
  return durata;
}

// ───────────────────────────── passi

let orologioManuale = null;
const ora = () => (orologioManuale !== null ? orologioManuale : gsap.ticker.time);
let vivoFino = 0;
const tieniVivo = (s) => { vivoFino = Math.max(vivoFino, ora() + s); };

function vai(i, { istantaneo = false } = {}) {
  i = Math.max(0, Math.min(passi.length - 1, i));
  if (i === passoAttuale) return;
  if (esplora.attiva) esciEsplora(true);
  const da = passi[passoAttuale], a = passi[i];
  passoAttuale = i;
  const p = TAPPE.passi[a.k], regia = PASSI_TAPPE[p.id] || {};
  const nuovo = !da || da.k !== a.k;
  if (nuovo) {
    const arrivo = posaDi(regia);
    const durata = vola(arrivo, istantaneo);
    tieniVivo(durata + 1);
    const sc = regia.scena || {};
    maquette.imposta({ ...sc, evidenzia: sc.evidenziaLotti }, 1.2, istantaneo);
    tieniVivo(3);
    mostraLuoghi(regia.luoghi, arrivo.diorama, istantaneo, durata);

    let ritardoTesto = istantaneo ? 0 : Math.max(0.3, durata - 0.9);
    const rd = regia.render;
    if (rd) {
      const mostra = () => { render3d.mostra(rd.nome, { istantaneo, entra: rd.entra, esce: rd.esce, durata: 2.2, scuro: rd.nome ? 0.12 : 0 }); sporco = true; };
      if (rd.ritardo && !istantaneo) gsap.delayedCall(rd.ritardo, mostra); else mostra();
      tieniVivo(3 + (rd.ritardo || 0));
      if (rd.nome && !istantaneo) ritardoTesto = (rd.ritardo || 0) + 1.2;
    }
    const conRender = rd ? !!rd.nome : !!render3d.attuale;
    gsap.to(etichettaRender, { autoAlpha: conRender ? 1 : 0, duration: istantaneo ? 0 : 0.8, delay: conRender && !istantaneo ? ritardoTesto : 0, ease: EASE });

    const el = schede[a.k];
    if (schedaAttuale && schedaAttuale !== el) {
      const vecchia = schedaAttuale;
      vecchia.querySelectorAll('[data-r]').forEach((n) => { n._vis = false; gsap.killTweensOf(n); gsap.to(n, { opacity: 0, duration: istantaneo ? 0 : 0.4, ease: EASE }); });
      gsap.delayedCall(istantaneo ? 0 : 0.45, () => { if (schedaAttuale !== vecchia) vecchia.style.visibility = 'hidden'; });
    }
    schedaAttuale = el;
    el.style.visibility = 'visible';
    mostraElementi(el, a.r, ritardoTesto, istantaneo);
  } else {
    mostraElementi(schede[a.k], a.r, 0, istantaneo);
  }
  hud.textContent = `${a.k + 1}/${TAPPE.passi.length} · ${p.id}${a.r ? ` (${a.r + 1})` : ''}`;
  document.body.dataset.passo = p.id;
}

// ───────────────────────────── esplorazione (E): giri e avvicini il plastico con il mouse

const esplora = { attiva: false, controlli: null, salvata: null };
function entraEsplora() {
  if (esplora.attiva || volo || render3d.attuale) return;
  esplora.attiva = true;
  esplora.salvata = { p: cam.p.clone(), a: cam.a.clone(), sx: cam.sx };
  gsap.to(cam, { sx: 0, duration: 0.8, ease: EASE, onUpdate: () => { sporco = true; } });
  const c = new OrbitControls(camera, palco);
  c.target.copy(cam.a);
  c.enableDamping = true; c.dampingFactor = 0.08; c.rotateSpeed = 0.45; c.zoomSpeed = 0.6; c.panSpeed = 0.6;
  const d = cam.p.distanceTo(cam.a);
  c.minDistance = d * 0.15; c.maxDistance = d * 1.8;
  c.maxPolarAngle = THREE.MathUtils.degToRad(84);
  c.addEventListener('change', () => { cam.p.copy(camera.position); cam.a.copy(c.target); sporco = true; });
  esplora.controlli = c;
  palco.classList.add('esplora');
  gsap.to([livello, '#etichette'], { autoAlpha: 0, duration: 0.6, ease: EASE });
}
function esciEsplora(istantaneo = false) {
  if (!esplora.attiva) return;
  esplora.attiva = false;
  esplora.controlli.dispose();
  esplora.controlli = null;
  palco.classList.remove('esplora');
  gsap.to([livello, '#etichette'], { autoAlpha: 1, duration: istantaneo ? 0 : 0.6, ease: EASE });
  const s = esplora.salvata, da = { p: cam.p.clone(), a: cam.a.clone(), sx: cam.sx };
  if (istantaneo) { cam.p.copy(s.p); cam.a.copy(s.a); cam.sx = s.sx; sporco = true; return; }
  const f = { v: 0 };
  gsap.to(f, {
    v: 1, duration: 1.8, ease: EASE,
    onUpdate: () => { cam.p.lerpVectors(da.p, s.p, f.v); cam.a.lerpVectors(da.a, s.a, f.v); cam.sx = THREE.MathUtils.lerp(da.sx, s.sx, f.v); sporco = true; },
  });
  tieniVivo(2);
}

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

// ───────────────────────────── disegno

function disegna() {
  if (esplora.controlli) esplora.controlli.update();
  applicaCamera();
  aggiornaSegnaposti();
  renderer.clear();
  if (!render3d.coprente()) renderer.render(scena, camera);
  render3d.disegna(renderer);
  sporco = false;
}
function ciclo() {
  if (sporco || ora() < vivoFino || esplora.attiva) disegna();
}

// ───────────────────────────── caricamento

const RENDER = [...new Set(Object.values(PASSI_TAPPE).map((x) => x.render?.nome).filter(Boolean))];

async function carica() {
  const barra = $('#caricamento-barra i');
  let fatti = 0;
  const totali = 6 + 2 + RENDER.length * 2 + 2;
  const avanza = () => { fatti++; barra.style.transform = `scaleX(${Math.min(1, fatti / totali)})`; };
  const immagine = (src) => new Promise((ok, ko) => {
    const im = new Image();
    im.onload = () => { avanza(); ok(im); };
    im.onerror = () => ko(new Error(`Immagine mancante: ${src}`));
    im.src = risorsa(src);
  });
  const loader = new THREE.TextureLoader();
  const caricaTexture = (url) => new Promise((ok, ko) => loader.load(risorsa(url), (t) => { avanza(); ok(t); }, undefined, ko));
  const pFont = Promise.all([
    document.fonts.load('400 72px "Cormorant Garamond"'), document.fonts.load('500 72px "Cormorant Garamond"'),
    document.fonts.load('italic 400 72px "Cormorant Garamond"'), document.fonts.load('400 32px Inter'), document.fonts.load('500 32px Inter'),
  ]).then(avanza);

  const livelli = [...new Set(Object.values(DIORAMI).map((d) => d.livello))];
  const immagini = {};
  await Promise.all([
    ...livelli.flatMap((l) => [
      immagine(MAPPE.texture[l].rilievo.file).then((im) => { immagini[`${l}-dem`] = im; }),
      immagine(MAPPE.texture[l].file).then((im) => { immagini[`${l}-costa`] = im; }),
    ]),
    render3d.carica(RENDER, caricaTexture),
    maquette.carica((src) => immagine(src), POSIZIONE_SOMO),
    pFont,
  ]);
  await new Promise((ok) => setTimeout(ok, 0));

  for (const [nome, o] of Object.entries(DIORAMI)) {
    const T = MAPPE.texture[o.livello];
    const d = new Diorama({
      ...o, livello: { riquadro: T.riquadro, altezza_max: T.rilievo.altezza_max, profondita_max: T.rilievo.profondita_max },
      larghezzaMappa: T.larghezza,
      dem: campionatore(immagini[`${o.livello}-dem`]), costa: campionatore(immagini[`${o.livello}-costa`]),
      colori: { terra: coloreTerra(nome), fondale: coloreFondale },
    });
    d.gruppo.position.set(...o.posizione);
    scena.add(d.gruppo);
    diorami[nome] = d;
    avanza();
  }

  // La maquette sul diorama di SOMO (1 unità = 100 m) e la giungla attorno.
  const dS = diorami.somo;
  const [mx, mz] = dS.locale(POSIZIONE_SOMO.lon, POSIZIONE_SOMO.lat);
  maquette.gruppo.position.set(mx, 0.045, mz);
  maquette.gruppo.scale.setScalar(0.01);
  maquette.gruppo.visible = true;
  maquette.ombraMat.visible = false;
  dS.gruppo.add(maquette.gruppo);
  dS.gruppo.add(giungla(dS));

  // Centro del lotto di riferimento (per il passo del prezzo).
  const l111 = maquette.lotti.find((m) => m.userData.lotto.n === 111);
  scena.updateMatrixWorld(true);
  if (l111) {
    const [x, z] = l111.userData.centro;
    maquette.mondo(x, z, 2.6, centroLotto);
  }

  // Nuvole: un mare sotto i diorami, banchi sparsi alla loro quota e lungo le rotte.
  const gruppi = [{ centro: [150, -24, -150], raggio: 1300, quante: 1100, scala: [9, 20], spessore: 8, schiacciata: 0.5 }];
  for (const o of Object.values(DIORAMI)) {
    const [x, y, z] = o.posizione;
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + 0.4, rr = 40 + (k % 3) * 12;
      gruppi.push({ centro: [x + Math.cos(a) * rr, y - 7 + (k % 3) * 1.5, z + Math.sin(a) * rr], raggio: 8, quante: 2, scala: [2.5, 5] });
    }
  }
  // Lungo le rotte vere dei voli: banchi ai lati (scorrono vicini, non coprono la vista).
  const curve = [];
  for (let k = 1; k < TAPPE.passi.length; k++) {
    const A = posaDi(PASSI_TAPPE[TAPPE.passi[k - 1].id]), Bp = posaDi(PASSI_TAPPE[TAPPE.passi[k].id]);
    if (A.diorama !== Bp.diorama || A.p.distanceTo(Bp.p) > 60) curve.push(rotta(A, Bp));
  }
  const campioni = curve.flatMap((c) => c.getSpacedPoints(80));
  const rndN = mulberry(9);
  for (const c of curve) {
    for (let k = 1; k < 10; k++) {
      const P = c.getPointAt(k / 10), T = c.getTangentAt(k / 10).setY(0).normalize();
      const lato = new THREE.Vector3(-T.z, 0, T.x).multiplyScalar((k % 2 ? 1 : -1) * (14 + rndN() * 16));
      gruppi.push({ centro: [P.x + lato.x, P.y + (rndN() - 0.6) * 10, P.z + lato.z], raggio: 6, quante: 2, scala: [3, 7] });
    }
  }
  const nuvole = creaNuvole(gruppi, 3, (x, y, z, r) => campioni.some((q) => q.distanceToSquared(new THREE.Vector3(x, y, z)) < (r + 5) ** 2));
  scena.add(nuvole);
  // Il fondo del mare di nuvole: uno strato continuo sotto i grappoli (niente vuoto tra una nuvola e l'altra).
  const strato = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000), new THREE.MeshStandardMaterial({ color: '#EFE6D8', roughness: 1 }));
  strato.rotation.x = -Math.PI / 2;
  strato.position.y = -27;
  scena.add(strato);

  adatta();
  vai(0, { istantaneo: true });
  disegna();
  renderer.compile(scena, camera);
  disegna();
  gsap.ticker.add(ciclo);
  gsap.to('#caricamento', { autoAlpha: 0, duration: 1, ease: EASE, delay: 0.2 });
}

// ───────────────────────────── interfaccia per gli export (scripts/)

window.__somo = {
  pronto: carica().catch((e) => { console.error(e); $('#caricamento-testo').textContent = `Errore: ${e.message}`; throw e; }),
  passi: () => passi.map((p) => ({ c: p.k, s: 0, r: p.r, id: TAPPE.passi[p.k].id, capitolo: 'tappe' })),
  vai: (i, istantaneo = false) => { vai(i, { istantaneo }); },
  tempoManuale: () => {
    if (orologioManuale !== null) return;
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
  camera: () => ({ p: cam.p.toArray(), a: cam.a.toArray(), sx: cam.sx }),
  prova: (p, a, sx = 0) => { cam.p.set(...p); cam.a.set(...a); cam.sx = sx; disegna(); },
  lotto: () => centroLotto.toArray(),
  debug: () => ({ lotto: centroLotto.toArray(), n: maquette.lotti.length, primi: maquette.lotti.slice(0, 3).map((m) => m.userData.lotto.n) }),
};
