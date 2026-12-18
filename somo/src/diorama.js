// Un diorama: un blocco di territorio vero (rilievo e fondali dai dati di elevazione) tagliato come una fetta,
// che galleggia nel cielo. Sopra: terra, spiaggia e acqua trasparente sui fondali a gradini.
// Sui lati del taglio: la terra, gli strati di roccia calcarea e il volume dell'acqua. Sotto: una base d'inchiostro.
// Coordinate locali: x = est, y = alto, z = sud, in unità della scena; il blocco è centrato sull'origine.
import * as THREE from 'three';

const C = (h) => new THREE.Color(h);

/** Legge un'immagine in pixel e la campiona (bilineare) per u, v in [0, 1] (v = 0 a nord). */
export function campionatore(img) {
  const cv = document.createElement('canvas');
  cv.width = img.naturalWidth || img.width;
  cv.height = img.naturalHeight || img.height;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(img, 0, 0);
  const { data, width: w, height: h } = cx.getImageData(0, 0, cv.width, cv.height);
  return (u, v, canale = 0) => {
    const x = Math.min(w - 1.001, Math.max(0, u * (w - 1))), y = Math.min(h - 1.001, Math.max(0, v * (h - 1)));
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const p = (i, j) => data[((y0 + j) * w + (x0 + i)) * 4 + canale] / 255;
    return (p(0, 0) * (1 - fx) + p(1, 0) * fx) * (1 - fy) + (p(0, 1) * (1 - fx) + p(1, 1) * fx) * fy;
  };
}

/**
 * opz: {
 *   regione: [lon0, lat0, lon1, lat1], livello: { riquadro, altezza_max, profondita_max } (da mappe.json),
 *   dem, costa: funzioni di campionamento (rilievo-*.png, *.png), larghezza (unità), segmenti,
 *   scalaAltezza (unità per metro di quota), fondali: [[profondità m, quota y], …] a gradini,
 *   colori: { terra(h, dCosta) → THREE.Color, fondale(prof) → THREE.Color }, base (spessore sotto lo zero),
 * }
 */
export class Diorama {
  constructor(opz) {
    this.opz = opz;
    this.gruppo = new THREE.Group();
    const [lon0, lat0, lon1, lat1] = opz.regione;
    const latM = THREE.MathUtils.degToRad((lat0 + lat1) / 2);
    const kmX = (lon1 - lon0) * 111.32 * Math.cos(latM), kmZ = (lat1 - lat0) * 110.54;
    this.W = opz.larghezza;
    this.D = opz.larghezza * (kmZ / kmX);
    this.unitaPerKm = this.W / kmX;
    this.base = opz.base ?? 2;
    this._costruisci();
  }

  /** lon/lat → posizione locale (x, z) del blocco. */
  locale(lon, lat) {
    const [lon0, lat0, lon1, lat1] = this.opz.regione;
    return [((lon - lon0) / (lon1 - lon0) - 0.5) * this.W, ((lat1 - lat) / (lat1 - lat0) - 0.5) * this.D];
  }

