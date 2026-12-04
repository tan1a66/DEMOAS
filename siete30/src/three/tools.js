import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// Herramientas de salón modeladas por código (sin GLB que descargar).
// Cada constructor devuelve { group, length } con el eje largo de la pieza en Y.
// Las tijeras exponen además `setOpen(a)` para abrir/cerrar las hojas (el corte de la intro).

const V2 = (x, y) => new THREE.Vector2(x, y);

const lathe = (ctrl, { segments = 48, samples = 60 } = {}) => {
  const curve = new THREE.SplineCurve(ctrl.map(([r, y]) => V2(r, y)));
  const pts = curve.getPoints(samples).map((p) => V2(Math.max(0.0005, p.x), p.y));
  return new THREE.LatheGeometry(pts, segments);
};

const extrude = (shape, depth, bevel = 0.005, segs = 3, curveSegments = 28) => {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * 0.85,
    bevelSegments: segs,
    curveSegments,
  });
  g.translate(0, 0, -depth / 2);
  return g;
};

const mesh = (geo, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
};

// Centra el contenido del grupo en el origen y mide su eje largo
const finish = (inner, { center = true } = {}) => {
  const group = new THREE.Group();
  group.add(inner);
  const box = new THREE.Box3().setFromObject(inner);
  const size = box.getSize(new THREE.Vector3());
  if (center) {
    const c = box.getCenter(new THREE.Vector3());
    inner.position.sub(c);
  }
  return { group, length: Math.max(size.x, size.y, size.z) };
};

// ——— Tijeras de corte (hojas de oro pulido, pivote con un cristal) ———
const scissors = (M) => {
  const root = new THREE.Group();

  const half = (s) => {
    const g = new THREE.Group();
    // Hoja: filo recto hacia el centro, lomo curvo hacia fuera
    const blade = new THREE.Shape();
    blade.moveTo(s * -0.04, -0.08);
    blade.lineTo(s * -0.022, 0.25);
    blade.lineTo(s * -0.01, 0.72);
    blade.lineTo(s * 0.0, 1.0);
    blade.splineThru([V2(s * 0.034, 0.88), V2(s * 0.066, 0.62), V2(s * 0.082, 0.3), V2(s * 0.078, 0.04)]);
    blade.lineTo(s * 0.05, -0.08);
    blade.lineTo(s * -0.04, -0.08);
    g.add(mesh(extrude(blade, 0.02, 0.008, 4, 48), M.blade, 0, 0, 0));

    // Brazo hasta el anillo (cruza al lado opuesto: por eso las tijeras forman una X)
    const arm = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.01, -0.04, 0),
      new THREE.Vector3(s * -0.03, -0.2, 0),
      new THREE.Vector3(s * -0.09, -0.36, 0),
      new THREE.Vector3(s * -0.13, -0.45, 0),
    ]);
    const armGeo = new THREE.TubeGeometry(arm, 40, 0.03, 14, false);
    armGeo.scale(1, 1, 0.7);
    g.add(mesh(armGeo, M.gold));

    // Anillo para los dedos
    const ring = new THREE.TorusGeometry(0.1, 0.027, 18, 72);
    ring.scale(s > 0 ? 1.16 : 1.0, s > 0 ? 0.9 : 1.0, 0.72);
    g.add(mesh(ring, M.gold, s * -0.175, -0.58, 0));

    // Apoyadedos en una sola de las dos hojas
    if (s < 0) {
      const tang = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.24, -0.66, 0),
        new THREE.Vector3(0.3, -0.75, 0),
        new THREE.Vector3(0.32, -0.84, 0),
        new THREE.Vector3(0.285, -0.9, 0),
      ]);
      g.add(mesh(new THREE.TubeGeometry(tang, 24, 0.018, 10, false), M.gold));
      g.add(mesh(new THREE.SphereGeometry(0.026, 16, 12), M.gold, 0.282, -0.905, 0));
    }
    return g;
  };

  const a = half(1);
  const b = half(-1);
  a.position.z = 0.011;
  b.position.z = -0.011;
  root.add(a, b);

  // Pivote: tornillo de oro con un cristal tallado
  const screw = new THREE.CylinderGeometry(0.046, 0.046, 0.066, 32);
  screw.rotateX(Math.PI / 2);
  root.add(mesh(screw, M.goldPale, 0, 0, 0));
  const gem = new THREE.SphereGeometry(0.036, 10, 6);
  gem.scale(1, 1, 0.55);
  root.add(mesh(gem, M.crystal, 0, 0, 0.04));

  const setOpen = (ang) => {
    a.rotation.z = -ang / 2;
    b.rotation.z = ang / 2;
  };
  setOpen(0.36);

  const group = new THREE.Group();
  group.add(root);
  return { group, length: 1.95, setOpen };
};

