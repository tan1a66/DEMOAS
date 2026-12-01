import * as THREE from 'three';
import { BONE_COUNT, buildSkeleton, jointAngle } from './skeleton.js';

const vertexShader = /* glsl */ `
  attribute vec2 aBones;
  attribute float aWeight;
  attribute vec4 aRand;
  attribute float aFade;

  uniform mat4 uBones[${BONE_COUNT}];
  uniform float uTime;
  uniform float uScatter;
  uniform float uAlpha;
  uniform float uSize;
  uniform float uRim;
  uniform float uPixelRatio;
  uniform vec2 uViewport;
  uniform vec3 uTorch;      // x, y (pixel, origine in basso), raggio
  uniform float uTorchMix;
  uniform vec3 uLightDir;

  varying float vAlpha;
  varying float vLight;

  void main() {
    mat4 ma = uBones[int(aBones.x)];
    mat4 mb = uBones[int(aBones.y)];
    vec3 p = mix((ma * vec4(position, 1.0)).xyz, (mb * vec4(position, 1.0)).xyz, aWeight);
    vec3 n = normalize(mix(mat3(ma) * normal, mat3(mb) * normal, aWeight));

    // dispersione: la mano si scioglie in polvere e si ricompone
    vec3 dir = normalize(aRand.xyz * 2.0 - 1.0 + n * 0.6);
    float s = uScatter * uScatter * (0.5 + aRand.w * 1.6);
    p += dir * s * 1.8;
    p.y += s * (0.4 + aRand.y) * 0.6;

    // respiro: un movimento minimo, vivo
    float t = uTime;
    p += vec3(
      sin(t * 0.7 + aRand.x * 31.0),
      cos(t * 0.6 + aRand.y * 27.0),
      sin(t * 0.5 + aRand.z * 23.0)
    ) * (0.0035 + uScatter * 0.05);

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;

#ifdef OCCLUDER
    // solo profondità: dischi larghi che "chiudono" la sagoma della mano piccola
    vAlpha = 0.0;
    vLight = 0.0;
    gl_PointSize = uSize * uPixelRatio * (6.0 / -mv.z) * (1.0 - min(uScatter * 3.0, 1.0));
#else
    vec3 nv = normalize(normalMatrix * n);
    vec3 vd = normalize(-mv.xyz);
    float facing = dot(nv, vd);
    float lambert = max(dot(nv, normalize(uLightDir)), 0.0);
    float rim = pow(1.0 - abs(facing), 2.2);
    float light = 0.2 + lambert * 0.8 + rim * 1.15;
    light *= mix(1.0, 0.5, step(facing, 0.0)); // il retro è più in ombra
    light = mix(light, 0.05 + rim * 2.2, uRim);  // mano "in negativo": vive del contorno

    // torcia: in apertura si vede solo ciò che la luce tocca
    vec2 sp = (gl_Position.xy / gl_Position.w * 0.5 + 0.5) * uViewport;
    float dt = length(sp - uTorch.xy) / max(uTorch.z, 1.0);
    float torch = 1.0 - smoothstep(0.0, 1.0, dt);
    light *= mix(1.0, torch * torch * 1.9 + 0.07, uTorchMix);

    vLight = light;
    vAlpha = uAlpha * aFade * (0.5 + 0.5 * aRand.w);
    float size = uSize * (0.6 + aRand.y * 1.0) * (1.0 + s * 0.6);
    gl_PointSize = size * uPixelRatio * (6.0 / -mv.z);
#endif
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uInvert;
  uniform float uGain;
  varying float vAlpha;
  varying float vLight;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
#ifdef OCCLUDER
    gl_FragColor = vec4(0.0);
#else
    float a = 1.0 - smoothstep(0.0, 0.5, d);
    a *= a;
    // sul nero: polvere di luce (additiva). Sul bianco: grafite (normale).
    vec3 lit = vec3(min(vLight * uGain, 2.0));
    float darkAlpha = a * vAlpha;
    float lightAlpha = a * vAlpha * clamp(0.3 + vLight * 0.6, 0.0, 1.0) * 1.3;
    gl_FragColor = vec4(mix(lit, vec3(0.06), uInvert), mix(darkAlpha, lightAlpha, uInvert));
#endif
  }
`;

