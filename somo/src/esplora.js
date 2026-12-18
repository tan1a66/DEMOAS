// Modalità esplorazione (tasto E nei capitoli della pianta): giri, avvicini e sposti il modello
// con il mouse, clicchi un lotto per vederne i dati. → o Esc riportano la camera al viaggio.
import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EASE, LARGHEZZA, ALTEZZA } from './mondo.js';
import { UNITA_PER_METRO } from './geo.js';
import { COLORI_STATO } from './sito.js';

const euro = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const mq = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export class Esplora {
  constructor(mondo, palco, scheda, etichette, scala) {
    this.mondo = mondo;
    this.palco = palco;
    this.scheda = scheda;
    this.etichette = etichette;
    this.scala = scala;
    this.attiva = false;
    this.raggio = new THREE.Raycaster();
    palco.addEventListener('pointerdown', (e) => { this.giu = [e.clientX, e.clientY]; });
    palco.addEventListener('pointerup', (e) => this._clic(e));
  }

  entra() {
    if (this.attiva) return;
    const m = this.mondo, cam = m.camera;
    this.attiva = true;
    const centro = m.sito.mondo(0, 0, 0);
    this.proxy = new THREE.PerspectiveCamera();
    this.proxy.position.copy(cam.position);
    this.proxy.up.set(0, 1, 0);
    this.centro = centro;
    const c = new OrbitControls(this.proxy, this.palco);
    c.target.copy(this._bersaglio(cam));
    c.enableDamping = true;
    c.dampingFactor = 0.08;
    c.rotateSpeed = 0.45;
    c.zoomSpeed = 0.6;
    c.panSpeed = 0.6;
    c.screenSpacePanning = false;
    const d = cam.position.distanceTo(centro);
    c.minDistance = d * 0.18;
    c.maxDistance = d * 1.5;
    c.maxPolarAngle = THREE.MathUtils.degToRad(78);
    c.update();
    this.limite = 700 * UNITA_PER_METRO; // il bersaglio resta entro 700 m dal centro del sito
    c.addEventListener('change', () => {
      const off = c.target.clone().sub(centro);
      off.y = 0;
      if (off.length() > this.limite) c.target.copy(centro).add(off.setLength(this.limite));
      m.sporco = true;
    });
    this.controlli = c;
    m.libero = { posizione: this.proxy.position, bersaglio: c.target, alto: this.proxy.up };
    gsap.ticker.add(this._aggiorna);
    this.palco.classList.add('esplora');
  }

  _aggiorna = () => { if (this.controlli) this.controlli.update(); };

  esci(istantaneo = false) {
    if (!this.attiva) return;
    this.attiva = false;
    this._nascondiScheda();
    this.palco.classList.remove('esplora');
    gsap.ticker.remove(this._aggiorna);
    this.controlli.dispose();
    this.controlli = null;
    const m = this.mondo;
    if (istantaneo) { m.libero = null; m.sporco = true; return; }
    // Torna alla posa del capitolo con la stessa curva del resto del viaggio.
    const libero = m.libero;
    m.libero = null;
    m._applicaCamera();
    const arrivo = { p: m.camera.position.clone(), u: m.camera.up.clone(), b: this._bersaglio(m.camera) };
    const da = { p: libero.posizione.clone(), u: libero.alto.clone(), b: libero.bersaglio.clone() };
    m.libero = { posizione: da.p.clone(), alto: da.u.clone(), bersaglio: da.b.clone() };
    const f = { v: 0 };
    gsap.to(f, {
      v: 1, duration: 1.6, ease: EASE,
      onUpdate: () => {
        m.libero.posizione.lerpVectors(da.p, arrivo.p, f.v);
        m.libero.alto.lerpVectors(da.u, arrivo.u, f.v).normalize();
        m.libero.bersaglio.lerpVectors(da.b, arrivo.b, f.v);
        m.sporco = true;
      },
      onComplete: () => { m.libero = null; m.sporco = true; },
    });
  }

  _bersaglio(cam) {
    // Il punto guardato dalla posa: intersezione dell'asse della camera con il piano del sito.
    const dir = new THREE.Vector3();
    cam.getWorldDirection(dir);
    const piano = new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.centro.y);
    const out = new THREE.Vector3();
    return this.raggioPiano(cam.position, dir, piano, out) || this.centro.clone();
  }

  raggioPiano(o, d, piano, out) {
    return new THREE.Ray(o, d).intersectPlane(piano, out);
  }

  _clic(e) {
    if (!this.attiva || !this.giu) return;
    if (Math.hypot(e.clientX - this.giu[0], e.clientY - this.giu[1]) > 5) return; // era un trascinamento
    const r = this.palco.getBoundingClientRect(), s = this.scala();
    const x = (e.clientX - r.left) / s, y = (e.clientY - r.top) / s;
    const ndc = new THREE.Vector2((x / LARGHEZZA) * 2 - 1, -(y / ALTEZZA) * 2 + 1);
    this.raggio.setFromCamera(ndc, this.mondo.camera);
    const colpi = this.raggio.intersectObjects(this.mondo.sito.lotti.filter((l) => l.visible), false);
    if (!colpi.length) { this._nascondiScheda(); return; }
    this._mostraScheda(colpi[0].object.userData.lotto, x, y);
  }

  _mostraScheda(l, x, y) {
    const E = this.etichette;
    const stato = l.stato;
    this.scheda.innerHTML = `
      <p class="sopra">${E.lotto}</p>
      <p class="numero">${l.n}</p>
      <p><span>${mq.format(l.m2)} ${E.metriQuadri}</span></p>
      <p><span>${euro.format(l.prezzo)} €</span></p>
      <p class="stato"><i style="background:${COLORI_STATO[stato]}"></i>${E[stato] || stato}</p>`;
    const sx = Math.min(x + 32, LARGHEZZA - 420), sy = Math.max(48, Math.min(y - 120, ALTEZZA - 400));
    gsap.killTweensOf(this.scheda);
    gsap.set(this.scheda, { x: sx, y: sy + 12, autoAlpha: 0 });
    gsap.to(this.scheda, { y: sy, autoAlpha: 1, duration: 0.6, ease: EASE });
  }

  _nascondiScheda() {
    gsap.to(this.scheda, { autoAlpha: 0, duration: 0.3, ease: EASE });
  }
}
