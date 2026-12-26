/* Zombie waves: everybody is on one side, the dead come from everywhere. Runs without graphics like js/sim.js, so tools/test/waves.mjs can play whole nights.
 * The host works everything out; guests get the dead over the line (js/net.js) and only do what belongs to their own soldier. */
import { GUNS, NADES, POWER, SHOP, VEST, WAVES, ZOMBIES } from './data.js';
import { MOVES } from './moves.js';
import { G, R, end, glare, gun, hidden, place, slideAxis, thick, wrap } from './sim.js';
const { abs, atan2, cos, exp, floor, hypot, max, min, PI, round, sin } = Math;
const say = (M, type, o) => M.events.push({ type, ...o });
export const standing = p => p.alive && !(p.down > 0), zed = (M, id) => M.zeds.find(z => z.id === id) || null;

/** one evening begins */
export function dusk(M) { M.zeds = []; M.horde = { wave: 0, state: 'break', t: WAVES.first, due: [], left: 0, next: 0, n: 1000 }; M.field = M.net === 'guest' ? null : M.world.field(); M.wait = 1.4; for (const p of M.people) Object.assign(p, { cash: WAVES.start, power: 0, wind: M.people.length === 1 ? 1 : 0, revives: 0, falls: 0, down: 0, rise: 0, help: 0, ready: false }); }
/** up to six start together: three places of the map, and two steps beside them */
export function startSpot(M, slot) { const W = M.world, S = W.mode.spawns[M.side ? 'B' : 'A'], s = S[slot % S.length]; if (slot < S.length) return s; for (let i = 0; i < 24; i++) { const a = i * 2.4, r = 1.1 + (i >> 3) * .5, x = s.x + cos(a) * r, z = s.z + sin(a) * r, n = W.near(x, s.y, z); if (n >= 0 && W.block(x, s.y + .02, z, R + .05, 1.8) < 0 && W.straight(s.x, s.y, s.z, x, s.y, z) && M.people.every(p => p.slot >= slot || hypot(p.x - x, p.z - z) > .8)) return { ...s, x, z }; } return s; }

// ---- where they can be hit: straight from the animation that is running --------------------------
const B6 = Array.from({ length: 6 }, () => [0, 0, 0]);
/** head, neck, hips, feet, left hand, right hand */
export function corpus(z) {
  const m = MOVES[z.kind][z.clip], K = ZOMBIES[z.kind].size / 100, n = m.p.length / 18, i = (m.loop ? round(z.ph / 3) % n : min(n - 1, round(z.ph / 3))) * 18, sx = -sin(z.yaw), sz = -cos(z.yaw);
  for (let k = 0; k < 6; k++) { const l = m.p[i + k * 3] * K, f = m.p[i + k * 3 + 2] * K, o = B6[k]; o[0] = z.x + sx * f + sz * l; o[1] = z.y - (z.step || 0) + m.p[i + k * 3 + 1] * K; o[2] = z.z + sz * f - sx * l; } return B6;
}

