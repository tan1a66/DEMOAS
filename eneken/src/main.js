// Enekén — demo. Carga (la línea de base del logo) → el castillo sobre las nubes → tres plazas: Nosotros, Visión, Contacto.
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createRenderer, G, QUALITY, MOBILE } from './gl/core.js';
import { loadTextures, makeGobo } from './gl/textures.js';
import { buildCourtyard, POOL_RW as POOL_R } from './gl/courtyard.js';
import { buildPlants3D } from './gl/plants3d.js';
import { buildWorld } from './gl/world.js';
import { buildWater } from './gl/water.js';
import { createDirector, HOME_P, BRANCH_STOPS, HOLD } from './gl/director.js';
import { H } from './gl/layout.js';
import { OBRAS, MIGUEL_PHOTO } from './gl/obras.js';
import { LOGO_STROKES, LOGO_VIEWBOX } from './logo-data.js';
import { applyI18n, setLang, t } from './i18n.js';

gsap.registerPlugin(ScrollTrigger);
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

const $ = (s) => document.querySelector(s);
$('#miguel').src = MIGUEL_PHOTO;
const params = new URLSearchParams(location.search);
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DEBUG = params.has('debug');
// ?capture: reloj manual a fotogramas fijos (para grabar el vídeo de revisión sin tirones)
const CAPTURE = params.has('capture');
const NORENDER = params.has('norender');
let capT = 0;
const clock = () => (CAPTURE ? capT : performance.now());

// ---------------------------------------------------------------- logo SVG (cargador y marca)
function drawLogo(svg, { clipBase = false } = {}) {
  const NS = 'http://www.w3.org/2000/svg';
  svg.setAttribute('viewBox', LOGO_VIEWBOX.join(' '));
  if (clipBase) {
    const defs = document.createElementNS(NS, 'defs');
    const cp = document.createElementNS(NS, 'clipPath');
    cp.id = 'base-clip';
    const r = document.createElementNS(NS, 'rect');
    r.setAttribute('x', '0'); r.setAttribute('y', '0'); r.setAttribute('height', String(LOGO_VIEWBOX[3]));
    r.setAttribute('width', '0');
    r.id = 'base-clip-rect';
    cp.appendChild(r); defs.appendChild(cp); svg.appendChild(defs);
  }
  for (const s of LOGO_STROKES) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', s.d);
    p.dataset.stroke = s.id;
    if (clipBase && s.id === 'base') p.setAttribute('clip-path', 'url(#base-clip)');
    svg.appendChild(p);
  }
}
drawLogo($('#loader-logo'), { clipBase: true });
drawLogo($('#mark-logo'));
// foto de Miguel Tapia (baja resolución: se muestra pequeña, a su tamaño)
applyI18n();
document.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));

// tamaño del logo en el cargador: pequeño, proporcional a la pantalla
const canvas = $('#gl');
const logoPx = () => Math.round(Math.min(96, Math.max(64, canvas.clientHeight * 0.095)));
document.documentElement.style.setProperty('--logo-h', logoPx() + 'px');

// la línea de base se dibuja de izquierda a derecha con la carga real
const baseRect = $('#base-clip-rect');
const loaderEl = $('#loader');
const baseStroke = LOGO_STROKES.find((s) => s.id === 'base');
const baseXs = baseStroke.d.match(/-?\d+(\.\d+)?/g).map(Number).filter((_, i) => i % 2 === 0);
const baseX0 = Math.min(...baseXs) - 4, baseX1 = Math.max(...baseXs) + 4;
const shown = { v: 0 };
const countEl = $('#count');
const setBase = (v) => {
  baseRect.setAttribute('width', String(baseX0 + (baseX1 - baseX0) * v));
  const pc = Math.round(v * 100);
  loaderEl.setAttribute('aria-valuenow', String(pc));
  countEl.textContent = String(pc).padStart(3, '0');
};
setBase(0);
let realProgress = 0;
const t0 = clock();
const MIN_LOAD = 2.2; // s: la línea siempre se dibuja con calma
let loaderDone = false;
function stepLoader() {
  if (loaderDone) return;
  const time = (clock() - t0) / 1000;
  const target = Math.min(realProgress, time / MIN_LOAD);
  shown.v += (target - shown.v) * 0.075;
  if (target >= 1 && shown.v > 0.995) shown.v = 1;
  setBase(shown.v);
  if (shown.v >= 1) { loaderDone = true; onLoaded(); }
}
function pumpLoader() { stepLoader(); if (!loaderDone) requestAnimationFrame(pumpLoader); }
if (!CAPTURE) requestAnimationFrame(pumpLoader);

