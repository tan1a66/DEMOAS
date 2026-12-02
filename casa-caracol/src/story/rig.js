import * as THREE from 'three';
import { MATCH_CUT } from './matchcut.js';
import { setFrustum, coverFrustum, fitTan, fitPhotoFrustum } from '../gl/projection.js';

// ─────────────────────────────────────────────────────────────────────────────
//  Recorrido de la cámara en dos tramos:
//   A · de la vista casi cenital (intro) a la corona de puntas vista desde abajo
//   B · de la corona a la vista de dron de la casa (pose del match cut), subiendo
//       y alejándose mientras la concha se convierte en la casa.
//  La pose final sale SIEMPRE de MATCH_CUT: lo que se ajusta en ?debug se respeta.
// ─────────────────────────────────────────────────────────────────────────────

const DEG = THREE.MathUtils.DEG2RAD;
const UP = new THREE.Vector3(0, 1, 0);

// Vista inicial: casi desde arriba, el mar arriba en pantalla (lado -z).
export const INTRO = {
  target: [0, 0.3, 0.55], // punto mirado (desplazado hacia la playa: la concha queda algo por encima del centro)
  elevation: 76, // grados sobre el horizonte
  azimuth: 0,
  distance: 11,
  fit: [2.7, 3.4], // caja de arena que debe caber en pantalla (ancho, alto)
};

// La corona de puntas desde abajo, contra el cielo ("No es solo un caracol…").
export const CROWN = {
  position: [-1.0, 0.05, -1.0],
  rotation: [25, -135, 0],
  fov: 60, // FOV vertical de un encuadre virtual 3:4 (igual en iPhone y escritorio)
};

export const PATH = {
  bulge: 0.75, // cuánto se abre el giro a media bajada (evita atravesar la concha)
  push: { zoom: 0.05, roll: -1.2, pitch: 0.8 }, // movimiento continuo durante el corte
};

const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeInOutSine = (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(x));
const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const lerp = THREE.MathUtils.lerp;
const logLerp = (a, b, t) => Math.exp(lerp(Math.log(a), Math.log(b), t));
const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const toCyl = (v) => ({ r: Math.hypot(v.x, v.z), a: Math.atan2(v.x, v.z), y: v.y });

