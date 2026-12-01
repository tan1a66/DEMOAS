// Worker: calcola le nuvole di punti delle mani fuori dal thread principale,
// così il contatore del preloader resta fluido.
import { buildSkeleton } from './skeleton.js';
import { sampleHand } from './sampleHand.js';

self.onmessage = (event) => {
  const results = event.data.jobs.map((job) => {
    const data = sampleHand(buildSkeleton(job), job.count, job.seed);
    // copie compatte (le subarray condividono il buffer originale)
    return {
      id: job.id,
      count: data.count,
      position: data.position.slice(),
      normal: data.normal.slice(),
      bones: data.bones.slice(),
      weight: data.weight.slice(),
      rand: data.rand.slice(),
      fade: data.fade.slice(),
    };
  });
  const transfer = [];
  results.forEach((r) => transfer.push(r.position.buffer, r.normal.buffer, r.bones.buffer, r.weight.buffer, r.rand.buffer, r.fade.buffer));
  self.postMessage({ results }, transfer);
};
