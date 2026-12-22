/* Small modelling kit: merged vertex-coloured props, soft materials, pattern textures, smooth blob meshes. */
import * as THREE from './three-shim.js';
import { BufferGeometryUtils } from './three-shim.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const tmpC = new THREE.Color();

// ---- materials -----------------------------------------------------------------------------------
/** Soft toy look: standard shading plus a warm rim so characters pop from the room. */
export const rimColor = { value: new THREE.Color(0xffe6c8) };
export const rimPower = { value: 0.34 };
function addRim(sh) {
  sh.uniforms.uRim = rimColor; sh.uniforms.uRimP = rimPower;
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform vec3 uRim; uniform float uRimP;')
    .replace('#include <opaque_fragment>', `
      { float fr = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);
        outgoingLight += uRim * fr * uRimP * (0.35 + 0.65 * saturate(normal.y * 0.5 + 0.5)); }
      #include <opaque_fragment>`);
}
const softCache = new Map();
/** Shared vertex-coloured material. */
export function soft({ roughness = 0.72, metalness = 0, rim = true, emissive = 0, side = THREE.FrontSide, transparent = false, opacity = 1 } = {}) {
  const key = [roughness, metalness, rim, emissive, side, transparent, opacity].join();
  if (softCache.has(key)) return softCache.get(key);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, side, transparent, opacity });
  if (emissive || rim) {
    m.onBeforeCompile = sh => {
      if (rim) addRim(sh);
      if (emissive) sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += vColor.rgb * ${emissive.toFixed(2)};`);
    };
    m.customProgramCacheKey = () => 'soft' + key;
  }
  softCache.set(key, m);
  return m;
}

// ---- patterns ---------------------------------------------------------------------------------------
const patCache = new Map();
/** A repeating 128px swatch: pyjama prints, blankets, wallpaper. */
export function pattern(pat, a, b = '#ffffff') {
  const key = pat + a + b;
  if (patCache.has(key)) return patCache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = a; x.fillRect(0, 0, 128, 128); x.fillStyle = b; x.strokeStyle = b; x.lineCap = x.lineJoin = 'round';
  const at = (px, py, s, r, fn) => { for (const ox of [-128, 0, 128]) for (const oy of [-128, 0, 128]) { x.save(); x.translate(px + ox, py + oy); x.rotate(r); x.scale(s, s); fn(); x.restore(); } };
  const two = (s, fn) => { at(32, 32, s, -0.2, fn); at(96, 96, s, 0.25, fn); };
  const star = (n = 5, r1 = 14, r2 = 6) => { x.beginPath(); for (let i = 0; i < n * 2; i++) { const r = i % 2 ? r2 : r1, t = i / n * Math.PI - Math.PI / 2; x.lineTo(Math.cos(t) * r, Math.sin(t) * r); } x.fill(); };
  const P = {
    plain() {}, stripes() { for (let i = 0; i < 4; i++) x.fillRect(i * 32, 0, 12, 128); },
    dots() { for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) at(i * 42 + (j ? 21 : 0) + 10, j * 64 + 20, 1, 0, () => { x.beginPath(); x.arc(0, 0, 9, 0, 7); x.fill(); }); },
    check() { x.globalAlpha = 0.55; x.fillRect(0, 0, 40, 128); x.fillRect(64, 0, 40, 128); x.fillRect(0, 0, 128, 40); x.fillRect(0, 64, 128, 40); x.globalAlpha = 1; },
    hearts() { two(1.1, () => { x.beginPath(); x.moveTo(0, 14); x.bezierCurveTo(-24, -4, -12, -20, 0, -8); x.bezierCurveTo(12, -20, 24, -4, 0, 14); x.fill(); }); },
    stars() { two(1.1, () => star()); at(96, 32, 0.45, 0.4, () => star()); at(32, 96, 0.45, 0, () => star()); },
    moons() { two(1, () => { x.beginPath(); x.arc(0, 0, 14, 0, 7); x.fill(); x.fillStyle = a; x.beginPath(); x.arc(7, -4, 12, 0, 7); x.fill(); x.fillStyle = b; }); at(96, 32, 0.4, 0, () => star()); at(32, 100, 0.4, 0, () => star()); },
    flowers() { two(1, () => { for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(Math.cos(i * 1.257) * 10, Math.sin(i * 1.257) * 10, 7, 0, 7); x.fill(); } x.fillStyle = '#ffd36b'; x.beginPath(); x.arc(0, 0, 6, 0, 7); x.fill(); x.fillStyle = b; }); at(96, 34, 0.5, 0, () => { x.beginPath(); x.arc(0, 0, 9, 0, 7); x.fill(); }); },
    zigzag() { x.lineWidth = 12; for (let j = 0; j < 3; j++) { x.beginPath(); for (let i = -1; i <= 9; i++) x.lineTo(i * 16, j * 42.67 + (i % 2 ? 6 : 26)); x.stroke(); } },
    waves() { x.lineWidth = 8; for (let j = 0; j < 4; j++) { x.beginPath(); for (let i = -4; i <= 132; i += 4) x.lineTo(i, j * 32 + 16 + Math.sin(i / 128 * Math.PI * 4) * 7); x.stroke(); } },
    dino() { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) at(i * 32 + (j % 2) * 16, j * 32 + 8, 1, 0, () => { x.beginPath(); x.moveTo(-8, 6); x.lineTo(0, -8); x.lineTo(8, 6); x.fill(); }); },
    skull() { two(1, () => { x.beginPath(); x.arc(0, -3, 12, 0, 7); x.fill(); x.fillRect(-7, 5, 14, 9); x.fillStyle = a; x.beginPath(); x.arc(-5, -3, 3.4, 0, 7); x.arc(5, -3, 3.4, 0, 7); x.fill(); x.fillRect(-1, 8, 2, 6); x.fillStyle = b; }); },
    cats() { two(1, () => { x.beginPath(); x.arc(0, 2, 11, 0, 7); x.fill(); x.beginPath(); x.moveTo(-11, 0); x.lineTo(-9, -15); x.lineTo(-1, -7); x.moveTo(11, 0); x.lineTo(9, -15); x.lineTo(1, -7); x.fill(); x.fillStyle = '#fff3a8'; x.beginPath(); x.arc(-4, 1, 2.4, 0, 7); x.arc(4, 1, 2.4, 0, 7); x.fill(); x.fillStyle = b; }); },
    ducks() { two(1.1, () => { x.beginPath(); x.ellipse(0, 6, 14, 9, 0, 0, 7); x.arc(8, -6, 7, 0, 7); x.fill(); x.fillStyle = '#ff8a1f'; x.beginPath(); x.ellipse(17, -5, 5, 2.6, 0, 0, 7); x.fill(); x.fillStyle = '#222'; x.beginPath(); x.arc(9, -8, 1.6, 0, 7); x.fill(); x.fillStyle = b; }); },
    pizza() { two(1.2, () => { x.beginPath(); x.moveTo(-12, -9); x.lineTo(12, -9); x.lineTo(0, 15); x.fill(); x.fillStyle = '#c9793a'; x.fillRect(-13, -13, 26, 6); x.fillStyle = '#c8283f'; x.beginPath(); x.arc(-3, -2, 3, 0, 7); x.arc(4, 1, 2.6, 0, 7); x.fill(); x.fillStyle = b; }); },
    cow() { [[24, 30, 20, 14], [84, 20, 14, 18], [70, 80, 24, 16], [16, 100, 13, 15], [112, 108, 12, 9]].forEach(([px, py, rx, ry]) => at(px, py, 1, 0.4, () => { x.beginPath(); x.ellipse(0, 0, rx, ry, 0, 0, 7); x.ellipse(rx * 0.5, ry * 0.4, rx * 0.6, ry * 0.7, 0, 0, 7); x.fill(); })); },
    hivis() { x.fillRect(0, 24, 128, 18); x.fillRect(0, 88, 128, 18); }, badge() {}, buttons() {},
    melon() { x.fillStyle = '#2a1a1f'; two(0.7, () => { x.beginPath(); x.ellipse(0, 0, 4, 8, 0, 0, 7); x.fill(); }); at(96, 32, 0.7, 0, () => { x.beginPath(); x.ellipse(0, 0, 4, 8, 0, 0, 7); x.fill(); }); },
    bread() { x.lineWidth = 16; for (const o of [0, 64]) { x.beginPath(); x.moveTo(20, o + 10); x.lineTo(108, o + 46); x.stroke(); } },
    fish() { x.lineWidth = 3; x.globalAlpha = 0.5; for (let j = 0; j < 8; j++) for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(i * 16 + (j % 2) * 8 - 8, j * 16, 8, 0, Math.PI); x.stroke(); } x.globalAlpha = 1; },
    donut() {}, bricks() { x.lineWidth = 4; for (let j = 0; j < 4; j++) { x.beginPath(); x.moveTo(0, j * 32 + 2); x.lineTo(128, j * 32 + 2); x.stroke(); for (let i = 0; i < 2; i++) { x.beginPath(); x.moveTo(i * 64 + (j % 2) * 32 + 2, j * 32); x.lineTo(i * 64 + (j % 2) * 32 + 2, j * 32 + 32); x.stroke(); } } },
    planks() { x.globalAlpha = 0.5; for (let i = 0; i < 4; i++) { x.fillRect(i * 32, 0, 2, 128); x.fillRect(i * 32, (i * 47) % 128, 32, 2); } x.globalAlpha = 0.12; for (let i = 0; i < 40; i++) x.fillRect((i * 37) % 128, (i * 53) % 128, 1.5, 20 + (i * 13) % 30); x.globalAlpha = 1; },
    knit() { x.globalAlpha = 0.35; x.lineWidth = 4; for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(i * 16 - 6, j * 16 - 6); x.lineTo(i * 16, j * 16 + 4); x.lineTo(i * 16 + 6, j * 16 - 6); x.stroke(); } x.globalAlpha = 1; },
    quilt() { x.fillStyle = b; x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64); x.fillStyle = '#ffffff'; x.globalAlpha = 0.75; two(1, () => star(4, 18, 9)); x.fillStyle = a; at(96, 32, 1, 0, () => { }); x.globalAlpha = 0.6; at(32, 96, 0.8, 0.78, () => x.fillRect(-14, -14, 28, 28)); at(96, 32, 0.8, 0.78, () => x.fillRect(-14, -14, 28, 28)); x.globalAlpha = 1; },
    damask() { x.globalAlpha = 0.5; two(1.5, () => { for (let i = 0; i < 4; i++) { x.rotate(Math.PI / 2); x.beginPath(); x.ellipse(0, -11, 5, 11, 0, 0, 7); x.fill(); } }); at(96, 32, 0.7, 0.78, () => x.fillRect(-7, -7, 14, 14)); at(32, 96, 0.7, 0.78, () => x.fillRect(-7, -7, 14, 14)); x.globalAlpha = 1; },
  };
  (P[pat] || P.plain)();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  patCache.set(key, t);
  return t;
}

/** Cloth printed with a pattern in the character's own space (attributes rp, rn), with soft folds. */
const clothCache = new Map();
export function clothMat({ pat, a, b }, front = 0) {
  const key = pat + a + b + front;
  if (clothCache.has(key)) return clothCache.get(key);
  const m = new THREE.MeshStandardMaterial({ roughness: 0.86, map: pattern(pat, a, b) });
  const mark = pat === 'badge' ? 1 : pat === 'buttons' ? 2 : 0;
  m.onBeforeCompile = sh => {
    addRim(sh);
    sh.uniforms.uB = { value: new THREE.Color(b || '#fff') };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rp; attribute vec3 rn; varying vec3 vRp; varying vec3 vRn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRp = rp; vRn = rn;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vRp; varying vec3 vRn; uniform vec3 uB;
        float fold(vec3 p){ return sin(p.x*26.0+sin(p.y*17.0)*1.6)*sin(p.y*31.0+sin(p.x*13.0+p.z*9.0)*2.0)*0.5 + sin(p.z*23.0+p.y*19.0)*0.3; }`)
      .replace('#include <map_fragment>', `
        vec3 w = pow(abs(vRn), vec3(5.0)); w /= (w.x + w.y + w.z);
        vec3 q = vRp * 4.2;
        diffuseColor *= texture2D(map, q.xy) * w.z + texture2D(map, q.zy) * w.x + texture2D(map, q.xz) * w.y;
        ${mark === 1 ? 'if (vRn.z > 0.2) { float d = length((vRp.xy - vec2(0.0, uChest)) * vec2(1.0, 0.85)); diffuseColor.rgb = mix(uB, diffuseColor.rgb, smoothstep(0.075, 0.082, d)); }' : ''}
        ${mark === 2 ? 'if (vRn.z > 0.2 && abs(vRp.x) < 0.1) { float d = length(vec2(vRp.x, (fract(vRp.y * 9.0) - 0.5) / 9.0)); diffuseColor.rgb = mix(uB, diffuseColor.rgb, smoothstep(0.016, 0.02, d)); }' : ''}
        diffuseColor.rgb *= 0.93 + 0.07 * fold(vRp);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float h = fold(vRp) * 0.0035; vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
          vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1);
          vec3 gr = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); normal = normalize(abs(det) * normal - gr); }`);
    if (mark === 1) sh.fragmentShader = sh.fragmentShader.replace('uniform vec3 uB;', 'uniform vec3 uB;\n#define uChest 0.86');
  };
  m.customProgramCacheKey = () => 'cloth' + mark;
  clothCache.set(key, m);
  return m;
}