// ——— Cepillo redondo (barril de oro, cerdas negras con punta dorada) ———
const roundBrush = (M, { mobile }) => {
  const g = new THREE.Group();
  const handle = lathe([
    [0.0, 0.0],
    [0.034, 0.008],
    [0.046, 0.05],
    [0.04, 0.2],
    [0.037, 0.32],
    [0.046, 0.44],
    [0.048, 0.5],
    [0.04, 0.53],
  ]);
  g.add(mesh(handle, M.lacquer));
  g.add(mesh(new THREE.SphereGeometry(0.036, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.gold, 0, 0.012, 0));
  const band = new THREE.TorusGeometry(0.046, 0.007, 12, 48);
  band.rotateX(Math.PI / 2);
  g.add(mesh(band, M.gold, 0, 0.47, 0));
  g.add(mesh(band.clone(), M.gold, 0, 0.05, 0));

  const barrel = new THREE.CylinderGeometry(0.058, 0.058, 0.47, 40, 1, true);
  g.add(mesh(barrel, M.goldSatin, 0, 0.765, 0));
  const cap = new THREE.SphereGeometry(0.058, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  cap.scale(1, 0.5, 1);
  g.add(mesh(cap, M.gold, 0, 1.0, 0));
  for (const y of [0.55, 0.99]) {
    const r = new THREE.TorusGeometry(0.06, 0.006, 10, 48);
    r.rotateX(Math.PI / 2);
    g.add(mesh(r, M.gold, 0, y, 0));
  }

  // Cerdas (una sola llamada de dibujo para todas)
  const rows = mobile ? 8 : 11;
  const around = mobile ? 12 : 16;
  const count = rows * around;
  const bGeo = new THREE.CylinderGeometry(0.0035, 0.0055, 0.09, 5, 1);
  bGeo.translate(0, 0.045, 0);
  const tGeo = new THREE.SphereGeometry(0.0085, 8, 6);
  const bristles = new THREE.InstancedMesh(bGeo, M.bristle, count);
  const tips = new THREE.InstancedMesh(tGeo, M.bristleTip, count);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  let k = 0;
  for (let r = 0; r < rows; r++) {
    const y = 0.58 + (r / (rows - 1)) * 0.38;
    for (let i = 0; i < around; i++) {
      const th = (i / around) * Math.PI * 2 + (r % 2) * (Math.PI / around);
      dir.set(Math.cos(th), 0, Math.sin(th));
      q.setFromUnitVectors(up, dir);
      pos.set(Math.cos(th) * 0.056, y, Math.sin(th) * 0.056);
      m4.compose(pos, q, one);
      bristles.setMatrixAt(k, m4);
      pos.addScaledVector(dir, 0.092);
      m4.compose(pos, q, one);
      tips.setMatrixAt(k, m4);
      k++;
    }
  }
  g.add(bristles, tips);
  return finish(g);
};

// ——— Peine de cola (cromo negro, cola de oro) ———
const tailComb = (M) => {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  const top = 1.0;
  const bot = 0.43;
  s.moveTo(-0.034, bot);
  s.lineTo(-0.034, top - 0.01);
  s.quadraticCurveTo(-0.034, top, -0.024, top);
  s.lineTo(0.004, top);
  const n = 30;
  const pitch = (top - bot - 0.03) / n;
  const tw = pitch * 0.5;
  for (let i = 0; i < n; i++) {
    const y = top - 0.008 - i * pitch;
    s.lineTo(0.004, y);
    s.lineTo(0.094, y - 0.002);
    s.lineTo(0.094, y - tw + 0.002);
    s.lineTo(0.004, y - tw);
  }
  s.lineTo(0.004, bot + 0.01);
  s.quadraticCurveTo(0.004, bot - 0.02, -0.014, bot - 0.03);
  s.lineTo(-0.034, bot);
  const body = extrude(s, 0.016, 0.003, 1, 8);
  g.add(mesh(body, M.chrome));
  // cola metálica
  const tail = lathe(
    [
      [0.0, 0.0],
      [0.003, 0.03],
      [0.006, 0.2],
      [0.009, 0.38],
      [0.011, 0.43],
    ],
    { segments: 16, samples: 24 }
  );
  g.add(mesh(tail, M.goldPale, -0.016, 0, 0));
  const ferrule = new THREE.CylinderGeometry(0.016, 0.014, 0.035, 20);
  g.add(mesh(ferrule, M.gold, -0.016, 0.42, 0));
  return finish(g);
};

// ——— Secadora (laca negra, boquilla y detalles de oro) ———
const dryer = (M) => {
  const g = new THREE.Group();
  const body = lathe(
    [
      [0.0005, 0.0],
      [0.14, 0.004],
      [0.168, 0.04],
      [0.182, 0.14],
      [0.184, 0.3],
      [0.165, 0.52],
      [0.128, 0.68],
      [0.112, 0.78],
    ],
    { segments: 56 }
  );
  body.rotateZ(-Math.PI / 2);
  g.add(mesh(body, M.lacquer));
  const ring = (r, x, t = 0.009, mat = M.gold) => {
    const geo = new THREE.TorusGeometry(r, t, 12, 64);
    geo.rotateY(Math.PI / 2);
    g.add(mesh(geo, mat, x, 0, 0));
  };
  ring(0.183, 0.13);
  ring(0.15, 0.6, 0.007);
  // rejilla trasera
  const grill = new THREE.CircleGeometry(0.15, 48);
  grill.rotateY(-Math.PI / 2);
  g.add(mesh(grill, M.goldSatin, -0.001, 0, 0));
  for (const r of [0.05, 0.09, 0.13]) ring(r, -0.004, 0.005);
  const dot = new THREE.SphereGeometry(0.025, 16, 12);
  g.add(mesh(dot, M.goldPale, -0.01, 0, 0));
  // concentrador: de redondo a ranura plana
  const noz = new THREE.CylinderGeometry(0.1, 0.112, 0.26, 48, 6, true);
  const p = noz.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const t = (y + 0.13) / 0.26;
    p.setX(i, p.getX(i) * (1 + 0.38 * t));
    p.setZ(i, p.getZ(i) * (1 - 0.62 * t));
  }
  noz.computeVertexNormals();
  noz.rotateZ(-Math.PI / 2);
  g.add(mesh(noz, M.gold, 0.91, 0, 0));
  // asa
  const handle = new THREE.CapsuleGeometry(0.058, 0.44, 8, 24);
  const h = mesh(handle, M.lacquer, 0.27, -0.33, 0);
  h.rotation.z = 0.2;
  g.add(h);
  const collar = new THREE.CylinderGeometry(0.064, 0.064, 0.05, 32);
  const c = mesh(collar, M.gold, 0.31, -0.14, 0);
  c.rotation.z = 0.2;
  g.add(c);
  const endCap = new THREE.CylinderGeometry(0.05, 0.03, 0.06, 24);
  const e = mesh(endCap, M.gold, 0.15, -0.6, 0);
  e.rotation.z = 0.2;
  g.add(e);
  for (const [y, k] of [
    [0.1, 0],
    [0.0, 1],
  ]) {
    const btn = new RoundedBoxGeometry(0.026, 0.05, 0.03, 2, 0.008);
    h.add(mesh(btn, k ? M.goldPale : M.gold, 0.046, y, 0.02));
  }
  return finish(g);
};

// ——— Brocha de tinte (cerdas con el degradado del color, cola fina de oro) ———
const colorBrush = (M) => {
  const g = new THREE.Group();
  const pin = lathe(
    [
      [0.0, 0.0],
      [0.003, 0.02],
      [0.006, 0.18],
      [0.009, 0.3],
      [0.012, 0.34],
    ],
    { segments: 16, samples: 20 }
  );
  g.add(mesh(pin, M.goldPale));
  const grip = lathe([
    [0.012, 0.33],
    [0.03, 0.36],
    [0.036, 0.46],
    [0.033, 0.6],
    [0.038, 0.7],
    [0.04, 0.72],
  ]);
  grip.scale(1, 1, 0.62);
  g.add(mesh(grip, M.lacquer));
  const fer = new RoundedBoxGeometry(0.17, 0.085, 0.05, 4, 0.016);
  const fp = fer.attributes.position;
  for (let i = 0; i < fp.count; i++) {
    const t = (fp.getY(i) + 0.0425) / 0.085;
    fp.setX(i, fp.getX(i) * (0.55 + 0.45 * t));
  }
  fer.computeVertexNormals();
  g.add(mesh(fer, M.gold, 0, 0.76, 0));
  // cabeza: mechones de cerdas con el tinte dorado en las puntas
  const tuft = new THREE.CylinderGeometry(0.0035, 0.006, 0.23, 5, 6);
  tuft.translate(0, 0.115, 0);
  const tp = tuft.attributes.position;
  const colors = [];
  const c0 = new THREE.Color('#120e0b');
  const c1 = new THREE.Color('#3d2818');
  const c2 = new THREE.Color('#b58a4f');
  const c3 = new THREE.Color('#f0d9a6');
  const tmp = new THREE.Color();
  for (let i = 0; i < tp.count; i++) {
    const t = tp.getY(i) / 0.23;
    if (t < 0.5) tmp.copy(c0).lerp(c1, t / 0.5);
    else if (t < 0.82) tmp.copy(c1).lerp(c2, (t - 0.5) / 0.32);
    else tmp.copy(c2).lerp(c3, (t - 0.82) / 0.18);
    colors.push(tmp.r, tmp.g, tmp.b);
  }
  tuft.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const nx = 26;
  const nz = 4;
  const tufts = new THREE.InstancedMesh(tuft, M.dyeBristle, nx * nz);
  const m4 = new THREE.Matrix4();
  const qq = new THREE.Quaternion();
  const e = new THREE.Euler();
  const sc = new THREE.Vector3();
  const ps = new THREE.Vector3();
  let n = 0;
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      const u = i / (nx - 1) - 0.5;
      const w = j / (nz - 1) - 0.5;
      const jit = Math.sin(i * 12.9 + j * 78.2) * 0.5;
      ps.set(u * 0.15, 0.79, w * 0.03);
      e.set(w * 0.08, 0, -u * 0.16 + jit * 0.03);
      qq.setFromEuler(e);
      sc.set(1, 0.9 + 0.12 * Math.cos(u * 3.1) + jit * 0.05, 1);
      m4.compose(ps, qq, sc);
      tufts.setMatrixAt(n++, m4);
    }
  }
  g.add(tufts);
  return finish(g);
};

