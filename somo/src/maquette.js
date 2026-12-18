// La maquette di SOMO: il terreno dipinto della pianta, i 200 lotti in legno colorati per stato,
// gli alberi come sfere di legno, il club, i gazebo e il beach club sulla costa.
// Coordinate locali in metri: x = est, z = sud, origine al centro dei lotti (vedi data/lotti-forme.json).
// Dati generati da tools/prepara_maquette.py (src/data/maquette.json, public/mappe/sito-base.png).
import * as THREE from 'three';
import gsap from 'gsap';
import FORME from '../data/lotti-forme.json';
import LOTTI from '../data/lotti.json';
import MAQ from './data/maquette.json';
import { punto, UNITA_PER_METRO } from './geo.js';
import { PALETTE } from './mappa.js';

export const COLORI_MAQUETTE = {
  disponibile: PALETTE.accento,
  riservato: '#C4B9A6',
  venduto: '#3B4650',
  evidenza: PALETTE.accento,
  neutro: '#F2EDE3',      // lotti bianchi (cartone da plastico), prima di mostrare la disponibilità
  alberi: ['#6F8B5C', '#7E9A69', '#5F7B51'],   // sfere verdi, come la lichene dei plastici
  edifici: '#F5F0E8',
  tetti: '#C49A6C',
};

const ALTEZZA_LOTTO = 2.6;   // metri: esagerata come in un plastico, per leggere il volume da lontano
const RIDUZIONE = 0.94;      // i lotti sono leggermente ristretti per vedere le divisioni
// Beach club: sulla costa a nord del sito (costa ricavata dai dati di elevazione, vedi tools/prepara_rilievo.py).
export const BEACH_CLUB = { x: 0, z: -2440 };

export class Maquette {
  constructor() {
    this.gruppo = new THREE.Group();
    this.locale = new THREE.Group();       // ruotato verso il nord della pianta
    this.gruppo.add(this.locale);
    this.gruppo.visible = false;
    this.lotti = [];                        // mesh, userData.lotto = dati
    this.stato = { pianta: 0, lotti: 0 };
    this.crescita = { value: 0 };           // 0 → 1: gli alberi e gli edifici "spuntano" da ovest a est
  }

