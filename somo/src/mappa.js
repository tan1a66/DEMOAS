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
uniform float uRange;
uniform float uK;
uniform vec4 uBuco0;
uniform vec4 uBuco1;
uniform vec3 uTerra, uMare, uCosta;
uniform vec3 uTerraN, uMareN, uCostaN;
uniform vec3 uTerraA, uMareA;
uniform float uOmbra;
uniform float uNotte;
uniform float uCostaLarg;
uniform vec3 uLuce;
uniform vec3 uNebbia;
uniform vec2 uNebbiaDist;
uniform float uDistanza;
uniform vec3 uFascia;
uniform vec3 uFasciaColore;
uniform float uDistMax;
varying vec2 vUv;
varying vec2 vLL;
varying float vAng;
varying vec3 vW;
varying vec3 vN;
bool dentro(vec2 p, vec4 b) { return p.x > b.x && p.x < b.z && p.y > b.y && p.y < b.w; }
void main() {
  if (dentro(vLL, uBuco0) || dentro(vLL, uBuco1)) discard;
  if (vAng > 165.0 && uK * ${R.toFixed(1)} < 0.97) discard;
  vec4 tx = texture2D(uMappa, vUv);
  float sd = (tx.r - 0.5) * 2.0 * uRange;
  float aa = max(fwidth(sd), 1e-4);
  float terra = smoothstep(-0.5 * aa, 0.5 * aa, sd);
  float w = uCostaLarg * 0.5 * aa;
  float costa = 1.0 - smoothstep(w - 0.5 * aa, w + 0.5 * aa, abs(sd));

  // notte 1 → alba 0.5 → giorno 0: la luce sale passando per toni caldi, non per il grigio.
  float nA = clamp(uNotte * 2.0, 0.0, 1.0), nN = clamp(uNotte * 2.0 - 1.0, 0.0, 1.0);
  vec3 cTerra = mix(mix(uTerra, uTerraA, nA), uTerraN, nN);
  vec3 cMare = mix(mix(uMare, uMareA, nA), uMareN, nN);
  vec3 cCosta = mix(uCosta, uCostaN, uNotte);
  vec3 col = mix(cMare, cTerra, terra);

  if (uDistanza > 0.5 && uFascia.z > 0.001) {
    float dkm = tx.g * tx.g * uDistMax;
    float ak = max(fwidth(dkm), 1e-4);
    float banda = smoothstep(uFascia.x - ak, uFascia.x + ak, dkm) * (1.0 - smoothstep(uFascia.y - ak, uFascia.y + ak, dkm));
    col = mix(col, uFasciaColore, banda * terra * uFascia.z);
  }
  col = mix(col, cCosta, costa);

  float luce = mix(0.62, 1.0, clamp(dot(normalize(vN), uLuce) * 0.5 + 0.5, 0.0, 1.0));
  // Ombreggiatura solo quando si vede il globo intero (da vicino sarebbe una sfumatura inutile).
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
      uMare: { value: srgb(PALETTE.turchese) },
      uCosta: { value: srgb('#B9AA8C') },
      uTerraN: { value: srgb('#1E2C37') },
      uMareN: { value: srgb('#111B23') },
      uCostaN: { value: srgb('#8E8574') },
      uTerraA: { value: srgb('#8A7A63') },
      uMareA: { value: srgb('#1F4245') },
      uOmbra: { value: 1 },
      uNotte: { value: 0 },
      uCostaLarg: { value: 1.6 },
      uLuce: { value: new THREE.Vector3(0, 1, 0) },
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
      const t = await caricaTexture(info.file);
      t.colorSpace = THREE.NoColorSpace;
      t.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = true;
      tex[s.nome] = t;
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

  aggiorna({ k, luce, nebbia, ombra }) {
    this.uniformi.uK.value = k;
    this.uniformi.uOmbra.value = ombra;
    this.uniformi.uLuce.value.copy(luce);
    this.uniformi.uNebbiaDist.value.set(nebbia[0], nebbia[1]);
  }
}
