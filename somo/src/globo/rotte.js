// Le rotte aeree dirette (Roma e Milano → Cancún): archi di cerchio massimo alzati sopra il globo, con lo
// spessore costante sullo schermo. Si disegnano piano piano mentre la camera vola dall'Italia al Messico.
import * as THREE from 'three';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { R, punto, angolo, lungoArco } from './geo3d.js';

export function creaRotta(a, b, { n = 320, alto = 0.07, colore = new THREE.Color(2.3, 1.55, 0.95) } = {}) {
  const dist = angolo(a, b) * R;
  const centro = punto(lungoArco(a, b, 0.5).lon, lungoArco(a, b, 0.5).lat, 0);
  const arr = [], col = [];
  const p = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const f = i / n, g = lungoArco(a, b, f);
    // decollo e atterraggio dolci, poi la quota di crociera "da carta delle rotte"
    const h = Math.sin(Math.PI * f) ** 0.8 * alto * dist + 15;
    punto(g.lon, g.lat, h, p).sub(centro);
    arr.push(p.x, p.y, p.z);
    // la rotta si accende verso l'arrivo e si perde ben prima dell'orizzonte (da dove viene: l'Italia)
    const k = THREE.MathUtils.smoothstep(f, 0.7, 0.995) ** 2;
    col.push(k, k, k);
  }
  const linee = [];
  const gruppo = new THREE.Group();
  gruppo.position.copy(centro);
  // un filo sottilissimo continuo e sopra la puntinatura delle carte di volo: niente "raggio laser"
  const OPAC = [0.32, 1];
  for (const [larg, op, tratteggio] of [[1, OPAC[0], false], [2.4, OPAC[1], true]]) {
    const g = new LineGeometry();
    g.setPositions(arr);
    g.setColors(col);
    const m = new LineMaterial({
      color: colore, linewidth: larg, transparent: true, opacity: op, depthWrite: false,
      vertexColors: true, blending: THREE.AdditiveBlending,
      dashed: tratteggio, dashSize: 110, gapSize: 300,
    });
    const l = new Line2(g, m);
    if (tratteggio) l.computeLineDistances();
    l.frustumCulled = false;
    l.renderOrder = 7;
    gruppo.add(l);
    linee.push(l);
  }
  const rotta = {
    gruppo, n,
    progresso(f) { for (const l of linee) l.geometry.instanceCount = Math.max(0, Math.round(n * THREE.MathUtils.clamp(f, 0, 1))); },
    alfa(v) { linee.forEach((l, i) => { l.material.opacity = v * OPAC[i]; }); gruppo.visible = v > 0.002; },
    risoluzione(w, h) { for (const l of linee) l.material.resolution.set(w, h); },
    _alfa: 0,
  };
  rotta.progresso(0);
  rotta.alfa(0);
  return rotta;
}
