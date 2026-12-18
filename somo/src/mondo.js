// La scena 3D unica: Terra (globo ↔ mappa), arco del volo, sito di SOMO, marcatori.
import * as THREE from 'three';
import gsap from 'gsap';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { punto, curvatura, arcoGeodetico, distanzaKm, impostaCentro, R, UNITA_PER_METRO } from './geo.js';
import { Mappa, PALETTE } from './mappa.js';
import { Maquette } from './maquette.js';
import { Render3D } from './render3d.js';
import { POSE, LUOGHI, LUCI_SARDEGNA, PUNTI_SITO, ARCHI, POSIZIONE_SOMO, FASCE_KM } from './regia.js';

export const LARGHEZZA = 1920, ALTEZZA = 1080;
const FOV = 30;
export const EASE = 'power3.inOut';

const lerp = (a, b, f) => a + (b - a) * f;
const smooth = (a, b, x) => { const f = Math.min(1, Math.max(0, (x - a) / (b - a))); return f * f * (3 - 2 * f); };
const angolo = (a, b) => ((((b - a) % 360) + 540) % 360) - 180;

export class Mondo {
  constructor(canvas, livelloEtichette) {
    impostaCentro(POSIZIONE_SOMO.lon, POSIZIONE_SOMO.lat);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(PALETTE.inchiostro);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.autoClear = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, LARGHEZZA / ALTEZZA, 0.01, 1000);
    this.mappa = new Mappa(this.renderer);
    this.sito = new Maquette();
    this.render3d = new Render3D();
    this.scene.add(this.mappa.gruppo, this.sito.gruppo);
    this.etichette = livelloEtichette;
    this.posa = { lon: 0, lat: 0, logd: Math.log(10), incl: 0, dir: 0, t: 0, sx: 0, sy: 0 };
    this.scena = { notte: 0, arco: 0, ritorno: 0, fascia: 0, fasciaD0: 0, fasciaD1: 0.35 };
    this.sporco = true;
    this.libero = null; // camera libera (modalità esplorazione)
  }

  async carica(caricaTexture, caricaImmagine) {
    await this.mappa.carica(caricaTexture);
    await this.sito.carica(caricaImmagine, POSIZIONE_SOMO);
    this.sito.luci(this.scene);
    this._archi();
    this._marcatori();
  }

  dimensiona(pixelRatio) {
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(LARGHEZZA, ALTEZZA, false);
    for (const a of Object.values(this.archi)) a.linea.material.resolution.set(LARGHEZZA, ALTEZZA);
    this.sporco = true;
  }

  // ───────────────────────────── camera

  /** Porta la camera su una posa (nome o oggetto). Restituisce il tween. */
  vai(nome, { istantaneo = false, durata } = {}) {
    const p = typeof nome === 'string' ? POSE[nome] : nome;
    const da = { ...this.posa };
    const a = { lon: p.lon, lat: p.lat, logd: Math.log(p.dist), incl: p.incl, dir: p.dir, t: p.t, sx: p.sx || 0, sy: p.sy || 0 };
    gsap.killTweensOf(this.posa);
    if (istantaneo) { Object.assign(this.posa, a); this.sporco = true; return null; }
    // Se i due punti sono lontani, la camera sale abbastanza da vederli entrambi durante il passaggio.
    const km = distanzaKm(da, a);
    const serve = Math.log(Math.max(1e-3, (km / 6371) * R * 1.1));
    const salto = Math.max(0, serve - Math.max(da.logd, a.logd));
    const dl = angolo(da.lon, a.lon), dd = angolo(da.dir, a.dir);
    const dur = durata ?? Math.min(2.2, Math.max(1.6, 1.6 + Math.abs(a.logd - da.logd) * 0.08 + km / 40000));
    const appiattisce = a.t > da.t;
    const u = { v: 0 };
    return gsap.to(u, {
      v: 1, duration: dur, ease: EASE,
      onUpdate: () => {
        const f = u.v;
        this.posa.lon = da.lon + dl * f;
        this.posa.lat = lerp(da.lat, a.lat, f);
        this.posa.logd = lerp(da.logd, a.logd, f) + salto * Math.sin(Math.PI * f);
        this.posa.incl = lerp(da.incl, a.incl, f);
        this.posa.dir = da.dir + dd * f;
        // Il globo si appiattisce nella seconda metà della discesa e si curva nella prima metà della salita.
        const ft = appiattisce ? smooth(0.3, 1, f) : smooth(0, 0.7, f);
        this.posa.t = lerp(da.t, a.t, ft);
        this.posa.sx = lerp(da.sx, a.sx, f);
        this.posa.sy = lerp(da.sy, a.sy, f);
        this.sporco = true;
      },
    });
  }

  _applicaCamera() {
    const p = this.posa;
    const dist = Math.exp(p.logd);
    const q = punto(p.lon, p.lat, p.t);
    const T = new THREE.Vector3(...q.p), U = new THREE.Vector3(...q.alto);
    const N = new THREE.Vector3(...q.nord), E = new THREE.Vector3(...q.est);
    const h = THREE.MathUtils.degToRad(p.dir), i = THREE.MathUtils.degToRad(p.incl);
    const F = N.clone().multiplyScalar(Math.cos(h)).addScaledVector(E, Math.sin(h));
    const cam = this.camera;
    if (this.libero) {
      cam.position.copy(this.libero.posizione);
      cam.up.copy(this.libero.alto);
      cam.lookAt(this.libero.bersaglio);
    } else {
      cam.position.copy(T).addScaledVector(U, dist * Math.cos(i)).addScaledVector(F, -dist * Math.sin(i));
      cam.up.copy(F).multiplyScalar(Math.cos(i)).addScaledVector(U, Math.sin(i));
      cam.lookAt(T);
    }
    const dCam = this.libero ? cam.position.distanceTo(this.libero.bersaglio) : dist;
    cam.near = dCam * 0.02;
    cam.far = dCam * 30 + (1 - p.t) * 2.6 * R;
    cam.setViewOffset(LARGHEZZA, ALTEZZA, -p.sx * LARGHEZZA, p.sy * ALTEZZA, LARGHEZZA, ALTEZZA);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    // Luce morbida da sinistra in alto, legata alla camera (una lampada da studio sul plastico).
    // All'alba (capitolo 0) arriva bassa da destra: le ombre delle montagne si allungano e poi si accorciano.
    const alba = THREE.MathUtils.clamp(this.scena.notte * 2, 0, 1);
    const luce = new THREE.Vector3(lerp(-0.35, 0.95, alba), lerp(0.55, 0.12, alba), lerp(0.75, 0.32, alba))
      .normalize().applyQuaternion(cam.quaternion).normalize();
    // Il rilievo vero è esagerato quando si guarda da lontano, quasi reale da vicino.
    const u = THREE.MathUtils.clamp(Math.log(Math.max(dCam, 1)) / Math.log(200), 0, 1);
    const esagerazione = 2 * Math.pow(17.5, u);
    // Da vicino (sul sito) la luce non segue più la camera: un sole fisso da ovest-sud-ovest,
    // così le ombre della maquette e quelle del terreno vanno nella stessa direzione.
    const vicino = smooth(3, 0.4, dCam) * smooth(0.98, 1, p.t);
    if (vicino > 0) {
      const az = THREE.MathUtils.degToRad(this.scena.sole ?? 245), el = THREE.MathUtils.degToRad(36);
      const sole = new THREE.Vector3().addScaledVector(E, Math.sin(az) * Math.cos(el)).addScaledVector(N, Math.cos(az) * Math.cos(el))
        .addScaledVector(U, Math.sin(el)).normalize();
      luce.lerp(sole, vicino).normalize();
    }
    this.sito.impostaSole(luce);
    const scalaNebbia = lerp(60, 4, Math.sqrt(p.t));
    this.mappa.aggiorna({ k: curvatura(p.t), luce, esagerazione, nebbia: [dCam * scalaNebbia, dCam * scalaNebbia * 3.5], ombra: smooth(40, 160, dCam), bosco: smooth(0.6, 0.3, dCam) });
    this.sito.aggiornaPosizione(p.t);
    this.distanza = dist;
  }

  // ───────────────────────────── arco del volo

  _archi() {
    this.archi = {};
    for (const [nome, { da, a }] of Object.entries(ARCHI)) {
      const pts = arcoGeodetico(da, a, 160);
      const ang = distanzaKm(da, a) / 6371;
      const mat = new LineMaterial({ color: PALETTE.sabbia, linewidth: 3, transparent: true, opacity: 0.95, depthTest: true });
      const geo = new LineGeometry();
      geo.setPositions(new Array(6).fill(0));
      const linea = new Line2(geo, mat);
      linea.frustumCulled = false;
      linea.renderOrder = 20;
      this.scene.add(linea);
      this.archi[nome] = { pts, altezza: ang * R * 0.09, linea, ultimo: '' };
    }
  }

  _aggiornaArco(nome, progresso) {
    const a = this.archi[nome];
    const t = this.posa.t;
    const n = Math.round(progresso * (a.pts.length - 1));
    const chiave = `${n}|${t.toFixed(4)}`;
    a.linea.visible = n >= 1 && t < 0.6;
    if (!a.linea.visible || chiave === a.ultimo) return;
    a.ultimo = chiave;
    const pos = [];
    for (let i = 0; i <= n; i++) {
      const f = i / (a.pts.length - 1);
      const [lon, lat] = a.pts[i];
      pos.push(...punto(lon, lat, t, a.altezza * Math.sin(Math.PI * f)).p);
    }
    a.linea.geometry.dispose();
    a.linea.geometry = new LineGeometry();
    a.linea.geometry.setPositions(pos);
  }

  /** Posizione 3D di un punto dell'arco (per le tappe del capitolo 10). */
  _puntoArco(nome, f) {
    const a = this.archi[nome];
    const i = Math.round(f * (a.pts.length - 1));
    const [lon, lat] = a.pts[i];
    return new THREE.Vector3(...punto(lon, lat, this.posa.t, a.altezza * Math.sin(Math.PI * f)).p);
  }

  // ───────────────────────────── marcatori (HTML sopra il canvas)

  _marcatori() {
    this.marcatori = [];
    const crea = (classe, testo) => {
      const el = document.createElement('div');
      el.className = `marcatore ${classe}`;
      el.innerHTML = `<i></i>${testo ? `<span>${testo}</span>` : ''}`;
      el.style.opacity = 0;
      this.etichette.appendChild(el);
      return el;
    };
    for (const [id, l] of Object.entries(LUOGHI)) {
      this.marcatori.push({ id, tipo: 'luogo', el: crea(`luogo${l.accento ? ' accento' : ''}${l.piccolo ? ' piccolo' : ''}`, l.testo), lon: l.lon, lat: l.lat, vis: 0 });
    }
    LUCI_SARDEGNA.forEach((l, i) => {
      this.marcatori.push({ id: `luce${i}`, tipo: 'luce', el: crea(`luce${l.forte ? ' forte' : ''}`, ''), lon: l.lon, lat: l.lat, vis: 0 });
    });
    for (const [id, p] of Object.entries(PUNTI_SITO)) {
      this.marcatori.push({ id: `sito-${id}`, tipo: 'sito', el: crea('luogo accento sito', p.testo), ...p, vis: 0 });
    }
    this.tappe = [];
    for (let i = 0; i < 7; i++) {
      const m = { id: `tappa${i}`, tipo: 'tappa', el: crea('tappa', ''), f: (i + 1) / 8, vis: 0 };
      this.marcatori.push(m);
      this.tappe.push(m);
    }
  }

  impostaTappe(etichette) {
    this.tappe.forEach((m, i) => { m.el.querySelector('i').textContent = etichette[i] ?? ''; });
  }

  _proietta() {
    const v = new THREE.Vector3(), cam = this.camera, verso = new THREE.Vector3();
    for (const m of this.marcatori) {
      const o = Number(m.el.style.opacity);
      if (m.vis < 0.001 && o < 0.001) { if (m.el.style.visibility !== 'hidden') m.el.style.visibility = 'hidden'; continue; }
      let normale = null;
      if (m.tipo === 'tappa') {
        v.copy(this._puntoArco('ritorno', m.f));
      } else if (m.tipo === 'sito' && m.x !== undefined) {
        this.sito.mondo(m.x, m.z, 6, v);
      } else {
        const q = punto(m.lon, m.lat, this.posa.t);
        v.set(...q.p);
        normale = new THREE.Vector3(...q.alto);
      }
      let visibile = true;
      if (normale) visibile = normale.dot(verso.copy(cam.position).sub(v)) > 0;
      v.project(cam);
      if (v.z > 1) visibile = false;
      const x = (v.x * 0.5 + 0.5) * LARGHEZZA, y = (-v.y * 0.5 + 0.5) * ALTEZZA;
      m.el.style.visibility = visibile ? 'visible' : 'hidden';
      m.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  }

  /** Accende/spegne i marcatori secondo lo stato della scena. */
  impostaMarcatori(stato, istantaneo) {
    const d = istantaneo ? 0 : 0.6;
    for (const m of this.marcatori) {
      let vis = 0;
      if (m.tipo === 'luogo') vis = stato.luoghi.includes(m.id) ? 1 : 0;
      else if (m.tipo === 'luce') vis = stato.notte > 0.2 ? 1 : 0;
      else if (m.tipo === 'sito') vis = stato.punto === m.id.slice(5) ? 1 : 0;
      else if (m.tipo === 'tappa') vis = this.tappe.indexOf(m) <= stato.tappe ? 1 : 0;
      if (vis === m.vis) continue;
      m.vis = vis;
      if (vis) m.el.style.visibility = 'visible';
      gsap.to(m.el, { opacity: vis, y: 0, duration: d, ease: EASE, overwrite: 'auto', onUpdate: () => { this.sporco = true; } });
    }
  }

  // ───────────────────────────── stato della scena

  imposta(stato, { istantaneo = false, durata = 1.2 } = {}) {
    const d = istantaneo ? 0 : durata;
    const s = this.scena;
    const fasciaOn = stato.fascia >= 0 ? 1 : 0;
    const [d0, d1] = stato.fascia >= 0 ? FASCE_KM[stato.fascia] : [s.fasciaD0, s.fasciaD1];
    gsap.to(s, {
      notte: stato.notte, arco: stato.arco, ritorno: stato.ritorno,
      fascia: fasciaOn, fasciaD0: d0, fasciaD1: d1,
      duration: d, ease: EASE, overwrite: 'auto',
      onUpdate: () => { this.sporco = true; },
    });
    this.sito.imposta({ pianta: stato.pianta, lotti: stato.lotti, evidenzia: stato.evidenziaLotti, colori: stato.colori ?? 1 }, istantaneo ? 0 : 1.2, istantaneo);
    this.impostaMarcatori(stato, istantaneo);
    this.sporco = true;
  }

  disegna() {
    const s = this.scena;
    this.mappa.uniformi.uNotte.value = s.notte;
    this.mappa.uniformi.uFascia.value.set(s.fasciaD0, s.fasciaD1, s.fascia * 0.85);
    this._applicaCamera();
    this._aggiornaArco('andata', s.arco);
    this._aggiornaArco('ritorno', s.ritorno);
    this._proietta();
    this.renderer.clear();
    // Sotto un render a tutto schermo la scena non si vede: non serve disegnarla.
    if (!this.render3d.coprente()) this.renderer.render(this.scene, this.camera);
    this.render3d.disegna(this.renderer);
    this.sporco = false;
  }
}
