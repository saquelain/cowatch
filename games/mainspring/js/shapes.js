/* Geometry helpers: gears, spirals, screws, plates. Everything lies flat, z is up. */
import * as THREE from './three-shim.js';
import { M } from './metal.js';
export const V = (x, y) => new THREE.Vector2(x, y), TAU = Math.PI * 2;

/** Texture coordinates laid flat across a round part of radius R. */
export function flat(geo, R, cx = 0, cy = 0) { const p = geo.attributes.position, u = geo.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) - cx) / (2 * R) + 0.5, (p.getY(i) - cy) / (2 * R) + 0.5); return geo; }
/** A flat shape cut from sheet metal, with a fine polished edge. */
export function cut(shape, depth, R = 2, bevel = 0.016, seg = 14) { const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: seg }); g.translate(0, 0, bevel); return flat(g, R); }
/** A bridge with a finished top and bright, hand-polished edges: two meshes from one cut. */
export function edged(shape, depth, R, bevel, seg, mat, z = 0, x = 0, y = 0) { const g = cut(shape, depth, R, bevel, seg), part = k => { const o = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'uv']) { const a = g.attributes[n], out = []; g.groups.filter(q => q.materialIndex === k).forEach(q => { out.push(a.array.subarray(q.start * a.itemSize, (q.start + q.count) * a.itemSize)); }); const len = out.reduce((s, q) => s + q.length, 0), arr = new Float32Array(len); let i = 0; out.forEach(q => { arr.set(q, i); i += q.length; }); o.setAttribute(n, new THREE.BufferAttribute(arr, a.itemSize)); } return o; }; return group(mesh(part(0), mat, x, y, z), mesh(part(1), M.polish, x, y, z)); }
export const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
export const group = (...a) => { const g = new THREE.Group(); a.forEach(m => g.add(m)); return g; };
export const circle = r => { const s = new THREE.Shape(); s.absarc(0, 0, r, 0, TAU); return s; };
export const hole = (s, r, x = 0, y = 0) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, TAU, true); s.holes.push(p); return s; };
/** Opening between two spokes of even width. */
export function window_(s, r1, r2, a1, a2, w) { const i = Math.asin(Math.min(0.99, w / 2 / r1)), o = Math.asin(w / 2 / r2); if (a1 + i >= a2 - i) return s; const p = new THREE.Path(); p.absarc(0, 0, r2, a1 + o, a2 - o, false); p.absarc(0, 0, r1, a2 - i, a1 + i, true); p.closePath(); s.holes.push(p); return s; }
export function spokes(s, n, r1, r2, w, off = 0) { for (let i = 0; i < n; i++) window_(s, r1, r2, off + i / n * TAU, off + (i + 1) / n * TAU, w); return s; }

/** A gear outline whose teeth really fit into each other: pitch radius = mod * n / 2, a tooth points along +x. */
export function gear(n, mod) {
  const s = new THREE.Shape(), r = mod * n / 2, tip = r + mod * 0.92, root = r - mod * 1.12, p = TAU / n; const at = (q, a) => [Math.cos(a) * q, Math.sin(a) * q];
  for (let i = 0; i < n; i++) { const a = i * p; [[root, -0.36], [root, -0.27], [r, -0.225], [r + mod * 0.55, -0.15], [tip, -0.06], [tip, 0.06], [r + mod * 0.55, 0.15], [r, 0.225], [root, 0.27], [root, 0.36]].forEach(([q, k], j) => (i || j ? s.lineTo(...at(q, a + k * p)) : s.moveTo(...at(q, a + k * p)))); }
  s.closePath(); return s;
}
/** Slanted ratchet teeth. */
export function ratchet(n, r, h) { const s = new THREE.Shape(); for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 0.86) / n * TAU; if (!i) s.moveTo(Math.cos(a) * (r + h), Math.sin(a) * (r + h)); else s.lineTo(Math.cos(a) * (r + h), Math.sin(a) * (r + h)); s.lineTo(Math.cos(b) * r, Math.sin(b) * r); } s.closePath(); return s; }

/** A standing ribbon along a spiral. `shape(k)` gives [radius, angle] for k from 0 to 1; call `update` to bend it again. */
export function ribbon(shape, mat, height, seg = 260) {
  const pos = new Float32Array((seg + 1) * 6), nor = new Float32Array((seg + 1) * 6), idx = []; for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((seg + 1) * 4), 2)); g.setIndex(idx);
  const m = mesh(g, mat); m.frustumCulled = false; m.userData.update = f => { for (let i = 0; i <= seg; i++) { const [r, a] = f(i / seg), x = Math.cos(a) * r, y = Math.sin(a) * r, o = i * 6; pos[o] = pos[o + 3] = x; pos[o + 1] = pos[o + 4] = y; pos[o + 2] = 0; pos[o + 5] = height; nor[o] = nor[o + 3] = Math.cos(a); nor[o + 1] = nor[o + 4] = Math.sin(a); } g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; }; m.userData.update(shape); return m;
}
/** A flat ring from angle a to b whose picture runs along it, readable from the middle. */
export function band(r1, r2, a, b, seg = 48) { const p = [], u = [], n = [], idx = []; for (let i = 0; i <= seg; i++) { const k = i / seg, q = a + (b - a) * k; for (const [r, v] of [[r1, 0], [r2, 1]]) { p.push(Math.cos(q) * r, Math.sin(q) * r, 0); u.push(1 - k, v); n.push(0, 0, 1); } if (i < seg) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx); return g; }
export function star(r) { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, q = i % 2 ? r * 0.42 : r; if (i) s.lineTo(Math.cos(a) * q, Math.sin(a) * q); else s.moveTo(Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return s; }
/** A small set diamond with its four gold prongs. */
export function stone(r) { const g = lathe('stone', [[0, 0.42], [0.5, 0.42], [0.95, 0.12], [0.95, 0], [0, -0.5]], 8), q = group(mesh(g, M.gem)); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; q.add(mesh(new THREE.SphereGeometry(0.2, 6, 5), M.gold, Math.cos(a) * 0.98, Math.sin(a) * 0.98, 0.12)); } q.scale.setScalar(r); return q; }
const lathes = {};
export const lathe = (key, pts, seg = 28) => (lathes[key] = lathes[key] || (() => { const area = pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), g = new THREE.LatheGeometry((area < 0 ? [...pts].reverse() : pts).map(p => V(...p)), seg); g.rotateX(Math.PI / 2); return g; })());

