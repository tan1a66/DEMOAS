import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createShellMaterial, ensureAttributes, buildConchGeometry, CONCH } from './shell.js';
import { NOISE, TIME, LIGHT, CAUSTICS, SHADOW } from './chunks.js';
import { U } from './uniforms.js';
import { MATCH_CUT } from '../story/matchcut.js';

// ─────────────────────────────────────────────────────────────────────────────
//  La conchiglia diventa la casa: maqueta de Casa Caracol construida sobre la planta
//  REAL (medida sobre la foto aérea proyectando cada punto con la cámara del dron).
//  Coordenadas de la casa: x a la derecha, y arriba, +z = fachada (piscina, mar).
//  La foto real NO se muestra: solo se usa como referencia (y en ?debug para alinear).
// ─────────────────────────────────────────────────────────────────────────────

const DEG = THREE.MathUtils.DEG2RAD;
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeOutBack = (x) => {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const c = 1.4;
  return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2;
};
const seeded = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const v2 = (pts) => pts.map(([x, z]) => new THREE.Vector2(x, z));

// polígono cerrado suavizado (Catmull-Rom) a partir de puntos medidos en la foto
const smoothOutline = (pts, n = 96) => {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
  return curve.getSpacedPoints(n).slice(0, n).map((p) => [p.x, p.z]);
};
const pointInPoly = (x, z, poly) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
};

// ── Planta real (coordenadas de la casa, medidas sobre la foto aérea) ──
const PLAN = {
  terrace: [
    [-6.7, 1.3], [-4.6, 1.2], [-2.4, 1.15], [-0.2, 1.9], [1.3, 2.6], [2.35, 3.7], [1.95, 5.15], [1.25, 6.1],
    [-0.1, 6.3], [-1.25, 7.2], [-1.9, 7.5], [-3.1, 7.35], [-3.95, 7.6], [-5.0, 7.5], [-5.95, 7.25], [-6.6, 6.45],
    [-6.85, 5.4], [-6.8, 3.75],
  ],
  path: [[-6.9, 3.4], [-6.0, 3.8], [-6.3, 7.0], [-7.1, 9.8], [-8.6, 9.9], [-8.2, 6.5], [-7.7, 3.6]],
  yard: [[-5.4, -2.3], [0.9, -2.2], [0.8, -3.0], [-0.4, -3.4], [-0.6, -5.4], [-3.4, -5.6], [-5.5, -4.8]],
  deck: { x: 0.51, z: 6.84, r: 1.2 },
};

// ── Material sencillo con sombra (madera, vidrio, vegetación, piedra, hojas de palma) ──
const solidVertex = /* glsl */ `
varying vec3 vWorld;
varying vec3 vN;
varying vec2 vUv;
varying vec3 vTint;
varying float vLocalY;
uniform float uSway;
uniform float uTime;
void main() {
  #ifdef USE_INSTANCING
    mat4 im = instanceMatrix;
  #else
    mat4 im = mat4(1.);
  #endif
  vec4 wp = modelMatrix * im * vec4(position, 1.);
  wp.x += uSway * sin(uTime * 1.1 + wp.z * .7 + wp.x * .3) * .025 * max(position.y - .5, 0.);
  vWorld = wp.xyz;
  vLocalY = position.y;
  vN = normalize(mat3(modelMatrix) * mat3(im) * normal);
  vUv = uv;
  vTint = vec3(1.);
  #ifdef USE_INSTANCING_COLOR
    vTint *= instanceColor;
  #endif
  #ifdef USE_COLOR
    vTint *= color;
  #endif
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const solidFragment = /* glsl */ `
${NOISE}
${TIME}
${LIGHT}
${SHADOW}
uniform vec3 uColor;
uniform vec3 uSand;
uniform float uStripes;
uniform float uGlass;
uniform float uLeafy;
uniform float uComb;
uniform float uTiles;
uniform vec3 uReveal;
varying vec3 vWorld;
varying vec3 vN;
varying vec2 vUv;
varying vec3 vTint;
varying float vLocalY;
void main() {
  if (uReveal.z < 900. && length(vWorld.xz - uReveal.xy) > uReveal.z) discard;
  // hojas de palma: foliolos recortados a lo largo del nervio
  if (uComb > 0.) {
    float u = vUv.x;
    float v = abs(vUv.y - .5) * 2.;
    float width = (1. - u * .8) * smoothstep(0., .1, u);
    if (v > width) discard;
    float leaf = fract(u * 38. + v * 2.4);
    if (v > .1 && leaf > .62) discard;
  }
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 base = uColor * vTint;
  if (uStripes > 0.) base *= .84 + .16 * step(.45, fract(vUv.x * uStripes));
  if (uTiles > 0.) {
    vec2 g = abs(fract(vWorld.xz * uTiles) - .5);
    base *= 1. - smoothstep(.465, .5, max(g.x, g.y)) * .1;
    base *= .95 + .08 * vnoise(vWorld.xz * 3.1);
  }
  if (uLeafy > 0.) {
    float n = vnoise(vWorld.xz * 5.2 + vWorld.y * 3.7) * .6 + vnoise(vWorld.xz * 14. - vWorld.y * 9.) * .4;
    base *= .62 + .62 * n;
  }
  float sh = sunShadow(vWorld, N);
  float ndl = dot(N, uSunDir);
  float diff = clamp((ndl + .35) / 1.35, 0., 1.) * mix(.3, 1., sh);
  float hemi = N.y * .5 + .5;
  vec3 amb = mix(uSand * .7, uSkyZenith * .5 + uSkyHorizon * .5, hemi);
  vec3 col = base * (uSunColor * diff * .8 + amb * .48);
  if (uLeafy > 0.) {
    col *= mix(.55, 1., smoothstep(-.4, .9, N.y)); // copa más oscura por dentro y abajo
    col += base * uSunColor * pow(max(dot(-V, uSunDir), 0.), 4.) * .25 * sh; // luz a través de las hojas
  }
  col *= mix(.7, 1., smoothstep(0., .3, vWorld.y));
  if (uGlass > 0.) {
    vec3 R = reflect(-V, N);
    float f = pow(1. - max(dot(N, V), 0.), 2.5);
    vec3 sky = mix(uSkyHorizon, uSkyZenith, clamp(R.y * 1.5, 0., 1.));
    col = mix(vec3(.1, .14, .17), sky, .2 + .55 * f);
    col += .06 * smoothstep(.06, 0., abs(vUv.x - vUv.y * .7 - .25));
  }
  vec3 flatCol = mix(base, vec3(.25, .3, .33), uGlass) * mix(.82, 1., step(.4, diff));
  col = mix(col, flatCol, uFlat);
  gl_FragColor = vec4(col, 1.);
  #include <colorspace_fragment>
}
`;

const NO_REVEAL = () => new THREE.Vector3(0, 0, 1000);

const solidMaterial = (color, o = {}) =>
  new THREE.ShaderMaterial({
    uniforms: {
      ...U,
      uColor: { value: new THREE.Color(color) },
      uStripes: { value: o.stripes || 0 },
      uGlass: { value: o.glass || 0 },
      uLeafy: { value: o.leafy || 0 },
      uComb: { value: o.comb || 0 },
      uTiles: { value: o.tiles || 0 },
      uSway: { value: o.sway || 0 },
      uReveal: { value: o.reveal || NO_REVEAL() },
    },
    vertexShader: solidVertex,
    fragmentShader: solidFragment,
    side: o.side ?? THREE.FrontSide,
    vertexColors: Boolean(o.vertexColors),
  });

// ── Agua: piscina (riñón medido en la foto) y jacuzzi ──
const poolFragment = /* glsl */ `
${NOISE}
${TIME}
${LIGHT}
${CAUSTICS}
${SHADOW}
uniform float uGrow;
uniform float uKind; // 0 = piscina, 1 = jacuzzi
uniform vec3 uCalce;
varying vec3 vWorld;
varying vec2 vP;