const tmpLocal = new THREE.Matrix4();
const tmpRot = new THREE.Matrix4();
const tmpAxis = new THREE.Vector3();
const tmpScale = new THREE.Vector3();

export class HandPoints {
  /**
   * @param {object} data   uscita del worker
   * @param {object} opts   { side, child, occluder, rim }
   * @param {object} shared uniform condivise tra le due mani
   */
  constructor(data, opts, shared) {
    this.skeleton = buildSkeleton(opts);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(data.position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(data.normal, 3));
    geometry.setAttribute('aBones', new THREE.BufferAttribute(data.bones, 2));
    geometry.setAttribute('aWeight', new THREE.BufferAttribute(data.weight, 1));
    geometry.setAttribute('aRand', new THREE.BufferAttribute(data.rand, 4));
    geometry.setAttribute('aFade', new THREE.BufferAttribute(data.fade, 1));

    this.boneMatrices = Array.from({ length: BONE_COUNT }, () => new THREE.Matrix4());
    this.world = Array.from({ length: BONE_COUNT }, () => new THREE.Matrix4());
    this.offsets = this.skeleton.bones.map((b) => {
      const ph = b.parent >= 0 ? this.skeleton.bones[b.parent].head : [0, 0, 0];
      return new THREE.Vector3(b.head[0] - ph[0], b.head[1] - ph[1], b.head[2] - ph[2]);
    });
    this.unbind = this.skeleton.bones.map((b) => new THREE.Matrix4().makeTranslation(-b.head[0], -b.head[1], -b.head[2]));

    this.uniforms = {
      ...shared,
      uBones: { value: this.boneMatrices },
      uScatter: { value: 0 },
      uAlpha: { value: 1 },
      uRim: { value: opts.rim || 0 },
      uSize: { value: opts.child ? 2.4 : 2.6 },
    };
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 2;

    if (opts.occluder) {
      // scrive solo la profondità: ciò che sta dietro la mano piccola sparisce, come nel logo
      this.occluderMaterial = new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        defines: { OCCLUDER: '' },
        uniforms: { ...this.uniforms, uSize: { value: opts.occluderSize || 15 } },
        colorWrite: false,
        depthWrite: true,
        depthTest: true,
        transparent: false,
      });
      this.occluder = new THREE.Points(geometry, this.occluderMaterial);
      this.occluder.frustumCulled = false;
      this.occluder.renderOrder = 0;
    }
    this.root = new THREE.Matrix4();
  }

  /** pose: { position, quaternion, scale, curl, thumb, fingers } */
  setPose(pose) {
    tmpScale.setScalar(pose.scale);
    this.root.compose(pose.position, pose.quaternion, tmpScale);
    const bones = this.skeleton.bones;
    for (let i = 0; i < bones.length; i++) {
      const b = bones[i];
      if (b.parent < 0) {
        this.world[i].copy(this.root);
      } else {
        tmpAxis.set(b.axis[0], b.axis[1], b.axis[2]);
        tmpRot.makeRotationAxis(tmpAxis, jointAngle(b, pose));
        tmpLocal.makeTranslation(this.offsets[i].x, this.offsets[i].y, this.offsets[i].z).multiply(tmpRot);
        this.world[i].multiplyMatrices(this.world[b.parent], tmpLocal);
      }
      this.boneMatrices[i].multiplyMatrices(this.world[i], this.unbind[i]);
    }
  }

  setLightMode(isLight) {
    const blending = isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
    if (this.material.blending !== blending) this.material.blending = blending;
  }

  dispose() {
    this.points.geometry.dispose();
    this.material.dispose();
    this.occluderMaterial?.dispose();
  }
}
