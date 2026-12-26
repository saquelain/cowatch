/* The match: people, movement, guns, damage, rules. Runs without graphics, so tools/balance.mjs can play thousands of matches.
 * Everything that is worth showing or hearing is put into match.events. */
import { GUNS, LEVELS, NADES, POWER, RULES, SIZES, VEST, VIEW, ZOMBIES } from './data.js';
import { think } from './bots.js';
import { bump, corpus, dusk, guard, helping, night, shake, startSpot, stun, wound } from './horde.js';
export const EYE = 1.66, LOW = 1.12, TALL = 1.8, SHORT = 1.2, R = .32, RUN = 5, SPRINT = 6.9, CROUCH = 2.5, G = 15, JUMP = 5.1;
const { abs, atan2, cos, hypot, max, min, PI, sin, sqrt, exp } = Math;
export const wrap = a => { a = (a + PI) % (2 * PI); return a < 0 ? a + PI : a - PI; };
export const rng = seed => { let s = seed >>> 0 || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

/** players: [[{ who, gun, name, human }...], [...]]; side: which half of the town team 0 starts in */
export function newMatch(world, { size = '3v3', rules = 'dm', level = 'normal', players, seed = 1, side = 0 }) {
  const rand = rng(seed), M = { world, size, zeds: [], horde: null, rule: RULES[rules], rules, level: LEVELS[level], limit: RULES[rules].limit[size], rand, t: 0, clock: RULES[rules].time, phase: 'ready', wait: 3.2, round: 1, score: [0, 0], side, people: [], events: [], noises: [], flashes: [], nades: [], clouds: [], over: null, last: null, net: '' };
  const big = max(players[0].length, players[1].length);
  players.forEach((team, t) => team.forEach((p, i) => {
    const hp = Math.round(100 * (1 + (big / team.length - 1) * RULES[rules].tough));
    M.people.push({ id: M.people.length, team: t, slot: i, who: p.who, name: p.name, human: !!p.human, far: !!p.far, life: 0, thrown_: 0, primary: p.gun, kit: p.kit, level: p.level || (t === 0 && !p.human ? LEVELS.normal : M.level), maxHp: hp,
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, h: TALL, eye: EYE, step: 0, ground: true, alive: false, hp, vest: VEST.full, hurtT: 99, kickP: 0, kickY: 0, bloom: 0, aim: 0, cool: 0, busy: 0, act: '', vault: null, slide: 0, slideCd: 0, blind: 0, sprint: false, crouch: false, foot: 0, safe: 0,
      guns: [], cur: 0, nades: { flash: 0, frag: 0, smoke: 0 }, kind: 'flash', view: VIEW, kills: 0, deaths: 0, assists: 0, heads: 0, damage: 0, hold: 0, streak: 0, multi: 0, multiT: 0, by: new Map(), back: 0, input: blank(), bot: { taste: 1 + i + t * 7 + (seed % 97), } });
  }));
  startRound(M); return M;
}
export const blank = () => ({ f: 0, s: 0, yaw: 0, pitch: 0, jump: false, crouch: false, sprint: false, aim: false, fire: false, reload: false, swap: false, nade: false });
export const gun = p => p.guns[p.cur];
/** the numbers of the gun in the hands, parts included */
export const nums = p => p.guns[p.cur].g;
export const enemies = (M, p) => M.people.filter(q => q.team !== p.team && q.alive);
const say = (M, type, o) => M.events.push({ type, ...o });

function equip(p) { p.guns = [p.primary, 'pistol'].map(k => { const g = p.kit?.[k] || GUNS[k]; return { k, g, mag: g.mag, spare: g.spare }; }); p.cur = 0; for (const k in NADES) p.nades[k] = NADES[k].each; }
export function place(M, p, s) {
  Object.assign(p, { x: s.x, y: s.y, z: s.z, vx: 0, vy: 0, vz: 0, yaw: s.yaw, pitch: 0, h: TALL, eye: EYE, step: 0, ground: true, alive: true, hp: p.maxHp, vest: VEST.full, hurtT: 99, kickP: 0, kickY: 0, bloom: 0, aim: 0, cool: 0, busy: 0, act: '', vault: null, slide: 0, slideCd: 0, blind: 0, sprint: false, crouch: false, safe: M.rules === 'rounds' ? 0 : 1.2, back: 0, down: 0, rise: 0, help: 0 }); p.life++;
  equip(p); p.by.clear(); Object.assign(p.input, blank(), { yaw: s.yaw }); p.bot = { taste: p.bot.taste + 1 }; say(M, 'spawn', { id: p.id, life: p.life, x: p.x, y: p.y, z: p.z, yaw: p.yaw });
}
function startRound(M) {
  M.phase = 'ready'; M.wait = M.round === 1 ? 3.2 : 2.6; M.clock = M.rule.time; M.nades.length = M.clouds.length = 0; M.noises.length = 0; M.quiet = 0;
  if (M.rule.crew) dusk(M);
  for (const p of M.people) { const s = M.world.mode.spawns[(p.team ^ M.side) ? 'B' : 'A']; place(M, p, M.horde ? startSpot(M, p.slot) : s[p.slot % s.length]); p.safe = 0; }
  say(M, 'round', { n: M.round });
}
function respawn(M, p) {
  let best = null, d = -1e9; const E = enemies(M, p), A = M.people.filter(q => q.team === p.team && q.alive && q !== p);
  for (const s of M.world.town.respawns) {
    if (M.world.small && !s.small) continue; let v = min(...E.map(e => hypot(e.x - s.x, (e.y - s.y) * 2, e.z - s.z)), M.world.reach) + M.rand() * 5;
    for (const e of E) if (M.world.sees(e.x, e.y + e.eye, e.z, s.x, s.y + 1.4, s.z)) v -= 22;
    for (const a of A) { const q = hypot(a.x - s.x, a.z - s.z); if (q < 1.2) v -= 60; else if (q < 14) v += 3; }
    if (v > d) { d = v; best = s; }
  }
  place(M, p, best);
}

// ---- moving -------------------------------------------------------------------------------------
export function slideAxis(M, p, ax, d) {
  if (!d) return; const W = M.world, o = p[ax]; p[ax] += d; const c = W.block(p.x, p.y, p.z, R, p.h); if (c < 0) return;
  const up = W.top(c) - p.y;
  if (up <= .37 && (p.ground || p.vy < 1) && W.block(p.x, W.top(c), p.z, R, p.h) < 0) { p.step += up; p.y = W.top(c); if (!p.ground) { p.vy = 0; p.ground = true; } return; }
  p[ax] = o; p['v' + ax] = 0;
}
const soft = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Space at something wide enough to stand on: up onto it. Space at a window sill, railing or wall from waist height up: over it. Anything else: false, and the jump happens. */
function vault(M, p, air = false) {
  if (p.act === 'nade' || p.act === 'put') return false; const l = M.world.ledge(p.x, p.y, p.z, p.yaw, false, air); if (!l || (l.tall && !p.human && !(p.bot.up > M.t))) return false; // a bot only pulls itself up where it means to
  const v = hypot(p.vx, p.vz), d = hypot(l.x - p.x, l.z - p.z), T = l.tall ? .84 + (l.h - 1.4) * .3 : l.climb ? min(.8, max(.6, .47 + d * .16 + max(0, l.h - .95) * .25 - v * .01)) : min(.52, max(.32, .235 + d * .122 - v * .014 + max(0, l.h - 1) * .1)), up = min(.46, max(.32, (l.face - .15) / d)), over = min(.8, max(.56, (l.len - .22) / d));
  p.vault = { ...l, yaw: Math.atan2(-l.nx, -l.nz), t: 0, u: 0, T, up, over, x0: p.x, y0: p.y, z0: p.z, d, k: 0, rose: 0, lag: 1 + max(0, .5 - l.face) * 1.5 }; p.act = ''; p.busy = 0; p.auto = 0; p.slide = 0; p.sprint = false; p.crouch = false; p.queued = false; say(M, 'vault', { id: p.id, v: p.vault }); M.noises.push({ x: p.x, y: p.y, z: p.z, team: p.team, id: p.id, r: 9, t: M.t }); return true;
}
/** up onto a crate; the same rise and way forward as in tools/anim/climb.py and mantle.py */
function climbing(M, p, dt) {
  const v = p.vault, u = min(1, (v.t += dt) / v.T), near = max(0, v.face - .36), rise = v.tall ? .16 * soft(0, .22, u) + .44 * soft(.26, .6, u) + .4 * soft(.5, .86, u) : soft(.06, .6, u), s = (v.tall ? near * soft(0, .25, u) + (v.d - near) * soft(.56, .96, u) : near * soft(0, .34, u) + (v.d - near) * soft(.34, .95, u)) / v.d;
  v.u = u; v.k = v.tall ? soft(.46, .68, u) * (1 - soft(.78, 1, u)) : soft(0, .3, u) * (1 - soft(.6, 1, u)); p.x = v.x0 + (v.x - v.x0) * s; p.z = v.z0 + (v.z - v.z0) * s; p.y = v.y0 + (v.top - v.y0) * rise; p.eye = EYE + (1.02 - EYE) * v.k; p.h = SHORT; p.step *= exp(-dt * 13); p.ground = true; p.vx = v.nx * v.d / v.T; p.vz = v.nz * v.d / v.T; if (u < 1) return;
  p.x = v.x; p.y = v.top; p.z = v.z; p.vx = v.nx * 1.5; p.vz = v.nz * 1.5; p.vy = 0; p.crouch = M.world.block(p.x, p.y, p.z, R, TALL) >= 0; p.h = p.crouch ? SHORT : TALL; p.vault = null; p.foot = 1; if (!p.far) say(M, 'land', { id: p.id, hard: 2.2 });
}
function vaulting(M, p, dt) {
  if (p.vault.climb) return climbing(M, p, dt);
  const v = p.vault, u = min(1, (v.t += dt) / v.T), a = soft(0, v.up, u), b = soft(v.over, 1, u), s = (u * .7 + soft(0, 1, u) * .3) ** v.lag, along = (v.x - v.x0) * v.nx + (v.z - v.z0) * v.nz, X = v.x - v.x0 - v.nx * along, Z = v.z - v.z0 - v.nz * along; v.k = a * (1 - b); v.u = u < v.up ? u / v.up * .38 : u < v.over ? .38 + (u - v.up) / (v.over - v.up) * .3 : .68 + (u - v.over) / (1 - v.over) * .32; // the same moments as in the animation
  p.x = v.x0 + v.nx * along * s + X * a; p.z = v.z0 + v.nz * along * s + Z * a; p.y = b > 0 ? v.top + (v.y - v.top) * b : v.y0 + (v.top - v.y0) * a; p.eye = EYE + (.7 - EYE) * v.k; p.h = SHORT; p.step *= exp(-dt * 13); p.ground = true;
  p.vx = v.nx * v.d / v.T; p.vz = v.nz * v.d / v.T; if (u < 1) return;
  const W = M.world, fast = min(5.4, v.d / v.T * 1.2); p.x = v.x; p.y = v.y; p.z = v.z; p.vx = v.nx * fast; p.vz = v.nz * fast; p.ground = v.y - v.floor < .02; p.vy = p.ground ? 0 : -.5; p.crouch = W.block(p.x, p.y, p.z, R, TALL) >= 0; p.h = p.crouch ? SHORT : TALL; p.vault = null; p.foot = 1; if (p.ground && !p.far) say(M, 'land', { id: p.id, hard: 3.4 });
}
function move(M, p, dt, I) {
  if (p.vault) { I.jump = false; vaulting(M, p, dt); return; }
  if (I.jump && p.ground && p.slide <= 0 && vault(M, p)) { I.jump = false; return; }
  // Space again in the air: hold on to what the hands reach, now or in the next moments of the jump
  if (p.ground) p.reach = 0; else if (I.jump && (p.human || p.bot.up > M.t)) p.reach = .6; if (p.reach > 0) { p.reach -= dt; if (vault(M, p, true)) { p.reach = 0; I.jump = false; return; } }
  const W = M.world, g = nums(p), l = max(1, hypot(I.f, I.s)), f = I.f / l, s = I.s / l, sn = sin(p.yaw), cs = cos(p.yaw);
  p.slideCd = max(0, p.slideCd - dt);
  const fast = hypot(p.vx, p.vz), wantSprint = I.sprint && I.f > .3 && !I.crouch && !I.aim && p.act !== 'reload' && !(I.fire && p.cool > 0);
  if (I.crouch && !p.crouch && p.ground && p.sprint && fast > 5.4 && p.slideCd <= 0) { p.slide = 1; p.slideCd = 1.7; p.vx *= 1.25; p.vz *= 1.25; say(M, 'slide', { id: p.id }); }
  if (p.slide > 0) { p.slide -= dt; if (!p.ground) p.slide = min(p.slide, .15); if (I.jump) p.slide = 0; }
  p.sprint = wantSprint && p.ground ? true : wantSprint && p.sprint;
  p.crouch = I.crouch || p.slide > 0 || (p.h < TALL && W.block(p.x, p.y, p.z, R, TALL) >= 0);
  p.h = p.crouch ? SHORT : TALL;
  const speed = p.slide > 0 ? 0 : p.crouch ? CROUCH : p.sprint ? SPRINT * g.move : (RUN - 2.1 * p.aim) * g.move * (I.walk ? .55 : 1) * (I.f < -.3 ? .85 : 1);
  if (p.slide > 0) { const q = exp(-dt * .65); p.vx *= q; p.vz *= q; }
  else { const wx = (-sn * f + cs * s) * speed, wz = (-cs * f - sn * s) * speed, k = 1 - exp(-dt * (p.ground ? (hypot(I.f, I.s) > .05 ? 12 : 15) : 2.6)); p.vx += (wx - p.vx) * k; p.vz += (wz - p.vz) * k; }
  slideAxis(M, p, 'x', p.vx * dt); slideAxis(M, p, 'z', p.vz * dt);
  if (I.jump && p.ground && !(p.crouch && p.slide <= 0 && W.block(p.x, p.y, p.z, R, TALL) >= 0)) { p.vy = JUMP; p.ground = false; say(M, 'jump', { id: p.id }); }
  I.jump = false; const was = p.ground, fall = p.vy; p.vy -= G * dt; const ny = p.y + p.vy * dt, c = ny > 0 ? W.block(p.x, ny, p.z, R, p.h) : -1;
  if (ny <= 0) { p.y = 0; p.vy = 0; p.ground = true; }
  else if (c >= 0) { if (p.vy <= 0 && W.top(c) <= p.y + .05) { p.y = W.top(c); p.ground = true; } p.vy = 0; }
  else if (was && p.vy < 0) { // walking down steps
    const q = W.block(p.x, p.y - .37, p.z, R, .3); if (q >= 0 && W.top(q) <= p.y) { p.step -= p.y - W.top(q); p.y = W.top(q); p.vy = 0; } else if (p.y <= .37) { p.step -= p.y; p.y = 0; p.vy = 0; } else { p.y = ny; p.ground = false; }
  } else { p.y = ny; p.ground = false; }
  if (!was && p.ground) say(M, 'land', { id: p.id, hard: -fall });
  p.step *= exp(-dt * 13); p.eye += ((p.slide > 0 ? .82 : p.crouch ? LOW : EYE) - p.eye) * (1 - exp(-dt * 13));
  // steps you can hear
  const v = hypot(p.vx, p.vz); if (p.ground && p.slide <= 0 && v > 1) { p.foot += v * dt; const stride = p.sprint ? 2.5 : p.crouch ? 1.5 : 2; if (p.foot > stride) { p.foot = 0; const loud = p.crouch || I.walk ? .25 : p.sprint ? 1 : .65; say(M, 'step', { id: p.id, loud }); if (loud > .5) M.noises.push({ x: p.x, y: p.y, z: p.z, team: p.team, id: p.id, r: p.sprint ? 13 : 8, t: M.t }); } } else p.foot = min(p.foot, 1.2);
}

// ---- where a body can be hit --------------------------------------------------------------------
const H = { head: [0, 0, 0], a: [0, 0, 0], b: [0, 0, 0], k: [0, 0, 0], arms: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]] };
/* arms with a gun in the hands, measured on the models: shoulder, elbow, hand; [right, up, forward] from the top of the chest */
const ARMS = [[-.12, .02, .12], [-.1, -.15, .28], [.06, -.1, .48], [.28, .03, 0], [.4, -.14, .06], [.2, -.02, .2]];
/** head centre, chest top, hips, feet, arms for the pose the soldier is in */
export function body(p) {
  const v = min(1, hypot(p.vx, p.vz) / 2), c = p.crouch ? (p.slide > 0 ? 2 : 1 - v * .45) : 0, sx = -sin(p.yaw), sz = -cos(p.yaw), run = p.crouch ? 0 : v * (p.sprint ? .12 : .06);
  const set = (o, f, y) => { o[0] = p.x + sx * f; o[1] = p.y + y; o[2] = p.z + sz * f; };
  if (p.vault) { const k = p.vault.k, m = (a, b) => a + (b - a) * k; set(H.head, m(.1, .12), m(1.73, .84)); set(H.a, m(0, .02), m(1.42, .55)); set(H.b, 0, m(1, .3)); set(H.k, m(0, .5), m(.12, .16)); }
  else if (c === 2) { set(H.head, -.12, .92); set(H.a, -.12, .68); set(H.b, 0, .3); set(H.k, .7, .2); }
  else { set(H.head, .1 + run + c * .2, 1.73 - c * .53 - run * .4); set(H.a, run * .6 + c * .12, 1.42 - c * .5); set(H.b, 0, 1 - c * .45); set(H.k, c * .12, .12); }
  ARMS.forEach(([r, u, f], i) => { const o = H.arms[i]; f += c === 1 ? .1 : 0; o[0] = H.a[0] - sz * r + sx * f; o[1] = H.a[1] + u; o[2] = H.a[2] + sx * r + sz * f; });
  return H;
}
/* closest approach of a line o + d·t to a segment a-b */
function toSegment(ox, oy, oz, dx, dy, dz, a, b, r, far) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = ox - a[0], wy = oy - a[1], wz = oz - a[2], B = dx * ux + dy * uy + dz * uz, C = ux * ux + uy * uy + uz * uz, D = dx * wx + dy * wy + dz * wz, E = ux * wx + uy * wy + uz * wz, q = C - B * B;
  let s = q > 1e-6 ? (E - B * D) / q : 0; s = s < 0 ? 0 : s > 1 ? 1 : s; const t = B * s - D; if (t < 0 || t > far) return -1;
  const x = ox + dx * t - a[0] - ux * s, y = oy + dy * t - a[1] - uy * s, z = oz + dz * t - a[2] - uz * s, e = x * x + y * y + z * z; return e > r * r ? -1 : max(0, t - sqrt(r * r - e));
}
/** First enemy on a line: { who, part, d } or null */
export function target(M, p, ox, oy, oz, dx, dy, dz, far, grow = 0) {
  let best = null, d = far;
  for (const q of M.people) {
    if (!q.alive || q.team === p.team) continue; const x = q.x - ox, y = q.y + .9 - oy, z = q.z - oz, t = x * dx + y * dy + z * dz; if (t < -1 || x * x + y * y + z * z - t * t > (1.5 + grow) ** 2) continue;
    const b = body(q); let h = toSegment(ox, oy, oz, dx, dy, dz, b.head, [b.head[0], b.head[1] + .05, b.head[2]], .15 + grow, d); if (h >= 0) { d = h; best = { who: q, part: 'head', d }; }
    h = toSegment(ox, oy, oz, dx, dy, dz, b.a, b.b, .21 + grow, d); if (h >= 0 && (h < d - .12 || best?.who !== q)) { d = h; best = { who: q, part: 'body', d }; }
    h = toSegment(ox, oy, oz, dx, dy, dz, b.b, b.k, .2 + grow, d); if (h >= 0 && (h < d - .05 || best?.who !== q)) { d = h; best = { who: q, part: 'legs', d }; }
    if (best?.who !== q && !q.vault) for (const i of [0, 1, 3, 4]) { h = toSegment(ox, oy, oz, dx, dy, dz, b.arms[i], b.arms[i + 1], .06 + grow, d); if (h >= 0) { d = h; best = { who: q, part: 'arms', d }; } } // only where the shot misses everything behind the arm
  }
  for (const z of M.zeds) { // the dead: where their animation has them now
    const x = z.x - ox, y = z.y + .9 - oy, w = z.z - oz, t = x * dx + y * dy + w * dz; if (t < -1 || x * x + y * y + w * w - t * t > (1.7 + grow) ** 2) continue; const [hd, nk, hp, ft, l, r] = corpus(z), k = ZOMBIES[z.kind].size, wide = z.kind === 'brute' ? 1.3 : 1;
    let h = toSegment(ox, oy, oz, dx, dy, dz, hd, [hd[0], hd[1] + .04, hd[2]], .15 * k + grow, d); if (h >= 0) { d = h; best = { who: z, part: 'head', d }; }
    h = toSegment(ox, oy, oz, dx, dy, dz, nk, hp, .2 * wide + grow, d); if (h >= 0 && (h < d - .12 || best?.who !== z)) { d = h; best = { who: z, part: 'body', d }; }
    h = toSegment(ox, oy, oz, dx, dy, dz, hp, ft, .19 * wide + grow, d); if (h >= 0 && (h < d - .05 || best?.who !== z)) { d = h; best = { who: z, part: 'legs', d }; }
    if (best?.who !== z) for (const a of [l, r]) { h = toSegment(ox, oy, oz, dx, dy, dz, nk, a, .07 * wide + grow, d); if (h >= 0) { d = h; best = { who: z, part: 'arms', d }; } }
  }
  return best;
}
export const spread = p => { const g = nums(p), v = hypot(p.vx, p.vz); return (g.hip + (g.aim - g.hip) * p.aim * p.aim) * (1 + (p.crouch && p.slide <= 0 ? -.25 : 0) + min(1, v / 5) * (g.scope ? 1.2 : .55) * (1 - p.aim * .45)) + (p.ground ? 0 : .03 + (g.scope ? .04 : 0)) + p.bloom * (1 - .55 * p.aim); };

