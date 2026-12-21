// La superficie della Terra: un globo intero e, sopra, le "toppe" di dettaglio (Italia, Yucatán con la costa di
// Dzilam). Ogni pezzo mescola le sue immagini satellitari per lon/lat, con i bordi sfumati, così da lontano a
// vicino non si vede mai un riquadro. Luce del sole attraverso l'atmosfera (dorata e poi rossa verso il
// terminatore), rilievo dai dati di elevazione, luccichio del sole sul mare, ombre delle nuvole.
import * as THREE from 'three';
import { GLSL_ATMO } from './atmosfera.js';
import { GLSL_NUVOLE } from './nuvole-globo.js';
import { R, CENTRO, POLO, punto, versore } from './geo3d.js';

/**
 * Uno strato: { sat, acqua (texture), box [lon0, lat0, lon1, lat1], sfuma (gradi), dem?: { tex, box, altMax },
 *              costa?: { tex, box } }. Il primo strato di ogni pezzo copre tutto; gli altri si sfumano ai bordi.
 */
function glslStrati(strati) {
  const dich = ['uniform float uDettaglio;'], corpo = [];
  strati.forEach((s, i) => {
    dich.push(`uniform sampler2D uSat${i}, uAcq${i};`, `uniform vec4 uBox${i};`);
    if (s.dem) dich.push(`uniform sampler2D uDem${i};`, `uniform vec4 uBoxD${i};`, `uniform float uAltMax${i}, uProfMax${i};`);
    if (s.costa) dich.push(`uniform sampler2D uCosta${i};`);
    const uv = `uvBox(g, uBox${i})`;
    // gli strati di dettaglio (s.dettaglio) si spengono da lontano: a scala del globo non servono, e le loro
    // immagini (altre date, altri colori) farebbero vedere il riquadro della toppa
    const w = i === 0 ? '1.0' : `pesoBox(g, uBox${i}, ${s.sfuma.toFixed(4)})${s.dettaglio ? ' * uDettaglio' : ''}`;
    corpo.push(`{
      float w = ${w};
      if (w > 0.001) {
        vec2 q = ${uv};
        vec3 c = texture2D(uSat${i}, q).rgb;
        float a = texture2D(uAcq${i}, q).r;`);
    if (s.dem) {
      corpo.push(`
        vec2 qd = uvBox(g, uBoxD${i});
        float h = quota(uDem${i}, qd, uAltMax${i});
        vec2 tx = 1.0 / vec2(textureSize(uDem${i}, 0));
        float mx = (uBoxD${i}.z - uBoxD${i}.x) * tx.x * 111195.0 * max(cos(radians(g.y)), 0.05);
        float my = (uBoxD${i}.w - uBoxD${i}.y) * tx.y * 111195.0;
        vec2 grad = vec2(quota(uDem${i}, qd + vec2(tx.x, 0.0), uAltMax${i}) - quota(uDem${i}, qd - vec2(tx.x, 0.0), uAltMax${i}),
                         quota(uDem${i}, qd + vec2(0.0, tx.y), uAltMax${i}) - quota(uDem${i}, qd - vec2(0.0, tx.y), uAltMax${i})) / (2.0 * vec2(mx, my));
        a *= 1.0 - smoothstep(25.0, 120.0, h);
        pend = mix(pend, grad, w);
        float gp = texture2D(uDem${i}, qd).g;
        prof = mix(prof, gp * gp * uProfMax${i}, w);`);
    }
    if (s.costa) {
      corpo.push(`
        float sd = (texture2D(uCosta${i}, qd).r - 0.5) * 12.0;
        a = max(a, 1.0 - smoothstep(-0.9, 0.3, sd));`);
    }
    corpo.push(`
        alb = mix(alb, c, w);
        acqua = mix(acqua, a, w);
      }
    }`);
  });
  return { dich: dich.join('\n'), corpo: corpo.join('\n') };
}

function uniformiStrati(strati) {
  const U = {};
  strati.forEach((s, i) => {
    for (const t of [s.sat]) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }
    for (const t of [s.acqua, s.dem?.tex, s.costa?.tex].filter(Boolean)) t.colorSpace = THREE.NoColorSpace;
    U[`uSat${i}`] = { value: s.sat };
    U[`uAcq${i}`] = { value: s.acqua };
    U[`uBox${i}`] = { value: new THREE.Vector4(...s.box) };
    if (s.dem) {
      U[`uDem${i}`] = { value: s.dem.tex };
      U[`uBoxD${i}`] = { value: new THREE.Vector4(...s.dem.box) };
      U[`uAltMax${i}`] = { value: s.dem.altMax };
      U[`uProfMax${i}`] = { value: s.dem.profMax ?? 0 };
    }
    if (s.costa) U[`uCosta${i}`] = { value: s.costa.tex };
  });
  return U;
}