// ---- merged props ---------------------------------------------------------------------------------------
const gc = {};
const G = (k, f) => gc[k] || (gc[k] = f());
/** Rounded box, unit-ish: cached by size. */
export function rbox(w, h, d, r = 0.03, seg = 3) {
  return G(`rb${w},${h},${d},${r},${seg}`, () => {
    r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
    const g = new THREE.BoxGeometry(1, 1, 1, seg * 2, seg * 2, seg * 2), p = g.attributes.position, n = g.attributes.normal, v = V(), c = V();
    const H = [w / 2, h / 2, d / 2];
    for (let i = 0; i < p.count; i++) {
      v.set(p.getX(i), p.getY(i), p.getZ(i));
      // spread the inner grid lines to the corners so the rounding gets all the vertices
      ['x', 'y', 'z'].forEach((a, k) => { const u = v[a] * 2, s = Math.sign(u), au = Math.abs(u); v[a] = au > 0.999 ? s * H[k] : s * (H[k] - r + r * au); if (au < 0.02) v[a] = 0; });
      c.set(Math.max(-H[0] + r, Math.min(H[0] - r, v.x)), Math.max(-H[1] + r, Math.min(H[1] - r, v.y)), Math.max(-H[2] + r, Math.min(H[2] - r, v.z)));
      v.sub(c); if (v.lengthSq() < 1e-12) v.set(n.getX(i), n.getY(i), n.getZ(i));
      v.normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r).add(c); p.setXYZ(i, v.x, v.y, v.z);
    }
    return g;
  });
}
export const sph = (r = 1, w = r < 0.06 ? 10 : r < 0.16 ? 14 : 20, h = Math.round(w * 0.7)) => G(`s${r},${w}`, () => new THREE.SphereGeometry(r, w, h));
export const cyl = (a, b, h, n = 20) => G(`y${a},${b},${h},${n}`, () => new THREE.CylinderGeometry(a, b, h, n));
export const cone = (r, h, n = 20) => G(`k${r},${h},${n}`, () => new THREE.ConeGeometry(r, h, n));
export const tor = (R, r, n = 28, arc = Math.PI * 2) => G(`t${R},${r},${n},${arc}`, () => new THREE.TorusGeometry(R, r, 10, n, arc));
export const cap = (r, l) => G(`c${r},${l}`, () => new THREE.CapsuleGeometry(r, l, 6, 14));
export const lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
/** Collects coloured shapes and turns them into one mesh. */
export class Lump {
  constructor() { this.geos = []; this.base = null; }
  add(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = 1) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const s = Array.isArray(scale) ? scale : [scale, scale, scale];
    M.compose(V(...pos), Q.setFromEuler(E.set(...rot)), V(...s));
    if (this.base) M.premultiply(this.base);
    g.applyMatrix4(M);
    if (s[0] * s[1] * s[2] < 0) flip(g);
    tmpC.set(color);
    const n = g.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { c[i * 3] = tmpC.r; c[i * 3 + 1] = tmpC.g; c[i * 3 + 2] = tmpC.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.geos.push(g);
    return this;
  }
  /** Everything added inside fn is placed at pos / rot / scale. */
  at(pos, rot, scale, fn) {
    const prev = this.base, m = new THREE.Matrix4(), s = Array.isArray(scale) ? scale : [scale, scale, scale];
    m.compose(V(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), V(...s));
    this.base = prev ? prev.clone().multiply(m) : m; fn(this); this.base = prev;
    return this;
  }
  geometry() { return this.geos.length ? BufferGeometryUtils.mergeGeometries(this.geos, false) : new THREE.BufferGeometry(); }
  mesh(mat = soft(), { cast = true, receive = true } = {}) {
    const m = new THREE.Mesh(this.geometry(), mat); m.castShadow = cast; m.receiveShadow = receive; return m;
  }
}
function flip(g) { for (const a of Object.values(g.attributes)) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) { const t = a.array[(i + 1) * a.itemSize + k]; a.array[(i + 1) * a.itemSize + k] = a.array[(i + 2) * a.itemSize + k]; a.array[(i + 2) * a.itemSize + k] = t; } }

