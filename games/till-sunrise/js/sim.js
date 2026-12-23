/* The rules: riding, traffic, close passes, nerve and crashes. No drawing, so the test rider can use it. */
import { END, HOUR, LANE, Road, ZONES, clamp, ease, edges, laneX, mix, open, rng, zoneAt } from './road.js';
export const BIKE = { half: 0.33, len: 2.0 }, NEAR = 0.85, AHEAD = 620, BEHIND = 70;
/** len, wid in metres. v: speed on an empty road. slip: how much shelter it gives behind it. */
export const CARS = {
  hatch: { len: 4.1, wid: 1.78, v: 25, n: 5, slip: 0.3 }, sedan: { len: 4.75, wid: 1.84, v: 27, n: 6, slip: 0.3 }, suv: { len: 4.8, wid: 1.94, v: 26, n: 5, slip: 0.45 }, taxi: { len: 4.75, wid: 1.84, v: 28, n: 2, slip: 0.3 }, van: { len: 5.6, wid: 2.04, v: 24, n: 3, slip: 0.7 },
  box: { len: 8.2, wid: 2.4, v: 21, n: 3, slip: 1, big: 1 }, truck: { len: 15.5, wid: 2.5, v: 20, n: 4, slip: 1, big: 1 }, bus: { len: 11.8, wid: 2.52, v: 20, n: 2, slip: 1, big: 1 },
};
const SMALL = Object.keys(CARS).filter(k => !CARS[k].big), BIG = Object.keys(CARS).filter(k => CARS[k].big), pick = (r, L) => { let t = r() * L.reduce((a, k) => a + CARS[k].n, 0); for (const k of L) if ((t -= CARS[k].n) < 0) return k; return L[0]; };
export const PARTS0 = { engine: 0, tyres: 0, brakes: 0, nerve: 0, armour: 0, reach: 0 };

export function newRun(seed, { parts = PARTS0, from = 0, night = 1, length = 0, busy = 1, calm = false, goal = null, road = null } = {}) {
  const top = 41 + parts.engine * 2.4, R = { road: road && road.seed === seed ? road : new Road(seed), rnd: rng(seed * 31 + from + 5), night, calm, from, s: from, x: laneX(1), v: calm ? 0 : 22, vx: 0, ax: 0, u: 0, lean: 0, t: 0, len: length, end: length ? from + length : END, goal, top, pull: 6.2 + parts.engine * 0.55, grip: 1 + parts.tyres * 0.09, stop: 12 + parts.brakes * 1.6, tank: 1 + parts.nerve * 0.22, armour: parts.armour, near: NEAR + parts.reach * 0.07, busy: busy * (1 + (night - 1) * 0.14),
    nerve: 0.35, boost: 0, brake: 0, draft: 0, chain: 0, chainT: 0, mult: 1, cash: 0, close: 0, tight: 0, threads: 0, wrong: 0, wrongT: 0, best: 0, bestMult: 1, maxV: 0, clips: 0, wob: 0, scrape: 0, safe: calm ? 0 : 2, down: 0, downT: 0, falls: 0, shake: 0, cargo: 1, slowT: 0, over: null, events: [], cars: [], id: 0, hour: Math.floor(from / HOUR + 1e-6), lastClip: -9 };
  R.next = {}; fill(R, true); return R;
}
const say = (R, k, d) => R.events.push({ k, ...d });
const pay = (R, n, name, big, d) => { const v = Math.max(1, Math.round(n * R.mult * (1 + (R.night - 1) * 0.25))); R.cash += v; say(R, 'pay', { v, name, big, ...d }); };

