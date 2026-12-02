import * as THREE from 'three';
import { U } from './uniforms.js';

// Sombra del sol para la vista de la casa: un mapa de profundidad desde el sol.
// Solo se recalcula cuando cambia la escena (el ensamblaje avanza con el scroll),
// no cada fotograma: el coste en iPhone es mínimo.
const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

export class SunShadow {
  constructor(renderer, size = 2048, extent = 15) {
    this.renderer = renderer;
    this.rt = new THREE.WebGLRenderTarget(size, size, {
      depthBuffer: true,
      depthTexture: new THREE.DepthTexture(size, size),
    });
    this.rt.depthTexture.minFilter = THREE.NearestFilter;
    this.rt.depthTexture.magFilter = THREE.NearestFilter;
    this.camera = new THREE.OrthographicCamera(-extent, extent, extent, -extent, 0.5, 80);
    this.depthMat = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
    this.center = new THREE.Vector3();
    U.uShadowMap.value = this.rt.depthTexture;
    U.uShadowTexel.value = 1 / size;
    this.dirty = true;
  }

  render(scene, hidden = []) {
    const cam = this.camera;
    cam.position.copy(this.center).addScaledVector(U.uSunDir.value, 40);
    cam.lookAt(this.center);
    cam.updateMatrixWorld(true);
    cam.updateProjectionMatrix();
    U.uShadowMatrix.value.copy(BIAS).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    const r = this.renderer;
    const vis = hidden.map((o) => o.visible);
    hidden.forEach((o) => {
      o.visible = false;
    });
    const prevTarget = r.getRenderTarget();
    const prevOverride = scene.overrideMaterial;
    scene.overrideMaterial = this.depthMat;
    r.setRenderTarget(this.rt);
    r.clear(true, true, false);
    r.render(scene, cam);
    r.setRenderTarget(prevTarget);
    scene.overrideMaterial = prevOverride;
    hidden.forEach((o, i) => {
      o.visible = vis[i];
    });
    this.dirty = false;
  }
}