// ---------------------------------------------------------------- three
// senza WebGL niente castello: resta la carta con il logo e i contatti
let renderer;
try { renderer = createRenderer(canvas); } catch (err) {
  $('.loader-mark').style.display = 'none'; $('#nogl').hidden = false; loaderDone = true;
  throw err;
}
renderer.shadowMap.autoUpdate = false; // las sombras se recalculan sólo cuando algo se mueve
const scene = new THREE.Scene();
scene.background = null;
renderer.setClearColor(0x120d0a, 1);
const camera = new THREE.PerspectiveCamera(35, 1, 0.12, 700);

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
resize();
let lastW = canvas.clientWidth;
window.addEventListener('resize', () => {
  // en iOS la barra de Safari cambia la altura: el lienzo usa 100lvh, sólo reajustamos si cambia el ancho
  if (MOBILE && canvas.clientWidth === lastW) return;
  lastW = canvas.clientWidth;
  resize();
});

const manager = new THREE.LoadingManager();
let texLoaded = 0, texTotal = 6;
manager.onProgress = (_u, l, t) => { texLoaded = l; texTotal = t; realProgress = Math.max(realProgress, 0.7 * (l / t)); };
const tex = loadTextures(manager, renderer);
G.uPlasterNor.value = tex.plasterNor;
G.uPlasterDiff.value = tex.plasterDiff;
G.uPebbleNor.value = tex.pebbleNor;
G.uPebbleDiff.value = tex.pebbleDiff;
G.uWoodNor.value = tex.woodNor;
G.uGoboTex.value = makeGobo(G.uGoboRect.value);

// luz del día (sol alto de Mérida, desde el sureste)
const sun = new THREE.DirectionalLight(0xfff0dc, 0);
sun.position.copy(G.uSunDir.value).multiplyScalar(60).add(new THREE.Vector3(-14, 0, 6));
sun.target.position.set(-14, 0, 6);   // centro del castillo
sun.castShadow = true;
sun.shadow.mapSize.set(QUALITY.shadow, QUALITY.shadow);
Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 5, far: 140 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.025;
sun.shadow.radius = 2.5;
sun.layers.enableAll(); // también ilumina el vaso (capa submarina): cáusticas
scene.add(sun, sun.target);
const bounce = new THREE.HemisphereLight(0xdfe7f2, 0xc98a62, 0.9); // cielo + rebote del chukum
scene.add(bounce);

// cielo: fotografia reale (Poly Haven, kloofendal_48d_partly_cloudy, CC0) come sfondo
const skyTex = new THREE.TextureLoader(manager).load(new URL('./assets/tex/sky_bg.jpg', import.meta.url).href, (t) => {
  t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
});
// la cupola del cielo: la foto di giorno; verso i contatti si colora di tramonto (uDusk) e appare il sole basso
skyTex.generateMipmaps = false; skyTex.minFilter = THREE.LinearFilter;   // niente cucitura sul bordo dell'equirettangolare
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(600, 64, 32), new THREE.ShaderMaterial({
  uniforms: { uTex: { value: skyTex }, uDusk: G.uDusk, uSunDir: G.uSunDir },
  side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D uTex; uniform float uDusk; uniform vec3 uSunDir;
    varying vec3 vDir;
    void main(){
      vec3 d = normalize(vDir);
      vec2 uv = vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830988 + 0.5);
      vec3 c = texture2D(uTex, uv).rgb;
      if (uDusk > 0.001) {
        // tramonto: arancio all'orizzonte, rosa, poi viola in alto; le nuvole della foto restano come luminanza
        float h = d.y;
        vec3 g = mix(vec3(1.0, 0.42, 0.16), vec3(0.98, 0.56, 0.46), smoothstep(-0.02, 0.16, h));
        g = mix(g, vec3(0.3, 0.26, 0.46), smoothstep(0.14, 0.75, h));
        float lum = dot(c, vec3(0.299, 0.587, 0.114));
        vec3 dc = g * (0.45 + 1.0 * lum);
        float sd = max(0.0, dot(d, normalize(uSunDir)));
        dc += vec3(1.0, 0.62, 0.32) * (pow(sd, 700.0) * 9.0 + pow(sd, 24.0) * 0.6 + pow(sd, 4.0) * 0.15);
        c = mix(c, dc, uDusk);
      }
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}));
skyDome.renderOrder = -10; skyDome.frustumCulled = false; skyDome.visible = false;
scene.add(skyDome);
const sky = { set visible(v) { skyDome.visible = v; }, get visible() { return skyDome.visible; } };
const courtyard = buildCourtyard(scene);
const world = buildWorld(scene, renderer);
// segnaposto: 0 la home (il logo), 1 la scala della storia, 2 la scala dei contatti
const PIN_POS = [world.hot.home, world.hot.hist, world.hot.cont];
const BRANCH = [null, 'hist', 'cont'];
scene.fog = new THREE.Fog(0x9da1b0, 70, 320);
let water = null, director = null;

