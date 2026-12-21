/*
 * The thief: a Mixamo character (assets/models/thief.glb) driven by 50 Mixamo clips
 * (assets/models/thief-clips.bin), drawn in the game's cel-shaded style with an ink outline.
 * tools/convert-mixamo.cjs builds both files from the FBX downloads in mixamo/.
 *
 * Thief keeps the interface gameplay already used for the mannequin (root, setPose, setMode,
 * update, headWorld, carry, surprised) and adds a few moments of its own:
 *   ch.mood = { tense, alarm }   set every frame: picks calm / sneaky / crouched idles and walks
 *   ch.act(name)                 one-off moves: 'throw', 'jump', 'bonk', 'laugh', 'steal' ...
 *   ch.busted() / ch.celebrate() endings
 * Statues on plinths and the pose signs reuse the same model, frozen in a frame and baked
 * into static marble meshes (bakeStatue).
 */
import * as THREE from './three-shim.js';
import { GLTFLoader, SkeletonUtils, BufferGeometryUtils } from './three-shim.js';
import { INK, OUTFITS, POSES, toonGradient, buildHat } from './rig.js';

export const SCALE = 0.0088;           // the model is in centimetres and 2 m tall with the hat
const OUTLINE = 2.1;                   // ink outline, in model units (about 1.8 cm)
export const HAT = { y: 9, z: 1.5, scale: 98 };   // rig.js hats on the head bone (centimetres)
const OUTLINE_PARTS = new Set(['jacket', 'pants', 'shoes', 'hat', 'skin']);

/** Statue poses: a frame of a clip. `t` is seconds into the clip. */
export const STATUES = {
  thinker: { label: 'The Thinker', clip: 'Thinking', t: 2.2 },
  victory: { label: 'Victory', clip: 'Victory', t: 1.6 },
  flex: { label: 'The Flex', clip: 'Mutant Flexing Muscles', t: 2.0 },
  ballerina: { label: 'Ballerina', clip: 'Female Dance Pose', t: 0 },
  hero: { label: 'The Hero', clip: 'Hard Landing', t: 0.62 },
  salute: { label: 'The Salute', clip: 'Salute', t: 1.1 },
  praying: { label: 'The Prayer', clip: 'Praying', t: 1.5 },
  boss: { label: 'The Boss', clip: 'Male Standing Pose', t: 0 },
  disco: { label: 'Disco', clip: 'Silly Dancing', t: 3.73 },
  tango: { label: 'The Tango', clip: 'Salsa Dancing', t: 0.28 },
  pitcher: { label: 'The Pitcher', clip: 'Throw', t: 0.69 },
  chicken: { label: 'The Chicken', clip: 'Chicken Dance', t: 3.3 },
};
export const STATUE_POSES = Object.keys(STATUES);
/** Display name of a pose (statue poses here, the mannequin's own in rig.js). */
export function poseLabel(name) { return (STATUES[name] || POSES[name] || { label: name }).label; }

// ---- loading ----------------------------------------------------------------------------------
const BASE = new URL('../assets/models/', import.meta.url).href;
/** The loaded characters: { scene, clips, statueGeo, natural } by name ('thief', 'guard'). */
export const assets = {};
let asset = null, loading = null;

/** A character's model (GLB) and its packed clips. */
function fetchModel(name) {
  return Promise.all([
    new GLTFLoader().loadAsync(BASE + name + '.glb'),
    fetch(BASE + name + '-clips.bin').then(r => { if (!r.ok) throw new Error(name + '-clips.bin ' + r.status); return r.arrayBuffer(); }),
  ]);
}
function loadModel(name) {
  return fetchModel(name).then(([gltf, buf]) => { assets[name] = prepare(gltf, parseClips(buf)); return true; })
    .catch(e => { console.warn(`Hold Still: ${name} model not loaded, using the mannequin`, e); return false; });
}

/** Load both characters once. Resolves to true if the thief could be loaded. */
export function loadThief() {
  if (!loading) loading = Promise.all([loadModel('thief'), loadModel('guard')]).then(([ok]) => { asset = assets.thief || null; return ok; });
  return loading;
}
export const thiefReady = () => !!asset;
export const guardReady = () => !!assets.guard;