// ——— Esmalte (frasco de cristal, laca granate, tapa facetada de oro) ———
const polish = (M) => {
  const g = new THREE.Group();
  const bottle = new RoundedBoxGeometry(0.44, 0.46, 0.3, 6, 0.095);
  g.add(mesh(bottle, M.glass, 0, 0.23, 0));
  const liquid = new RoundedBoxGeometry(0.37, 0.34, 0.23, 5, 0.075);
  g.add(mesh(liquid, M.polish, 0, 0.2, 0));
  const stem = new THREE.CylinderGeometry(0.008, 0.008, 0.36, 8);
  g.add(mesh(stem, M.lacquer, 0, 0.33, 0));
  const neck = new THREE.CylinderGeometry(0.07, 0.075, 0.05, 32);
  g.add(mesh(neck, M.glass, 0, 0.48, 0));
  const collar = new THREE.CylinderGeometry(0.098, 0.098, 0.03, 48);
  g.add(mesh(collar, M.gold, 0, 0.515, 0));
  const facetGold = M.gold.clone();
  facetGold.flatShading = true;
  const cap = new THREE.CylinderGeometry(0.084, 0.094, 0.46, 12, 1);
  g.add(mesh(cap, facetGold, 0, 0.76, 0));
  const top = new THREE.CylinderGeometry(0.05, 0.084, 0.03, 12, 1);
  g.add(mesh(top, facetGold, 0, 1.005, 0));
  return finish(g);
};

