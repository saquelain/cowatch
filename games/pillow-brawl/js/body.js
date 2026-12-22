/*
 * A fighter you can see. Each frame a pose is chosen (hand-made fighting poses, or a Mixamo motion from
 * assets/moves.bin), its 16 joints pull a ragdoll along on springs, and the ragdoll moves the skeleton.
 * Getting hit just makes the springs weak for a moment; asleep means no springs at all.
 *
 * The same 15 bones drive the made-up people (people.js) and Mixamo models (model.js).
 */
import * as THREE from './three-shim.js';
import { personAssets, P, HIPS, CHEST, HEAD, UAL, FAL, HAL, UAR, FAR, HAR, THL, SHL, FTL, THR, SHR, FTR } from './people.js';
import { rimPower, Lump, soft, sph, cap, tor, cone } from './build.js';
import { buildPillow, setBend } from './pillow.js';
import { getModel } from './model.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), QQ = () => new THREE.Quaternion();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
const a1 = V(), a2 = V(), a3 = V(), a4 = V(), q1 = QQ(), q2 = QQ(), m1 = new THREE.Matrix4(), E = new THREE.Euler();
const UP = V(0, 1, 0), RIM = rimPower.value;

// ---- Mixamo motions for any body --------------------------------------------------------------------
let moves = null;
export async function loadMoves(url) {
  parseMoves(url instanceof ArrayBuffer ? url : await (await fetch(url)).arrayBuffer());
}
export function parseMoves(buf) {
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), D = new Int16Array(buf, 4 + n);
  let o = 0; moves = { fps: head.fps };
  for (const m of head.moves) { moves[m.n] = { ...m, D, o, dur: (m.frames - 1) / head.fps }; o += m.frames * 63; }
}
export const hasMove = n => !!(moves && moves[n]);
export const moveLength = n => (moves && moves[n] ? moves[n].dur : 2);

/** A pose: hip position plus how far each bone has turned from the T-pose, in the character's own space. */
class Pose {
  constructor() { this.hip = V(); this.q = Array.from({ length: 15 }, QQ); }
  copy(o) { this.hip.copy(o.hip); this.q.forEach((q, i) => q.copy(o.q[i])); return this; }
  lerp(o, t) { this.hip.lerp(o.hip, t); this.q.forEach((q, i) => q.slerp(o.q[i], t)); return this; }
}
const pA = new Pose(), pB = new Pose();
function sampleMove(name, t, hipY, out) {
  const m = moves[name]; t = m.loop ? t % m.dur : clamp(t, 0, m.dur);
  const f = t * moves.fps, i = Math.min(m.frames - 2, Math.floor(f)), u = clamp(f - i, 0, 1), a = m.o + i * 63, b = a + 63, D = m.D;
  const c = k => mix(D[a + k], D[b + k], u) / 4096 * hipY;
  out.hip.set(c(0), c(1), c(2));
  for (let k = 0; k < 15; k++) { const x = a + 3 + k * 4, y = b + 3 + k * 4; q1.set(D[x], D[x + 1], D[x + 2], D[x + 3]).normalize(); q2.set(D[y], D[y + 1], D[y + 2], D[y + 3]).normalize(); out.q[k].copy(q1).slerp(q2, u); }
  return out;
}

// parent bone, start point, end point (for direction)
const CHAIN = [
  [UAL, CHEST, P.shL, P.elL], [FAL, UAL, P.elL, P.haL], [UAR, CHEST, P.shR, P.elR], [FAR, UAR, P.elR, P.haR],
  [THL, HIPS, P.hpL, P.knL], [SHL, THL, P.knL, P.ftL], [THR, HIPS, P.hpR, P.knR], [SHR, THR, P.knR, P.ftR],
];
const LINKS = [ // distance constraints of the ragdoll
  [0, 1], [1, 2], [2, 3], [0, 2], [2, 4], [2, 7], [4, 7], [1, 4], [1, 7], [4, 5], [5, 6], [7, 8], [8, 9], [0, 10], [0, 13], [10, 13], [1, 10], [1, 13], [10, 11], [11, 12], [13, 14], [14, 15], [3, 4], [3, 7],
];
const FREE_MIN = [[6, 4, 0.5], [9, 7, 0.5], [12, 10, 0.55], [15, 13, 0.55], [3, 0, 0.8], [11, 14, 0.6], [12, 15, 0.7], [5, 1, 0.5], [8, 1, 0.5]];   // keep at least this share of the rest distance
const MASS = [2.2, 2, 2, 1.6, 1.2, 0.7, 0.6, 1.2, 0.7, 0.6, 1.2, 0.9, 0.8, 1.2, 0.9, 0.8];
const SPRING = [900, 900, 800, 420, 800, 520, 620, 800, 520, 620, 900, 800, 1000, 900, 800, 1000];
const DAMP = [46, 44, 40, 20, 38, 22, 24, 38, 22, 24, 46, 38, 44, 46, 38, 44];