// ---------------------------------------------------------------- UI según el progreso
const panels = [...document.querySelectorAll('.panel')];
const navLinks = [...document.querySelectorAll('[data-stop]')];
const chaptersEl = $('#chapters'), chBtns = [...chaptersEl.querySelectorAll('[data-ch]')];
let introDone = false;
// pannello di ogni tappa: la home (solo il nome sotto il logo); la storia (tre tappe); i contatti
const PANEL_OF = { hist: ['nosotros', 'h1', 'h2', 'h3'], cont: ['nosotros', 'contacto'] };
let atWorks = false, cutting = false, lbOpen = false;
function ui(p) {
  const st = director ? director.stops() : [HOME_P], br = director ? director.branch : null;
  let i = 0;
  st.forEach((s, j) => { if (Math.abs(p - s) < Math.abs(p - st[i])) i = j; });
  const near = Math.abs(p - st[i]) < HOLD + 0.012 && !cutting;
  const id = i === 0 ? 'nosotros' : PANEL_OF[br][i];
  // l'apertura: il titolo sulla scala finché non si comincia a salire
  const heroOn = introDone && !cutting && !br && p < 0.022;
  panels.forEach((el) => el.classList.toggle('on', el.id === 'hero' ? heroOn : introDone && near && el.id === id));
  // i capitoli della storia: dove si è (la tappa raggiunta per ultima)
  const inHist = introDone && !cutting && br === 'hist' && p > HOME_P + 0.02;
  chaptersEl.classList.toggle('on', inHist);
  let ch = 0;
  if (inHist) BRANCH_STOPS.hist.forEach((s, k) => { if (k > 0 && p >= s - HOLD - 0.012) ch = k; });
  chBtns.forEach((b) => b.setAttribute('aria-current', String(+b.dataset.ch === ch)));
  const nav = p < HOME_P + 0.03 || !br ? 0 : br === 'hist' ? 1 : 2;
  navLinks.forEach((a, k) => a.setAttribute('aria-current', String(k === nav)));
  atHome = introDone && i === 0 && near && !br;
  atWorks = introDone && near && br === 'hist' && i === 3;
  document.body.classList.toggle('at-home', atHome);
  document.body.classList.toggle('away', introDone && !cutting && (p > HOME_P + 0.01 || !!br));
}

// ---------------------------------------------------------------- carga completa
const ready = (async () => {
  await new Promise((res) => { manager.onLoad = res; if (texLoaded >= texTotal && texTotal > 0) res(); });
  realProgress = Math.max(realProgress, 0.72);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(tex.sky).texture;
  scene.environmentIntensity = 0.08;
  pmrem.dispose();
  await buildPlants3D(courtyard.group, manager);
  water = buildWater(renderer, courtyard.group, tex.sky);
  director = createDirector({ camera, water, courtyard, world, sun, bounce, scene, renderer, ui, sky });
  realProgress = 0.82;
  try { await document.fonts.ready; } catch (e) { /* sin fuentes */ }
  // compilar todos los shaders con la cámara del pit y de la sala (evita tirones luego)
  courtyard.group.visible = true; sky.visible = true;
  camera.position.set(0, 12, 2); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
  renderer.render(scene, camera);
  water.renderRefraction(scene, camera);
  realProgress = 0.95;
  director.frameIntro(0);
  renderer.render(scene, camera);
  realProgress = 1;
})();

let loadedResolved;
const loaded = new Promise((r) => (loadedResolved = r));
function onLoaded() { loadedResolved(); }

