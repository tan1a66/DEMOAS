// Il castello di Enekén sopra le nuvole, fatto con le opere dello studio. Tre bastioni (pianta in layout.js):
// la HOME con il logo di legno, da cui si diramano due scale: a sinistra la STORIA (l'ufficio), a destra i
// CONTATTI (il salotto di Casa Skoura con la piscina). Dalla home scende la grande scala verso le nuvole.
// Niente porte isolate: solo terrazze, scale e muri. Tutto in chukum e pietra chiara.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { G, patch, QUALITY, COMMON_FRAG } from './core.js';
import { buildLogoSculpture } from './sculpture.js';
import { P1, H, PS, CLOUD_Y, BASE, HIST_STAIR, CONT_STAIR, ENTRY_STAIR, flatCurve, shapeAngle } from './layout.js';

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

  // ---------------------------------------------------------------- i tre bastioni
  // basamento cilindrico, piano, cornice e un parapetto basso (0,7 m) con i varchi per le scale
  const bastion = (P, gaps) => {
    const t = add(new THREE.CylinderGeometry(P.r, P.r * 1.06, P.y - 0.32 - BASE, 128), mBase);
    t.position.set(P.x, (P.y - 0.32 + BASE) / 2, P.z);
    const top = add(new THREE.CylinderGeometry(P.r + 0.05, P.r + 0.05, 0.3, 128), mFloor);
    top.position.set(P.x, P.y - 0.15, P.z);
    const corn = add(new THREE.TorusGeometry(P.r + 0.06, 0.09, 10, 160).rotateX(Math.PI / 2), mStone);
    corn.position.set(P.x, P.y - 0.32, P.z);
    // gaps: [direzione nel mondo (dx, dz), mezza larghezza in metri]
    const g = gaps.map(([dx, dz, hw]) => [((shapeAngle(dx, dz) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), hw / P.r]).sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < g.length; i++) {
      const nx = i + 1 < g.length ? g[i + 1] : [g[0][0] + 2 * Math.PI, g[0][1]];
      const a0 = g[i][0] + g[i][1], a1 = nx[0] - nx[1];
      if (a1 - a0 < 0.02) continue;
      const pp = add(extrudeUp(annularSector(P.r - 0.26, P.r, a0, a1), 0.7), mWall);
      pp.position.set(P.x, P.y, P.z);
    }
  };
  const dirTo = (P, Q) => { const v = new THREE.Vector2(Q.x - P.x, Q.z - P.z).normalize(); return [v.x, v.y]; };
  // contatti: varco verso la scala che arriva dalla home
  bastion(P1, [[...dirTo(P1, CONT_STAIR.E), 2.5]]);
  // storia (l'ufficio)
  bastion(PS, [[...dirTo(PS, HIST_STAIR.E), 2.5]]);
  // home: la scala d'ingresso a sud e le due scale verso nord
  bastion(H, [[...dirTo(H, ENTRY_STAIR.E), 3.0], [...dirTo(H, HIST_STAIR.S), 2.45], [...dirTo(H, CONT_STAIR.S), 2.45]]);

  // ---------------------------------------------------------------- scale curve
  // gradini pieni senza sovrapposizioni; ai lati due muri continui (un solo nastro) con il bordo superiore
  // che segue la pendenza: niente facce complanari che tremolano
  const stair = (S, C, E, y0, y1, width, sides, { floor = mFloor, wall = mWallD } = {}) => {
    const N = Math.round((y1 - y0) / 0.2), rise = (y1 - y0) / N;
    const meshes = [];
    const bez = flatCurve(S, C, E).at;   // gradini tutti uguali lungo la curva
    const a = new THREE.Vector3(), b = new THREE.Vector3(), m = new THREE.Vector3();
    for (let k = 0; k < N; k++) {
      bez(k / N, a); bez((k + 1) / N, b);
      m.copy(a).add(b).multiplyScalar(0.5);
      const len = a.distanceTo(b), ang = Math.atan2(b.x - a.x, b.z - a.z);
      const top = y0 + (k + 1) * rise, h = top - CLOUD_Y + 2;
      const st = add(new THREE.BoxGeometry(width - 0.02, h, len + 0.002), floor);
      st.position.set(m.x, top - h / 2, m.z); st.rotation.y = ang;
      meshes.push(st);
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
      meshes.push(add(g, wall));
    }
    return { meshes, floor, wall };
  };
  // la grande scala d'ingresso: sale dal mare di nuvole fino alla home
  stair(ENTRY_STAIR.S, ENTRY_STAIR.C, ENTRY_STAIR.E, ENTRY_STAIR.y0, ENTRY_STAIR.y1, ENTRY_STAIR.w, [-1, 1]);
  // le due strade che si diramano dalla home: la scala resta del suo colore; intorno, un'aura di luce calda
  // (una cupola trasparente che segue la scala: si accende sui bordi, come un alone) che pulsa e invita a toccarla
  const auraMat = () => new THREE.ShaderMaterial({
    uniforms: { uK: { value: 0 }, uT: { value: 0 }, uCol: { value: new THREE.Color('#ffd09a') } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    vertexShader: /* glsl */ `
      attribute vec2 aUV;   // x: lungo la scala (0..1), y: di traverso (0..1)
      varying vec3 vN; varying vec3 vV; varying vec2 vUV;
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); vUV = aUV;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uK, uT; uniform vec3 uCol;
      varying vec3 vN; varying vec3 vV; varying vec2 vUV;
      void main(){
        float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.25);      // più luce sui bordi dell'alone
        float ends = smoothstep(0.0, 0.08, vUV.x) * (1.0 - smoothstep(0.82, 1.0, vUV.x));
        float across = sin(3.14159 * vUV.y);                                   // si spegne verso terra
        float wave = 0.7 + 0.3 * sin(vUV.x * 14.0 - uT * 2.6);                  // un'onda lenta che sale la scala
        float a = uK * (0.2 + 0.8 * rim) * ends * (0.4 + 0.6 * across) * wave;
        gl_FragColor = vec4(uCol, clamp(a, 0.0, 1.0));
      }`,
  });
  const auraFor = (D, width) => {
    const curve = flatCurve(D.S, D.C, D.E), M = 90, K = 14, W = width / 2 + 0.8, Hh = 2.5;
    const pos = [], uv = [], idx = [], P = new THREE.Vector3(), Q = new THREE.Vector3();
    for (let i = 0; i <= M; i++) {
      const u = i / M;
      curve.at(u, P); curve.at(Math.min(1, u + 1e-3), Q); if (u >= 1) { curve.at(1 - 1e-3, Q); Q.sub(P).multiplyScalar(-1).add(P); }
      const ang = Math.atan2(Q.x - P.x, Q.z - P.z), rx = Math.cos(ang), rz = -Math.sin(ang);
      const y = D.y0 + u * (D.y1 - D.y0) + 0.05;
      for (let k = 0; k <= K; k++) {
        const t = k / K, a = Math.PI * t;            // mezza ellisse sopra i gradini, da un fianco all'altro
        const off = -Math.cos(a) * W, up = Math.sin(a) * Hh;
        pos.push(P.x + rx * off, y + up, P.z + rz * off);
        uv.push(u, t);
      }
    }
    for (let i = 0; i < M; i++) for (let k = 0; k < K; k++) {
      const a0 = i * (K + 1) + k, b0 = a0 + K + 1;
      idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aUV', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, auraMat());
    m.renderOrder = 6; m.frustumCulled = false; m.visible = false;
    group.add(m);
    return m;
  };
  const branchStair = (D) => {
    const b = stair(D.S, D.C, D.E, D.y0, D.y1, D.w, [-1, 1]);
    b.aura = auraFor(D, D.w);
    return b;
  };
  const branches = { hist: branchStair(HIST_STAIR), cont: branchStair(CONT_STAIR) };

  // ---------------------------------------------------------------- home: al centro il logo di Enekén fatto con 7 lastre
  {
    const plinth = add(new RoundedBoxGeometry(4.6, 0.45, 2.2, 2, 0.04), mWall);
    plinth.position.set(H.x, H.y + 0.225, H.z);
    const sc = buildLogoSculpture(5.2);
    sc.mesh.position.set(H.x, H.y + 0.45, H.z);
    group.add(sc.mesh);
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
          // di giorno: cime bianche e valli azzurrine; al tramonto: cime arancio e valli lilla
          vec3 shade = mix(vec3(0.58, 0.63, 0.73), vec3(0.52, 0.4, 0.52), uDusk);
          vec3 light = mix(vec3(1.0, 0.985, 0.96), vec3(1.0, 0.68, 0.46), uDusk);
          vec3 col = mix(shade, light, lit);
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
  // il colore della foschia lontana (stesso della nebbia della scena)
  const setHaze = (c) => { cloudU.uFogCol.value.copy(c); floorM.color.copy(c).multiplyScalar(0.9); };

  // punti per i segnaposto: la home e il centro di ognuna delle due scale
  const onStairPt = (D, u, eye) => { const v = flatCurve(D.S, D.C, D.E).at(u); return new THREE.Vector3(v.x, D.y0 + u * (D.y1 - D.y0) + eye, v.z); };
  const hot = { home: new THREE.Vector3(H.x, H.y + 3.2, H.z), hist: onStairPt(HIST_STAIR, 0.14, 1.0), cont: onStairPt(CONT_STAIR, 0.22, 1.0) };
  // luce delle strade: k = 0..1 per ognuna (la scelta), t = tempo per un respiro lento
  const setGlow = (k, t) => {
    for (const [name, b] of Object.entries(branches)) {
      const v = k[name] || 0;
      b.aura.visible = v > 0.01;
      b.aura.material.uniforms.uK.value = 1.15 * v;
      b.aura.material.uniforms.uT.value = t;
    }
  };
  return { group, puffMat, hot, branches, setGlow, setHaze };
}
