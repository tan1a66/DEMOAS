// I render dentro il mondo: ogni render è una superficie 3D messa nel punto esatto da cui è "fotografato".
// La camera ci arriva volando; quando coincide con il punto di ripresa la superficie copre lo schermo e si vede
// il render tale e quale, ma resta un oggetto della scena: muovendosi un poco si vede la profondità vera
// (le cose vicine scorrono più di quelle lontane), e si può volare dentro e fuori senza nessun "cambio di foto".
//
// Due modi di dare la profondità:
//   'suolo'  render dall'alto (drone): il terreno è il piano del suolo visto dalla camera; sopra l'orizzonte il cielo
//            sta lontano. Esatto, senza bisogno della mappa di profondità.
//   'prof'   render da terra: la distanza viene dalla mappa di profondità (tools/prepara_profondita.py, bianco = vicino),
//            tra "vicino" e "lontano" in scala logaritmica; il cielo (quasi nero) va lontano.
//
// Si disegnano dopo l'atmosfera, in un bersaglio a parte (con la propria profondità), e si posano sul quadro con la
// loro trasparenza: i colori sono quelli del render, senza tone mapping né foschia.
import * as THREE from 'three';
import gsap from 'gsap';

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const FRAG = /* glsl */ `
uniform sampler2D uImg;
uniform float uRivela;
uniform vec2 uCentro;
uniform float uAspetto;
varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float r(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  if (uRivela < 0.001) discard;
  vec3 c = texture2D(uImg, vUv).rgb;
  // si materializza dal centro verso i bordi, con un fronte irregolare (come una nebbia che si dirada)
  vec2 d = (vUv - uCentro) * vec2(uAspetto, 1.0);
  float n = r(vUv * vec2(7.0, 4.0)) * 0.6 + r(vUv * vec2(23.0, 13.0)) * 0.3 + r(vUv * vec2(61.0, 34.0)) * 0.1;
  float soglia = length(d) * 0.5 + n * 0.5;
  float a = smoothstep(soglia - 0.09, soglia + 0.09, uRivela * 1.3 - 0.1);
  if (a < 0.003) discard;
  gl_FragColor = vec4(c, a);
}`;

const COMPOSITO = /* glsl */ `
uniform sampler2D tRender;
varying vec2 vUv;
void main() { gl_FragColor = texture2D(tRender, vUv); }`;

function leggiPixel(img) {
  const cv = document.createElement('canvas');
  cv.width = img.naturalWidth || img.width;
  cv.height = img.naturalHeight || img.height;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(img, 0, 0);
  return cx.getImageData(0, 0, cv.width, cv.height);
}