// ---- traffic ----
function add(R, lane, s, first) {
  const z = zoneAt(s), r = R.rnd, k = r() < z.trucks * (lane === 2 || lane === -2 || (z.ours === 2 && lane === 1) ? 1.5 : lane === 0 ? 0.35 : 0.9) ? pick(r, BIG) : pick(r, SMALL), T = CARS[k], dir = lane < 0 ? -1 : 1, v0 = T.v * (0.93 + r() * 0.16) * (dir > 0 ? [1.13, 1.02, 0.92][lane] : 1.0) * (z.ours === 2 ? 0.92 : 1);
  const c = { id: R.id++, k, lane, to: lane, x: laneX(lane), s, dir, v: v0, v0, len: T.len, wid: T.wid, slip: T.slip, brake: 0, sig: 0, move: 0, wait: 3 + r() * 14, gap: 9, hue: r(), seen: 0, off: (r() - 0.5) * 0.36, born: first ? 1 : 0 }; c.x += c.off; R.cars.push(c); return c;
}
/** Keeps every open lane filled up to the horizon. */
function fill(R, first) {
  const far = R.s + AHEAD, ramp = (R.len ? 0.85 : Math.min(1, 0.5 + R.s / HOUR * 0.17)) * R.busy * (R.calm ? 0.4 : 1);
  for (let l = -2; l < 3; l++) { if (R.next[l] == null) R.next[l] = R.s + (l < 0 ? 150 : 45) + R.rnd() * 60; if (l < 0) { let last = -1e9; for (const c of R.cars) if (c.lane === l && c.s > last) last = c.s; if (!first) R.next[l] = Math.max(last + R.gapT?.[l] || 0, R.next[l]); }
    while (R.next[l] < far) { const s = R.next[l], z = zoneAt(s), mean = 1000 / (z.busy * ramp) - 12; if (first || l < 0 || s > R.s + AHEAD - 90 || s > R.s + 330) if (open(l, s) && open(l, s + (l < 0 ? -1 : 1) * 60)) add(R, l, s, first); const g = 20 + mean * (0.25 + R.rnd() * 1.5); if (l < 0) { R.gapT = R.gapT || {}; R.gapT[l] = g; } R.next[l] = s + g; } }
}
function traffic(R, dt) {
  const C = R.cars; for (let i = C.length - 1; i >= 0; i--) { const c = C[i]; if (c.s < R.s - BEHIND || c.s > R.s + AHEAD + 120) C.splice(i, 1); }
  for (const c of C) {
    // the nearest one in front, in the lane it is in or moving to
    let gap = 1e9, vf = 0; for (const o of C) if (o !== c && o.dir === c.dir) { const d = (o.s - c.s) * c.dir; if (d > 0 && d < gap && Math.abs(o.x - c.x) < (o.wid + c.wid) / 2 + 0.25) { gap = d; vf = o.v; c.front = o; } } gap -= gap < 1e8 ? (c.len + c.front.len) / 2 : 0;
    if (c.dir > 0 && !R.down && Math.abs(R.x - c.x) < c.wid / 2 + 0.4) { const d = R.s - c.s - (c.len + BIKE.len) / 2; if (d > 0 && d < gap) { gap = d; vf = R.v; } }
    if (!open(c.to, c.s + c.dir * 170) && c.to === c.lane) { const l = c.dir > 0 ? c.lane - 1 : c.lane + 1; c.must = l; let room = 1e9; const e = c.s; for (let q = 0; q < 170; q += 20) if (!open(c.lane, e + c.dir * q)) { room = q; break; } if (room - 6 < gap) { gap = Math.max(0.5, room - 6); vf = 0; } } else c.must = null;
    const want = 3 + c.v * 0.95, dv = c.v - vf, ss = want + c.v * dv / 7, a = 2.2 * (1 - (c.v / c.v0) ** 4 - (gap < 1e8 ? (Math.max(0, ss) / Math.max(0.6, gap)) ** 2 : 0)), acc = clamp(a, -9, 2.2); c.v = Math.max(0, c.v + acc * dt); c.brake += ((acc < -0.9 ? 1 : 0) - c.brake) * Math.min(1, dt * 9); c.gap = gap;
    // changing lanes: the indicator comes on first
    if (c.move) { c.move += dt; const k = clamp((c.move - 1.15) / 2.1); c.x = mix(laneX(c.lane), laneX(c.to), ease(k)) + c.off; if (k >= 1) { c.lane = c.to; c.move = 0; c.sig = 0; c.wait = 6 + R.rnd() * 16; } }
    else if ((c.wait -= dt) < 0 || c.must != null) { c.wait = c.must != null ? 0.4 : 4 + R.rnd() * 14; const l = c.must != null ? c.must : c.lane + (R.rnd() < 0.5 ? -1 : 1), same = c.dir > 0 ? l >= 0 : l < 0; if (same && open(l, c.s) && open(l, c.s + c.dir * 200) && clear(R, c, l)) { c.to = l; c.move = 1e-4; c.sig = Math.sign(laneX(l) - c.x) * c.dir; } }
    c.s += c.v * c.dir * dt; c.born = Math.min(1, c.born + dt * 1.2);
  }
}
function clear(R, c, l) { const x = laneX(l); for (const o of R.cars) if (o !== c && (o.lane === l || o.to === l) && Math.abs(o.s - c.s) < (o.len + c.len) / 2 + 9) return false; const d = (R.s - c.s) * c.dir, close = Math.abs(c.v * c.dir - R.v) * 3.4; return Math.abs(R.x - x) > 2.6 || !(d < 0 ? -d < close + 8 : d < 12); }

