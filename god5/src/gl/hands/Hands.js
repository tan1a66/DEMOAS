import * as THREE from 'three';
import { HandPoints } from './HandPoints.js';

// Coppia di mani: la grande (aperta, palmo verso di noi, dita in alto, come nel logo)
// e la piccola, che arriva da lontano e si posa sul palmo con le dita verso il basso.

const basis = (x, y, z) => {
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...z));
  return new THREE.Quaternion().setFromRotationMatrix(m);
};

// mano grande: dita (+X mano) in alto, palmo (-Y mano) verso la camera, pollice a sinistra
const BIG_Q = basis([0, 1, 0], [0, 0, -1], [-1, 0, 0]).premultiply(
  new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -0.1),
);
// mano piccola (specchiata): dita in basso a destra, dorso verso di noi, pollice in alto a destra
const SMALL_DIR = new THREE.Vector3(0.55, -0.835, 0).normalize();
const SMALL_Q = (() => {
  const x = SMALL_DIR.clone();
  const y = new THREE.Vector3(0, 0, 1);
  const z = new THREE.Vector3().crossVectors(x, y);
  return basis(x.toArray(), y.toArray(), z.toArray());
})();
const SMALL_START_Q = SMALL_Q.clone().multiply(
  new THREE.Quaternion().setFromEuler(new THREE.Euler(1.1, 0.5, -0.7)),
);

const BIG_POS = new THREE.Vector3(0, -0.45, 0);
const SMALL_REST = new THREE.Vector3(-0.33, -0.2, 0.25);
const SMALL_START = new THREE.Vector3(-1.55, 1.1, 0.7);
const SMALL_SCALE = 0.58;

const ease = (t) => -(Math.cos(Math.PI * t) - 1) / 2;

export class Hands {
  constructor(bigData, smallData, shared) {
    this.big = new HandPoints(bigData, { side: 1 }, shared);
    this.small = new HandPoints(smallData, { side: -1, child: true, occluder: true, rim: 0.72 }, shared);
    // la mano piccola non si nasconde da sola: niente test di profondità per le sue particelle
    this.small.material.depthTest = false;
    this.group = new THREE.Group();
    this.group.add(this.small.occluder, this.big.points, this.small.points);
    this.bigPose = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: 1, curl: 0, thumb: 0 };
    this.smallPose = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: SMALL_SCALE, curl: 0, thumb: 0 };
    this.tmpQ = new THREE.Quaternion();
    this.start = new THREE.Vector3();
    this.tmpE = new THREE.Euler();
  }

  /**
   * s: { approach, close, scatterBig, scatterSmall, alphaBig, alphaSmall, x, y, z, yaw, pitch, roll, scale, invert }
   */
  update(s, time) {
    const g = this.group;
    g.position.set(s.x, s.y, s.z);
    this.tmpE.set(s.pitch + Math.sin(time * 0.31) * 0.015, s.yaw + Math.sin(time * 0.23) * 0.03, s.roll);
    g.quaternion.setFromEuler(this.tmpE);
    g.scale.setScalar(s.scale);

    // mano grande: respira appena, e alla fine si chiude dolcemente
    const bp = this.bigPose;
    bp.position.copy(BIG_POS);
    bp.position.y += Math.sin(time * 0.5) * 0.012;
    bp.quaternion.copy(BIG_Q);
    bp.curl = 0.02 + s.close * 0.26 + Math.sin(time * 0.6) * 0.01;
    bp.thumb = 0.05 + s.close * 0.45;
    this.big.setPose(bp);

    // mano piccola: da lontano verso il palmo, lungo una curva
    const a = ease(Math.min(Math.max(s.approach, 0), 1));
    const sp = this.smallPose;
    // su schermi stretti la mano piccola parte più vicina, per restare nell'inquadratura
    this.start.copy(SMALL_START).sub(SMALL_REST).multiplyScalar(s.spread ?? 1).add(SMALL_REST);
    sp.position.lerpVectors(this.start, SMALL_REST, a);
    const arc = Math.sin(a * Math.PI);
    sp.position.x += arc * 0.35;
    sp.position.y += arc * 0.25;
    sp.position.z += arc * 0.5 + Math.sin(time * 0.7) * 0.01 * (1 - a * 0.7);
    sp.quaternion.slerpQuaternions(SMALL_START_Q, SMALL_Q, a);
    sp.curl = 0.12 + (1 - a) * 0.15 + s.close * 0.12;
    sp.thumb = 0.1 + s.close * 0.2;
    this.small.setPose(sp);

    this.big.material.uniforms.uScatter.value = s.scatterBig;
    this.small.material.uniforms.uScatter.value = s.scatterSmall;
    this.big.material.uniforms.uAlpha.value = s.alphaBig;
    this.small.material.uniforms.uAlpha.value = s.alphaSmall;
    this.big.points.visible = s.alphaBig > 0.002;
    this.small.points.visible = s.alphaSmall > 0.002;
    this.small.occluder.visible = this.small.points.visible && s.alphaSmall > 0.3 && s.scatterSmall < 0.3;
    const light = s.invert > 0.5;
    this.big.setLightMode(light);
    this.small.setLightMode(light);
  }
}
