/*
 * The six rooms and their beds. Each arena is one Group of merged, vertex-coloured meshes plus a few moving
 * bits; the mattress is a springy sheet that dents under feet and ripples when someone lands.
 */
import * as THREE from './three-shim.js';
import { Lump, soft, pattern, rbox, sph, cyl, cone, tor, cap, lathe } from './build.js';

export const BED_H = 0.72;           // top of the mattress above the floor
const S = Math.PI / 2, TAU = Math.PI * 2;
const rnd = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function canvasTex(w, h, draw, rep = null) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t;
}
function plane(w, h, mat, pos, rot = [0, 0, 0], recv = true) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(...pos); m.rotation.set(...rot); m.receiveShadow = recv; return m; }
function printed(pat, a, b, rx, ry, rough = 0.95) { const t = pattern(pat, a, b).clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return new THREE.MeshStandardMaterial({ map: t, roughness: rough }); }

// ---- the mattress ----------------------------------------------------------------------------------------
const NX = 44, NZ = 14;
class Mattress {
  constructor({ W, D = 1.9, thick = 0.34, mat, side = '#f4efe6', round = 0.09 }) {
    this.W = W; this.D = D; const w = W * 2 + 0.16, n = (NX + 1) * (NZ + 1);
    this.w = w; this.h = new Float32Array(n); this.v = new Float32Array(n);
    const g = this.geo = new THREE.BoxGeometry(w, thick, D, NX, 5, NZ), p = g.attributes.position, uv = g.attributes.uv; this.base = p.array.slice(); this.map = new Int32Array(p.count).fill(-1); this.k = new Float32Array(p.count); this.grid = new Float32Array(p.count * 2);
    const nn = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      this.grid[i * 2] = (x / w + 0.5) * NX; this.grid[i * 2 + 1] = (z / D + 0.5) * NZ; this.k[i] = y / thick + 0.5;
      if (Math.abs(nn.getY(i)) > 0.5) uv.setXY(i, x * 0.8, z * 0.8); else uv.setXY(i, (Math.abs(nn.getX(i)) > 0.5 ? z : x) * 0.8, y * 0.8);
      // round the edges
      const rx = Math.max(0, Math.abs(x) - (w / 2 - round)), ry = Math.max(0, Math.abs(y) - (thick / 2 - round)), rz = Math.max(0, Math.abs(z) - (D / 2 - round)), l = Math.hypot(rx, ry, rz);
      if (l > round) { const f = round / l; x = Math.sign(x) * (Math.min(Math.abs(x), w / 2 - round) + rx * f); y = Math.sign(y) * (Math.min(Math.abs(y), thick / 2 - round) + ry * f); z = Math.sign(z) * (Math.min(Math.abs(z), D / 2 - round) + rz * f); }
      this.base.set([x, y - thick / 2, z], i * 3);
    }
    p.array.set(this.base); g.computeVertexNormals();
    this.mesh = new THREE.Mesh(g, mat); this.mesh.castShadow = this.mesh.receiveShadow = true; void side;
    this.offset = null;
  }
  /** Push the sheet down at x, z (dv: speed). */
  poke(x, z, dv, r = 0.42) {
    const gx = (x / this.w + 0.5) * NX, gz = (z / this.D + 0.5) * NZ, sx = NX / this.w, sz = NZ / this.D;
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const d = ((i - gx) / sx) ** 2 + ((j - gz) / sz) ** 2; this.v[j * (NX + 1) + i] -= dv * Math.exp(-d / (r * r)); }
  }
  update(dt, feet) {
    const { h, v } = this, n = 2, k = dt / n;
    for (let s = 0; s < n; s++) {
      for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
        const q = j * (NX + 1) + i, a = h[i > 0 ? q - 1 : q], b = h[i < NX ? q + 1 : q], c = h[j > 0 ? q - NX - 1 : q], d = h[j < NZ ? q + NX + 1 : q];
        v[q] += ((a + b + c + d - 4 * h[q]) * 420 - h[q] * 150 - v[q] * 7) * k;
      }
      for (let q = 0; q < h.length; q++) { h[q] += v[q] * k; if (h[q] < -0.2) h[q] = -0.2; if (h[q] > 0.16) h[q] = 0.16; }
    }
    for (const f of feet) this.poke(f.x, f.z, f.w * dt * 11, 0.24);
    const p = this.geo.attributes.position, B = this.base, off = this.offset;
    for (let i = 0; i < p.count; i++) {
      const gx = this.grid[i * 2], gz = this.grid[i * 2 + 1], i0 = Math.min(NX - 1, gx | 0), j0 = Math.min(NZ - 1, gz | 0), u = gx - i0, w = gz - j0, q = j0 * (NX + 1) + i0;
      const y = (h[q] * (1 - u) + h[q + 1] * u) * (1 - w) + (h[q + NX + 1] * (1 - u) + h[q + NX + 2] * u) * w;
      p.array[i * 3 + 1] = B[i * 3 + 1] + (y + (off ? off(B[i * 3]) : 0)) * this.k[i];
    }
    p.needsUpdate = true; this.geo.computeVertexNormals();
  }
  at(x, z) { const gx = Math.max(0, Math.min(NX, (x / this.w + 0.5) * NX)), gz = Math.max(0, Math.min(NZ, (z / this.D + 0.5) * NZ)); return this.h[Math.round(gz) * (NX + 1) + Math.round(gx)]; }
}

