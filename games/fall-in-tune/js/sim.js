/* The rules, without any picture: how the marble flies and bounces, and how close a run came to the song.
   Everything is exact and repeatable: the line you see while building, the run you hear and the points use the same function. */
export const G = 14, R = 0.14, WIDE = 4.6;          // gravity, marble radius, half the width between the side rails
export const E = 0.8;
const SLIP = 0.985, RAIL = 0.72, STEP = 1 / 240;
export const START = { x: 0, y: 0 };
/** Low notes are long, high ones short, like real bars. */
export const sizeOf = midi => 0.735 - 0.225 * Math.min(1, Math.max(0, (midi - 55) / 29));
export const THICK = 0.12;                            // half the thickness of a piece that is 1 m long
export const SOUND = 0.9;                             // softer touches make no note

const seg = (p, len) => { const l = len / 2 - THICK * len, c = Math.cos(p.a) * l, s = Math.sin(p.a) * l; return [p.x - c, p.y - s, p.x + c, p.y + s]; };
export function prepare(pieces) { return pieces.map(p => { const len = p.len || sizeOf(p.midi), q = seg(p, len); return { p, len, h: THICK * len, ax: q[0], ay: q[1], bx: q[2], by: q[3], r: len / 2 + R + 0.05 }; }); }
function near(b, x, y) { const dx = b.bx - b.ax, dy = b.by - b.ay, t = Math.max(0, Math.min(1, ((x - b.ax) * dx + (y - b.ay) * dy) / (dx * dx + dy * dy || 1))); return [b.ax + dx * t, b.ay + dy * t]; }
const gap = (b, x, y) => { const q = near(b, x, y); return Math.hypot(x - q[0], y - q[1]) - b.h - R; };

/**
 * Lets the marble go. `pieces`: [{x, y, a, midi, kind}], `opt.until` seconds, `opt.floor` lowest y, `opt.blocks` silent beams.
 * Returns { hits: [{t, i, x, y, v, nx, ny}], legs: [{t, x, y, vx, vy}], end, why }. Between two legs the flight is an exact parabola.
 */
export function run(pieces, { until = 30, floor = -80, blocks = [], notes = 1e9 } = {}) {
  const B = prepare(pieces), n = B.length; for (const b of blocks) B.push({ p: b, len: b.len, h: b.h, r: b.len / 2 + R + .05, ...(([ax, ay, bx, by]) => ({ ax, ay, bx, by }))((() => { const l = b.len / 2 - b.h, c = Math.cos(b.a) * l, s = Math.sin(b.a) * l; return [b.x - c, b.y - s, b.x + c, b.y + s]; })()) });
  let t = 0, x = START.x, y = START.y, vx = 0, vy = 0, soft = 0; const hits = [], legs = [{ t, x, y, vx, vy }];
  const at = d => [x + vx * d, y + vy * d - G / 2 * d * d];
  while (t < until) {
    let [nx, ny] = at(STEP), hit = null, d = STEP;
    for (const b of B) {
      if (Math.abs(ny - b.p.y) > b.r || Math.abs(nx - b.p.x) > b.r || gap(b, nx, ny) >= 0) continue;
      let lo = 0, hi = d; if (gap(b, x, y) < 0) hi = 0; else for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2, q = at(m); if (gap(b, q[0], q[1]) < 0) hi = m; else lo = m; }
      if (!hit || lo < d) { d = lo; hit = b; }
    }
    const side = Math.abs(at(d)[0]) > WIDE - R;
    if (side) { const s = Math.sign(at(d)[0]), k = (s * (WIDE - R) - x) / (vx || 1e-9); d = Math.max(0, Math.min(d, k)); hit = null; }
    [nx, ny] = at(d); vy -= G * d; t += d; x = nx; y = ny;
    if (side) { x = Math.sign(x) * (WIDE - R); hits.push({ t, i: -2, x, y, v: Math.abs(vx), nx: -Math.sign(x), ny: 0 }); vx = -vx * RAIL; legs.push({ t, x, y, vx, vy }); }
    else if (hit) {
      const q = near(hit, x, y); let ux = x - q[0], uy = y - q[1]; const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l;
      const vn = vx * ux + vy * uy, i = B.indexOf(hit); x = q[0] + ux * (hit.h + R + 1e-5); y = q[1] + uy * (hit.h + R + 1e-5);
      if (vn < 0) {
        const tx = vx - vn * ux, ty = vy - vn * uy, up = Math.max(-vn * E, 0.35); vx = tx * SLIP + ux * up; vy = ty * SLIP + uy * up;
        hits.push({ t, i: i < n ? i : -3, x, y, v: -vn, nx: ux, ny: uy }); legs.push({ t, x, y, vx, vy });
        if (-vn < SOUND) { if (++soft > 24) return { hits, legs, end: t, why: 'stuck' }; } else if (i < n) { soft = 0; if (--notes <= 0) return { hits, legs, end: t, why: 'notes' }; }
      }
    }
    if (y < floor) return { hits, legs, end: t, why: 'floor' };
  }
  return { hits, legs, end: t, why: 'time' };
}
/** Where the marble is at a moment of a run. */
export function where(legs, t) { let a = 0, b = legs.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (legs[m].t <= t) a = m; else b = m - 1; } const l = legs[a], d = Math.max(0, t - l.t); return { x: l.x + l.vx * d, y: l.y + l.vy * d - G / 2 * d * d, vx: l.vx, vy: l.vy - G * d, leg: a }; }
/** A piece that the marble meets exactly at the middle of its side when it comes along at (x, y); a is the lie of the piece. */
export const under = (x, y, a, midi) => { const d = R + THICK * sizeOf(midi) + 1e-4; return { x: x + Math.sin(a) * d, y: y - Math.cos(a) * d, a, midi }; };

