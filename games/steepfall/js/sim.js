/* The rules of skiing: carving, speed, jumps, tricks, crashes and the avalanche. No drawing, so the bot can use it. */
import { SEG, clamp, makeWorld, mix } from './world.js';
const G = 13.5, SPIN = 6.4, FLIP = 0.92, UP = 0.12;
export const GEAR0 = { wax: 0, edge: 0, legs: 0, reach: 0, airbag: 0 };

export function newRun(seed, { gear = GEAR0, ski = { speed: 0, turn: 0, air: 0 }, world = {}, chase = 1, calm = false } = {}) {
  const W = makeWorld(seed, world), y = W.height(W.line(0), 0);
  return { W, chase, calm, len: world.length || 0, gear, top: 1 + gear.wax * 0.022 + ski.speed * 0.02, turn: 1 + gear.edge * 0.05 + ski.turn * 0.06, spring: 1 + gear.legs * 0.07 + ski.air * 0.06, reach: 1.15 + gear.reach * 0.28,
    x: W.line(0), y, s: 0, v: 9, dir: 0, vy: -3.3, lean: 0, air: false, airT: 0, h: 0, spin: 0, spinV: 0, flip: 0, flipT: 0, turns: 0, flips: 0, tuck: 0, still: 0, bump: 0, crouch: 0, down: 0, downT: 0, safe: 0, wob: 0, t: 0, av: -95, avV: 0, gap: 95, bags: gear.airbag, held: 0,
    mult: 1, flow: 0, style: 0, flags: 0, near: 0, gates: 0, missed: 0, tricks: 0, bestTrick: 0, maxV: 0, airBest: 0, crashes: 0, hit: new Set(), over: null, events: [] };
}
const say = (R, k, d) => R.events.push({ k, ...d });
const style = (R, n, name, big) => { const v = Math.round(n * R.mult); R.style += v; R.flow = Math.min(1, R.flow + n / 260); say(R, 'style', { v, name, big }); };
function crash(R, why, o) { if (R.down || R.safe > 0) return; R.down = 1; R.downT = 0; R.crashes++; R.mult = 1; R.flow = 0; R.v *= why === 'land' ? 0.55 : 0.36; R.vy = Math.max(R.vy, 3.4); R.air = true; R.why = why; if (o) { const side = Math.sign(R.x - o.x) || 1; R.dir = clamp(R.dir + side * 0.5, -0.9, 0.9); R.x += side * 0.4; } say(R, 'crash', { why }); }

