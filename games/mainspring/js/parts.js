/* The twelve parts as 3D models. Each builder returns a group with `tick(t)` in userData when it moves.
 * A mesh with userData.at = n only shows once the player owns n of that part. */
import * as THREE from './three-shim.js';
import { M, tex } from './metal.js';
import { MODULE, TRAIN, ZONES } from './layout.js';
import { TAU, arbor, arm, circle, cut, flat, gear, group, hole, jewel, lathe, mesh, ratchet, ribbon, screw, spokes } from './shapes.js';
const at = (n, m) => { m.userData.at = n; return m; }, moves = (g, tick) => { g.userData.tick = tick; return g; };
export const LAYER = [0.14, 0.42, 0.7];

export function buildPinion(n = 14) { const r = MODULE * n / 2, g = group(mesh(cut(hole(gear(n, MODULE), 0.1), 0.2, r + 0.1, 0.014), M.steel)); if (r > 0.42) g.add(mesh(lathe('collar', [[0, 0.26], [0.2, 0.26], [0.24, 0.22], [0.24, 0], [0, 0]]), M.polish)); return g; }
export function buildWheel(n = 34) { const r = MODULE * n / 2, s = gear(n, MODULE), k = r > 1.55 ? 6 : r > 1.15 ? 5 : 4; hole(s, 0.1); spokes(s, k, Math.max(0.26, r * 0.24), r * 0.79, r * 0.1 + 0.03, n); return group(mesh(cut(s, 0.13, r + 0.1), M.wheel), mesh(lathe('hub', [[0, 0.22], [0.15, 0.22], [0.19, 0.18], [0.19, 0], [0, 0]]), M.polish)); }
export function buildJewel() { return jewel(0.21); }

const HAIR = (k, b = 0) => { const a = k * TAU * 9.5; return [0.12 + 0.76 * k + 0.035 * b * Math.sin(k * Math.PI) * 2, a + b * 0.5 * (1 - k)]; };
export function buildSpring() { const s = ribbon(k => HAIR(k), M.hair, 0.12, 420), g = group(s, mesh(lathe('collet', [[0, 0.17], [0.1, 0.17], [0.13, 0.13], [0.13, 0], [0, 0]]), M.gold), mesh(new THREE.BoxGeometry(0.1, 0.16, 0.2), M.gold, 0.89, 0, 0.06)); g.children[2].rotation.z = 9.5 * TAU; g.children[2].position.set(Math.cos(9.5 * TAU) * 0.89, Math.sin(9.5 * TAU) * 0.89, 0.06); return moves(g, t => s.userData.update(k => HAIR(k, t.swing))); }
export function balanceWheel(R = 1.42, extra = true) {
  const s = spokes(circle(R), 3, 0.24, R * 0.84, 0.17), g = group(mesh(cut(s, 0.15, R, 0.02, 40), M.wheel), mesh(lathe('hub2', [[0, 0.24], [0.14, 0.24], [0.2, 0.18], [0.2, 0], [0, 0]]), M.polish));
  if (extra) for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU, h = mesh(lathe('rimscrew', [[0, 0.1], [0.075, 0.1], [0.085, 0.08], [0.085, 0], [0, 0]], 12), M.gold, Math.cos(a) * (R - 0.01), Math.sin(a) * (R - 0.01), 0.075); h.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(Math.cos(a), Math.sin(a), 0)); g.add(i % 3 === 1 ? h : at(10, h)); }
  return g;
}
export function buildBalance() { const w = balanceWheel(), g = group(w); return moves(g, t => { w.rotation.z = t.swing * 2.6; }); }

