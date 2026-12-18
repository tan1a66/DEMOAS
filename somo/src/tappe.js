// Il viaggio fotorealistico: terreno vero (rilievo e immagini satellitari Sentinel-2) sotto un mare di nuvole
// volumetriche al tramonto. La camera vola da una tappa all'altra attraverso le nuvole: SOMO, l'Italia, la rotta
// diretta fino a Cancún, lo Yucatán, di nuovo SOMO con le cabañas, i lotti, il Club de Playa e il lotto di riferimento.
// Testi: content/it.js (TAPPE). Regia: src/regia-foto.js. Tasti: → ← spazio, F schermo intero, H aiuto, E esplora.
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
import { Nuvole } from './foto/nuvole.js';
import { Composizione, creaCieloGradiente, ambienteGradiente, direzioneSole } from './foto/cielo.js';
import { Terreno } from './foto/terreno.js';
import { SitoFoto, COLORI_LOTTI } from './foto/sito-foto.js';
import { Render3D } from './render3d.js';
import { SOLE, LUCE, NUVOLE, TAPPE_FOTO, ROTTE, CLUB, PASSI_FOTO } from './regia-foto.js';
import { LUOGHI, POSIZIONE_SOMO } from './regia.js';
import { conteggi, dataDisponibilita } from './sito.js';
import { fmt } from './schermate.js';
import MAPPE from './data/mappe.json';
import SAT from './data/satellite.json';

const LARGHEZZA = 1920, ALTEZZA = 1080, EASE = 'power3.inOut';
const moduli = import.meta.glob('../content/*.js', { eager: true });
const lingua = new URLSearchParams(location.search).get('lingua') || 'it';
const modulo = moduli[`../content/${lingua}.js`] || moduli['../content/it.js'];
const TAPPE = modulo.TAPPE, ETICHETTE = modulo.ETICHETTE;
const REGISTRA = new URLSearchParams(location.search).has('registra');

const $ = (s) => document.querySelector(s);
const palco = $('#palco'), livello = $('#didascalie'), etichettaRender = $('#etichetta-render'), hud = $('#hud');
const credito = $('#credito'), schedaLotto = $('#scheda-lotto');
document.title = TAPPE.titolo;
document.documentElement.lang = modulo.default?.lingua || 'it';
etichettaRender.textContent = TAPPE.render;
credito.textContent = TAPPE.credito;
$('#marchio').src = risorsa('img/somo-logo-sabbia.svg');
document.documentElement.style.setProperty('--legno-img', `url("${new URL(risorsa('img/legno.jpg'), location.href).href}")`);
if (REGISTRA) document.body.classList.add('registrazione');

// ───────────────────────────── scena, luce, cielo

