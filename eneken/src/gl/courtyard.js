// Casa Skoura: el conversation pit, la piscina redonda, la grava blanca y el lote largo de Mérida.
// Medidas tomadas de skoura_fosa_cenital.jpg: la piscina (Ø 2,4 m) da la escala
// (1 px de la foto ≈ 1,07 cm). Norte (arriba en la foto) = -z. Centro de la piscina = origen.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { G, patch, LAYER_UNDERWATER } from './core.js';
import { makeStool } from './stool.js';
import { buildOffice } from './office.js';
import { mergeStatic } from './merge.js';

export const POOL_R = 1.2;
// il salotto (divano, piscina, sgabello, ghiaia) è disegnato in scala 1:1 dalle foto e poi ingrandito
export const PIT_K = 1.4;
export const POOL_RW = POOL_R * PIT_K;   // raggio della piscina nel mondo
export const POOL_DEPTH = 1.35;
export const LOT = { x0: -2.5, x1: 2.5, z0: -14, z1: 14 };
export const SOFA = { cx: 0.03, cz: -1.55, rOut: 1.6, rWall: 1.43, rSeat: 0.83 };
export const STOOL = { x: 0.03, z: -1.58, r: 0.2, h: 0.4 };
// puerta en el muro este (sale hacia la escalera de la segunda plaza)
export const GATE = { z: -0.4, w: 1.3, h: 2.9 };
// lo studio (l'ufficio, la storia) sta sul suo bastione (layout.js): centro, quota, giro (la facciata guarda la
// scala che arriva dalla home) e centro del padiglione nel disegno
import { STUDIO } from './layout.js';
export { STUDIO };
// punto del disegno originale dello studio (coordinate di questo file) → mondo
export function studioPoint(x, y, z, out = new THREE.Vector3()) {
  const lz = z - STUDIO.zc, c = Math.cos(STUDIO.rot), s = Math.sin(STUDIO.rot);
  return out.set(STUDIO.x + x * c + lz * s, STUDIO.y + y, STUDIO.z - x * s + lz * c);
}
export const PLATFORM_Y = 0.44;   // el pit es un zócalo de chukum: desde fuera el respaldo mide más de 1 m (fotos 9/20, 12/20)

// Paleta (muestreada de las fotos, corregida a albedo)
const C = {
  // chukum al sol (video de Casa Skoura): terracota saturada, monolítica en piso, muros y casa
  terracotta: '#b9714d',   // piso del pit
  ring: '#b26a4d',         // respaldo de chukum
  wall: '#ad6b52',         // muros del lote
  house: '#b06e54',
  table: '#b56d4b',        // mesa larga de chukum frente a la casa
  stone: '#8f877d',        // losa gris y escalones
  stoneDark: '#6f675e',
  limestone: '#b39a72',    // fragmentos de muro antiguo (piedra caliza)
  carrizo: '#a3804f',      // carrizo (palos de madera clara) sobre los muros
  cushion: '#e4dccb',      // cojines marfil
  gravel: '#aaa295',       // grava blanca (en la foto, gris cálido)
  pool: '#7e8c84',         // chukum del vaso
  soil: '#3b3126',
  roofN: '#b7ada2',
};

function chukum(color, key, { tri = 0.4, normal = 0.7, mottle = 0.26, rough = 0.86, gobo = true } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: rough, envMapIntensity: 0.55 });
  return patch(m, { key, gobo, reveal: true, tri: { scale: tri, normal, amount: 0.5, mean: 0.42 }, mottle });
}

function annularSector(r0, r1, a0, a1, segs = 72) {
  const s = new THREE.Shape();
  for (let i = 0; i <= segs; i++) {
    const a = a0 + (a1 - a0) * (i / segs);
    const x = Math.cos(a) * r1, y = Math.sin(a) * r1;
    i ? s.lineTo(x, y) : s.moveTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const a = a0 + (a1 - a0) * (i / segs);
    s.lineTo(Math.cos(a) * r0, Math.sin(a) * r0);
  }
  return s;
}