// ——— Atomizador de head spa (cristal, agua teal, bomba de oro y gotas) ———
const mist = (M) => {
  const g = new THREE.Group();
  const body = lathe([
    [0.0005, 0.0],
    [0.12, 0.004],
    [0.152, 0.03],
    [0.158, 0.12],
    [0.158, 0.46],
    [0.14, 0.55],
    [0.09, 0.6],
    [0.062, 0.625],
  ]);
  const bodyMesh = mesh(body, M.frost);
  bodyMesh.renderOrder = 2;
  g.add(bodyMesh);
  const water = lathe([
    [0.0005, 0.02],
    [0.13, 0.024],
    [0.142, 0.06],
    [0.143, 0.4],
    [0.0005, 0.4],
  ]);
  g.add(mesh(water, M.water));
  const tube = new THREE.CylinderGeometry(0.005, 0.005, 0.62, 8);
  g.add(mesh(tube, M.goldPale, 0.03, 0.33, 0));
  const facetGold = M.gold.clone();
  facetGold.flatShading = true;
  g.add(mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.075, 20), facetGold, 0, 0.66, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.05, 32), M.gold, 0, 0.72, 0));
  const head = new THREE.CylinderGeometry(0.058, 0.058, 0.1, 40);
  g.add(mesh(head, M.goldPale, 0, 0.79, 0));
  const dome = new THREE.SphereGeometry(0.058, 40, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.scale(1, 0.32, 1);
  g.add(mesh(dome, M.goldPale, 0, 0.84, 0));
  const nozzle = new THREE.CylinderGeometry(0.014, 0.017, 0.05, 16);
  nozzle.rotateZ(Math.PI / 2);
  g.add(mesh(nozzle, M.gold, 0.075, 0.8, 0));
  // gotas de cristal: la "bruma"
  const drops = [
    [0.17, 0.82, 0.02, 0.022],
    [0.25, 0.86, -0.03, 0.017],
    [0.31, 0.79, 0.04, 0.013],
    [0.22, 0.74, 0.0, 0.011],
  ];
  for (const [x, y, z, r] of drops) g.add(mesh(new THREE.SphereGeometry(r, 16, 12), M.crystal, x, y, z));
  return finish(g);
};

