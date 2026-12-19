// Una tappa sul terreno vero: rilievo dai dati di elevazione, immagine satellitare Sentinel-2,
// mare profondo ridisegnato secondo i fondali (il mosaico satellitare al largo è un colore piatto),
// superficie dell'acqua con i riflessi del cielo e il luccichio del sole, ombre delle nuvole.
// Coordinate locali: x = est, y = alto, z = sud, in unità della scena; centrato sull'origine.
import * as THREE from 'three';

const lin = (h) => new THREE.Color(h);

export class Terreno {
  /**
   * opz: { regione [lon0,lat0,lon1,lat1], livello {riquadro, altezza_max, profondita_max}, larghezza, segmenti,
   *        scalaAltezza, dem, costa (campionatori CPU), tex: {sat, acqua, dem, costa}, oceano (bool),
   *        nuvole (uniformi condivise delle nuvole), sole (Vector3), cieloColori {orizzonte, zenit, sole} }
   */
  constructor(opz) {
    this.opz = opz;
    this.gruppo = new THREE.Group();
    const [lon0, lat0, lon1, lat1] = opz.regione;
    const latM = THREE.MathUtils.degToRad((lat0 + lat1) / 2);
    // con opz.sfera la Terra è la stessa sfera del globo (6371 km): la tappa combacia con le immagini intorno
    const kmGrado = opz.sfera ? 6371 * Math.PI / 180 : null;
    const kmX = (lon1 - lon0) * (kmGrado || 111.32) * Math.cos(latM), kmZ = (lat1 - lat0) * (kmGrado || 110.54);
    this.W = opz.unitaPerKm ? kmX * opz.unitaPerKm : opz.larghezza;
    this.D = this.W * (kmZ / kmX);
    this.unitaPerKm = this.W / kmX;
    const [R0, A0, R1, A1] = opz.livello.riquadro;
    // dalla uv della tappa alla uv del livello (rilievo e costa)
    this.uvLivello = new THREE.Vector4((lon0 - R0) / (R1 - R0), (A1 - lat1) / (A1 - A0), (lon1 - lon0) / (R1 - R0), (lat1 - lat0) / (A1 - A0));
    this._costruisci();
  }

  locale(lon, lat) {
    const [lon0, lat0, lon1, lat1] = this.opz.regione;
    return [((lon - lon0) / (lon1 - lon0) - 0.5) * this.W, ((lat1 - lat) / (lat1 - lat0) - 0.5) * this.D];
  }

  _campiona(u, v) {
    const o = this.opz, L = o.livello, q = this.uvLivello;
    const uu = q.x + u * q.z, vv = q.y + v * q.w;
    const sd = (o.costa(uu, vv, 0) - 0.5) * 12;
    const terra = THREE.MathUtils.smoothstep(sd, -0.5, 0.7);
    const r = o.dem(uu, vv, 0);
    const h = r * r * L.altezza_max;
    return { y: THREE.MathUtils.lerp(-0.015, 0.01 + h * o.scalaAltezza, terra), h, terra };
  }

  _costruisci() {
    const o = this.opz, { W, D } = this, N = o.segmenti, M = Math.round(N * D / W);
    const pos = new Float32Array((N + 1) * (M + 1) * 3), uv = new Float32Array((N + 1) * (M + 1) * 2);
    const quote = new Float32Array((N + 1) * (M + 1));
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
      const k = j * (N + 1) + i, u = i / N, v = j / M, s = this._campiona(u, v);
      const x = (u - 0.5) * W, z = (v - 0.5) * D;
      // la curvatura della Terra: ai bordi della tappa (10 km) il suolo scende di circa 7 m
      pos.set([x, s.y - (o.curvatura ? (x * x + z * z) / (2 * o.curvatura) : 0), z], k * 3);
      uv.set([u, 1 - v], k * 2);
      quote[k] = s.y;
    }
    const idx = [];
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    this.quote = quote; this.N = N; this.M = M;

