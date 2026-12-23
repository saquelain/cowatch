/* Shape tools for machines: plates, turned parts, pipes, springs, bolts, gears, belts. y is up, plates lie in x/y and get their depth along z. */
import { THREE } from './three.js';
export const TAU = Math.PI * 2, V2 = (x, y) => new THREE.Vector2(x, y), V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = k => k * k * (3 - 2 * k), rad = d => d * Math.PI / 180;

export const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
export const group = (...a) => { const g = new THREE.Group(); a.flat(Infinity).forEach(m => m && g.add(m)); return g; };
export const at = (o, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };

/** Smooth over soft bends, sharp at real edges: what makes a part look machined. */
export function crease(geo, deg = 32) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = p.count, F = new Float32Array(n * 3), map = new Map(), a = V3(), b = V3(), c = V3(), lim = Math.cos(rad(deg)), key = new Array(n);
  for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); b.sub(a); c.sub(a); b.cross(c); const l = b.length() || 1; for (let k = 0; k < 3; k++) { const j = i + k, q = key[j] = `${Math.round(p.getX(j) * 5e3)},${Math.round(p.getY(j) * 5e3)},${Math.round(p.getZ(j) * 5e3)}`; F[j * 3] = b.x; F[j * 3 + 1] = b.y; F[j * 3 + 2] = b.z; const e = map.get(q); if (e) e.push(j); else map.set(q, [j]); } }
  const N = new Float32Array(n * 3); for (let j = 0; j < n; j++) { const x = F[j * 3], y = F[j * 3 + 1], z = F[j * 3 + 2], l = Math.hypot(x, y, z) || 1; let X = 0, Y = 0, Z = 0; for (const k of map.get(key[j])) { const u = F[k * 3], v = F[k * 3 + 1], w = F[k * 3 + 2], m = Math.hypot(u, v, w) || 1; if ((x * u + y * v + z * w) / l / m > lim) { X += u; Y += v; Z += w; } } const m = Math.hypot(X, Y, Z) || 1; N[j * 3] = X / m; N[j * 3 + 1] = Y / m; N[j * 3 + 2] = Z / m; }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}
/** An outline through points; `r` rounds the corners (one number, or a third value per point). */
export function poly(pts, r = 0) {
  const s = new THREE.Shape(), n = pts.length; for (let i = 0; i < n; i++) { const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], q = p[2] ?? r, la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), f = p[2] === undefined ? 0.48 : 0.97, d = Math.min(q, la * f, lb * f), A = [p[0] + (a[0] - p[0]) / la * d, p[1] + (a[1] - p[1]) / la * d], B = [p[0] + (b[0] - p[0]) / lb * d, p[1] + (b[1] - p[1]) / lb * d]; if (i) s.lineTo(...A); else s.moveTo(...A); if (d > 0) s.bezierCurveTo(A[0] + (p[0] - A[0]) * 0.56, A[1] + (p[1] - A[1]) * 0.56, B[0] + (p[0] - B[0]) * 0.56, B[1] + (p[1] - B[1]) * 0.56, ...B); } s.closePath(); return s;
}
export const rect = (w, h, r = 0, x = 0, y = 0) => poly([[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]], r);
export const disc = r => { const s = new THREE.Shape(); s.absarc(0, 0, r, 0, TAU); return s; };
export const hole = (s, r, x = 0, y = 0) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, TAU, true); s.holes.push(p); return s; };
export const pocket = (s, shape) => { s.holes.push(new THREE.Path(shape.getPoints(8).reverse())); return s; };
/** The same outline moved inward by d (outward if negative), for bolt circles and raised rims. */
export function inset(pts, d) { const n = pts.length; let area = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }); const s = area > 0 ? 1 : -1; return pts.map((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), nu = [-u[1] / lu * s, u[0] / lu * s], nv = [-v[1] / lv * s, v[0] / lv * s], k = d / Math.max(0.35, 1 + nu[0] * nv[0] + nu[1] * nv[1]); return [p[0] + (nu[0] + nv[0]) * k, p[1] + (nu[1] + nv[1]) * k, p[2] === undefined ? undefined : Math.max(0, p[2] - d)]; }); }

