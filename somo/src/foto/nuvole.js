// Nuvole volumetriche: uno strato di cumuli calcolato a ogni fotogramma (raymarching a mezza risoluzione).
// Sopra le tappe lo strato si apre (copertura bassa), tra una tappa e l'altra diventa un mare di nuvole.
// La luce: sole basso del tramonto (Beer-Lambert, fase di Henyey-Greenstein, effetto "polvere" sui bordi).
import * as THREE from 'three';

// ───────────────────────────── rumore 3D ripetibile (calcolato al caricamento, ~0,5 s)

function hash(x, y, z, s) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440670441) ^ Math.imul(s, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const GRAD = [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]];
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);

function perlin(x, y, z, P, s) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = fade(xf), v = fade(yf), w = fade(zf);
  let r = 0;
  for (let c = 0; c < 8; c++) {
    const dx = c & 1, dy = (c >> 1) & 1, dz = (c >> 2) & 1;
    const g = GRAD[Math.floor(hash(((xi + dx) % P + P) % P, ((yi + dy) % P + P) % P, ((zi + dz) % P + P) % P, s) * 12)];
    const d = g[0] * (xf - dx) + g[1] * (yf - dy) + g[2] * (zf - dz);
    r += d * (dx ? u : 1 - u) * (dy ? v : 1 - v) * (dz ? w : 1 - w);
  }
  return r;
}

function worleyCelle(C, s) {
  const p = new Float32Array(C * C * C * 3);
  for (let i = 0; i < C * C * C; i++) {
    p[i * 3] = hash(i, 1, 7, s); p[i * 3 + 1] = hash(i, 2, 9, s); p[i * 3 + 2] = hash(i, 3, 5, s);
  }
  return p;
}
function worley(x, y, z, C, punti) {
  // x, y, z in [0, 1)
  const fx = x * C, fy = y * C, fz = z * C;
  const cx = Math.floor(fx), cy = Math.floor(fy), cz = Math.floor(fz);
  let m = 9;
  for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const ax = cx + i, ay = cy + j, az = cz + k;
    const wx = ((ax % C) + C) % C, wy = ((ay % C) + C) % C, wz = ((az % C) + C) % C;
    const q = (wz * C * C + wy * C + wx) * 3;
    const dx = ax + punti[q] - fx, dy = ay + punti[q + 1] - fy, dz = az + punti[q + 2] - fz;
    const d = dx * dx + dy * dy + dz * dz;
    if (d < m) m = d;
  }
  return 1 - Math.min(1, Math.sqrt(m));
}

export function rumoreNuvole(N = 64) {
  const dati = new Uint8Array(N * N * N * 4);
  const W = [4, 8, 16].map((c, i) => ({ c, p: worleyCelle(c, 11 + i) }));
  const D = [4, 8, 16].map((c, i) => ({ c, p: worleyCelle(c, 31 + i) }));
  let k = 0;
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, w = z / N;
    // perlin fbm (periodo 4, 8, 16)
    let pf = 0, a = 1, somma = 0;
    for (const P of [4, 8, 16]) { pf += perlin(u * P, v * P, w * P, P, 3) * a; somma += a; a *= 0.5; }
    pf = THREE.MathUtils.clamp(pf / somma * 1.4 + 0.5, 0, 1);
    const wf = worley(u, v, w, W[0].c, W[0].p) * 0.625 + worley(u, v, w, W[1].c, W[1].p) * 0.25 + worley(u, v, w, W[2].c, W[2].p) * 0.125;
    // perlin-worley: perlin "gonfiato" dalle celle di worley (forme a cavolfiore)
    const pw = THREE.MathUtils.clamp((pf - (wf - 1)) / (1 - (wf - 1)) , 0, 1);
    const det = worley(u, v, w, D[0].c, D[0].p) * 0.625 + worley(u, v, w, D[1].c, D[1].p) * 0.25 + worley(u, v, w, D[2].c, D[2].p) * 0.125;
    dati[k++] = Math.round(THREE.MathUtils.clamp((pw - 0.35) / 0.6, 0, 1) * 255);
    dati[k++] = Math.round(det * 255);
    dati[k++] = Math.round(wf * 255);
    dati[k++] = 255;
  }
  const t = new THREE.Data3DTexture(dati, N, N, N);
  t.format = THREE.RGBAFormat;
  t.type = THREE.UnsignedByteType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

// ───────────────────────────── GLSL condiviso (nuvole e ombre delle nuvole sul terreno)

