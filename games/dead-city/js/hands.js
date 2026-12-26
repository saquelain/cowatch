/* What you see of yourself: arms and gun. Drawn in a second pass, so they never go through a wall. */
import { THREE, load, hands as scene, handCam, camera, light } from './stage.js';
import { clone } from '../../shared/3d/vendor/utils/SkeletonUtils.js';
import { NADES } from './data.js';
import { look as lens, outfit } from './parts.js';
import { cue, part } from './sound.js';
import { reach, strideTime } from './soldiers.js';
const { abs, cos, exp, hypot, max, min, PI, sin } = Math, v = new THREE.Vector3();
/* sounds inside the reloads and shots: seconds from the start of the gun's own clip */
const CUES = {
  ar: { Reload: [[.08, 'magazine-out'], [.95, 'magazine-in']], ReloadEmpty: [[.08, 'magazine-out'], [.95, 'magazine-in'], [1.18, 'handle-pull'], [1.42, 'bolt-release']], FireLast: [[.03, 'bolt-locks-open']] },
  smg: { Reload: [[.08, 'magazine-out'], [.96, 'magazine-in']], ReloadEmpty: [[.08, 'magazine-out'], [.96, 'magazine-in'], [1.18, 'handle-pull'], [1.42, 'bolt-release']], FireLast: [[.03, 'bolt-locks-open']] },
  pistol: { Reload: [[.08, 'magazine-out'], [.96, 'magazine-in']], ReloadEmpty: [[.08, 'magazine-out'], [.96, 'magazine-in'], [1.18, 'slide-pull'], [1.42, 'slide-release']], FireLast: [[.03, 'slide-locks-open']] },
  sniper: { Reload: [[.08, 'magazine-out'], [.96, 'magazine-in']], ReloadEmpty: [[.08, 'magazine-out'], [.96, 'magazine-in'], [1.21, 'bolt-forward'], [1.44, 'bolt-down']], Fire: [[.33, 'bolt-up'], [.46, 'bolt-back'], [.74, 'bolt-forward'], [.98, 'bolt-down']], FireLast: [[.33, 'bolt-up'], [.46, 'bolt-back']] },
  shotgun: { Fire: [[.18, 'pump-back'], [.42, 'pump-forward']], FireLast: [[.18, 'pump-back']], LoadShell: [[.44, 'shell-in']], LoadShellOpen: [[.44, 'shell-in']], PumpClose: [[.04, 'pump-forward']] },
};
CUES.scout = CUES.sniper; const ARMS = { scout: 'sniper' }; // works like the heavy rifle, only faster
const soft = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, FLAT = new THREE.Quaternion(.7179, .0855, -.0918, .6848), UP = new THREE.Vector3(0, 1, 0), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
const LOOPS = ['Idle', 'Aim', 'Walk', 'AimWalk', 'Run', 'Sprint', 'IdleEmpty', 'AimEmpty'];

