import * as THREE from 'three';
import { BONE_COUNT } from './skeleton.js';

// La scultura: gesso bianco (mano grande) o marmo nero lucido (mano piccola), come nel logo.
// Luce chiave morbida, torcia (il cursore in apertura), occlusione ambientale cotta nei vertici,
// ombra di contatto dall'altra mano, dissolvenza con bordi luminosi.

export const CONTACT = 22;

const vertexShader = /* glsl */ `
  attribute vec2 aBones;
  attribute float aWeight;
  attribute float aAO;
  attribute float aFade;
  uniform mat4 uBones[${BONE_COUNT}];
  uniform vec4 uOccA[${CONTACT}];
  uniform vec4 uOccB[${CONTACT}];
  varying vec3 vWorld;
  varying vec3 vN;
  varying vec3 vBind;
  varying float vAO;
  varying float vFade;
  float capsule(vec3 p, vec4 a, vec4 b) {
    vec3 pa = p - a.xyz;
    vec3 ba = b.xyz - a.xyz;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
    return length(pa - ba * h) - mix(a.w, b.w, h);
  }
  void main() {
    mat4 ma = uBones[int(aBones.x)];
    mat4 mb = uBones[int(aBones.y)];
    vec3 p = mix((ma * vec4(position, 1.0)).xyz, (mb * vec4(position, 1.0)).xyz, aWeight);
    vec3 n = mix(mat3(ma) * normal, mat3(mb) * normal, aWeight);
    vec4 w = modelMatrix * vec4(p, 1.0);
    vWorld = w.xyz;
    vN = normalize(mat3(modelMatrix) * n);
    vBind = position;
    // ombra di contatto: l'altra mano, vicina, toglie luce
    float dmin = 10.0;
    for (int i = 0; i < ${CONTACT}; i++) dmin = min(dmin, capsule(w.xyz, uOccA[i], uOccB[i]));
    vAO = aAO * mix(0.28, 1.0, smoothstep(0.0, 0.2, dmin));
    vFade = aFade;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uKeyDir;
  uniform float uKeyAmt;
  uniform vec3 uTorchPos;
  uniform float uTorchAmt;
  uniform vec3 uBg;
  uniform float uInvert;
  uniform float uAlpha;
  uniform float uDissolve;
  uniform float uMaterial;
  varying vec3 vWorld;
  varying vec3 vN;
  varying vec3 vBind;
  varying float vAO;
  varying float vFade;

  float hash3(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise3(p);
      p = p * 2.03 + 1.7;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    // dissolvenza: la scultura si apre in polvere, con un bordo di luce (calcolata solo quando serve)
    float edge = 0.0;
    if (uDissolve > 0.001) {
      float dn = fbm3(vBind * 4.2 + 3.1);
      float th = uDissolve * 1.25 - 0.12;
      if (dn < th) discard;
      edge = 1.0 - smoothstep(0.0, 0.05, dn - th);
    }
    // il polso si sgretola, invece di sfumare (niente sagome scure davanti all'altra mano)
    if (vFade < 0.995) {
      float crumble = fbm3(vBind * 7.0 + 11.0);
      if (crumble > vFade * 0.95 + 0.04) discard;
      edge = max(edge, (1.0 - smoothstep(0.0, 0.04, vFade * 0.95 + 0.04 - crumble)) * 0.5);
    }

    // la normale viene dal campo (sempre verso l'esterno): nessun ribaltamento per le facce piegate
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vWorld);
    float NdV = clamp(dot(N, V), 0.0, 1.0);

    float ao = vAO;

    vec3 L = normalize(uKeyDir);
    float key = max((dot(N, L) + 0.35) / 1.35, 0.0);
    key *= key;
    vec3 tv = uTorchPos - vWorld;
    float td = length(tv);
    vec3 Lt = tv / td;
    float fall = uTorchAmt * 1.7 / (1.0 + td * td * 1.3);
    float torch = max(dot(N, Lt), 0.0);
    torch = pow(torch, 1.3) * fall;
    float sky = 0.5 + 0.5 * N.y;
    float rim = pow(1.0 - NdV, 3.0);

    // gesso: bianco opaco, grana minima, ombre morbide
    float grain = noise3(vBind * 60.0) * 0.6 + noise3(vBind * 130.0) * 0.4;
    vec3 plaster = vec3(0.86 + grain * 0.07);
    vec3 cPlaster = plaster * (ao * (0.05 + sky * 0.12) * uKeyAmt + key * uKeyAmt * mix(0.45, 1.0, ao) * 0.95 + torch * ao);
    cPlaster += rim * (0.14 * uKeyAmt + fall * 0.22) * (1.0 - uInvert);
    cPlaster *= mix(1.0, 1.0 - rim * 0.45, uInvert);

    // marmo nero: base profonda, riflessi di due "finestre" di luce e un'evidenza netta
    vec3 R = reflect(-V, N);
    float env = smoothstep(0.35, 0.9, R.y) * 0.9
      + smoothstep(0.7, 0.97, dot(R, normalize(vec3(-0.85, 0.25, 0.55)))) * 0.8
      + smoothstep(0.8, 0.99, dot(R, normalize(vec3(0.9, -0.1, 0.45)))) * 0.45;
    float fres = 0.06 + 0.94 * pow(1.0 - NdV, 3.0);
    float spec = pow(max(dot(N, normalize(L + V)), 0.0), 120.0) * 1.8;
    float specT = pow(max(dot(N, normalize(Lt + V)), 0.0), 70.0) * fall * 1.8;
    vec3 cMarble = vec3(0.02) * (key * uKeyAmt + torch + 0.35) * ao
      + vec3(env * fres * 1.1 * uKeyAmt + spec * uKeyAmt + specT) * mix(0.45, 1.0, ao);

    vec3 col = mix(cPlaster, cMarble, uMaterial);
    col = mix(uBg, col, clamp(uAlpha, 0.0, 1.0));
    col = mix(col, mix(vec3(1.0), vec3(0.06), uInvert), edge * uAlpha);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export class HandMesh {
  constructor(data, rig, shared, { material = 0 } = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(data.position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(data.normal, 3));
    g.setAttribute('aBones', new THREE.BufferAttribute(data.bones, 2));
    g.setAttribute('aWeight', new THREE.BufferAttribute(data.weight, 1));
    g.setAttribute('aAO', new THREE.BufferAttribute(data.ao, 1));
    g.setAttribute('aFade', new THREE.BufferAttribute(data.fade, 1));
    g.setIndex(new THREE.BufferAttribute(data.index, 1));
    this.occA = Array.from({ length: CONTACT }, () => new THREE.Vector4(0, 0, 100, 0));
    this.occB = Array.from({ length: CONTACT }, () => new THREE.Vector4(0, 0, 100, 0));
    this.uniforms = {
      uTime: shared.uTime,
      uKeyDir: shared.uKeyDir,
      uKeyAmt: shared.uKeyAmt,
      uTorchPos: shared.uTorchPos,
      uTorchAmt: shared.uTorchAmt,
      uBg: shared.uBg,
      uInvert: shared.uInvert,
      uBones: { value: rig.boneMatrices },
      uAlpha: { value: 1 },
      uDissolve: { value: 0 },
      uMaterial: { value: material },
      uOccA: { value: this.occA },
      uOccB: { value: this.occB },
    };
    this.material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: this.uniforms, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
  }
}