function shoot(M, p) {
  const G0 = gun(p), g = G0.g, W = M.world, last = G0.mag === 1, sp = spread(p), oy = p.y + p.eye, yaw = p.yaw + p.kickY, pitch = p.pitch + p.kickP, ends = [], sum = new Map(); let head = null;
  G0.mag--; p.cool = g.rate; p.safe = 0;
  for (let i = 0; i < (g.pellets || 1); i++) {
    const a = M.rand() * 2 * PI, r = g.pellets ? sp * sqrt((i + M.rand()) / g.pellets) : sp * sqrt(M.rand()), yy = yaw + cos(a) * r / max(.2, cos(pitch)), pp = pitch + sin(a) * r, dx = -sin(yy) * cos(pp), dy = sin(pp), dz = -cos(yy) * cos(pp);
    const far = W.cast(p.x, oy, p.z, dx, dy, dz, 120), box = W.ray.box, axis = W.ray.axis, sign = W.ray.sign, h = target(M, p, p.x, oy, p.z, dx, dy, dz, far), d = h ? h.d : far;
    ends.push({ x: p.x + dx * d, y: oy + dy * d, z: p.z + dz * d, who: h ? h.who.id : -1, part: h?.part, axis, sign, surface: h ? '' : box === -1 ? 'sky' : box === -2 ? 'ground' : W.surface(box) });
    if (h) { const k = d <= g.near ? 1 : d >= g.far ? g.least : 1 - (1 - g.least) * (d - g.near) / (g.far - g.near), dmg = g.damage * k * (h.part === 'head' ? g.head : h.part === 'legs' ? g.legs : h.part === 'arms' ? g.arms || .85 : 1); const e = sum.get(h.who) || { dmg: 0, vest: 0, head: false, sure: false }; e.dmg += dmg; if (g.sure) e.sure ||= h.part !== 'legs'; else if (h.part === 'body') e.vest += dmg; e.head ||= h.part === 'head'; sum.set(h.who, e); }
  }
  say(M, 'shot', { id: p.id, gun: G0.k, last, ends, aim: p.aim });
  M.noises.push({ x: p.x, y: p.y, z: p.z, team: p.team, id: p.id, r: g.quiet || 45, t: M.t });
  const m = 1 - .3 * p.aim - (p.crouch ? .12 : 0); p.kickP += g.kick[0] * m * (.8 + M.rand() * .4); p.kickY += g.kick[1] * m * (M.rand() * 2 - 1) * 1.1; p.bloom = min(.03, p.bloom + g.bloom);
  for (const [q, e] of sum) hurt(M, q, p, q.zed ? e.dmg * POWER[p.power || 0] : e.dmg, e.head, G0.k, e.vest, e.sure);
}
/** vest: how much of the damage arrives at chest and stomach; sure: it kills whatever is left */
export function hurt(M, q, by, dmg, head, how, vest = 0, sure = false) {
  if (q.zed) return wound(M, q, by, dmg, head, how, sure); if (M.horde) return;   // friends cannot hurt each other
  if (M.net === 'guest') { if (by && q.alive) say(M, 'hit', { id: by.id, who: q.id, life: q.life, dmg, head, how, vest, sure }); return; }   // the host decides what a hit does
  if (!q.alive || q.safe > 0 || M.phase !== 'live') return;
  if (q.human && by && !by.human && !(sure && by.level.hurt > .7)) { dmg *= by.level.hurt; vest *= by.level.hurt; } else if (sure) dmg = max(dmg, q.hp);
  const held = min(q.vest, vest * VEST.part), torn = held > 0 && held >= q.vest; q.vest -= held; dmg = min(q.hp, dmg - held); q.hp -= dmg; q.hurtT = 0;
  if (by) { by.damage += dmg; q.by.set(by.id, (q.by.get(by.id) || 0) + dmg); if (q.bot) { q.bot.hitBy = by.id; q.bot.hitT = M.t; } }
  say(M, 'hurt', { id: q.id, by: by ? by.id : -1, dmg, head, held, torn, hp: q.hp, dead: q.hp <= .01 }); if (q.hp > .01) return;
  q.alive = false; q.vault = null; q.hp = 0; q.deaths++; q.streak = 0; q.back = M.rule.respawn; q.sprint = false; q.aim = 0; q.act = ''; q.slide = 0;
  const e = { id: q.id, by: by ? by.id : -1, how, head, assist: [] };
  if (by) {
    by.kills++; by.streak++; if (head) by.heads++; by.multi = M.t - by.multiT < 4 ? by.multi + 1 : 1; by.multiT = M.t; e.multi = by.multi; e.streak = by.streak; const G0 = by.guns[0]; G0.spare = min(G0.g.spare, G0.spare + G0.g.mag);
    for (const [id, d] of q.by) if (id !== by.id && d >= 30) { M.people[id].assists++; e.assist.push(id); }
    if (M.rules === 'dm') M.score[by.team]++;
  }
  M.quiet = 0; say(M, 'kill', e);
}

