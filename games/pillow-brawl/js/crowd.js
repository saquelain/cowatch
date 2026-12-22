/*
 * The audience: a different crowd for every bed. They bob along, hop at big hits, go wild at a knockout and
 * keep their eyes on the fight. Every kind is one instanced mesh, so a whole row costs one draw call.
 * World space: y = 0 is the top of the mattress.
 */
import * as THREE from './three-shim.js';
import { Lump, soft, rbox, sph, cyl, cone, tor, cap } from './build.js';

const S = Math.PI / 2, INK = '#1d1626';
const eyes = (q, x, y, z, r = 0.026) => { for (const s of [-1, 1]) { q.add(sph(r), INK, [s * x, y, z]); q.add(sph(r * 0.36), '#ffffff', [s * x + r * 0.35, y + r * 0.4, z + r * 0.8]); } };
// each about half a metre tall, standing on y = 0, looking along +z; white parts take the member's own colour
const KIND = {
  teddy(q) { const c = '#ffffff', d = '#d8d8d8', m = '#fff1dc'; q.add(sph(0.17), c, [0, 0.17, 0], [0, 0, 0], [1, 1.05, 0.9]); q.add(sph(0.155), c, [0, 0.43, 0.01]); q.add(sph(0.068), m, [0, 0.39, 0.135], [0, 0, 0], [1.1, 0.8, 0.8]); q.add(sph(0.022), INK, [0, 0.415, 0.19]); eyes(q, 0.058, 0.465, 0.135, 0.021); for (const s of [-1, 1]) { q.add(sph(0.06), c, [s * 0.115, 0.55, 0], [0, 0, 0], [1, 1, 0.6]); q.add(cap(0.05, 0.12), c, [s * 0.18, 0.28, 0.02], [0, 0, s * 2.3]); q.add(cap(0.06, 0.07), d, [s * 0.095, 0.05, 0.12], [S, 0, 0]); } q.add(sph(0.105), m, [0, 0.17, 0.085], [0, 0, 0], [1, 1.1, 0.7]); },
  bunny(q) { const c = '#ffffff', p = '#ffc9d8'; q.add(sph(0.15), c, [0, 0.16, 0], [0, 0, 0], [1, 1.1, 0.9]); q.add(sph(0.14), c, [0, 0.4, 0.01]); for (const s of [-1, 1]) { q.add(cap(0.04, 0.2), c, [s * 0.06, 0.63, -0.01], [0, 0, -s * 0.16], [1, 1, 0.6]); q.add(cap(0.022, 0.16), p, [s * 0.061, 0.63, 0.016], [0, 0, -s * 0.16], [1, 1, 0.5]); q.add(cap(0.045, 0.1), c, [s * 0.155, 0.26, 0.03], [0, 0, s * 2.4]); q.add(sph(0.06), c, [s * 0.08, 0.05, 0.1], [0, 0, 0], [0.9, 0.7, 1.5]); q.add(sph(0.03), p, [s * 0.09, 0.375, 0.115], [0, 0, 0], [1.2, 0.8, 0.4]); } eyes(q, 0.052, 0.425, 0.122, 0.02); q.add(sph(0.018), '#ff8fa8', [0, 0.39, 0.145]); q.add(rbox(0.05, 0.05, 0.02, 0.008), '#fffdf7', [0, 0.345, 0.135]); },
  cat(q) { const c = '#ffffff', w = '#fff6ea'; q.add(sph(0.16), c, [0, 0.17, -0.02], [0, 0, 0], [0.95, 1.12, 1]); q.add(sph(0.145), c, [0, 0.42, 0.04], [0, 0, 0], [1.1, 0.95, 0.95]); for (const s of [-1, 1]) { q.add(cone(0.058, 0.12, 10), c, [s * 0.095, 0.56, 0.03], [0, 0, -s * 0.2]); q.add(cone(0.03, 0.07, 8), '#ffb0c0', [s * 0.093, 0.553, 0.058], [0, 0, -s * 0.2]); q.add(sph(0.036), '#ffe36b', [s * 0.06, 0.44, 0.158], [0, 0, 0], [1, 1, 0.5]); q.add(sph(0.02), INK, [s * 0.06, 0.44, 0.176], [0, 0, 0], [0.55, 1.3, 0.4]); q.add(sph(0.045), w, [s * 0.028, 0.375, 0.165], [0, 0, 0], [1, 0.8, 0.7]); q.add(sph(0.05), w, [s * 0.075, 0.035, 0.12], [0, 0, 0], [1, 0.7, 1.4]); q.add(cap(0.038, 0.14), c, [s * 0.08, 0.13, 0.1]); } q.add(sph(0.017), '#ff8fa0', [0, 0.405, 0.195]); for (let i = 0; i < 4; i++) q.add(sph(0.04), c, [0.12 + i * 0.045, 0.06 + i * i * 0.028, -0.13]); },
  penguin(q) { const b = '#46507c'; q.add(sph(0.17, 22, 16), b, [0, 0.27, 0], [0, 0, 0], [1, 1.5, 0.95]); q.add(sph(0.14), '#fffdf7', [0, 0.23, 0.065], [0, 0, 0], [0.95, 1.45, 0.75]); for (const s of [-1, 1]) { q.add(sph(0.065), '#fffdf7', [s * 0.05, 0.42, 0.115], [0, 0, 0], [0.9, 1, 0.5]); q.add(sph(0.05), b, [s * 0.175, 0.27, 0], [0, 0, s * 0.5], [0.4, 2.2, 0.9]); q.add(sph(0.055), '#ff9a2f', [s * 0.075, 0.02, 0.09], [0, 0, 0], [1, 0.4, 1.4]); q.add(cone(0.045, 0.08, 4), '#ff3f55', [s * 0.045, 0.335, 0.165], [0, 0, s * S]); } eyes(q, 0.047, 0.43, 0.145, 0.02); q.add(cone(0.035, 0.1, 10), '#ff9a2f', [0, 0.395, 0.185], [S, 0, 0], [1, 1, 0.7]); q.add(sph(0.022), '#ff6f7f', [0, 0.335, 0.175]); },
  chicken(q) { const c = '#ffffff'; q.add(sph(0.17), c, [0, 0.24, 0], [0, 0, 0], [0.95, 0.95, 1.15]); q.add(cap(0.075, 0.12), c, [0, 0.4, 0.1], [0.2, 0, 0]); q.add(sph(0.1), c, [0, 0.5, 0.13]); q.add(cone(0.035, 0.09, 10), '#ff9a2f', [0, 0.495, 0.25], [S, 0, 0]); q.add(sph(0.028), '#ff4a4a', [0, 0.44, 0.22], [0, 0, 0], [0.7, 1.4, 0.7]); for (let i = 0; i < 3; i++) q.add(sph(0.034), '#ff4a4a', [0, 0.605 - Math.abs(i - 1) * 0.012, 0.07 + i * 0.05], [0, 0, 0], [0.55, 1.2, 1]); eyes(q, 0.068, 0.525, 0.185, 0.018); for (const s of [-1, 1]) { q.add(sph(0.11), '#ececec', [s * 0.15, 0.26, -0.02], [0.2, 0, s * 0.25], [0.35, 0.85, 1.25]); q.add(cyl(0.013, 0.013, 0.12, 6), '#ff9a2f', [s * 0.06, 0.06, 0]); q.add(sph(0.035), '#ff9a2f', [s * 0.06, 0.01, 0.03], [0, 0, 0], [1, 0.35, 1.5]); } for (let i = -1; i < 2; i++) q.add(sph(0.075), '#f2f2f2', [i * 0.05, 0.36, -0.2], [-0.5, 0, i * 0.4], [0.45, 1.5, 0.4]); },
  duck(q) { const c = '#ffffff'; q.add(sph(0.21, 22, 14), c, [0, 0.12, 0], [0, 0, 0], [1, 0.8, 1.15]); q.add(sph(0.14), c, [0, 0.36, 0.08]); q.add(sph(0.075), '#ff8a2f', [0, 0.335, 0.215], [0, 0, 0], [1.05, 0.42, 1]); for (const s of [-1, 1]) q.add(sph(0.12), '#f0f0f0', [s * 0.18, 0.15, -0.02], [0.2, 0, s * 0.3], [0.35, 0.7, 1.15]); q.add(cone(0.08, 0.16, 10), c, [0, 0.2, -0.22], [-0.9, 0, 0]); eyes(q, 0.06, 0.4, 0.195, 0.022); },
  coolduck(q) { KIND.duck(q); q.add(rbox(0.25, 0.055, 0.03, 0.012), '#15161f', [0, 0.402, 0.212]); q.add(rbox(0.09, 0.07, 0.03, 0.02), '#15161f', [-0.06, 0.39, 0.22]); q.add(rbox(0.09, 0.07, 0.03, 0.02), '#15161f', [0.06, 0.39, 0.22]); },
  sheep(q) { const w = '#ffffff', f = '#4a3f5a'; q.add(sph(0.18), w, [0, 0.25, -0.02], [0, 0, 0], [1.05, 0.9, 1.1]); for (let i = 0; i < 16; i++) { const t = i * 2.4, y = 1 - (i + 0.5) / 8, r = Math.sqrt(1 - y * y); q.add(sph(0.08), w, [Math.cos(t) * r * 0.16, 0.26 + y * 0.13, Math.sin(t) * r * 0.17 - 0.02]); } q.add(sph(0.1), f, [0, 0.36, 0.17], [0.25, 0, 0], [0.85, 1.1, 0.9]); for (let i = 0; i < 5; i++) q.add(sph(0.05), w, [(i - 2) * 0.045, 0.465 - Math.abs(i - 2) * 0.014, 0.14]); for (const s of [-1, 1]) { q.add(sph(0.05), f, [s * 0.12, 0.39, 0.13], [0, 0, s * -0.5], [1.3, 0.5, 0.6]); q.add(sph(0.03), '#ffffff', [s * 0.04, 0.385, 0.247], [0, 0, 0], [1, 1.15, 0.6]); q.add(sph(0.016), INK, [s * 0.036, 0.385, 0.266]); for (const z of [-0.09, 0.08]) q.add(cyl(0.024, 0.024, 0.14, 8), f, [s * 0.09, 0.07, z]); } },
};
const TOY = ['#e0a566', '#ff9fb8', '#8fc8ff', '#b79be8', '#9fdcae', '#ffd36b'], CATS = ['#f0a04f', '#8a8597', '#fff1df', '#4a4355', '#e0b98a', '#c98a5e'];
/** seats: [x, y, z, size, turn] ; turn 0 looks at the camera, 1 looks at the bed */
const FLOOR = -0.72, SHOW = {
  bedroom: { kinds: ['teddy', 'bunny'], cols: TOY, bench: ['#ffd98a', -1.62, -0.24], seats: [[-2.75, -0.1, -1.62, 0.9, 0], [-2.2, -0.1, -1.6, 0.8, 0], [-1.62, -0.1, -1.64, 0.95, 0], [1.72, -0.1, -1.62, 0.85, 0], [2.28, -0.1, -1.6, 0.95, 0], [2.84, -0.1, -1.64, 0.8, 0], [-2.5, FLOOR, 1.75, 1.05, 1], [-1.75, FLOOR, 2.1, 0.95, 1], [-0.9, FLOOR, 1.8, 1, 1], [0.35, FLOOR, 2.05, 1.05, 1], [1.2, FLOOR, 1.75, 0.95, 1], [2.1, FLOOR, 2.05, 1.05, 1]] },
  granny: { kinds: ['cat'], cols: CATS, bench: ['#a8683f', -1.6, -0.24], seats: [[-2.7, -0.1, -1.6, 0.9, 0], [-2.1, -0.1, -1.62, 0.8, 0], [-1.55, -0.1, -1.6, 0.92, 0], [1.6, -0.1, -1.6, 0.88, 0], [2.15, -0.1, -1.62, 0.78, 0], [2.75, -0.1, -1.6, 0.94, 0], [-2.3, FLOOR, 1.8, 1.0, 1], [-1.35, FLOOR, 2.05, 0.9, 1], [-0.3, FLOOR, 1.8, 0.96, 1], [0.8, FLOOR, 2.1, 0.9, 1], [1.8, FLOOR, 1.85, 1.0, 1]] },
  hotel: { kinds: ['penguin'], cols: ['#ffffff', '#f4e6d8', '#e6ecff'], bench: ['#c9954a', -1.62, -0.24], seats: [[-2.75, -0.1, -1.62, 0.9, 0], [-2.2, -0.1, -1.62, 0.9, 0], [-1.65, -0.1, -1.62, 0.9, 0], [1.65, -0.1, -1.62, 0.9, 0], [2.2, -0.1, -1.62, 0.9, 0], [2.75, -0.1, -1.62, 0.9, 0], [-2.3, FLOOR, 1.85, 1.05, 1], [-1.4, FLOOR, 2.05, 1.05, 1], [-0.4, FLOOR, 1.85, 1.05, 1], [0.7, FLOOR, 2.05, 1.05, 1], [1.8, FLOOR, 1.85, 1.05, 1]] },
  truck: { kinds: ['chicken'], cols: ['#ffffff', '#e8a86a', '#fff3d6', '#c98a5e'], trailer: true, seats: [[-1.9, 0.02, -2.75, 0.95, 0], [-1.35, 0.02, -2.6, 0.85, 0], [-0.8, 0.02, -2.8, 0.95, 0], [-0.25, 0.02, -2.62, 0.9, 0], [0.3, 0.02, -2.8, 0.85, 0], [0.85, 0.02, -2.6, 0.95, 0], [1.4, 0.02, -2.75, 0.9, 0]] },
  pool: { kinds: ['duck', 'coolduck'], cols: ['#ffd23c', '#ffdf6b', '#ffb84f', '#ff9fc4'], float: true, seats: [[-3.4, -0.44, -1.9, 1.1, 0], [-2.0, -0.44, -2.1, 0.95, 0], [-0.7, -0.44, -1.95, 1, 0], [0.8, -0.44, -2.15, 1.05, 0], [2.1, -0.44, -1.9, 0.95, 0], [3.5, -0.44, -2.1, 1.1, 0], [-2.2, -0.44, 2.0, 1.1, 1], [-0.9, -0.44, 2.25, 1, 1], [0.6, -0.44, 2.0, 1.05, 1], [1.9, -0.44, 2.3, 1.1, 1]] },
  cloud: { kinds: ['sheep'], cols: ['#ffffff', '#ffe3f0', '#e3e8ff', '#fff3d0'], pads: true, seats: [[-2.9, 0.06, -1.95, 1, 0], [-2.0, -0.04, -1.8, 0.9, 0], [2.0, -0.04, -1.8, 0.95, 0], [2.9, 0.06, -1.95, 1, 0], [-2.1, -0.62, 1.95, 1.05, 1], [-0.8, -0.72, 2.15, 1, 1], [0.6, -0.68, 1.95, 1.05, 1], [1.9, -0.62, 2.15, 1, 1]] },
};
const geos = {}, geo = k => geos[k] || (geos[k] = (() => { const q = new Lump(); KIND[k](q); return q.geometry(); })());
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Color();

