// La grande costruzione di legno al centro dell'ultima piazza: il logo di Enekén (l'agave) fatto con
// 7 lastre di legno massello, una per tratto (punto, gambo, quattro foglie, linea di base).
// Ogni lastra segue il contorno del logo, levigato (niente gradini da pixel), con lo spessore del legno e
// gli spigoli appena smussati. Le lastre stanno su piani diversi, come pezzi incastrati a mano.
import * as THREE from 'three';
import { patch } from './core.js';
import { parsePath } from './sdf.js';
import { LOGO_STROKES, LOGO_VIEWBOX } from '../logo-data.js';

const S = 1 / LOGO_VIEWBOX[3];   // unità del logo → altezza 1 (poi si scala all'altezza voluta)
const T = 0.03;                   // spessore della lastra (in altezze del logo: 3 cm ogni metro)
// profondità di ogni lastra: il gambo al centro, le foglie davanti e dietro, la linea di base davanti a tutto
const LAYER = { tallo: 0, punto: 0, hoja1: -1, hoja3: -1, hoja2: 1, hoja4: 1.12, base: 2.1 };

function rnd(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// contorno chiuso → ricampionato a passo fisso, levigato (gaussiana), poi semplificato
function smoothOutline(pts, step = 1.5, sigma = 8) {
  const P = pts.map(([x, y]) => new THREE.Vector2(x, y));
  if (P[0].distanceTo(P[P.length - 1]) < 1e-6) P.pop();
  // ricampionamento
  const per = [];
  let L = 0;
  const segs = P.map((a, i) => { const b = P[(i + 1) % P.length]; const l = a.distanceTo(b); L += l; return { a, b, l }; });
  const n = Math.max(16, Math.round(L / step));
  let si = 0, acc = 0;
  for (let k = 0; k < n; k++) {
    const d = (k / n) * L;
    while (si < segs.length - 1 && acc + segs[si].l < d) { acc += segs[si].l; si++; }
    const s = segs[si], f = s.l > 0 ? (d - acc) / s.l : 0;
    per.push(s.a.clone().lerp(s.b, Math.min(1, Math.max(0, f))));
  }
  // gaussiana circolare
  const r = Math.ceil((sigma * 3) / step), w = [];
  let ws = 0;
  for (let j = -r; j <= r; j++) { const v = Math.exp(-0.5 * ((j * step) / sigma) ** 2); w.push(v); ws += v; }
  const out = per.map((_, i) => {
    let x = 0, y = 0;
    for (let j = -r; j <= r; j++) { const p = per[(i + j + n) % n], k = w[j + r]; x += p.x * k; y += p.y * k; }
    return new THREE.Vector2(x / ws, y / ws);
  });
  // semplificazione leggera: tolgo i punti quasi allineati
  const keep = [];
  for (let i = 0; i < out.length; i++) {
    const a = out[(i - 1 + out.length) % out.length], b = out[i], c = out[(i + 1) % out.length];
    const cross = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
    if (cross > 0.04 || i % 6 === 0) keep.push(b);
  }
  return keep;
}

// materiale: legno con la vena lungo l'asse di ogni lastra; le teste (bordi trasversali) più scure
function woodMaterial() {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0, envMapIntensity: 0.3 });
  patch(mat, {
    key: 'slabs', grain: true, reveal: true,
    uniforms: {
      uDark: { value: new THREE.Color('#4a2312') },
      uLight: { value: new THREE.Color('#82401f') },
    },
    vertHead: /* glsl */ `
      attribute vec3 aLocal;   // (di traverso, lungo la vena, profondità) in altezze del logo
      attribute vec3 aInfo;    // tono, seme, spessore
      attribute vec2 aAxis;    // asse della vena nel piano del logo
      varying vec3 vLocal;
      varying vec3 vInfo;
      varying float vEnd;
      varying float vFace;
    `,
    vertBegin: /* glsl */ `
      vLocal = aLocal; vInfo = aInfo;
      vEnd = abs(dot(objectNormal.xy, aAxis));
      vFace = abs(objectNormal.z);
    `,
    fragHead: /* glsl */ `
      varying vec3 vLocal;
      varying vec3 vInfo;
      varying float vEnd;
      varying float vFace;
      uniform vec3 uDark, uLight;
    `,
    fragNormal: /* glsl */ `
      {
        float fw = length(fwidth(vLocal)) + 1e-5;
        vec3 c = mix(uDark, uLight, vInfo.x);
        // vena: linee fini e fasce larghe lungo la lastra, con ondulazione lenta
        float wob = 0.012 * sin(vLocal.y * 9.0 + vInfo.y * 20.0) + 0.006 * sin(vLocal.y * 23.0 + vInfo.y * 7.0);
        float a = vLocal.x + wob;
        float st = eNoise3(vec3(a * 260.0, vLocal.y * 2.2, vLocal.z * 260.0 + vInfo.y * 31.0)) - 0.5;
        st *= 1.0 - smoothstep(0.15, 0.5, fw * 260.0);
        float st2 = eNoise3(vec3(a * 55.0, vLocal.y * 0.8, vLocal.z * 55.0 + vInfo.y * 17.0));
        float bands = 0.5 + 0.5 * sin(a * 140.0 + st2 * 4.0);
        c *= (0.82 + 0.3 * st2) * (1.0 + 0.35 * st) * (0.93 + 0.1 * bands);
        // teste: più scure, con gli anelli
        float ring = fract(length(vec2(vLocal.x, vLocal.z) - vec2(0.2, -0.1 - vInfo.y * 0.3)) * 160.0);
        c *= mix(1.0, 0.66 + 0.12 * smoothstep(0.3, 0.7, ring), vEnd * (1.0 - vFace));
        diffuseColor.rgb = c;
        roughnessFactor = 0.5 + 0.12 * st2 + 0.08 * vEnd;
      }`,
  });
  return mat;
}

