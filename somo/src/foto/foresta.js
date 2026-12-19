// La selva intorno a SOMO, in 3D: alberi piantati dove il satellite vede vegetazione (scura e verde), con il colore
// del satellite stesso. Così da vicino il terreno non è una foto sfocata ma un bosco, e il sito con i suoi alberi
// non sembra una "torta" appoggiata sulla mappa. Dentro il sito gli alberi si ritirano quando il progetto cresce
// (uSito: 0 = la terra com'è oggi, 1 = il progetto), con un bordo complementare a quello della selva del sito.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function rnd(seme) {
  let t = seme >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Una chioma leggera: tre lobi (pochi triangoli, ce ne sono decine di migliaia), più scura sotto. */
function chiomaLeggera() {
  const r = rnd(5), parti = [];
  for (const [x, y, z, s] of [[0, 0.55, 0, 0.62], [0.32, 0.42, 0.18, 0.46], [-0.26, 0.45, -0.24, 0.48]]) {
    const g = new THREE.IcosahedronGeometry(s, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = 1 + (r() - 0.5) * 0.25;
      p.setXYZ(i, p.getX(i) * k + x, p.getY(i) * k * 0.8 + y, p.getZ(i) * k + z);
    }
    parti.push(g.index ? g.toNonIndexed() : g);
  }
  const g = mergeGeometries(parti);
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const k = THREE.MathUtils.clamp(0.5 + p.getY(i) * 0.55, 0.5, 1.05);
    col.set([k, k, k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * sat, acqua: campionatori (u, v, canale) del satellite e dell'acqua della tappa; W, D: dimensioni della tappa (unità);
 * area: [x0, z0, x1, z1] nella tappa (unità); passo: distanza media tra gli alberi (unità); curvatura: raggio (unità);
 * dentro(x, z) → 0..1: quanto un punto della tappa è "dentro" il sito (gli alberi lì si ritirano con uSito);
 * uRumore: rumore 3D per la superficie delle chiome.
 */
export function creaForesta({ sat, acqua, W, D, area, passo, curvatura, dentro, uRumore }) {
  const [x0, z0, x1, z1] = area;
  const r = rnd(91);
  const mat4 = [], colori = [], dentri = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), su = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  const bordo = Math.min(x1 - x0, z1 - z0) * 0.14;
  for (let z = z0; z < z1; z += passo) {
    for (let x = x0; x < x1; x += passo) {
      const px = x + (r() - 0.5) * passo * 0.9, pz = z + (r() - 0.5) * passo * 0.9;
      const u = px / W + 0.5, w = pz / D + 0.5;
      if (u < 0 || u > 1 || w < 0 || w > 1) continue;
      if (acqua(u, w, 0) > 0.3) continue;
      const R = sat(u, w, 0), G = sat(u, w, 1), B = sat(u, w, 2);
      const lum = 0.2126 * R + 0.7152 * G + 0.0722 * B;
      // vegetazione: scura e più verde che rossa; i campi chiari e la sabbia restano liberi
      let p = (1 - THREE.MathUtils.smoothstep(lum, 0.24, 0.42)) * THREE.MathUtils.smoothstep(G - R, -0.02, 0.06);
      // verso il bordo dell'area il bosco si dirada (niente riquadro)
      const e = Math.min(px - x0, x1 - px, pz - z0, z1 - pz);
      p *= THREE.MathUtils.smoothstep(e, 0, bordo);
      if (r() > p) continue;
      const alto = 0.06 + r() * 0.07, largo = 0.038 + r() * 0.034;
      const y = 0.0102 - (px * px + pz * pz) / (2 * curvatura);
      q.setFromAxisAngle(su, r() * 6.283);
      s.set(largo, alto * (0.6 + 0.4 * p), largo);
      m.compose(v.set(px, y - 0.004, pz), q, s);
      mat4.push(m.clone());
      c.setRGB(R, G, B, THREE.SRGBColorSpace).multiplyScalar(0.92 + r() * 0.22);
      colori.push(c.clone());
      dentri.push(dentro(px, pz));
    }
  }
  const g = chiomaLeggera();
  g.setAttribute('aDentro', new THREE.InstancedBufferAttribute(new Float32Array(dentri), 1));
  const uSito = { value: 0 };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uRumore = uRumore;
    sh.uniforms.uSito = uSito;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aDentro;\nuniform float uSito;\nvarying vec3 vPR;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  transformed *= max(1.0 - uSito * aDentro * 1.15, 0.0);
  vPR = position + instanceMatrix[3].xyz * 23.0;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nprecision highp sampler3D;\nuniform sampler3D uRumore;\nvarying vec3 vPR;')
      .replace('#include <color_fragment>', `#include <color_fragment>
  float rr = texture(uRumore, vPR * 0.9).g * 0.6 + texture(uRumore, vPR * 3.3).g * 0.4;
  diffuseColor.rgb *= 0.74 + 0.52 * rr;`);
  };
  const mesh = new THREE.InstancedMesh(g, mat, mat4.length);
  mat4.forEach((x, i) => { mesh.setMatrixAt(i, x); mesh.setColorAt(i, colori[i]); });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return { mesh, uSito, conta: mat4.length };
}
