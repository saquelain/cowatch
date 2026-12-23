/* The room: camera, light, floor, picking and highlighting. It knows nothing about the machines on show. */
import { THREE } from '../../shared/3d/three.js';
import { mat, setup, studioLight } from '../../shared/3d/studio.js';
import { cut, group, lathe, mesh, rect, rod, at, alongX, alongZ, skin, pipe, V3 } from '../../shared/3d/shapes.js';

export const PHONE = matchMedia('(pointer: coarse)').matches, CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
export function createStage(canvas) {
  const gl = setup(new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 1, 120), sun = new THREE.DirectionalLight('#fff1dc', 2.3), rim = new THREE.DirectionalLight('#dfe9ff', 0.7), holder = new THREE.Group();
  scene.environment = studioLight(gl); scene.environmentIntensity = 0.95; sun.position.set(-9, 17, 11); sun.castShadow = true; sun.shadow.mapSize.setScalar(PHONE ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 13, bottom: -10, near: 1, far: 50 }); sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0004; sun.shadow.radius = PHONE ? 3 : 5; rim.position.set(10, 8, -12); scene.add(sun, rim, holder); gl.shadowMap.autoUpdate = false;
  // floor: only its shadow is seen, so the page's own background shows through
  const floor = new THREE.Mesh(new THREE.CircleGeometry(26, 48).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.26, color: '#1a2226' })); floor.receiveShadow = true; floor.position.y = -0.36; scene.add(floor);
  const plinth = group(mesh(lathe([[0, -0.36], [4.55, -0.36], [4.62, -0.3], [4.62, -0.07], [4.55, 0], [0, 0]], 120), new THREE.MeshStandardMaterial({ color: '#84898a', roughness: 0.7 })), mesh(lathe([[4.625, -0.2], [4.64, -0.2], [4.64, -0.15], [4.625, -0.15]], 120), mat('polish'))); scene.add(plinth);
  const soft = document.createElement('canvas'); soft.width = soft.height = 128; { const x = soft.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(18,22,25,.62)'); g.addColorStop(0.55, 'rgba(18,22,25,.34)'); g.addColorStop(1, 'rgba(18,22,25,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
  const blobs = [[13, 13, -0.35, 0.75], [1, 1, 0.012, 0.9]].map(([w, d, y, o]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(soft), transparent: true, opacity: o, depthWrite: false })); m.position.y = y; scene.add(m); return m; });

  let W = 1, H = 1, free = [0, 0, 1, 1], dirty = true, shadow = true, ratio = Math.min(devicePixelRatio, PHONE ? 1.75 : 2); const top = ratio, now = { yaw: 0.6, pitch: 0.2, r: 6, x: 0, y: 3, z: 0, cx: 0, cy: 0, zoom: 1, fit: 0.88 }, to = { ...now }; let last = 0, spin = 0, touched = false;
  const place = () => { const fw = Math.max(60, free[2] - free[0]), fh = Math.max(60, free[3] - free[1]), d = now.r / now.zoom / Math.tan(cam.fov * Math.PI / 360) * H / Math.min(fh, fw * now.fit); now.d = d; cam.position.set(now.x + Math.sin(now.yaw) * Math.cos(now.pitch) * d, now.y + Math.sin(now.pitch) * d, now.z + Math.cos(now.yaw) * Math.cos(now.pitch) * d); cam.lookAt(now.x, now.y, now.z); cam.near = Math.max(0.3, d - 16); cam.far = d + 45; cam.setViewOffset(W, H, -((free[0] + free[2] - W) / 2), -((free[1] + free[3] - H) / 2), W, H); };
  const resize = () => { W = canvas.clientWidth; H = canvas.clientHeight; cam.aspect = W / H; gl.setPixelRatio(ratio); gl.setSize(W, H, false); dirty = true; };

  // ---- turning and zooming ----
  const fingers = new Map(); let moved = 0, pinch = 0, tap = null; const turn = (dx, dy) => { to.yaw -= dx; to.pitch = Math.max(-0.12, Math.min(1.35, to.pitch + dy)); touched = true; dirty = true; }, zoom = k => { to.zoom = Math.max(0.7, Math.min(5, to.zoom * k)); touched = true; dirty = true; };
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; canvas.classList.add('hold'); if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); moved = 99; } });
  canvas.addEventListener('pointermove', e => { const f = fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f[0], dy = e.clientY - f[1]; f[0] = e.clientX; f[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy); if (fingers.size === 1) { if (moved > 5) turn(dx * 0.0075, dy * 0.006); } else { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); zoom(d / pinch); pinch = d; } });
  const up = e => { if (!fingers.delete(e.pointerId)) return; canvas.classList.remove('hold'); if (e.type === 'pointerup' && moved < 6 && tap) tap(hit(e.clientX, e.clientY)); }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.0022)); }, { passive: false });
  canvas.addEventListener('keydown', e => { const k = { ArrowLeft: [0.14, 0], ArrowRight: [-0.14, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key]; if (k) turn(...k); else if (e.key === '+' || e.key === '=') zoom(1.15); else if (e.key === '-') zoom(1 / 1.15); else return; e.preventDefault(); });
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), hit = (x, y) => { const b = canvas.getBoundingClientRect(); v2.set((x - b.left) / W * 2 - 1, 1 - (y - b.top) / H * 2); ray.setFromCamera(v2, cam); const seen = ray.intersectObject(holder, true).find(h => { if (h.object.userData.glow) return false; for (let o = h.object; o; o = o.parent) if (!o.visible) return false; const g = h.object.material.userData.ghost; return !(g && g.value > 0.5); }); return seen ? seen.object : null; };

  // ---- marking one part ----
  const glowMat = new THREE.MeshBasicMaterial({ color: '#d8202a', transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); let glows = [], beat = 0;
  const mark = o => { glows.forEach(g => { g.removeFromParent(); if (g.isInstancedMesh) { g.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(16), 16); g.dispose(); } }); glows = []; if (o) o.traverse(m => { if (!m.isMesh || m.material.blending === THREE.AdditiveBlending) return; let g; if (m.isInstancedMesh) { g = new THREE.InstancedMesh(m.geometry, glowMat, m.count); g.instanceMatrix = m.instanceMatrix; g.frustumCulled = false; } else g = new THREE.Mesh(m.geometry, glowMat); g.userData.glow = true; g.renderOrder = 5; glows.push([m, g]); }); glows = glows.map(([m, g]) => { m.add(g); return g; }); beat = o ? 1 : 0; dirty = true; };

  // ---- drawing, only when something changed ----
  let slowFor = 0, quick = 0; const p = new THREE.Vector3(), api = {
    gl, scene, holder, get touched() { return touched; }, set touched(v) { touched = v; }, onTap(f) { tap = f; }, touch(withShadow = true) { dirty = true; shadow = shadow || withShadow; }, mark, resize, setFree(...f) { free = f; dirty = true; },
    /** Moves the camera to a view: { yaw, pitch, r, at: [x, y, z], fit }. A long model has a small `fit`, so that it still fits a narrow window. */ view(v, now_ = false) { if (v.yaw !== undefined) { to.yaw = v.yaw; now.yaw += Math.round((to.yaw - now.yaw) / (Math.PI * 2)) * Math.PI * 2; } if (v.pitch !== undefined) to.pitch = v.pitch; if (v.r) to.r = v.r; if (v.at) [to.x, to.y, to.z] = v.at; if (v.r) to.fit = v.fit || 0.88; to.zoom = v.zoom || 1; if (now_) Object.assign(now, to); dirty = true; }, get at() { return to; }, now, /** Where the visitor's eyes are. */ eye: cam.position,
    ground(w, d) { blobs[1].scale.set(w, 1, d); dirty = shadow = true; }, screen(world) { p.copy(world).project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H, p.z < 1]; },
    draw(dt, active) {
      if (!touched && !CALM) to.yaw += dt * 0.09; const e = CALM ? 1 : 1 - Math.exp(-dt * 6.5); let far = 0; for (const k of ['yaw', 'pitch', 'r', 'x', 'y', 'z', 'zoom', 'fit']) { const d = to[k] - now[k]; far = Math.max(far, Math.abs(d)); now[k] += d * e; }
      if (beat > 0) { beat = Math.max(0, beat - dt * 0.8); glowMat.opacity = 0.16 + 0.4 * beat * beat; } if (far < 0.0004 && !dirty && !active && beat <= 0) return false;
      if (active && dt < 0.2) { if (dt > 0.03) { slowFor += dt; quick = 0; } else { quick += dt; slowFor = Math.max(0, slowFor - dt); } if (slowFor > 0.8 && ratio > 0.8) { ratio = Math.max(0.8, ratio * 0.84); slowFor = 0; resize(); } else if (quick > 9 && ratio < top) { ratio = Math.min(top, ratio * 1.12); quick = 0; resize(); } }
      place(); gl.shadowMap.needsUpdate = shadow; gl.render(scene, cam); dirty = shadow = false; return true;
    },
  };
  resize(); return api;
}