// Extruye una forma hacia arriba: (sx, sy) → (x, y, -z)
function extrudeUp(shape, h, bevel = 0.01, curveSegments = 48) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, h - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 3, curveSegments,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, bevel, 0);
  return g;
}

// Lámpara redonda de muro: aro negro con disco de luz cálida
const LAMP_RING = patch(new THREE.MeshStandardMaterial({ color: 0x151210, roughness: 0.5, metalness: 0.5 }), { key: 'lampRing', reveal: true });
const LAMP_LIGHT = patch(new THREE.MeshStandardMaterial({ color: 0xffe2bc, emissive: 0xffb466, emissiveIntensity: 2.2, roughness: 1 }), { key: 'lampLight', reveal: true });
// alone di luce calda sul muro (le lampade tonde di Skoura)
function haloTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,190,120,1)'); g.addColorStop(0.25, 'rgba(255,170,95,0.55)'); g.addColorStop(1, 'rgba(255,150,80,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export const HALO_MAT = new THREE.MeshBasicMaterial({ map: haloTexture(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
function lamp(r) {
  const g = new THREE.Group();
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(r * 16, r * 16), HALO_MAT);
  halo.position.z = 0.008;
  g.add(halo);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.03, 32).rotateX(Math.PI / 2), LAMP_RING);
  ring.position.z = 0.015;
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r * 0.62, 32), LAMP_LIGHT);
  disc.position.z = 0.031;
  g.add(ring, disc);
  return g;
}