  /** Campiona il terreno in un punto (u, v del blocco): quota y, terra 0..1, profondità, quota in metri. */
  _campiona(u, v) {
    const o = this.opz, [lon0, lat0, lon1, lat1] = o.regione, L = o.livello;
    const [R0, A0, R1, A1] = L.riquadro;
    const lon = lon0 + (lon1 - lon0) * u, lat = lat1 - (lat1 - lat0) * v;
    const uu = (lon - R0) / (R1 - R0), vv = (A1 - lat) / (A1 - A0);
    const sd = (o.costa(uu, vv, 0) - 0.5) * 2 * 6;                  // texel della mappa (+ terra, − mare)
    const terra = THREE.MathUtils.smoothstep(sd, -0.6, 0.6);
    const r = o.dem(uu, vv, 0), g = o.dem(uu, vv, 1);
    const h = r * r * L.altezza_max;
    const dKm = Math.max(0, sd) * this._kmPerTexel;
    // Dove i dati non hanno fondali (costa di Dzilam), la profondità cresce con la distanza dalla riva.
    const p = o.profondita ? o.profondita(Math.max(0, -sd) * this._kmPerTexel) : g * g * L.profondita_max;
    let fondo = 0, prec = 0;
    for (const [soglia, y] of o.fondali) {                          // gradini del fondale
      fondo += (y - prec) * THREE.MathUtils.smoothstep(p, soglia * 0.85, soglia * 1.15);
      prec = y;
    }
    fondo = Math.min(fondo, -0.03) - Math.min(0.04, Math.max(0, -sd) * 0.01);
    const alto = 0.04 + h * o.scalaAltezza;
    return { y: THREE.MathUtils.lerp(fondo, alto, terra), terra, h, p, dKm, sd };
  }