const poseFrom = (p, out) => {
  out.pos.fromArray(p.position);
  out.quat.setFromEuler(new THREE.Euler(p.rotation[0] * DEG, p.rotation[1] * DEG, p.rotation[2] * DEG, 'YXZ'));
  out.fwd.set(0, 0, -1).applyQuaternion(out.quat);
  out.cyl = toCyl(out.pos);
  return out;
};
const newPose = () => ({ pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fwd: new THREE.Vector3(), cyl: null, target: new THREE.Vector3() });

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.aspect = 1;
    this.photoAspect = 3 / 4;
    this.pos0 = new THREE.Vector3();
    this.target0 = new THREE.Vector3();
    this.crown = newPose();
    this.aerial = newPose();
    this.houseCenter = new THREE.Vector3();
    this._p = new THREE.Vector3();
    this._t = new THREE.Vector3();
    this._t2 = new THREE.Vector3();
    this._q = new THREE.Quaternion();
    this._q2 = new THREE.Quaternion();
    this._m = new THREE.Matrix4();
    this._v = new THREE.Vector3();
    this._axisX = new THREE.Vector3(1, 0, 0);
    this._axisZ = new THREE.Vector3(0, 0, 1);
    this.topRayY = -1;
    this.invalidate();
  }

  setAspect(aspect) {
    this.aspect = aspect;
    this.invalidate();
  }

  setPhotoAspect(aspect) {
    this.photoAspect = aspect;
    this.invalidate();
  }

  // Recalcula los puntos clave (cambio de pantalla o de valores del match cut).
  invalidate() {
    const I = INTRO;
    this.target0.fromArray(I.target);
    const el = I.elevation * DEG;
    const az = I.azimuth * DEG;
    this.pos0
      .set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
      .multiplyScalar(I.distance)
      .add(this.target0);
    this.tan0 = fitTan(I.fit[0], I.fit[1], I.distance, this.aspect);
    this.cyl0 = toCyl(this.pos0);

    poseFrom(CROWN, this.crown);
    this.crown.target.copy(this.crown.pos).addScaledVector(this.crown.fwd, 1);
    this.crownCrop = coverFrustum(CROWN.fov, 3 / 4, this.aspect);

    poseFrom(MATCH_CUT.camera, this.aerial);
    // punto mirado por el dron: donde su eje toca el suelo (o 20 m delante)
    const fy = this.aerial.fwd.y;
    const dist = fy < -0.05 ? this.aerial.pos.y / -fy : 20;
    this.aerial.target.copy(this.aerial.pos).addScaledVector(this.aerial.fwd, dist);
    this.aerialCrop = fitPhotoFrustum(MATCH_CUT.camera.fov, this.photoAspect, this.aspect, MATCH_CUT.photo);

    // centro aproximado de la casa (para mirar a la maqueta mientras crece)
    const H = MATCH_CUT.house;
    const a = H.rotationY * DEG;
    const lx = -1.5 * H.scale;
    const lz = 0.5 * H.scale;
    this.houseCenter.set(H.position[0] + lx * Math.cos(a) + lz * Math.sin(a), 1.4 * H.scale, H.position[2] - lx * Math.sin(a) + lz * Math.cos(a));

    this.sweepA = wrapPi(this.crown.cyl.a - this.cyl0.a);
    this.sweepB = wrapPi(this.aerial.cyl.a - this.crown.cyl.a);
  }

  get photoPose() {
    return { quaternion: this.aerial.quat, fov: MATCH_CUT.camera.fov };
  }

  // Tramo A: intro → corona
  segmentA(e, settle, time, drift) {
    const { cyl0 } = this;
    const c2 = this.crown.cyl;
    const y0 = cyl0.y + settle * 1.8;
    const y = logLerp(y0 + 0.35, c2.y + 0.35, easeInOutCubic(e) * 0.82 + e * 0.18) - 0.35;
    const r = lerp(cyl0.r, c2.r, smooth(0, 1, e)) + PATH.bulge * Math.sin(Math.PI * e) ** 1.4;
    const a = cyl0.a + this.sweepA * easeInOutSine(e) + drift * 0.035 * Math.sin(time * 0.17);
    this._p.set(Math.sin(a) * r, y, Math.cos(a) * r);
    if (drift > 0) this._p.y += drift * 0.06 * Math.sin(time * 0.23 + 1.3);
    this._t.lerpVectors(this.target0, this.crown.target, smooth(0.2, 0.95, e));
    this._m.lookAt(this._p, this._t, UP);
    this._q.setFromRotationMatrix(this._m);
    this._q.slerp(this.crown.quat, smooth(0.7, 1, e));
    const tan0 = this.tan0 * (1 + settle * 0.05);
    const tanV = logLerp(tan0, this.crownCrop.tanV, smooth(0.1, 0.96, e));
    return { tanV, shiftX: 0, shiftY: 0 };
  }

  // Tramo B: corona → dron (la casa se construye mientras tanto)
  segmentB(e) {
    const c1 = this.crown.cyl;
    const c2 = this.aerial.cyl;
    const eR = 1 - (1 - e) ** 2.4; // se aleja pronto: la concha crece y no debe tragarse la cámara
    const r = logLerp(c1.r, c2.r, eR);
    // sale pronto: la casa crece por debajo de la cámara, nunca delante de ella
    const y = logLerp(c1.y + 0.35, c2.y + 0.35, 1 - (1 - e) ** 2.2) - 0.35;
    const a = c1.a + this.sweepB * easeInOutSine(e);
    this._p.set(Math.sin(a) * r, y, Math.cos(a) * r);
    // mira primero a la maqueta que crece, luego al punto de la foto
    this._t.lerpVectors(this.crown.target, this.houseCenter, smooth(0, 0.35, e));
    this._t2.copy(this._t).lerp(this.aerial.target, smooth(0.45, 1, e));
    this._m.lookAt(this._p, this._t2, UP);
    this._q.setFromRotationMatrix(this._m);
    this._q.slerp(this.aerial.quat, smooth(0.72, 1, e));
    const k = smooth(0.08, 0.96, e);
    const sh = smooth(0.7, 1, e);
    return {
      tanV: logLerp(this.crownCrop.tanV, this.aerialCrop.tanV, k),
      shiftX: this.aerialCrop.shiftX * sh,
      shiftY: this.aerialCrop.shiftY * sh,
    };
  }

  // descent/assemble 0–1, push 0–1, settle 1→0 (aterrizaje tras el loader), lock = pose exacta del corte
  update({ descent = 0, assemble = 0, push = 0, settle = 0, time = 0, reduced = false, lock = false }) {
    const cam = this.camera;
    let eA = clamp01(descent);
    let eB = clamp01(assemble);
    if (reduced) {
      eA = eA < 0.5 ? 0 : 1;
      eB = eB < 0.5 ? 0 : 1;
    }
    if (lock) {
      eA = 1;
      eB = 1;
      push = 0;
    }

    let proj;
    if (eB <= 0) {
      const drift = reduced || lock ? 0 : 1 - smooth(0, 0.15, eA);
      proj = this.segmentA(eA, settle, time, drift);
    } else {
      proj = this.segmentB(eB);
    }

    // movimiento continuo durante el fundido (zoom + alabeo + inclinación),
    // aplicado igual a la foto, que está "en el infinito": ambas capas se mueven juntas
    const pe = easeInOutSine(push);
    if (pe > 0) {
      this._q2.setFromAxisAngle(this._axisX, PATH.push.pitch * DEG * pe);
      this._q.multiply(this._q2);
      this._q2.setFromAxisAngle(this._axisZ, PATH.push.roll * DEG * pe);
      this._q.multiply(this._q2);
    }

    cam.position.copy(this._p);
    cam.quaternion.copy(this._q);
    cam.updateMatrixWorld(true);

    const tanV = proj.tanV / (1 + PATH.push.zoom * pe);
    // dirección del borde superior de la pantalla: ¿hay cielo detrás de los textos?
    this.topRayY = this._v.set(0, 0.68 * tanV + proj.shiftY, -1).normalize().applyQuaternion(this._q).y;
    setFrustum(cam, { tanV, aspect: this.aspect, shiftX: proj.shiftX, shiftY: proj.shiftY });
  }
}
