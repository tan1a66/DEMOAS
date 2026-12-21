// L'aura dei paesi a confronto: il contorno vero (Natural Earth) che si disegna lungo il confine,
// poi un alone caldo e appena un velo all'interno. Una toppa di sfera per paese, sopra le nuvole,
// con una texture disegnata una volta: R = alone, G = linea sottile, B = posizione lungo il contorno × G.
import * as THREE from 'three';
import gsap from 'gsap';
import { punto, versore } from './geo3d.js';
import DATI from '../data/geo/aure.json';

const QUOTA = 140;   // 14 km: sopra il rilievo, sotto lo sguardo

const VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vSu, vMondo;
void main() {
  vUv = uv;
  vSu = normal;
  vec4 m = modelMatrix * vec4(position, 1.0);
  vMondo = m.xyz;
  gl_Position = projectionMatrix * viewMatrix * m;
}`;

const FRAG = /* glsl */ `
uniform sampler2D uTex;
uniform float uP, uA;
uniform vec3 uCol, uCam;
varying vec2 vUv;
varying vec3 vSu, vMondo;
void main() {
  // dietro il bordo della Terra non si vede
  float h = dot(normalize(vSu), normalize(uCam - vMondo));
  if (h < 0.0) discard;
  vec4 t = texture2D(uTex, vUv);
  float lungo = t.g > 0.02 ? t.b / t.g : 1.0;
  float tracciata = 1.0 - smoothstep(uP - 0.05, uP, lungo);
  float linea = t.g * tracciata;
  float acceso = smoothstep(0.55, 1.25, uP);
  float alone = t.r * acceso;
  float velo = t.a * acceso;
  vec3 c = uCol * (linea * 1.9 + alone * 0.95 + velo * 0.045);
  gl_FragColor = vec4(c * uA * smoothstep(0.0, 0.25, h), 1.0);
}`;

/** Disegna la texture di un paese: alone (R), linea (G), percorso (B), interno (A). */
function disegna(anelli, bx, W, H) {
  const tela = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c.getContext('2d'); };
  const xy = ([lon, lat]) => [((lon - bx[0]) / (bx[2] - bx[0])) * W, ((bx[3] - lat) / (bx[3] - bx[1])) * H];
  const percorso = (ctx) => {
    ctx.beginPath();
    for (const a of anelli) a.forEach((p, i) => { const [x, y] = xy(p); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
  };
  const sc = W / 1024;
  // alone: due passate d'ombra larga attorno al contorno
  const cA = tela();
  cA.strokeStyle = '#fff'; cA.lineJoin = 'round'; cA.shadowColor = '#fff';
  cA.globalAlpha = 0.55; cA.lineWidth = 3 * sc; cA.shadowBlur = 34 * sc; percorso(cA); cA.stroke();
  cA.globalAlpha = 0.8; cA.lineWidth = 2 * sc; cA.shadowBlur = 12 * sc; percorso(cA); cA.stroke();
  // linea sottile e, con la stessa larghezza, la posizione lungo il contorno (0 → 1)
  const cL = tela(), cP = tela();
  cL.strokeStyle = '#fff'; cL.lineJoin = cP.lineJoin = 'round'; cP.lineCap = 'round'; cL.lineWidth = cP.lineWidth = Math.max(1.6, 2.2 * sc);
  percorso(cL); cL.stroke();
  const lunghezze = anelli.map((a) => a.slice(1).reduce((s, p, i) => { const [x0, y0] = xy(a[i]), [x1, y1] = xy(p); return s + Math.hypot(x1 - x0, y1 - y0); }, 0));
  // gli anelli si disegnano tutti insieme (ognuno da 0 a 1), le isole non aspettano la terraferma
  anelli.forEach((a, k) => {
    let fatto = 0;
    for (let i = 1; i < a.length; i++) {
      const [x0, y0] = xy(a[i - 1]), [x1, y1] = xy(a[i]);
      const l = Math.hypot(x1 - x0, y1 - y0);
      const t = (fatto + l / 2) / (lunghezze[k] || 1);
      fatto += l;
      const g = Math.round(Math.min(1, t) * 255);
      cP.strokeStyle = `rgb(${g},${g},${g})`;
      cP.beginPath(); cP.moveTo(x0, y0); cP.lineTo(x1, y1); cP.stroke();
    }
  });
  // interno: un velo appena percettibile
  const cI = tela();
  cI.fillStyle = '#fff'; percorso(cI); cI.fill('evenodd');
  const A = cA.getImageData(0, 0, W, H).data, L = cL.getImageData(0, 0, W, H).data, P = cP.getImageData(0, 0, W, H).data, I = cI.getImageData(0, 0, W, H).data;
  const out = new Uint8Array(W * H * 4);
  // la riga 0 della texture è il sud (v = 0): le righe della tela si leggono dal basso
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const i = (H - 1 - r) * W + c, o = (r * W + c) * 4;
    out[o] = A[i * 4 + 3]; out[o + 1] = L[i * 4 + 3]; out[o + 2] = Math.round((P[i * 4] * P[i * 4 + 3]) / 255); out[o + 3] = I[i * 4 + 3];
  }
  const tex = new THREE.DataTexture(out, W, H, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function creaAure(scena, camera) {
  const voci = {};
  for (const [nome, a] of Object.entries(DATI.aure)) {
    const [x0, y0, x1, y1] = a.riquadro;
    const m = Math.max(1.0, 0.22 * Math.max(x1 - x0, y1 - y0));
    const bx = [x0 - m, y0 - m, x1 + m, y1 + m];
    const latM = (bx[1] + bx[3]) / 2, cosL = Math.cos((latM * Math.PI) / 180);
    const W = 1024, H = Math.min(2048, Math.max(256, Math.round((W * (bx[3] - bx[1])) / ((bx[2] - bx[0]) * cosL))));
    const tex = disegna(a.anelli, bx, W, H);
    // la toppa: una griglia lon/lat sulla sfera, posizioni relative al suo centro
    const nx = 48, ny = 48, centro = punto((bx[0] + bx[2]) / 2, latM, QUOTA);
    const pos = [], nor = [], uv = [], idx = [];
    const v = new THREE.Vector3(), n = new THREE.Vector3();
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const lon = bx[0] + ((bx[2] - bx[0]) * i) / nx, lat = bx[1] + ((bx[3] - bx[1]) * j) / ny;
      punto(lon, lat, QUOTA, v).sub(centro); versore(lon, lat, n);
      pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); uv.push(i / nx, j / ny);
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a0 = j * (nx + 1) + i, b0 = a0 + 1, c0 = a0 + nx + 1, d0 = c0 + 1;
      idx.push(a0, b0, d0, a0, d0, c0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const u = { uTex: { value: tex }, uP: { value: 0 }, uA: { value: 0 }, uCol: { value: new THREE.Color(1.0, 0.84, 0.58) }, uCam: { value: camera.position } };
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: u, vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    }));
    mesh.position.copy(centro);
    mesh.renderOrder = 5;
    mesh.frustumCulled = false;
    mesh.visible = false;
    scena.add(mesh);
    voci[nome] = { mesh, u };
  }

  /** Accende le aure richieste (il contorno si disegna, poi l'alone) e spegne le altre. */
  function mostra(nomi = [], { istantaneo = false, ritardo = 0.8 } = {}) {
    for (const [nome, x] of Object.entries(voci)) {
      const on = nomi.includes(nome);
      gsap.killTweensOf([x.u.uA, x.u.uP]);
      if (istantaneo) { x.u.uA.value = on ? 1 : 0; x.u.uP.value = on ? 1.3 : 0; x.mesh.visible = on; continue; }
      if (on) {
        if (x.u.uA.value < 0.05) x.u.uP.value = 0;
        x.mesh.visible = true;
        gsap.to(x.u.uA, { value: 1, duration: 0.6, delay: ritardo, ease: 'power2.out' });
        gsap.to(x.u.uP, { value: 1.3, duration: 2.6, delay: ritardo, ease: 'power2.inOut' });
      } else if (x.mesh.visible) {
        gsap.to(x.u.uA, { value: 0, duration: 0.9, ease: 'power2.inOut', onComplete: () => { x.mesh.visible = false; } });
      }
    }
  }
  return { mostra, attive: () => Object.values(voci).some((x) => x.mesh.visible) };
}
