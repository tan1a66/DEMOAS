// Worker: costruisce le due sculture (mesh) e la loro polvere fuori dal thread principale,
// così il contatore del preloader resta fluido.
import { buildSkeleton } from './skeleton.js';
import { createField } from './field.js';
import { meshHand } from './meshHand.js';
import { sampleHand } from './sampleHand.js';

export function buildHands(jobs) {
  const out = {};
  for (const job of jobs) {
    const skeleton = buildSkeleton(job);
    const field = createField(skeleton);
    out[job.id] = { mesh: meshHand(skeleton, job.cell, field), dust: sampleHand(skeleton, job.dust, job.seed, field) };
  }
  return out;
}

if (typeof self !== 'undefined' && typeof window === 'undefined') {
  self.onmessage = (event) => {
    const result = buildHands(event.data.jobs);
    const transfer = [];
    for (const hand of Object.values(result))
      for (const part of [hand.mesh, hand.dust])
        for (const v of Object.values(part)) if (ArrayBuffer.isView(v)) transfer.push(v.buffer);
    self.postMessage({ result }, [...new Set(transfer)]);
  };
}