/** Read the packed clip file written by tools/convert-mixamo.mjs. */
export function parseClips(buf) {
  const n = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  let keys = 0, vals = 0;
  for (const c of head.clips) for (const [, q, k] of c.t) { keys += k; vals += k * (q ? 4 : 3); }
  const F = new Uint16Array(buf, 4 + n, keys), V = new Int16Array(buf, 4 + n + keys * 2, vals);
  let fi = 0, vi = 0;
  const clips = {};
  for (const c of head.clips) {
    const tracks = [];
    for (const [bone, q, k] of c.t) {
      const nc = q ? 4 : 3, times = new Float32Array(k), values = new Float32Array(k * nc);
      for (let i = 0; i < k; i++) times[i] = F[fi + i] / head.fps;
      for (let i = 0; i < k * nc; i++) values[i] = q ? V[vi + i] / 32767 : V[vi + i] / 10;
      fi += k; vi += k * nc;
      const name = THREE.PropertyBinding.sanitizeNodeName(head.bones[bone]);
      tracks.push(q ? new THREE.QuaternionKeyframeTrack(name + '.quaternion', times, values) : new THREE.VectorKeyframeTrack(name + '.position', times, values));
    }
    clips[c.n] = new THREE.AnimationClip(c.n, c.d, tracks);
  }
  return clips;
}

function prepare(gltf, clips) {
  const scene = gltf.scene;
  let skeleton = null;
  const maps = {};   // texture by part (not in userData: cloning copies that as JSON)
  scene.traverse(o => {
    if (!o.isSkinnedMesh) return;
    skeleton = skeleton || o.skeleton;
    o.userData.part = o.material.name;
    const map = maps[o.material.name] = o.material.map;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    // outline normals: averaged over vertices that share a position, so the ink has no cracks at UV seams
    const g = o.geometry, p = g.attributes.position, nr = g.attributes.normal;
    const sum = new Map(), key = i => `${Math.round(p.getX(i) * 20)},${Math.round(p.getY(i) * 20)},${Math.round(p.getZ(i) * 20)}`;
    for (let i = 0; i < p.count; i++) {
      const k = key(i); let s = sum.get(k); if (!s) sum.set(k, s = [0, 0, 0]);
      s[0] += nr.getX(i); s[1] += nr.getY(i); s[2] += nr.getZ(i);
    }
    const on = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const s = sum.get(key(i)), l = Math.hypot(s[0], s[1], s[2]) || 1;
      on[i * 3] = s[0] / l; on[i * 3 + 1] = s[1] / l; on[i * 3 + 2] = s[2] / l;
    }
    g.setAttribute('onormal', new THREE.BufferAttribute(on, 3));
  });
  // one skeleton for all the parts
  scene.traverse(o => { if (o.isSkinnedMesh) o.bind(skeleton, o.bindMatrix); });
  return { scene, clips, maps, statueGeo: {}, natural: {} };
}

// ---- materials ----------------------------------------------------------------------------------
let outlineMat = null;
/** Ink outline for skinned meshes: the skinned surface pushed out along the smoothed normals, back faces only. */
export function skinOutline() {
  if (outlineMat) return outlineMat;
  outlineMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  outlineMat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 onormal;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = onormal;')
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>\ntransformed += normalize( objectNormal ) * ${OUTLINE.toFixed(2)};`);
  };
  outlineMat.customProgramCacheKey = () => 'thief-outline';
  return outlineMat;
}

/**
 * Cel-shaded part material. `tint` recolours the saturated areas of the texture (the cloth),
 * keeping its shading, so outfits can change the vest, trousers and hat colours.
 */
export function partMat(map, tint, amount = 1, flat = false) {
  // a little of the texture as emissive keeps the characters readable in the dark museum
  const m = new THREE.MeshToonMaterial({ map, gradientMap: toonGradient(), emissiveMap: map, emissive: 0x3a3a3a });
  if (tint) {
    m.userData.tint = { value: new THREE.Color(tint) };
    m.onBeforeCompile = sh => {
      sh.uniforms.uTint = m.userData.tint;
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uTint;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          {
            vec3 c = diffuseColor.rgb;
            float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
            float s = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
            float k = ${flat ? '1.0' : 'smoothstep(0.03, 0.12, s)'} * ${amount.toFixed(2)};
            diffuseColor.rgb = mix(c, uTint * clamp(0.35 + l * 3.2, 0.0, 1.35), k);
          }`);
    };
    m.customProgramCacheKey = () => 'thief-tint' + (flat ? 'f' : '') + amount;
  }
  return m;
}

