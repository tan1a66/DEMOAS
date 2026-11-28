// Il castello di Enekén sopra le nuvole, fatto con le opere dello studio:
// piazza 1 = il salotto di Casa Skoura con la piscina; una lunga scala curva sale al bastione dello studio;
// dal bordo est una scala porta alla piazza 2 (la vasca che riflette, le pietre conservate di ODA Casa Rosa);
// una scala curva sale alla piazza 3 = la scultura di listoni (l'agave di Enekén). Niente porte isolate:
// solo terrazze, scale e muri. Tutto in chukum e pietra chiara. Sotto, il mare di nuvole.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { G, patch, QUALITY, COMMON_FRAG } from './core.js';
import { GATE, STUDIO } from './courtyard.js';
import { buildLogoSculpture } from './sculpture.js';

export const P1 = { x: 0, y: 0, z: -1, r: 10 };       // la terrazza aperta: lo studio e il salotto (Casa Skoura)
export const P3 = { x: 31.0, y: 7.6, z: -12.6, r: 6.0 };
export const PS = { x: STUDIO.x, y: STUDIO.y, z: STUDIO.z, r: 8.6 };   // il bastione dello studio: due piani più su, a nord-ovest
// la lunga scala tra i due piani: esce a nord dal salotto e gira a ovest fino al bastione
export const P3_STAIR = { S: new THREE.Vector3(P1.r - 0.12, 0, GATE.z), C: new THREE.Vector3(P3.x, 0, GATE.z), E: new THREE.Vector3(P3.x, 0, P3.z + P3.r - 0.1), w: 4.2 };
export const STUDIO_STAIR = { S: new THREE.Vector3(0, 0, -10.9), C: new THREE.Vector3(0, 0, PS.z), E: new THREE.Vector3(PS.x + PS.r - 0.1, 0, PS.z), w: 4.2 };

// curva di Bézier quadratica sul piano, percorsa a velocità costante (u = frazione della lunghezza)
export function flatCurve(S, C, E) {
  const raw = (t, o) => o.set((1 - t) ** 2 * S.x + 2 * (1 - t) * t * C.x + t * t * E.x, 0, (1 - t) ** 2 * S.z + 2 * (1 - t) * t * C.z + t * t * E.z);
  const n = 256, lut = [0], a = new THREE.Vector3(), b = new THREE.Vector3();
  raw(0, a);
  for (let i = 1; i <= n; i++) { raw(i / n, b); lut.push(lut[i - 1] + a.distanceTo(b)); a.copy(b); }
  const length = lut[n];
  const at = (u, o = new THREE.Vector3()) => {
    const L = Math.min(1, Math.max(0, u)) * length;
    let i = 1; while (i < n && lut[i] < L) i++;
    const f = (L - lut[i - 1]) / Math.max(1e-9, lut[i] - lut[i - 1]);
    return raw((i - 1 + f) / n, o);
  };
  return { at, length };
}
const BASE = -16;              // fondo dei basamenti (nascosto nelle nuvole)
const CLOUD_Y = -9;

function mat(color, key, { tri = 0.4, normal = 0.7, mottle = 0.3, rough = 0.88 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: rough, envMapIntensity: 0.55 });
  return patch(m, { key, reveal: true, tri: { scale: tri, normal, amount: 0.5, mean: 0.42 }, mottle });
}

