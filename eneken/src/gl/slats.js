// La grande costruzione di legno al centro dell'ultima piazza: il logo di Enekén (l'agave) costruito con
// listelli di legno massello a sezione quadrata, come le opere a parete di Miguel Tapia ("Wall study 11").
// Ogni tratto del logo è un fascio di listelli paralleli, tagliati a squadra e a gradini.
import * as THREE from 'three';
import { patch } from './core.js';
import { strokeSDF, parsePath, bbox } from './sdf.js';
import { LOGO_STROKES, LOGO_VIEWBOX } from '../logo-data.js';

const SCULPT_HEIGHT = 3.0;
const S = SCULPT_HEIGHT / LOGO_VIEWBOX[3];
const BAR = 0.05;
const DIL = 15;
const STEP = BAR / 2;

function rnd(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ---------------------------------------------------------------- listones de un trazo
function strokeBars(st, R, toLocal) {
  const sdf = strokeSDF(st.d, 0.8, 26 + DIL);
  const { raw, W, H, x0, y0, wU, hU } = sdf;
  const sample = (x, y) => {
    const gx = ((x - x0) / wU) * (W - 1), gy = ((y - y0) / hU) * (H - 1);
    if (gx < 0 || gy < 0 || gx > W - 1 || gy > H - 1) return -1e3;
    const ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy;
    const i = iy * W + ix, ix1 = Math.min(ix + 1, W - 1) - ix, iy1 = (Math.min(iy + 1, H - 1) - iy) * W;
    return (raw[i] * (1 - fx) + raw[i + ix1] * fx) * (1 - fy) + (raw[i + iy1] * (1 - fx) + raw[i + iy1 + ix1] * fx) * fy;
  };
  const pts = parsePath(st.d);
  // eje principal del trazo (PCA); el punto va en vertical
  let mx = 0, my = 0;
  for (const [x, y] of pts) { mx += x; my += y; }
  mx /= pts.length; my /= pts.length;
  let ax = 0, ay = 1;
  if (st.id !== 'punto') {
    let sxx = 0, syy = 0, sxy = 0;
    for (const [x, y] of pts) { const dx = x - mx, dy = y - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    ax = Math.cos(th); ay = Math.sin(th);
  }
  const bx = -ay, by = ax;
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const [x, y] of pts) {
    const u = (x - mx) * ax + (y - my) * ay, v = (x - mx) * bx + (y - my) * by;
    u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
  }
  u0 -= DIL; u1 += DIL; v0 -= DIL; v1 += DIL;
  const s = BAR / S, q = STEP / S;
  const n = Math.max(1, Math.round((v1 - v0) / s));
  const vc = (v0 + v1) / 2;
  const angle = Math.atan2(-ay, ax);           // eje en coordenadas locales (y hacia arriba)
  const bars = [];
  for (let k = 0; k < n; k++) {
    const v = vc + (k - (n - 1) / 2) * s;
    // tramos dentro del trazo engrosado a lo largo del carril
    const h = s / 6;
    let start = null;
    const runs = [];
    for (let u = u0; u <= u1 + h; u += h) {
      const x = mx + ax * u + bx * v, y = my + ay * u + by * v;
      const inside = u <= u1 && sample(x, y) + DIL > 0;
      if (inside && start === null) start = u;
      if (!inside && start !== null) { runs.push([start, u - h]); start = null; }
    }
    const rel = n > 1 ? Math.abs(k - (n - 1) / 2) / ((n - 1) / 2) : 0;
    const depth = Math.max(2, Math.round((0.1 + 0.17 * (1 - Math.pow(rel, 1.6))) / STEP)) * STEP;
    for (let [a, b] of runs) {
      a = Math.floor(a / q) * q; b = Math.ceil(b / q) * q;   // corte a escuadra, en medios listones
      if (b - a < s * 1.2) continue;
      // el listón se arma con piezas de distinto largo (juntas visibles, como en la pieza de Miguel)
      let t = a;
      while (t < b - 1e-6) {
        let len = Math.min(b - t, (0.3 + R() * 0.7) / S);
        if (b - (t + len) < s * 1.5) len = b - t;
        bars.push({ u: t + len / 2, v, len: len * S, depth, angle, mx, my, ax, ay, bx, by });
        t += len;
      }
    }
  }
  return bars.map((b) => {
    const x = b.mx + b.ax * b.u + b.bx * b.v, y = b.my + b.ay * b.u + b.by * b.v;
    const [X, Y] = toLocal(x, y);
    return { X, Y, angle: b.angle, len: b.len, depth: b.depth };
  });
}

// ---------------------------------------------------------------- material de los listones
function barMaterial(envMap) {
  const uniforms = {
    uBuild: { value: 0 },
    uBarDark: { value: new THREE.Color('#47200f') },
    uBarLight: { value: new THREE.Color('#7b3a1f') },
    uBarWarm: { value: new THREE.Color('#9a5327') },
  };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0, envMap, envMapIntensity: 0.3 });
  patch(mat, {
    key: 'bars', grain: true, reveal: true, uniforms,
    vertHead: /* glsl */ `
      attribute vec3 aLocal;   // (a lo ancho, a lo largo, profundidad desde atrás) en metros
      attribute vec4 aInfo;    // profundidad, retardo, tono, semilla
      attribute vec2 aAxis;
      uniform float uBuild;
      varying vec3 vLocal;
      varying vec4 vInfo;
      varying float vEnd;
      varying float vSide;
    `,
    vertBegin: /* glsl */ `
      // los listones salen del dibujo uno a uno, de abajo arriba
      float g = smoothstep(aInfo.y, aInfo.y + 0.3, uBuild);
      g = g * g * (3.0 - 2.0 * g);
      float zb = transformed.z - aLocal.z;
      transformed.z -= (aInfo.x + zb + 0.05) * (1.0 - g);
      vLocal = aLocal; vInfo = aInfo;
      vEnd = abs(dot(objectNormal.xy, aAxis));
      vSide = (1.0 - abs(objectNormal.z)) * (1.0 - vEnd);
    `,
    fragHead: /* glsl */ `
      varying vec3 vLocal;
      varying vec4 vInfo;
      varying float vEnd;
      varying float vSide;
      uniform vec3 uBarDark, uBarLight, uBarWarm;
    `,
    fragNormal: /* glsl */ `
      {
        float fw = length(fwidth(vLocal)) + 1e-5;
        vec3 c = mix(uBarDark, uBarLight, vInfo.z);
        if (vInfo.w > 0.86) c = mix(c, uBarWarm, 0.55);
        // veta recta a lo largo del listón (fina y ancha), sin parpadeo a distancia
        float st = eNoise3(vec3(vLocal.x * 150.0, vLocal.y * 1.4, vLocal.z * 150.0 + vInfo.w * 31.0)) - 0.5;
        st *= 1.0 - smoothstep(0.15, 0.5, fw * 150.0);
        float st2 = eNoise3(vec3(vLocal.x * 34.0, vLocal.y * 0.55, vLocal.z * 34.0 + vInfo.w * 17.0));
        c *= (0.8 + 0.36 * st2) * (1.0 + 0.4 * st);
        // testa (corte transversal): más oscura, con anillos
        float ring = fract(length(vec2(vLocal.x, vLocal.z) - vec2(0.3, -0.25 - vInfo.w * 0.4)) * 90.0);
        c *= mix(1.0, 0.62 + 0.12 * smoothstep(0.3, 0.7, ring), vEnd);
        // los costados se oscurecen hacia atrás (contacto entre listones)
        c *= mix(1.0, mix(0.45, 1.0, smoothstep(0.0, 0.16, vLocal.z)), vSide);
        diffuseColor.rgb = c;
        roughnessFactor = 0.48 + 0.14 * st2 + 0.1 * vEnd;
      }`,
  });
  mat.userData.uniforms = uniforms;
  return mat;
}