// ---- the evening ----------------------------------------------------------------------------------
/** who comes in wave w: a list of kinds, the slow ones first */
export function crowd(w, people, rand) {
  const n = min(WAVES.most, round((6 + 4 * w) * (.55 + .45 * people))), big = w < WAVES.brutes ? 0 : max(1, round((w - WAVES.brutes + 2) * .3 * (.6 + .4 * people) * (w % 5 === 0 ? 1.8 : 1))), fast = w < WAVES.runners ? 0 : min(.5, .1 + (w - WAVES.runners) * .055), out = [];
  for (let i = 0; i < n; i++) out.push(rand() < fast ? 'runner' : 'walker'); for (let i = 0; i < big; i++) out.splice(floor(out.length * (.3 + .6 * (i + rand()) / big)), 0, 'brute'); return out;
}
function rise(M, kind) {
  const H = M.horde, W = M.world, F = M.field, K = ZOMBIES[kind], P = M.people.filter(standing), L = M.level, w = H.wave; let best = null;
  for (let i = 0; i < 60 && !best; i++) {
    const c = W.point(M.rand() * W.points | 0); if (c[1] > .06 || W.block(c[0], .03, c[2], R, 1.8) >= 0) continue; const d = min(...P.map(p => hypot(p.x - c[0], p.z - c[2]))); if (d < 13 || d > (i < 40 ? 36 : 70)) continue; if (i < 25 && W.zone(c[0], .8, c[2])?.indoor) continue;
    if (!(F.dist(W.near(...c)) < 900) || M.zeds.some(z => hypot(z.x - c[0], z.z - c[2]) < 1.1)) continue; if ((i < 45 || d < 20) && M.people.some(p => p.alive && W.sees(p.x, p.y + p.eye, p.z, c[0], 1.3, c[2]))) continue; best = c;
  }
  if (!best) return false; const hp = round(K.hp * (1 + (w - 1) * K.grow) * 1.07 ** max(0, w - 8) * L.dead[0] * (kind === 'brute' ? .75 + .25 * M.people.length : 1)), pace = K.speed[0] + (K.speed[1] - K.speed[0]) * min(1, (w - 1) / 9) + (M.rand() - .5) * K.speed[2], jog = kind === 'walker' && w >= WAVES.joggers && M.rand() < min(.6, (w - WAVES.joggers + 1) * .1);
  const near = P.reduce((a, p) => hypot(p.x - best[0], p.z - best[2]) < hypot(a.x - best[0], a.z - best[2]) ? p : a, P[0]), z = { zed: true, id: ++H.n, life: 0, team: 1, kind, x: best[0], y: best[1], z: best[2], vx: 0, vy: 0, vz: 0, yaw: atan2(-(near.x - best[0]), -(near.z - best[2])), h: 1.8, step: 0, ground: true, alive: true, hp, max: hp, speed: jog ? 3.1 + M.rand() * .7 : pace, gait: jog || kind === 'runner' ? 'Run' : kind === 'walker' && M.rand() < .5 ? 'Limp' : 'Walk', clip: 'Rise', ph: 0, state: 'rise', t: 0, tick: 0, fan: (M.rand() - .5) * 2.4, by: new Map(), pain: 0, stuck: 0, lx: best[0], lz: best[2], markT: 1, idle: 0 };
  M.zeds.push(z); say(M, 'rise', { z: z.id, kind, x: z.x, y: z.y, z_: z.z }); return true;
}
/** the host's part of a step */
export function night(M, dt) {
  const H = M.horde, W = M.world, F = M.field, P = M.people.filter(standing);
  // the way to the nearest person, for everybody at once
  if (!F.busy && (H.look = (H.look || 0) - dt) <= 0) { H.look = .3; if (P.length) F.start(P.map(p => { let n = -1; for (let d = 0; d < 6 && n < 0; d += 1.3) n = W.near(p.x, p.y - d, p.z); return n; }).filter(n => n >= 0)); } if (F.busy) F.work(M.fast ? 1e9 : 1500);
  M.clock = max(0, H.t);
  if (H.state === 'break') { H.t -= dt; const L = M.people.filter(p => p.human && standing(p)); if (L.length && L.every(p => p.ready)) H.t = min(H.t, 3); if (H.t <= 0 && F.done) dawn(M); }
  else {
    const cap = min(WAVES.atOnce, 9 + 3 * M.people.length + floor(H.wave / 2)); H.next -= dt; if (H.due.length && H.next <= 0 && M.zeds.length < cap) { if (rise(M, H.due[0])) H.due.shift(); H.next = max(.3, 1.5 - H.wave * .1) * (M.zeds.length < 4 ? .35 : 1) * (.7 + M.rand() * .6); }
    H.left = H.due.length + M.zeds.length; if (!H.left) calm(M); else if (!H.due.length && M.zeds.length < 4) for (const z of M.zeds) if (z.speed < 3 && z.kind === 'walker') { z.speed = 3 + (z.id % 5) * .1; z.gait = 'Run'; }   // nobody has to search for the last ones
  }
  for (const z of [...M.zeds]) if (z.alive) one(M, H, z, dt, P); crush(M, dt);
  for (const p of M.people) if (p.alive && p.down > 0) { if (p.rise > 0) { if ((p.rise -= dt) <= 0) up(M, p, p); } else if (!(M.t - (p.aided ?? -9) < .8) && (p.down -= dt) <= 0) out(M, p); }
  if (!M.people.some(p => standing(p) || p.alive && p.rise > 0)) end(M, 1);
}
function dawn(M) { const H = M.horde; H.wave++; H.state = 'fight'; H.t = 0; H.due = crowd(H.wave, M.people.length, M.rand); H.left = H.due.length; H.next = 0; M.score[0] = H.wave; for (const p of M.people) p.ready = false; say(M, 'wave', { n: H.wave, left: H.left, big: H.due.filter(k => k === 'brute').length }); }
/** the last one has fallen: everybody is back, and there is time to buy */
function calm(M) {
  const H = M.horde, bonus = WAVES.bonus + H.wave * 15; H.state = 'break'; H.t = WAVES.rest; const at = M.people.find(standing) || M.people.find(p => p.alive);
  for (const p of M.people) {
    p.cash += bonus; if (p.alive && p.down > 0) up(M, p, p); if (!p.alive && at) place(M, p, besides(M, at));
    if (!p.human) { p.power = max(p.power, min(POWER.length - 1, floor(H.wave / 3))); p.vest = VEST.full; for (const g of p.guns) { g.spare = g.g.spare; } for (const k in NADES) p.nades[k] = NADES[k].each; }
  } say(M, 'calm', { n: H.wave, bonus });
}
function besides(M, q) { const W = M.world; for (let i = 0; i < 40; i++) { const a = i * 2.4, r = 1.2 + i * .06, x = q.x + cos(a) * r, z = q.z + sin(a) * r, n = W.near(x, q.y, z); if (n >= 0 && abs(W.nodes[n * 3 + 1] - q.y) < .5 && W.block(x, W.nodes[n * 3 + 1] + .02, z, R + .04, 1.8) < 0 && M.people.every(p => !p.alive || hypot(p.x - x, p.z - z) > .8)) return { x, y: W.nodes[n * 3 + 1], z, yaw: q.yaw }; } return W.mode.spawns.A[0]; }