// ---- riding ----
/** One step. `u` steers from -1 (left) to 1 (right). */
export function step(R, dt, u = 0, { brake = 0, boost = false } = {}) {
  if (R.over || !(dt > 0)) return; R.t += dt; R.safe = Math.max(0, R.safe - dt); R.wob = Math.max(0, R.wob - dt * 1.5); R.shake = Math.max(0, R.shake - dt * 2); const s0 = R.s, bend = R.road.bend(R.s);
  if (R.down) return fall(R, dt);
  R.brake += (brake - R.brake) * Math.min(1, dt * 12); const on = boost && R.nerve > 0 && brake < 0.2 && (R.boosting || R.nerve > 0.08); if (on !== R.boosting) { R.boosting = on; say(R, on ? 'boost' : 'unboost'); } R.boost += ((on ? 1 : 0) - R.boost) * Math.min(1, dt * 5); if (on) R.nerve = Math.max(0, R.nerve - dt / (2.6 * R.tank));
  // shelter behind a big vehicle
  let shelter = 0; for (const c of R.cars) if (c.dir > 0) { const d = c.s - c.len / 2 - R.s - 1; if (d > 0.5 && d < 20 && Math.abs(c.x - R.x) < c.wid * 0.5) shelter = Math.max(shelter, c.slip * (1 - d / 24)); } if (R.v < 24) shelter = 0; if (shelter > 0.25 && R.draft < 0.12) say(R, 'draft'); R.draft += (shelter - R.draft) * Math.min(1, dt * 4); R.nerve = Math.min(1, R.nerve + R.draft * dt * 0.11 / R.tank);
  const top = R.top * (1 + R.boost * 0.24 + R.draft * 0.06) * (1 + Math.min(0.1, (R.s - R.from) / 60000)), pull = R.pull * (1 + R.boost * 1.3), slope = R.road.slope(R.s); R.v += (R.calm ? 0 : (R.v < top ? pull * (1 - (R.v / top) ** 2) + 0.4 : -Math.min(7, (R.v - top) * 0.8 + 0.6)) * (1 - R.brake) - R.brake * R.stop - slope * 4) * dt; R.v = Math.max(R.calm ? 0 : 7, R.v); R.maxV = Math.max(R.maxV, R.v);
  // steering: a push on the bars becomes sideways speed, bends carry you outwards a little
  const k = clamp(R.v / 24), side = (6.4 + 2.6 * clamp(R.v / 60)) * R.grip * k * (R.wob ? 0.55 : 1), old = R.vx; R.u = u; R.vx += (u * side - R.vx) * Math.min(1, dt * 6.2 * R.grip); R.ax = (R.vx - old) / dt; const drift = -bend * R.v * R.v * 0.11; R.x += (R.vx + drift + (R.wob ? Math.sin(R.t * 27) * R.wob * 0.9 : 0)) * dt; R.s += R.v * dt * (1 + 0 * bend);
  const lean = Math.atan((u * side * 1.05 + R.ax * 0.16) / 9.8 * 1.25 + bend * R.v * R.v / 9.8 * 0.8); R.lean += (clamp(lean, -0.88, 0.88) - R.lean) * Math.min(1, dt * 8);
  R.cargo = Math.max(0, R.cargo - (Math.max(0, Math.abs(R.ax) / R.grip - 30) * 0.0026 + Math.max(0, R.brake - 0.4) * 0.1) * dt); if (R.v < 27.8) R.slowT += dt;
  // the edges
  const [l, r] = edges(R.s), a = l - 1.1 + BIKE.half, b = r + 1.1 - BIKE.half; if (R.x < a || R.x > b) { const hit = Math.abs(R.vx + drift); R.x = clamp(R.x, a, b); R.vx *= -0.25; R.v = Math.max(9, R.v - 14 * dt - hit * 0.12); R.cargo = Math.max(0, R.cargo - dt * 0.3); if (!R.scrape) { say(R, 'scrape', { side: R.x < 0 ? -1 : 1 }); R.chain = 0; R.mult = 1; } R.scrape = 0.25; R.shake = Math.max(R.shake, 0.4); } else R.scrape = Math.max(0, R.scrape - dt);
  traffic(R, dt); meet(R, dt); fill(R);
  if (R.x < -0.4 && R.v > 18) { R.wrong += dt; R.wrongT += dt; if (R.wrongT > 1) { R.wrongT -= 1; pay(R, 3, 'Wrong side'); R.nerve = Math.min(1, R.nerve + 0.018 / R.tank); } } else R.wrongT = 0;
  if (R.chain > 0 && (R.chainT -= dt) <= 0) { R.chain = 0; if (R.mult > 1) say(R, 'chain'); R.mult = 1; }
  const h = Math.floor(R.s / HOUR); if (!R.calm && h > R.hour && h < 8) { R.hour = h; if (!R.len) { R.nerve = Math.min(1, R.nerve + 0.35); const v = Math.round((40 + h * 20) * (1 + (R.night - 1) * 0.25)); R.cash += v; say(R, 'hour', { h, v }); } else say(R, 'place', { h }); }
  if (R.s >= R.end && !R.calm) { R.over = 'finish'; say(R, 'finish'); }
}
function meet(R, dt) {
  for (const c of R.cars) {
    const d = c.s - R.s, reach = (c.len + BIKE.len) / 2, dx = R.x - c.x, gap = Math.abs(dx) - c.wid / 2 - BIKE.half, rel = R.v - c.v * c.dir;
    if (Math.abs(d) < reach) {
      if (gap < 0 && !R.safe) { const deep = -gap; if (c.along && deep < 0.34 && R.t - R.lastClip > 1.1) { clip(R, c, dx); } else if (c.along && R.t - R.lastClip <= 0.35) { R.x += Math.sign(dx) * deep; } else { crash(R, c, dx); return; } }
      c.along = true; if (!c.done) { c.min = Math.min(c.min ?? 9, Math.max(0, gap)); c.side = Math.sign(dx); }
    } else { if (c.along && !c.done && d < 0) { c.done = true; passed(R, c, rel); } c.along = false; if (d > reach + 3) { c.done = false; c.min = 9; } }
  }
}
function passed(R, c, rel) {
  if (c.min > R.near || rel < 6 || R.safe > 1.4 || c.clipped) return; const k = 1 - c.min / R.near, tight = c.min < 0.32, on = c.dir < 0; R.close++; if (tight) R.tight++; R.chain++; R.chainT = 4.6; const m = Math.min(5, 1 + Math.floor(R.chain / 4)); if (m > R.mult) say(R, 'mult', { m }); R.mult = m; R.bestMult = Math.max(R.bestMult, m); R.best = Math.max(R.best, R.chain);
  let thread = null; for (const o of R.cars) if (o !== c && o.lastPass && R.t - o.lastPass < 0.32 && o.side === -c.side) thread = o; c.lastPass = R.t; const n = (4 + k * 5) * (on ? 1.8 : 1) * (tight ? 1.4 : 1) * (R.v > 52 ? 1.3 : 1);
  R.nerve = Math.min(1, R.nerve + (0.045 + k * 0.05) * (on ? 1.5 : 1) / R.tank); if (thread) { R.threads++; thread.lastPass = 0; pay(R, n + 12, 'Threaded', true, { c, side: c.side }); } else pay(R, n, on ? (tight ? 'Too close, oncoming' : 'Oncoming') : tight ? 'Too close' : 'Close pass', tight, { c, side: c.side });
}
function clip(R, c, dx) { R.lastClip = R.t; R.clips++; R.wob = 1; R.shake = 0.6; R.v *= 0.86; R.x = c.x + Math.sign(dx) * (c.wid / 2 + BIKE.half + 0.12); R.vx = Math.sign(dx) * 2.4; R.chain = 0; R.mult = 1; c.clipped = true; R.cargo = Math.max(0, R.cargo - 0.12); say(R, 'clip', { side: -Math.sign(dx), c }); }
function crash(R, c, dx) {
  R.down = 1; R.downT = 0; R.falls++; R.boosting = false; R.boost = 0; R.brake = 0; R.chain = 0; R.mult = 1; R.shake = 1; R.hitV = R.v - c.v * c.dir; R.hit = c; const side = Math.sign(dx) || 1, on = c.dir < 0; R.throwX = side * (on ? 3.4 : 2.2); R.v = on ? Math.max(6, R.v * 0.32) : Math.max(c.v * 0.7, R.v * 0.5); c.v0 *= 0.2; c.hurt = 1; c.wait = 99; say(R, 'crash', { c, side, on, last: R.armour <= 0 });
}
function fall(R, dt) {
  R.downT += dt; R.v = Math.max(0, R.v - dt * (7 + R.v * 0.25)); const [l, r] = edges(R.s); R.throwX *= Math.exp(-dt * 1.3); R.x = clamp(R.x + R.throwX * dt, l - 0.6, r + 0.6); R.s += R.v * dt; R.lean *= Math.exp(-dt * 3); R.boost *= Math.exp(-dt * 6); traffic(R, dt);
  if (R.armour > 0 && R.downT > 1.9) { R.armour--; stand(R); say(R, 'up'); } else if (R.armour <= 0 && R.downT > 1.5) { R.over = 'crash'; say(R, 'over'); }
}
function stand(R) { R.down = 0; R.safe = 3; R.v = 20; R.vx = 0; R.wob = 0; R.x = laneX(1); for (let i = R.cars.length - 1; i >= 0; i--) { const c = R.cars[i]; if (Math.abs(c.s - R.s) < 26) R.cars.splice(i, 1); } }
/** Back on the bike in the same place. */
export function revive(R) { R.over = null; R.events.length = 0; stand(R); }