    const T = o.tex;
    for (const t of [T.sat]) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }
    for (const t of [T.acqua, T.dem, T.costa]) { t.colorSpace = THREE.NoColorSpace; }
    // rilievo e costa: righe dall'alto (v = 0 in cima), come le legge lo shader
    for (const t of [T.dem, T.costa]) { t.flipY = false; t.needsUpdate = true; }
    this.uniformi = {
      uAcqua: { value: T.acqua }, uDem: { value: T.dem }, uCosta: { value: T.costa }, uLiv: { value: this.uvLivello },
      uAltMax: { value: o.livello.altezza_max }, uProfMax: { value: o.livello.profondita_max },
      uOceano: { value: o.oceano ? 1 : 0 }, uScalaH: { value: o.scalaAltezza }, uDim: { value: new THREE.Vector2(W, D) },
      uTexelDem: { value: new THREE.Vector2(1 / T.dem.image.width, 1 / T.dem.image.height) },
      uMare1: { value: lin('#2a7f86') }, uMare2: { value: lin('#14506a') }, uMare3: { value: lin('#0b2f4c') },
      uSoleDir: { value: o.sole }, uDettaglio: { value: o.dettaglio ?? 0 }, uBordo: { value: o.bordo || 0 },
      ...o.nuvole,
    };
    const U = this.uniformi;
    const mat = new THREE.MeshStandardMaterial({ map: T.sat, roughness: 0.96, metalness: 0 });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vUvT;\nvarying vec3 vMondo;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvUvT = uv;\nvMondo = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
precision highp sampler3D;
varying vec2 vUvT;
varying vec3 vMondo;
uniform sampler3D uRumore;
uniform sampler2D uAcqua, uDem, uCosta;
uniform vec4 uLiv;
uniform float uAltMax, uProfMax, uOceano, uScalaH, uDettaglio, uBordo;
uniform vec2 uDim, uTexelDem;
uniform vec3 uMare1, uMare2, uMare3, uSoleDir;
vec2 uvL() { return uLiv.xy + vec2(vUvT.x, 1.0 - vUvT.y) * uLiv.zw; }
float quotaM(vec2 q) { float r = texture2D(uDem, q).r; return r * r * uAltMax; }
float maschera(out float prof) {
  vec2 q = uvL();
  float sd = (texture2D(uCosta, q).r - 0.5) * 12.0;
  float mare = 1.0 - smoothstep(-0.9, 0.3, sd);
  float g = texture2D(uDem, q).g;
  prof = g * g * uProfMax;
  float h = quotaM(q);
  float a = texture2D(uAcqua, vUvT).r * (1.0 - smoothstep(25.0, 120.0, h));
  return max(a, mare);
}`)
        .replace('#include <map_fragment>', `#include <map_fragment>
  float prof;
  float acqua = maschera(prof);
  // ai bordi della tappa la terra si scioglie nel mare aperto (niente tagli dritti)
  vec2 eb = min(vUvT, 1.0 - vUvT);
  float bordoT = 1.0 - smoothstep(0.0, 0.14, min(eb.x, eb.y * uDim.y / uDim.x));
  if (uOceano > 0.5) {
    vec3 oceano = mix(uMare1, uMare2, smoothstep(30.0, 300.0, prof));
    oceano = mix(oceano, uMare3, smoothstep(300.0, 2500.0, prof));
    float tieni = 1.0 - smoothstep(18.0, 90.0, prof);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(oceano, diffuseColor.rgb, tieni), acqua);
    // verso il bordo si va dritti al mare profondo, senza passare per i colori dei bassi fondali
    acqua = max(acqua, bordoT);
    diffuseColor.rgb = mix(diffuseColor.rgb, uMare3, bordoT);
  }
  // dettaglio fine sulla terra (il satellite ha pixel da 10 m): visibile solo da vicino
  float dCam = length(cameraPosition - vMondo);
  float grana = texture(uRumore, vec3(vMondo.xz * 1.9, 0.31)).g * 0.6 + texture(uRumore, vec3(vMondo.xz * 6.3, 0.73)).g * 0.4;
  diffuseColor.rgb *= mix(1.0, 0.82 + 0.36 * grana, (1.0 - acqua) * (1.0 - smoothstep(4.0, 30.0, dCam)) * uDettaglio);
  // ai bordi la tappa si scioglie nelle immagini del globo che stanno sotto
  if (uBordo > 0.0) diffuseColor.a *= smoothstep(0.0, uBordo, min(eb.x, eb.y * uDim.y / uDim.x));`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  if (uScalaH > 0.0) {
    vec2 q = uvL(), e = uTexelDem;
    float dx = (quotaM(q + vec2(e.x, 0.0)) - quotaM(q - vec2(e.x, 0.0))) * uScalaH / (2.0 * e.x / uLiv.z * uDim.x);
    float dz = (quotaM(q + vec2(0.0, e.y)) - quotaM(q - vec2(0.0, e.y))) * uScalaH / (2.0 * e.y / uLiv.w * uDim.y);
    vec3 nW = normalize(vec3(-dx, 1.0, -dz));
    normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
  }`)