// ---------------------------------------------------------------- scroll
// Lo scroll guida tutto e nulla si muove senza scroll, e risponde sempre. Le tappe sono "scatti": un gesto
// (rotella, trackpad, dito) porta al massimo fino alla tappa successiva, lì la camera si posa un attimo
// (STOP_MS) e chi continua a scrollare riparte subito; un tocco nuovo del dito riparte all'istante.
// Dove non c'è più strada (la home senza scegliere, la fine di un percorso) lo scroll dà comunque un segno:
// le scale si accendono, la freccia indietro pulsa.
const STOP_MS = 280;
const target = { p: 0 };
let navigating = false, travelAnim = null;
const gesture = { t: 0, abs: 0, lo: 0, hi: 0, live: false, holdUntil: 0, atStop: false, moved: false };
const stopPx = () => director.stops().map((s) => s * lenis.limit);
function newGesture(now, force = false) {
  if (gesture.atStop && !force && now < gesture.holdUntil) { gesture.live = false; return; }
  gesture.atStop = false;
  // limiti del gesto: la tappa prima e quella dopo la posizione attuale (se si è su una tappa, le vicine)
  const y = lenis.targetScroll, sp = stopPx();
  let lo = 0, hi = lenis.limit;
  for (const v of sp) { if (v < y - 3) lo = v; else if (v > y + 3) { hi = v; break; } }
  // dalla home si prosegue solo scegliendo una strada (tocco sulla scala); oltre l'ultima tappa non c'è niente
  hi = Math.min(hi, director.branch ? sp[sp.length - 1] : sp[0]);
  gesture.lo = lo; gesture.hi = hi;
  gesture.live = true;
}
let nudgeUntil = 0;
function nudge(now) {
  // alla home si spinge avanti senza aver scelto: le due scale si accendono (mai un muro muto)
  if (now < nudgeUntil) return;
  nudgeUntil = now + 1400;
  glowNudge = now + 1400;
}
// alla fine di un percorso (la parete delle opere, il salotto) lo scroll non sbatte contro un muro: chi continua
// a spingere riempie l'anello della freccia e, quando è pieno, torna al logo di legno (come la freccia)
const push = { v: 0, t: 0, endSince: 0 };
const atEnd = () => { if (!director.branch) return false; const sp = stopPx(); return Math.abs(lenis.targetScroll - sp[sp.length - 1]) < 2; };
function pushEnd(amount, now) {
  if (!push.endSince || now - push.endSince < 600) return;   // appena arrivati: è ancora la spinta dell'arrivo
  push.v += amount; push.t = now;
  if (push.v >= 1) { push.v = 0; backHome(); }
}
function clampTo(to, now) {
  const c = Math.min(gesture.hi, Math.max(gesture.lo, to));
  if ((c === gesture.hi && to >= gesture.hi) || (c === gesture.lo && to <= gesture.lo)) {
    if (stopPx().some((v) => Math.abs(v - c) < 2)) {
      // arrivati a una tappa: la camera si posa un attimo
      if (gesture.live && Math.abs(to - c) > 0.5 && Math.abs(lenis.targetScroll - c) < 2) {
        // già ferma lì e si spinge ancora oltre: alla fine della strada, segnalalo
        if (!director.branch && to > c && Math.abs(c - stopPx()[0]) < 2) nudge(now);
      }
      gesture.live = false; gesture.atStop = true; gesture.holdUntil = now + STOP_MS;
    }
  }
  return c;
}
function cancelTravel() {
  // il volo automatico (dopo il tocco su una scala) si interrompe appena si scrolla: comanda chi scrolla
  const t = travelAnim; travelAnim = null;
  lenis.scrollTo(lenis.animatedScroll, { immediate: true, force: true });
  navigating = false;
  if (t && t.done) t.done();
}
function gate(d) {
  const ev = d.event, now = performance.now();
  const block = () => { if (ev.cancelable) ev.preventDefault(); return false; };
  if (ev.ctrlKey) return true;                       // zoom del trackpad: al browser
  let fresh = false, inertia = false, abs = 0;
  if (ev.type === 'wheel') {
    // gesto nuovo: dopo una pausa, o un colpo deciso quando l'inerzia del precedente era già quasi spenta
    abs = Math.abs(d.deltaY);
    fresh = now - gesture.t > 180 || (abs > 24 && abs > gesture.abs * 2.5 && gesture.abs < 12);
    // l'inerzia del trackpad: valori piccoli che calano soltanto (la rotella del mouse dà scatti grandi e uguali)
    inertia = !fresh && abs <= gesture.abs + 0.5 && abs < 50;
    gesture.t = now; gesture.abs = abs;
  }
  if (!introDone || cutting || lbOpen) return block();
  if (navigating) {
    const wants = ev.type === 'touchstart' || (ev.type === 'wheel' && fresh);
    if (!(travelAnim && wants && now - travelAnim.start > 300)) return block();
    cancelTravel(); gesture.atStop = false;
  }
  if (d.deltaY > 0 && atEnd() && (ev.type === 'wheel' || ev.type === 'touchmove')) {
    // oltre la fine: si riempie l'anello (l'inerzia conta poco: conta chi spinge davvero)
    // ci vuole una spinta voluta (circa due passate), non un colpo di troppo mentre si guardano le opere
    if (ev.type === 'touchmove') { gesture.moved = true; pushEnd(d.deltaY / 1400, now); }
    else pushEnd((inertia ? 0.3 : 1) * Math.min(d.deltaY, 120) / 800, now);
    return block();
  }
  if (ev.type === 'touchstart') { gesture.moved = false; newGesture(now, true); return true; }
  if (ev.type === 'touchmove') { gesture.moved = true; if (!gesture.live) newGesture(now); }   // il dito che continua riparte dopo la sosta
  // un tocco senza movimento è un clic (menu, scale, segnaposto): niente preventDefault, o il clic non arriva
  if (ev.type === 'touchend' && !gesture.moved) return false;
  if (ev.type === 'wheel') {
    // un gesto nuovo parte subito; chi continua a scrollare su una tappa riparte dopo la sosta;
    // la sola inerzia di un colpo già dato si ferma sulla tappa (ma mai a lungo)
    if (fresh) newGesture(now, !gesture.atStop);
    else if (!gesture.live && abs > 2 && (!inertia || now > gesture.holdUntil + 620)) newGesture(now);
  }
  if (!gesture.live) return block();
  if (ev.type === 'touchend') {
    // l'inerzia del dito, mai oltre la tappa
    const v = lenis.velocity;
    if (Math.abs(v) < 0.5) return block();
    const to = clampTo(lenis.targetScroll + Math.sign(v) * Math.abs(v) ** 1.7, now);
    lenis.scrollTo(to, { lerp: 0.06 });
    return block();
  }
  const ts = lenis.targetScroll, to = clampTo(ts + d.deltaY, now);
  if (Math.abs(to - ts) < 0.5) return block();
  d.deltaY = to - ts;
  return true;
}
const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.8, smoothWheel: true, syncTouch: true, syncTouchLerp: 0.06, touchMultiplier: 1.3, virtualScroll: gate });
lenis.stop();
lenis.on('scroll', ScrollTrigger.update);
ScrollTrigger.create({
  trigger: '#seq', start: 'top top', end: 'bottom bottom',
  onUpdate: (self) => { target.p = self.progress; },
});
// navigazione: ogni tappa si raggiunge con un movimento lento, sempre per le scale (passando dalla home)
const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * x);
function travel(to, done) {
  navigating = true;
  const dur = (2.4 + Math.abs(to - target.p) * 7) * (REDUCED ? 0.5 : 1);
  const me = travelAnim = { start: performance.now(), done };
  lenis.scrollTo(to * lenis.limit, {
    duration: dur, force: true, easing: ease,
    onComplete: () => {
      if (travelAnim !== me) return;
      travelAnim = null; navigating = false;
      gesture.live = false; gesture.atStop = true; gesture.holdUntil = performance.now() + STOP_MS;
      if (done) done();
    },
  });
}
let glowHold = null, glowNudge = 0, atHome = false;
const goTo = (i) => {
  if (!introDone || navigating || cutting) return;
  const want = BRANCH[i];
  if (!want) { if (target.p > HOME_P + 0.005 || director.branch) backHome(); else travel(HOME_P); return; }
  const go = () => { director.branch = want; glowHold = want; travel(BRANCH_STOPS[want][1], () => { glowHold = null; }); };
  if (director.branch && director.branch !== want && target.p > HOME_P + 0.005) backHome(go);   // si cambia strada passando dal logo
  else go();
};
chBtns.forEach((b) => b.addEventListener('click', () => {
  if (!introDone || navigating || cutting || director.branch !== 'hist') return;
  travel(BRANCH_STOPS.hist[+b.dataset.ch]);
}));
// alla home le due scale pulsano di luce: un tocco su una scala (o sulla sua scritta) e si sale
function choose(i) { if (introDone && !navigating && !cutting) goTo(i); }

