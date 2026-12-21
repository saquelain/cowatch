/*
 * Gameplay: a free-roaming thief, guards with flashlights, security cameras, thrown stones,
 * the steal and the escape.
 *
 * Guards notice you bit by bit (their "?" fills up):
 *   they stop and stare  ->  walk over to check  ->  "!" and chase (touch = busted).
 * How fast depends on distance and on what you are doing: running is worst, standing still helps,
 * and a correct statue pose on a pedestal makes you invisible, unless they saw you climb up.
 * Cameras call guards over to where they spotted you. Stones and running make noise.
 */
import * as THREE from './three-shim.js';
import { Mannequin, OUTFITS, GUARD_OUTFIT, toon, part } from './rig.js';
import { Thief, thiefReady, guardReady } from './actor.js';
import { GuardBody } from './guard-actor.js';
import { buildWorld, viewFan, tx, tz, WALL_H } from './world.js';
import { TILE, tileShape, PIPE, links } from './levels.js';
const PIPE_LINK = new Set([...PIPE, '#']);

const T = TILE;
const WALK = 2.7, RUN = 5.4, CROUCH = 1.55, CRAWL = 0.85, HANG = 2.1; // thief speeds (m/s)
const G_WALK = 1.5, G_CHECK = 2.3, G_CHASE = 4.8; // guard speeds
const JUMP_T = 0.72, JUMP_H = 0.35;              // a jump: seconds in the air, extra height
const HANG_Y = 1.02;                             // lifted while hanging from a pipe (hands on it)
const ACT_MOVE = { uniform: 'pick', jewel: 'rummage', steal: 'steal' };   // the thief's move for each hold action
const DETECT = 1.0, DECAY = 0.16;                // how fast a guard's "?" fills up and drains
const RADIUS = 0.34;
const SIGHT = 8, HALF = 0.52;                    // flashlight range and half-angle
const CAM_RANGE = 9.5, CAM_HALF = 0.3;

const v = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
const angleDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
const lerp = (a, b, t) => a + (b - a) * t;
const DEG = Math.PI / 180;

// ---- the map as a collision / sight / path-finding grid ---------------------------------------
export class Grid {
  constructor(level) {
    this.g = level.grid; this.W = level.W; this.H = level.H;
    this.shapes = [];
    for (let r = 0; r < this.H; r++) for (let c = 0; c < this.W; c++) {
      const s = tileShape(this.g, c, r);
      // boxes in world coordinates
      s.boxes = s.boxes.map(([x0, z0, x1, z1]) => [tx(c) + x0, tz(r) + z0, tx(c) + x1, tz(r) + z1]);
      this.shapes.push(s);
    }
    this.wall = { ch: '#', boxes: [], solid: true, opaque: true, block: true, full: true };
  }
  at(c, r) { return r < 0 || r >= this.H || c < 0 || c >= this.W ? '#' : this.g[r][c]; }
  shape(c, r) {
    if (r < 0 || r >= this.H || c < 0 || c >= this.W) { const w = this.wall; w.boxes = [[c * T, r * T, (c + 1) * T, (r + 1) * T]]; return w; }
    return this.shapes[r * this.W + c];
  }
  /** blocks a guard's path (walls, furniture, ropes, vents and the laser floors) */
  solid(c, r) { return this.shape(c, r).block; }
  tileAt(x, z) { return this.at(Math.floor(x / T), Math.floor(z / T)); }
  /** is the point inside something that blocks sight? low: also low cover (sofas, crates) */
  opaqueAt(x, z, low = false) {
    const s = this.shape(Math.floor(x / T), Math.floor(z / T));
    if (!s.opaque && !(low && s.low)) return false;
    for (const b of s.boxes) if (x > b[0] && x < b[2] && z > b[1] && z < b[3]) return true;
    return false;
  }
  wallAt(x, z) { const ch = this.tileAt(x, z); return ch === '#' || ch === 'V'; }
  los(x0, z0, x1, z1, low = false) {
    const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 0.2);
    for (let i = 1; i < n; i++) if (this.opaqueAt(lerp(x0, x1, i / n), lerp(z0, z1, i / n), low)) return false;
    return true;
  }
  ray(x, z, ang, max) {
    const sx = Math.sin(ang), sz = Math.cos(ang);
    for (let d = 0.2; d < max; d += 0.2) if (this.opaqueAt(x + sx * d, z + sz * d)) return d;
    return max;
  }
  /** push a circle out of solid boxes; who: { crouch, jump } lets the thief through vents and over ropes */
  collide(p, rad, who = null) {
    for (let it = 0; it < 2; it++) {
      const c0 = Math.floor((p.x - rad) / T), c1 = Math.floor((p.x + rad) / T);
      const r0 = Math.floor((p.z - rad) / T), r1 = Math.floor((p.z + rad) / T);
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
        const s = this.shape(c, r);
        if (!s.boxes.length) continue;
        if (who && s.pass && who[s.pass]) continue;
        for (const b of s.boxes) {
          const qx = Math.max(b[0], Math.min(p.x, b[2])), qz = Math.max(b[1], Math.min(p.z, b[3]));
          const dx = p.x - qx, dz = p.z - qz;
          const d = Math.hypot(dx, dz);
          if (d >= rad) continue;
          if (d > 1e-5) { p.x = qx + dx / d * rad; p.z = qz + dz / d * rad; }
          else { // centre inside the box: leave by the nearest side
            const l = p.x - b[0], rr = b[2] - p.x, u = p.z - b[1], dd = b[3] - p.z, m = Math.min(l, rr, u, dd);
            if (m === l) p.x = b[0] - rad; else if (m === rr) p.x = b[2] + rad; else if (m === u) p.z = b[1] - rad; else p.z = b[3] + rad;
          }
        }
      }
    }
  }
  clearLine(x0, z0, x1, z1) {
    const d = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(d / 0.3));
    const p = { x: 0, z: 0 };
    for (let i = 0; i <= n; i++) {
      p.x = lerp(x0, x1, i / n); p.z = lerp(z0, z1, i / n);
      if (this.solid(Math.floor(p.x / T), Math.floor(p.z / T)) && !this.shape(Math.floor(p.x / T), Math.floor(p.z / T)).boxes.length) return false; // laser floor
      const ox = p.x, oz = p.z;
      this.collide(p, 0.36);
      if (Math.abs(p.x - ox) > 1e-4 || Math.abs(p.z - oz) > 1e-4) return false;
    }
    return true;
  }
  /** the tile itself if it is free, else the free tile nearest to the point (x, z) */
  freeNear(c, r, x = tx(c), z = tz(r)) {
    if (!this.solid(c, r)) return [c, r];
    for (let d = 1; d < 4; d++) {
      let best = null, bd = Infinity;
      for (let dr = -d; dr <= d; dr++) for (let dc = -d; dc <= d; dc++) {
        if (this.solid(c + dc, r + dr)) continue;
        const dd = Math.hypot(tx(c + dc) - x, tz(r + dr) - z);
        if (dd < bd) { bd = dd; best = [c + dc, r + dr]; }
      }
      if (best) return best;
    }
    return [c, r];
  }
  /** A* over tiles (8 directions, no corner cutting), then straightened. Returns [[x, z], ...] or null */
  path(x0, z0, x1, z1) {
    const W = this.W, H = this.H;
    const [sc, sr] = this.freeNear(Math.floor(x0 / T), Math.floor(z0 / T), x0, z0);
    const [ec, er] = this.freeNear(Math.floor(x1 / T), Math.floor(z1 / T), x1, z1);
    const key = (c, r) => r * W + c;
    const g = new Float32Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1), closed = new Uint8Array(W * H);
    const open = [key(sc, sr)];
    g[open[0]] = 0;
    const h = (c, r) => { const dx = Math.abs(c - ec), dr = Math.abs(r - er); return Math.max(dx, dr) + 0.414 * Math.min(dx, dr); };
    const end = key(ec, er);
    let found = false;
    while (open.length) {
      let bi = 0, bf = Infinity;
      for (let i = 0; i < open.length; i++) { const k = open[i], f = g[k] + h(k % W, (k / W) | 0); if (f < bf) { bf = f; bi = i; } }
      const k = open.splice(bi, 1)[0];
      if (k === end) { found = true; break; }
      closed[k] = 1;
      const c = k % W, r = (k / W) | 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dc && !dr) continue;
        const nc = c + dc, nr = r + dr;
        if (this.solid(nc, nr)) continue;
        if (dc && dr && (this.solid(c + dc, r) || this.solid(c, r + dr))) continue;
        const nk = key(nc, nr);
        if (closed[nk]) continue;
        const ng = g[k] + (dc && dr ? 1.414 : 1);
        if (ng < g[nk]) { g[nk] = ng; from[nk] = k; if (!open.includes(nk)) open.push(nk); }
      }
    }
    if (!found) return null;
    const tiles = [];
    for (let k = end; k !== -1; k = from[k]) tiles.unshift([tx(k % W), tz((k / W) | 0)]);
    tiles.shift();
    if (!this.solid(Math.floor(x1 / T), Math.floor(z1 / T))) { tiles.pop(); tiles.push([x1, z1]); }
    // string-pulling: skip corners we can walk straight past
    const out = [];
    let cx = x0, cz = z0, i = 0;
    while (i < tiles.length) {
      let j = tiles.length - 1;
      while (j > i && !this.clearLine(cx, cz, tiles[j][0], tiles[j][1])) j--;
      out.push(tiles[j]); cx = tiles[j][0]; cz = tiles[j][1]; i = j + 1;
    }
    return out;
  }
}

