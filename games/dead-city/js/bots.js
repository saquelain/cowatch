/* The other soldiers. They only use what a person could know: what they see, what they hear, where they were hit from. */
import { GUNS, NADES } from './data.js';
import { body, glare, gun, hidden, wrap } from './sim.js';
const { abs, atan2, cos, hypot, max, min, PI, sin, sqrt, exp } = Math;
/** how high to throw so that it comes down d metres away, h metres below the eye */
function lob(h, d) { for (let a = -.3; a < .8; a += .04) { const v = sin(a + .12) * 14 + 1.5; if (cos(a + .12) * 14 * (v + sqrt(max(0, v * v + 28 * h))) / 14 >= d) return a; } return .8; }
const pick = (M, a) => a[M.rand() * a.length | 0];

export function think(M, p, dt) {
  const white = glare(p), B = p.bot, W = M.world, L = p.level, I = p.input, G = gun(p), g = GUNS[G.k], ey = p.y + p.eye, live = M.phase === 'live';
  if (!B.ready) { Object.assign(B, { ready: true, know: new Map(), tick: M.rand() * .1, way: null, wi: 0, err: [0, 0], errT: 0, on: 0, burst: 0, rest: 0, side: 0, sideT: 0, mode: 'go', until: 0, goalT: 0, stuck: 0, lx: p.x, lz: p.z, duck: false, scan: M.rand() * 9, ty: p.yaw, tp: 0, seen: null }); }
  B.foot = null; I.f = I.s = 0; I.fire = I.aim = I.sprint = false; I.crouch = false; I.jump = false;

  // ---- eyes and ears, ten times a second --------------------------------------------------------
  if ((B.tick -= dt) <= 0) {
    B.tick += .1; let best = null, bv = 1e9;
    for (const q of M.people) {
      if (q.team === p.team) continue; let k = B.know.get(q.id); if (!k) B.know.set(q.id, k = { id: q.id, see: false, notice: 0, x: q.x, y: q.y, z: q.z, t: -99, vx: 0, vz: 0 });
      if (!q.alive) { k.see = false; k.notice = 0; if (k.t > 0) k.t = -99; continue; }
      const b = body(q), dx = q.x - p.x, dz = q.z - p.z, d = hypot(dx, dz), off = abs(wrap(atan2(-dx, -dz) - p.yaw)); let vis = false;
      if (white < .4 && (off < L.fov || d < 1.6)) vis = (W.sees(p.x, ey, p.z, b.head[0], b.head[1], b.head[2]) || W.sees(p.x, ey, p.z, b.a[0], b.a[1] - .1, b.a[2])) && !hidden(M, p.x, ey, p.z, b.a[0], b.a[1], b.a[2]);
      if (vis) { const v = hypot(q.vx, q.vz), quick = (off < .5 ? 1 : .45) * (d < 8 ? 2.2 : d < 20 ? 1.3 : .8) * (v > 2 ? 1.3 : q.crouch ? .65 : 1) * (M.t - k.t < 3 ? 2 : 1); k.notice = min(1, k.notice + .1 / L.react * quick); } else k.notice = max(0, k.notice - .12);
      k.see = vis && k.notice >= 1; if (k.see) { k.x = q.x; k.y = q.y; k.z = q.z; k.vx = q.vx; k.vz = q.vz; k.t = M.t; const s = d + (q.id === B.seen ? -5 : 0) + (q.hp < 40 ? -3 : 0); if (s < bv) { bv = s; best = k; } }
    }
    for (const n of M.noises) if (n.team !== p.team && M.t - n.t < .12) { const d = hypot(n.x - p.x, (n.y - p.y) * 2, n.z - p.z); if (d < n.r) { const k = B.know.get(n.id); if (k && !k.see) { const e = d * .12; k.x = n.x + (M.rand() - .5) * e; k.y = n.y; k.z = n.z + (M.rand() - .5) * e; k.t = M.t; k.vx = k.vz = 0; } } }
    if (B.hitT > M.t - .12) { const q = M.people[B.hitBy], k = B.know.get(B.hitBy); if (k && !k.see) { k.x = q.x; k.y = q.y; k.z = q.z; k.t = M.t; k.notice = max(k.notice, .6); B.turnTo = M.t + .8; } }
    if (best && B.seen !== best.id) { B.seen = best.id; B.on = 0; newError(M, B, L, 1); } if (!best) { if (B.seen != null) { B.lost = M.t; B.hold = M.rand() > L.brave ? M.t + .8 + M.rand() * 2 : 0; B.way = null; } B.seen = null; }
    // friends call out what they see
    for (const a of M.people) if (a.team === p.team && a !== p && a.alive && a.bot?.know && hypot(a.x - p.x, a.z - p.z) < 25) for (const k of a.bot.know.values()) if (k.see) { const m = B.know.get(k.id); if (m && !m.see && M.t - m.t > .6) { m.x = k.x; m.y = k.y; m.z = k.z; m.t = M.t - .4; } }
  }
  const T = B.seen != null ? B.know.get(B.seen) : null, q = T ? M.people[T.id] : null; let last = null; for (const k of B.know.values()) if (k.t > 0 && (!last || k.t > last.t)) last = k;
  const fresh = last && M.t - last.t < 7 ? last : null, hurt = p.hp / p.maxHp < .38, dist = T ? hypot(T.x - p.x, T.z - p.z) : 0;

  // ---- what to do -------------------------------------------------------------------------------
  let look = null, go = true;
  if (T && q.alive) {
    B.on += dt; const b = body(q), headshot = L.err < .06 && dist < 22 && g.kind !== 'Pump shotgun' && B.on > .5, aimAt = headshot && (p.id + (M.t | 0)) % 4 === 0 ? b.head : [b.a[0] * .6 + b.b[0] * .4, b.a[1] * .6 + b.b[1] * .4, b.a[2] * .6 + b.b[2] * .4], tx = aimAt[0] + q.vx * .02, tz = aimAt[2] + q.vz * .02, d = hypot(tx - p.x, tz - p.z);
    if ((B.errT -= dt) <= 0) { B.errT = .22 + M.rand() * .25; newError(M, B, L, .35 + .65 * exp(-B.on / L.settle) + min(.5, hypot(q.vx, q.vz) * .06) + min(.3, hypot(p.vx, p.vz) * .04)); }
    B.ex = (B.ex || 0) + (B.err[0] - (B.ex || 0)) * (1 - exp(-dt * 7)); B.ey = (B.ey || 0) + (B.err[1] - (B.ey || 0)) * (1 - exp(-dt * 7));
    const fade = exp(-B.on / L.settle), e = 1 * (fade + (1 - fade) * 1), pull = min(.85, .35 + L.turn * .05);
    look = [atan2(-(tx - p.x), -(tz - p.z)) + B.ex * e - p.kickY * pull, atan2(aimAt[1] - ey, d) + B.ey * e - p.kickP * pull];
    const off = hypot(wrap(look[0] - p.yaw) * cos(p.pitch), look[1] - p.pitch), wide = max(.03, .3 / max(1, d)) + (g.pellets ? .04 : 0);
    I.aim = dist > (G.k === 'smg' || G.k === 'pistol' ? 6 : g.pellets ? 9 : 4) || !!g.scope && dist > 5;
    if (off < wide * 1.6 && (B.rest -= dt) <= 0 && (!g.scope || p.aim > .9 || dist < 5)) {
      if (g.auto) { I.fire = true; if ((B.burst += dt) > (dist < 9 ? 1.1 : dist < 20 ? .42 : .24) * L.burst) { B.burst = 0; B.rest = (dist < 9 ? .1 : .22 + dist * .008) / L.burst * (.7 + M.rand() * .6); } }
      else if (p.cool <= 0) { I.fire = !p.trigger; if (I.fire) B.rest = (G.k === 'pistol' ? .1 + dist * .006 : .15) / L.burst; }
    }
    // step sideways, come closer, back off
    if ((B.sideT -= dt) <= 0) { B.sideT = .7 + M.rand() * 1.1; B.side = g.scope && dist > 12 ? 0 : pick(M, B.side ? [B.side, -B.side, -B.side, 0] : [-1, 1, 1, -1, 0]); B.duck = M.rand() < (dist > 14 ? .3 : .08) && L.turn > 5; }
    if (B.side && p.y > 1 && p.ground && W.block(p.x + cos(p.yaw) * B.side * .6, p.y - 1, p.z - sin(p.yaw) * B.side * .6, .2, .98) < 0) B.side = 0;   // not over the edge
    I.s = B.side; I.f = dist > g.like[1] ? 1 : dist < g.like[0] ? -.7 : 0; I.crouch = B.duck && dist > 9; go = false;
    if (hurt && B.mode !== 'cover' && dist > 5 && M.rand() < dt * 1.5) hide(M, p, B, T);
    if (B.mode === 'cover') go = true;
    if (G.mag === 0) { if (dist < 11 && p.cur === 0 && p.guns[1].mag > 0) I.swap = true; else { if (B.mode !== 'cover') hide(M, p, B, T); go = B.mode === 'cover'; I.reload = true; } }
  } else {
    B.on = 0; B.burst = 0;
    if (p.cur === 1 && (p.guns[0].mag || p.guns[0].spare) && !p.act) I.swap = true;
    else if (!p.act && G.mag < g.mag * (fresh ? .3 : .6) && G.spare > 0) I.reload = true;
    if (fresh) {
      const d = hypot(fresh.x - p.x, fresh.z - p.z), clear = abs(wrap(atan2(-(fresh.x - p.x), -(fresh.z - p.z)) - p.yaw)) < 2.4 || B.turnTo > M.t;
      if (clear) look = [atan2(-(fresh.x - p.x), -(fresh.z - p.z)), atan2(fresh.y + 1.3 - ey, d)];
      if (hurt && B.mode !== 'cover' && B.lost > M.t - 1) hide(M, p, B, fresh);
      if (B.hold > M.t && B.mode !== 'cover') { go = false; I.crouch = d > 8 && M.rules !== 'dm'; I.aim = d > 8; }
      const kind = p.nades.smoke > 0 && d > 9 && (hurt || M.rand() < .3) ? 'smoke' : p.nades.frag > 0 && d > 9.5 && (p.nades.flash < 1 || M.rand() < .55) ? 'frag' : 'flash';
      if (p.nades[kind] > 0 && !p.act && white < .4 && d > 6 && d < 17 && B.lost > M.t - 3 && M.t > (B.nadeT || 0)) { B.nadeT = M.t + 5; if ((M.rand() < .42 * L.burst || (hurt && kind === 'smoke')) && (kind === 'frag' ? [.3, .65] : [.3]).every(k => W.sees(p.x, ey, p.z, p.x + (fresh.x - p.x) * k, ey + 1, p.z + (fresh.z - p.z) * k))) { B.throwT = M.t + .45; B.kind = kind; B.lob = lob(ey - fresh.y, d * (kind === 'frag' ? .93 : kind === 'smoke' ? .55 : .85)); } }
      if (B.throwT > M.t) { look = [atan2(-(fresh.x - p.x), -(fresh.z - p.z)), B.lob]; go = false; if (B.throwT - M.t < .1) { I.nade = B.kind; B.throwT = 0; B.armT = M.t + .72; } }
      if (B.armT > M.t) { look = [atan2(-(fresh.x - p.x), -(fresh.z - p.z)), B.lob]; go = false; }
    }
  }
  if (B.mode === 'cover' && (M.t > B.until || (!B.way && p.hp > p.maxHp * .85))) { B.mode = 'go'; B.way = null; }

  // ---- grenades on the ground --------------------------------------------------------------------
  for (const n of M.nades) {
    const d = hypot(n.x - p.x, (n.y - p.y) * .7, n.z - p.z); if (n.t > NADES[n.kind].fuse - L.react * .8 || n.by?.has(p.id)) continue;
    if (n.kind === 'frag') { if (d < (n.id === p.id ? 8 : 6.5)) { (n.by ||= new Set()).add(p.id); if (n.id === p.id || M.rand() < .5 + L.brave * .4) leave(M, p, B, n); } }
    else if (n.kind === 'flash' && n.id === p.id) { if (n.t < .55) { look = [atan2(n.x - p.x, n.z - p.z), 0]; B.gaze = 0; } }      // turns away from its own flash
  }
  if (B.mode === 'run') { if (M.t > B.until || (B.way && B.wi >= B.way.length - 1 && hypot(B.way.at(-1)[0] - p.x, B.way.at(-1)[2] - p.z) < .6)) { B.mode = 'go'; B.way = null; } else { go = true; I.crouch = I.aim = false; if (!T) look = null; } }

  // ---- walking ----------------------------------------------------------------------------------
  if (go && live) {
    if (!B.way && B.mode !== 'cover' && B.mode !== 'run') plan(M, p, B, fresh);
    if (B.way) {
      while (B.wi < B.way.length - 1 && hypot(B.way[B.wi][0] - p.x, B.way[B.wi][2] - p.z) < .45 && (abs(B.way[B.wi][1] - p.y) < .6 || (!B.way[B.wi][5] && !B.way[B.wi - 1]?.[5]))) B.wi++;
      let k = B.wi; if (B.way[k][3] == null && (B.cutT = (B.cutT || 0) - dt) <= 0) { B.cutT = .12; let e = k + 1; while (e < B.way.length && e < B.wi + 9 && B.way[e][3] == null) e++; for (let j = e - 1; j > B.wi; j--) if (W.straight(p.x, p.y, p.z, ...B.way[j])) { k = j; break; } B.wi = k; }
      const n = B.way[B.wi], dx = n[0] - p.x, dz = n[2] - p.z, d = hypot(dx, dz), over = n[3] != null && d < 2.6, up = n[4] > 0;
      if (B.wi >= B.way.length - 1 && d < .5) { B.way = null; if (B.mode === 'go') { B.pause = M.t + (n[5] ? 3 + M.rand() * 4 : M.rand() * (M.rules === 'hold' ? 4 : 1)); } }
      else if (B.pause > M.t && !fresh) { if (p.y > 1 && !look) { look = [atan2(p.x, p.z) + sin(M.t * .6 + B.scan) * .9, -.1]; I.crouch = L.turn > 5; } }   // up on a roof: a look over the yard
      else {
        const dir = atan2(-dx, -dz), a = wrap(dir - p.yaw), slow = min(1, d * 3 + .3); I.f = cos(a) * slow; I.s = -sin(a) * slow;
        if (over && up && n[1] > p.y + .3) { B.foot = climb(M, p, B, I, n) ? null : B.way[B.wi - 1]; look = [n[3], n[1] - p.y > 1.4 ? .35 : 0]; B.gaze = 0; if ((B.tryT = (B.tryT || 0) + dt) > 1.8 && p.ground && !p.vault) { B.tryT = 0; B.quit = true; } }
        else B.tryT = 0;
        if (over && !up) { look = [n[3], 0]; B.gaze = 0; if (abs(wrap(n[3] - p.yaw)) < .3 && !p.act && W.ledge(p.x, p.y, p.z, p.yaw, true)) I.jump = true; }
        const m = B.way[min(B.way.length - 1, B.wi + 5)]; if (!look) look = [atan2(-(m[0] - p.x), -(m[2] - p.z)) + sin(M.t * .9 + B.scan) * .28, atan2((m[1] - p.y) * .8, max(2, hypot(m[0] - p.x, m[2] - p.z)))];
        I.sprint = !T && abs(a) < .6 && d > .8 && !I.aim && (!fresh || hypot(fresh.x - p.x, fresh.z - p.z) > 14 || B.mode === 'cover' || B.mode === 'run');
        // near a corner where someone was heard: slower and ready
        if (fresh && !I.sprint && M.t - fresh.t < 3 && B.mode !== 'cover') I.aim = hypot(fresh.x - p.x, fresh.z - p.z) < 16 && G.k !== 'sniper';
      }
    } else if (B.mode === 'cover') { I.crouch = !T; if (fresh && !look) look = [atan2(-(fresh.x - p.x), -(fresh.z - p.z)), 0]; }
    B.goalT += dt; if (B.goalT > 14 || B.quit) { B.quit = false; B.foot = null; B.way = null; B.goalT = 0; }
  }
  // stuck? jump, then look for another way
  if (abs(I.f) + abs(I.s) > .4) { B.stuck += dt; if (p.vault) B.stuck = 0; if (B.stuck > .45) { const m = hypot(p.x - B.lx, p.z - B.lz); if (m < .3 && live) { B.jam = (B.jam || 0) + 1; if (B.jam % 2 === 1) I.jump = true; else { B.way = null; p.bot.taste++; B.side = -B.side; } } else B.jam = 0; B.stuck = 0; B.lx = p.x; B.lz = p.z; } } else { B.stuck = 0; B.lx = p.x; B.lz = p.z; }

  // ---- turning: quick at first, then careful ----------------------------------------------------
  if (look && !T && abs(wrap(look[0] - B.ty)) > .6) { if (M.t < (B.gaze || 0)) look = null; else B.gaze = M.t + .7; }   // no quick looking to and fro
  if (look) { B.ty = look[0]; B.tp = look[1]; }
  // blinded: head down and to the side, a few steps back, now and then a burst to where the enemy was
  if (white > .4) {
    if (!B.dark) { B.dark = true; B.away = (M.rand() < .5 ? -1 : 1) * (.35 + M.rand() * .5); B.darkY = I.yaw; B.wild = M.rand() < .5 ? M.t + .4 + M.rand() * .8 : 0; if (B.mode !== 'run') B.way = null; B.throwT = 0; }
    B.ty = B.darkY + B.away; B.tp = -.38; I.aim = I.sprint = I.reload = I.swap = false; I.nade = false; I.fire = !!g.auto && B.wild > 0 && M.t > B.wild && M.t < B.wild + .35;
    if (B.mode !== 'run') { go = false; I.crouch = true; I.f = -.5; I.s = B.away * .5; }
  } else B.dark = false;
  const dy = wrap(B.ty - I.yaw), dp = B.tp - I.pitch, cap = L.turn * dt * (T ? 1 : .8), k = 1 - exp(-dt * (T ? 7 + L.turn : 7)); I.yaw = wrap(I.yaw + max(-cap, min(cap, dy * k))); I.pitch += max(-cap, min(cap, dp * k));
  // feet follow the way, not the eyes
  if (go && B.way && live && (I.f || I.s)) { const n = B.foot || B.way[B.wi], a = wrap(atan2(-(n[0] - p.x), -(n[2] - p.z)) - I.yaw), l = min(1, hypot(I.f, I.s), B.foot ? hypot(n[0] - p.x, n[2] - p.z) * 3 : 1); I.f = cos(a) * l; I.s = -sin(a) * l; }
  // a person does not crouch, aim or change direction ten times a second
  if (I.crouch !== B.low) { if (M.t < (B.lowT || 0)) I.crouch = B.low; else { B.low = I.crouch; B.lowT = M.t + 1; } }
  if (I.aim !== B.sight) { if (M.t < (B.sightT || 0) && !I.sprint) I.aim = B.sight; else { B.sight = I.aim; B.sightT = M.t + .7; } } if (I.aim) I.sprint = false;
  const ease = 1 - exp(-dt * 11); B.mf = (B.mf || 0) + (I.f - (B.mf || 0)) * ease; B.ms = (B.ms || 0) + (I.s - (B.ms || 0)) * ease; I.f = abs(B.mf) < .05 ? 0 : B.mf; I.s = abs(B.ms) < .05 ? 0 : B.ms;
}
/** up onto a crate or container: square in front of it, Space, and for the high ones Space again in the air */
function climb(M, p, B, I, n) {
  const W = M.world, fx = -sin(n[3]), fz = -cos(n[3]), side = (n[0] - p.x) * -fz + (n[2] - p.z) * fx; if (p.vault || !p.ground && n[4] < 2) return true;
  if (p.act || abs(side) > .3 || abs(wrap(n[3] - p.yaw)) > .25) return !p.ground; const fits = l => l?.climb && abs(l.top - n[1]) < .1; B.up = M.t + .2;
  if (p.ground ? fits(n[4] > 1 ? W.ledge(p.x, p.y + .8, p.z, p.yaw, false, true) : W.ledge(p.x, p.y, p.z, p.yaw)) : n[4] > 1 && p.vy < 3 && fits(W.ledge(p.x, p.y, p.z, p.yaw, false, true))) return I.jump = true; return !p.ground;   // not yet: back to where it can be reached from
}
function newError(M, B, L, k) { const a = M.rand() * 2 * PI, r = (L.floor + (L.err - L.floor) * max(0, k - .35)) * (.4 + M.rand()); B.err = [cos(a) * r, sin(a) * r * .7]; }
function hide(M, p, B, T) {
  if (B.mode === 'run') return;
  const W = M.world, ty = T.y + 1.6; let best = null, bv = 1e9;
  for (const c of W.cover) { const d = hypot(c.x - p.x, c.z - p.z) + abs(c.y - p.y) * 3; if (d > 15 || d < .8 || d + M.rand() * 4 > bv) continue; const e = hypot(c.x - T.x, c.z - T.z); if (e < 5 || W.sees(T.x, ty, T.z, c.x, c.y + 1.05, c.z)) continue; bv = d; best = c; }
  if (!best) { B.mode = 'go'; return; } B.way = W.path(p.x, p.y, p.z, best.x, best.y, best.z); B.wi = 0; B.mode = 'cover'; B.until = M.t + 5.5 + M.rand() * 2; B.goalT = 0;
}
/** away from a frag grenade: the nearest place that is far enough or behind something */
function leave(M, p, B, n) {
  const W = M.world; let best = null, bv = 1e9;
  for (const c of W.cover) { const d = hypot(c.x - p.x, c.z - p.z) + abs(c.y - p.y) * 3, e = hypot(c.x - n.x, c.z - n.z); if (d > 13 || d < 1 || e < 3) continue; const toward = ((c.x - p.x) * (n.x - p.x) + (c.z - p.z) * (n.z - p.z)) / (d * (hypot(n.x - p.x, n.z - p.z) + .1)), v = d + (e < 7.5 && W.sees(n.x, n.y + .3, n.z, c.x, c.y + 1, c.z) ? 9 : 0) + max(0, toward) * 9; if (v < bv) { bv = v; best = c; } }
  if (!best) return; const w = W.path(p.x, p.y, p.z, best.x, best.y, best.z); if (!w) return; B.way = w; B.wi = 0; B.mode = 'run'; B.until = M.t + n.t + .35; B.goalT = 0; B.pause = 0; B.throwT = B.armT = 0;
}
function plan(M, p, B, fresh) {
  const W = M.world, O = W.town.objectives; let t; B.goalT = 0; B.pause = B.pause || 0;
  if (M.rules === 'hold' && M.rand() < .78) { const a = M.rand() * 2 * PI, r = 2.8 + M.rand() * 2.6; t = [O.hill.x + cos(a) * r, 0, O.hill.z + sin(a) * r]; }
  else if (fresh) t = [fresh.x, fresh.y, fresh.z];
  else if (M.quiet > (W.small ? 6 : 10)) { const E = M.people.filter(q => q.team !== p.team && q.alive); if (E.length) { const q = pick(M, E); t = [q.x + (M.rand() - .5) * 8, q.y, q.z + (M.rand() - .5) * 8]; } }
  if (!t && W.tops.length && M.rand() < (p.primary === 'sniper' ? .6 : .42)) for (let i = 0; i < 8 && !t; i++) { const c = pick(M, W.tops); if (c[1] < 1.8 && i < 5) continue; const d = hypot(c[0] - p.x, c[2] - p.z), side = (p.team ^ M.side) ? -1 : 1; if (d > 5 && d < 30 && c[0] * side > -20) t = c; }   // up onto something
  if (!t) { const far = p.primary === 'sniper' ? W.cover.filter(c => c.y > 2 || abs(c.z) > 13) : null; for (let i = 0; i < 6; i++) { t = far?.length && M.rand() < .5 ? (c => [c.x, c.y, c.z])(pick(M, far)) : W.point(M.rand() * W.points | 0); const d = hypot(t[0] - p.x, t[2] - p.z), side = (p.team ^ M.side) ? -1 : 1; if (d > 9 && t[0] * side > -14 + i * -2) break; } }
  p.bot.taste += .37; B.way = W.path(p.x, p.y, p.z, ...t, p.bot.taste); B.wi = 0; if (!B.way) B.pause = M.t + .3;
}
