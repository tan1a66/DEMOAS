// Dirección de cámara: TODO el recorrido lo mueve el scroll (nada se mueve si no se hace scroll).
// Tras la carga sólo se abre el círculo de papel sobre la vista de conjunto del castillo.
// Recorrido: vista de conjunto → abajo, al pie de la gran escalera → se sube → Plaza 01 · Enekén Studio
// (el salón y la piscina) → escalera ancha → Plaza 02 · Historia y visión (dentro del estudio, un piso
// más arriba) → se sale despacio y el dron sube → Plaza 03 · Contacto (la escultura de listones).
import * as THREE from 'three';
import { G } from './core.js';
import { HALO_MAT, studioPoint } from './courtyard.js';
import { STUDIO_STAIR, PS, P1, flatCurve } from './world.js';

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

// centro de cada parada (progreso del scroll) y medio ancho de la pausa
export const STOPS = [0.36, 0.64, 0.98];
export const HOLD = 0.018;

export function createDirector({ camera, water, courtyard, world, sun, scene, renderer, ui, sky }) {
  const PAPER = new THREE.Color('#f6f0e1');
  const PAPER_SRGB = new THREE.Vector3(246 / 255, 240 / 255, 225 / 255);
  const intro = { k: 0 };
  const state = { hub: false, shadowsDone: false };
  const portrait = () => camera.aspect < 0.9;
  const fovF = () => (portrait() ? 56 : 44);
  void courtyard;

  // paradas: [px, py, pz, tx, ty, tz]
  // 1 el salón y la piscina, con la terraza del estudio detrás y arriba
  const S1 = () => (portrait() ? [0.1, 2.1, 4.9, 0.1, 2.6, -2.0] : [0.1, 2.4, 5.6, 0.1, 2.8, -1.6]);
  // 2 dentro del estudio, en su bastión (coordenadas del dibujo del estudio → mundo)
  const sp = (x, y, z) => studioPoint(x, y, z).toArray();
  const S2 = () => (portrait() ? [...sp(0.7, 1.75, -7.1), ...sp(-1.5, 2.3, -14.5)] : [...sp(0.8, 1.9, -6.9), ...sp(-1.2, 2.4, -14.5)]);
  // la lunga escalera entre el salón y el estudio: [x, y de los ojos, z] en la fracción u del recorrido
  const curve = flatCurve(STUDIO_STAIR.S, STUDIO_STAIR.C, STUDIO_STAIR.E);
  const onStair = (u, eye = 1.7) => { const v = curve.at(u); return [v.x, P1.y + clamp01(u) * (PS.y - P1.y) + eye, v.z]; };
  // 3 la plaza alta: la escultura de listones en el centro
  const S3 = () => (portrait() ? [31.0, 9.9, -3.2, 31.0, 10.3, -12.6] : [31.0, 9.8, -3.8, 31.0, 10.1, -12.6]);

  // vista de conjunto: el castillo entero sobre las nubes (distancia según el ancho de la pantalla)
  const OV_T = new THREE.Vector3(8, 1, -9), OV_D = new THREE.Vector3(0.22, 0.52, 0.82).normalize();
  function overview(scale, fov) {
    const hHalf = Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * camera.aspect);
    const dist = Math.max(66, 32 / Math.tan(hHalf)) * scale;
    const p = OV_T.clone().addScaledVector(OV_D, dist);
    return [p.x, p.y, p.z, OV_T.x, OV_T.y, OV_T.z];
  }

  function keys() {
    const f = fovF();
    const [a, b, c] = STOPS, h = HOLD;
    return [
      [0.0, ...overview(1.0, 40), 40],
      [0.06, ...overview(0.84, 40), 40],
      [0.13, 12.8, -3.4, 30.0, 3.6, -1.2, 18.0, 52],          // abajo, al pie de la gran escalera
      [0.2, 5.3, -3.7, 21.6, 1.8, -1.4, 16.6, 54],            // se sube
      [0.26, 1.3, -1.0, 15.0, 0.1, 1.3, 10.4, 54],
      [0.31, 0.2, 2.2, 9.8, 0.1, 2.0, 2.5, (54 + f) / 2],     // llegada a la terraza
      [a - h, ...S1(), f],
      [a + h, ...S1(), f],
      [0.43, 0.2, 2.3, -5.0, ...onStair(0.3, 2.6), f],        // hacia la escalera: sube y gira hacia el bastión
      [0.475, ...onStair(0.12, 2.4), ...sp(0, 3.6, -9), f],      // se sube mirando el estudio, arriba en su bastión
      [0.52, ...onStair(0.45, 2.3), ...sp(0, 2.9, -8), f],
      [0.56, ...onStair(0.82), ...sp(0.2, 2.6, -8), f],      // arriba: la fachada del estudio
      [0.59, ...sp(1.3, 1.8, -1.4), ...sp(0.3, 2.4, -12), f],  // el umbral: por el paso libre entre la barra y la hoja abierta
      [b - h, ...S2(), f],
      [b + h, ...S2(), f],
      // salida: primero se gira dentro (por la izquierda: el disco y los tótems de Miguel), luego se sale recto
      // por el paso libre entre la barra y la hoja abierta
      [0.672, ...sp(0.9, 1.8, -7.2), ...sp(-8.5, 1.8, -6.5), f],
      [0.688, ...sp(1.3, 1.8, -6.6), ...sp(1.3, 1.5, 2.0), f],
      [0.705, ...sp(1.3, 1.8, -2.8), ...sp(1.3, 1.2, 6.0), f],
      [0.735, ...sp(1.0, 3.4, 0.4), 2.0, 0.6, -3.0, f],          // se sube despacio mirando abajo el salón
      [0.78, ...sp(0.6, 6.0, 4.5), 8.0, 3.0, -6.0, f],           // el dron sube sobre la escalera
      [0.83, 2.0, 17.0, -10.0, 24.0, 7.0, -10.0, f],            // vuela por encima del salón
      [0.88, 16.0, 16.0, -1.0, 30.0, 7.5, -11.0, f],            // y de la plaza 2
      [0.93, 27.5, 12.6, 1.5, 31.0, 9.0, -11.0, f],           // baja hacia la plaza alta
      [c - h, ...S3(), f],
      [1.0, ...S3(), f],
    ];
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
  function common(reveal) {
    renderer.setClearColor(PAPER, 1);
    G.uVoid.value.copy(PAPER_SRGB);
    G.uRevealC.value.set(0, -0.6);
    // el círculo se abre sobre el castillo y enseguida sobre todo el cielo
    G.uRevealR.value = 1.6 * sine(seg(reveal, 0, 0.12)) + 1800 * Math.pow(seg(reveal, 0.05, 0.85), 3.0);
    G.uRevealF.value = mix(0.8, 30.0, seg(reveal, 0.05, 0.85));
    sky.visible = reveal > 0.6;
    if (scene.fog) { scene.fog.near = 70; scene.fog.far = reveal > 0.6 ? 320 : 1e6; }
    world.puffMat.opacity = 0.85 * sine(seg(reveal, 0.45, 1.0));
    sun.intensity = 2.6;
    water.surfMat.uniforms.uSunInt.value = 1;
    scene.environmentIntensity = 1.25;
    HALO_MAT.opacity = 0.5 * sine(seg(reveal, 0.7, 1.0));
    if (!state.shadowsDone) { renderer.shadowMap.needsUpdate = true; state.shadowsDone = true; }
  }

  // la entrada sólo abre el círculo; la cámara está quieta en la vista de conjunto
  function frameIntro(t) {
    place(pathAt(keys(), 0, tmp), t, 0);
    common(intro.k);
    world.reflector.visible = false;
    state.hub = false;
  }

  // revisión: ?cam=px,py,pz,tx,ty,tz[,fov] fija la cámara
  const CAM = (new URLSearchParams(location.search).get('cam') || '').split(',').filter(Boolean).map(Number);
  function frameScroll(p, t) {
    if (CAM.length >= 6) place([...CAM.slice(0, 6), CAM[6] || fovF()], t, 0);
    else place(pathAt(keys(), p, tmp), t, 0);
    common(1);
    world.reflector.visible = p > 0.8 && p < 0.97;
    world.setArchOpen(0);
    state.hub = true;
    ui(p);
  }

  return {
    intro, state,
    startIntro() { introRunning = true; },
    endIntro() { introRunning = false; },
    get introRunning() { return introRunning; },
    invalidateShadows() { state.shadowsDone = false; },
    frameIntro, frameScroll,
  };
}