float sdC(vec2 p, vec2 c, float r) { return length(p - c) - r; }
float smin(float a, float b, float k) {
  float h = clamp(.5 + .5 * (b - a) / k, 0., 1.);
  return mix(b, a, h) - k * h * (1. - h);
}

void main() {
  vec2 p = vP;
  float d;
  float shallow = 0.;
  if (uKind < .5) {
    d = smin(sdC(p, vec2(-1.05, 0.), .96), sdC(p, vec2(.98, -.32), .84), 1.);
    d = smin(d, sdC(p, vec2(0., -.12), .86), .65);
    float entry = sdC(p, vec2(-1.5, 1.38), .58);
    shallow = 1. - smoothstep(-.25, .2, entry - d + .15);
    d = smin(d, entry, .5);
  } else {
    d = length(p) - .5;
  }
  d += (1. - uGrow) * 2.8; // se llena desde el centro
  float aa = fwidth(d) + .004;
  float water = 1. - smoothstep(-aa, aa, d);
  float rim = (1. - smoothstep(-aa, aa, d - .17)) * (1. - water); // borde de piedra
  if (water + rim < .002) discard;

  vec3 V = normalize(cameraPosition - vWorld);
  vec3 rp = rippleField(vWorld.xz);
  vec2 wob = .04 * vec2(sin(vWorld.z * 3. + uTime * 1.1), cos(vWorld.x * 3. - uTime));
  vec3 cs = causticSample(vWorld.xz * 1.5, rp.xy + wob);
  float depth = smoothstep(0., -.85, d) * (1. - shallow * .75);
  vec3 turq = mix(vec3(.34, .78, .74), vec3(.04, .45, .49), depth);
  float sh = sunShadow(vWorld, vec3(0., 1., 0.));
  vec3 col = turq * mix(.75, 1., sh) + cs * (.5 - depth * .15) * sh * (1. - uFlat);
  // ondas finas: brillos del sol y reflejo del cielo
  vec2 q = vWorld.xz * 6. + vec2(uTime * .4, uTime * .55);
  vec3 N = normalize(vec3((vnoise(q) - vnoise(q + .1)) * .6, 1., (vnoise(q + 3.) - vnoise(q + 3.1)) * .6));
  vec3 R = reflect(-V, N);
  float f = pow(1. - max(dot(N, V), 0.), 3.);
  col = mix(col, skyColor(R), f * .35);
  col += uSunColor * pow(max(dot(R, uSunDir), 0.), 260.) * 1.6 * sh;
  col = mix(col, vec3(1.), smoothstep(-.05, 0., d) * water * .45); // línea clara junto al borde
  col = mix(col, uCalce * .97 * mix(.6, 1., sh), rim);
  col = mix(col, mix(vec3(.45, .8, .78), uCalce * .96, rim), uFlat);
  gl_FragColor = vec4(col, max(water, rim));
  #include <colorspace_fragment>
}
`;

const poolMaterial = (kind) =>
  new THREE.ShaderMaterial({
    uniforms: { ...U, uGrow: { value: 0 }, uKind: { value: kind } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec2 vP;
      void main() {
        vP = position.xz;
        vec4 wp = modelMatrix * vec4(position, 1.);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: poolFragment,
    transparent: true,
    depthWrite: false,
  });

// ── Geometrías ──
const prepare = (geo) => {
  ensureAttributes(geo);
  geo.computeBoundingSphere();
  return geo;
};

const flatShape = (pts, y, depth = 0.05) => {
  const shape = new THREE.Shape(v2(pts.map(([x, z]) => [x, -z])));
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.06, bevelSegments: 2, curveSegments: 2 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, y - 0.02, 0);
  return geo;
};

// Volumen de muros encalados: planta "squircle" orgánica extruida hacia arriba, algo
// más estrecho arriba. Se usa para la torre bajo la espira y para el ala del arco.
const wallVolume = ({ cx, cz, w, d, h, n = 3.0, taper = 0.05, flare = 0, seed = 1.1 }) => {
  const pts = [];
  const N = 120;
  for (let i = 0; i < N; i += 1) {
    const t = (i / N) * Math.PI * 2;
    const c = Math.cos(t);
    const s = Math.sin(t);
    const k = 1 + 0.03 * Math.sin(3 * t + seed) + 0.02 * Math.sin(5 * t + 0.4);
    pts.push(new THREE.Vector2(cx + (w / 2) * Math.sign(c) * Math.abs(c) ** (2 / n) * k, -(cz + (d / 2) * Math.sign(s) * Math.abs(s) ** (2 / n) * k)));
  }
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts), {
    depth: h,
    bevelEnabled: true,
    bevelThickness: 0.28,
    bevelSize: 0.28,
    bevelSegments: 6,
    curveSegments: 4,
  });
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const y = p.getY(i);
    const t = clamp01(y / (h + 0.3));
    const k = 1 - taper * t + flare * smooth(0.62, 1, t) ** 2;
    p.setX(i, cx + (p.getX(i) - cx) * k);
    p.setZ(i, cz + (p.getZ(i) - cz) * k);
  }
  geo.computeVertexNormals();
  return { geo: prepare(geo), outline: pts.map((q) => [q.x, -q.y]), cx, cz, top: h + 0.28 };
};

// muro curvo que baja a la derecha del arco hasta el suelo (labio de la concha)
const lipWallGeometry = () => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0, 2.6);
  s.bezierCurveTo(0.45, 2.95, 1.05, 2.4, 1.25, 1.55);
  s.bezierCurveTo(1.38, 0.95, 1.4, 0.4, 1.45, 0);
  s.lineTo(0, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.14, bevelSegments: 5, curveSegments: 28 });
  geo.translate(0, 0, -0.17);
  // se curva hacia atrás como el labio
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    p.setZ(i, p.getZ(i) - 0.35 * (x / 1.45) ** 2);
  }
  geo.rotateY(-0.25);
  geo.computeVertexNormals();
  return prepare(geo);
};

// pretil de la azotea (anillo sobre la cubierta plana del ala)
const parapetGeometry = ({ outline, cx, cz, top }) => {
  const ring = (k) => outline.map(([x, z]) => new THREE.Vector2(cx + (x - cx) * k, -(cz + (z - cz) * k)));
  const shape = new THREE.Shape(ring(0.93));
  shape.holes.push(new THREE.Path(ring(0.87).reverse()));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.36, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 2 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, top - 0.08, 0);
  return prepare(geo);
};

// falda del tejado: superficie de concha que sube desde el borde del tejado hasta la
// espira, con el borde ondulado sobre los ojos de buey (la gran masa blanca de la foto)
const roofSkirtGeometry = () => {
  const prof = v2([[1.32, 3.12], [1.22, 3.24], [1.02, 3.36], [0.76, 3.45], [0.45, 3.5], [0.2, 3.52], [0.0, 3.53]]);
  const geo = new THREE.LatheGeometry(prof, 96);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const y = p.getY(i);
    const a = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    // borde festoneado y lóbulos (más largo hacia la fachada)
    const lobe = 1 + 0.06 * Math.sin(a * 5 + 0.7);
    const k = 1 + (lobe - 1) * Math.min(r / 1.4, 1);
    p.setXYZ(i, x * k, y, z * k * 0.92);
  }
  geo.computeVertexNormals();
  return prepare(geo);
};

// gran arco de la derecha: capucha de concha abierta hacia la fachada
const HOOD_PROFILE = [[1.3, -0.1], [1.36, 1.0], [1.36, 2.1], [1.22, 3.05], [0.92, 3.72], [0.5, 4.08], [0.0, 4.18]];
const hoodGeometry = () => {
  const geo = new THREE.LatheGeometry(v2(HOOD_PROFILE), 72, Math.PI / 2, Math.PI);
  geo.scale(1, 1, 0.8);
  geo.computeVertexNormals();
  return prepare(geo);
};
// canto grueso del arco: un tubo que recorre el borde delantero
const hoodRimGeometry = () => {
  const half = HOOD_PROFILE.map(([r, y]) => new THREE.Vector3(r, y, 0));
  const pts = [...half, ...half.slice(0, -1).reverse().map((p) => new THREE.Vector3(-p.x, p.y, 0))];
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const geo = new THREE.TubeGeometry(curve, 160, 0.13, 12, false);
  return prepare(geo);
};

// Caracolito: cúpula con la espiral en relieve en la cara delantera (centro en 0,0)
const caracolitoGeometry = () => {
  const rx = 1.62;
  const ry = 2.05;
  const rz = 1.42;
  const geo = new THREE.SphereGeometry(1, 240, 120, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const spiral = { x: -0.05, y: 1.22, R: 0.98, turns: 3.6 };
  const b = spiral.R / (Math.PI * 2 * spiral.turns);
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    v.set(v.x * rx, v.y * ry, v.z * rz);
    if (v.z > 0.2) {
      const dx = v.x - spiral.x;
      const dy = v.y - spiral.y;
      const r = Math.hypot(dx, dy);
      if (r < spiral.R * 1.05) {
        const phi = Math.atan2(dy, dx) + Math.PI;
        const k = Math.round((r - b * phi) / (2 * Math.PI * b));
        const dist = Math.abs(r - b * (phi + 2 * Math.PI * k));
        // relieve en "escalón" redondeado, como el yeso modelado de la foto
        const ridge = Math.exp(-((dist / 0.06) ** 2)) * (1 - smooth(spiral.R * 0.82, spiral.R * 1.05, r));
        const center = Math.exp(-((r / 0.1) ** 2));
        const nn = new THREE.Vector3(v.x / (rx * rx), v.y / (ry * ry), v.z / (rz * rz)).normalize();
        v.addScaledVector(nn, 0.12 * Math.max(ridge, center));
      }
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return prepare(geo);
};

const archShape = (w, h) => {
  const s = new THREE.Shape();
  const r = w / 2;
  s.moveTo(-r, 0);
  s.lineTo(-r, h - r);
  s.absarc(0, h - r, r, Math.PI, 0, true);
  s.lineTo(r, 0);
  s.lineTo(-r, 0);
  return s;
};

const porchGeometry = () => {
  const outer = archShape(1.3, 1.75);
  outer.holes.push(archShape(0.8, 1.22));
  const geo = new THREE.ExtrudeGeometry(outer, { depth: 1.4, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 3, curveSegments: 24 });
  geo.translate(0, 0, -0.7);
  return prepare(geo);
};

const windowShape = (kind, w, h) => {
  if (kind === 'arch') return archShape(w, h);
  const s = new THREE.Shape();
  s.absellipse(0, h / 2, w / 2, h / 2, 0, Math.PI * 2, false, 0);
  return s;
};

const paint = (geo, hex) => {
  const c = new THREE.Color(hex);
  const g = geo.index ? geo.toNonIndexed() : geo;
  const arr = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < arr.length; i += 3) arr.set([c.r, c.g, c.b], i);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
};

// palmera de coco: tronco curvo con anillos + corona de hojas plumosas
const palmGeometry = () => {
  const parts = [];
  const H = 3.7;
  const trunk = new THREE.CylinderGeometry(0.09, 0.14, H, 8, 14);
  trunk.translate(0, H / 2, 0);
  const tp = trunk.attributes.position;
  for (let i = 0; i < tp.count; i += 1) {
    const y = tp.getY(i);
    const ring = 1 + 0.06 * Math.sin(y * 18);
    tp.setX(i, tp.getX(i) * ring + 0.45 * (y / H) ** 2);
    tp.setZ(i, tp.getZ(i) * ring);
  }
  trunk.computeVertexNormals();
  parts.push(paint(trunk, '#8E8170'));
  const top = new THREE.Vector3(0.45, H, 0);
  for (let i = 0; i < 14; i += 1) {
    const len = 1.3 + (i % 3) * 0.18;
    const f = new THREE.PlaneGeometry(len, 0.5, 14, 1);
    const fp = f.attributes.position;
    for (let j = 0; j < fp.count; j += 1) {
      const x = fp.getX(j) + len / 2;
      const t = x / len;
      fp.setXYZ(j, x, 0.25 * t - 0.95 * t * t, fp.getY(j));
    }
    f.rotateX((i % 2 ? 1 : -1) * 0.25);
    f.rotateZ(0.15 + (i % 4) * 0.08);
    f.rotateY((i / 14) * Math.PI * 2 + (i % 3) * 0.2);
    f.translate(top.x, top.y, top.z);
    parts.push(paint(f, i % 3 === 0 ? '#4C7A33' : i % 3 === 1 ? '#5A8A3C' : '#41692C'));
  }
  // cocos
  const nut = new THREE.IcosahedronGeometry(0.1, 0);
  [[0.1, 0], [-0.08, 0.08], [0, -0.1]].forEach(([dx, dz]) => {
    const g = nut.clone();
    g.translate(top.x + dx, top.y - 0.12, top.z + dz);
    parts.push(paint(g, '#7E8A3C'));
  });
  const geo = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
  geo.computeVertexNormals();
  return geo;
};

// copa de árbol tropical: grupo de bultos
const treeGeometry = () => {
  const parts = [];
  const rnd = seeded(11);
  for (let i = 0; i < 12; i += 1) {
    const g = new THREE.IcosahedronGeometry(0.3 + rnd() * 0.26, 1);
    const a = rnd() * Math.PI * 2;
    const r = i === 0 ? 0 : 0.28 + rnd() * 0.52;
    sphereNormals(g);
    const y = i === 0 ? 0.32 : 0.04 + rnd() * 0.42;
    g.translate(Math.cos(a) * r, y, Math.sin(a) * r);
    // cada bulto con su tono: más claro arriba (sol), más amarillo o más azul al azar
    const b = 0.74 + rnd() * 0.3 + y * 0.16;
    const warm = rnd() * 0.12;
    const col = new Float32Array(g.attributes.position.count * 3);
    for (let j = 0; j < col.length; j += 3) col.set([b * (1 + warm), b * (1 + warm * 0.5), b * (1 - warm)], j);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    parts.push(g);
  }
  const geo = mergeGeometries(parts);
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.12 * Math.sin(v.x * 7.1 + v.y * 5.3) * Math.cos(v.z * 6.7 - v.y * 3.1);
    p.setXYZ(i, v.x * k, v.y * k * 0.85, v.z * k);
  }
  return geo;
};

// normales radiales: las esferas facetadas se ven suaves
const sphereNormals = (g) => {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) {
    v.fromBufferAttribute(p, i).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
};

const bushGeometry = () => {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  sphereNormals(geo);
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.18 * Math.sin(v.x * 5.1 + v.y * 3.3) * Math.cos(v.z * 4.7 - v.y * 2.1);
    v.multiplyScalar(k);
    p.setXYZ(i, v.x, Math.max(v.y, -0.15) * 0.7, v.z);
  }
  return geo;
};

const rockGeometry = () => {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  const rnd = seeded(5);
  for (let i = 0; i < p.count; i += 1) {
    v.fromBufferAttribute(p, i).multiplyScalar(0.75 + rnd() * 0.5);
    p.setXYZ(i, v.x, Math.max(v.y, -0.1) * 0.55, v.z);
  }
  geo.computeVertexNormals();
  return geo;
};

const loungerGeometry = () => {
  const base = new RoundedBoxGeometry(0.55, 0.1, 1.55, 2, 0.04);
  base.translate(0, 0.28, 0);
  const back = new RoundedBoxGeometry(0.55, 0.08, 0.6, 2, 0.03);
  back.rotateX(-0.75);
  back.translate(0, 0.48, -0.75);
  const legs = new THREE.BoxGeometry(0.5, 0.25, 0.05);
  legs.translate(0, 0.12, 0.65);
  return mergeGeometries([base.toNonIndexed(), back.toNonIndexed(), legs.toNonIndexed()]);
};

// ── Ventanas (coordenadas de la casa; se proyectan sobre la superficie real) ──
const WINDOWS = [
  // casa principal: ojos de buey a la izquierda del arco (medidos en la foto)
  { piece: 'main', x: -1.4, y: 1.95, kind: 'oval', w: 0.68, h: 0.72, bars: true },
  { piece: 'main', x: -0.48, y: 2.0, kind: 'oval', w: 0.34, h: 0.6 },
  { piece: 'main', x: -1.4, y: 0.4, kind: 'arch', w: 0.6, h: 0.85, bars: true },
  { piece: 'main', x: -0.55, y: 0.45, kind: 'oval', w: 0.42, h: 0.62 },
  // bajo el arco: vidriera alta y puertas de cristal
  { piece: 'main', x: 0.6, y: 1.55, kind: 'arch', w: 1.0, h: 1.05, bars: true },
  { piece: 'main', x: 0.55, y: 0.02, kind: 'arch', w: 1.2, h: 1.18, bars: true },
  { piece: 'main', x: 1.75, y: 0.6, kind: 'oval', w: 0.32, h: 0.55 },
  // Caracolito
  { piece: 'caracolito', x: -5.2, y: 0.5, kind: 'oval', w: 0.72, h: 0.55, bars: true },
  { piece: 'caracolito', x: -3.9, y: 0.5, kind: 'oval', w: 0.34, h: 0.52 },
  // cúpula de atrás
  { piece: 'turban', x: -1.75, y: 0.02, kind: 'arch', w: 0.52, h: 0.98, wood: true },
  { piece: 'turban', x: -1.05, y: 0.68, kind: 'round', w: 0.38, h: 0.38 },
  { piece: 'turban', x: -2.85, y: 0.72, kind: 'round', w: 0.3, h: 0.3 },
];

export const createHouse = ({ shell }) => {
  const root = new THREE.Group();
  root.name = 'house';
  const H = MATCH_CUT.house;

  const wall = () => createShellMaterial(false, THREE.FrontSide);
  const wood = solidMaterial('#A57E57', { stripes: 9 });
  const darkWood = solidMaterial('#7A5A3E', { stripes: 6 });
  const thatch = solidMaterial('#B89462', { stripes: 46 });
  const glass = solidMaterial('#20292E', { glass: 1 });
  const blue = solidMaterial('#1F5FC4', { side: THREE.DoubleSide });
  const white = solidMaterial('#F2EFE8');
  const charcoal = solidMaterial('#34383A');
  const tankBlue = solidMaterial('#2B6AA8');
  const rockMat = solidMaterial('#A59E8E', { leafy: 0.4 });
  const cushion = solidMaterial('#D9CCB6');

  const revealVec = new THREE.Vector3(0, 0, 0);
  const stone = solidMaterial('#EBDFCB', { reveal: revealVec, tiles: 0 });
  const pathStone = solidMaterial('#DCCFB9', { reveal: revealVec, tiles: 1.6 });
  const yardStone = solidMaterial('#E4E1DA', { reveal: revealVec, tiles: 1.2 });

  const pieces = {};
  const growers = []; // piezas que crecen con la línea de luz
  const poppers = []; // piezas que aparecen con escala

  const addPiece = (name) => {
    const g = new THREE.Group();
    g.name = name;
    root.add(g);
    pieces[name] = g;
    return g;
  };

  // ── suelo: terraza crema, camino lateral, patio de atrás ──
  const ground = addPiece('terrace');
  const terraceOutline = smoothOutline(PLAN.terrace, 120);
  ground.add(new THREE.Mesh(prepare(flatShape(terraceOutline, 0.04)), stone));
  ground.add(new THREE.Mesh(prepare(flatShape(smoothOutline(PLAN.path, 60), 0.025)), pathStone));
  ground.add(new THREE.Mesh(prepare(flatShape(smoothOutline(PLAN.yard, 60), 0.03)), yardStone));

  // ── casa principal: torre bajo la espira (ojos de buey) + ala con la loggia ──
  const main = addPiece('main');
  const mainMat = wall();
  const towerVol = wallVolume({ cx: -1.3, cz: 0.65, w: 2.5, d: 2.4, h: 3.05, n: 2.6, taper: 0.1, flare: 0.16 });
  const towerMesh = new THREE.Mesh(towerVol.geo, mainMat);
  const wingMat = wall();
  const wingVol = wallVolume({ cx: 0.75, cz: 0.35, w: 2.9, d: 2.9, h: 2.55, n: 3.2, taper: 0.04, seed: 2.3 });
  const wingMesh = new THREE.Mesh(wingVol.geo, wingMat);
  main.add(towerMesh, wingMesh);
  growers.push({ mat: mainMat, top: 3.4, start: 0.3, end: 0.52 });
  growers.push({ mat: wingMat, top: 2.9, start: 0.33, end: 0.53 });

  const parapetMat = wall();
  const parapet = new THREE.Mesh(parapetGeometry(wingVol), parapetMat);
  main.add(parapet);
  growers.push({ mat: parapetMat, top: 3.3, start: 0.52, end: 0.6 });

  const skirtMat = wall();
  const skirt = new THREE.Mesh(roofSkirtGeometry(), skirtMat);
  skirt.position.set(-1.25, 0, 0.75);
  main.add(skirt);
  growers.push({ mat: skirtMat, top: 3.6, start: 0.44, end: 0.57 });

  // gran arco: se apoya en la torre y cubre la loggia del ala
  const hoodMat = createShellMaterial(false, THREE.DoubleSide);
  const hood = new THREE.Mesh(hoodGeometry(), hoodMat);
  const hoodRim = new THREE.Mesh(hoodRimGeometry(), hoodMat);
  [hood, hoodRim].forEach((m) => {
    m.position.set(0.55, 0, 2.38);
    m.scale.set(0.98, 1.02, 1);
  });
  main.add(hood, hoodRim);
  const lipMat = wall();
  const lipWall = new THREE.Mesh(lipWallGeometry(), lipMat);
  lipWall.position.set(1.85, 0, 1.55);
  main.add(lipWall);
  growers.push({ mat: lipMat, top: 3.1, start: 0.42, end: 0.6 });
  growers.push({ mat: hoodMat, top: 4.35, start: 0.4, end: 0.6 });

  // depósito de agua azul y caseta en la azotea
  const tank = new THREE.Group();
  const tankBody = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.6, 24), tankBlue);
  tankBody.position.y = 0.42;
  const tankBase = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.12, 24), white);
  tankBase.position.y = 0.06;
  tank.add(tankBody, tankBase);
  tank.position.set(1.0, wingVol.top, -0.35);
  main.add(tank);
  poppers.push({ obj: tank, start: 0.6, end: 0.72, fromY: true });

  // ── Caracolito ──
  const car = addPiece('caracolito');
  const carMat = wall();
  const carMesh = new THREE.Mesh(caracolitoGeometry(), carMat);
  carMesh.position.set(-4.3, 0, 0.8);
  car.add(carMesh);
  growers.push({ mat: carMat, top: 2.2, start: 0.28, end: 0.55 });

  // ── pórtico entre Caracolito y casa ──
  const porch = addPiece('porch');
  const porchMat = wall();
  const porchMesh = new THREE.Mesh(porchGeometry(), porchMat);
  porchMesh.position.set(-2.62, 0, 1.0);
  porch.add(porchMesh);
  growers.push({ mat: porchMat, top: 1.9, start: 0.4, end: 0.58 });

  // ── cúpula "turbante" detrás ──
  const turban = addPiece('turban');
  const turbanMat = wall();
  const drum = new THREE.Mesh(prepare(new THREE.CylinderGeometry(1.25, 1.3, 1.45, 72, 1)), turbanMat);
  drum.position.set(-2.0, 0.72, -4.05);
  const turbanRoofMat = createShellMaterial(true, THREE.FrontSide);
  turbanRoofMat.uniforms.uBackPink.value = 0;
  const turbanRoof = new THREE.Mesh(buildConchGeometry({ ...CONCH, spikeLen: 0, mouth: 0, drop: 0.62, bUp: 0.24 }), turbanRoofMat);
  turbanRoof.scale.setScalar(2.6);
  turbanRoof.position.set(-2.0, 1.0, -4.05);
  turbanRoof.rotation.y = 1.2;
  turban.add(drum, turbanRoof);
  growers.push({ mat: turbanMat, top: 1.6, start: 0.34, end: 0.56 });
  growers.push({ mat: turbanRoofMat, top: 3.4, start: 0.44, end: 0.64 });
  growers.forEach((g) => {
    if (g.mat === turbanRoofMat) g.top = 3.4;
  });

  // ── muros del patio ──
  const walls = addPiece('walls');
  const wallsMat = wall();
  [
    [-4.3, 0.45, -4.6, 2.4, 0.9, 0.26, 0.05],
    [-0.45, 0.5, -3.4, 0.26, 1.0, 2.0, 0],
    [-5.55, 0.45, -3.5, 0.26, 0.9, 2.3, 0],
    [1.55, 0.5, -2.2, 0.26, 1.0, 1.6, 0.3],
  ].forEach(([x, y, z, w, h, d, ry]) => {
    const m = new THREE.Mesh(prepare(new RoundedBoxGeometry(w, h, d, 3, 0.1)), wallsMat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    walls.add(m);
  });
  growers.push({ mat: wallsMat, top: 1.1, start: 0.45, end: 0.6 });

  // ── balcón de madera bajo el arco ──
  const balcony = new THREE.Group();
  const slabMat = wall();
  const slab = new THREE.Mesh(prepare(new RoundedBoxGeometry(1.7, 0.14, 0.8, 3, 0.06)), slabMat);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.36, 0.05), wood);
  rail.position.set(0, 0.25, 0.38);
  balcony.add(slab, rail);
  growers.push({ mat: slabMat, top: 1.7, start: 0.55, end: 0.65 });
  poppers.push({ obj: rail, start: 0.6, end: 0.72 });

  // ── piscina y jacuzzi ──
  const pool = addPiece('pool');
  const poolMat = poolMaterial(0);
  const poolMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 4.4).rotateX(-Math.PI / 2), poolMat);
  poolMesh.position.set(-3.8, 0.115, 4.9);
  poolMesh.renderOrder = 3;
  pool.add(poolMesh);

  const jac = addPiece('jacuzzi');
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(PLAN.deck.r, PLAN.deck.r, 0.1, 8), darkWood);
  deck.position.set(PLAN.deck.x, 0.05, PLAN.deck.z);
  const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.5, 40, 1, true), darkWood);
  tub.position.set(PLAN.deck.x, 0.35, PLAN.deck.z);
  const tubRim = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.06, 8, 40).rotateX(Math.PI / 2), white);
  tubRim.position.set(PLAN.deck.x, 0.6, PLAN.deck.z);
  const jacWaterMat = poolMaterial(1);
  const jacWater = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3).rotateX(-Math.PI / 2), jacWaterMat);
  jacWater.position.set(PLAN.deck.x, 0.52, PLAN.deck.z);
  jacWater.renderOrder = 3;
  jac.add(deck, tub, tubRim, jacWater);
  poppers.push({ obj: deck, start: 0.58, end: 0.7, fromY: true }, { obj: tub, start: 0.6, end: 0.72, fromY: true }, { obj: tubRim, start: 0.64, end: 0.74 });

  // ── pérgola de troncos con techo de carrizo, sofá debajo ──
  const perg = addPiece('pergola');
  const pg = new THREE.Group();
  pg.position.set(0.22, 0, 5.05);
  pg.rotation.y = -8 * DEG;
  [-1, 1].forEach((sx) =>
    [-1, 1].forEach((sz) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.9, 8), darkWood);
      post.position.set(sx * 0.9, 0.95, sz * 0.7);
      pg.add(post);
    }),
  );
  const roofT = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.1, 1.75), thatch);
  roofT.position.y = 1.95;
  const sofa = new THREE.Mesh(new RoundedBoxGeometry(1.6, 0.42, 0.75, 2, 0.08), white);
  sofa.position.set(0, 0.21, 0.25);
  const cushions = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.14, 0.62, 2, 0.06), cushion);
  cushions.position.set(0, 0.48, 0.25);
  pg.add(roofT, sofa, cushions);
  perg.add(pg);
  poppers.push({ obj: pg, start: 0.6, end: 0.76, fromY: true });

  // ── sombrillas azules y tumbonas ──
  const umb = addPiece('umbrellas');
  const canopyGeo = new THREE.ConeGeometry(0.66, 0.24, 4, 1, true).rotateY(Math.PI / 4).translate(0, 1.72, 0);
  const poleGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.75, 6).translate(0, 0.87, 0);
  [
    [-4.2, 7.25, 5],
    [-2.67, 6.9, -30],
  ].forEach(([x, z, ry]) => {
    const u = new THREE.Group();
    u.add(new THREE.Mesh(canopyGeo, blue), new THREE.Mesh(poleGeo, white));
    u.position.set(x, 0, z);
    u.rotation.y = ry * DEG;
    umb.add(u);
    poppers.push({ obj: u, start: 0.66, end: 0.8, fromY: true });
  });
  const lounger = loungerGeometry();
  [
    [-4.55, 7.2, 8],
    [-3.95, 7.3, 4],
    [-3.0, 6.95, -10],
    [-2.4, 6.8, -14],
  ].forEach(([x, z, ry], i) => {
    const l = new THREE.Mesh(lounger, white);
    l.position.set(x, 0.04, z);
    l.rotation.y = (180 + ry) * DEG;
    umb.add(l);
    poppers.push({ obj: l, start: 0.68 + i * 0.01, end: 0.8 + i * 0.01 });
  });

  // ── comedor exterior, tumbona negra y macetas ──
  const terraceFurn = addPiece('furniture');
  const table = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.05, 0.7), charcoal);
  top.position.y = 0.72;
  table.add(top);
  [-0.55, -0.18, 0.18, 0.55].forEach((dx) =>
    [-1, 1].forEach((sz) => {
      if (Math.abs(dx) > 0.5 && sz > 0) return;
      const chair = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.75, 0.42, 2, 0.05), white);
      chair.position.set(dx, 0.37, sz * 0.62);
      table.add(chair);
    }),
  );
  table.position.set(0.21, 0.05, 2.75);
  const blackLounger = new THREE.Mesh(lounger, charcoal);
  blackLounger.position.set(0.6, 0.05, 3.6);
  blackLounger.rotation.y = 70 * DEG;
  terraceFurn.add(table, blackLounger);
  poppers.push({ obj: table, start: 0.66, end: 0.8 }, { obj: blackLounger, start: 0.68, end: 0.82 });
  [
    [-2.4, 1.85],
    [-1.71, 3.0],
  ].forEach(([x, z]) => {
    const pot = new THREE.Group();
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.28, 0.4, 20), white);
    vase.position.y = 0.24;
    const plant = new THREE.Mesh(bushGeometry(), solidMaterial('#2E4A33', { leafy: 1 }));
    plant.scale.setScalar(0.42);
    plant.position.y = 0.52;
    pot.add(vase, plant);
    pot.position.set(x, 0.04, z);
    terraceFurn.add(pot);
    poppers.push({ obj: pot, start: 0.62, end: 0.76 });
  });

  // ── rocas de coral junto a la piscina y en la orilla ──
  const rockSpots = [
    [-4.85, 3.6, 0.22], [-4.4, 3.58, 0.16], [-3.35, 3.55, 0.2], [-5.95, 5.2, 0.25], [-4.7, 6.15, 0.22],
    [-3.1, 5.68, 0.24], [-1.85, 4.05, 0.18], [-2.2, 3.0, 0.3], [-6.2, 6.2, 0.2],
  ];
  const rnd = seeded(23);
  for (let i = 0; i < 16; i += 1) rockSpots.push([-6.5 + rnd() * 8, 8.7 + rnd() * 1.2, 0.14 + rnd() * 0.2]);
  const rockList = rockSpots.map(([x, z, s], i) => ({ x, z, s, r: i * 2.3 }));
  const rocks = new THREE.InstancedMesh(rockGeometry(), rockMat, rockList.length);
  rocks.frustumCulled = false;
  root.add(rocks);

  // ── ventanas: proyectadas sobre la superficie real de cada pieza ──
  const ray = new THREE.Raycaster();
  const hitFront = (mesh, x, y) => {
    mesh.updateMatrixWorld(true);
    ray.set(new THREE.Vector3(x, y, 30), new THREE.Vector3(0, 0, -1));
    const hit = ray.intersectObject(mesh, false)[0];
    if (!hit) return null;
    const n = hit.face.normal.clone().transformDirection(mesh.matrixWorld);
    return { point: hit.point, normal: n };
  };
  // las piezas se miden en coordenadas de la casa (antes de aplicar ningún ajuste)
  const probes = { main: [towerMesh, wingMesh], caracolito: [carMesh], turban: [drum] };
  // rayo desde delante contra las superficies de la pieza (en coordenadas de la casa)
  const hitPiece = (list, x, y) => {
    let best = null;
    list.forEach((probe) => {
      const saved = probe.parent;
      const tmp = new THREE.Group();
      tmp.add(probe);
      const hit = hitFront(probe, x, y);
      saved.add(probe);
      if (hit && (!best || hit.point.z > best.point.z)) best = hit;
    });
    return best;
  };
  WINDOWS.forEach((w, i) => {
    const hit = hitPiece(probes[w.piece], w.x, w.y + w.h / 2);
    if (!hit) return;
    const g = new THREE.Group();
    const frameGeo = new THREE.ShapeGeometry(windowShape(w.kind, w.w + 0.14, w.h + 0.14), 24);
    ensureAttributes(frameGeo);
    const frame = new THREE.Mesh(frameGeo, mainMat);
    frame.position.y = -0.07;
    const pane = new THREE.Mesh(new THREE.ShapeGeometry(windowShape(w.kind, w.w, w.h), 24), w.wood ? darkWood : glass);
    pane.position.z = 0.012;
    g.add(frame, pane);
    if (w.bars) {
      // carpintería blanca de la ventana (como en las fotos)
      const v = new THREE.Mesh(new THREE.BoxGeometry(0.035, w.h * 0.92, 0.02), white);
      v.position.set(0, w.h / 2, 0.025);
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(w.w * 0.9, 0.035, 0.02), white);
      hBar.position.set(0, w.h * 0.45, 0.025);
      g.add(v, hBar);
    }
    g.position.copy(hit.point).addScaledVector(hit.normal, 0.02);
    g.position.y -= w.h / 2;
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), hit.normal.clone().setY(0).normalize());
    pieces[w.piece].add(g);
    poppers.push({ obj: g, start: 0.56 + (i % 6) * 0.03, end: 0.68 + (i % 6) * 0.03 });
  });

  // balcón delante de la vidriera alta
  {
    const hit = hitPiece(probes.main, 0.6, 1.45);
    balcony.position.set(0.6, 1.45, (hit ? hit.point.z : 2.0) + 0.34);
    main.add(balcony);
  }

  // ── vegetación: selva alrededor, palmeras de coco, arriates morados ──
  const terracePoly = terraceOutline;
  const yardPoly = smoothOutline(PLAN.yard, 40);
  const pathPoly = smoothOutline(PLAN.path, 40);
  const nearBuildings = (x, z) =>
    (x > -2.5 && x < 2.3 && z > -1.5 && z < 2.4) || // casa
    Math.hypot((x + 4.3) / 1.9, (z - 0.8) / 1.7) < 1 || // Caracolito
    Math.hypot(x + 2.0, z + 4.05) < 1.75 || // cúpula
    (x > -3.2 && x < -2.1 && z > 0.2 && z < 1.8) || // pórtico
    Math.hypot(x - PLAN.deck.x, z - PLAN.deck.z) < 1.5; // jacuzzi
  const free = (x, z, m = 0) =>
    !pointInPoly(x, z, terracePoly) && !pointInPoly(x, z, yardPoly) && !pointInPoly(x, z, pathPoly) && !nearBuildings(x, z) && m >= 0;

  const rv = seeded(7);
  const trees = [];
  let guard = 0;
  while (trees.length < 235 && guard < 30000) {
    guard += 1;
    const x = -14 + rv() * 22;
    const z = -11 + rv() * 22;
    if (!free(x, z)) continue;
    // margen respecto a la terraza para que las copas no la invadan
    const m = [[0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]].some(([dx, dz]) => pointInPoly(x + dx, z + dz, terracePoly));
    if (m || z > 10.6) continue;
    // delante (orilla, abajo en la foto) solo matorral bajo; detrás, selva alta
    const front = z > 7.4;
    trees.push({ x, z, s: front ? 0.55 + rv() * 0.35 : 0.85 + rv() * 0.7, h: front ? 0.05 + rv() * 0.25 : 0.8 + rv() * 2.2, c: rv(), r: rv() * 6.28 });
  }
  const treeMat = solidMaterial('#ffffff', { leafy: 1, sway: 0.25, vertexColors: true });
  const treeMesh = new THREE.InstancedMesh(treeGeometry(), treeMat, trees.length);
  const greens = ['#1E3B1C', '#264722', '#2E5428', '#386130', '#436B35', '#1A3118', '#4F763B', '#2F4C26', '#5A7E36'].map((h) => new THREE.Color(h));
  trees.forEach((t, i) => treeMesh.setColorAt(i, greens[Math.floor(t.c * greens.length)]));
  treeMesh.instanceColor.needsUpdate = true;
  treeMesh.frustumCulled = false;
  root.add(treeMesh);

  // arbustos bajos en los bordes de la terraza y arriate morado bajo el Caracolito
  const shrubs = [];
  for (let i = 0; i < 46; i += 1) {
    const t = i / 46;
    const p = terracePoly[Math.floor(t * terracePoly.length)];
    const [x, z] = p;
    const out = [x - -2.3, z - 4.5];
    const len = Math.hypot(out[0], out[1]) || 1;
    const sx = x + (out[0] / len) * (0.35 + rv() * 0.3);
    const sz = z + (out[1] / len) * (0.35 + rv() * 0.3);
    if (nearBuildings(sx, sz) || sz < 1.5) continue;
    shrubs.push({ x: sx, z: sz, s: 0.35 + rv() * 0.3, c: '#3E6B3A', r: rv() * 6.28 });
  }
  for (let i = 0; i < 34; i += 1) {
    const a = Math.PI * (0.08 + (i / 33) * 0.84);
    const rr = 1.78 + rv() * 0.22;
    shrubs.push({ x: -4.3 + Math.cos(a) * rr * 1.03, z: 0.8 + Math.sin(a) * rr * 0.9, s: 0.17 + rv() * 0.08, c: ['#5B3A52', '#6B4260', '#4E3247', '#7A5068'][i % 4], r: rv() * 6.28 });
  }
  const shrubMesh = new THREE.InstancedMesh(bushGeometry(), solidMaterial('#ffffff', { leafy: 1, sway: 0.2 }), shrubs.length);
  shrubs.forEach((b, i) => shrubMesh.setColorAt(i, new THREE.Color(b.c)));
  shrubMesh.instanceColor.needsUpdate = true;
  shrubMesh.frustumCulled = false;
  root.add(shrubMesh);

  const palmSpots = [
    [-7.77, 3.38, 1.0], [-7.81, 5.38, 1.05], [-6.9, 7.3, 0.8], [1.9, 2.5, 1.1], [2.8, 1.0, 1.0],
    [-4.9, -0.6, 1.0], [-6.6, -3.1, 1.05], [-8.0, -1.1, 0.95], [2.9, 4.6, 0.85], [-5.8, 8.7, 0.6],
    [1.4, 8.5, 0.6], [-3.2, -7.0, 1.0], [0.8, -6.4, 1.05], [3.6, -3.0, 1.0], [-8.6, -4.6, 1.1], [-1.4, -1.9, 0.9],
  ];
  const palms = palmSpots.map(([x, z, s], i) => ({ x, z, s, r: i * 1.9 + 0.4 }));
  const palmMat = solidMaterial('#ffffff', { sway: 1, vertexColors: true, side: THREE.DoubleSide, comb: 1 });
  const palmMesh = new THREE.InstancedMesh(palmGeometry(), palmMat, palms.length);
  palmMesh.frustumCulled = false;
  root.add(palmMesh);

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const pv = new THREE.Vector3();
  const yAxis = new THREE.Vector3(0, 1, 0);
  const cx = -2.3;
  const cz = 3.0;
  const placeInstances = (mesh, list, p, t0, span, yOf, scaleOf) => {
    list.forEach((it, i) => {
      const d = Math.min(Math.hypot(it.x - cx, it.z - cz) / 14, 1);
      const k = easeOutBack(clamp01((p - (t0 + span * d)) / 0.18));
      q.setFromAxisAngle(yAxis, it.r || 0);
      const s = scaleOf(it) * k;
      m4.compose(pv.set(it.x, yOf(it) * k, it.z), q, sc.set(s, s, s));
      mesh.setMatrixAt(i, m4);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  const updateVegetation = (p) => {
    placeInstances(treeMesh, trees, p, 0.5, 0.3, (t) => t.h, (t) => t.s * 1.25);
    placeInstances(shrubMesh, shrubs, p, 0.58, 0.2, () => 0.05, (b) => b.s);
    placeInstances(palmMesh, palms, p, 0.55, 0.28, () => 0, (pl) => pl.s);
    placeInstances(rocks, rockList, p, 0.58, 0.15, () => 0.03, (r) => r.s);
  };

  // ── transformación concha (playa) → tejado de la casa principal ──
  const beach = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 1 };
  const roof = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 1 };
  const eul = new THREE.Euler();
  const roofObj = new THREE.Object3D();
  root.add(roofObj);
  const applyLayout = () => {
    root.position.fromArray(H.position);
    root.rotation.set(0, H.rotationY * DEG, 0);
    root.scale.setScalar(H.scale);
    Object.entries(pieces).forEach(([name, g]) => {
      const c = H[name];
      if (!c) return;
      g.position.fromArray(c.position);
      g.rotation.set(0, c.rotationY * DEG, 0);
      g.scale.setScalar(c.scale);
    });
    root.updateMatrixWorld(true);
  };
  const updateTransforms = () => {
    applyLayout();
    const s = MATCH_CUT.shell;
    beach.p.fromArray(s.position);
    beach.q.setFromEuler(eul.set(s.rotation[0] * DEG, s.rotation[1] * DEG, s.rotation[2] * DEG, 'YXZ'));
    beach.s = s.scale;
    const r = H.roof;
    roofObj.position.fromArray(r.position);
    roofObj.rotation.set(0, r.rotationY * DEG, 0);
    roofObj.scale.setScalar(r.scale);
    roofObj.updateMatrixWorld(true);
    roofObj.matrixWorld.decompose(roof.p, roof.q, sc);
    roof.s = sc.x;
  };

  let last = -1;
  const blobs = U.uBlobs.value;
  const wp = new THREE.Vector3();
  const revealCenter = new THREE.Vector3(-2.4, 0, 3.6);
  const setBlob = (i, x, z, r, h, k) => {
    wp.set(x, 0, z);
    root.localToWorld(wp);
    blobs[i].set(wp.x, wp.z, r * k * H.scale, h * k * H.scale);
  };

  // p = progreso del ensamblaje (0 = concha en la playa, 1 = casa completa)
  const update = (p, force = false) => {
    if (!force && Math.abs(p - last) < 1e-4) return false;
    last = p;
    root.visible = p > 0.001;

    // la concha se hincha y sube hasta ser el tejado mientras la casa crece debajo
    const k = smooth(0.1, 0.52, p);
    shell.position.lerpVectors(beach.p, roof.p, k);
    shell.quaternion.slerpQuaternions(beach.q, roof.q, k);
    shell.scale.setScalar(THREE.MathUtils.lerp(beach.s, roof.s, k));
    shell.updateMatrixWorld(true);
    // la concha se convierte en la espira real: gradas con puntas en estrella y cuernos
    const morph = shell.userData.material?.uniforms?.uMorph;
    if (morph) morph.value = smooth(0.22, 0.5, p);

    // el suelo de la casa se revela en círculo desde la piscina
    wp.copy(revealCenter);
    root.localToWorld(wp);
    revealVec.set(wp.x, wp.z, THREE.MathUtils.lerp(0, 16, smooth(0.14, 0.6, p)) * H.scale);

    growers.forEach((g) => {
      const t = clamp01((p - g.start) / (g.end - g.start));
      g.mat.uniforms.uGrowY.value = t >= 1 ? 1e4 : THREE.MathUtils.lerp(-0.4, g.top * H.scale, t);
      g.mat.uniforms.uGrowGlow.value = t > 0 && t < 1 ? Math.sin(Math.PI * t) : 0;
    });
    poppers.forEach((o) => {
      const t = easeOutBack(clamp01((p - o.start) / (o.end - o.start)));
      if (o.fromY) o.obj.scale.set(1, Math.max(t, 1e-4), 1);
      else o.obj.scale.setScalar(Math.max(t, 1e-4));
      o.obj.visible = t > 0.001;
    });
    poolMat.uniforms.uGrow.value = smooth(0.45, 0.72, p);
    jacWaterMat.uniforms.uGrow.value = smooth(0.66, 0.78, p);
    updateVegetation(p);

    // sombras de contacto mientras crece (luego manda la sombra del sol)
    const beachK = 1 - k;
    blobs[0].set(shell.position.x, shell.position.z, 0.4 * beach.s * beachK, 1.06 * beach.s * beachK);
    setBlob(1, -0.4, 0.5, 2.2, 3.8, smooth(0.3, 0.52, p));
    setBlob(2, -4.3, 0.8, 1.7, 2.1, smooth(0.28, 0.55, p));
    setBlob(3, -2.0, -4.05, 1.35, 3.0, smooth(0.34, 0.64, p));
    setBlob(4, 0.22, 5.05, 1.2, 1.6, smooth(0.6, 0.76, p));
    setBlob(5, -2.62, 1.0, 0.7, 1.6, smooth(0.4, 0.58, p));
    return true;
  };

  updateTransforms();
  update(0, true);

  return {
    root,
    pieces,
    update,
    shadowHidden: [poolMesh, jacWater],
    shadowCenter: () => {
      wp.set(-2.0, 0, 2.0);
      return root.localToWorld(wp).clone();
    },
    relayout: () => {
      updateTransforms();
      update(last < 0 ? 0 : last, true);
    },
    get progress() {
      return last;
    },
  };
};