/** How each disguise dresses the Mixamo thief: recolours and a hat from rig.js in place of the fedora. */
const DRESS = {
  classic: {},
  gent: { jacket: '#3a3550', pants: '#2a2638', hat: 'tophat' },
  pirate: { jacket: '#c8343f', pants: '#3b2a1e', hat: 'pirate' },
  chef: { jacket: '#f4f1ea', pants: '#3d3d4a', hat: 'chef' },
  roadwork: { jacket: '#ff8a1f', pants: '#3a4a7a', hat: 'cone' },
  party: { jacket: '#ff6fae', pants: '#5a3a8a', hat: 'party' },
  viking: { jacket: '#8a5a34', pants: '#4a3628', hat: 'viking' },
  royal: { jacket: '#7a3fd0', pants: '#3d2a6a', hat: 'crown' },
  banana: { jacket: '#ffd93c', pants: '#ffd93c', shoes: '#ffd93c', skin: '#ffd93c', hat: 'banana', flat: true },
  guard: { jacket: '#4f7590', pants: '#283a48', shoes: '#1e2126', hat: 'cap' },   // a knocked-out guard's uniform
};

// ---- the character ------------------------------------------------------------------------------
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();
const UPPER = /(Spine|Neck|Head|Shoulder|Arm|Hand)/; // the bones the carry layer holds still
// moving along a pipe: the Braced Hang Shimmy goes to his left with the hands in front of him, so the model
// turns a quarter left and shifts to keep the hands on the pipe (model units are centimetres)
const SHIMMY = { yaw: -Math.PI / 2, x: 30 / 0.88, y: -16 / 0.88 };

/** One-off moves: [clip, play options, seconds it lasts, keeps going while the thief moves] */
const MOVES = {
  throw: ['Throw', { speed: 1.7, from: 0.62 }, 0.55, true],
  swing: ['Standing Melee Attack Downward', { speed: 1.6, from: 0.3 }, 0.85, true],   // the frying pan
  pick: ['Picking Up', { speed: 1.25, from: 0.2 }, 9, true],     // taking the uniform
  rummage: ['Rummaging', { speed: 1.3, from: 0.2 }, 9, true],    // in a jewellery case
  jump: ['Jump', { speed: 1.6, from: 0.15 }, 0.45, true],
  vault: ['Jump Over', { speed: 2.2, from: 0.45 }, 0.8, true],   // a dive roll over a velvet rope
  grab: ['Jump To Hang', { speed: 1.4, from: 1.0 }, 0.7, true],  // up onto a pipe
  dropdown: ['Braced Hang Drop', { speed: 1.3, from: 0.75 }, 0.7, true],
  roll: ['Sprinting Forward Roll', { speed: 1.15 }, 1.0, true],  // ducking down at a run
  bonk: ['Stumbling', { speed: 1.35, from: 0.5 }, 2.1, true],
  laugh: ['Laughing', { speed: 1.1, from: 0.3 }, 2.6],
  steal: ['Opening Door Inwards', { speed: 1.5, from: 0.9 }, 9, true],
  surprised: ['Surprised', { speed: 1.5, from: 0.25 }, 1.2],
  yawn: ['Yawn', { speed: 1.1, from: 0.8 }, 5.5],
  look: ['Nervously Look Around', {}, 4.5],
  crouch: ['Stand To Crouch', { speed: 1.6, from: 0.1 }, 0.8],
  stand: ['Crouch To Stand', { speed: 1.9, from: 1.1 }, 1.1],
  cheer: ['Fist Pump', { speed: 1.2, from: 0.6 }, 2.2],
};
/** What the thief gets up to on the title screen, on his pedestal. */
const SHOWCASE = ['Waving', 'Breathing Idle', 'Silly Dancing', 'Thinking', 'Yawn', 'Salsa Dancing', 'Laughing', 'Chicken Dance',
  'Kneeling Pointing', 'Picking Up', 'Hip Hop Dancing', 'Rummaging', 'Lifting', 'Cheering', 'Holding Walk', 'Quick Formal Bow'];