/** A museum mount that holds a small object at height y by its back. */
export function mount(y, back) { return group(mesh(lathe([[0, 0], [1.05, 0], [1.05, 0.1], [0.98, 0.16], [0, 0.16]], 64), mat('steel'), 0, 0, back - 0.55), mesh(rod(0.11, 0.1, y + 0.2, 28), mat('steel'), 0, 0, back - 0.55), mesh(alongZ(rod(0.16, 0, 0.55, 28)), mat('castDark'), 0, y, back - 0.6), mesh(alongZ(rod(0.55, 0, 0.1, 40)), mat('castDark'), 0, y, back - 0.1)); }
/** A low steel cradle for something heavy. */
export function cradle(w, l) { return group([-1, 1].flatMap(s => [mesh(cut(rect(0.22, 0.42, 0.05), l, 0.03), mat('castDark'), s * w / 2, 0.21, -l / 2), ...[-1, 1].map(k => mesh(rod(0.12, 0.4, 0.55, 20), mat('rubber'), s * w / 2, 0, k * l * 0.36))]), [-1, 1].map(k => at(mesh(cut(rect(w, 0.2, 0.05), 0.24, 0.03), mat('castDark')), 0, 0.14, k * l * 0.36 - 0.12))); }

/** A moving belt to walk on, its top at y = .42. run(distance) moves it. */
export function treadmill(w, l) {
  const c = document.createElement('canvas'); c.width = 8; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#3a3d3f'; x.fillRect(0, 0, 8, 64); x.fillStyle = '#232627'; x.fillRect(0, 0, 8, 14); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8; const c2 = document.createElement('canvas'); c2.width = 64; c2.height = 8; const x2 = c2.getContext('2d'); for (let i = 0; i < 64; i++) { const v = 46 + Math.abs(Math.sin(i * 12.9) * 9) | 0; x2.fillStyle = `rgb(${v},${v + 3},${v + 4})`; x2.fillRect(i, 0, 1, 8); } const smear = new THREE.CanvasTexture(c2); smear.colorSpace = THREE.SRGBColorSpace; smear.anisotropy = 8;
  const r = 0.17, y = 0.25, h = l / 2 - r, all = 4 * h + 2 * Math.PI * r, step = 0.26, n = Math.round(all / step), path = (u, v, o) => { let s = v * all; if (s < 2 * h) return o.set((u - 0.5) * w, y + r, h - s); s -= 2 * h; if (s < Math.PI * r) return o.set((u - 0.5) * w, y + r * Math.cos(s / r), -h - r * Math.sin(s / r)); s -= Math.PI * r; if (s < 2 * h) return o.set((u - 0.5) * w, y - r, -h + s); s -= 2 * h; return o.set((u - 0.5) * w, y - r * Math.cos(s / r), h + r * Math.sin(s / r)); };
  const belt = mesh(skin(path, 1, 260, m => V3(0, m.y - y, m.z), 1, n), new THREE.MeshStandardMaterial({ map, roughness: 0.85 })), side = s => { const g = group(mesh(cut(rect(0.2, 0.34, 0.06), l + 0.1, 0.03), mat('castDark'), s * (w / 2 + 0.13), 0.24, -l / 2 - 0.05), mesh(cut(rect(0.06, 0.012, 0.004), l - 0.3, 0.002), mat('polish'), s * (w / 2 + 0.13), 0.415, -l / 2 + 0.15), [-1, 1].map(k => mesh(alongX(rod(0.1, -0.02, 0.02, 24)), mat('turned'), s * (w / 2 + 0.24), 0.25, k * h))); return g; };
  return { object: group(belt, side(-1), side(1)), /** Moves the belt by d. Fast steps turn the bars into a smear, as they would for the eye. */ run(d) { const k = d / step, m = belt.material, want = k > 0.42 ? smear : k < 0.34 ? map : m.map; if (m.map !== want) m.map = want; map.offset.y = (map.offset.y - k) % 1; } };
}
/** A polished column that slides out of a floor plate and holds something heavy by its belly. rise(height) sets how far. */
export function column(max) {
  const n = 3, r = [0.17, 0.135, 0.1], len = max / n + 0.12, tubes = r.map((q, i) => group(mesh(rod(q, 0, len, 40), mat(i ? 'chrome' : 'steel')), mesh(lathe([[q, len - 0.09], [q + 0.018, len - 0.09], [q + 0.018, len - 0.01], [q, len - 0.01]], 40), mat('castDark')))), head = group(mesh(lathe([[0, -0.2], [0.09, -0.2], [0.11, -0.12], [0.16, -0.06], [0.17, -0.015], [0, -0.015]], 40), mat('castDark')), mesh(lathe([[0, -0.016], [0.16, -0.016], [0.16, 0], [0, 0]], 40), mat('rubber'))), plate = mesh(lathe([[0, 0], [0.62, 0], [0.62, 0.035], [0.58, 0.06], [0.2, 0.06], [0, 0.06]], 64), mat('castDark'));
  return { object: group(plate, tubes, head), rise(h) { const top = h - 0.15, on = h > 0.02; tubes.forEach((t, i) => { const y = Math.min(top - len, top * (i + 1) / n - len); t.position.y = y; t.visible = on && y + len > 0.06; }); head.position.y = h; head.visible = on; } };
}
/** Two posts with soft forks. Each post: [x, height]. fold(1) lowers them out of the way. */
export function posts(list) {
  const arms = list.map(([x, y]) => group(mesh(rod(0.09, 0.1, y - 0.3, 24), mat('steel'), x), mesh(pipe([[x, y + 0.16, -0.42], [x, y - 0.12, -0.4], [x, y - 0.27, -0.24], [x, y - 0.29, 0], [x, y - 0.27, 0.24], [x, y - 0.12, 0.4], [x, y + 0.16, 0.42]], 0.055, { seg: 50, round: 10 }), mat('steel')), mesh(cut(rect(0.26, 0.3, 0.06), 0.34, 0.03), mat('rubber'), x, y - 0.15, -0.17)));
  const feet = list.map(([x]) => mesh(lathe([[0, 0], [0.62, 0], [0.62, 0.07], [0.56, 0.12], [0.16, 0.12], [0.14, 0.2], [0, 0.2]], 56), mat('castDark'), x)); return { object: group(arms, feet), fold(k) { for (const a of arms) { a.scale.y = Math.max(0.02, 1 - k); a.visible = k < 0.98; } } };
}