// ---------------------------------------------------------------- freccia: si torna al logo di legno senza rifare le scale
// la carta si chiude intorno alla camera, si taglia sulla home, la carta si riapre sul logo
function backHome(then) {
  if (!introDone || cutting) return;
  cutting = true; navigating = true;
  closeLightbox();
  const c = director.cut;
  c.cx = camera.position.x; c.cz = camera.position.z;
  gsap.to(c, {
    k: 0, duration: 1.0, ease: 'sine.in',
    onComplete: () => {
      director.branch = null; glowHold = null;
      lenis.scrollTo(HOME_P * lenis.limit, { immediate: true, force: true });
      target.p = smooth.p = HOME_P;
      c.cx = H.x; c.cz = H.z;
      gsap.to(c, {
        k: 1, duration: 1.8, ease: 'sine.out',
        onComplete: () => {
          cutting = false; navigating = false;
          gesture.live = false; gesture.atStop = true; gesture.holdUntil = performance.now() + STOP_MS;
          if (then) then();
        },
      });
    },
  });
}
const backBtn = $('#back');
backBtn.addEventListener('click', () => backHome());

// ---------------------------------------------------------------- la galleria di un progetto (parete delle opere)
const lb = $('#lightbox'), lbImg = $('#lb-img'), lbName = $('#lb-name'), lbCount = $('#lb-count');
let lbProj = 0, lbIdx = 0;
function lbShow() {
  const o = OBRAS[lbProj];
  lbImg.src = o.photos[lbIdx]; lbImg.alt = o.name;
  lbName.textContent = o.name;
  lbCount.textContent = o.photos.length > 1 ? `${lbIdx + 1} / ${o.photos.length}` : '';
  lb.classList.toggle('single', o.photos.length < 2);
}
function openWork(i) { lbProj = i; lbIdx = 0; lbShow(); lbOpen = true; lb.classList.add('on'); lb.setAttribute('aria-hidden', 'false'); }
function closeLightbox() { if (!lbOpen) return; lbOpen = false; lb.classList.remove('on'); lb.setAttribute('aria-hidden', 'true'); }
function lbStep(d) { const n = OBRAS[lbProj].photos.length; lbIdx = (lbIdx + d + n) % n; lbShow(); }
$('#lb-close').addEventListener('click', closeLightbox);
$('#lb-prev').addEventListener('click', () => lbStep(-1));
$('#lb-next').addEventListener('click', () => lbStep(1));
lbImg.addEventListener('click', () => lbStep(1));
lb.addEventListener('click', (e) => { if (e.target === lb) closeLightbox(); });

