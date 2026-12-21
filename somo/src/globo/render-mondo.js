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

// Il punto della superficie, nelle coordinate della camera di ripresa: da lì si ricava, pixel per pixel, dove cade
// nell'immagine. (Interpolare le uv sui triangoli tesi tra il vicino e il lontano deformerebbe ringhiere e rami.)
const VERT = /* glsl */ `
varying vec3 vP;
void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const FRAG = /* glsl */ `
uniform sampler2D uImg;
uniform float uRivela;
uniform vec2 uCentro;
uniform float uAspetto;
uniform float uT, uCielo, uOmbre, uVita;
uniform vec2 uTan, uTaglioC, uTaglioS;
varying vec3 vP;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float r(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
}
float eAcqua(vec3 c) { return smoothstep(0.08, 0.18, c.b - c.r) * smoothstep(0.0, 0.07, c.g - c.r); }
// La vita dentro l'immagine, appena percettibile (non deve sembrare un effetto):
// - il cielo: le nuvole si deformano di pochi pixel, lentissime, come se respirassero (non scorrono: niente bordi)
// - l'acqua (turchese, azzurro, blu, fuori dal cielo): piccole increspature e qualche riflesso di sole
// - all'aperto, l'ombra larga e morbida di una nuvola che passa
void main() {
  if (uRivela < 0.001) discard;
  float vZ = -vP.z;
  vec2 vUv = uTaglioC + (vP.xy / max(vZ, 1e-6) / uTan * 0.5) * uTaglioS;
  vec2 uv = vUv;
  float cielo = smoothstep(uCielo * 0.9, uCielo * 0.995, vZ) * uVita;
  if (cielo > 0.0) {
    // solo dove il cielo è morbido (nuvole, sfumature): ringhiere, rami e tetti contro il cielo restano fermi
    float morbido = 1.0 - smoothstep(0.015, 0.05, length(texture2D(uImg, vUv).rgb - texture2D(uImg, vUv, 3.0).rgb));
    vec2 q = vUv * vec2(2.2, 3.0) + vec2(uT * 0.021, uT * 0.006);
    vec2 uv2 = uv + cielo * morbido * vec2(r(q) - 0.5, (r(q + 5.3) - 0.5) * 0.45) * 0.0045;
    float morbido2 = 1.0 - smoothstep(0.015, 0.05, length(texture2D(uImg, uv2).rgb - texture2D(uImg, uv2, 3.0).rgb));
    uv = mix(uv, uv2, morbido2);
  }
  vec3 c = texture2D(uImg, uv).rgb;
  float acqua = eAcqua(c) * (1.0 - smoothstep(0.0, 0.5, cielo / max(uVita, 1e-3))) * uVita;
  if (acqua > 0.01) {
    vec2 q = vec2(vUv.x * 70.0, vUv.y * 160.0) + vec2(uT * 0.32, uT * 0.85);
    vec2 w = vec2(r(q) - 0.5, r(q + 3.1) - 0.5) + 0.5 * vec2(r(q * 2.3 + 1.7) - 0.5, r(q * 2.3 + 8.2) - 0.5);
    // si prende solo acqua da acqua: pali, bordi e sedie restano fermi e netti
    vec3 c2 = texture2D(uImg, uv + w * 0.0019).rgb;
    c = mix(c, c2, min(acqua, eAcqua(c2)));
    float s = r(vec2(vUv.x * 240.0, vUv.y * 520.0) + uT * vec2(0.9, 1.9)) * r(vec2(vUv.x * 150.0, vUv.y * 330.0) - uT * vec2(0.6, 1.2));
    float luce = dot(c, vec3(0.299, 0.587, 0.114));
    c += acqua * pow(s, 6.0) * smoothstep(0.35, 0.8, luce) * 0.55;
  }
  float o = r(vUv * vec2(1.3, 1.9) + uT * vec2(0.011, 0.004)) * 0.65 + r(vUv * vec2(3.1, 4.3) + uT * vec2(0.017, 0.006)) * 0.35;
  c *= 1.0 - smoothstep(0.52, 0.8, o) * uOmbre * uVita * (1.0 - cielo);
  // si condensa dal centro verso i bordi a macchie larghe e morbide, prima dove l'immagine ha più luce
  // (come una nebbia che si dirada): nessun fronte netto, nessun riquadro
  vec2 d = (vUv - uCentro) * vec2(uAspetto, 1.0);
  float n = r(vUv * vec2(3.0, 2.0)) * 0.55 + r(vUv * vec2(9.0, 5.0)) * 0.3 + r(vUv * vec2(27.0, 15.0)) * 0.15;
  float luce = dot(texture2D(uImg, vUv, 4.0).rgb, vec3(0.299, 0.587, 0.114));
  float soglia = length(d) * 0.45 + n * 0.45 - (luce - 0.45) * 0.18;
  float a = smoothstep(soglia - 0.14, soglia + 0.14, uRivela * 1.3 - 0.15);
  if (a < 0.003) discard;
  gl_FragColor = vec4(c, a);
}`;

const COMPOSITO = /* glsl */ `
uniform sampler2D tRender;
varying vec2 vUv;
void main() { gl_FragColor = texture2D(tRender, vUv); }`;

// Fusione mondo ↔ render durante i passaggi. Le due immagini non si sovrappongono e basta:
// - le basse frequenze (luce e colore a grandi macchie) si scambiano: il render che compare prende i toni del satellite
//   e del mondo intorno, il mondo che se ne va prende quelli del render; a fine passaggio ognuno torna se stesso.
//   Così non c'è un bordo di colore: cambiano solo i dettagli, dentro la stessa luce.
// - una scia di velocità verso il centro (zoom) lega il movimento dei due strati.
const FUSIONE = /* glsl */ `
uniform sampler2D tMondo, tRender;
uniform float uZoom, uLod, uScambio, uLuce;
varying vec2 vUv;
vec3 bassa(sampler2D t, vec2 uv) {
  // basse frequenze morbide: quattro letture alla mipmap alta, sfalsate
  vec2 o = vec2(0.012, 0.02);
  return 0.25 * (textureLod(t, uv + o * vec2(1, 1), uLod).rgb + textureLod(t, uv + o * vec2(-1, 1), uLod).rgb
               + textureLod(t, uv + o * vec2(1, -1), uLod).rgb + textureLod(t, uv + o * vec2(-1, -1), uLod).rgb);
}
vec4 bassaR(vec2 uv) {
  vec2 o = vec2(0.012, 0.02);
  return 0.25 * (textureLod(tRender, uv + o * vec2(1, 1), uLod) + textureLod(tRender, uv + o * vec2(-1, 1), uLod)
               + textureLod(tRender, uv + o * vec2(1, -1), uLod) + textureLod(tRender, uv + o * vec2(-1, -1), uLod));
}
void main() {
  vec2 uv = vUv;
  vec4 R = vec4(0.0); vec3 W = vec3(0.0);
  if (uZoom > 0.0005) {
    // scia: si legge lungo il raggio verso il centro, più forte ai bordi
    const int N = 10;
    for (int i = 0; i < N; i++) {
      float t = float(i) / float(N - 1);
      vec2 p = mix(uv, vec2(0.5), t * uZoom);
      R += texture2D(tRender, p); W += texture2D(tMondo, p).rgb;
    }
    R /= float(N); W /= float(N);
  } else { R = texture2D(tRender, uv); W = texture2D(tMondo, uv).rgb; }
  float a = R.a;
  vec3 Rc = a > 0.002 ? R.rgb / a : vec3(0.0);
  vec3 lw = bassa(tMondo, uv);
  vec4 lr4 = bassaR(uv);
  vec3 lr = lr4.a > 0.02 ? lr4.rgb / lr4.a : lw;
  float k = uScambio;
  vec3 Ra = Rc + (lw - lr) * (1.0 - a) * k;
  vec3 Wa = W + (lr - lw) * a * k * smoothstep(0.0, 0.3, lr4.a);
  vec3 c = mix(Wa, Ra, a);
  // un velo di luce a metà del passaggio, dove le due immagini si incontrano (come l'occhio che si adatta)
  float m = 4.0 * a * (1.0 - a) * uLuce;
  c = mix(c, 1.0 - (1.0 - c) * (1.0 - c), m * 0.35);
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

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
    this.fusione = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { tMondo: { value: null }, tRender: { value: null }, uZoom: { value: 0 }, uLod: { value: 5.5 }, uScambio: { value: 1 }, uLuce: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: FUSIONE, depthTest: false, depthWrite: false,
    }));
    this.fusione.frustumCulled = false;
    this.scenaFusione = new THREE.Scene();
    this.scenaFusione.add(this.fusione);
    this.zoom = { v: 0 };
    this.camQuad = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    // il tempo e la "vita" sono comuni a tutti i render
    this.uT = { value: 0 };
    this.uVita = { value: 1 };
    // lo sguardo: dove punta il mouse (-1..1), e dove sta andando la camera, con calma
    this.mira = new THREE.Vector2();
    this.sguardo = new THREE.Vector2();
    this.camSguardo = new THREE.PerspectiveCamera();
    this.tempoPrima = null;
    // quanto il render è "libero" (fermo, coperto): un avvicinamento minimo nasconde i bordi quando ci si gira
    this.liberta = 0;
  }

  /** Il mouse sullo schermo, da -1 a 1 (y verso l'alto). */
  guarda(x, y) { this.mira.set(THREE.MathUtils.clamp(x, -1, 1), THREE.MathUtils.clamp(y, -1, 1)); }

  /**
   * La camera da cui si guarda il render fermo: girata di poco attorno al suo perno, verso il mouse.
   * Le cose vicine scorrono più di quelle lontane: è questo che fa capire che non è una foto.
   */
  _camSguardo(camera, { tempo = 0, fermo = false, vivo = true } = {}) {
    const dt = this.tempoPrima === null ? 0 : Math.min(Math.max(tempo - this.tempoPrima, 0), 0.1);
    this.tempoPrima = tempo;
    this.uT.value = tempo;
    const v = this.voci[this.attuale];
    const libero = vivo && fermo && !!v && this.coprente();
    // anche senza mouse si muove appena, come una camera tenuta a mano
    const mx = libero ? this.mira.x + Math.sin(tempo * 0.23) * 0.22 : 0, my = libero ? this.mira.y + Math.sin(tempo * 0.17 + 1.3) * 0.14 : 0;
    const k = 1 - Math.exp(-dt * (libero ? 1.6 : 5));
    this.sguardo.x += (mx - this.sguardo.x) * k;
    this.sguardo.y += (my - this.sguardo.y) * k;
    this.liberta += ((libero ? 1 : 0) - this.liberta) * (1 - Math.exp(-dt * (libero ? 1.1 : 5)));
    if (!v || (this.sguardo.lengthSq() < 1e-7 && this.liberta < 1e-4)) return camera;
    const cs = this.camSguardo;
    cs.copy(camera);
    cs.zoom = camera.zoom * (1 + 0.045 * this.liberta);
    cs.updateProjectionMatrix();
    const destra = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const su = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    const avanti = new THREE.Vector3();
    camera.getWorldDirection(avanti);
    const P = camera.position.clone().addScaledVector(avanti, v.perno);
    const a = this.sguardo.x * v.ampiezza / v.perno, b = this.sguardo.y * v.ampiezza * 0.6 / v.perno;
    const q = new THREE.Quaternion().setFromAxisAngle(su, a).multiply(new THREE.Quaternion().setFromAxisAngle(destra, -b));
    cs.position.copy(camera.position).sub(P).applyQuaternion(q).add(P);
    cs.quaternion.premultiply(q);
    cs.updateMatrixWorld();
    return cs;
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
    // i punti del bordo (uno ogni quattro): servono a non scoprire i margini quando la camera arretra
    const bordo = [];
    for (let j = 0; j <= ny; j += 4) for (const i of [0, nx]) bordo.push(j * (nx + 1) + i);
    for (let i = 0; i <= nx; i += 4) for (const j of [0, ny]) bordo.push(j * (nx + 1) + i);
    const puntiBordo = bordo.map((q) => new THREE.Vector3(pos[q * 3], pos[q * 3 + 1], pos[q * 3 + 2]));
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
      uniforms: {
        uImg: { value: tex }, uRivela: { value: 0 }, uCentro: { value: new THREE.Vector2(...centro) }, uAspetto: { value: camera.aspect },
        uT: this.uT, uVita: this.uVita, uCielo: { value: cielo },
        uTan: { value: new THREE.Vector2(tx, ty) }, uTaglioC: { value: new THREE.Vector2(cu, cv) }, uTaglioS: { value: new THREE.Vector2(su, sv) },
        // all'interno niente ombre di nuvole
        uOmbre: { value: opz.ombre ?? (cielo <= 2 ? 0 : modo === 'suolo' ? 0.09 : 0.06) },
      },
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
    // la camera dei passaggi "a schermo": i piani di taglio devono contenere tutto il render, dal vicino al cielo
    // (quella da cui è clonata ha i piani del mondo al momento del caricamento, e taglierebbe le cose vicine)
    posa.near = modo === 'suolo' ? quotaCam * 0.02 : vicino * 0.1;
    posa.far = cielo * 3;
    posa.updateProjectionMatrix();
    this.voci[nome] = {
      modo, mesh, u: m.uniforms, posa, vista: null, spinta: { v: 0 }, base: new THREE.Vector3(), avanti: new THREE.Vector3(), puntiBordo,
      // per lo spostamento "a schermo": quanto si avanza (unità) per spinta = 1
      passo: opz.passo ?? (modo === 'suolo' ? quotaCam * 5 : lontano * 0.5),
      // per guardarsi intorno: si gira attorno a un punto a metà profondità, spostandosi di poco
      perno: modo === 'suolo' ? Math.min(quotaCam / Math.max(-dir.set(0, 0, -1).transformDirection(M).y, 0.15), cielo) : Math.sqrt(vicino * lontano),
      ampiezza: opz.ampiezza ?? (modo === 'suolo' ? quotaCam * 0.024 : vicino * 0.024),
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
          value: 0, duration: uscita === 'schermo' ? 2.1 : 1.9, delay: ritE, ease: 'sine.inOut',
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
      // dall'alto si può arretrare di più; a terra le cose vicine scoprirebbero i margini
      v.spinta.v = v.modo === 'suolo' ? -0.12 : -0.025;
      gsap.to(v.spinta, { v: 0, duration: durata + 0.4, delay: ritardo, ease: 'power2.out', onComplete: () => { v.vista = null; if (pronto) pronto(); } });
    } else v.vista = null;
    v.u.uRivela.value = 0;
    gsap.to(v.u.uRivela, { value: 1, duration: durata, delay: ritardo, ease: 'sine.inOut', onComplete: () => { if (entrata !== 'schermo' && pronto) pronto(); } });
  }

  /** Quando la camera arretra, il render si rimpicciolisce e scopre i margini: l'ingrandimento minimo che li copre. */
  _copre(v, c) {
    const p = new THREE.Vector3();
    let z = 1;
    for (const q of v.puntiBordo) {
      p.copy(q).applyMatrix4(v.mesh.matrixWorld).project(c);
      if (p.z > 1) continue;
      // un punto del bordo che cade dentro lo schermo: quanto ingrandire per spingerlo fuori
      const a = Math.max(Math.abs(p.x), Math.abs(p.y));
      if (a > 1e-3 && a < 1) z = Math.max(z, 1 / a);
    }
    return Math.min(z * 1.004, 1.35);
  }

  attivo() { return Object.values(this.voci).some((v) => v.u.uRivela.value > 0.001); }
  coprente() { return Object.values(this.voci).some((v) => v.u.uRivela.value > 0.999 && !v.vista); }
  /** Un render sta comparendo o sparendo sopra il mondo: serve il quadro del mondo per fonderli. */
  inPassaggio() { return this.attivo() && !this.coprente(); }

  /** mondo: la texture del quadro del mondo (con le mipmap) per fondere; null = posa semplice. */
  disegna(renderer, camera, larghezza, altezza, mondo = null, opz = {}) {
    const camVista = this._camSguardo(camera, opz);
    if (!this.attivo()) return;
    if (!this.rt) {
      this.rt = new THREE.WebGLRenderTarget(larghezza, altezza, { samples: 4, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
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
      let c = camVista;
      if (v.vista) {
        c = v.vista;
        c.position.copy(v.base).addScaledVector(v.avanti, v.spinta.v * v.passo);
        c.zoom = 1;
        c.updateProjectionMatrix();
        c.updateMatrixWorld();
        if (v.spinta.v < 0) { c.zoom = this._copre(v, c); c.updateProjectionMatrix(); }
      }
      renderer.render(this.scena, c);
      v.mesh.visible = false;
    }
    renderer.setRenderTarget(null);
    if (mondo) {
      const U = this.fusione.material.uniforms;
      U.tMondo.value = mondo;
      U.tRender.value = this.rt.texture;
      // la scia segue il passaggio: massima a metà, nulla a riposo
      let p = 0;
      for (const v of ordinate) { const r = v.u.uRivela.value; p = Math.max(p, 4 * r * (1 - r)); }
      U.uZoom.value = (ordinate.length > 1 ? 0.014 : 0.032) * p * p;   // tra due render la spinta è più leggera
      // da un render all'altro il mondo non c'entra: niente scambio di toni con lui
      U.uScambio.value = ordinate.length > 1 ? 0 : 1;
      U.uLod.value = Math.log2(Math.max(larghezza, 1)) - 5.2;
      renderer.render(this.scenaFusione, this.camQuad);
    } else renderer.render(this.scenaQuad, this.camQuad);
    renderer.autoClear = auto;
  }
}