/** A slotted screw in its polished seat, head on top at z = 0. */
export function screw(r = 0.15, mat = M.blue) { const h = mesh(lathe('screw', [[0, 0], [0.8, 0], [0.97, -0.13], [0.97, -0.6], [0, -0.6]], 24), mat); h.scale.setScalar(r); const s = mesh(new THREE.BoxGeometry(r * 1.8, r * 0.2, r * 0.08), M.dark, 0, 0, 0), seat = mesh(lathe('seat', [[1.0, -0.3], [1.0, -0.12], [1.22, -0.04], [1.26, -0.12], [1.26, -0.6]], 24), M.polish); seat.scale.setScalar(r); s.castShadow = seat.castShadow = false; const g = group(h, s, seat); g.rotation.z = r * 91 % 3 + 0.4; return g; }
/** A ruby bearing in its gold ring. */
export function jewel(r = 0.2) { const g = group(mesh(lathe('chaton', [[0.62, 0], [0.7, 0.2], [0.94, 0.2], [1, 0.1], [1, -0.4]]), M.gold), mesh(lathe('ruby', [[0.1, -0.04], [0.16, 0.05], [0.34, 0.14], [0.6, 0.12], [0.68, 0]]), M.ruby), mesh(lathe('pivot', [[0, 0.1], [0.09, 0.08], [0.1, -0.1]], 10), M.polish)); g.scale.setScalar(r); return g; }
/** An axle from z1 up to z2. */
export const arbor = (r, z1, z2, mat = M.polish) => { const m = mesh(lathe('arbor', [[0, 1], [0.7, 1], [1, 0.97], [1, 0], [0, 0]], 18), mat, 0, 0, z1); m.scale.set(r, r, z2 - z1); return m; };
/** Two circles joined by a smooth waist: the outline of a bridge. */
export function arm(x1, y1, r1, x2, y2, r2, waist = 0.6) { const a = Math.atan2(y2 - y1, x2 - x1), d = Math.hypot(x2 - x1, y2 - y1), s = new THREE.Shape(), c = Math.cos(a), n = Math.sin(a), w = (x, y) => [x1 + x * c - y * n, y1 + x * n + y * c], h = Math.min(r1, r2) * waist, k = 0.75; const A = Math.PI * 0.36; const p1 = w(r1 * Math.cos(A), r1 * Math.sin(A)); s.moveTo(...p1); s.absarc(x1, y1, r1, a + A, a - A + TAU, false); s.bezierCurveTo(...w(r1 * Math.cos(A) + r1 * k, -h), ...w(d - r2 * Math.cos(A) - r2 * k, -h), ...w(d - r2 * Math.cos(A), -r2 * Math.sin(A))); s.absarc(x2, y2, r2, a - Math.PI + A, a + Math.PI - A, false); s.bezierCurveTo(...w(d - r2 * Math.cos(A) - r2 * k, h), ...w(r1 * Math.cos(A) + r1 * k, h), ...p1); return s; }

/** Joins everything that never moves into one mesh per material, so the graphics chip has far less to do. */
export function bake(root) {
  root.updateMatrixWorld(true); const by = new Map(), inv = root.matrixWorld.clone().invert();
  root.traverse(o => { if (!o.isMesh) return; const k = o.material.uuid + o.castShadow, e = by.get(k) || by.set(k, { mat: o.material, cast: o.castShadow, list: [] }).get(k), g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(inv.clone().multiply(o.matrixWorld)); e.list.push(g); });
  const out = new THREE.Group(); out.position.copy(root.position); out.rotation.copy(root.rotation);
  for (const { mat, cast, list } of by.values()) { const n = list.reduce((a, g) => a + g.attributes.position.count, 0), geo = new THREE.BufferGeometry(); for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) { const arr = new Float32Array(n * size); let at = 0; for (const g of list) { arr.set(g.attributes[name].array, at); at += g.attributes[name].array.length; } geo.setAttribute(name, new THREE.BufferAttribute(arr, size)); } const m = mesh(geo, mat); m.castShadow = cast; out.add(m); }
  return out;
}