// ---- one of the dead --------------------------------------------------------------------------------
const set = (z, clip, state) => { if (state) { z.state = state; z.t = 0; } if (z.clip !== clip) { z.clip = clip; z.ph = 0; } };
/** the feet keep up with the way that is made */
export const pace = (z, v) => { const m = MOVES[z.kind][z.clip]; return m.loop && m.speed ? max(.35, min(1.7, v / (m.speed * ZOMBIES[z.kind].size))) : 1; };
function one(M, H, z, dt, P) {
  const W = M.world, K = ZOMBIES[z.kind], m = MOVES[z.kind][z.clip]; z.t += dt; z.step *= exp(-dt * 13);
  const q = z.goal && standing(z.goal) ? z.goal : null;
  if (z.state === 'rise') { z.ph += dt * 30 * K.quick; if (z.ph >= m.n) set(z, z.gait, 'go'); return; }
  if (z.state === 'leap') { const l = z.leap, u = min(1, z.t / l.T); z.ph = u * MOVES[z.kind].Climb.n; const a = min(1, u / .62), b = max(0, (u - .45) / .55), e = b * b * (3 - 2 * b); z.x = l.x0 + (l.x1 - l.x0) * e; z.z = l.z0 + (l.z1 - l.z0) * e; z.y = u < .62 ? l.y0 + (l.top - l.y0) * a * a * (3 - 2 * a) : l.top + (l.y1 - l.top) * ((u - .62) / .38) ** 2; if (u >= 1) { z.vy = 0; z.ground = false; set(z, z.gait, 'go'); z.tick = 0; } return; }
  if (z.state === 'pain' || z.state === 'daze') { z.ph += dt * 30; z.vx *= exp(-dt * 9); z.vz *= exp(-dt * 9); if (z.t > z.wait) set(z, z.gait, 'go'); roll(M, z, dt); return; }
  if ((z.tick -= dt) <= 0) { z.tick = .14 + M.rand() * .08; plan(M, z, P); }
  const d = q ? hypot(q.x - z.x, q.z - z.z) : 99, dy = q ? q.y - z.y : 0, close = q && d < K.reach && dy > -1.3 && dy < 2.2;
  if (z.state === 'hit') {
    z.ph += dt * 30 * K.swing; const at = z.clip === 'Slam' ? .55 : .46, u = z.ph / m.n; if (q && u < at) { const a = wrap(atan2(-(q.x - z.x), -(q.z - z.z)) - z.yaw); z.yaw = wrap(z.yaw + max(-dt * 3.4, min(dt * 3.4, a))); }
    const go = u < at && q && d > .85 ? min(z.speed, 2.6) * K.lunge : 0; z.vx += (-sin(z.yaw) * go - z.vx) * (1 - exp(-dt * 8)); z.vz += (-cos(z.yaw) * go - z.vz) * (1 - exp(-dt * 8)); roll(M, z, dt);
    if (!z.struck && u >= at) { z.struck = true; say(M, 'swipe', { z: z.id, x: z.x, y: z.y, z_: z.z, big: z.kind === 'brute' }); for (const p of z.kind === 'brute' ? P : q ? [q] : []) { const e = hypot(p.x - z.x, p.z - z.z), h = p.y - z.y; if (standing(p) && e < K.reach + .35 && h > -1.4 && h < 2.3 && (e < .7 || abs(wrap(atan2(-(p.x - z.x), -(p.z - z.z)) - z.yaw)) < .85) && W.sees(z.x, z.y + 1.3, z.z, p.x, p.y + p.eye * .7, p.z)) maul(M, p, z); } }
    if (z.ph >= m.n) { set(z, z.gait, 'go'); z.idle = .12 + M.rand() * .3; } return;
  }
  if (close && z.ground && (z.idle -= dt) <= 0 && abs(wrap(atan2(-(q.x - z.x), -(q.z - z.z)) - z.yaw)) < .8 && W.sees(z.x, z.y + 1.3, z.z, q.x, q.y + q.eye * .7, q.z)) { set(z, M.rand() < K.slam ? 'Slam' : 'Attack', 'hit'); z.struck = false; return; }
  // walking
  let v = z.speed, gx = z.gx ?? z.x, gz = z.gz ?? z.z; if (z.direct && q) { gx = q.x; gz = q.z; if (d > 3.5) { const k = min(1, (d - 3.5) / 5) * z.fan / d; gx += (q.z - z.z) * k; gz -= (q.x - z.x) * k; } if (close) v = d < K.reach * .72 ? 0 : v * .6; }
  for (const c of M.clouds) if (hypot(c.x - z.x, c.z - z.z) < 4.2 && abs(c.y - z.y) < 2.5 && thick(c.t) > .4) { v = min(v, .7); break; }   // in the smoke they lose the way
  const dx = gx - z.x, dz = gz - z.z, l = hypot(dx, dz); if (!z.direct && l < .28 && z.jump) { hop(M, z); return; } if (l < .1) v = 0; const dir = l > .05 ? atan2(-dx, -dz) + (z.t < z.nudge ? z.side : 0) : z.yaw, a = wrap((v ? dir : q ? atan2(-(q.x - z.x), -(q.z - z.z)) : dir) - z.yaw), turn = K.turn * dt; z.yaw = wrap(z.yaw + max(-turn, min(turn, a))); v *= max(.15, 1 - abs(a) * .55); if (l < .6 && !z.direct) v = min(v, 1.2 + l * 4);
  const k = 1 - exp(-dt * 7), fx = v ? -sin(dir) : 0, fz = v ? -cos(dir) : 0; z.vx += (fx * v - z.vx) * k; z.vz += (fz * v - z.vz) * k; const ox = z.x, oz = z.z; roll(M, z, dt); z.v = hypot(z.x - ox, z.z - oz) / dt; z.ease = (z.ease ?? z.v) + (z.v - (z.ease ?? z.v)) * (1 - exp(-dt * 8)); set(z, z.ease < .25 ? 'Idle' : z.gait); z.ph += dt * 30 * pace(z, z.ease);
  // no headway: another direction for a moment, and at last another place
  if ((z.markT -= dt) <= 0) { z.markT = .9; const e = hypot(z.x - z.lx, z.z - z.lz); if (e < .3 && !close) { z.stuck++; z.nudge = z.t + .55; z.side = (z.stuck % 2 ? 1 : -1) * 1.5; z.tick = 0; } else z.stuck = max(0, z.stuck - 1); z.lx = z.x; z.lz = z.z; if (z.stuck > 7 && !M.people.some(p => p.alive && W.sees(p.x, p.y + p.eye, p.z, z.x, z.y + 1.3, z.z))) { M.zeds.splice(M.zeds.indexOf(z), 1); H.due.push(z.kind); say(M, 'lost', { z: z.id }); } }
}
/** where to: straight at somebody, or along the shared way to the nearest */
function plan(M, z, P) {
  const W = M.world, F = M.field, N = W.nodes; let q = null, b = 1e9; for (const p of P) { const d = hypot(p.x - z.x, (p.y - z.y) * 2, p.z - z.z) - (p === z.goal ? 1.5 : 0); if (d < b) { b = d; q = p; } } z.goal = q; z.jump = null; z.direct = false; if (!q) { z.gx = z.x; z.gz = z.z; return; }
  const d = hypot(q.x - z.x, q.z - z.z); if (d < 16 && (abs(q.y - z.y) < 1 && W.straight(z.x, z.y, z.z, q.x, q.y, q.z) || d < 1.5 && abs(q.y - z.y) < 2.2)) { z.direct = true; return; }
  let i = W.near(z.x, z.y, z.z), g = -1; if (i < 0) { z.gx = q.x; z.gz = q.z; return; }
  for (let k = 0; k < 14; k++) { const j = F.next(i); if (j < 0) { if (g < 0 && k === 0) { z.gx = q.x; z.gz = q.z; return; } break; } if (W.leap(i, j)) { if (k === 0) { z.jump = [i, j]; g = i; } break; } if (k < 2 || W.straight(z.x, z.y, z.z, N[j * 3], N[j * 3 + 1], N[j * 3 + 2])) g = j; else break; i = j; }
  if (g < 0) g = i; z.gx = N[g * 3]; z.gz = N[g * 3 + 2];
}
function hop(M, z) {
  const N = M.world.nodes, [i, j] = z.jump, y0 = z.y, y1 = N[j * 3 + 1], x1 = N[j * 3], z1 = N[j * 3 + 2], up_ = y1 - y0, top = up_ > .5 ? y1 : max(y0, y1) + .95; z.leap = { x0: z.x, y0, z0: z.z, x1, y1, z1, top, T: (.75 + max(0, top - y0) * .32) / ZOMBIES[z.kind].quick }; z.yaw = atan2(-(x1 - z.x), -(z1 - z.z)); z.jump = null; z.vx = z.vz = 0; set(z, 'Climb', 'leap'); say(M, 'haul', { z: z.id, x: z.x, y: z.y, z_: z.z });
}
function roll(M, z, dt) { // feet on the ground, down the steps, off the edge
  const W = M.world; slideAxis(M, z, 'x', z.vx * dt); slideAxis(M, z, 'z', z.vz * dt); const was = z.ground; z.vy -= G * dt; const ny = z.y + z.vy * dt, c = ny > 0 ? W.block(z.x, ny, z.z, R, z.h) : -1;
  if (ny <= 0) { z.y = 0; z.vy = 0; z.ground = true; } else if (c >= 0) { if (z.vy <= 0 && W.top(c) <= z.y + .05) { z.y = W.top(c); z.ground = true; } z.vy = 0; }
  else if (was && z.vy < 0) { const q = W.block(z.x, z.y - .37, z.z, R, .3); if (q >= 0 && W.top(q) <= z.y) { z.step -= z.y - W.top(q); z.y = W.top(q); z.vy = 0; } else if (z.y <= .37) { z.step -= z.y; z.y = 0; z.vy = 0; } else { z.y = ny; z.ground = false; } } else { z.y = ny; z.ground = false; }
}
/** they do not stand inside each other, and nobody walks through them */
function crush(M, dt) {
  const Z = M.zeds, k0 = min(1, dt * 10); for (let i = 0; i < Z.length; i++) { const a = Z[i], ra = ZOMBIES[a.kind].size * .36; if (a.state === 'leap') continue; for (let j = i + 1; j < Z.length; j++) { const b = Z[j]; if (b.state === 'leap' || abs(a.y - b.y) > 1.2) continue; let x = b.x - a.x, z = b.z - a.z; const w = ra + ZOMBIES[b.kind].size * .36; if (abs(x) > w || abs(z) > w) continue; let d = hypot(x, z); if (d > w) continue; if (d < .01) { x = 1; z = .3; d = 1; } const k = (w - d) * .5 * k0, ka = b.kind === 'brute' && a.kind !== 'brute' ? 1.7 : a.kind === 'brute' && b.kind !== 'brute' ? .3 : 1; slideAxis(M, a, 'x', -x / d * k * ka); slideAxis(M, a, 'z', -z / d * k * ka); slideAxis(M, b, 'x', x / d * k * (2 - ka)); slideAxis(M, b, 'z', z / d * k * (2 - ka)); } }
  for (const p of M.people) if (!p.far) bump(M, p, dt, true);
}
/** somebody who is played here against all of them */
export function bump(M, p, dt, both = false) { if (!p.alive || p.vault || p.down > 0) return; for (const z of M.zeds) { if (abs(z.y - p.y) > 1.5) continue; const w = .3 + ZOMBIES[z.kind].size * .3; let x = p.x - z.x, y = p.z - z.z; const d = hypot(x, y); if (d > w) continue; if (d < .01) { x = 1; y = 0; } const k = (w - d) * min(1, dt * 12) / max(.01, d), a = z.kind === 'brute' ? 1 : .55; slideAxis(M, p, 'x', x * k * a); slideAxis(M, p, 'z', y * k * a); if (both && a < 1 && z.state !== 'leap') { slideAxis(M, z, 'x', -x * k * (1 - a)); slideAxis(M, z, 'z', -y * k * (1 - a)); } } }

