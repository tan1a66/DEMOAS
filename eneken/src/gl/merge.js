// Unisce le mesh statiche che condividono lo stesso materiale in una sola: stessa immagine, molte meno chiamate
// di disegno (l'edificio della storia ne aveva centinaia: una per ogni tavola, scaffale, ceppo).
// I materiali lavorano in coordinate del mondo (vWPos), quindi l'unione non cambia nulla di quel che si vede.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// inverte l'ordine dei vertici dei triangoli (serve quando la trasformazione ha scala negativa: lo specchio)
function flipWinding(g) {
  if (g.index) {
    const a = g.index.array;
    for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; }
    g.index.needsUpdate = true;
    return;
  }
  for (const name of Object.keys(g.attributes)) {
    const at = g.attributes[name], s = at.itemSize, a = at.array;
    for (let v = 0; v + 2 < at.count; v += 3) for (let k = 0; k < s; k++) {
      const i1 = (v + 1) * s + k, i2 = (v + 2) * s + k, t = a[i1]; a[i1] = a[i2]; a[i2] = t;
    }
    at.needsUpdate = true;
  }
}

export function mergeStatic(root, keep = new Set()) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const buckets = new Map();
  const kept = (o) => { for (let p = o; p && p !== root; p = p.parent) if (keep.has(p)) return true; return false; };
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.children.length || !o.visible) return;
    if (Array.isArray(o.material) || o.material.transparent || kept(o)) return;
    const g = o.geometry;
    if (g.morphAttributes && Object.keys(g.morphAttributes).length) return;
    const sig = Object.keys(g.attributes).sort().map((n) => n + g.attributes[n].itemSize + (g.attributes[n].normalized ? 'n' : '')).join(',');
    const key = `${o.material.uuid}|${sig}|${g.index ? 'i' : 'n'}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}|${o.renderOrder}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(o);
  });
  let before = 0, after = 0;
  for (const list of buckets.values()) {
    before += list.length;
    if (list.length < 2) { after += list.length; continue; }
    const geos = list.map((o) => {
      const m = inv.clone().multiply(o.matrixWorld);
      const g = o.geometry.clone();
      for (const n of Object.keys(g.attributes)) if (g.attributes[n].isInterleavedBufferAttribute) g.setAttribute(n, g.attributes[n].clone());
      g.applyMatrix4(m);
      if (m.determinant() < 0) flipWinding(g);
      g.clearGroups();
      return g;
    });
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) { after += list.length; continue; }
    const first = list[0];
    const mesh = new THREE.Mesh(merged, first.material);
    mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow; mesh.renderOrder = first.renderOrder;
    mesh.name = 'merged:' + (first.material.name || first.material.type);
    for (const o of list) o.removeFromParent();
    root.add(mesh);
    after += 1;
  }
  return { before, after };
}
