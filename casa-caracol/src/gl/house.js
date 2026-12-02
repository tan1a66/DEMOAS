import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createShellMaterial, ensureAttributes, buildConchGeometry, CONCH } from './shell.js';
import { NOISE, TIME, LIGHT, CAUSTICS } from './chunks.js';
import { U } from './uniforms.js';
import { MATCH_CUT } from '../story/matchcut.js';

// ─────────────────────────────────────────────────────────────────────────────
//  La conchiglia diventa la casa: maqueta blanca estilizada (NO realista) construida
//  a partir de la planta de la foto aérea y de las alturas de la fachada.
//  Coordenadas de la casa: x a la derecha, y arriba, +z = fachada (piscina, mar).
//  Cada pieza "crece" desde la arena con una línea de luz; las ventanas se abren,
//  la piscina se llena y la vegetación brota alrededor.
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
  const c = 1.5;
  return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2;
};
const seeded = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// ── Material sencillo (madera, sombrillas, vegetación, vidrio) ──
const solidVertex = /* glsl */ `
varying vec3 vWorld;
varying vec3 vN;
varying vec2 vUv;
varying vec3 vTint;
uniform float uSway;
uniform float uTime;
void main() {
  vec3 p = position;
  #ifdef USE_INSTANCING
    mat4 im = instanceMatrix;
  #else
    mat4 im = mat4(1.);
  #endif
  vec4 wp = modelMatrix * im * vec4(p, 1.);
  // vaivén muy leve (palmeras / arbustos)
  wp.x += uSway * sin(uTime * 1.1 + wp.z * .7) * .03 * max(p.y, 0.);
  vWorld = wp.xyz;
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
uniform vec3 uColor;
uniform vec3 uSand;
uniform float uStripes;
uniform float uGlass;
uniform float uLeafy;
varying vec3 vWorld;
varying vec3 vN;
varying vec2 vUv;
varying vec3 vTint;
void main() {
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 base = uColor * vTint;
  if (uStripes > 0.) base *= .86 + .14 * step(.45, fract(vUv.x * uStripes));
  if (uLeafy > 0.) base *= .78 + .38 * vnoise(vWorld.xz * 4.3 + vWorld.y * 3.1);
  float ndl = dot(N, uSunDir);
  float diff = clamp((ndl + .45) / 1.45, 0., 1.);
  float hemi = N.y * .5 + .5;
  vec3 amb = mix(uSand * .75, uSkyZenith * .5 + uSkyHorizon * .5, hemi);
  vec3 col = base * (uSunColor * diff * .78 + amb * .5);
  col *= mix(.72, 1., smoothstep(0., .3, vWorld.y));
  if (uGlass > 0.) {
    // vidrio oscuro con el cielo reflejado y un brillo diagonal
    vec3 R = reflect(-V, N);
    float f = pow(1. - max(dot(N, V), 0.), 2.5);
    vec3 sky = mix(uSkyHorizon, uSkyZenith, clamp(R.y * 1.5, 0., 1.));
    col = mix(vec3(.13, .18, .21), sky, .22 + .55 * f);
    col += .07 * smoothstep(.06, 0., abs(vUv.x - vUv.y * .7 - .25));
  }
  vec3 flatCol = mix(base, vec3(.25, .3, .33), uGlass) * mix(.82, 1., step(.4, diff));
  col = mix(col, flatCol, uFlat);
  gl_FragColor = vec4(col, 1.);
  #include <colorspace_fragment>
}
`;

const solidMaterial = (color, { stripes = 0, glass = 0, leafy = 0, sway = 0, side = THREE.FrontSide, vertexColors = false } = {}) =>
  new THREE.ShaderMaterial({
    uniforms: {
      ...U,
      uColor: { value: new THREE.Color(color) },
      uStripes: { value: stripes },
      uGlass: { value: glass },
      uLeafy: { value: leafy },
      uSway: { value: sway },
    },
    vertexShader: solidVertex,
    fragmentShader: solidFragment,
    side,
    vertexColors,
  });

