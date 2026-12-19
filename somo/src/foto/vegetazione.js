// Palme da cocco, chiome della selva e cabañas, in metri (il sito è in metri, scalato nella scena).
// Le texture (foglie, corteccia) sono disegnate al caricamento: nessun file in più.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function rnd(seme) {
  let a = seme;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ───────────────────────────── palma

/** Atlante: a sinistra la fronda (con trasparenza), a destra la corteccia. */
function atlantePalma() {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 512;
  const c = cv.getContext('2d');
  const r = rnd(4);
  // fronda: nervatura centrale verticale (x = 200), foglioline oblique verso la punta (y = 0)
  const X = 200;
  for (let i = 0; i < 70; i++) {
    const t = i / 70, y = 500 - t * 490;
    const lung = 190 * Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 0.7 + 10;
    for (const s of [-1, 1]) {
      const g = 95 + r() * 40, rr = 70 + r() * 30, b = 30 + r() * 20;
      c.strokeStyle = `rgb(${rr},${g},${b})`;
      c.lineWidth = 7 + r() * 3;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(X, y);
      c.quadraticCurveTo(X + s * lung * 0.5, y - 10, X + s * lung, y - 34 - r() * 10);
      c.stroke();
    }
  }
  c.strokeStyle = '#8c8a4a'; c.lineWidth = 7;
  c.beginPath(); c.moveTo(X, 512); c.lineTo(X, 8); c.stroke();
  // corteccia
  const g = c.createLinearGradient(420, 0, 512, 0);
  g.addColorStop(0, '#6d5b47'); g.addColorStop(0.5, '#8e7a62'); g.addColorStop(1, '#5e4e3d');
  c.fillStyle = g; c.fillRect(420, 0, 92, 512);
  c.strokeStyle = 'rgba(50,40,30,0.55)'; c.lineWidth = 3;
  for (let y = 6; y < 512; y += 14) { c.beginPath(); c.moveTo(420, y); c.lineTo(512, y + 3); c.stroke(); }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Una palma alta 10 m (con le uv dell'atlante). */
function geometriaPalma(seme) {
  const r = rnd(seme), parti = [];
  const H = 10, piega = 1.2 + r() * 1.4;
  const curva = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(piega * 0.15, H * 0.55, 0), new THREE.Vector3(piega, H, 0));
  // tronco: anelli che si stringono
  const anelli = 9, lati = 7, pos = [], uv = [], idx = [];
  for (let i = 0; i <= anelli; i++) {
    const t = i / anelli, p = curva.getPoint(t), raggio = 0.24 * (1 - 0.4 * t) + (i === 0 ? 0.08 : 0);
    for (let k = 0; k <= lati; k++) {
      const a = (k / lati) * Math.PI * 2;
      pos.push(p.x + Math.cos(a) * raggio, p.y, p.z + Math.sin(a) * raggio);
      uv.push(0.83 + (k / lati) * 0.16, t);
    }
  }
  for (let i = 0; i < anelli; i++) for (let k = 0; k < lati; k++) {
    const a = i * (lati + 1) + k, b = a + lati + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const tronco = new THREE.BufferGeometry();
  tronco.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  tronco.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  tronco.setIndex(idx);
  tronco.computeVertexNormals();
  parti.push(tronco);
  // fronde: strisce curve che ricadono, a V lungo la nervatura
  const cima = curva.getPoint(1), nF = 11;
  for (let f = 0; f < nF; f++) {
    const az = (f / nF) * Math.PI * 2 + r() * 0.4;
    const alza = 0.55 - (f % 3) * 0.32 + r() * 0.15;            // inclinazione iniziale
    const L = 4.6 + r() * 1.3, lar = 1.5, seg = 7;
    const fp = [], fu = [], fi = [];
    for (let s = 0; s <= seg; s++) {
      const t = s / seg;
      const ang = alza - t * (1.2 + r() * 0.15);                 // la fronda si piega verso il basso
      const d = L * t, cx = Math.cos(ang) * d, cy = Math.sin(alza) * d * (1 - t * 0.5) - 1.6 * t * t;
      const w = lar * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.08)) * 0.5;
      for (const lato of [-1, 0, 1]) {
        const lx = cx, lz = lato * w, ly = cy + (lato === 0 ? 0.12 : -0.08) ;
        fp.push(lx, ly, lz);
        fu.push(0.39 + lato * 0.37, 1 - t * 0.98);
      }
    }
    for (let s = 0; s < seg; s++) for (let q = 0; q < 2; q++) {
      const a = s * 3 + q, b = a + 3;
      fi.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(fu, 2));
    g.setIndex(fi);
    g.rotateY(az);
    g.translate(cima.x, cima.y, cima.z);
    g.computeVertexNormals();
    parti.push(g);
  }
  return mergeGeometries(parti);
}