// ---- guards ------------------------------------------------------------------------------
const KO_TIME = 75;            // seconds a guard stays knocked out
const CALM = new Set(['patrol', 'pause', 'return', 'hunt']);
const starGeo = (() => {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = i % 2 ? 0.05 : 0.12; sh[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
  return new THREE.ShapeGeometry(sh);
})();
class Guard {
  constructor(cfg, game, i) {
    this.cfg = cfg; this.g = game; this.i = i;
    this.makeBody(false);
    this.points = cfg.path.map(([c, r]) => [tx(c), tz(r)]);
    this.still = this.points.length === 1;
    this.lookA = (cfg.look ? cfg.look[0] : 0) * DEG; this.lookB = (cfg.look ? cfg.look[1] : 0) * DEG;
    this.light = new THREE.SpotLight(0xfff0c4, 42, SIGHT + 1.5, HALF * 0.92, 0.55, 1.2);
    this.fan = viewFan(0xfff1a8, 0.14);
    this.beam = new THREE.Mesh(new THREE.ConeGeometry(1.5, SIGHT * 0.6, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    this.beam.geometry.translate(0, -SIGHT * 0.3, 0);
    this.beam.geometry.rotateX(-Math.PI / 2 + 0.1);
    // dizzy stars over a knocked-out guard
    this.stars = new THREE.Group();
    const starMat = new THREE.MeshBasicMaterial({ color: 0xffd23c, side: THREE.DoubleSide });
    for (let k = 0; k < 3; k++) { const st = new THREE.Mesh(starGeo, starMat); st.position.set(Math.sin(k * 2.1) * 0.3, 0, Math.cos(k * 2.1) * 0.3); this.stars.add(st); }
    this.stars.visible = false;
    game.scene.add(this.light, this.light.target, this.fan, this.beam, this.stars);
    this.bubble = { kind: null, fill: 0 };
    this.reset();
  }
  /** the guard's body: in uniform, or (once the thief has taken it) in his vest and boxer shorts */
  makeBody(stripped) {
    this.stripped = stripped;
    // the Mixamo guard just changes clothes; the mannequin (if the model could not load) is rebuilt
    if (this.ch && this.ch.setStripped) { this.ch.setStripped(stripped); return; }
    if (this.ch) this.g.scene.remove(this.ch.root);
    this.ch = guardReady() ? new GuardBody(stripped) : new Mannequin('guard', undefined, { scale: 1.1, look: stripped ? 'stripped' : 'guard' });
    this.ch.root.rotation.order = 'YXZ';
    this.g.scene.add(this.ch.root);
  }
  reset() {
    if (this.stripped) this.makeBody(false);
    const [x, z] = this.points[0];
    this.x = x; this.z = z;
    const nx = this.points[1 % this.points.length];
    this.yaw = this.still ? (this.lookA + this.lookB) / 2 : Math.atan2(nx[0] - x, nx[1] - z);
    this.state = 'patrol'; this.wp = this.still ? 0 : 1 % this.points.length;
    this.route = null; this.routeTo = null; this.repath = 0;
    this.meter = 0; this.sawMoveT = 0; this.lostT = 0; this.timer = 0; this.t = Math.random() * 10;
    this.koT = 0; this.fall = 0; this.koTarget = null; this.huntTo = null;
    this.bubble.kind = null; this.bubbleT = 0;
    this.ch.surprised(false); this.ch.setMode('idle'); this.ch.lookYaw = 0;
    this.place();
  }
  get out() { return this.state === 'ko' || this.state === 'waking'; }
  place() {
    const r = this.ch.root, tip = this.ch.animated ? 0 : this.fall;   // (the Mixamo guard falls over by himself)
    r.position.set(this.x, tip * 0.3, this.z);
    r.rotation.set(tip * Math.PI / 2 * 0.97, this.yaw, 0);
  }
  /** walk towards (x, z) along a path; true on arrival */
  goTo(x, z, speed, dt, chase = false) {
    const G = this.g.grid;
    this.repath -= dt;
    if (chase && G.clearLine(this.x, this.z, x, z)) this.route = [[x, z]];
    else if (!this.route || !this.routeTo || Math.hypot(this.routeTo[0] - x, this.routeTo[1] - z) > 0.6 || this.repath <= 0) {
      this.route = G.path(this.x, this.z, x, z) || [[x, z]]; this.routeTo = [x, z]; this.repath = chase ? 0.35 : 3;
    }
    const next = this.route[0];
    if (!next) return true;
    const dx = next[0] - this.x, dz = next[1] - this.z, d = Math.hypot(dx, dz);
    if (d < 0.15) { this.route.shift(); return this.route.length === 0; }
    const step = Math.min(d, speed * dt);
    const ox = this.x, oz = this.z;
    this.x += dx / d * step; this.z += dz / d * step;
    const p = { x: this.x, z: this.z }; G.collide(p, 0.3); this.x = p.x; this.z = p.z;
    // stuck on a corner: ask for a new path soon
    if (Math.hypot(this.x - ox, this.z - oz) < step * 0.3) this.repath = Math.min(this.repath, 0.2);
    this.turnTo(Math.atan2(dx, dz), dt, chase ? 10 : 6);
    this.ch.setMode(speed > 3 ? 'run' : 'walk', speed);
    return false;
  }
  turnTo(a, dt, rate = 6) { this.yaw += angleDiff(a, this.yaw) * Math.min(1, dt * rate); }
  stop() { this.ch.setMode('idle'); this.route = null; }
  /** where to go back to once a check is over */
  calm() { return this.stripped ? 'hunt' : 'return'; }
  investigate(x, z, why) {
    if (this.state === 'chase' || this.state === 'alert' || this.state === 'puzzled' || this.out) return;
    this.state = 'check'; this.tx = x; this.tz = z; this.route = null;
    if (why === 'noise' || why === 'laser') { this.bubble.kind = 'huh'; this.bubbleT = 1.2; }
    this.hurry = why === 'laser' || why === 'ko' ? 1.35 : 1;
  }
  /** BONG: out cold for a while */
  knockOut() {
    this.state = 'ko'; this.koT = KO_TIME; this.meter = 0; this.route = null; this.koTarget = null;
    this.ch.setMode('idle'); this.ch.surprised(true);
    this.bubble.kind = 'ko'; this.bubbleT = 0;
  }
  wake(byFriend = false) {
    if (this.state !== 'ko') return;
    this.state = 'waking'; this.timer = this.ch.wakeTime ? this.ch.wakeTime(this.stripped) : 1.4; this.koT = 0;
    this.ch.surprised(false);
    this.bubble.kind = this.stripped ? 'mad' : 'huh'; this.bubbleT = 2.5;
    if (byFriend) this.g.audio.play('huh');
  }
  update(dt) {
    const game = this.g, alarm = game.alarm ? 1.25 : 1;
    this.t += dt;
    this.sawMoveT = Math.max(0, this.sawMoveT - dt);
    this.ch.lookYaw = 0;
    switch (this.state) {
      case 'patrol':
        if (this.still) {
          const [x, z] = this.points[0];
          if (Math.hypot(x - this.x, z - this.z) > 0.25) { this.goTo(x, z, G_WALK, dt); break; }
          this.stop();
          const k = (Math.sin(this.t * 0.5) + 1) / 2;
          this.turnTo(lerp(this.lookA, this.lookB, k), dt, 2);
        } else if (this.goTo(...this.points[this.wp], G_WALK * alarm, dt)) {
          this.state = 'pause'; this.timer = this.cfg.wait || 1; this.pauseYaw = this.yaw; this.stop();
        }
        break;
      case 'pause':
        this.timer -= dt;
        this.turnTo(this.pauseYaw + Math.sin(((this.cfg.wait || 1) - this.timer) * 2.2) * 0.9, dt, 4);
        if (this.timer <= 0) { this.wp = (this.wp + 1) % this.points.length; this.state = 'patrol'; }
        break;
      case 'look':
        // something moved over there… stare at it
        this.stop();
        this.turnTo(Math.atan2(this.seenX - this.x, this.seenZ - this.z), dt, 5);
        if (this.meter < 0.04) this.state = this.calm();
        break;
      case 'check':
        if (this.goTo(this.tx, this.tz, G_CHECK * alarm * (this.hurry || 1), dt)) {
          this.state = 'search'; this.timer = 3.2; this.stop(); this.pauseYaw = this.yaw;
          // found a knocked-out colleague: shake him awake
          if (this.koTarget && Math.hypot(this.koTarget.x - this.x, this.koTarget.z - this.z) < 2.2) { this.koTarget.wake(true); this.meter = Math.max(this.meter, 0.5); if (this.ch.kneel) this.ch.kneel(); }
          this.koTarget = null;
        }
        break;
      case 'search':
        this.timer -= dt;
        this.turnTo(this.pauseYaw + Math.sin((3.2 - this.timer) * 1.9) * 1.6, dt, 3);
        this.ch.lookYaw = Math.sin(this.t * 3) * 25;
        if (this.timer <= 0) { this.state = this.calm(); if (this.bubble.kind === 'huh') this.bubble.kind = null; }
        break;
      case 'return': {
        const [x, z] = this.points[this.still ? 0 : this.wp];
        if (this.goTo(x, z, G_WALK * alarm, dt)) { this.state = this.still ? 'patrol' : 'pause'; this.timer = 0.6; this.pauseYaw = this.yaw; }
        break;
      }
      case 'hunt': {
        // in his underwear, looking for whoever took his uniform: he has a fair idea where you are
        const p = game.player;
        this.timer -= dt;
        if (!this.huntTo || this.timer <= -2) {
          const a = Math.random() * Math.PI * 2, d = 2 + Math.random() * 5;
          const [c, r] = game.grid.freeNear(Math.floor((p.x + Math.sin(a) * d) / T), Math.floor((p.z + Math.cos(a) * d) / T));
          this.huntTo = [tx(c), tz(r)]; this.timer = 7;
        }
        if (this.timer > 0) { if (this.goTo(this.huntTo[0], this.huntTo[1], G_CHECK * 0.95, dt)) { this.timer = 0; this.pauseYaw = this.yaw; this.stop(); } }
        else { this.turnTo(this.pauseYaw + Math.sin(this.timer * 2.5) * 1.4, dt, 3); this.ch.lookYaw = Math.sin(this.t * 3) * 25; }
        break;
      }
      case 'chase': {
        const p = game.player;
        const lost = this.lostT > 0;
        this.goTo(lost ? this.seenX : p.x, lost ? this.seenZ : p.z, G_CHASE * (game.alarm ? 1.08 : 1), dt, true);
        if (this.lostT > 4) {
          this.state = 'check'; this.tx = this.seenX; this.tz = this.seenZ; this.meter = 0.7; this.route = null;
          this.ch.surprised(false); this.bubble.kind = 'huh'; this.bubbleT = 1.5; game.onLost(this);
        }
        break;
      }
      case 'alert':
        this.stop();
        this.turnTo(Math.atan2(game.player.x - this.x, game.player.z - this.z), dt, 8);
        break;
      case 'puzzled':
        this.stop();
        this.turnTo(this.puzzleYaw, dt, 4);
        break;
      case 'ko':
        this.stop();
        this.koT -= dt;
        if (this.koT <= 0) this.wake();
        break;
      case 'waking':
        this.stop();
        this.timer -= dt;
        if (this.timer <= 0) {
          this.state = this.stripped ? 'hunt' : 'search'; this.timer = 3.2; this.pauseYaw = this.yaw; this.huntTo = null;
          this.meter = Math.max(this.meter, 0.25);
        }
        break;
    }
    // falling over, getting up
    this.fall += ((this.state === 'ko' ? 1 : 0) - this.fall) * Math.min(1, dt * (this.state === 'ko' ? 7 : 3));
    this.place();
    this.ch.state = this.state; this.ch.alarm = game.alarm;
    this.ch.update(dt);
    this.updateLight();
    this.stars.visible = this.state === 'ko';
    if (this.stars.visible) { this.ch.headWorld(v); this.stars.position.set(v.x, 0.75, v.z); this.stars.rotation.y = this.t * 3; this.stars.children.forEach(s => { s.rotation.y = -this.t * 3; }); }
    // speech bubble
    if (this.bubbleT > 0) { this.bubbleT -= dt; if (this.bubbleT <= 0 && (this.bubble.kind === 'huh' || this.bubble.kind === 'mad')) this.bubble.kind = null; }
    if (this.state === 'ko') { this.bubble.kind = 'ko'; this.bubble.fill = this.koT / KO_TIME; return; }
    if (this.state === 'chase' || this.state === 'alert') this.bubble.kind = 'alert';
    else if (this.meter > 0.04 && !(this.bubbleT > 0)) this.bubble.kind = 'sus';
    else if (this.state === 'hunt' && !(this.bubbleT > 0)) this.bubble.kind = 'mad';
    else if (!(this.bubbleT > 0) && (this.bubble.kind === 'sus' || this.bubble.kind === 'alert' || this.bubble.kind === 'ko')) this.bubble.kind = null;
    this.bubble.fill = this.meter;
  }
  updateLight() {
    const off = this.state === 'ko' || this.state === 'waking';
    this.light.intensity = off ? 0 : 42; // (hiding a light would recompile every material)
    this.fan.visible = !off;
    this.beam.visible = !off && this.state !== 'puzzled';
    if (off) return;
    const tip = this.ch.torchTip;
    tip.updateWorldMatrix(true, false);
    tip.getWorldPosition(v);
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    this.light.position.copy(v);
    this.light.target.position.set(this.x + fx * 5, 0, this.z + fz * 5);
    this.beam.position.copy(v);
    this.beam.rotation.y = this.yaw;
    // the floor fan shows exactly what the guard can see (walls and cover cut it off)
    const G = this.g.grid, pos = this.fan.geometry.attributes.position, n = this.fan.userData.segments;
    const range = SIGHT + (this.g.alarm ? 1 : 0);
    pos.setXYZ(0, this.x, 0.04, this.z);
    for (let i = 0; i <= n; i++) {
      const a = this.yaw - HALF + (2 * HALF * i) / n;
      const d = G.ray(this.x, this.z, a, range);
      pos.setXYZ(i + 1, this.x + Math.sin(a) * d, 0.04, this.z + Math.cos(a) * d);
    }
    pos.needsUpdate = true;
    this.fan.geometry.computeBoundingSphere();
    const m = this.state === 'chase' || this.state === 'alert' ? 1 : this.meter;
    this.fan.material.color.setRGB(1, lerp(0.95, 0.2, m), lerp(0.66, 0.15, m));
    this.fan.material.opacity = 0.12 + m * 0.16;
    this.light.color.setRGB(1, lerp(0.94, 0.55, m), lerp(0.77, 0.45, m));
  }
}

// ---- security cameras ----------------------------------------------------------------------
const FACE = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 };
class SecurityCam {
  constructor(cfg, game) {
    this.cfg = cfg; this.g = game;
    this.base = FACE[cfg.face] ?? 0;
    const fx = Math.sin(this.base), fz = Math.cos(this.base);
    // the eye sits just off the wall face; its view starts from there
    this.x = tx(cfg.at[0]) + fx * (T / 2 + 0.3); this.z = tz(cfg.at[1]) + fz * (T / 2 + 0.3);
    this.sweep = (cfg.sweep || 60) * DEG / 2;
    this.period = 6 + (cfg.at[0] % 3);
    this.t = Math.random() * 10;
    this.meter = 0; this.cool = 0;
    const grp = this.grp = new THREE.Group();
    grp.position.set(tx(cfg.at[0]) + fx * (T / 2), WALL_H - 0.45, tz(cfg.at[1]) + fz * (T / 2));
    const dark = toon(0x2a2a33), light = toon(0xe8e8ee);
    const mount = part(new THREE.BoxGeometry(0.12, 0.12, 0.3), dark, { outline: 0.01 }); mount.rotation.y = this.base; mount.position.set(fx * 0.12, 0.05, fz * 0.12); grp.add(mount);
    this.head = new THREE.Group(); this.head.position.set(fx * 0.3, 0, fz * 0.3); grp.add(this.head);
    const body = part(new THREE.BoxGeometry(0.26, 0.22, 0.5), light, { outline: 0.012 }); this.head.add(body);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12), new THREE.MeshBasicMaterial({ color: 0x111122 }));
    lens.rotation.x = Math.PI / 2; lens.position.z = 0.27; this.head.add(lens);
    this.led = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2030 }));
    this.led.position.set(0.08, 0.13, 0.15); this.head.add(this.led);
    this.fan = viewFan(0xff3045, 0.16, 20);
    game.scene.add(grp, this.fan);
    this.yaw = this.base;
  }
  update(dt) {
    this.t += dt;
    this.cool = Math.max(0, this.cool - dt);
    this.yaw = this.base + Math.sin(this.t * Math.PI * 2 / this.period) * this.sweep;
    this.head.rotation.set(0.35, this.yaw, 0, 'YXZ');
    this.led.visible = this.meter > 0.05 ? (this.t * 8) % 1 < 0.5 : (this.t % 1.2) < 0.6;
    const G = this.g.grid, pos = this.fan.geometry.attributes.position, n = this.fan.userData.segments;
    pos.setXYZ(0, this.x, 0.035, this.z);
    for (let i = 0; i <= n; i++) {
      const a = this.yaw - CAM_HALF + (2 * CAM_HALF * i) / n;
      const d = G.ray(this.x, this.z, a, CAM_RANGE);
      pos.setXYZ(i + 1, this.x + Math.sin(a) * d, 0.035, this.z + Math.cos(a) * d);
    }
    pos.needsUpdate = true;
    this.fan.geometry.computeBoundingSphere();
    this.fan.material.opacity = 0.14 + this.meter * 0.25;
  }
  sees(x, z) {
    const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz);
    if (d > CAM_RANGE || Math.abs(angleDiff(Math.atan2(dx, dz), this.yaw)) > CAM_HALF) return false;
    return this.g.grid.los(this.x, this.z, x, z);
  }
}