/** A roller test stand for a locomotive, in metres: a pair of rollers under every wheel, so that it can run without leaving. wheels: [[z, radius]]. The wheels stand at y = 0. */
export function rollers(wheels, gauge = 0.72) {
  const r = 0.16, gap = 0.23, spin = [], z0 = Math.min(...wheels.map(w => w[0])) - 0.75, z1 = Math.max(...wheels.map(w => w[0])) + 0.75, g = new THREE.Group(), steel = mat('steel'), dark = mat('castDark');
  for (const s of [1, -1]) for (const x of [-0.17, 0.17]) g.add(mesh(cut(rect(z1 - z0, 0.2, 0.02, (z0 + z1) / 2, -0.28), 0.05, 0.01).rotateY(-Math.PI / 2), dark, s * gauge + x + 0.025, 0, 0)); for (let z = z0 + 0.2; z < z1; z += 1.05) g.add(mesh(cut(rect(2.1, 0.08, 0.02, 0, -0.34), 0.16, 0.01), dark, 0, 0, z));
  for (const [z, R] of wheels) for (const d of [-gap, gap]) { const y = R - Math.sqrt((R + r) ** 2 - gap * gap), a = group([1, -1].map(s => mesh(alongX(lathe([[0, -0.11], [r - 0.012, -0.11], [r, -0.1], [r, 0.1], [r - 0.012, 0.11], [0.06, 0.11], [0.05, 0.13], [0, 0.13]], 36)), steel, s * gauge)), mesh(alongX(rod(0.035, -gauge, gauge, 14)), steel)); for (const s of [1, -1]) for (let i = 0; i < 5; i++) a.add(mesh(alongX(rod(0.014, 0.1, 0.122, 10)), mat('black'), s * gauge, Math.cos(i * 1.2566) * 0.1, Math.sin(i * 1.2566) * 0.1)); a.position.set(0, y, z + d); g.add(a); spin.push(a); }
  return { object: g, /** Turns the rollers for this many metres of travel. */ run(d) { for (const a of spin) a.rotation.x -= d / r; } };
}

