'use strict';
/*
 * Everything drawn on the canvas: camera, sky, parallax, terrain, objects, the hamster and effects.
 * Art style: flat cartoon shapes with a dark ink outline on everything in the play layer,
 * softer outline-free shapes in the background, one light direction (top-left).
 */
const Render = (() => {
  const TAU = Math.PI * 2;
  const INK = '#2d1e2f';
  const FONT = '"Lilita One", "Fredoka", system-ui, sans-serif';
  let cv, ctx, W = 1, H = 1, DPR = 1, t = 0;
  const cam = { x: -4, y: -2, ppm: 40 };
  const particles = [];
  const floats = [];
  let shakeAmt = 0;
  let skin = SKINS[0];
  let dirt = null;            // repeating soil texture

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sx = x => (x - cam.x) * cam.ppm;
  const sy = y => H - (y - cam.y) * cam.ppm;
  const lw = () => clamp(cam.ppm * 0.075, 1.6, 3.6);   // outline width in px

  // ---- colour helpers ------------------------------------------------------
  let rgbCache = new Map();
  function rgbOf(c) {
    let v = rgbCache.get(c);
    if (v) return v;
    if (c[0] === '#') {
      const n = parseInt(c.slice(1), 16);
      v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    } else {
      v = c.match(/[\d.]+/g).slice(0, 3).map(Number);
    }
    if (rgbCache.size > 400) rgbCache = new Map();
    rgbCache.set(c, v);
    return v;
  }
  function mixC(a, b, f) {
    const A = rgbOf(a), B = rgbOf(b);
    return `rgb(${Math.round(A[0] + (B[0] - A[0]) * f)},${Math.round(A[1] + (B[1] - A[1]) * f)},${Math.round(A[2] + (B[2] - A[2]) * f)})`;
  }
  /** f < 0 darkens towards black, f > 0 lightens towards white. */
  function shade(c, f) {
    const [r, g, b] = rgbOf(c);
    const k = f < 0 ? (v => v * (1 + f)) : (v => v + (255 - v) * f);
    return `rgb(${Math.round(k(r))},${Math.round(k(g))},${Math.round(k(b))})`;
  }

  // ---- setup ---------------------------------------------------------------
  function init(canvas) {
    cv = canvas;
    ctx = cv.getContext('2d');
    dirt = makeDirt();
    resize();
    if (window.ResizeObserver) new ResizeObserver(resize).observe(cv.parentElement);
    else window.addEventListener('resize', resize);
    if (document.fonts && document.fonts.load) document.fonts.load(`20px ${FONT}`).catch(() => {});
  }

  function makeDirt() {
    const S = 96;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    let seed = 7;
    const r = () => World.hash(seed++);
    for (let i = 0; i < 26; i++) {
      const x = r() * S, y = r() * S, w = 2 + r() * 5, h = 1.5 + r() * 3;
      g.fillStyle = r() < 0.65 ? 'rgba(0,0,0,0.13)' : 'rgba(255,255,255,0.10)';
      for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
        g.beginPath(); g.ellipse(x + dx, y + dy, w, h, r() * 0.6, 0, TAU); g.fill();
      }
    }
    return ctx.createPattern(c, 'repeat');
  }

  function resize() {
    const r = cv.getBoundingClientRect();
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(1, r.width);
    H = Math.max(1, r.height);
    cv.width = Math.round(W * DPR);
    cv.height = Math.round(H * DPR);
    updateCamera(0, true);
  }

  function setSkin(s) { skin = s || SKINS[0]; }

  // ---- camera --------------------------------------------------------------
  function updateCamera(dt, instant) {
    const R = Run.R, b = R.ball;
    const k = instant ? 1 : Math.min(1, dt * 2.5);
    const maxP = Math.min(W / 18, H / 12);
    const minP = Math.max(5, Math.min(W, H) / 70);
    if (R.state === 'aim' || R.state === 'power') {
      // landscape: a wide view; portrait: zoom in so the cannon is big enough to see
      const target = W > H ? Math.min(W / 24, H / 13) : Math.min(W / 13, H / 16);
      cam.ppm += (target - cam.ppm) * k;
      cam.x += ((W > H ? -4 : -2.2) - cam.x) * k;
      cam.y += (-(H * 0.27) / cam.ppm - cam.y) * k;
      return;
    }
    const speed = Math.hypot(b.vx, b.vy);
    const gy = World.ground(b.x);
    const target = clamp(Math.min(W / (22 + speed * 0.5), H / (b.y - gy + 10)), minP, maxP);
    cam.ppm += (target - cam.ppm) * k;
    cam.x = b.x - (W * 0.33) / cam.ppm;
    let ty = gy - 2.6;
    const viewH = H / cam.ppm;
    const top = b.y + (H * 0.2) / cam.ppm;
    if (ty + viewH < top) ty = top - viewH;
    cam.y += (ty - cam.y) * (instant ? 1 : Math.min(1, dt * 6));
  }

  // ---- effects -------------------------------------------------------------
  function burst(x, y, n, color, speed = 6, size = 0.15, grav = 10) {
    for (let i = 0; i < n && particles.length < 500; i++) {
      const a = Math.random() * TAU, v = speed * (0.3 + Math.random() * 0.7);
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + speed * 0.3, life: 0,
        max: 0.4 + Math.random() * 0.6, size: size * (0.6 + Math.random() * 0.8), color, grav });
    }
  }
  function floatText(x, y, text, color = '#fff6b0', size = 20) {
    if (floats.length > 30) floats.shift();
    floats.push({ x, y, text, color, size, life: 0 });
  }
  function shake(a) { shakeAmt = Math.max(shakeAmt, a); }

  // ---- path helpers --------------------------------------------------------
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  /** Fill the current path, then outline it in ink. */
  function ink(fill, width = lw()) {
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    ctx.lineWidth = width;
    ctx.strokeStyle = INK;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // ---- sky -----------------------------------------------------------------
  function sky() {
    const cx = cam.x + W / cam.ppm / 2;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, World.color(cx, 'skyTop'));
    g.addColorStop(1, World.color(cx, 'skyBot'));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const sa = World.starAlpha(cx);
    if (sa > 0) {
      ctx.globalAlpha = sa;
      for (let i = 0; i < 110; i++) {
        const px = ((World.hash(i) * W * 3 - cam.x * 2) % W + W) % W;
        const py = World.hash(i + 500) * H * 0.75;
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * (0.5 + World.hash(i + 99)) + i));
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = sa * tw;
        if (i % 9 === 0) star(px, py, 3.2);
        else ctx.fillRect(px, py, 1.8, 1.8);
      }
      // ringed planet, drawn flat with a crescent shadow
      ctx.globalAlpha = sa;
      const pr = Math.min(W, H) * 0.085;
      const px = W * 0.8, py = H * 0.2;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.35);
      ctx.lineWidth = pr * 0.14;
      ctx.strokeStyle = '#f2c98a';
      ctx.beginPath(); ctx.ellipse(0, 0, pr * 1.7, pr * 0.38, 0, Math.PI, TAU); ctx.stroke();
      ctx.fillStyle = '#5b8be0';
      ctx.beginPath(); ctx.arc(0, 0, pr, 0, TAU); ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#7fb0f5';
      for (let k = -2; k <= 2; k++) ctx.fillRect(-pr, k * pr * 0.36 - pr * 0.07, pr * 2, pr * 0.14);
      ctx.fillStyle = 'rgba(20,20,60,0.35)';
      ctx.beginPath(); ctx.arc(pr * 0.45, pr * 0.35, pr * 1.05, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#f2c98a';
      ctx.beginPath(); ctx.ellipse(0, 0, pr * 1.7, pr * 0.38, 0, 0, Math.PI); ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    if (sa < 1) {
      ctx.globalAlpha = 1 - sa;
      const r = Math.min(W, H) * 0.065;
      const x = W * 0.82, y = H * 0.17;
      ctx.fillStyle = 'rgba(255,250,220,0.18)';
      ctx.beginPath(); ctx.arc(x, y, r * 2.1, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,250,220,0.25)';
      ctx.beginPath(); ctx.arc(x, y, r * 1.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff3b8';
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffe58a';
      ctx.beginPath(); ctx.arc(x + r * 0.12, y + r * 0.12, r * 0.82, 0, TAU); ctx.fill();
      const span = W + 500;
      for (let i = 0; i < 6; i++) {
        const base = World.hash(i + 31) * span;
        const x2 = ((base - cam.x * 3 - t * 5 * (1 + i % 3)) % span + span) % span - 250;
        const y2 = H * (0.1 + World.hash(i + 77) * 0.32);
        const s = 0.6 + World.hash(i + 13) * 0.8;
        cloud(x2, y2, s * Math.min(W, H) * 0.055, i);
      }
      ctx.globalAlpha = 1;
    }
  }

  function star(x, y, r) {
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4, d = k % 2 ? r * 0.35 : r * 1.6;
      ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fill();
  }

  function cloudPath(x, y, r, i) {
    const n = 3 + (i % 2);
    ctx.beginPath();
    ctx.moveTo(x - r * 0.4, y + r * 0.55);
    for (let k = 0; k < n; k++) {
      const cx = x + (k / (n - 1)) * r * 2.4 - r * 0.1;
      const rr2 = r * (k === 1 ? 0.95 : 0.7) * (0.85 + World.hash(i * 5 + k) * 0.3);
      ctx.arc(cx, y + r * 0.55 - rr2 * 0.55, rr2, Math.PI * 0.95, Math.PI * 2.05);
    }
    ctx.lineTo(x + r * 2.6, y + r * 0.55);
    ctx.closePath();
  }
  function cloud(x, y, r, i) {
    cloudPath(x, y, r, i);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(170,200,235,0.45)';
    ctx.fillRect(x - r, y + r * 0.2, r * 4, r);
    ctx.restore();
  }

  // ---- background layers ---------------------------------------------------
  function parallax() {
    const cx = cam.x + W / cam.ppm / 2;
    const gC = World.ground(cx) - 2.6;
    const lift = clamp((cam.y - gC) * 2.2, 0, H * 0.6);
    const deco = World.biomeAt(cx).deco;
    mountains(World.color(cx, 'far'), H * 0.6 + lift, cam.x * 4, deco);
    hills(mixC(World.color(cx, 'mid'), World.color(cx, 'far'), 0.22), H * 0.73 + lift * 1.4, H * 0.1, cam.x * 11, deco);
  }

  function mountains(color, base, off, deco) {
    const sp = 230;
    const dark = shade(color, -0.12), cap = shade(color, 0.45);
    ctx.fillStyle = color;
    ctx.fillRect(0, base, W, H - base);
    for (let k = Math.floor((off - 300) / sp); k <= Math.ceil((off + W + 300) / sp); k++) {
      const x = k * sp - off + (World.hash(k * 3 + 1) - 0.5) * 80;
      const h = H * (0.12 + World.hash(k * 3 + 2) * 0.16);
      const w = 150 + World.hash(k * 3) * 120;
      const peak = base - h;
      ctx.beginPath();
      ctx.moveTo(x - w, base + 2);
      ctx.lineTo(x - w * 0.1, peak + h * 0.04);
      ctx.quadraticCurveTo(x, peak - h * 0.03, x + w * 0.1, peak + h * 0.04);
      ctx.lineTo(x + w, base + 2);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.save();
      ctx.clip();
      // shadow side
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.02, peak);
      ctx.lineTo(x - w * 0.15, peak + h * 0.45);
      ctx.lineTo(x + w * 0.1, base + 2);
      ctx.lineTo(x + w + 2, base + 2);
      ctx.lineTo(x + w * 0.2, peak);
      ctx.fill();
      // light cap (snow, sand or dust depending on the world colours)
      if (deco !== 'craters' && deco !== 'crystals') {
        ctx.fillStyle = cap;
        ctx.globalAlpha = deco === 'pines' ? 1 : 0.55;
        ctx.beginPath();
        const cy = peak + h * 0.26;
        ctx.moveTo(x - w * 0.4, cy + h * 0.1);
        for (let z = 0; z <= 6; z++) ctx.lineTo(x - w * 0.4 + z * w * 0.135, cy + (z % 2 ? -h * 0.03 : h * 0.07));
        ctx.lineTo(x + w * 0.5, peak - 4);
        ctx.lineTo(x - w * 0.5, peak - 4);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }
  }

  function hills(color, baseY, amp, off, deco) {
    const f1 = 0.011, f2 = 0.031;
    const yAt = x => { const u = x + off; return baseY - amp * (0.55 * Math.sin(u * f1) + 0.3 * Math.sin(u * f2 + 1.7) + 0.15 * Math.sin(u * f2 * 2.3 + 0.4)); };
    // tree silhouettes sit behind the hill line
    const treeCol = shade(color, -0.16);
    if (deco === 'flowers' || deco === 'pines' || deco === 'lollipops') {
      const sp = 46;
      for (let j = Math.floor(off / sp) - 1; j <= Math.ceil((off + W) / sp) + 1; j++) {
        if (World.hash(j * 5 + 3) > 0.5) continue;
        const x = j * sp - off + World.hash(j) * 24;
        const y = yAt(x) + 6;
        const s = 14 + World.hash(j + 9) * 16;
        ctx.fillStyle = treeCol;
        if (deco === 'pines') {
          ctx.beginPath(); ctx.moveTo(x - s * 0.55, y); ctx.lineTo(x, y - s * 2.1); ctx.lineTo(x + s * 0.55, y); ctx.fill();
        } else {
          ctx.fillRect(x - s * 0.08, y - s, s * 0.16, s);
          ctx.beginPath();
          ctx.arc(x, y - s * 1.25, s * 0.62, 0, TAU);
          ctx.arc(x - s * 0.4, y - s * 0.95, s * 0.45, 0, TAU);
          ctx.arc(x + s * 0.42, y - s * 0.98, s * 0.48, 0, TAU);
          ctx.fill();
        }
      }
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W + 8; x += 8) ctx.lineTo(x, yAt(x));
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    // soft lighter rim along the top of the hills
    ctx.strokeStyle = shade(color, 0.18);
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x <= W + 8; x += 8) ctx.lineTo(x, yAt(x) + 2);
    ctx.stroke();
  }

  // ---- terrain -------------------------------------------------------------
  function terrain() {
    const x0 = cam.x, x1 = cam.x + W / cam.ppm;
    const p = cam.ppm;
    const step = Math.max(0.25, 6 / p);
    const cx = (x0 + x1) / 2;
    const pts = [];
    for (let x = x0 - step; x <= x1 + step; x += step) pts.push([x, sx(x), sy(World.ground(x))]);

    const ground = World.color(cx, 'ground');
    const grass = World.color(cx, 'grass');
    ctx.beginPath();
    ctx.moveTo(-10, H + 10);
    for (const q of pts) ctx.lineTo(q[1], q[2]);
    ctx.lineTo(W + 10, H + 10);
    ctx.closePath();
    ctx.fillStyle = ground;
    ctx.fill();
    ctx.save();
    ctx.clip();
    if (dirt && dirt.setTransform) {
      dirt.setTransform(new DOMMatrix([1, 0, 0, 1, sx(0) % 96, sy(0) % 96]));
      ctx.fillStyle = dirt;
      ctx.fillRect(0, 0, W, H);
    }
    // deeper soil is darker
    const top = sy(World.ground(cx));
    const dg = ctx.createLinearGradient(0, top, 0, top + p * 7);
    dg.addColorStop(0, 'rgba(0,0,0,0)');
    dg.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = dg;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    // grass / snow / sand band with a scalloped lower edge
    const d = Math.max(6, p * 0.42);
    ctx.beginPath();
    pts.forEach((q, i) => (i ? ctx.lineTo(q[1], q[2]) : ctx.moveTo(q[1], q[2])));
    for (let i = pts.length - 1; i >= 0; i--) {
      const q = pts[i];
      ctx.lineTo(q[1], q[2] + d + Math.sin(q[0] * 3.1) * d * 0.28 + d * 0.15);
    }
    ctx.closePath();
    ctx.fillStyle = grass;
    ctx.fill();
    ctx.strokeStyle = shade(grass, -0.3);
    ctx.lineWidth = Math.max(1.5, lw() * 0.6);
    ctx.beginPath();
    pts.forEach((q, i) => {
      const y = q[2] + d + Math.sin(q[0] * 3.1) * d * 0.28 + d * 0.15;
      i ? ctx.lineTo(q[1], y) : ctx.moveTo(q[1], y);
    });
    ctx.stroke();
    // highlight just under the surface
    ctx.strokeStyle = shade(grass, 0.3);
    ctx.lineWidth = Math.max(1.5, d * 0.18);
    ctx.beginPath();
    pts.forEach((q, i) => (i ? ctx.lineTo(q[1], q[2] + d * 0.25) : ctx.moveTo(q[1], q[2] + d * 0.25)));
    ctx.stroke();
    // tufts
    ctx.fillStyle = shade(grass, -0.18);
    const ts = Math.max(4, p * 0.28);
    for (let i = Math.floor(x0 / 0.8); i <= Math.ceil(x1 / 0.8); i++) {
      if (World.hash(i * 13 + 5) > 0.45) continue;
      const x = i * 0.8 + World.hash(i) * 0.5;
      const gx = sx(x), gy = sy(World.ground(x)) + 1;
      ctx.beginPath();
      ctx.moveTo(gx - ts * 0.5, gy);
      ctx.lineTo(gx - ts * 0.35, gy - ts * 0.7);
      ctx.lineTo(gx - ts * 0.1, gy - ts * 0.15);
      ctx.lineTo(gx + ts * 0.05, gy - ts);
      ctx.lineTo(gx + ts * 0.2, gy - ts * 0.15);
      ctx.lineTo(gx + ts * 0.45, gy - ts * 0.6);
      ctx.lineTo(gx + ts * 0.5, gy);
      ctx.fill();
    }
    // ink line on the surface
    ctx.beginPath();
    pts.forEach((q, i) => (i ? ctx.lineTo(q[1], q[2]) : ctx.moveTo(q[1], q[2])));
    ctx.lineWidth = lw();
    ctx.strokeStyle = INK;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  // ---- props on the ground -------------------------------------------------
  function decorations() {
    const x0 = cam.x - 3, x1 = cam.x + W / cam.ppm + 3;
    const p = cam.ppm;
    const L = lw() * 0.85;
    for (let i = Math.floor(x0 / 6); i <= Math.ceil(x1 / 6); i++) {
      if (i < 4) continue;
      if (World.hash(i * 7 + 1) > 0.55) continue;
      const x = i * 6 + World.hash(i) * 4;
      const b = World.biomeAt(x);
      const gx = sx(x), gy = sy(World.ground(x)) + 2;
      const s = (0.7 + World.hash(i + 3) * 0.7) * p;
      ctx.save();
      ctx.translate(gx, gy);
      switch (b.deco) {
        case 'flowers': {
          if (i % 3 === 0) {           // a round bush
            ctx.beginPath();
            ctx.arc(-s * 0.35, -s * 0.3, s * 0.38, Math.PI * 0.8, Math.PI * 1.9);
            ctx.arc(s * 0.05, -s * 0.55, s * 0.45, Math.PI * 1.05, Math.PI * 1.95);
            ctx.arc(s * 0.45, -s * 0.28, s * 0.35, Math.PI * 1.2, Math.PI * 2.2);
            ctx.closePath();
            ink('#4fa443', L);
            ctx.fillStyle = '#6cc25a';
            ctx.beginPath(); ctx.arc(-s * 0.1, -s * 0.65, s * 0.16, 0, TAU); ctx.fill();
            break;
          }
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * 0.12, -s * 0.5, 0, -s * 0.9);
          ctx.strokeStyle = INK; ctx.lineWidth = L + Math.max(1.5, s * 0.07); ctx.stroke();
          ctx.strokeStyle = '#3c8f34'; ctx.lineWidth = Math.max(1.5, s * 0.07); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(s * 0.14, -s * 0.4, s * 0.14, s * 0.06, -0.5, 0, TAU); ink('#4fa443', L * 0.7);
          const cols = ['#ffd23f', '#ff7eb6', '#ffffff', '#ff9a52'];
          const pc = cols[i % cols.length];
          for (let k = 0; k < 5; k++) {
            const a = k / 5 * TAU - Math.PI / 2;
            ctx.beginPath(); ctx.arc(Math.cos(a) * s * 0.17, -s * 0.9 + Math.sin(a) * s * 0.17, s * 0.13, 0, TAU);
            ink(pc, L * 0.7);
          }
          ctx.beginPath(); ctx.arc(0, -s * 0.9, s * 0.11, 0, TAU); ink('#8a5418', L * 0.7);
          break;
        }
        case 'cactus': {
          const g = '#58a845', hi = '#7cc865';
          const arm = (ax, ay, w, h) => { rr(ax, ay, w, h, w / 2); ink(g, L); };
          arm(-s * 0.5, -s * 1.15, s * 0.24, s * 0.58);
          arm(-s * 0.5, -s * 0.78, s * 0.42, s * 0.22);
          arm(s * 0.3, -s * 1.38, s * 0.24, s * 0.56);
          arm(s * 0.08, -s * 1.0, s * 0.44, s * 0.22);
          rr(-s * 0.17, -s * 1.65, s * 0.34, s * 1.65, s * 0.17); ink(g, L);
          ctx.strokeStyle = hi; ctx.lineWidth = Math.max(1, s * 0.05);
          ctx.beginPath(); ctx.moveTo(-s * 0.06, -s * 1.5); ctx.lineTo(-s * 0.06, -s * 0.1); ctx.stroke();
          ctx.fillStyle = '#ff7eb6';
          ctx.beginPath(); ctx.arc(0, -s * 1.68, s * 0.09, 0, TAU); ctx.fill();
          break;
        }
        case 'pines': {
          rr(-s * 0.09, -s * 0.45, s * 0.18, s * 0.45, 2); ink('#6b4428', L);
          for (let k = 0; k < 3; k++) {
            const by = -s * (0.35 + k * 0.45), wd = s * (0.62 - k * 0.14), ty = -s * (1.15 + k * 0.45);
            ctx.beginPath(); ctx.moveTo(-wd, by); ctx.lineTo(0, ty); ctx.lineTo(wd, by); ctx.closePath();
            ink('#2f7058', L);
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.moveTo(-wd * 0.42, ty + (by - ty) * 0.42); ctx.lineTo(0, ty + 1);
            ctx.lineTo(wd * 0.42, ty + (by - ty) * 0.42); ctx.lineTo(wd * 0.15, ty + (by - ty) * 0.32); ctx.lineTo(0, ty + (by - ty) * 0.45);
            ctx.lineTo(-wd * 0.18, ty + (by - ty) * 0.3); ctx.fill();
          }
          break;
        }
        case 'lollipops': {
          rr(-s * 0.06, -s * 1.3, s * 0.12, s * 1.3, s * 0.05); ink('#fff7ee', L);
          const c = ['#ff4f9a', '#8a6cff', '#2ec4b6', '#ffb020'][i % 4];
          ctx.beginPath(); ctx.arc(0, -s * 1.5, s * 0.42, 0, TAU); ink(c, L);
          ctx.save();
          ctx.beginPath(); ctx.arc(0, -s * 1.5, s * 0.42, 0, TAU); ctx.clip();
          ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(1.5, s * 0.08);
          ctx.beginPath();
          for (let a = 0; a < 11; a += 0.25) ctx.lineTo(Math.cos(a) * a * s * 0.037, -s * 1.5 + Math.sin(a) * a * s * 0.037);
          ctx.stroke();
          ctx.restore();
          break;
        }
        case 'craters': {
          ctx.beginPath(); ctx.ellipse(0, -1, s * 0.8, s * 0.2, 0, 0, TAU); ink('#3a3d52', L);
          ctx.fillStyle = '#2c2e40';
          ctx.beginPath(); ctx.ellipse(s * 0.06, 0, s * 0.62, s * 0.12, 0, 0, TAU); ctx.fill();
          if (i % 3 === 0) {          // a little rock
            ctx.beginPath(); ctx.moveTo(s * 0.9, 0); ctx.lineTo(s * 1.0, -s * 0.3); ctx.lineTo(s * 1.3, -s * 0.38); ctx.lineTo(s * 1.45, 0); ctx.closePath();
            ink('#8a8ea8', L);
          }
          break;
        }
        case 'crystals': {
          const c = ['#ff9af0', '#8ff3ff', '#c3a0ff'][i % 3];
          const shard = (bx, w, h, lean) => {
            ctx.beginPath(); ctx.moveTo(bx - w, 0); ctx.lineTo(bx - w * 0.8 + lean, -h * 0.85); ctx.lineTo(bx + lean, -h);
            ctx.lineTo(bx + w * 0.8 + lean, -h * 0.85); ctx.lineTo(bx + w, 0); ctx.closePath();
            ink(c, L);
            ctx.fillStyle = 'rgba(255,255,255,0.45)';
            ctx.beginPath(); ctx.moveTo(bx - w * 0.6, -2); ctx.lineTo(bx - w * 0.5 + lean, -h * 0.82); ctx.lineTo(bx + lean, -h * 0.95); ctx.lineTo(bx - w * 0.1, -2); ctx.fill();
          };
          shard(s * 0.45, s * 0.16, s * 0.75, s * 0.12);
          shard(0, s * 0.24, s * 1.3, -s * 0.05);
          break;
        }
      }
      ctx.restore();
    }
  }

  function signs(best) {
    const x0 = cam.x - 5, x1 = cam.x + W / cam.ppm + 5;
    const p = cam.ppm;
    const L = lw();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let d = Math.max(100, Math.ceil(x0 / 100) * 100); d <= x1; d += 100) {
      const x = sx(d), y = sy(World.ground(d)) + 2;
      rr(x - p * 0.09, y - p * 1.7, p * 0.18, p * 1.7, 2); ink('#8a5a32', L);
      ctx.save();
      ctx.translate(x, y - p * 1.95);
      ctx.rotate(Math.sin(d) * 0.05);
      rr(-p * 0.85, -p * 0.4, p * 1.7, p * 0.8, p * 0.12); ink('#d9a467', L);
      ctx.strokeStyle = '#b98249'; ctx.lineWidth = Math.max(1, p * 0.04);
      ctx.beginPath(); ctx.moveTo(-p * 0.75, 0); ctx.lineTo(p * 0.75, 0); ctx.stroke();
      ctx.fillStyle = '#5a3416';
      [-0.7, 0.7].forEach(k => { ctx.beginPath(); ctx.arc(p * k, -p * 0.26, Math.max(1, p * 0.04), 0, TAU); ctx.fill(); });
      ctx.fillStyle = '#4a2a10';
      ctx.font = `${Math.max(10, p * 0.42)}px ${FONT}`;
      ctx.fillText(`${d} m`, 0, p * 0.03);
      ctx.restore();
    }
    if (best > 15 && best >= x0 && best <= x1) {
      const x = sx(best), y = sy(World.ground(best)) + 2;
      rr(x - p * 0.06, y - p * 3.2, p * 0.12, p * 3.2, 2); ink('#e8e8f0', L * 0.8);
      ctx.beginPath(); ctx.arc(x, y - p * 3.25, p * 0.13, 0, TAU); ink('#ffd23f', L * 0.8);
      const wave = Math.sin(t * 5) * p * 0.12;
      ctx.beginPath();
      ctx.moveTo(x + p * 0.06, y - p * 3.05);
      ctx.quadraticCurveTo(x + p * 0.8, y - p * 3.05 + wave, x + p * 1.5, y - p * 2.95 + wave * 0.5);
      ctx.lineTo(x + p * 1.5, y - p * 2.25 + wave * 0.5);
      ctx.quadraticCurveTo(x + p * 0.8, y - p * 2.35 + wave, x + p * 0.06, y - p * 2.35);
      ctx.closePath();
      ink('#ff4762', L * 0.8);
      ctx.fillStyle = '#fff';
      ctx.font = `${Math.max(9, p * 0.34)}px ${FONT}`;
      ctx.fillText('BEST', x + p * 0.78, y - p * 2.66 + wave * 0.8);
    }
  }

  // ---- the cannon ----------------------------------------------------------
  function cannon() {
    const R = Run.R;
    const p = cam.ppm;
    const L = lw();
    const px = sx(Run.PIVOT.x), py = sy(Run.PIVOT.y);
    const a = R.angle * Math.PI / 180;
    // aim guide
    if (R.state === 'aim' || R.state === 'power') {
      for (let k = 1; k <= 7; k++) {
        const d = Run.CANNON_LEN + k * 0.9;
        ctx.globalAlpha = 1 - k * 0.1;
        ctx.beginPath();
        ctx.arc(px + Math.cos(a) * d * p, py - Math.sin(a) * d * p, Math.max(2.5, p * 0.11) * (1 - k * 0.07), 0, TAU);
        ink('#ffffff', Math.max(1.2, L * 0.6));
      }
      ctx.globalAlpha = 1;
    }
    const jitter = R.state === 'power' ? Math.sin(t * 60) * R.power * p * 0.03 : 0;
    const wy = sy(0.72), wr = p * 0.72;
    // carriage
    ctx.beginPath();
    ctx.moveTo(px - p * 1.45, sy(0.12));
    ctx.lineTo(px - p * 0.9, sy(1.05));
    ctx.lineTo(px + p * 0.75, sy(1.25));
    ctx.lineTo(px + p * 1.05, sy(0.45));
    ctx.closePath();
    ink('#9a6236', L);
    ctx.strokeStyle = '#7a4a24'; ctx.lineWidth = Math.max(1, p * 0.05);
    ctx.beginPath(); ctx.moveTo(px - p * 1.15, sy(0.55)); ctx.lineTo(px + p * 0.8, sy(0.8)); ctx.stroke();

    // barrel
    ctx.save();
    ctx.translate(px + jitter, py);
    ctx.rotate(-a);
    const Lb = Run.CANNON_LEN;
    ctx.beginPath(); ctx.arc(-p * 0.78, 0, p * 0.2, 0, TAU); ink('#3b4560', L);
    ctx.beginPath();
    ctx.moveTo(-p * 0.62, -p * 0.5);
    ctx.quadraticCurveTo(-p * 0.8, 0, -p * 0.62, p * 0.5);
    ctx.lineTo(p * (Lb - 0.2), p * 0.4);
    ctx.lineTo(p * (Lb - 0.2), -p * 0.4);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -p * 0.5, 0, p * 0.5);
    g.addColorStop(0, '#6c7a9c'); g.addColorStop(0.35, '#4a5677'); g.addColorStop(1, '#2c3450');
    ink(g, L);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = Math.max(1.5, p * 0.08);
    ctx.beginPath(); ctx.moveTo(-p * 0.35, -p * 0.3); ctx.lineTo(p * (Lb - 0.45), -p * 0.24); ctx.stroke();
    // muzzle and bands
    rr(p * (Lb - 0.32), -p * 0.56, p * 0.42, p * 1.12, p * 0.12); ink('#5a6788', L);
    ctx.fillStyle = '#20263b';
    ctx.beginPath(); ctx.ellipse(p * (Lb + 0.1), 0, p * 0.1, p * 0.34, 0, 0, TAU); ctx.fill();
    rr(p * 0.3, -p * 0.53, p * 0.26, p * 1.06, p * 0.06); ink('#ffbf3a', L);
    rr(p * (Lb - 0.75), -p * 0.45, p * 0.2, p * 0.9, p * 0.05); ink('#ffbf3a', L);
    ctx.restore();

    // wheel
    ctx.beginPath(); ctx.arc(px, wy, wr, 0, TAU); ink('#b5783f', L);
    ctx.beginPath(); ctx.arc(px, wy, wr * 0.72, 0, TAU);
    ctx.fillStyle = '#8a5a30'; ctx.fill();
    ctx.strokeStyle = '#c98d50'; ctx.lineWidth = Math.max(2, p * 0.11);
    const spin = R.state === 'power' ? t * 0.5 : 0;
    for (let k = 0; k < 4; k++) {
      const wa = k * Math.PI / 4 + spin;
      ctx.beginPath();
      ctx.moveTo(px - Math.cos(wa) * wr * 0.72, wy - Math.sin(wa) * wr * 0.72);
      ctx.lineTo(px + Math.cos(wa) * wr * 0.72, wy + Math.sin(wa) * wr * 0.72);
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(px, wy, wr * 0.72, 0, TAU); ctx.strokeStyle = INK; ctx.lineWidth = L * 0.7; ctx.stroke();
    ctx.beginPath(); ctx.arc(px, wy, wr * 0.2, 0, TAU); ink('#ffbf3a', L * 0.8);
  }

  // ---- course objects ------------------------------------------------------
  function seedShape(s) {
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.55, -s * 0.85, s * 0.95, s * 0.35, 0, s);
    ctx.bezierCurveTo(-s * 0.95, s * 0.35, -s * 0.55, -s * 0.85, 0, -s);
    ctx.closePath();
  }

  function objects() {
    const p = cam.ppm;
    const L = lw();
    const x0 = cam.x - 4, x1 = cam.x + W / cam.ppm + 4;
    const starWorld = World.starAlpha(cam.x + W / cam.ppm / 2) > 0.5;
    for (const o of World.objects) {
      if (o.x < x0 - (o.w || 0) || o.x > x1) continue;
      switch (o.type) {
        case 'mud': {
          ctx.beginPath();
          const st = 0.3;
          for (let x = o.x; x <= o.x + o.w; x += st) ctx.lineTo(sx(x), sy(World.ground(x) + 0.16 + Math.sin(x * 3 + t * 2) * 0.04));
          for (let x = o.x + o.w; x >= o.x; x -= st) ctx.lineTo(sx(x), sy(World.ground(x) - 0.22));
          ctx.closePath();
          ink('#5e3a1c', L);
          ctx.strokeStyle = '#7d5230'; ctx.lineWidth = Math.max(1.5, p * 0.06);
          ctx.beginPath();
          for (let x = o.x + 0.4; x <= o.x + o.w - 0.4; x += st) ctx.lineTo(sx(x), sy(World.ground(x) + 0.08 + Math.sin(x * 3 + t * 2) * 0.04));
          ctx.stroke();
          for (let k = 0; k < 3; k++) {
            const bx = o.x + o.w * (0.2 + k * 0.3);
            const br = Math.max(1.5, p * 0.08 * (1 + Math.sin(t * 3 + k)));
            ctx.beginPath(); ctx.arc(sx(bx), sy(World.ground(bx) + 0.22), br, 0, TAU);
            ink('#7d5230', Math.max(1, L * 0.5));
          }
          break;
        }
        case 'tramp': {
          const gy = World.ground(o.x);
          const sq = (o.boing || 0) * Math.sin((1 - (o.boing || 0)) * 20) * 0.25;
          const top = sy(gy + 0.75 - sq);
          const base = sy(gy) + 2;
          // legs
          [-1.25, 1.25].forEach(k => {
            ctx.beginPath(); ctx.moveTo(sx(o.x + k), base); ctx.lineTo(sx(o.x + k * 1.08), top);
            ctx.strokeStyle = INK; ctx.lineWidth = Math.max(3, p * 0.16) + L; ctx.stroke();
            ctx.strokeStyle = '#4b5a80'; ctx.lineWidth = Math.max(3, p * 0.16); ctx.stroke();
          });
          // springs
          ctx.strokeStyle = '#c9d2e8'; ctx.lineWidth = Math.max(1.5, p * 0.06);
          for (let k = -0.6; k <= 0.61; k += 0.6) {
            ctx.beginPath();
            const zx = sx(o.x + k), n = 5, h = top - (base - p * 0.1);
            for (let z = 0; z <= n; z++) ctx.lineTo(zx + (z % 2 ? p * 0.12 : -p * 0.12), base - p * 0.1 + (h * z) / n);
            ctx.stroke();
          }
          // frame and mat
          rr(sx(o.x - 1.6), top - p * 0.3, p * 3.2, p * 0.36, p * 0.16); ink('#ff4762', L);
          ctx.fillStyle = '#fff';
          for (let k = 0; k < 4; k++) rr(sx(o.x - 1.25 + k * 0.72), top - p * 0.24, p * 0.3, p * 0.24, p * 0.05), ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = L;
          rr(sx(o.x - 1.6), top - p * 0.3, p * 3.2, p * 0.36, p * 0.16); ctx.stroke();
          break;
        }
        case 'seed': {
          const x = sx(o.x), y = sy(o.y + Math.sin(t * 2.5 + o.x) * 0.06);
          const s = Math.max(6, p * 0.3) * (o.gold ? 1.35 : 1);
          const spin = Math.cos(t * 2.5 + o.x * 0.7);
          if (o.gold) {
            ctx.fillStyle = 'rgba(255,230,120,0.35)';
            ctx.beginPath(); ctx.arc(x, y, s * 1.7, 0, TAU); ctx.fill();
          }
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(0.45);
          ctx.scale(0.7 + 0.3 * Math.abs(spin), 1);
          seedShape(s);
          ink(o.gold ? '#ffcf3a' : '#3a3442', Math.max(1.3, L * 0.7));
          ctx.save();
          seedShape(s);
          ctx.clip();
          ctx.strokeStyle = o.gold ? '#fff2a8' : '#e9e2d6';
          ctx.lineWidth = Math.max(1, s * 0.16);
          for (const k of [-0.36, 0.36]) {
            ctx.beginPath(); ctx.moveTo(k * s * 0.3, -s); ctx.quadraticCurveTo(k * s * 1.5, 0, k * s * 0.6, s); ctx.stroke();
          }
          ctx.restore();
          ctx.restore();
          break;
        }
        case 'ring': {
          const x = sx(o.x), y = sy(o.y);
          const rx = p * 0.6, ry = p * 1.85;
          ctx.save();
          ctx.globalAlpha = o.used ? 0.3 : 1;
          ctx.lineWidth = Math.max(4, p * 0.26) + L * 2;
          ctx.strokeStyle = INK;
          ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.stroke();
          ctx.lineWidth = Math.max(4, p * 0.26);
          ctx.strokeStyle = '#34d6ff';
          ctx.stroke();
          ctx.lineWidth = Math.max(1, p * 0.07);
          ctx.strokeStyle = '#c9f6ff';
          ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, Math.PI * 0.6, Math.PI * 1.35); ctx.stroke();
          if (!o.used) {
            const c = p * 0.3, off = ((t * 2) % 1) * p * 0.2;
            for (const k of [-1, 1]) {
              ctx.beginPath();
              ctx.moveTo(x - c * 0.4 + off, y + k * p * 0.55 - c);
              ctx.lineTo(x + c * 0.5 + off, y + k * p * 0.55);
              ctx.lineTo(x - c * 0.4 + off, y + k * p * 0.55 + c);
              ctx.strokeStyle = INK; ctx.lineWidth = Math.max(3, p * 0.12) + L; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
              ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(3, p * 0.12); ctx.stroke();
            }
          }
          ctx.restore();
          break;
        }
        case 'balloon': {
          if (o.popped) break;
          const x = sx(o.x), y = sy(o.y + Math.sin(o.ph * 2) * 0.3);
          const r = Math.max(8, p * 0.75);
          ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, L * 0.45);
          ctx.beginPath(); ctx.moveTo(x, y + r * 1.05); ctx.bezierCurveTo(x + r * 0.4, y + r * 1.6, x - r * 0.3, y + r * 2.1, x + r * 0.05, y + r * 2.7); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x - r * 0.16, y + r * 1.15); ctx.lineTo(x, y + r * 0.95); ctx.lineTo(x + r * 0.16, y + r * 1.15); ctx.closePath();
          ink(o.color, L * 0.7);
          ctx.beginPath();
          ctx.moveTo(x, y + r);
          ctx.bezierCurveTo(x - r * 1.15, y + r * 0.6, x - r, y - r * 1.05, x, y - r);
          ctx.bezierCurveTo(x + r, y - r * 1.05, x + r * 1.15, y + r * 0.6, x, y + r);
          ctx.closePath();
          ink(o.color, L);
          ctx.fillStyle = 'rgba(255,255,255,0.6)';
          ctx.beginPath(); ctx.ellipse(x - r * 0.38, y - r * 0.38, r * 0.14, r * 0.28, 0.5, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(0,0,0,0.12)';
          ctx.beginPath(); ctx.ellipse(x + r * 0.35, y + r * 0.3, r * 0.3, r * 0.45, 0.3, 0, TAU); ctx.fill();
          break;
        }
        case 'bird': {
          const x = sx(o.x), y = sy(o.y);
          const s = Math.max(9, p * 0.55);
          ctx.save();
          ctx.translate(x, y);
          if (o.hit) ctx.rotate(Math.sin(t * 20) * 0.5);
          if (starWorld) {
            ctx.beginPath(); ctx.arc(0, -s * 0.22, s * 0.48, Math.PI, TAU); ctx.closePath(); ink('rgba(160,245,255,0.85)', L * 0.8);
            ctx.beginPath(); ctx.arc(0, -s * 0.3, s * 0.18, 0, TAU); ink('#8ce06a', L * 0.6);
            ctx.beginPath(); ctx.ellipse(0, 0, s * 1.15, s * 0.36, 0, 0, TAU); ink('#c3c9dc', L * 0.8);
            for (let k = -1; k <= 1; k++) {
              ctx.beginPath(); ctx.arc(k * s * 0.6, s * 0.04, s * 0.11, 0, TAU);
              ink(['#ff5a5f', '#ffd23f', '#7ddc5a'][(Math.floor(t * 4) + k + 3) % 3], L * 0.5);
            }
          } else {
            const flap = Math.sin(o.ph);
            // tail
            ctx.beginPath(); ctx.moveTo(s * 0.6, -s * 0.05); ctx.lineTo(s * 1.05, -s * 0.3); ctx.lineTo(s * 1.0, s * 0.15); ctx.closePath(); ink('#3a78d4', L * 0.8);
            // body
            ctx.beginPath(); ctx.ellipse(0, 0, s * 0.72, s * 0.55, 0, 0, TAU); ink('#4f9bff', L * 0.8);
            ctx.fillStyle = '#cfe6ff';
            ctx.beginPath(); ctx.ellipse(-s * 0.1, s * 0.25, s * 0.42, s * 0.24, 0, 0, TAU); ctx.fill();
            // wing
            ctx.beginPath(); ctx.moveTo(-s * 0.1, -s * 0.05);
            ctx.quadraticCurveTo(s * 0.3, -s * 0.05 - flap * s * 0.8, s * 0.55, -flap * s * 0.55);
            ctx.quadraticCurveTo(s * 0.35, s * 0.15, -s * 0.1, -s * 0.05);
            ink('#3a78d4', L * 0.8);
            // face
            ctx.beginPath(); ctx.moveTo(-s * 0.66, -s * 0.08); ctx.lineTo(-s * 1.05, s * 0.04); ctx.lineTo(-s * 0.64, s * 0.16); ctx.closePath(); ink('#ffb020', L * 0.7);
            ctx.beginPath(); ctx.arc(-s * 0.36, -s * 0.16, s * 0.15, 0, TAU); ink('#ffffff', L * 0.5);
            ctx.fillStyle = INK;
            ctx.beginPath(); ctx.arc(-s * 0.4, -s * 0.16, s * 0.075, 0, TAU); ctx.fill();
            if (o.hit) {
              ctx.fillStyle = '#ffe04a';
              star(-s * 0.1, -s * 0.85, s * 0.18);
              star(s * 0.35, -s * 0.75, s * 0.13);
            }
          }
          ctx.restore();
          break;
        }
      }
    }
  }

  // ---- the hamster ---------------------------------------------------------
  /** Draws the ball (with the hamster inside) centred at x,y with radius r. Used by the game and the skin previews. */
  function drawBall(x, y, r, rot, sk, { wow = false, tilt = 0 } = {}) {
    const L = clamp(r * 0.09, 1.6, 4);
    // ball back
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = sk.ball; ctx.fill();

    ctx.save();
    ctx.translate(x, y + r * 0.1);
    ctx.rotate(tilt);
    const fr = r * 0.6;
    const fur = sk.fur, furDark = shade(fur, -0.22);
    // feet
    [-1, 1].forEach(k => { ctx.beginPath(); ctx.ellipse(k * fr * 0.38, fr * 0.9, fr * 0.2, fr * 0.12, 0, 0, TAU); ink('#ffc2a6', L * 0.7); });
    // ears
    [-1, 1].forEach(k => {
      ctx.beginPath(); ctx.arc(k * fr * 0.6, -fr * 0.72, fr * 0.3, 0, TAU); ink(fur, L * 0.8);
      ctx.fillStyle = '#ff9fb4';
      ctx.beginPath(); ctx.arc(k * fr * 0.6, -fr * 0.7, fr * 0.16, 0, TAU); ctx.fill();
    });
    // body
    ctx.beginPath(); ctx.ellipse(0, 0, fr, fr * 0.95, 0, 0, TAU); ink(fur, L);
    ctx.save();
    ctx.beginPath(); ctx.ellipse(0, 0, fr, fr * 0.95, 0, 0, TAU); ctx.clip();
    ctx.fillStyle = furDark;
    ctx.beginPath(); ctx.ellipse(fr * 0.45, fr * 0.5, fr * 0.9, fr * 0.75, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff5e6';
    ctx.beginPath(); ctx.ellipse(0, fr * 0.42, fr * 0.62, fr * 0.58, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = shade(fur, 0.25);
    ctx.beginPath(); ctx.ellipse(0, -fr * 0.62, fr * 0.16, fr * 0.3, 0, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.ellipse(0, 0, fr, fr * 0.95, 0, 0, TAU);
    ctx.strokeStyle = INK; ctx.lineWidth = L; ctx.stroke();
    // eyes
    const er = fr * (wow ? 0.17 : 0.14);
    [-1, 1].forEach(k => {
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.ellipse(k * fr * 0.34, -fr * 0.16, er, er * 1.12, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(k * fr * 0.34 - er * 0.3, -fr * 0.16 - er * 0.38, er * 0.42, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(k * fr * 0.34 + er * 0.35, -fr * 0.16 + er * 0.35, er * 0.18, 0, TAU); ctx.fill();
    });
    // cheeks
    ctx.fillStyle = 'rgba(255,110,140,0.45)';
    [-1, 1].forEach(k => { ctx.beginPath(); ctx.ellipse(k * fr * 0.6, fr * 0.1, fr * 0.17, fr * 0.11, 0, 0, TAU); ctx.fill(); });
    // nose, mouth, teeth
    ctx.beginPath(); ctx.ellipse(0, fr * 0.04, fr * 0.09, fr * 0.065, 0, 0, TAU); ink('#ff6f8e', L * 0.5);
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, L * 0.6);
    if (wow) {
      ctx.beginPath(); ctx.ellipse(0, fr * 0.28, fr * 0.11, fr * 0.14, 0, 0, TAU);
      ctx.fillStyle = '#7a2a3a'; ctx.fill(); ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-fr * 0.16, fr * 0.14); ctx.quadraticCurveTo(-fr * 0.08, fr * 0.24, 0, fr * 0.12);
      ctx.quadraticCurveTo(fr * 0.08, fr * 0.24, fr * 0.16, fr * 0.14);
      ctx.stroke();
      ctx.beginPath(); rr(-fr * 0.06, fr * 0.16, fr * 0.12, fr * 0.1, fr * 0.02); ink('#ffffff', Math.max(0.8, L * 0.4));
    }
    // paws
    [-1, 1].forEach(k => { ctx.beginPath(); ctx.ellipse(k * fr * 0.28, fr * 0.58, fr * 0.12, fr * 0.1, 0, 0, TAU); ink('#ffc2a6', L * 0.6); });
    ctx.restore();

    // ball pattern (rotates with the ball)
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
    ctx.translate(x, y);
    ctx.rotate(-rot);
    ballPattern(r, sk);
    ctx.restore();

    // shading, rim and shine
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
    ctx.strokeStyle = 'rgba(0,0,30,0.14)';
    ctx.lineWidth = r * 0.3;
    ctx.beginPath(); ctx.arc(x - r * 0.12, y - r * 0.12, r * 1.08, Math.PI * -0.1, Math.PI * 0.85); ctx.stroke();
    ctx.restore();
    ctx.beginPath(); ctx.arc(x, y, r - L * 0.9, 0, TAU);
    ctx.strokeStyle = sk.rim; ctx.lineWidth = Math.max(2, r * 0.08); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    ctx.strokeStyle = INK; ctx.lineWidth = L; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(2, r * 0.11); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, y, r * 0.74, Math.PI * 1.12, Math.PI * 1.42); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(x - r * 0.18, y - r * 0.8, Math.max(1.5, r * 0.06), 0, TAU); ctx.fill();
  }

  function ballPattern(r, sk) {
    switch (sk.pattern) {
      case 'stripes':
        ctx.strokeStyle = 'rgba(30,110,40,0.55)'; ctx.lineWidth = r * 0.16;
        for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.ellipse(0, 0, Math.abs(k) * r * 0.35 + 0.1, r * 1.05, 0, 0, TAU); ctx.stroke(); }
        break;
      case 'dots':
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        [[-0.5, -0.4], [0.45, -0.5], [0.1, 0.55], [-0.6, 0.4], [0.65, 0.2]].forEach(([a, c]) => { ctx.beginPath(); ctx.arc(a * r, c * r, r * 0.12, 0, TAU); ctx.fill(); });
        break;
      case 'stars':
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        for (let k = 0; k < 10; k++) star((World.hash(k) - 0.5) * r * 1.8, (World.hash(k + 40) - 0.5) * r * 1.8, r * (k % 3 ? 0.04 : 0.07));
        break;
      case 'disco':
        for (let gx = -1; gx < 1; gx += 0.25) {
          for (let gy = -1; gy < 1; gy += 0.25) {
            ctx.fillStyle = `rgba(255,255,255,${(0.1 + 0.4 * Math.abs(Math.sin((gx * 7 + gy * 5) + t * 4))).toFixed(2)})`;
            ctx.fillRect(gx * r + 1, gy * r + 1, r * 0.25 - 2, r * 0.25 - 2);
          }
        }
        break;
      default:
        ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = Math.max(1, r * 0.05);
        ctx.beginPath(); ctx.ellipse(0, 0, r * 0.35, r, 0, 0, TAU); ctx.stroke();
    }
  }

  function hamster() {
    const R = Run.R, b = R.ball;
    const p = cam.ppm;
    const x = sx(b.x), y = sy(b.y);
    const r = Math.max(13, Run.RADIUS * p);
    const L = clamp(r * 0.09, 1.6, 4);
    const speed = Math.hypot(b.vx, b.vy);

    if (R.boosting) {
      const fl = r * (1.3 + Math.random() * 0.5);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(0.62, 0.8));
      ctx.beginPath();
      ctx.moveTo(-r * 1.05, -r * 0.32);
      ctx.quadraticCurveTo(-r - fl * 0.6, -r * 0.4, -r - fl, 0);
      ctx.quadraticCurveTo(-r - fl * 0.6, r * 0.4, -r * 1.05, r * 0.32);
      ctx.closePath();
      ink('#ff8a2a', L * 0.8);
      ctx.fillStyle = '#ffe36a';
      ctx.beginPath();
      ctx.moveTo(-r * 1.05, -r * 0.17);
      ctx.quadraticCurveTo(-r - fl * 0.4, -r * 0.2, -r - fl * 0.65, 0);
      ctx.quadraticCurveTo(-r - fl * 0.4, r * 0.2, -r * 1.05, r * 0.17);
      ctx.fill();
      rr(-r * 1.2, -r * 0.3, r * 0.5, r * 0.6, r * 0.12); ink('#9aa4bb', L * 0.8);
      ctx.restore();
    }
    if (R.gliding) {
      const cy = y - r * 3.2;
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, L * 0.45);
      ctx.beginPath();
      ctx.moveTo(x - r * 1.9, cy); ctx.lineTo(x - r * 0.5, y - r * 0.6);
      ctx.moveTo(x + r * 1.9, cy); ctx.lineTo(x + r * 0.5, y - r * 0.6);
      ctx.moveTo(x - r * 0.65, cy - r * 0.2); ctx.lineTo(x - r * 0.2, y - r * 0.95);
      ctx.moveTo(x + r * 0.65, cy - r * 0.2); ctx.lineTo(x + r * 0.2, y - r * 0.95);
      ctx.stroke();
      const cols = ['#ff5a5f', '#fff6e8', '#ff5a5f', '#fff6e8', '#ff5a5f'];
      for (let k = 0; k < 5; k++) {
        ctx.beginPath();
        ctx.ellipse(x, cy, r * 2, r * 1.3, 0, Math.PI + (k / 5) * Math.PI, Math.PI + ((k + 1) / 5) * Math.PI);
        ctx.lineTo(x, cy);
        ctx.fillStyle = cols[k];
        ctx.fill();
      }
      ctx.beginPath();
      ctx.ellipse(x, cy, r * 2, r * 1.3, 0, Math.PI, TAU);
      for (let k = 5; k >= 0; k--) ctx.quadraticCurveTo(x - r * 2 + (k + 0.5) * r * 0.8, cy + r * 0.25, x - r * 2 + k * r * 0.8, cy);
      ctx.strokeStyle = INK; ctx.lineWidth = L * 0.8; ctx.stroke();
    }
    // soft contact shadow when near the ground
    const gh = b.y - Run.RADIUS - World.ground(b.x);
    if (gh < 6) {
      ctx.fillStyle = `rgba(0,0,0,${(0.22 * (1 - gh / 6)).toFixed(3)})`;
      ctx.beginPath(); ctx.ellipse(x, sy(World.ground(b.x)) + 1, r * (1 - gh / 12), r * 0.22, 0, 0, TAU); ctx.fill();
    }
    const wow = R.state === 'flight' && (speed > 35 || R.boosting);
    const tilt = clamp(b.vx * 0.01, -0.25, 0.25) + Math.sin(t * 3) * 0.05;
    drawBall(x, y, r, b.rot, skin, { wow, tilt });
  }

  /** Paint a skin preview (ball + hamster) into a small canvas. */
  function drawBallPreview(canvas, sk) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = canvas.clientWidth || 64;
    canvas.width = canvas.height = Math.round(size * dpr);
    const saved = ctx;
    ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    drawBall(size / 2, size / 2, size * 0.43, 0.3, sk, {});
    ctx = saved;
  }

  // ---- particles & text ----------------------------------------------------
  function drawParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const q = particles[i];
      q.life += dt;
      if (q.life >= q.max) { particles.splice(i, 1); continue; }
      q.vy -= q.grav * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      ctx.globalAlpha = 1 - q.life / q.max;
      ctx.fillStyle = q.color;
      ctx.beginPath(); ctx.arc(sx(q.x), sy(q.y), Math.max(1.5, q.size * cam.ppm), 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      f.life += dt;
      if (f.life > 1.1) { floats.splice(i, 1); continue; }
      const pop = f.life < 0.12 ? 0.6 + f.life / 0.12 * 0.5 : 1.1 - Math.min(0.1, (f.life - 0.12));
      const y = sy(f.y) - f.life * 55;
      ctx.globalAlpha = 1 - Math.pow(f.life / 1.1, 3);
      ctx.font = `${Math.round(f.size * pop)}px ${FONT}`;
      ctx.lineWidth = Math.max(4, f.size * 0.24);
      ctx.strokeStyle = INK;
      ctx.strokeText(f.text, sx(f.x), y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, sx(f.x), y);
    }
    ctx.globalAlpha = 1;
  }

  function speedLines() {
    const R = Run.R;
    if (R.state !== 'flight') return;
    const sp = Math.hypot(R.ball.vx, R.ball.vy);
    if (sp < 40) return;
    const a = clamp((sp - 40) / 60, 0, 0.45);
    ctx.strokeStyle = `rgba(255,255,255,${a.toFixed(2)})`;
    ctx.lineCap = 'round';
    for (let k = 0; k < 10; k++) {
      const y = World.hash(k + Math.floor(t * 12) * 13) * H;
      const x = World.hash(k * 3 + Math.floor(t * 12)) * W;
      ctx.lineWidth = 1.5 + (k % 3);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 60 - sp, y); ctx.stroke();
    }
  }

  function frame(dt, best) {
    t += dt;
    updateCamera(dt, false);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (shakeAmt > 0.2) {
      ctx.translate((Math.random() - 0.5) * shakeAmt, (Math.random() - 0.5) * shakeAmt);
      shakeAmt *= Math.pow(0.02, dt);
    }
    sky();
    parallax();
    terrain();
    decorations();
    signs(best);
    objects();
    cannon();
    hamster();
    drawParticles(dt);
    speedLines();
  }

  return {
    init, frame, burst, floatText, shake, setSkin, resize, updateCamera, drawBallPreview,
    toScreen: (x, y) => ({ x: sx(x), y: sy(y) }),
    get size() { return { W, H }; },
  };
})();