// ---- the game --------------------------------------------------------------------------------
export class Game {
  constructor({ renderer, ui, audio, silhouettes }) {
    this.renderer = renderer;
    this.ui = ui;
    this.audio = audio;
    this.silhouettes = silhouettes;
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 120);
    // cuts away the walls between the camera and the thief (see applyCamera); only the museum uses it
    this.clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6);
    this.clipPlanes = [this.clipPlane];
    this.renderer.localClippingEnabled = true;
    this.input = { x: 0, y: 0, run: false };
    this.cam = { yaw: 0, pitch: 0.62, dist: 7.2, tgt: new THREE.Vector3(), pos: new THREE.Vector3() };
    this.scene = null;
    this.state = 'none';
    this.time = 0;
    this.tension = 0;
  }

  // ---- level lifecycle -----------------------------------------------------
  load(level, outfitId, { menu = false } = {}) {
    this.unload();
    this.level = level;
    this.grid = new Grid(level);
    const scene = this.scene = new THREE.Scene();
    this.world = buildWorld(level, { silhouettes: this.silhouettes });
    scene.add(this.world.root);
    // the museum gets its own copies of the (shared, cached) materials, so cutting walls away never cuts the thief
    const copies = new Map();
    const own = m => { if (!copies.has(m)) { const c = m.clone(); c.clippingPlanes = this.clipPlanes; copies.set(m, c); } return copies.get(m); };
    const carried = new Set(); this.world.target.traverse(o => carried.add(o)); // the painting travels with the thief
    this.world.root.traverse(o => { if (o.material && !carried.has(o)) o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material); });
    this.worldMats = [...copies.values()];
    scene.background = new THREE.Color(this.world.theme.bg);
    scene.fog = new THREE.Fog(this.world.theme.bg, 18, 46);

    const outfit = OUTFITS.find(o => o.id === outfitId) || OUTFITS[0];
    const ch = thiefReady() ? new Thief(outfit) : new Mannequin('thief', outfit);
    scene.add(ch.root);
    const [sc, sr] = level.start;
    this.player = {
      ch, x: tx(sc), z: tz(sr) - T * 0.75, y: 0, yaw: Math.PI, moving: false, running: false, speed: 0,
      posing: null, spot: -1, stillT: 0, carry: false, stones: level.startStones, noiseT: 0, stepT: 0,
      lastSpot: -1, blockT: 0, stunT: 0, bonkCool: 0, sit: null,
      crouch: false, jumpT: 0, jumpY: 0, hang: false, pans: 0, disguise: false,
    };
    this.outfit = outfit;
    this.act = null; this.acting = false; this.laserCool = 0;
    // the frying pan, for the thief's hand
    const pan = this.panMesh = new THREE.Group();
    const iron = toon(0x34343c);
    const dish = part(new THREE.CylinderGeometry(0.17, 0.13, 0.05, 18), iron, { outline: 0.01 }); dish.position.z = 0.3; pan.add(dish);
    const handle = part(new THREE.BoxGeometry(0.04, 0.035, 0.24), toon(0x5a3a22), { outline: 0.008 }); handle.position.z = 0.1; pan.add(handle);
    pan.rotation.x = Math.PI / 2;
    this.player.safe = { x: this.player.x, z: this.player.z };
    this.guards = level.guards.map((c, i) => new Guard(c, this, i));
    this.cams = level.cams.map(c => new SecurityCam(c, this));
    this.projectiles = []; this.ripples = [];
    this.coins = 0; this.lootTaken = 0;
    this.time = 0; this.playTime = 0; this.endT = 0; this.ended = false;
    this.alarm = false; this.everChased = false; this.stealT = 0; this.stealing = false; this.aiming = false;
    this.hidden = false; this.safeT = 0; this.flags = {}; this.celebrating = false;
    this.input = { x: 0, y: 0, run: false };
    // aim marker for stones
    this.aimRing = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.5, 28), new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.85, depthWrite: false }));
    this.aimRing.rotation.x = -Math.PI / 2; this.aimRing.visible = false; scene.add(this.aimRing);
    const arcGeo = new THREE.BufferGeometry(); arcGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(24 * 3), 3));
    this.aimArc = new THREE.Line(arcGeo, new THREE.LineDashedMaterial({ color: 0xbfe6ff, dashSize: 0.18, gapSize: 0.12, transparent: true, opacity: 0.9 }));
    this.aimArc.frustumCulled = false; this.aimArc.visible = false; scene.add(this.aimArc);
    this.stoneGeo = new THREE.DodecahedronGeometry(0.11, 0); this.stoneMat = toon(0x8f8a99);

    this.cam.yaw = 0; this.cam.pitch = 0.62; this.cam.dist = 7.2;
    if (menu) {
      this.state = 'menu';
      const sp = this.world.spots[0];
      const p = this.player;
      p.x = sp.x; p.z = sp.z; p.y = 0.26; p.yaw = 0.5;
      // the Mixamo thief shows off his moves on the title screen; the mannequin just poses
      if (ch.act) ch.setMode('menu'); else { p.posing = 'thinker'; ch.setPose('thinker', true); }
    } else {
      this.state = 'intro';
      this.introT = 0;
      if (ch.act) ch.act('look'); // sneaking in: a nervous look around
    }
    this.placePlayer();
    this.snapCamera();
  }
  unload() {
    if (this.world) this.world.dispose();
    if (this.worldMats) { this.worldMats.forEach(m => m.dispose()); this.worldMats = null; }
    if (this.scene) this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    this.world = null; this.scene = null; this.guards = []; this.cams = [];
  }
  start() { if (this.state === 'intro') { this.state = 'play'; this.ui.onPlay(); } }

  // ---- input from main.js ----------------------------------------------------
  rotateCam(dyaw, dpitch) { this.cam.yaw += dyaw; this.cam.pitch = Math.max(0.12, Math.min(1.25, this.cam.pitch + dpitch)); }
  zoomCam(d) { this.cam.dist = Math.max(4, Math.min(11, this.cam.dist * (1 + d))); }
  pose(name) {
    if (this.state !== 'play') return;
    const p = this.player;
    if (p.spot < 0 || p.posing === name) return;
    if (p.crouch) p.crouch = false;
    p.posing = name;
    p.ch.setPose(name); p.ch.snap = 18;
    this.audio.play('pose');
    this.ui.onPose(name);
  }
  unpose() {
    const p = this.player;
    if (!p.posing) return;
    p.posing = null;
    this.ui.onPose(null);
  }
  inVent() { const p = this.player; return this.grid.tileAt(p.x, p.z) === 'V'; }
  /** C: crouch down / stand up (crouched: slower, quieter, hidden behind sofas and crates, fits through vents) */
  crouch() {
    if (this.state !== 'play') return;
    const p = this.player;
    if (p.hang) { this.drop(); return; }
    if (p.carry) { this.ui.toast('You can’t crouch with a painting in your arms!', 2); return; }
    if (p.crouch && this.inVent()) return; // no standing up inside a wall
    const rolling = p.running && !p.crouch;
    p.crouch = !p.crouch; if (p.crouch) this.flags.crouched = (this.flags.crouched || 0) + 1;
    if (p.posing) this.unpose();
    if (p.sit) { p.sit = null; p.rise = 0.35; }
    if (p.ch.act) p.ch.act(rolling ? 'roll' : p.crouch ? 'crouch' : 'stand');   // ducking at a run: a forward roll
    this.audio.play('step');
  }
  /** Space: jump (over ropes), or grab the pipe overhead, or let go of it */
  jump() {
    if (this.state !== 'play') return;
    const p = this.player;
    if (p.hang) { this.drop(); return; }
    if (p.jumpT > 0 || p.stunT || this.inVent() || this.act) return;
    if (p.posing) this.unpose();
    if (p.sit) { p.sit = null; p.rise = 0.35; }
    if (PIPE.has(this.grid.tileAt(p.x, p.z)) && !p.carry) {
      p.hang = true; p.crouch = false; this.aiming = false;
      this.audio.play('grab'); this.flags.hung = true;
      if (p.ch.act) p.ch.act('grab');
      return;
    }
    p.crouch = false; p.jumpT = JUMP_T; this.flags.jumps = (this.flags.jumps || 0) + 1;
    // a rope just ahead: a dive roll over it (the clip does the height), otherwise a hop
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    p.vault = !!p.ch.act && [0.5, 1, 1.5].some(d => this.grid.tileAt(p.x + fx * d, p.z + fz * d) === 'r');
    if (p.ch.act) p.ch.act(p.vault ? 'vault' : 'jump');
    this.audio.play('jump');
  }
  drop() {
    const p = this.player;
    p.hang = false;
    if (p.ch.act) p.ch.act('dropdown');
    this.audio.play('land');
  }
  canSteal() {
    const p = this.player;
    return this.state === 'play' && !p.carry && Math.hypot(p.x - this.world.targetPos.x, p.z - this.world.targetPos.z) < 1.7;
  }
  /** What the action key would do right now: { kind, label, dur, obj } or null. */
  actionTarget() {
    if (this.state !== 'play') return null;
    const p = this.player;
    if (p.hang || p.jumpT > 0 || p.posing) return null;
    // a frying pan and a guard who doesn't see you coming: BONG
    if (p.pans > 0) for (const g of this.guards) {
      if (g.out || g.state === 'chase' || g.state === 'alert') continue;
      const dx = p.x - g.x, dz = p.z - g.z;
      if (Math.hypot(dx, dz) > 1.6) continue;
      const behind = Math.abs(angleDiff(Math.atan2(dx, dz), g.yaw)) > 1.6;
      if (behind || !g.seesThief) return { kind: 'bonk', label: 'BONK', dur: 0, obj: g };
    }
    // a knocked-out guard still in uniform
    if (!p.disguise && !p.carry) for (const g of this.guards) {
      if (g.state === 'ko' && !g.stripped && Math.hypot(p.x - g.x, p.z - g.z) < 2) return { kind: 'uniform', label: 'TAKE', dur: 1.3, obj: g };
    }
    if (this.canSteal()) return { kind: 'steal', label: 'STEAL', dur: 0.9, obj: this.world.target };
    if (!p.carry) for (const l of this.world.loot) {
      if (!l.taken && Math.hypot(l.x - p.x, l.z - p.z) < 1.6) return { kind: 'jewel', label: 'OPEN', dur: 1.0, obj: l };
    }
    return null;
  }
  action(on) {
    this.acting = on && this.state === 'play';
    if (this.acting) {
      const t = this.actionTarget();
      if (t && t.kind === 'bonk') { this.bonk(t.obj); this.acting = false; }
    }
    if (!this.acting) this.cancelAct();
  }
  cancelAct() {
    if (this.act && this.player.ch.cancel) this.player.ch.cancel(ACT_MOVE[this.act.kind]);
    this.act = null; this.stealT = 0; this.stealing = false;
  }
  aim(on) {
    if (this.state !== 'play' || this.player.hang) { this.aiming = false; return; }
    if (on && this.player.stones > 0) { this.aiming = true; return; }
    if (!on && this.aiming) { this.aiming = false; this.throwStone(); }
  }

  // ---- events ------------------------------------------------------------------
  noise(x, z, radius, why) {
    let heard = 0;
    for (const g of this.guards) {
      if (g.state === 'chase' || g.state === 'alert' || g.out) continue;
      if (Math.hypot(g.x - x, g.z - z) < radius) { g.investigate(x, z, why); heard++; }
    }
    if (heard && why === 'noise') {
      this.audio.play('huh');
      // the stone worked: a quiet chuckle, if the thief is standing still out of trouble
      const p = this.player;
      if (this.state === 'play' && p.ch.act && !p.moving && !p.posing && !p.carry && !p.crouch && !p.hang && this.tension < 0.5) p.ch.act('laugh');
    }
    return heard;
  }
  onLost() { this.audio.play('huh'); }
  spotted(g) {
    g.state = 'chase'; g.lostT = 0; g.route = null;
    g.ch.surprised(true);
    const p = this.player;
    if (p.ch.act && !p.moving && !p.posing && !p.crouch && !p.hang) p.ch.act('surprised');
    if (!this.everChased) this.ui.onFirstChase();
    this.everChased = true;
    this.audio.play('spotted');
  }
  camAlarm(cam) {
    cam.meter = 0; cam.cool = 4;
    const p = this.player;
    this.audio.play('camAlarm');
    const near = this.guards.filter(g => g.state !== 'chase' && !g.out).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, 2);
    near.forEach(g => { g.investigate(p.x, p.z, 'camera'); g.meter = Math.max(g.meter, 0.45); g.bubble.kind = 'alert'; g.bubbleT = 1.2; });
    this.ui.onCamera();
  }
  /** a laser was broken: the nearest guards come running */
  laserTrip(x, z) {
    this.laserCool = 3;
    this.audio.play('laser');
    this.ripple(x, z, 0xff3045);
    const near = this.guards.filter(g => g.state !== 'chase' && !g.out).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, 3);
    near.forEach(g => { g.investigate(x, z, 'laser'); g.meter = Math.max(g.meter, 0.5); });
    this.ui.onLaser();
  }
  /** BONG: the pan meets the back of a guard's head */
  bonk(g) {
    const p = this.player;
    p.pans--;
    p.yaw = Math.atan2(g.x - p.x, g.z - p.z);
    if (p.posing) this.unpose();
    p.crouch = false;
    if (p.ch.act) p.ch.act('swing');
    p.stunT = 0.45;
    g.knockOut();
    this.audio.play('clang');
    this.ripple(g.x, g.z, 0xffd23c);
    this.ui.floatText(g.ch.headWorld(v3), 'BONG!');
    this.noise(g.x, g.z, 3.5, 'steps');
    this.flags.bonked = true;
    if (!p.pans) this.holdPan(false);
    this.ui.onBonk();
  }
  /** put on the knocked-out guard's uniform */
  takeUniform(g) {
    const p = this.player;
    g.makeBody(true);
    g.place();
    p.disguise = true;
    this.dress(GUARD_OUTFIT);
    this.audio.play('pickup');
    this.ui.onDisguise();
  }
  /** swap the thief's clothes (a new character, same place and state) */
  dress(outfit) {
    const p = this.player, old = p.ch;
    const ch = thiefReady() ? new Thief(outfit) : new Mannequin('thief', outfit);
    this.scene.remove(old.root); this.scene.add(ch.root);
    ch.root.position.copy(old.root.position); ch.root.rotation.copy(old.root.rotation);
    ch.injured = old.injured || 0;
    p.ch = ch;
    if (p.pans) this.holdPan(true);
  }
  holdPan(on) { if (this.player.ch.hold) this.player.ch.hold(on ? this.panMesh : null); }

  // ---- update ------------------------------------------------------------------
  update(rawDt) {
    if (!this.scene) return;
    const dt = Math.min(rawDt, 0.05);
    this.time += dt;
    this.laserCool = Math.max(0, (this.laserCool || 0) - dt);
    if (this.state === 'intro') { this.introT += dt; if (this.introT > 3.2) this.start(); }
    if (this.state === 'play') { this.playTime += dt; this.updatePlayer(dt); }
    else if (this.state !== 'won') this.player.ch.update(dt);
    if (this.state !== 'intro') this.guards.forEach(g => g.update(dt));
    else this.guards.forEach(g => { g.ch.update(dt); g.updateLight(); });
    this.cams.forEach(c => c.update(dt));
    if (this.state === 'play') { this.detect(dt); this.music(); }
    if (this.state === 'play' || this.state === 'caught') this.updateStones(dt);
    if (this.state === 'caught' || this.state === 'won') this.updateEnding(dt);
    this.world.update(dt, this.time);
    this.world.follow(this.player.x, this.player.z);
    if (this.alarm) {
      const k = (Math.sin(this.time * 6) + 1) / 2;
      this.world.hemi.color.setRGB(lerp(0.56, 1, k), lerp(0.63, 0.3, k), lerp(1, 0.35, k));
      this.world.exitPad.material.opacity = 0.5 + Math.sin(this.time * 5) * 0.3;
    }
    this.updateRipples(dt);
    this.updateCamera(dt);
    this.ui.frame(this);
  }

  updatePlayer(dt) {
    const p = this.player, inp = this.input, G = this.grid;
    let ch = p.ch;
    // camera-relative movement
    const fx = -Math.sin(this.cam.yaw), fz = -Math.cos(this.cam.yaw);
    const rx = Math.cos(this.cam.yaw), rz = -Math.sin(this.cam.yaw);
    let mx = fx * inp.y + rx * inp.x, mz = fz * inp.y + rz * inp.x;
    const mag = Math.min(1, Math.hypot(mx, mz));
    p.stunT = Math.max(0, p.stunT - dt); p.bonkCool = Math.max(0, p.bonkCool - dt);
    const inVent = this.inVent();
    if (inVent) { p.crouch = true; this.flags.crawled = true; }
    const wants = mag > 0.12 && !this.act && !p.stunT;
    const running = wants && inp.run && !inVent && !p.hang;
    if (running && p.crouch) { p.crouch = false; if (ch.act && !(ch.one && ch.one.name === 'roll')) ch.act('stand'); } // Shift: up and run
    const aiming = this.aiming && p.stones > 0 && !running && !p.hang; // no aiming on the run
    const aimYaw = this.cam.yaw + Math.PI;
    // aiming a stone is a careful side-step; after being caught the thief limps for a while
    const base = p.hang ? HANG : inVent ? CRAWL : p.crouch ? CROUCH : WALK;
    const speed = wants ? (running ? RUN : base * Math.max(0.45, mag) * (aiming ? 0.6 : 1) * (ch.injured > 0 ? 0.55 : 1)) : 0;
    p.speed += (speed - p.speed) * Math.min(1, dt * 12);
    const ox = p.x, oz = p.z;
    if (wants) {
      const l = Math.hypot(mx, mz); mx /= l; mz /= l;
      if (p.hang) {
        // hand over hand: only where there is pipe overhead
        const nx = p.x + mx * p.speed * dt, nz = p.z + mz * p.speed * dt;
        if (PIPE.has(G.tileAt(nx, p.z))) p.x = nx;
        if (PIPE.has(G.tileAt(p.x, nz))) p.z = nz;
      } else { p.x += mx * p.speed * dt; p.z += mz * p.speed * dt; }
      const moveYaw = Math.atan2(mx, mz);
      // aiming a stone: keep facing the target and side-step / back-pedal
      p.yaw += angleDiff(aiming ? aimYaw : moveYaw, p.yaw) * Math.min(1, dt * 12);
      ch.aimDir = angleDiff(moveYaw, p.yaw);
      if (p.posing) this.unpose();
      if (p.sit) { p.sit = null; p.rise = 0.35; } // get up off the bench
    } else if (aiming && !p.posing) p.yaw += angleDiff(aimYaw, p.yaw) * Math.min(1, dt * 12);
    ch.aiming = aiming && !p.posing;
    if (p.hang) {
      // keep to the middle of the pipe
      const c = Math.floor(p.x / T), r = Math.floor(p.z / T), L = links(this.level.grid, c, r, PIPE_LINK);
      const k = Math.min(1, dt * 8);
      if ((L.e || L.w) && !(L.n || L.s)) p.z += (tz(r) - p.z) * k;
      if ((L.n || L.s) && !(L.e || L.w)) p.x += (tx(c) - p.x) * k;
    } else {
      // over a rope while airborne; through a vent while crouching
      const jk = p.jumpT > 0 ? 1 - p.jumpT / JUMP_T : 0;
      const pos = { x: p.x, z: p.z }; G.collide(pos, RADIUS, { crouch: p.crouch, jump: jk > 0.08 && jk < 0.92 }); p.x = pos.x; p.z = pos.z;
    }
    const got = Math.hypot(p.x - ox, p.z - oz);
    p.moving = got > 0.004 && wants;
    p.running = running && p.moving;
    // walking into a wall: push against it; running into one: a pratfall (and a noise)
    p.blockT = wants && !p.hang && p.speed * dt > 0.01 && got < p.speed * dt * 0.3 ? p.blockT + dt : 0;
    ch.blocked = p.blockT > 0.35 && !p.crouch;
    if (ch.act && running && p.speed > 4 && p.blockT > 0.1 && !p.bonkCool) {
      ch.act('bonk'); p.stunT = 1.6; p.bonkCool = 4; p.speed = 0;
      this.audio.play('bonk');
      this.noise(p.x, p.z, 5, 'steps');
    }
    p.stillT = p.moving ? 0 : p.stillT + dt;
    // jumping: up and down, and a soft landing (a little noise)
    if (p.jumpT > 0) {
      p.jumpT = Math.max(0, p.jumpT - dt);
      p.jumpY = p.vault ? 0 : Math.sin(Math.PI * (1 - p.jumpT / JUMP_T)) * JUMP_H;
      if (!p.jumpT) { p.jumpY = 0; this.audio.play('land'); this.noise(p.x, p.z, 2.6, 'steps'); }
    }
    // pedestals: step close and you hop up
    const spots = this.world.spots;
    p.spot = -1;
    if (!p.hang) spots.forEach((s, i) => { if (Math.hypot(s.x - p.x, s.z - p.z) < 0.75) p.spot = i; });
    if (p.spot >= 0 && !wants) {
      const s = spots[p.spot];
      p.x += (s.x - p.x) * Math.min(1, dt * 10); p.z += (s.z - p.z) * Math.min(1, dt * 10);
    }
    p.y += ((p.hang ? HANG_Y : p.spot >= 0 ? 0.26 : 0) - p.y) * Math.min(1, dt * (p.hang ? 9 : 14));
    if (ch.act && p.spot >= 0 && p.lastSpot < 0 && p.moving && !p.jumpT) ch.act('jump'); // hop up onto the pedestal
    p.lastSpot = p.spot;
    // lasers: anywhere on a live laser floor with your feet down
    if (!p.hang && p.y < 0.4 && !this.laserCool) {
      const las = this.world.laserAt(p.x, p.z);
      if (las) this.laserTrip(p.x, p.z);
    }
    // a bench nearby and nothing going on: take a seat
    if (ch.act && !wants && !p.sit && !p.posing && !p.carry && !aiming && !p.crouch && !p.hang && p.stillT > 2.5 && this.tension < 0.2) {
      const b = this.world.benches.find(b => Math.abs(p.x - b.x) < 1.1 && Math.abs(p.z - b.z) < 1.05);
      if (b) {
        const side = p.z > b.z ? 1 : -1;
        p.sit = { x: b.x + Math.max(-0.5, Math.min(0.5, p.x - b.x)), z: b.z + side * 0.06, yaw: side > 0 ? 0 : Math.PI };
      }
    }
    ch.sitting = !!p.sit;
    ch.crouch = p.crouch; ch.crawl = inVent; ch.hanging = !!p.hang;
    if (!p.posing && !this.act && !p.throwT) ch.setMode(p.moving || (ch.blocked && !running) ? (running ? 'run' : 'walk') : 'idle', p.speed);
    if (p.throwT) { p.throwT = Math.max(0, p.throwT - dt); if (!p.throwT && !p.posing) ch.setMode('idle'); }
    if (p.posing) p.yaw += angleDiff(this.cam.yaw, p.yaw) * Math.min(1, dt * 10); // statues face the visitors (the camera)
    ch.carry = p.carry;
    // footsteps; running is loud, crouching is quiet
    if (p.moving && !p.hang) {
      p.stepT -= dt;
      if (p.stepT <= 0) { p.stepT = running ? 0.26 : p.crouch ? 0.6 : 0.42; if (!p.crouch) this.audio.play(running ? 'run' : 'step'); }
      if (running) { p.noiseT -= dt; if (p.noiseT <= 0) { p.noiseT = 0.45; this.noise(p.x, p.z, 4.5, 'steps'); } }
    }
    // pickups
    for (const s of this.world.stones) if (!s.taken && Math.hypot(s.x - p.x, s.z - p.z) < 0.85 && !p.hang) {
      s.taken = true; s.mesh.visible = false; p.stones += 2; this.audio.play('pickup'); this.ui.floatText(v3.set(s.x, 1.2, s.z), '+2 stones');
    }
    for (const f of this.world.pans) if (!f.taken && Math.hypot(f.x - p.x, f.z - p.z) < 1.35 && !p.hang) {
      f.taken = true; f.mesh.visible = false; p.pans++; this.holdPan(true);
      this.audio.play('pickup'); this.ui.floatText(v3.set(f.x, 1.3, f.z), '+1 frying pan'); this.ui.onPan();
    }
    // the action key held down: open a case, take a uniform, lift the painting
    if (this.acting) {
      const t = this.actionTarget();
      if (!t || t.kind === 'bonk') { if (this.act) this.cancelAct(); }
      else {
        if (!this.act || this.act.kind !== t.kind || this.act.obj !== t.obj) {
          if (this.act) this.cancelAct();
          this.act = { kind: t.kind, obj: t.obj, dur: t.dur, t: 0 };
          if (ch.act) ch.act(ACT_MOVE[t.kind]); else ch.setPose('carry');
          if (p.posing) this.unpose();
        }
        const o = t.kind === 'steal' ? this.world.targetPos : t.obj;
        const oz2 = t.kind === 'steal' ? o.z - 0.9 : o.z;
        p.yaw += angleDiff(Math.atan2(o.x - p.x, oz2 - p.z), p.yaw) * Math.min(1, dt * 10);
        this.act.t += dt;
        if (this.act.t >= this.act.dur) {
          const done = this.act; this.act = null; this.acting = false;
          if (done.kind === 'steal') this.steal();
          else if (done.kind === 'jewel') this.takeJewel(done.obj);
          else if (done.kind === 'uniform') this.takeUniform(done.obj);
          ch = p.ch;
        }
      }
    }
    this.stealing = !!this.act && this.act.kind === 'steal';
    this.stealT = this.stealing ? this.act.t : 0;
    // escape!
    if (p.carry && Math.hypot(p.x - this.world.exitPos.x, p.z - this.world.exitPos.z) < 1.1) this.win();
    // remember a safe spot for the second chance
    this.safeT -= dt;
    if (this.safeT <= 0 && !p.hang && !inVent && !this.world.laserAt(p.x, p.z, true) && !this.guards.some(g => g.meter > 0.15 || g.state === 'chase')) { this.safeT = 1; p.safe = { x: p.x, z: p.z }; }
    if (ch.mood) { ch.mood.tense = this.tension; ch.mood.alarm = this.alarm; }
    this.placePlayer(dt);
    ch.update(dt);
    if (p.carry) {
      // the painting rides in the thief's raised hands
      const t = this.world.target;
      if (ch.handsWorld) { ch.handsWorld(v3); v3.y += 0.72; } else v3.set(p.x, p.y + 2.45, p.z);
      t.position.lerp(v3, Math.min(1, dt * 20));
      t.rotation.set(0, p.yaw, Math.sin(this.time * 9) * (p.moving ? 0.05 : 0.015));
    }
  }
  /** Move the character to the player's spot (eased into a bench seat when sitting). */
  placePlayer(dt = 0) {
    const p = this.player, r = p.ch.root;
    const x = p.sit ? p.sit.x : p.x, z = p.sit ? p.sit.z : p.z, y = p.sit ? 0.17 : p.y + (p.jumpY || 0), yaw = p.sit ? p.sit.yaw : p.yaw;
    if (!dt) { r.position.set(x, y, z); r.rotation.y = yaw; return; }
    p.rise = Math.max(0, (p.rise || 0) - dt);
    const k = p.sit || p.rise ? Math.min(1, dt * 10) : 1;
    r.position.set(lerp(r.position.x, x, k), p.sit ? lerp(r.position.y, y, k) : y, lerp(r.position.z, z, k));
    r.rotation.y += angleDiff(yaw, r.rotation.y) * (p.sit ? k : 1);
    // swinging a little while hanging from a pipe
    r.rotation.z = p.hang ? Math.sin(this.time * 2.4) * (p.moving ? 0.06 : 0.03) : 0;
  }
  takeJewel(l) {
    l.taken = true;
    this.world.openCase(l);
    this.coins += 50; this.lootTaken++;
    this.audio.play('glass'); this.audio.play('coin');
    this.ui.floatText(v3.set(l.x, 1.6, l.z), `+50 ${l.name}`);
    this.noise(l.x, l.z, 3, 'steps'); // the lid squeaks
  }
  steal() {
    const p = this.player;
    p.carry = true; this.stealing = false; this.stealT = 0;
    p.crouch = false;
    p.ch.carry = true; p.ch.setMode('idle');
    this.alarm = true;
    this.world.masterLight.intensity = 0;
    this.world.glow.visible = false;
    this.audio.play('steal');
    this.audio.music.setAlarm(true);
    setTimeout(() => this.state === 'play' && this.audio.play('alarm'), 350);
    this.ui.onAlarm();
    // the alarm: half of the guards head for the empty easel
    this.guards.forEach((g, i) => { if (g.state !== 'chase' && !g.out && i % 2 === 0) g.investigate(this.world.targetPos.x, this.world.targetPos.z, 'alarm'); });
  }

  // ---- who can see the thief? -----------------------------------------------------------
  isHidden() {
    const p = this.player;
    return p.spot >= 0 && p.posing === this.world.spots[p.spot].pose && !p.moving;
  }
  /** how much a guard's uniform hides the thief from a guard at distance d */
  disguiseRate(p, d) {
    if (p.running) return 0.9;
    if (this.act) return 1;             // a guard opening the cases? suspicious
    if (d < 1.8) return 0.5;            // "Hey… who are you?"
    if (p.hang || p.crouch) return 0.6; // guards don't creep about or swing from pipes
    return 0;
  }
  detect(dt) {
    const p = this.player;
    const hidden = this.hidden = this.isHidden();
    const wrongPose = p.spot >= 0 && p.posing && !hidden;
    const vent = this.inVent();
    const range = SIGHT + (this.alarm ? 1 : 0);
    for (const g of this.guards) {
      if (g.out) { g.seesThief = false; continue; }
      const dx = p.x - g.x, dz = p.z - g.z, d = Math.hypot(dx, dz);
      // crouched behind a sofa or crates the flashlight passes over you (unless he is right there)
      const low = p.crouch && d > 2.2;
      const los = !vent && d < range && this.grid.los(g.x, g.z, p.x, p.z, low);
      const off = Math.abs(angleDiff(Math.atan2(dx, dz), g.yaw));
      let vis = los && off < HALF + 0.04;
      // too close: they feel you (much less so creeping up from behind)
      const feel = off > 1.6 && !p.running ? 0.6 : p.crouch ? 1.1 : 1.4;
      if (d < feel && los) vis = true;
      if (vis && (p.moving || p.stillT < 0.25)) g.sawMoveT = 0.9;
      const statue = hidden && g.sawMoveT <= 0;
      g.seesThief = vis && !statue;
      if (vis && !statue) {
        let rate = DETECT * (1.75 - 1.15 * d / range); // about half a second of walking in plain view at 5 m
        rate *= p.running ? 2.1 : p.moving ? (p.crouch ? 0.75 : 1.3) : (p.crouch ? 0.35 : 0.5);
        if (p.hang) rate *= 1.2;
        if (wrongPose) rate *= 0.55;
        if (p.carry) rate *= 1.3;
        else if (p.disguise) rate *= g.stripped ? 2.2 : this.disguiseRate(p, d); // he knows his own uniform
        g.meter = Math.min(1, g.meter + rate * dt);
        g.seenX = p.x; g.seenZ = p.z; g.lostT = 0;
      } else if (g.state === 'chase') {
        g.lostT += dt;
      } else {
        g.meter = Math.max(0, g.meter - dt * (statue && vis ? 0.5 : DECAY));
      }
      if (g.state === 'chase' && d < 0.95 && !p.hang) return this.bust(g, statue ? 'statue' : p.disguise ? 'disguise' : 'caught');
      if (g.state === 'chase' && d < 1.3 && p.hang) { p.hang = false; } // pulled down off the pipe
      if (g.state !== 'chase' && vis && !statue && d < 0.8 && !(p.disguise && !p.carry && !g.stripped)) g.meter = 1;
      if (g.meter >= 1 && g.state !== 'chase' && g.state !== 'alert') { this.spotted(g); continue; }
      const calm = CALM.has(g.state);
      if (g.meter >= 0.6 && (calm || g.state === 'look' || g.state === 'search')) { g.investigate(g.seenX, g.seenZ, 'seen'); this.audio.play('hmm'); }
      else if (g.meter >= 0.12 && calm && vis && !statue) { g.state = 'look'; this.audio.play('hmm'); if (!this.flags.noticed) { this.flags.noticed = true; this.ui.onNoticed(); } }
    }
    // a guard who spots a knocked-out colleague goes over to shake him awake
    for (const g of this.guards) {
      if (g.out || g.koTarget || !(CALM.has(g.state) || g.state === 'look' || g.state === 'search')) continue;
      for (const o of this.guards) {
        if (o === g || o.state !== 'ko') continue;
        const dx = o.x - g.x, dz = o.z - g.z, d = Math.hypot(dx, dz);
        if (d < 7.5 && Math.abs(angleDiff(Math.atan2(dx, dz), g.yaw)) < HALF + 0.15 && this.grid.los(g.x, g.z, o.x, o.z)) {
          g.investigate(o.x, o.z, 'ko');
          if (g.state === 'check') { g.koTarget = o; g.bubble.kind = 'huh'; g.bubbleT = 1.5; this.audio.play('huh'); }
          break;
        }
      }
    }
    const camSafe = vent || hidden || (p.disguise && !p.carry && !p.running);
    for (const c of this.cams) {
      const vis = c.cool <= 0 && !camSafe && c.sees(p.x, p.z);
      c.seesThief = vis;
      if (vis) { c.meter += dt * (p.moving ? 1.7 : 0.8); if (c.meter >= 1) this.camAlarm(c); }
      else c.meter = Math.max(0, c.meter - dt * 0.4);
    }
  }
  music() {
    const p = this.player;
    let t = p.carry ? 0.45 : 0.12;
    for (const g of this.guards) {
      if (g.state === 'ko') continue;
      const d = Math.hypot(p.x - g.x, p.z - g.z);
      t = Math.max(t, (1 - d / 14) * 0.55, g.meter > 0.02 ? g.meter * 0.8 + 0.1 : 0);
      if (g.state === 'chase') t = 1;
    }
    for (const c of this.cams) t = Math.max(t, c.meter * 0.7);
    this.tension = t;
    this.audio.music.setTension(t);
  }

  // ---- stones ---------------------------------------------------------------------------------
  aimPoint(out) {
    const p = this.player;
    const a = this.cam.yaw + Math.PI; // the way the camera looks
    const sx = Math.sin(a), sz = Math.cos(a);
    const max = 5 + (1.25 - this.cam.pitch) * 4;
    let d = 0.6;
    while (d < max && !this.grid.wallAt(p.x + sx * (d + 0.4), p.z + sz * (d + 0.4)) && !this.grid.opaqueAt(p.x + sx * (d + 0.4), p.z + sz * (d + 0.4))) d += 0.2;
    return out.set(p.x + sx * d, 0, p.z + sz * d);
  }
  throwStone() {
    const p = this.player;
    if (p.stones <= 0) return;
    p.stones--;
    const to = this.aimPoint(new THREE.Vector3());
    const mesh = part(this.stoneGeo, this.stoneMat, { outline: 0.012 });
    this.scene.add(mesh);
    const from = new THREE.Vector3(p.x, p.y + 1.5, p.z);
    const dist = Math.hypot(to.x - from.x, to.z - from.z);
    this.projectiles.push({ mesh, from, to, t: 0, dur: 0.45 + dist * 0.045, h: 1.2 + dist * 0.12 });
    p.yaw = Math.atan2(to.x - p.x, to.z - p.z);
    if (!p.posing) { if (p.ch.act) p.ch.act('throw'); else p.ch.setPose('point'); p.throwT = 0.35; }
    this.audio.play('throw');
    this.flags.thrown = true;
  }
  updateStones(dt) {
    // aim preview
    const show = this.aiming && this.player.stones > 0 && this.state === 'play';
    this.aimRing.visible = this.aimArc.visible = show;
    if (show) {
      const p = this.player, to = this.aimPoint(v2);
      this.aimRing.position.set(to.x, 0.04, to.z);
      this.aimRing.scale.setScalar(1 + Math.sin(this.time * 8) * 0.08);
      const pos = this.aimArc.geometry.attributes.position, n = pos.count;
      const h = 1.2 + Math.hypot(to.x - p.x, to.z - p.z) * 0.12;
      for (let i = 0; i < n; i++) { const k = i / (n - 1); pos.setXYZ(i, lerp(p.x, to.x, k), lerp(p.y + 1.5, 0.05, k) + 4 * h * k * (1 - k), lerp(p.z, to.z, k)); }
      pos.needsUpdate = true;
      this.aimArc.computeLineDistances();
    }
    for (const s of this.projectiles) {
      s.t += dt / s.dur;
      const k = Math.min(1, s.t);
      s.mesh.position.set(lerp(s.from.x, s.to.x, k), lerp(s.from.y, 0.1, k) + 4 * s.h * k * (1 - k), lerp(s.from.z, s.to.z, k));
      s.mesh.rotation.x += dt * 12;
      if (s.t >= 1 && !s.done) {
        s.done = true;
        this.audio.play('clink');
        this.ripple(s.to.x, s.to.z, 0xbfe6ff);
        if (this.state === 'play') this.noise(s.to.x, s.to.z, 9.5, 'noise');
      }
    }
    this.projectiles = this.projectiles.filter(s => !s.done);
  }
  ripple(x, z, color) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.05, z);
    this.scene.add(m);
    this.ripples.push({ m, t: 0 });
  }
  updateRipples(dt) {
    for (const r of this.ripples) { r.t += dt; r.m.scale.setScalar(1 + r.t * 14); r.m.material.opacity = Math.max(0, 0.9 - r.t * 1.2); }
    this.ripples = this.ripples.filter(r => r.t < 0.8 || (this.scene.remove(r.m), r.m.geometry.dispose(), false));
  }

  // ---- endings ---------------------------------------------------------------------------------
  bust(guard, reason) {
    if (this.state !== 'play') return;
    this.state = 'caught';
    this.endT = 0; this.ended = false;
    this.bustReason = reason;
    this.aiming = false; this.stealing = false;
    const p = this.player;
    p.posing = null; p.hang = false; p.jumpY = 0; p.crouch = false;
    this.act = null; this.acting = false;
    p.ch.crouch = false; p.ch.hanging = false;
    p.ch.setPose('handsup'); p.ch.surprised(true);
    p.yaw = Math.atan2(guard.x - p.x, guard.z - p.z);
    guard.state = 'alert'; guard.ch.setPose('point'); guard.ch.surprised(true);
    this.guards.forEach(g => { if (g !== guard && g.state === 'chase') g.state = 'alert'; });
    this.audio.music.stop();
    this.audio.play('busted');
    this.ui.onBusted(reason);
  }
  revive() {
    const p = this.player;
    p.ch.surprised(false); p.ch.setMode('idle');
    if (p.ch.reset) p.ch.reset(); // back up, limping a little
    p.posing = null; p.sit = null; p.stunT = 0; p.hang = false; p.crouch = false; p.jumpT = 0; p.jumpY = 0;
    p.x = p.safe.x; p.z = p.safe.z; p.y = 0;
    this.cancelAct(); this.acting = false;
    if (p.disguise) { p.disguise = false; this.dress(this.outfit); if (p.ch.reset) p.ch.reset(); }
    this.guards.forEach(g => g.reset());
    this.state = 'play';
    this.ended = false; this.endT = 0;
    this.placePlayer();
    this.ui.onPlay();
    this.audio.music.setAlarm(this.alarm);
  }
  win() {
    if (this.state !== 'play') return;
    this.state = 'won';
    this.endT = 0; this.ended = false;
    this.aiming = false;
    this.audio.music.stop();
    this.audio.play('escape');
    this.ui.onWin();
    this.guards.forEach(g => { if (g.out) return; g.state = 'puzzled'; g.puzzleYaw = Math.atan2(this.world.targetPos.x - g.x, this.world.targetPos.z - g.z); g.ch.surprised(true); g.bubble.kind = 'huh'; g.bubbleT = 99; });
  }
  updateEnding(dt) {
    this.endT += dt;
    const p = this.player;
    if (this.state === 'won' && p.ch.celebrate) {
      // made it: put the painting down, turn to the camera and dance
      if (!this.celebrating) {
        this.celebrating = true;
        p.carry = false; p.sit = null;
        p.ch.celebrate();
        const yaw = this.cam.yaw, t = this.world.target;
        t.position.set(p.x + Math.cos(yaw) * 1.15, 0.84, p.z - Math.sin(yaw) * 1.15);
        t.rotation.set(-0.1, yaw - 0.35, 0);
      }
      p.yaw += angleDiff(this.cam.yaw, p.yaw) * Math.min(1, dt * 6);
      p.y += (0 - p.y) * Math.min(1, dt * 10);
      p.ch.update(dt);
      this.placePlayer();
      if (this.endT > 3.2 && !this.ended) { this.ended = true; this.ui.showWin(this.results()); }
    } else if (this.state === 'won') {
      // out of the door with the painting held high
      p.yaw += angleDiff(0, p.yaw) * Math.min(1, dt * 8);
      p.z += RUN * 0.8 * dt;
      p.ch.carry = true; p.ch.setMode('run', RUN);
      p.ch.update(dt);
      p.ch.root.position.set(p.x, 0, p.z); p.ch.root.rotation.y = p.yaw;
      this.world.target.position.set(p.x, 2.45, p.z);
      if (this.endT > 1.6 && !this.ended) { this.ended = true; this.ui.showWin(this.results()); }
    } else {
      p.ch.root.rotation.y = p.yaw;
      if (this.endT > 1.6 && !this.ended) { this.ended = true; this.ui.showBusted(this.bustReason); }
    }
  }
  results() {
    const L = this.level;
    const allLoot = this.lootTaken === this.world.loot.length;
    const ghost = !this.everChased;
    const stars = 1 + (allLoot ? 1 : 0) + (ghost ? 1 : 0);
    return { stars, allLoot, ghost, time: this.playTime, coins: this.coins, reward: L.reward, loot: this.lootTaken, lootTotal: this.world.loot.length };
  }

  // ---- camera ------------------------------------------------------------------------------------
  snapCamera() { this.camTargets(this.cam.pos, this.cam.tgt); this.applyCamera(); }
  camTargets(pos, look) {
    const p = this.player, c = this.cam;
    if (this.state === 'menu') {
      const a = this.time * 0.12 + 0.6;
      look.set(p.x, 1.4, p.z);
      pos.set(p.x + Math.sin(a) * 4.6, 2.5, p.z + Math.cos(a) * 4.6);
      // keep the orbit inside the room
      const d = this.clipCam(look, pos);
      pos.lerpVectors(look, pos, d);
      return;
    }
    const head = v2.set(p.x, p.y + (p.jumpY || 0) * 0.5 + (p.crouch ? 0.95 : 1.35), p.z);
    let dist = c.dist, pitch = c.pitch;
    if (this.state === 'caught') { dist = 5.2; pitch = 0.8; }
    if (this.state === 'won') { dist = 5.6; pitch = 0.6; }
    if (this.state === 'intro') {
      // fly from the masterpiece back to the thief
      const k = Math.min(1, this.introT / 2.6), e = k * k * (3 - 2 * k);
      const tp = this.world.targetPos;
      look.set(lerp(tp.x, head.x, e), lerp(1.6, head.y, e), lerp(tp.z - 0.9, head.z, e));
      dist = lerp(5, c.dist, e); pitch = lerp(0.35, c.pitch, e);
    } else look.copy(head);
    // walls between the camera and the thief are cut away in applyCamera(), so the camera keeps
    // the angle and distance the player chose even with a wall right behind them
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    pos.set(look.x + Math.sin(c.yaw) * cp * dist, look.y + sp * dist, look.z + Math.cos(c.yaw) * cp * dist);
  }
  /** distance from the look point towards the camera to the first wall, or Infinity */
  wallBetween(look, pos) {
    const L = look.distanceTo(pos);
    for (let d = 0.2; d < L; d += 0.1) {
      const k = d / L;
      // any wall in between counts, even one the line passes over: its face would still hide the floor ahead
      if (this.grid.wallAt(lerp(look.x, pos.x, k), lerp(look.z, pos.z, k))) return d;
    }
    return Infinity;
  }
  /** fraction of the way from look to pos before a wall gets in the way */
  clipCam(look, pos) {
    const L = look.distanceTo(pos);
    for (let d = 0.4; d < L; d += 0.2) {
      const k = d / L;
      const x = lerp(look.x, pos.x, k), y = lerp(look.y, pos.y, k), z = lerp(look.z, pos.z, k);
      if (y < WALL_H + 0.3 && this.grid.wallAt(x, z)) return Math.max(0.8, d - 0.35) / L;
    }
    return 1;
  }
  updateCamera(dt) {
    const pos = new THREE.Vector3(), look = new THREE.Vector3();
    this.camTargets(pos, look);
    const k = 1 - Math.exp(-dt * (this.state === 'menu' ? 3 : 12));
    this.cam.pos.lerp(pos, k);
    this.cam.tgt.lerp(look, k);
    this.applyCamera();
  }
  applyCamera() {
    this.camera.position.copy(this.cam.pos);
    this.camera.lookAt(this.cam.tgt);
    // cut away walls between the camera and the thief: a vertical clipping plane just in front of
    // the first wall behind the thief removes everything on the camera's side of it
    this.clipPlane.normal.set(0, 1, 0); this.clipPlane.constant = 1e6; // keeps everything
    if (this.grid && this.state !== 'menu') {
      const t = this.cam.tgt, c = this.cam.pos;
      const hit = this.wallBetween(t, c);
      if (hit < Infinity) {
        const L = t.distanceTo(c), hx = c.x - t.x, hz = c.z - t.z, hl = Math.hypot(hx, hz);
        if (hl > 0.01) {
          const nx = hx / hl, nz = hz / hl;
          // horizontal distance from the thief to the cut (paintings and lamps stick out of the wall)
          const keep = Math.max(0.05, (hit - 0.35) / L * hl);
          this.clipPlane.normal.set(-nx, 0, -nz);
          this.clipPlane.constant = nx * t.x + nz * t.z + keep;
        }
      }
    }
  }
  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 72 : 60;
    this.camera.updateProjectionMatrix();
  }
  render() { if (this.scene) this.renderer.render(this.scene, this.camera); }
}
