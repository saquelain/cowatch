/* The snacks that parachute onto the bed (rules: SNACKS in sim.js). */
import * as THREE from './three-shim.js';
import { Lump, soft, rbox, sph, cyl, cone, tor, lathe } from './build.js';

const S = Math.PI / 2;
const MAKE = {
  cookie(q) { q.add(cyl(0.2, 0.21, 0.07, 26), '#d99a55', [0, 0.21, 0], [S, 0, 0]); q.add(sph(0.2), '#e0a562', [0, 0.21, 0.02], [0, 0, 0], [0.98, 0.98, 0.22]); for (let i = 0; i < 9; i++) { const t = i * 2.4, r = 0.05 + (i % 3) * 0.055; for (const z of [-1, 1]) q.add(sph(0.032), '#5a3422', [Math.cos(t) * r, 0.21 + Math.sin(t) * r, z * 0.045], [0, 0, 0], [1, 1, 0.6]); } },
  coffee(q) { q.add(lathe([[0, 0], [0.13, 0], [0.15, 0.04], [0.16, 0.3], [0.135, 0.3], [0.13, 0.26], [0, 0.26]]), '#ffffff', [0, 0.04, 0]); q.add(cyl(0.133, 0.133, 0.02, 22), '#5a3422', [0, 0.3, 0]); q.add(tor(0.085, 0.028, 18), '#ffffff', [0.18, 0.2, 0]); q.add(cyl(0.164, 0.158, 0.07, 24), '#ff6b78', [0, 0.19, 0]); for (let i = 0; i < 3; i++) q.add(sph(0.045 - i * 0.008), '#f4f0ff', [Math.sin(i * 2) * 0.04, 0.4 + i * 0.075, 0]); },
  brick(q) { q.add(rbox(0.42, 0.22, 0.22, 0.03), '#d9583f', [0, 0.17, 0]); for (const x of [-0.1, 0.1]) q.add(cyl(0.045, 0.045, 0.225, 14), '#8a2f22', [x, 0.17, 0.0], [S, 0, 0]); q.add(rbox(0.43, 0.05, 0.235, 0.01), '#ffd34f', [0, 0.17, 0]); for (const s of [-1, 1]) q.add(sph(0.075), '#ffd34f', [s * 0.075, 0.33, 0], [0, 0, s * 0.5], [1.2, 0.7, 0.5]); q.add(sph(0.035), '#ffb020', [0, 0.31, 0.01]); },
  clock(q) { q.add(cyl(0.18, 0.18, 0.12, 28), '#ff5f6f', [0, 0.23, 0], [S, 0, 0]); for (const z of [-1, 1]) { q.add(cyl(0.145, 0.145, 0.01, 26), '#fffdf2', [0, 0.23, z * 0.062], [S, 0, 0]); q.add(rbox(0.02, 0.1, 0.012, 0.004), '#1d1626', [0, 0.27, z * 0.07]); q.add(rbox(0.075, 0.02, 0.012, 0.004), '#1d1626', [z * 0.03, 0.23, z * 0.07]); } for (const s of [-1, 1]) { q.add(sph(0.075), '#ffd34f', [s * 0.11, 0.42, 0], [0, 0, -s * 0.6], [1, 0.75, 1]); q.add(cyl(0.02, 0.02, 0.1, 8), '#ffd34f', [s * 0.11, 0.05, 0], [0, 0, s * 0.4]); } q.add(cyl(0.012, 0.012, 0.09, 8), '#1d1626', [0, 0.43, 0]); q.add(sph(0.03), '#1d1626', [0, 0.48, 0]); },
  soda(q) { q.add(lathe([[0, 0], [0.09, 0], [0.115, 0.035], [0.115, 0.33], [0.09, 0.37], [0, 0.37]]), '#4fc8ff', [0, 0.02, 0]); q.add(cyl(0.117, 0.117, 0.13, 24), '#ffffff', [0, 0.2, 0]); q.add(cyl(0.119, 0.119, 0.05, 24), '#ff5fa0', [0, 0.2, 0]); q.add(tor(0.09, 0.012, 20), '#dfe6f0', [0, 0.39, 0], [S, 0, 0]); q.add(rbox(0.06, 0.012, 0.03, 0.005), '#dfe6f0', [0.01, 0.405, 0]); q.add(cyl(0.012, 0.012, 0.26, 8), '#ff5fa0', [0.04, 0.49, 0], [0, 0, -0.25]); },
};
export class Snack {
  constructor(scene) {
    this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g); this.it = {}; this.cur = null;
    this.spin = new THREE.Group(); this.g.add(this.spin);
    const l = new Lump(); for (let i = 0; i < 8; i++) l.add(new THREE.SphereGeometry(0.34, 4, 8, i / 8 * Math.PI * 2, Math.PI / 4, 0, S * 0.9), i % 2 ? '#ffffff' : '#ff6b78', [0, 0.72, 0], [0, 0, 0], [1, 0.72, 1]); for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) l.add(cyl(0.006, 0.006, 0.5, 4), '#fff5e2', [x * 0.2, 0.57, z * 0.2], [z * 0.72, 0, -x * 0.72]);
    this.chute = l.mesh(soft({ side: THREE.DoubleSide })); this.g.add(this.chute); this.ck = 1;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.31, 36), new THREE.MeshBasicMaterial({ color: 0xffe06b, transparent: true, depthWrite: false })); this.ring.rotation.x = -S; this.ring.visible = false; scene.add(this.ring);
    void cone;
  }
  mesh(k) { if (!this.it[k]) { const q = new Lump(); MAKE[k](q); this.it[k] = q.mesh(soft({ roughness: 0.5 })); this.it[k].visible = false; this.spin.add(this.it[k]); } return this.it[k]; }
  update(dt, item, ground, t) {
    if (this.cur !== (item && item.kind)) { if (this.cur) this.mesh(this.cur).visible = false; this.cur = item && item.kind; if (this.cur) { this.mesh(this.cur).visible = true; this.ck = 1; } }
    this.g.visible = this.ring.visible = !!item; if (!item) return;
    this.g.position.set(item.x + (item.down ? 0 : Math.sin(t * 2.2) * 0.1), item.y + (item.down ? 0.05 + Math.abs(Math.sin(t * 4)) * 0.09 : 0), 0.1); this.g.rotation.z = item.down ? 0 : Math.sin(t * 2.2 + 1) * 0.14; this.spin.rotation.y = Math.sin(t * 2.4) * 0.9;
    this.ck = Math.max(0, this.ck - (item.down ? dt * 4 : 0)); this.chute.visible = this.ck > 0.01; this.chute.scale.setScalar(this.ck);
    const late = item.down && item.t > 3.6; this.spin.visible = !(late && Math.sin(t * 22) > 0.3);
    const p = 1 + Math.sin(t * 7) * 0.12; this.ring.position.set(item.x, ground(item.x) + 0.03, 0.1); this.ring.scale.setScalar(p * 1.1); this.ring.material.opacity = item.down ? 0.75 : 0.45;
  }
  hide() { this.update(0, null); }
}