function annularSector(r0, r1, a0, a1, segs = 96) {
  const s = new THREE.Shape();
  for (let i = 0; i <= segs; i++) { const a = a0 + (a1 - a0) * (i / segs); i ? s.lineTo(Math.cos(a) * r1, Math.sin(a) * r1) : s.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); }
  for (let i = segs; i >= 0; i--) { const a = a0 + (a1 - a0) * (i / segs); s.lineTo(Math.cos(a) * r0, Math.sin(a) * r0); }
  return s;
}
// estrusione verso l'alto: forma (sx, sy) → mondo (x, -z)
function extrudeUp(shape, h, bevel = 0.015, curveSegments = 64) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, h - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments });
  g.rotateX(-Math.PI / 2); g.translate(0, bevel, 0);
  return g;
}
// muro con vano ad arco (forma nel piano u = orizzontale, v = altezza)
function archHole(path, cx, w, spring) {
  path.moveTo(cx - w / 2, -0.01); path.lineTo(cx + w / 2, -0.01); path.lineTo(cx + w / 2, spring);
  path.absarc(cx, spring, w / 2, 0, Math.PI, false); path.lineTo(cx - w / 2, -0.01);
  return path;
}
function archRing(w, spring, t) {
  const s = new THREE.Shape(), ro = w / 2 + t, ri = w / 2;
  s.moveTo(-ro, 0); s.lineTo(-ro, spring); s.absarc(0, spring, ro, Math.PI, 0, true); s.lineTo(ro, 0); s.lineTo(ri, 0); s.lineTo(ri, spring);
  s.absarc(0, spring, ri, 0, Math.PI, false); s.lineTo(-ri, 0); s.lineTo(-ro, 0);
  return s;
}

