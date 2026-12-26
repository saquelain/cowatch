/* The soldiers you see: body, gun in the hands, moves. Legs and upper body play their own clips, so people can run, reload and shoot at once. */
import { THREE, load, scene, light } from './stage.js';
import { clone } from '../../shared/3d/vendor/utils/SkeletonUtils.js';
import { GUNS } from './data.js';
import { outfit } from './parts.js';
const { abs, atan2, cos, exp, hypot, max, min, PI, sin } = Math, V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), v1 = V(), v2 = V(), q1 = Q(), q2 = Q(), q3 = Q(), q4 = Q(), q5 = Q(), q6 = Q(), Y = new THREE.Vector3(0, 1, 0);
const LOWER = /Hips|Leg|Foot|Toe|Coat/, split = new Map();
/** a clip cut into legs and upper body */
function halves(clip) {
  if (split.has(clip)) return split.get(clip); const part = low => { const c = clip.clone(); c.tracks = clip.tracks.filter(t => LOWER.test(t.name) === low); if (/Jump/.test(clip.name)) for (const t of c.tracks) if (t.name.endsWith('.position')) for (let i = 1; i < t.values.length; i += 3) t.values[i] = Math.min(t.values[i], 1.02); return c; };
  const r = [part(true), part(false)]; split.set(clip, r); return r;
}
/** how the chest stands in a clip that is played by the whole body: hips and spine put together */
const spines = new Map(), CHAIN = ['Hips', 'Spine', 'Spine1', 'Spine2'];
function chestOf(clip, t, out) {
  if (!spines.has(clip)) spines.set(clip, CHAIN.map(n => clip.tracks.find(k => k.name === `mixamorig${n}.quaternion`)?.createInterpolant()));
  out.identity(); for (const i of spines.get(clip)) if (i) { const v = i.evaluate(min(t, clip.duration)); out.multiply(q1.set(v[0], v[1], v[2], v[3]).normalize()); } return out;
}
/** turns a bone around an axis of the world */
function turn(bone, axis, angle) { bone.parent.getWorldQuaternion(q1); q2.setFromAxisAngle(axis, angle); bone.quaternion.premultiply(q3.copy(q1).invert().multiply(q2).multiply(q1)); }

