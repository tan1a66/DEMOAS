// Composizione finale: la scena (HDR, con la profondità) attraverso l'atmosfera vera. Per ogni pixel si segue il
// raggio dalla camera fino a quello che si vede (o fino allo spazio): si calcola quanto la luce si attenua e quanta
// luce del cielo si aggiunge. Ne escono il cielo azzurro, la foschia sulle cose lontane, l'alone del globo visto
// dallo spazio, il disco del sole e qualche stella. Poi saturazione, vignetta, tone mapping ACES, sRGB.
import * as THREE from 'three';
import { GLSL_ATMO, ATMO } from './atmosfera.js';

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D tScena, tProf;
uniform mat4 uProjInv, uCamMondo;
uniform vec3 uCam, uSole;
uniform float uIntSole, uVignetta, uSaturazione, uStelle, uDisco, uFoschia, uManuale, uEspo;
varying vec2 vUv;
${GLSL_ATMO}

vec2 sfera(vec3 o, vec3 d, float r) {
  float b = dot(o, d), c = dot(o, o) - r * r, h = b * b - c;
  if (h < 0.0) return vec2(-1.0, -2.0);
  h = sqrt(h);
  return vec2(-b - h, -b + h);
}
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float stelle(vec3 d) {
  vec3 q = d * 420.0, c = floor(q), f = q - c - 0.5;
  float h = hash(c);
  if (h < 0.9965) return 0.0;
  vec3 o = vec3(hash(c + 3.1), hash(c + 7.7), hash(c + 1.3)) - 0.5;
  float r = length(f - o * 0.6);
  return smoothstep(0.32, 0.0, r) * (h - 0.9965) * 285.0 * (0.4 + hash(c + 9.2));
}

