// Una costellazione unica per ogni sogno: stessa frase, stesso cielo.
// Le posizioni sono normalizzate (0..1, y verso il basso) nella fascia alta dello schermo.

export function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * @returns {{ stars: {x:number,y:number,mag:number}[], edges: [number, number][] }}
 */
export function makeConstellation(text, aspect = 1.6) {
  const rnd = seeded(hashString(text.trim().toLowerCase()) || 1);
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const count = Math.max(6, Math.min(13, words + 5));
  const stars = [];
  const minDist = 0.085;
  let guard = 0;
  while (stars.length < count && guard++ < 2000) {
    const x = 0.12 + rnd() * 0.76;
    const y = 0.09 + Math.pow(rnd(), 0.9) * 0.36;
    const ok = stars.every((s) => Math.hypot((s.x - x) * aspect, s.y - y) > minDist * Math.max(aspect, 1));
    if (ok) stars.push({ x, y, mag: 0.35 + Math.pow(rnd(), 2) * 0.65 });
  }
  // la stella più luminosa: il sogno stesso
  stars[Math.floor(rnd() * stars.length)].mag = 1;

  // albero ricoprente minimo (Prim): linee eleganti, senza incroci inutili
  const edges = [];
  const inTree = [0];
  const rest = new Set(stars.map((_, i) => i).slice(1));
  while (rest.size) {
    let best = null;
    for (const a of inTree)
      for (const b of rest) {
        const d = Math.hypot((stars[a].x - stars[b].x) * aspect, stars[a].y - stars[b].y);
        if (!best || d < best.d) best = { a, b, d };
      }
    edges.push([best.a, best.b]);
    inTree.push(best.b);
    rest.delete(best.b);
  }
  return { stars, edges };
}