// ---- hands: shooting, reloading, changing guns, throwing ------------------------------------------
const need = (p, g = gun(p)) => min(g.g.mag - g.mag, g.spare);
function hands(M, p, dt, I) {
  if (p.vault) { p.cool = max(0, p.cool - dt); p.aim = max(0, p.aim - dt * 8); p.trigger = I.fire; I.swap = I.nade = I.reload = false; return; }
  const G0 = gun(p), g = G0.g;
  p.cool = max(0, p.cool - dt); p.bloom *= exp(-dt * 7); const rc = exp(-dt * (p.cool > 0 && g.auto ? 2.6 : 9)); p.kickP *= rc; p.kickY *= rc;
  const canAim = I.aim && !p.sprint && p.act !== 'draw' && p.act !== 'put' && p.act !== 'nade' && p.act !== 'reload' && p.slide <= .35 && !(g.scope && p.cool > 0 && p.cool < g.rate - .3);
  p.aim = max(0, min(1, p.aim + (canAim ? dt : -dt * 1.2) / g.aimTime));
  if (I.swap && p.act !== 'put' && p.act !== 'nade') { p.act = 'put'; p.busy = .2; say(M, 'put', { id: p.id }); }
  else if (I.nade && p.nades[I.nade] > 0 && !['put', 'nade', 'draw'].includes(p.act)) { p.act = 'nade'; p.kind = I.nade; p.busy = 1.02; p.thrown = false; say(M, 'nade', { id: p.id, kind: p.kind }); }
  else if (I.reload && !p.act && p.cool < .05 && need(p) > 0) startReload(M, p);
  I.swap = I.nade = I.reload = false;
  if (p.act) {
    p.busy -= dt;
    if (p.act === 'nade' && !p.thrown && p.busy < .32) { p.thrown = true; p.nades[p.kind]--; const c = cos(p.pitch + .12), y = p.yaw, v = 14; M.nades.push({ uid: p.id + '-' + ++p.thrown_, kind: p.kind, id: p.id, team: p.team, x: p.x - sin(y) * .3, y: p.y + p.eye + .05, z: p.z - cos(y) * .3, vx: -sin(y) * c * v + p.vx * .5, vy: sin(p.pitch + .12) * v + 1.5, vz: -cos(y) * c * v + p.vz * .5, t: NADES[p.kind].fuse }); say(M, 'thrown', { id: p.id, n: M.nades.at(-1) }); }
    if (p.act === 'shells') { // one shell at a time; firing stops it
      if (I.fire && G0.mag > 0 && !p.stopping) p.stopping = true;
      if (p.busy <= 0) { if (p.stage === 0) { p.stage = 1; p.busy = g.shell; say(M, 'shell', { id: p.id, open: p.open }); } else if (p.stage === 1) { G0.mag++; G0.spare--; if (need(p) > 0 && !p.stopping) { p.busy = g.shell; say(M, 'shell', { id: p.id, open: p.open }); } else { p.stage = 2; p.busy = p.open ? .66 : .3; say(M, 'shellEnd', { id: p.id, open: p.open }); } } else p.act = ''; }
    } else if (p.busy <= 0) {
      if (p.act === 'reload') { const n = need(p); G0.mag += n; G0.spare -= n; p.act = ''; }
      else if (p.act === 'put') { p.cur = 1 - p.cur; p.act = 'draw'; p.busy = .42; p.bloom = 0; say(M, 'draw', { id: p.id }); }
      else if (p.act === 'nade') { p.act = 'draw'; p.busy = .42; say(M, 'draw', { id: p.id }); }
      else p.act = '';
    }
    if (p.act) { p.trigger = I.fire; return; }
  }
  const pull = g.auto ? I.fire : I.fire && !p.trigger; p.trigger = I.fire;
  if (I.fire && G0.mag > 0 && p.cool <= 0 && (g.auto || pull || p.queued) && !p.sprint) { p.queued = false; shoot(M, p); if (G0.mag === 0 && G0.spare > 0 && p.human) p.auto = g.rate + .12; }
  else if (pull && !g.auto && p.cool > 0 && p.cool < .16) p.queued = true;
  else if (pull && G0.mag === 0 && p.cool <= 0) { p.cool = .25; if (G0.spare > 0) startReload(M, p); else say(M, 'dry', { id: p.id }); }
  if (p.auto > 0 && (p.auto -= dt) <= 0 && !p.act && G0.mag === 0) startReload(M, p);
}
function startReload(M, p) {
  const G0 = gun(p), g = G0.g, empty = G0.mag === 0; if (need(p) <= 0) return; p.auto = 0;
  if (g.shell) { p.act = 'shells'; p.stage = 0; p.open = empty; p.stopping = false; p.busy = .35; say(M, 'reload', { id: p.id, shells: true, empty }); return; }
  p.act = 'reload'; p.busy = empty ? g.reloadEmpty : g.reload; say(M, 'reload', { id: p.id, empty });
}