export class RenderMondo {
  constructor() {
    this.scena = new THREE.Scene();
    this.voci = {};
    this.attuale = null;
    this.rt = null;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { tRender: { value: null } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: COMPOSITO,
      transparent: true, depthTest: false, depthWrite: false,
      // il bersaglio ha i colori già moltiplicati per la trasparenza
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    }));
    this.quad.frustumCulled = false;
    this.scenaQuad = new THREE.Scene();
    this.scenaQuad.add(this.quad);
    this.camQuad = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  /**
   * nome; img: HTMLImageElement del render; prof: HTMLImageElement della mappa di profondità (per 'prof');
   * camera: una PerspectiveCamera già messa nel punto di ripresa (posizione, orientamento, fov, aspetto);
   * opz: { modo: 'suolo'|'prof', quotaSuolo (y del suolo, unità), vicino, lontano, cielo (distanza del cielo),
   *        sogliaCielo, centro: [u, v] (da dove si materializza), griglia: [nx, ny],
   *        taglio: [x, y] (se la foto non è 16:9 si ritaglia a riempire lo schermo: il centro del ritaglio, 0..1 dall'alto a sinistra) }
   */
  aggiungi(nome, img, prof, camera, opz = {}) {
    const { modo = 'prof', vicino = 0.03, lontano = 0.6, cielo = 60, sogliaCielo = 0.035, centro = [0.5, 0.5], griglia = [240, 135] } = opz;
    const [nx, ny] = griglia;
    const tx = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect, ty = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const pos = new Float32Array((nx + 1) * (ny + 1) * 3), uv = new Float32Array((nx + 1) * (ny + 1) * 2);
    camera.updateMatrixWorld();
    const M = camera.matrixWorld, dir = new THREE.Vector3();
    let campiona = null, pMin = 1, pMax = 0;
    if (modo === 'prof' && prof) {
      const { data, width: w, height: hh } = leggiPixel(prof);
      // la mappa va da pMin a pMax: si riporta a 0..1
      for (let i = 0; i < data.length; i += 4 * 7) { const v = data[i] / 255; pMin = Math.min(pMin, v); pMax = Math.max(pMax, v); }
      campiona = (u, v) => {
        // media su un piccolo intorno: bordi meno seghettati
        let s = 0, n = 0;
        const cx = u * (w - 1), cy = (1 - v) * (hh - 1);
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
          const x = Math.min(w - 1, Math.max(0, Math.round(cx + i * 1.5))), y = Math.min(hh - 1, Math.max(0, Math.round(cy + j * 1.5)));
          s += data[(y * w + x) * 4] / 255; n++;
        }
        return (s / n - pMin) / Math.max(pMax - pMin, 1e-3);
      };
    }
    const quotaCam = camera.position.y - (opz.quotaSuolo ?? 0);
    // ritaglio a riempire (come background-size: cover)
    const ai = (img.naturalWidth || img.width) / (img.naturalHeight || img.height), af = camera.aspect;
    const su = ai > af ? af / ai : 1, sv = ai > af ? 1 : ai / af;
    const [tx0, ty0] = opz.taglio || [0.5, 0.5];
    const cu = THREE.MathUtils.clamp(tx0, su / 2, 1 - su / 2), cv = THREE.MathUtils.clamp(1 - ty0, sv / 2, 1 - sv / 2);
    let k = 0;
    for (let j = 0; j <= ny; j++) {
      const v = j / ny;
      for (let i = 0; i <= nx; i++, k++) {
        const u = i / nx;
        const xc = (2 * u - 1) * tx, yc = (2 * v - 1) * ty;
        let z;
        if (modo === 'suolo') {
          // il raggio nel mondo: dove tocca il suolo
          dir.set(xc, yc, -1).transformDirection(M);
          const t = dir.y < -1e-4 ? quotaCam / -dir.y : Infinity;
          const lungo = Math.sqrt(xc * xc + yc * yc + 1);
          z = Math.min(t / lungo, cielo);
        } else {
          const p = campiona(cu + (u - 0.5) * su, cv + (v - 0.5) * sv);
          z = p < sogliaCielo ? cielo : vicino * Math.pow(lontano / vicino, 1 - p);
        }
        pos.set([xc * z, yc * z, -z], k * 3);
        uv.set([cu + (u - 0.5) * su, cv + (v - 0.5) * sv], k * 2);
      }
    }
    const idx = new Uint32Array(nx * ny * 6);
    let q = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      idx.set([a, b, c, b, d, c], q); q += 6;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeBoundingSphere();
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.NoColorSpace;    // i valori del file vanno dritti sullo schermo
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    const m = new THREE.ShaderMaterial({
      uniforms: { uImg: { value: tex }, uRivela: { value: 0 }, uCentro: { value: new THREE.Vector2(...centro) }, uAspetto: { value: camera.aspect } },
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: true, depthTest: true,
      blending: THREE.NormalBlending, side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(M);
    mesh.matrixWorld.copy(M);
    mesh.frustumCulled = false;
    mesh.visible = false;
    this.scena.add(mesh);
    const posa = camera.clone();
    this.voci[nome] = {
      mesh, u: m.uniforms, posa, vista: null, spinta: { v: 0 }, base: new THREE.Vector3(), avanti: new THREE.Vector3(),
      // per lo spostamento "a schermo": quanto si avanza (unità) per spinta = 1
      passo: opz.passo ?? (modo === 'suolo' ? quotaCam * 5 : lontano * 0.5),
    };
  }

  // Disegno "a schermo": il render si guarda dalla sua camera (o da quella del quadro al momento dell'uscita),
  // spinta in avanti o indietro; serve nei passaggi da un render all'altro, senza il mondo in mezzo.
  _aSchermo(v, cam) {
    v.vista = cam.clone();
    v.base.copy(cam.position);
    cam.getWorldDirection(v.avanti);
  }

  /**
   * Mostra un render (o nessuno, nome null). ritardo e durata in secondi.
   * entrata: 'mondo' (si materializza dove la camera arriva) o 'schermo' (dalla sua camera, con un piccolo
   * avvicinamento; alla fine passa al mondo e chiama pronto()); uscita: 'mondo' o 'schermo' (dalla camera del
   * quadro di quel momento, camera, avanzando e dissolvendosi).
   */
  mostra(nome, { istantaneo = false, ritardo = 0, durata = 1.8, entrata = 'mondo', uscita = 'mondo', camera = null, pronto = null } = {}) {
    if (nome === this.attuale) { if (pronto) pronto(); return; }
    const vecchio = this.voci[this.attuale];
    this.attuale = nome;
    if (vecchio) {
      // chi esce resta sotto a chi entra
      vecchio.mesh.renderOrder = 0;
      gsap.killTweensOf([vecchio.u.uRivela, vecchio.spinta]);
      if (istantaneo) { vecchio.u.uRivela.value = 0; vecchio.vista = null; }
      else {
        const ritE = nome ? ritardo + durata * 0.6 : 0;
        if (uscita === 'schermo' && camera) {
          this._aSchermo(vecchio, camera);
          vecchio.spinta.v = 0;
          gsap.to(vecchio.spinta, { v: 0.35, duration: ritE + 1.4, ease: 'power1.in' });
        }
        gsap.to(vecchio.u.uRivela, {
          value: 0, duration: uscita === 'schermo' ? 1.1 : 0.8, delay: ritE, ease: 'power2.inOut',
          onComplete: () => { vecchio.vista = null; },
        });
      }
    }
    const v = this.voci[nome];
    if (!v) { if (pronto) pronto(); return; }
    v.mesh.renderOrder = 1;
    gsap.killTweensOf([v.u.uRivela, v.spinta]);
    if (istantaneo) { v.u.uRivela.value = 1; v.vista = null; v.spinta.v = 0; if (pronto) pronto(); return; }
    if (entrata === 'schermo') {
      this._aSchermo(v, v.posa);
      v.spinta.v = -0.12;
      gsap.to(v.spinta, { v: 0, duration: durata + 0.4, delay: ritardo, ease: 'power2.out', onComplete: () => { v.vista = null; if (pronto) pronto(); } });
    } else v.vista = null;
    v.u.uRivela.value = 0;
    gsap.to(v.u.uRivela, { value: 1, duration: durata, delay: ritardo, ease: 'power2.inOut', onComplete: () => { if (entrata !== 'schermo' && pronto) pronto(); } });
  }

  attivo() { return Object.values(this.voci).some((v) => v.u.uRivela.value > 0.001); }
  coprente() { return Object.values(this.voci).some((v) => v.u.uRivela.value > 0.999 && !v.vista); }

  disegna(renderer, camera, larghezza, altezza) {
    if (!this.attivo()) return;
    if (!this.rt) {
      this.rt = new THREE.WebGLRenderTarget(larghezza, altezza, { samples: 4, depthBuffer: true });
      this.quad.material.uniforms.tRender.value = this.rt.texture;
    } else if (this.rt.width !== larghezza || this.rt.height !== altezza) this.rt.setSize(larghezza, altezza);
    const ordinate = Object.values(this.voci).filter((v) => v.u.uRivela.value > 0.001).sort((a, b) => a.mesh.renderOrder - b.mesh.renderOrder);
    for (const v of Object.values(this.voci)) v.mesh.visible = false;
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.rt);
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, true, false);
    for (const v of ordinate) {
      // ognuno con la sua profondità: chi entra si posa sopra a chi esce
      renderer.clear(false, true, false);
      v.mesh.visible = true;
      let c = camera;
      if (v.vista) {
        c = v.vista;
        c.position.copy(v.base).addScaledVector(v.avanti, v.spinta.v * v.passo);
        c.updateMatrixWorld();
      }
      renderer.render(this.scena, c);
      v.mesh.visible = false;
    }
    renderer.setRenderTarget(null);
    renderer.render(this.scenaQuad, this.camQuad);
    renderer.autoClear = auto;
  }
}
