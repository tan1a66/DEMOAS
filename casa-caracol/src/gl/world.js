import * as THREE from 'three';
import { U } from './uniforms.js';
import { createSand, createWater, createSky } from './environment.js';
import { createShell } from './shell.js';
import { createHouse } from './house.js';
import { PhotoPass } from './photoPass.js';
import { Caustics, Ripples } from './caustics.js';
import { SunShadow } from './shadows.js';
import { CONFIG } from '../config.js';
import { ENV } from '../core/env.js';
import { MATCH_CUT } from '../story/matchcut.js';
import { matchcutLabel } from '../core/assets.js';

const DEG = THREE.MathUtils.DEG2RAD;
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Proporción del segmento de reemplazo de aerial.jpg (vertical, como la foto del dron)
export const PLACEHOLDER_ASPECT = 3 / 4;

// Construye la escena: cielo, arena, ola, concha, casa (maqueta) y el pase de la foto.
export const createWorld = async (stage) => {
  const { scene, renderer } = stage;
  const size = ENV.mobile ? CONFIG.caustics.textureSize.mobile : CONFIG.caustics.textureSize.desktop;
  const caustics = new Caustics(renderer, size);
  const ripples = new Ripples();

  const sky = createSky();
  const sand = createSand();
  const water = createWater();
  const shell = await createShell();
  const house = createHouse({ shell });
  const photo = new PhotoPass();
  scene.add(sky, sand, shell, house.root, water, photo.mesh);
  const sun = new SunShadow(renderer, ENV.mobile ? 1536 : 2048, 15);
  const shadowHidden = [sky, sand, water, photo.mesh, ...house.shadowHidden];

  // ── la playa se convierte en el jardín de la casa ──
  const W = CONFIG.wave;
  // la sombra se recalcula a saltos (no en cada fotograma del scroll): ahorra GPU en iPhone
  let shadowP = -1;
  const setAssemble = (p, force = false) => {
    const changed = house.update(p, force);
    if (changed && (force || Math.abs(p - shadowP) > 0.006 || (p >= 0.999 && shadowP < 0.999))) {
      sun.dirty = true;
      shadowP = p;
    }
    U.uShadowOn.value = smooth(0.72, 0.9, p);
    U.uWaveOn.value = 1 - smooth(0.0, 0.3, p);
    U.uWaveA.value.x = THREE.MathUtils.lerp(W.start, -11.2, smooth(0.05, 0.5, p));
    U.uCausticIntensity.value = THREE.MathUtils.lerp(CONFIG.caustics.intensity, 0.12, smooth(0.1, 0.5, p));
    U.uGarden.value = smooth(0.42, 0.85, p);
    water.visible = p < 0.35;
  };

  const applyLayout = () => {
    const H = MATCH_CUT.house;
    const a = H.rotationY * DEG;
    U.uHouse.value.set(H.position[0], H.position[2], Math.cos(a) / H.scale, Math.sin(a) / H.scale);
    const s = MATCH_CUT.shell;
    U.uShellFoot.value.set(s.position[0], s.position[2], 0.4 * s.scale, 1.06 * s.scale);
    house.relayout();
    setAssemble(house.progress < 0 ? 0 : house.progress, true);
  };
  applyLayout();

  // ── Segmento de reemplazo de aerial.jpg: la propia maqueta en versión "plana",
  //    vista por la cámara del dron, con un rótulo y las zonas iPhone / 16:9.
  let placeholderRT = null;
  const placeholderCam = new THREE.PerspectiveCamera(MATCH_CUT.camera.fov, PLACEHOLDER_ASPECT, 0.03, 200);
  const renderPlaceholder = (label) => {
    if (!placeholderRT) {
      placeholderRT = new THREE.WebGLRenderTarget(1200, Math.round(1200 / PLACEHOLDER_ASPECT), {
        samples: 4,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
      });
    }
    const c = MATCH_CUT.camera;
    placeholderCam.fov = c.fov;
    placeholderCam.updateProjectionMatrix();
    placeholderCam.position.fromArray(c.position);
    placeholderCam.rotation.set(c.rotation[0] * DEG, c.rotation[1] * DEG, c.rotation[2] * DEG, 'YXZ');
    placeholderCam.updateMatrixWorld(true);
    const prevProgress = house.progress;
    setAssemble(1, true);
    renderShadows();
    sky.position.copy(placeholderCam.position);
    const wasVisible = photo.mesh.visible;
    photo.mesh.visible = false;
    U.uFlat.value = 1;
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(placeholderRT);
    renderer.render(scene, placeholderCam);
    renderer.setRenderTarget(prev);
    U.uFlat.value = 0;
    photo.mesh.visible = wasVisible;
    setAssemble(prevProgress < 0 ? 0 : prevProgress, true);
    photo.setPhoto(placeholderRT.texture, PLACEHOLDER_ASPECT, { placeholder: true, label });
  };

  const usePlaceholder = (note) => {
    const label = matchcutLabel(MATCH_CUT.photo.file, PLACEHOLDER_ASPECT, note);
    renderPlaceholder(label);
    return label;
  };

  const raycaster = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  const ndc = new THREE.Vector2();
  // punto de la arena bajo el puntero (para las ondas de las cáusticas)
  const pickGround = (clientX, clientY) => {
    ndc.set((clientX / stage.width) * 2 - 1, -(clientY / stage.height) * 2 + 1);
    raycaster.setFromCamera(ndc, stage.camera);
    return raycaster.ray.intersectPlane(ground, hit) ? hit : null;
  };

  // la sombra del sol solo se recalcula cuando la casa ha cambiado
  const renderShadows = () => {
    if (U.uShadowOn.value <= 0 || !sun.dirty) return;
    sun.center.copy(house.shadowCenter());
    sun.render(scene, shadowHidden);
  };

  return {
    scene,
    renderShadows,
    sky,
    sand,
    water,
    shell,
    house,
    photo,
    caustics,
    ripples,
    setAssemble,
    applyLayout,
    usePlaceholder,
    renderPlaceholder,
    pickGround,
  };
};
