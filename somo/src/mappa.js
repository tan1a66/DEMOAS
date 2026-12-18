// La Terra: un globo che diventa mappa piana (vedi geo.js) con le texture delle coste.
// Le texture contengono la distanza dalla costa (non i colori): i colori, la notte e le fasce
// dei tipi di terreno si decidono qui nello shader, quindi restano nitidi a ogni zoom.
import * as THREE from 'three';
import { azimutale, distanzaAngolare, R } from './geo.js';
import MAPPE from './data/mappe.json';

export const srgb = (hex) => {
  const v = parseInt(hex.replace('#', ''), 16);
  return new THREE.Vector3(((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255);
};

export const PALETTE = {
  sabbia: '#E9DFCC',
  bosco: '#AE8D61',       // la giungla vicino al sito: sughero, come la base di un plastico
  legno: '#C9A77C',
  turchese: '#2F6F6A',
  inchiostro: '#14202A',
  accento: '#E8873A',
};

// Riquadri [lon0, lat0, lon1, lat1], passo della griglia in gradi e "buchi" (le zone coperte da una texture più fine).
const STRATI = [
  { nome: 'mondo', passo: 2, buchi: ['yucatan', 'italia'] },
  { nome: 'italia', passo: 0.1, buchi: ['sardegna'] },
  { nome: 'sardegna', passo: 0.04, buchi: [] },
  { nome: 'yucatan', passo: 0.04, buchi: ['dzilam'] },
  { nome: 'dzilam', passo: 0.01, buchi: [] },
];

const VERTEX = /* glsl */ `
attribute vec2 aXY;
attribute vec2 aLL;
attribute float aAng;
uniform float uK;
uniform vec4 uRiq;
varying vec2 vUv;
varying vec2 vLL;
varying float vAng;
varying vec3 vW;
varying vec3 vN;
float sinc(float x) { return abs(x) < 1e-3 ? 1.0 - x * x / 6.0 : sin(x) / x; }
void main() {
  float d = length(aXY);
  float th = d * uK;
  float s = sinc(th);
  float hs = sinc(0.5 * th);
  float scende = d * th * 0.5 * hs * hs;
  vec2 dir = d > 0.0 ? aXY / d : vec2(0.0);
  float st = sin(th);
  vN = vec3(dir.x * st, cos(th), -dir.y * st);
  vec3 p = vec3(aXY.x * s, -scende, -aXY.y * s);
  vW = p;
  vLL = aLL;
  vAng = aAng;
  vUv = (aLL - uRiq.xy) / (uRiq.zw - uRiq.xy);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const FRAGMENT = /* glsl */ `
uniform sampler2D uMappa;
uniform sampler2D uRil;
uniform vec2 uRilTex;
uniform vec2 uRilMax;
uniform vec4 uRiq;
uniform float uRange;
uniform float uK;
uniform vec4 uBuco0;
uniform vec4 uBuco1;
uniform vec3 uTerra, uTerraN, uTerraA;
uniform vec3 uMare0, uMare1, uMare2, uMare3, uMare4;
uniform vec3 uMareN, uMareA;
uniform float uOmbra;
uniform float uNotte;
uniform vec3 uLuce;
uniform float uEsag;
uniform vec3 uNebbia;
uniform vec2 uNebbiaDist;
uniform float uDistanza;
uniform vec3 uFascia;
uniform vec3 uFasciaColore;
uniform float uDistMax;
uniform float uBosco;
uniform vec3 uBoscoColore;
varying vec2 vUv;
varying vec2 vLL;
varying float vAng;
varying vec3 vW;
varying vec3 vN;
bool dentro(vec2 p, vec4 b) { return p.x > b.x && p.x < b.z && p.y > b.y && p.y < b.w; }
float terraH(vec2 uv) { float r = texture2D(uRil, uv).r; return r * r * uRilMax.x; }
float prof(vec2 uv) { float g = texture2D(uRil, uv).g; return g * g * uRilMax.y; }
float sdTerra(vec2 uv) { return (texture2D(uMappa, uv).r - 0.5) * 2.0 * uRange; }
// Gradini del fondale (metri): ogni soglia è un foglio del plastico.
float gradini(float p, float w) {
  return smoothstep(25.0 - w, 25.0 + w, p) + smoothstep(200.0 - w, 200.0 + w, p)
       + smoothstep(1000.0 - w, 1000.0 + w, p) + smoothstep(3000.0 - w, 3000.0 + w, p);
}
void main() {
  if (dentro(vLL, uBuco0) || dentro(vLL, uBuco1)) discard;
  if (vAng > 165.0 && uK * ${R.toFixed(1)} < 0.97) discard;
  vec4 tx = texture2D(uMappa, vUv);
  float sd = (tx.r - 0.5) * 2.0 * uRange;
  float aa = max(fwidth(sd), 1e-4);
  float terra = smoothstep(-0.5 * aa, 0.5 * aa, sd);

  // Riferimento locale: est e nord sulla superficie (dalle derivate), metri per unità di texture.
  vec3 N0 = normalize(vN);
  vec3 dpx = dFdx(vW), dpy = dFdy(vW);
  vec2 dux = dFdx(vUv), duy = dFdy(vUv);
  float det = dux.x * duy.y - dux.y * duy.x;
  vec3 E = normalize((dpx * duy.y - dpy * dux.y) / det);
  vec3 Nn = normalize((dpy * dux.x - dpx * duy.x) / det);
  vec2 metri = vec2((uRiq.z - uRiq.x) * 111320.0 * cos(radians(vLL.y)), (uRiq.w - uRiq.y) * 110540.0);
  vec2 pix = max(abs(dux) + abs(duy), vec2(1e-7));       // un pixel, in unità di texture
  vec2 passo = max(1.0 / uRilTex, pix);

  // Luce nel piano locale.
  vec3 L = normalize(uLuce);
  float lU = dot(L, N0);
  vec2 lT = vec2(dot(L, E), dot(L, Nn));
  vec2 dirUv = normalize(lT / metri);                    // verso la luce, in texture

  // ── Terra: gesso opaco, rilievo vero esagerato, ombre morbide.
  float h0 = terraH(vUv);
  float sE = (terraH(vUv + vec2(passo.x, 0.0)) - terraH(vUv - vec2(passo.x, 0.0))) / (2.0 * passo.x * metri.x);
  float sN = (terraH(vUv + vec2(0.0, passo.y)) - terraH(vUv - vec2(0.0, passo.y))) / (2.0 * passo.y * metri.y);
  vec3 n = normalize(N0 - uEsag * (sE * E + sN * Nn));
  float ombraRil = 1.0;
  if (lU > 0.02 && terra > 0.0) {
    float lh = max(length(lT), 1e-3);
    vec2 duvM = (lT / lh) / metri;                        // un metro orizzontale verso la luce
    float sale = lU / lh;                                 // quanto sale il raggio per metro
    float s = max(passo.x * metri.x, passo.y * metri.y) * 1.5;
    for (int i = 0; i < 14; i++) {
      float hs = terraH(vUv + duvM * s) * uEsag;
      float hr = h0 * uEsag + s * sale;
      ombraRil = min(ombraRil, clamp(6.0 * (hr - hs) / (s * sale + 1.0), 0.0, 1.0));
      s *= 1.45;
    }
  }
  float diff = max(dot(n, L), 0.0) * mix(0.35, 1.0, ombraRil);
  float piano = max(lU, 0.05);
  float rilievo = (0.5 + 0.5 * diff) / (0.5 + 0.5 * piano);  // il piano resta del suo colore

  // ── Mare: fogli sovrapposti per profondità, colori pieni (reggono la compressione di Zoom).
  float p = prof(vUv);
  float wg = max(fwidth(p), 1.0) * 0.6;
  float g = gradini(p, wg);
  vec3 mare = mix(uMare0, uMare1, clamp(g, 0.0, 1.0));
  mare = mix(mare, uMare2, clamp(g - 1.0, 0.0, 1.0));
  mare = mix(mare, uMare3, clamp(g - 2.0, 0.0, 1.0));
  mare = mix(mare, uMare4, clamp(g - 3.0, 0.0, 1.0));
  // Ombra del foglio più alto verso la luce (larghezza costante sullo schermo).
  vec2 off = dirUv * length(pix) * 3.5;
  float gL = gradini(prof(vUv + off), wg);
  float ombraGrad = smoothstep(0.15, 0.6, g - gL);
  float terraL = smoothstep(-0.5 * aa, 0.5 * aa, sdTerra(vUv + dirUv * length(pix) * 5.0));
  float ombraCosta = terraL * (1.0 - terra);
  mare *= 1.0 - 0.16 * max(ombraGrad, ombraCosta * 1.4);

  // notte 1 → alba 0.5 → giorno 0
  float nA = clamp(uNotte * 2.0, 0.0, 1.0), nN = clamp(uNotte * 2.0 - 1.0, 0.0, 1.0);
  vec3 cTerra = mix(mix(uTerra, uTerraA, nA), uTerraN, nN);
  vec3 cMare = mix(mix(mare, uMareA * (mare / uMare2), nA), uMareN * (0.75 + 0.25 * mare / uMare2), nN);
  // Vicino a SOMO la terra diventa la giungla del plastico (sughero), lasciando sabbia la striscia di spiaggia.
  if (uDistanza > 0.5 && uBosco > 0.001) {
    float dk = tx.g * tx.g * uDistMax;
    cTerra = mix(cTerra, uBoscoColore, uBosco * smoothstep(0.1, 0.22, dk));
  }
  vec3 col = mix(cMare, cTerra * rilievo, terra);

  if (uDistanza > 0.5 && uFascia.z > 0.001) {
    float dkm = tx.g * tx.g * uDistMax;
    float ak = max(fwidth(dkm), 1e-4);
    float banda = smoothstep(uFascia.x - ak, uFascia.x + ak, dkm) * (1.0 - smoothstep(uFascia.y - ak, uFascia.y + ak, dkm));
    col = mix(col, uFasciaColore * rilievo, banda * terra * uFascia.z);
  }

  // Globo intero: la lampada da studio illumina un lato.
  float luce = mix(0.55, 1.0, clamp(dot(N0, L) * 0.5 + 0.5, 0.0, 1.0));
  col *= mix(1.0, luce, uOmbra * uK * ${R.toFixed(1)});

  float dist = length(vW - cameraPosition);
  float f = smoothstep(uNebbiaDist.x, uNebbiaDist.y, dist);
  col = mix(col, uNebbia, f);
  gl_FragColor = vec4(col, 1.0);
}`;

function griglia(riq, passo) {
  const [lon0, lat0, lon1, lat1] = riq;
  const nx = Math.max(2, Math.round((lon1 - lon0) / passo) + 1);
  const ny = Math.max(2, Math.round((lat1 - lat0) / passo) + 1);
  const n = nx * ny;
  const xy = new Float32Array(n * 2), ll = new Float32Array(n * 2), ang = new Float32Array(n);
  for (let j = 0; j < ny; j++) {
    const lat = lat0 + ((lat1 - lat0) * j) / (ny - 1);
    for (let i = 0; i < nx; i++) {
      const lon = lon0 + ((lon1 - lon0) * i) / (nx - 1);
      const k = j * nx + i;
      const [x, y] = azimutale(lon, lat);
      xy[k * 2] = x; xy[k * 2 + 1] = y;
      ll[k * 2] = lon; ll[k * 2 + 1] = lat;
      ang[k] = distanzaAngolare(lon, lat);
    }
  }
  const idx = new Uint32Array((nx - 1) * (ny - 1) * 6);
  let q = 0;
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    idx[q++] = a; idx[q++] = b; idx[q++] = d;
    idx[q++] = a; idx[q++] = d; idx[q++] = c;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('aXY', new THREE.BufferAttribute(xy, 2));
  g.setAttribute('aLL', new THREE.BufferAttribute(ll, 2));
  g.setAttribute('aAng', new THREE.BufferAttribute(ang, 1));
  // position serve solo a three per il bounding: la posizione vera la calcola lo shader.
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

export class Mappa {
  constructor(renderer) {
    this.gruppo = new THREE.Group();
    this.uniformi = {
      uK: { value: 1 / R },
      uRange: { value: MAPPE.range_texel },
      uTerra: { value: srgb(PALETTE.sabbia) },
      // Fondali: dal bassofondale chiaro all'oceano profondo (un foglio per gradino).
      uMare0: { value: srgb('#6E9E93') },
      uMare1: { value: srgb('#4F877F') },
      uMare2: { value: srgb(PALETTE.turchese) },
      uMare3: { value: srgb('#255C59') },
      uMare4: { value: srgb('#1D4B4B') },
      uTerraN: { value: srgb('#1E2C37') },
      uMareN: { value: srgb('#111B23') },
      uTerraA: { value: srgb('#8A7A63') },
      uBosco: { value: 0 },
      uBoscoColore: { value: srgb(PALETTE.bosco) },
      uMareA: { value: srgb('#1F4245') },
      uOmbra: { value: 1 },
      uNotte: { value: 0 },
      uLuce: { value: new THREE.Vector3(0, 1, 0) },
      uEsag: { value: 1 },
      uNebbia: { value: srgb(PALETTE.inchiostro) },
      uNebbiaDist: { value: new THREE.Vector2(1e6, 2e6) },
      uFascia: { value: new THREE.Vector3(0, 0, 0) },
      uFasciaColore: { value: srgb('#A9875C') },
      uDistMax: { value: MAPPE.distanza_max_km },
    };
    this.materiali = [];
    this.renderer = renderer;
  }

  async carica(caricaTexture) {
    const tex = {};
    await Promise.all(STRATI.map(async (s) => {
      const info = MAPPE.texture[s.nome];
      const [t, r] = await Promise.all([caricaTexture(info.file), caricaTexture(info.rilievo.file)]);
      for (const x of [t, r]) {
        x.colorSpace = THREE.NoColorSpace;
        x.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
        x.minFilter = THREE.LinearMipmapLinearFilter;
        x.magFilter = THREE.LinearFilter;
        x.generateMipmaps = true;
      }
      tex[s.nome] = t;
      tex[s.nome + ':rilievo'] = r;
    }));
    const lontano = new THREE.Vector4(999, 999, 999, 999);
    STRATI.forEach((s, ordine) => {
      const info = MAPPE.texture[s.nome];
      const buchi = s.buchi.map((b) => {
        const r = MAPPE.texture[b].riquadro;
        const m = 0.02; // leggera sovrapposizione: meglio sovrapporre che lasciare una fessura
        return new THREE.Vector4(r[0] + m, r[1] + m, r[2] - m, r[3] - m);
      });
      const mat = new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: {
          ...this.uniformi,
          uMappa: { value: tex[s.nome] },
          uRil: { value: tex[s.nome + ':rilievo'] },
          uRilTex: { value: new THREE.Vector2(info.rilievo.larghezza, info.rilievo.altezza) },
          uRilMax: { value: new THREE.Vector2(info.rilievo.altezza_max, info.rilievo.profondita_max) },
          uRiq: { value: new THREE.Vector4(...info.riquadro) },
          uBuco0: { value: buchi[0] || lontano },
          uBuco1: { value: buchi[1] || lontano },
          uDistanza: { value: info.distanza ? 1 : 0 },
        },
        extensions: { derivatives: true },
      });
      const mesh = new THREE.Mesh(griglia(info.riquadro, s.passo), mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = ordine;
      this.materiali.push(mat);
      this.gruppo.add(mesh);
    });
  }

  aggiorna({ k, luce, nebbia, ombra, esagerazione, bosco = 0 }) {
    this.uniformi.uK.value = k;
    this.uniformi.uEsag.value = esagerazione;
    this.uniformi.uOmbra.value = ombra;
    this.uniformi.uBosco.value = bosco;
    this.uniformi.uLuce.value.copy(luce);
    this.uniformi.uNebbiaDist.value.set(nebbia[0], nebbia[1]);
  }
}
