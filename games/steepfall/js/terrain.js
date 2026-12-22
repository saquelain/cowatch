/* The snow surface: strips of 40 m, fine under the skis and coarser far away. */
import * as THREE from './three-shim.js';
import { snowMaterial } from './light.js';
import { SEG } from './world.js';
const FINE = [], COARSE = []; for (let x = -34; x <= 34; x += 1.3) FINE.push(x); for (let x = 36.5, d = 2.5; x < 150; d *= 1.22, x += d) { FINE.push(x); FINE.unshift(-x); } for (let x = 0, d = 4; x < 160; x += d, d *= 1.12) { COARSE.push(x); if (x) COARSE.unshift(-x); }
export const NEAR = 9, FAR = 24;
export class Terrain {
  constructor(scene) { this.scene = scene; this.mat = snowMaterial(); this.tiles = new Map(); this.pool = { 0: [], 1: [] }; }
  reset(W) { this.W = W; for (const t of this.tiles.values()) { this.scene.remove(t); this.pool[t.userData.lod].push(t); } this.tiles.clear(); }
  /** Builds at most `budget` strips per call. */
  update(s, budget = 1) { const i0 = Math.floor(s / SEG); for (const [i, t] of this.tiles) if (i < i0 - 3 || i > i0 + FAR || (t.userData.lod && i <= i0 + NEAR - 2 && this.tiles.has('f' + i))) this.drop(i, t);
    for (let d = -2; d <= FAR && budget > 0; d++) { const i = i0 + d, lod = d > NEAR ? 1 : 0, t = this.tiles.get(i); if (t && (t.userData.lod === lod || (!t.userData.lod))) continue; if (t) this.drop(i, t); this.tiles.set(i, this.build(i, lod)); budget--; } }
  drop(i, t) { this.scene.remove(t); this.tiles.delete(i); this.pool[t.userData.lod].push(t); }
  build(i, lod) {
    const X = lod ? COARSE : FINE, n = X.length, rows = lod ? 8 : 28, W = this.W, m = this.pool[lod].pop() || this.fresh(X, rows, lod), g = m.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, H = new Float32Array(n * (rows + 3)), s0 = i * SEG, ds = SEG / rows, cx = []; for (let j = -1; j <= rows + 1; j++) { const s = s0 + j * ds, c = W.center(s); cx.push(c); for (let k = 0; k < n; k++) H[(j + 1) * n + k] = W.height(c + X[k], s); }
    const y0 = H[n], sag = lod ? 0.25 : 0; for (let j = 0; j <= rows; j++) for (let k = 0; k < n; k++) { const o = (j * n + k) * 3, q = (j + 1) * n + k, a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1), hx = (H[(j + 1) * n + b] - H[(j + 1) * n + a]) / (X[b] - X[a]), dc = (cx[j + 2] - cx[j]) / (2 * ds), hs = (H[q + n] - H[q - n]) / (2 * ds) - hx * dc, l = Math.hypot(hx, 1, hs); P[o] = cx[j + 1] + X[k]; P[o + 1] = H[q] - y0 - sag; P[o + 2] = -j * ds; N[o] = -hx / l; N[o + 1] = 1 / l; N[o + 2] = hs / l; }
    // a skirt hides the seam to a coarser strip
    m.position.set(0, y0, -s0); g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx[1], -7, -SEG / 2), 190); this.scene.add(m); return m;
  }
  fresh(X, rows, lod) { const n = X.length, g = new THREE.BufferGeometry(), idx = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * (rows + 1) * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * (rows + 1) * 3), 3)); for (let j = 0; j < rows; j++) for (let k = 0; k < n - 1; k++) { const a = j * n + k; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); } g.setIndex(idx); const m = new THREE.Mesh(g, this.mat); m.receiveShadow = true; m.castShadow = false; m.userData.lod = lod; return m; }
}
