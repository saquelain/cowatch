/*
 * The fight, as pure logic (no three.js, no DOM): the game draws it, the balance tool runs it headless.
 *
 * Side view: x runs along the bed, y is the height of the feet above the mattress.
 * One button per fighter: press() / release().
 *   tap            hop towards the opponent (tap again just as you land for a super bounce)
 *   hold           wind up (you shuffle back a little), let go to smack
 *   let go in the flash at full charge = PERFECT; smack someone who is winding up = COUNTER
 * Hop over a swing = DODGE. A tap made a moment too early (before landing, or while stunned) is remembered.
 * Snacks float down between the fighters: whoever touches one gets it (see SNACKS).
 * A round ends when someone runs out of energy and falls asleep, or falls off the bed.
 */
export const STEP = 1 / 120;
export const TAP = 0.15;            // shorter presses are hops
export const PERFECT = 0.26;        // seconds the full-charge flash lasts
const OVERHOLD = 1.5;               // seconds after full charge until the arms give up
const SWING = 0.36, HIT_FROM = 0.07, HIT_TO = 0.2;
const SUDDEN = 32;                  // seconds until sudden death
const EARLY = 0.17;                 // how long an early tap is remembered
/** What floats down. w: how often. */
export const SNACKS = {
  cookie: { w: 3, name: 'Cookie!', what: 'More energy' }, coffee: { w: 3, name: 'Espresso!', what: 'Wind up super fast' },
  brick: { w: 3, name: 'Brick in the pillow!', what: 'The next hit is huge' }, clock: { w: 2, name: 'RIIING!', what: 'Startles the other one' }, soda: { w: 2, name: 'Fizzy soda!', what: 'Half a super move' },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const BASE = {
  power: 1, energy: 100, wind: 0.78, hop: 4.3, hopX: 2.5, weight: 1, reach: 1.12, kb: 1, regen: 0,
};

/** ai: { react, aggro, aim, dodge } all 0..1 except react (seconds) */
export class Fighter {
  constructor(side, stats, opts = {}) {
    this.side = side;                        // -1 left, 1 right
    this.s = { ...BASE, ...stats };
    this.quirk = opts.quirk || null;
    this.superKind = opts.superKind || 'mega';
    this.ai = opts.ai ? new Brain(this, opts.ai) : null;
    this.name = opts.name || '';
    this.superM = 0;
    this.stats = { perfect: 0, counter: 0, hits: 0, dmg: 0, stomp: 0, supers: 0, clash: 0, dodge: 0, snacks: 0, best: 0, off: 0 };
    this.wind0 = this.s.wind; this.reset(0);
  }
  reset(W) {
    this.x = this.side * W * 0.52; this.y = 0; this.vx = 0; this.vy = 0;
    this.face = -this.side;
    this.energy = this.s.energy;
    this.state = 'idle'; this.t = 0;         // idle | wind | swing | hurt | ko | off
    this.down = false; this.held = 0; this.pressT = -9; this.landT = -9;
    this.charge = 0; this.sw = null; this.combo = 0; this.stun = 0;
    this.grounded = true; this.blinkCd = 0; this.dbl = false; this.teeterT = 0; this.tapT = -9;
    this.run = 0; this.brick = false; this.coffee = 0; this.s.wind = this.wind0;   // run: hits in a row
    if (this.ai) { this.ai.plan = null; this.ai.wait = 0.2 + this.ai.p.react; }
  }
  get alive() { return this.state !== 'ko' && this.state !== 'off'; }
  get frac() { return clamp(this.energy / this.s.energy, 0, 1); }
  get superReady() { return this.superM >= 1; }
}

export class Match {
  /** arena: { W, g, tilt, waves, bumps, cat, snacks } */
  constructor(a, b, arena = {}, rnd = Math.random) {
    this.f = [a, b];
    this.arena = { W: 2.75, g: 12, ...arena };
    this.rnd = rnd;
    this.events = [];
    this.wins = [0, 0];
    this.round = 0;
    this.time = 0; this.acc = 0; this.live = false;
    this.tilt = 0; this.tiltV = 0; this.wave = 0; this.bumpT = 5; this.catT = 6; this.cat = null; this.item = null;
    this.startRound();
  }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  startRound() {
    this.round++;
    this.f.forEach(f => f.reset(this.arena.W));
    this.time = 0; this.live = false; this.over = null; this.sudden = false;
    this.tilt = this.tiltV = 0; this.bumpT = 4.5 + this.rnd() * 2; this.catT = 5 + this.rnd() * 3; this.cat = null; this.item = null; this.itemT = 4 + this.rnd() * 3.5;
  }
  other(f) { return f === this.f[0] ? this.f[1] : this.f[0]; }

  // ---- the one button ----
  press(i) { const f = this.f[i]; if (!f.down) { f.down = true; f.pressT = this.time; f.held = 0; } }
  release(i) {
    const f = this.f[i];
    if (!f.down) return;
    f.down = false;
    if (!this.live || !f.alive) { f.charge = 0; if (f.state === 'wind') f.state = 'idle'; return; }
    if (f.state === 'wind') { if (f.held < TAP) { f.state = 'idle'; f.charge = 0; this.hop(f); } else this.swing(f); }
    else if (f.held < TAP && f.state === 'idle' && (f.grounded || (f.quirk === 'doublehop' && !f.dbl))) this.hop(f);
    else if (this.time - f.pressT < TAP + 0.03) f.tapT = this.time;      // too early: do it as soon as possible
    f.held = 0;
  }

  hop(f) {
    f.tapT = -9;
    if (!f.grounded) {
      if (f.quirk === 'doublehop' && !f.dbl) { f.dbl = true; f.vy = f.s.hop * 0.9; f.vx = f.face * f.s.hopX; this.emit('hop', { f, power: 1, air: true }); }
      return;
    }
    // tapping within a moment of landing uses the mattress: higher each time, up to three
    const bounce = this.time - f.landT < 0.16;
    f.combo = bounce ? Math.min(3, f.combo + 1) : 0;
    f.vy = f.s.hop * (1 + 0.16 * f.combo);
    f.vx = f.face * f.s.hopX;
    f.grounded = false; f.dbl = false;
    this.emit('hop', { f, power: 1 + f.combo * 0.4, combo: f.combo });
  }

  swing(f, forced = false) {
    const c = clamp(f.charge, 0.12, 1);
    const over = f.held - f.s.wind;                      // seconds since full
    const perfect = !forced && f.charge >= 1 && over <= PERFECT;
    const sup = f.superReady && c >= 0.85 && !forced ? f.superKind : null;
    f.state = 'swing'; f.t = 0;
    f.sw = { c: forced ? 0.25 : c, perfect, sup, hit: false, hits: 0, air: f.y > 0.35, dur: SWING, whiff: false };
    if (sup) {
      f.superM = 0; f.stats.supers++;
      if (sup === 'tornado') f.sw.dur = 1.0;
      if (sup === 'meteor') { f.sw.dur = 1.15; f.vy = 7.2; f.vx = 0; f.grounded = false; f.sw.phase = 'up'; }
      if (sup === 'bomb') f.sw.dur = 0.6;
      this.emit('super', { f, kind: sup });
    } else if (f.grounded) {
      f.vx = f.face * (1.4 + 2.3 * c);
    } else f.vx += f.face * 0.8 * c;
    f.charge = 0;
    this.emit('swing', { f, c, perfect, sup });
  }

  // ---- hitting ----
  canReach(f, o, reach) {
    const dx = (o.x - f.x) * f.face, dy = o.y - f.y;
    return dx > -0.25 && dx < reach && dy < 0.62 && dy > -1.5;
  }
  tryHit(f, o) {
    const sw = f.sw, t = f.t;
    let from = HIT_FROM, to = HIT_TO, reach = f.s.reach + 0.22 * sw.c, mult = 1, kb = 1, stun = 0;
    if (sw.sup === 'mega') { reach += 0.85; mult = 1.75; kb = 1.45; to = 0.26; }
    if (sw.sup === 'tornado') {
      // spins forward and may hit four times
      f.vx = f.face * 2.1;
      const n = Math.floor(t / 0.24);
      if (n > sw.hits || (n === 0 && sw.hits === 0 && t > 0.08)) {
        if (Math.abs(o.x - f.x) < f.s.reach + 0.15 && Math.abs(o.y - f.y) < 1.4) {
          sw.hits = n + 1; sw.hit = true;
          this.land(f, o, { mult: 0.52, kb: n >= 3 ? 1.5 : 0.35, c: 1, perfect: false, sup: true });
        }
      }
      return;
    }
    if (sw.sup === 'meteor') {
      if (sw.phase === 'up' && f.vy < 0.5) { sw.phase = 'down'; f.x += clamp(o.x - f.x, -2.4, 2.4); f.vy = -11; this.emit('meteor', { f }); }
      if (sw.phase === 'down' && f.grounded && !sw.hit) {
        sw.hit = true; this.emit('slam', { f, x: f.x });
        if (Math.abs(o.x - f.x) < 1.6 && o.y < 1.3) this.land(f, o, { mult: 1.9, kb: 1.3, c: 1, perfect: false, sup: true, away: true });
      }
      return;
    }
    if (sw.sup === 'bomb') {
      if (!sw.hit && t > 0.12) {
        sw.hit = true; this.emit('bomb', { f, x: f.x + f.face * 0.7 });
        if (Math.abs(o.x - (f.x + f.face * 0.7)) < 2.1) this.land(f, o, { mult: 1.45, kb: 0.9, c: 1, perfect: false, sup: true, stun: 0.9 });
      }
      return;
    }
    if (sw.hit || t < from || t > to) return;
    if (o.alive && o.y - f.y >= 0.62 && !o.grounded && Math.abs(o.x - f.x) < reach + 0.1) sw.over = true;   // sailed over it
    if (!this.canReach(f, o, reach)) return;
    // both swinging at each other: the pillows clash
    if (!sw.sup && o.state === 'swing' && !o.sw.sup && !o.sw.hit && o.t < HIT_TO && o.face === -f.face && Math.abs(o.t - f.t) < 0.13) {
      sw.hit = o.sw.hit = true;
      f.vx = -f.face * 1.7; o.vx = -o.face * 1.7;
      f.vy = o.vy = 1.8; f.grounded = o.grounded = false;
      f.stats.clash++; o.stats.clash++;
      this.emit('clash', { x: (f.x + o.x) / 2, y: (f.y + o.y) / 2 + 0.8 });
      return;
    }
    if (o.quirk === 'blink' && o.blinkCd <= 0 && o.alive && this.rnd() < 0.35) {
      // the ninja is not there any more
      o.blinkCd = 8; sw.hit = true; sw.whiff = true;
      const from0 = o.x; o.x = clamp(f.x - f.face * 1.3, -this.arena.W + 0.4, this.arena.W - 0.4);
      o.vx = 0; o.state = 'idle'; o.charge = 0; o.held = 0;
      this.emit('blink', { f: o, from: from0, to: o.x });
      return;
    }
    sw.hit = true;
    this.land(f, o, { mult, kb, c: sw.c, perfect: sw.perfect, sup: !!sw.sup, air: sw.air, stun });
  }

  land(f, o, { mult = 1, kb = 1, c = 1, perfect = false, sup = false, air = false, stun = 0, away = false }) {
    if (!o.alive) return;
    const counter = o.state === 'wind' && o.held > TAP;
    const rage = f.quirk === 'rage' && f.frac < 0.4 ? 1.35 : 1;
    const sd = this.sudden ? 1.6 : 1;
    let dmg = 10 * f.s.power * (0.3 + 0.95 * c) * mult * rage * sd;
    if (perfect) dmg *= 1.35;
    if (counter) dmg *= 1.35;
    if (air) dmg *= 1.2;
    const brick = f.brick; if (brick) { dmg *= 1.6; kb *= 1.35; f.brick = false; }
    o.energy -= dmg;
    const dir = away ? Math.sign(o.x - f.x) || f.face : f.face;
    const push = (0.4 + 0.72 * c) * kb * f.s.kb * (perfect ? 1.2 : 1) * (this.sudden ? 1.5 : 1) * (1 + (1 - o.frac) * 0.8) / o.s.weight;
    o.vx = dir * push; o.vy = (1.3 + 1.7 * c) * Math.min(1.5, kb) / Math.sqrt(o.s.weight); o.grounded = false;
    o.state = 'hurt'; o.t = 0; o.stun = 0.26 + 0.24 * c + stun; o.charge = 0; o.held = 0; o.down = o.ai ? false : o.down; o.sw = null;
    f.stats.hits++; f.stats.dmg += dmg; f.run++; f.stats.best = Math.max(f.stats.best, f.run); o.run = 0;
    if (perfect) f.stats.perfect++;
    if (counter) f.stats.counter++;
    if (!sup) f.superM = Math.min(1, f.superM + dmg / (0.62 * o.s.energy));
    o.superM = Math.min(1, o.superM + dmg / (1.5 * o.s.energy));
    if (f.quirk === 'vampire') f.energy = Math.min(f.s.energy, f.energy + dmg * 0.4);
    const ko = o.energy <= 0;
    if (ko) {
      o.energy = 0; o.state = 'ko'; o.t = 0;
      o.vx *= 1.25; o.vy = Math.max(o.vy, 3.4) * 1.1;
    }
    this.emit('hit', { f, o, dmg, c, perfect, counter, air, sup, ko, dir, brick, run: f.run, x: o.x - dir * 0.2, y: o.y + 0.95 });
    if (ko) this.finish(f, 'sleep');
  }

  finish(winner, how) {
    if (this.over) return;
    const i = this.f.indexOf(winner);
    this.wins[i]++;
    this.over = { winner: i, how };
    this.live = false;
    this.emit('round', { winner: i, how });
  }

  // ---- time ----
  /** Advance by dt seconds (already scaled for slow motion). */
  update(dt) {
    this.acc += Math.min(dt, 0.1);
    while (this.acc >= STEP) { this.acc -= STEP; this.step(STEP); }
  }
  step(dt) {
    this.time += dt;
    const { W } = this.arena;
    if (this.live) {
      if (!this.sudden && this.time > SUDDEN) { this.sudden = true; this.emit('sudden'); }
      this.arenaStep(dt);
      for (const f of this.f) if (f.ai && f.alive) f.ai.step(dt, this);
    }
    const [a, b] = this.f;
    for (const f of this.f) this.fighterStep(f, this.other(f), dt);
    // keep them apart unless one is above the other
    if (a.alive && b.alive && Math.abs(a.y - b.y) < 1.05) {
      const min = 0.62, d = b.x - a.x, s = Math.sign(d) || 1;
      if (Math.abs(d) < min) {
        const push = (min - Math.abs(d)), ma = b.s.weight / (a.s.weight + b.s.weight);
        a.x -= s * push * ma; b.x += s * push * (1 - ma);
      }
    }
  }
  /** Height of the mattress under x (waves and tilt), feet rest on it. */
  ground(x) {
    let h = 0;
    if (this.arena.tilt) h += Math.sin(this.tilt) * x;
    if (this.arena.waves) h += this.arena.waves * Math.sin(this.wave * 2.1 + x * 1.5);
    return h;
  }
  arenaStep(dt) {
    const A = this.arena;
    this.wave += dt;
    if (A.tilt) {
      // the raft leans towards whoever is heavier / further out
      let m = 0;
      for (const f of this.f) if (f.grounded && f.alive) m += f.x * f.s.weight;
      this.tiltV += (-m * 0.16 * A.tilt - this.tilt * 4.2 - this.tiltV * 1.8) * dt;
      this.tilt = clamp(this.tilt + this.tiltV * dt, -0.17, 0.17);
    }
    if (A.bumps) {
      this.bumpT -= dt;
      if (this.bumpT < 0.9 && !this.bumpWarn) { this.bumpWarn = true; this.emit('bumpwarn'); }
      if (this.bumpT <= 0) {
        this.bumpT = 5 + this.rnd() * 4; this.bumpWarn = false;
        for (const f of this.f) if (f.grounded && f.alive) { f.vy = 4.6; f.vx += (this.rnd() - 0.5) * 2; f.grounded = false; }
        this.emit('bump');
      }
    }
    if (A.snacks) this.snackStep(dt);
    if (A.cat) {
      if (!this.cat) {
        this.catT -= dt;
        if (this.catT <= 0) { const d = this.rnd() < 0.5 ? 1 : -1; this.cat = { x: -d * (W0(A) + 0.9), d, hit: [false, false] }; this.emit('cat', { d }); }
      } else {
        const c = this.cat; c.x += c.d * 3.1 * dt;
        this.f.forEach((f, i) => {
          if (!c.hit[i] && f.alive && Math.abs(f.x - c.x) < 0.3 && f.y < 0.32) {
            c.hit[i] = true; f.vy = 2.6; f.vx += c.d * 1.6; f.grounded = false; f.energy = Math.max(1, f.energy - 3);
            if (f.state !== 'swing') { f.state = 'hurt'; f.t = 0; f.stun = 0.3; f.charge = 0; f.held = 0; if (f.ai) f.down = false; }
            this.emit('trip', { f });
          }
        });
        if (Math.abs(c.x) > W0(A) + 1.2) { this.cat = null; this.catT = 6 + this.rnd() * 5; }
      }
    }
  }
  /** Snacks float down on little parachutes, always somewhere between the two. */
  snackStep(dt) {
    const it = this.item, [a, b] = this.f;
    if (!it) {
      this.itemT -= dt; if (this.itemT > 0) return;
      let n = 0; for (const k in SNACKS) n += SNACKS[k].w; n *= this.rnd(); let kind = 'cookie'; for (const k in SNACKS) { n -= SNACKS[k].w; if (n <= 0) { kind = k; break; } }
      const mid = (a.x + b.x) / 2, x = clamp(mid + (this.rnd() - 0.5) * Math.max(0.7, Math.abs(a.x - b.x) * 0.55), -this.arena.W + 0.6, this.arena.W - 0.6);
      this.item = { kind, x, y: 3.6, t: 0, down: false }; this.emit('snack', { kind }); return;
    }
    it.t += dt; const g = this.ground(it.x);
    if (!it.down) { it.y -= 1.35 * dt; if (it.y <= g + 0.02) { it.y = g; it.down = true; it.t = 0; this.emit('snackland', { x: it.x }); } } else { it.y = g; if (it.t > 5) { this.item = null; this.itemT = 5 + this.rnd() * 4; this.emit('snackgone', { x: it.x }); return; } }
    const near = this.f.filter(f => f.alive && f.state !== 'hurt' && Math.abs(f.x - it.x) < 0.42 && it.y - f.y < 1.35 && f.y - it.y < 0.5).sort((p, q) => Math.abs(p.x - it.x) - Math.abs(q.x - it.x))[0];
    if (!near) return;
    const f = near, o = this.other(f); this.item = null; this.itemT = 6 + this.rnd() * 5; f.stats.snacks++;
    if (it.kind === 'cookie') f.energy = Math.min(f.s.energy, f.energy + f.s.energy * 0.22);
    if (it.kind === 'coffee') { f.coffee = 7; f.s.wind = f.wind0 * 0.55; }
    if (it.kind === 'brick') f.brick = true;
    if (it.kind === 'soda') f.superM = Math.min(1, f.superM + 0.5);
    if (it.kind === 'clock' && o.alive) { o.state = 'hurt'; o.t = 0; o.stun = 0.85; o.charge = 0; o.held = 0; o.sw = null; if (o.ai) o.down = false; if (o.grounded) { o.vy = 3; o.vx = 0; o.grounded = false; } }
    this.emit('grab', { f, o, kind: it.kind, x: it.x, y: it.y });
  }
  fighterStep(f, o, dt) {
    const { W, g } = this.arena;
    f.t += dt;
    if (f.blinkCd > 0) f.blinkCd -= dt;
    if (this.live && f.alive) {
      if (f.s.regen && f.state === 'idle') f.energy = Math.min(f.s.energy, f.energy + f.s.regen * dt);
      if (f.coffee > 0 && (f.coffee -= dt) <= 0) f.s.wind = f.wind0;
      if (f.state === 'idle' && f.grounded && !f.down && this.time - f.tapT < EARLY) this.hop(f);
      if (f.state === 'idle' && f.down) { f.held += dt; if (f.held > 0.04) { f.state = 'wind'; f.t = 0; f.charge = 0; } }
      if (f.state === 'wind') {
        f.held += dt;
        f.charge = clamp((f.held - TAP * 0.6) / (f.s.wind - TAP * 0.6), 0, 1);
        if (f.held >= f.s.wind && f.held - dt < f.s.wind) this.emit('full', { f });
        // shuffle back a little, never off the edge
        if (f.grounded && f.held > TAP && Math.abs(f.x - f.face * 0.5) < W - 0.45) f.vx += (-f.face * 0.55 - f.vx) * Math.min(1, 9 * dt);
        if (f.held > f.s.wind + OVERHOLD) { f.down = false; this.emit('tired', { f }); this.swing(f, true); f.held = 0; }
      }
      if (f.state === 'swing') {
        this.tryHit(f, o);
        if (f.state === 'swing' && f.t > f.sw.dur) {
          const miss = !f.sw.hit;
          if (miss) this.emit('miss', { f });
          if (miss && f.sw.over && o.alive && o.state !== 'hurt') { o.stats.dodge++; o.superM = Math.min(1, o.superM + 0.13); this.emit('dodge', { f: o }); }
          f.state = 'idle'; f.t = 0;
          if (miss || f.sw.whiff) { f.state = 'hurt'; f.stun = 0.16 + 0.16 * f.sw.c; f.whiffed = true; }
          f.sw = null;
        }
      }
      if (f.state === 'hurt' && f.t > f.stun && (f.grounded || f.t > f.stun + 0.35)) { f.state = 'idle'; f.t = 0; f.whiffed = false; if (f.down) f.held = 0; }
      if ((f.state === 'idle' || f.state === 'wind') && f.grounded) { const d = o.x - f.x; if (Math.abs(d) > 0.1) f.face = Math.sign(d); }
    }
    // motion
    const gy = this.ground(f.x);
    if (f.grounded) {
      const fr = f.state === 'hurt' || f.state === 'ko' ? 3.2 : f.state === 'swing' ? 4.5 : 9;
      f.vx -= f.vx * Math.min(1, fr * dt);
      if (this.arena.tilt) f.vx -= Math.sin(this.tilt) * 9 * dt;
      if (this.arena.waves) f.vx += Math.cos(this.wave * 2.1 + f.x * 1.5) * this.arena.waves * -7 * dt;
      f.x += f.vx * dt; f.y = this.ground(f.x);
      if (f.teeterT > 0) f.teeterT -= dt;
      if (f.alive && Math.abs(f.x) > W - 0.05 && Math.sign(f.vx) === Math.sign(f.x) && Math.abs(f.vx) < 1.9) {
        // toes over the edge: wobble instead of falling
        f.x = Math.sign(f.x) * (W - 0.05); f.vx = 0;
        if (f.teeterT <= 0) this.emit('teeter', { f });
        f.teeterT = 0.7;
      }
      if (Math.abs(f.x) > W + 0.08) {
        // over the edge
        f.grounded = false; f.vy = Math.min(f.vy, 0);
        if (f.state !== 'ko') { f.vx = Math.sign(f.x) * Math.max(1.2, Math.abs(f.vx)); }
      }
    } else {
      f.vy -= g * dt * (f.state === 'swing' && f.sw && f.sw.sup === 'meteor' && f.sw.phase === 'up' ? 1.1 : 1);
      f.x += f.vx * dt; f.y += f.vy * dt;
      f.vx -= f.vx * 0.25 * dt;
      if (f.y <= gy && f.vy <= 0 && Math.abs(f.x) <= W + 0.08 && f.y > gy - 0.35) {
        const v = -f.vy; f.y = gy; f.landT = this.time;
        if (f.state === 'ko' && v > 2) { f.vy = v * 0.42; this.emit('land', { f, v, ko: true }); }
        else { f.vy = 0; f.grounded = true; if (v > 1.2) this.emit('land', { f, v }); }
        if (f.alive && v > 0.6) f.vx *= 0.5;
      }
      // stomp on someone's head
      if (this.live && f.alive && o.alive && f.vy < -1 && Math.abs(f.x - o.x) < 0.42 && f.y - o.y > 0.95 && f.y - o.y < 1.45 && f.state !== 'hurt' && !(f.sw && f.sw.sup)) {
        f.vy = f.s.hop * 0.85; f.vx = f.face * 1.6;
        const dmg = 6 * f.s.power; o.energy = Math.max(1, o.energy - dmg); f.stats.stomp++;
        o.state = 'hurt'; o.t = 0; o.stun = 0.4; o.charge = 0; o.held = 0; if (o.ai) o.down = false; o.sw = null;
        f.superM = Math.min(1, f.superM + 0.12);
        this.emit('stomp', { f, o, dmg });
      }
      if (f.y < -0.45 && f.state !== 'off' && Math.abs(f.x) > W - 0.05) {
        const was = f.state; f.state = 'off'; f.t = 0; f.down = false;
        this.emit('off', { f, side: Math.sign(f.x) });
        if (was !== 'ko' && this.live) { o.stats.off++; this.finish(o, 'off'); }
      }
    }
  }
}
const W0 = A => A.W;

/** The computer player: presses the same single button. */
export class Brain {
  constructor(f, p) { this.f = f; this.p = { react: 0.3, aggro: 0.5, aim: 0.5, dodge: 0.3, ...p }; this.wait = 0.4; this.plan = null; this.seen = 0; }
  step(dt, m) {
    const f = this.f, o = m.other(f), p = this.p, r = m.rnd;
    this.wait -= dt;
    const d = Math.abs(o.x - f.x), i = m.f.indexOf(f);
    if (f.state === 'hurt' || f.state === 'swing') { this.plan = null; this.wait = Math.max(this.wait, p.react * (0.5 + r() * 0.5)); return; }
    if (this.plan === 'tap') { if (f.held > 0.05 || m.time - f.pressT > 0.07) { m.release(i); this.plan = null; this.wait = p.react * (0.5 + r()); } return; }
    if (this.plan === 'hold') {
      const ready = f.held >= this.target;
      const range = f.s.reach + 0.25 + (f.grounded ? 0.12 + 0.34 * f.charge : 0) + (f.superReady && f.superKind !== 'tornado' ? 0.6 : 0);
      const closing = (o.vx - f.vx) * Math.sign(o.x - f.x) < -0.8;
      const inRange = d < range + (closing ? 0.35 : 0) && o.y - f.y < 0.45 && o.state !== 'off';
      if (ready && (inRange || f.held > f.s.wind + 0.55 + p.aim * 0.5)) { m.release(i); this.plan = null; this.wait = p.react * (0.6 + r()); }
      else if (!ready && inRange && f.held > 0.3 && o.state === 'wind' && r() < p.dodge * dt * 3) { m.release(i); this.plan = null; this.wait = p.react; }
      return;
    }
    if (this.wait > 0 || !f.grounded || f.state !== 'idle') {
      // keen fighters bounce on
      if (!f.grounded && f.y > 0.35 && f.vy < 0.6 && d < f.s.reach + 0.7 && this.wait <= 0 && r() < p.aggro * 0.02) this.hold(m, i, 0.3);
      return;
    }
    const range = f.s.reach + 0.55;
    const edge = Math.abs(f.x) > m.arena.W - 0.75 && Math.sign(f.x) === -f.face;
    if (m.cat && Math.abs(m.cat.x - f.x) < 1.3 && Math.sign(f.x - m.cat.x) === m.cat.d && r() < 0.3 + p.dodge) return this.tap(m, i);
    const it = m.item; if (it && it.y < 1.5 && (it.x - f.x) * f.face > 0.3 && Math.abs(it.x - f.x) < 1.7 && r() < 0.35 + p.aggro * 0.4) return this.tap(m, i);   // yum
    // a loaded opponent in range: hop it, or beat them to it
    if (o.state === 'wind' && o.charge > 0.35 && d < range + 0.3) {
      if (r() < p.dodge) return this.tap(m, i);
      return this.hold(m, i, 0.2 + r() * 0.15);
    }
    if (d > range + 0.55) { if (r() < 0.35 + p.aggro * 0.6) return this.tap(m, i); return this.hold(m, i, this.pick(r)); }
    if (edge && r() < 0.5) return this.tap(m, i);
    if (r() < 0.12) return this.tap(m, i);
    this.hold(m, i, this.pick(r));
  }
  pick(r) {
    const w = this.f.s.wind, p = this.p;
    if (r() < p.aim) return w + 0.02 + r() * (PERFECT + 0.12 * (1 - p.aim));   // go for the flash
    return w * (0.35 + r() * 0.6);
  }
  tap(m, i) { m.press(i); this.plan = 'tap'; }
  hold(m, i, t) { m.press(i); this.plan = 'hold'; this.target = Math.max(t, TAP + 0.03); }
}