// tastiera: avanti / indietro tra le tappe; alla home ← storia, → contatti; Esc torna al logo
addEventListener('keydown', (e) => {
  const k = e.key;
  if (lbOpen) {
    if (k === 'Escape') closeLightbox(); else if (k === 'ArrowRight') lbStep(1); else if (k === 'ArrowLeft') lbStep(-1); else return;
    e.preventDefault(); return;
  }
  const fwd = k === 'ArrowDown' || k === 'PageDown' || (k === ' ' && !e.shiftKey);
  const back = k === 'ArrowUp' || k === 'PageUp' || (k === ' ' && e.shiftKey);
  const side = k === 'ArrowLeft' ? 1 : k === 'ArrowRight' ? 2 : 0;
  if (!fwd && !back && !side && k !== 'Escape' && k !== 'Home') return;
  if (e.target.closest && e.target.closest('input, textarea, [contenteditable]')) return;
  e.preventDefault();
  if (!introDone || navigating || cutting) return;
  const p = target.p, st = director.stops();
  if (k === 'Escape' || k === 'Home') { if (p > HOME_P + 0.005 || director.branch) backHome(); return; }
  if (side && atHome) { choose(side); return; }
  if (fwd) { const nx = st.find((s) => s > p + 0.005); if (nx !== undefined) travel(nx); else if (atEnd()) pushEnd(0.55, performance.now()); }
  if (back) { const pv = [...st].reverse().find((s) => s < p - 0.005); if (pv !== undefined) travel(pv, pv === HOME_P ? () => { director.branch = null; } : null); }
});
navLinks.forEach((a, i) => a.addEventListener('click', (e) => { e.preventDefault(); if (introDone) goTo(i); }));
// segnaposto: alla home stanno sulle due scale (scegliere / confermare); altrove riportano alle altre tappe
const pins = [...document.querySelectorAll('[data-pin]')];
pins.forEach((b) => b.addEventListener('click', () => choose(+b.dataset.pin)));
const pinV = new THREE.Vector3();
const homeTitle = $('#nosotros'), titleAnchor = new THREE.Vector3(H.x, H.y + 0.02, H.z + 1.3);
function updatePins() {
  // le annotazioni stanno solo alla home, appese al punto della scala (il cerchietto è sulla scala)
  const w = canvas.clientWidth, h = canvas.clientHeight;
  // il nome dello studio sta sotto il logo di legno (sotto il basamento)
  if (atHome || homeTitle.classList.contains('on')) {
    pinV.copy(titleAnchor).project(camera);
    const x = (pinV.x + 1) / 2 * w - homeTitle.offsetWidth / 2, y = (1 - pinV.y) / 2 * h + 14;
    homeTitle.style.transform = `translate3d(${x.toFixed(1)}px, ${Math.min(h - homeTitle.offsetHeight - 40, y).toFixed(1)}px, 0)`;
  }
  const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  pins.forEach((el) => {
    let vis = introDone && !navigating && atHome;
    if (vis) {
      pinV.copy(PIN_POS[+el.dataset.pin]).applyMatrix4(camera.matrixWorldInverse);
      const sx = pinV.x / (-pinV.z * halfH * camera.aspect), sy = pinV.y / (-pinV.z * halfH);
      vis = pinV.z < -0.2 && Math.abs(sx) < 1 && Math.abs(sy) < 1;
      if (vis) {
        let x = (sx + 1) / 2 * w - el.offsetWidth / 2;
        const y = (1 - sy) / 2 * h - el.offsetHeight + 4.5;
        x = Math.min(w - el.offsetWidth - 8, Math.max(8, x));
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      }
    }
    el.classList.toggle('on', vis);
  });
}
$('#mark').addEventListener('click', (e) => { e.preventDefault(); if (introDone) goTo(0); });

// ---------------------------------------------------------------- intro
let introTl = null;
function playIntro() {
  const I = director.intro;
  document.body.classList.remove('is-loading');
  document.body.classList.add('is-intro');
  director.startIntro();
  const tl = gsap.timeline({ defaults: { ease: 'sine.inOut' }, paused: CAPTURE });
  introTl = tl;
  // el logo de tinta se desvanece, el papel se abre en un círculo sobre la casa y el dron baja
  tl.to('.loader-mark', { opacity: 0, duration: 0.9, ease: 'sine.out' }, 0)
    .set(loaderEl, { opacity: 0 }, 0.9)        // el lienzo ya muestra el mismo papel: el cambio no se ve
    .set(loaderEl, { display: 'none' }, 1.0)
    .to(I, { k: 1, duration: 3.6, ease: 'sine.inOut' }, 0.9)
    .call(() => { document.body.classList.add('ui-on'); document.body.classList.remove('on-paper'); }, null, 3.0)
    .call(() => {
      introDone = true;
      director.endIntro();
      document.body.classList.remove('is-intro', 'on-paper');
      document.body.classList.add('scroll-hint');
      lenis.start();
      ui(0);
    }, null, 4.5);
  if (params.has('fast')) tl.timeScale(6);
}