export function buildCourtyard(scene) {
  let office = null;
  // puntos de las puertas (tappe) y la hoja de madera que se abre
  const hotspots = { nosotros: new THREE.Vector3(0.0, 1.6, -4.55), vision: new THREE.Vector3(LOT.x1 + 0.1, 1.4, GATE.z), contacto: new THREE.Vector3() };
  const doorPivot = new THREE.Group();
  const group = new THREE.Group();
  group.name = 'patio';
  scene.add(group);
  const add = (geo, mat, { cast = true, receive = true, layer } = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast; m.receiveShadow = receive;
    if (layer !== undefined) m.layers.set(layer);
    group.add(m);
    return m;
  };

  const mTerra = chukum(C.terracotta, 'terra');
  const mRing = chukum(C.ring, 'ring');
  const mWall = chukum(C.wall, 'wall', { tri: 0.25, normal: 0.55, mottle: 0.34 });
  const mHouse = chukum(C.house, 'house', { tri: 0.25, normal: 0.5, mottle: 0.32 });
  const mStone = chukum(C.stone, 'stone', { tri: 0.9, normal: 0.8, mottle: 0.22, rough: 0.8 });
  const mStoneDark = chukum(C.stoneDark, 'stoneDark', { tri: 0.9, normal: 0.8, mottle: 0.2, rough: 0.8 });
  const mConc = chukum('#8c8077', 'concrete', { tri: 0.8, normal: 0.6, mottle: 0.3, rough: 0.8 });
  const mConcStep = mConc;

  const mGravel = patch(new THREE.MeshStandardMaterial({ color: new THREE.Color(C.gravel), roughness: 0.95, envMapIntensity: 0.5 }), {
    key: 'gravel', gobo: true, reveal: true, tri: { tex: 'pebble', scale: 1.9, normal: 2.0, amount: 0.9, mean: 0.36 },
  });
  const mCushion = patch(new THREE.MeshStandardMaterial({ color: new THREE.Color(C.cushion), roughness: 0.96, envMapIntensity: 0.6 }), {
    key: 'cushion', gobo: true, reveal: true,
    fragNormal: /* glsl */ `
      { // tejido de lino: trama fina
        vec2 q = vWPos.xz * 420.0 + vWPos.y * 300.0;
        float w = sin(q.x) * sin(q.y);
        diffuseColor.rgb *= 0.965 + 0.035 * w + 0.04 * (eFbm2(vWPos.xz * 14.0) - 0.5);
      }`,
  });

  // --- grava: un anillo alrededor del salotto (la plaza es abierta, sin muros)
  {
    const gs = new THREE.Shape(); gs.absarc(0, 0.9, 3.35, 0, Math.PI * 2, false);
    const h = new THREE.Path(); h.absarc(0, 0, POOL_R, 0, Math.PI * 2, true); gs.holes.push(h);
    const gg = new THREE.ShapeGeometry(gs, 96); gg.rotateX(-Math.PI / 2);
    const g = add(gg, mGravel, { cast: false }); g.position.y = 0.003;
  }

  // --- plataforma de chukum: unión suavizada de dos círculos, con el hueco de la piscina
  {
    const cA = { x: 0.01, z: -1.61, r: 2.08 }, cB = { x: 0, z: 0, r: 1.79 };
    const o = { x: 0, z: -0.8 };
    const N = 360, rad = new Float32Array(N);
    const exit = (c, dx, dz) => {
      const fx = o.x - c.x, fz = o.z - c.z;
      const b = fx * dx + fz * dz, cc = fx * fx + fz * fz - c.r * c.r;
      return -b + Math.sqrt(Math.max(0, b * b - cc));
    };
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const dx = Math.cos(a), dz = Math.sin(a);
      rad[i] = Math.max(exit(cA, dx, dz), exit(cB, dx, dz));
    }
    const sm = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      let acc = 0, w = 0;
      for (let k = -9; k <= 9; k++) { const ww = Math.exp(-(k * k) / 30); acc += rad[(i + k + N) % N] * ww; w += ww; }
      sm[i] = Math.max(rad[i], acc / w);
    }
    const shape = new THREE.Shape();
    for (let i = 0; i <= N; i++) {
      const a = ((i % N) / N) * Math.PI * 2;
      const x = o.x + Math.cos(a) * sm[i % N], z = o.z + Math.sin(a) * sm[i % N];
      i ? shape.lineTo(x, -z) : shape.moveTo(x, -z);
    }
    const hole = new THREE.Path();
    hole.absarc(0, 0, POOL_R, 0, Math.PI * 2, true);
    shape.holes.push(hole);
    add(extrudeUp(shape, PLATFORM_Y, 0.02, 96), mTerra);
    G.uWaterY.value = PLATFORM_Y - 0.07;


  }

  // --- vaso de la piscina (sólo se ve a través del agua)
  const poolMat = (side) => patch(new THREE.MeshStandardMaterial({ color: new THREE.Color(C.pool), roughness: 0.75, envMapIntensity: 0.0, side }), {
    key: 'pool' + side, gobo: true, underwater: true, grain: false, tri: { scale: 0.7, normal: 0.9, amount: 0.4, mean: 0.42 }, mottle: 0.18,
  });
  const mPool = poolMat(THREE.FrontSide);
  {
    const wallG = new THREE.CylinderGeometry(POOL_R, POOL_R, POOL_DEPTH, 128, 6, true);
    const w = add(wallG, poolMat(THREE.BackSide), { cast: false, layer: LAYER_UNDERWATER });
    w.position.y = PLATFORM_Y - POOL_DEPTH / 2;
    const floor = add(new THREE.CircleGeometry(POOL_R, 96).rotateX(-Math.PI / 2), mPool, { cast: false, layer: LAYER_UNDERWATER });
    floor.position.y = PLATFORM_Y - POOL_DEPTH;
    // escalera única en la diagonal sureste (foto 15/20): los mismos peldaños cuadrados de concreto
    // suben desde la grava, cruzan el zócalo y bajan dentro de la piscina
    const dir = new THREE.Vector2(1, 1).normalize();
    const TREAD = 0.3, RISE = PLATFORM_Y / 2, W = 0.62, GAP = 0.012;
    const mStepUW = patch(new THREE.MeshStandardMaterial({ color: new THREE.Color('#8c8077'), roughness: 0.8, envMapIntensity: 0.0 }), {
      key: 'stepsUW', gobo: true, underwater: true, grain: false, tri: { scale: 0.8, normal: 0.6, amount: 0.3, mean: 0.42 }, mottle: 0.3,
    });
    const step = (t, top, bottom, uw) => {
      const h = top - bottom;
      const st = add(new RoundedBoxGeometry(W, h, TREAD - GAP, 2, 0.01), uw ? mStepUW : mConcStep, uw ? { cast: false, layer: LAYER_UNDERWATER } : {});
      st.position.set(dir.x * t, bottom + h / 2, dir.y * t);
      st.rotation.y = Math.PI / 4;
    };
    // fuera: dos peldaños desde la grava hasta el zócalo
    step(2.25 + TREAD / 2, RISE, 0, false);
    step(1.95 + TREAD / 2, PLATFORM_Y + 0.004, 0, false);
    // sobre el zócalo: dos peldaños al nivel del piso
    step(1.65 + TREAD / 2, PLATFORM_Y + 0.006, PLATFORM_Y - 0.1, false);
    step(1.35 + TREAD / 2, PLATFORM_Y + 0.006, PLATFORM_Y - 0.1, false);
    // dentro del agua: cuatro peldaños hacia el centro
    for (let k = 1; k <= 4; k++) step(1.2 - k * TREAD + TREAD / 2, PLATFORM_Y - k * RISE, PLATFORM_Y - POOL_DEPTH, true);
  }

  // --- losas de piedra gris: centro del pit, camino norte y diagonal de los escalones
  {
    // dentro del sofá el piso es el mismo chukum (no hay losa de cemento): el taburete se apoya directo
    const stool = makeStool(STOOL.r, STOOL.h);
    stool.position.set(STOOL.x, PLATFORM_Y + 0.008 + STOOL.h / 2, STOOL.z);
    stool.castShadow = stool.receiveShadow = true;
    group.add(stool);
    // asiento redondo con cojín blanco, al otro lado de la piscina (disco claro de la foto cenital)
    {
      const [sx, sz] = [-1.2, 2.05];
      const b = add(new THREE.CylinderGeometry(0.62, 0.62, 0.52, 64), chukum(C.ring, 'roundSeat'));
      b.position.set(sx, 0.26, sz);
      const c = add(new THREE.CylinderGeometry(0.56, 0.57, 0.12, 64), mCushion);
      c.position.set(sx, 0.58, sz);
      const r = add(new THREE.TorusGeometry(0.56, 0.055, 12, 64).rotateX(Math.PI / 2), mCushion);
      r.position.set(sx, 0.58, sz);
    }
    // franja de concreto pigmentado en el eje: de la barra, por el respaldo y bajo el taburete, hasta el agua (foto 15/20)
    const axis = add(new RoundedBoxGeometry(0.86, 0.02, 1.22, 2, 0.006), mConc, { cast: false });
    axis.position.set(0.03, PLATFORM_Y + 0.004, -1.77);
    const axisN = add(new RoundedBoxGeometry(0.86, 0.03, 0.5, 2, 0.006), mConc, { cast: false });
    axisN.position.set(0.03, 0.015, -3.35);
    // piedras redondas en la grava (arriba de la foto)
    for (const [x, z, r] of [[-0.86, -3.95, 0.18], [-1.28, -3.6, 0.16], [0.98, -3.9, 0.19], [1.36, -3.52, 0.15], [-1.05, -4.35, 0.15], [1.12, -4.33, 0.16]]) {
      const s = add(new THREE.CylinderGeometry(r, r * 1.02, 0.04, 40), mStone, { cast: false });
      s.position.set(x, 0.015, z);
    }

  }

  // --- el sofá semicircular: respaldo de chukum, base, cojines y rollos
  {
    const g = new THREE.Group();
    g.position.set(SOFA.cx, PLATFORM_Y, SOFA.cz);
    group.add(g);
    const addS = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
    const cut = Math.asin(0.43 / SOFA.rOut);
    addS(extrudeUp(annularSector(SOFA.rWall, SOFA.rOut, 0, Math.PI / 2 - cut), 0.68, 0.02), mRing);
    addS(extrudeUp(annularSector(SOFA.rWall, SOFA.rOut, Math.PI / 2 - cut, Math.PI / 2 + cut, 12), 0.68, 0.02), mConc);
    addS(extrudeUp(annularSector(SOFA.rWall, SOFA.rOut, Math.PI / 2 + cut, Math.PI), 0.68, 0.02), mRing);
    addS(extrudeUp(annularSector(SOFA.rSeat, SOFA.rWall, 0, Math.PI), 0.3, 0.014), mTerra);
    // luces redondas empotradas en el frente de la base (video)
    for (const a of [0.32, 0.95, 1.57, 2.19, 2.82]) {
      const l = lamp(0.035);
      l.position.set(Math.cos(a) * (SOFA.rSeat - 0.004), 0.15, -Math.sin(a) * (SOFA.rSeat - 0.004));
      l.lookAt(0, 0.15, 0);
      g.add(l);
    }
    // cojines del asiento (4 piezas) — almohadillas redondeadas
    const gap = 0.012;
    for (let i = 0; i < 4; i++) {
      const a0 = (i / 4) * Math.PI + gap, a1 = ((i + 1) / 4) * Math.PI - gap;
      const cg = extrudeUp(annularSector(SOFA.rSeat + 0.03, SOFA.rWall - 0.02, a0, a1, 24), 0.13, 0.045, 16);
      const c = addS(cg, mCushion);
      c.position.y = 0.3;
    }
    // rollos del respaldo (3 piezas) — toro parcial
    for (let i = 0; i < 3; i++) {
      const a0 = (i / 3) * Math.PI + 0.02, a1 = ((i + 1) / 3) * Math.PI - 0.02;
      const tg = new THREE.TorusGeometry(SOFA.rWall - 0.13, 0.12, 20, 48, a1 - a0);
      tg.rotateZ(a0);
      tg.rotateX(-Math.PI / 2);
      tg.scale(1, 0.92, 1);
      const t = addS(tg, mCushion);
      t.position.y = 0.43 + 0.105;
      // extremos redondeados
      for (const a of [a0, a1]) {
        const cap = addS(new THREE.SphereGeometry(0.12, 20, 14), mCushion);
        cap.scale.set(1, 0.92, 1);
        cap.position.set(Math.cos(a) * (SOFA.rWall - 0.13), 0.535, -Math.sin(a) * (SOFA.rWall - 0.13));
      }
    }
  }

  // --- l'edificio di Enekén (office.js): due piani in cemento a vista, il taller sotto e l'ufficio sopra
  office = buildOffice({ add, group, chukum });

  // lo studio (padiglione, bancone, rovine ai lati del vano) va sul suo bastione: due piani sopra il salotto,
  // collegato dalla lunga scala curva (world.js). Tutto ciò che sta a nord del salotto si sposta insieme.
  const studio = new THREE.Group(); studio.name = 'estudio';
  const inner = new THREE.Group();
  const officeObjs = new Set(office.objects);   // tutto l'edificio, qualunque sia la sua posizione
  for (const o of [...group.children]) if (o.position.z < -3.36 || officeObjs.has(o)) inner.add(o);
  inner.position.set(0, 0, -STUDIO.zc);
  studio.add(inner);
  studio.position.set(STUDIO.x, STUDIO.y, STUDIO.z);
  studio.rotation.y = STUDIO.rot;
  // tutto il resto è il salotto: si ingrandisce attorno al centro della piscina
  const pit = new THREE.Group(); pit.name = 'salotto';
  for (const o of [...group.children]) pit.add(o);
  pit.scale.setScalar(PIT_K);
  group.add(pit);
  G.uWaterY.value = (PLATFORM_Y - 0.07) * PIT_K;
  group.add(studio);
  studioPoint(0, 1.6, -4.55, hotspots.nosotros);
  // centinaia di pezzi statici → poche mesh (i quadri delle opere restano a sé: si toccano)
  const m1 = mergeStatic(inner, new Set(office.works)), m2 = mergeStatic(pit, new Set([doorPivot]));
  if (typeof location !== 'undefined' && location.search.includes('debug')) console.log('merge', m1, m2);

  return { group, hotspots, doorPivot, studio, works: office.works };
}