const renderer = new THREE.WebGLRenderer({ canvas: $('#scena'), antialias: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = LUCE.esposizione;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.autoClear = false;

const scena = new THREE.Scene();
scena.fog = new THREE.FogExp2(new THREE.Color(LUCE.nebbia.colore), LUCE.nebbia.densita);
const camera = new THREE.PerspectiveCamera(34, LARGHEZZA / ALTEZZA, 0.05, 9000);
const DIR_SOLE = direzioneSole(SOLE.azimut, SOLE.elevazione);
const cielo = creaCieloGradiente(DIR_SOLE, { zenit: LUCE.cielo.zenit, orizzonte: LUCE.nebbia.colore, opposto: '#C4B2B4', colSole: LUCE.cielo.sole });
scena.add(cielo);
const sole = new THREE.DirectionalLight(LUCE.sole, LUCE.intensitaSole);
sole.castShadow = true;
sole.shadow.mapSize.set(4096, 4096);
sole.shadow.bias = -0.0002;
sole.shadow.normalBias = 0.0015;
scena.add(sole, sole.target);

const nuvole = new Nuvole();
const UN = nuvole.uniformi;
UN.uBase.value = NUVOLE.base; UN.uCima.value = NUVOLE.cima; UN.uCopertura.value = NUVOLE.copertura; UN.uScala.value = NUVOLE.scala;
UN.uSigma.value = NUVOLE.sigma;
UN.uSole.value.copy(DIR_SOLE);
UN.uColSole.value.set(LUCE.nuvole.sole); UN.uColCielo.value.set(LUCE.nuvole.cielo);
UN.uColBase.value.set(LUCE.nuvole.base); UN.uColNebbia.value.set(LUCE.nebbia.colore);
const composizione = new Composizione();
const render3d = new Render3D();

// ───────────────────────────── palco 1920×1080 e qualità adattiva

let sporco = true, rapportoMax = 1.25, conNuvole = true;
function adatta() {
  const scala = Math.min(innerWidth / LARGHEZZA, innerHeight / ALTEZZA);
  palco.style.transform = `translate(${(innerWidth - LARGHEZZA * scala) / 2}px, ${(innerHeight - ALTEZZA * scala) / 2}px) scale(${scala})`;
  renderer.setPixelRatio(Math.min(rapportoMax, (window.devicePixelRatio || 1) * scala));
  renderer.setSize(LARGHEZZA, ALTEZZA, false);
  const v = renderer.getDrawingBufferSize(new THREE.Vector2());
  composizione.dimensiona(v.x, v.y);
  nuvole.dimensiona(v.x, v.y);
  sporco = true;
}
addEventListener('resize', adatta);

// Se il Mac fatica (più di ~24 ms per fotogramma in movimento), si abbassa prima la risoluzione delle nuvole,
// poi quella della scena. Non si torna indietro durante la presentazione: niente sbalzi.
const qualita = { tempi: [], livello: 0 };
function misura(dt) {
  if (REGISTRA || qualita.livello >= 3 || dt > 200) return;
  qualita.tempi.push(dt);
  if (qualita.tempi.length < 40) return;
  const media = qualita.tempi.reduce((a, b) => a + b, 0) / qualita.tempi.length;
  qualita.tempi.length = 0;
  if (media < 24) return;
  qualita.livello++;
  if (qualita.livello === 1) nuvole.risoluzione = 0.4;
  if (qualita.livello === 2) { nuvole.risoluzione = 0.33; rapportoMax = 1.0; }
  if (qualita.livello === 3) { nuvole.risoluzione = 0.28; rapportoMax = 0.85; }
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

function didascalia(p) {
  const regia = PASSI_FOTO[p.id] || {};
  const tipo = regia.testo || 'targa';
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
  el.innerHTML = `<div class="blocco${legno ? ' targa' : ''}">${parti.join('')}</div>`;
  el.style.visibility = 'hidden';
  el.querySelectorAll('[data-r]').forEach((n) => { n.style.opacity = 0; n._vis = false; });
  const t = el.querySelector('.targa');
  if (t) { t.style.opacity = 0; t._vis = false; }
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

function mostraScheda(el, rr, ritardo, istantaneo) {
  const targa = el.querySelector('.targa');
  if (targa && !targa._vis) {
    targa._vis = true;
    gsap.killTweensOf(targa);
    if (istantaneo) gsap.set(targa, { opacity: 1, x: 0 });
    else gsap.fromTo(targa, { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.9, delay: ritardo, ease: EASE });
  }
  let k = 0;
  el.querySelectorAll('[data-r]').forEach((n) => {
    const vis = Number(n.dataset.r) <= rr;
    if (vis === n._vis) return;
    n._vis = vis;
    gsap.killTweensOf(n);
    if (istantaneo) gsap.set(n, { opacity: vis ? 1 : 0, y: 0 });
    else if (vis) gsap.fromTo(n, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.7, delay: ritardo + (targa ? 0.25 : 0) + 0.1 * k++, ease: EASE });
    else gsap.to(n, { opacity: 0, duration: 0.3, ease: EASE });
  });
}
function nascondiScheda(el, istantaneo) {
  const targa = el.querySelector('.targa');
  if (targa) { targa._vis = false; gsap.killTweensOf(targa); gsap.to(targa, { opacity: 0, x: -24, duration: istantaneo ? 0 : 0.45, ease: EASE }); }
  el.querySelectorAll('[data-r]').forEach((n) => { n._vis = false; gsap.killTweensOf(n); gsap.to(n, { opacity: 0, duration: istantaneo ? 0 : 0.4, ease: EASE }); });
}

// ───────────────────────────── le tappe

const terreni = {};
const sito = new SitoFoto();
const rif = {};                                  // punti di riferimento della camera (mondo)
let drappo = null;                               // il render del Club de Playa appoggiato sulla costa
const rotte = [];

function creaOceano() {
  // il mare aperto sotto il mare di nuvole, ovunque non ci sia una tappa
  const U = {
    uTempo: UN.uTempo, uRumore: UN.uRumore, uSoleDir: { value: DIR_SOLE },
    uZenit: { value: new THREE.Color(LUCE.cielo.zenit) }, uOrizzonte: { value: new THREE.Color(LUCE.nebbia.colore) },
    uColSoleA: { value: new THREE.Color(LUCE.cielo.sole) }, uFondo: { value: new THREE.Color('#0b2f4c').multiplyScalar(0.8) },
    fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 },
  };
  const m = new THREE.ShaderMaterial({
    uniforms: U, fog: true,
    vertexShader: /* glsl */ `varying vec3 vM; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vM = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `precision highp sampler3D;
      uniform sampler3D uRumore; uniform float uTempo, fogDensity;
      uniform vec3 uSoleDir, uZenit, uOrizzonte, uColSoleA, uFondo, fogColor;
      varying vec3 vM;
      void main() {
        vec3 V = normalize(cameraPosition - vM);
        float dist = length(cameraPosition - vM);
        vec3 o = texture(uRumore, vec3(vM.xz * 0.05, uTempo * 0.02)).rgb - 0.5;
        float k = 0.06 / (1.0 + dist * 0.004);
        vec3 N = normalize(vec3(o.x * k, 1.0, o.y * k));
        float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
        vec3 R = reflect(-V, N);
        vec3 c = mix(uFondo, mix(uOrizzonte, uZenit, smoothstep(0.0, 0.5, R.y)), fres);
        float sp = max(dot(R, uSoleDir), 0.0);
        c += uColSoleA * (pow(sp, 600.0) * 12.0 + pow(sp, 40.0) * 0.5);
        float f = 1.0 - exp(-fogDensity * fogDensity * dist * dist);
        gl_FragColor = vec4(mix(c, fogColor, f), 1.0);
      }`,
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(24000, 24000), m);
  o.rotation.x = -Math.PI / 2;
  o.position.y = -0.06;
  return o;
}

/** Dove finisce la terra a una longitudine della tappa di SOMO, cercando verso nord. */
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

function creaRotta(A, B, lato) {
  const su = new THREE.Vector3(0, 1, 0);
  const verso = B.clone().sub(A).setY(0);
  const L = verso.length();
  verso.normalize();
  const fianco = new THREE.Vector3(-verso.z, 0, verso.x).multiplyScalar(lato);
  const punti = [
    A.clone(),
    A.clone().addScaledVector(verso, L * 0.03).addScaledVector(su, 16),
    A.clone().addScaledVector(verso, L * 0.25).addScaledVector(su, 44).addScaledVector(fianco, L * 0.05),
    A.clone().addScaledVector(verso, L * 0.55).addScaledVector(su, 52).addScaledVector(fianco, L * 0.06),
    B.clone().addScaledVector(verso, -L * 0.18).addScaledVector(su, 34).addScaledVector(fianco, L * 0.03),
    B.clone().addScaledVector(verso, -L * 0.02).addScaledVector(su, 8),
    B.clone(),
  ];
  const curva = new THREE.CatmullRomCurve3(punti, false, 'centripetal');
  const U = { uProg: { value: 0 }, uAlfa: { value: 0 } };
  const m = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uProg, uAlfa; varying vec2 vUv;
      void main() {
        if (vUv.x > uProg || uAlfa < 0.002) discard;
        float testa = smoothstep(uProg - 0.025, uProg, vUv.x);
        vec3 c = vec3(1.0, 0.6, 0.28) * (0.55 + testa * 2.2);
        gl_FragColor = vec4(c * uAlfa, 1.0);
      }`,
  });
  const tubo = new THREE.Mesh(new THREE.TubeGeometry(curva, 400, 0.2, 8, false), m);
  tubo.frustumCulled = false;
  tubo.renderOrder = 6;
  scena.add(tubo);
  return { curva, U, tubo };
}

// ───────────────────────────── segnaposti (Roma, Milano, Cancún, Mérida, Dzilam…)

const TAPPA_DI = { roma: 'italia', milano: 'italia', italia: 'italia' };
const segnaposti = Object.entries(LUOGHI).map(([id, l]) => {
  const el = document.createElement('div');
  el.className = `marcatore${l.accento ? ' accento' : ''}${l.mare ? ' mare' : ''}`;
  el.innerHTML = `<i></i><span>${l.testo}</span>`;
  el.style.opacity = 0;
  $('#etichette').appendChild(el);
  return { id, l, el, vis: 0, p: new THREE.Vector3() };
});
function mostraLuoghi(ids, istantaneo, ritardo = 1.2) {
  const attivi = ids || [];
  for (const s of segnaposti) {
    const on = attivi.includes(s.id);
    if (on) terreni[TAPPA_DI[s.id] || 'yucatan'].punto(s.l.lon, s.l.lat, s.l.mare ? 0 : 0.05, s.p);
    gsap.to(s, { vis: on ? 1 : 0, duration: istantaneo ? 0 : 0.6, delay: on && !istantaneo ? ritardo : 0, ease: EASE, overwrite: 'auto' });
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
let volo = null, passoAttuale = -1, schedaAttuale = null, tappaAttuale = null, renderInAttesa = null;
const TAPPA_DEL_RIF = { somo: 'somo', lotto: 'somo', cabana: 'somo', club: 'somo', italia: 'italia', yucatan: 'yucatan' };

function posaDi(regia) {
  const c = regia.camera, base = rif[c.tappa];
  // sul club le coordinate seguono la costa: x lungo la riva verso est, z verso l'entroterra
  const giro = c.tappa === 'club' && drappo ? drappo.userData.angolo : 0;
  const Y = new THREE.Vector3(0, 1, 0);
  return {
    p: base.clone().add(new THREE.Vector3(...c.da).applyAxisAngle(Y, giro)), a: base.clone().add(new THREE.Vector3(...c.a).applyAxisAngle(Y, giro)), sx: c.sx || 0,
    tappa: TAPPA_DEL_RIF[c.tappa],
  };
}

function applicaCamera() {
  camera.position.copy(cam.p);
  camera.lookAt(cam.a);
  camera.setViewOffset(LARGHEZZA, ALTEZZA, -cam.sx * LARGHEZZA, 0, LARGHEZZA, ALTEZZA);
  const d = cam.p.distanceTo(cam.a);
  camera.near = THREE.MathUtils.clamp(d * 0.02, 0.004, 1.5);
  camera.far = 9000;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  cielo.position.copy(cam.p);
}

/** Percorso del volo: tra due tappe si sale sopra le nuvole e si scende nel varco; nella stessa tappa un arco. */
function percorso(da, arrivo, cambia) {
  const lontano = da.p.distanceTo(arrivo.p);
  if (!cambia) {
    if (lontano < 25) return null;
    // un arco: tra due punti bassi si sale abbastanza da vedere il paesaggio, non il terreno sfocato a un palmo
    const m = da.p.clone().lerp(arrivo.p, 0.5);
    const orizz = Math.hypot(arrivo.p.x - da.p.x, arrivo.p.z - da.p.z), dy = Math.abs(arrivo.p.y - da.p.y);
    m.y = Math.max(da.p.y, arrivo.p.y) + Math.max(lontano * 0.06, orizz * 0.24 - dy * 0.5);
    return new THREE.CatmullRomCurve3([da.p.clone(), m, arrivo.p.clone()], false, 'centripetal');
  }
  const quota = NUVOLE.cima + 14;
  const dir = arrivo.p.clone().sub(da.p).setY(0).normalize();
  const p1 = da.p.clone().addScaledVector(dir, Math.min(40, lontano * 0.05)); p1.y = Math.max(da.p.y, quota) + 6;
  const p3 = arrivo.p.clone().addScaledVector(dir, -Math.min(110, lontano * 0.12)); p3.y = Math.max(arrivo.p.y, quota) + 12;
  const meta = p1.clone().lerp(p3, 0.5); meta.y = quota + 10;
  return new THREE.CatmullRomCurve3([da.p.clone(), p1, meta, p3, arrivo.p.clone()], false, 'centripetal');
}

/** Il volo diretto dall'Italia: la camera segue la rotta Roma–Cancún mentre la linea si disegna. */
function percorsoRotta(da, arrivo) {
  const c = rotte[0].curva, su = new THREE.Vector3(0, 1, 0);
  const pts = [da.p.clone()];
  for (const t of [0.12, 0.3, 0.5, 0.68, 0.8]) {
    const q = c.getPointAt(t), T = c.getTangentAt(t).setY(0).normalize();
    pts.push(q.addScaledVector(su, 9).addScaledVector(new THREE.Vector3(-T.z, 0, T.x), 14).addScaledVector(T, -22));
  }
  pts.push(arrivo.p.clone());
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
}

function vola(arrivo, istantaneo, { conRotta = false } = {}) {
  if (volo) volo.kill();
  const da = { p: cam.p.clone(), a: cam.a.clone(), sx: cam.sx };
  const cambia = tappaAttuale && arrivo.tappa !== tappaAttuale;
  tappaAttuale = arrivo.tappa;
  if (istantaneo) {
    cam.p.copy(arrivo.p); cam.a.copy(arrivo.a); cam.sx = arrivo.sx;
    sporco = true;
    return 0;
  }
  const lontano = da.p.distanceTo(arrivo.p);
  const strada = conRotta ? percorsoRotta(da, arrivo) : percorso(da, arrivo, cambia);
  const durata = conRotta ? 6.2 : strada ? THREE.MathUtils.clamp(2.4 + lontano / 520, 2.6, 5.4) : THREE.MathUtils.clamp(1.8 + lontano / 40, 1.8, 2.8);
  const f = { v: 0 };
  if (conRotta) rotte.forEach((x) => { gsap.killTweensOf(x.U.uAlfa); x.U.uProg.value = 0; x.U.uAlfa.value = 1; });
  volo = gsap.to(f, {
    v: 1, duration: durata, ease: EASE,
    onUpdate: () => {
      const t = f.v;
      if (strada) {
        cam.p.copy(strada.getPointAt(t));
        // tra tappe si guarda avanti lungo il volo; nella stessa tappa si guarda subito la meta
        const w = cambia || conRotta ? THREE.MathUtils.smoothstep(t, 0.05, 0.3) * (1 - THREE.MathUtils.smoothstep(t, 0.72, 0.97)) : 0;
        let avanti;
        if (conRotta) {
          const k = Math.min(1, t * 1.08 + 0.04);
          rotte.forEach((x, i) => { x.U.uProg.value = Math.min(1, k * (1 - i * 0.04) + 0.02); });
          avanti = rotte[0].curva.getPointAt(Math.min(1, k + 0.05));
        } else {
          avanti = strada.getPointAt(Math.min(1, t + 0.12));
          avanti.y -= 8;
        }
        const kA = cambia || conRotta ? THREE.MathUtils.smoothstep(t, 0.25, 0.9) : THREE.MathUtils.smoothstep(t, 0.0, 0.55);
        cam.a.copy(da.a).lerp(arrivo.a, kA).lerp(avanti, w * 0.9);
      } else {
        cam.p.lerpVectors(da.p, arrivo.p, t);
        cam.a.lerpVectors(da.a, arrivo.a, t);
      }
      cam.sx = THREE.MathUtils.lerp(da.sx, arrivo.sx, THREE.MathUtils.smoothstep(t, 0.4, 1));
      sporco = true;
    },
    onComplete: () => { volo = null; sporco = true; },
  });
  return durata;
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

function vai(i, { istantaneo = false } = {}) {
  i = Math.max(0, Math.min(passi.length - 1, i));
  if (i === passoAttuale) return;
  if (esplora.attiva) esciEsplora(true);
  const da = passi[passoAttuale], a = passi[i];
  passoAttuale = i;
  const p = TAPPE.passi[a.k], regia = PASSI_FOTO[p.id] || {};
  const nuovo = !da || da.k !== a.k;
  if (nuovo) {
    const avanti = !da || a.k > da.k;
    const conRotta = !!regia.rotte && avanti && tappaAttuale === 'italia' && !istantaneo;
    const arrivo = posaDi(regia);
    const durata = vola(arrivo, istantaneo, { conRotta });
    tieniVivo(durata + 1);
    if (!regia.rotte) rotte.forEach((x) => gsap.to(x.U.uAlfa, { value: 0, duration: istantaneo ? 0 : 1, ease: EASE, overwrite: 'auto' }));
    else if (!conRotta) rotte.forEach((x) => { x.U.uProg.value = 1; gsap.to(x.U.uAlfa, { value: 1, duration: istantaneo ? 0 : 1, ease: EASE, overwrite: 'auto' }); });
    // il render del club sulla costa compare solo quando ci si va (da lontano sembrerebbe una toppa)
    if (drappo) {
      const suClub = regia.camera && regia.camera.tappa === 'club';
      gsap.to(drappo.material.uniforms.uAlfa, { value: suClub ? 1 : 0, duration: istantaneo ? 0 : suClub ? 1.2 : 0.8, ease: EASE, overwrite: 'auto' });
    }
    sito.imposta({ lotti: 0, colori: 0, ...(regia.sito || {}) }, istantaneo);
    mostraLuoghi(regia.luoghi, istantaneo, Math.max(0.3, durata - 0.6));
    gsap.to(credito, { autoAlpha: regia.credito ? 1 : 0, duration: istantaneo ? 0 : 0.8, ease: EASE });

    let ritardoTesto = istantaneo ? 0 : Math.max(0.3, durata - 1.0);
    // il render dipende solo dal passo in cui si arriva (anche tornando indietro o saltando)
    if (renderInAttesa) { renderInAttesa.kill(); renderInAttesa = null; }
    const rd = regia.render || (render3d.attuale ? { nome: null } : null);
    if (rd) {
      const mostra = () => {
        renderInAttesa = null;
        const daPunto = rd.da && rif[rd.da] ? puntoSchermo(rif[rd.da]) : null;
        render3d.mostra(rd.nome, { istantaneo, entra: rd.entra, esce: rd.esce, durata: rd.da ? 2.0 : 1.6, scuro: 0, da: daPunto });
        sporco = true;
      };
      if (rd.ritardo && !istantaneo) renderInAttesa = gsap.delayedCall(rd.ritardo, mostra); else mostra();
      tieniVivo(3 + (rd.ritardo || 0));
      if (rd.nome && !istantaneo) ritardoTesto = (rd.ritardo || 0) + 1.3;
    }
    const conRender = rd ? !!rd.nome : !!render3d.attuale;
    gsap.to(etichettaRender, { autoAlpha: conRender ? 1 : 0, duration: istantaneo ? 0 : 0.8, delay: conRender && !istantaneo ? ritardoTesto : 0, ease: EASE });

    const el = schede[a.k];
    if (schedaAttuale && schedaAttuale !== el) {
      const vecchia = schedaAttuale;
      nascondiScheda(vecchia, istantaneo);
      gsap.delayedCall(istantaneo ? 0 : 0.5, () => { if (schedaAttuale !== vecchia) vecchia.style.visibility = 'hidden'; });
    }
    schedaAttuale = el;
    el.style.visibility = 'visible';
    mostraScheda(el, a.r, ritardoTesto, istantaneo);
  } else {
    mostraScheda(schede[a.k], a.r, 0, istantaneo);
  }
  hud.textContent = `${a.k + 1}/${TAPPE.passi.length} · ${p.id}${a.r ? ` (${a.r + 1})` : ''}${qualita.livello ? ` · q${qualita.livello}` : ''}`;
  document.body.dataset.passo = p.id;
}

// ───────────────────────────── esplorazione (E): giri, avvicini, clicchi un lotto

const euro = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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
  c.minDistance = d * 0.12; c.maxDistance = d * 1.8;
  c.maxPolarAngle = THREE.MathUtils.degToRad(84);
  c.addEventListener('change', () => { cam.p.copy(camera.position); cam.a.copy(c.target); sporco = true; });
  esplora.controlli = c;
  palco.classList.add('esplora');
  if (tappaAttuale === 'somo') sito.imposta({ lotti: 1, colori: 1 });
  gsap.to([livello, '#etichette'], { autoAlpha: 0, duration: 0.6, ease: EASE });
}
function esciEsplora(istantaneo = false) {
  if (!esplora.attiva) return;
  esplora.attiva = false;
  esplora.controlli.dispose();
  esplora.controlli = null;
  palco.classList.remove('esplora');
  gsap.to(schedaLotto, { autoAlpha: 0, duration: 0.3, ease: EASE });
  gsap.to([livello, '#etichette'], { autoAlpha: 1, duration: istantaneo ? 0 : 0.6, ease: EASE });
  const regia = PASSI_FOTO[TAPPE.passi[passi[passoAttuale].k].id] || {};
  sito.imposta({ lotti: 0, colori: 0, ...(regia.sito || {}) }, istantaneo);
  const s = esplora.salvata, da = { p: cam.p.clone(), a: cam.a.clone(), sx: cam.sx };
  if (istantaneo) { cam.p.copy(s.p); cam.a.copy(s.a); cam.sx = s.sx; sporco = true; return; }
  const f = { v: 0 };
  gsap.to(f, {
    v: 1, duration: 1.8, ease: EASE,
    onUpdate: () => { cam.p.lerpVectors(da.p, s.p, f.v); cam.a.lerpVectors(da.a, s.a, f.v); cam.sx = THREE.MathUtils.lerp(da.sx, s.sx, f.v); sporco = true; },
  });
  tieniVivo(2);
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
  const px = THREE.MathUtils.clamp((x * 0.5 + 0.5) * LARGHEZZA + 30, 20, LARGHEZZA - 420);
  const py = THREE.MathUtils.clamp((-y * 0.5 + 0.5) * ALTEZZA - 120, 20, ALTEZZA - 300);
  gsap.killTweensOf(schedaLotto);
  gsap.set(schedaLotto, { x: px, y: py + 12 });
  gsap.to(schedaLotto, { y: py, autoAlpha: 1, duration: 0.5, ease: EASE });
});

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

// ───────────────────────────── disegno: scena (HDR) → nuvole (mezza risoluzione) → composizione → render

function disegna() {
  if (esplora.controlli) esplora.controlli.update();
  applicaCamera();
  aggiornaSegnaposti();
  UN.uTempo.value = ora();
  if (!render3d.coprente()) {
    renderer.setRenderTarget(composizione.rt);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    renderer.render(scena, camera);
    if (conNuvole) nuvole.disegna(renderer, camera);
    else { renderer.setRenderTarget(nuvole.rt); renderer.setClearColor(0x000000, 0); renderer.clear(); }
    composizione.disegna(renderer, nuvole.rt.texture);
  } else {
    renderer.setRenderTarget(null);
    renderer.clear();
  }
  render3d.disegna(renderer);
  sporco = false;
}

let ultimo = performance.now(), dispari = false;
function ciclo() {
  const adesso = performance.now(), dt = adesso - ultimo;
  ultimo = adesso;
  if (sporco || ora() < vivoFino || esplora.attiva) { misura(dt); disegna(); return; }
  // da fermo bastano 30 fotogrammi al secondo per l'acqua e le nuvole che si muovono piano
  dispari = !dispari;
  if (dispari) disegna();
}

// ───────────────────────────── caricamento

const RENDER = [...new Set(Object.values(PASSI_FOTO).map((x) => x.render?.nome).filter(Boolean))];

async function carica() {
  const barra = $('#caricamento-barra i');
  $('#caricamento-testo').textContent = ETICHETTE.caricamento;
  let fatti = 0;
  const totali = Object.keys(TAPPE_FOTO).length * 5 + 3 + RENDER.length * 2 + 6;
  const avanza = () => { fatti++; barra.style.transform = `scaleX(${Math.min(1, fatti / totali)})`; };
  const immagine = (src) => new Promise((ok, ko) => {
    const im = new Image();
    im.onload = () => { avanza(); ok(im); };
    im.onerror = () => ko(new Error(`Immagine mancante: ${src}`));
    im.src = risorsa(src);
  });
  const loader = new THREE.TextureLoader();
  const caricaTexture = (url) => new Promise((ok, ko) => loader.load(risorsa(url), (t) => { avanza(); ok(t); }, undefined, ko));
  const daImmagine = (x) => { const t = new THREE.Texture(x); t.needsUpdate = true; return t; };
  const pFont = Promise.all([
    document.fonts.load('400 72px "Cormorant Garamond"'), document.fonts.load('500 72px "Cormorant Garamond"'),
    document.fonts.load('italic 400 72px "Cormorant Garamond"'), document.fonts.load('400 32px Inter'), document.fonts.load('500 32px Inter'),
    document.fonts.load('600 32px Inter'),
  ]).then(avanza);

  const im = {};
  const tex = {};
  await Promise.all([
    ...Object.entries(TAPPE_FOTO).flatMap(([nome, o]) => {
      const L = MAPPE.texture[o.livello], S = SAT.tappe[o.sat];
      return [
        immagine(L.rilievo.file).then((x) => { im[`${nome}-dem`] = x; }),
        immagine(L.file).then((x) => { im[`${nome}-costa`] = x; }),
        immagine(S.file).then((x) => { im[`${nome}-sat`] = x; }),
        caricaTexture(S.acqua).then((t) => { tex[`${nome}-acqua`] = t; }),
      ];
    }),
    caricaTexture('mappe/sito-foto.jpg').then((t) => { tex.sitoFoto = t; }),
    caricaTexture('mappe/sito-maschere.png').then((t) => { tex.sitoMaschere = t; }),
    caricaTexture('img/beach-club-alto.jpg').then((t) => { tex.club = t; }),
    render3d.carica(RENDER, caricaTexture),
    pFont,
  ]);
  await new Promise((ok) => setTimeout(ok, 0));
  nuvole.carica();
  avanza();
  document.documentElement.style.setProperty('--ombra-palma', `url(${ombraPalma()})`);
  scena.environment = ambienteGradiente(renderer, LUCE.ambiente, DIR_SOLE, 1);
  scena.environmentIntensity = LUCE.intensitaAmbiente;
  avanza();

  // ── i tre terreni
  for (const [nome, o] of Object.entries(TAPPE_FOTO)) {
    const L = MAPPE.texture[o.livello];
    const t = new Terreno({
      regione: SAT.tappe[o.sat].riquadro,
      livello: { riquadro: L.riquadro, altezza_max: L.rilievo.altezza_max, profondita_max: L.rilievo.profondita_max },
      larghezza: o.larghezza, segmenti: o.segmenti, scalaAltezza: o.scalaAltezza,
      dem: campionatore(im[`${nome}-dem`]), costa: campionatore(im[`${nome}-costa`]),
      tex: { sat: daImmagine(im[`${nome}-sat`]), acqua: tex[`${nome}-acqua`], dem: daImmagine(im[`${nome}-dem`]), costa: daImmagine(im[`${nome}-costa`]) },
      oceano: o.oceano, nuvole: UN, sole: DIR_SOLE, cieloColori: { zenit: LUCE.cielo.zenit, orizzonte: LUCE.nebbia.colore, sole: LUCE.cielo.sole },
      onde: o.onde, dettaglio: o.dettaglio,
    });
    t.gruppo.position.set(...o.posizione);
    scena.add(t.gruppo);
    t.gruppo.updateMatrixWorld(true);
    terreni[nome] = t;
    avanza();
  }
  scena.add(creaOceano());

  // ── SOMO: il sito sul terreno (1 unità = 100 m)
  const tS = terreni.somo;
  const satS = campionatore(im['somo-sat']);
  const [mx, mz] = tS.locale(POSIZIONE_SOMO.lon, POSIZIONE_SOMO.lat);
  const nord = sito.locale.rotation.y;
  const coloreSat = (px, pz) => {
    const x = mx + (px * Math.cos(nord) + pz * Math.sin(nord)) * 0.01, z = mz + (-px * Math.sin(nord) + pz * Math.cos(nord)) * 0.01;
    const u = x / tS.W + 0.5, v = z / tS.D + 0.5;
    return new THREE.Color().setRGB(satS(u, v, 0), satS(u, v, 1), satS(u, v, 2), THREE.SRGBColorSpace);
  };
  sito.costruisci({
    tex: { foto: tex.sitoFoto, maschere: tex.sitoMaschere }, uRumore: UN.uRumore, coloreSat,
    cielo: { zenit: LUCE.cielo.zenit, orizzonte: LUCE.nebbia.colore, sole: LUCE.cielo.sole }, sole: DIR_SOLE, uTempo: UN.uTempo,
  });
  sito.gruppo.position.set(mx, 0.0102, mz);
  sito.gruppo.scale.setScalar(0.01);
  tS.gruppo.add(sito.gruppo);
  sito.gruppo.traverse((o) => {
    if (!o.isMesh) return;
    const sovrapposto = o === sito.riempimento || o === sito.bordo;
    o.castShadow = !sovrapposto && !o.material.transparent;
    o.receiveShadow = !sovrapposto;
  });
  drappo = creaDrappo(tS, tex.club);
  scena.updateMatrixWorld(true);
  avanza();

  // ── punti di riferimento della camera
  rif.somo = sito.gruppo.getWorldPosition(new THREE.Vector3());
  rif.italia = terreni.italia.gruppo.position.clone();
  rif.yucatan = terreni.yucatan.gruppo.position.clone();
  rif.lotto = sito.centro(111, 0.6);
  // la cabaña del render: sul bordo sud del sito, verso il centro (la camera arriva da sud-est)
  const voto = (l) => l.centro[1] - 0.4 * Math.abs(l.centro[0] - 60);
  const candidata = sito.lotti.filter((l) => l.n !== 111).reduce((m, l) => (voto(l) > voto(m) ? l : m));
  rif.cabana = sito.centro(candidata.n, 3);
  rif.club = drappo.getWorldPosition(new THREE.Vector3());

  // ── varchi nelle nuvole
  Object.entries(TAPPE_FOTO).forEach(([nome, o], i) => {
    const c = rif[nome], v = o.varco;
    nuvole.tappa(i, c.x + v.x, c.z + v.z, v.a, v.b, v.anello, v.dentro, v.bordo);
  });

  // ── luce del sole e ombre sul sito (si calcolano una volta: niente si muove)
  sole.target.position.copy(rif.somo);
  sole.position.copy(rif.somo).addScaledVector(DIR_SOLE, 60);
  const sc = sole.shadow.camera;
  sc.left = -6.5; sc.right = 6.5; sc.top = 4.5; sc.bottom = -4.5; sc.near = 20; sc.far = 100;
  sc.updateProjectionMatrix();
  sole.target.updateMatrixWorld();
  renderer.shadowMap.needsUpdate = true;

  // ── rotte dirette verso Cancún
  ROTTE.forEach((r0, k) => {
    const A = terreni.italia.punto(LUOGHI[r0.da].lon, LUOGHI[r0.da].lat, 0.06);
    const B = terreni.yucatan.punto(LUOGHI[r0.a].lon, LUOGHI[r0.a].lat, 0.06);
    rotte.push(creaRotta(A, B, k ? -1 : 1));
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
  rif: () => Object.fromEntries(Object.entries(rif).map(([k, v]) => [k, v.toArray()])),
  luce: (o) => {
    if (o.esposizione != null) renderer.toneMappingExposure = o.esposizione;
    if (o.sole != null) sole.intensity = o.sole;
    if (o.ambiente != null) scena.environmentIntensity = o.ambiente;
    if (o.nebbia != null) scena.fog.density = o.nebbia;
    if (o.copertura != null) UN.uCopertura.value = o.copertura;
    if (o.sigma != null) UN.uSigma.value = o.sigma;
    if (o.luceNuvole != null) UN.uLuce.value = o.luceNuvole;
    if (o.club != null) drappo.material.uniforms.uK.value = o.club;
    if (o.nuvole != null) conNuvole = o.nuvole;
    disegna();
  },
};
