// Inchiostro nell'acqua: transizione tra i capitoli.
// Una macchia si diffonde (fronte con filamenti), copre lo schermo, poi una seconda
// macchia "trasparente" la scioglie e scopre la scena successiva.
// WebGL minimale (niente three.js): un triangolo a schermo intero.

const vertex = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const fragment = (octaves) => `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uProgress;
uniform vec3 uInk;
uniform vec3 uRim;
uniform vec2 uOriginA;
uniform vec2 uOriginB;
uniform float uSeed;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < ${octaves}; i++) {
    v += a * noise(p);
    p = rot * p * 2.03 + 11.7;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float aspect = uRes.x / uRes.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  float t = uTime * 0.11;

  // deformazione del dominio: volute d'inchiostro
  vec2 q = vec2(fbm(p * 1.5 + vec2(0.0, t) + uSeed), fbm(p * 1.5 + vec2(5.2, -t) + uSeed));
  vec2 r = vec2(fbm(p * 2.1 + q * 2.6 + vec2(1.7, 9.2) + t), fbm(p * 2.1 + q * 2.6 + vec2(8.3, 2.8) - t));
  float n = fbm(p * 1.9 + r * 1.9);

  vec2 oa = vec2(uOriginA.x * aspect, uOriginA.y);
  vec2 ob = vec2(uOriginB.x * aspect, uOriginB.y);
  float maxR = length(vec2(aspect, 1.0)) + 0.9;
  float dA = length(p - oa) - (n - 0.5) * 1.1 - (r.x - 0.5) * 0.5;
  float dB = length(p - ob) - (n - 0.5) * 1.1 + (r.y - 0.5) * 0.5;
  float pa = smoothstep(0.0, 0.5, uProgress);
  float pb = smoothstep(0.5, 1.0, uProgress);
  float RA = mix(-0.7, maxR, pa);
  float RB = mix(-0.7, maxR, pb);
  float cover = 1.0 - smoothstep(RA - 0.05, RA + 0.01, dA);
  float reveal = 1.0 - smoothstep(RB - 0.05, RB + 0.01, dB);
  float body = cover * (1.0 - reveal);

  // filamenti sui fronti
  float ridge = 1.0 - abs(fbm(p * 4.6 + r * 3.2 + t * 2.0) * 2.0 - 1.0);
  float fa = exp(-abs(dA - RA) * 7.0) * smoothstep(0.0, 0.08, pa) * (1.0 - pb);
  float fb = exp(-abs(dB - RB) * 7.0) * smoothstep(0.0, 0.08, pb) * (1.0 - smoothstep(0.85, 1.0, pb));
  float wisp = pow(ridge, 4.0) * (fa + fb);

  vec3 col = uInk + (n - 0.5) * 0.16 + (r.x - 0.5) * 0.07;
  col = mix(col, uRim, clamp(wisp * 1.3, 0.0, 1.0));
  float a = clamp(max(body, wisp * 0.9), 0.0, 1.0);
  gl_FragColor = vec4(col * a, a);
}
`;

export class Ink {
  constructor(canvas, quality) {
    this.canvas = canvas;
    this.scale = quality.inkScale;
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
    if (!gl) throw new Error('webgl');
    this.gl = gl;
    const program = gl.createProgram();
    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(program, s);
    };
    compile(gl.VERTEX_SHADER, vertex);
    compile(gl.FRAGMENT_SHADER, fragment(quality.octaves));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = {};
    ['uRes', 'uTime', 'uProgress', 'uInk', 'uRim', 'uOriginA', 'uOriginB', 'uSeed'].forEach(
      (n) => (this.u[n] = gl.getUniformLocation(program, n)),
    );
    this.visible = false;
    this.resize();
  }

  resize() {
    const w = Math.max(1, Math.round(window.innerWidth * this.scale));
    const h = Math.max(1, Math.round(window.innerHeight * this.scale));
    this.canvas.width = w;
    this.canvas.height = h;
    this.gl.viewport(0, 0, w, h);
    this.gl.uniform2f(this.u.uRes, w, h);
  }

  /** cfg: { ink: [r,g,b], rim: [r,g,b], a: [x,y], b: [x,y], seed } (origini in uv, y in alto) */
  render(progress, cfg, time) {
    const show = progress > 0.001 && progress < 0.999;
    if (show !== this.visible) {
      this.visible = show;
      this.canvas.style.visibility = show ? 'visible' : 'hidden';
    }
    if (!show) return;
    const { gl, u } = this;
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uProgress, progress);
    gl.uniform3fv(u.uInk, cfg.ink);
    gl.uniform3fv(u.uRim, cfg.rim);
    gl.uniform2fv(u.uOriginA, cfg.a);
    gl.uniform2fv(u.uOriginB, cfg.b);
    gl.uniform1f(u.uSeed, cfg.seed);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
