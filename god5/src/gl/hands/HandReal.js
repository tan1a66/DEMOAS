import * as THREE from 'three';
import { CONTACT } from './HandMesh.js';

// La mano grande da un modello reale (scansione): stesso gesso della scena, ma con il rilievo
// vero della pelle (mappa delle normali) e le sue pieghe (pelle in bianco e nero + occlusione).
// Modello: "Female hand" di deep3dstudio (Sketchfab), CC BY-NC 4.0 — vedi README.

const vertexShader = /* glsl */ `
  attribute vec4 tangent;
  attribute float aFade;
  uniform vec4 uOccA[${CONTACT}];
  uniform vec4 uOccB[${CONTACT}];
  varying vec3 vWorld;
  varying vec3 vN;
  varying vec3 vT;
  varying vec3 vB;
  varying vec2 vUv;
  varying vec3 vObj;
  varying float vFade;
  varying float vContact;
  float capsule(vec3 p, vec4 a, vec4 b) {
    vec3 pa = p - a.xyz;
    vec3 ba = b.xyz - a.xyz;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
    return length(pa - ba * h) - mix(a.w, b.w, h);
  }
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    mat3 m = mat3(modelMatrix);
    vN = normalize(m * normal);
    vT = normalize(m * tangent.xyz);
    vB = cross(vN, vT) * tangent.w;
    vUv = uv;
    vObj = position;
    vFade = aFade;
    float dmin = 10.0;
    for (int i = 0; i < ${CONTACT}; i++) dmin = min(dmin, capsule(w.xyz, uOccA[i], uOccB[i]));
    vContact = mix(0.3, 1.0, smoothstep(0.0, 0.2, dmin));
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uAlbedo;
  uniform sampler2D uNormal;
  uniform vec3 uKeyDir;
  uniform float uKeyAmt;
  uniform vec3 uTorchPos;
  uniform float uTorchAmt;
  uniform vec3 uBg;
  uniform float uInvert;
  uniform float uAlpha;
  uniform float uDissolve;
  varying vec3 vWorld;
  varying vec3 vN;
  varying vec3 vT;
  varying vec3 vB;
  varying vec2 vUv;
  varying vec3 vObj;
  varying float vFade;
  varying float vContact;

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
    float edge = 0.0;
    if (uDissolve > 0.001) {
      float dn = fbm3(vObj * 4.2 + 3.1);
      float th = uDissolve * 1.25 - 0.12;
      if (dn < th) discard;
      edge = 1.0 - smoothstep(0.0, 0.05, dn - th);
    }

    // rilievo vero della pelle
    vec3 tn = texture2D(uNormal, vUv).xyz * 2.0 - 1.0;
    vec3 N = normalize(normalize(vT) * tn.x + normalize(vB) * tn.y + normalize(vN) * tn.z);
    vec3 Ng = normalize(vN);
    vec3 V = normalize(cameraPosition - vWorld);
    if (dot(Ng, V) < 0.0) { N = -N; Ng = -Ng; }
    float NdV = clamp(dot(N, V), 0.0, 1.0);
    float NgdV = clamp(dot(Ng, V), 0.0, 1.0);

    float albedo = texture2D(uAlbedo, vUv).r;
    float ao = vContact;

    vec3 L = normalize(uKeyDir);
    float ndl = dot(N, L);
    float diff = pow(max((ndl + 0.45) / 1.45, 0.0), 1.7);
    float sss = exp(-pow(ndl / 0.4, 2.0)) * 0.1;
    vec3 tv = uTorchPos - vWorld;
    float td = length(tv);
    vec3 Lt = tv / td;
    float fall = uTorchAmt * 1.7 / (1.0 + td * td * 1.3);
    float torch = pow(max(dot(N, Lt), 0.0), 1.3) * fall;
    float sky = 0.5 + 0.5 * N.y;
    float rim = pow(1.0 - NgdV, 3.0);
    float sheen = pow(max(dot(N, normalize(L + V)), 0.0), 26.0) * 0.12 * uKeyAmt
                + pow(max(dot(N, normalize(Lt + V)), 0.0), 22.0) * 0.18 * fall;

    float base = min(albedo, 1.1) * 1.02;
    vec3 col = vec3(base) * (ao * (0.05 + sky * 0.1) * uKeyAmt + (diff * 0.95 + sss) * uKeyAmt * mix(0.5, 1.0, ao) + torch * ao)
             + vec3(sheen) * ao;
    // i bordi si sciolgono nel buio (chiaroscuro)
    float melt = smoothstep(0.0, 0.45, NgdV);
    col *= mix(1.0, melt, 0.85 * (1.0 - uInvert));
    col += rim * fall * 0.12 * (1.0 - uInvert);
    col *= mix(1.0, 1.0 - rim * 0.4, uInvert);

    float fade = smoothstep(0.0, 1.0, vFade);
    col = mix(uBg, col, clamp(uAlpha * fade, 0.0, 1.0));
    col = mix(col, mix(vec3(1.0), vec3(0.06), uInvert), edge * uAlpha);
    gl_FragColor = vec4(col, 1.0);
  }
`;

