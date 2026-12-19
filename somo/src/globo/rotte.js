// Le rotte aeree dirette (Roma e Milano → Cancún): archi di cerchio massimo alzati sopra il globo, con lo
// spessore costante sullo schermo. Si disegnano piano piano mentre la camera vola dall'Italia al Messico.
import * as THREE from 'three';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { R, punto, angolo, lungoArco } from './geo3d.js';

export function creaRotta(a, b, { n = 320, alto = 0.07, colore = new THREE.Color(2.6, 1.3, 0.55) } = {}) {
  const dist = angolo(a, b) * R;
  const centro = punto(lungoArco(a, b, 0.5).lon, lungoArco(a, b, 0.5).lat, 0);
  const arr = [];
  const p = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const f = i / n, g = lungoArco(a, b, f);
    // decollo e atterraggio dolci, poi la quota di crociera "da carta delle rotte"
    const h = Math.sin(Math.PI * f) ** 0.8 * alto * dist + 15;
    punto(g.lon, g.lat, h, p).sub(centro);
    arr.push(p.x, p.y, p.z);
  }
  const linee = [];
  const gruppo = new THREE.Group();
  gruppo.position.copy(centro);
  for (const [larg, op, k] of [[7, 0.16, 0.8], [2.6, 1, 1]]) {
    const g = new LineGeometry();
    g.setPositions(arr);
    const m = new LineMaterial({ color: colore.clone().multiplyScalar(k), linewidth: larg, transparent: true, opacity: op, depthWrite: false });
    const l = new Line2(g, m);
    l.frustumCulled = false;
    l.renderOrder = 7;
    gruppo.add(l);
    linee.push(l);
  }
  const rotta = {
    gruppo, n,
    progresso(f) { for (const l of linee) l.geometry.instanceCount = Math.max(0, Math.round(n * THREE.MathUtils.clamp(f, 0, 1))); },
    alfa(v) { linee.forEach((l, i) => { l.material.opacity = v * (i ? 1 : 0.16); }); gruppo.visible = v > 0.002; },
    risoluzione(w, h) { for (const l of linee) l.material.resolution.set(w, h); },
    _alfa: 0,
  };
  rotta.progresso(0);
  rotta.alfa(0);
  return rotta;
}