export class Crowd {
  constructor(id) {
    const def = this.def = SHOW[id]; this.group = new THREE.Group(); this.wild = 0; this.t = 0; this.x = 0; this.meshes = [];
    const by = def.kinds.map(() => []);
    this.all = def.seats.map(([x, y, z, s, back], i) => { const m = { x, y, z, s, back, h: 0, v: 0, sq: 0, sv: 0, wait: 0, o: i * 1.7, ry: back ? Math.PI : 0, col: def.cols[(i * 5 + (i >> 2)) % def.cols.length] }; by[i % def.kinds.length].push(m); return m; });
    by.forEach((list, k) => { const im = new THREE.InstancedMesh(geo(def.kinds[k]), soft({ roughness: 0.8 }), list.length); im.frustumCulled = false; im.receiveShadow = true; list.forEach((m, i) => { C.set(m.col); if (!m.back) C.multiplyScalar(0.86); im.setColorAt(i, C); }); this.group.add(im); this.meshes.push([im, list]); });
    const l = new Lump();
    if (def.bench) for (const s of [-1, 1]) { l.add(rbox(1.95, 0.12, 0.42, 0.04), def.bench[0], [s * 2.22, -0.16, def.bench[1]]); for (const x of [-0.8, 0.8]) l.add(rbox(0.1, 0.56, 0.34, 0.03), def.bench[0], [s * 2.22 + x, -0.45, def.bench[1]]); }
    if (def.pads) this.all.forEach(m => { for (let i = 0; i < 5; i++) l.add(sph(0.3), '#f0e4ff', [m.x + (i - 2) * 0.17, m.y - 0.2 - Math.abs(i - 2) * 0.05, m.z + (i % 2 ? 0.12 : -0.08)], [0, 0, 0], [1, 0.7, 1]); });
    if (def.trailer) { l.add(rbox(4.6, 0.12, 1.0, 0.04), '#8a5a3a', [-0.25, -0.05, -2.7]); for (const y of [0.14, 0.32]) l.add(rbox(4.6, 0.07, 0.05, 0.02), '#ffd34f', [-0.25, y - 0.02, -2.2]); for (let i = 0; i < 6; i++) l.add(rbox(0.07, 0.42, 0.06, 0.02), '#ffd34f', [-2.5 + i * 0.9, 0.12, -2.2]); l.add(rbox(4.5, 0.3, 0.9, 0.05), '#4f9be8', [-0.25, -0.25, -2.7]); for (const x of [-1.8, 1.3]) for (const z of [-2.25, -3.15]) { l.add(cyl(0.32, 0.32, 0.2, 24), '#2a2d3a', [x, -0.86, z], [S, 0, 0]); l.add(cyl(0.16, 0.16, 0.22, 16), '#dfe6f0', [x, -0.86, z], [S, 0, 0]); } l.add(rbox(4.3, 0.16, 0.7, 0.03), '#2f5f9a', [-0.25, -0.5, -2.7]); l.add(rbox(1.5, 0.85, 1.0, 0.2), '#4f9be8', [3.3, -0.28, -2.7]); l.add(rbox(0.85, 0.6, 0.94, 0.16), '#4f9be8', [3.05, 0.32, -2.7]); l.add(rbox(0.6, 0.38, 0.97, 0.07), '#cfeeff', [3.08, 0.36, -2.7]); l.add(rbox(0.5, 0.06, 0.1, 0.02), '#2a2d3a', [2.4, -0.4, -2.7]); for (const z of [-2.25, -3.15]) l.add(cyl(0.34, 0.34, 0.2, 24), '#2a2d3a', [3.4, -0.84, z], [S, 0, 0]); }
    if (l.geos.length) this.group.add(l.mesh(soft({ roughness: 0.75, rim: false }), { cast: false }));
  }
  /** k: how much of the crowd jumps (0..1), power: how high */
  cheer(k, power = 1) { for (const m of this.all) if (Math.random() < k && m.h <= 0) { m.wait = 0.02 + Math.random() * 0.22; m.pow = power * (0.8 + Math.random() * 0.4); } }
  /** Go wild for some seconds. */
  party(sec) { this.wild = Math.max(this.wild, sec); this.cheer(1, 1.25); }
  /** A shock wave through the floor: everyone nearby pops up. */
  shock(x) { for (const m of this.all) { m.wait = 0.02 + Math.abs(m.x - x) * 0.05; m.pow = 1.1; } }
  update(dt, x) {
    this.t += dt; this.wild -= dt; this.x += (x - this.x) * Math.min(1, dt * 4); const d = this.def, t = this.t; if (d.trailer) this.group.position.set(Math.sin(t * 0.23) * 0.9 - 0.2, Math.sin(t * 19) * 0.008, 0);
    for (const m of this.all) {
      if (m.wait > 0 && (m.wait -= dt) <= 0) m.v = 1.9 * (m.pow || 1);
      if (m.v || m.h > 0) { m.v -= 13 * dt; m.h += m.v * dt; if (m.h <= 0) { m.h = 0; if (m.v < -0.6) m.sv = 3.4; m.v = 0; if (this.wild > 0) { m.wait = Math.random() * 0.25 + 0.02; m.pow = 0.8 + Math.random() * 0.5; } } }
      m.sv += (-m.sq * 240 - m.sv * 13) * dt; m.sq += m.sv * dt;
      const want = m.back ? Math.PI + Math.atan2(m.x - this.x, 2.2) : Math.atan2(this.x - m.x, 3.4); m.ry += (want - m.ry) * Math.min(1, dt * 5);
    }
    for (const [im, list] of this.meshes) {
      list.forEach((m, i) => {
        const bob = Math.sin(t * 4.6 + m.o) * 0.012, fl = d.float ? Math.sin(t * 1.7 + m.o) * 0.035 : 0, s = m.s, st = m.h > 0 ? 0.06 : 0;
        Q.setFromEuler(E.set(d.float ? Math.sin(t * 1.4 + m.o) * 0.08 : 0, m.ry, Math.sin(t * 2.3 + m.o) * (this.wild > 0 ? 0.16 : 0.045))); M.compose(A.set(m.x, m.y + m.h + fl, m.z), Q, B.set(s * (1 + m.sq * 0.6 - st), s * (1 - m.sq + bob + st), s * (1 + m.sq * 0.6 - st))); im.setMatrixAt(i, M);
      }); im.instanceMatrix.needsUpdate = true;
    }
  }
}