function apart(a, b) { // smallest distance between two lines
  const pt = (px, py, s) => { const q = near(s, px, py); return Math.hypot(px - q[0], py - q[1]); }, c = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const A = [a.ax, a.ay], B = [a.bx, a.by], C = [b.ax, b.ay], D = [b.bx, b.by]; if (c(A, B, C) * c(A, B, D) < 0 && c(C, D, A) * c(C, D, B) < 0) return 0;
  return Math.min(pt(a.ax, a.ay, b), pt(a.bx, a.by, b), pt(b.ax, b.ay, a), pt(b.bx, b.by, a));
}
/** Is there room for this piece between the others? */
export function fits(piece, others) { const [q, ...o] = prepare([piece, ...others]); if (Math.max(Math.abs(q.ax), Math.abs(q.bx)) + q.h > WIDE + 0.02 || Math.max(q.ay, q.by) > -0.32) return false; return o.every(b => apart(q, b) > (q.h + b.h) * 1.12); }

/** When each note of a song should sound, in seconds from the first. */
export const times = song => { let t = 0; return song.notes.map(([m, u, k]) => { const r = { t, midi: m, kind: k || song.kind }; t += u * song.unit; return r; }); };
export const CLEAN = 0.035, LATE = 0.24;
const timing = d => d <= CLEAN ? 1 : Math.max(0, 1 - (d - CLEAN) / (LATE - CLEAN));
export const heard = hits => hits.filter(h => h.i >= 0 && h.v >= SOUND);
/** How close: 0 to 1000. The song's clock starts with the marble's first note. */
export function judge(song, hits, pieces) {
  const T = times(song), all = heard(hits), last = T[T.length - 1].t + LATE + .1, H = all.filter(h => h.t - all[0].t < last).map(h => ({ t: h.t, midi: pieces[h.i].midi, kind: pieces[h.i].kind, i: h.i })), n = T.length, m = H.length;
  let best = null;
  for (let j0 = 0; j0 < Math.min(3, Math.max(1, m)); j0++) {
    const t0 = m ? H[j0].t : 0, S = Array.from({ length: n + 1 }, () => new Float64Array(m + 1)), W = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1));
    const val = (i, j) => { const w = timing(Math.abs(H[j].t - t0 - T[i].t)); return w <= 0 ? -1 : w * (H[j].midi === T[i].midi ? 1 : 0.3) * (H[j].kind === T[i].kind ? 1 : 0.7); };
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) { let b = S[i - 1][j], w = 1; if (S[i][j - 1] > b) { b = S[i][j - 1]; w = 2; } const v = val(i - 1, j - 1); if (v > 0 && S[i - 1][j - 1] + v > b) { b = S[i - 1][j - 1] + v; w = 3; } S[i][j] = b; W[i][j] = w; }
    const pairs = Array(n).fill(null); let i = n, j = m, used = 0; while (i > 0 && j > 0) { const w = W[i][j]; if (w === 3) { pairs[i - 1] = j - 1; used++; i--; j--; } else if (w === 2) j--; else i--; }
    const extra = m - used, sum = Math.max(0, S[n][m] - extra * 0.2), list = T.map((q, k) => pairs[k] === null ? { ok: 0 } : { ok: 1, off: H[pairs[k]].t - t0 - q.t, pitch: H[pairs[k]].midi === q.midi, kind: H[pairs[k]].kind === q.kind, t: H[pairs[k]].t });
    const got = list.filter(q => q.ok), r = { points: Math.round(1000 * sum / n), list, extra, t0, hit: got.length, right: got.filter(q => q.pitch).length, off: got.length ? got.reduce((a, q) => a + Math.abs(q.off), 0) / got.length : 0 };
    if (!best || r.points > best.points) best = r;
  }
  return best;
}
export const stars = p => p >= 940 ? 3 : p >= 780 ? 2 : p >= 550 ? 1 : 0;