;
    };
    if (o.bordo) {
      mat.transparent = true;
      mat.polygonOffset = true; mat.polygonOffsetFactor = -3; mat.polygonOffsetUnits = -3;
    }
    this.superficie = new THREE.Mesh(geo, mat);
    this.superficie.receiveShadow = true;
    this.gruppo.add(this.superficie);

    // Acqua: riflesso del cielo (Fresnel) e luccichio del sole, sopra il colore del mare.
    const UA = {
      ...U, uTempo: o.nuvole.uTempo, uZenit: { value: lin(o.cieloColori.zenit) }, uOrizzonte: { value: lin(o.cieloColori.orizzonte) },
      uColSoleA: { value: lin(o.cieloColori.sole) }, uOnde: { value: o.onde ?? 0.12 },
      uFondo: { value: new THREE.Color('#0b2f4c').multiplyScalar(0.8) }, uOrizzonteO: { value: lin(o.cieloColori.nebbia || o.cieloColori.orizzonte) },
      fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 },
    };
    this.uniformiAcqua = UA;
    const acqua = new THREE.ShaderMaterial({
      uniforms: UA, transparent: true, depthWrite: false, fog: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `
        varying vec2 vUvT; varying vec3 vMondo;
        void main() { vUvT = uv; vec4 w = modelMatrix * vec4(position, 1.0); vMondo = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        precision highp sampler3D;
        uniform sampler3D uRumore;
        uniform sampler2D uAcqua, uDem, uCosta;
        uniform vec4 uLiv;
        uniform float uAltMax, uTempo, uOnde, fogDensity, uOceano, uBordo;
        uniform vec2 uDim;
        uniform vec3 uSoleDir, uZenit, uOrizzonte, uColSoleA, fogColor, uFondo, uOrizzonteO;
        varying vec2 vUvT; varying vec3 vMondo;
        void main() {
          vec2 q = uLiv.xy + vec2(vUvT.x, 1.0 - vUvT.y) * uLiv.zw;
          float sd = (texture2D(uCosta, q).r - 0.5) * 12.0;
          float mare = 1.0 - smoothstep(-0.9, 0.3, sd);
          float r = texture2D(uDem, q).r;
          float a = texture2D(uAcqua, vUvT).r * (1.0 - smoothstep(25.0, 120.0, r * r * uAltMax));
          float m = max(a, mare);
          // ai bordi delle tappe sul mare si passa, senza giunture, allo stesso mare aperto che c'è intorno
          vec2 eb = min(vUvT, 1.0 - vUvT);
          float bordo = uOceano * (1.0 - smoothstep(0.0, 0.14, min(eb.x, eb.y * uDim.y / uDim.x)));
          if (uBordo > 0.0) m *= smoothstep(0.0, uBordo, min(eb.x, eb.y * uDim.y / uDim.x));
          if (m < 0.01 && bordo < 0.002) discard;
          vec3 V = normalize(cameraPosition - vMondo);
          float dist = length(cameraPosition - vMondo);
          // onde: due ottave del rumore 3D, più lisce da lontano
          vec2 p = vMondo.xz;
          float k = uOnde / (1.0 + dist * 0.02);
          vec3 o1 = texture(uRumore, vec3(p * 0.9, uTempo * 0.02)).rgb - 0.5;
          vec3 o2 = texture(uRumore, vec3(p * 3.1 + 0.3, uTempo * 0.035)).rgb - 0.5;
          vec3 N = normalize(vec3((o1.x + o2.y * 0.5) * k, 1.0, (o1.y + o2.x * 0.5) * k));
          float ndv = max(dot(N, V), 0.0);
          float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
          vec3 R = reflect(-V, N);
          vec3 cielo = mix(uOrizzonte, uZenit, smoothstep(0.0, 0.5, R.y));
          float sp = max(dot(R, uSoleDir), 0.0);
          vec3 spec = uColSoleA * (pow(sp, 900.0) * 30.0 + pow(sp, 60.0) * 0.9);
          vec3 col = cielo * fres + spec;
          float alfa = clamp(fres, 0.0, 1.0);
          float f = 1.0 - exp(-fogDensity * fogDensity * dist * dist);
          col = mix(col, fogColor * alfa, f);
          vec4 out4 = vec4(col * m, alfa * m);
          if (bordo > 0.002) {
            // stessa formula del mare aperto (tappe.js, creaOceano)
            vec3 oo = texture(uRumore, vec3(vMondo.xz * 0.05, uTempo * 0.02)).rgb - 0.5;
            float kk = 0.06 / (1.0 + dist * 0.004);
            vec3 NO = normalize(vec3(oo.x * kk, 1.0, oo.y * kk));
            float fo = 0.02 + 0.98 * pow(1.0 - max(dot(NO, V), 0.0), 5.0);
            vec3 RO = reflect(-V, NO);
            vec3 cO = mix(uFondo, mix(uOrizzonteO, uZenit, smoothstep(0.0, 0.5, RO.y)), fo);
            float so = max(dot(RO, uSoleDir), 0.0);
            cO += uColSoleA * (pow(so, 600.0) * 12.0 + pow(so, 40.0) * 0.5);
            cO = mix(cO, fogColor, f);
            out4 = mix(out4, vec4(cO, 1.0), bordo);
          }
          gl_FragColor = out4;
        }`,
    });
    const gp = new THREE.PlaneGeometry(W, D, 64, 64);
    gp.rotateX(-Math.PI / 2);
    if (o.curvatura) {
      const P = gp.attributes.position;
      for (let i = 0; i < P.count; i++) P.setY(i, -(P.getX(i) ** 2 + P.getZ(i) ** 2) / (2 * o.curvatura));
    }
    const pelo = new THREE.Mesh(gp, acqua);
    pelo.position.y = 0.002;
    pelo.renderOrder = 2;
    this.acqua = pelo;
    this.gruppo.add(pelo);
  }

  quota(x, z) {
    const { N, M, W, D } = this;
    const i = Math.round(THREE.MathUtils.clamp((x / W + 0.5) * N, 0, N)), j = Math.round(THREE.MathUtils.clamp((z / D + 0.5) * M, 0, M));
    return this.quote[j * (N + 1) + i];
  }

  punto(lon, lat, sopra = 0, out = new THREE.Vector3()) {
    const [x, z] = this.locale(lon, lat);
    out.set(x, Math.max(this.quota(x, z), 0) + sopra, z);
    this.gruppo.updateMatrixWorld(true);
    return out.applyMatrix4(this.gruppo.matrixWorld);
  }
}