function nades(M, dt) {
  const W = M.world;
  for (let i = M.nades.length - 1; i >= 0; i--) {
    const n = M.nades[i]; n.t -= dt; if (M.net === 'guest' && n.t < -4) { M.nades.splice(i, 1); continue; } n.vy -= 14 * dt; let l = hypot(n.vx, n.vy, n.vz) || 1, d = l * dt;
    const c = W.cast(n.x, n.y, n.z, n.vx / l, n.vy / l, n.vz / l, d + .05);
    if (c < d + .05) { const k = max(0, c - .05) / l; n.x += n.vx * k; n.y += n.vy * k; n.z += n.vz * k; const a = W.ray.box === -2 ? 1 : W.ray.axis, v = 'v' + 'xyz'[a]; if (l > 1.2) say(M, 'bounce', { x: n.x, y: n.y, z: n.z, loud: min(1, abs(n[v]) / 6) }); n[v] *= -.42; for (const q of ['vx', 'vy', 'vz']) if (q !== v) n[q] *= .72; if (a === 1 && abs(n.vy) < .6) n.vy = 0; }
    else { n.x += n.vx * dt; n.y += n.vy * dt; n.z += n.vz * dt; } if (n.y < .06) { n.y = .06; if (n.vy < 0) n.vy *= -.4; }
    if (n.t > 0 || M.net === 'guest' || (n.kind === 'smoke' && n.t > -2 && l > 2.5)) continue; M.nades.splice(i, 1); (n.kind === 'frag' ? blast : n.kind === 'smoke' ? smoke : bang)(M, n);   // a smoke can waits until it has come down
  }
  const g = NADES.smoke; for (let i = M.clouds.length - 1; i >= 0; i--) if ((M.clouds[i].t += dt) > g.last + g.fade) M.clouds.splice(i, 1);
}
/** A smoke cloud is a heap of soft balls around the can. They stop at walls, floors and ceilings.
 *  The same balls are drawn (js/smoke.js) and hide people (veil), so what you cannot see through, a bot cannot see through. */
