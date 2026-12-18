// Il sito di SOMO in 3D: la pianta di base stesa sulla mappa e i 200 lotti colorati per stato.
// Coordinate locali in metri: x = est, z = sud, origine al centro dei lotti (vedi data/lotti-forme.json).
import * as THREE from 'three';
import gsap from 'gsap';
import FORME from '../data/lotti-forme.json';
import LOTTI from '../data/lotti.json';
import { punto, UNITA_PER_METRO } from './geo.js';
import { PALETTE } from './mappa.js';

export const COLORI_STATO = {
  disponibile: PALETTE.accento,
  riservato: '#8C8476',
  venduto: '#3B4650',
};

const ALTEZZA_LOTTO = 5;     // metri (esagerata per leggere il volume da lontano)
const RIDUZIONE = 0.92;      // i lotti sono leggermente ristretti per vedere le divisioni

export function conteggi() {
  const c = { disponibili: 0, riservati: 0, venduti: 0, totale: LOTTI.lotti.length };
  for (const l of LOTTI.lotti) {
    if (l.stato === 'disponibile') c.disponibili++;
    else if (l.stato === 'riservato') c.riservati++;
    else c.venduti++;
  }
  return c;
}

// Data della disponibilità, scritta nella lingua della presentazione (es. «17 novembre 2026»).
export function dataDisponibilita(lingua = 'it') {
  const [a, m, g] = LOTTI.aggiornamento.split('-').map(Number);
  return new Intl.DateTimeFormat(lingua, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(a, m - 1, g));
}

export class Sito {
  constructor() {
    this.gruppo = new THREE.Group();
    this.locale = new THREE.Group();       // ruotato verso il nord della pianta
    this.gruppo.add(this.locale);
    this.gruppo.visible = false;
    this.lotti = [];                        // { mesh, dati }
    this.stato = { pianta: 0, lotti: 0 };
  }