// ——— Extensión: mechón largo ondulado, raíz oscura y balayage dorado ———
const extension = (M, { mobile }) => {
  const g = new THREE.Group();
  const strands = mobile ? 34 : 72;
  const SEG = mobile ? 48 : 72;
  const RAD = 5;
  const pos = [];
  const nor = [];
  const col = [];
  const aT = [];
  const aSeed = [];
  const idx = [];
  const stops = [
    [0.0, new THREE.Color('#1a100a')],
    [0.3, new THREE.Color('#3b2414')],
    [0.55, new THREE.Color('#8a5e32')],
    [0.78, new THREE.Color('#cfa564')],
    [1.0, new THREE.Color('#f4e2b8')],
  ];
  const ramp = (t, out) => {
    for (let i = 1; i < stops.length; i++) {
      if (t <= stops[i][0]) {
        const [t0, a] = stops[i - 1];
        const [t1, b] = stops[i];
        return out.copy(a).lerp(b, (t - t0) / (t1 - t0));
      }
    }
    return out.copy(stops[stops.length - 1][1]);
  };
  const rnd = (() => {
    let s = 7;
    return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  })();
  const tmpC = new THREE.Color();
  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  for (let k = 0; k < strands; k++) {
    const x0 = (rnd() - 0.5) * 0.3;
    const z0 = (rnd() - 0.5) * 0.05;
    const len = 0.84 + rnd() * 0.16;
    const ph = rnd() * 0.5;
    const seed = rnd() * 6.28;
    const bright = 0.88 + rnd() * 0.24;
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const y = 0.97 - t * len;
      const w = Math.sin(t * Math.PI * 2 * 1.55 + 0.4 + ph) * 0.075 * Math.pow(t, 0.75);
      const x = x0 * (1 - 0.5 * t) + w + (rnd() - 0.5) * 0.006 * t;
      const z = z0 + Math.cos(t * Math.PI * 2 * 1.2 + ph * 2) * 0.03 * t;
      pts.push(new THREE.Vector3(x, y, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const frames = curve.computeFrenetFrames(SEG, false);
    const base = pos.length / 3;
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG;
      curve.getPointAt(u, P);
      const r = 0.0095 * (1 - 0.65 * u) + 0.0018;
      ramp(u, tmpC).multiplyScalar(bright);
      for (let j = 0; j <= RAD; j++) {
        const a = (j / RAD) * Math.PI * 2;
        N.copy(frames.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i], Math.sin(a));
        pos.push(P.x + N.x * r, P.y + N.y * r, P.z + N.z * r);
        nor.push(N.x, N.y, N.z);
        col.push(tmpC.r, tmpC.g, tmpC.b);
        aT.push(u);
        aSeed.push(seed);
      }
    }
    for (let i = 0; i < SEG; i++) {
      for (let j = 0; j < RAD; j++) {
        const a = base + i * (RAD + 1) + j;
        const b = a + RAD + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 1));
  geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(aSeed, 1));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const hair = mesh(geo, M.hair);
  hair.frustumCulled = false;
  g.add(hair);
  // pinza de oro (clip-in) y dientes de cromo negro
  g.add(mesh(new RoundedBoxGeometry(0.34, 0.05, 0.055, 3, 0.02), M.gold, 0, 0.985, 0));
  for (const x of [-0.11, 0, 0.11]) g.add(mesh(new RoundedBoxGeometry(0.05, 0.07, 0.018, 2, 0.008), M.chrome, x, 0.94, 0.03));
  return finish(g);
};

export const TOOL_BUILDERS = { scissors, roundBrush, tailComb, dryer, colorBrush, polish, mist, extension };