/** Carica geometria e texture preparate da scripts/process-hand.py. */
export async function loadRealHand({ binUrl, albedoUrl, normalUrl, meta }) {
  const loader = new THREE.TextureLoader();
  const [buf, albedo, normal] = await Promise.all([
    fetch(binUrl).then((r) => {
      if (!r.ok) throw new Error(`mano: ${r.status}`);
      return r.arrayBuffer();
    }),
    loader.loadAsync(albedoUrl),
    loader.loadAsync(normalUrl),
  ]);
  const floats = 3 + 3 + 4 + 2 + 1;
  if (buf.byteLength !== meta.count * floats * 4 + meta.indices * 2) throw new Error('mano: file inatteso');
  const n = meta.count;
  let o = 0;
  const take = (k) => {
    const a = new Float32Array(buf, o, n * k);
    o += n * k * 4;
    return a;
  };
  const data = {
    position: take(3),
    normal: take(3),
    tangent: take(4),
    uv: take(2),
    fade: take(1),
    index: new Uint16Array(buf, o, meta.indices),
  };
  for (const t of [albedo, normal]) {
    t.colorSpace = THREE.NoColorSpace;
    t.flipY = false; // glTF
    t.anisotropy = 8;
    t.needsUpdate = true;
  }
  return { data, albedo, normal };
}

export class HandReal {
  constructor(real, shared) {
    const { data } = real;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(data.position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(data.normal, 3));
    g.setAttribute('tangent', new THREE.BufferAttribute(data.tangent, 4));
    g.setAttribute('uv', new THREE.BufferAttribute(data.uv, 2));
    g.setAttribute('aFade', new THREE.BufferAttribute(data.fade, 1));
    g.setIndex(new THREE.BufferAttribute(data.index, 1));
    this.data = data;
    this.occA = Array.from({ length: CONTACT }, () => new THREE.Vector4(0, 0, 100, 0));
    this.occB = Array.from({ length: CONTACT }, () => new THREE.Vector4(0, 0, 100, 0));
    this.uniforms = {
      uKeyDir: shared.uKeyDir,
      uKeyAmt: shared.uKeyAmt,
      uTorchPos: shared.uTorchPos,
      uTorchAmt: shared.uTorchAmt,
      uBg: shared.uBg,
      uInvert: shared.uInvert,
      uAlbedo: { value: real.albedo },
      uNormal: { value: real.normal },
      uAlpha: { value: 1 },
      uDissolve: { value: 0 },
      uOccA: { value: this.occA },
      uOccB: { value: this.occB },
    };
    this.material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: this.uniforms, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
  }

  /** Polvere per la dissolvenza: punti sulla superficie, in proporzione all'area dei triangoli. */
  sampleDust(count) {
    const { position: P, normal: Nm, fade: F, index: I } = this.data;
    const tris = I.length / 3;
    const cdf = new Float32Array(tris);
    let acc = 0;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    for (let t = 0; t < tris; t++) {
      a.fromArray(P, I[t * 3] * 3);
      b.fromArray(P, I[t * 3 + 1] * 3);
      c.fromArray(P, I[t * 3 + 2] * 3);
      acc += b.sub(a).cross(c.sub(a)).length() * 0.5;
      cdf[t] = acc;
    }
    const position = new Float32Array(count * 3);
    const normal = new Float32Array(count * 3);
    const bones = new Float32Array(count * 2);
    const weight = new Float32Array(count);
    const rand = new Float32Array(count * 4);
    const fade = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const r = Math.random() * acc;
      let lo = 0;
      let hi = tris - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (cdf[mid] < r) lo = mid + 1;
        else hi = mid;
      }
      let u = Math.random();
      let v = Math.random();
      if (u + v > 1) {
        u = 1 - u;
        v = 1 - v;
      }
      const w = 1 - u - v;
      const [i0, i1, i2] = [I[lo * 3], I[lo * 3 + 1], I[lo * 3 + 2]];
      for (let k = 0; k < 3; k++) {
        position[i * 3 + k] = P[i0 * 3 + k] * w + P[i1 * 3 + k] * u + P[i2 * 3 + k] * v;
        normal[i * 3 + k] = Nm[i0 * 3 + k] * w + Nm[i1 * 3 + k] * u + Nm[i2 * 3 + k] * v;
      }
      fade[i] = F[i0] * w + F[i1] * u + F[i2] * v;
      for (let k = 0; k < 4; k++) rand[i * 4 + k] = Math.random();
    }
    return { count, position, normal, bones, weight, rand, fade };
  }
}