// ---- shared furniture -------------------------------------------------------------------------------------
const book = (l, x, y, z, r, n, cols, dir = 0) => { let o = 0; for (let i = 0; i < n; i++) { const w = 0.035 + r() * 0.035, h = 0.2 + r() * 0.1, c = cols[(r() * cols.length) | 0], t = r() < 0.12 ? 0.18 : 0; if (dir) l.add(rbox(0.17, h, w, 0.006, 1), c, [x, y + h / 2, z + o], [t, 0, 0]); else l.add(rbox(w, h, 0.17, 0.006, 1), c, [x + o, y + h / 2, z], [0, 0, t]); o += w + 0.004 + t * 0.12; } return o; };
function lamp(l, glow, x, y, z, s, base, shade) { l.at([x, y, z], [0, 0, 0], s, q => { q.add(lathe([[0, 0], [0.13, 0], [0.14, 0.03], [0.05, 0.06], [0.03, 0.12], [0.09, 0.24], [0.08, 0.34], [0.025, 0.4], [0.02, 0.5], [0, 0.5]]), base); }); glow.at([x, y, z], [0, 0, 0], s, q => q.add(new THREE.CylinderGeometry(0.15, 0.26, 0.3, 26, 1, true), shade, [0, 0.62, 0])); }
function plant(l, x, y, z, s, pot = '#d9774a') { l.at([x, y, z], [0, 0, 0], s, q => { q.add(lathe([[0, 0], [0.13, 0], [0.18, 0.28], [0.2, 0.28], [0.2, 0.34], [0.16, 0.34], [0.15, 0.3], [0, 0.3]]), pot); for (let i = 0; i < 13; i++) { const t = i * 2.4, a = 0.25 + (i % 5) * 0.2; q.add(sph(0.12), i % 3 ? '#4f9a5a' : '#6fbf6a', [Math.cos(t) * a * 0.34, 0.52 + (1 - a) * 0.42, Math.sin(t) * a * 0.34], [Math.sin(t) * a, 0, -Math.cos(t) * a], [0.42, 1.9, 0.16]); } }); }
function teddy(l, x, y, z, s, c, ry = 0) { l.at([x, y, z], [0, ry, 0], s, q => { const d = '#' + new THREE.Color(c).multiplyScalar(0.82).getHexString(); q.add(sph(0.2), c, [0, 0.19, 0], [0, 0, 0], [1, 1.05, 0.9]); q.add(sph(0.17), c, [0, 0.5, 0.02]); q.add(sph(0.075), '#f4dfc0', [0, 0.46, 0.15], [0, 0, 0], [1.1, 0.8, 0.8]); q.add(sph(0.025), '#23181c', [0, 0.485, 0.215]); for (const k of [-1, 1]) { q.add(sph(0.065), c, [k * 0.125, 0.635, 0], [0, 0, 0], [1, 1, 0.6]); q.add(sph(0.02), '#23181c', [k * 0.065, 0.54, 0.165]); q.add(cap(0.06, 0.12), c, [k * 0.2, 0.26, 0.06], [0.6, 0, k * 0.8]); q.add(cap(0.07, 0.1), d, [k * 0.12, 0.06, 0.17], [S, 0, 0]); } q.add(sph(0.12), '#f4dfc0', [0, 0.19, 0.1], [0, 0, 0], [1, 1.1, 0.7]); }); }
function bedFrame(l, W, D, c, { head = 'plain', post = 0.16, leg = 0.38 } = {}) {
  const d2 = '#' + new THREE.Color(c).multiplyScalar(0.8).getHexString(), w = W * 2 + 0.3;
  l.add(rbox(w, 0.2, D + 0.14, 0.05), c, [0, 0.32, 0]); for (const x of [-1, 1]) for (const z of [-1, 1]) l.add(cyl(0.06, 0.05, leg, 14), d2, [x * (w / 2 - 0.14), leg / 2, z * (D / 2 - 0.05)]);
  void head; void post;
}
function windowFrame(l, x, y, z, w, h, c = '#ffffff') { const t = 0.08; for (const s of [-1, 1]) { l.add(rbox(t, h + t, 0.12, 0.02), c, [x + s * w / 2, y, z]); l.add(rbox(w + t * 2, t, 0.12, 0.02), c, [x, y + s * h / 2, z]); } l.add(rbox(0.045, h, 0.07, 0.015), c, [x, y, z]); l.add(rbox(w, 0.045, 0.07, 0.015), c, [x, y + h * 0.06, z]); l.add(rbox(w + 0.34, 0.06, 0.24, 0.02), c, [x, y - h / 2 - 0.05, z + 0.08]); }
function curtain(l, x, y0, z, w, h, c, side) { const n = 7; for (let i = 0; i < n; i++) { const u = i / (n - 1); l.add(cap(w / n * 0.72, h - 0.1), i % 2 ? c : '#' + new THREE.Color(c).multiplyScalar(0.9).getHexString(), [x + side * u * w, y0 + h / 2, z + (i % 2) * 0.04], [0, 0, side * u * 0.02], [1, 1, 0.8]); } }
function nightSky(w, h, moon = true, top = '#141a4a', bot = '#5a4a9a') { return new THREE.MeshBasicMaterial({ map: canvasTex(512, 512, (x, W, H) => { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top); g.addColorStop(1, bot); x.fillStyle = g; x.fillRect(0, 0, W, H); const r = rnd(77); x.fillStyle = '#fff'; for (let i = 0; i < 130; i++) { x.globalAlpha = 0.3 + r() * 0.7; x.beginPath(); x.arc(r() * W, r() * H * 0.85, 0.6 + r() * 1.7, 0, 7); x.fill(); } x.globalAlpha = 1; if (moon) { const m = x.createRadialGradient(360, 130, 20, 360, 130, 130); m.addColorStop(0, 'rgba(255,246,200,.75)'); m.addColorStop(1, 'rgba(255,246,200,0)'); x.fillStyle = m; x.fillRect(0, 0, W, H); x.fillStyle = '#fff6cf'; x.beginPath(); x.arc(360, 130, 42, 0, 7); x.fill(); x.fillStyle = 'rgba(230,214,160,.6)'; for (const [a, b, c] of [[348, 118, 9], [372, 142, 12], [376, 112, 6]]) { x.beginPath(); x.arc(a, b, c, 0, 7); x.fill(); } } x.fillStyle = '#1c1f4a'; for (let i = 0; i < 9; i++) { const bx = i * 64 - 10, bh = 40 + r() * 70; x.fillRect(bx, H - bh, 58, bh); x.fillStyle = '#ffd98a'; for (let k = 0; k < 5; k++) if (r() < 0.6) x.fillRect(bx + 8 + (k % 3) * 16, H - bh + 12 + ((k / 3) | 0) * 20, 7, 9); x.fillStyle = '#1c1f4a'; } }) }); }
function picture(w, h, draw, frame, l, pos) { l.add(rbox(w + 0.09, h + 0.09, 0.05, 0.015), frame, pos); return plane(w, h, new THREE.MeshStandardMaterial({ map: canvasTex(256, Math.round(256 * h / w), draw), roughness: 0.8 }), [pos[0], pos[1], pos[2] + 0.03]); }
function strand(g, l, pts, n, cols, bulb = 0.032) { // a string of lights along a sagging line; bulbs glow
  for (let s = 0; s < pts.length - 1; s++) { const A = pts[s], B = pts[s + 1]; let prev = null; for (let i = 0; i <= n; i++) { const u = i / n, p = [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u - Math.sin(u * Math.PI) * 0.28, A[2] + (B[2] - A[2]) * u]; if (prev) { const d = V(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]), len = d.length(); l.add(cyl(0.006, 0.006, len, 5), '#3a3550', [(p[0] + prev[0]) / 2, (p[1] + prev[1]) / 2, (p[2] + prev[2]) / 2], [0, 0, Math.atan2(d.y, d.x) - S]); } if (i < n || s === pts.length - 2) g.add(sph(bulb, 10, 8), cols[(s * n + i) % cols.length], [p[0], p[1] - 0.045, p[2]], [0, 0, 0], [1, 1.35, 1]); prev = p; } }
}

// ---- the arenas ---------------------------------------------------------------------------------------------
/** Pools of light [x, y, z, size, colour, strength, flicker] in world space, and the colour of the dust in the air. */
const GLOW = {
  bedroom: [[[4.75, 0.97, -2.72, 2.3, 0xffc878, 0.75], [1.06, 2.5, -3.1, 2.4, 0x8fa4ff, 0.26], [0.4, 1.2, -2.6, 5.5, 0x5f7fff, 0.22]], 0xbfd0ff],
  granny: [[[2.65, 1.06, -2.7, 2.5, 0xffb060, 0.7], [0.2, 0.0, -2.3, 3.0, 0xff7a2f, 0.4, 9], [-4.4, 0.8, -2.4, 3.6, 0xff9a50, 0.16]], 0xffd9a0],
  hotel: [[[0, 3.6, -1.5, 5.2, 0xffd080, 0.6], [-4.8, 1.8, -2.4, 4.2, 0xffb060, 0.2], [4.8, 1.8, -2.4, 4.2, 0xffb060, 0.2], [0, -0.55, 1.2, 4.6, 0x4fc8ff, 0.3]], 0xffe2a8],
  truck: [[], null],
  pool: [[[-1.6, 3.6, -6.4, 3.4, 0xffc070, 0.3], [2.6, 3.4, -6.4, 3.4, 0xffc070, 0.3], [-9, 5.8, -40, 30, 0xffd890, 0.55]], 0xfff0c0],
  cloud: [[[4.3, 4.6, -10.5, 9, 0xffe0a0, 0.5], [-4, 1.5, -8, 9, 0xff7fd0, 0.16], [2, -1, -8, 11, 0x7f9fff, 0.2], [-3.1, 0.08, 0.98, 0.9, 0xffe6a0, 0.6], [3.1, 0.08, 0.98, 0.9, 0xffe6a0, 0.6]], 0xfff0b0],
};
/** Returns { group, bed, light, fog, update(dt, m), floorY } for ARENAS[id]. W: half length of the bed. */
export function buildArena(id, W) {
  const A = { id, group: new THREE.Group(), W, tick: [], edge: true, bg: 0x2a2350, light: {}, floorY: -BED_H, splash: false };
  MAKE[id](A, W); [A.glows, A.motes] = GLOW[id]; A.group.position.y = -BED_H; // world y = 0 is the top of the mattress
  A.update = (dt, m, t) => A.tick.forEach(f => f(dt, m, t));
  return A;
}
/** Room shell: floor, back wall with a skirting board, side walls. */
function room(A, { w = 13, h = 5.2, d = 7.5, floor, wall, side, skirt = '#ffffff', z = -3.2 }) {
  // walls and floor run on past the edge of a tall phone screen (the pattern keeps its size)
  const tall = 2.6, long = 2, big = (m, u, v0, v1) => { const a = m.geometry.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, v0 + a.getY(i) * (v1 - v0)); return m; };
  const g = A.group, fd = d + 3, H = h * tall; g.add(big(plane(w, fd * long, floor, [0, 0, z + fd * long / 2], [-S, 0, 0]), 1, 1 - long, 1)); g.add(big(plane(w, H, wall, [0, H / 2, z]), 1, 0, tall)); const sw = side || wall;
  g.add(big(plane(d, H, sw, [-w / 2, H / 2, z + d / 2], [0, S, 0]), d / w, 0, tall)); g.add(big(plane(d, H, sw, [w / 2, H / 2, z + d / 2], [0, -S, 0]), d / w, 0, tall));
  A.l.add(rbox(w, 0.22, 0.06, 0.015), skirt, [0, 0.11, z + 0.03]); for (const s of [-1, 1]) A.l.add(rbox(0.06, 0.22, d, 0.015), skirt, [s * (w / 2 - 0.03), 0.11, z + d / 2]);
  A.z = z;
}
function begin(A) { A.l = new Lump(); A.g = new Lump(); }
function finish(A, { glow = 1.1 } = {}) { if (A.l.geos.length) A.group.add(A.l.mesh(soft({ roughness: 0.7, rim: false }))); if (A.g.geos.length) { const m = A.g.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false }), { cast: false, receive: false }); m.material.color.setScalar(glow); A.group.add(m); } }
function makeBed(A, W, D, mat, frame) { if (frame) bedFrame(A.l, W, D, frame); A.bed = new Mattress({ W, D, mat }); A.bed.mesh.position.y = BED_H; A.group.add(A.bed.mesh); }
const blanket = (pat, a, b, o = {}) => new THREE.MeshStandardMaterial({ map: pattern(pat, a, b), roughness: 0.92, ...o });