export function buildEscape() {
  const s = new THREE.Shape(), n = 15, R = 0.5; for (let i = 0; i < n; i++) { const a = i / n * TAU, p = (r, k) => [Math.cos(a + k) * r, Math.sin(a + k) * r]; if (i) s.lineTo(...p(R * 0.72, 0)); else s.moveTo(...p(R * 0.72, 0)); s.lineTo(...p(R * 0.74, 0.12)); s.lineTo(...p(R * 0.98, 0.2)); s.lineTo(...p(R * 1.02, 0.32)); s.lineTo(...p(R * 0.9, 0.31)); s.lineTo(...p(R * 0.73, 0.24)); } s.closePath(); spokes(s, 4, 0.13, R * 0.6, 0.07);
  const wheel = group(mesh(cut(s, 0.1, R, 0.01), M.steel), mesh(lathe('ehub', [[0, 0.2], [0.07, 0.2], [0.1, 0.16], [0.1, 0], [0, 0]], 16), M.polish));
  // the pallet fork: a lever with two ruby stones, reaching under the balance
  const f = new THREE.Shape(), pts = [[-0.5, 0.34], [-0.36, 0.42], [-0.1, 0.13], [0.08, 0.1], [0.62, 0.05], [0.7, 0.14], [0.8, 0.12], [0.75, 0], [0.8, -0.12], [0.7, -0.14], [0.62, -0.05], [0.08, -0.1], [-0.1, -0.13], [-0.36, -0.42], [-0.5, -0.34], [-0.24, 0]]; pts.forEach((p, i) => (i ? f.lineTo(...p) : f.moveTo(...p))); f.closePath();
  const stone = (y, a) => { const m = mesh(new THREE.BoxGeometry(0.22, 0.09, 0.09), M.ruby, -0.5, y, 0.05); m.rotation.z = a; return m; }, fork = group(mesh(cut(f, 0.09, 0.8, 0.008), M.polish), stone(0.36, 0.5), stone(-0.36, -0.5), arbor(0.055, -0.1, 0.24)), a = Math.atan2(ZONES.balance[1] - ZONES.escape[1], ZONES.balance[0] - ZONES.escape[0]);
  fork.position.set(Math.cos(a) * 0.82, Math.sin(a) * 0.82, 0.03); return moves(group(wheel, fork), t => { wheel.rotation.z = -t.beat * TAU / 30; fork.rotation.z = a + (t.tock ? 1 : -1) * 0.13 * t.snap; });
}

/** The coiled steel ribbon: pressed to the wall when empty, tight around the axle when full. */
const COIL = (k, p) => { const turns = 5 + p * 4.5, r1 = 0.24 + (1 - p) * 0.62, r2 = 1.34 - p * 0.1; return [r1 + (r2 - r1) * k ** (1 + p * 0.25), k * TAU * turns]; };
export function buildBarrel() {
  const R = 1.52, wall = hole(gear(64, 0.0495), R - 0.13), lid = spokes(circle(R - 0.02), 5, 0.42, R * 0.86, 0.17), coil = ribbon(k => COIL(k, 0.5), M.spring, 0.36, 360); coil.position.z = 0.08; let shown = -1;
  const drum = group(mesh(cut(wall, 0.5, R + 0.1, 0.02, 40), M.wheel), mesh(new THREE.CylinderGeometry(R - 0.1, R - 0.1, 0.04, 48).rotateX(Math.PI / 2), M.deep, 0, 0, 0.03), coil), top = mesh(cut(lid, 0.08, R, 0.015, 40), M.steel, 0, 0, 0.47);
  const rat = mesh(cut(hole(ratchet(22, 0.5, 0.09), 0.16), 0.1, 0.6, 0.012), M.polish, 0, 0, 0.56), sq = mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), M.blue, 0, 0, 0.62), sc = screw(0.17); sc.position.z = 0.76; drum.add(top);
  return moves(group(drum, rat, sq, sc), t => { drum.rotation.z = t.beat * 0.004; rat.rotation.z = sq.rotation.z = sc.rotation.z = -t.crown * 0.3; if (Math.abs(t.power - shown) > 0.004) { shown = t.power; coil.userData.update(k => COIL(k, shown)); } });
}
export function buildRotor(small) {
  const a = 1.38, sector = (r1, r2, w) => { const s = new THREE.Shape(); s.absarc(0, 0, r2, -w, w, false); s.absarc(0, 0, r1, w, -w, true); s.closePath(); return s; };
  if (small) { const s = sector(0.95, 1.4, 1.5), g = group(mesh(cut(s, 0.24, 1.5, 0.03, 40), M.rotor)); const b = arm(0, 0, 0.3, 1.1, 0, 0.3, 0.5); g.add(mesh(cut(b, 0.12, 1.5), M.gold, 0, 0, 0.1), mesh(lathe('hub', [[0, 0.22], [0.15, 0.22], [0.19, 0.18], [0.19, 0], [0, 0]]), M.polish, 0, 0, 0.12)); return g; }
  const w = group(mesh(cut(sector(5.8, 6.3, a), 0.34, 6.3, 0.03, 60), M.rotor), mesh(cut(sector(6.0, 6.1, a - 0.12), 0.03, 6.3, 0.005, 60), M.deep, 0, 0, 0.335)); for (const k of [-1, 1]) { const s = screw(0.13); s.position.set(Math.cos(k * (a - 0.05)) * 6.05, Math.sin(k * (a - 0.05)) * 6.05, 0.4); w.add(s); }
  const rail = mesh(cut(hole(circle(6.33), 5.77), 0.08, 6.3, 0.01, 72), M.polish, 0, 0, -0.12); return moves(group(w, rail), t => { w.rotation.z = t.rotor; });
}

