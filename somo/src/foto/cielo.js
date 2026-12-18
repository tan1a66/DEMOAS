// Cielo fisico del tramonto (modello di Preetham), luce del sole e del cielo, mappa d'ambiente
// per i materiali, e la composizione finale: scena + nuvole, tone mapping cinematografico (ACES), vignetta.
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';

/** Direzione del sole (verso il sole): azimut in gradi da nord in senso orario, elevazione in gradi. */
export function direzioneSole(azimut, elevazione) {
  const a = THREE.MathUtils.degToRad(azimut), e = THREE.MathUtils.degToRad(elevazione);
  // x = est, z = sud
  return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).normalize();
}

export function creaCielo(sole, opz = {}) {
  const cielo = new Sky();
  cielo.scale.setScalar(4000);
  const u = cielo.material.uniforms;
  u.turbidity.value = opz.torbidita ?? 6.5;
  u.rayleigh.value = opz.rayleigh ?? 1.6;
  u.mieCoefficient.value = opz.mie ?? 0.006;
  u.mieDirectionalG.value = opz.mieG ?? 0.86;
  u.sunPosition.value.copy(sole);
  cielo.frustumCulled = false;
  return cielo;
}

/**
 * Cielo del tramonto disegnato: gradiente dallo zenit all'orizzonte, orizzonte caldo dalla parte del sole e più
 * freddo dalla parte opposta, alone e disco del sole. L'orizzonte dalla parte del sole ha lo stesso colore della
 * foschia della scena, così il mare e le nuvole lontane si sciolgono nel cielo.
 */
export function creaCieloGradiente(sole, { zenit, orizzonte, opposto, colSole }) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: {
      uZ: { value: new THREE.Color(zenit) }, uO: { value: new THREE.Color(orizzonte) }, uP: { value: new THREE.Color(opposto) },
      uC: { value: new THREE.Color(colSole) }, uS: { value: sole.clone() },
    },
    vertexShader: `varying vec3 vD;
      void main() { vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 uZ, uO, uP, uC, uS; varying vec3 vD;
      void main() {
        vec3 d = normalize(vD);
        vec2 dz = normalize(d.xz + 1e-5), sz = normalize(uS.xz);
        float lato = dot(dz, sz) * 0.5 + 0.5;
        vec3 oriz = mix(uP, uO, pow(lato, 1.6));
        float h = max(d.y, 0.0);
        vec3 c = mix(oriz, uZ, pow(smoothstep(0.0, 0.75, h), 0.5));
        float s = max(dot(d, uS), 0.0);
        c += uC * (pow(s, 5.0) * 0.45 * (1.0 - smoothstep(0.0, 0.45, h)) + pow(s, 60.0) * 0.9 + pow(s, 1200.0) * 6.0);
        c += uC * smoothstep(0.99955, 0.9998, s) * 40.0;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1000, 64, 32), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

/**
 * Luce del cielo per i materiali: una cupola a gradiente (zenit, orizzonte, terra) con un alone caldo verso il sole.
 * Il disco del sole resta fuori: lo porta già la luce direzionale.
 */
export function ambienteGradiente(renderer, { zenit, orizzonte, terra, alone }, sole, intensita = 1) {
  const pm = new THREE.PMREMGenerator(renderer);
  const s = new THREE.Scene();
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {
      uZ: { value: new THREE.Color(zenit) }, uO: { value: new THREE.Color(orizzonte) }, uT: { value: new THREE.Color(terra) },
      uA: { value: new THREE.Color(alone) }, uS: { value: sole.clone() }, uK: { value: intensita },
    },
    vertexShader: 'varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uZ, uO, uT, uA, uS; uniform float uK; varying vec3 vD;
      void main() {
        vec3 d = normalize(vD);
        vec3 c = d.y > 0.0 ? mix(uO, uZ, pow(smoothstep(0.0, 1.0, d.y), 0.6)) : mix(uO, uT, smoothstep(0.0, 0.25, -d.y));
        float s = max(dot(d, uS), 0.0);
        c += uA * (pow(s, 6.0) * 0.8 + pow(s, 32.0) * 1.5) * smoothstep(-0.2, 0.1, d.y);
        gl_FragColor = vec4(c * uK, 1.0);
      }`,
  });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), m));
  const rt = pm.fromScene(s, 0, 0.1, 1000);
  pm.dispose();
  return rt.texture;
}

/** Mappa d'ambiente dal cielo (una volta sola: il sole non si muove). */
export function ambienteDaCielo(renderer, cielo) {
  const pm = new THREE.PMREMGenerator(renderer);
  const s = new THREE.Scene();
  const copia = new Sky();
  copia.material.uniforms = THREE.UniformsUtils.clone(cielo.material.uniforms);
  copia.scale.setScalar(1000);
  s.add(copia);
  const rt = pm.fromScene(s, 0, 0.1, 2000);
  pm.dispose();
  return rt.texture;
}

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FRAGMENT = /* glsl */ `
uniform sampler2D tScena, tNuvole;
uniform float uVignetta, uSaturazione;
varying vec2 vUv;
void main() {
  // nuvole a mezza risoluzione: quattro campioni sfalsati di mezzo pixel ammorbidiscono il rumore del raymarching
  vec2 e = 1.0 / vec2(textureSize(tNuvole, 0));
  vec4 n = (texture2D(tNuvole, vUv + vec2(e.x, e.y)) + texture2D(tNuvole, vUv + vec2(-e.x, e.y))
          + texture2D(tNuvole, vUv + vec2(e.x, -e.y)) + texture2D(tNuvole, vUv + vec2(-e.x, -e.y))
          + texture2D(tNuvole, vUv + vec2(1.6 * e.x, 0.0)) + texture2D(tNuvole, vUv - vec2(1.6 * e.x, 0.0))
          + texture2D(tNuvole, vUv + vec2(0.0, 1.6 * e.y)) + texture2D(tNuvole, vUv - vec2(0.0, 1.6 * e.y))
          + texture2D(tNuvole, vUv) * 2.0) * 0.1;
  vec3 c = texture2D(tScena, vUv).rgb * (1.0 - n.a) + n.rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(mix(vec3(l), c, uSaturazione), 0.0);
  vec2 q = vUv - 0.5;
  c *= 1.0 - uVignetta * smoothstep(0.25, 0.85, length(q * vec2(1.0, 0.75)) * 1.25);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Composizione {
  constructor() {
    this.uniformi = { tScena: { value: null }, tNuvole: { value: null }, uVignetta: { value: 0.22 }, uSaturazione: { value: 1.06 } };
    const m = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: this.uniformi, depthTest: false, depthWrite: false });
    m.toneMapped = true;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
    this.quad.frustumCulled = false;
    this.scena = new THREE.Scene();
    this.scena.add(this.quad);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4 });
  }

  dimensiona(w, h) { if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h); }

  disegna(renderer, tNuvole) {
    this.uniformi.tScena.value = this.rt.texture;
    this.uniformi.tNuvole.value = tNuvole;
    renderer.setRenderTarget(null);
    renderer.render(this.scena, this.cam);
  }
}