export const MAX_TAPPE = 4;
export const GLSL_DENSITA = /* glsl */ `
uniform sampler3D uRumore;
uniform float uBase, uCima, uCopertura, uScala, uTempo;
uniform vec4 uTappe[${MAX_TAPPE}];      // x, z, mezza larghezza, mezza profondità del varco (forma a rettangolo arrotondato)
uniform vec4 uTappeC[${MAX_TAPPE}];     // copertura dentro, copertura del bordo, fattore dell'anello (dove torna il mare di nuvole), -
float rimappa(float v, float a, float b, float c, float d) { return c + (v - a) / (b - a) * (d - c); }
float copertura(vec2 xz) {
  float c = uCopertura;
  for (int i = 0; i < ${MAX_TAPPE}; i++) {
    vec4 t = uTappe[i];
    if (t.z <= 0.0) continue;
    vec2 q = abs(xz - t.xy) / t.zw;
    q *= q;
    float d = sqrt(sqrt(q.x * q.x + q.y * q.y));   // superellisse: 1 sul bordo del varco
    float dentro = mix(uTappeC[i].x, uTappeC[i].y, smoothstep(0.55, 1.0, d));
    c = mix(dentro, c, smoothstep(1.0, uTappeC[i].z, d));
  }
  return c;
}
float densita(vec3 p, bool fine) {
  float h = (p.y - uBase) / (uCima - uBase);
  if (h < 0.0 || h > 1.0) return 0.0;
  vec3 q = p * uScala + vec3(uTempo * 0.004, 0.0, uTempo * 0.0015);
  vec4 r = texture(uRumore, q);
  // variazione larga della copertura (banchi e radure)
  float largo = texture(uRumore, vec3(p.xz * uScala * 0.18, 0.37).xzy).b;
  float c0 = copertura(p.xz);
  float cop = clamp(c0 + (largo - 0.5) * 0.55 * smoothstep(0.04, 0.4, c0), 0.0, 1.0);
  // profilo verticale: fondo piatto, cime tonde; con più copertura le cime salgono
  float profilo = smoothstep(0.0, 0.07, h) * (1.0 - smoothstep(0.25 + 0.6 * cop, 1.0, h));
  float d = rimappa(r.r * profilo, 1.0 - cop, 1.0, 0.0, 1.0);
  if (d <= 0.0) return 0.0;
  if (fine) {
    vec4 f = texture(uRumore, q * 4.3 + vec3(0.0, uTempo * 0.006, 0.0));
    d = rimappa(d, f.g * 0.42 * (1.0 - h * 0.4), 1.0, 0.0, 1.0);
  }
  return clamp(d, 0.0, 1.0);
}`;

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FRAGMENT = /* glsl */ `
precision highp float;
precision highp sampler3D;
${GLSL_DENSITA}
uniform mat4 uProjInv, uVista;
uniform vec3 uCam, uSole, uColSole, uColCielo, uColBase, uColNebbia;
uniform float uSigma, uNebbia, uLontano, uLuce;
varying vec2 vUv;

float hg(float c, float g) { float g2 = g * g; return (1.0 - g2) / pow(1.0 + g2 - 2.0 * g * c, 1.5) * 0.0795775; }
float rumoreSchermo(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  vec4 v = uProjInv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 dir = normalize((uVista * vec4(normalize(v.xyz / v.w), 0.0)).xyz);
  float t0, t1;
  if (abs(dir.y) < 1e-5) {
    if (uCam.y < uBase || uCam.y > uCima) { gl_FragColor = vec4(0.0); return; }
    t0 = 0.0; t1 = uLontano;
  } else {
    float ta = (uBase - uCam.y) / dir.y, tb = (uCima - uCam.y) / dir.y;
    t0 = max(min(ta, tb), 0.0); t1 = min(max(ta, tb), uLontano);
  }
  if (t1 <= t0) { gl_FragColor = vec4(0.0); return; }

  // passi corti vicino alla camera, più lunghi lontano (le nuvole lontane sono piccole e nella foschia)
  float j = rumoreSchermo(gl_FragCoord.xy);
  float t = t0;
  float passo = clamp(0.45 + t * 0.011, 0.45, 9.0);
  t += passo * j;
  float cosT = dot(dir, uSole);
  float fase = mix(hg(cosT, 0.62), hg(cosT, -0.2), 0.35);
  vec3 col = vec3(0.0);
  float T = 1.0, tPeso = 0.0, wPeso = 0.0, fine = 0.0;
  for (int i = 0; i < 128; i++) {
    if (t > t1 || T < 0.015) break;
    float pg = clamp(0.45 + t * 0.011, 0.45, 9.0);
    passo = fine > 0.0 ? pg * 0.3 : pg;
    vec3 p = uCam + dir * t;
    float d = densita(p, t < 260.0);
    // al primo contatto con una nuvola si torna indietro e si prosegue a passi fitti:
    // il bordo non dipende più dallo sfalsamento del passo (niente "sabbia" sui contorni)
    if (d > 0.002 && fine <= 0.0) { t -= pg * 0.7; fine = 14.0; continue; }
    if (fine > 0.0) fine -= 1.0;
    if (d > 0.002) {
      // luce verso il sole: pochi campioni a passo crescente (sfalsati come i passi della camera)
      float od = 0.0, s = 0.3 + 0.25 * j;
      for (int k = 0; k < 5; k++) { od += densita(p + uSole * s, false) * s; s *= 1.85; }
      float h = clamp((p.y - uBase) / (uCima - uBase), 0.0, 1.0);
      float beer = exp(-od * uSigma * 0.9);
      float polvere = 1.0 - exp(-od * uSigma * 2.0);
      vec3 sole = uColSole * beer * mix(1.0, polvere * 2.0, 0.55) * fase * 12.566;
      vec3 amb = mix(uColBase, uColCielo, h * h) * (0.32 + 0.48 * h);
      vec3 luce = (sole + amb) * uLuce;
      float sig = d * uSigma;
      float Ts = exp(-sig * passo);
      col += T * luce * (1.0 - Ts);
      tPeso += t * T * (1.0 - Ts); wPeso += T * (1.0 - Ts);
      T *= Ts;
    }
    t += passo;
  }
  float a = 1.0 - T;
  // prospettiva aerea: le nuvole lontane si perdono nella foschia dell'orizzonte
  float dist = wPeso > 0.0 ? tPeso / wPeso : t1;
  float f = exp(-dist * uNebbia);
  col = col * f + uColNebbia * a * (1.0 - f);
  gl_FragColor = vec4(col, a);
}`;

