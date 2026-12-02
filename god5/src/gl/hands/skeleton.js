// Scheletro della mano, condiviso dal worker (geometria) e dalla scena (pose).
// Spazio mano: +X verso le dita, -Y lato palmo, +Z lato pollice (side = 1) / mignolo (side = -1).
// Unità: 1 ≈ lunghezza del palmo. Nessuna dipendenza: gira anche nel worker.

const FINGERS = [
  // knuckle, wrist (base del metacarpo), lunghezze falangi, raggi (base -> punta), apertura
  { knuckle: [0.4, 0.0, 0.29], wrist: [-0.42, 0.0, 0.12], lens: [0.4, 0.24, 0.19], r: [0.086, 0.077, 0.069, 0.064], spread: 0.07 },
  { knuckle: [0.44, 0.0, 0.095], wrist: [-0.44, 0.0, 0.04], lens: [0.44, 0.27, 0.2], r: [0.09, 0.08, 0.071, 0.066], spread: 0.0 },
  { knuckle: [0.4, 0.0, -0.1], wrist: [-0.43, 0.0, -0.05], lens: [0.41, 0.26, 0.19], r: [0.085, 0.076, 0.068, 0.063], spread: -0.08 },
  { knuckle: [0.31, 0.0, -0.27], wrist: [-0.4, 0.0, -0.13], lens: [0.32, 0.19, 0.16], r: [0.074, 0.065, 0.058, 0.054], spread: -0.2 },
];

const THUMB = {
  base: [-0.34, -0.05, 0.17],
  angle: 0.86, // radianti da +X verso +Z
  drop: -0.12, // inclinazione verso il palmo
  lens: [0.4, 0.29, 0.23],
  r: [0.13, 0.1, 0.09, 0.078],
};

export const BONE_COUNT = 16;

/**
 * Costruisce lo scheletro in posa di riferimento.
 * @param {{side?: number, child?: boolean}} opts  side=-1 specchia la mano; child = proporzioni da bambino
 */
export function buildSkeleton({ side = 1, child = false } = {}) {
  // mano di bambino: dita corte e paffute (niente "grissini"), palmo pieno
  const fl = child ? 0.7 : 1;
  const fr = child ? 1.32 : 1;
  const bones = [];
  const prims = []; // primitive: { a, b, r0, r1, bone, group }

  const z = (v) => [v[0], v[1], v[2] * side];

  // 0: radice (palmo + polso)
  bones.push({ parent: -1, head: [0, 0, 0], axis: [0, 0, -1] });

  FINGERS.forEach((f, fi) => {
    const s = f.spread * side;
    const dir = [Math.cos(s), 0, Math.sin(s)];
    const axis = [Math.sin(s), 0, -Math.cos(s)];
    const k = z(f.knuckle);
    // metacarpo nel palmo
    prims.push({ a: z(f.wrist), b: k, r0: 0.112, r1: 0.1, bone: 0, group: 'palm' });
    let head = k;
    let parent = 0;
    for (let j = 0; j < 3; j++) {
      const len = f.lens[j] * fl;
      const tail = [head[0] + dir[0] * len, head[1] + dir[1] * len, head[2] + dir[2] * len];
      const index = bones.length;
      bones.push({ parent, head, axis, finger: fi, joint: j });
      prims.push({ a: head, b: tail, r0: f.r[j] * fr, r1: f.r[j + 1] * fr, bone: index, group: 'f' + fi });
      parent = index;
      head = tail;
    }
  });

  // pollice
  {
    const a = THUMB.angle;
    const dir = norm([Math.cos(a), THUMB.drop, Math.sin(a) * side]);
    const motion = norm([0.1, -0.8, -0.6 * side]);
    const axis = norm(cross(dir, motion));
    let head = z(THUMB.base);
    let parent = 0;
    for (let j = 0; j < 3; j++) {
      const len = THUMB.lens[j] * (child ? 0.74 : 1);
      const tail = [head[0] + dir[0] * len, head[1] + dir[1] * len, head[2] + dir[2] * len];
      const index = bones.length;
      bones.push({ parent, head, axis, finger: 4, joint: j });
      prims.push({ a: head, b: tail, r0: THUMB.r[j] * fr, r1: THUMB.r[j + 1] * fr, bone: index, group: 'thumb' });
      parent = index;
      head = tail;
    }
  }

  // volumi del palmo: cuscinetto sotto le nocche, base del palmo, polso (che sfuma)
  prims.push({ a: z([0.33, -0.02, -0.25]), b: z([0.36, -0.02, 0.26]), r0: 0.085, r1: 0.09, bone: 0, group: 'palm' });
  prims.push({ a: z([-0.38, -0.01, -0.12]), b: z([-0.36, -0.03, 0.14]), r0: 0.12, r1: 0.13, bone: 0, group: 'palm' });
  // cuscinetto del mignolo (ipotenar): dà al palmo il suo incavo
  prims.push({ a: z([-0.33, -0.05, -0.17]), b: z([0.1, -0.04, -0.24]), r0: 0.1, r1: 0.084, bone: 0, group: 'palm' });
  // polso e avambraccio: più stretti del palmo, come in una mano vera
  prims.push({ a: [-0.42, 0, 0], b: [-1.6, 0.02, 0], r0: 0.2, r1: 0.23, bone: 0, group: 'palm' });

  return { bones, prims, side, child };
}

// Angoli delle articolazioni per una posa. curl 0 = mano aperta, 1 = pugno.
const FLEX_MAX = [1.45, 1.65, 1.05];
const FLEX_REST = [0.1, 0.14, 0.08];
const FINGER_BIAS = [1.0, 1.0, 1.06, 1.14];
const THUMB_MAX = [0.55, 0.7, 0.8];
const THUMB_REST = [0.05, 0.08, 0.1];

export function jointAngle(bone, pose) {
  if (bone.parent < 0) return 0;
  const j = bone.joint;
  if (bone.finger === 4) return THUMB_REST[j] + (pose.thumb || 0) * THUMB_MAX[j];
  const fingerCurl = (pose.curl || 0) * FINGER_BIAS[bone.finger] + (pose.fingers ? pose.fingers[bone.finger] : 0);
  return FLEX_REST[j] + fingerCurl * FLEX_MAX[j];
}

export function norm(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
export function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