  async carica(caricaImmagine, posizione) {
    this.posizione = posizione;
    this.locale.rotation.y = THREE.MathUtils.degToRad(FORME.nord_gradi_dalla_verticale);
    const opaco = (colore) => new THREE.MeshStandardMaterial({ color: colore, roughness: 0.92, metalness: 0 });

    // Terreno dipinto: strade, cordoli, giardini, laghi.
    const img = await caricaImmagine(MAQ.base.file);
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    const [x0, z0, x1, z1] = MAQ.base.riquadro;
    this.baseMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1, transparent: true, alphaTest: 0.5 });
    const base = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), this.baseMat);
    base.rotation.x = -Math.PI / 2;
    base.position.set((x0 + x1) / 2, 0.15, (z0 + z1) / 2);
    base.receiveShadow = true;
    this.locale.add(base);

    // Ombre degli alberi sul terreno attorno al sito (il terreno della mappa non riceve ombre da solo).
    this.ombraMat = new THREE.ShadowMaterial({ color: '#3d2c18', opacity: 0.38 });
    const ombre = new THREE.Mesh(new THREE.PlaneGeometry(1500, 900), this.ombraMat);
    ombre.rotation.x = -Math.PI / 2;
    ombre.position.y = 0.1;
    ombre.receiveShadow = true;
    this.locale.add(ombre);

    // Lotti in legno, smussati.
    const perNumero = new Map(LOTTI.lotti.map((l) => [l.n, l]));
    for (const [n, poli] of Object.entries(FORME.lotti)) {
      const dati = perNumero.get(Number(n));
      if (!dati) continue;
      let cx = 0, cz = 0;
      poli.forEach(([x, z]) => { cx += x; cz += z; });
      cx /= poli.length; cz /= poli.length;
      const forma = new THREE.Shape(poli.map(([x, z]) => new THREE.Vector2((x - cx) * RIDUZIONE, -(z - cz) * RIDUZIONE)));
      const geo = new THREE.ExtrudeGeometry(forma, { depth: ALTEZZA_LOTTO - 0.8, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.45, bevelSegments: 2 });
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, 0.4, 0);
      const mesh = new THREE.Mesh(geo, opaco(COLORI_MAQUETTE.neutro)); // ogni lotto ha il suo colore (cambia con una transizione)
      mesh.position.set(cx, 0.15, cz);
      mesh.scale.y = 0.001;
      mesh.visible = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = { lotto: dati, centro: [cx, cz] };
      this.locale.add(mesh);
      this.lotti.push(mesh);
    }
    this.lotti.sort((a, b) => a.userData.centro[0] - b.userData.centro[0]);

    // Il villaggio: un bungalow tondo con il tetto di paglia su ogni lotto (tranne quello di riferimento,
    // che resta libero: è il pezzo che si solleva nel passo del prezzo).
    const suLotti = this.lotti.filter((m) => m.userData.lotto.n !== 111);
    const muri = new THREE.InstancedMesh(new THREE.CylinderGeometry(3.3, 3.5, 5, 20), opaco(COLORI_MAQUETTE.edifici), suLotti.length);
    const tetti = new THREE.InstancedMesh(new THREE.ConeGeometry(5.4, 4.8, 20), opaco(COLORI_MAQUETTE.tetti), suLotti.length);
    const m4b = new THREE.Matrix4();
    suLotti.forEach((m, i) => {
      const [x, z] = m.userData.centro;
      muri.setMatrixAt(i, m4b.makeTranslation(x, ALTEZZA_LOTTO + 2.5, z));
      tetti.setMatrixAt(i, m4b.makeTranslation(x, ALTEZZA_LOTTO + 5 + 2.2, z));
    });
    for (const im of [muri, tetti]) { im.castShadow = im.receiveShadow = true; }
    this.villaggio = new THREE.Group();
    this.villaggio.add(muri, tetti);
    this.villaggio.scale.y = 0.001;
    this.villaggio.visible = false;
    this.locale.add(this.villaggio);

    // Club: volume bianco sulla sagoma del disegno.
    const sagoma = new THREE.Shape(MAQ.club.map(([x, z]) => new THREE.Vector2(x, -z)));
    const gClub = new THREE.ExtrudeGeometry(sagoma, { depth: 8, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.5, bevelSegments: 1 });
    gClub.rotateX(-Math.PI / 2);
    const club = new THREE.Mesh(gClub, opaco(COLORI_MAQUETTE.edifici));
    club.castShadow = club.receiveShadow = true;
    this.locale.add(club);
    this.edifici = [club];

    // Gazebo: tetti di paglia conici.
    const mTetto = opaco(COLORI_MAQUETTE.tetti);
    for (const [x, z, r] of MAQ.gazebo) {
      const g = new THREE.Mesh(new THREE.ConeGeometry(r * 1.05, r * 1.3, 24), mTetto);
      g.position.set(x, r * 0.65 + 2.2, z);
      const p = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.75, r * 0.75, 2.2, 24), opaco(COLORI_MAQUETTE.edifici));
      p.position.set(x, 1.1, z);
      g.castShadow = p.castShadow = true;
      this.locale.add(g, p);
      this.edifici.push(g, p);
    }

    // Alberi: sfere di legno (come nei plastici di architettura), tre toni.
    const alberi = MAQ.alberi.slice();
    const rnd = mulberry(11);
    for (let i = 0; i < 260; i++) {             // macchia attorno al beach club
      const a = rnd() * Math.PI, d = 45 + rnd() * 140;
      alberi.push([BEACH_CLUB.x + Math.cos(a) * d * 1.6, BEACH_CLUB.z + Math.sin(a) * d, 2.2 + rnd() * 1.4, 'g']);
    }
    const gAlbero = new THREE.IcosahedronGeometry(1, 2);
    const mAlbero = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 });
    this._cresce(mAlbero);
    const inst = new THREE.InstancedMesh(gAlbero, mAlbero, alberi.length);
    const m4 = new THREE.Matrix4(), c = new THREE.Color();
    const nord = THREE.MathUtils.degToRad(FORME.nord_gradi_dalla_verticale);
    alberi.forEach(([x, z, r, gruppo], i) => {
      let px = x, pz = z;
      if (gruppo === 'g') { // coordinate del gruppo (non ruotate): riportale nel sistema della pianta
        px = x * Math.cos(nord) - z * Math.sin(nord);
        pz = x * Math.sin(nord) + z * Math.cos(nord);
      }
      m4.makeScale(r, r * 0.92, r).setPosition(px, r * 0.85, pz);
      inst.setMatrixAt(i, m4);
      inst.setColorAt(i, c.set(COLORI_MAQUETTE.alberi[i % 3]));
    });
    inst.castShadow = true;
    inst.receiveShadow = true;
    this.locale.add(inst);
    this.alberi = inst;

    // Beach club sulla costa: tre volumi bianchi e la piscina.
    const bc = new THREE.Group();
    bc.position.set(BEACH_CLUB.x, 0, BEACH_CLUB.z);
    const volumi = [[-18, 0, 26, 7, 14], [10, -4, 18, 10, 11], [0, 14, 34, 4, 9]];
    for (const [x, z, w, h, d] of volumi) {
      const v = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), opaco(COLORI_MAQUETTE.edifici));
      v.position.set(x, h / 2, z);
      v.castShadow = v.receiveShadow = true;
      bc.add(v);
    }
    const piscina = new THREE.Mesh(new THREE.PlaneGeometry(30, 12), new THREE.MeshStandardMaterial({ color: '#6FB3A9', roughness: 0.6 }));
    piscina.rotation.x = -Math.PI / 2;
    piscina.position.set(-6, 0.2, 30);
    bc.add(piscina);
    this.gruppo.add(bc);
    this.beachClub = bc;

    // Luce: sole e cielo. La direzione del sole la decide il Mondo (uguale a quella del rilievo).
    this.sole = new THREE.DirectionalLight('#fff6e8', 2.4);
    this.sole.castShadow = true;
    this.sole.shadow.mapSize.set(4096, 4096);
    this.sole.shadow.bias = -0.0004;
    this.sole.shadow.normalBias = 0.6 * UNITA_PER_METRO;
    const sc = this.sole.shadow.camera;
    sc.left = sc.bottom = -760 * UNITA_PER_METRO;
    sc.right = sc.top = 760 * UNITA_PER_METRO;
    sc.near = 100 * UNITA_PER_METRO;
    sc.far = 5000 * UNITA_PER_METRO;
    this.cielo = new THREE.HemisphereLight('#fbf7ee', '#a8977a', 1.25);
  }

  /** Aggiunge alle sfere la crescita da ovest a est (fatta dalla scheda video, senza costo per il processore). */
  _cresce(materiale) {
    const crescita = this.crescita;
    materiale.onBeforeCompile = (s) => {
      s.uniforms.uCrescita = crescita;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uCrescita;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float ox = instanceMatrix[3].x;
          float k = smoothstep(0.0, 1.0, clamp(uCrescita * 1.6 - (ox + 650.0) / 1300.0 * 0.6, 0.0, 1.0));
          transformed *= k;`);
    };
  }

  /** Aggiunge le luci alla scena (vanno nel mondo, non nel gruppo scalato). */
  luci(scena) {
    scena.add(this.sole, this.sole.target, this.cielo);
  }

  /** Direzione del sole (verso il sole, coordinate del mondo). */
  impostaSole(direzione) {
    const c = new THREE.Vector3();
    this.gruppo.getWorldPosition(c);
    this.sole.target.position.copy(c);
    this.sole.position.copy(c).addScaledVector(direzione, 2500 * UNITA_PER_METRO);
    this.sole.target.updateMatrixWorld();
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
    const vis = t > 0.97 && (this.stato.pianta > 0.001 || this.stato.lotti > 0.001);
    this.gruppo.visible = vis;
    this.sole.visible = vis;
    this.sole.castShadow = vis;
  }

  /** Punto della pianta (metri locali) → posizione nel mondo. */
  mondo(x, z, h = 0, out = new THREE.Vector3()) {
    out.set(x, h, z);
    this.locale.updateMatrixWorld(true);
    return out.applyMatrix4(this.locale.matrixWorld);
  }

  imposta({ pianta, lotti, evidenzia, colori = 1, villaggio = 0 }, durata, istantaneo) {
    const dur = istantaneo ? 0 : durata;
    if (this.villaggio && villaggio !== this.stato.villaggio) {
      this.stato.villaggio = villaggio;
      gsap.killTweensOf(this.villaggio.scale);
      if (villaggio) this.villaggio.visible = true;
      gsap.to(this.villaggio.scale, {
        y: villaggio ? 1 : 0.001, duration: istantaneo ? 0 : 0.9, delay: istantaneo || !villaggio ? 0 : 0.7, ease: 'power3.out',
        onComplete: () => { if (!villaggio) this.villaggio.visible = false; },
      });
    }
    if (pianta !== this.stato.pianta) {
      gsap.to(this.stato, { pianta, duration: dur, ease: 'power3.inOut', overwrite: 'auto' });
      gsap.to(this.crescita, { value: pianta, duration: istantaneo ? 0 : 1.6, ease: 'power3.out', overwrite: 'auto' });
    }
    if (lotti !== this.stato.lotti) {
      const sali = lotti > 0;
      this.stato.lotti = lotti;
      const n = this.lotti.length;
      this.lotti.forEach((m, i) => {
        gsap.killTweensOf(m.scale);
        if (sali) m.visible = true;
        m.userData.alto = false;
        gsap.to(m.scale, {
          y: sali ? 1 : 0.001,
          duration: istantaneo ? 0 : 0.6,
          delay: istantaneo ? 0 : (sali ? (i / n) * 0.9 : 0),
          ease: 'power3.out',
          onComplete: () => { if (!sali) m.visible = false; },
        });
      });
    }
    // Colore dei lotti: legno naturale, poi lo stato (disponibile, riservato, venduto) con un'onda da ovest a est.
    const n = this.lotti.length;
    this.lotti.forEach((m, i) => {
      const e = evidenzia && evidenzia.includes(m.userData.lotto.n);
      const hex = e ? COLORI_MAQUETTE.evidenza : !colori ? COLORI_MAQUETTE.neutro
        : (COLORI_MAQUETTE[m.userData.lotto.stato] || COLORI_MAQUETTE.venduto);
      // Il lotto evidenziato si alza dal plastico, come un pezzo sollevato con le dita.
      if (lotti > 0 && !!e !== !!m.userData.alto) {
        m.userData.alto = !!e;
        gsap.to(m.scale, { y: e ? 3.2 : 1, duration: istantaneo ? 0 : 1, delay: istantaneo ? 0 : 0.3, ease: 'power3.inOut', overwrite: 'auto' });
      }
      if (m.userData.colore === hex) return;
      m.userData.colore = hex;
      const c = new THREE.Color(hex);
      gsap.killTweensOf(m.material.color);
      if (istantaneo) m.material.color.copy(c);
      else gsap.to(m.material.color, { r: c.r, g: c.g, b: c.b, duration: 0.7, delay: e ? 0 : (i / n) * 0.8, ease: 'power3.inOut' });
    });
  }
}

function mulberry(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
