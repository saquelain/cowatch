'use strict';
/* Everything drawn on the canvas: camera, sky, parallax, terrain, objects, the hamster and effects. */
const Render = (() => {
  const TAU = Math.PI * 2;
  let cv, ctx, W = 1, H = 1, DPR = 1, t = 0;
  const cam = { x: -4, y: -2, ppm: 40 };
  const particles = [];
  const floats = [];
  let shakeAmt = 0;
  let skin = SKINS[0];

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sx = x => (x - cam.x) * cam.ppm;
  const sy = y => H - (y - cam.y) * cam.ppm;

  function init(canvas) {
    cv = canvas;
    ctx = cv.getContext('2d');
    resize();
    if (window.ResizeObserver) new ResizeObserver(resize).observe(cv.parentElement);
    else window.addEventListener('resize', resize);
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

  // ---- drawing helpers -----------------------------------------------------
  function sky() {
    const cx = cam.x + W / cam.ppm / 2;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, World.color(cx, 'skyTop'));
    g.addColorStop(1, World.color(cx, 'skyBot'));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const sa = World.starAlpha(cx);
    if (sa > 0) {
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 120; i++) {
        const px = ((World.hash(i) * W * 3 - cam.x * 2) % W + W) % W;
        const py = World.hash(i + 500) * H * 0.75;
        ctx.globalAlpha = sa * (0.4 + 0.6 * Math.abs(Math.sin(t * (0.5 + World.hash(i + 99)) + i)));
        ctx.fillRect(px, py, 1.6, 1.6);
      }
      ctx.globalAlpha = 1;
      // a big planet hanging in space
      ctx.globalAlpha = sa;
      const pr = Math.min(W, H) * 0.09;
      const px = W * 0.8, py = H * 0.2;
      const pg = ctx.createRadialGradient(px - pr * 0.3, py - pr * 0.3, pr * 0.1, px, py, pr);
      pg.addColorStop(0, '#9fe0ff'); pg.addColorStop(0.6, '#3a7bd5'); pg.addColorStop(1, '#1a2f6a');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,220,180,0.6)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(px, py, pr * 1.6, pr * 0.35, -0.35, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (sa < 1) {
      // sun
      ctx.globalAlpha = 1 - sa;
      const r = Math.min(W, H) * 0.07;
      const x = W * 0.82, y = H * 0.17;
      const sg = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 3);
      sg.addColorStop(0, 'rgba(255,250,210,0.9)'); sg.addColorStop(0.3, 'rgba(255,240,170,0.35)'); sg.addColorStop(1, 'rgba(255,240,170,0)');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(x, y, r * 3, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff5c8';
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      // clouds
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      const span = W + 400;
      for (let i = 0; i < 7; i++) {
        const base = World.hash(i + 31) * span;
        const x2 = ((base - cam.x * 3 - t * 6 * (1 + i % 3)) % span + span) % span - 200;
        const y2 = H * (0.08 + World.hash(i + 77) * 0.35);
        const s = 0.6 + World.hash(i + 13) * 0.8;
        cloud(x2, y2, s * Math.min(W, H) * 0.06);
      }
      ctx.globalAlpha = 1;
    }
  }

  function cloud(x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.arc(x + r * 0.9, y - r * 0.35, r * 0.8, 0, TAU);
    ctx.arc(x + r * 1.8, y, r * 0.9, 0, TAU);
    ctx.arc(x + r * 0.9, y + r * 0.2, r * 0.9, 0, TAU);
    ctx.fill();
  }

  function parallax() {
    const cx = cam.x + W / cam.ppm / 2;
    const gC = World.ground(cx) - 2.6;
    const lift = clamp((cam.y - gC) * 2.2, 0, H * 0.6);
    // far mountains
    layer(World.color(cx, 'far'), H * 0.58 + lift, H * 0.22, cam.x * 4, 0.006, 0.017);
    // mid hills
    layer(World.color(cx, 'mid'), H * 0.72 + lift * 1.4, H * 0.12, cam.x * 11, 0.011, 0.031);
  }
  function layer(color, baseY, amp, off, f1, f2) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W + 8; x += 8) {
      const u = x + off;
      const y = baseY - amp * (0.55 * Math.sin(u * f1) + 0.3 * Math.sin(u * f2 + 1.7) + 0.15 * Math.sin(u * f2 * 2.3 + 0.4));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }

  function terrain() {
    const x0 = cam.x, x1 = cam.x + W / cam.ppm;
    const step = Math.max(0.25, 6 / cam.ppm);
    const cx = (x0 + x1) / 2;
    ctx.beginPath();
    ctx.moveTo(0, H + 10);
    for (let x = x0 - step; x <= x1 + step; x += step) ctx.lineTo(sx(x), sy(World.ground(x)));
    ctx.lineTo(W + 10, H + 10);
    ctx.closePath();
    ctx.fillStyle = World.color(cx, 'ground');
    ctx.fill();
    // soil stripes
    ctx.save();
    ctx.clip();
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = '#000';
    for (let k = 1; k < 6; k++) {
      ctx.beginPath();
      for (let x = x0 - step; x <= x1 + step; x += step * 2) {
        const y = sy(World.ground(x) - k * 1.6);
        if (x === x0 - step) ctx.moveTo(sx(x), y); else ctx.lineTo(sx(x), y);
      }
      ctx.lineWidth = Math.max(2, cam.ppm * 0.25);
      ctx.strokeStyle = '#000';
      ctx.stroke();
    }
    ctx.restore();
    // grass top
    ctx.beginPath();
    for (let x = x0 - step; x <= x1 + step; x += step) {
      const px = sx(x), py = sy(World.ground(x));
      if (x === x0 - step) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.lineWidth = Math.max(5, cam.ppm * 0.45);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = World.color(cx, 'grass');
    ctx.stroke();
  }

  function decorations() {
    const x0 = cam.x - 3, x1 = cam.x + W / cam.ppm + 3;
    const p = cam.ppm;
    for (let i = Math.floor(x0 / 6); i <= Math.ceil(x1 / 6); i++) {
      if (i < 4) continue;
      if (World.hash(i * 7 + 1) > 0.55) continue;
      const x = i * 6 + World.hash(i) * 4;
      const b = World.biomeAt(x);
      const gx = sx(x), gy = sy(World.ground(x));
      const s = (0.7 + World.hash(i + 3) * 0.7) * p;
      ctx.save();
      ctx.translate(gx, gy);
      switch (b.deco) {
        case 'flowers': {
          ctx.strokeStyle = '#3c8f34'; ctx.lineWidth = Math.max(1.5, s * 0.08);
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 0.9); ctx.stroke();
          const cols = ['#ffd23f', '#ff6fae', '#ffffff', '#ff8c42'];
          ctx.fillStyle = cols[i % cols.length];
          for (let k = 0; k < 5; k++) {
            const a = k / 5 * TAU;
            ctx.beginPath(); ctx.arc(Math.cos(a) * s * 0.18, -s * 0.9 + Math.sin(a) * s * 0.18, s * 0.13, 0, TAU); ctx.fill();
          }
          ctx.fillStyle = '#7a4a12'; ctx.beginPath(); ctx.arc(0, -s * 0.9, s * 0.1, 0, TAU); ctx.fill();
          break;
        }
        case 'cactus': {
          ctx.fillStyle = '#4f9a3c';
          roundRect(-s * 0.15, -s * 1.6, s * 0.3, s * 1.6, s * 0.15);
          roundRect(-s * 0.5, -s * 1.15, s * 0.22, s * 0.6, s * 0.11);
          roundRect(-s * 0.5, -s * 0.75, s * 0.4, s * 0.2, s * 0.1);
          roundRect(s * 0.28, -s * 1.35, s * 0.22, s * 0.55, s * 0.11);
          roundRect(s * 0.1, -s * 0.95, s * 0.4, s * 0.2, s * 0.1);
          break;
        }
        case 'pines': {
          ctx.fillStyle = '#5a3a22'; ctx.fillRect(-s * 0.08, -s * 0.4, s * 0.16, s * 0.4);
          for (let k = 0; k < 3; k++) {
            ctx.fillStyle = '#2f6b4f';
            ctx.beginPath(); ctx.moveTo(-s * (0.6 - k * 0.14), -s * (0.35 + k * 0.5)); ctx.lineTo(0, -s * (1.1 + k * 0.5)); ctx.lineTo(s * (0.6 - k * 0.14), -s * (0.35 + k * 0.5)); ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.moveTo(-s * 0.15, -s * (0.95 + k * 0.5)); ctx.lineTo(0, -s * (1.1 + k * 0.5)); ctx.lineTo(s * 0.15, -s * (0.95 + k * 0.5)); ctx.fill();
          }
          break;
        }
        case 'lollipops': {
          ctx.fillStyle = '#fff'; ctx.fillRect(-s * 0.05, -s * 1.3, s * 0.1, s * 1.3);
          const c = ['#ff4f9a', '#7a5cff', '#2ec4b6', '#ffb020'][i % 4];
          ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, -s * 1.45, s * 0.4, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = Math.max(1.5, s * 0.07);
          ctx.beginPath();
          for (let a = 0; a < 10; a += 0.3) ctx.lineTo(Math.cos(a) * a * s * 0.035, -s * 1.45 + Math.sin(a) * a * s * 0.035);
          ctx.stroke();
          break;
        }
        case 'craters': {
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.beginPath(); ctx.ellipse(0, s * 0.05, s * 0.8, s * 0.18, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(0, 0, s * 0.8, s * 0.18, 0, Math.PI, TAU); ctx.stroke();
          break;
        }
        case 'crystals': {
          const c = ['#ff9af0', '#8ff3ff', '#c3a0ff'][i % 3];
          ctx.fillStyle = c; ctx.globalAlpha = 0.85;
          ctx.beginPath(); ctx.moveTo(-s * 0.25, 0); ctx.lineTo(-s * 0.1, -s * 1.2); ctx.lineTo(s * 0.1, -s * 1.3); ctx.lineTo(s * 0.25, 0); ctx.fill();
          ctx.beginPath(); ctx.moveTo(s * 0.15, 0); ctx.lineTo(s * 0.45, -s * 0.7); ctx.lineTo(s * 0.55, 0); ctx.fill();
          break;
        }
      }
      ctx.restore();
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fill();
  }

  function signs(best) {
    const x0 = cam.x - 5, x1 = cam.x + W / cam.ppm + 5;
    const p = cam.ppm;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let d = Math.max(100, Math.ceil(x0 / 100) * 100); d <= x1; d += 100) {
      const x = sx(d), y = sy(World.ground(d));
      ctx.fillStyle = '#6b4423';
      ctx.fillRect(x - p * 0.07, y - p * 1.6, p * 0.14, p * 1.6);
      ctx.fillStyle = '#f5deb3';
      roundRect(x - p * 0.75, y - p * 2.15, p * 1.5, p * 0.7, p * 0.1);
      ctx.fillStyle = '#4a2c12';
      ctx.font = `800 ${Math.max(9, p * 0.38)}px system-ui, sans-serif`;
      ctx.fillText(`${d} m`, x, y - p * 1.8);
    }
    if (best > 15 && best >= x0 && best <= x1) {
      const x = sx(best), y = sy(World.ground(best));
      ctx.fillStyle = '#ddd';
      ctx.fillRect(x - 1.5, y - p * 3, 3, p * 3);
      ctx.fillStyle = '#ff3b5c';
      ctx.beginPath();
      const wave = Math.sin(t * 5) * p * 0.1;
      ctx.moveTo(x, y - p * 3);
      ctx.lineTo(x + p * 1.3, y - p * 2.7 + wave);
      ctx.lineTo(x, y - p * 2.3);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = `900 ${Math.max(9, p * 0.3)}px system-ui, sans-serif`;
      ctx.fillText('BEST', x + p * 0.5, y - p * 2.68);
    }
  }

  function cannon() {
    const R = Run.R;
    const p = cam.ppm;
    const px = sx(Run.PIVOT.x), py = sy(Run.PIVOT.y);
    const a = R.angle * Math.PI / 180;
    // aim guide
    if (R.state === 'aim' || R.state === 'power') {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let k = 1; k <= 7; k++) {
        const d = Run.CANNON_LEN + k * 0.9;
        ctx.beginPath();
        ctx.arc(px + Math.cos(a) * d * p, py - Math.sin(a) * d * p, Math.max(2, p * 0.09) * (1 - k * 0.08), 0, TAU);
        ctx.fill();
      }
    }
    const jitter = R.state === 'power' ? Math.sin(t * 60) * R.power * p * 0.03 : 0;
    ctx.save();
    ctx.translate(px + jitter, py);
    ctx.rotate(-a);
    const g = ctx.createLinearGradient(0, -p * 0.6, 0, p * 0.6);
    g.addColorStop(0, '#5d6d8a'); g.addColorStop(0.5, '#2c3550'); g.addColorStop(1, '#1a2036');
    ctx.fillStyle = g;
    roundRect(-p * 0.6, -p * 0.55, p * (Run.CANNON_LEN + 0.6), p * 1.1, p * 0.3);
    ctx.fillStyle = '#ffb020';
    ctx.fillRect(p * (Run.CANNON_LEN - 0.45), -p * 0.62, p * 0.35, p * 1.24);
    ctx.fillRect(p * 0.4, -p * 0.58, p * 0.25, p * 1.16);
    ctx.restore();
    // wheel & base
    ctx.fillStyle = '#7a4a22';
    ctx.beginPath(); ctx.arc(px, sy(0.75), p * 0.75, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#4a2c12'; ctx.lineWidth = Math.max(2, p * 0.1);
    for (let k = 0; k < 4; k++) {
      const wa = k * Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(px - Math.cos(wa) * p * 0.6, sy(0.75) - Math.sin(wa) * p * 0.6);
      ctx.lineTo(px + Math.cos(wa) * p * 0.6, sy(0.75) + Math.sin(wa) * p * 0.6);
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(px, sy(0.75), p * 0.75, 0, TAU); ctx.stroke();
  }

  function objects() {
    const p = cam.ppm;
    const x0 = cam.x - 4, x1 = cam.x + W / cam.ppm + 4;
    const starWorld = World.starAlpha(cam.x + W / cam.ppm / 2) > 0.5;
    for (const o of World.objects) {
      if (o.x < x0 - (o.w || 0) || o.x > x1) continue;
      switch (o.type) {
        case 'mud': {
          ctx.fillStyle = '#5b3a1e';
          ctx.beginPath();
          const st = 0.3;
          for (let x = o.x; x <= o.x + o.w; x += st) ctx.lineTo(sx(x), sy(World.ground(x) + 0.18 + Math.sin(x * 3 + t * 2) * 0.05));
          for (let x = o.x + o.w; x >= o.x; x -= st) ctx.lineTo(sx(x), sy(World.ground(x) - 0.25));
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.18)';
          for (let k = 0; k < 3; k++) {
            const bx = o.x + o.w * (0.2 + k * 0.3);
            ctx.beginPath(); ctx.arc(sx(bx), sy(World.ground(bx) + 0.2), Math.max(1.5, p * 0.08 * (1 + Math.sin(t * 3 + k))), 0, TAU); ctx.fill();
          }
          break;
        }
        case 'tramp': {
          const gy = World.ground(o.x);
          const sq = (o.boing || 0) * Math.sin((1 - (o.boing || 0)) * 20) * 0.25;
          const top = sy(gy + 0.7 - sq);
          ctx.strokeStyle = '#333'; ctx.lineWidth = Math.max(2, p * 0.1);
          ctx.beginPath();
          ctx.moveTo(sx(o.x - 1.2), sy(gy)); ctx.lineTo(sx(o.x - 1.3), top);
          ctx.moveTo(sx(o.x + 1.2), sy(gy)); ctx.lineTo(sx(o.x + 1.3), top);
          ctx.stroke();
          ctx.fillStyle = '#ff3b5c';
          roundRect(sx(o.x - 1.5), top - p * 0.25, p * 3, p * 0.3, p * 0.12);
          ctx.fillStyle = '#fff';
          for (let k = 0; k < 3; k++) ctx.fillRect(sx(o.x - 1.1 + k * 0.9), top - p * 0.22, p * 0.35, p * 0.24);
          break;
        }
        case 'seed': {
          const x = sx(o.x), y = sy(o.y);
          const s = Math.max(6, p * 0.3) * (o.gold ? 1.3 : 1);
          const spin = Math.abs(Math.cos(t * 3 + o.x));
          if (!o.gold) {
            ctx.fillStyle = 'rgba(255,240,170,0.35)';
            ctx.beginPath(); ctx.arc(x, y, s * 1.5, 0, TAU); ctx.fill();
          }
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(0.5);
          ctx.scale(0.35 + 0.65 * spin, 1);
          ctx.fillStyle = o.gold ? '#ffd23f' : '#2b2b2b';
          ctx.beginPath(); ctx.ellipse(0, 0, s * 0.6, s, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = o.gold ? '#fff3a0' : '#e8e8e8';
          ctx.lineWidth = Math.max(1, s * 0.15);
          ctx.beginPath(); ctx.moveTo(0, -s * 0.8); ctx.lineTo(0, s * 0.8); ctx.stroke();
          ctx.restore();
          if (o.gold) {
            ctx.fillStyle = 'rgba(255,230,120,0.35)';
            ctx.beginPath(); ctx.arc(x, y, s * 1.8, 0, TAU); ctx.fill();
          }
          break;
        }
        case 'ring': {
          const x = sx(o.x), y = sy(o.y);
          ctx.save();
          ctx.globalAlpha = o.used ? 0.25 : 1;
          ctx.lineWidth = Math.max(3, p * 0.22);
          ctx.strokeStyle = '#33e0ff';
          ctx.shadowColor = '#33e0ff';
          ctx.shadowBlur = 12;
          ctx.beginPath(); ctx.ellipse(x, y, p * 0.55, p * 1.8, 0, 0, TAU); ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = Math.max(1, p * 0.06);
          ctx.beginPath(); ctx.ellipse(x, y, p * 0.55, p * 1.8, 0, 0, TAU); ctx.stroke();
          if (!o.used) {
            ctx.fillStyle = '#fff';
            ctx.font = `900 ${Math.max(9, p * 0.5)}px system-ui`;
            ctx.textAlign = 'center';
            ctx.fillText('»', x, y + p * 0.15);
          }
          ctx.restore();
          break;
        }
        case 'balloon': {
          if (o.popped) break;
          const x = sx(o.x), y = sy(o.y + Math.sin(o.ph * 2) * 0.3);
          const r = Math.max(8, p * 0.75);
          ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(x, y + r); ctx.quadraticCurveTo(x + r * 0.3, y + r * 1.8, x, y + r * 2.6); ctx.stroke();
          ctx.fillStyle = o.color;
          ctx.beginPath(); ctx.ellipse(x, y, r * 0.85, r, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.4, r * 0.18, r * 0.3, -0.5, 0, TAU); ctx.fill();
          break;
        }
        case 'bird': {
          const x = sx(o.x), y = sy(o.y);
          const s = Math.max(9, p * 0.55);
          ctx.save();
          ctx.translate(x, y);
          if (o.hit) ctx.rotate(Math.sin(t * 20) * 0.5);
          if (starWorld) {
            // little UFO instead of a bird in space
            ctx.fillStyle = '#9ff7ff';
            ctx.beginPath(); ctx.arc(0, -s * 0.25, s * 0.45, Math.PI, TAU); ctx.fill();
            ctx.fillStyle = '#c0c6d8';
            ctx.beginPath(); ctx.ellipse(0, 0, s * 1.1, s * 0.35, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = ['#ff5a5f', '#ffd23f', '#7ddc5a'][Math.floor(t * 4) % 3];
            for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.arc(k * s * 0.6, s * 0.05, s * 0.1, 0, TAU); ctx.fill(); }
          } else {
            const flap = Math.sin(o.ph) * s * 0.7;
            ctx.fillStyle = '#3d7bd9';
            ctx.beginPath(); ctx.moveTo(-s * 0.2, 0); ctx.lineTo(s * 0.2, -flap); ctx.lineTo(s * 0.5, 0); ctx.fill();
            ctx.fillStyle = '#4f9bff';
            ctx.beginPath(); ctx.ellipse(0, 0, s * 0.75, s * 0.45, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.arc(-s * 0.4, -s * 0.1, s * 0.15, 0, TAU); ctx.fill();
            ctx.fillStyle = '#000';
            ctx.beginPath(); ctx.arc(-s * 0.43, -s * 0.1, s * 0.07, 0, TAU); ctx.fill();
            ctx.fillStyle = '#ffb020';
            ctx.beginPath(); ctx.moveTo(-s * 0.7, 0); ctx.lineTo(-s * 1.05, s * 0.08); ctx.lineTo(-s * 0.7, s * 0.16); ctx.fill();
            if (o.hit) {
              ctx.fillStyle = '#ffe04a';
              ctx.font = `${s * 0.7}px system-ui`;
              ctx.fillText('✦', -s * 0.2, -s * 0.7);
            }
          }
          ctx.restore();
          break;
        }
      }
    }
  }

  function hamster() {
    const R = Run.R, b = R.ball;
    const p = cam.ppm;
    const x = sx(b.x), y = sy(b.y);
    const r = Math.max(13, Run.RADIUS * p);
    const speed = Math.hypot(b.vx, b.vy);

    // rocket flame
    if (R.boosting) {
      const fl = r * (1.4 + Math.random() * 0.6);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(0.62, 0.8));
      const fg = ctx.createLinearGradient(-r, 0, -r - fl, 0);
      fg.addColorStop(0, '#fff6b0'); fg.addColorStop(0.4, '#ffb020'); fg.addColorStop(1, 'rgba(255,60,20,0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.moveTo(-r * 0.7, -r * 0.4); ctx.lineTo(-r - fl, 0); ctx.lineTo(-r * 0.7, r * 0.4); ctx.fill();
      ctx.fillStyle = '#8a94a8';
      roundRect(-r * 1.15, -r * 0.28, r * 0.55, r * 0.56, r * 0.12);
      ctx.restore();
    }
    // glider chute
    if (R.gliding) {
      const cy = y - r * 3.2;
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x - r * 1.9, cy); ctx.lineTo(x - r * 0.5, y - r * 0.6);
      ctx.moveTo(x + r * 1.9, cy); ctx.lineTo(x + r * 0.5, y - r * 0.6);
      ctx.moveTo(x, cy - r * 0.2); ctx.lineTo(x, y - r);
      ctx.stroke();
      const cols = ['#ff5a5f', '#ffffff', '#ff5a5f', '#ffffff', '#ff5a5f'];
      for (let k = 0; k < 5; k++) {
        ctx.fillStyle = cols[k];
        ctx.beginPath();
        ctx.ellipse(x, cy, r * 2, r * 1.3, 0, Math.PI + (k / 5) * Math.PI, Math.PI + ((k + 1) / 5) * Math.PI);
        ctx.lineTo(x, cy);
        ctx.fill();
      }
    }

    // ball back
    ctx.fillStyle = skin.ball;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();

    // hamster
    const tilt = clamp(b.vx * 0.01, -0.25, 0.25) + Math.sin(t * 3) * 0.05;
    ctx.save();
    ctx.translate(x, y + r * 0.08);
    ctx.rotate(tilt);
    const fr = r * 0.6;
    ctx.fillStyle = skin.fur;
    ctx.beginPath(); ctx.arc(-fr * 0.62, -fr * 0.72, fr * 0.32, 0, TAU); ctx.arc(fr * 0.62, -fr * 0.72, fr * 0.32, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffb3c1';
    ctx.beginPath(); ctx.arc(-fr * 0.62, -fr * 0.72, fr * 0.17, 0, TAU); ctx.arc(fr * 0.62, -fr * 0.72, fr * 0.17, 0, TAU); ctx.fill();
    ctx.fillStyle = skin.fur;
    ctx.beginPath(); ctx.ellipse(0, 0, fr, fr * 0.95, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,248,235,0.9)';
    ctx.beginPath(); ctx.ellipse(0, fr * 0.3, fr * 0.65, fr * 0.6, 0, 0, TAU); ctx.fill();
    // eyes
    const wow = R.state === 'flight' && (speed > 35 || R.boosting);
    ctx.fillStyle = '#1a1a1a';
    const er = fr * (wow ? 0.16 : 0.13);
    ctx.beginPath(); ctx.arc(-fr * 0.35, -fr * 0.2, er, 0, TAU); ctx.arc(fr * 0.35, -fr * 0.2, er, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-fr * 0.31, -fr * 0.25, er * 0.4, 0, TAU); ctx.arc(fr * 0.39, -fr * 0.25, er * 0.4, 0, TAU); ctx.fill();
    // cheeks, nose, mouth
    ctx.fillStyle = 'rgba(255,120,150,0.45)';
    ctx.beginPath(); ctx.ellipse(-fr * 0.58, fr * 0.08, fr * 0.18, fr * 0.12, 0, 0, TAU); ctx.ellipse(fr * 0.58, fr * 0.08, fr * 0.18, fr * 0.12, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ff7a95';
    ctx.beginPath(); ctx.arc(0, fr * 0.02, fr * 0.08, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#5a2a2a'; ctx.lineWidth = Math.max(1, fr * 0.06);
    ctx.beginPath();
    if (wow) ctx.ellipse(0, fr * 0.25, fr * 0.1, fr * 0.14, 0, 0, TAU);
    else { ctx.moveTo(-fr * 0.15, fr * 0.18); ctx.quadraticCurveTo(0, fr * 0.3, fr * 0.15, fr * 0.18); }
    ctx.stroke();
    // paws
    ctx.fillStyle = '#ffc9a8';
    ctx.beginPath(); ctx.arc(-fr * 0.3, fr * 0.62, fr * 0.14, 0, TAU); ctx.arc(fr * 0.3, fr * 0.62, fr * 0.14, 0, TAU); ctx.fill();
    ctx.restore();

    // ball pattern (rotates with the ball)
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
    ctx.translate(x, y);
    ctx.rotate(-b.rot);
    ballPattern(r);
    ctx.restore();

    // rim + shine
    ctx.strokeStyle = skin.rim; ctx.lineWidth = Math.max(2, r * 0.09);
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = Math.max(2, r * 0.1);
    ctx.beginPath(); ctx.arc(x, y, r * 0.75, Math.PI * 1.1, Math.PI * 1.45); ctx.stroke();
  }

  function ballPattern(r) {
    switch (skin.pattern) {
      case 'stripes':
        ctx.strokeStyle = 'rgba(30,110,40,0.55)'; ctx.lineWidth = r * 0.16;
        for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.ellipse(0, 0, Math.abs(k) * r * 0.35 + 0.1, r * 1.05, 0, 0, TAU); ctx.stroke(); }
        break;
      case 'dots':
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        [[-0.5, -0.4], [0.45, -0.5], [0.1, 0.55], [-0.6, 0.4], [0.65, 0.2]].forEach(([a, c]) => { ctx.beginPath(); ctx.arc(a * r, c * r, r * 0.12, 0, TAU); ctx.fill(); });
        break;
      case 'stars':
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        for (let k = 0; k < 14; k++) ctx.fillRect((World.hash(k) - 0.5) * r * 1.8, (World.hash(k + 40) - 0.5) * r * 1.8, r * 0.07, r * 0.07);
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
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = Math.max(1, r * 0.05);
        ctx.beginPath(); ctx.ellipse(0, 0, r * 0.35, r, 0, 0, TAU); ctx.stroke();
    }
  }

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
      const y = sy(f.y) - f.life * 60;
      ctx.globalAlpha = 1 - Math.pow(f.life / 1.1, 2);
      ctx.font = `900 ${f.size}px system-ui, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(30,20,10,0.7)';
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
    const a = clamp((sp - 40) / 60, 0, 0.5);
    ctx.strokeStyle = `rgba(255,255,255,${a.toFixed(2)})`;
    ctx.lineWidth = 2;
    for (let k = 0; k < 10; k++) {
      const y = World.hash(k + Math.floor(t * 12) * 13) * H;
      const x = World.hash(k * 3 + Math.floor(t * 12)) * W;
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
    init, frame, burst, floatText, shake, setSkin, resize, updateCamera,
    toScreen: (x, y) => ({ x: sx(x), y: sy(y) }),
    get size() { return { W, H }; },
  };
})();