export class Body {
  /** look from data.js; pillow: PILLOWS entry; model: a loaded Mixamo model (model.js) to use instead of the made-up body */
  constructor(look, pillow, model = look.model ? getModel(look.model) : null) {
    this.look = look; this.root = new THREE.Group(); this.root.matrixAutoUpdate = false;
    this.model = model ? model.instance(look) : null;
    const A = this.A = this.model ? null : personAssets(look);
    const R = this.R = this.model ? this.model.R : A.R;
    this.h = R.h; this.hr = R.hr;
    this.rest = R.pt.map(p => V(...p));
    this.hipY = this.rest[0].y;
    this.reach = this.rest[P.shL].distanceTo(this.rest[P.elL]) + this.rest[P.elL].distanceTo(this.rest[P.haL]);
    // direction of each limb in the T-pose
    this.dir = CHAIN.map(([, , a, b]) => this.rest[b].clone().sub(this.rest[a]).normalize());
    this.len = LINKS.map(([a, b]) => this.rest[a].distanceTo(this.rest[b]));
    this.minLen = FREE_MIN.map(([a, b, k]) => this.rest[a].distanceTo(this.rest[b]) * k);
    this.pos = this.rest.map(p => p.clone()); this.vel = this.rest.map(() => V()); this.tgt = this.rest.map(p => p.clone());
    this.q = Array.from({ length: 15 }, QQ);          // world turn of each bone
    this.mats = Array.from({ length: 15 }, () => new THREE.Matrix4());
    this.pose = new Pose(); this.move = null; this.moveT = 0; this.moveK = 0;
    this.yaw = 0; this.tilt = 0; this.stiff = 1; this.floor = null;
    this.t = Math.random() * 9; this.blink = 2; this.lid = 0.1; this.mood = 'calm'; this.moodT = 0;
    this.squash = 0; this.squashV = 0; this.asleep = false;
    if (!this.model) this.buildMeshes(A); else this.root.add(this.model.root);
    this.buildFace();
    this.setPillow(pillow);
    this.place(0, 0, 0, 1);
    this.reset();
  }
  buildMeshes(A) {
    this.bones = A.R.pt.length && Array.from({ length: 15 }, () => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
    this.skeleton = new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4()));
    const mk = (geo, mat) => { const m = new THREE.SkinnedMesh(geo, mat); m.bindMode = 'detached'; m.bind(this.skeleton, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.root.add(m); return m; };
    mk(A.skinGeo, soft({ roughness: 0.62, emissive: this.look.glow ? 0.25 : 0 }));
    for (const c of A.cloths) mk(c.geo, c.mat);
  }
  buildFace() {
    const f = this.face = new THREE.Group(); f.matrixAutoUpdate = false; this.root.add(f);
    if (this.model) { f.visible = false; return; }
    const L = this.look, in1 = this.faceIn = new THREE.Group(); in1.scale.setScalar(this.hr); f.add(in1);
    const add = (geo, mat, cast = false) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; in1.add(m); return m; };
    if (this.A.rig) add(this.A.rig, soft({ roughness: 0.6 }), true);
    const skin = L.mask ? L.skin : L.skin, lidC = '#' + new THREE.Color(skin).multiplyScalar(0.9).getHexString();
    // eyes: whites, pupils that look at the opponent, sleepy lids
    const ew = new Lump(); const EX = 0.34, EY = 0.1, EZ = 0.79, ER = 0.255;
    for (const s of [-1, 1]) if (!(L.glasses === 'patch' && s === 1)) ew.add(sph(ER, 22, 16), '#ffffff', [s * EX, EY, EZ], [0, 0, 0], [0.92, 1.06, 0.8]);
    add(ew.geometry(), soft({ roughness: 0.18, rim: false }));
    this.pupils = []; this.lids = []; this.brows = [];
    const pup = new Lump().add(sph(0.115, 16, 12), '#1d1626', [0, 0, 0], [0, 0, 0], [1, 1.1, 0.5]).add(sph(0.036, 8, 6), '#ffffff', [0.035, 0.05, 0.05]).geometry();
    const lid = new Lump().add(new THREE.SphereGeometry(ER * 1.1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), lidC, [0, 0, 0], [0, 0, 0], [0.95, 1.06, 0.84]).geometry();
    const brow = new Lump().add(cap(0.05, 0.3), L.hair === 'none' ? '#1d1626' : (L.beardC || L.hairC || '#3a2418'), [0, 0, 0], [0, 0, Math.PI / 2]).geometry();
    for (const s of [-1, 1]) {
      if (L.glasses === 'patch' && s === 1) continue;
      const pm = add(pup, soft({ roughness: 0.2, rim: false })); pm.userData.home = [s * EX, EY, EZ + 0.185]; this.pupils.push(pm);
      const lm = add(lid, soft({ roughness: 0.62 })); lm.position.set(s * EX, EY, EZ); this.lids.push(lm);
      if (!L.mask) { const bm = add(brow, soft({ roughness: 0.8 })); bm.userData.s = s; bm.userData.home = [s * EX, EY + 0.36, EZ + 0.1]; this.brows.push(bm); }
      if (L.lashes) { const l = new Lump(); for (let i = 0; i < 3; i++) l.add(cone(0.022, 0.16, 6), '#1d1626', [s * (0.12 + i * 0.075), 0.16 - i * 0.055, 0.14 - i * 0.05], [0.9, 0, -s * (0.5 + i * 0.35)]); lm.add(new THREE.Mesh(l.geometry(), soft({ roughness: 0.6 }))); }
    }
    if (this.A.glass) { const g = new THREE.Mesh(this.A.glass, new THREE.MeshStandardMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.22, roughness: 0.05 })); in1.add(g); }
    if (!L.mask) {
      const my = -0.44, mz = 0.8;
      const line = (arc, rz) => new Lump().add(tor(0.21, 0.032, 18, arc), '#7a2f35', [0, 0, 0], [-0.12, 0, rz], [1, 0.72, 1]).geometry();
      const teeth = L.fangs ? l => { for (const s of [-1, 1]) l.add(cone(0.045, 0.16, 8), '#ffffff', [s * 0.1, 0.03, 0.06], [Math.PI, 0, 0]); } : l => l.add(sph(0.16, 14, 8), '#ffffff', [0, 0.085, 0.01], [0, 0, 0], [1, 0.32, 0.6]);
      const open = new Lump().add(sph(0.2, 18, 12), '#5a1a26', [0, 0, 0], [0, 0, 0], [1, 1, 0.4]).add(sph(0.13, 14, 8), '#ff7f8f', [0, -0.1, 0.03], [0, 0, 0], [1, 0.5, 0.5]); teeth(open);
      const mt = soft({ roughness: 0.5 });
      this.mouths = { smile: add(line(Math.PI, Math.PI), mt), frown: add(line(Math.PI, 0), mt), open: add(open.geometry(), mt) };
      this.mouths.smile.position.set(0, my + 0.06, mz + 0.02); this.mouths.frown.position.set(0, my - 0.12, mz + 0.0); this.mouths.open.position.set(0, my - 0.03, mz - 0.02);
      if (L.fangs) { const l = new Lump(); for (const s of [-1, 1]) l.add(cone(0.04, 0.14, 8), '#ffffff', [s * 0.12, -0.06, 0.02], [Math.PI, 0, 0]); this.mouths.smile.add(new THREE.Mesh(l.geometry(), mt)); }
      if (L.beard && L.beard !== 'tash' && L.beard !== 'curl') for (const m of Object.values(this.mouths)) { m.position.z += 0.13; m.position.y -= 0.05; m.scale.setScalar(0.8); }
    }
  }
  setPillow(def) {
    if (this.pillow) this.root.remove(this.pillow.group);
    this.pdef = def;
    if (!def) { this.pillow = null; return; }
    this.pillow = buildPillow(def); this.pillow.group.matrixAutoUpdate = false; this.root.add(this.pillow.group);
    this.pTip = V(0, 2, 0); this.pVel = V(); this.pDir = V(0, 1, 0); this.pScale = 1; this.pWant = 1; this.pLoose = false; this.pSq = 0;
  }

  // ---- where ----
  place(x, y, z, face, yaw = null) {
    this.x = x; this.y = y; this.z = z; this.faceDir = face;
    this.yawT = yaw === null ? face * 1.02 : yaw;
  }
  reset() {
    this.yaw = this.yawT; this.asleep = false; this.stiff = 1; this.tilt = 0; this.move = null; this.moveK = 0; this.mood = 'calm'; this.ragdoll = false;
    if (this.pillow) { this.pLoose = false; this.pScale = this.pWant = 1; }
    this.solvePose({ state: 'idle' }, 0); this.toWorld();
    this.pos.forEach((p, i) => { p.copy(this.tgt[i]); this.vel[i].set(0, 0, 0); });
    this.rebuild(); this.pTip && this.pTip.copy(this.pos[P.haR]).add(a1.set(0, 0.6, 0));
  }
  /** Play a Mixamo motion until stopMove (or its end, for the ones that do not loop). */
  play(name, { speed = 1, from = 0 } = {}) { if (!hasMove(name)) return; if (this.move && this.moveK > 0.1) this.prevPose = new Pose().copy(this.pose), this.prevK = 1; this.move = name; this.moveT = from; this.moveSpeed = speed; }
  stopMove() { this.move = null; }
  get moveDone() { return !this.move || (!moves[this.move].loop && this.moveT >= moves[this.move].dur); }

  // ---- poses ------------------------------------------------------------------------------------------
  /** f: { state, charge, u (0..1 through a swing), full, hopV, sup, held } */
  solvePose(f, dt) {
    const p = pA, h = this.h, t = this.t, H = this.hipY;
    const bob = Math.sin(t * 5.2) * 0.5 + 0.5;
    // defaults: a bouncy ready stance, pillow cocked in front
    let hipY = H * (0.9 - 0.045 * bob), hipZ = 0, hip = [6, 0, 0], chest = [10, 12, 0], head = [-6, -14, 0];
    let hr = [-0.24, 0.93 - 0.03 * bob, 0.17], hl = [0.24, 0.72 - 0.05 * bob, 0.34], pd = [-0.3, 0.42, -0.85];
    let fl = [0.12, 0.075, 0.16], fr = [-0.12, 0.075, -0.13], both = 1;
    if (f.state === 'wind') {
      const c = ease(clamp(f.charge, 0, 1)), sh = f.full ? Math.sin(t * 70) * 0.012 : 0;
      hipY = H * mix(0.9, 0.76, c); hipZ = -0.07 * c; hip = [mix(6, -4, c), -26 * c, 0]; chest = [mix(10, -20, c), mix(12, -58, c), 0]; head = [mix(-6, 4, c), mix(-14, 6, c), 0];
      hr = [mix(-0.24, -0.2, c) + sh, mix(0.93, 1.12, c), mix(0.17, -0.2, c)]; hl = [mix(0.12, -0.02, c) + sh, mix(0.8, 1.08, c), mix(0.3, -0.05, c)];
      pd = [mix(-0.3, -0.12, c), mix(0.42, 0.5, c), mix(-0.85, -1, c)]; fr = [-0.13, 0.075, -0.2 - 0.05 * c]; fl = [0.13, 0.075 + 0.05 * c, 0.2];
    } else if (f.state === 'swing') {
      if (f.sup === 'tornado') { const a = f.time * 26; this.spin = a; hipY = H * 0.86; hr = [-0.12, 0.85, 0.44]; hl = [0.12, 0.85, 0.44]; pd = [0, 0.02, 1]; chest = [4, 0, 0]; head = [0, 0, 0]; fl = [0.16, 0.075, 0]; fr = [-0.16, 0.075, 0]; }
      else if (f.sup === 'meteor') { hipY = H * 0.95; hip = [72, 0, 0]; chest = [78, 0, 0]; head = [30, 0, 0]; hr = [-0.42, 0.62, 0.5]; hl = [0.42, 0.62, 0.5]; pd = [-0.2, 0.2, 1]; fl = [0.22, 0.3, -0.62]; fr = [-0.22, 0.3, -0.62]; both = 0; }
      else {
        const u = f.u, k = u < 0.33 ? ease(u / 0.33) : 1, r = u < 0.33 ? 0 : ease((u - 0.33) / 0.67);
        hipY = H * mix(mix(0.76, 0.84, k), 0.86, r); hipZ = mix(-0.07, 0.12, k); hip = [mix(-4, 16, k), mix(-26, 22, k), 0]; chest = [mix(-20, 38, k), mix(-58, 34, k), 0]; head = [mix(4, -26, k), mix(6, -20, k), 0];
        // the hands travel over the top
        const a = mix(-0.55, 2.15, k) + r * 0.35, rad = 0.46;
        hr = [mix(-0.2, 0.08, k), 0.8 + Math.cos(a) * rad * 0.85, Math.sin(a) * rad + 0.03]; hl = [hr[0] + 0.13, hr[1] - 0.03, hr[2] + 0.02];
        const b = a - 0.35 + k * 0.35; pd = [mix(-0.12, 0.25, k), Math.cos(b), Math.sin(b)];
        fl = [0.13, 0.075, 0.3 * k + 0.05]; fr = [-0.12, 0.09, -0.24];
      }
    } else if (f.state === 'air') {
      const up = clamp(f.hopV / 4, -1, 1);
      hipY = H * 0.95; hip = [mix(16, -6, up * 0.5 + 0.5), 0, 0]; chest = [mix(20, -4, up * 0.5 + 0.5), 6, 0]; head = [-8, -10, 0];
      hr = [-0.34, 1.0 + up * 0.12, 0.2]; hl = [0.36, 0.98 + up * 0.12, 0.16]; pd = [-0.3, 1, -0.1]; both = 0;
      const tk = up > 0 ? up : 0; fl = [0.15, mix(0.12, 0.3, tk), 0.16]; fr = [-0.15, mix(0.1, 0.22, tk), -0.14];
    } else if (f.state === 'hurt') {
      hipY = H * 0.86; hipZ = -0.05; hip = [-14, 0, 0]; chest = [-26, 10, 6]; head = [-20, 14, 10]; hr = [-0.42, 0.9, 0.16]; hl = [0.44, 0.96, 0.1]; pd = [-0.8, 0.5, -0.2]; both = 0; fl = [0.15, 0.13, 0.24]; fr = [-0.13, 0.075, -0.06];
    } else if (f.state === 'splat') {   // flat against the camera
      hipY = H * 0.96; hip = [4, 0, 0]; chest = [0, 0, 0]; head = [-4, 0, 12]; hr = [-0.62, 1.22, 0.22]; hl = [0.62, 1.16, 0.22]; pd = [-1, 0.2, 0]; both = 0; fl = [0.34, 0.16, 0.16]; fr = [-0.36, 0.08, 0.16];
    } else if (f.state === 'teeter') {
      const w = Math.sin(t * 17); hipY = H * 0.88; hip = [-10 + w * 8, 0, 0]; chest = [-22 - w * 14, 0, w * 12]; head = [-10, 0, -w * 12];
      hr = [-0.5, 0.9 + w * 0.3, Math.cos(t * 17) * 0.2]; hl = [0.5, 0.9 - w * 0.3, -Math.cos(t * 17) * 0.2]; pd = [-1, 0.4, 0]; both = 0; fl = [0.1, 0.075, 0.06]; fr = [-0.1, 0.2 + w * 0.08, 0.2];
    }
    void both;
    // facing left: mirror the pose so the pillow is always on the camera's side
    this.mirror = this.faceDir < 0;
    if (this.mirror) {
      const mx = a => [-a[0], a[1], a[2]], me = e => [e[0], -e[1], -e[2]];
      [hr, hl] = [mx(hl), mx(hr)]; [fr, fl] = [mx(fl), mx(fr)]; pd = mx(pd); hip = me(hip); chest = me(chest); head = me(head);
    }
    const eul = (e, out) => out.setFromEuler(E.set(e[0] * 0.01745, e[1] * 0.01745, e[2] * 0.01745, 'YXZ'));
    p.hip.set(0, hipY, hipZ * h); eul(hip, p.q[HIPS]); eul(chest, p.q[CHEST]); eul(head, p.q[HEAD]);
    // hands and feet by IK (targets in units of h)
    const waist = a1.copy(this.rest[P.waist]).sub(this.rest[P.hip]).applyQuaternion(p.q[HIPS]).add(p.hip).clone();
    const chestPt = i => V().copy(this.rest[i]).sub(this.rest[P.waist]).applyQuaternion(p.q[CHEST]).add(waist), hipPt = i => V().copy(this.rest[i]).sub(this.rest[P.hip]).applyQuaternion(p.q[HIPS]).add(p.hip);
    const belly = ((this.look.belly || 1) - 1) * 0.16 + ((this.look.w || 1) - 1) * 0.1;
    const hand = a => V(a[0] * h, a[1] * h * 0.93, a[2] * h + (a[2] > 0.1 ? belly : 0));
    this.ik(p, CHEST, UAL, FAL, P.shL, P.elL, P.haL, chestPt(P.shL), hand(hl), V(0.7, -1, -0.45)); this.ik(p, CHEST, UAR, FAR, P.shR, P.elR, P.haR, chestPt(P.shR), hand(hr), V(-0.7, -1, -0.45));
    const spread = ((this.look.w || 1) - 1) * 0.16;
    this.ik(p, HIPS, THL, SHL, P.hpL, P.knL, P.ftL, hipPt(P.hpL), V(fl[0] * h + spread, fl[1], fl[2] * h), V(0.35, 0, 1)); this.ik(p, HIPS, THR, SHR, P.hpR, P.knR, P.ftR, hipPt(P.hpR), V(fr[0] * h - spread, fr[1], fr[2] * h), V(-0.35, 0, 1));
    p.q[HAL].copy(p.q[FAL]); p.q[HAR].copy(p.q[FAR]);
    // feet stay flat, turned a little outwards
    for (const [b, sh] of [[FTL, SHL], [FTR, SHR]]) p.q[b].copy(q1.identity().slerp(p.q[sh], f.state === 'air' || f.sup === 'meteor' ? 0.75 : 0.12));
    this.pWantDir = V(...pd).normalize();
    // blend with a Mixamo motion
    if (this.move) {
      this.moveT += dt * (this.moveSpeed || 1); sampleMove(this.move, this.moveT, H, pB); this.moveK = Math.min(1, this.moveK + dt * 5);
      if (this.prevPose) { this.prevK -= dt * 4; if (this.prevK > 0) pB.lerp(this.prevPose, ease(this.prevK)); else this.prevPose = null; }
      this.lastMove = this.lastMove || new Pose(); this.lastMove.copy(pB);
    } else this.moveK = Math.max(0, this.moveK - dt * 6);
    this.pose.copy(p);
    if (this.moveK > 0 && this.lastMove) this.pose.lerp(this.lastMove, ease(this.moveK));
  }
  ik(p, par, up, lo, iA, iB, iC, S, T, pole) {
    const la = this.rest[iA].distanceTo(this.rest[iB]), lb = this.rest[iB].distanceTo(this.rest[iC]);
    const d = a1.copy(T).sub(S); let L = d.length() || 1e-5; const max = (la + lb) * 0.995; if (L > max) { d.multiplyScalar(max / L); L = max; } if (L < Math.abs(la - lb) + 0.02) { L = Math.abs(la - lb) + 0.02; d.setLength(L); }
    const n = a2.copy(d).normalize(), cosA = clamp((la * la + L * L - lb * lb) / (2 * la * L), -1, 1);
    const pl = a3.copy(pole).addScaledVector(n, -pole.dot(n)).normalize();
    const mid = V().copy(n).multiplyScalar(la * cosA).addScaledVector(pl, la * Math.sqrt(1 - cosA * cosA));
    const iu = CHAIN.findIndex(c => c[0] === up), il = iu + 1;
    this.aim(p.q[par], this.dir[iu], mid, p.q[up]); this.aim(p.q[up], this.dir[il], a4.copy(d).sub(mid), p.q[lo]);
  }
  /** out = the parent's turn, swung so that restDir points along dir */
  aim(parent, restDir, dir, out) { const d = V().copy(restDir).applyQuaternion(parent); q1.setFromUnitVectors(d, V().copy(dir).normalize()); out.copy(parent).premultiply(q1); }

  /** Pose → target joint positions in the world. */
  toWorld() {
    const Q = this.rootQ = this.rootQ || QQ(), y = this.yaw + (this.spin || 0);
    Q.setFromEuler(E.set(0, y, 0)); if (this.tilt) Q.premultiply(q2.setFromAxisAngle(a1.set(0, 0, 1), this.tilt));
    const T = this.tgt, R = this.rest, pq = this.pose.q, off = (i, base, q) => T[i].copy(R[i]).sub(R[base]).applyQuaternion(q).add(T[base]);
    T[0].copy(this.pose.hip); off(1, 0, pq[HIPS]); off(10, 0, pq[HIPS]); off(13, 0, pq[HIPS]);
    off(2, 1, pq[CHEST]); off(4, 1, pq[CHEST]); off(7, 1, pq[CHEST]); off(3, 2, pq[HEAD]);
    for (const [b, , s, e] of CHAIN) off(e, s, pq[b]);
    for (const p of T) { p.applyQuaternion(Q); p.x += this.x; p.y += this.y; p.z += this.z; }
  }

  // ---- ragdoll ---------------------------------------------------------------------------------------------
  /** Throw the whole body (or just the upper half) with a velocity. */
  kick(vx, vy, vz, { upper = 0.5, spin = 0 } = {}) {
    for (let i = 0; i < 16; i++) { const k = i === P.head ? 1.5 : [1, 2, 4, 5, 6, 7, 8, 9].includes(i) ? 1 : 1 - upper; this.vel[i].x += vx * k; this.vel[i].y += vy * k; this.vel[i].z += vz * k; }
    if (spin) { const c = this.pos[0]; for (let i = 0; i < 16; i++) { const dx = this.pos[i].x - c.x, dy = this.pos[i].y - c.y; this.vel[i].x += -dy * spin; this.vel[i].y += dx * spin; } }
  }
  goLimp(vx, vy, spin = 0) {
    this.ragdoll = true; this.stiff = 0; this.move = null;
    for (let i = 0; i < 16; i++) { this.vel[i].x = vx + (Math.random() - 0.5) * 0.8; this.vel[i].y = vy + (Math.random() - 0.5) * 0.8; this.vel[i].z = (Math.random() - 0.5) * 0.9; }
    this.kick(vx * 0.25, 0, 0, { spin });
    if (this.pillow) { this.pLoose = true; this.pVel.set(vx * 0.6, vy + 1.5, 0.8); this.pSpin = (Math.random() - 0.5) * 12; }
  }
  simulate(dt, vx, vy) {
    const n = clamp(Math.ceil(dt / 0.0085), 1, 8), h = dt / n, k = this.stiff, g = this.gravity || 12;
    for (let s = 0; s < n; s++) {
      for (let i = 0; i < 16; i++) {
        const v = this.vel[i], p = this.pos[i], t = this.tgt[i];
        if (k > 0.001) {
          const K = SPRING[i] * k * (this.tense || 1), D = DAMP[i] * Math.sqrt(k) * Math.sqrt(this.tense || 1);
          v.x += ((t.x - p.x) * K - (v.x - vx) * D) * h; v.y += ((t.y - p.y) * K - (v.y - vy) * D) * h; v.z += ((t.z - p.z) * K - v.z * D) * h;
        }
        if (k < 1) { v.y -= g * (1 - k) * h; const a = 1 - 0.5 * (1 - k) * h; v.multiplyScalar(a); }
        p.addScaledVector(v, h);
      }
      const it = k < 0.5 ? 5 : 2;
      for (let j = 0; j < it; j++) {
        for (let c = 0; c < LINKS.length; c++) this.link(LINKS[c][0], LINKS[c][1], this.len[c], h, false);
        if (k < 0.5) for (let c = 0; c < FREE_MIN.length; c++) this.link(FREE_MIN[c][0], FREE_MIN[c][1], this.minLen[c], h, true);
        if (this.floor && k < 0.9) for (let i = 0; i < 16; i++) this.collide(i, h);
      }
    }
  }
  link(a, b, L, h, minOnly) {
    const A = this.pos[a], B = this.pos[b]; a1.copy(B).sub(A); const d = a1.length() || 1e-6; if (minOnly && d >= L) return;
    const wa = 1 / MASS[a], wb = 1 / MASS[b], c = (d - L) / d / (wa + wb);
    A.addScaledVector(a1, c * wa); B.addScaledVector(a1, -c * wb);
    const i = 0.75 / h; this.vel[a].addScaledVector(a1, c * wa * i); this.vel[b].addScaledVector(a1, -c * wb * i);
  }
  collide(i, h) {
    const p = this.pos[i], r = i === P.head ? this.hr * 0.9 : i < 3 ? 0.13 * (this.look.w || 1) : 0.055, s = this.floor(p.x, p.z), y = s.y + r;
    if (p.y < y && p.y > y - 0.55) {
      const v = this.vel[i], d = y - p.y; p.y = y; if (v.y < 0) v.y = -v.y * (s.bounce || 0.3); v.y = Math.min(v.y, 4.5); void d;
      const f = Math.max(0, 1 - 5 * h); v.x *= f; v.z *= f;
    }
  }

  /** Joints → bones. */
  rebuild() {
    const p = this.pos, Q = this.q, rq = this.rootQ, x = V(), y = V(), z = V();
    const basis = (l, r, up0, up1, out) => { x.copy(p[l]).sub(p[r]).normalize(); y.copy(p[up1]).sub(p[up0]); y.addScaledVector(x, -y.dot(x)).normalize(); z.crossVectors(x, y); out.setFromRotationMatrix(m1.makeBasis(x, y, z)); };
    basis(P.hpL, P.hpR, P.hip, P.waist, Q[HIPS]); basis(P.shL, P.shR, P.waist, P.neck, Q[CHEST]);
    // the head keeps its own turn relative to the chest
    const rel = (b, par, dirRest, a, b2) => { q2.copy(this.pose.q[par]).invert().multiply(this.pose.q[b]); Q[b].copy(Q[par]).multiply(q2); if (dirRest) { a1.copy(dirRest).applyQuaternion(Q[b]); q1.setFromUnitVectors(a1, a2.copy(p[b2]).sub(p[a]).normalize()); Q[b].premultiply(q1); } };
    this.headDir = this.headDir || V().copy(this.rest[P.head]).sub(this.rest[P.neck]).normalize();
    rel(HEAD, CHEST, this.headDir, P.neck, P.head);
    CHAIN.forEach(([b, par, a, e], i) => rel(b, par, this.dir[i], a, e));
    rel(HAL, FAL); rel(HAR, FAR); rel(FTL, SHL); rel(FTR, SHR);
    void rq;
    const START = [P.hip, P.waist, P.neck, P.shL, P.elL, P.haL, P.shR, P.elR, P.haR, P.hpL, P.knL, P.ftL, P.hpR, P.knR, P.ftR];
    const sq = this.squash;
    for (let i = 0; i < 15; i++) {
      const s = START[i], m = this.mats[i]; m.makeRotationFromQuaternion(Q[i]);
      a1.copy(this.rest[s]).applyQuaternion(Q[i]); m.setPosition(p[s].x - a1.x, p[s].y - a1.y, p[s].z - a1.z);
    }
    if (Math.abs(sq) > 0.002) { const S = m1.makeScale(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5), T = new THREE.Matrix4().makeTranslation(this.x, this.y, this.z), Ti = new THREE.Matrix4().makeTranslation(-this.x, -this.y, -this.z); T.multiply(S).multiply(Ti); for (const m of this.mats) m.premultiply(T); }
    if (this.model) this.model.apply(this); else { this.bones.forEach((b, i) => b.matrixWorld.copy(this.mats[i])); }
    this.face.matrix.copy(this.mats[HEAD]).multiply(m1.makeTranslation(this.rest[P.head].x, this.rest[P.head].y, this.rest[P.head].z)); this.face.matrixWorldNeedsUpdate = true;
  }

  // ---- every frame --------------------------------------------------------------------------------------------
  /** f as in solvePose plus vx, vy (velocity of the fighter), look: world point to look at */
  update(dt, f) {
    this.t += dt; this.spin = 0;
    this.yaw += (this.yawT - this.yaw) * Math.min(1, dt * 12);
    if (!this.ragdoll) { this.stiff = Math.min(1, this.stiff + dt * (this.recover || 2.6)); }
    this.tense = f.state === 'swing' ? 4 : f.state === 'wind' ? 1.6 : 1;
    this.squashV += (-this.squash * 260 - this.squashV * 16) * dt; this.squash = clamp(this.squash + this.squashV * dt, -0.22, 0.32);
    this.solvePose(f, dt); this.toWorld(); this.simulate(dt, f.vx || 0, f.vy || 0); this.rebuild();
    this.updatePillow(dt, f); this.updateFace(dt, f);
  }
  updatePillow(dt, f) {
    const pw = this.pillow; if (!pw) return;
    this.pScale += (this.pWant - this.pScale) * Math.min(1, dt * 14); this.pSq *= Math.exp(-dt * 9);
    const L = pw.len * this.pScale, grip = a3;
    if (this.pLoose) {
      this.pGrip = this.pGrip || V().copy(this.pos[P.haR]); const g = this.pGrip; this.pVel.y -= 9 * dt; this.pVel.multiplyScalar(1 - 0.7 * dt); g.addScaledVector(this.pVel, dt);
      const s = this.floor ? this.floor(g.x, g.z).y + 0.12 : -9; if (g.y < s) { g.y = s; if (this.pVel.y < -1) this.pVel.y *= -0.35; else this.pVel.y = 0; this.pVel.x *= 0.9; this.pVel.z *= 0.9; this.pSpin *= 0.85; this.pDir.y *= 0.8; this.pDir.normalize(); }
      this.pDir.applyAxisAngle(a1.set(0, 0, 1), (this.pSpin || 0) * dt); grip.copy(g);
    } else {
      this.pGrip = null; const mi = this.mirror, hl = this.pos[mi ? P.haR : P.haL], hr = this.pos[mi ? P.haL : P.haR], two = f.state === 'wind' || f.state === 'swing' ? 0.5 : 0.0;
      grip.copy(hr).lerp(hl, two * (hl.distanceTo(hr) < 0.45 ? 1 : 0));
      const want = a2.copy(this.pWantDir).applyQuaternion(this.rootQ); if (this.moveK > 0.5) want.copy(hr).sub(this.pos[mi ? P.elL : P.elR]).normalize().add(a1.set(0, 0.3, 0)).normalize();
      // the far end lags behind like something soft
      const sw = f.state === 'swing', K = sw ? 1500 : 260, D = sw ? 40 : 15, n = 3, hh = dt / n;
      for (let i = 0; i < n; i++) { a1.copy(grip).addScaledVector(want, L).sub(this.pTip).multiplyScalar(K).addScaledVector(this.pVel, -D); a1.y -= 6; this.pVel.addScaledVector(a1, hh); this.pTip.addScaledVector(this.pVel, hh); }
      this.pDir.copy(this.pTip).sub(grip); const d = this.pDir.length() || 1; this.pDir.multiplyScalar(1 / d); this.pTip.copy(grip).addScaledVector(this.pDir, L);
      a4.copy(want).sub(this.pDir); this.pLag = a4.length();
    }
    // flat side faces the way it swings
    const y = this.pDir, side = V(0, 0, 1).applyQuaternion(this.rootQ), x = V().crossVectors(y, a1.set(-side.z, 0, side.x)).cross(y).normalize(); if (x.lengthSq() < 0.1) x.set(1, 0, 0);
    const z = V().crossVectors(x, y).normalize(); m1.makeBasis(x, y, z); const S = this.pScale; m1.scale(a1.set(S, S, S)); m1.setPosition(grip.x - y.x * 0.05, grip.y - y.y * 0.05, grip.z - y.z * 0.05);
    pw.group.matrix.copy(m1); pw.group.matrixWorldNeedsUpdate = true;
    const lag = clamp(this.pVel.dot(z) * -0.055, -0.6, 0.6), lagx = clamp(this.pVel.dot(x) * -0.03, -0.4, 0.4); setBend(pw, this.pLoose ? 0 : lagx, this.pLoose ? 0 : lag, this.pSq);
  }
  /** A blink of light along the edges on a good hit. */
  flash(sec) { this.flashT = sec + 0.06; rimPower.value = 1.5; }
  unflash() { this.flashT = 0; rimPower.value = RIM; }
  setMood(m, time = 0.8) { this.mood = m; this.moodT = time; }
  updateFace(dt, f) {
    if (!this.model && !this.pupils) return;
    this.moodT -= dt; if (this.moodT <= 0 && this.mood !== 'asleep') this.mood = f.state === 'wind' ? 'fierce' : f.state === 'swing' ? 'yell' : f.state === 'hurt' ? 'ouch' : f.state === 'teeter' ? 'scared' : 'calm';
    const m = this.asleep ? 'asleep' : this.mood, tired = f.tired || 0;
    this.blink -= dt; if (this.blink < -0.12) this.blink = 1.5 + Math.random() * 3.5;
    const target = m === 'asleep' ? 1 : m === 'ouch' ? 0.8 : m === 'scared' || m === 'yell' ? 0 : m === 'fierce' ? 0.3 : m === 'smug' ? 0.45 : Math.max(this.blink < 0 ? 1 : 0, 0.14 + tired * 0.5);
    if (this.model) { this.model.face(m, this.blink < 0); return; }
    this.lid += (target - this.lid) * Math.min(1, dt * 22);
    const px = clamp(f.lookX || 0, -1, 1) * 0.07, py = clamp(f.lookY || 0, -1, 1) * 0.06, sm = m === 'scared' ? 0.65 : m === 'ouch' ? 0.7 : 1;
    for (const e of this.pupils) { const h = e.userData.home; e.position.set(h[0] + px + (m === 'dizzy' ? Math.sin(this.t * 12) * 0.09 : 0), h[1] + py + (m === 'dizzy' ? Math.cos(this.t * 12) * 0.09 : 0), h[2] - Math.abs(px) * 0.4); e.scale.setScalar(sm); }
    for (const l of this.lids) l.rotation.x = mix(-1.25, 0.95, this.lid);
    const an = (this.look.brow === 'angry' ? 0.35 : 0) + (m === 'fierce' || m === 'yell' ? 0.42 : m === 'scared' || m === 'ouch' || m === 'sad' ? -0.55 : m === 'smug' ? 0.2 : 0), up = m === 'scared' ? 0.13 : m === 'yell' ? 0.02 : -tired * 0.06 - (m === 'fierce' ? 0.05 : 0);
    for (const b of this.brows) { const h = b.userData.home, s = b.userData.s; b.position.set(h[0], h[1] + up, h[2]); b.rotation.set(0, s * 0.25, s * an); }
    if (this.mouths) {
      const op = m === 'asleep' ? 0.45 + Math.sin(this.t * 2.2) * 0.3 : m === 'yell' ? 1.15 : m === 'ouch' ? 0.8 : m === 'scared' ? 1 : m === 'happy' ? 1 : m === 'dizzy' ? 0.55 : 0;
      this.mouths.open.visible = op > 0.05; this.mouths.open.scale.set(m === 'happy' ? 1.35 : m === 'scared' ? 0.75 : 1, Math.max(0.05, op), 1);
      this.mouths.smile.visible = op <= 0.05 && m !== 'sad' && m !== 'fierce'; this.mouths.frown.visible = op <= 0.05 && !this.mouths.smile.visible;
    }
  }
  /** World position above the head. */
  headTop(out) { return out.copy(this.pos[P.head]).add(a1.set(0, this.hr * 1.5, 0)); }
  dispose() { this.unflash(); this.root.removeFromParent(); if (this.model) this.model.dispose(); }
}