// ── Agua de la piscina / jacuzzi: forma de riñón por SDF, cáusticas y borde de piedra ──
const poolFragment = /* glsl */ `
${NOISE}
${TIME}
${LIGHT}
${CAUSTICS}
uniform float uGrow;
uniform float uKind; // 0 = riñón, 1 = círculo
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
    d = smin(sdC(p, vec2(-.9, -.1), 1.2), sdC(p, vec2(.75, .12), 1.05), .8);
    d = smin(d, sdC(p, vec2(1.55, -.45), .72), .6);
    float entry = sdC(p, vec2(-1.85, 1.3), .78);
    shallow = 1. - smoothstep(-.3, .25, entry - d);
    d = smin(d, entry, .55);
  } else {
    d = length(p) - .55;
  }
  d += (1. - uGrow) * 2.6; // se llena desde el centro
  float aa = fwidth(d) + .004;
  float water = 1. - smoothstep(-aa, aa, d);
  float rim = (1. - smoothstep(-aa, aa, d - .2)) * (1. - water); // borde de piedra
  if (water + rim < .002) discard;

  vec3 V = normalize(cameraPosition - vWorld);
  vec3 rp = rippleField(vWorld.xz);
  vec3 cs = causticSample(vWorld.xz * 1.35, rp.xy + .03 * vec2(sin(vWorld.z * 3. + uTime), cos(vWorld.x * 3. - uTime)));
  float depth = smoothstep(0., -.9, d) * (1. - shallow * .7);
  vec3 turq = mix(vec3(.55, .87, .83), vec3(.2, .66, .66), depth);
  vec3 col = turq + cs * (.55 - depth * .2) * (1. - uFlat);
  float f = pow(1. - max(V.y, 0.), 3.);
  col = mix(col, skyColor(reflect(-V, vec3(0., 1., 0.))), f * .35);
  col = mix(col, vec3(1.), smoothstep(-.06, 0., d) * water * .5); // línea clara junto al borde
  col = mix(col, uCalce * .96, rim);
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

// Cuerpo de la casa principal: dos plantas de muros curvos que suben hasta el hombro
// de la concha (las puntas de la concha sobresalen como cuernos, como en la casa real).
const bodyGeometry = () => {
  const prof = [
    [0.0, -0.2], [1.42, -0.2], [1.46, 0.05], [1.42, 0.7], [1.34, 1.35], [1.3, 1.95],
    [1.32, 2.45], [1.38, 2.8], [1.24, 3.02], [0.75, 3.16], [0.0, 3.2],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(prof, 96);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const y = p.getY(i);
    // planta algo ovalada y orgánica
    const wob = 1 + 0.035 * Math.sin(Math.atan2(z, x) * 3 + y * 0.9);
    p.setXYZ(i, x * 1.08 * wob, y, z * 0.94 * wob);
  }
  geo.computeVertexNormals();
  return prepare(geo);
};

// El gran arco de la derecha: una "capucha" de concha (cuarto de cúpula) abierta hacia
// la fachada; debajo quedan el balcón de madera y las vidrieras.
const hoodGeometry = () => {
  const prof = [
    [1.12, -0.1], [1.18, 0.9], [1.2, 1.9], [1.1, 2.65], [0.82, 3.2], [0.42, 3.52], [0.0, 3.62],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(prof, 64, Math.PI / 2, Math.PI);
  geo.scale(1, 1, 0.85);
  geo.computeVertexNormals();
  return prepare(geo);
};

// Cúpula del Caracolito con la espiral en relieve en la cara delantera.
const caracolitoGeometry = () => {
  const rx = 1.75;
  const ry = 2.2;
  const rz = 1.45;
  const geo = new THREE.SphereGeometry(1, 220, 110, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const spiral = { x: 0.45, y: 1.18, R: 0.82, turns: 3.3 };
  const b = spiral.R / (Math.PI * 2 * spiral.turns);
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    n.copy(v).normalize();
    v.set(v.x * rx, v.y * ry, v.z * rz);
    if (v.z > 0.2) {
      const dx = v.x - spiral.x;
      const dy = v.y - spiral.y;
      const r = Math.hypot(dx, dy);
      if (r < spiral.R * 1.05) {
        const phi = Math.atan2(dy, dx) + Math.PI;
        const k = Math.round((r - b * phi) / (2 * Math.PI * b));
        const dist = Math.abs(r - b * (phi + 2 * Math.PI * k));
        const ridge = Math.exp(-((dist / 0.045) ** 2)) * (1 - smooth(spiral.R * 0.85, spiral.R * 1.05, r));
        const center = Math.exp(-((r / 0.09) ** 2));
        const nn = new THREE.Vector3(v.x / (rx * rx), v.y / (ry * ry), v.z / (rz * rz)).normalize();
        v.addScaledVector(nn, 0.075 * Math.max(ridge, center));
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
  const outer = archShape(1.35, 1.5);
  outer.holes.push(archShape(0.82, 1.08));
  const geo = new THREE.ExtrudeGeometry(outer, { depth: 1.3, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 3, curveSegments: 24 });
  geo.translate(0, 0, -0.65);
  return prepare(geo);
};

const windowShape = (kind, w, h) => {
  if (kind === 'arch') return archShape(w, h);
  const s = new THREE.Shape();
  s.absellipse(0, h / 2, w / 2, h / 2, 0, Math.PI * 2, false, 0);
  return s;
};

const palmGeometry = () => {
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.06, 0.1, 2.5, 7, 6);
  trunk.translate(0, 1.25, 0);
  const tp = trunk.attributes.position;
  for (let i = 0; i < tp.count; i += 1) tp.setX(i, tp.getX(i) + 0.18 * (tp.getY(i) / 2.5) ** 2);
  const paint = (geo, hex) => {
    const c = new THREE.Color(hex);
    const arr = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < arr.length; i += 3) arr.set([c.r, c.g, c.b], i);
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return geo;
  };
  parts.push(paint(trunk.toNonIndexed(), '#9C8E78'));
  for (let i = 0; i < 9; i += 1) {
    const f = new THREE.PlaneGeometry(1.55, 0.34, 10, 1);
    const fp = f.attributes.position;
    for (let j = 0; j < fp.count; j += 1) {
      const x = fp.getX(j) + 0.775;
      const taper = 1 - (x / 1.55) * 0.85;
      fp.setXYZ(j, x, -0.55 * (x / 1.55) ** 2 + 0.12 * (x / 1.55), fp.getY(j) * taper);
    }
    f.rotateY((i / 9) * Math.PI * 2 + (i % 2) * 0.2);
    f.translate(0.18, 2.5, 0);
    parts.push(paint(f.toNonIndexed(), i % 2 ? '#4F8A4C' : '#5E9A55'));
  }
  const geo = mergeGeometries(parts);
  geo.computeVertexNormals();
  return geo;
};

const bushGeometry = () => {
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.16 * Math.sin(v.x * 5.1 + v.y * 3.3) * Math.cos(v.z * 4.7 - v.y * 2.1);
    v.multiplyScalar(k);
    p.setXYZ(i, v.x, Math.max(v.y, -0.2) * 0.8, v.z);
  }
  geo.computeVertexNormals();
  return geo;
};

// ── Definición de las piezas (posiciones en coordenadas de la casa) ──
const WINDOWS = [
  // casa principal (fachada)
  { piece: 'main', x: -0.55, y: 1.85, kind: 'oval', w: 0.62, h: 0.66 },
  { piece: 'main', x: 0.32, y: 1.9, kind: 'oval', w: 0.34, h: 0.56 },
  { piece: 'main', x: -0.55, y: 0.3, kind: 'arch', w: 0.55, h: 0.8 },
  { piece: 'main', x: 0.3, y: 0.42, kind: 'oval', w: 0.36, h: 0.6 },
  { piece: 'main', x: -1.2, y: 1.15, kind: 'oval', w: 0.3, h: 0.5 },
  // Caracolito
  { piece: 'caracolito', x: -0.85, y: 0.62, kind: 'oval', w: 0.8, h: 0.62 },
  { piece: 'caracolito', x: 1.05, y: 0.62, kind: 'oval', w: 0.3, h: 0.55 },
  // cúpula de atrás
  { piece: 'turban', x: 0.4, y: 0.05, kind: 'arch', w: 0.5, h: 0.95, wood: true },
  { piece: 'turban', x: -0.55, y: 0.72, kind: 'round', w: 0.36, h: 0.36 },
];

export const createHouse = ({ shell }) => {
  const root = new THREE.Group();
  root.name = 'house';
  const H = MATCH_CUT.house;

  const wall = () => createShellMaterial(false, THREE.FrontSide);
  const wood = solidMaterial('#A9835D', { stripes: 9 });
  const woodDoor = solidMaterial('#8C6A4A', { stripes: 6 });
  const glass = solidMaterial('#20292E', { glass: 1 });
  const blue = solidMaterial('#2E62B8', { side: THREE.DoubleSide });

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

  // casa principal: muros curvos bajo la concha (la concha de la playa es su tejado)
  const main = addPiece('main');
  const mainMat = wall();
  const mainMesh = new THREE.Mesh(bodyGeometry(), mainMat);
  main.add(mainMesh);
  growers.push({ mat: mainMat, piece: main, top: 3.25, start: 0.2, end: 0.5 });

  // gran arco (capucha) a la derecha de la fachada
  const hoodMat = createShellMaterial(false, THREE.DoubleSide);
  const hood = new THREE.Mesh(hoodGeometry(), hoodMat);
  hood.position.set(2.05, 0, 0.95);
  main.add(hood);
  growers.push({ mat: hoodMat, piece: main, top: 3.7, start: 0.34, end: 0.58 });

  // Caracolito
  const car = addPiece('caracolito');
  const carMat = wall();
  car.add(new THREE.Mesh(caracolitoGeometry(), carMat));
  growers.push({ mat: carMat, piece: car, top: 2.3, start: 0.3, end: 0.56 });

  // pórtico entre Caracolito y casa
  const porch = addPiece('porch');
  const porchMat = wall();
  porch.add(new THREE.Mesh(porchGeometry(), porchMat));
  growers.push({ mat: porchMat, piece: porch, top: 1.6, start: 0.42, end: 0.58 });

  // cúpula "turbante" detrás: muro cilíndrico + concha lisa como tejado
  const turban = addPiece('turban');
  const turbanMat = wall();
  const drum = new THREE.Mesh(prepare(new THREE.CylinderGeometry(1.22, 1.3, 1.4, 72, 1)), turbanMat);
  drum.position.y = 0.7;
  const roofGeo = buildConchGeometry({ ...CONCH, spikeLen: 0, mouth: 0, drop: 0.62, bUp: 0.24 });
  const turbanRoofMat = createShellMaterial(true, THREE.FrontSide);
  turbanRoofMat.uniforms.uBackPink.value = 0;
  const turbanRoof = new THREE.Mesh(roofGeo, turbanRoofMat);
  turbanRoof.scale.setScalar(2.1);
  turbanRoof.position.y = 0.62;
  turbanRoof.rotation.y = 1.2;
  turban.add(drum, turbanRoof);
  growers.push({ mat: turbanMat, piece: turban, top: 1.6, start: 0.36, end: 0.56 });
  growers.push({ mat: turbanRoofMat, piece: turban, top: 2.7, start: 0.46, end: 0.64 });

  // muros del jardín
  const walls = addPiece('walls');
  const wallsMat = wall();
  const wallA = new THREE.Mesh(prepare(new RoundedBoxGeometry(2.8, 1.0, 0.26, 3, 0.1)), wallsMat);
  wallA.position.set(-3.85, 0.5, -3.3);
  const wallB = new THREE.Mesh(prepare(new RoundedBoxGeometry(0.26, 1.15, 2.6, 3, 0.1)), wallsMat);
  wallB.position.set(1.4, 0.57, -2.75);
  walls.add(wallA, wallB);
  growers.push({ mat: wallsMat, piece: walls, top: 1.2, start: 0.45, end: 0.6 });

  // balcón con barandilla de madera (en la fachada de la casa principal)
  const balcony = new THREE.Group();
  const slabMat = wall();
  const slab = new THREE.Mesh(prepare(new RoundedBoxGeometry(2.0, 0.14, 0.9, 3, 0.06)), slabMat);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.36, 0.05), wood);
  rail.position.set(0, 0.25, 0.43);
  balcony.add(slab, rail);
  growers.push({ mat: slabMat, piece: main, top: 1.7, start: 0.55, end: 0.65 });
  poppers.push({ obj: rail, start: 0.6, end: 0.72 });

  // piscina, jacuzzi
  const pool = addPiece('pool');
  const poolMat = poolMaterial(0);
  const poolMesh = new THREE.Mesh(new THREE.PlaneGeometry(7, 5).rotateX(-Math.PI / 2), poolMat);
  poolMesh.position.y = 0.012;
  poolMesh.renderOrder = 3;
  pool.add(poolMesh);

  const jac = addPiece('jacuzzi');
  const jacMat = wall();
  const tub = new THREE.Mesh(prepare(new THREE.CylinderGeometry(0.72, 0.78, 0.42, 48)), jacMat);
  tub.position.y = 0.21;
  const jacWaterMat = poolMaterial(1);
  const jacWater = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6).rotateX(-Math.PI / 2), jacWaterMat);
  jacWater.position.y = 0.43;
  jacWater.renderOrder = 3;
  jac.add(tub, jacWater);
  growers.push({ mat: jacMat, piece: jac, top: 0.5, start: 0.6, end: 0.7 });

  // pérgola de madera
  const perg = addPiece('pergola');
  const pg = [];
  [-1, 1].forEach((sx) =>
    [-1, 1].forEach((sz) => {
      const post = new THREE.BoxGeometry(0.12, 1.75, 0.12);
      post.translate(sx * 1.05, 0.875, sz * 0.95);
      pg.push(post);
    }),
  );
  [-1, 1].forEach((sz) => {
    const beam = new THREE.BoxGeometry(2.35, 0.1, 0.13);
    beam.translate(0, 1.75, sz * 0.95);
    pg.push(beam);
  });
  for (let i = 0; i < 12; i += 1) {
    const slat = new THREE.BoxGeometry(0.1, 0.05, 2.2);
    slat.translate(-1.1 + (i / 11) * 2.2, 1.83, 0);
    pg.push(slat);
  }
  const pergMesh = new THREE.Mesh(mergeGeometries(pg), wood);
  perg.add(pergMesh);
  poppers.push({ obj: pergMesh, start: 0.6, end: 0.75, fromY: true });

  // sombrillas azules
  const umb = addPiece('umbrellas');
  const umbGeo = mergeGeometries([
    new THREE.ConeGeometry(1.0, 0.34, 4, 1, true).rotateY(Math.PI / 4).translate(0, 1.62, 0),
  ]);
  const poleGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6).translate(0, 0.8, 0);
  [
    [-1.15, 0.2, 0.2],
    [1.15, -0.2, -0.15],
  ].forEach(([x, z, ry]) => {
    const u = new THREE.Group();
    u.add(new THREE.Mesh(umbGeo, blue), new THREE.Mesh(poleGeo, wood));
    u.position.set(x, 0, z);
    u.rotation.y = ry;
    umb.add(u);
    poppers.push({ obj: u, start: 0.66, end: 0.8, fromY: true });
  });

  // ── colocar piezas en su posición por defecto para situar ventanas y balcón ──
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

  // Ventanas: se proyectan sobre la superficie real de cada pieza (rayo desde delante).
  const ray = new THREE.Raycaster();
  const placeOnSurface = (mesh, x, y) => {
    ray.set(new THREE.Vector3(x, y, 30), new THREE.Vector3(0, 0, -1));
    const hit = ray.intersectObject(mesh, false)[0];
    if (!hit) return null;
    const n = hit.face.normal.clone().transformDirection(mesh.matrixWorld);
    return { point: hit.point, normal: n };
  };
  // las piezas se miden en su propio espacio (sin transformar)
  const measure = (pieceName) => {
    const g = pieces[pieceName];
    const meshes = g.children.filter((o) => o.isMesh);
    const clone = new THREE.Group();
    meshes.forEach((m) => {
      const c = new THREE.Mesh(m.geometry);
      c.position.copy(m.position);
      c.rotation.copy(m.rotation);
      c.scale.copy(m.scale);
      clone.add(c);
    });
    clone.updateMatrixWorld(true);
    return clone;
  };

  const windowsByPiece = {};
  WINDOWS.forEach((wspec, i) => {
    const probe = measure(wspec.piece);
    let hit = null;
    for (const m of probe.children.slice(0, 1)) {
      hit = placeOnSurface(m, wspec.x, wspec.y + wspec.h / 2);
      if (hit) break;
    }
    if (!hit) return;
    const g = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.ShapeGeometry(windowShape(wspec.kind, wspec.w + 0.14, wspec.h + 0.14), 24), mainMat);
    frame.position.set(0, -0.07, 0);
    ensureAttributes(frame.geometry);
    const pane = new THREE.Mesh(new THREE.ShapeGeometry(windowShape(wspec.kind, wspec.w, wspec.h), 24), wspec.wood ? woodDoor : glass);
    pane.position.z = 0.012;
    g.add(frame, pane);
    g.position.copy(hit.point).addScaledVector(hit.normal, 0.02);
    g.position.y -= wspec.h / 2;
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), hit.normal.clone().setY(0).normalize());
    pieces[wspec.piece].add(g);
    poppers.push({ obj: g, start: 0.56 + (i % 6) * 0.03, end: 0.68 + (i % 6) * 0.03 });
    (windowsByPiece[wspec.piece] ||= []).push(g);
  });

  // bajo el arco: vidriera alta, balcón de madera y puertas de cristal
  {
    balcony.position.set(2.05, 1.5, 1.25);
    main.add(balcony);
    const upper = new THREE.Mesh(new THREE.ShapeGeometry(archShape(1.5, 1.25), 24), glass);
    upper.position.set(2.05, 1.6, 0.12);
    const lower = new THREE.Mesh(new THREE.ShapeGeometry(archShape(1.7, 1.3), 24), glass);
    lower.position.set(2.05, 0.02, 0.2);
    main.add(upper, lower);
    poppers.push({ obj: upper, start: 0.56, end: 0.68 }, { obj: lower, start: 0.58, end: 0.7 });
  }

  // ── vegetación: arbustos y palmeras alrededor (no sobre la terraza ni las casas) ──
  const rnd = seeded(7);
  const inside = (x, z, x0, x1, z0, z1) => x > x0 && x < x1 && z > z0 && z < z1;
  const clear = (x, z) =>
    inside(x, z, -8.3, 3.1, -0.4, 9.6) || // terraza y piscina
    inside(x, z, -8.2, 3.0, -2.8, 2.9) || // casas
    inside(x, z, -5.2, 2.6, -5.4, -0.4) || // patio de atrás y cúpula
    Math.hypot(x - 1.5, z - 7.4) < 1.3;
  const bushes = [];
  let guard = 0;
  while (bushes.length < 170 && guard < 8000) {
    guard += 1;
    const x = -13.5 + rnd() * 22;
    const z = -12.5 + rnd() * 23.5;
    if (clear(x, z)) continue;
    bushes.push({ x, z, s: 0.55 + rnd() * 0.9, c: rnd() });
  }
  const bushMat = solidMaterial('#ffffff', { leafy: 1, sway: 0.4 });
  const bushMesh = new THREE.InstancedMesh(bushGeometry(), bushMat, bushes.length);
  const greens = ['#355E43', '#3E6B47', '#4C7A4E', '#5C8A57', '#2F5640'].map((h) => new THREE.Color(h));
  bushes.forEach((b, i) => bushMesh.setColorAt(i, greens[Math.floor(b.c * greens.length)]));
  bushMesh.instanceColor.needsUpdate = true;
  bushMesh.frustumCulled = false;
  root.add(bushMesh);

  const palmSpots = [
    [-7.6, 2.6], [-8.2, 6.6], [-9.5, -1.5], [3.6, 4.0], [3.4, 8.0], [4.4, 1.0], [-7.2, 9.6],
    [-4.6, -5.8], [-0.8, -6.6], [2.8, -4.8], [-8.4, -5.0], [-3.2, -8.8], [1.6, -9.4], [-6.8, -8.2],
  ];
  const palms = palmSpots.map(([x, z], i) => ({ x, z, s: (0.95 + ((i * 37) % 10) / 22) * (z > 9 ? 0.75 : 1), r: i * 1.7 }));
  const palmMat = solidMaterial('#ffffff', { sway: 1, vertexColors: true, side: THREE.DoubleSide });
  const palmMesh = new THREE.InstancedMesh(palmGeometry(), palmMat, palms.length);
  palmMesh.frustumCulled = false;
  root.add(palmMesh);

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const pv = new THREE.Vector3();
  const maxD = 13;
  const updateVegetation = (p) => {
    bushes.forEach((b, i) => {
      const t0 = 0.52 + 0.28 * Math.min(Math.hypot(b.x + 1.5, b.z - 1) / maxD, 1);
      const k = easeOutBack(clamp01((p - t0) / 0.2)) * b.s;
      q.setFromAxisAngle(pv.set(0, 1, 0), b.c * 6.28);
      m4.compose(pv.set(b.x, 0.15 * k, b.z), q, sc.set(k, k, k));
      bushMesh.setMatrixAt(i, m4);
    });
    bushMesh.instanceMatrix.needsUpdate = true;
    palms.forEach((pl, i) => {
      const t0 = 0.55 + 0.25 * Math.min(Math.hypot(pl.x + 1.5, pl.z - 1) / maxD, 1);
      const k = easeOutBack(clamp01((p - t0) / 0.22)) * pl.s;
      q.setFromAxisAngle(pv.set(0, 1, 0), pl.r);
      m4.compose(pv.set(pl.x, 0, pl.z), q, sc.set(k, k, k));
      palmMesh.setMatrixAt(i, m4);
    });
    palmMesh.instanceMatrix.needsUpdate = true;
  };

  // ── transformación concha (playa) → tejado ──
  const beach = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 1 };
  const roof = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 1 };
  const eul = new THREE.Euler();
  const roofObj = new THREE.Object3D();
  root.add(roofObj);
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
  const setBlob = (i, obj, r, h, k) => {
    obj.getWorldPosition(wp);
    blobs[i].set(wp.x, wp.z, r * k * H.scale, h * k * H.scale);
  };

  // p = progreso del ensamblaje (0 = concha en la playa, 1 = casa completa)
  const update = (p, force = false) => {
    if (!force && Math.abs(p - last) < 1e-4) return;
    last = p;
    root.visible = p > 0.001;

    // la concha se hincha y sube hasta ser el tejado mientras la casa crece debajo
    const k = smooth(0.04, 0.5, p);
    shell.position.lerpVectors(beach.p, roof.p, k);
    shell.quaternion.slerpQuaternions(beach.q, roof.q, k);
    shell.scale.setScalar(THREE.MathUtils.lerp(beach.s, roof.s, k));
    shell.updateMatrixWorld(true);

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
    poolMat.uniforms.uGrow.value = smooth(0.48, 0.74, p);
    jacWaterMat.uniforms.uGrow.value = smooth(0.66, 0.78, p);
    updateVegetation(p);

    // sombras de contacto: la concha en la playa → las piezas de la casa
    const beachK = 1 - k;
    blobs[0].set(shell.position.x, shell.position.z, 0.4 * beach.s * beachK, 1.06 * beach.s * beachK);
    setBlob(1, main, 1.9, 3.6, smooth(0.2, 0.5, p));
    setBlob(2, car, 1.8, 2.2, smooth(0.3, 0.56, p));
    setBlob(3, turban, 1.35, 2.6, smooth(0.36, 0.64, p));
    setBlob(4, perg, 1.2, 1.4, smooth(0.6, 0.75, p));
    setBlob(5, porch, 0.7, 1.4, smooth(0.42, 0.58, p));
  };

  updateTransforms();
  update(0, true);

  return {
    root,
    pieces,
    update,
    relayout: () => {
      updateTransforms();
      update(last < 0 ? 0 : last, true);
    },
    get progress() {
      return last;
    },
  };
};
