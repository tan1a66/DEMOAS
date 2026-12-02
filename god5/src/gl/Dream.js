import * as THREE from 'three';
import { makeConstellation } from './constellation.js';

// Il sogno: le lettere scritte si sciolgono in particelle di luce, salgono e diventano
// una costellazione. Alla fine del percorso la costellazione si ricompone nel testo.

const common = /* glsl */ `
  uniform vec2 uViewport;
  uniform float uSkyShift;
  vec2 toClip(vec2 p) { return vec2(p.x / uViewport.x * 2.0 - 1.0, 1.0 - p.y / uViewport.y * 2.0); }
  float ease(float t) { return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0; }
  vec2 bez(vec2 a, vec2 b, vec2 c, float t) { float u = 1.0 - t; return u * u * a + 2.0 * u * t * b + t * t * c; }
`;

const pointsVertex = /* glsl */ `
  attribute vec2 aStart;
  attribute vec2 aStar;
  attribute vec2 aOff;
  attribute vec2 aText;
  attribute vec4 aRand;
  attribute float aDelay;
  attribute float aKind;
  uniform float uTime;
  uniform float uRise;
  uniform float uRecompose;
  uniform float uAlpha;
  uniform float uPixelRatio;
  uniform vec2 uTextOrigin;
  varying float vAlpha;
  varying float vCore;
  ${common}
  void main() {
    float tr = clamp((uRise - aDelay) / 2.4, 0.0, 1.0);
    float e = ease(tr);
    vec2 star = aStar * uViewport + aOff + vec2(0.0, uSkyShift);
    vec2 ctrl = aStart + vec2((aRand.x - 0.5) * 240.0, -(160.0 + aRand.y * 340.0));
    vec2 p = bez(aStart, ctrl, star, e);
    float fl = sin(3.14159 * e);
    p += vec2(sin(uTime * 1.3 + aRand.z * 20.0), cos(uTime * 1.1 + aRand.w * 20.0)) * fl * 16.0;
    p += vec2(sin(uTime * 0.4 + aRand.x * 9.0), cos(uTime * 0.35 + aRand.y * 9.0)) * 1.3 * tr;

    float rc = ease(clamp(uRecompose * 1.35 - aRand.z * 0.35, 0.0, 1.0));
    vec2 target = aText + uTextOrigin;
    vec2 c2 = mix(p, target, 0.5) + vec2((aRand.w - 0.5) * 280.0, (aRand.x - 0.5) * 180.0);
    p = bez(p, c2, target, rc);
    // nel cielo sta dietro le mani; quando torna testo viene in primo piano
    gl_Position = vec4(toClip(p), mix(0.9995, -0.9995, step(0.02, uRecompose)), 1.0);

    float tw = 0.6 + 0.4 * sin(uTime * (1.1 + aRand.y * 2.2) + aRand.w * 6.28);
    float size = mix(2.4, mix(1.1, 4.2, aKind), tr);
    size *= 1.0 + fl * 1.3;
    size = mix(size, 1.7 + aRand.y * 0.9, rc);
    gl_PointSize = size * uPixelRatio;
    float sky = mix(0.3, 1.0, aKind) * tw;
    vAlpha = uAlpha * mix(mix(1.0, sky, tr), 0.95, rc) * smoothstep(-0.06, 0.04, uRise - aDelay);
    vCore = aKind * (1.0 - rc);
  }
`;

const pointsFragment = /* glsl */ `
  uniform float uInvert;
  varying float vAlpha;
  varying float vCore;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = 1.0 - smoothstep(0.0, 0.5, d);
    a = mix(a * a, a, vCore * 0.5);
    gl_FragColor = vec4(vec3(mix(1.0, 0.08, uInvert)), a * vAlpha);
  }
`;

const linesVertex = /* glsl */ `
  attribute vec2 aFrom;
  attribute vec2 aTo;
  attribute float aIdx;
  attribute float aEnd;
  uniform float uLines;
  uniform float uEdges;
  ${common}
  void main() {
    float k = clamp(uLines * uEdges - aIdx, 0.0, 1.0);
    vec2 from = aFrom * uViewport;
    vec2 to = mix(from, aTo * uViewport, k);
    vec2 p = mix(from, to, aEnd) + vec2(0.0, uSkyShift);
    gl_Position = vec4(toClip(p), 0.9995, 1.0);
  }
`;

const linesFragment = /* glsl */ `
  uniform float uAlpha;
  void main() { gl_FragColor = vec4(vec3(1.0), uAlpha); }
`;