/** A plate or block cut from an outline, z from 0 to depth, with softened edges. */
export function cut(shape, depth, bevel = 0.02, { seg = 12, soft = 2, deg = 32 } = {}) { const b = Math.min(bevel, depth * 0.49), g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(1e-4, depth - b * 2), bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: soft, curveSegments: seg }); g.translate(0, 0, b); g.clearGroups(); return crease(g, deg); }
export const box = (w, h, d, r = 0.02) => { const g = cut(rect(w, h, Math.min(w, h) * 0.12 < r ? Math.min(w, h) * 0.12 : r), d, Math.min(r, d * 0.3, Math.min(w, h) * 0.3), { seg: 3 }); g.translate(0, 0, -d / 2); return g; };
/** Turned round the y axis from [radius, y] points. */
export function lathe(pts, seg = 40, deg = 32) { const area = pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), g = new THREE.LatheGeometry((area < 0 ? [...pts].reverse() : pts).map(p => V2(Math.max(0, p[0]), p[1])), seg); return crease(g, deg); }
/** A round bar along y with softened ends. */
export const rod = (r, y0, y1, seg = 24, b = Math.min(r * 0.18, 0.03)) => lathe([[0, y0], [r - b, y0], [r, y0 + b], [r, y1 - b], [r - b, y1], [0, y1]], seg);
/** Turns a y-axis part to lie along z (or x). */
export const alongZ = g => g.rotateX(Math.PI / 2), alongX = g => g.rotateZ(-Math.PI / 2);
/** Texture flat across the round face of a part, for turned rings. axis: the direction it faces. */
export function faceUV(g, R, axis = 'z') { const p = g.attributes.position, u = g.attributes.uv, X = axis === 'x' ? 'getZ' : 'getX', Y = axis === 'z' ? 'getY' : axis === 'y' ? 'getZ' : 'getY'; for (let i = 0; i < p.count; i++) u.setXY(i, p[X](i) / R / 2 + 0.5, p[Y](i) / R / 2 + 0.5); return g; }
/** Texture laid on from the three main directions, so a grain runs the same way over the whole part. k: repeats per unit. */
export function boxUV(g, k = 0.3) { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = Math.abs(n.getX(i)), y = Math.abs(n.getY(i)), z = Math.abs(n.getZ(i)); if (z >= x && z >= y) u.setXY(i, p.getX(i) * k, p.getY(i) * k); else if (x >= y) u.setXY(i, p.getZ(i) * k, p.getY(i) * k); else u.setXY(i, p.getX(i) * k, p.getZ(i) * k); } return g; }
export const scaleUV = (g, a, b) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * a, u.getY(i) * b); return g; };
/** A pipe or cable through points. */
export function pipe(pts, r, { seg = 60, round = 16, tension = 0.5, closed = false } = {}) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V3(...p)), closed, 'catmullrom', tension), seg, r, round, closed); }
/** A coil spring along y, one unit tall, so scaling y presses it together. */
export function coil(turns, R, r, seg = 22, round = 8) { class C extends THREE.Curve { getPoint(k, o = V3()) { const e = 0.09, y = k < e ? k / e * 0.02 : k > 1 - e ? 0.98 + (k - 1 + e) / e * 0.02 : 0.02 + (k - e) / (1 - 2 * e) * 0.96, a = k * turns * TAU; return o.set(Math.cos(a) * R, y, Math.sin(a) * R); } } return new THREE.TubeGeometry(new C(), Math.round(turns * seg), r, round); }

/** A coil spring that can be drawn out without its wire getting thicker: mesh.stretch(length). */
export function spring(turns, R, r, mat, seg, round) { const g = coil(turns, R, r, seg, round), p = g.attributes.position, c = g.parameters.path, rows = g.parameters.tubularSegments + 1, m = mesh(g, mat), off = [], mid = []; for (let i = 0; i < p.count; i++) { const y = c.getPointAt(Math.floor(i / (p.count / rows)) / (rows - 1)).y; mid.push(y); off.push(p.getY(i) - y); } m.frustumCulled = false; m.stretch = l => { if (m.reach === l) return; m.reach = l; for (let i = 0; i < p.count; i++) p.setY(i, mid[i] * l + off[i]); p.needsUpdate = true; }; return m; }