Promise.all([ready, loaded]).then(() => {
  if (params.has('p')) {
    // saltar a un punto de la secuencia (para revisión): ?p=0.5
    director.intro.k = 1;
    loaderEl.style.display = 'none';
    document.body.classList.remove('is-loading', 'on-paper');
    document.body.classList.add('ui-on');
    introDone = true;
    lenis.start();
    const p = parseFloat(params.get('p')) || 0;
    if (params.get('b') === 'hist' || params.get('b') === 'cont') director.branch = params.get('b');   // ?b=hist|cont
    smooth.p = target.p = p;
    lenis.scrollTo(lenis.limit * p, { immediate: true, force: true });
  } else if (params.has('k')) {
    // revisión de la entrada congelada en un punto: ?k=0.3
    director.intro.k = parseFloat(params.get('k')) || 0;
    director.startIntro();
    loaderEl.style.display = 'none';
    document.body.classList.remove('is-loading', 'on-paper');
  } else {
    playIntro();
  }
  if (!CAPTURE) gsap.ticker.add(tick);
  ticking = true;
});

// ---------------------------------------------------------------- interacción con el agua
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -G.uWaterY.value);
const hit = new THREE.Vector3();
let lastDrop = 0;
function touchWater(e, strength) {
  if (!director || !director.state.hub || !water) return false;
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (!ray.ray.intersectPlane(waterPlane, hit)) return false;
  if (Math.hypot(hit.x, hit.z) > POOL_R - 0.02) return false;
  water.drop(hit.x, hit.z, 0.07, strength);
  return true;
}
// la pagina che scorre sta sopra al canvas: i tocchi si leggono sulla finestra (non sui controlli dell'interfaccia)
const onUI = (e) => e.target.closest && e.target.closest('a, button, header, nav, .stops, .lang, .pin, .lightbox');
window.addEventListener('pointerdown', (e) => { if (!onUI(e)) touchWater(e, -0.55); });
// le scale si scelgono anche toccandole
const branchMeshes = { hist: world.branches.hist.meshes, cont: world.branches.cont.meshes };
function stairAt(e) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  let best = null, bd = Infinity;
  for (const [name, ms] of Object.entries(branchMeshes)) {
    const h = ray.intersectObjects(ms, false)[0];
    if (h && h.distance < bd) { bd = h.distance; best = name; }
  }
  return best;
}
// i quadri della parete delle opere si toccano
function workAt(e) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const h = ray.intersectObjects(courtyard.works, false)[0];
  return h ? h.object.userData.obra : -1;
}
let hover = null, workHover = -1;
window.addEventListener('click', (e) => {
  if (onUI(e) || lbOpen || cutting) return;
  if (atHome) { const b = stairAt(e); if (b) choose(BRANCH.indexOf(b)); return; }
  if (atWorks) { const w = workAt(e); if (w >= 0) openWork(w); }
});
// cursore: un punto e un anello che lo segue; sulle scale e sui quadri si apre e dice cosa succede al clic
const FINE = matchMedia('(pointer: fine)').matches && !REDUCED && !CAPTURE;
const cur = { el: $('#cursor'), label: $('#cursor span'), x: -100, y: -100, rx: -100, ry: -100, seen: false, state: '' };
function cursorState(state, text = '') {
  if (!FINE) { document.documentElement.style.cursor = state ? 'pointer' : ''; return; }
  if (state === cur.state && cur.label.textContent === text) return;
  cur.state = state; cur.label.textContent = text;
  cur.el.classList.toggle('link', state === 'link');
  cur.el.classList.toggle('label', state === 'label');
}
if (FINE) {
  document.documentElement.classList.add('has-cursor');
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || (!cur.seen && e.clientX === 0 && e.clientY === 0)) return;   // il finto movimento iniziale del browser
    cur.x = e.clientX; cur.y = e.clientY;
    if (!cur.seen) { cur.rx = cur.x; cur.ry = cur.y; cur.seen = true; }
    cur.el.classList.remove('out');
  }, { passive: true });
  document.addEventListener('mouseleave', () => cur.el.classList.add('out'));
  document.addEventListener('mouseenter', () => cur.el.classList.remove('out'));
}
window.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  const overUI = onUI(e) || (e.target.closest && e.target.closest('.lightbox img, .chapters'));
  if (lbOpen) { hover = null; cursorState(overUI ? 'link' : ''); return; }
  hover = atHome && !overUI ? stairAt(e) : null;
  workHover = atWorks && !overUI ? workAt(e) : -1;
  const overWork = workHover >= 0;
  if (hover) cursorState('label', t('cur.climb'));
  else if (overWork) cursorState('label', t('cur.view'));
  else cursorState(overUI ? 'link' : '');
});
window.addEventListener('pointermove', (e) => {
  const now = performance.now();
  if (now - lastDrop < 45) return;
  if (e.pointerType === 'mouse' || e.buttons) { if (touchWater(e, -0.12)) lastDrop = now; }
});