export class Nuvole {
  constructor() {
    this.uniformi = {
      uRumore: { value: null }, uBase: { value: 10 }, uCima: { value: 24 }, uCopertura: { value: 0.78 }, uScala: { value: 0.011 },
      uTempo: { value: 0 },
      uTappe: { value: Array.from({ length: MAX_TAPPE }, () => new THREE.Vector4(0, 0, 0, 0)) },
      uTappeC: { value: Array.from({ length: MAX_TAPPE }, () => new THREE.Vector4(0, 0, 0, 0)) },
      uProjInv: { value: new THREE.Matrix4() }, uVista: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() },
      uSole: { value: new THREE.Vector3(0, 1, 0) }, uColSole: { value: new THREE.Color() }, uColCielo: { value: new THREE.Color() },
      uColBase: { value: new THREE.Color() }, uColNebbia: { value: new THREE.Color() },
      uSigma: { value: 1.6 }, uNebbia: { value: 0.0016 }, uLontano: { value: 1400 }, uLuce: { value: 1 },
    };
    this.materiale = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: this.uniformi, depthTest: false, depthWrite: false });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.materiale);
    this.quad.frustumCulled = false;
    this.scena = new THREE.Scene();
    this.scena.add(this.quad);
    this.camOrto = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, depthBuffer: false });
    this.rt.texture.minFilter = this.rt.texture.magFilter = THREE.LinearFilter;
    this.risoluzione = 0.5;
  }

  carica() { this.uniformi.uRumore.value = rumoreNuvole(64); }

  /** Una tappa apre lo strato: un varco di mezze misure a × b, copertura `dentro`, che torna mare di nuvole a `anello` volte. */
  tappa(i, x, z, a, b, anello, dentro, bordo) {
    this.uniformi.uTappe.value[i].set(x, z, a, b);
    this.uniformi.uTappeC.value[i].set(dentro, bordo, anello, 0);
  }

  dimensiona(w, h) {
    const k = this.risoluzione;
    let a = Math.round(w * k), b = Math.round(h * k);
    const max = 1280 * 720;
    if (a * b > max) { const s = Math.sqrt(max / (a * b)); a = Math.round(a * s); b = Math.round(b * s); }
    if (this.rt.width !== a || this.rt.height !== b) this.rt.setSize(a, b);
  }

  disegna(renderer, camera) {
    const u = this.uniformi;
    u.uProjInv.value.copy(camera.projectionMatrixInverse);
    u.uVista.value.copy(camera.matrixWorld);
    u.uCam.value.setFromMatrixPosition(camera.matrixWorld);
    renderer.setRenderTarget(this.rt);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(this.scena, this.camOrto);
  }
}
