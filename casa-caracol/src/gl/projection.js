import * as THREE from 'three';

// Proyección con frustum explícito: FOV vertical (como tangente) + desplazamiento del
// centro óptico. Permite reproducir exactamente el recorte "cover" de una foto.

const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

export const setFrustum = (camera, { tanV, aspect, shiftX = 0, shiftY = 0 }) => {
  const n = camera.near;
  const tanH = tanV * aspect;
  const top = n * (tanV + shiftY);
  const bottom = n * (-tanV + shiftY);
  const right = n * (tanH + shiftX);
  const left = n * (-tanH + shiftX);
  camera.projectionMatrix.makePerspective(left, right, top, bottom, n, camera.far);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.aspect = aspect;
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(tanV));
};

// Recorte "cover" de una foto (FOV vertical completo de la foto, proporción de la foto)
// en una pantalla de proporción screenAspect. focus = punto de la foto que se intenta
// mantener centrado cuando sobra imagen (0–1, y hacia abajo).
export const coverFrustum = (photoFovDeg, photoAspect, screenAspect, focus = [0.5, 0.5]) => {
  const Tv = Math.tan(THREE.MathUtils.degToRad(photoFovDeg) / 2);
  const Th = Tv * photoAspect;
  let tanV;
  let tanH;
  if (screenAspect < photoAspect) {
    tanV = Tv;
    tanH = Tv * screenAspect;
  } else {
    tanH = Th;
    tanV = Th / screenAspect;
  }
  const slackX = Th - tanH;
  const slackY = Tv - tanV;
  return {
    tanV,
    aspect: screenAspect,
    shiftX: clamp((focus[0] - 0.5) * 2 * Th, -slackX, slackX),
    shiftY: clamp((0.5 - focus[1]) * 2 * Tv, -slackY, slackY),
  };
};

// FOV que encaja una caja de mundo (ancho × alto, a una distancia) en cualquier pantalla.
export const fitTan = (width, height, distance, aspect) =>
  Math.max(height / 2, width / 2 / aspect) / distance;

// Encuadre de la foto del match cut con mínimos de foto visible:
// - minVisible [ancho, alto]: fracción mínima de la foto que se ve siempre (si la pantalla
//   es más estrecha o más ancha que la foto, alrededor sigue la maqueta 3D)
// - focus: punto de la foto centrado cuando la foto sobra (recorte)
// - screen: dónde cae el centro de la foto cuando la foto es más pequeña que la pantalla
export const fitPhotoFrustum = (photoFovDeg, photoAspect, screenAspect, { focus = [0.5, 0.5], minVisible = [1, 1], screen = [0.5, 0.5] } = {}) => {
  const Tv = Math.tan(THREE.MathUtils.degToRad(photoFovDeg) / 2);
  const Th = Tv * photoAspect;
  const cover = screenAspect < photoAspect ? Tv : Th / screenAspect;
  const tanV = Math.max(cover, (minVisible[0] * Th) / screenAspect, minVisible[1] * Tv);
  const tanH = tanV * screenAspect;
  const shiftX = tanH <= Th + 1e-9 ? clamp((focus[0] - 0.5) * 2 * Th, -(Th - tanH), Th - tanH) : tanH * (1 - 2 * screen[0]);
  const shiftY = tanV <= Tv + 1e-9 ? clamp((0.5 - focus[1]) * 2 * Tv, -(Tv - tanV), Tv - tanV) : (2 * screen[1] - 1) * tanV;
  return { tanV, aspect: screenAspect, shiftX, shiftY };
};
