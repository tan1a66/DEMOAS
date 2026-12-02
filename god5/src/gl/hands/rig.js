import * as THREE from 'three';
import { BONE_COUNT, buildSkeleton, jointAngle } from './skeleton.js';

const tmpLocal = new THREE.Matrix4();
const tmpRot = new THREE.Matrix4();
const tmpAxis = new THREE.Vector3();
const tmpScale = new THREE.Vector3();
const va = new THREE.Vector3();
const vb = new THREE.Vector3();

// Ossa della mano: posa -> matrici di skinning, condivise da scultura e polvere.
export class HandRig {
  constructor(opts) {
    this.skeleton = buildSkeleton(opts);
    this.boneMatrices = Array.from({ length: BONE_COUNT }, () => new THREE.Matrix4());
    this.world = Array.from({ length: BONE_COUNT }, () => new THREE.Matrix4());
    this.root = new THREE.Matrix4();
    this.scale = 1;
    this.offsets = this.skeleton.bones.map((b) => {
      const ph = b.parent >= 0 ? this.skeleton.bones[b.parent].head : [0, 0, 0];
      return new THREE.Vector3(b.head[0] - ph[0], b.head[1] - ph[1], b.head[2] - ph[2]);
    });
    this.unbind = this.skeleton.bones.map((b) => new THREE.Matrix4().makeTranslation(-b.head[0], -b.head[1], -b.head[2]));
    // capsule per l'ombra di contatto sull'altra mano (senza il polso)
    this.contact = this.skeleton.prims.filter((p) => p.b[0] > -1);
  }

  /** pose: { position, quaternion, scale, curl, thumb, fingers } */
  setPose(pose) {
    this.scale = pose.scale;
    tmpScale.setScalar(pose.scale);
    this.root.compose(pose.position, pose.quaternion, tmpScale);
    const bones = this.skeleton.bones;
    for (let i = 0; i < bones.length; i++) {
      const b = bones[i];
      if (b.parent < 0) this.world[i].copy(this.root);
      else {
        tmpAxis.set(b.axis[0], b.axis[1], b.axis[2]);
        tmpRot.makeRotationAxis(tmpAxis, jointAngle(b, pose));
        tmpLocal.makeTranslation(this.offsets[i].x, this.offsets[i].y, this.offsets[i].z).multiply(tmpRot);
        this.world[i].multiplyMatrices(this.world[b.parent], tmpLocal);
      }
      this.boneMatrices[i].multiplyMatrices(this.world[i], this.unbind[i]);
    }
  }

  /** Capsule nello spazio del mondo (xyz + raggio), per l'ombra di contatto. */
  writeContact(matrixWorld, groupScale, outA, outB) {
    const s = this.scale * groupScale;
    this.contact.forEach((p, i) => {
      const m = this.boneMatrices[p.bone];
      va.fromArray(p.a).applyMatrix4(m).applyMatrix4(matrixWorld);
      vb.fromArray(p.b).applyMatrix4(m).applyMatrix4(matrixWorld);
      outA[i].set(va.x, va.y, va.z, p.r0 * s);
      outB[i].set(vb.x, vb.y, vb.z, p.r1 * s);
    });
  }
}
