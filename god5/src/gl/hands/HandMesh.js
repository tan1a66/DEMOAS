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
  varying vec3 vBindN;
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
    vBindN = normal;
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
  uniform float uDetail;
  uniform vec4 uFK[5];
  uniform vec4 uFD[5];
  uniform vec4 uFJ[5];
  uniform vec4 uPL[18];
  uniform vec4 uPLu[18];
  varying vec3 vWorld;
  varying vec3 vN;
  varying vec3 vBind;
  varying vec3 vBindN;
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
    // la normale viene dal campo (sempre verso l'esterno): nessun ribaltamento per le facce piegate
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vWorld);
    float NdV = clamp(dot(N, V), 0.0, 1.0);
    float ao = vAO;

    // pieghe della pelle sul lato del palmo: falangi, base delle dita, linee della mano
    float crease = 0.0;
    if (uDetail > 0.5) {
      float palmSide = smoothstep(-0.1, -0.6, vBindN.y);
      if (palmSide > 0.0) {
        for (int f = 0; f < 5; f++) {
          vec3 rel = vBind - uFK[f].xyz;
          float t = dot(rel, uFD[f].xyz);
          float lat = length(rel - uFD[f].xyz * t);
          float on = 1.0 - smoothstep(uFK[f].w * 1.0, uFK[f].w * 1.45, lat);
          // alla base del dito una piega larga, alle articolazioni due pieghe vicine e sottili
          float c = exp(-pow((t - uFJ[f].x) / 0.013, 2.0)) * 0.55
                  + exp(-pow((t - uFJ[f].y + 0.008) / 0.006, 2.0)) * 0.7
                  + exp(-pow((t - uFJ[f].y - 0.01) / 0.005, 2.0)) * 0.45
                  + exp(-pow((t - uFJ[f].z) / 0.006, 2.0)) * 0.55;
          crease = max(crease, c * on);
        }
        for (int i = 0; i < 18; i++) {
          vec2 pa = vBind.xz - uPL[i].xy;
          vec2 ba = uPL[i].zw - uPL[i].xy;
          float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
          float d = length(pa - ba * h);
          float u = mix(uPLu[i].x, uPLu[i].y, h);
          float taper = sin(3.14159 * clamp(u, 0.0, 1.0));
          float w = uPLu[i].w * (0.55 + 0.45 * taper);
          crease = max(crease, exp(-pow(d / w, 2.0)) * uPLu[i].z * pow(taper, 0.6));
        }
        // le pieghe non sono tracciate col righello: intensità irregolare
        crease *= palmSide * (0.55 + 0.6 * noise3(vBind * 28.0));
      }
    }

    vec3 L = normalize(uKeyDir);
    float ndl = dot(N, L);
    float diff = pow(max((ndl + 0.45) / 1.45, 0.0), 1.7);
    float sss = exp(-pow(ndl / 0.4, 2.0)) * 0.1;          // luce che "passa" ai bordi, come nella pelle
    vec3 tv = uTorchPos - vWorld;
    float td = length(tv);
    vec3 Lt = tv / td;
    float fall = uTorchAmt * 1.7 / (1.0 + td * td * 1.3);
    float torch = pow(max(dot(N, Lt), 0.0), 1.3) * fall;
    float sky = 0.5 + 0.5 * N.y;
    float rim = pow(1.0 - NdV, 3.0);
    float sheen = pow(max(dot(N, normalize(L + V)), 0.0), 24.0) * 0.12 * uKeyAmt
                + pow(max(dot(N, normalize(Lt + V)), 0.0), 20.0) * 0.18 * fall;

    // gesso / pelle: bianco opaco con grana, pieghe, ombre morbide
    float grain = noise3(vBind * 60.0) * 0.6 + noise3(vBind * 140.0) * 0.4;
    float base = (0.82 + grain * 0.07) * (1.0 - crease * 0.26);
    vec3 cPlaster = vec3(base) * (ao * (0.05 + sky * 0.1) * uKeyAmt + (diff * 0.95 + sss) * uKeyAmt * mix(0.5, 1.0, ao) + torch * ao)
                  + vec3(sheen) * ao * (1.0 - crease * 0.6);
    // i bordi si sciolgono nel buio (chiaroscuro): niente sagoma ritagliata
    float melt = smoothstep(0.0, 0.45, NdV);
    cPlaster *= mix(1.0, melt, 0.85 * (1.0 - uInvert));
    cPlaster += rim * fall * 0.12 * (1.0 - uInvert);
    cPlaster *= mix(1.0, 1.0 - rim * 0.4, uInvert);

    // marmo nero: base profonda, riflessi di due "finestre" di luce e un'evidenza netta
    vec3 R = reflect(-V, N);
    float env = smoothstep(0.35, 0.9, R.y) * 0.9
      + smoothstep(0.7, 0.97, dot(R, normalize(vec3(-0.85, 0.25, 0.55)))) * 0.8
      + smoothstep(0.8, 0.99, dot(R, normalize(vec3(0.9, -0.1, 0.45)))) * 0.45;
    float fres = 0.06 + 0.94 * pow(1.0 - NdV, 3.0);
    float spec = pow(max(dot(N, normalize(L + V)), 0.0), 120.0) * 1.8;
    float specT = pow(max(dot(N, normalize(Lt + V)), 0.0), 70.0) * fall * 1.8;
    vec3 cMarble = vec3(0.02) * (max(ndl, 0.0) * uKeyAmt + torch + 0.35) * ao
      + vec3(env * fres * 1.1 * uKeyAmt + spec * uKeyAmt + specT) * mix(0.45, 1.0, ao);

    vec3 col = mix(cPlaster, cMarble, uMaterial);
    // il polso sfuma nel fondo, senza bordo. La mano piccola, che può passare sopra la grande,
    // sfuma "a grana" (pixel che spariscono) così dietro si vede la mano grande, non una macchia.
    float fade = smoothstep(0.0, 1.0, vFade);
    if (uMaterial > 0.5) {
      float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      if (fade < ign) discard;
    }
    col = mix(uBg, col, clamp(uAlpha * fade, 0.0, 1.0));
    col = mix(col, mix(vec3(1.0), vec3(0.06), uInvert), edge * uAlpha);
    gl_FragColor = vec4(col, 1.0);
  }