/** Tonight's real moon: 0 new, 0.5 full. */
export const moonAge = (d = Date.now()) => ((d / 864e5 - 10962.76) / 29.530588853 % 1 + 1) % 1;
export function buildMoon() {
  const R = 1.4, sky = tex(512, 512, (x, w) => { const g = x.createRadialGradient(256, 256, 40, 256, 256, 260); g.addColorStop(0, '#2d4fae'); g.addColorStop(1, '#0a1645'); x.fillStyle = g; x.fillRect(0, 0, w, w); x.fillStyle = '#f3d58b'; for (let i = 0; i < 90; i++) { const a = i * 2.399, r = 40 + (i * 61) % 205, q = i % 7 ? 1.7 : 3.6; if (Math.abs(Math.cos(a)) > 0.72 && r > 60 && r < 240) continue; x.beginPath(); for (let k = 0; k < 10; k++) { const b = k * Math.PI / 5, s = k % 2 ? q * 0.42 : q; x.lineTo(256 + Math.cos(a) * r + Math.cos(b) * s, 256 + Math.sin(a) * r + Math.sin(b) * s); } x.fill(); } });
  const disc = mesh(new THREE.CircleGeometry(R - 0.03, 56), new THREE.MeshStandardMaterial({ map: sky, roughness: 0.25, metalness: 0.35 }), 0, 0, 0.05), face = tex(128, 128, (x, w) => { const g = x.createRadialGradient(50, 46, 6, 64, 64, 66); g.addColorStop(0, '#fff3cf'); g.addColorStop(1, '#d9a94e'); x.fillStyle = g; x.fillRect(0, 0, w, w); x.fillStyle = 'rgba(140,96,30,.3)'; [[44, 50, 13], [80, 40, 9], [74, 78, 16], [42, 88, 8], [98, 66, 6]].forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }); });
  for (const k of [-1, 1]) { const m = mesh(new THREE.SphereGeometry(0.44, 28, 14, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ map: face, metalness: 0.75, roughness: 0.3, color: '#ffe2a0' })); m.geometry.attributes.position.count; flat(m.geometry, 0.44); m.scale.z = 0.28; m.position.set(k * 0.74, 0, 0.005); disc.add(m); }
  // the cover hides one half of the disc and lets the moon rise and set behind two humps
  const cover = circle(R), p = new THREE.Path(); p.moveTo(-1.24, -0.02); p.absarc(-0.63, -0.02, 0.61, Math.PI, 0, true); p.absarc(0.63, -0.02, 0.61, Math.PI, 0, true); p.absarc(0, -0.02, 1.24, 0, Math.PI, false); cover.holes.push(p);
  const c = mesh(cut(cover, 0.07, R, 0.014, 40), M.bridge, 0, 0, 0.24), g = group(disc, c, mesh(cut(hole(circle(R + 0.05), R - 0.07), 0.1, R, 0.02, 56), M.gold, 0, 0, 0.24)); for (const a of [-2.3, -0.84]) { const s = screw(0.11); s.position.set(Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0.36); g.add(s); } return moves(g, t => { disc.rotation.z = Math.PI / 2 - (moonAge() - 0.5) * Math.PI + Math.sin(t.time * 0.4) * 0.02; });
}
export function buildTourbillon() {
  const R = 1.44, base = mesh(cut(spokes(gear(60, 0.0485), 3, 0.3, R * 0.86, 0.14), 0.09, R + 0.1, 0.012), M.wheel), bal = balanceWheel(0.86), hair = ribbon(k => { const [r, a] = HAIR(k); return [r * 0.62, a]; }, M.hair, 0.1, 320); hair.position.z = 0.24;
  const inner = group(bal); bal.position.z = 0.22; const cage = group(base, inner, hair), top = spokes(circle(R * 0.93), 3, 0.17, R * 0.86, 0.1, 0.5), lid = mesh(cut(top, 0.09, R, 0.016, 40), M.polish, 0, 0, 0.72); cage.add(lid); for (let i = 0; i < 3; i++) { const a = 0.5 + i / 3 * TAU, p = arbor(0.055, 0.06, 0.76, M.blue); p.position.x = Math.cos(a) * R * 0.89; p.position.y = Math.sin(a) * R * 0.89; const s = screw(0.09, M.blue); s.position.set(p.position.x, p.position.y, 0.84); cage.add(p, s); } const j = jewel(0.17); j.position.z = 0.82; cage.add(j);
  return moves(group(cage), t => { cage.rotation.z = -t.beat * 0.035; inner.rotation.z = -t.swing * 2.3; hair.userData.update(k => { const [r, a] = HAIR(k, -t.swing); return [r * 0.62, a]; }); });
}
export function buildCalendar() {
  const R = 0.95, d = new Date(), face = tex(512, 512, (x, w) => { x.fillStyle = '#f5f5f2'; x.fillRect(0, 0, w, w); x.translate(256, 256); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#16191d'; x.strokeStyle = '#16191d'; for (let i = 1; i <= 31; i++) { const a = (i - 1) / 31 * TAU; x.save(); x.rotate(a); x.fillRect(-1.5, -238, 3, i % 5 && i > 1 ? 14 : 24); if (i === 1 || (i % 5 === 0 && i < 31)) { x.font = '500 34px Jost, sans-serif'; x.fillText(i, 0, -192); } x.restore(); } x.font = '600 38px Jost, sans-serif'; x.fillText(d.toLocaleString('en', { month: 'short' }).toUpperCase(), 0, 92); x.lineWidth = 1.5; x.beginPath(); x.arc(0, 0, 160, 0, 7); x.stroke(); });
  const disc = mesh(new THREE.CircleGeometry(R, 48), new THREE.MeshStandardMaterial({ map: face, roughness: 0.4 }), 0, 0, 0.1), ring = mesh(cut(hole(circle(R + 0.05), R - 0.04), 0.13, R, 0.025, 48), M.gold, 0, 0, 0.04), h = new THREE.Shape(); h.moveTo(-0.045, -0.2); h.lineTo(-0.02, 0.66); h.lineTo(0, 0.72); h.lineTo(0.02, 0.66); h.lineTo(0.045, -0.2); h.closePath();
  const hand = group(mesh(cut(h, 0.03, 1, 0.004), M.blue), mesh(lathe('chub', [[0, 0.07], [0.07, 0.07], [0.09, 0.04], [0.09, 0], [0, 0]], 16), M.blue)); hand.position.z = 0.15; return moves(group(disc, ring, hand), t => { hand.rotation.z = -(d.getDate() - 1) / 31 * TAU + Math.sin(t.time * 1.3) * 0.006; });
}
export function buildRepeater(small) {
  const ham = dir => { const s = new THREE.Shape(); s.moveTo(-0.1, 0); s.absarc(0, 0, 0.13, Math.PI, 0, false); s.bezierCurveTo(0.12, -0.25, 0.2, -0.3, 0.34, -0.36); s.lineTo(0.3, -0.6); s.lineTo(-0.02, -0.52); s.bezierCurveTo(-0.1, -0.35, -0.13, -0.2, -0.13, 0); s.closePath(); const m = group(mesh(cut(s, 0.16, 0.6, 0.02), M.polish), (() => { const q = screw(0.09); q.position.z = 0.2; return q; })()); m.scale.x = dir; m.position.set(-dir * 0.3, 0.12, 0.05); return m; };
  const a = ham(1), b = ham(-1), g = group(a, b), wires = small ? [[1.35, 0.1, 0.05], [1.2, 0.24, 0.045]] : [[5.6, 0.07, 0.05], [5.6, 0.24, 0.045]]; const gong = group(...wires.map(([r, z, q], i) => { const m = mesh(new THREE.TorusGeometry(r, q, 8, 160, TAU * 0.86), M.blue, 0, 0, z); m.rotation.z = -1.1 + i * 0.12; return m; })); if (small) { a.position.y = b.position.y = 0.2; }
  g.userData.fixed = gong; if (small) g.add(gong); return moves(g, t => { a.rotation.z = Math.sin(Math.min(1, t.chimeA) * Math.PI) * 0.55; b.rotation.z = -Math.sin(Math.min(1, t.chimeB) * Math.PI) * 0.55; gong.position.x = Math.sin(t.time * 90) * 0.012 * t.ring; });
}
/** Single parts for the shop pictures. */
export const PICTURE = [() => buildPinion(14), () => buildWheel(30), () => { const g = buildJewel(); g.scale.multiplyScalar(6); return g; }, () => { const g = buildSpring(); g.scale.setScalar(1.5); return g; }, buildBalance, () => { const g = buildEscape(); g.scale.setScalar(1.45); g.position.set(0.6, -0.3, 0); return g; }, buildBarrel, () => buildRotor(true), buildMoon, buildTourbillon, () => { const g = buildCalendar(); g.scale.setScalar(1.4); return g; }, () => buildRepeater(true)];
export const PIC_ZOOM = [1.7, 1, 1, 1, 1, 1, 0.92, 1, 1, 0.98, 1.02, 1];

/** Bridges that carry the axles of the balance and tourbillon. They belong to the plate. */
export function balanceCock() { const [x, y] = ZONES.balance, d = Math.hypot(x, y), ux = x / d, uy = y / d, fx = ux * 5.0, fy = uy * 5.0, g = group(mesh(cut(arm(fx, fy, 0.62, x, y, 0.36, 0.62), 0.16, 1.7, 0.03, 24), M.bridge, 0, 0, 0.98), mesh(new THREE.CylinderGeometry(0.5, 0.52, 0.98, 32).rotateX(Math.PI / 2), M.bridge, fx, fy, 0.49)); [[fx - uy * 0.28, fy + ux * 0.28, 0.14], [fx + uy * 0.28, fy - ux * 0.28, 0.14]].forEach(([a, b, r]) => { const s = screw(r); s.position.set(a, b, 1.17); g.add(s); }); const j = jewel(0.22); j.position.set(x, y, 1.15); g.add(j); return g; }
export function tourbillonBridge() { const [x, y] = ZONES.tourbillon, d = Math.hypot(x, y), ux = -y / d, uy = x / d, q = 1.72, g = new THREE.Group(); for (const k of [-1, 1]) { g.add(mesh(cut(arm(x + ux * q * k, y + uy * q * k, 0.2, x, y, 0.27, 0.42), 0.12, 1.7, 0.03, 20), M.polish, 0, 0, 1.02), mesh(new THREE.CylinderGeometry(0.14, 0.17, 1.0, 20).rotateX(Math.PI / 2), M.polish, x + ux * q * k, y + uy * q * k, 0.5)); const s = screw(0.11); s.position.set(x + ux * q * k, y + uy * q * k, 1.17); g.add(s); } const j = jewel(0.2); j.position.set(x, y, 1.15); g.add(j); return g; }
export { TRAIN };