const HEAP = [[0, 1, 1.5], [0, 2.3, 1.3]]; for (const [n, r, y, s] of [[6, 1.8, 1, 1.45], [4, 1.4, 2.4, 1.2], [12, 3.7, 1, 1.45]]) for (let i = 0; i < n; i++) HEAP.push([r, y, s, (i + (n === 12 ? .5 : .2)) / n * 2 * PI]);
const ROUND = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [.7, 0, .7], [-.7, 0, .7], [.7, 0, -.7], [-.7, 0, -.7], [0, 1, 0], [0, -1, 0]];
export function smoke(M, n) {
  const W = M.world, balls = [], roof = W.cast(n.x, n.y + .1, n.z, 0, 1, 0, 4);
  for (const [r, h, s, a = 0] of HEAP) {
    const y = n.y + min(h, max(.25, roof - .5)), dx = sin(a), dz = cos(a), d = r ? min(r, W.cast(n.x, y, n.z, dx, 0, dz, r + 1) - .5) : 0; if (r && d < r * .3) continue;
    const x = n.x + dx * d, z = n.z + dz * d; let q = s; for (const v of ROUND) q = min(q, W.cast(x, y, z, ...v, s) + .28); if (q > .4) balls.push([x, y, z, q]);
  }
  const c = { id: n.id, team: n.team, x: n.x, y: n.y, z: n.z, t: 0, balls }; M.clouds.push(c); say(M, 'smoke', { id: n.id, uid: n.uid, x: n.x, y: n.y, z: n.z });
}
/** how big and how thick a cloud is after t seconds */
export const swell = t => 1 - (1 - min(1, t / NADES.smoke.grow)) ** 3, thick = t => min(1, t / .4) * min(1, max(0, 1 - (t - NADES.smoke.last) / NADES.smoke.fade));
/** metres of smoke between two points (where balls overlap it counts double) */
export function veil(M, ax, ay, az, bx, by, bz) {
  let sum = 0; if (!M.clouds.length) return 0; let dx = bx - ax, dy = by - ay, dz = bz - az; const l = hypot(dx, dy, dz) || .001; dx /= l; dy /= l; dz /= l;
  for (const c of M.clouds) {
    const near = min(l, max(0, (c.x - ax) * dx + (c.y + 1.3 - ay) * dy + (c.z - az) * dz)); if (hypot(ax + dx * near - c.x, ay + dy * near - c.y - 1.3, az + dz * near - c.z) > 6.4) continue; const s = swell(c.t), k = thick(c.t);
    for (const [x, y, z, r] of c.balls) { const px = c.x + (x - c.x) * s - ax, py = c.y + (y - c.y) * s - ay, pz = c.z + (z - c.z) * s - az, m = px * dx + py * dy + pz * dz, h2 = (r * s) ** 2 - (px * px + py * py + pz * pz - m * m); if (h2 <= 0) continue; const h = sqrt(h2); sum += max(0, min(l, m + h) - max(0, m - h)) * k; }
  }
  return sum;
}
export const hidden = (M, ...ab) => M.clouds.length > 0 && veil(M, ...ab) > NADES.smoke.hide;
/** seconds of white still to come, as how white it is now: 0 to 1 */
export const glare = p => { const k = min(1, p.blind / NADES.flash.fade); return k * k * (3 - 2 * k); };
/** One rule for everybody: thrower, friend, enemy, bot. On your screen and not behind a wall: plain white for `full` seconds.
 *  Off the screen: weaker, the further it is outside the edge and the further away. */
