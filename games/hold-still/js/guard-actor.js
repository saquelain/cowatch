/*
 * The night guards: a Mixamo Swat officer (assets/models/guard.glb) with 24 Mixamo clips
 * (assets/models/guard-clips.bin), cel-shaded like the thief. tools/convert-mixamo.cjs makes both files
 * from mixamo/guard/.
 *
 * GuardBody has the interface game.js already uses for the mannequin guard (root, setMode, surprised,
 * lookYaw, update, headWorld, torchTip, setPose) and reads two more things the Guard sets every frame:
 *   body.state     the guard's state ('patrol', 'check', 'ko', 'waking', 'hunt', ...): picks idles and reactions
 *   body.alarm     the alarm is on (runs flat out)
 * body.stripped switches the look: in uniform, or in a vest and pink boxer shorts once the thief took it.
 */
import * as THREE from './three-shim.js';
import { SkeletonUtils } from './three-shim.js';
import { assets, partMat, skinOutline } from './actor.js';
import { toon } from './rig.js';

export const G_SCALE = 0.0099;               // the model is in centimetres, 1.78 m tall
const DEG = Math.PI / 180;

/** How fast each walk or run travels at normal speed (m/s), measured from the planted foot. */
const NATURAL = { 'Pistol Walk': 2.06, 'Walking': 1.31, 'Pistol Run': 2.87, 'Running': 3.02, 'Fast Run': 3.73 };
/** Things a guard does when he stands around for a while. */
const FIDGETS = ['Looking Around', 'Texting While Standing', 'Drinking', 'Yawn', 'Idle', 'Looking Around'];
// (the long Mixamo clips cut to the moment: seconds into the clip, and the speed to play them at)
const GET_UP = { from: 2.4, to: 6.4, speed: 1.5 };   // lying on his back -> on his feet
const FALL = { from: 1.45, speed: 1.4, down: 2.6 };  // standing -> flat on his back

// ---- materials (shared by every guard) ----------------------------------------------------------
let mats = null;
/**
 * Stripped of his uniform: the clothes are recoloured by which bone moves them, so the sleeves become
 * bare arms, the shirt and vest a white undershirt, the trousers pink boxer shorts above bare shins.
 * The helmet and the boots stay on.
 */
const STRIP = [
  [/Hand|ForeArm|Arm$/, '#e2a98a', 0.95],
  [/Spine|Shoulder|Neck/, '#f4f1ea', 1],
  [/Hips|UpLeg/, '#ff7fa8', 1],
  [/Leg$/, '#e2a98a', 0.95],
];
function stripTints(mesh) {
  const g = mesh.geometry;
  if (g.attributes.strip) return;
  const names = mesh.skeleton.bones.map(b => b.name.replace(/^mixamorig/, ''));
  const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = si.count;
  const out = new Float32Array(n * 4), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    let best = 0, w = -1;
    for (let k = 0; k < 4; k++) { const x = sw.getComponent(i, k); if (x > w) { w = x; best = si.getComponent(i, k); } }
    const rule = mesh.userData.part === 'uniform' ? STRIP.find(([re]) => re.test(names[best])) : null;
    if (!rule) continue;
    c.set(rule[1]);
    out[i * 4] = c.r; out[i * 4 + 1] = c.g; out[i * 4 + 2] = c.b; out[i * 4 + 3] = rule[2];
  }
  g.setAttribute('strip', new THREE.BufferAttribute(out, 4));
}
function strippedMat(map) {
  const m = partMat(map);
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 strip;\nvarying vec4 vStrip;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStrip = strip;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vStrip;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec3 c = diffuseColor.rgb;
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
          diffuseColor.rgb = mix(c, vStrip.rgb * clamp(0.72 + l * 0.9, 0.0, 1.2), vStrip.a);
        }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1.0 - vStrip.a * 0.5;');
  };
  m.customProgramCacheKey = () => 'guard-stripped';
  return m;
}
function materials() {
  if (mats) return mats;
  mats = { dressed: {}, stripped: {} };
  assets.guard.scene.traverse(o => {
    if (!o.isSkinnedMesh) return;
    const part = o.userData.part;
    stripTints(o);
    const map = assets.guard.maps[part];
    mats.dressed[part] = partMat(map);
    mats.stripped[part] = part === 'uniform' ? strippedMat(map) : mats.dressed[part];
  });
  return mats;
}