const MAKE = {
  bedroom(A, W) {
    begin(A); const { l, g } = A, r = rnd(5);
    room(A, { floor: printed('planks', '#c98f5e', '#7a4a2a', 5, 4), wall: printed('stars', '#3f4a6e', '#4a5680', 9, 4), skirt: '#d9dbe2' });
    makeBed(A, W, 1.9, blanket('quilt', '#a9b8d2', '#e6dccd'), '#e9edff');
    // headboards at both ends, low enough to fall over
    for (const s of [-1, 1]) { l.add(rbox(0.1, 0.42, 1.94, 0.05), '#e9edff', [s * (W + 0.19), 0.42, 0]); for (const z of [-1, 1]) { l.add(cyl(0.055, 0.055, 0.68, 16), '#b48a55', [s * (W + 0.19), 0.36, z * 0.95]); l.add(sph(0.075), '#d0a76a', [s * (W + 0.19), 0.72, z * 0.95]); } }
    // window with a night sky
    A.group.add(plane(2.3, 1.9, nightSky(undefined, undefined, true, '#0d1733', '#45608c'), [0.4, 2.75, A.z + 0.02])); windowFrame(l, 0.4, 2.75, A.z + 0.05, 2.3, 1.9); l.add(cyl(0.03, 0.03, 3.6), '#b48a55', [0.4, 3.92, A.z + 0.22], [0, 0, S]); curtain(l, -1.3, 1.5, A.z + 0.22, 0.62, 2.4, '#b9786f', 1); curtain(l, 2.1, 1.5, A.z + 0.22, 0.62, 2.4, '#b9786f', -1);
    // book shelf
    l.at([-4.2, 0, A.z + 0.32], [0, 0, 0], 1, q => { q.add(rbox(1.9, 2.5, 0.08, 0.02), '#f0e3cf', [0, 1.25, -0.2]); for (const s of [-1, 1]) q.add(rbox(0.09, 2.5, 0.46, 0.02), '#f7ecd9', [s * 0.92, 1.25, 0]); for (let i = 0; i < 5; i++) q.add(rbox(1.8, 0.07, 0.44, 0.015), '#f7ecd9', [0, 0.06 + i * 0.6, 0]); const C = ['#e85a5a', '#4f9be8', '#ffc24a', '#5fbf7f', '#a06fe0', '#ff8fb8', '#f4f1ea']; book(q, -0.8, 0.7, 0.02, r, 14, C); book(q, -0.8, 1.3, 0.02, r, 9, C); book(q, 0.1, 1.9, 0.02, r, 12, C); teddy(q, 0.42, 1.29, 0.05, 0.62, '#c98a4f'); q.add(sph(0.17), '#e85a5a', [-0.55, 0.28, 0.02]); q.add(rbox(0.3, 0.24, 0.26, 0.03), '#4f9be8', [0.1, 0.22, 0.02]); q.add(rbox(0.24, 0.2, 0.24, 0.03), '#ffc24a', [0.45, 0.2, 0.02]); q.add(cone(0.12, 0.3, 4), '#5fbf7f', [0.45, 0.45, 0.02], [0, 0.78, 0]); for (let i = 0; i < 5; i++) q.add(tor(0.11 - i * 0.013, 0.035, 18), C[i], [-0.4, 1.94 + i * 0.06, 0.02], [S, 0, 0]); q.add(sph(0.2), '#7fd0ff', [-0.3, 2.72, 0]); q.add(cyl(0.03, 0.1, 0.12), '#8a5a34', [-0.3, 2.5, 0]); });
    // desk with lamp and a goldfish
    l.at([4.35, 0, A.z + 0.5], [0, 0, 0], 1, q => { q.add(rbox(1.8, 0.08, 0.8, 0.025), '#f7ecd9', [0, 0.95, 0]); for (const s of [-1, 1]) q.add(rbox(0.08, 0.92, 0.7, 0.02), '#e2cfae', [s * 0.8, 0.47, 0]); for (let i = 0; i < 3; i++) { q.add(rbox(0.5, 0.25, 0.68, 0.02), '#ffffff', [0.5, 0.2 + i * 0.28, 0.03]); q.add(sph(0.03), '#ffb84f', [0.5, 0.2 + i * 0.28, 0.4]); } q.add(sph(0.2), '#bfe8ff', [-0.5, 1.17, 0]); q.add(sph(0.07), '#ff8a3f', [-0.47, 1.15, 0.12], [0, 0, 0], [1.4, 1, 0.8]); });
    lamp(l, g, 4.75, 0.99, A.z + 0.45, 1, '#ff8f8f', '#ffe9a8');
    // posters
    A.group.add(picture(0.9, 1.15, (x, w, h) => { x.fillStyle = '#ff8a5a'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffd98a'; x.beginPath(); x.arc(w * 0.5, h * 0.4, 70, 0, 7); x.fill(); x.fillStyle = '#3a2f6a'; x.beginPath(); x.moveTo(w * 0.5, h * 0.12); x.lineTo(w * 0.62, h * 0.5); x.lineTo(w * 0.38, h * 0.5); x.fill(); x.fillRect(w * 0.4, h * 0.45, w * 0.2, h * 0.24); x.fillStyle = '#fff'; x.beginPath(); x.arc(w * 0.5, h * 0.4, 15, 0, 7); x.fill(); x.fillStyle = '#ff5f5f'; x.beginPath(); x.moveTo(w * 0.42, h * 0.7); x.lineTo(w * 0.5, h * 0.88); x.lineTo(w * 0.58, h * 0.7); x.fill(); }, '#ffffff', l, [-2.35, 2.7, A.z + 0.04]));
    A.group.add(picture(1, 0.75, (x, w, h) => { x.fillStyle = '#8fe0c0'; x.fillRect(0, 0, w, h); x.fillStyle = '#3f8f6a'; x.beginPath(); x.ellipse(w * 0.45, h * 0.62, 66, 40, 0, 0, 7); x.fill(); x.fillRect(w * 0.6, h * 0.22, 22, 80); x.beginPath(); x.ellipse(w * 0.7, h * 0.24, 36, 20, 0, 0, 7); x.fill(); x.fillRect(w * 0.3, h * 0.7, 18, 40); x.fillRect(w * 0.52, h * 0.7, 18, 40); x.fillStyle = '#fff'; x.beginPath(); x.arc(w * 0.72, h * 0.21, 6, 0, 7); x.fill(); }, '#ffb84f', l, [3.35, 2.75, A.z + 0.04]));
    strand(g, l, [[-6.2, 4.4, A.z + 0.25], [-2.2, 4.5, A.z + 0.25], [2.2, 4.5, A.z + 0.25], [6.2, 4.4, A.z + 0.25]], 9, ['#ffe08a', '#ff9f8f', '#9fd8ff', '#c8a8ff']);
    // rug, toys on the floor
    const rug = new THREE.Mesh(new THREE.CircleGeometry(2.6, 48), new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (x, w) => { ['#9a6d66', '#cdbd9f', '#5f7f88', '#e6dfd2', '#56658f'].forEach((c, i) => { x.fillStyle = c; x.beginPath(); x.arc(w / 2, w / 2, w / 2 * (1 - i * 0.2), 0, 7); x.fill(); }); }), roughness: 1 })); rug.rotation.x = -S; rug.position.set(0, 0.012, 1.4); rug.receiveShadow = true; A.group.add(rug);
    teddy(l, -4.3, 0, 0.1, 1.5, '#d9a05a', 0.7); teddy(l, 4.6, 0, 0.35, 1.15, '#b08fd8', -0.7); for (const [x, z, c, t] of [[-3.5, 1.7, '#e85a5a', 0.3], [-3.2, 1.4, '#4f9be8', 0.9], [-3.36, 1.55, '#ffc24a', 0.5]]) l.add(rbox(0.26, 0.26, 0.26, 0.03), c, [x, c === '#ffc24a' ? 0.39 : 0.13, z], [0, t, 0]); l.add(sph(0.24), '#ff6f6f', [3.7, 0.24, 1.7]); l.add(tor(0.241, 0.02, 30), '#ffffff', [3.7, 0.24, 1.7], [0.6, 0.3, 0]);
    A.light = { sky: 0xbcc8ff, ground: 0x8a6a7a, hemi: 1.15, key: 0xffdcae, keyI: 2.5, pos: [3.4, 6.5, 5], fill: 0x8fa8ff, fillI: 1.0, fillPos: [-5, 3, -1] }; A.bg = 0x232a5a;
    finish(A);
  },

  granny(A, W) {
    begin(A); const { l, g } = A, r = rnd(11);
    room(A, { floor: printed('planks', '#9a6240', '#5a3422', 5, 4), wall: printed('flowers', '#e4d3c1', '#d3aa9c', 11, 4.6), skirt: '#fff8ec' });
    l.add(rbox(13, 0.07, 0.06, 0.015), '#c98f6a', [0, 1.55, A.z + 0.04]); A.group.add(plane(13, 1.35, printed('stripes', '#a8c4a0', '#98b68f', 14, 1), [0, 0.88, A.z + 0.015]));
    makeBed(A, W, 1.9, blanket('knit', '#b0606c', '#e9d8c4'), '#8a5232'); for (const s of [-1, 1]) { l.add(rbox(0.1, 0.4, 1.94, 0.05), '#8a5232', [s * (W + 0.19), 0.42, 0]); for (const z of [-1, 1]) { l.add(lathe([[0, 0], [0.06, 0], [0.05, 0.2], [0.075, 0.3], [0.045, 0.4], [0.075, 0.55], [0.05, 0.6], [0.085, 0.72], [0, 0.8]], 18), '#7a4428', [s * (W + 0.19), 0, z * 0.95]); } }
    // fireplace
    l.at([0.2, 0, A.z + 0.3], [0, 0, 0], 1, q => { for (const s of [-1, 1]) q.add(rbox(0.42, 1.7, 0.6, 0.03), '#a5604e', [s * 0.92, 0.85, 0]); q.add(rbox(2.3, 0.4, 0.6, 0.03), '#a5604e', [0, 1.6, 0]); q.add(rbox(2.7, 0.12, 0.78, 0.03), '#fff8ec', [0, 1.86, 0.02]); q.add(rbox(1.5, 1.4, 0.1, 0.01), '#2a1a1c', [0, 0.7, -0.2]); q.add(rbox(2.5, 0.08, 1.0, 0.02), '#8a8f9a', [0, 0.04, 0.2]); for (const s of [-1, 1]) q.add(cyl(0.09, 0.09, 0.9, 12), '#6a4028', [0, 0.17 + (s + 1) * 0.06, 0.05], [0, s * 0.35, S]);
      for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) for (const s of [-1, 1]) if (i < 5) q.add(rbox(0.19, 0.11, 0.02, 0.01, 1), (i + j) % 3 ? '#985545' : '#b87563', [s * 0.92 + (j % 2 ? 0.1 : -0.1), 0.2 + i * 0.27 + (j % 2) * 0.13, 0.3]); });
    const fl = []; for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(cone(0.13, 0.5, 10), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffc24a : 0xff7a2f, toneMapped: false })); m.position.set(0.2 + (i - 2) * 0.14, 0.5, A.z + 0.38 + (i % 2) * 0.05); A.group.add(m); fl.push(m); } const fire = new THREE.PointLight(0xff9a55, 3.2, 6, 1.6); fire.position.set(0.2, 0.7, A.z + 0.9); A.group.add(fire);
    A.tick.push((dt, m, t) => { fl.forEach((f, i) => { const k = 0.8 + Math.sin(t * (9 + i * 2) + i) * 0.25; f.scale.set(1, k, 1); f.position.y = 0.28 + 0.24 * k; }); fire.intensity = 3 + Math.sin(t * 13) * 0.45 + Math.sin(t * 7.3) * 0.45; });
    // mantelpiece: clock, photos, cat figurines
    l.add(rbox(0.5, 0.42, 0.18, 0.08), '#7a4428', [0.2, 2.14, A.z + 0.32]); l.add(cyl(0.15, 0.15, 0.03, 28), '#fff8e0', [0.2, 2.15, A.z + 0.42], [S, 0, 0]); l.add(rbox(0.02, 0.11, 0.01, 0.004), '#23181c', [0.2, 2.19, A.z + 0.44]); l.add(rbox(0.08, 0.02, 0.01, 0.004), '#23181c', [0.235, 2.15, A.z + 0.44]);
    for (const [x, c] of [[-0.75, '#ffc24a'], [1.1, '#a8c4e8']]) { l.add(rbox(0.3, 0.36, 0.04, 0.015), c, [x, 2.1, A.z + 0.34], [-0.12, 0, 0]); l.add(rbox(0.22, 0.27, 0.02, 0.01), '#fff8ec', [x, 2.1, A.z + 0.365], [-0.12, 0, 0]); l.add(sph(0.07), '#e8a88a', [x, 2.1, A.z + 0.375], [0, 0, 0], [1, 1.1, 0.3]); }
    // armchair, china cupboard, grandfather clock
    l.at([-4.4, 0, A.z + 1.1], [0, 0.55, 0], 1.12, q => { const c = '#6f9a8a', d2 = '#5f877a'; q.add(rbox(1.1, 0.42, 0.95, 0.12), c, [0, 0.42, 0]); q.add(rbox(1.15, 1.05, 0.28, 0.13), c, [0, 0.85, -0.42], [-0.12, 0, 0]); for (const s of [-1, 1]) q.add(rbox(0.26, 0.62, 0.98, 0.12), d2, [s * 0.6, 0.52, 0]); q.add(rbox(0.86, 0.16, 0.8, 0.07), '#84b0a0', [0, 0.68, 0.06]); q.add(rbox(0.5, 0.42, 0.16, 0.08), '#e8788a', [0.05, 0.92, -0.18], [-0.25, 0, 0.12]); for (const s of [-1, 1]) for (const z of [-1, 1]) q.add(cyl(0.05, 0.03, 0.2, 10), '#5a3422', [s * 0.5, 0.1, z * 0.36]); });
    l.at([4.3, 0, A.z + 0.36], [0, 0, 0], 1, q => { q.add(rbox(1.9, 1, 0.6, 0.03), '#8a5232', [0, 0.5, 0]); for (const s of [-1, 1]) { q.add(rbox(0.82, 0.78, 0.04, 0.02), '#a8683f', [s * 0.45, 0.5, 0.3]); q.add(sph(0.035), '#ffd36b', [s * 0.1, 0.5, 0.34]); q.add(rbox(0.07, 1.6, 0.42, 0.02), '#8a5232', [s * 0.9, 1.8, -0.05]); } q.add(rbox(1.85, 1.6, 0.04, 0.01), '#6f4028', [0, 1.8, -0.25]); for (let i = 0; i < 3; i++) q.add(rbox(1.8, 0.05, 0.4, 0.01), '#8a5232', [0, 1.3 + i * 0.55, -0.05]); q.add(rbox(2.05, 0.14, 0.56, 0.05), '#8a5232', [0, 2.62, -0.02]); for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) { q.add(cyl(0.17, 0.17, 0.025, 24), i % 2 ? '#dfeaff' : '#ffe3ea', [-0.62 + i * 0.41, 1.52 + j * 0.55, -0.12], [S - 0.2, 0, 0]); q.add(cyl(0.1, 0.1, 0.03, 24), i % 2 ? '#7a9fd8' : '#e8788a', [-0.62 + i * 0.41, 1.52 + j * 0.55, -0.112], [S - 0.2, 0, 0]); } q.add(sph(0.17), '#dfeaff', [-0.4, 1.17, 0.05], [0, 0, 0], [1.1, 0.9, 1]); q.add(cyl(0.02, 0.04, 0.2, 10), '#dfeaff', [-0.18, 1.2, 0.05], [0, 0, -0.9]); q.add(tor(0.08, 0.02, 14), '#dfeaff', [-0.6, 1.18, 0.05]); q.add(sph(0.03), '#e8788a', [-0.4, 1.34, 0.05]); for (const x of [0.2, 0.5]) { q.add(cyl(0.08, 0.05, 0.1, 18), '#ffe3ea', [x, 1.06, 0.08]); q.add(cyl(0.12, 0.12, 0.015, 18), '#ffe3ea', [x, 1.01, 0.08]); } });
    l.at([-2.45, 0, A.z + 0.28], [0, 0, 0], 1, q => { q.add(rbox(0.66, 0.4, 0.44, 0.03), '#7a4428', [0, 0.2, 0]); q.add(rbox(0.5, 1.7, 0.34, 0.02), '#8a5232', [0, 1.2, 0]); q.add(rbox(0.7, 0.62, 0.46, 0.04), '#7a4428', [0, 2.3, 0]); q.add(cone(0.42, 0.3, 4), '#7a4428', [0, 2.75, 0], [0, 0.785, 0], [1, 1, 0.65]); q.add(cyl(0.23, 0.23, 0.03, 30), '#fff8e0', [0, 2.3, 0.23], [S, 0, 0]); q.add(rbox(0.02, 0.16, 0.01, 0.004), '#23181c', [0, 2.36, 0.255]); q.add(rbox(0.12, 0.02, 0.01, 0.004), '#23181c', [0.05, 2.3, 0.255]); q.add(rbox(0.32, 1.2, 0.02, 0.01), '#3a2018', [0, 1.2, 0.17]); });
    const pend = new Lump().add(cyl(0.012, 0.012, 0.7, 8), '#ffd36b', [0, -0.35, 0]).add(cyl(0.1, 0.1, 0.03, 24), '#ffd36b', [0, -0.72, 0], [S, 0, 0]).mesh(); pend.position.set(-2.45, 1.75, A.z + 0.48); A.group.add(pend); A.tick.push((dt, m, t) => { pend.rotation.z = Math.sin(t * 3.1) * 0.13; });
    for (const [x, y, w, h, c] of [[-1.25, 2.75, 0.62, 0.8, '#ffd36b'], [1.75, 2.8, 0.8, 0.6, '#7a4428'], [2.6, 2.5, 0.5, 0.62, '#ffd36b'], [0.2, 3.35, 1.1, 0.75, '#8a5232']]) { const hue = r(); A.group.add(picture(w, h, (q, cw, ch) => { q.fillStyle = `hsl(${hue * 360},35%,78%)`; q.fillRect(0, 0, cw, ch); q.fillStyle = ['#e8a05a', '#6a5a6a', '#f4f1ea', '#3a3040'][(hue * 4) | 0]; q.beginPath(); q.ellipse(cw / 2, ch * 0.78, 62, 58, 0, 0, 7); q.fill(); q.beginPath(); q.arc(cw / 2, ch * 0.45, 46, 0, 7); q.fill(); q.beginPath(); q.moveTo(cw / 2 - 44, ch * 0.42); q.lineTo(cw / 2 - 38, ch * 0.14); q.lineTo(cw / 2 - 8, ch * 0.3); q.moveTo(cw / 2 + 44, ch * 0.42); q.lineTo(cw / 2 + 38, ch * 0.14); q.lineTo(cw / 2 + 8, ch * 0.3); q.fill(); q.fillStyle = '#ffe36b'; q.beginPath(); q.arc(cw / 2 - 17, ch * 0.43, 9, 0, 7); q.arc(cw / 2 + 17, ch * 0.43, 9, 0, 7); q.fill(); q.fillStyle = '#23181c'; q.beginPath(); q.ellipse(cw / 2 - 17, ch * 0.43, 3, 8, 0, 0, 7); q.ellipse(cw / 2 + 17, ch * 0.43, 3, 8, 0, 0, 7); q.fill(); q.fillStyle = '#ff9fb0'; q.beginPath(); q.arc(cw / 2, ch * 0.5, 5, 0, 7); q.fill(); }, c, l, [x, y, A.z + 0.04])); }
    lamp(l, g, 2.65, 1.0, A.z + 0.42, 1.25, '#a8c4a0', '#ffe0b0'); l.add(cyl(0.34, 0.34, 0.05, 26), '#8a5232', [2.65, 0.98, A.z + 0.42]); l.add(cyl(0.05, 0.05, 0.95, 12), '#7a4428', [2.65, 0.48, A.z + 0.42]); l.add(cyl(0.25, 0.28, 0.05, 24), '#7a4428', [2.65, 0.03, A.z + 0.42]);
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (x, w) => { ['#a03a4a', '#f3d9a8', '#5f877a', '#f3d9a8', '#a03a4a', '#d98a6a'].forEach((c, i) => { x.fillStyle = c; x.beginPath(); x.arc(w / 2, w / 2, w / 2 * (1 - i * 0.16), 0, 7); x.fill(); }); }), roughness: 1 })); rug.rotation.x = -S; rug.scale.set(3.9, 2.1, 1); rug.position.set(0, 0.012, 1.1); rug.receiveShadow = true; A.group.add(rug);
    for (const [x, z, c, s] of [[-3.4, 1.4, '#6fa8e0', 0.17], [-3.75, 1.65, '#ffc24a', 0.13], [3.6, 1.5, '#a06fe0', 0.16]]) { l.add(sph(s), c, [x, s, z]); for (let i = 0; i < 4; i++) l.add(tor(s * 0.98, 0.012, 24), '#ffffff', [x, s, z], [i * 0.7, i * 0.5, 0]); } l.add(cyl(0.012, 0.012, 0.6, 8), '#e9d6b8', [-3.4, 0.28, 1.42], [0.5, 0, 0.7]); l.add(cyl(0.012, 0.012, 0.6, 8), '#e9d6b8', [-3.4, 0.28, 1.38], [-0.4, 0, -0.6]);
    A.light = { sky: 0xffe2c8, ground: 0x8a5a4a, hemi: 1.05, key: 0xffd2a0, keyI: 2.4, pos: [3, 6.5, 5.2], fill: 0xffa070, fillI: 0.7, fillPos: [-4, 2.5, 0] }; A.bg = 0x4a2a2a;
    finish(A);
  },

  hotel(A, W) {
    begin(A); const { l, g } = A;
    room(A, { w: 14, h: 5.6, floor: printed('damask', '#7a1f3f', '#c9954a', 6, 4.5), wall: printed('damask', '#2f5a5f', '#3f7075', 9, 3.8), skirt: '#f7e6c0' });
    for (const x of [-6.6, -3.1, 3.1, 6.6]) { l.add(cyl(0.2, 0.2, 5.0, 24), '#f4ead6', [x, 2.6, A.z + 0.18]); for (const y of [0.18, 5.15]) l.add(rbox(0.56, 0.3, 0.5, 0.05), '#e6b85a', [x, y, A.z + 0.2]); l.add(tor(0.21, 0.04, 24), '#e6b85a', [x, 0.42, A.z + 0.18], [S, 0, 0]); l.add(tor(0.21, 0.04, 24), '#e6b85a', [x, 4.9, A.z + 0.18], [S, 0, 0]); }
    A.group.add(plane(5.4, 3.5, nightSky(1, 1, true, '#0f1440', '#8a4a8a'), [0, 2.95, A.z + 0.02])); for (const s of [-1, 1]) curtain(l, s * 2.75, 0.3, A.z + 0.3, 0.95, 4.7, '#b8293f', -s); l.add(rbox(6.4, 0.5, 0.36, 0.1), '#b8293f', [0, 5.0, A.z + 0.32]); for (let i = 0; i < 9; i++) l.add(sph(0.36), '#a3203a', [-2.8 + i * 0.7, 4.78, A.z + 0.36], [0, 0, 0], [1, 0.75, 0.42]); for (const x of [-1.35, 1.35]) l.add(rbox(0.07, 3.5, 0.08, 0.02), '#e6b85a', [x, 2.95, A.z + 0.06]); l.add(rbox(5.5, 0.09, 0.2, 0.03), '#e6b85a', [0, 1.18, A.z + 0.1]);
    // glowing water bed on a golden base
    const wm = new THREE.MeshPhysicalMaterial({ map: canvasTex(256, 256, (x, w) => { x.fillStyle = '#59c4e8'; x.fillRect(0, 0, w, w); x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 5; const q = rnd(3); for (let i = 0; i < 16; i++) { x.beginPath(); const a = q() * w, b = q() * w; for (const ox of [-w, 0, w]) for (const oy of [-w, 0, w]) { x.moveTo(a + ox + 40, b + oy); x.ellipse(a + ox, b + oy, 40, 24 + q() * 6, 0.4, 0, 7); } x.stroke(); } }, [0.6, 0.6]), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.12, emissive: 0x1f7fb0, emissiveIntensity: 0.35 });
    makeBed(A, W, 1.95, wm, '#e6b85a'); for (const s of [-1, 1]) { l.add(rbox(0.16, 0.46, 2.1, 0.07), '#f4ead6', [s * (W + 0.2), 0.45, 0]); for (const z of [-1, 1]) { l.add(sph(0.12), '#e6b85a', [s * (W + 0.2), 0.76, z * 1.0]); l.add(cyl(0.09, 0.11, 0.7, 18), '#e6b85a', [s * (W + 0.2), 0.35, z * 1.0]); } }
    g.add(rbox(W * 2 + 0.24, 0.03, 0.02, 0.008), '#9feaff', [0, 0.2, 1.05]);
    // chandelier
    const ch = new Lump(), cg = new Lump(); ch.add(cyl(0.02, 0.02, 1.4, 8), '#e6b85a', [0, 0.9, 0]); ch.add(sph(0.16), '#e6b85a', [0, 0.1, 0]); for (let k = 0; k < 2; k++) for (let i = 0; i < 8; i++) { const t = i / 8 * TAU + k * 0.39, R = k ? 0.5 : 0.95, y = k ? 0.3 : 0; ch.add(cyl(0.018, 0.018, R, 8), '#e6b85a', [Math.cos(t) * R / 2, y - 0.02, Math.sin(t) * R / 2], [0, -t, S]); ch.add(cyl(0.05, 0.03, 0.07, 12), '#e6b85a', [Math.cos(t) * R, y + 0.02, Math.sin(t) * R]); cg.add(sph(0.055, 12, 8), '#ffe9b0', [Math.cos(t) * R, y + 0.13, Math.sin(t) * R], [0, 0, 0], [0.8, 1.5, 0.8]); cg.add(sph(0.032, 8, 6), '#dff4ff', [Math.cos(t) * R, y - 0.12, Math.sin(t) * R], [0, 0, 0], [0.7, 1.6, 0.7]); } const cha = new THREE.Group(); cha.add(ch.mesh(soft({ roughness: 0.3, metalness: 0.6, rim: false }), { cast: false }), cg.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), { cast: false })); cha.position.set(0, 4.1, -1.4); A.group.add(cha); A.tick.push((dt, m, t) => { cha.rotation.z = Math.sin(t * 1.3) * 0.02; cha.rotation.y = t * 0.08; });
    // luggage cart, room service, sofa
    l.at([-4.7, 0, A.z + 1.2], [0, 0.35, 0], 1, q => { q.add(rbox(1.5, 0.1, 0.8, 0.03), '#b8293f', [0, 0.24, 0]); for (const s of [-1, 1]) for (const z of [-1, 1]) { q.add(sph(0.09), '#23181c', [s * 0.6, 0.09, z * 0.3]); q.add(cyl(0.028, 0.028, 1.5, 12), '#e6b85a', [s * 0.68, 1.0, z * 0.34]); } for (const z of [-1, 1]) q.add(tor(0.68, 0.028, 26, Math.PI), '#e6b85a', [0, 1.74, z * 0.34], [0, 0, 0], [1, 0.55, 1]); q.add(rbox(0.85, 0.55, 0.5, 0.06), '#8a5a34', [-0.12, 0.58, 0]); q.add(rbox(0.65, 0.4, 0.42, 0.06), '#3f7fb8', [0.05, 1.06, 0]); q.add(rbox(0.42, 0.3, 0.34, 0.05), '#e8a83f', [-0.08, 1.42, 0]); for (const x of [-0.35, 0.12]) q.add(rbox(0.06, 0.56, 0.52, 0.015), '#5a3422', [x, 0.58, 0]); q.add(tor(0.09, 0.018, 14, Math.PI), '#23181c', [0.05, 1.27, 0]); });
    l.at([4.8, 0, A.z + 1.15], [0, -0.35, 0], 1, q => { q.add(cyl(0.62, 0.62, 0.05, 34), '#ffffff', [0, 0.86, 0]); q.add(new THREE.CylinderGeometry(0.63, 0.78, 0.8, 26, 1, true), '#fbf6ea', [0, 0.46, 0]); q.add(new THREE.SphereGeometry(0.27, 26, 12, 0, TAU, 0, S), '#dfe6f0', [-0.1, 0.92, 0.05]); q.add(sph(0.04), '#e6b85a', [-0.1, 1.2, 0.05]); q.add(cyl(0.32, 0.32, 0.025, 30), '#dfe6f0', [-0.1, 0.9, 0.05]); q.add(cyl(0.1, 0.13, 0.26, 18), '#dfe6f0', [0.34, 1.0, -0.1]); q.add(cyl(0.035, 0.05, 0.36, 12), '#2f7a4f', [0.34, 1.2, -0.1], [0, 0, -0.25]); });
    plant(l, -2.0, 0, A.z + 0.7, 1.5, '#e6b85a'); plant(l, 2.0, 0, A.z + 0.7, 1.5, '#e6b85a');
    A.light = { sky: 0xffe6c0, ground: 0x6a3a4a, hemi: 1.1, key: 0xffe0b0, keyI: 2.5, pos: [1.6, 7, 4.8], fill: 0x6fd8ff, fillI: 0.9, fillPos: [-5, 2, 2] }; A.bg = 0x1f2f3a;
    A.wobble = true; finish(A);
  },

  truck(A, W) {
    begin(A); const { l, g } = A;
    // the truck stands still, the world scrolls by
    const speed = 11, road = printed('plain', '#5a5f72', '#fff', 1, 1); A.group.add(plane(90, 9, road, [0, -0.5, 0.5], [-S, 0, 0])); A.group.add(plane(90, 34, printed('dots', '#7fbf6a', '#6fae5c', 60, 22), [0, -0.52, -21], [-S, 0, 0]), plane(90, 8, printed('dots', '#7fbf6a', '#6fae5c', 60, 6), [0, -0.52, 9], [-S, 0, 0]));
    const scroll = (o, span, k = 1) => A.tick.push(dt => { for (const c of o) { c.position.x -= speed * k * dt; if (c.position.x < -span / 2) c.position.x += span; } });
    const dash = new Lump(); dash.add(rbox(1.6, 0.01, 0.14, 0.004), '#ffe9a8', [0, 0, 0]); const dg = dash.geometry(), dm = soft({ roughness: 0.9, rim: false }), ds = []; for (let i = 0; i < 16; i++) for (const z of [2.6, -2.4]) { const m = new THREE.Mesh(dg, dm); m.position.set(i * 4 - 32, -0.49, z); A.group.add(m); ds.push(m); } scroll(ds, 64);
    const mk = f => { const q = new Lump(); f(q); return q.geometry(); }, TREE = [mk(q => { q.add(cyl(0.16, 0.22, 1.2, 10), '#8a5a3a', [0, 0.6, 0]); q.add(sph(0.95), '#4f9a5a', [0, 1.9, 0]); q.add(sph(0.7), '#5fb069', [0.5, 2.4, 0.2]); q.add(sph(0.65), '#458a50', [-0.5, 2.3, -0.1]); }), mk(q => { q.add(cyl(0.14, 0.18, 0.8, 10), '#7a4a2a', [0, 0.4, 0]); for (let i = 0; i < 4; i++) q.add(cone(1.0 - i * 0.2, 1.1, 14), i % 2 ? '#3f8a5a' : '#357a50', [0, 1.1 + i * 0.65, 0]); }), mk(q => { q.add(rbox(2.6, 1.7, 2, 0.04), '#f4e3c8', [0, 0.85, 0]); q.add(cone(2.1, 1.2, 4), '#d9604a', [0, 2.3, 0], [0, 0.785, 0], [1, 1, 0.8]); q.add(rbox(0.5, 0.95, 0.06, 0.02), '#6a4a8a', [0, 0.48, 1.02]); for (const s of [-1, 1]) q.add(rbox(0.5, 0.5, 0.06, 0.02), '#8fd8ff', [s * 0.8, 1.05, 1.02]); })];
    const back = []; const r = rnd(9); for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(TREE[i % 7 === 3 ? 2 : (r() * 2) | 0], soft({ roughness: 0.85, rim: false })); m.position.set(i * 3.1 - 40, -0.52, -6 - r() * 9); m.scale.setScalar(0.85 + r() * 0.6); A.group.add(m); back.push(m); } scroll(back, 80.6);
    const posts = []; const pg = mk(q => { q.add(cyl(0.05, 0.05, 1.0, 8), '#ffffff', [0, 0.5, 0]); q.add(rbox(3.9, 0.16, 0.05, 0.02), '#dfe6f0', [2, 0.72, 0]); q.add(rbox(3.9, 0.12, 0.05, 0.02), '#dfe6f0', [2, 0.42, 0]); }); for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(pg, dm); m.position.set(i * 4 - 32, -0.5, -3.7); A.group.add(m); posts.push(m); } scroll(posts, 64);
    const hill = new Lump(); for (let i = 0; i < 9; i++) hill.add(sph(1, 26, 16), i % 2 ? '#8fc48a' : '#7ab584', [i * 11 - 44, -2.5, -34 - (i % 3) * 5], [0, 0, 0], [9 + (i % 3) * 2, 6 + (i % 4) * 1.6, 5]); A.group.add(hill.mesh(soft({ roughness: 1, rim: false }), { cast: false }));
    const cl = []; const cg = mk(q => { q.add(sph(1), '#ffffff', [0, 0, 0]); q.add(sph(0.75), '#ffffff', [0.95, -0.15, 0]); q.add(sph(0.7), '#ffffff', [-0.95, -0.2, 0]); q.add(sph(0.55), '#ffffff', [0.4, 0.55, 0]); }); for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: 0xfff4ec })); m.position.set(i * 11 - 38, 9.5 + (i * 2.3) % 4, -36); m.scale.set(2.2, 1.1, 1); A.group.add(m); cl.push(m); } scroll(cl, 77, 0.08);
    A.group.add(plane(140, 70, new THREE.MeshBasicMaterial({ map: canvasTex(16, 256, (x, w, h) => { const q = x.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#5fb4f0'); q.addColorStop(0.55, '#bfe6ff'); q.addColorStop(0.75, '#ffe6d0'); x.fillStyle = q; x.fillRect(0, 0, w, h); }), fog: false }), [0, 18, -46]));
    // the flatbed with moving boxes, and the cab in front
    const tr = A.shake = new THREE.Group(); A.group.add(tr); const T = new Lump(), len = W * 2 + 1.5; T.add(rbox(len, 0.18, 2.5, 0.04), '#8a5a3a', [0, 0.28, 0]); T.add(rbox(len + 0.1, 0.16, 2.6, 0.04), '#e0503f', [0, 0.12, 0]); for (const x of [-W + 0.4, -W + 1.35, W - 0.7]) for (const z of [-1, 1]) { T.add(cyl(0.38, 0.38, 0.3, 28), '#2a2d3a', [x, -0.13, z * 1.12], [S, 0, 0]); T.add(cyl(0.2, 0.2, 0.32, 20), '#dfe6f0', [x, -0.13, z * 1.12], [S, 0, 0]); } const cx = W + 1.65;
    T.add(rbox(1.7, 1.55, 2.4, 0.2), '#e0503f', [cx, 0.95, 0]); T.add(rbox(1.35, 0.95, 2.2, 0.22), '#e0503f', [cx - 0.08, 2.0, 0]); T.add(rbox(0.8, 0.62, 2.24, 0.1), '#8fd8ff', [cx + 0.02, 2.05, 0]); T.add(rbox(0.1, 0.6, 1.8, 0.04), '#8fd8ff', [cx + 0.6, 2.02, 0]); T.add(rbox(0.12, 0.3, 2.2, 0.05), '#dfe6f0', [cx + 0.85, 0.42, 0]); T.add(cyl(0.07, 0.07, 1.5, 14), '#dfe6f0', [cx - 0.95, 2.3, -1.0]); for (const z of [-1, 1]) T.add(cyl(0.46, 0.46, 0.32, 28), '#2a2d3a', [cx + 0.15, -0.04, z * 1.1], [S, 0, 0]);
    const box = (x, y, z, w, h, d, t = 0) => { T.add(rbox(w, h, d, 0.02), '#d9a566', [x, y + h / 2, z], [0, t, 0]); T.add(rbox(w + 0.01, h + 0.01, 0.1, 0.01), '#f0d2a0', [x, y + h / 2, z], [0, t, 0]); }; box(-W - 0.38, 0.37, -0.85, 0.5, 0.45, 0.6); box(-W - 0.4, 0.37, 0.75, 0.46, 0.36, 0.5, 0.3); box(-W - 0.4, 0.82, -0.85, 0.4, 0.34, 0.44, 0.2);
    const ln = new Lump(); for (const z of [-1, 1]) { T.add(cyl(0.03, 0.03, 0.62, 10), '#dfe6f0', [-W - 0.66, 0.66, z * 1.2]); } lamp(T, g, W + 0.5, 0.37, -0.9, 1.1, '#6fa8e0', '#ffe9a8'); void ln; tr.add(T.mesh(soft({ roughness: 0.55, rim: false })));
    A.bed = new Mattress({ W, D: 1.9, mat: blanket('stripes', '#fbfaf4', '#8fb7e8') }); A.bed.mesh.position.y = BED_H; tr.add(A.bed.mesh);
    A.tick.push((dt, m, t) => { tr.position.y = Math.sin(t * 23) * 0.006 + Math.sin(t * 9) * 0.008; });
    A.light = { sky: 0xdff0ff, ground: 0x8aa06a, hemi: 1.5, key: 0xfff2d8, keyI: 3.0, pos: [4, 8, 5], fill: 0xaed8ff, fillI: 0.7, fillPos: [-5, 3, 3] }; A.bg = 0xbfe6ff; A.fog = [0xcfeaff, 26, 60]; A.floorY = -BED_H - 0.5; A.gone = 1;
    finish(A);
  },

  pool(A, W) {
    begin(A); const { l, g } = A;
    A.group.add(plane(60, 40, printed('check', '#fbe6cc', '#f3d2b0', 26, 18), [0, 0.02, -13], [-S, 0, 0]));
    const wt = canvasTex(256, 256, (x, w) => { x.fillStyle = '#2fb8e0'; x.fillRect(0, 0, w, w); x.strokeStyle = 'rgba(255,255,255,.42)'; x.lineWidth = 6; const q = rnd(8); for (let i = 0; i < 22; i++) { const a = q() * w, b = q() * w, R = 18 + q() * 20, e = 0.6 + q() * 0.4, t = q() * 3; for (const ox of [-w, 0, w]) for (const oy of [-w, 0, w]) { x.beginPath(); x.ellipse(a + ox, b + oy, R, R * e, t, 0, 7); x.stroke(); } } }, [7, 3.4]);
    const water = plane(16, 8.4, new THREE.MeshPhysicalMaterial({ map: wt, roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.88 }), [0, 0.32, 0.6], [-S, 0, 0]); A.group.add(water, plane(16, 8.4, new THREE.MeshStandardMaterial({ color: 0x1f94c8 }), [0, -1.3, 0.6], [-S, 0, 0])); A.tick.push((dt, m, t) => { wt.offset.set(t * 0.03, Math.sin(t * 0.5) * 0.05); });
    for (const [x, z, w, d] of [[0, -3.75, 16.6, 0.5], [-8.1, 0.6, 0.5, 8.6], [8.1, 0.6, 0.5, 8.6]]) l.add(rbox(w, 0.46, d, 0.12), '#ffffff', [x, 0.22, z]); for (let i = 0; i < 20; i++) l.add(rbox(0.36, 0.1, 0.05, 0.01), i % 2 ? '#3f8fd0' : '#ffd34f', [-7.6 + i * 0.8, 0.3, -3.49]);
    // the airbed with its pillow end
    const am = new THREE.MeshPhysicalMaterial({ map: canvasTex(256, 256, (x, w) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#ff6f91' : '#fff4f6'; x.fillRect(i * 32, 0, 32, w); x.fillStyle = 'rgba(0,0,0,.07)'; x.fillRect(i * 32, 0, 5, w); } }, [1, 1]), roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.2 });
    A.raft = new THREE.Group(); A.group.add(A.raft); A.raft.position.y = BED_H; A.bed = new Mattress({ W, D: 1.95, thick: 0.4, mat: am, round: 0.19 }); A.raft.add(A.bed.mesh);
    // palms, umbrellas, loungers, bar
    const palm = (x, z, s, a) => l.at([x, 0, z], [0, a, 0], s, q => { let px = 0, py = 0; for (let i = 0; i < 9; i++) { const t = i * 0.05; q.add(cyl(0.13 - i * 0.006, 0.16 - i * 0.006, 0.48, 12), i % 2 ? '#a8784a' : '#96683e', [px, py + 0.22, 0], [0, 0, -t]); px += Math.sin(t) * 0.42; py += Math.cos(t) * 0.42; } for (let i = 0; i < 9; i++) { const t = i / 9 * TAU; for (let k = 0; k < 4; k++) q.add(sph(0.3, 10, 6), i % 2 ? '#4fae5f' : '#3f9a55', [px + Math.cos(t) * (0.3 + k * 0.42), py + 0.12 - k * k * 0.085, Math.sin(t) * (0.3 + k * 0.42)], [0, -t, -0.25 - k * 0.28], [1.25, 0.12, 0.42 - k * 0.07]); } for (let i = 0; i < 3; i++) q.add(sph(0.14), '#7a4a2a', [px + Math.cos(i * 2.1) * 0.18, py - 0.05, Math.sin(i * 2.1) * 0.18]); });
    palm(-6.4, -5.2, 1.15, 0.2); palm(6.9, -5.6, 1.3, 2.6); palm(-1.6, -8.2, 1.35, 0.4); palm(10.5, -8, 1.3, 3); palm(-11, -8.5, 1.3, 0);
    const umb = (x, z, c) => { l.add(cyl(0.035, 0.035, 2.3, 10), '#ffffff', [x, 1.15, z]); for (let i = 0; i < 8; i++) l.add(new THREE.ConeGeometry(1.25, 0.55, 3, 1, true, i / 8 * TAU, TAU / 8), i % 2 ? '#ffffff' : c, [x, 2.45, z]); l.add(sph(0.06), c, [x, 2.76, z]); }; umb(-3.7, -5.1, '#ff6f61'); umb(3.6, -5.0, '#ffc24a');
    for (const [x, c] of [[-4.6, '#4fc4c0'], [-2.8, '#4fc4c0'], [2.7, '#ff8fb0'], [4.5, '#ff8fb0']]) l.at([x, 0, -5.0], [0, 0, 0], 1, q => { q.add(rbox(0.62, 0.1, 1.2, 0.04), c, [0, 0.36, 0.2]); q.add(rbox(0.62, 0.1, 0.85, 0.04), c, [0, 0.62, -0.62], [0.72, 0, 0]); for (const s of [-1, 1]) for (const z of [-0.3, 0.7]) q.add(cyl(0.03, 0.03, 0.34, 8), '#ffffff', [s * 0.26, 0.17, z]); });
    l.at([0.6, 0, -6.4], [0, 0, 0], 1, q => { q.add(rbox(3.2, 1.05, 0.7, 0.05), '#c98a4f', [0, 0.52, 0]); for (let i = 0; i < 10; i++) q.add(cyl(0.05, 0.05, 1.0, 8), '#e0a868', [-1.45 + i * 0.32, 0.52, 0.37]); q.add(rbox(3.5, 0.09, 0.95, 0.03), '#8a5a34', [0, 1.1, 0]); for (const s of [-1, 1]) q.add(cyl(0.06, 0.06, 2.5, 10), '#a8784a', [s * 1.6, 1.25, -0.3]); q.add(cone(2.5, 0.95, 26), '#e6c06a', [0, 2.75, -0.1], [0, 0, 0], [1, 1, 0.65]); q.add(cone(2.1, 0.8, 26), '#d9ae55', [0, 3.05, -0.1], [0, 0, 0], [1, 1, 0.65]); const C = ['#ff6f61', '#6fd08a', '#ffc24a', '#a06fe0', '#4fb4e8']; for (let i = 0; i < 5; i++) { q.add(cyl(0.05, 0.06, 0.26, 12), C[i], [-1.1 + i * 0.5, 1.27, -0.1]); q.add(cyl(0.02, 0.03, 0.12, 8), C[i], [-1.1 + i * 0.5, 1.45, -0.1]); } });
    strand(g, l, [[-6.2, 4.3, -5.4], [-1.6, 4.6, -6.6], [2.6, 4.4, -6.6], [7.0, 4.6, -5.8]], 10, ['#ffe08a', '#ff9f8f', '#9ff0d0'], 0.05);
    // floating toys
    const fl = []; const tubes = [['#ff8a3f', '#ffffff', -5.8, -1.4], ['#7fd06a', '#ffe36b', 5.9, -1.7], ['#c08fff', '#ffffff', 5.2, 3.0], ['#ffd34f', '#ff6f91', -5.0, 2.9]]; for (const [a, b, x, z] of tubes) { const q = new Lump(); for (let i = 0; i < 8; i++) q.add(tor(0.5, 0.19, 8, TAU / 8), i % 2 ? a : b, [0, 0, 0], [S, 0, i / 8 * TAU]); const m = q.mesh(soft({ roughness: 0.3 })); m.position.set(x, 0.38, z); A.group.add(m); fl.push(m); } const ball = new Lump(); for (let i = 0; i < 6; i++) ball.add(new THREE.SphereGeometry(0.34, 8, 16, i / 6 * TAU, TAU / 6), ['#ff5f5f', '#ffffff', '#4f9be8', '#ffffff', '#ffd34f', '#ffffff'][i]); const bm = ball.mesh(soft({ roughness: 0.3 })); bm.position.set(-4.2, 0.55, -2.2); A.group.add(bm); fl.push(bm);
    A.tick.push((dt, m, t) => { fl.forEach((f, i) => { f.position.y = (i === 4 ? 0.52 : 0.38) + Math.sin(t * 1.6 + i * 1.7) * 0.05; f.rotation.y = t * 0.15 + i; f.rotation.z = Math.sin(t * 1.3 + i) * 0.07; }); A.raft.position.y = BED_H + Math.sin(t * 1.5) * 0.015; });
    A.group.add(plane(140, 70, new THREE.MeshBasicMaterial({ map: canvasTex(64, 512, (x, w, h) => { const q = x.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#5a4fb0'); q.addColorStop(0.35, '#e8709a'); q.addColorStop(0.55, '#ffb06a'); q.addColorStop(0.68, '#ffe3a0'); x.fillStyle = q; x.fillRect(0, 0, w, h); }), fog: false }), [0, 13, -46])); const sun = new THREE.Mesh(new THREE.CircleGeometry(4.4, 48), new THREE.MeshBasicMaterial({ color: 0xfff0b8, fog: false, toneMapped: false })); sun.position.set(-9, 6.5, -45); A.group.add(sun);
    A.light = { sky: 0xffdcc8, ground: 0x4f9ab8, hemi: 1.45, key: 0xffd8a0, keyI: 2.8, pos: [-3.5, 7, 5], fill: 0xff9fc0, fillI: 0.8, fillPos: [5, 3, -2] }; A.bg = 0xffb080; A.splash = true; A.floorY = -0.42; finish(A);
  },

  cloud(A, W) {
    begin(A); const { l, g } = A, r = rnd(21);
    A.group.add(plane(150, 80, new THREE.MeshBasicMaterial({ map: canvasTex(1024, 512, (x, w, h) => { const q = x.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#120f3a'); q.addColorStop(0.45, '#3a2a7a'); q.addColorStop(0.75, '#8a4fa8'); q.addColorStop(1, '#ff9fc0'); x.fillStyle = q; x.fillRect(0, 0, w, h); const s = rnd(4); for (let i = 0; i < 5; i++) { const cx = s() * w, cy = s() * h * 0.6, R = 90 + s() * 120, k = x.createRadialGradient(cx, cy, 0, cx, cy, R); k.addColorStop(0, `hsla(${200 + s() * 130},90%,70%,.28)`); k.addColorStop(1, 'transparent'); x.fillStyle = k; x.fillRect(0, 0, w, h); } x.fillStyle = '#fff'; for (let i = 0; i < 420; i++) { x.globalAlpha = 0.25 + s() * 0.75; x.beginPath(); x.arc(s() * w, s() * h * 0.85, 0.5 + s() * s() * 2.4, 0, 7); x.fill(); } x.globalAlpha = 1; }), fog: false }), [0, 10, -48]));
    makeBed(A, W, 1.95, blanket('moons', '#5b4fc0', '#ffe9a8')); l.add(rbox(W * 2 + 0.3, 0.2, 2.08, 0.06), '#ffd98a', [0, 0.32, 0]);
    for (const s of [-1, 1]) { l.add(rbox(0.1, 0.4, 2.0, 0.05), '#ffd98a', [s * (W + 0.19), 0.42, 0]); for (const z of [-1, 1]) { l.add(cyl(0.05, 0.05, 0.7, 14), '#ffd98a', [s * (W + 0.19), 0.35, z * 0.98]); g.add(sph(0.11), '#fff3b8', [s * (W + 0.19), 0.8, z * 0.98]); } }
    const cm = new THREE.MeshStandardMaterial({ color: 0xf4eaff, roughness: 1, emissive: 0x6a4fb0, emissiveIntensity: 0.28 }), puffs = [];
    const puff = (x, y, z, s, n = 7) => { const q = new Lump(); for (let i = 0; i < n; i++) q.add(sph(1, 18, 12), '#ffffff', [(r() - 0.5) * 2.4, (r() - 0.5) * 0.45, (r() - 0.5) * 1.1], [0, 0, 0], 0.5 + r() * 0.5); const m = new THREE.Mesh(q.geometry(), cm); m.position.set(x, y, z); m.scale.set(s, s * 0.7, s); m.receiveShadow = true; A.group.add(m); puffs.push([m, y, r() * 6]); };
    for (let i = 0; i < 5; i++) puff(-3.2 + i * 1.6, -0.15, (i % 2) * 0.5 - 0.1, 1.05, 8); for (const [x, y, z, s] of [[-6.5, -0.6, -3, 1.8], [6.8, -0.4, -4, 2.1], [0, -1.2, -7, 2.8], [-10, 1.5, -11, 2.4], [11, 2.6, -13, 2.8], [-5, 4.6, -15, 2], [5, -1.4, 3.2, 1.3], [-5.4, -1.6, 3, 1.4], [3.4, 5.8, -18, 2.2]]) puff(x, y, z, s);
    // a sleepy moon with a nightcap, hanging stars
    const moon = new Lump(); moon.add(sph(1.7, 36, 26), '#ffeeb8'); for (const [x, y, s] of [[-0.9, 0.7, 0.28], [0.8, -0.95, 0.22], [1.05, 0.55, 0.16]]) moon.add(sph(s), '#f0d890', [x, y, Math.sqrt(2.75 - x * x - y * y)], [0, 0, 0], [1, 1, 0.35]); for (const s of [-1, 1]) moon.add(tor(0.26, 0.05, 20, Math.PI), '#7a5a4a', [s * 0.55, 0.12, 1.62], [0, s * 0.3, Math.PI]); moon.add(sph(0.17), '#e8a0a0', [-0.95, -0.3, 1.38], [0, 0, 0], [1.3, 0.7, 0.4]); moon.add(sph(0.17), '#e8a0a0', [0.95, -0.3, 1.38], [0, 0, 0], [1.3, 0.7, 0.4]); moon.add(sph(0.13), '#7a3a3a', [0, -0.5, 1.6], [0, 0, 0], [1, 1.1, 0.5]); moon.add(tor(1.36, 0.2, 34), '#ffffff', [-0.45, 1.05, 0], [S, 0.42, 0]); for (let i = 0; i < 6; i++) moon.add(new THREE.CylinderGeometry(1.2 - i * 0.2 - 0.2 + 0.01, 1.2 - i * 0.2, 0.55, 24), i % 2 ? '#ffffff' : '#6a7fe8', [-0.65 - i * 0.24 - i * i * 0.05, 1.42 + i * 0.42 - i * i * 0.03, 0], [0, 0, 0.42 + i * 0.12]); moon.add(sph(0.3), '#ffffff', [-3.0, 2.7, 0]); const mm = moon.mesh(soft({ roughness: 0.9, emissive: 0.45 }), { cast: false, receive: false }); mm.position.set(4.3, 5.3, -9.5); mm.rotation.y = -0.3; A.group.add(mm);
    const stars = []; const sg = (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const q = i % 2 ? 0.45 : 1, t = i / 10 * TAU + S; s[i ? 'lineTo' : 'moveTo'](Math.cos(t) * q, Math.sin(t) * q); } return new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelSize: 0.14, bevelThickness: 0.14, bevelSegments: 4 }); })(); const sm = new THREE.MeshStandardMaterial({ color: 0xffe06b, emissive: 0xffc23c, emissiveIntensity: 0.65, roughness: 0.4 });
    for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(sg, sm), x = -8 + i * 2.0, y = 3.4 + (i * 1.7) % 1.9, z = -4.5 - (i * 2.3) % 4; m.position.set(x, y, z); m.scale.setScalar(0.17 + (i % 3) * 0.05); A.group.add(m); l.add(cyl(0.008, 0.008, 6, 5), '#c8b8ff', [x, y + 3.2, z]); stars.push(m); }
    A.tick.push((dt, m, t) => { puffs.forEach(([p, y, o]) => { p.position.y = y + Math.sin(t * 0.7 + o) * 0.08; }); stars.forEach((s, i) => { s.rotation.y = Math.sin(t * 0.9 + i) * 0.7; }); mm.rotation.z = Math.sin(t * 0.6) * 0.05; });
    A.light = { sky: 0xd8c8ff, ground: 0xff9fd0, hemi: 1.25, key: 0xfff0c8, keyI: 2.3, pos: [4, 7, 3.6], fill: 0x7fa0ff, fillI: 1.2, fillPos: [-5, 2.5, 3] }; A.bg = 0x3a2a7a; A.floorY = -9; finish(A);
  },
};