/** Bolt heads. Kinds: hex (with a flange), cap (hexagon socket), dome. Seat at y = 0, r is the head radius. */
const heads = {};
export function bolt(kind = 'hex') {
  if (heads[kind]) return heads[kind]; const six = r => { const s = new THREE.Shape(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); return s; };
  let g; if (kind === 'hex') g = merge([lathe([[0, 0], [1.28, 0], [1.28, 0.1], [1.02, 0.24], [0, 0.24]], 20), cut(six(1), 0.72, 0.09, { soft: 1 }).rotateX(-Math.PI / 2).translate(0, 0.2, 0)]);
  else { const s = disc(1), h = new THREE.Path(six(0.52).getPoints().reverse()); s.holes.push(h); g = merge([cut(s, 0.95, 0.1, { seg: 10, soft: 2 }).rotateX(-Math.PI / 2), lathe([[0, 0], [0.7, 0], [0.7, 0.35], [0, 0.35]], 10)]); }
  return (heads[kind] = g);
}
/** Many bolts at once: spots are [x, y, z], all facing `dir`. */
export function bolts(spots, r, mat, dir = [0, 0, 1], kind = 'hex') { const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), V3(...dir).normalize()); return group(spots.map((p, i) => { const m = mesh(bolt(kind), mat, ...p); m.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), i * 1.7)); m.scale.setScalar(r); return m; })); }
/** Even spots along an outline. */
export const along = (pts, n, z = 0, r = 0) => poly(pts, r).getSpacedPoints(n).slice(0, n).map(p => [p.x, p.y, z]);

/** A gear outline whose teeth really fit: pitch radius = mod * n / 2. */
export function gear(n, mod) { const s = new THREE.Shape(), r = mod * n / 2, tip = r + mod * 0.92, root = r - mod * 1.12, p = TAU / n; for (let i = 0; i < n; i++) [[root, -0.32], [r, -0.225], [tip, -0.09], [tip, 0.09], [r, 0.225], [root, 0.32]].forEach(([q, k], j) => { const a = (i + k) * p, P = [Math.cos(a) * q, Math.sin(a) * q]; i || j ? s.lineTo(...P) : s.moveTo(...P); }); s.closePath(); return s; }
/** A belt or chain round circles [x, y, r], given anticlockwise. Texture runs once per `link` of length. Returns { geo, length }. */
export function belt(circles, width, thick, link) {
  const n = circles.length, T = circles.map((a, i) => { const b = circles[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy), t = Math.atan2(dy, dx) - Math.acos((a[2] - b[2]) / d); return t; }), P = [];
  circles.forEach((c, i) => { let a0 = T[(i + n - 1) % n], a1 = T[i]; while (a1 < a0) a1 += TAU; const k = Math.max(2, Math.ceil((a1 - a0) / 0.13)); for (let j = 0; j <= k; j++) { const a = a0 + (a1 - a0) * j / k; P.push([c[0] + Math.cos(a) * c[2], c[1] + Math.sin(a) * c[2], Math.cos(a), Math.sin(a)]); } }); P.push(P[0]);
  const pos = [], nor = [], uv = [], idx = []; let len = 0; const L = P.map((p, i) => i ? (len += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1])) : 0), rep = Math.max(1, Math.round(len / link)), w = width / 2;
  for (const [o0, z0, o1, z1, f] of [[thick, -w, thick, w, 1], [0, w, 0, -w, -1], [0, -w, thick, -w, 0], [thick, w, 0, w, 0]]) { const base = pos.length / 3; P.forEach((p, i) => { for (const [o, z, v] of [[o0, z0, 0], [o1, z1, 1]]) { pos.push(p[0] + p[2] * o, p[1] + p[3] * o, z); nor.push(...(f ? [p[2] * f, p[3] * f, 0] : [0, 0, Math.sign(z)])); uv.push(L[i] / len * rep, v); } if (i) { const a = base + i * 2; idx.push(a - 2, a, a - 1, a - 1, a, a + 1); } }); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return { geo: g, length: len, repeats: rep };
}

