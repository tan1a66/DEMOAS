// Dirección de cámara: TODO el recorrido lo mueve el scroll (nada se mueve si no se hace scroll).
// Tras la carga se abre el círculo de papel sobre la gran escalera (nunca la vista del castillo entero).
// Recorrido, siempre por las escaleras: desde las nubes se sube a la HOME (el logo de 7 lastras de madera).
// Ahí el camino se divide: a la izquierda la escalera sube a la HISTORIA (la oficina), a la derecha a los
// CONTACTOS (el salón con el sofá y la piscina). La rama la elige el usuario (director.branch).
import * as THREE from 'three';
import { G } from './core.js';
import { HALO_MAT, studioPoint } from './courtyard.js';
import { H, ENTRY_STAIR, HIST_STAIR, CONT_STAIR, flatCurve } from './layout.js';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const seg = (p, a, b) => clamp01((p - a) / (b - a));
const sine = (x) => 0.5 - 0.5 * Math.cos(Math.PI * x);
const mix = THREE.MathUtils.lerp;

// claves: [p, px, py, pz, tx, ty, tz, fov]  (posición y punto mirado)
// Hermite cúbica con tangentes de Catmull-Rom no uniformes: la cámara no se detiene en los puntos de paso,
// pero en las paradas (dos claves iguales seguidas) la tangente es cero: llega frenando y se queda quieta.
const same = (a, b) => { for (let j = 1; j < 8; j++) if (Math.abs(a[j] - b[j]) > 1e-6) return false; return true; };
function tangent(K, i, j) {
  if (i === 0 || i === K.length - 1) return 0;
  const a = K[i - 1], b = K[i], c = K[i + 1];
  if (same(a, b) || same(b, c)) return 0;
  return (c[j] - a[j]) / (c[0] - a[0]);
}
function pathAt(K, p, out) {
  let i = 0;
  while (i < K.length - 2 && p > K[i + 1][0]) i++;
  const b = K[i], c = K[i + 1], h = c[0] - b[0];
  const t = clamp01((p - b[0]) / h), t2 = t * t, t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
  for (let j = 1; j < 8; j++) out[j - 1] = h00 * b[j] + h10 * h * tangent(K, i, j) + h01 * c[j] + h11 * h * tangent(K, i + 1, j);
  return out;
}

// paradas (progreso del scroll) y medio ancho de la pausa: la home; en la historia tres paradas dentro de la
// oficina (la historia, Miguel y las esculturas, la pared de las obras); en los contactos, el salón
export const HOME_P = 0.36;
export const BRANCH_STOPS = { hist: [HOME_P, 0.7, 0.82, 0.98], cont: [HOME_P, 0.98] };
export const HOLD = 0.018;