export function creaPalme(punti, aggiungiRumore) {
  // punti: [x, z, altezza, rotazione, y]
  const tex = atlantePalma();
  const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75 });
  aggiungiRumore?.(mat);
  const varianti = [geometriaPalma(3), geometriaPalma(8)];
  const gruppi = varianti.map(() => []);
  punti.forEach((p, i) => gruppi[i % 2].push(p));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), su = new THREE.Vector3(0, 1, 0);
  return varianti.map((g, k) => {
    const lista = gruppi[k];
    const im = new THREE.InstancedMesh(g, mat, lista.length);
    lista.forEach(([x, z, h, rot, y = 0], i) => {
      q.setFromAxisAngle(su, rot);
      s.setScalar(h / 10);
      m4.compose(v.set(x, y, z), q, s);
      im.setMatrixAt(i, m4);
    });
    im.castShadow = im.receiveShadow = true;
    return im;
  });
}

// ───────────────────────────── chiome della selva

export function geometriaChioma() {
  const r = rnd(21), parti = [];
  const lobi = [[0, 0.62, 0, 0.62], [0.38, 0.5, 0.15, 0.45], [-0.3, 0.48, 0.28, 0.42], [0.05, 0.45, -0.38, 0.44], [-0.2, 0.82, -0.1, 0.38]];
  for (const [x, y, z, s] of lobi) {
    const g = new THREE.IcosahedronGeometry(s, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = 1 + (r() - 0.5) * 0.18;
      p.setXYZ(i, p.getX(i) * k + x, p.getY(i) * k * 0.82 + y, p.getZ(i) * k + z);
    }
    parti.push(g);
  }
  const g = mergeGeometries(parti);
  // colore ai vertici: più scuro in basso (ombra interna della chioma)
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const k = THREE.MathUtils.clamp(0.45 + p.getY(i) * 0.6, 0.45, 1.05);
    col.set([k, k, k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// ───────────────────────────── cabañas

const C = (h) => new THREE.Color(h);
function colora(g, hex) {
  const c = C(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g.index ? g.toNonIndexed() : g;
}
const PAGLIA = '#a07d4f', LEGNO = '#7a5434', BIANCO = '#ece4d6', PIETRA = '#cfc4ae';

/** Cabaña con tetto a capanna (A-frame) di paglia: 6 × 8 m, colmo a 6,8 m. Restituisce [corpo, vetri]. */
function cabanaA() {
  const corpo = [], vetri = [];
  const falda = (lato) => {
    const g = new THREE.BoxGeometry(0.45, 7.6, 9.2);
    g.translate(0, 3.8, 0);
    g.rotateZ(lato * 0.56);
    g.translate(lato * 3.75, 0.5, 0);
    return colora(g, PAGLIA);
  };
  corpo.push(falda(1), falda(-1));
  const timpano = (z, hex) => {
    const s = new THREE.Shape([new THREE.Vector2(-3.2, 0.5), new THREE.Vector2(3.2, 0.5), new THREE.Vector2(0, 6.3)]);
    const g = new THREE.ShapeGeometry(s);
    if (z < 0) g.rotateY(Math.PI);                       // il timpano di dietro guarda fuori
    g.translate(0, 0, z);
    return colora(g, hex);
  };
  corpo.push(timpano(-3.9, LEGNO));
  const vetro = timpano(3.9, '#ffffff');
  vetri.push(vetro);
  const tel = new THREE.BoxGeometry(0.18, 5.9, 0.2); tel.translate(0, 3.3, 3.95); corpo.push(colora(tel, LEGNO));
  const pav = new THREE.BoxGeometry(7, 0.5, 8.4); pav.translate(0, 0.25, 0); corpo.push(colora(pav, PIETRA));
  const ponte = new THREE.BoxGeometry(6.2, 0.25, 3); ponte.translate(0, 0.55, 5.6); corpo.push(colora(ponte, LEGNO));
  return [mergeGeometries(corpo), mergeGeometries(vetri)];
}

/** Cabaña tonda a due piani con tetto conico di paglia (come nel render). */
function cabanaTonda() {
  const corpo = [], vetri = [];
  const base = new THREE.CylinderGeometry(3.2, 3.3, 3, 18); base.translate(0, 1.5, 0); corpo.push(colora(base, BIANCO));
  const v1 = new THREE.CylinderGeometry(3.24, 3.24, 2.1, 18, 1, true, -0.6, 2.6); v1.translate(0, 1.6, 0); vetri.push(colora(v1, '#ffffff'));
  const sol = new THREE.CylinderGeometry(4, 4, 0.3, 20); sol.translate(0, 3.15, 0); corpo.push(colora(sol, LEGNO));
  const sopra = new THREE.CylinderGeometry(2.9, 2.9, 2.4, 18); sopra.translate(0, 4.5, 0); corpo.push(colora(sopra, LEGNO));
  const v2 = new THREE.CylinderGeometry(2.94, 2.94, 1.6, 18, 1, true, -0.4, 2.2); v2.translate(0, 4.4, 0); vetri.push(colora(v2, '#ffffff'));
  // tetto di paglia a due falde coniche (la gronda larga e un po' svasata, come nella palapa del render) e il pinnacolo
  const gronda = new THREE.CylinderGeometry(4.3, 5.6, 1.5, 28, 1, true); gronda.translate(0, 6.15, 0); corpo.push(colora(gronda, '#94714a'));
  const tetto = new THREE.ConeGeometry(4.45, 4.3, 28); tetto.translate(0, 9.05, 0); corpo.push(colora(tetto, PAGLIA));
  const punta = new THREE.ConeGeometry(0.5, 1.1, 8); punta.translate(0, 11.5, 0); corpo.push(colora(punta, '#6e5233'));
  const ringhiera = new THREE.TorusGeometry(3.55, 0.07, 4, 28); ringhiera.rotateX(Math.PI / 2); ringhiera.translate(0, 4.05, 0); corpo.push(colora(ringhiera, LEGNO));
  return [mergeGeometries(corpo), mergeGeometries(vetri)];
}

/**
 * Le cabañas sui lotti. posti: [{x, z, rot, tipo}] in metri.
 * Restituisce un gruppo con i corpi (paglia, legno, intonaco) e i vetri illuminati.
 */
export function creaCabanas(posti, aggiungiPaglia) {
  const tipi = [cabanaA(), cabanaTonda()];
  const matCorpo = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  aggiungiPaglia?.(matCorpo);
  const matVetri = new THREE.MeshStandardMaterial({ color: '#2e2a26', emissive: '#ffb066', emissiveIntensity: 0.32, roughness: 0.15, metalness: 0.1, side: THREE.DoubleSide });
  const gruppo = new THREE.Group();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), su = new THREE.Vector3(0, 1, 0);
  tipi.forEach(([corpo, vetri], k) => {
    const lista = posti.filter((p) => p.tipo === k);
    if (!lista.length) return;
    const a = new THREE.InstancedMesh(corpo, matCorpo, lista.length), b = new THREE.InstancedMesh(vetri, matVetri, lista.length);
    lista.forEach((p, i) => {
      q.setFromAxisAngle(su, p.rot);
      s.setScalar(p.scala || 1);
      m4.compose(v.set(p.x, p.y || 0, p.z), q, s);
      a.setMatrixAt(i, m4); b.setMatrixAt(i, m4);
    });
    a.castShadow = a.receiveShadow = true;
    b.castShadow = true;
    gruppo.add(a, b);
  });
  return gruppo;
}