export function dazzle(M, p, x, y, z) {
  const g = NADES.flash, ey = p.y + p.eye, dx = x - p.x, dy = y - ey, dz = z - p.z, d = hypot(dx, dy, dz) || .01;
  if (![.12, .5, .9].some(h => M.world.sees(x, y + h, z, p.x, ey, p.z))) return 0;
  // where it is in this person's view: right, up and forward
  const sy = sin(p.yaw), cy = cos(p.yaw), sp = sin(p.pitch), cp = cos(p.pitch), right = dx * cy - dz * sy, flat = -dx * sy - dz * cy, front = flat * cp + dy * sp, up = dy * cp - flat * sp;
  const wide = atan2(.9, d), off = hypot(max(0, abs(atan2(right, front)) - p.view[0] - wide), max(0, abs(atan2(up, hypot(right, front))) - p.view[1] - wide));   // the burst itself is almost two metres wide
  const clear = 1 - .7 * min(1, veil(M, x, y + .3, z, p.x, ey, p.z) / NADES.smoke.hide);   // behind smoke only a glow is left
  if (off < .03) return clear;
  return clear * max(0, 1 - off / g.turn) * max(0, 1 - max(0, d - 3) / (g.far - 3));
}
function bang(M, n) {
  const g = NADES.flash, by = M.people[n.id]; say(M, 'bang', { x: n.x, y: n.y, z: n.z, id: n.id, uid: n.uid }); M.noises.push({ x: n.x, y: n.y, z: n.z, team: n.team, id: n.id, r: 25, t: M.t }); if (M.zeds.length && M.net !== 'guest') stun(M, n);
  for (const p of M.people) {
    if (!p.alive) continue; const k = dazzle(M, p, n.x, n.y, n.z); if (k < .04) continue; p.blind = max(p.blind, (g.full + g.fade) * k); say(M, 'blind', { id: p.id, by: n.id, k });
    if ((p.team !== n.team || p === by) && hypot(n.x - p.x, n.y - p.y - 1, n.z - p.z) < 2) hurt(M, p, p === by ? null : by, 12, false, 'flash');
  }
}
/** hurts enemies and the one who threw it; walls stop it, half cover halves it */
export function blast(M, n) {
  const g = NADES.frag, W = M.world, by = M.people[n.id], y = n.y + .15, c = W.cast(n.x, y, n.z, 0, -1, 0, 3); say(M, 'blast', { x: n.x, y: n.y, z: n.z, id: n.id, uid: n.uid, floor: c < 3 ? y - c : null }); M.noises.push({ x: n.x, y: n.y, z: n.z, team: n.team, id: n.id, r: 40, t: M.t }); if (M.zeds.length && M.net !== 'guest') shake(M, n);
  for (const p of M.people) {
    if (!p.alive || (p.team === n.team && p !== by)) continue; const b = body(p), d = max(0, hypot(n.x - p.x, max(0, n.y - p.y - p.h, p.y - n.y), n.z - p.z) - R); if (d >= g.far) continue;
    let open = 0; for (const [q, w] of [[b.head, .3], [b.a, .4], [[p.x, p.y + .35, p.z], .3]]) if (W.sees(n.x, y, n.z, q[0], q[1], q[2]) || W.sees(n.x, y + .6, n.z, q[0], q[1], q[2])) open += w; if (!open) continue;
    const k = 1 - max(0, d - g.near) / (g.far - g.near), push = 5 * k * open / (d + .6); if (!p.vault && !p.far) { p.vx += (p.x - n.x) * push; p.vz += (p.z - n.z) * push; } if (M.net === 'guest') continue;
    hurt(M, p, p === by ? null : by, g.damage * k ** 1.5 * (.35 + .65 * open), false, 'frag');
  }
}