// tone mapping ACES e sRGB a mano (uguali a quelli di three) per quando si disegna in un bersaglio a parte
vec3 tmFit(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 tmAces(vec3 c) {
  const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  return clamp(O * tmFit(I * (c * uEspo / 0.6)), 0.0, 1.0);
}
vec3 tmSrgb(vec3 c) { return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }

void main() {
  vec3 col = texture2D(tScena, vUv).rgb;
  float z = texture2D(tProf, vUv).r;
  vec4 v = uProjInv * vec4(vUv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0);
  vec3 pv = v.xyz / v.w;
  vec3 d = normalize((uCamMondo * vec4(normalize(pv), 0.0)).xyz);
  bool vuoto = z >= 0.99999;
  float tScena = vuoto ? 1e9 : length(pv) * 0.1;
  vec3 o = uCam;
  vec2 tA = sfera(o, d, A_RA), tP = sfera(o, d, A_RP);
  bool terra = tP.x > 0.0;
  vec3 T = vec3(1.0), S = vec3(0.0);
  if (tA.y > 0.0) {
    float t0 = max(tA.x, 0.0), t1 = min(tA.y, tScena);
    if (vuoto && terra) t1 = min(t1, tP.x);
    if (t1 > t0) {
      float h0 = length(o + d * t0) - A_RP, h1 = length(o + d * t1) - A_RP;
      float tm = -dot(o, d);
      // i campioni si addensano dove l'aria è più densa (vicino al suolo)
      int modo = (tm > t0 && tm < t1 && length(o + d * tm) - A_RP < min(h0, h1) - 0.5) ? 0 : (h1 < h0 ? 1 : 2);
      float mu = dot(d, uSole);
      float fR = 0.0596831 * (1.0 + mu * mu);
      float g = ${ATMO.G.toFixed(2)};
      float fM = 0.1193662 * ((1.0 - g * g) * (1.0 + mu * mu)) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
      float odR = 0.0, odM = 0.0;
      vec3 sR = vec3(0.0), sM = vec3(0.0);
      const int N = 18;
      for (int i = 0; i < N; i++) {
        float f0 = float(i) / float(N), f1 = float(i + 1) / float(N);
        float a0 = modo == 0 ? f0 : modo == 1 ? 1.0 - (1.0 - f0) * (1.0 - f0) : f0 * f0;
        float a1 = modo == 0 ? f1 : modo == 1 ? 1.0 - (1.0 - f1) * (1.0 - f1) : f1 * f1;
        float ta = mix(t0, t1, a0), tb = mix(t0, t1, a1), ds = tb - ta;
        vec3 p = o + d * (ta + tb) * 0.5;
        float r = length(p), h = max(r - A_RP, 0.0);
        float dR = exp(-h / A_HR) * ds, dM = exp(-h / A_HM) * ds;
        vec3 Tl = trasmissione(h, dot(p, uSole) / r);
        vec3 tv = exp(-(A_BR * (odR + dR * 0.5) + uMie * 1.11 * (odM + dM * 0.5)));
        sR += tv * Tl * dR; sM += tv * Tl * dM;
        odR += dR; odM += dM;
      }
      T = exp(-(A_BR * odR + uMie * 1.11 * odM));
      S = uIntSole * (sR * A_BR * fR + sM * uMie * fM);
    }
  }
  vec3 c;
  if (vuoto) {
    c = S;
    if (!terra) {
      float s = dot(d, uSole);
      c += T * uIntSole * uDisco * smoothstep(0.99996, 0.99999, s);
      c += T * uStelle * stelle(d);
    }
  } else {
    // sul terreno la foschia si alleggerisce un poco (come un filtro da foto aerea); il cielo resta quello vero
    c = col * mix(vec3(1.0), T, uFoschia) + S * uFoschia;
  }
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(mix(vec3(l), c, uSaturazione), 0.0);
  vec2 q = vUv - 0.5;
  c *= 1.0 - uVignetta * smoothstep(0.25, 0.85, length(q * vec2(1.0, 0.75)) * 1.25);
  if (uManuale > 0.5) c = tmSrgb(tmAces(c));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Composizione {
  constructor() {
    this.uniformi = {
      tScena: { value: null }, tProf: { value: null }, uProjInv: { value: new THREE.Matrix4() }, uCamMondo: { value: new THREE.Matrix4() },
      uCam: { value: new THREE.Vector3() }, uSole: { value: new THREE.Vector3(0, 1, 0) }, uIntSole: { value: 22 },
      uMie: { value: ATMO.BM }, uManuale: { value: 0 }, uEspo: { value: 1 }, uVignetta: { value: 0.2 }, uSaturazione: { value: 1.05 }, uStelle: { value: 0.5 }, uDisco: { value: 60 }, uFoschia: { value: 0.6 },
    };
    const m = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: this.uniformi, depthTest: false, depthWrite: false });
    m.toneMapped = true;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
    this.quad.frustumCulled = false;
    this.scena = new THREE.Scene();
    this.scena.add(this.quad);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const prof = new THREE.DepthTexture(16, 16);
    prof.type = THREE.FloatType;
    this.rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4, depthTexture: prof });
  }

  dimensiona(w, h) { if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h); }

  /** Il quadro finito (dopo atmosfera e tone mapping) in una texture con le mipmap: serve per fondere i render. */
  quadro() {
    const { width: w, height: h } = this.rt;
    if (!this.rtQuadro) {
      this.rtQuadro = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
      this.rtQuadro.texture.colorSpace = THREE.NoColorSpace;
    } else if (this.rtQuadro.width !== w || this.rtQuadro.height !== h) this.rtQuadro.setSize(w, h);
    return this.rtQuadro;
  }

  /** camera: la camera della scena; centro: il centro della Terra nella scena (unità = 100 m);
   *  bersaglio: null = sullo schermo, altrimenti in quel bersaglio (con tone mapping e sRGB fatti qui). */
  disegna(renderer, camera, centro, bersaglio = null) {
    const U = this.uniformi;
    U.tScena.value = this.rt.texture;
    U.tProf.value = this.rt.depthTexture;
    U.uProjInv.value.copy(camera.projectionMatrixInverse);
    U.uCamMondo.value.copy(camera.matrixWorld);
    U.uCam.value.copy(camera.position).sub(centro).multiplyScalar(0.1);
    U.uManuale.value = bersaglio ? 1 : 0;
    U.uEspo.value = renderer.toneMappingExposure;
    renderer.setRenderTarget(bersaglio);
    renderer.render(this.scena, this.cam);
  }
}