export function buildWorld(scene, renderer) {
  const group = new THREE.Group();
  group.name = 'castillo';
  scene.add(group);
  const add = (geo, m, { cast = true, receive = true } = {}) => {
    const o = new THREE.Mesh(geo, m); o.castShadow = cast; o.receiveShadow = receive; group.add(o); return o;
  };
  const mWall = mat('#ad6b52', 'w_wall', { tri: 0.25, normal: 0.55, mottle: 0.34 });
  const mBase = mat('#9c5a43', 'w_base', { tri: 0.18, normal: 0.9, mottle: 0.45, rough: 0.95 });
  const mFloor = mat('#b9714d', 'w_floor', { tri: 0.4, normal: 0.6, mottle: 0.3 });
  const mStone = mat('#d8c3a5', 'w_stone', { tri: 1.1, normal: 1.0, mottle: 0.3, rough: 0.9 });
  const mWood = mat('#7a4a2c', 'w_wood', { tri: 1.3, normal: 0.6, mottle: 0.45, rough: 0.6 });
  const mDark = mat('#2b1c15', 'w_dark', { tri: 0.3, normal: 0.2, mottle: 0.1, rough: 0.9 });
  const mWallD = mat('#ad6b52', 'w_wallD', { tri: 0.25, normal: 0.55, mottle: 0.34 }); mWallD.side = THREE.DoubleSide;

  // ---------------------------------------------------------------- piazza 1: terrazza aperta sul cielo
    {
    const t = add(new THREE.CylinderGeometry(P1.r, P1.r * 1.06, P1.y - 0.32 - BASE, 128), mBase);
    t.position.set(P1.x, (P1.y - 0.32 + BASE) / 2, P1.z);
    const top = add(new THREE.CylinderGeometry(P1.r + 0.05, P1.r + 0.05, 0.3, 128), mFloor);
    top.position.set(P1.x, -0.15, P1.z);
    const corn = add(new THREE.TorusGeometry(P1.r + 0.06, 0.09, 10, 160).rotateX(Math.PI / 2), mStone);
    corn.position.set(P1.x, -0.32, P1.z);
    // basamento sotto il padiglione nord (la casa)
    // il bastione dello studio (due piani sopra il salotto), con il suo basamento e parapetto
    const ts = add(new THREE.CylinderGeometry(PS.r, PS.r * 1.06, PS.y - 0.32 - BASE, 128), mBase);
    ts.position.set(PS.x, (PS.y - 0.32 + BASE) / 2, PS.z);
    const tsTop = add(new THREE.CylinderGeometry(PS.r + 0.05, PS.r + 0.05, 0.3, 128), mFloor);
    tsTop.position.set(PS.x, PS.y - 0.15, PS.z);
    const tsCorn = add(new THREE.TorusGeometry(PS.r + 0.06, 0.09, 10, 160).rotateX(Math.PI / 2), mStone);
    tsCorn.position.set(PS.x, PS.y - 0.32, PS.z);
    for (const [a0, a1] of [[0.28, Math.PI * 2 - 0.28]]) {   // varco a est: arriva la scala
      const pq = add(extrudeUp(annularSector(PS.r - 0.26, PS.r, a0, a1), 0.7), mWall);
      pq.position.set(PS.x, PS.y, PS.z);
    }
    // parapetto basso (0,7 m): tutto resta aperto; varchi per le scale (est, nord, sud)
    for (const [a0, a1] of [[0.25, Math.PI / 2 - 0.22], [Math.PI / 2 + 0.22, Math.PI * 1.5 - 0.2], [Math.PI * 1.5 + 0.2, Math.PI * 2 - 0.25]]) {
      const pp = add(extrudeUp(annularSector(P1.r - 0.26, P1.r, a0, a1), 0.7), mWall);
      pp.position.set(P1.x, P1.y, P1.z);
    }
  }

  // ---------------------------------------------------------------- scale curve
  // gradini pieni senza sovrapposizioni; ai lati due muri continui (un solo nastro) con il bordo superiore
  // che segue la pendenza: niente facce complanari che tremolano
  const stair = (S, C, E, y0, y1, width, sides) => {
    const N = Math.round((y1 - y0) / 0.2), rise = (y1 - y0) / N;
    const bez = flatCurve(S, C, E).at;   // gradini tutti uguali lungo la curva
    const a = new THREE.Vector3(), b = new THREE.Vector3(), m = new THREE.Vector3();
    for (let k = 0; k < N; k++) {
      bez(k / N, a); bez((k + 1) / N, b);
      m.copy(a).add(b).multiplyScalar(0.5);
      const len = a.distanceTo(b), ang = Math.atan2(b.x - a.x, b.z - a.z);
      const top = y0 + (k + 1) * rise, h = top - CLOUD_Y + 2;
      const st = add(new THREE.BoxGeometry(width - 0.02, h, len + 0.002), mFloor);
      st.position.set(m.x, top - h / 2, m.z); st.rotation.y = ang;
    }
    // fianchi: muri continui campionati fitti lungo la curva (facce interna, esterna e superiore separate)
    const M = N * 3, T = 0.26, bottom = CLOUD_Y - 2;
    for (const side of sides) {
      const pos = [], idx = [];
      const strip = (fn) => {   // fn(t) → [x0,y0,z0, x1,y1,z1]: un nastro di quad tra due bordi
        const base = pos.length / 3;
        for (let i = 0; i <= M; i++) pos.push(...fn(i / M));
        for (let i = 0; i < M; i++) { const a0 = base + i * 2, b0 = a0 + 2; idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); }
      };
      const P = new THREE.Vector3(), Q = new THREE.Vector3();
      const frame = (t) => {
        bez(t, P); bez(Math.min(1, t + 1e-3), Q); if (t >= 1) { bez(1 - 1e-3, Q); Q.sub(P).multiplyScalar(-1).add(P); }
        const ang = Math.atan2(Q.x - P.x, Q.z - P.z);
        return { x: P.x, z: P.z, rx: Math.cos(ang) * side, rz: -Math.sin(ang) * side, y: y0 + t * (y1 - y0) + 1.0 };
      };
      const at = (f, o, y) => [f.x + f.rx * o, y, f.z + f.rz * o];
      strip((t) => { const f = frame(t); return [...at(f, width / 2, bottom), ...at(f, width / 2, f.y)]; });          // faccia interna
      strip((t) => { const f = frame(t); return [...at(f, width / 2 + T, f.y), ...at(f, width / 2 + T, bottom)]; });  // faccia esterna
      strip((t) => { const f = frame(t); return [...at(f, width / 2, f.y), ...at(f, width / 2 + T, f.y)]; });         // bordo superiore
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      add(g, mWallD);
    }
  };
  // la scala larga dal salotto alla terrazza alta dello studio
  stair(STUDIO_STAIR.S, STUDIO_STAIR.C, STUDIO_STAIR.E, P1.y, PS.y, STUDIO_STAIR.w, [-1, 1]);
  // la lunga scala dal bordo est del salotto alla piazza alta: corre verso est e gira a nord, così si arriva
  // davanti alla scultura
  stair(P3_STAIR.S, P3_STAIR.C, P3_STAIR.E, P1.y, P3.y, P3_STAIR.w, [1, -1]);
  // la grande scala d'ingresso: sale dal mare di nuvole fino al bordo sud della terrazza del salotto
  stair(new THREE.Vector3(10.5, 0, 26.0), new THREE.Vector3(0.3, 0, 18.5), new THREE.Vector3(0, 0, P1.z + P1.r - 0.1), CLOUD_Y + 1.2, P1.y, 5.2, [-1, 1]);

  // ---------------------------------------------------------------- piazza 3 (Contacto) e il disco solare
  {
    const t = add(new THREE.CylinderGeometry(P3.r, P3.r * 1.08, P3.y - 0.32 - BASE, 128), mBase);
    t.position.set(P3.x, (P3.y - 0.32 + BASE) / 2, P3.z);
    const top = add(new THREE.CylinderGeometry(P3.r + 0.05, P3.r + 0.05, 0.3, 128), mFloor);
    top.position.set(P3.x, P3.y - 0.15, P3.z);
    const pp = add(extrudeUp(annularSector(P3.r - 0.3, P3.r, -Math.PI / 2 + 0.32, Math.PI * 1.5 - 0.32), 0.95), mWall);
    pp.position.set(P3.x, P3.y, P3.z);
    // muro con il disco e due archi
    const WW = 7.8, HH = 5.8, zc = P3.z - P3.r + 0.75;
    const sh = new THREE.Shape();
    sh.moveTo(-WW / 2, 0); sh.lineTo(WW / 2, 0); sh.lineTo(WW / 2, HH - 0.6); sh.lineTo(WW / 2 - 0.8, HH - 0.6); sh.lineTo(WW / 2 - 0.8, HH); sh.lineTo(-WW / 2, HH); sh.lineTo(-WW / 2, 0);
    const disc = new THREE.Path(); disc.absarc(0, 3.2, 1.6, 0, Math.PI * 2, true); sh.holes.push(disc);
    sh.holes.push(archHole(new THREE.Path(), -2.75, 1.1, 2.3));
    sh.holes.push(archHole(new THREE.Path(), 2.75, 1.1, 2.3));
    const w = add(new THREE.ExtrudeGeometry(sh, { depth: 0.75, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 48 }), mWall);
    w.position.set(P3.x, P3.y, zc - 0.375);
    for (const x of [-2.75, 2.75]) {
      const r = add(new THREE.ExtrudeGeometry(archRing(1.1, 2.3, 0.22), { depth: 0.85, bevelEnabled: false, curveSegments: 32 }), mStone);
      r.position.set(P3.x + x, P3.y, zc - 0.425);
    }
    const dr = add(new THREE.TorusGeometry(1.62, 0.12, 16, 96), mStone);   // oculo aperto sul cielo
    dr.position.set(P3.x, P3.y + 3.2, zc + 0.39);
    // al centro della piazza: la grande costruzione di legno — il logo di Enekén fatto con 7 lastre
    const plinth = add(new RoundedBoxGeometry(4.6, 0.45, 2.2, 2, 0.04), mWall);   // in chukum: il testo chiaro resta leggibile
    plinth.position.set(P3.x, P3.y + 0.225, P3.z);
    const sc = buildLogoSculpture(5.2);
    sc.mesh.position.set(P3.x, P3.y + 0.45, P3.z);
    group.add(sc.mesh);
  }

  // ---------------------------------------------------------------- torri (la silhouette del castello)
  for (const [x, z, r, topY] of [[-19.0, -3.5, 2.6, 13.5], [39.5, -20.0, 2.2, 17.0], [-7.4, 9.8, 2.0, 10.0]]) {
    const tw = add(new THREE.CylinderGeometry(r, r * 1.1, topY - BASE, 64), mWall);
    tw.position.set(x, (topY + BASE) / 2, z);
    const cr = add(new THREE.CylinderGeometry(r + 0.18, r + 0.18, 0.7, 64), mWall);
    cr.position.set(x, topY + 0.35 - 0.2, z);
    const cap = add(new THREE.CylinderGeometry(r + 0.24, r + 0.24, 0.16, 64), mStone);
    cap.position.set(x, topY - 0.55, z);
    // feritoie scure
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const sl = add(new THREE.BoxGeometry(0.18, 0.9, 0.06), mDark, { cast: false });
      sl.position.set(x + Math.cos(a) * (r + 0.01), topY - 3 - (i % 2) * 2.4, z + Math.sin(a) * (r + 0.01));
      sl.rotation.y = -a + Math.PI / 2;
    }
  }

  // ---------------------------------------------------------------- isole lontane nella foschia
  for (const [x, y, z, r] of [[-42, -2, -58, 6], [64, 1, -36, 5], [36, -4, 52, 4.5]]) {
    const b = add(new THREE.CylinderGeometry(r, r * 1.15, y - BASE, 48), mBase, { cast: false });
    b.position.set(x, (y + BASE) / 2, z);
  }

  // ---------------------------------------------------------------- banco di nuvole (volumetrico, a strati)
  // N piani sovrapposti campionano la stessa densità 3D (fBm con distorsione): da sopra si legge come un
  // volume morbido, con le cime illuminate dal sole e le valli in ombra azzurrina; lontano sfuma nel cielo.
  const layers = QUALITY.dpr > 1.5 && window.innerWidth < 900 ? 6 : 8;
  const cloudU = Object.assign({}, G, { uFogCol: { value: new THREE.Color(0x9da1b0) }, uFade: { value: 0 } });
  const cloudMats = [];
  for (let i = 0; i < layers; i++) {
    const h = i / (layers - 1);
    const m = new THREE.ShaderMaterial({
      uniforms: Object.assign({}, cloudU, { uH: { value: h } }),
      defines: { E_REVEAL: '' },
      transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec3 vWPos;
        void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: /* glsl */ `
        #include <common>
        ${COMMON_FRAG}
        uniform vec3 uFogCol;
        uniform float uH, uFade;
        float dens(vec2 xz, float h){
          vec2 q = xz * 0.028 + vec2(uTime * 0.004, uTime * 0.0018);
          vec2 w = vec2(eFbm2(q * 0.7 + 3.1), eFbm2(q * 0.7 + 8.4));
          float n = eFbm2(q + w * 1.4) * 0.72 + eFbm2(q * 3.1 + w * 2.0 + 1.7) * 0.28;
          // più in alto serve più densità: cime a cavolfiore, valli tra i cumuli
          return smoothstep(0.34 + h * 0.3, 0.48 + h * 0.3, n);
        }
        void main(){
          float d = dens(vWPos.xz, uH);
          if (d < 0.01) discard;
          float dl = dens(vWPos.xz + vec2(-1.4, -0.9), min(1.0, uH + 0.18));   // verso il sole: auto-ombra
          float lit = clamp(0.5 + uH * 0.55 - (dl - d) * 0.35, 0.0, 1.0);
          vec3 col = mix(vec3(0.58, 0.63, 0.73), vec3(1.0, 0.985, 0.96), lit);
          float dist = length(vWPos.xz - cameraPosition.xz);
          float far = smoothstep(120.0, 520.0, dist);
          col = mix(col, uFogCol, far);
          float a = d * mix(0.42, 0.62, uH) * (1.0 - far * 0.35) * uFade;
          gl_FragColor = vec4(col, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb = eFinish(gl_FragColor.rgb, 0.0);
        }`,
    });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), m);
    pl.position.y = CLOUD_Y - 4 + h * 7.5;
    pl.renderOrder = 1 + i;                 // dal basso verso l'alto (la camera è sempre sopra)
    pl.frustumCulled = false;
    group.add(pl);
    cloudMats.push(m);
  }
  // base opaca sotto gli strati (niente vuoto tra le nuvole)
  const floorM = new THREE.MeshBasicMaterial({ color: 0x8e98aa, fog: true });
  const cf = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), floorM);
  cf.position.y = CLOUD_Y - 4.6; cf.renderOrder = 0;
  group.add(cf);
  const puffMat = { set opacity(v) { for (const m of cloudMats) m.uniforms.uFade.value = Math.min(1, v / 0.85); cf.visible = v > 0.05; } };

  const hotContacto = new THREE.Vector3(P3.x, P3.y + 3.0, P3.z);
  return { group, puffMat, hotContacto };
}