// ---------------------------------------------------------------- bucle
const smooth = { p: 0 };
const glow = { hist: 0, cont: 0 };
let time = 0, last = clock(), frames = 0, acc = 0, dprScale = 1, ticking = false;
function tick() {
  const now = clock();
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;
  G.uTime.value = time;

  if (director.introRunning || !introDone) {
    director.frameIntro(time);
  } else {
    // peso: el progreso sigue al scroll con inercia, como una cámara pesada
    smooth.p += (target.p - smooth.p) * (1 - Math.exp(-dt * (REDUCED ? 14 : 7.5)));
    if (smooth.p > 0.01) document.body.classList.remove('scroll-hint');
    if (Math.abs(target.p - smooth.p) < 1e-5) smooth.p = target.p;
    director.frameScroll(smooth.p, time, dt);
    // tornati alla home con lo scroll: la strada va scelta di nuovo
    if (director.branch && !navigating && !cutting && target.p <= HOME_P + 0.001 && Math.abs(smooth.p - target.p) < 0.0005) director.branch = null;
  }
  // il quadro sotto il mouse si stacca appena dalla parete
  courtyard.works.forEach((m, i) => { const k = i === workHover && atWorks && !lbOpen ? 1.06 : 1; m.scale.setScalar(m.scale.x + (k - m.scale.x) * (1 - Math.exp(-dt * 10))); });
  if (FINE && cur.seen) {
    cur.rx += (cur.x - cur.rx) * (1 - Math.exp(-dt * 13)); cur.ry += (cur.y - cur.ry) * (1 - Math.exp(-dt * 13));
    const st = cur.el.style;
    st.setProperty('--x', cur.x.toFixed(1) + 'px'); st.setProperty('--y', cur.y.toFixed(1) + 'px');
    st.setProperty('--rx', cur.rx.toFixed(1) + 'px'); st.setProperty('--ry', cur.ry.toFixed(1) + 'px');
  }
  {
    // l'anello della freccia alla fine di un percorso: si riempie spingendo, si svuota da solo se si lascia
    const pn = performance.now(), end = introDone && !navigating && !cutting && !lbOpen && atEnd() && Math.abs(smooth.p - target.p) < 0.002;
    push.endSince = end ? (push.endSince || pn) : 0;
    if (!end) push.v = 0; else if (pn - push.t > 700) push.v = Math.max(0, push.v - dt * 0.6);
    backBtn.style.setProperty('--push', push.v.toFixed(3));
    backBtn.classList.toggle('pushing', push.v > 0.02);
  }
  // luce delle strade: alla home le due scale pulsano (a turno, lente) per invitare a toccarle; la scala scelta
  // resta accesa durante la salita; al passaggio del mouse si accende
  const want = { hist: 0, cont: 0 };
  if (atHome && !cutting) {
    want.hist = REDUCED ? 0.7 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 2.1));
    want.cont = REDUCED ? 0.7 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 2.1 + Math.PI));
    if (hover) want[hover] = 1;
    if (performance.now() < glowNudge) want.hist = want.cont = 1;   // si scrolla alla home: le strade si accendono
  }
  if (glowHold) want[glowHold] = 1;
  for (const k of ['hist', 'cont']) glow[k] += (want[k] - glow[k]) * (1 - Math.exp(-dt * 6));
  world.setGlow(glow, time);
  const p = introDone ? smooth.p : 0;
  const poolVisible = introDone || director.intro.k > 0.02;
  water.update(dt, poolVisible);
  skyDome.position.copy(camera.position);
  if (!NORENDER) {   // ?norender: prova dello scroll senza GPU (il disegno rallenta gli eventi)
    if (poolVisible) water.renderRefraction(scene, camera);
    renderer.render(scene, camera);
  }
  updatePins();

  // calidad adaptativa: si el móvil no llega, bajamos la resolución
  frames++; acc += dt;
  if (acc > 1.5 && !CAPTURE) {
    const fps = frames / acc;
    if (fps < 48 && dprScale > 0.62) { dprScale -= 0.12; renderer.setPixelRatio(QUALITY.dpr * dprScale); resize(); }
    frames = 0; acc = 0;
    if (DEBUG) console.log('fps', fps.toFixed(1), 'dpr', (QUALITY.dpr * dprScale).toFixed(2), 'calls', renderer.info.render.calls);
  }
}
gsap.ticker.lagSmoothing(0);
gsap.ticker.add((t) => lenis.raf(t * 1000));

if (DEBUG || CAPTURE) Object.assign(window, { THREE, renderer, scene, camera, G, courtyard, world, smooth, target, lenis });
if (CAPTURE) {
  gsap.ticker.sleep();
  window.__cap = {
    get ready() { return realProgress >= 1; },
    get intro() { return introDone; },
    step(ms) {
      capT += ms;
      stepLoader();
      if (introTl && introTl.progress() < 1) introTl.time(introTl.time() + ms / 1000);
      if (ticking) tick(); else renderer.render(scene, camera);
    },
    setP(p) { target.p = p; },
    drop(x, z, s = -0.55) { water && water.drop(x, z, 0.07, s); },
  };
}