/** A smooth surface from f(u, v, out), u and v from 0 to 1. `out` tells which way is outside, seen from the middle. */
export function skin(f, nu, nv, out, su = 1, sv = 1) {
  const pos = [], nor = [], uv = [], idx = [], p = V3(), a = V3(), b = V3(), c = V3(), d = V3(), e = 2e-3, mid = V3(), n = V3(), norm = (u, v) => { f(Math.max(0, u - e), v, a); f(Math.min(1, u + e), v, b); f(u, Math.max(0, v - e), c); f(u, Math.min(1, v + e), d); return n.copy(b.sub(a)).cross(d.sub(c)).normalize(); };
  f(0.5, 0.5, mid); const s = norm(0.5, 0.5).dot(typeof out === 'function' ? out(mid) : out) < 0 ? -1 : 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; f(u, v, p); norm(u, v).multiplyScalar(s); if (!(n.lengthSq() > 0.5)) norm(clamp(u, 0.01, 0.99), clamp(v, 0.01, 0.99)).multiplyScalar(s); pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(u * su, v * sv); if (i && j) { const q = j * (nu + 1) + i, r = q - nu - 1; s > 0 ? idx.push(r - 1, r, q - 1, q - 1, r, q) : idx.push(r - 1, q - 1, r, q - 1, q, r); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
/** A body shape from slices along y: rows of [y, half width, depth to the front, depth to the back, squareness 2 to 6, shift x, shift z]. Returns P(angle, t, inset, out); angle 90 degrees is the front (+z). */
export function form(rows) {
  const n = rows.length - 1, get = (k, i, f) => { const r = j => rows[clamp(j, 0, n)][k] ?? 0, a = r(i - 1), b = r(i), c = r(i + 1), d = r(i + 2), m0 = (c - a) / 2, m1 = (d - b) / 2; return (2 * f ** 3 - 3 * f * f + 1) * b + (f ** 3 - 2 * f * f + f) * m0 + (3 * f * f - 2 * f ** 3) * c + (f ** 3 - f * f) * m1; };
  return (ang, t, ins = 0, o = V3()) => { const q = clamp(t) * n, i = Math.min(n - 1, Math.floor(q)), f = q - i, c = Math.cos(ang), s = Math.sin(ang), w = Math.max(1e-3, get(1, i, f) - ins), d = Math.max(1e-3, get(s > 0 ? 2 : 3, i, f) - ins), e = get(4, i, f) || 2, r = (Math.abs(c / w) ** e + Math.abs(s / d) ** e) ** (-1 / e); return o.set(get(5, i, f) + c * r, get(0, i, f), get(6, i, f) + s * r); };
}
/** A panel with real thickness and rounded edges, cut from a form. a: [from, to] in degrees, t: [from, to]; each may be a function of the other. */
export function panel(P, { a = [0, 360], t = [0, 1], thick = 0.05, off = 0, nu = 48, nv = 24 } = {}) {
  const val = (x, k) => typeof x === 'function' ? x(k) : x, full = typeof a[0] === 'number' && a[1] - a[0] >= 360, A = (u, v) => rad(val(a[0], v) + (val(a[1], v) - val(a[0], v)) * u), Tm = (ang, v) => { const g = ang / rad(1), x = val(t[0], g); return x + (val(t[1], g) - x) * v; }, at_ = (u, v, ins, o) => { const g = A(u, v); return P(g, Tm(g, v), ins, o); }, x = V3(), y = V3(), z = V3(), ax = V3(), axis = m => { P(0, 0.5, 0, ax); P(Math.PI, 0.5, 0, y); ax.add(y).multiplyScalar(0.5); return V3(m.x - ax.x, 0, m.z - ax.z); };
  const g = [skin((u, v, o) => at_(u, v, -off, o), nu, nv, axis), skin((u, v, o) => at_(u, v, thick - off, o), nu, nv, m => axis(m).negate())], rim = (e, side, along) => (k, w, o) => { const [u, v] = along ? [w, e] : [e, w], [u2, v2] = along ? [w, e + (e ? -0.02 : 0.02)] : [e + (e ? -0.02 : 0.02), w]; at_(u, v, -off, x); at_(u, v, thick - off, y); at_(u2, v2, -off, z).sub(x).normalize().multiplyScalar(-thick / 2 * Math.sin(k * Math.PI)); return o.copy(x).lerp(y, 0.5 - 0.5 * Math.cos(k * Math.PI)).add(z); };
  const way = (e, along) => () => { const [u, v] = along ? [0.5, e] : [e, 0.5], [u2, v2] = along ? [0.5, e ? 0.95 : 0.05] : [e ? 0.95 : 0.05, 0.5]; return at_(u, v, 0, V3()).sub(at_(u2, v2, 0, V3())); };
  for (const e of [0, 1]) { g.push(skin(rim(e, 0, true), 4, nu, way(e, true))); if (!full) g.push(skin(rim(e, 0, false), 4, nv, way(e, false))); } return merge(g);
}
/** The same form, solid and closed. */
export function solid(P, { nu = 48, nv = 24, off = 0 } = {}) { const c = V3(), d = V3(), cap = e => (u, v, o) => { P(0, e, -off, c); P(Math.PI, e, -off, d); c.add(d).multiplyScalar(0.5); P(u * TAU, e, -off, d); return o.copy(c).lerp(d, v); }; return merge([skin((u, v, o) => P(u * TAU, v, -off, o), nu, nv, m => { P(0, 0.5, 0, c); P(Math.PI, 0.5, 0, d); return V3(m.x - (c.x + d.x) / 2, 0, m.z - (c.z + d.z) / 2); }), skin(cap(0), nu, 3, V3(0, -1, 0)), skin(cap(1), nu, 3, V3(0, 1, 0))]); }

/** Joins geometries into one. */
export function merge(list) { const gs = list.map(g => g.index ? g.toNonIndexed() : g), n = gs.reduce((a, g) => a + g.attributes.position.count, 0), out = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2]]) { const arr = new Float32Array(n * s); let i = 0; for (const g of gs) { const a = g.attributes[k]; if (a) arr.set(a.array, i); i += g.attributes.position.count * s; } out.setAttribute(k, new THREE.BufferAttribute(arr, s)); } return out; }
/** Joins everything in a group that never moves on its own into one mesh per material, so a game has far less to draw. */
export function bake(root) {
  root.updateMatrixWorld(true); const by = new Map(), inv = root.matrixWorld.clone().invert(), keep = [];
  root.traverse(o => { if (!o.isMesh) return; const M = inv.clone().multiply(o.matrixWorld), k = o.material.uuid + o.castShadow, e = by.get(k) || by.set(k, { mat: o.material, cast: o.castShadow, list: [] }).get(k), g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(M); if (M.determinant() < 0) for (const a of Object.values(g.attributes)) for (let i = 0; i < a.count; i += 3) for (let c = 0; c < a.itemSize; c++) { const s = a.itemSize, A = (i + 1) * s + c, B = (i + 2) * s + c, q = a.array[A]; a.array[A] = a.array[B]; a.array[B] = q; } e.list.push(g); });
  const out = new THREE.Group(); out.position.copy(root.position); out.quaternion.copy(root.quaternion); out.scale.copy(root.scale); for (const { mat, cast, list } of by.values()) { const m = mesh(merge(list), mat); m.castShadow = cast; out.add(m); } return out;
}
/** Triangles and draw calls of an object, for checking what it costs in a game. */
export function cost(root) { let tris = 0, draws = 0; root.traverse(o => { if (!o.isMesh) return; draws++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); }); return { tris: Math.round(tris), draws }; }
/** Frees what a model made for itself. Shared materials stay. */
export function free(root, mats = []) { root.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); mats.forEach(m => m.dispose()); root.removeFromParent(); }