  async carica(caricaImmagine, posizione) {
    this.posizione = posizione;             // { lon, lat, nordGradi }
    this.locale.rotation.y = THREE.MathUtils.degToRad(FORME.nord_gradi_dalla_verticale);

    // Foglio della pianta: l'SVG di base disegnato su una canvas.
    const [x0, z0, x1, z1] = FORME.pianta_base_svg.riquadro;
    const margine = 40;
    const w = x1 - x0 + margine * 2, h = z1 - z0 + margine * 2;
    const img = await caricaImmagine(FORME.pianta_base_svg.file);
    const scala = 4096 / w;
    const cv = document.createElement('canvas');
    cv.width = 4096; cv.height = Math.round(h * scala);
    const g = cv.getContext('2d');
    g.fillStyle = '#F3ECDD';
    g.fillRect(0, 0, cv.width, cv.height);
    g.strokeStyle = '#A9875C';
    g.lineWidth = 10;
    g.strokeRect(5, 5, cv.width - 10, cv.height - 10);
    g.save();
    g.scale(scala, scala);
    g.translate(margine - x0, margine - z0);
    g.beginPath();
    FORME.perimetro.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
    g.closePath();
    g.fillStyle = '#E2D5BC';
    g.fill();
    g.drawImage(img, x0, z0, x1 - x0, z1 - z0);
    g.restore();
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    this.foglioMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false });
    const foglio = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.foglioMat);
    foglio.rotation.x = -Math.PI / 2;
    foglio.position.set((x0 + x1) / 2, 0.5, (z0 + z1) / 2);
    foglio.renderOrder = 10;
    this.foglio = foglio;
    this.locale.add(foglio);

    // Lotti estrusi.
    const materiali = {};
    for (const [stato, colore] of Object.entries(COLORI_STATO)) {
      materiali[stato] = new THREE.MeshLambertMaterial({ color: colore });
    }
    this.materialeEvidenza = new THREE.MeshLambertMaterial({ color: '#F6C28B' });
    this.materiali = materiali;
    const perNumero = new Map(LOTTI.lotti.map((l) => [l.n, l]));
    for (const [n, poli] of Object.entries(FORME.lotti)) {
      const dati = perNumero.get(Number(n));
      if (!dati) continue;
      let cx = 0, cz = 0;
      poli.forEach(([x, z]) => { cx += x; cz += z; });
      cx /= poli.length; cz /= poli.length;
      const forma = new THREE.Shape(poli.map(([x, z]) => new THREE.Vector2((x - cx) * RIDUZIONE, -(z - cz) * RIDUZIONE)));
      const geo = new THREE.ExtrudeGeometry(forma, { depth: ALTEZZA_LOTTO, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, materiali[dati.stato] || materiali.venduto);
      mesh.position.set(cx, 0.6, cz);
      mesh.scale.y = 0.001;
      mesh.visible = false;
      mesh.userData = { lotto: dati, centro: [cx, cz] };
      this.locale.add(mesh);
      this.lotti.push(mesh);
    }
    // Ordine di salita: da ovest a est, così si legge come un'onda che attraversa la pianta.
    this.lotti.sort((a, b) => a.userData.centro[0] - b.userData.centro[0]);

    const luceSole = new THREE.DirectionalLight('#ffffff', 1.6);
    luceSole.position.set(-0.6, 1, 0.45);
    const luceCielo = new THREE.HemisphereLight('#ffffff', '#b8a98c', 1.5);
    this.gruppo.add(luceSole, luceSole.target, luceCielo);
  }

  /** Posiziona il sito sulla superficie (dipende dall'appiattimento t). */
  aggiornaPosizione(t) {
    const { lon, lat } = this.posizione;
    const q = punto(lon, lat, t);
    const m = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(...q.est), new THREE.Vector3(...q.alto), new THREE.Vector3(-q.nord[0], -q.nord[1], -q.nord[2]),
    );
    this.gruppo.position.set(...q.p);
    this.gruppo.quaternion.setFromRotationMatrix(m);
    this.gruppo.scale.setScalar(UNITA_PER_METRO);
    this.gruppo.visible = t > 0.97 && (this.stato.pianta > 0.001 || this.stato.lotti > 0.001);
  }

  /** Punto della pianta (metri locali) → posizione nel mondo. */
  mondo(x, z, h = 0, out = new THREE.Vector3()) {
    out.set(x, h, z);
    this.locale.updateMatrixWorld(true);
    return out.applyMatrix4(this.locale.matrixWorld);
  }

  imposta({ pianta, lotti, evidenzia }, durata, istantaneo) {
    const dur = istantaneo ? 0 : durata;
    if (pianta !== this.stato.pianta) {
      gsap.to(this.stato, { pianta, duration: dur, ease: 'power3.inOut', overwrite: 'auto' });
      gsap.to(this.foglioMat, { opacity: pianta, duration: dur, ease: 'power3.inOut', overwrite: 'auto' });
      gsap.fromTo(this.foglio.position, { y: pianta ? 40 : this.foglio.position.y }, { y: 0.5, duration: dur, ease: 'power3.out', overwrite: 'auto' });
    }
    if (lotti !== this.stato.lotti) {
      const sali = lotti > 0;
      this.stato.lotti = lotti;
      const n = this.lotti.length;
      this.lotti.forEach((m, i) => {
        gsap.killTweensOf(m.scale);
        if (sali) m.visible = true;
        gsap.to(m.scale, {
          y: sali ? 1 : 0.001,
          duration: istantaneo ? 0 : 0.6,
          delay: istantaneo ? 0 : (sali ? (i / n) * 0.9 : 0),
          ease: 'power3.out',
          onComplete: () => { if (!sali) m.visible = false; },
        });
      });
    }
    for (const m of this.lotti) {
      const e = evidenzia && evidenzia.includes(m.userData.lotto.n);
      m.material = e ? this.materialeEvidenza : this.materiali[m.userData.lotto.stato] || this.materiali.venduto;
    }
  }
}