// ---- blobs: smooth unions of round cones and ellipsoids, meshed with surface nets -----------------------------
/** prim: { a:[x,y,z], b:[x,y,z], r, r2, bone } (a tapered capsule) or { c:[x,y,z], e:[rx,ry,rz], bone } (an ellipsoid); cut: true subtracts it */
function sd(p, x, y, z) {
  if (p.e) {
    const dx = x - p.c[0], dy = y - p.c[1], dz = z - p.c[2], [a, b, c] = p.e;
    const k0 = Math.sqrt((dx / a) ** 2 + (dy / b) ** 2 + (dz / c) ** 2), k1 = Math.sqrt((dx / (a * a)) ** 2 + (dy / (b * b)) ** 2 + (dz / (c * c)) ** 2);
    return k1 < 1e-9 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1;
  }
  const A = p.a, B = p.b, bx = B[0] - A[0], by = B[1] - A[1], bz = B[2] - A[2], px = x - A[0], py = y - A[1], pz = z - A[2];
  const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1e-9)));
  const r = p.r + ((p.r2 === undefined ? p.r : p.r2) - p.r) * t;
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - r;
}
export function blob(prims, { k = 0.04, cell = 0.02, color = '#ffffff' } = {}) {
  const solid = prims.filter(p => !p.cut), cuts = prims.filter(p => p.cut);
  const f = (x, y, z) => {
    let d = 1e9;
    for (const p of solid) { const e = sd(p, x, y, z), kk = p.k === undefined ? k : p.k; if (e < d + kk || d === 1e9) { const h = Math.max(kk - Math.abs(d - e), 0) / (kk || 1); d = Math.min(d, e) - h * h * kk * 0.25; } }
    for (const p of cuts) d = Math.max(d, -sd(p, x, y, z));
    return d;
  };
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of solid) for (let i = 0; i < 3; i++) {
    const vals = p.e ? [p.c[i] - p.e[i], p.c[i] + p.e[i]] : [Math.min(p.a[i] - p.r, p.b[i] - (p.r2 ?? p.r)), Math.max(p.a[i] + p.r, p.b[i] + (p.r2 ?? p.r))];
    lo[i] = Math.min(lo[i], vals[0]); hi[i] = Math.max(hi[i], vals[1]);
  }
  const pad = cell * 2.5, N = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i] + pad * 2) / cell) + 1), [nx, ny, nz] = N;
  const o = lo.map(v => v - pad), F = new Float32Array(nx * ny * nz);
  for (let k2 = 0, n = 0; k2 < nz; k2++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[n++] = f(o[0] + i * cell, o[1] + j * cell, o[2] + k2 * cell);
  const id = new Int32Array(F.length).fill(-1), pos = [], idx = [], at = (i, j, k2) => i + nx * (j + ny * k2);
  const EDGE = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const c = new Float32Array(8);
  for (let k2 = 0; k2 < nz - 1; k2++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let q = 0; q < 8; q++) { c[q] = F[at(i + (q & 1), j + (q >> 1 & 1), k2 + (q >> 2))]; if (c[q] < 0) mask |= 1 << q; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of EDGE) {
      if ((c[a] < 0) === (c[b] < 0)) continue;
      const t = c[a] / (c[a] - c[b]);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++;
    }
    id[at(i, j, k2)] = pos.length / 3;
    pos.push(o[0] + (i + sx / n) * cell, o[1] + (j + sy / n) * cell, o[2] + (k2 + sz / n) * cell);
  }
  const quad = (a, b, c2, d, fl) => { if (a < 0 || b < 0 || c2 < 0 || d < 0) return; if (fl) idx.push(a, c2, b, b, c2, d); else idx.push(a, b, c2, b, d, c2); };
  for (let k2 = 1; k2 < nz - 1; k2++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = F[at(i, j, k2)] < 0;
    if (s !== F[at(i + 1, j, k2)] < 0) quad(id[at(i, j - 1, k2 - 1)], id[at(i, j, k2 - 1)], id[at(i, j - 1, k2)], id[at(i, j, k2)], !s);
    if (s !== F[at(i, j + 1, k2)] < 0) quad(id[at(i - 1, j, k2 - 1)], id[at(i, j, k2 - 1)], id[at(i - 1, j, k2)], id[at(i, j, k2)], s);
    if (s !== F[at(i, j, k2 + 1)] < 0) quad(id[at(i - 1, j - 1, k2)], id[at(i, j - 1, k2)], id[at(i - 1, j, k2)], id[at(i, j, k2)], !s);
  }
  const nv = pos.length / 3, P = new Float32Array(pos), Nn = new Float32Array(nv * 3), col = new Float32Array(nv * 3), si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), e = cell * 0.7;
  tmpC.set(color);
  for (let v = 0; v < nv; v++) {
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
    let gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
    Nn[v * 3] = gx; Nn[v * 3 + 1] = gy; Nn[v * 3 + 2] = gz;
    // pull the vertex onto the surface
    const d = Math.max(-cell, Math.min(cell, f(x, y, z))); P[v * 3] -= gx * d; P[v * 3 + 1] -= gy * d; P[v * 3 + 2] -= gz * d;
    let cc = tmpC;
    // colour and bones from the nearest shapes
    let best = 1e9; const W = {};
    for (const p of solid) { const q = sd(p, x, y, z); if (q < best) { best = q; if (p.color) cc = p._c || (p._c = new THREE.Color(p.color)); else cc = tmpC; } }
    for (const p of solid) { const q = Math.exp(-(sd(p, x, y, z) - best) / 0.022); W[p.bone] = (W[p.bone] || 0) + q; }
    const top = Object.entries(W).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, b) => a + b[1], 0);
    top.forEach(([b, w], i) => { si[v * 4 + i] = +b; sw[v * 4 + i] = w / sum; });
    col[v * 3] = cc.r; col[v * 3 + 1] = cc.g; col[v * 3 + 2] = cc.b;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.setIndex(idx);
  return g;
}
export function mergeBlobs(list) { return list.length === 1 ? list[0] : BufferGeometryUtils.mergeGeometries(list, false); }