// ---- one small step of time ----------------------------------------------------------------------
/** somebody who is played here */
function own(M, p, dt, live) {
  let I = p.input; p.yaw = I.yaw; p.pitch = max(-1.5, min(1.5, I.pitch)); p.blind = max(0, p.blind - dt); p.safe = max(0, p.safe - dt); p.hurtT += dt;
  if (!live) { p.vx = p.vz = 0; I.jump = I.swap = I.nade = I.reload = false; if (M.phase === 'ready') { if (p.act) hands(M, p, dt, { ...I, fire: false, aim: false }); return; } }
  if (M.horde && live) { if (p.down > 0) { I = { ...I, f: I.f * .35, s: I.s * .35, crouch: true, sprint: false, jump: false, swap: false, nade: false }; Object.assign(p.input, { jump: false, swap: false, nade: false, reload: false }); } else if (helping(M, p, dt, I.use)) { I = { ...I, f: 0, s: 0, crouch: true, fire: false, aim: false }; Object.assign(p.input, { jump: false, swap: false, nade: false, reload: false }); } }
  move(M, p, dt, live ? I : { ...I, f: 0, s: 0, crouch: false }); hands(M, p, dt, live ? I : { ...I, fire: false });
}
/** somebody who is played on another computer: js/net.js moves them, only what follows from it is done here */
function carry(M, p, dt) {
  p.hurtT += dt; p.blind = max(0, p.blind - dt); p.bloom *= exp(-dt * 7); if (p.vault) { vaulting(M, p, dt); return; }
  p.h = p.crouch ? SHORT : TALL; p.eye += ((p.slide > 0 ? .82 : p.crouch ? LOW : EYE) - p.eye) * (1 - exp(-dt * 13)); p.step *= exp(-dt * 13);
}
/** people do not stand inside each other */
function apart(M, dt) {
  for (let i = 0; i < M.people.length; i++) for (let j = i + 1; j < M.people.length; j++) { const a = M.people[i], b = M.people[j]; if (!a.alive || !b.alive || a.vault || b.vault || a.far && b.far || abs(a.y - b.y) > 1.5) continue; let x = b.x - a.x, z = b.z - a.z, d = hypot(x, z); if (d > .62) continue; if (d < .01) { x = 1; z = 0; d = 1; } const k = (.62 - d) / 2 * min(1, dt * 14); if (!a.far) { slideAxis(M, a, 'x', -x / d * k); slideAxis(M, a, 'z', -z / d * k); } if (!b.far) { slideAxis(M, b, 'x', x / d * k); slideAxis(M, b, 'z', z / d * k); } }
}
/** A guest's step: only the own soldier, grenades and smoke. Everything else comes from the host. */
export function stepGuest(M, me, dt) {
  M.t += dt; if (M.phase === 'over') { M.wait -= dt; return; } const live = M.phase === 'live'; M.noises.length = 0; if (live) M.clock -= dt; else M.wait -= dt;
  for (const p of M.people) { if (!p.alive) { p.back -= dt; continue; } if (p !== me) carry(M, p, dt); else { if (p.auto_) (M.horde ? guard : think)(M, p, dt); own(M, p, dt, live); } }
  apart(M, dt); if (M.horde) bump(M, me, dt); nades(M, dt);
}
/** a new life at a place the host has chosen */
export function born(M, p, s, life) { place(M, p, s); p.life = life; }
/** a guest's grenade in the host's match, or the other way round */
export function toss(M, n) { if (!M.nades.some(q => q.uid === n.uid)) M.nades.push(n); }
const n0 = (M, t) => M.people.filter(p => p.team === t).length;
export function step(M, dt) {
  M.t += dt;
  if (M.phase === 'over') { M.wait -= dt; return; }
  if (M.phase === 'ready' && (M.wait -= dt) <= 0) { M.phase = 'live'; say(M, 'go', {}); }
  if (M.phase === 'break') { if ((M.wait -= dt) <= 0) { if (max(...M.score) >= M.limit) return end(M, M.score[0] > M.score[1] ? 0 : 1); M.round++; if (M.round % 2 === 1 || M.limit < 3) M.side ^= 1; startRound(M); return; } }
  const live = M.phase === 'live'; while (M.noises.length && M.t - M.noises[0].t > .6) M.noises.shift();
  for (const p of M.people) {
    if (!p.alive) { if (live && M.rule.respawn && (p.back -= dt) <= 0) respawn(M, p); continue; }
    if (p.far) { carry(M, p, dt); p.safe = max(0, p.safe - dt); } else { if (!p.human || p.auto_) (M.horde ? guard : think)(M, p, dt); own(M, p, dt, live); }
    if (p.hurtT > 4.5 && p.hp < p.maxHp && !(p.down > 0) && M.phase !== 'ready') p.hp = min(p.maxHp, p.hp + dt * 22);
  }
  apart(M, dt);
  nades(M, dt); if (!live) return; if (M.horde) { night(M, dt); return; }
  M.clock -= dt; M.quiet += dt;
  if (M.rules === 'hold') {
    const h = M.world.town.objectives.hill, n = [0, 0]; for (const p of M.people) if (p.alive && hypot(p.x - h.x, p.z - h.z) < h.radius && p.y < 2) { n[p.team]++; p.hold += dt; }
    M.holder = n[0] && n[1] ? 2 : n[0] ? 0 : n[1] ? 1 : -1; if (M.holder === 0 || M.holder === 1) M.score[M.holder] = min(M.limit, M.score[M.holder] + dt * (n0(M, M.holder) < n0(M, 1 - M.holder) ? 2 : 1));   // one fewer: the fountain counts double
  }
  if (M.rules === 'rounds') {
    const n = [0, 1].map(t => M.people.filter(p => p.team === t && p.alive)); let w = !n[0].length ? 1 : !n[1].length ? 0 : -1;
    if (w < 0 && M.clock <= 0) { const v = n.map(a => a.length * 1000 + a.reduce((s, p) => s + p.hp / p.maxHp, 0) * 100); w = v[0] === v[1] ? 2 : v[0] > v[1] ? 0 : 1; }
    if (w >= 0) { if (w < 2) M.score[w]++; M.last = w; M.phase = 'break'; M.wait = 3.4; say(M, 'roundEnd', { win: w, over: max(...M.score) >= M.limit }); }
  } else if (max(...M.score) >= M.limit || M.clock <= 0) end(M, M.score[0] === M.score[1] ? 2 : M.score[0] > M.score[1] ? 0 : 1);
}
export function end(M, w) { M.over = w; M.phase = 'over'; M.wait = 0; for (const p of M.people) { p.vx = p.vz = 0; p.aim = 0; p.sprint = false; } say(M, 'over', { win: w }); }
/** points for the career */
export const points = (M, p) => M.horde ? Math.round(p.kills * 5 + p.heads * 2 + p.revives * 30 + max(0, M.horde.wave - 1) * 55) : Math.round(p.kills * 50 + p.assists * 20 + p.heads * 15 + p.hold * 2 + (M.over === p.team ? 150 : M.over === 2 ? 80 : 50));
