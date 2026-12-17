'use strict';
/*
 * Canvas scene: starfield, nebula, the living star, orbiting machines, comets and particles.
 * Art style: flat cartoon shapes with a dark ink outline (the star has a face), soft glow kept
 * only for the background so the scene still reads as space.
 */
const FX = (() => {
  const TAU = Math.PI * 2;
  const INK = '#1a1033';
  const FONT = '"Lilita One", "Fredoka", system-ui, sans-serif';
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
  let pulse = 0, pulseV = 0, flash = 0, happy = 0;
  let nebCanvas = null, nebStage = -1;
  const badges = {};
  const iconPaths = {};

  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const rand = (a, b) => a + Math.random() * (b - a);
  function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function mix(a, b, f) {
    const A = hexRgb(a), B = hexRgb(b);
    return `rgb(${Math.round(A[0] + (B[0] - A[0]) * f)},${Math.round(A[1] + (B[1] - A[1]) * f)},${Math.round(A[2] + (B[2] - A[2]) * f)})`;
  }

  function init(canvas, h) {
    cv = canvas;
    ctx = cv.getContext('2d');
    handlers = h || {};
    resize();
    if (window.ResizeObserver) new ResizeObserver(resize).observe(cv.parentElement);
    else window.addEventListener('resize', resize);
    cv.addEventListener('pointerdown', onPointer, { passive: false });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    if (document.fonts && document.fonts.load) document.fonts.load(`20px ${FONT}`).catch(() => {});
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
    const host = cv.parentElement.style;
    host.setProperty('--star-y', `${cy}px`);
    host.setProperty('--star-r', `${R}px`);
    makeStars();
    nebStage = -1;
    for (const k in badges) delete badges[k];
  }

  function makeStars() {
    const n = Math.min(320, Math.floor((W * H) / 2800));
    bgStars = [];
    for (let i = 0; i < n; i++) {
      const z = Math.random();
      bgStars.push({ x: Math.random() * W, y: Math.random() * H, z, s: 0.6 + z * 1.4,
        ph: Math.random() * TAU, sp: rand(0.5, 2.5), big: z > 0.93 });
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
      g.addColorStop(0, rgba(col, 0.3));
      g.addColorStop(1, rgba(col, 0));
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }
    nebStage = stage;
  }

  /** Path2D list for a game-icons icon (from js/icons.js). */
  function iconPath(name) {
    if (iconPaths[name]) return iconPaths[name];
    const body = (typeof ICON_PATHS !== 'undefined' && ICON_PATHS[name]) || '';
    const list = [...body.matchAll(/ d='([^']+)'/g)].map(m => new Path2D(m[1]));
    iconPaths[name] = list;
    return list;
  }

  /** A round badge in the machine's colour with its icon, outlined. Pre-rendered per size. */
  function badge(i, size) {
    const px = Math.max(16, Math.round(size * DPR));
    const key = `${i}:${px}`;
    if (badges[key]) return badges[key];
    const g = GENERATORS[i];
    const c = document.createElement('canvas');
    c.width = c.height = px;
    const b = c.getContext('2d');
    const r = px / 2, lw = Math.max(1.5, px * 0.08);
    b.beginPath(); b.arc(r, r, r - lw / 2, 0, TAU);
    b.fillStyle = g.color; b.fill();
    b.save();
    b.clip();
    b.fillStyle = 'rgba(0,0,0,0.18)';
    b.beginPath(); b.arc(r + px * 0.12, r + px * 0.14, r, 0, TAU); b.fill();
    b.fillStyle = g.color;
    b.beginPath(); b.arc(r - px * 0.02, r - px * 0.03, r * 0.86, 0, TAU); b.fill();
    b.restore();
    b.lineWidth = lw; b.strokeStyle = INK;
    b.beginPath(); b.arc(r, r, r - lw / 2, 0, TAU); b.stroke();
    b.save();
    const s = (px * 0.56) / 512;
    b.translate(px * 0.22, px * 0.22);
    b.scale(s, s);
    b.fillStyle = INK;
    iconPath(g.icon).forEach(p => b.fill(p));
    b.restore();
    badges[key] = c;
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
        size: size * rand(0.6, 1.3), color, spark: Math.random() < 0.3 });
    }
  }

  function floatText(x, y, text, color = '#ffe08a', size = 18) {
    if (texts.length > 40) texts.shift();
    texts.push({ x: x + rand(-10, 10), y, text, color, size, life: 0, max: 1.1 });
  }

  function tapAt(x, y, amountText) {
    pulseV += 2.2;
    happy = 0.35;
    const st = STAGES[Game.stageIndex()];
    burst(x, y, 7, st.mid, 170);
    floatText(x, y - 14, amountText, '#ffe08a', 20);
  }

  function autoTap(amountText) {
    const a = Math.random() * TAU;
    const x = cx + Math.cos(a) * R * 0.7, y = cy + Math.sin(a) * R * 0.7;
    pulseV += 0.8;
    burst(x, y, 3, '#9ad0ff', 90, 1.8);
    if (amountText) floatText(x, y - 8, amountText, '#bfe3ff', 15);
  }

  function machineBought(i) {
    const col = GENERATORS[i].color;
    happy = Math.max(happy, 0.6);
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
    happy = 1;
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
    happy = 1.5;
    shocks.push({ x: cx, y: cy, r: R, a: 0.9, speed: 360 });
    burst(cx, cy, 60, STAGES[Game.stageIndex()].mid, 300, 3);
  }

  function setQuality(q) { quality = q === 'low' ? 'low' : 'high'; }

  // ---- frame ---------------------------------------------------------------
  function frame(dt) {
    t += dt;
    happy = Math.max(0, happy - dt);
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
    bg.addColorStop(0, '#0b0726');
    bg.addColorStop(1, '#170d3a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    if (nebCanvas) {
      const dx = Math.sin(t * 0.03) * W * 0.03, dy = Math.cos(t * 0.025) * H * 0.03;
      ctx.drawImage(nebCanvas, -W * 0.05 + dx, -H * 0.05 + dy, W * 1.1, H * 1.1);
    }

    // starfield: dots, with a few cartoon twinkles
    for (const s of bgStars) {
      s.x -= (2 + s.z * 8) * dt;
      if (s.x < -4) { s.x = W + 4; s.y = Math.random() * H; }
      const a = 0.35 + 0.65 * Math.abs(Math.sin(t * s.sp + s.ph)) * (0.4 + s.z * 0.6);
      ctx.fillStyle = `rgba(235,230,255,${a.toFixed(3)})`;
      if (s.big) twinkle(s.x, s.y, 2.2 + 1.8 * a);
      else { ctx.beginPath(); ctx.arc(s.x, s.y, s.s * 0.6, 0, TAU); ctx.fill(); }
    }

    // orbits (back half), star, orbits (front half)
    const orbit = buildOrbits(S);
    drawOrbits(orbit, false);
    drawStar(st, cx, cy, R * (1 + pulse));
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

  function twinkle(x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x, y - r * 1.6);
    ctx.quadraticCurveTo(x + r * 0.2, y - r * 0.2, x + r * 1.6, y);
    ctx.quadraticCurveTo(x + r * 0.2, y + r * 0.2, x, y + r * 1.6);
    ctx.quadraticCurveTo(x - r * 0.2, y + r * 0.2, x - r * 1.6, y);
    ctx.quadraticCurveTo(x - r * 0.2, y - r * 0.2, x, y - r * 1.6);
    ctx.fill();
  }

  function buildOrbits(S) {
    const out = [];
    const owned = [];
    for (let i = 0; i < GENERATORS.length; i++) if (S.gens[i] > 0) owned.push(i);
    if (!owned.length) return out;
    const r0 = R * 1.55;
    const rMax = Math.max(r0 + 10, Math.min(W * 0.46, H * 1.1));
    const step = owned.length > 1 ? (rMax - r0) / (owned.length - 1) : 0;
    owned.forEach((i, k) => {
      const rx = owned.length === 1 ? r0 + 10 : r0 + step * k;
      const ry = rx * 0.32;
      const n = Math.min(S.gens[i], quality === 'high' ? 10 : 5);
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
    const base = Math.max(16, R * 0.3);
    for (const o of orbits) {
      ctx.strokeStyle = o.color + (front ? '55' : '2a');
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.ellipse(cx, cy, o.rx, o.ry, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      const img = badge(o.i, Math.round(base * 1.1));
      const items = o.items.filter(it => it.front === front).sort((a, b) => a.depth - b.depth);
      for (const it of items) {
        const sz = base * (0.7 + 0.4 * (it.depth + 1) / 2);
        ctx.globalAlpha = front ? 1 : 0.5;
        ctx.drawImage(img, it.x - sz / 2, it.y - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;
    }
  }

  /** The living star: flame ring, outlined body with shading, and a face. */
  function drawStar(st, x, y, s, still = false) {
    const lw = Math.max(2, s * 0.045);
    // soft glow behind everything
    const g = ctx.createRadialGradient(x, y, s * 0.6, x, y, s * 2.6);
    g.addColorStop(0, rgba(st.glow, 0.42));
    g.addColorStop(1, rgba(st.glow, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, s * 2.6, 0, TAU); ctx.fill();

    // flame ring: two wavy rings of rounded flares
    const flare = (rOut, rIn, n, rot, fill) => {
      ctx.beginPath();
      for (let k = 0; k < n; k++) {
        const a = rot + (k / n) * TAU;
        const wob = still ? 0 : Math.sin(t * 3 + k * 1.9) * s * 0.04;
        const ro = rOut + wob;
        const am = a - Math.PI / n;
        if (k === 0) ctx.moveTo(x + Math.cos(am) * rIn, y + Math.sin(am) * rIn);
        ctx.quadraticCurveTo(x + Math.cos(a - 0.12) * ro, y + Math.sin(a - 0.12) * ro, x + Math.cos(a) * ro, y + Math.sin(a) * ro);
        ctx.quadraticCurveTo(x + Math.cos(a + 0.12) * ro, y + Math.sin(a + 0.12) * ro, x + Math.cos(a + Math.PI / n) * rIn, y + Math.sin(a + Math.PI / n) * rIn);
      }
      ctx.closePath();
      ctx.fillStyle = fill; ctx.fill();
      ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
    };
    const rot = still ? 0 : t * 0.15;
    flare(s * 1.38, s * 1.0, 12, rot, mix(st.mid, st.edge, 0.25));
    flare(s * 1.2, s * 0.95, 12, rot + Math.PI / 12, mix(st.mid, st.core, 0.35));

    // body
    ctx.beginPath(); ctx.arc(x, y, s, 0, TAU);
    ctx.fillStyle = st.edge; ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.clip();
    ctx.fillStyle = st.mid;
    ctx.beginPath(); ctx.arc(x - s * 0.1, y - s * 0.12, s * 0.94, 0, TAU); ctx.fill();
    // sunspots drifting across
    ctx.fillStyle = mix(st.mid, st.edge, 0.45);
    for (let k = 0; k < 4; k++) {
      const a = (still ? 0 : t * 0.08) + k * 1.7;
      const d = s * (0.35 + 0.15 * (k % 2));
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8 + s * 0.15, s * (0.07 + 0.025 * (k % 2)), s * 0.055, a, 0, TAU);
      ctx.fill();
    }
    // highlight
    ctx.fillStyle = st.core;
    ctx.beginPath(); ctx.ellipse(x - s * 0.45, y - s * 0.48, s * 0.24, s * 0.12, -0.75, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(x - s * 0.18, y - s * 0.68, s * 0.055, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.arc(x, y, s, 0, TAU);
    ctx.lineWidth = lw * 1.2; ctx.strokeStyle = INK; ctx.stroke();

    // face
    const fy = y + s * 0.02;
    const glad = !still && happy > 0;
    const blink = !still && (t % 4.3) < 0.12;
    ctx.fillStyle = INK; ctx.strokeStyle = INK; ctx.lineCap = 'round';
    for (const k of [-1, 1]) {
      const ex = x + k * s * 0.3, ey = fy - s * 0.08;
      if (glad) {
        ctx.lineWidth = lw * 1.3;
        ctx.beginPath(); ctx.arc(ex, ey + s * 0.04, s * 0.09, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      } else if (blink) {
        ctx.lineWidth = lw * 1.2;
        ctx.beginPath(); ctx.moveTo(ex - s * 0.08, ey); ctx.lineTo(ex + s * 0.08, ey); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.ellipse(ex, ey, s * 0.075, s * 0.11, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(ex - s * 0.025, ey - s * 0.045, s * 0.03, 0, TAU); ctx.fill();
        ctx.fillStyle = INK;
      }
    }
    ctx.fillStyle = 'rgba(255,90,120,0.45)';
    for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + k * s * 0.5, fy + s * 0.12, s * 0.12, s * 0.07, 0, 0, TAU); ctx.fill(); }
    ctx.lineWidth = lw * 1.2;
    if (glad) {
      ctx.beginPath();
      ctx.moveTo(x - s * 0.15, fy + s * 0.12);
      ctx.quadraticCurveTo(x, fy + s * 0.12, x + s * 0.15, fy + s * 0.12);
      ctx.quadraticCurveTo(x + s * 0.12, fy + s * 0.34, x, fy + s * 0.34);
      ctx.quadraticCurveTo(x - s * 0.12, fy + s * 0.34, x - s * 0.15, fy + s * 0.12);
      ctx.fillStyle = '#7a1f3d'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff7a95';
      ctx.beginPath(); ctx.ellipse(x, fy + s * 0.29, s * 0.07, s * 0.04, 0, 0, TAU); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(x, fy + s * 0.08, s * 0.12, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  /** Paint the star into another canvas (loading screen). */
  function drawStarPreview(canvas, stage = 0) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = canvas.clientWidth || 120;
    canvas.width = canvas.height = Math.round(size * dpr);
    const saved = ctx;
    ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawStar(STAGES[stage], size / 2, size / 2, size * 0.3, true);
    ctx = saved;
  }

  function drawComets(dt) {
    for (let i = comets.length - 1; i >= 0; i--) {
      const c = comets[i];
      c.t += dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt + Math.sin(c.t * 2) * 12 * dt;
      c.trail.unshift({ x: c.x, y: c.y });
      if (c.trail.length > 22) c.trail.pop();
      if (c.x < -80 || c.x > W + 80 || c.y < -80 || c.y > H + 80) { comets.splice(i, 1); continue; }

      // tail: ink, cyan, pale core passes so the outline wraps the whole tail
      const n = c.trail.length;
      const pass = (color, extra, k0) => {
        ctx.strokeStyle = color;
        ctx.lineCap = 'round';
        for (let k = n - 1; k >= 1; k--) {
          const p = c.trail[k], q = c.trail[k - 1];
          const f = 1 - k / n;
          ctx.lineWidth = Math.max(0, 22 * f * k0 + extra);
          ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(p.x, p.y); ctx.stroke();
        }
      };
      pass(INK, 5, 1);
      pass('#5fd8ff', 0, 1);
      pass('#d9f7ff', 0, 0.45);

      const hr = 14 + Math.sin(c.t * 8) * 1.5;
      ctx.beginPath(); ctx.arc(c.x, c.y, hr, 0, TAU);
      ctx.fillStyle = '#fff1b0'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(c.x - hr * 0.3, c.y - hr * 0.3, hr * 0.3, 0, TAU); ctx.fill();

      // "tap me" ring
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.t * 2);
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = `rgba(255,240,170,${(0.55 + 0.3 * Math.sin(c.t * 6)).toFixed(3)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, 26 + Math.sin(c.t * 6) * 3, 0, TAU); ctx.stroke();
      ctx.restore();

      if (Math.random() < 0.4 && particles.length < maxParticles()) {
        particles.push({ x: c.x, y: c.y, vx: -c.vx * 0.15 + rand(-20, 20), vy: rand(-20, 20), life: 0,
          max: rand(0.4, 0.8), size: rand(1.5, 2.8), color: '#fff2b0', spark: true });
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
      if (p.spark) twinkle(p.x, p.y, p.size * 1.1);
      else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill(); }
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
      const a = 1 - Math.pow(f.life / f.max, 3);
      const pop = f.life < 0.1 ? 0.6 + f.life * 5 : 1.1 - Math.min(0.1, f.life - 0.1);
      ctx.globalAlpha = a;
      ctx.font = `${Math.round(f.size * pop)}px ${FONT}`;
      ctx.lineWidth = Math.max(4, f.size * 0.26);
      ctx.strokeStyle = INK;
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
      ctx.lineWidth = 4;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  return {
    init, frame, resize, burst, floatText, tapAt, autoTap, machineBought, spawnComet, hasComet,
    cometCaught, supernova, evolve, setQuality, drawStarPreview,
    get center() { return { x: cx, y: cy, r: R }; },
  };
})();