`;

// Pieghe della pelle (spazio di riferimento della mano): base, falangi e linee del palmo.
function creaseUniforms(sk) {
  const b = sk.bones;
  const v = (p) => new THREE.Vector3(...p);
  const FK = [];
  const FD = [];
  const FJ = [];
  const fingerR = (bone) => sk.prims.find((p) => p.bone === bone).r0;
  for (let f = 0; f < 4; f++) {
    const k = v(b[1 + 3 * f].head);
    const pip = v(b[2 + 3 * f].head);
    const dip = v(b[3 + 3 * f].head);
    const d = pip.clone().sub(k).normalize();
    const tP = pip.distanceTo(k);
    FK.push(new THREE.Vector4(k.x, k.y, k.z, fingerR(1 + 3 * f)));
    FD.push(new THREE.Vector4(d.x, d.y, d.z, 0));
    FJ.push(new THREE.Vector4(tP * 0.3, tP, tP + dip.distanceTo(pip), 0));
  }
  {
    const cmc = v(b[13].head);
    const mcp = v(b[14].head);
    const ip = v(b[15].head);
    const d = mcp.clone().sub(cmc).normalize();
    const tM = mcp.distanceTo(cmc);
    FK.push(new THREE.Vector4(cmc.x, cmc.y, cmc.z, fingerR(14) * 1.1));
    FD.push(new THREE.Vector4(d.x, d.y, d.z, 0));
    FJ.push(new THREE.Vector4(tM, tM + ip.distanceTo(mcp), -1, 0));
  }
  // linee del palmo come curve morbide (Bézier quadratiche campionate), più sottili alle estremità
  const z = sk.side;
  const lines = [
    // [inizio, controllo, fine, intensità, larghezza]
    [[0.23, -0.4], [0.31, -0.05], [0.31, 0.22], 0.75, 0.011], // cuore
    [[0.17, 0.31], [0.05, 0.02], [-0.06, -0.3], 0.7, 0.01], // testa
    [[0.17, 0.32], [-0.02, 0.24], [-0.36, 0.13], 0.8, 0.012], // vita
  ];
  const PL = [];
  const PLu = [];
  const bez = (a, c, b, t) => [
    (1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0],
    (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1],
  ];
  lines.forEach(([a, c, b, k, w]) => {
    for (let i = 0; i < 6; i++) {
      const p0 = bez(a, c, b, i / 6);
      const p1 = bez(a, c, b, (i + 1) / 6);
      PL.push(new THREE.Vector4(p0[0], p0[1] * z, p1[0], p1[1] * z));
      PLu.push(new THREE.Vector4(i / 6, (i + 1) / 6, k, w));
    }
  });
  return { uFK: { value: FK }, uFD: { value: FD }, uFJ: { value: FJ }, uPL: { value: PL }, uPLu: { value: PLu } };
}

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
      uDetail: { value: material === 0 ? 1 : 0 },
      ...creaseUniforms(rig.skeleton),
    };
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: this.uniforms,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
  }
}