export class Hands {
  constructor() { this.rig = new THREE.Group(); scene.add(this.rig); this.sets = {}; this.one = null; this.ow = 0; this.sway = [0, 0]; this.bob = 0; this.kick = 0; this.timers = []; this.shade = { value: 1 }; this.lit = 1; this.drop = 0; this.roll = 0; }
  /** arms of one soldier with the given guns */
  async dress(who, guns, kits = {}) {
    const [file, gad, moves, ...anims] = await Promise.all([load(`assets/arms/${who}.glb`), load('assets/arms/anim-gadget.glb'), load('assets/soldiers/moves.glb'), ...guns.map(k => load(`assets/arms/anim-${ARMS[k] || k}.glb`))]), files = await Promise.all(guns.map(k => load(`assets/guns/${k}.glb`))), cans = await Promise.all(Object.keys(NADES).map(k => load(`assets/guns/${k}.glb`)));
    if (this.arms) { this.rig.remove(this.arms); this.mixer.stopAllAction(); for (const k in this.sets) this.sets[k].gm.stopAllAction(); }
    this.arms = clone(file.scene); this.arms.rotation.y = PI; this.rig.add(this.arms); this.mixer = new THREE.AnimationMixer(this.arms); this.slot = this.arms.getObjectByName('WeaponR'); this.sets = {}; this.one = null; this.gun = null;
    guns.forEach((k, i) => {
      const model = clone(files[i].scene), gm = new THREE.AnimationMixer(model), S = this.sets[k] = { k, model, gm, clips: {}, acts: {}, gun: Object.fromEntries(files[i].animations.map(c => [c.name, c])), muzzle: model.getObjectByName('Muzzle') }; for (const c of anims[i].animations) S.clips[c.name] = c; model.visible = false; this.slot.add(model);
    });
    this.throw = gad.animations.find(c => c.name === 'Throw'); const bone = n => this.arms.getObjectByName('mixamorig' + n); this.arm = { la: bone('LeftArm'), lf: bone('LeftForeArm'), lh: bone('LeftHand') }; this.planted = [];
    for (const t of moves.animations[0].tracks) if (/LeftHand\w+\.quaternion/.test(t.name)) { const v = t.createInterpolant().evaluate(moves.animations[0].duration * .4), b = this.arms.getObjectByName(t.name.split('.')[0]); if (b) this.planted.push([b, new THREE.Quaternion(v[0], v[1], v[2], v[3]).normalize(), b.quaternion.clone()]); }
    this.still = [...Object.values(this.arm), ...this.planted.map(p => p[0])].map(b => [b, b.quaternion.clone()]); this.cans = {}; Object.keys(NADES).forEach((k, i) => { const c = this.cans[k] = clone(cans[i].scene); c.visible = false; this.slot.add(c); }); this.can = this.cans.flash;
    this.rig.traverse(o => { if (o.isMesh) { o.frustumCulled = false; if (!o.userData.own) this.own(o); } }); const made = new Map();
    for (const k of guns) this.sets[k].info = outfit(this.sets[k].model, k, kits[k], o => { if (!o.name.startsWith('part-') || o.userData.keep) return; const b = o.material; if (made.has(b)) o.material = made.get(b); else { this.own(o); made.set(b, o.material); } });
  }
  /** a material of its own that gets darker indoors */
  own(o) { o.material = o.material.clone(); o.userData.own = 1; o.material.onBeforeCompile = s => { s.uniforms.uShade = this.shade; s.fragmentShader = 'uniform float uShade;\n' + s.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#if defined( RE_IndirectDiffuse )\n irradiance *= uShade; iblIrradiance *= uShade;\n#endif\n#if defined( RE_IndirectSpecular )\n radiance *= uShade;\n#endif'); }; o.material.customProgramCacheKey = () => 'hands'; }
  act(S, name) { const c = S.clips[name]; if (!c) return null; let a = S.acts[name]; if (!a) { a = S.acts[name] = this.mixer.clipAction(c); a.play(); a.weight = 0; } return a; }
  take(k, quick) { this.stop(); if (this.gun) { this.gun.model.visible = false; for (const n in this.gun.acts) this.gun.acts[n].weight = 0; } this.gun = this.sets[k]; if (!this.gun) return; this.gun.model.visible = true; this.can.visible = false; this.drop = 0; if (!quick) this.play('Draw', { speed: 1.35 }); }
  stop() { if (this.one) for (const a of this.one.acts) if (a) a.weight = 0; this.one = null; this.ow = 0; this.timers.length = 0; }
  /** one move of arms and gun. Moves with an Aim twin play both, mixed by how far you aim. */
  play(name, { speed = 1, fade = .07, keep = false } = {}) {
    const S = this.gun; if (!S?.clips[name]) return; const c = S.clips[name], twin = S.clips['Aim' + name] ? 'Aim' + name : null; if (this.one) for (const a of this.one.acts) if (a) a.weight = 0;
    const acts = [name, twin].map(n => { if (!n) return null; const a = this.act(S, n); a.reset(); a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; a.timeScale = speed; a.play(); a.weight = 0; return a; });
    this.one = { name, acts, t: 0, len: c.duration / speed, fade, keep }; const u = c.userData || {}, g = u.gunClip && S.gun[u.gunClip]; this.timers.length = 0;
    if (g) { const d = (u.gunDelay || 0) / speed; this.later(d, () => { S.gm.stopAllAction(); const a = S.gm.clipAction(g); a.reset(); a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; a.timeScale = speed; a.play(); if (!d) S.gm.update(0); }); for (const [t, s] of CUES[S.k]?.[u.gunClip] || []) this.later(d + t / speed, () => part(S.k, s, .55)); }
  }
  later(t, f) { if (t <= 0) f(); else this.timers.push([t, f]); }
  /** shells left open: the pump stays back until it is loaded */
  shot(last, g) { this.play(last ? 'FireLast' : 'Fire', { fade: .012, speed: g.cycle || 1 }); this.kick = min(1.5, this.kick + (g.pellets || g.scope ? 1.4 : .75)); if (!g.quiet) this.flashT = .04; }
  toss(kind = 'flash') { this.stop(); this.can.visible = false; this.can = this.cans[kind]; this.pin = this.can.getObjectByName('Pin'); const S = this.gun; if (S) for (const n in S.acts) S.acts[n].weight = 0; S.model.visible = false; this.can.visible = true; if (this.pin) this.pin.visible = true; const a = this.mixer.clipAction(this.throw); a.reset(); a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; a.play(); a.weight = 1; this.one = { name: 'Throw', acts: [a], t: 0, len: .8, fade: .001, throw: true }; this.later(.26, () => { if (this.pin) this.pin.visible = false; cue('pin', .5); }); this.later(.52, () => { this.can.visible = false; cue('whoosh', .4); }); }

  update(dt, p, look, legs) {
    const S = this.gun; if (!S) return; const v0 = hypot(p.vx, p.vz), a = p.aim, O = this.one, empty = S.k === 'shotgun' && p.guns[p.cur].mag === 0 && p.act !== 'shells';
    for (let i = this.timers.length - 1; i >= 0; i--) if ((this.timers[i][0] -= dt) <= 0) { const f = this.timers[i][1]; this.timers.splice(i, 1); f(); }
    if (O) { O.t += dt; const out = O.keep ? 1 : max(0, min(1, (O.len - O.t) / .14)); this.ow = O.throw ? 1 : min(1, O.t / O.fade) * out; if (O.t >= O.len && !O.keep) { if (O.throw) O.acts[0].weight = 0; this.stop(); } } else this.ow = 0;
    // the standing, walking, running mix
    const T = {}, w = 1 - this.ow, mv = p.ground ? min(1, v0 / 1.6) : 0, run = p.ground ? max(0, min(1, (v0 - 2.6) / 1.8)) : 0; this.sp = (this.sp || 0) + ((p.sprint && v0 > 3 ? 1 : 0) - (this.sp || 0)) * (1 - exp(-dt * 11));
    const free = (1 - a) * (1 - this.sp); T.Sprint = this.sp * (1 - a); T.Run = free * run * .55; T.Walk = free * (mv - run * .55 > 0 ? min(mv, 1) - run * .55 : 0); T[empty ? 'IdleEmpty' : 'Idle'] = max(0, free - T.Run - T.Walk); T.AimWalk = a * mv * .75; T[empty ? 'AimEmpty' : 'Aim'] = a - T.AimWalk;
    for (const n of LOOPS) { if (!S.clips[n]) continue; const g = T[n] || 0; if (!g && !S.acts[n]) continue; const x = this.act(S, n); x.weight = g * w; if (/Walk|Run|Sprint/.test(n) && legs?.walks) { x.timeScale = 0; x.time = strideTime(n.replace('Aim', ''), legs.foot, legs.stride) * x.getClip().duration; } else if (n === 'Walk' || n === 'AimWalk') x.timeScale = min(1.6, max(.6, v0 / 2.6)); else x.timeScale = 1; }
    if (this.one) { const [x, y] = this.one.acts; if (y) { x.weight = this.ow * (1 - a); y.weight = this.ow * a; } else if (x) x.weight = this.ow; }
    for (const [b, k] of this.still) b.quaternion.copy(k); this.mixer.update(dt); for (const [b, k] of this.still) k.copy(b.quaternion); S.gm.update(dt);
    const J = p.vault, u = J ? J.u : 0, away = J ? soft(0, .22, u) * (1 - soft(J.tall ? .76 : .62, 1, u)) : 0;
    // weight of the gun: it lags behind the view, tips when you step sideways, jumps with a shot
    const k = 1 - exp(-dt * 11), hip = 1 - a * .82; this.sway[0] += (max(-.06, min(.06, -look[0] * .5)) - this.sway[0]) * k; this.sway[1] += (max(-.05, min(.05, look[1] * .5)) - this.sway[1]) * k;
    const side = (p.vx * cos(p.yaw) - p.vz * sin(p.yaw)) / 5; this.roll += (side * .035 - this.roll) * (1 - exp(-dt * 8)); this.kick *= exp(-dt * 13); this.fall = (this.fall || 0) + ((p.ground ? 0 : max(-.05, min(.05, p.vy * .008))) - (this.fall || 0)) * (1 - exp(-dt * 9)); this.duck = (this.duck || 0) + ((p.crouch && a < .5 ? 1 : 0) - (this.duck || 0)) * (1 - exp(-dt * 9)); this.land = (this.land || 0) * exp(-dt * 9);
    const R = this.rig; R.quaternion.copy(camera.quaternion); v.set(this.sway[0] * hip * .55 + this.duck * -.012, -this.fall * hip - this.land * .05 + this.sway[1] * hip * .4 - this.duck * .008, this.kick * (.021 - a * .009) + .0); v.x += away * .05; v.y -= away * .085 + (S.info?.rise || 0) * a; lens(S.info, a); v.applyQuaternion(camera.quaternion); R.position.copy(v);
    R.rotateY(this.sway[0] * hip * 1.1); R.rotateX(this.sway[1] * hip + this.kick * (.02 - a * .015)); R.rotateZ(-this.roll * hip - this.duck * .07 * (1 - a) - away * .42); if (away) R.rotateX(away * .12);
    this.flashT = max(0, (this.flashT || 0) - dt); light.handSun.intensity = light.data.sun.intensity * .95 * this.lit + (this.flashT > 0 ? 2.5 : 0); this.plant(p);
  }
  /** over a ledge: the left hand lies on it while the body goes past */
  plant(p) {
    const J = p.vault; if (!J || !this.arm.lh) return; const u = J.u, w = soft(.02, .2, u) * (1 - (J.tall ? soft(.64, .82, u) : J.climb ? soft(.46, .68, u) : soft(.54, .78, u))); if (w < .02) return; const f = Math.tan(handCam.fov * PI / 360) / Math.tan(camera.fov * PI / 360);
    v.set(J.hand[0] - J.nx * .05, J.hand[1] + .07, J.hand[2] - J.nz * .05).sub(camera.position).applyQuaternion(qa.copy(camera.quaternion).invert()); v.x *= f; v.y *= f; v.z = min(v.z, .06); v.applyQuaternion(camera.quaternion); this.rig.updateMatrixWorld(true);
    reach(this.arm, v.clone(), w); const lh = this.arm.lh; qb.setFromAxisAngle(UP, J.yaw + PI).multiply(FLAT); lh.getWorldQuaternion(qa).slerp(qb, w); lh.parent.getWorldQuaternion(qb); lh.quaternion.copy(qb.invert().multiply(qa)); for (const [b, q] of this.planted) b.quaternion.slerp(q, w);
  }
  /** where the muzzle is in the world, seen through the main camera */
  muzzle(out) { const m = this.gun?.muzzle; if (!m) return out.copy(camera.position); this.rig.updateMatrixWorld(true); m.getWorldPosition(out).applyQuaternion(v0q.copy(camera.quaternion).invert()); const k = Math.tan(camera.fov * PI / 360) / Math.tan(handCam.fov * PI / 360); out.x *= k; out.y *= k; return out.applyQuaternion(camera.quaternion).add(camera.position); }
}
const v0q = new THREE.Quaternion();