export class Thief {
  constructor(outfit = OUTFITS[0]) {
    this.kind = 'thief';
    this.root = new THREE.Group();
    this.model = SkeletonUtils.clone(asset.scene);
    this.model.scale.setScalar(SCALE);
    this.root.add(this.model);
    this.dress(outfit);
    this.bone = {};
    for (const n of ['Hips', 'Head', 'LeftHand', 'RightHand']) this.bone[n] = this.model.getObjectByName('mixamorig' + n);
    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = {};
    this.cur = null; this.curName = '';
    this.arms = this.mixer.clipAction(armsUpClip());
    this.mode = 'idle'; this.speed = 0; this.poseName = null;
    this.mood = { tense: 0, alarm: false };
    this.carry = false; this.carrying = false; this.injured = 0;
    this.aiming = false; this.aimDir = 0; this.blocked = false; this.sitting = false;
    this.crouch = false; this.crawl = false; this.hanging = false; this.held = null;
    this.shimmy = 0;          // 0..1: turned for the shimmy along a pipe
    this.one = null;          // one-off move in progress: { name, left, keep }
    this.ending = null;       // 'busted' | 'won' once the level is over
    this.idleT = 0; this.crouched = false; this.bored = 7 + Math.random() * 5; this.idleAlt = false;
    this.menuT = 0; this.menuI = 0;
    this.snap = 14;           // (mannequin compatibility)
    this.play('Breathing Idle', { fade: 0 });
    this.mixer.update(0);
  }

  dress(outfit) {
    const d = DRESS[outfit && outfit.id] || {};
    this.model.traverse(o => {
      if (!o.isSkinnedMesh || o.userData.outline) return;
      const part = o.userData.part;
      const tint = part === 'hat' ? null : d[part];
      o.material = partMat(asset.maps[part], tint, part === 'skin' ? 0.85 : 1, !!d.flat && !!tint);
      o.castShadow = true;
      o.frustumCulled = false;
      if (part === 'hat' && d.hat) o.visible = false;
      if (OUTLINE_PARTS.has(part)) {
        const ol = new THREE.SkinnedMesh(o.geometry, skinOutline());
        ol.bind(o.skeleton, o.bindMatrix);
        ol.frustumCulled = false; ol.userData.outline = true; ol.visible = o.visible;
        ol.raycast = () => {};
        o.parent.add(ol);
      }
    });
    if (d.hat) {
      // rig.js hats are sized for the mannequin's head; the head bone is in centimetres
      const hat = buildHat(d.hat, (outfit && outfit.hatColor) || '#222');
      hat.position.set(0, HAT.y, HAT.z);
      hat.scale.setScalar(HAT.scale);
      this.model.getObjectByName('mixamorigHead').add(hat);
    }
  }