  _costruisci() {
    const o = this.opz, { W, D } = this, N = o.segmenti, M = Math.round(N * D / W);
    const L = o.livello;
    this._kmPerTexel = ((L.riquadro[2] - L.riquadro[0]) * 111.32 * Math.cos(THREE.MathUtils.degToRad((L.riquadro[1] + L.riquadro[3]) / 2))) / o.larghezzaMappa;

    // ── Superficie: terra e fondali, con i colori ai vertici.
    const pos = new Float32Array((N + 1) * (M + 1) * 3), col = new Float32Array((N + 1) * (M + 1) * 3);
    const quote = new Float32Array((N + 1) * (M + 1));
    this.campioni = [];
    const c = new THREE.Color();
    for (let j = 0; j <= M; j++) {
      for (let i = 0; i <= N; i++) {
        const k = j * (N + 1) + i, u = i / N, v = j / M;
        const s = this._campiona(u, v);
        pos.set([(u - 0.5) * W, s.y, (v - 0.5) * D], k * 3);
        quote[k] = s.y;
        c.copy(o.colori.fondale(s.p)).lerp(o.colori.terra(s.h, s.dKm), s.terra);
        col.set([c.r, c.g, c.b], k * 3);
      }
    }
    const idx = [];
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i, b = a + 1, cc = a + N + 1, d = cc + 1;
      idx.push(a, cc, b, b, cc, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    this.superficie = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
    this.superficie.receiveShadow = true;
    this.superficie.castShadow = true;
    this.gruppo.add(this.superficie);
    this.quote = quote; this.N = N; this.M = M;

    // ── Lati del taglio: terra, strati di calcare, base d'inchiostro; e il volume dell'acqua.
    const bordo = [];                                               // giro del perimetro: [x, z, quota, nx, nz]
    for (let i = 0; i <= N; i++) bordo.push([i, 0, 0, -1]);          // nord
    for (let j = 0; j <= M; j++) bordo.push([N, j, 1, 0]);           // est
    for (let i = N; i >= 0; i--) bordo.push([i, M, 0, 1]);           // sud
    for (let j = M; j >= 0; j--) bordo.push([0, j, -1, 0]);          // ovest
    const B = -this.base;
    const strati = o.strati || [
      { fino: -0.12, colore: '#7B5B3D', segue: true },               // terra
      { fino: -0.55, colore: '#E6DAC0' },                             // calcare
      { fino: -0.62, colore: '#C9B999' },
      { fino: -1.15, colore: '#E0D2B5' },
      { fino: -1.22, colore: '#C9B999' },
      { fino: B + 0.3, colore: '#DCCDAE' },
      { fino: B, colore: '#14202A' },                                 // base
    ];
    const lp = [], lc = [], ap = [];
    const quad = (arr, colArr, x0, z0, x1, z1, ya0, ya1, yb0, yb1, colore) => {
      // ya = alto, yb = basso, per i due estremi del segmento
      if (ya0 - yb0 < 1e-4 && ya1 - yb1 < 1e-4) return;
      arr.push(x0, ya0, z0, x0, yb0, z0, x1, ya1, z1, x1, ya1, z1, x0, yb0, z0, x1, yb1, z1);
      if (colArr) for (let q = 0; q < 6; q++) colArr.push(colore.r, colore.g, colore.b);
    };
    const xz = (i, j) => [(i / N - 0.5) * W, (j / M - 0.5) * D];
    for (let s = 0; s < bordo.length - 1; s++) {
      const [i0, j0] = bordo[s], [i1, j1] = bordo[s + 1];
      if (i0 === i1 && j0 === j1) continue;
      const [x0, z0] = xz(i0, j0), [x1, z1] = xz(i1, j1);
      const t0 = quote[j0 * (N + 1) + i0], t1 = quote[j1 * (N + 1) + i1];
      let a0 = t0, a1 = t1;
      for (const st of strati) {
        const b0 = st.segue ? t0 + st.fino : Math.min(a0, st.fino), b1 = st.segue ? t1 + st.fino : Math.min(a1, st.fino);
        // sotto il mare lo strato superficiale è sabbia del fondale
        const colore = C(st.segue && Math.max(t0, t1) < 0.02 ? '#D9CBA8' : st.colore);
        quad(lp, lc, x0, z0, x1, z1, a0, a1, b0, b1, colore);
        a0 = b0; a1 = b1;
      }
      // acqua: dal fondale fino a zero
      quad(ap, null, x0, z0, x1, z1, 0, 0, Math.min(t0, 0), Math.min(t1, 0));
    }
    const gl = new THREE.BufferGeometry();
    gl.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    gl.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3));
    gl.computeVertexNormals();
    this.lati = new THREE.Mesh(gl, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide }));
    this.lati.receiveShadow = true;
    this.gruppo.add(this.lati);

    const fondo = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ color: '#14202A', roughness: 1 }));
    fondo.rotation.x = Math.PI / 2;
    fondo.position.y = B;
    this.gruppo.add(fondo);

    // Acqua: superficie e pareti, trasparenti (si vedono i gradini del fondale e il volume nel taglio).
    this.acquaMat = new THREE.MeshStandardMaterial({
      color: o.acqua || '#3E9C97', transparent: true, opacity: 0.62, roughness: 0.18, metalness: 0, depthWrite: false,
    });
    const pelo = new THREE.Mesh(new THREE.PlaneGeometry(W, D), this.acquaMat);
    pelo.rotation.x = -Math.PI / 2;
    pelo.renderOrder = 2;
    this.gruppo.add(pelo);
    const ga = new THREE.BufferGeometry();
    ga.setAttribute('position', new THREE.Float32BufferAttribute(ap, 3));
    ga.computeVertexNormals();
    this.pareteAcqua = new THREE.Mesh(ga, new THREE.MeshStandardMaterial({
      color: o.acquaLato || '#2F7F7B', transparent: true, opacity: 0.78, roughness: 0.3, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.pareteAcqua.renderOrder = 3;
    this.gruppo.add(this.pareteAcqua);
  }

  /** Quota della superficie in un punto locale (x, z). */
  quota(x, z) {
    const { N, M, W, D } = this;
    const i = Math.round(THREE.MathUtils.clamp((x / W + 0.5) * N, 0, N)), j = Math.round(THREE.MathUtils.clamp((z / D + 0.5) * M, 0, M));
    return this.quote[j * (N + 1) + i];
  }

  /** Punto del mondo per un lon/lat sul blocco (sulla superficie, più un'altezza). */
  punto(lon, lat, sopra = 0, out = new THREE.Vector3()) {
    const [x, z] = this.locale(lon, lat);
    out.set(x, Math.max(this.quota(x, z), 0) + sopra, z);
    this.gruppo.updateMatrixWorld(true);
    return out.applyMatrix4(this.gruppo.matrixWorld);
  }
}