/** A heap of soil on the floor. fill(0 to 1) sets how much of it is there. */
export function heap(r, h, seed = 1) {
  const g = new THREE.PlaneGeometry(2, 2, 70, 70).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), z = p.getZ(i); const m = Math.max(Math.abs(x), Math.abs(z)), d = Math.hypot(x, z) || 1; x *= m / d; z *= m / d; const a = Math.atan2(z, x), edge = 1 + 0.08 * Math.sin(a * 3 + seed) + 0.05 * Math.sin(a * 7 + seed * 2), y = Math.max(0, (1 - m) * 1.08 - 0.12 * Math.exp(-m * m * 22)) + (m < 0.985 ? (Math.sin(x * 11 + seed) * Math.sin(z * 13 + seed) * 0.045 + Math.sin(x * 29 + seed) * Math.cos(z * 31) * 0.022 + Math.sin(x * 61) * Math.sin(z * 57 + seed) * 0.011) * (1 - m * 0.6) : 0); p.setXYZ(i, x * edge, Math.max(m > 0.985 ? -0.01 : 0.004, y), z * edge); } g.computeVertexNormals();
  const o = mesh(g, new THREE.MeshStandardMaterial({ color: '#5a4230', roughness: 1, bumpMap: mat('cast').bumpMap, bumpScale: 5 })); return { object: o, fill(k) { o.visible = k > 0.02; const w = Math.cbrt(Math.max(k, 0.001)); o.scale.set(r * w, h * w, r * w); } };
}