/** bends an arm so that the wrist comes to a point; the hand keeps its direction */
export function reach({ la, lf, lh }, to, w) {
  const S = la.getWorldPosition(V()), E = lf.getWorldPosition(V()), Hn = lh.getWorldPosition(V()), keep = lh.getWorldQuaternion(Q()), goal = to.lerp(Hn, 1 - w), a = S.distanceTo(E), b = E.distanceTo(Hn), way = goal.clone().sub(S), d = min(way.length(), (a + b) * .998); way.normalize();
  const sd = E.clone().sub(S); sd.addScaledVector(way, -sd.dot(way)).normalize(); const c = (a * a + d * d - b * b) / (2 * a * d), el = S.clone().addScaledVector(way, a * c).addScaledVector(sd, a * Math.sqrt(max(0, 1 - c * c)));
  const aim = (bone, from, to) => { q2.setFromUnitVectors(from.normalize(), to.normalize()); bone.parent.getWorldQuaternion(q1); bone.quaternion.premultiply(q3.copy(q1).invert().multiply(q2).multiply(q1)); bone.updateMatrixWorld(true); };
  aim(la, E.sub(S), el.clone().sub(S)); aim(lf, lh.getWorldPosition(V()).sub(lf.getWorldPosition(V())), goal.clone().sub(lf.getWorldPosition(v2))); lh.quaternion.copy(lh.parent.getWorldQuaternion(q1).invert().multiply(keep)); lh.updateMatrixWorld(true);
}
/** moves that all six share (over a window sill or a railing); coat and shield swing as in the jump */
export async function loadSoldier(who) {
  const [f, m] = await Promise.all([load(`assets/soldiers/${who}.glb`), load('assets/soldiers/moves.glb')]);
  for (const c of m.animations) if (!f.animations.some(a => a.name === c.name)) { const j = f.animations.find(a => a.name === 'RifleJump'), n = c.clone(), k = c.duration / j.duration; for (const t of j.tracks) if (/Coat|Shield/.test(t.name)) { const e = t.clone(); e.times = e.times.map(x => x * k); n.tracks.push(e); } f.animations.push(n); }
  return f;
}
/* When the feet touch the ground, as a part of each clip: left down, left up, right down, right up (measured on the skeleton, tools/anim/contacts.py) */
const GAIT = { Walk: [.267, .808, .75, .367], WalkBack: [.3, .942, .692, .442], WalkLeft: [.225, .708, .717, .35], WalkRight: [.175, .825, .7, .175], Run: [.258, .533, .808, .08], Sprint: [.317, .642, .817, .14], CrouchWalk: [.158, .715, .708, .25], CrouchRight: [.117, .74, .683, .24] };
const gait = name => GAIT[name.replace(/^(Rifle|Pistol)/, '')], one = x => x - Math.floor(x);
/** where in the clip the stride stands: after `foot` came down, `s` of the way to the next foot. Backwards, the lifting becomes the landing. */
export function strideTime(name, foot, s, dir = 1) { const g = gait(name), o = dir < 0 ? 1 : 0, a = g[foot * 2 + o], b = g[(1 - foot) * 2 + o]; return one(dir < 0 ? a - s * one(a - b) : a + s * one(b - a)); }
function strideAt(name, f, dir) { const g = gait(name), o = dir < 0 ? 1 : 0, d = [0, 1].map(k => one((f - g[k * 2 + o]) * (dir < 0 ? -1 : 1))), foot = d[0] <= d[1] ? 0 : 1, a = g[foot * 2 + o], b = g[(1 - foot) * 2 + o]; return [foot, d[foot] / one((b - a) * (dir < 0 ? -1 : 1))]; }
export class Soldier {
  constructor(file, who, { rim = null, fine = false } = {}) {
    this.who = who; this.root = new THREE.Group(); this.root.userData.person = true; const body = this.body = clone(file.scene); this.root.add(body); this.shade = { value: 1 }; this.rim = { value: new THREE.Color(rim || 0) }; this.meshes = [];
    body.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this.meshes.push(o); const m = o.material = o.material.clone(); this.dress(m); });
    const b = n => body.getObjectByName('mixamorig' + n); this.b = { hips: b('Hips'), s0: b('Spine'), s1: b('Spine1'), s2: b('Spine2'), head: b('Head'), la: b('LeftArm'), lf: b('LeftForeArm'), lh: b('LeftHand') }; this.clean = Object.entries(this.b).filter(([k]) => k !== 'head').map(([, x]) => [x, x.quaternion.clone()]); this.chest = Q(); this.known = false; this.air = 0; this.held = 0; this.back = this.wide = this.fast = this.go = false; this.hand = body.getObjectByName('WeaponR'); this.eyes = body.getObjectByName('Eyes');
    this.mixer = new THREE.AnimationMixer(body); this.clips = Object.fromEntries(file.animations.map(c => [c.name, c])); this.low = new Map(); this.up = new Map(); this.lowNow = this.upNow = ''; this.legs = 0; this.pitch = 0; this.kick = 0; this.hot = 0; this.once = null; this.guns = {}; this.gun = null; this.foot = 1; this.stride = 0; this.pace = 0; this.walks = ''; this.dir = 1; this.grip = 1; this.fine = fine; scene.add(this.root);
  }
  dress(m) { // darker indoors, and a thin coloured edge so that you can tell friend from enemy
    m.onBeforeCompile = s => { s.uniforms.uShade = this.shade; s.uniforms.uRim = this.rim; s.fragmentShader = 'uniform float uShade; uniform vec3 uRim;\n' + s.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#if defined( RE_IndirectDiffuse )\n irradiance *= uShade; iblIrradiance *= uShade;\n#endif\n#if defined( RE_IndirectSpecular )\n radiance *= uShade;\n#endif').replace('#include <opaque_fragment>', 'outgoingLight += uRim * pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 3.6 );\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'person';
  }
  async arm(kind, fine = this.fine) {
    if (!this.guns[kind]) { const f = await load(`assets/guns/${kind}${fine ? '' : '-far'}.glb`), g = clone(f.scene); g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; const m = o.material = o.material.clone(); this.dress(m); if (/^(Round|EmptyCase|HandShell|EmptyShell|TubeShell)$/.test(o.name)) o.visible = false; } }); g.visible = false; this.guns[kind] = g; this.hand.add(g); } return this.guns[kind];
  }
  /** parts and paint for one of the guns in the hands */
  async outfit(kind, kit) { const g = await this.arm(kind), made = new Map(); outfit(g, kind, kit, o => { o.castShadow = o.receiveShadow = true; if (!o.name.startsWith('part-')) return; const b = o.material; if (!made.has(b)) { const m = b.clone(); if (m.isMeshStandardMaterial) this.dress(m); made.set(b, m); } o.material = made.get(b); if (o.userData.keep) o.castShadow = false; }); }
  hold(kind) { this.kind = kind; for (const k in this.guns) this.guns[k].visible = k === kind; this.gun = this.guns[kind]; this.mark = this.gun?.getObjectByName('LeftHand'); this.muzzle = this.gun?.getObjectByName('Muzzle'); }
  act(map, half, name) { let a = map.get(name); if (!a) { a = this.mixer.clipAction(halves(this.clips[name])[half]); a.play(); a.weight = 0; a.enabled = true; map.set(name, a); } return a; }
  blend(map, half, name, dt, fade, loop = true, at = -1) {
    const a = this.act(map, half, name); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce); a.clampWhenFinished = true; a.paused = false; a.enabled = true; if (at >= 0) a.time = at;
    const w = a.weight = min(1, (a.weight || 0) + dt / max(.001, fade)); let rest = 0; for (const [n, o] of map) if (n !== name) rest += o.weight; if (rest > 0) for (const [n, o] of map) if (n !== name) { o.weight *= (1 - w) / rest; if (o.weight < .004) o.weight = 0; } return a;
  }
  /** a move of the upper body (reload, throw) or of everything (death, victory) */
  play(name, { whole = false, loop = false, speed = 1, fade = .15 } = {}) { this.once = { name, whole, loop, speed, fade, t: 0, len: this.clips[name].duration }; for (const [m, h] of [[this.up, 1], ...(whole ? [[this.low, 0]] : [])]) { const a = this.act(m, h, name); a.reset(); a.weight = a.weight || 0; a.timeScale = speed; a.play(); } }
  reset() { this.known = false; this.once = null; this.air = this.held = 0; this.dead = false; this.walks = ''; for (const m of [this.low, this.up]) for (const a of m.values()) a.weight = 0; this.fresh = true; }

  /** p: the person from the match */
  update(dt, p, now) {
    const pre = this.kind === 'pistol' ? 'Pistol' : 'Rifle', root = this.root; root.position.set(p.x, p.y - (p.step || 0), p.z); let O = this.once; const fade0 = this.fresh ? .001 : 0; this.fresh = false;
    if (O) { O.t += dt; if (!O.loop && !O.whole && O.t > O.len / O.speed - .12) O = this.once = null; }
    this.kick *= exp(-dt * 16); this.hot = max(0, this.hot - dt); let side = 0, spineTurn = 0; const over = p.alive !== false && p.vault, turned = over ? max(0, min(1, over.t / over.T * 5, (1 - over.t / over.T) * 5)) : 0; if (over && O && !O.whole) O = this.once = null;
    if (O?.whole) { this.blend(this.low, 0, O.name, dt, O.fade, O.loop); this.blend(this.up, 1, O.name, dt, O.fade, O.loop); this.pitch *= exp(-dt * 10); if (p.face != null) { const d = atan2(sin(p.face - p.yaw), cos(p.face - p.yaw)); p.yaw += d * (1 - exp(-dt * 9)); } }
    else {
      const sn = sin(p.yaw), cs = cos(p.yaw), f = -(p.vx * sn + p.vz * cs), s = p.vx * cs - p.vz * sn, v = hypot(f, s), aim = p.aim > .3 || this.hot > 0; let low, rate = 1, up, once = false; this.air = p.ground ? 0 : this.air + dt; this.held -= dt;
      // a soldier keeps his way of walking until the new one is clear, so that the legs do not flutter
      if (this.held <= 0) { const o = [this.go, this.fast, this.wide, this.back].join(); this.go = v > (this.go ? .35 : .6); this.fast = v > (this.fast ? 2.3 : 3); this.wide = abs(s) > abs(f) * (this.wide ? .8 : 1.5); this.back = f < v * (this.back ? .12 : -.42); if (o !== [this.go, this.fast, this.wide, this.back].join()) this.held = .22; }
      if (over) { low = up = over.tall ? 'RifleMantle' : over.climb ? 'RifleClimb' : 'RifleVault'; once = true; }
      else if (p.slide > 0) { low = up = 'RifleSlide'; once = true; }
      else if (this.air > .09) { low = up = pre + 'Jump'; once = true; if (aim) up = pre + 'Aim'; }
      else if (p.crouch) { if (!this.go) low = pre + 'Crouch'; else if (this.wide) { low = pre + 'CrouchRight'; rate = v / 1.16 * (s < 0 ? -1 : 1); } else { low = pre + 'CrouchWalk'; rate = f / 1.49; } up = low; }
      else {
        if (!this.go) { low = pre + 'Idle'; up = pre + (aim ? 'Aim' : 'Idle'); }
        else if (!this.fast) { low = pre + (this.wide ? (s < 0 ? 'WalkLeft' : 'WalkRight') : f > 0 ? 'Walk' : 'WalkBack'); rate = v / (low.endsWith('Back') ? 1.22 : 1.86); up = aim ? low : pre + 'Run'; if (!aim) up = pre + 'Idle'; }
        else { const back = this.back; low = pre + (p.sprint ? 'Sprint' : 'Run'); rate = v / 5.85 * (back ? -1 : 1); side = back ? atan2(s, -f) : atan2(-s, f); up = aim ? pre + 'Aim' : low; }
      }
      const fd = fade0 || (over || p.slide > 0 ? .1 : .16), a = this.blend(this.low, 0, low, dt, fd, !once, once && this.lowNow !== low ? 0 : -1); a.timeScale = once ? 1 : max(-1.7, min(1.7, rate));
      // all walking and running clips keep the same step, so that a change of pace never drops or doubles a foot
      const moving = !!gait(low) && v > .3, dir = a.timeScale < 0 ? -1 : 1, part = n => { const o = this.low.get(n); return one(o.time / o.getClip().duration); }; if (moving) {
        if (!this.walks) { let n = '', w = .15; for (const [k, o] of this.low) if (gait(k) && o.weight > w) { n = k; w = o.weight; } if (n) [this.foot, this.stride] = strideAt(n, part(n), dir); else this.stride = .55; } else if (this.dir !== dir) [this.foot, this.stride] = strideAt(this.walks, part(this.walks), dir);
        a.time = strideTime(low, this.foot, this.stride, dir) * a.getClip().duration; for (const [n, o] of this.low) if (n !== low && o.weight > 0 && gait(n)) { o.time = strideTime(n, this.foot, this.stride, dir) * o.getClip().duration; o.timeScale = 0; } }
      this.walks = moving ? low : ''; this.dir = dir; this.lowNow = low;
      if (O) this.blend(this.up, 1, O.name, dt, O.fade, false); else { const u = this.blend(this.up, 1, up, dt, fd, !once || up !== low, once && up === low && this.upNow !== up ? 0 : -1); if (up === low) { u.timeScale = a.timeScale; if (!once) u.time = a.time; } else u.timeScale = 1; if (over) { a.time = u.time = over.u * this.clips[low].duration; a.timeScale = u.timeScale = 0; } } this.upNow = O ? O.name : up;
      this.pitch += (p.pitch - this.pitch) * (1 - exp(-dt * 18));
    }
    this.legs += max(-dt * 11, min(dt * 11, (max(-1.35, min(1.35, side)) - this.legs) * (1 - exp(-dt * 8)))); root.rotation.y = p.yaw + PI + (over ? atan2(sin(over.yaw - p.yaw), cos(over.yaw - p.yaw)) * turned : 0); for (const [b, k] of this.clean) b.quaternion.copy(k); this.mixer.update(dt); for (const [b, k] of this.clean) k.copy(b.quaternion); this.feet(); root.updateMatrixWorld(true); const B = this.b;
    // after the clip: legs towards the way, chest towards the target
    // The clips for walking sideways turn the hips far round and the spine back again. Legs and upper body play different clips,
    // so the chest takes its direction from the clip of the upper body alone and the spine makes up the difference.
    if (O?.whole) this.known = false; else {
      if (abs(this.legs) > .02) turn(B.hips, Y, this.legs);
      const u = this.up.get(this.upNow); chestOf(this.clips[this.upNow], u.time, q4); if (this.known) this.chest.slerp(q4, 1 - exp(-dt * 13)); else { this.chest.copy(q4); this.known = true; }
      B.hips.updateMatrixWorld(true); B.hips.parent.getWorldQuaternion(q5).multiply(this.chest);
      for (const [b, part] of [[B.s0, 1 / 3], [B.s1, 1 / 2], [B.s2, 1]]) { B.s2.getWorldQuaternion(q2).invert(); q2.premultiply(q5); if (q2.w < 0) q2.set(-q2.x, -q2.y, -q2.z, -q2.w); if (part < 1) q2.slerp(q6, 1 - part); b.parent.getWorldQuaternion(q1); b.quaternion.premultiply(q3.copy(q1).invert().multiply(q2).multiply(q1)); b.updateMatrixWorld(true); }
      const k = (this.pitch + this.kick * .05) / 3 * (1 - turned); if (abs(k) > .003) { v1.set(cos(p.yaw), 0, -sin(p.yaw)); B.s0.updateMatrixWorld(true); for (const s of [B.s0, B.s1, B.s2]) { turn(s, v1, k); s.updateMatrixWorld(true); } }
    }
    if (this.gun) { this.gun.position.z = -this.kick * .03; const free = over || O && !/Fire/.test(O.name) ? 0 : 1; this.grip += (free - this.grip) * (1 - exp(-dt * 12)); if (this.kind !== 'ar' && this.kind !== 'pistol' && this.grip > .02 && this.near !== false) { this.root.updateMatrixWorld(true); this.left(this.grip); } }
    if (over && this.near !== false) { const u = over.u, e = (a, b) => { const t = max(0, min(1, (u - a) / (b - a))); return t * t * (3 - 2 * t); }, w = e(.12, .26) * (1 - e(.5, .66)); if (w > .02) { this.root.updateMatrixWorld(true); this.left(w, v1.set(over.hand[0] - over.nx * .05, over.hand[1] + .075, over.hand[2] - over.nz * .05)); } }
  }
  /** puts the left hand on the front of the gun */
  left(w, at = null) { if (this.mark || at) reach(this.b, at ? at.clone() : this.mark.localToWorld(V().set(.0407, -.0463, -.0676)), w); }
  /** which foot is down now; says so when a new one lands */
  feet() {
    this.pace = 0; if (!this.walks || this.once?.whole) { this.walks = ''; return; } const a = this.low.get(this.walks), D = a.getClip().duration, [foot, s] = strideAt(this.walks, one(a.time / D), this.dir); this.pace = abs(a.timeScale) * 2 / D; if (foot !== this.foot) { this.foot = foot; this.onStep?.(foot); } this.stride = s;
  }
  shot() { this.kick = min(1.6, this.kick + 1); this.hot = 1.6; }
  muzzleAt(out) { return this.muzzle ? this.muzzle.getWorldPosition(out) : out.copy(this.root.position).setY(this.root.position.y + 1.4); }
  /** the own body: you see only its shadow */
  ghost(on) { for (const m of this.meshes) { m.material.colorWrite = !on; m.material.depthWrite = !on; } for (const k in this.guns) this.guns[k].traverse(o => { if (o.isMesh) { o.material.colorWrite = !on; o.material.depthWrite = !on; } }); }
  dispose() { scene.remove(this.root); this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.body); this.root.traverse(o => { if (o.isMesh) o.material.dispose(); if (o.isSkinnedMesh) o.skeleton.dispose(); }); }
}