// the flashlight, in metres, along +Y
let torchParts = null;
function buildTorch() {
  if (!torchParts) torchParts = {
    body: new THREE.CylinderGeometry(0.035, 0.028, 0.2, 10),
    head: new THREE.CylinderGeometry(0.048, 0.036, 0.06, 12),
    lens: new THREE.CircleGeometry(0.044, 12),
    dark: toon(0x2a2a33),
    glass: new THREE.MeshBasicMaterial({ color: 0xfff6c8 }),
  };
  const P = torchParts, g = new THREE.Group();
  const body = new THREE.Mesh(P.body, P.dark); g.add(body);
  const head = new THREE.Mesh(P.head, P.dark); head.position.y = 0.12; g.add(head);
  const lens = new THREE.Mesh(P.lens, P.glass); lens.rotation.x = -Math.PI / 2; lens.position.y = 0.151; g.add(lens);
  const tip = new THREE.Object3D(); tip.position.y = 0.17; g.add(tip);
  g.userData.tip = tip;
  return g;
}

const tmpV = new THREE.Vector3();
function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

export class GuardBody {
  constructor(stripped = false) {
    const A = assets.guard;
    this.kind = 'guard';
    this.animated = true;       // falls over and gets up by itself (no tipping the root over)
    this.root = new THREE.Group();
    this.model = SkeletonUtils.clone(A.scene);
    this.model.scale.setScalar(G_SCALE);
    this.root.add(this.model);
    this.bone = {};
    for (const n of ['Hips', 'Head', 'Neck', 'RightHand']) this.bone[n] = this.model.getObjectByName('mixamorig' + n);
    const M = materials();
    this.meshes = [];
    this.model.traverse(o => {
      if (!o.isSkinnedMesh || o.userData.outline) return;
      o.castShadow = true; o.frustumCulled = false;
      this.meshes.push(o);
    });
    for (const o of this.meshes) {
      const ol = new THREE.SkinnedMesh(o.geometry, skinOutline());
      ol.bind(o.skeleton, o.bindMatrix);
      ol.frustumCulled = false; ol.userData.outline = true; ol.raycast = () => {};
      o.parent.add(ol);
    }
    this.M = M;
    this.setStripped(stripped);
    // the flashlight in his right hand, pointing where the gun would
    const torch = buildTorch();
    this.bone.RightHand.add(torch);
    this.model.updateMatrixWorld(true);
    const s = 1 / this.bone.RightHand.getWorldScale(tmpV).x;
    torch.scale.setScalar(s);
    torch.position.set(0.02 * s, 0.07 * s, 0.03 * s);
    torch.rotation.set(Math.PI / 2, 0, 0);
    this.torch = torch;
    this.torchTip = torch.userData.tip;

    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = {};
    this.cur = null; this.curName = '';
    this.mode = 'idle'; this.speed = 0; this.lookYaw = 0;
    this.state = 'patrol'; this.alarm = false;
    this.stateT = 0; this.lastState = '';
    this.one = null;
    this.idleT = 0; this.bored = 6 + Math.random() * 10;
    this.ending = null; this.endNext = null;
    this.play('Pistol Idle', { fade: 0, from: Math.random() * 2 });
    this.mixer.update(0);
  }

  setStripped(on) {
    this.stripped = on;
    for (const o of this.meshes) o.material = (on ? this.M.stripped : this.M.dressed)[o.userData.part];
  }

  clip(name) { return assets.guard.clips[name]; }
  action(name) {
    if (!this.actions[name]) {
      const c = this.clip(name);
      if (!c) throw new Error('no guard clip ' + name);
      this.actions[name] = this.mixer.clipAction(c);
    }
    return this.actions[name];
  }
  play(name, { fade = 0.25, once = false, speed = 1, from = 0, restart = false } = {}) {
    const a = this.action(name);
    if (this.cur === a && !restart) { a.timeScale = speed; return a; }
    const prev = this.cur;
    a.reset();
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    a.clampWhenFinished = once;
    a.time = from; a.timeScale = speed;
    a.setEffectiveWeight(1);
    a.play();
    if (prev && prev !== a && fade > 0) a.crossFadeFrom(prev, fade, false);
    else if (prev && prev !== a) prev.stop();
    this.cur = a; this.curName = name;
    return a;
  }
  /** A one-off move that plays through, then the guard goes back to what his state calls for. */
  act(name, left, opts = {}) {
    this.play(name, { once: true, restart: true, fade: 0.2, ...opts });
    this.one = { name, left };
  }