/** One step. `u`: -1 left … 1 right. `jump`: true in the moment it is pressed. */
export function step(R, dt, u, jump) {
  if (R.over) return; const W = R.W; R.t += dt; R.safe = Math.max(0, R.safe - dt); R.wob = Math.max(0, R.wob - dt * 1.4); const c = Math.cos(R.dir), sn = Math.sin(R.dir), s0 = R.s, x0 = R.x;
  const e = 0.9, gs = (W.ground(R.x, R.s + e) - W.ground(R.x, R.s - e)) / (2 * e), gx = (W.height(R.x + e, R.s) - W.height(R.x - e, R.s)) / (2 * e), bonus = R.top * (1 + (R.mult - 1) * 0.022);
  if (!R.down) {
    R.still = Math.abs(u) < 0.15 && !R.air ? R.still + dt : 0; R.tuck += ((R.still > 0.45 ? 1 : 0) - R.tuck) * Math.min(1, dt * 3); R.crouch = Math.max(0, R.crouch - dt * 3);
    if (!R.air) {
      const want = u * mix(1.02, 0.8, clamp(R.v / 40, 0, 1)), k = (u ? 3.5 : 1.9) * R.turn * (R.wob ? 0.5 : 1); R.dir += clamp(want - R.dir, -k * dt, k * dt) - clamp(gx, -0.8, 0.8) * 9 / Math.max(8, R.v) * 0.55 * dt; R.dir = clamp(R.dir, -1.15, 1.15); R.lean += (clamp((want - R.dir) * 1.3 + u * 0.55, -1, 1) - R.lean) * Math.min(1, dt * 7);
      const pull = clamp(-gs * c - gx * sn, -0.35, 0.62) * 9.8, drag = 0.0046 / (bonus * bonus) * (1 - R.tuck * 0.33) * R.v * R.v, edge = Math.abs(want - R.dir) * 1.5 + Math.abs(R.dir) * 0.7; R.v = Math.max(5, R.v + (pull - drag - edge) * dt);
    } else { R.lean += (0 - R.lean) * Math.min(1, dt * 4); R.dir = clamp(R.dir + u * 0.35 * dt, -1.1, 1.1); const free = Math.round(R.spin / 6.2832) * 6.2832; if (u) R.spinV += (u * SPIN * R.spring - R.spinV) * Math.min(1, dt * 9); else { R.spinV *= Math.exp(-dt * 9); R.spin += clamp(free - R.spin, -5 * dt, 5 * dt); } R.spin += R.spinV * dt; if (R.flipT > 0) { R.flipT += dt / (FLIP / R.spring); R.flip = Math.min(1, R.flipT) * 6.2832; if (R.flipT >= 1) { R.flipT = 0; R.flip = 0; R.flips++; } } }
    if (jump) { if (!R.air || R.airT < 0.09) { R.vy = Math.max(R.vy, 0) + 5.4 * R.spring; R.air = true; R.airT = Math.max(R.airT, 0.1); R.popped = true; say(R, 'jump'); } else if (!R.flipT && R.airT > 0.12) { R.flipT = 0.001; say(R, 'flip'); } }
  } else { R.downT += dt; R.lean *= 0.9; R.v = Math.max(4, R.v - dt * 5); if (R.downT > 1.35 && !R.air) { R.down = 0; R.safe = 1.5; R.v = Math.max(R.v, 9); R.spin = R.spinV = R.flip = R.flipT = 0; R.turns = R.flips = 0; say(R, 'up'); } }
  R.x += Math.sin(R.dir) * R.v * dt; R.s += Math.cos(R.dir) * R.v * dt; const g = W.ground(R.x, R.s), was = R.y;
  if (!R.air) { const vy = (g - was) / dt; if (R.vy - vy > 30 * dt + 1.9 && R.v > 8) { R.air = true; R.airT = 0; R.vy = Math.max(R.vy, -14); R.y = was + R.vy * dt; } else { if (vy - R.vy > 4) { R.crouch = Math.min(1, R.crouch + (vy - R.vy) * 0.05); } R.y = g; R.vy = clamp(vy, -22, 12); } }
  if (R.air) { R.airT += dt; R.vy -= G * dt; R.y += R.vy * dt; if (R.y <= g) land(R, g); } R.h = R.y - g; R.maxV = Math.max(R.maxV, R.v);
  things(R, s0, x0); chase(R, dt); R.flow = Math.max(0, R.flow - dt * (R.air ? 0 : 0.045)); const m = 1 + Math.floor(R.flow * 4.99); if (m !== R.mult && !R.down) { if (m > R.mult) say(R, 'mult', { m }); R.mult = m; }
  if (R.len && R.s >= R.len && !R.over) { R.over = 'finish'; say(R, 'finish'); }
}
/** Vertical speed when the skis follow the snow. */
const along = R => { const x = R.x + Math.sin(R.dir) * 0.8, s = R.s + Math.cos(R.dir) * 0.8; return (R.W.ground(x, s) - R.W.ground(R.x, R.s)) / 0.8 * R.v; };
function land(R, g) {
  const T = R.airT, hit = R.vy - along(R); R.y = g; R.air = false; R.vy = along(R); R.crouch = clamp(-hit / 16, 0.15, 1); if (R.down) { R.airT = 0; say(R, 'thud'); return; } const full = Math.round(R.spin / 6.2832), off = Math.abs(R.spin - full * 6.2832), n = Math.abs(full); R.airBest = Math.max(R.airBest, T); say(R, 'land', { hard: R.crouch, T });
  const badFlip = R.flipT > 0 && R.flipT < 0.8; if (R.flipT >= 0.8) R.flips++; if (off > 1.75 || badFlip) { crash(R, 'land'); R.spin = 0; R.flip = R.flipT = 0; R.spinV = 0; R.flips = 0; R.airT = 0; return; }
  if (off > 0.95) { R.wob = 1; R.v *= 0.85; say(R, 'wobble'); } const parts = []; if (R.flips) parts.push(R.flips > 1 ? ['', '', 'Double', 'Triple', 'Quad'][Math.min(4, R.flips)] + ' backflip' : 'Backflip'); if (n) parts.push(String(n * 360));
  if (parts.length) { const v = (R.flips * 90 + n * 70) * (1 + (R.flips + n - 1) * 0.35) + (off < 0.3 ? 20 : 0); R.tricks++; R.bestTrick = Math.max(R.bestTrick, v); style(R, v, parts.join(' + ') + (off < 0.3 && n ? ', clean' : ''), true); R.v += 2.2; } else if (T > 1.05) style(R, 20 + T * 18, `Big air ${T.toFixed(1)} s`); R.spin = R.flip = R.flipT = R.spinV = 0; R.flips = 0; R.popped = false; R.airT = 0;
}
function things(R, s0, x0) {
  const W = R.W, y = R.y; for (let i = Math.floor((R.s - 14) / SEG); i <= Math.floor((R.s + 14) / SEG); i++) { const L = W.objects(i); for (let q = 0; q < L.length; q++) { const o = L[q], ds = R.s - o.s; if (ds < -13 || ds > 6) continue; const id = i * 512 + q; if (R.hit.has(id)) continue; const dx = R.x - o.x, above = y - o.y;
    if (o.k === 'flag') { if (Math.abs(ds) < 1.3 && Math.abs(dx) < R.reach && Math.abs(above - o.up) < 1.9 + R.reach * 0.3) { R.hit.add(id); R.flags++; R.flow = Math.min(1, R.flow + 0.012); say(R, 'flag', { o }); } }
    else if (o.k === 'gate') { if (s0 <= o.s && R.s > o.s) { R.hit.add(id); if (Math.abs(dx) < o.w / 2 + 0.3) { R.gates++; style(R, 15, 'Gate'); say(R, 'gate', { o }); } else { R.missed++; say(R, 'miss', { o }); } } }
    else if (o.k === 'tree' || o.k === 'rock' || o.k === 'pylon' || o.k === 'hut') { const d = Math.hypot(dx, ds), body = o.r + 0.28; if (d < body && above < o.h) { if (R.down || R.safe) { continue; } R.hit.add(id); crash(R, o.k, o); } else if (s0 <= o.s && R.s > o.s && !R.air && !R.down && Math.abs(dx) < body + 1.15 && R.v > 14) { R.hit.add(id); R.near++; style(R, 14, 'Close call'); } }
    else if (o.k === 'log' || o.k === 'fence') { if (s0 <= o.s + dx * Math.sin(o.rot) && R.s > o.s + dx * Math.sin(o.rot) && Math.abs(dx) < o.w / 2) { R.hit.add(id); if (above < o.h - 0.12) crash(R, o.k); else if (R.air) style(R, 18, 'Cleared it'); } }
    else if (o.len && !R.down) { const d = o.s - R.s; if (d > 0.4 && d < o.len - 1.2 && Math.abs(dx) < o.w / 2 + 0.2 && Math.abs(x0 - o.x) >= o.w / 2 + 0.2) { const k = 1 - d / o.len; if (above < o.h * k - 0.7 && o.k === 'roof') { R.hit.add(id); crash(R, 'hut', o); } } } } }
}
function chase(R, dt) {
  if (!R.chase) { R.gap = 200; return; } const d = R.s, base = (19.3 + 5.4 * (1 - Math.exp(-d / 1900)) + d / 5200) * R.chase; let v = R.t < 1.5 ? 10 : base; const gap = R.s - R.av; if (gap > 125) v = Math.max(v, R.v + (gap - 125) * 0.5); if (gap < 28 && !R.down) v *= 0.94; if (R.down) v *= 0.9; R.avV += (v - R.avV) * Math.min(1, dt * 1.2); R.av += R.avV * dt; R.gap = R.s - R.av;
  if (R.gap < 1.5) { if (R.bags > 0) { R.bags--; R.av = R.s - 75; R.avV = 12; R.v = Math.max(R.v, 22); R.vy = 7; R.air = true; R.down = 0; R.airT = 0.2; R.safe = 2.5; say(R, 'airbag'); } else { R.over = 'buried'; say(R, 'buried'); } }
}
/** Dug out: carry on from the same place. */
export function revive(R) { R.over = null; R.av = R.s - 110; R.avV = 8; R.gap = 110; R.down = 0; R.air = false; R.v = 12; R.vy = -4.4; R.dir = 0; R.x = R.W.line(R.s); R.y = R.W.ground(R.x, R.s); R.safe = 3; R.spin = R.flip = R.flipT = 0; R.events.length = 0; }
/** A simple skier: looks ahead, aims for the free line, does tricks on big jumps. skill 0..1 */
export function bot(R, B, dt, skill = 0.8) {
  const W = R.W; B.t = (B.t || 0) - dt; if (B.t <= 0) { B.t = mix(0.34, 0.06, skill); const look = R.v * mix(0.5, 0.72, skill) + 4; B.x = W.line(R.s + look) + (Math.random() - 0.5) * mix(9, 1.2, skill); B.look = look; }
  let u = 0, j = false; if (!R.air) { const a = Math.atan2(B.x - R.x, B.look) - R.dir * 0.75; u = Math.abs(a) < 0.045 ? 0 : clamp(a * 5, -1, 1); for (const o of W.objects(Math.floor((R.s + 9) / SEG))) if ((o.k === 'log' || o.k === 'fence') && Math.abs(R.x - o.x) < o.w / 2 + 0.5) { const d = o.s - R.s; if (d > 0 && d < R.v * 0.24 && Math.random() < mix(0.12, 0.6, skill)) j = true; } B.plan = Math.random() < skill * 0.75 ? (Math.random() < 0.5 ? -1 : 1) : 0; } else if (B.plan && R.vy > -2 && R.h > 1.6 && R.airT > 0.12) { u = Math.abs(R.spin) < 5.4 ? B.plan : 0; }
  return [u, j];
}
