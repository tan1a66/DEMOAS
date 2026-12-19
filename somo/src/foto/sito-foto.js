// SOMO in fotorealistico: terreno del sito (ghiaia, prati, giardini, laghi), cabañas con il tetto di paglia,
// palme, la selva attorno, la Casa Club con la grande palapa, i gazebo. Sopra, i lotti colorati per stato
// (disponibile, riservato, venduto) come una sovrapposizione luminosa, e il lotto di riferimento evidenziato.
// Coordinate in metri della pianta (x = est, z = sud), ruotate verso il nord vero; il gruppo si scala nella scena.
import * as THREE from 'three';
import gsap from 'gsap';
import FORME from '../../data/lotti-forme.json';
import LOTTI from '../../data/lotti.json';
import MAQ from '../data/maquette.json';
import { creaPalme, geometriaChioma, creaCabanas } from './vegetazione.js';

export const COLORI_LOTTI = { disponibile: '#F0A04E', riservato: '#EADFC8', venduto: '#56606B', neutro: '#FFF6E6', evidenza: '#FF7A1A' };
const EASE = 'power3.inOut';

function rnd(seme) {
  let a = seme;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rumore di superficie (foglie, paglia) dal rumore 3D delle nuvole: rompe le forme troppo lisce. */
export function conRumore(uRumore, scala = 0.3, forza = 0.45) {
  return (mat) => {
    mat.onBeforeCompile = (s) => {
      s.uniforms.uRumore = uRumore;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPR;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
  vPR = position;
  #ifdef USE_INSTANCING
  vPR += instanceMatrix[3].xyz * 0.37;
  #endif`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nprecision highp sampler3D;\nuniform sampler3D uRumore;\nvarying vec3 vPR;')
        .replace('#include <color_fragment>', `#include <color_fragment>
  float rr = texture(uRumore, vPR * ${scala.toFixed(3)}).g * 0.6 + texture(uRumore, vPR * ${(scala * 3.7).toFixed(3)}).g * 0.4;
  diffuseColor.rgb *= ${(1 - forza / 2).toFixed(3)} + ${forza.toFixed(3)} * rr;`);
    };
  };
}

export class SitoFoto {
  constructor() {
    this.gruppo = new THREE.Group();       // scalato e posato sul terreno di SOMO
    this.locale = new THREE.Group();       // ruotato verso il nord della pianta
    this.locale.rotation.y = THREE.MathUtils.degToRad(FORME.nord_gradi_dalla_verticale);
    this.gruppo.add(this.locale);
    this.lotti = [];                       // { n, dati, centro:[x,z], poligono }
    this.stato = { lotti: 0, colori: 0, evidenza: null };
  }

  /**
   * tex: { foto, maschere } (texture del terreno del sito), uRumore: uniform delle nuvole,
   * coloreSat(x, z) → THREE.Color o null (colore del satellite sotto un punto della pianta), cielo: {zenit, orizzonte, sole}, sole
   */
  costruisci({ tex, uRumore, coloreSat, cielo, sole, uTempo }) {
    const L = this.locale;
    const [x0, z0, x1, z1] = MAQ.base.riquadro;
    tex.foto.colorSpace = THREE.SRGBColorSpace;
    tex.foto.anisotropy = 8;
    tex.maschere.colorSpace = THREE.NoColorSpace;

    // ── terreno del sito
    const suolo = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0),
      new THREE.MeshStandardMaterial({ map: tex.foto, alphaMap: tex.maschere, transparent: true, roughness: 0.95, depthWrite: false }));
    suolo.rotation.x = -Math.PI / 2;
    suolo.position.set((x0 + x1) / 2, 0.6, (z0 + z1) / 2);
    suolo.receiveShadow = true;
    suolo.renderOrder = 1;
    L.add(suolo);

    // ── acqua dei laghi: riflesso del cielo e del sole
    const U = {
      uMask: { value: tex.maschere }, uRumore, uTempo, uSoleDir: { value: sole },
      uZenit: { value: new THREE.Color(cielo.zenit) }, uOrizzonte: { value: new THREE.Color(cielo.orizzonte) }, uColSoleA: { value: new THREE.Color(cielo.sole) },
      fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 },
    };
    const laghi = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, fog: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vM; varying vec3 vL;
        void main() { vUv = uv; vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vM = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `precision highp sampler3D;
        uniform sampler2D uMask; uniform sampler3D uRumore; uniform float uTempo, fogDensity;
        uniform vec3 uSoleDir, uZenit, uOrizzonte, uColSoleA, fogColor;
        varying vec2 vUv; varying vec3 vM; varying vec3 vL;
        void main() {
          float m = texture2D(uMask, vUv).r;
          if (m < 0.02) discard;
          vec3 V = normalize(cameraPosition - vM);
          vec3 o = texture(uRumore, vec3(vL.xy * 0.05, uTempo * 0.03)).rgb - 0.5;
          vec3 N = normalize(vec3(o.x * 0.08, 1.0, o.y * 0.08));
          float fres = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
          vec3 R = reflect(-V, N);
          // il colore dell'acqua dei laghi nel render (turchese verde, profondo), più il cielo riflesso
          vec3 fondo = vec3(0.016, 0.105, 0.092) * (0.85 + 0.3 * o.z);
          vec3 c = mix(fondo, mix(uOrizzonte, uZenit, smoothstep(0.0, 0.5, R.y)), fres);
          float sp = max(dot(R, uSoleDir), 0.0);
          c += uColSoleA * (pow(sp, 700.0) * 20.0 + pow(sp, 50.0) * 0.6);
          float a = 1.0;
          float d = length(cameraPosition - vM), f = 1.0 - exp(-fogDensity * fogDensity * d * d);
          c = mix(c, fogColor * a, f);
          gl_FragColor = vec4(c * m, a * m);
        }`,
    }));
    laghi.rotation.x = -Math.PI / 2;
    laghi.position.set((x0 + x1) / 2, 0.75, (z0 + z1) / 2);
    laghi.renderOrder = 2;
    L.add(laghi);
    this.uniformiLaghi = U;

    // ── lotti: dati, centri, orientamento
    const perNumero = new Map(LOTTI.lotti.map((l) => [l.n, l]));
    for (const [n, poli] of Object.entries(FORME.lotti)) {
      const dati = perNumero.get(Number(n));
      if (!dati) continue;
      let cx = 0, cz = 0;
      poli.forEach(([x, z]) => { cx += x; cz += z; });
      cx /= poli.length; cz /= poli.length;
      // asse principale (il lato lungo del lotto)
      let sxx = 0, szz = 0, sxz = 0;
      poli.forEach(([x, z]) => { sxx += (x - cx) ** 2; szz += (z - cz) ** 2; sxz += (x - cx) * (z - cz); });
      const asse = 0.5 * Math.atan2(2 * sxz, sxx - szz);
      this.lotti.push({ n: Number(n), dati, centro: [cx, cz], poligono: poli, asse });
    }

    // ── cabañas (il lotto di riferimento resta libero: è quello che si evidenzia)
    const r = rnd(17);
    const posti = this.lotti.filter((l) => l.n !== 111).map((l) => ({
      x: l.centro[0], z: l.centro[1], y: 0.6, tipo: r() < 0.62 ? 0 : 1,
      rot: -l.asse + (r() < 0.5 ? 0 : Math.PI) + Math.PI / 2, scala: 0.92 + r() * 0.12,
    }));
    const rumorePaglia = conRumore(uRumore, 0.55, 0.35);
    this.cabanas = creaCabanas(posti, rumorePaglia);
    L.add(this.cabanas);

    // ── Casa Club: volumi bianchi e la grande palapa; gazebo con il tetto di paglia
    const sagoma = new THREE.Shape(MAQ.club.map(([x, z]) => new THREE.Vector2(x, -z)));
    // l'area del club (2 ettari) è una terrazza bassa in pietra calcarea, non un blocco bianco:
    // sopra, pochi volumi bianchi bassi, le palapas e una piscina, tra i giardini
    const gClub = new THREE.ExtrudeGeometry(sagoma, { depth: 0.45, bevelEnabled: false });
    gClub.rotateX(-Math.PI / 2);
    const matPietra = new THREE.MeshStandardMaterial({ color: '#c9b690', roughness: 0.96 });
    conRumore(uRumore, 0.6, 0.4)(matPietra);
    const club = new THREE.Mesh(gClub, matPietra);
    club.position.y = 0.6;
    club.receiveShadow = true;
    L.add(club);
    let ccx = 0, ccz = 0;
    MAQ.club.forEach(([x, z]) => { ccx += x; ccz += z; });
    ccx /= MAQ.club.length; ccz /= MAQ.club.length;
    const dentroClub = (x, z) => {
      let d = false;
      for (let i = 0, j = MAQ.club.length - 1; i < MAQ.club.length; j = i++) {
        const [xi, zi] = MAQ.club[i], [xj, zj] = MAQ.club[j];
        if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) d = !d;
      }
      return d;
    };
    const rc = rnd(33), punti = [];
    for (let t = 0; t < 4000 && punti.length < 11; t++) {
      const x = ccx + (rc() - 0.5) * 220, z = ccz + (rc() - 0.5) * 140;
      const ok = [[0, 0], [14, 0], [-14, 0], [0, 12], [0, -12]].every(([dx, dz]) => dentroClub(x + dx, z + dz));
      if (ok && punti.every((p) => Math.hypot(p.x - x, p.z - z) > 30)) punti.push({ x, z });
    }
    const volumi = new THREE.Group();
    const matBianco = new THREE.MeshStandardMaterial({ color: '#efe9de', roughness: 0.85 });
    const matPiscina = new THREE.MeshStandardMaterial({ color: '#2f9c9a', roughness: 0.15, metalness: 0.1 });
    const palapas = [{ x: ccx, z: ccz, y: 1.0, tipo: 0, rot: 0.3, scala: 2.4 }];
    punti.forEach((p, k) => {
      const rot = 0.35 + (rc() - 0.5) * 0.3;
      if (k % 3 === 2) palapas.push({ x: p.x, z: p.z, y: 1.0, tipo: 0, rot: rc() * 6, scala: 1.5 + rc() * 0.5 });
      else if (k === 3) {
        const v = new THREE.Mesh(new THREE.BoxGeometry(24, 0.3, 11), matPiscina);
        v.position.set(p.x, 1.1, p.z); v.rotation.y = rot; volumi.add(v);
      } else {
        const w = 12 + rc() * 10, d = 7 + rc() * 5, h = 3.4 + rc() * 1.2;
        const v = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matBianco);
        v.position.set(p.x, 1.05 + h / 2, p.z); v.rotation.y = rot;
        v.castShadow = v.receiveShadow = true; volumi.add(v);
      }
    });
    L.add(volumi);
    const palapa = creaCabanas(palapas, rumorePaglia);
    L.add(palapa);
    const gazebo = creaCabanas(MAQ.gazebo.map(([x, z, rr]) => ({ x, z, y: -2.6 * (rr / 4), tipo: 1, rot: r() * 6, scala: rr / 4.2 })), rumorePaglia);
    L.add(gazebo);

    // ── palme
    for (const im of creaPalme(MAQ.palme.map(([x, z, h, rot]) => [x, z, h, rot, 0.6]), conRumore(uRumore, 0.8, 0.3))) L.add(im);

    // ── selva: chiome a grappolo, colori dal satellite (con un po' di varietà)
    const verdi = ['#4f6a35', '#5d7840', '#46602f', '#6b8247', '#55703a'].map((h) => new THREE.Color(h));
    const alberi = [
      ...MAQ.alberi.filter((a) => a[2] < 4).map(([x, z, rr]) => [x, z, rr * 1.35, 0]),
      ...MAQ.alberi_foto.map(([x, z, rr, g]) => [x, z, rr, 1]),
    ];
    const nord = this.locale.rotation.y;
    const chiome = new THREE.InstancedMesh(geometriaChioma(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), alberi.length);
    conRumore(uRumore, 0.9, 0.55)(chiome.material);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Color(), su = new THREE.Vector3(0, 1, 0);
    // la selva intorno al sito sfuma nel satellite: verso il bordo gli alberi si diradano, si abbassano e prendono
    // il colore del satellite (niente "torta" verde con i bordi dritti)
    let gx0 = Infinity, gx1 = -Infinity, gz0 = Infinity, gz1 = -Infinity;
    for (const [x, z] of MAQ.alberi_foto) { gx0 = Math.min(gx0, x); gx1 = Math.max(gx1, x); gz0 = Math.min(gz0, z); gz1 = Math.max(gz1, z); }
    const ondulato = (x, z) => Math.sin(x * 0.013 + 1.7) * Math.cos(z * 0.017 - 0.4) * 45 + Math.sin(x * 0.041 + z * 0.029) * 20;
    const pesoBordo = (x, z) => THREE.MathUtils.smoothstep(Math.min(x - gx0, gx1 - x, z - gz0, gz1 - z) + ondulato(x, z), 10, 260);
    this.pesoGiungla = pesoBordo;
    let n = 0;
    alberi.forEach(([x, z, rr, giungla], i) => {
      const fb = giungla ? pesoBordo(x, z) : 1;
      if (giungla && r() > fb * 1.15) { m4.makeScale(0, 0, 0); chiome.setMatrixAt(i, m4); return; }
      n++;
      let px = x, pz = z;
      if (giungla) { // coordinate del gruppo (non ruotate) → sistema della pianta
        px = x * Math.cos(nord) - z * Math.sin(nord);
        pz = x * Math.sin(nord) + z * Math.cos(nord);
      }
      const alto = (giungla ? 0.9 + r() * 0.5 : 0.8 + r() * 0.3) * (0.3 + 0.7 * fb);
      q.setFromAxisAngle(su, r() * 6.28);
      s.set(rr * (0.75 + 0.25 * fb), rr * alto, rr * (0.75 + 0.25 * fb));
      m4.compose(v.set(px, giungla ? (3 + r() * 2) * fb : 1.5, pz), q, s);
      chiome.setMatrixAt(i, m4);
      c.copy(verdi[Math.floor(r() * verdi.length)]);
      const sat = coloreSat?.(px, pz);
      if (sat) c.lerp(sat, giungla ? 0.9 - 0.45 * fb : 0.4);
      c.multiplyScalar(0.9 + r() * 0.2);
      chiome.setColorAt(i, c);
    });
    chiome.castShadow = chiome.receiveShadow = true;
    L.add(chiome);
    this.chiome = chiome;

    // ── lotti: riempimento e bordo luminosi (colore per stato), sopra a tutto
    this._costruisciLotti();
  }

  _costruisciLotti() {
    const riemp = [], bordi = [];
    const colRiemp = [], colBordo = [], idR = [], idB = [];
    this.lotti.forEach((l, k) => {
      const [cx, cz] = l.centro;
      const est = l.poligono.map(([x, z]) => new THREE.Vector2(x, -z));
      const s = new THREE.Shape(est);
      const gR = new THREE.ShapeGeometry(s);
      riemp.push(gR);
      // bordo: anello tra il poligono e la sua copia ristretta di ~0,9 m
      const dim = Math.sqrt(Math.abs(THREE.ShapeUtils.area(est)));
      const kk = Math.max(0.6, 1 - 1.8 / dim);
      const dentro = est.map((p) => new THREE.Vector2(cx + (p.x - cx) * kk, -cz + (p.y + cz) * kk));
      const sb = new THREE.Shape(est);
      sb.holes.push(new THREE.Path(dentro.slice().reverse()));
      const gB = new THREE.ShapeGeometry(sb);
      bordi.push(gB);
      idR.push(...Array(gR.attributes.position.count).fill(k));
      idB.push(...Array(gB.attributes.position.count).fill(k));
    });
    const unisci = (lista, ids) => {
      const pos = [], idx = [];
      let base = 0;
      for (const g of lista) {
        const p = g.attributes.position.array;
        for (let i = 0; i < p.length; i += 3) pos.push(p[i], p[i + 1], 0);
        const ii = g.index ? g.index.array : [...Array(p.length / 3).keys()];
        for (const j of ii) idx.push(j + base);
        base += p.length / 3;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('lotto', new THREE.Float32BufferAttribute(ids, 1));
      g.setIndex(idx);
      g.rotateX(-Math.PI / 2);
      return g;
    };
    // colori per lotto in una piccola texture (cambiano con le transizioni senza ricostruire la geometria)
    const n = this.lotti.length;
    this.datiColori = new Float32Array(n * 4);
    this.texColori = new THREE.DataTexture(this.datiColori, n, 1, THREE.RGBAFormat, THREE.FloatType);
    this.texColori.minFilter = this.texColori.magFilter = THREE.NearestFilter;
    this.texColori.needsUpdate = true;
    this.uniformiLotti = { uColori: { value: this.texColori }, uN: { value: n }, uOpacita: { value: 0 }, uOnda: { value: 0 }, uTempo: { value: 0 } };
    const mat = (alfa) => new THREE.ShaderMaterial({
      uniforms: { ...this.uniformiLotti, uAlfa: { value: alfa } }, transparent: true, depthWrite: false, depthTest: true, toneMapped: false,
      vertexShader: /* glsl */ `attribute float lotto; uniform sampler2D uColori; uniform float uN; varying vec4 vC; varying float vX;
        void main() { vC = texture2D(uColori, vec2((lotto + 0.5) / uN, 0.5)); vX = position.x;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform float uOpacita, uAlfa, uOnda; varying vec4 vC; varying float vX;
        void main() {
          float onda = smoothstep(-0.15, 0.0, uOnda * 1.3 - (vX + 420.0) / 840.0);
          float a = min(uOpacita * uAlfa * vC.a * onda, 1.0);
          if (a < 0.003) discard;
          // luminosi (si leggono anche sopra il terreno al sole) ma senza perdere la tinta: l'arancio resta arancio
          vec3 c = vC.rgb * 2.6;
          c /= max(1.0, max(c.r, max(c.g, c.b)));
          gl_FragColor = vec4(c * a, a);
        }`,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    this.riempimento = new THREE.Mesh(unisci(riemp, idR), mat(0.55));
    this.bordo = new THREE.Mesh(unisci(bordi, idB), mat(0.95));
    for (const m of [this.riempimento, this.bordo]) { m.position.y = 1.0; m.renderOrder = 5; this.locale.add(m); }
    this.riempimento.position.y = 0.95;
    this._coloriAttuali = this.lotti.map(() => new THREE.Color(COLORI_LOTTI.neutro));
    this._scriviColori();
  }

  _scriviColori() {
    this.lotti.forEach((l, k) => {
      const c = this._coloriAttuali[k];
      const ev = this.stato.evidenza;
      const a = ev == null ? 1 : (ev.includes(l.n) ? 1.6 : 0.25);
      this.datiColori.set([c.r, c.g, c.b, a], k * 4);
    });
    this.texColori.needsUpdate = true;
  }

  /** Il progetto che cresce dal terreno (1) o che vi rientra (0). aggiorna: chiamata a ogni passo (ombre, ridisegno). */
  mostra(v, { istantaneo = false, ritardo = 0, aggiorna = null } = {}) {
    const L = this.locale;
    gsap.killTweensOf(L.scale);
    const fine = () => { L.visible = L.scale.y > 0.02; if (aggiorna) aggiorna(); };
    if (istantaneo) { L.scale.y = v ? 1 : 0.001; fine(); return; }
    if (v) L.visible = true;
    gsap.to(L.scale, { y: v ? 1 : 0.001, duration: v ? 2.4 : 1.0, delay: ritardo, ease: v ? 'power3.out' : 'power2.in', onUpdate: fine, onComplete: fine });
  }

  /** Lotto di riferimento → posizione nel mondo. */
  centro(n, h = 0, out = new THREE.Vector3()) {
    const l = this.lotti.find((x) => x.n === n);
    out.set(l.centro[0], h, l.centro[1]);
    this.locale.updateMatrixWorld(true);
    return out.applyMatrix4(this.locale.matrixWorld);
  }

  /** Lotti visibili (0/1), colori per stato (0/1), lotti evidenziati. */
  imposta({ lotti = 0, colori = 0, evidenzia = null }, istantaneo) {
    const d = istantaneo ? 0 : 1;
    gsap.to(this.uniformiLotti.uOpacita, { value: lotti, duration: 0.9 * d, ease: EASE, overwrite: 'auto' });
    if (lotti && this.stato.lotti !== lotti) {
      this.uniformiLotti.uOnda.value = istantaneo ? 1 : 0;
      gsap.to(this.uniformiLotti.uOnda, { value: 1, duration: 1.6 * d, delay: 0.3 * d, ease: 'power2.out', overwrite: 'auto' });
    }
    this.stato.lotti = lotti;
    this.stato.evidenza = evidenzia;
    this.lotti.forEach((l, k) => {
      const e = evidenzia && evidenzia.includes(l.n);
      const hex = e ? COLORI_LOTTI.evidenza : !colori ? COLORI_LOTTI.neutro : (COLORI_LOTTI[l.dati.stato] || COLORI_LOTTI.venduto);
      const c = new THREE.Color(hex);
      const cur = this._coloriAttuali[k];
      gsap.killTweensOf(cur);
      if (istantaneo) cur.copy(c);
      else gsap.to(cur, { r: c.r, g: c.g, b: c.b, duration: 0.8, delay: (l.centro[0] + 420) / 840 * 0.9, ease: EASE, onUpdate: () => this._scriviColori() });
    });
    this._scriviColori();
  }
}
