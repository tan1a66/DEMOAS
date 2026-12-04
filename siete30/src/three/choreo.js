// Coreografía: para cada herramienta, una pista de poses ligadas al scroll.
// x, y en coordenadas normalizadas de la ventana (−1..1, y hacia arriba), z en unidades de mundo
// (0 = plano de enfoque, negativo = más lejos y más desenfocado) y s = escala relativa.
// Las poses pueden ser funciones del contexto (tiempo, scroll, foco de la sección Servicios…).

export const TOOL_SIZE = {
  scissors: 3.0,
  roundBrush: 2.5,
  tailComb: 2.6,
  dryer: 2.2,
  colorBrush: 2.3,
  polish: 1.45,
  mist: 1.85,
  extension: 2.9,
};

export const IDS_DESKTOP = ['scissors', 'extension', 'polish', 'colorBrush', 'roundBrush', 'dryer', 'tailComb', 'mist'];
// Móvil: como máximo 4 a la vez en pantalla (el atomizador solo aparece en Servicios)
export const IDS_MOBILE = ['scissors', 'extension', 'polish', 'colorBrush', 'mist'];

export const CUT_Z = 2.2; // profundidad de las tijeras durante el corte de la intro
export const CUT_S = 1.05;

const TAU = Math.PI * 2;
export const ease = {
  linear: (t) => t,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  out: (t) => 1 - (1 - t) ** 3,
  in: (t) => t * t * t,
};

const P = (x, y, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => ({ x, y, z, rx, ry, rz, s });
const lerp = (a, b, t) => a + (b - a) * t;
export const lerpPose = (a, b, t) => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  z: lerp(a.z, b.z, t),
  rx: lerp(a.rx, b.rx, t),
  ry: lerp(a.ry, b.ry, t),
  rz: lerp(a.rz, b.rz, t),
  s: lerp(a.s, b.s, t),
  still: lerp(+(a.still || 0), +(b.still || 0), t),
  open: lerp(a.open ?? 0.36, b.open ?? 0.36, t),
});

const resolve = (pose, ctx) => (typeof pose === 'function' ? pose(ctx) : pose);

export const evalTrack = (track, ctx) => {
  const s = ctx.scroll;
  let i = 0;
  while (i < track.length - 1 && s >= track[i + 1].at) i++;
  const a = track[i];
  if (i === track.length - 1 || s <= a.at) return resolve(a.pose, ctx);
  const b = track[i + 1];
  if (b.jump) return resolve(a.pose, ctx);
  const t = (s - a.at) / Math.max(1, b.at - a.at);
  return lerpPose(resolve(a.pose, ctx), resolve(b.pose, ctx), (b.ease || ease.inOut)(t));
};

// Punto de un rectángulo del documento → coordenadas normalizadas actuales
const anchor = (rect, ax, ay, ctx) => {
  const px = rect.x + ax * rect.w;
  const py = rect.y + ay * rect.h - ctx.scroll;
  return { x: (px / ctx.view.w) * 2 - 1, y: 1 - (py / ctx.view.h) * 2 };
};

// ——— Escritorio ———
const HERO_D = {
  scissors: { ...P(0.6, 0.2, 0.9, 0.12, 0.28, -0.6, 1.0), open: 0.42 },
  extension: P(0.97, -0.02, 0.1, 0.08, 0.45, 0.14, 0.92),
  polish: P(0.8, -0.56, 0.6, 0.22, -0.55, 0.16, 0.66),
  colorBrush: P(0.3, -0.7, 1.7, 0.3, 0.4, 0.98, 0.6),
  roundBrush: P(0.88, 0.58, -1.7, 0.42, 0.2, -0.78, 0.8),
  dryer: P(0.66, -0.3, -3.2, 0.25, -0.75, 0.1, 0.85),
  tailComb: P(0.24, 0.7, -2.4, 0.2, 0.3, -1.05, 0.86),
  mist: P(0.06, -0.98, -4.2, 0.2, 0.4, -0.3, 0.62),
};
// Servicios: la herramienta enfocada al centro; el resto, aparcadas lejos y desenfocadas
const CENTER_D = { x: 0.36, y: -0.02, z: 1.1, s: 1.12 };
const ROT = {
  colorBrush: [0.22, 0.42, -0.48],
  extension: [0.08, 0.35, 0.06],
  mist: [0.12, -0.35, -0.1],
  scissors: [0.08, 0.22, -0.49],
  polish: [0.26, -0.45, 0.12],
  roundBrush: [0.3, 0.3, -0.6],
  dryer: [0.2, -0.6, 0.1],
  tailComb: [0.2, 0.3, -0.5],
};
const PARK_D = {
  scissors: P(0.97, 0.8, -4.2, 0.2, 0.4, -0.9, 0.55),
  polish: P(0.9, -0.84, -3.6, 0.3, -0.4, 0.3, 0.6),
  roundBrush: P(0.6, 0.94, -4.8, 0.4, 0.2, -1.1, 0.6),
  dryer: P(1.06, 0.12, -5.4, 0.2, -0.8, 0.2, 0.62),
  colorBrush: P(0.74, -0.98, -4.4, 0.3, 0.4, 1.2, 0.58),
  tailComb: P(0.42, -1.02, -5.2, 0.2, 0.3, -1.3, 0.6),
  extension: P(1.02, -0.42, -4.4, 0.1, 0.4, 0.2, 0.58),
  mist: P(0.58, 0.86, -4.8, 0.2, -0.3, -0.2, 0.6),
};