// costruisce la scultura con l'altezza voluta; l'origine è al centro della base, la faccia verso +z
export function buildLogoSculpture(height = 5) {
  const R = rnd(7);
  const outlines = {};
  const arr = { pos: [], nor: [], loc: [], info: [], axis: [] };
  const box = new THREE.Box3();
  for (const st of LOGO_STROKES) {
    const raw = parsePath(st.d);
    const outline = smoothOutline(raw);
    outlines[st.id] = outline;
    // asse principale del tratto (PCA): la vena corre lungo la lastra
    let mx = 0, my = 0;
    for (const p of outline) { mx += p.x; my += p.y; }
    mx /= outline.length; my /= outline.length;
    let sxx = 0, syy = 0, sxy = 0;
    for (const p of outline) { const dx = p.x - mx, dy = p.y - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
    let th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    if (st.id === 'punto') th = Math.PI / 2;
    // nel piano locale y va verso l'alto: l'asse si specchia
    const ax = Math.cos(th), ay = -Math.sin(th), bx = -ay, by = ax;
    const shape = new THREE.Shape(outline.map((p) => new THREE.Vector2(p.x * S, -p.y * S)));
    const bevel = 0.0018;
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: T - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 1,
    });
    geo.computeVertexNormals();
    const z0 = (LAYER[st.id] ?? 0) * (T + 0.004) - T / 2;
    geo.translate(0, 0, z0);
    const tone = 0.25 + 0.6 * R(), seed = R();
    const p = geo.attributes.position, nrm = geo.attributes.normal;
    const cx = mx * S, cy = -my * S;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      arr.pos.push(x, y, z);
      arr.nor.push(nrm.getX(i), nrm.getY(i), nrm.getZ(i));
      const dx = x - cx, dy = y - cy;
      arr.loc.push(dx * bx + dy * by, dx * ax + dy * ay, z - z0);
      arr.info.push(tone, seed, T);
      arr.axis.push(ax, ay);
      box.expandByPoint(new THREE.Vector3(x, y, z));
    }
    geo.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(arr.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(arr.nor, 3));
  geo.setAttribute('aLocal', new THREE.Float32BufferAttribute(arr.loc, 3));
  geo.setAttribute('aInfo', new THREE.Float32BufferAttribute(arr.info, 3));
  geo.setAttribute('aAxis', new THREE.Float32BufferAttribute(arr.axis, 2));
  // centra: base a y = 0, centro in x e in profondità
  const off = new THREE.Vector3(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
  geo.translate(off.x, off.y, off.z);
  const slabs = new THREE.Mesh(geo, woodMaterial());
  slabs.castShadow = true; slabs.receiveShadow = true;
  // il punto non galleggia: un perno sottile d'acciaio lo regge sopra il gambo
  const dot = outlines.punto, stem = outlines.tallo;
  let dx = 0, dyMax = -Infinity;
  for (const p of dot) { dx += p.x; dyMax = Math.max(dyMax, p.y); }
  dx /= dot.length;
  let stemTop = Infinity;
  for (const p of stem) if (Math.abs(p.x - dx) < 14) stemTop = Math.min(stemTop, p.y);
  if (!isFinite(stemTop)) stemTop = Math.min(...stem.map((p) => p.y));
  const y0 = -(stemTop + 12) * S, y1 = -(dyMax - 12) * S;
  const rodMat = patch(new THREE.MeshStandardMaterial({ color: 0x1b1714, roughness: 0.4, metalness: 0.7 }), { key: 'rod', reveal: true });
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, y1 - y0, 12), rodMat);
  rod.position.set(dx * S + off.x, (y0 + y1) / 2 + off.y, off.z - 0.006);
  rod.castShadow = true;
  const mesh = new THREE.Group();
  mesh.name = 'escultura';
  mesh.add(slabs, rod);
  const k = height / (box.max.y - box.min.y);
  mesh.scale.setScalar(k);
  return { mesh, width: (box.max.x - box.min.x) * k, depth: (box.max.z - box.min.z) * k };
}
