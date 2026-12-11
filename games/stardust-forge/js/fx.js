'use strict';
/* Canvas scene: starfield, nebula, the living star, orbiting machines, comets and particles. */
const FX = (() => {
  const TAU = Math.PI * 2;
  let cv, ctx;
  let W = 1, H = 1, DPR = 1, t = 0;
  let cx = 0, cy = 0, R = 50;
  let quality = 'high';
  let handlers = {};

  let bgStars = [];
  const particles = [];
  const texts = [];
  const comets = [];
  const shocks = [];
  let pulse = 0, pulseV = 0, flash = 0;
  let nebCanvas = null, nebStage = -1;
  const sprites = {};

  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const rand = (a, b) => a + Math.random() * (b - a);

  function init(canvas, h) {
    cv = canvas;
    ctx = cv.getContext('2d');
    handlers = h || {};
    resize();
    if (window.ResizeObserver) new ResizeObserver(resize).observe(cv.parentElement);
    else window.addEventListener('resize', resize);
    cv.addEventListener('pointerdown', onPointer, { passive: false });
    cv.addEventListener('contextmenu', e => e.preventDefault());
  }

  function resize() {
    const rect = cv.getBoundingClientRect();
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(1, rect.width);
    H = Math.max(1, rect.height);
    cv.width = Math.round(W * DPR);
    cv.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    cx = W / 2;
    cy = H * 0.56;
    R = Math.max(30, Math.min(W * 0.15, H * 0.17, 120));
    makeStars();
    nebStage = -1;
  }

  function makeStars() {
    const n = Math.min(420, Math.floor((W * H) / 2200));
    bgStars = [];
    for (let i = 0; i < n; i++) {
      const z = Math.random();
      bgStars.push({ x: Math.random() * W, y: Math.random() * H, z, s: 0.4 + z * 1.4,
        ph: Math.random() * TAU, sp: rand(0.5, 2.5) });
    }
  }

  function makeNebula(stage) {
    const w = Math.max(8, Math.round(W / 4)), h = Math.max(8, Math.round(H / 4));
    nebCanvas = document.createElement('canvas');
    nebCanvas.width = w;
    nebCanvas.height = h;
    const c = nebCanvas.getContext('2d');
    const cols = STAGES[stage].neb;
    let seed = 7 + stage * 13;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    for (let i = 0; i < 7; i++) {
      const x = rnd() * w, y = rnd() * h, r = (0.3 + rnd() * 0.5) * Math.max(w, h);
      const col = cols[i % cols.length];
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rgba(col, 0.32));
      g.addColorStop(1, rgba(col, 0));
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }
    nebStage = stage;
  }

  /** Pre-rendered glowing dot used for orbiting machines. */
  function sprite(color) {
    if (sprites[color]) return sprites[color];
    const s = 32;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.25, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    sprites[color] = c;
    return c;
  }

  // ---- input -------------------------------------------------------------
  function onPointer(e) {
    e.preventDefault();
    const rect = cv.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    for (let i = comets.length - 1; i >= 0; i--) {
      const c = comets[i];
      const hit = Math.max(34, R * 0.45);
      if ((x - c.x) ** 2 + (y - c.y) ** 2 <= hit * hit) {
        comets.splice(i, 1);
        if (handlers.onComet) handlers.onComet(c.x, c.y);
        return;
      }
    }
    const s = R * (1 + pulse);
    if ((x - cx) ** 2 + (y - cy) ** 2 <= (s * 1.3) ** 2) {
      if (handlers.onTap) handlers.onTap(x, y);
    }
  }

  // ---- effects API ---------------------------------------------------------
  function maxParticles() { return quality === 'high' ? 420 : 120; }

  function burst(x, y, n, color, speed = 160, size = 2.4) {
    if (quality === 'low') n = Math.ceil(n / 3);
    for (let i = 0; i < n && particles.length < maxParticles(); i++) {
      const a = Math.random() * TAU, v = speed * rand(0.3, 1);
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0, max: rand(0.5, 1.1),
        size: size * rand(0.6, 1.3), color });
    }
  }

  function floatText(x, y, text, color = '#ffe08a', size = 18) {
    if (texts.length > 40) texts.shift();
    texts.push({ x: x + rand(-10, 10), y, text, color, size, life: 0, max: 1.1 });
  }

  function tapAt(x, y, amountText) {
    pulseV += 2.2;
    const st = STAGES[Game.stageIndex()];
    burst(x, y, 7, st.mid, 170);
    floatText(x, y - 14, amountText);
  }

  function autoTap(amountText) {
    const a = Math.random() * TAU;
    const x = cx + Math.cos(a) * R * 0.7, y = cy + Math.sin(a) * R * 0.7;
    pulseV += 0.8;
    burst(x, y, 3, '#9ad0ff', 90, 1.8);
    if (amountText) floatText(x, y - 8, amountText, '#bfe3ff', 14);
  }

  function machineBought(i) {
    const col = GENERATORS[i].color;
    for (let k = 0; k < 14; k++) {
      const a = Math.random() * TAU;
      burst(cx + Math.cos(a) * R * 1.4, cy + Math.sin(a) * R * 0.5, 1, col, 60, 2.6);
    }
  }

  function spawnComet() {
    if (comets.length >= 2) return;
    const fromLeft = Math.random() < 0.5;
    const speed = Math.max(90, W / rand(6.5, 9));
    comets.push({
      x: fromLeft ? -40 : W + 40,
      y: H * rand(0.18, 0.75),
      vx: fromLeft ? speed : -speed,
      vy: speed * rand(-0.18, 0.18),
      trail: [], t: 0,
    });
  }
  const hasComet = () => comets.length > 0;

  function cometCaught(x, y) {
    burst(x, y, 40, '#fff2b0', 260, 3);
    burst(x, y, 20, '#8ff3ff', 200, 2);
    shocks.push({ x, y, r: 10, a: 0.8, speed: 260 });
  }

  function supernova() {
    flash = 1;
    shocks.push({ x: cx, y: cy, r: R, a: 1, speed: Math.max(W, H) * 0.9 });
    burst(cx, cy, 160, '#ffffff', 520, 3.4);
    burst(cx, cy, 120, '#ffcc66', 380, 2.6);
    comets.length = 0;
  }

  function evolve() {
    flash = Math.max(flash, 0.5);
    shocks.push({ x: cx, y: cy, r: R, a: 0.9, speed: 360 });
    burst(cx, cy, 60, STAGES[Game.stageIndex()].mid, 300, 3);
  }

  function setQuality(q) { quality = q === 'low' ? 'low' : 'high'; }

  // ---- frame ---------------------------------------------------------------
  function frame(dt) {
    t += dt;
    const S = Game.S;
    const stage = Game.stageIndex();
    const st = STAGES[stage];
    if (nebStage !== stage) makeNebula(stage);

    // spring for the star pulse
    pulseV += (-pulse * 60 - pulseV * 9) * dt;
    pulse += pulseV * dt;
    pulse = Math.max(-0.08, Math.min(0.22, pulse));

    // background
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#04061a');
    bg.addColorStop(1, '#0a0b24');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    if (nebCanvas) {
      const dx = Math.sin(t * 0.03) * W * 0.03, dy = Math.cos(t * 0.025) * H * 0.03;
      ctx.drawImage(nebCanvas, -W * 0.05 + dx, -H * 0.05 + dy, W * 1.1, H * 1.1);
    }

    // starfield
    for (const s of bgStars) {
      s.x -= (2 + s.z * 8) * dt;
      if (s.x < -2) { s.x = W + 2; s.y = Math.random() * H; }
      const a = 0.35 + 0.65 * Math.abs(Math.sin(t * s.sp + s.ph)) * (0.4 + s.z * 0.6);
      ctx.fillStyle = `rgba(220,230,255,${a.toFixed(3)})`;
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }

    // orbits (back half), star, orbits (front half)
    const orbit = buildOrbits(S);
    drawOrbits(orbit, false);
    drawStar(st);
    drawOrbits(orbit, true);

    drawComets(dt);
    drawParticles(dt);
    drawTexts(dt);
    drawShocks(dt);

    if (flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${Math.min(1, flash)})`;
      ctx.fillRect(0, 0, W, H);
      flash -= dt * 0.8;
    }
  }

  function buildOrbits(S) {
    const out = [];
    const owned = [];
    for (let i = 0; i < GENERATORS.length; i++) if (S.gens[i] > 0) owned.push(i);
    if (!owned.length) return out;
    const r0 = R * 1.45;
    const rMax = Math.max(r0 + 10, Math.min(W * 0.47, H * 1.1));
    const step = owned.length > 1 ? (rMax - r0) / (owned.length - 1) : 0;
    owned.forEach((i, k) => {
      const rx = owned.length === 1 ? r0 + 10 : r0 + step * k;
      const ry = rx * 0.32;
      const n = Math.min(S.gens[i], quality === 'high' ? 14 : 6);
      const dir = k % 2 ? -1 : 1;
      const speed = dir * (0.5 / (1 + k * 0.35));
      const items = [];
      for (let j = 0; j < n; j++) {
        const a = t * speed + (j / n) * TAU + k * 0.7;
        items.push({ a, x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry, front: Math.sin(a) > 0, depth: Math.sin(a) });
      }
      out.push({ i, rx, ry, items, color: GENERATORS[i].color });
    });
    return out;
  }

  function drawOrbits(orbits, front) {
    for (const o of orbits) {
      ctx.strokeStyle = o.color + (front ? '40' : '22');
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(cx, cy, o.rx, o.ry, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
      ctx.stroke();
      const img = sprite(o.color);
      const base = Math.max(10, R * 0.2);
      for (const it of o.items) {
        if (it.front !== front) continue;
        const sz = base * (0.75 + 0.35 * (it.depth + 1) / 2);
        ctx.globalAlpha = front ? 1 : 0.55;
        ctx.drawImage(img, it.x - sz / 2, it.y - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawStar(st) {
    const s = R * (1 + pulse);
    // outer glow
    const g = ctx.createRadialGradient(cx, cy, s * 0.4, cx, cy, s * 3.2);
    g.addColorStop(0, rgba(st.glow, 0.55));
    g.addColorStop(0.35, rgba(st.glow, 0.16));
    g.addColorStop(1, rgba(st.glow, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 3.2, 0, TAU);
    ctx.fill();

    // corona rays
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.06);
    const rg = ctx.createRadialGradient(0, 0, s * 0.8, 0, 0, s * 2.5);
    rg.addColorStop(0, rgba(st.glow, 0.38));
    rg.addColorStop(1, rgba(st.glow, 0));
    ctx.fillStyle = rg;
    ctx.beginPath();
    const rays = 16;
    for (let k = 0; k < rays; k++) {
      const a = (k / rays) * TAU;
      const len = s * (1.55 + 0.55 * Math.sin(t * 1.3 + k * 1.7));
      const w = 0.07 + 0.03 * Math.sin(t * 0.9 + k);
      ctx.moveTo(Math.cos(a - w) * s * 0.9, Math.sin(a - w) * s * 0.9);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.lineTo(Math.cos(a + w) * s * 0.9, Math.sin(a + w) * s * 0.9);
      ctx.closePath();
    }
    ctx.fill();
    ctx.restore();

    // body
    const body = ctx.createRadialGradient(cx - s * 0.3, cy - s * 0.35, s * 0.08, cx, cy, s);
    body.addColorStop(0, st.core);
    body.addColorStop(0.55, st.mid);
    body.addColorStop(1, st.edge);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(cx, cy, s, 0, TAU);
    ctx.fill();

    // drifting plasma cells
    if (quality === 'high') {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, s, 0, TAU);
      ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 7; k++) {
        const a = t * 0.18 * (k % 2 ? 1 : -1) + k * 1.3;
        const d = s * (0.25 + 0.4 * ((k * 37) % 10) / 10);
        const px = cx + Math.cos(a) * d, py = cy + Math.sin(a * 1.2) * d;
        const pr = s * (0.25 + 0.1 * Math.sin(t * 0.7 + k));
        const pg = ctx.createRadialGradient(px, py, 0, px, py, pr);
        pg.addColorStop(0, rgba(st.glow, 0.28));
        pg.addColorStop(1, rgba(st.glow, 0));
        ctx.fillStyle = pg;
        ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
      }
      ctx.restore();
    }

    // rim
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, s, 0, TAU);
    ctx.stroke();
  }

  function drawComets(dt) {
    for (let i = comets.length - 1; i >= 0; i--) {
      const c = comets[i];
      c.t += dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt + Math.sin(c.t * 2) * 12 * dt;
      c.trail.unshift({ x: c.x, y: c.y });
      if (c.trail.length > 28) c.trail.pop();
      if (c.x < -80 || c.x > W + 80 || c.y < -80 || c.y > H + 80) { comets.splice(i, 1); continue; }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 1; k < c.trail.length; k++) {
        const p = c.trail[k], q = c.trail[k - 1];
        const f = 1 - k / c.trail.length;
        ctx.strokeStyle = `rgba(150,230,255,${(0.6 * f).toFixed(3)})`;
        ctx.lineWidth = 9 * f + 1;
        ctx.beginPath();
        ctx.moveTo(q.x, q.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      const hr = 22 + Math.sin(c.t * 8) * 3;
      const hg = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, hr);
      hg.addColorStop(0, 'rgba(255,255,255,1)');
      hg.addColorStop(0.3, 'rgba(255,240,170,0.9)');
      hg.addColorStop(1, 'rgba(120,220,255,0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(c.x, c.y, hr, 0, TAU);
      ctx.fill();
      ctx.restore();

      // "tap me" ring
      ctx.strokeStyle = `rgba(255,240,170,${(0.35 + 0.3 * Math.sin(c.t * 6)).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 26 + Math.sin(c.t * 6) * 4, 0, TAU);
      ctx.stroke();

      if (Math.random() < 0.5 && particles.length < maxParticles()) {
        particles.push({ x: c.x, y: c.y, vx: -c.vx * 0.15 + rand(-20, 20), vy: rand(-20, 20), life: 0,
          max: rand(0.4, 0.8), size: rand(1, 2.4), color: '#fff2b0' });
      }
    }
  }

  function drawParticles(dt) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.max) { particles.splice(i, 1); continue; }
      p.vx *= 1 - 1.8 * dt;
      p.vy = p.vy * (1 - 1.8 * dt) + 60 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.globalAlpha = 1 - p.life / p.max;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTexts(dt) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (let i = texts.length - 1; i >= 0; i--) {
      const f = texts[i];
      f.life += dt;
      if (f.life >= f.max) { texts.splice(i, 1); continue; }
      f.y -= 55 * dt;
      const a = 1 - Math.pow(f.life / f.max, 2);
      ctx.globalAlpha = a;
      ctx.font = `800 ${f.size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(10,8,30,0.8)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawShocks(dt) {
    for (let i = shocks.length - 1; i >= 0; i--) {
      const s = shocks[i];
      s.r += s.speed * dt;
      s.a -= dt * 0.9;
      if (s.a <= 0) { shocks.splice(i, 1); continue; }
      ctx.strokeStyle = `rgba(255,240,200,${s.a.toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, TAU);
      ctx.stroke();
    }
  }

  return {
    init, frame, resize, burst, floatText, tapAt, autoTap, machineBought, spawnComet, hasComet,
    cometCaught, supernova, evolve, setQuality,
    get center() { return { x: cx, y: cy, r: R }; },
  };
})();