// ---- hits -------------------------------------------------------------------------------------------
/** somebody shoots one of them */
export function wound(M, z, by, dmg, head, how, sure = false) {
  if (!z.alive || M.phase !== 'live') return; if (M.net === 'guest') { if (by) say(M, 'hit', { id: by.id, who: z.id, life: 0, dmg, head, how, vest: 0, sure }); return; }
  if (sure) dmg = z.kind === 'brute' ? dmg * 2.5 : max(dmg, z.hp); dmg = min(z.hp, dmg); z.hp -= dmg; z.pain += dmg; const dead = z.hp <= .5; if (by) { by.damage += dmg; z.by.set(by.id, (z.by.get(by.id) || 0) + dmg); } say(M, 'zhit', { id: by ? by.id : -1, z: z.id, dmg, head, dead });
  if (!dead) { if (z.state === 'go' && z.pain > z.max * (z.kind === 'brute' ? .22 : .42)) { z.pain = 0; set(z, 'Hit', 'pain'); z.wait = .38; } else if (z.state === 'hit' && z.kind !== 'brute' && !z.struck && z.pain > z.max * .55) { z.pain = 0; set(z, 'Hit', 'pain'); z.wait = .38; } return; }
  z.alive = false; M.zeds.splice(M.zeds.indexOf(z), 1); const pts = ZOMBIES[z.kind].pts + (head ? WAVES.head : 0), help = []; if (by) { by.kills++; by.cash += pts; if (head) by.heads++; by.streak++; by.multi = M.t - by.multiT < 1.6 ? by.multi + 1 : 1; by.multiT = M.t; } for (const [id, d] of z.by) if (id !== by?.id && d > z.max * .25) { const p = M.people[id]; p.assists++; p.cash += WAVES.assist; help.push(id); }
  const a = by ? wrap(atan2(-(by.x - z.x), -(by.z - z.z)) - z.yaw) : 0; say(M, 'zdead', { id: by ? by.id : -1, z: z.id, kind: z.kind, x: z.x, y: z.y, z_: z.z, yaw: z.yaw, back: abs(a) < 1.5 && (z.clip !== 'Run' || head), how, head, pts, help, multi: by?.multi || 1 });
}
/** one of them hits somebody */
function maul(M, q, z) {
  if (q.safe > 0 || M.phase !== 'live') return; const K = ZOMBIES[z.kind], all = K.hurt * M.level.dead[1] * (1 + min(1, (M.horde.wave - 1) * .035)), held = min(q.vest, all * VEST.part), torn = held > 0 && held >= q.vest, d = hypot(q.x - z.x, q.z - z.z) || 1, push = K.push ? [(q.x - z.x) / d * K.push, (q.z - z.z) / d * K.push] : null;
  q.vest -= held; const dmg = min(q.hp, all - held); q.hp -= dmg; q.hurtT = 0; if (push && !q.far && !q.vault) { q.vx += push[0]; q.vz += push[1]; if (q.ground) { q.vy = 2.6; q.ground = false; } } say(M, 'hurt', { id: q.id, by: -1, x: z.x, z: z.z, dmg, held, torn, hp: max(.02, q.hp), push, big: z.kind === 'brute' });
  if (q.hp <= .01) { q.down = WAVES.bleed; q.falls++; q.streak = 0; q.aided = -9; if (q.wind > 0) { q.wind--; q.rise = WAVES.wind; } drop(M, q); say(M, 'down', { id: q.id, t: q.down, rise: q.rise }); }
}
/** on the knees, only the pistol is left; the same for the own soldier of a guest */
export function drop(M, q) { Object.assign(q, { hp: 1, vault: null, slide: 0, sprint: false, aim: 0, help: 0, kickP: 0, kickY: 0 }); if (!q.far && q.cur !== 1) { q.cur = 1; q.act = 'draw'; q.busy = .42; say(M, 'draw', { id: q.id }); } else if (!q.far) q.act = ''; }
export function up(M, q, by) { if (!q.alive || !(q.down > 0)) return; Object.assign(q, { down: 0, rise: 0, hp: q.maxHp * .5, hurtT: 0, safe: 1.6 }); if (by && by !== q) { by.revives++; by.cash += WAVES.revive; } say(M, 'up', { id: q.id, by: by ? by.id : -1 }); }
function out(M, q) { Object.assign(q, { alive: false, down: 0, hp: 0, vault: null, act: '', aim: 0, slide: 0, sprint: false }); q.deaths++; say(M, 'kill', { id: q.id, by: -1, how: 'zed', head: false, assist: [] }); }
/** who can be helped up from here */
export const fallen = (M, p) => { let b = null, bd = 1.9; if (standing(p) && !p.vault) for (const q of M.people) if (q !== p && q.alive && q.down > 0 && !(q.rise > 0) && abs(q.y - p.y) < 1.3) { const d = hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; b = q; } } return b; };
/** holding the key next to a friend on the ground */
export function helping(M, p, dt, use) { const q = use ? fallen(M, p) : null; if (!q) { p.help = 0; return false; } if (p.helpId !== q.id || !p.help) { p.helpId = q.id; p.help = 0; p.aidT = 0; } p.help += dt; if ((p.aidT -= dt) <= 0) { p.aidT = .4; q.aided = M.t; say(M, 'aid', { id: p.id, who: q.id }); } if (p.help >= WAVES.help) { p.help = 0; if (M.net === 'guest') say(M, 'help', { id: p.id, who: q.id }); else up(M, q, p); } return true; }