export function createDirector({ camera, water, courtyard, world, sun, bounce, scene, renderer, ui, sky }) {
  // luce: pieno giorno (sole alto da sud-sud-est) → tramonto (sole basso da ovest) lungo la strada dei contatti
  const DAY = { dir: G.uSunDir.value.clone(), sun: new THREE.Color(0xfff0dc), sky: new THREE.Color(0xdfe7f2), ground: new THREE.Color(0xc98a62), fog: new THREE.Color(0x9da1b0), water: new THREE.Color(0xfff1dc) };
  const DUSK = { dir: new THREE.Vector3(-0.86, 0.17, -0.22).normalize(), sun: new THREE.Color(0xff9c5a), sky: new THREE.Color(0xb49ab8), ground: new THREE.Color(0xd27a4c), fog: new THREE.Color(0xcf9a86), water: new THREE.Color(0xffa060) };
  const tmpC = new THREE.Color();
  let lastDusk = -1;
  function light(dusk) {
    G.uDusk.value = dusk;
    G.uSunDir.value.copy(DAY.dir).lerp(DUSK.dir, dusk).normalize();
    sun.position.copy(G.uSunDir.value).multiplyScalar(60).add(sun.target.position);
    sun.color.copy(DAY.sun).lerp(DUSK.sun, dusk);
    sun.intensity = mix(2.6, 2.3, dusk);
    bounce.color.copy(DAY.sky).lerp(DUSK.sky, dusk);
    bounce.groundColor.copy(DAY.ground).lerp(DUSK.ground, dusk);
    bounce.intensity = mix(0.9, 0.62, dusk);
    scene.environmentIntensity = mix(1.25, 0.6, dusk);
    tmpC.copy(DAY.fog).lerp(DUSK.fog, dusk);
    if (scene.fog) scene.fog.color.copy(tmpC);
    world.setHaze(tmpC);
    water.surfMat.uniforms.uSunCol.value.copy(DAY.water).lerp(DUSK.water, dusk);
    // le ombre si ricalcolano solo mentre il sole si muove
    if (Math.abs(dusk - lastDusk) > 0.002) { renderer.shadowMap.needsUpdate = true; lastDusk = dusk; }
  }
  const PAPER = new THREE.Color('#f6f0e1');
  const PAPER_SRGB = new THREE.Vector3(246 / 255, 240 / 255, 225 / 255);
  const intro = { k: 0 };
  const state = { hub: false, shadowsDone: false };
  const portrait = () => camera.aspect < 0.9;
  const fovF = () => (portrait() ? 56 : 44);
  void courtyard;

  // paradas: [px, py, pz, tx, ty, tz]
  // home: delante del logo de madera; detrás, las dos escaleras que se separan
  const SH = () => (portrait() ? [H.x, H.y + 5.6, H.z + 15.5, H.x, H.y + 2.6, H.z - 4] : [H.x, H.y + 5.0, H.z + 15.5, H.x, H.y + 2.8, H.z - 4]);
  // contactos: el salón y la piscina
  const SC = () => (portrait() ? [0.1, 2.6, 6.4, 0.1, 2.2, -2.4] : [0.1, 3.8, 7.8, 0.1, 1.5, -2.2]);
  // historia: dentro de la oficina, en su bastión (coordenadas del dibujo del estudio → mundo)
  const sp = (x, y, z) => studioPoint(x, y, z).toArray();
  // la historia, como en el video de la visita al estudio: 1 delante del edificio de concreto (la escalera exterior
  // a la izquierda), 2 dentro del taller (el tronco con la cabeza tallada, la escultura de hierro, los troncos),
  // 3 arriba, en la oficina: la pared de los trabajos
  const so = (x, y, z) => sp(-x, y, z);   // el edificio de la historia está espejado (escalera a la derecha, como en el video)
  // (coordenadas del dibujo del edificio antes del espejo: la escalera exterior está del lado x < -4)
  // 1 fuera, el costado de la escalera como en las fotos (el vidrio block, la escalera, las ventanas, la marquesina)
  const HS1 = () => (portrait() ? [...so(-11.2, 2.4, -3.2), ...so(-4.0, 3.5, -9.6)] : [...so(-12.4, 2.8, -1.8), ...so(-3.8, 3.6, -9.8)]);
  // 2 en el taller, el galpón escondido detrás del edificio: el tronco con la cabeza tallada, la "I" de hierro, los troncos
  const HS2 = () => (portrait() ? [...so(-2.6, 1.6, -18.1), ...so(1.0, 1.0, -20.0)] : [...so(-3.0, 1.7, -17.7), ...so(1.2, 1.0, -20.1)]);
  // 3 arriba, en la oficina: los estantes con las maquetas y los proyectos, bajo el óculo
  const HS3 = () => (portrait() ? [...so(0.3, 5.3, -9.3), ...so(0, 5.45, -15.1)] : [...so(0.3, 5.45, -9.0), ...so(0, 5.6, -15.1)]);
  const onExt = (u, eye = 1.65) => [-4.6, 3.6 * clamp01(u) + eye, -6.5 - 5.4 * clamp01(u)];   // la escalera exterior
  // el dron recorre siempre las escaleras: punto en la escalera a la fracción u, a la altura de los ojos
  const along = (D) => { const c = flatCurve(D.S, D.C, D.E); return (u, eye = 1.7) => { const v = c.at(u); return [v.x, D.y0 + clamp01(u) * (D.y1 - D.y0) + eye, v.z]; }; };
  const onEntry = along(ENTRY_STAIR), onHist = along(HIST_STAIR), onCont = along(CONT_STAIR);
  void onEntry;
  // la escalera de entrada (claves dibujadas con el borde de la home en z = 9 y su piso en y = 0)
  const ent = (x, y, z) => [x + H.x, y + H.y, z + ENTRY_STAIR.E.z - 9];
  const state2 = { branch: null };

  function keys() {
    const f = fovF();
    const a = HOME_P, c = 0.98, h = HOLD;
    const [, b1, b2] = BRANCH_STOPS.hist;
    const K = [
      // se empieza ya en la escalera, al pie, sobre las nubes
      [0.0, ...ent(12.8, -3.4, 30.0), ...ent(3.6, -1.2, 18.0), 52],
      [0.12, ...ent(5.3, -3.7, 21.6), ...ent(1.8, -1.4, 16.6), 54],   // se sube
      [0.24, ...ent(1.3, -1.0, 15.0), ...ent(0.1, 1.3, 10.4), (54 + f) / 2],
      [a - h, ...SH(), f],
      [a + h, ...SH(), f],
    ];
    if (state2.branch === 'hist') K.push(
      // se pasa al lado del logo (por la izquierda) y se sube la escalera de la historia
      [0.41, H.x - 3.5, H.y + 2.4, H.z + 0.5, ...onHist(0.15, 2.0), f],
      [0.46, ...onHist(0.02, 2.4), ...onHist(0.4, 1.4), f],
      [0.52, ...onHist(0.35, 2.4), ...onHist(0.75, 1.6), f],
      [0.58, ...onHist(0.7, 2.4), ...so(-1, 3.6, -9), f],           // arriba: el edificio de concreto
      [0.64, ...onHist(0.97, 2.4), ...so(-1.5, 5.6, -9), f],
      [b1 - h, ...HS1(), f], [b1 + h, ...HS1(), f],
      // a lo largo de la escalera, por fuera, hasta la bodega escondida detrás
      [0.738, ...so(-6.4, 1.8, -7.6), ...so(-5.6, 1.5, -19.5), f],
      [0.758, ...so(-6.6, 1.75, -14.2), ...so(-3.0, 1.4, -19.6), f],
      [0.776, ...so(-6.4, 1.7, -18.4), ...so(1.0, 1.1, -19.8), f],
      [0.79, ...so(-4.6, 1.65, -18.6), ...so(1.0, 1.0, -19.9), f],
      [b2 - h, ...HS2(), f], [b2 + h, ...HS2(), f],
      // se sale del taller, se vuelve por el costado hasta el pie de la escalera y se sube a la oficina
      [0.855, ...so(-6.0, 1.8, -18.0), ...so(-5.6, 2.6, -11.0), f],   // se mira la escalera exterior, detrás del edificio
      [0.872, ...so(-6.4, 1.75, -14.6), ...so(-6.0, 1.7, -5.0), f],
      [0.888, ...so(-6.0, 1.75, -6.0), ...so(-4.6, 1.5, -4.8), f],
      [0.903, ...so(-4.6, 1.7, -5.75), ...so(...onExt(0.7, 1.9)), f],
      [0.918, ...so(...onExt(0.5)), ...so(...onExt(1.0, 1.8)), f],
      [0.934, ...so(-4.6, 5.25, -12.65), ...so(0.0, 5.3, -12.65), f],   // el rellano: se gira hacia la puerta
      [0.949, ...so(-2.9, 5.25, -12.65), ...so(0.3, 5.5, -15.1), f],     // se entra en la oficina
      [c - h, ...HS3(), f],
      [1.0, ...HS3(), f],
    );
    else if (state2.branch === 'cont') K.push(
      // se pasa al lado del logo (por la derecha) y se sube la escalera de los contactos
      [0.41, H.x + 3.5, H.y + 2.4, H.z + 0.5, ...onCont(0.15, 2.0), f],
      [0.47, ...onCont(0.03, 2.4), ...onCont(0.45, 1.0), f],
      [0.6, ...onCont(0.45, 2.4), ...onCont(0.95, 0.8), f],
      [0.73, ...onCont(0.92, 2.3), 0.0, 1.4, -1.0, f],             // arriba: el salón
      [0.85, -3.0, 2.6, 7.4, 0.1, 2.4, -2.0, f],
      [c - h, ...SC(), f],
      [1.0, ...SC(), f],
    );
    else K.push([1.0, ...SH(), f]);   // sin elegir, más allá de la home no hay camino
    return K;
  }

  const tmp = new Array(7), tgt = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
  function place(v, t, sway) {
    camera.position.set(v[0], v[1] + Math.sin(t * 0.13) * sway * 0.6, v[2]);   // sway = 0: sin scroll nada se mueve
    tgt.set(v[3], v[4], v[5]);
    camera.up.set(0, 1, 0);
    camera.lookAt(tgt);
    // respiración muy leve (sólo giro y cabeceo, nunca alabeo)
    e.set(Math.sin(t * 0.17 + 1.3) * sway * 0.45, Math.sin(t * 0.21) * sway + Math.sin(t * 0.083) * sway * 0.6, 0, 'YXZ');
    camera.quaternion.multiply(q.setFromEuler(e));
    if (Math.abs(camera.fov - v[6]) > 1e-3) { camera.fov = v[6]; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
  }

  let introRunning = false;
  // corte de papel (flecha atrás): el círculo se cierra alrededor de la cámara y se abre sobre el logo
  const cut = { k: 1, cx: 0, cz: 0 };
  function common(reveal, center) {
    renderer.setClearColor(PAPER, 1);
    G.uVoid.value.copy(PAPER_SRGB);
    if (center) G.uRevealC.value.set(center[0], center[1]);
    else G.uRevealC.value.set(3.6 + H.x, 18.0 + ENTRY_STAIR.E.z - 9);   // el papel se abre sobre la escalera, donde mira la cámara
    // el círculo se abre sobre los peldaños y enseguida sobre todo el cielo
    G.uRevealR.value = 1.6 * sine(seg(reveal, 0, 0.12)) + 1800 * Math.pow(seg(reveal, 0.05, 0.85), 3.0);
    G.uRevealF.value = mix(0.8, 30.0, seg(reveal, 0.05, 0.85));
    sky.visible = reveal > 0.6;
    if (scene.fog) { scene.fog.near = 70; scene.fog.far = reveal > 0.6 ? 320 : 1e6; }
    world.puffMat.opacity = 0.85 * sine(seg(reveal, 0.45, 1.0));
    water.surfMat.uniforms.uSunInt.value = 1;
    HALO_MAT.opacity = 0.5 * sine(seg(reveal, 0.7, 1.0));
    if (!state.shadowsDone) { renderer.shadowMap.needsUpdate = true; state.shadowsDone = true; }
  }

  // la entrada sólo abre el círculo; la cámara está quieta al pie de la escalera
  function frameIntro(t) {
    place(pathAt(keys(), 0, tmp), t, 0);
    common(intro.k);
    light(0);
    state.hub = false;
  }

  // revisión: ?cam=px,py,pz,tx,ty,tz[,fov] fija la cámara
  const CAM = (new URLSearchParams(location.search).get('cam') || '').split(',').filter(Boolean).map(Number);
  function frameScroll(p, t) {
    if (CAM.length >= 6) place([...CAM.slice(0, 6), CAM[6] || fovF()], t, 0);
    else place(pathAt(keys(), p, tmp), t, 0);
    common(cut.k, cut.k < 1 ? [cut.cx, cut.cz] : null);
    light(state2.branch === 'cont' ? sine(seg(p, 0.45, 0.93)) : 0);
    state.hub = true;
    ui(p);
  }

  return {
    intro, state,
    cut,
    stops() { return state2.branch ? BRANCH_STOPS[state2.branch] : [HOME_P]; },
    get branch() { return state2.branch; },
    set branch(v) { state2.branch = v; },
    startIntro() { introRunning = true; },
    endIntro() { introRunning = false; },
    get introRunning() { return introRunning; },
    invalidateShadows() { state.shadowsDone = false; },
    frameIntro, frameScroll,
  };
}