// ——— Móvil ———
const HERO_M = {
  scissors: { ...P(0.04, 0.64, 0.7, 0.12, 0.3, -0.52, 0.5), open: 0.42 },
  extension: P(0.74, 0.58, -0.5, 0.08, -0.35, -0.1, 0.46),
  polish: P(-0.7, 0.56, 0.3, 0.2, -0.5, 0.2, 0.32),
  colorBrush: P(-0.34, 0.4, -1.8, 0.3, 0.4, 0.9, 0.34),
  mist: P(0.0, 2.6, -2, 0, 0, 0, 0.4),
};
const CENTER_M = { x: 0.0, y: 0.36, z: 0.9, s: 0.7 };
const PARK_M = {
  scissors: P(-0.6, 2.4, -3, 0, 0.4, -0.6, 0.5),
  extension: P(0.6, 2.4, -3, 0, 0.4, 0.2, 0.5),
  polish: P(-0.4, 2.4, -3, 0, 0.4, 0.2, 0.4),
  colorBrush: P(0.4, 2.4, -3, 0, 0.4, 0.9, 0.4),
  mist: P(0.0, 2.4, -3, 0, 0.4, 0, 0.4),
};

export const buildTracks = (L, ids) => {
  const { mobile, vh } = L;
  const HERO = mobile ? HERO_M : HERO_D;
  const PARK = mobile ? PARK_M : PARK_D;
  const CENTER = mobile ? CENTER_M : CENTER_D;
  const tracks = {};

  // Pose en Servicios según el peso de foco (0 aparcada → 1 al centro), con un arco en el vuelo
  const svcPose = (id) => (ctx) => {
    const w = ctx.focus[id] || 0;
    const [rx, ry, rz] = ROT[id];
    const c = { x: CENTER.x, y: CENTER.y, z: CENTER.z, rx, ry: ry + Math.sin(ctx.t * 0.32) * 0.28, rz, s: CENTER.s, open: 0.5 };
    const p = PARK[id];
    const k = ease.inOut(Math.min(1, Math.max(0, w)));
    const pose = lerpPose(p, c, k);
    const arc = Math.sin(k * Math.PI);
    pose.y += arc * (mobile ? 0.08 : 0.18);
    pose.z += arc * 0.8;
    pose.ry += (1 - k) * 1.6;
    return pose;
  };
  const svcIn = L.svc.start;
  const svcOut = L.svc.end;
  const away = (id) => (ctx) => {
    const p = svcPose(id)(ctx);
    return { ...p, y: p.y + 2.6, z: p.z - 2, rz: p.rz + 0.8 };
  };

  // Círculo final alrededor del botón "Reserva tu cita"
  const N = ids.length;
  const ring = (k, spread) => (ctx) => {
    const a = anchor(L.button, 0.5, 0.5, ctx);
    const th = (k / N) * TAU + ctx.t * 0.07 + (spread > 1 ? 0.7 : 0);
    const R = Math.min(L.vw, vh) * (mobile ? 0.44 : 0.37) * spread;
    const ry = mobile ? 0.62 : 0.66;
    return {
      x: a.x + ((Math.cos(th) * R) / L.vw) * 2,
      y: a.y + ((Math.sin(th) * R * ry) / vh) * 2,
      z: (spread > 1 ? -3.5 : 0) + Math.sin(th) * 0.8,
      rx: 0.3,
      ry: ctx.t * 0.12 + k,
      rz: th + Math.PI / 2,
      s: (mobile ? 0.34 : 0.46) * (spread > 1 ? 0.7 : 1),
      open: 0.3,
    };
  };
  const finalIn = Math.min(L.final.y - vh * 0.12, L.maxScroll - 4);

  for (const id of ids) {
    const k = ids.indexOf(id);
    const hero = HERO[id];
    const track = [
      { at: 0, pose: hero },
      // el hero se va: las herramientas suben un poco antes de ordenarse para Servicios
      { at: svcIn - vh * 0.55, pose: { ...hero, y: hero.y + 0.25, z: hero.z - 0.3 }, ease: ease.inOut },
      { at: svcIn, pose: svcPose(id), ease: ease.inOut },
      { at: svcOut, pose: svcPose(id) },
      { at: svcOut + vh * 0.9, pose: away(id), ease: ease.in },
      { at: L.final.y - vh * 1.1, pose: ring(k, 2.8), jump: true },
      { at: finalIn, pose: ring(k, 1), ease: ease.out },
    ];
    track.sort((a, b) => a.at - b.at);
    tracks[id] = track;
  }
  return tracks;
};

export const heroPose = (id, mobile) => (mobile ? HERO_M : HERO_D)[id];