// ---- grenades ---------------------------------------------------------------------------------------
export function shake(M, n) { const g = NADES.frag, W = M.world, by = M.people[n.id]; for (const z of [...M.zeds]) { const b = corpus(z), d = max(0, hypot(n.x - z.x, max(0, n.y - z.y - 1.6, z.y - n.y), n.z - z.z) - R); if (d >= g.far) continue; if (!W.sees(n.x, n.y + .3, n.z, b[1][0], b[1][1], b[1][2]) && !W.sees(n.x, n.y + .5, n.z, z.x, z.y + .5, z.z)) continue; wound(M, z, by, g.damage * 2.4 * (1 + M.horde.wave * .1) * (1 - max(0, d - g.near) / (g.far - g.near)) ** 1.3, false, 'frag'); } }
export function stun(M, n) { for (const z of M.zeds) { const d = hypot(n.x - z.x, n.y - z.y - 1, n.z - z.z); if (d > 11 || z.state === 'rise' || z.state === 'leap' || !M.world.sees(n.x, n.y + .4, n.z, z.x, z.y + 1.5, z.z)) continue; set(z, 'Idle', 'daze'); z.wait = (z.kind === 'brute' ? 2.4 : 4.6) * (1 - d / 22); } }

// ---- buying -----------------------------------------------------------------------------------------
/** what it costs this person now, or 0 when there is nothing to get */
export function price(p, id) {
  if (id.startsWith('gun:')) return p.primary === id.slice(4) ? 0 : SHOP.gun.cost; const S = SHOP[id]; if (!S) return 0;
  if (id === 'ammo') return p.guns.some(g => g.spare < g.g.spare || g.mag < g.g.mag) ? S.cost : 0; if (id === 'vest') return p.vest < VEST.full ? S.cost : 0; if (id === 'nades') return Object.keys(NADES).some(k => p.nades[k] < NADES[k].each) ? S.cost : 0; if (id === 'power') return S.costs[p.power] || 0; if (id === 'wind') return p.wind ? 0 : S.cost; return 0;
}
/** what changes on the person; done on both ends of the line */
export function receive(p, id) {
  if (id.startsWith('gun:')) { const k = id.slice(4), g = p.kit?.[k] || GUNS[k]; p.primary = k; p.guns[0] = { k, g, mag: g.mag, spare: g.spare }; if (p.cur === 0) { p.act = 'draw'; p.busy = .42; p.aim = 0; } }
  else if (id === 'ammo') for (const g of p.guns) { g.mag = g.g.mag; g.spare = g.g.spare; } else if (id === 'vest') p.vest = VEST.full; else if (id === 'nades') for (const k in NADES) p.nades[k] = NADES[k].each; else if (id === 'power') p.power++; else if (id === 'wind') p.wind = 1;
}
export function buy(M, p, id) { if (!p.alive || M.phase !== 'live') return false; const c = M.net === 'host' && p.far && ['ammo', 'nades'].includes(id) ? SHOP[id].cost : price(p, id); if (!c || p.cash < c || id.startsWith('gun:') && !Object.hasOwn(GUNS, id.slice(4))) return false; if (M.net === 'guest') { say(M, 'buy', { id: p.id, item: id }); return true; } p.cash -= c; receive(p, id); say(M, 'bought', { id: p.id, item: id, cash: p.cash }); return true; }

