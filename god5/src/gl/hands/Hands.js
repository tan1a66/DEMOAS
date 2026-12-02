import * as THREE from 'three';
import { HandRig } from './rig.js';
import { HandMesh } from './HandMesh.js';
import { HandPoints } from './HandPoints.js';
import { Mist } from './Mist.js';
import { HandReal } from './HandReal.js';

// Coppia di mani, come nel logo: la grande in gesso bianco (aperta, palmo verso di noi,
// dita in alto) e la piccola in marmo nero, che arriva da lontano e si posa sul palmo.
// Quando devono sparire si dissolvono: la scultura si apre e resta la polvere.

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
const SMALL_START_Q = SMALL_Q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(1.1, 0.5, -0.7)));

const BIG_POS = new THREE.Vector3(0, -0.45, 0);
const SMALL_REST = new THREE.Vector3(-0.33, -0.2, 0.2);
const SMALL_START = new THREE.Vector3(-1.55, 1.1, 0.7);
const SMALL_SCALE = 0.58;

const ease = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
const smooth = (a, b, x) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

export class Hands {
  /**
   * data: { big?: {mesh, dust}, small: {mesh, dust} } dal worker
   * real: mano grande da modello reale (facoltativa) — se c'è, sostituisce quella procedurale
   */
  constructor(data, shared, real = null) {
    this.bigRig = new HandRig({ side: 1 });
    this.smallRig = new HandRig({ side: -1, child: true });
    this.real = real ? new HandReal(real, shared) : null;
    if (this.real) {
      // la polvere della mano vera usa un solo "osso": la posa della mesh nel gruppo
      this.realRig = { boneMatrices: Array.from({ length: 16 }, () => new THREE.Matrix4()) };
      this.big = this.real;
      this.bigDust = new HandPoints(this.real.sampleDust(data.small.dust.count * 1.6 | 0), this.realRig, shared);
    } else {
      this.big = new HandMesh(data.big.mesh, this.bigRig, shared, { material: 0 });
      this.bigDust = new HandPoints(data.big.dust, this.bigRig, shared);
    }
    this.small = new HandMesh(data.small.mesh, this.smallRig, shared, { material: 1 });
    this.smallDust = new HandPoints(data.small.dust, this.smallRig, shared, { child: true, rim: 0.3 });
    this.group = new THREE.Group();
    this.group.add(this.big.mesh, this.small.mesh, this.bigDust.points, this.smallDust.points);
    this.mist = new Mist(shared);
    this.bigPose = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: 1, curl: 0, thumb: 0 };
    this.smallPose = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: SMALL_SCALE, curl: 0, thumb: 0 };
    this.start = new THREE.Vector3();
    this.tmpE = new THREE.Euler();
    this.dustOnly = false;
  }

  /** Paracadute: se il browser non riesce a disegnare la scultura, le mani restano di polvere. */
  setDustOnly(on) {
    this.dustOnly = on;
  }

  /**
   * s: { approach, close, scatterBig, scatterSmall, alphaBig, alphaSmall, x, y, z, yaw, pitch, roll, scale, spread, invert }
   */
  update(s, time) {
    const g = this.group;
    g.position.set(s.x, s.y, s.z);
    this.tmpE.set(s.pitch + Math.sin(time * 0.31) * 0.015, s.yaw + Math.sin(time * 0.23) * 0.03, s.roll);
    g.quaternion.setFromEuler(this.tmpE);
    g.scale.setScalar(s.scale);
    g.updateMatrixWorld(true);

    // mano grande: respira appena, e alla fine si chiude dolcemente
    const bp = this.bigPose;
    bp.position.copy(BIG_POS);
    bp.position.y += Math.sin(time * 0.5) * 0.012;
    bp.quaternion.copy(BIG_Q);
    // aperta come nel logo: alla fine si chiude appena, per accogliere
    bp.curl = this.real ? 0.02 : 0.02 + s.close * 0.12 + Math.sin(time * 0.6) * 0.01;
    bp.thumb = this.real ? 0.05 : 0.05 + s.close * 0.3;
    this.bigRig.setPose(bp);
    if (this.real) {
      // la scansione è già nella posa del logo: va solo posata, con lo stesso respiro
      const m = this.real.mesh;
      m.position.copy(bp.position);
      m.rotation.set(0, 0, -0.1);
      m.updateMatrix();
      this.realRig.boneMatrices[0].copy(m.matrix);
    }

    // mano piccola: da lontano verso il palmo, lungo una curva
    const a = ease(Math.min(Math.max(s.approach, 0), 1));
    const sp = this.smallPose;
    this.start.copy(SMALL_START).sub(SMALL_REST).multiplyScalar(s.spread ?? 1).add(SMALL_REST);
    sp.position.lerpVectors(this.start, SMALL_REST, a);
    const arc = Math.sin(a * Math.PI);
    sp.position.x += arc * 0.35;
    sp.position.y += arc * 0.25;
    sp.position.z += arc * 0.5 + Math.sin(time * 0.7) * 0.01 * (1 - a * 0.7);
    sp.quaternion.slerpQuaternions(SMALL_START_Q, SMALL_Q, a);
    sp.curl = 0.12 + (1 - a) * 0.15 + s.close * 0.12;
    sp.thumb = 0.1 + s.close * 0.2;
    this.smallRig.setPose(sp);

    // ombra di contatto: ciascuna mano riceve l'ombra dell'altra
    this.smallRig.writeContact(g.matrixWorld, s.scale, this.big.occA, this.big.occB);
    this.bigRig.writeContact(g.matrixWorld, s.scale, this.small.occA, this.small.occB);

    // nebbia ai polsi: segue le mani, sparisce quando si dissolvono
    this.mist.update(
      { big: this.bigRig, small: this.smallRig },
      g.matrixWorld,
      { big: s.alphaBig * (1 - smooth(0.03, 0.3, s.scatterBig)), small: s.alphaSmall * (1 - smooth(0.03, 0.3, s.scatterSmall)) * s.approach },
      s.invert,
    );

    // scultura <-> polvere
    const pairs = [
      [this.big, this.bigDust, s.scatterBig, s.alphaBig],
      [this.small, this.smallDust, s.scatterSmall, s.alphaSmall],
    ];
    const light = s.invert > 0.5;
    for (const [mesh, dust, scatter, alpha] of pairs) {
      const dissolve = smooth(0.03, 0.36, scatter);
      mesh.uniforms.uDissolve.value = dissolve;
      mesh.uniforms.uAlpha.value = alpha;
      mesh.mesh.visible = !this.dustOnly && alpha > 0.003 && dissolve < 0.999;
      dust.uniforms.uScatter.value = scatter;
      const dustAlpha = this.dustOnly ? alpha : alpha * smooth(0.02, 0.22, scatter);
      dust.uniforms.uAlpha.value = dustAlpha;
      dust.points.visible = dustAlpha > 0.003;
      dust.setLightMode(light);
    }
  }
}
