/* The mountain, as numbers: how high the snow is anywhere, and what stands on it. No drawing here, so the bot can ski it too.
 * x is sideways, s is the distance down the mountain, y is height. The same seed always gives the same mountain. */
export const SEG = 40, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
export const random = seed => { let a = (seed ^ 0x9e3779b9) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const hash = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b) * 2 - 1; }

/** half-width of the run, how much it bends, bumps, and what grows there */
export const KINDS = {
  bowl: { name: 'Summit bowl', w: 30, bump: 1.1, trees: 1, side: 3, rocks: 5, kick: 0.5, logs: 0 }, forest: { name: 'Old forest', w: 25, bump: 0.8, trees: 15, side: 26, rocks: 1, kick: 0.22, logs: 0.35 },
  resort: { name: 'Ski village', w: 23, bump: 0.45, trees: 3, side: 12, rocks: 0, kick: 0.42, logs: 0, gates: 0.75, roofs: 0.3, fence: 0.5, lift: 1 }, cliffs: { name: 'The steps', w: 27, bump: 1, trees: 3, side: 9, rocks: 5, kick: 0.15, logs: 0, cliff: 1 },
  gully: { name: 'The gully', w: 11, bump: 0.7, trees: 1, side: 10, rocks: 2, kick: 0.3, logs: 0.6 }, glades: { name: 'Birch glades', w: 28, bump: 1, trees: 8, side: 18, rocks: 2, kick: 0.4, logs: 0.25 },
};
const TOUR = ['bowl', 'forest', 'resort', 'cliffs', 'gully', 'glades'];

