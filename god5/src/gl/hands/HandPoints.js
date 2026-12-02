import * as THREE from 'three';
import { BONE_COUNT } from './skeleton.js';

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

export class HandPoints {
  /**
   * @param {object} data   uscita del worker
   * @param {import('./rig.js').HandRig} rig ossa condivise con la scultura
   * @param {object} shared uniform condivise
   * @param {object} opts   { child, rim }
   */
  constructor(data, rig, shared, opts = {}) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(data.position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(data.normal, 3));
    geometry.setAttribute('aBones', new THREE.BufferAttribute(data.bones, 2));
    geometry.setAttribute('aWeight', new THREE.BufferAttribute(data.weight, 1));
    geometry.setAttribute('aRand', new THREE.BufferAttribute(data.rand, 4));
    geometry.setAttribute('aFade', new THREE.BufferAttribute(data.fade, 1));
    this.uniforms = {
      ...shared,
      uBones: { value: rig.boneMatrices },
      uScatter: { value: 0 },
      uAlpha: { value: 1 },
      uRim: { value: opts.rim || 0 },
      uSize: { value: opts.child ? 2.2 : 2.4 },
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
  }

  setLightMode(isLight) {
    const blending = isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
    if (this.material.blending !== blending) this.material.blending = blending;
  }
}