function addBox(arr, b, zb, R, delay) {
  const g = new THREE.BoxGeometry(b.len - 0.003, BAR - 0.0025, b.depth);
  const p = g.attributes.position, nrm = g.attributes.normal;
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const tone = R(), seed = R(), along0 = R() * 3;
  const base = arr.pos.length / 3;
  for (let i = 0; i < p.count; i++) {
    const lx = p.getX(i), ly = p.getY(i), lz = p.getZ(i) + b.depth / 2;
    arr.pos.push(b.X + lx * c - ly * s, b.Y + lx * s + ly * c, zb + lz);
    const nx = nrm.getX(i), ny = nrm.getY(i);
    arr.nor.push(nx * c - ny * s, nx * s + ny * c, nrm.getZ(i));
    arr.loc.push(ly, lx + along0, lz);
    arr.info.push(b.depth, delay, tone, seed);
    arr.axis.push(c, s);
  }
  for (let i = 0; i < g.index.count; i++) arr.idx.push(base + g.index.getX(i));
  g.dispose();
}


// costruisce la scultura con l'altezza voluta; l'origine è al centro della base, la faccia verso +z
export function buildSlatSculpture(height = 5) {
  const dot = LOGO_STROKES.find((s) => s.id === 'punto');
  const db = bbox(parsePath(dot.d));
  const dcx = (db.x0 + db.x1) / 2, dcy = (db.y0 + db.y1) / 2;
  const toLocal = (x, y) => [(x - dcx) * S, -(y - dcy) * S];
  const R = rnd(11);
  const zBase = { base: 0.0, hoja1: 0.03, hoja2: 0.06, tallo: 0.1, hoja3: 0.05, hoja4: 0.02, punto: 0.07 };
  const arr = { pos: [], nor: [], loc: [], info: [], axis: [], idx: [] };
  const all = [];
  for (const st of LOGO_STROKES) for (const b of strokeBars(st, R, toLocal)) all.push({ ...b, zb: zBase[st.id] ?? 0 });
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, maxZ = 0;
  for (const b of all) {
    const hx = Math.abs(Math.cos(b.angle)) * b.len / 2 + BAR / 2, hy = Math.abs(Math.sin(b.angle)) * b.len / 2 + BAR / 2;
    minX = Math.min(minX, b.X - hx); maxX = Math.max(maxX, b.X + hx);
    minY = Math.min(minY, b.Y - hy); maxY = Math.max(maxY, b.Y + hy);
    maxZ = Math.max(maxZ, b.zb + b.depth);
  }
  for (const b of all) addBox(arr, b, b.zb, R, 0);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(arr.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(arr.nor, 3));
  geo.setAttribute('aLocal', new THREE.Float32BufferAttribute(arr.loc, 3));
  geo.setAttribute('aInfo', new THREE.Float32BufferAttribute(arr.info, 4));
  geo.setAttribute('aAxis', new THREE.Float32BufferAttribute(arr.axis, 2));
  geo.setIndex(arr.idx);
  // centra: base a y = 0, centro in x e in profondità
  geo.translate(-(minX + maxX) / 2, -minY, -maxZ / 2);
  const mat = barMaterial(null);
  mat.userData.uniforms.uBuild.value = 1;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.name = 'escultura';
  const k = height / (maxY - minY);
  mesh.scale.setScalar(k);
  return { mesh, width: (maxX - minX) * k, depth: maxZ * k };
}
