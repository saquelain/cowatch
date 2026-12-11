'use strict';
/* One launch: aiming, power meter, flight physics and pickups. Talks to the rest of the game through `hooks`. */
const Run = (() => {
  const G = 20;            // gravity, m/s²
  const RADIUS = 0.6;      // ball radius, m
  const CANNON_LEN = 3;
  const PIVOT = { x: 0, y: 1.3 };
  const ANGLE_MIN = 12, ANGLE_MAX = 72;

  const hooks = {};
  const R = {
    state: 'aim', // aim | power | flight | done
    t: 0, angle: 40, power: 0, perfect: false, superLaunch: false,
    ball: { x: 0, y: 0, vx: 0, vy: 0, rot: 0 },
    holding: false, boosting: false, gliding: false, onGround: false,
    fuel: 0, fuelMax: 0, e: 0.5, drag: 0.0035, magnet: 1.2, lucky: 1, wings: 1,
    stillT: 0, progressX: 0, progressT: 0, flightT: 0,
    maxX: 0, maxY: 0, seeds: 0, bounces: 0, tramps: 0, rings: 0, birds: 0, balloons: 0, airT: 0,
    biome: 0, trampCool: 0, landedOnce: false,
  };

  function emit(name, ...args) { if (hooks[name]) hooks[name](...args); }

  function reset() {
    R.state = 'aim';
    R.t = 0;
    R.angle = 40;
    R.power = 0;
    R.perfect = false;
    R.holding = R.boosting = R.gliding = R.onGround = false;
    const m = muzzle();
    Object.assign(R.ball, { x: m.x, y: m.y, vx: 0, vy: 0, rot: 0 });
    World.newRun();
    World.ensure(220, -50);
  }

  function muzzle() {
    const a = R.angle * Math.PI / 180;
    return { x: PIVOT.x + Math.cos(a) * CANNON_LEN, y: PIVOT.y + Math.sin(a) * CANNON_LEN };
  }

  /** Player tapped: aim → power → fire. */
  function tapAction() {
    if (R.state === 'aim') {
      R.state = 'power';
      R.t = 0;
      emit('aimLocked');
    } else if (R.state === 'power') {
      fire();
    }
  }

  function fire(stats) {
    const s = stats || hooks.stats();
    R.perfect = R.power >= 0.92;
    const speed = s.power * (0.55 + 0.45 * R.power) * (R.perfect ? 1.1 : 1) * (R.superLaunch ? 1.5 : 1);
    const a = R.angle * Math.PI / 180;
    const m = muzzle();
    Object.assign(R.ball, { x: m.x, y: m.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, rot: 0 });
    R.e = s.bounce;
    R.drag = s.aero;
    R.magnet = s.magnet;
    R.lucky = s.lucky;
    R.wings = s.wings;
    R.fuel = R.fuelMax = s.fuel;
    R.stillT = R.progressT = R.flightT = R.airT = 0;
    R.progressX = m.x;
    R.maxX = 0; R.maxY = 0;
    R.seeds = R.bounces = R.tramps = R.rings = R.birds = R.balloons = 0;
    R.biome = 0;
    R.trampCool = 0;
    R.state = 'flight';
    emit('launch', speed, R.perfect);
  }

  function update(dt) {
    R.t += dt;
    if (R.state === 'aim') {
      // the barrel sweeps up and down
      const p = (Math.sin(R.t * 2.1 - Math.PI / 2) + 1) / 2;
      R.angle = ANGLE_MIN + (ANGLE_MAX - ANGLE_MIN) * p;
      const m = muzzle();
      R.ball.x = m.x; R.ball.y = m.y;
    } else if (R.state === 'power') {
      R.power = (Math.sin(R.t * 3.4 - Math.PI / 2) + 1) / 2;
    } else if (R.state === 'flight') {
      const b = R.ball;
      const speed = Math.hypot(b.vx, b.vy);
      const steps = Math.min(10, Math.max(1, Math.ceil((speed * dt) / 0.25)));
      const h = dt / steps;
      for (let i = 0; i < steps && R.state === 'flight'; i++) step(h);
      World.ensure(b.x + 160, b.x - 60);
    }
  }

  function step(h) {
    const b = R.ball;
    const biomeIdx = World.biomeIndex(b.x);
    let g = G * BIOMES[biomeIdx].gravity;
    R.flightT += h;
    R.trampCool = Math.max(0, R.trampCool - h);

    R.boosting = R.holding && R.fuel > 0;
    R.gliding = R.holding && !R.boosting && R.wings < 1 && b.vy < 0 && !R.onGround;
    if (R.boosting) {
      const th = 36;
      b.vx += th * 0.8 * h;
      b.vy += th * 0.62 * h;
      R.fuel = Math.max(0, R.fuel - h);
    }
    if (R.gliding) g *= R.wings;

    b.vy -= g * h;
    const sp = Math.hypot(b.vx, b.vy);
    b.vx -= R.drag * sp * b.vx * h;
    b.vy -= R.drag * sp * b.vy * h;
    if (R.gliding) {
      const terminal = 4 + 10 * R.wings;
      if (b.vy < -terminal) b.vy += (-terminal - b.vy) * Math.min(1, 4 * h);
    }
    b.x += b.vx * h;
    b.y += b.vy * h;

    // ---- ground contact ----
    const gy = World.ground(b.x);
    let touching = false;
    if (b.y - RADIUS <= gy) {
      touching = true;
      const s = World.slope(b.x);
      const inv = 1 / Math.hypot(s, 1);
      const nx = -s * inv, ny = inv;
      const tx = ny, ty = -nx;
      b.y = gy + RADIUS;
      let vn = b.vx * nx + b.vy * ny;
      let vt = b.vx * tx + b.vy * ty;
      const mud = World.mudAt(b.x);
      const tramp = R.trampCool <= 0 ? World.trampAt(b.x) : null;
      if (tramp && vn < 0) {
        const up = Math.max(Math.abs(vn) * 0.95, 16);
        b.vx = Math.max(vt, 8) * 1.08;
        b.vy = up;
        R.tramps++;
        R.trampCool = 0.4;
        tramp.boing = 1;
        touching = false;
        emit('tramp', tramp);
      } else if (vn < 0) {
        if (-vn > 2.5) {
          const e = mud ? R.e * 0.25 : R.e;
          vn = -vn * e;
          vt *= mud ? 0.55 : 0.94;
          R.bounces++;
          emit('bounce', Math.abs(vn) / Math.max(0.01, e), mud, b.x, gy);
          if (!R.landedOnce) { R.landedOnce = true; emit('firstLanding'); }
        } else {
          vn = 0;
        }
        b.vx = vn * nx + vt * tx;
        b.vy = vn * ny + vt * ty;
      }
      if (touching) {
        // rolling friction (much stronger in mud)
        const mu = mud ? 3.2 : 0.3;
        const s2 = Math.hypot(b.vx, b.vy);
        const ns = Math.max(0, s2 - mu * G * h);
        if (s2 > 0) { b.vx *= ns / s2; b.vy *= ns / s2; }
      }
    }
    R.onGround = touching && b.vy <= 0.5;
    if (!R.onGround) R.airT += h;
    b.rot += (b.vx / RADIUS) * h * (R.onGround ? 1 : 0.35);

    // ---- objects ----
    const objs = World.objects;
    for (let i = 0; i < objs.length; i++) {
      const o = objs[i];
      const dx = o.x - b.x;
      if (dx < -12 || dx > 12) continue;
      if (o.type === 'seed') {
        const dy = o.y - b.y;
        const d = Math.hypot(dx, dy);
        if (d < R.magnet) {
          const pull = Math.min(1, 12 * h);
          o.x -= dx * pull;
          o.y -= dy * pull;
        }
        if (d < RADIUS + 0.45) {
          o.dead = true;
          const v = o.value * R.lucky;
          R.seeds += v;
          emit('seed', o, v);
        }
      } else if (o.type === 'ring' && !o.used) {
        if (Math.hypot(dx, o.y - b.y) < 1.9) {
          o.used = true;
          const s3 = Math.hypot(b.vx, b.vy) || 1;
          const ns = s3 * 1.22 + 8;
          b.vx = (b.vx / s3) * ns;
          b.vy = (b.vy / s3) * ns + 3;
          R.rings++;
          emit('ring', o);
        }
      } else if (o.type === 'bird') {
        if (!o.hit && Math.hypot(dx, o.y - b.y) < RADIUS + 0.8) {
          o.hit = true;
          o.vy = 9;
          b.vy = Math.max(b.vy, 0) + 11;
          b.vx += 2;
          R.birds++;
          emit('bird', o);
        }
      } else if (o.type === 'balloon') {
        if (!o.popped && Math.hypot(dx, o.y - b.y) < RADIUS + 0.9) {
          o.popped = true;
          b.vy = Math.max(b.vy, 0) + 13;
          R.balloons++;
          emit('balloon', o);
        }
      }
    }
    if (objs.some(o => o.dead)) {
      const keep = objs.filter(o => !o.dead);
      objs.length = 0;
      keep.forEach(o => objs.push(o));
    }

    // ---- records & progress ----
    if (b.x > R.maxX) R.maxX = b.x;
    const height = b.y - RADIUS - gy;
    if (height > R.maxY) R.maxY = height;
    if (biomeIdx > R.biome) { R.biome = biomeIdx; emit('biome', BIOMES[biomeIdx]); }

    // ---- end of the run ----
    const speedNow = Math.hypot(b.vx, b.vy);
    // stop when the ball has (almost) stopped, or is only crawling along the ground
    if (R.onGround && speedNow < 1) R.stillT += h;
    else if (R.onGround && speedNow < 5) R.stillT += h * 0.3;
    else R.stillT = 0;
    if (b.x > R.progressX + 1) { R.progressX = b.x; R.progressT = 0; } else R.progressT += h;
    if (R.stillT > 0.6 || R.progressT > 4 || R.flightT > 300) {
      R.state = 'done';
      R.holding = R.boosting = R.gliding = false;
      emit('end');
    }
  }

  /** Animate birds and balloons even when the ball is far away. */
  function animateObjects(dt) {
    for (const o of World.objects) {
      if (o.type === 'bird') {
        o.ph += dt * 10;
        o.x += o.vx * dt;
        if (o.hit) { o.y += o.vy * dt; o.vy += 4 * dt; }
      } else if (o.type === 'balloon') {
        o.ph += dt;
      } else if (o.type === 'tramp' && o.boing) {
        o.boing = Math.max(0, o.boing - dt * 3);
      }
    }
  }

  return {
    R, hooks, reset, update, tapAction, animateObjects, muzzle,
    RADIUS, PIVOT, CANNON_LEN, ANGLE_MIN, ANGLE_MAX,
  };
})();