/** opts: kinds (order of sections), length (where the run ends), gates (always gates), hard 0..1 */
export function makeWorld(seed, opts = {}) {
  const r0 = random(seed), ph = [r0() * 6.28, r0() * 6.28, r0() * 6.28, r0() * 6.28, r0() * 6.28], off = r0() * 5000 | 0, sections = [], cliffs = [], segs = new Map(), W = { seed, opts, sections, cliffs };
  const kindAt = n => (opts.kinds ? opts.kinds[n % opts.kinds.length] : n < TOUR.length ? TOUR[n] : TOUR[random(seed * 31 + n)() * TOUR.length | 0]);
  function grow(s) { while (!sections.length || sections[sections.length - 1].end < s + 200) { const n = sections.length, last = sections[n - 1], at = last ? last.end : -400; let k = kindAt(n); if (last && k === last.kind && !opts.kinds) k = TOUR[(TOUR.indexOf(k) + 1) % TOUR.length]; const r = random(seed * 17 + n * 101), len = (n ? 380 + r() * 200 : 840), sec = { n, kind: k, K: KINDS[k], at, end: at + len }; sections.push(sec);
    if (sec.K.cliff) for (let c = at + 90; c < sec.end - 50; c += 105 + r() * 60) cliffs.push({ s: c, h: 3.5 + r() * 3.5 }); else if (n && r() < 0.35) cliffs.push({ s: at + len * 0.5, h: 2.5 + r() * 2 }); } }
  W.section = s => { grow(s); let i = sections.length - 1; while (i > 0 && sections[i].at > s) i--; return sections[i]; };
  /** A setting of the sections, blended where two of them meet. */
  const blend = (s, q) => { const a = W.section(s), k = smooth(a.end - 70, a.end, s); return k > 0 ? mix(a.K[q], W.section(a.end + 1).K[q], k) : a.K[q]; };
  W.center = s => 34 * Math.sin(s / 290 + ph[0]) + 13 * Math.sin(s / 121 + ph[1]); W.width = s => blend(s, 'w') + 3 * Math.sin(s / 90 + ph[2]);
  /** A line that is always free of trees and rocks. */
  W.line = s => { const w = W.width(s); return W.center(s) + w * 0.5 * Math.sin(s / 58 + ph[3]) * Math.sin(s / 171 + ph[4]) + Math.min(3, w * 0.16) * Math.sin(s / 31 + ph[1]); };
  const fall = s => { let y = -0.365 * s - 4.6 * Math.sin(s / 63 + ph[2]) - 1.5 * Math.sin(s / 25 + ph[3]); for (let i = 0; i < cliffs.length; i++) { const c = cliffs[i]; if (c.s > s + 1) break; y -= c.h * smooth(c.s, c.s + 3.4, s); } return y; };
  /** Height of the snow. */
  W.height = (x, s) => { grow(s); const c = x - W.center(s), d = Math.abs(c) - W.width(s), b = blend(s, 'bump'), n = noise(x / 15 + off, s / 17) * 0.75 * b + noise(x / 6.1, s / 7.3 + off) * 0.17 * b; let wall = 0; if (d > -6) { const q = d + 6; wall = q < 26 ? q * q * 0.0185 : 12.5 + (q - 26) * 0.96; if (q > 12) wall += (noise(x / 22 + off, s / 26) * 4 + noise(x / 8, s / 9) * 1.4) * smooth(12, 34, q); } return fall(s) + n + wall; };

  // ---- things on the snow, 40 m at a time ----
  W.objects = i => {
    if (segs.has(i)) return segs.get(i); const s0 = i * SEG, out = []; segs.set(i, out); if (segs.size > 60) segs.delete(segs.keys().next().value); const r = random(seed * 7919 + i * 613), sec = W.section(s0 + 20), K = sec.K, hard = opts.hard ?? clamp(s0 / 6000, 0, 1), start = s0 < 70, end = opts.length && s0 > opts.length - 45, room = mix(5.2, 3.5, hard);
    const add = (k, x, s, r, h, more) => { const o = { k, x, s, r, h, y: W.height(x, s), rot: more && more.rot != null ? more.rot : r * 40 % 6.28, ...more }; out.push(o); return o; }, free = (x, s, q) => out.every(o => o.k === 'flag' || Math.hypot(o.x - x, o.s - s) > q + (o.w ? o.w / 2 + 2 : o.r)) && cliffs.every(c => s < c.s - 5 || s > c.s + 14);
    let ramp = null; const place = () => { const s = s0 + 6 + r() * 18; return s; };
    if (!start && !end) {
      if (K.roofs && r() < K.roofs && i % 2) { const s = place(), x = W.line(s) + (r() - 0.5) * 9; if (free(x, s, 8)) ramp = add('roof', x, s, 4, 3.3, { w: 8.4, len: 11, rot: 0 }); }
      else if (r() < K.kick) { const s = place(), x = W.line(s) + (r() - 0.5) * 5; if (free(x, s, 5)) ramp = add('kicker', x, s, 2, 1.55 + r() * 0.75, { w: 5.4, len: 8, rot: 0 }); }
      if (ramp) ramp.y = W.height(ramp.x, ramp.s); // the lip
      if (K.gates || opts.gates) if (!ramp && (opts.gates || r() < K.gates)) { const s = s0 + 14, x = W.line(s) + (r() - 0.5) * (opts.gates ? 11 : 6); add('gate', x, s, 0.1, 1.6, { w: opts.gates ? 7.5 : 7, id: i, red: i % 2 }); }
      if (!ramp && r() < K.logs) { const s = place(), x = W.line(s) + (r() - 0.5) * 7; if (free(x, s, 6)) add('log', x, s, 0.4, 0.62, { w: 7 + r() * 4, rot: (r() - 0.5) * 0.24 }); }
      if (K.fence && r() < K.fence) { const side = r() < 0.5 ? -1 : 1, s = s0 + 20, x = W.line(s) + side * (7 + r() * 5); if (free(x, s, 4)) add('fence', x, s, 0.4, 1.15, { w: 7, rot: (r() - 0.5) * 0.5 }); }
      const put = (k, n, f) => { for (let q = 0; q < n; q++) { const s = s0 + r() * SEG, w = W.width(s), x = W.center(s) + (r() * 2 - 1) * w, o = f(); if (Math.abs(x - W.line(s)) < room + o.r || (ramp && s > ramp.s - 16 && s < ramp.s + 34 && Math.abs(x - ramp.x) < 6.5) || !free(x, s, 2.2 + o.r)) continue; add(k, x, s, o.r, o.h, o); } };
      put('rock', K.rocks * mix(0.7, 1.3, hard), () => { const q = 0.7 + r() * 1.5; return { r: q, h: q * 0.95, v: r() * 3 | 0, rot: r() * 6.28 }; }); put('tree', K.trees * mix(0.75, 1.35, hard), () => { const q = 0.75 + r() * 0.75; return { r: 0.34 * q + 0.12, h: 9 * q, scl: q, v: sec.kind === 'glades' ? 3 : r() * 3 | 0, rot: r() * 6.28 }; });
      // flags to collect: along the free line, or in an arc over a jump
      if (ramp) for (let q = 0; q < 6; q++) { const s = ramp.s + 5 + q * 4.2; add('flag', ramp.x, s, 0.5, 1, { up: ramp.h + 0.9 + Math.sin((q + 1.5) / 7 * Math.PI) * 1.9 }); }
      else if (r() < 0.55) { const n = 5 + r() * 4 | 0, o = r() < 0.3 ? (r() < 0.5 ? -1 : 1) * room * 0.75 : 0; for (let q = 0; q < n; q++) { const s = s0 + 5 + q * 4.2; if (cliffs.some(c => Math.abs(s - c.s - 3) < 7)) continue; const x = W.line(s) + o; if (out.every(b => b.k === 'flag' || b.k === 'gate' || Math.hypot(b.x - x, b.s - s) > (b.w ? b.w / 2 + 1 : b.r + 0.8))) add('flag', x, s, 0.5, 1, { up: 0 }); } }
    }
    // beyond the run: forest on the walls, village huts and the lift line. Nothing here is in the way.
    for (const side of [-1, 1]) { for (let q = 0; q < K.side; q++) { const s = s0 + r() * SEG, d = 3 + r() ** 1.5 * 52, x = W.center(s) + side * (W.width(s) + d), z = 0.8 + r() * 0.9; add('tree', x, s, 0.4 * z, 9 * z, { scl: z, v: sec.kind === 'glades' && r() < 0.6 ? 3 : r() * 3 | 0, rot: r() * 6.28 }); } if (r() < (K.rocks ? 0.8 : 0.2)) { const s = s0 + r() * SEG, q = 1.5 + r() * 3.5; add('rock', W.center(s) + side * (W.width(s) + 8 + r() * 25), s, q, q, { v: r() * 3 | 0, rot: r() * 6.28 }); } if (K.lift && r() < 0.5) { const s = s0 + 20; add('hut', W.center(s) + side * (W.width(s) + 7 + r() * 6), s, 4.5, 6, { rot: side * -0.5 + (r() - 0.5) * 0.7, v: r() * 2 | 0 }); } }
    if (K.lift && i % 2 === 0) add('pylon', W.center(s0) + W.width(s0) + 2.5, s0, 0.5, 11, { rot: 0 });
    if (end && s0 <= opts.length && s0 + SEG > opts.length) add('finish', W.center(opts.length), opts.length, 0, 6, { w: W.width(opts.length) * 2 - 6, rot: 0 });
    return out;
  };
  /** Height you can ski on: snow, or a ramp on top of it. */
  W.ground = (x, s) => { const g = W.height(x, s); for (let i = Math.floor((s - 12) / SEG); i <= Math.floor((s + 12) / SEG); i++) for (const o of W.objects(i)) if (o.len) { const d = o.s - s; if (d >= 0 && d < o.len && Math.abs(x - o.x) < o.w / 2) { const k = 1 - d / o.len, top = mix(W.height(o.x, o.s - o.len), o.y + o.h, k * (o.k === 'roof' ? 1 : 0.35 + 0.65 * k)); return Math.max(g, top); } } return g; };
  return W;
}