// ---- the bots: they stay with you, shoot, step back and help ------------------------------------------
export function guard(M, p, dt) {
  const B = p.bot, W = M.world, I = p.input, L = p.level, G0 = gun(p), g = G0.g, ey = p.y + p.eye, white = glare(p); I.f = I.s = 0; I.fire = I.aim = I.sprint = I.crouch = I.jump = I.use = false; if (!B.ready) Object.assign(B, { ready: true, tick: M.rand() * .1, on: 0, err: [0, 0], errT: 0, way: null, wi: 0, wayT: 0, rest: 0, burst: 0, ty: p.yaw, tp: 0, stuck: 0, lx: p.x, lz: p.z, side: 1, sideT: 0 }); if (M.phase !== 'live') return;
  if ((B.tick -= dt) <= 0) { // eyes
    B.tick += .1; let b = null, bv = 1e9; B.near = null; B.nd = 1e9; if (white < .5) for (const z of M.zeds) { const d = hypot(z.x - p.x, z.z - p.z) + abs(z.y - p.y); if (d < B.nd) { B.nd = d; B.near = z; } if (d > 45 || d - (z === B.aim ? 3 : 0) > bv) continue; const off = abs(wrap(atan2(-(z.x - p.x), -(z.z - p.z)) - p.yaw)); if (d > 9 && off > L.fov * 1.25 && z !== B.aim) continue; const c = corpus(z); if (!W.sees(p.x, ey, p.z, ...c[1]) && !W.sees(p.x, ey, p.z, ...c[0])) continue; if (hidden(M, p.x, ey, p.z, ...c[1])) continue; bv = d - (z === B.aim ? 3 : 0) + (z.kind === 'brute' && d > 8 ? 5 : 0); b = z; } if (b !== B.aim) { B.aim = b; B.on = 0; }
  }
  const z = B.aim?.alive ? B.aim : null; let look = null;
  if (z) {
    B.on += dt; const c = corpus(z), d = hypot(z.x - p.x, z.z - p.z), top = z.kind === 'brute' || (p.id + (z.id % 3)) % 3 === 0 ? c[0] : [(c[1][0] + c[2][0]) / 2, c[1][1] * .75 + c[2][1] * .25, (c[1][2] + c[2][2]) / 2]; if ((B.errT -= dt) <= 0) { B.errT = .25 + M.rand() * .25; const a = M.rand() * 2 * PI, r = (L.floor + (L.err - L.floor) * exp(-B.on / L.settle)) * (.5 + M.rand()); B.err = [cos(a) * r, sin(a) * r * .7]; }
    look = [atan2(-(top[0] - p.x), -(top[2] - p.z)) + B.err[0] - p.kickY * .7, atan2(top[1] - ey, d) + B.err[1] - p.kickP * .7]; const off = hypot(wrap(look[0] - p.yaw), look[1] - p.pitch); I.aim = d > 7 || !!g.scope && d > 5;
    if (B.on > L.react * .7 && off < max(.04, .32 / max(1, d)) + (g.pellets ? .05 : 0) && (B.rest -= dt) <= 0 && (!g.scope || p.aim > .85 || d < 6) && !(g.pellets && d > 17)) { if (g.auto) { I.fire = true; if ((B.burst += dt) > (d < 9 ? .9 : .35)) { B.burst = 0; B.rest = .15 + d * .006; } } else if (p.cool <= 0) { I.fire = !p.trigger; if (I.fire) B.rest = .12; } }
    if (G0.mag === 0) { if (d < 7 && p.cur === 0 && p.guns[1].mag > 0) I.swap = true; else I.reload = true; }
  } else { B.on = 0; if (p.cur === 1 && !(p.down > 0) && !p.act && (p.guns[0].mag || p.guns[0].spare)) I.swap = true; else if (!p.act && G0.mag < g.mag * .7) I.reload = true; }
  for (const q of p.guns) if (q.spare < q.g.mag) q.spare = q.g.spare; // they brought enough
  // where to stand: with a friend on the ground, or near a person who plays
  if (!(p.down > 0)) {
    const hurt = M.people.filter(q => q !== p && q.alive && q.down > 0 && !(q.rise > 0)).sort((a, b) => a.down - b.down)[0], mine = hurt && !M.people.some(q => q !== p && standing(q) && !q.human && hypot(q.x - hurt.x, q.z - hurt.z) + (q.id < p.id ? -.1 : 0) < hypot(p.x - hurt.x, p.z - hurt.z)), boss = M.people.filter(q => q.human && standing(q) && q !== p).sort((a, b) => hypot(a.x - p.x, a.z - p.z) - hypot(b.x - p.x, b.z - p.z))[0] || M.people.find(q => standing(q) && q !== p); let to = null;
    if (mine) { to = hurt; if (fallen(M, p) === hurt && (B.nd > 2.6 || p.help > 1.4)) { I.use = true; I.crouch = true; to = null; B.way = null; } } else if (boss) { if (!B.post || hypot(B.post.bx - boss.x, B.post.bz - boss.z) > 3.5 || (B.postT -= dt) <= 0) { B.postT = 6; const a = p.id * 2.4 + M.rand(), r = 2.6 + (p.id % 3) * .9, n = W.near(boss.x + cos(a) * r, boss.y, boss.z + sin(a) * r); B.post = n >= 0 ? { x: W.nodes[n * 3], y: W.nodes[n * 3 + 1], z: W.nodes[n * 3 + 2], bx: boss.x, bz: boss.z } : { x: boss.x, y: boss.y, z: boss.z, bx: boss.x, bz: boss.z }; } if (hypot(B.post.x - p.x, B.post.z - p.z) > (B.way ? .9 : 2.2) || abs(B.post.y - p.y) > 1.5) to = B.post; }
    const flee = !I.use && B.near && B.nd < (g.pellets ? 2.6 : 4.2) && B.near.state !== 'rise'; let mx = 0, mz = 0;
    if (flee) { for (const q of M.zeds) { const d = hypot(q.x - p.x, q.z - p.z); if (d < 7 && abs(q.y - p.y) < 2.5) { mx += (p.x - q.x) / d / (d + .3); mz += (p.z - q.z) / d / (d + .3); } } const l = hypot(mx, mz) || 1; mx /= l; mz /= l; let best = null, bv = -9; for (const a of [0, .6, -.6, 1.2, -1.2, 1.8, -1.8]) { const x = mx * cos(a) - mz * sin(a), y = mx * sin(a) + mz * cos(a); let e = 0; while (e < 3.5 && W.block(p.x + x * (e + .5), p.y + .4, p.z + y * (e + .5), .28, 1.2) < 0) e += .5; const v = e - abs(a) * .9 + (a * B.side > 0 ? .3 : 0); if (v > bv) { bv = v; best = [x, y]; } } [mx, mz] = best; if ((B.sideT -= dt) <= 0) { B.sideT = 1.5 + M.rand() * 2; B.side = -B.side; } B.way = null; if (B.nd > 2.2 && !z) I.sprint = true; }
    else if (to) {
      if ((B.wayT -= dt) <= 0 || !B.way && B.wayT < .6) { B.wayT = 1.1 + M.rand() * .4; B.way = W.path(p.x, p.y, p.z, to.x, to.y, to.z); B.wi = 0; }
      if (B.way) { while (B.wi < B.way.length - 1 && hypot(B.way[B.wi][0] - p.x, B.way[B.wi][2] - p.z) < .45) B.wi++; if (B.way[B.wi][3] == null) { let e = B.wi + 1; while (e < B.way.length && e < B.wi + 8 && B.way[e][3] == null) e++; for (let j = e - 1; j > B.wi; j--) if (W.straight(p.x, p.y, p.z, ...B.way[j])) { B.wi = j; break; } } const n = B.way[B.wi], d = hypot(n[0] - p.x, n[2] - p.z); if (d > .15) { mx = (n[0] - p.x) / d; mz = (n[2] - p.z) / d; } if (n[3] != null && d < 2.6) { look = [n[3], n[1] - p.y > 1.4 ? .35 : 0]; B.up = M.t + .3; if (abs(wrap(n[3] - p.yaw)) < .3 && !p.act && p.ground && (B.hopT = (B.hopT || 0) - dt) <= 0) { I.jump = true; B.hopT = .5; } } if (!look && d > .3) look = [atan2(-mx, -mz), 0]; I.sprint = !z && hypot(to.x - p.x, to.z - p.z) > 7; if (B.wi >= B.way.length - 1 && d < .5) B.way = null; }
    } else B.way = null;
    if (mx || mz) { const s = sin(p.yaw), c = cos(p.yaw); I.f = -(mx * s + mz * c); I.s = mx * c - mz * s; if (I.f < .4) I.sprint = false; if ((B.stuck += dt) > .7) { if (hypot(p.x - B.lx, p.z - B.lz) < .3) { I.jump = true; B.way = null; B.post = null; B.side = -B.side; } B.stuck = 0; B.lx = p.x; B.lz = p.z; } } else { B.stuck = 0; B.lx = p.x; B.lz = p.z; }
  }
  if (!look && B.near && B.nd < 30) look = [atan2(-(B.near.x - p.x), -(B.near.z - p.z)), 0]; if (!look && (B.gazeT = (B.gazeT || 0) - dt) <= 0) { B.gazeT = 2 + M.rand() * 3; B.ty = p.yaw + (M.rand() - .5) * 2.6; B.tp = 0; } if (look) { B.ty = look[0]; B.tp = look[1]; } if (white > .5) { I.fire = I.aim = false; }
  const cap = L.turn * dt * 1.2, k = 1 - exp(-dt * (7 + L.turn)), dy = wrap(B.ty - I.yaw), dp = B.tp - I.pitch; I.yaw = wrap(I.yaw + max(-cap, min(cap, dy * k))); I.pitch += max(-cap, min(cap, dp * k)); if (I.aim) I.sprint = false;
}
