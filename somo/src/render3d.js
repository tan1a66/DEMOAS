// I render a tutto schermo, resi tridimensionali con la loro mappa di profondità
// (tools/prepara_profondita.py): quando si entra in un render la camera avanza di poco
// e le cose vicine si avvicinano più di quelle lontane. Il movimento c'è solo nel passaggio.
import * as THREE from 'three';
import gsap from 'gsap';
import { LARGHEZZA, ALTEZZA, EASE } from './mondo.js';

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FRAGMENT = /* glsl */ `
uniform sampler2D uImg;
uniform sampler2D uProf;
uniform float uAlpha;
uniform float uSpinta;   // > 0: la camera è avanzata (il vicino si ingrandisce più del lontano)
uniform float uZoom;     // ingrandimento di base, per non mostrare mai i bordi
uniform vec2 uSposta;    // spostamento laterale della camera
uniform vec2 uCopri;     // adattamento "cover" dell'immagine al palco
uniform float uScuro;    // abbassa la luce (per leggere il testo sopra)
uniform float uRivela;   // apertura a cerchio da un punto della scena (1 = tutto aperto)
uniform vec2 uCentro;    // da dove si apre (coordinate del palco 0..1)
varying vec2 vUv;
void main() {
  vec2 c = vec2(0.5);
  vec2 uv = (vUv - 0.5) * uCopri + 0.5;
  vec2 q = uv;
  for (int i = 0; i < 6; i++) {
    float d = texture2D(uProf, q).r;
    float s = 1.0 + uZoom + uSpinta * d;
    q = c + (uv - c - uSposta * d) / s;
  }
  vec3 col = texture2D(uImg, clamp(q, 0.001, 0.999)).rgb * (1.0 - uScuro);
  float R = uRivela * 2.3, r = length((vUv - uCentro) * vec2(1.7778, 1.0));
  float m = 1.0 - smoothstep(R - 0.2, R, r);
  col += vec3(1.0, 0.72, 0.42) * (smoothstep(R - 0.2, R - 0.07, r) - smoothstep(R - 0.07, R, r)) * 0.35 * (1.0 - uRivela);
  gl_FragColor = vec4(col, uAlpha * m);
}`;

export class Render3D {
  constructor() {
    this.scena = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.uniformi = {
      uImg: { value: null }, uProf: { value: null },
      uAlpha: { value: 0 }, uSpinta: { value: 0 }, uZoom: { value: 0.06 },
      uSposta: { value: new THREE.Vector2() }, uCopri: { value: new THREE.Vector2(1, 1) }, uScuro: { value: 0 },
      uRivela: { value: 1 }, uCentro: { value: new THREE.Vector2(0.5, 0.5) },
    };
    // Due strati: quello che esce e quello che entra (dissolvenza tra due render).
    this.strati = [0, 1].map((k) => {
      const u = THREE.UniformsUtils.clone(this.uniformi);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: u, transparent: true, depthTest: false, depthWrite: false,
      }));
      m.frustumCulled = false;
      m.renderOrder = k;
      this.scena.add(m);
      return { mesh: m, u, nome: null };
    });
    this.texture = {};
    this.attuale = null;
    this.visibile = 0;
  }

  async carica(nomi, caricaTexture) {
    await Promise.all(nomi.map(async (n) => {
      const [img, prof] = await Promise.all([caricaTexture(`img/${n}.jpg`), caricaTexture(`profondita/${n}.png`)]);
      for (const t of [img, prof]) {
        t.colorSpace = THREE.NoColorSpace;
        t.minFilter = THREE.LinearFilter;
        t.generateMipmaps = false;
      }
      this.texture[n] = { img, prof, aspetto: img.image.width / img.image.height };
    }));
  }

  /**
   * Mostra un render (o nessuno, con nome null).
   * entra: movimento di entrata (spinta iniziale → 0); esce: spinta finale del render che se ne va.
   */
  mostra(nome, { istantaneo = false, durata = 2, entra = -0.1, esce = 0.12, sposta = [0, 0], scuro = 0, da = null } = {}) {
    if (nome === this.attuale) {
      const s = this.strati.find((x) => x.nome === nome);
      if (s) gsap.to(s.u.uScuro, { value: scuro, duration: istantaneo ? 0 : 0.8, ease: EASE, overwrite: 'auto' });
      return;
    }
    const vecchio = this.strati.find((x) => x.nome === this.attuale);
    this.attuale = nome;
    const d = istantaneo ? 0 : durata;
    if (vecchio) {
      vecchio.mesh.renderOrder = 0;
      gsap.to(vecchio.u.uAlpha, { value: 0, duration: d * 0.6, ease: EASE, overwrite: 'auto', onComplete: () => { if (vecchio.nome !== this.attuale) vecchio.nome = null; } });
      gsap.to(vecchio.u.uSpinta, { value: esce, duration: d, ease: EASE, overwrite: 'auto' });
    }
    if (!nome) return;
    const s = this.strati.find((x) => x !== vecchio) || this.strati[0];
    const t = this.texture[nome];
    s.nome = nome;
    s.mesh.renderOrder = 1;
    s.u.uImg.value = t.img;
    s.u.uProf.value = t.prof;
    const palco = LARGHEZZA / ALTEZZA;
    s.u.uCopri.value.set(t.aspetto > palco ? palco / t.aspetto : 1, t.aspetto > palco ? 1 : t.aspetto / palco);
    s.u.uSposta.value.set(...sposta);
    gsap.killTweensOf([s.u.uAlpha, s.u.uSpinta, s.u.uScuro, s.u.uRivela]);
    s.u.uScuro.value = scuro;
    if (istantaneo) { s.u.uAlpha.value = 1; s.u.uSpinta.value = 0; s.u.uRivela.value = 1; return; }
    s.u.uSpinta.value = entra;
    if (da) {
      // si apre a cerchio dal punto della scena dove sta la cosa fotografata
      s.u.uCentro.value.set(da[0], da[1]);
      s.u.uAlpha.value = 1;
      s.u.uRivela.value = 0;
      gsap.to(s.u.uRivela, { value: 1, duration: d, ease: EASE });
    } else {
      s.u.uRivela.value = 1;
      s.u.uAlpha.value = 0;
      gsap.to(s.u.uAlpha, { value: 1, duration: d * 0.6, delay: d * 0.25, ease: EASE });
    }
    gsap.to(s.u.uSpinta, { value: 0, duration: d, ease: EASE });
  }

  attivo() { return this.strati.some((s) => s.u.uAlpha.value > 0.001 && s.u.uRivela.value > 0.001); }
  coprente() { return this.strati.some((s) => s.u.uAlpha.value > 0.999 && s.u.uRivela.value > 0.999); }

  disegna(renderer) {
    if (!this.attivo()) return;
    this.strati.forEach((s) => { s.mesh.visible = s.u.uAlpha.value > 0.001; });
    renderer.render(this.scena, this.camera);
  }
}