  // ---- the mannequin interface ----
  setMode(mode, speed = 0) { this.mode = mode; this.speed = speed; }
  surprised() {}
  /** 'point': he caught the thief (points, then laughs or claps); other names are ignored. */
  setPose(name) {
    if (name !== 'point') return;
    this.ending = 'caught';
    this.play('Pointing Forward', { once: true, fade: 0.15, from: 0.3 });
    this.endNext = [1.6, pick(['Laughing', 'Clapping', 'Yelling'])];
  }
  /** How long getting up takes (the Guard waits this long in 'waking'). */
  wakeTime(stripped) { return (GET_UP.to - GET_UP.from) / GET_UP.speed + (stripped ? 1.6 : 1.1); }

  update(dt) {
    if (this.state !== this.lastState) { this.enter(this.state, this.lastState); this.lastState = this.state; this.stateT = 0; }
    this.stateT += dt;
    if (this.ending && this.state !== 'alert') { this.ending = null; this.endNext = null; }
    if (this.ending) {
      if (this.endNext && (this.endNext[0] -= dt) <= 0) { this.play(this.endNext[1], { fade: 0.4 }); this.endNext = null; }
    } else this.think(dt);
    this.mixer.update(dt);
    // look left and right while searching
    if (this.lookYaw) this.bone.Neck.rotateY(this.lookYaw * DEG * 0.8);
  }

  /** Reactions when the guard's state changes. */
  enter(state, from) {
    this.one = null;
    if (state === 'ko') this.play('Knocked Out', { once: true, fade: 0.1, from: FALL.from, speed: FALL.speed });
    else if (state === 'waking') this.play('Getting Up', { once: true, fade: 0.5, from: GET_UP.from, speed: GET_UP.speed });
    else if (state === 'hunt' && from === 'waking') this.act('Angry', 2.4, { speed: 1.2 });
    else if (state === 'patrol' && from === 'ko') this.play('Pistol Idle', { fade: 0.3 });
  }

  think(dt) {
    const st = this.state, moving = this.mode === 'walk' || this.mode === 'run';
    if (st === 'ko') {
      // flat out: breathing slowly once he has hit the floor
      if (this.stateT > (FALL.down - FALL.from) / FALL.speed + 0.4) this.play('Sleeping Idle', { fade: 1.2 });
      return;
    }
    if (st === 'waking') {
      const up = (GET_UP.to - GET_UP.from) / GET_UP.speed;
      if (this.stateT > up - 0.25) this.play(this.stripped ? 'Bashful' : 'Dizzy Idle', { fade: 0.35 });
      return;
    }
    if (this.one) {
      this.one.left -= dt;
      if (this.one.left > 0 && !moving) return;
      this.one = null;
    }
    if (moving) {
      this.idleT = 0;
      let name;
      if (this.mode === 'run') name = this.stripped || this.alarm ? 'Fast Run' : 'Pistol Run';
      else name = this.stripped ? 'Walking' : this.speed > 2.9 ? 'Running' : 'Pistol Walk';
      const nat = NATURAL[name];
      this.play(name, { speed: Math.max(0.6, Math.min(2.2, this.speed / nat)), fade: 0.25 });
      return;
    }
    this.idleT += dt;
    switch (st) {
      case 'search': this.play('Looking Around', { fade: 0.35, speed: 1.3 }); return;
      case 'puzzled': this.play('Thinking', { fade: 0.4 }); return;
      case 'hunt': this.play(this.idleT < 2.5 ? 'Angry' : 'Looking Around', { fade: 0.35, speed: 1.2 }); return;
      case 'look': this.play('Pistol Idle', { fade: 0.25 }); return;
      case 'alert': this.play('Pointing Forward', { fade: 0.2 }); return;
    }
    // standing about on his round: now and then something to pass the time
    if ((st === 'patrol' || st === 'pause') && this.idleT > this.bored && !this.stripped) {
      this.bored = this.idleT + 9 + Math.random() * 9;
      const f = pick(FIDGETS);
      this.act(f, Math.min(this.clip(f).duration, 6.5));
      return;
    }
    this.play(this.stripped ? 'Idle' : 'Pistol Idle', { fade: 0.35 });
  }

  /** A friend shaking a knocked-out guard awake kneels by him for a moment. */
  kneel() { this.act('Kneeling Idle', 1.6, { from: 0.5 }); }

  headWorld(out) {
    this.bone.Head.updateWorldMatrix(true, false);
    return out.setFromMatrixPosition(this.bone.Head.matrixWorld).add(tmpV.set(0, 0.5, 0));
  }
}