export class Dream {
  constructor(count, shared) {
    this.count = count;
    this.shared = shared;
    this.group = new THREE.Group();
    this.launchedAt = -1;
    this.text = '';
    this.uniforms = {
      ...shared,
      uRise: { value: 0 },
      uRecompose: { value: 0 },
      uAlpha: { value: 1 },
      uTextOrigin: { value: new THREE.Vector2() },
      uSkyShift: { value: 0 },
    };
    this.lineUniforms = {
      uViewport: shared.uViewport,
      uSkyShift: this.uniforms.uSkyShift,
      uLines: { value: 0 },
      uEdges: { value: 1 },
      uAlpha: { value: 0 },
    };
    const geometry = new THREE.BufferGeometry();
    const attr = (name, size) => geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * size), size));
    attr('position', 3);
    attr('aStart', 2);
    attr('aStar', 2);
    attr('aOff', 2);
    attr('aText', 2);
    attr('aRand', 4);
    attr('aDelay', 1);
    attr('aKind', 1);
    const rand = geometry.attributes.aRand.array;
    for (let i = 0; i < rand.length; i++) rand[i] = Math.random();
    this.geometry = geometry;
    this.material = new THREE.ShaderMaterial({
      vertexShader: pointsVertex,
      fragmentShader: pointsFragment,
      uniforms: this.uniforms,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
    this.points.visible = false;
    this.group.add(this.points);
    this.lines = null;
  }

  get active() {
    return this.launchedAt >= 0;
  }

  /**
   * @param {{starts: Float32Array, delays: Float32Array, text: string, aspect: number, time: number}} o
   */
  launch({ starts, delays, text, aspect, time }) {
    const n = this.count;
    const { stars, edges } = makeConstellation(text, aspect);
    const g = this.geometry;
    g.attributes.aStart.array.set(starts.subarray(0, n * 2));
    g.attributes.aDelay.array.set(delays.subarray(0, n));
    const star = g.attributes.aStar.array;
    const off = g.attributes.aOff.array;
    const kind = g.attributes.aKind.array;
    const magSum = stars.reduce((s, st) => s + st.mag, 0);
    for (let i = 0; i < n; i++) {
      const r = Math.random();
      if (r < 0.13) {
        // polvere sparsa: stelle deboli tutto intorno
        star[i * 2] = 0.04 + Math.random() * 0.92;
        star[i * 2 + 1] = 0.03 + Math.pow(Math.random(), 1.3) * 0.62;
        off[i * 2] = off[i * 2 + 1] = 0;
        kind[i] = Math.random() * 0.25;
        continue;
      }
      let pick = Math.random() * magSum;
      let k = 0;
      while (k < stars.length - 1 && (pick -= stars[k].mag) > 0) k++;
      const st = stars[k];
      const spread = 1.5 + st.mag * 5;
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.abs(gauss()) * spread;
      star[i * 2] = st.x;
      star[i * 2 + 1] = st.y;
      off[i * 2] = Math.cos(ang) * rad;
      off[i * 2 + 1] = Math.sin(ang) * rad;
      kind[i] = rad < 1.4 && Math.random() < 0.18 ? 1 : 0.35 + st.mag * 0.35;
    }
    ['aStart', 'aDelay', 'aStar', 'aOff', 'aKind'].forEach((a) => (g.attributes[a].needsUpdate = true));

    this.buildLines(stars, edges);
    this.text = text;
    this.launchedAt = time;
    this.points.visible = true;
  }

  buildLines(stars, edges) {
    if (this.lines) {
      this.group.remove(this.lines);
      this.lines.geometry.dispose();
    }
    const E = edges.length;
    const from = new Float32Array(E * 4);
    const to = new Float32Array(E * 4);
    const idx = new Float32Array(E * 2);
    const end = new Float32Array(E * 2);
    edges.forEach(([a, b], i) => {
      for (let v = 0; v < 2; v++) {
        from.set([stars[a].x, stars[a].y], (i * 2 + v) * 2);
        to.set([stars[b].x, stars[b].y], (i * 2 + v) * 2);
        idx[i * 2 + v] = i;
        end[i * 2 + v] = v;
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(E * 6), 3));
    g.setAttribute('aFrom', new THREE.BufferAttribute(from, 2));
    g.setAttribute('aTo', new THREE.BufferAttribute(to, 2));
    g.setAttribute('aIdx', new THREE.BufferAttribute(idx, 1));
    g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    this.lineUniforms.uEdges.value = E;
    if (!this.lineMaterial)
      this.lineMaterial = new THREE.ShaderMaterial({
        vertexShader: linesVertex,
        fragmentShader: linesFragment,
        uniforms: this.lineUniforms,
        transparent: true,
        depthTest: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
    this.lines = new THREE.LineSegments(g, this.lineMaterial);
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 3;
    this.group.add(this.lines);
  }

  setTargets(points) {
    const a = this.geometry.attributes.aText;
    a.array.set(points.subarray(0, this.count * 2));
    a.needsUpdate = true;
  }

  update({ time, alpha, recompose, textX, textY, skyShift, invert }) {
    if (!this.active) return;
    const rise = time - this.launchedAt;
    const u = this.uniforms;
    u.uRise.value = rise;
    u.uRecompose.value = recompose;
    u.uAlpha.value = alpha;
    u.uTextOrigin.value.set(textX, textY);
    u.uSkyShift.value = skyShift * (1 - recompose);
    this.points.visible = alpha > 0.002;
    const lines = Math.min(Math.max((rise - 2.7) / 1.8, 0), 1);
    this.lineUniforms.uLines.value = lines;
    this.lineUniforms.uAlpha.value = alpha * 0.22 * Math.max(0, 1 - recompose * 2.5) * (1 - invert);
    if (this.lines) this.lines.visible = this.lineUniforms.uAlpha.value > 0.002;
    this.material.blending = invert > 0.5 ? THREE.NormalBlending : THREE.AdditiveBlending;
  }
}

function gauss() {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