/** A test rider. It looks a moment ahead, scores a few lines across the road and takes the best one. skill 0..1 */
export function bot(R, B, dt, skill = 0.8) {
  B.t = (B.t || 0) - dt; if (B.t <= 0 || B.x == null) {
    B.t = mix(0.42, 0.09, skill); const [l, r] = edges(R.s + 30), look = mix(1.5, 2.6, skill), greedy = mix(0, 1, skill); let best = -1e9; B.brake = 0;
    for (let x = l + 0.2; x < r; x += 0.55) { let sc = -Math.abs(x - R.x) * 0.5 - (x < 0 ? 5 - greedy * 2.5 : 0); for (const c of R.cars) { const rel = R.v - c.v * c.dir, d = c.s - R.s; if (d < -c.len / 2 - 2 || rel < 1) continue; const t0 = (d - (c.len + 3) / 2) / rel, t1 = (d + (c.len + 3) / 2) / rel; if (t0 > look) continue; const cx = c.move ? laneX(c.to) : c.x, reach = Math.abs(x - R.x) / 7.2, gap = Math.min(Math.abs(x - c.x), Math.abs(x - cx)) - c.wid / 2 - BIKE.half; if (gap < mix(0.75, 0.3, skill)) sc -= 60 / (0.35 + Math.max(0, t0)); else if (gap < 0.8) sc += greedy * 6 / (0.6 + Math.max(0, t0)); if (Math.min(x, R.x) - 0.5 < c.x + c.wid / 2 && Math.max(x, R.x) + 0.5 > c.x - c.wid / 2 && t0 < reach && t1 > 0) sc -= 80; } if (sc > best) { best = sc; B.x = x; } }
    B.x += (Math.random() - 0.5) * mix(1.7, 0.16, skill); B.brake = best < -40 ? 1 : 0; for (const c of R.cars) { const rel = R.v - c.v * c.dir, d = c.s - R.s - (c.len + 2) / 2, w = c.wid / 2 + BIKE.half + 0.12; if (d > -1 && rel > 2 && Math.abs(c.x - R.x) < w) { const away = Math.max(0, w - (B.x - c.x) * Math.sign(R.x - c.x || 1)), need = (w - Math.abs(R.x - c.x) + away * 0.5) / 6 + 0.22; if (d / rel < need) B.brake = 1; } } B.boost = best > -4 && R.nerve > 0.4 && Math.random() < skill * 0.5;
  }
  const e = B.x - R.x - R.vx * 0.16; return [Math.abs(e) < 0.06 ? 0 : clamp(e * 1.3, -1, 1), { brake: B.brake, boost: B.boost }];
}
export { END, HOUR, LANE, ZONES };