const VERT = /* glsl */ `
attribute vec2 geo;
attribute vec3 su;
varying vec2 vGeo;
varying vec3 vSu, vMondo;
void main() {
  vGeo = geo; vSu = su;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vMondo = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

/** Il materiale di un pezzo di superficie. luce: uniformi condivise (sole, cielo, nuvole). */
export function materialeSuperficie(strati, luce, { bordo = false, ritagli = 0 } = {}) {
  const S = glslStrati(strati);
  const uniforms = { ...luce, ...uniformiStrati(strati), uDettaglio: { value: 1 } };
  // il globo non si disegna dove una toppa lo sostituisce (la toppa ripete i suoi strati: il bordo non si vede)
  for (let i = 0; i < ritagli; i++) uniforms[`uRitaglio${i}`] = { value: new THREE.Vector4(0, 0, 0, 0) };
  const frag = /* glsl */ `
precision highp float;
precision highp sampler3D;
${GLSL_ATMO}
${GLSL_NUVOLE}
uniform vec3 uSole, uColSole, uAmbiente, uCielo, uPolo;
uniform float uIntSole, uLuminosita, uRilievo;
varying vec2 vGeo;
varying vec3 vSu, vMondo;
${S.dich}
vec2 uvBox(vec2 g, vec4 b) { return vec2((g.x - b.x) / (b.z - b.x), (g.y - b.y) / (b.w - b.y)); }
float pesoBox(vec2 g, vec4 b, float f) {
  float ex = min(g.x - b.x, b.z - g.x) * cos(radians(g.y)), ey = min(g.y - b.y, b.w - g.y);
  return smoothstep(0.0, f, ex) * smoothstep(0.0, f, ey);
}
float quota(sampler2D t, vec2 q, float m) { float r = texture2D(t, q).r; return r * r * m; }
vec3 colMare(float p, vec2 g) {
  // dai colori veri delle immagini (sRGB ~ [24,52,74] sulla piattaforma, [15,28,50] al largo), in lineare
  // sotto costa più chiaro (il fondale basso si intuisce), poi il blu si fa profondo verso il largo
  vec3 costa = vec3(0.030, 0.100, 0.140), piatta = vec3(0.015, 0.052, 0.090);
  vec3 scarpata = vec3(0.0078, 0.025, 0.057), abisso = vec3(0.0056, 0.0145, 0.038);
  vec3 c = mix(costa, piatta, smoothstep(15.0, 110.0, p));
  c = mix(c, scarpata, smoothstep(110.0, 650.0, p));
  return mix(c, abisso, smoothstep(650.0, 3200.0, p));
}
${Array.from({ length: ritagli }, (_, i) => `uniform vec4 uRitaglio${i};`).join('\n')}
void main() {
  vec2 g = vGeo;
  ${Array.from({ length: ritagli }, (_, i) => `if (uRitaglio${i}.z > uRitaglio${i}.x && g.x > uRitaglio${i}.x && g.x < uRitaglio${i}.z && g.y > uRitaglio${i}.y && g.y < uRitaglio${i}.w) discard;`).join('\n  ')}
  vec3 alb = vec3(0.0);
  float acqua = 0.0;
  vec2 pend = vec2(0.0);
  float prof = 0.0;
  ${S.corpo}
  // il mare aperto: colore dalla profondità vera (le immagini hanno bande e macchie al largo); sotto costa,
  // dove il fondale si vede, restano le immagini
  alb = mix(alb, colMare(prof, g), acqua * smoothstep(12.0, 55.0, prof));
  vec3 U = normalize(vSu);
  vec3 E = normalize(cross(uPolo, U));
  vec3 Nn = cross(U, E);
  vec3 N = normalize(U - (E * pend.x + Nn * pend.y) * uRilievo * (1.0 - acqua));
  vec3 L = uSole;
  float mu = dot(U, L);
  vec3 sole = uColSole * uIntSole * luceSole(0.0, mu) * ombraNuvole(g, U, L, E, Nn);
  vec3 albL = alb * uLuminosita;
  float nl = max(dot(N, L), 0.0);
  // cielo: più debole quando il sole è basso, quasi nulla di notte
  vec3 amb = uAmbiente * smoothstep(-0.18, 0.25, mu);
  vec3 c = albL * (sole * nl + amb) / 3.14159265;
  // mare: riflesso del cielo e luccichio del sole (più largo da lontano, come nelle foto dallo spazio)
  vec3 V = normalize(cameraPosition - vMondo);
  float dist = length(cameraPosition - vMondo);
  vec3 H = normalize(L + V);
  float n = mix(1400.0, 260.0, smoothstep(30.0, 60000.0, dist));
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(U, V), 0.0), 5.0);
  float spec = pow(max(dot(U, H), 0.0), n) * (n + 8.0) / 25.13 * (0.02 + 0.98 * pow(1.0 - max(dot(H, V), 0.0), 5.0));
  // da molto lontano il luccichio resta piccolo e tenue (altrimenti sembra una macchia sul globo)
  spec *= mix(1.0, 0.03, smoothstep(2500.0, 30000.0, dist));
  c += acqua * (sole * spec + uCielo * fres * smoothstep(-0.15, 0.2, mu));
  float alfa = 1.0;
  ${bordo && strati[0].sfuma > 0 ? 'alfa = pesoBox(g, uBox0, ' + strati[0].sfuma.toFixed(4) + ');' : ''}
  gl_FragColor = vec4(c, alfa);
}`;
  const m = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: frag });
  // (niente polygonOffset sulle toppe: falserebbe la profondità, e con lei la foschia dell'atmosfera: si vedrebbe il riquadro)
  if (bordo && strati[0].sfuma > 0) m.transparent = true;
  return m;
}

/** Il globo intero: una griglia lon/lat sulla sfera, con le posizioni relative al centro della Terra. */
export function geometriaGlobo(nLon = 512, nLat = 256, raggio = R) {
  const n = (nLon + 1) * (nLat + 1);
  const pos = new Float32Array(n * 3), geo = new Float32Array(n * 2), su = new Float32Array(n * 3);
  const v = new THREE.Vector3();
  let k = 0;
  for (let j = 0; j <= nLat; j++) {
    const lat = 90 - (180 * j) / nLat;
    for (let i = 0; i <= nLon; i++, k++) {
      const lon = -180 + (360 * i) / nLon;
      versore(lon, lat, v);
      pos.set([v.x * raggio, v.y * raggio, v.z * raggio], k * 3);
      su.set([v.x, v.y, v.z], k * 3);
      geo.set([lon, lat], k * 2);
    }
  }
  return griglia(pos, geo, su, nLon, nLat);
}

/** Una toppa: griglia lon/lat sul riquadro, posizioni relative al suo centro (precisione vicino a SOMO). */
export function geometriaToppa(box, nLon, nLat, quota = () => 0) {
  const [l0, a0, l1, a1] = box;
  const centro = punto((l0 + l1) / 2, (a0 + a1) / 2, 0);
  const n = (nLon + 1) * (nLat + 1);
  const pos = new Float32Array(n * 3), geo = new Float32Array(n * 2), su = new Float32Array(n * 3);
  const v = new THREE.Vector3(), p = new THREE.Vector3();
  let k = 0;
  for (let j = 0; j <= nLat; j++) {
    const lat = a1 - ((a1 - a0) * j) / nLat;
    for (let i = 0; i <= nLon; i++, k++) {
      const lon = l0 + ((l1 - l0) * i) / nLon;
      versore(lon, lat, v);
      p.copy(v).multiplyScalar(R + quota(lon, lat)).add(CENTRO).sub(centro);
      pos.set([p.x, p.y, p.z], k * 3);
      su.set([v.x, v.y, v.z], k * 3);
      geo.set([lon, lat], k * 2);
    }
  }
  const g = griglia(pos, geo, su, nLon, nLat);
  g.userData.centro = centro;
  return g;
}

function griglia(pos, geo, su, nx, ny) {
  const idx = new Uint32Array(nx * ny * 6);
  let k = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    idx.set([a, c, b, b, c, d], k); k += 6;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('geo', new THREE.BufferAttribute(geo, 2));
  g.setAttribute('su', new THREE.BufferAttribute(su, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

/** Uniformi di luce condivise da tutti i pezzi della superficie e dalle nuvole. */
export function uniformiLuce() {
  return {
    uSole: { value: new THREE.Vector3(0, 1, 0) }, uColSole: { value: new THREE.Color(1, 1, 1) }, uIntSole: { value: 7 },
    uAmbiente: { value: new THREE.Color(0.5, 0.6, 0.8) }, uCielo: { value: new THREE.Color(0.1, 0.2, 0.4) },
    uPolo: { value: POLO.clone() }, uLuminosita: { value: 1.0 }, uRilievo: { value: 2.0 }, uMie: { value: 0.024 },
  };
}