  // ---- clips ----
  clip(name) { return asset.clips[name] || legsClip(name); }
  action(name) {
    if (!this.actions[name]) {
      const c = this.clip(name);
      if (!c) throw new Error('no clip ' + name);
      this.actions[name] = this.mixer.clipAction(c);
    }
    return this.actions[name];
  }
  /**
   * Cross-fade to a clip. hold: freeze on frame `from` (statues); once: play through and stay on the
   * last frame. While carrying the painting the arms come from the arms-up layer, so only the rest of
   * the body plays the clip.
   */
  play(name, { fade = 0.25, once = false, speed = 1, from = 0, hold = false, restart = false } = {}) {
    if (this.carrying && !name.endsWith('#legs')) name += '#legs';
    const a = this.action(name);
    if (this.cur === a && !restart) {
      if (hold) { if (Math.abs(a.time - from) > 1e-3) a.time = from; a.timeScale = 0; }
      else a.timeScale = speed;
      return a;
    }
    const prev = this.cur;
    if (prev === a) { a.time = from; a.timeScale = hold ? 0 : speed; return a; }
    a.reset();
    a.setLoop(once || hold ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    a.clampWhenFinished = once || hold;
    a.time = from;
    a.timeScale = hold ? 0 : speed;
    a.setEffectiveWeight(1);
    a.play();
    if (prev && fade > 0) a.crossFadeFrom(prev, fade, false);
    else if (prev) prev.stop();
    this.cur = a; this.curName = name;
    return a;
  }

  // ---- what gameplay calls ----
  /** Statue poses freeze a frame of a clip. */
  setPose(name, instant = false) {
    const s = STATUES[name];
    if (!s) { if (name === 'handsup') this.busted(); else if (name === 'carry') this.act('steal'); else if (name === 'point') this.act('throw'); return; }
    this.poseName = name;
    this.mode = 'pose';
    this.one = null; this.sitting = false;
    this.play(s.clip, { hold: true, from: s.t, fade: instant ? 0 : 0.16 });
    if (instant) this.mixer.update(0);
  }
  /** 'idle' | 'walk' | 'run' (speed in m/s) | 'menu' (the title screen show) */
  setMode(mode, speed = 0) {
    if (mode === 'pose') return;
    if (this.mode === 'pose') this.poseName = null;
    if (mode === 'menu' && this.mode !== 'menu') this.menuT = 0;
    this.mode = mode; this.speed = speed;
  }
  surprised() {}
  /** A one-off move (see MOVES). Moving on cancels the ones that do not keep going. */
  act(name) {
    const m = MOVES[name];
    if (!m || this.ending) return;
    const [clip, opts, left, keep] = m;
    this.sitting = false;
    this.play(clip, { once: true, restart: true, fade: 0.14, ...opts });
    this.one = { name, left, keep: !!keep };
  }
  busy() { return !!this.one; }
  /** Stop a one-off move early (letting go of the steal button). */
  cancel(name) { if (this.one && this.one.name === name) this.one = null; }
  /** Caught: a jolt of fear, then one of the sad / sulky / angry loops. */
  busted() {
    this.endWith('busted');
    this.play('Terrified', { once: true, from: 0.5, speed: 1.4, fade: 0.12 });
    this.endNext = [1.5, pick(['Defeated', 'Crying', 'Sad Idle', 'Angry', 'Shaking Head No'])];
  }
  /** Got away: a victory dance of some sort. */
  celebrate() {
    this.endWith('won');
    this.play(pick(['Victory', 'Cheering', 'Silly Dancing', 'Chicken Dance', 'Hip Hop Dancing', 'Salsa Dancing', 'Fist Pump', 'Quick Formal Bow']), { fade: 0.3 });
  }
  endWith(kind) {
    this.ending = kind; this.one = null; this.mode = 'end'; this.sitting = false;
    this.carry = false; this.setCarrying(false);
  }
  /** Back on your feet (the second chance after being caught): limping for a while. */
  reset() {
    this.ending = null; this.endNext = null; this.one = null; this.mode = 'idle'; this.poseName = null; this.crouched = false;
    this.injured = 9;
    this.play('Breathing Idle', { fade: 0.3 });
  }

  setCarrying(on) {
    if (on === this.carrying) return;
    this.carrying = on;
    if (on) { this.arms.reset(); this.arms.setEffectiveWeight(1); this.arms.play(); this.arms.fadeIn(0.35); }
    else this.arms.fadeOut(0.3);
    this.one = null;
  }

  /** The walk or run for the moment, and how fast it travels at normal speed (m/s). */
  gait() {
    const run = this.mode === 'run';
    // (natural speeds measured from the planted foot of each clip)
    if (this.blocked && !run) return ['Pushing', 0];
    if (this.injured > 0 && !run) return ['Injured Walk', 0.92];
    if (this.aiming) {
      // aiming a stone: face the target and step whichever way the stick says
      const a = this.aimDir;
      if (Math.abs(a) < 0.8) return ['Walking', 1.24];
      if (Math.abs(a) > 2.3) return ['Walking Backwards', 0.91];
      return a > 0 ? ['Left Strafe Walking', 1.35] : ['Right Strafe Walking', 1.35];
    }
    if (run) return this.mood.alarm ? ['Fast Run', 3.1] : ['Running', 3.1];
    if (this.crawl) return ['Crawling', 0.39];        // on his belly through a vent
    if (this.crouch && this.aiming) {
      const a = this.aimDir;
      if (Math.abs(a) > 0.8 && Math.abs(a) < 2.3) return a > 0 ? ['Crouched Sneaking Left', 0.55] : ['Crouched Sneaking Right', 0.55];
    }
    if (this.crouch) return ['Crouched Walking', 0.97];
    if (this.carrying) return ['Walking', 1.24];   // upright, the painting held high
    if (this.speed < 1.9) return ['Walking', 1.24]; // easing along
    return this.mood.tense > 0.35 ? ['Sneak Walk', 1.88] : ['Walking', 1.24];   // tiptoeing when it matters
  }

  update(dt) {
    this.injured = Math.max(0, this.injured - dt);
    if (!this.ending) this.setCarrying(this.carry);
    if (this.ending) {
      if (this.endNext && (this.endNext[0] -= dt) <= 0) { this.play(this.endNext[1], { fade: 0.4 }); this.endNext = null; }
    } else if (this.mode === 'menu') {
      if ((this.menuT -= dt) <= 0) {
        const name = SHOWCASE[this.menuI++ % SHOWCASE.length];
        this.play(name, { fade: 0.45 });
        this.menuT = Math.max(4.5, Math.min(this.clip(name).duration * (this.clip(name).duration < 3 ? 2 : 1), 8));
      }
    } else if (this.mode !== 'pose') this.think(dt);
    this.mixer.update(dt);
    // turned sideways for the shimmy along a pipe
    const sh = this.curName === 'Braced Hang Shimmy' ? 1 : 0;
    this.shimmy += (sh - this.shimmy) * Math.min(1, dt * 10);
    this.model.rotation.y = SHIMMY.yaw * this.shimmy;
    this.model.position.set(SHIMMY.x * SCALE * this.shimmy, SHIMMY.y * SCALE * this.shimmy, 0);
  }

  /** Pick the clip for the moment: one-off move, walk / run, or one of the idles. */
  think(dt) {
    const moving = this.mode === 'walk' || this.mode === 'run';
    if (this.one && this.sitting && !this.one.keep) this.one = null; // taking a seat ends a fidget
    if (this.one) {
      this.one.left -= dt;
      if (this.one.left <= 0 || (moving && !this.one.keep)) this.one = null;
      else return;
    }
    if (this.hanging) {
      // hanging from a pipe; moving along it hand over hand, sideways
      this.sitting = false;
      if (moving) this.play('Braced Hang Shimmy', { speed: Math.min(2.6, Math.max(0.8, this.speed / 0.7)), fade: 0.2 });
      else this.play('Hanging Idle', { fade: 0.3 });
      return;
    }
    if (moving) {
      this.idleT = 0; this.sitting = false;
      const [name, natural] = this.gait();
      this.play(name, { speed: natural ? Math.max(0.6, Math.min(2.3, this.speed / natural)) : 1, fade: 0.22 });
      return;
    }
    this.idleT += dt;
    const t = this.mood.tense;
    if (this.sitting) { this.play('Sitting Idle', { fade: 0.5 }); return; }
    if (this.aiming) { this.play('Throw', { hold: true, from: 0.62, fade: 0.2 }); return; }
    if (this.crouch) { this.play('Crouching Idle', { fade: 0.3 }); return; }
    if (!this.carrying && t < 0.15 && this.idleT > this.bored) {
      // bored: a yawn or a nervous look around now and then
      this.bored = this.idleT + 10 + Math.random() * 8;
      this.idleAlt = !this.idleAlt;
      this.act(Math.random() < 0.55 ? 'yawn' : 'look');
      return;
    }
    if (t > 0.3 && !this.carrying) this.play('Nervously Look Around', { fade: 0.35 });
    else this.play(this.idleAlt ? 'Idle' : 'Breathing Idle', { fade: 0.35 });
  }

  /** Put something in the right hand (the frying pan), or empty it with null. Sizes are in metres. */
  hold(obj) {
    if (this.held && this.held.parent) this.held.parent.remove(this.held);
    this.held = obj;
    if (!obj) return;
    const hand = this.bone.RightHand;
    hand.add(obj);
    this.model.updateMatrixWorld(true);
    const s = 1 / hand.getWorldScale(tmpV).x;
    obj.scale.setScalar(s);
    obj.position.set(0, 0.09 * s, 0.02 * s);
  }
  /** World position just above the head. */
  headWorld(out) {
    this.bone.Head.updateWorldMatrix(true, false);
    return out.setFromMatrixPosition(this.bone.Head.matrixWorld).add(tmpV.set(0, 0.5, 0));
  }
  /** Midpoint between the hands (the painting is held there). */
  handsWorld(out) {
    this.bone.LeftHand.updateWorldMatrix(true, false);
    this.bone.RightHand.updateWorldMatrix(true, false);
    out.setFromMatrixPosition(this.bone.LeftHand.matrixWorld);
    return out.add(tmpV2.setFromMatrixPosition(this.bone.RightHand.matrixWorld)).multiplyScalar(0.5);
  }
}

function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

/** The clip without the upper body (it holds the painting up while the legs walk, run or idle). */
function legsClip(name) {
  if (!name.endsWith('#legs')) return null;
  const key = name;
  if (asset.clips[key]) return asset.clips[key];
  const src = asset.clips[name.slice(0, -5)];
  const c = new THREE.AnimationClip(key, src.duration, src.tracks.filter(t => !UPPER.test(t.name.split('.')[0])));
  asset.clips[key] = c;
  return c;
}
/** Chest up and both arms raised, from the Victory clip, as a one-frame clip of the upper-body bones. */
function armsUpClip() {
  if (asset.clips['#armsUp']) return asset.clips['#armsUp'];
  const src = asset.clips.Victory, t = 1.6;
  const tracks = src.tracks.filter(tr => UPPER.test(tr.name.split('.')[0])).map(tr => {
    const v = tr.createInterpolant().evaluate(t);
    return new tr.constructor(tr.name, [0], Array.from(v));
  });
  return (asset.clips['#armsUp'] = new THREE.AnimationClip('#armsUp', 1, tracks));
}

// ---- statues ----------------------------------------------------------------------------------
let poser = null;
/**
 * A pose baked into one static mesh (cached per pose): the skinned vertices moved to where the
 * frame puts them. Returned in metres with the feet at y = 0, facing +Z.
 */
export function statueGeometry(name) {
  if (asset.statueGeo[name]) return asset.statueGeo[name];
  const s = STATUES[name] || STATUES.thinker;
  if (!poser) { poser = SkeletonUtils.clone(asset.scene); poser.mixer = new THREE.AnimationMixer(poser); }
  poser.mixer.stopAllAction();
  const a = poser.mixer.clipAction(asset.clips[s.clip]);
  a.reset(); a.play(); a.time = s.t; a.timeScale = 0;
  poser.mixer.update(0);
  poser.updateMatrixWorld(true);
  const geos = [];
  poser.traverse(o => {
    if (!o.isSkinnedMesh || o.userData.part === 'eyes' || o.userData.part === 'cigar') return;
    o.skeleton.update();
    const src = o.geometry, n = src.attributes.position.count;
    const pos = new Float32Array(n * 3), on = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      o.getVertexPosition(i, tmpV);
      tmpV.applyMatrix4(o.matrixWorld);
      pos[i * 3] = tmpV.x * SCALE; pos[i * 3 + 1] = tmpV.y * SCALE; pos[i * 3 + 2] = tmpV.z * SCALE;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(src.index.clone());
    geos.push(g);
  });
  poser.mixer.stopAllAction();
  let geo = BufferGeometryUtils.mergeGeometries(geos);
  geo = BufferGeometryUtils.mergeVertices(geo, 1e-4);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.translate(0, -geo.boundingBox.min.y, 0);
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  asset.statueGeo[name] = geo;
  return geo;
}
