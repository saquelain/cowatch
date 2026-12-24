/*
 * Characters for shooting games: a tactical operator in two outfits (team 1 blue-grey, team 2 tan), and three with a shape of their own:
 * 'ghost' (long coat and hood), 'spectre' (sensor visor and antenna) and 'wraith' (slim, with a long scarf). Metres, face +z, feet at y = 0, about 1.86 m tall.
 * All share one skeleton and the same 33 moves; coat and scarf have extra bones of their own.
 * The body, its clothes and its moves come from files (a .glb and its pictures), so making one takes a moment:
 *
 *   const op = await loadOperator({ base: 'assets/operator/', team: 1 });
 *   scene.add(op.object); op.hold(createCarbine());       // any gun of guns.js
 *   op.move(0, 1.9);  op.crouch = true;  op.jump();  op.trigger = true;  op.reload();
 *   op.update(dt);                                        // every frame
 *
 * move(x, z) is the speed over the ground in metres per second as the operator feels it: +z is forward, +x is to the operator's left.
 */
import { THREE } from './three.js';
import { ghost } from './studio.js';
import { cost, free } from './shapes.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, near = (v, to, step) => v + clamp(to - v, -step, step), UP = V3(0, 1, 0);

/** What the hands need to know about each gun, from the middle of its grip in metres (x to the left, y up, z forward): fore = where the left hand holds it, well = where the magazine goes in. */
const HOLD = {
  'Kestrel 5': { grip: [-0.78, -0.62], fore: [0, 0.03, 0.3], well: [0, -0.018, 0.1445], pull: [0, 0, 0] },
  'Merlin 9': { grip: [-0.86, -0.6], fore: [0, 0, 0.248], well: [0, -0.026, 0.115], pull: [0.012, -0.036, 0.105] },
  'Heron 8': { grip: [-1.45, -0.75], fore: [0, 0.025, 0.352], well: [0, -0.007, 0.1565], bolt: true },
  'Magpie 12': { grip: [-1.42, -0.62], fore: [0, 0.02, 0.372], well: [0, 0.062, 0.13], pump: 0.092, tube: true },
  'Wren 9': { grip: [-0.55, -0.72], fore: [0, 0, 0], well: [0, 0, 0], pistol: true },
};
const PARTS = {
  Uniform: ['Combat uniform', 'Shirt and trousers with the folds of real cloth. The pattern hides the outline.', [0, 0, 0], 'Hips', [0.1, 0.02, 0.1]],
  Head: ['Head', 'It turns by itself, and it stays level while the body runs.', [0, 0, 0], 'Head', [0, 0.02, 0.12]],
  Gloves: ['Gloves', 'All fingers can move. The right one rests on the trigger, the left one finds the front of every gun.', [0, 0, 0], 'LeftHand', [0, 0.06, 0.02]],
  Boots: ['Boots', 'They touch the ground exactly as fast as the ground goes by, so nothing slides.', [0, 0, -0.42], 'LeftFoot', [0, 0.03, 0.05]],
  Belt: ['Belt and pouches', 'Magazines for the pistol, a smoke grenade, a first-aid kit and a bag for empty magazines.', [0, -0.06, 0.5], 'Hips', [0.12, 0.03, 0.14]],
  Holster: ['Holster', 'It sits low on the leg, where the hand falls by itself.', [-0.42, -0.04, 0], 'RightUpLeg', [-0.09, -0.2, 0.02]],
  Sidearm: ['Pistol', 'It is gone from the holster while the operator holds it.', [-0.6, 0.1, 0.02], 'RightUpLeg', [-0.11, -0.1, 0.02]],
  KneePads: ['Knee pads', 'Hard shells on soft foam. They bend with the legs.', [0, -0.02, 0.4], 'LeftLeg', [0, 0.02, 0.09]],
  Vest: ['Plate carrier', 'Three rifle magazines in front, a radio on the side and hard plates inside.', [0, 0.02, 0.62], 'Spine2', [0.06, 0, 0.2]],
  Backpack: ['Backpack', 'Close to the body, so it does not swing on a run.', [0, 0.06, -0.62], 'Spine2', [0, 0.05, -0.26]],
  Helmet: ['Helmet', 'Cut high over the ears to leave room for the headset. Rails on both sides hold lamps and cameras.', [0, 0.36, 0], 'Head', [0.05, 0.16, 0.06]],
  NightVision: ['Night vision', 'Two tubes that fold down in front of the eyes in the dark.', [0, 0.42, 0.4], 'Head', [0.03, 0.16, 0.16]],
  Cap: ['Cap', 'With a curved brim and a patch in front.', [0, 0.34, 0], 'Head', [0.04, 0.13, 0.08]],
  Glasses: ['Glasses', 'They stop dust and splinters.', [0, 0, 0], 'Head', [0.03, 0.04, 0.12]],
  Headset: ['Headset', 'Makes voices louder and shots quieter, with a microphone in front of the mouth.', [0, 0.14, -0.4], 'Head', [0.12, 0.02, 0]],
  Scarf: ['Scarf', 'Against sun and sand. It covers the neck and the chin.', [0, 0, 0], 'Neck', [0, 0.02, 0.1]],
  Watch: ['Watch', 'A plain watch on a cloth strap.', [0.24, 0, 0], 'LeftForeArm', [0, 0.22, 0]],
};
const TEAM = { 1: { file: 'operator-blue', Vest: null }, 2: { file: 'operator-tan', Vest: ['Chest rig', 'Light and open: pouches in front, wide straps over the shoulders, a radio on the side.'], Belt: ['Belt and pouches', 'A leather belt with pouches and a knife.'], Uniform: ['Combat uniform', 'Olive and tan, with the sleeves rolled up for the heat.'], Backpack: ['Backpack', 'A small rucksack with a bedroll and a water bottle.'] },
  // the same table as PARTS, for the parts that are different: name, text, how far it moves in the Apart view, bone, place of its pin
  ghost: { file: 'ghost',
    Coat: ['Long coat', 'It ends below the knee and is split in front and behind. Eight bones of its own let it swing, lift over the heels and spread in a crouch.', [0, 0, 0], 'Hips', [0.16, -0.3, 0.12]],
    Hood: ['Hood', 'It stands off the head, so the face stays in the dark. A short cape covers the shoulders.', [0, 0.46, 0], 'Head', [0.06, 0.16, 0]],
    Mask: ['Mask', 'A knitted mask over the whole head, and a cloth over nose and mouth.', [0, 0, 0], 'Head', [0, -0.03, 0.12]],
    Goggles: ['Goggles', 'Dark glass from side to side.', [0, 0.02, 0.36], 'Head', [0.03, 0.05, 0.12]],
    Straps: ['Cloth straps', 'A sash round the waist, a thin strap across the chest and strips round the forearms.', [0, 0, 0.6], 'Hips', [0.1, 0.1, 0.15]],
    Trousers: ['Trousers', 'Complete under the coat.', [-0.72, 0, 0], 'RightUpLeg', [0, -0.2, 0.08]] },
  spectre: { file: 'spectre', glow: 2.5,
    Uniform: ['Uniform', 'Plain cool grey with darker blocks. The patches glow a little.', [0, 0, 0], 'Hips', [0.1, 0.02, 0.1]],
    Antenna: ['Antenna', 'About half a metre long, on a spring. You see it before you see anything else.', [0, 0.5, -0.12], 'Head', [0.1, 0.22, -0.06]],
    Visor: ['Sensor visor', 'One flat band across both eyes. The thin line of light inside shows that it is on.', [0, 0.08, 0.46], 'Head', [0.03, 0.06, 0.15]],
    Helmet: ['Helmet', 'Closed over the ears, with a small camera on the brow.', [0, 0.36, 0], 'Head', [0.05, 0.16, 0.06]],
    Mask: ['Mask', 'A hard shell over nose, mouth and chin.', [0, -0.06, 0.4], 'Head', [0, -0.03, 0.13]],
    Hood: ['Neck hood', 'Tight cloth under helmet and mask.', [0, 0, 0], 'Neck', [0, 0.03, 0.08]],
    ShoulderPods: ['Shoulder sensors', 'Two boxes that look and listen to both sides.', [0, 0.26, 0], 'Spine2', [0.18, 0.12, 0.04]],
    ChestRig: ['Chest rig', 'Slim plates, closed pouches, a receiver with a screen in front and a flat signal unit on the back.', [0, 0.02, 0.62], 'Spine2', [0.06, 0, 0.18]],
    Belt: ['Belt', 'Slim, with small cases and a tracker for the hand.', [0, -0.06, 0.5], 'Hips', [0.12, 0.03, 0.14]] },
  wraith: { file: 'wraith',
    Uniform: ['Shirt and trousers', 'Dusty grey and sand, cut close to a slim body.', [0, 0, 0], 'Hips', [0.1, 0.02, 0.08]],
    Cap: ['Cap', 'Soft knitted cloth with a turned-up edge.', [0, 0.34, 0], 'Head', [0.04, 0.15, 0.06]],
    Goggles: ['Goggles', 'Slim and dark, against wind and sand.', [0, 0, 0], 'Head', [0.03, 0.05, 0.13]],
    Scarf: ['Scarf', 'Wound round the neck and over the nose.', [0, 0, 0], 'Neck', [0, 0.03, 0.1]],
    ScarfEnds: ['Scarf ends', 'Two long ends with three bones each. They hang still at rest and trail behind on a run.', [0, 0.04, -0.5], 'Spine2', [0.02, -0.12, -0.16]],
    Sling: ['Sling', 'One strap across the chest with three flat pouches. Nothing more.', [0, 0.02, 0.55], 'Spine2', [0, 0.02, 0.16]],
    Wraps: ['Wrist wraps', 'Cloth strips that hold the sleeves close.', [0.3, 0, 0], 'LeftForeArm', [0, 0.16, 0.02]],
    Belt: ['Belt', 'Narrow, with one flat pouch and a knife.', [0, -0.06, 0.45], 'Hips', [0.1, 0.03, 0.12]],
    Shoes: ['Soft shoes', 'Flat soles for quiet steps, and cloth wound up to the shins.', [0, 0, -0.42], 'LeftFoot', [0, 0.03, 0.05]] } };

/** Reads one of our .glb files: shapes, skeleton and moves (the pictures lie beside it). */
async function read(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); const b = await r.arrayBuffer(), dv = new DataView(b), n = dv.getUint32(12, true), g = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, n))), at = 28 + n;
  const T = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }; g.get = i => { const a = g.accessors[i], v = g.bufferViews[a.bufferView]; return new T[a.componentType](b, at + v.byteOffset + (a.byteOffset || 0), a.count * N[a.type]); }; g.size = i => N[g.accessors[i].type]; g.norm = i => !!g.accessors[i].normalized; return g;
}
const files = {}, once = (k, f) => files[k] = files[k] || f().catch(e => { delete files[k]; throw e; });
const picture = (url, srgb) => new THREE.TextureLoader().loadAsync(url).then(t => { t.flipY = false; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });

export async function loadOperator({ base = 'assets/operator/', team = 1, detail = 'high' } = {}) {
  const T = TEAM[team], url = base + T.file; if (!T) throw new Error('No such character: ' + team); const [g, ...pics] = await Promise.all([once(url, () => read(url + '.glb')), ...['body', 'gear'].flatMap(k => ['color', 'normal', 'orm'].map(p => once(`${url}-${k}-${p}`, () => picture(`${url}-${k}-${p}.jpg`, p === 'color')))), ...(T.glow ? [once(url + '-glow', () => picture(url + '-gear-emissive.jpg', true))] : [])]);
  const object = new THREE.Group(), events = {}, emit = (n, ...a) => (events[n] || []).forEach(f => f(...a));

  // ---- skeleton: 52 bones with the names of Mixamo ----
  const joints = g.skins[0].joints, bones = [], idx = {}; { const walk = (i, up) => { const n = g.nodes[i]; if (!/^mixamorig:/.test(n.name)) return; const k = bones.length, name = n.name.slice(10); idx[name] = k; bones.push({ name, up, node: i, at: V3(...n.translation), rest: Q().set(...n.rotation), l: Q(), w: Q(), p: V3() }); (n.children || []).forEach(c => walk(c, k)); }; walk(g.nodes[0].children[0], -1); }
  const real = joints.map(i => bones.find(b => b.node === i)), three = real.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; }), ib = g.get(g.skins[0].inverseBindMatrices), skeleton = new THREE.Skeleton(three, real.map((_, i) => new THREE.Matrix4().fromArray(ib, i * 16))), sockN = g.nodes.find(n => n.name === 'WeaponR'), sock = { p: V3(...sockN.translation), q: Q().set(...sockN.rotation) };

  // ---- moves ----
  const clips = {}; for (const a of g.animations) { const c = clips[a.name] = { name: a.name, n: 0, loop: a.extras.loop, speed: a.extras.speed, rot: [], hip: null, phase: 0 }; for (const ch of a.channels) { const s = a.samplers[ch.sampler], out = g.get(s.output); c.n = g.accessors[s.input].count; if (ch.target.path === 'translation') c.hip = out; else c.rot[bones.findIndex(b => b.node === ch.target.node)] = out; } c.time = (c.n - 1) / 30; }
  const qa = Q(), qb = Q(), qc = Q(), va = V3(), vb = V3(), vc = V3(), vd = V3(), m4 = new THREE.Matrix4(), one = V3(1, 1, 1);
  const pose = () => ({ q: bones.map(Q), hip: V3() }), sample = (c, t, o, w, all) => { // adds a clip to a pose with weight w; `all` is the weight that is already there
    const f = c.loop ? ((t / c.time % 1) + 1) % 1 * (c.n - 1) : clamp(t * 30, 0, c.n - 1), i = Math.min(c.n - 2, Math.floor(f)), k = f - i, u = w / (all + w); vb.fromArray(c.hip, i * 3).lerp(vc.fromArray(c.hip, i * 3 + 3), k); if (all) o.hip.lerp(vb, u); else o.hip.copy(vb);
    for (let b = 0; b < bones.length; b++) { const r = c.rot[b]; qa.fromArray(r, i * 4).slerp(qb.fromArray(r, i * 4 + 4), k); if (all) o.q[b].slerp(qa, u); else o.q[b].copy(qa); } return all + w; };
  /** Turns the bones of a pose into places in the room. */
  const solve = (o, from = 0) => { for (let i = from; i < bones.length; i++) { const b = bones[i]; if (b.up < 0) { b.w.copy(o.q[i]); b.p.copy(o.hip); } else { const u = bones[b.up]; b.w.copy(u.w).multiply(o.q[i]); b.p.copy(b.at).applyQuaternion(u.w).add(u.p); } } };
  const B = n => bones[idx[n]], inUpper = bones.map(b => { for (let x = b; x; x = bones[x.up]) if (x.name === 'Spine') return true; return false; }), SPINE = { Spine: 0.42, Spine1: 0.78, Spine2: 1 };
  // where in its cycle each walk starts, from the height of the feet: so that all of them can be mixed in step
  const work = pose(), over = pose(); for (const c of Object.values(clips)) if (c.loop && c.speed) { let re = 0, im = 0; for (let i = 0; i < c.n - 1; i++) { sample(c, i / 30, work, 1, 0); solve(work); const h = B('LeftFoot').p.y - B('RightFoot').p.y, a = i / (c.n - 1) * Math.PI * 2; re += h * Math.cos(a); im += h * Math.sin(a); } c.phase = Math.atan2(im, re) / (Math.PI * 2); }
  const gunOf = (p, q) => { const h = B('RightHand'); p.copy(sock.p).applyQuaternion(h.w).add(h.p); return q.copy(h.w).multiply(sock.q); }, gp = V3(), gq = Q();
  // the left hand on the gun, as the rifle and the pistol clips have it
  const grip = {}; for (const s of ['Rifle', 'Pistol']) { sample(clips[s + 'Aim'], 0, work, 1, 0); solve(work); gunOf(gp, gq); const h = B('LeftHand'); qa.copy(gq).invert(); grip[s] = { p: h.p.clone().sub(gp).applyQuaternion(qa), q: qa.clone().multiply(h.w) }; }
  const FORE = V3(...HOLD['Kestrel 5'].fore), WELL = V3(...HOLD['Kestrel 5'].well);

  // ---- shapes ----
  const mats = [0, 1].map(i => { const [map, normalMap, orm] = pics.slice(i * 3, i * 3 + 3), m = new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap: orm, metalnessMap: orm, aoMap: orm, roughness: 1, metalness: 1, aoMapIntensity: 0.9 }); if (i && T.glow) { m.emissiveMap = pics[6]; m.emissive.set('#ffffff'); m.emissiveIntensity = T.glow; } const u = m.userData.ghost = { value: 0 }; m.onBeforeCompile = s => { s.uniforms.uGhost = u; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uGhost;\nvoid main() {').replace('#include <opaque_fragment>', 'if (uGhost > 0.) { float gf = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 2.); diffuseColor.a *= mix(1., .015 + .34 * gf, uGhost); }\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'ghost-op'; return m; });
  const parts = [], groups = {}; for (const n of g.nodes) if (n.mesh !== undefined) {
    const grp = new THREE.Group(); for (const p of g.meshes[n.mesh].primitives) {
      const geo = new THREE.BufferGeometry(), A = { POSITION: 'position', NORMAL: 'normal', TANGENT: 'tangent', TEXCOORD_0: 'uv', JOINTS_0: 'skinIndex', WEIGHTS_0: 'skinWeight' }; for (const k in A) geo.setAttribute(A[k], new THREE.BufferAttribute(g.get(p.attributes[k]), g.size(p.attributes[k]), g.norm(p.attributes[k]))); geo.setIndex(new THREE.BufferAttribute(g.get(p.indices), 1)); geo.boundingSphere = new THREE.Sphere(V3(0, 1, 0), 3);
      const m = new THREE.SkinnedMesh(geo, mats[p.material]); m.bindMode = 'detached'; m.bind(skeleton, new THREE.Matrix4()); m.boundingSphere = new THREE.Sphere(V3(0, 1, 0), 3); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; grp.add(m); }
    grp.name = n.name; object.add(grp); groups[n.name] = grp; const [name, info, shift, bone, off] = [0, 1, 2, 3, 4].map(k => T[n.name]?.[k] ?? PARTS[n.name][k]); parts.push({ id: n.name, name, info, object: grp, shift: V3(...shift), pin: V3(), bone: B(bone), off: V3(...off) });
  }
  // the bones, seen through the clothes
  const long = bones.map((b, i) => { const own = /^(Coat|Scarf)/, c = bones.filter(x => x.up === i && (own.test(b.name) || !own.test(x.name))), n = { Spine2: 'Neck', Hips: 'Spine', LeftHand: 'LeftHandMiddle1', RightHand: 'RightHandMiddle1' }[b.name], k = n ? B(n) : c[0]; return k ? k.at.clone() : V3(0, b.name === 'Head' ? 0.19 : 0.022, 0); }), stick = new THREE.OctahedronGeometry(1, 0).translate(0, 1, 0).scale(1, 0.5, 1); { const p = stick.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.4 && p.getY(i) < 0.6) p.setY(i, 0.16); stick.computeVertexNormals(); }
  const boneMat = new THREE.MeshStandardMaterial({ color: '#d9dcdd', roughness: 0.42, metalness: 0.1, transparent: true }), ballMat = new THREE.MeshStandardMaterial({ color: '#d8202a', roughness: 0.35, transparent: true }), sticks = new THREE.InstancedMesh(stick, boneMat, bones.length), balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), ballMat, bones.length), rig = new THREE.Group(); rig.add(sticks, balls); rig.visible = false; for (const o of [sticks, balls]) { o.frustumCulled = false; o.raycast = () => {}; } object.add(rig);

  // ---- the gun ----
  const hand = new THREE.Group(), turn = new THREE.Group(); hand.add(turn); object.add(hand); let gun = null, H = null, set = 'Rifle';

  // ---- state ----
  const vel = V3(), want = V3(); let crouch = 0, crouching = false, aimK = 0, aiming = false, phase = 0, idle = 0, act = null, mix = 0, busyT = 0, load = null, again = 0, loadK = 0, kick = 0, pitch = 0, pitchTo = 0, glass = 0, apart = 0, trigger = false, foot = 0, air = 0, lay = 0, ground = 0;
  const DIRS = [['Walk', 0, 1], ['WalkBack', 0, -1], ['WalkLeft', 1, 0], ['WalkRight', -1, 0]];
  const cyc = (o, c, w, all, back) => { const p = back ? -phase : phase; return sample(c, (p + c.phase) * c.time, o, w, all); };
  /** How the legs move: a mix of the walks in the right directions, all in step. Gives back the time of one round. */
  const gait = [];
  const plan = () => {
    gait.length = 0; const v = vel.length(), go = sm(0.02, 0.5, v), add = (n, w, back) => { if (w > 0.002) gait.push([clips[set + n], w, back]); }, x = v ? vel.x / v : 0, z = v ? vel.z / v : 1, sum = Math.abs(x) + Math.abs(z), f = Math.max(0, z) / sum, bk = Math.max(0, -z) / sum, l = Math.max(0, x) / sum, r = Math.max(0, -x) / sum, st = 1 - crouch;
    const run = sm(2.3, 4.6, v) * f, fast = sm(4.9, 5.7, v) * f; add('Walk', go * st * f * (1 - run / (f || 1)), 0); add('Run', go * st * run * (1 - fast / (f || 1)), 0); add('Sprint', go * st * run * fast / (f || 1), 0); add('WalkBack', go * st * bk); add('WalkLeft', go * st * l); add('WalkRight', go * st * r);
    add('CrouchWalk', go * crouch * f); add('CrouchWalk', go * crouch * bk, true); add('CrouchLeft', go * crouch * l); add('CrouchRight', go * crouch * r); return { go, v, run };
  };
  const legs = (o, L) => {
    let w = 0; const st = 1 - L.go; if (st > 0.002) { const low = clips[set + 'Crouch'], a = clips[set + 'Aim'], b = clips[set + 'Idle']; if (crouch > 0.002) w = sample(low, idle, o, st * crouch, w); if (crouch < 0.998) { if (aimK > 0.002) w = sample(a, idle, o, st * (1 - crouch) * aimK, w); if (aimK < 0.998) w = sample(b, idle, o, st * (1 - crouch) * (1 - aimK), w); } }
    for (const [c, k, back] of gait) w = cyc(o, c, k, w, back);
  };
  /** Puts the upper body of another pose on these legs, k = how much. The chest keeps the direction it has in that pose. */
  const wo = bones.map(Q), dress = (o, u, k) => { if (k <= 0) return; solve(u); const lead = Q().copy(bones[0].w); for (let i = 0; i < bones.length; i++) wo[i].copy(bones[i].w); solve(o); for (let i = 0; i < bones.length; i++) if (inUpper[i]) { const b = bones[i], s = SPINE[b.name], up = bones[b.up]; if (s) { qa.copy(up.w).multiply(o.q[i]).slerp(wo[i], k * s); o.q[i].copy(up.w).invert().multiply(qa); } else o.q[i].slerp(u.q[i], k); b.w.copy(up.w).multiply(o.q[i]); } };
  const turnBone = (o, n, q, k) => { const i = idx[n], b = bones[i], up = bones[b.up]; qa.identity().slerp(q, k).multiply(b.w); o.q[i].copy(up.w).invert().multiply(qa); solve(o, i); };
  /** Two-bone reach: upper arm, lower arm and hand of one side to a place and a direction. */
  const reach = (o, s, to, q, k, keep) => {
    const a = B(s + 'Arm'), f = B(s + 'ForeArm'), h = B(s + 'Hand'), full = f.at.length() + h.at.length(), far = a.p.distanceTo(to) / full - 0.96;
    if (far > 0) { const b = B(s + 'Shoulder'); qb.setFromUnitVectors(va.copy(a.p).sub(b.p).normalize(), vc.copy(to).sub(b.p).normalize()); turnBone(o, s + 'Shoulder', qc.copy(qb), Math.min(0.5, far * 3.4) * k); } const iA = idx[s + 'Arm'], iF = idx[s + 'ForeArm'], iH = idx[s + 'Hand']; vd.copy(h.p).lerp(to, k); const goal = Q().copy(h.w).slerp(q, k), l1 = f.at.length(), l2 = h.at.length(), S = a.p.clone(), dir = vd.clone().sub(S); let d = dir.length(); const most = (l1 + l2) * 0.9985; if (d > most) d = most; dir.normalize();
    const bend = f.p.clone().sub(S); if (keep) bend.addScaledVector(keep, k * 0.12); bend.addScaledVector(dir, -bend.dot(dir)).normalize(); const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), el = dir.clone().multiplyScalar(l1 * c).addScaledVector(bend, l1 * Math.sqrt(1 - c * c)), wr = dir.clone().multiplyScalar(d);
    const now = f.p.clone().sub(S).normalize(); qb.setFromUnitVectors(now, el.clone().normalize()); qa.copy(qb).multiply(a.w); o.q[iA].copy(bones[a.up].w).invert().multiply(qa); solve(o, iA); now.copy(h.p).sub(f.p).normalize(); qb.setFromUnitVectors(now, S.add(wr).sub(f.p).normalize()); qa.copy(qb).multiply(f.w); o.q[iF].copy(bones[f.up].w).invert().multiply(qa); solve(o, iF); o.q[iH].copy(bones[h.up].w).invert().multiply(goal); solve(o, iH);
  };
  const LEAD = 0.3, qx = Q(), ax = V3(1, 0, 0), off = V3(), tp = V3(), tq = Q(), LIE = Q(), APART = Q().setFromEuler(new THREE.Euler(Math.PI / 2, -0.95, 0, 'YXZ'));

  const api = {
    object, parts, clips: Object.keys(clips), team, skeleton, /** The place and turn of a named bone, in the operator's own space. */ bone: n => B(n), on(n, f) { (events[n] = events[n] || []).push(f); return api; },
    /** Speed over the ground: x to the operator's left, z forward. */ move(x, z) { want.set(x, 0, z); }, get speed() { return vel; }, /** Slides needed to keep the feet still: how far it has gone since the last look. */ gone: V3(),
    get crouch() { return crouching; }, set crouch(v) { crouching = !!v; }, /** Gun at the eye. It goes up by itself for a shot. */ get aim() { return aiming; }, set aim(v) { aiming = !!v; }, /** Where it aims, up or down, in radians. */ get pitch() { return pitchTo; }, set pitch(v) { pitchTo = clamp(v, -0.8, 0.8); },
    get gun() { return gun; }, get trigger() { return trigger; }, set trigger(v) { trigger = !!v; if (v) { busyT = 0.9; again = 0; } if (!v && gun) gun.trigger = false; }, get busy() { return act ? act.name : load ? 'Reload' : ''; }, get down() { return act?.name === 'Death'; },
    /** Takes a gun of guns.js into its hands, or null for none. */
    hold(m) { turn.clear(); load = null; again = 0; loadK = 0; gun = m; H = m ? HOLD[m.name] || HOLD['Kestrel 5'] : null; set = H?.pistol ? 'Pistol' : 'Rifle'; if (groups.Sidearm) groups.Sidearm.visible = set !== 'Pistol' || apart > 0; if (!m) return api; m.object.position.set(0, -H.grip[1] / 10, -H.grip[0] / 10); m.object.rotation.set(0, 0, 0); turn.add(m.object); if (!m.held) { m.held = true; m.on('fire', () => { if (gun === m) { busyT = 0.9; emit('fire'); } }); } return api; },
    jump() { if (act || apart > 0) return false; act = { name: 'Jump', t: 0, clip: set + 'Jump', k: 0 }; crouching = false; return true; }, cheer() { if (act || apart > 0) return false; act = { name: 'Victory', t: 0, clip: 'Victory', k: 0, end: clips.Victory.time * 1 }; return true; },
    fall() { if (act?.name === 'Death' || apart > 0) return false; api.trigger = false; act = { name: 'Death', t: 0, clip: 'Death', k: 0, stay: true }; load = null; again = 0; return true; }, rise() { if (act?.name === 'Death') { act.stay = false; act.end = 0; } },
    /** New magazine. Asked for in the middle of a shot or a jump, it starts right after it. */
    reload() { if (!gun || load || act && act.name !== 'Jump' || apart > 0 || gun.ammo > gun.capacity) return false; api.trigger = false; if (act || gun.busy && !gun.reloading) { again = 2; return true; } again = 0; load = { t: 0, gone: false, empty: gun.check.inside !== 'live' }; return true; },
    look(v) { glass = v; ghost(mats, v); rig.visible = v > 0.01; boneMat.opacity = ballMat.opacity = v; for (const m of mats) m.side = v > 0 || apart > 0 ? THREE.DoubleSide : THREE.FrontSide; object.traverse(o => { if (o.isSkinnedMesh && mats.includes(o.material)) o.castShadow = v < 0.5; }); lay = 1; }, get glass() { return glass; },
    explode(v) { apart = v; if (v > 0) { act = null; load = null; again = 0; api.trigger = false; want.set(0, 0, 0); } const e = v * v * (3 - 2 * v); for (const p of parts) p.object.position.copy(p.shift).multiplyScalar(e); if (groups.Sidearm) groups.Sidearm.visible = set !== 'Pistol' || v > 0; for (const m of mats) { const s = v > 0 || glass > 0 ? THREE.DoubleSide : THREE.FrontSide; if (m.side !== s) { m.side = s; m.needsUpdate = true; } } lay = 1; }, get apart() { return apart; },
    cost: () => { const h = gun && gun.object; if (h) h.removeFromParent(); const c = cost(object); if (h) turn.add(h); return c; }, dispose() { turn.clear(); free(object, [...mats, boneMat, ballMat]); skeleton.dispose(); },
    get check() { return { bones, work, phase, gait, vel, clips, act, load, aimK, crouch, sock, gun: { p: gp, q: gq }, grip, set, air, ground, solve, sample }; },
    /** Moves everything on. Returns true while something moves, and it breathes, so that is always. */
    update(dt) {
      if (!(dt > 0) && !lay) return false; lay = 0; dt = Math.min(dt, 0.1); idle += dt;
      if (again > 0 && (again -= dt) > 0 && !act && !(gun.busy && !gun.reloading)) api.reload();
      // speed, with some weight behind it
      const still = act && act.name !== 'Jump' || apart > 0, tx = still ? 0 : want.x, tz = still ? 0 : want.z, cap = crouching ? 1.6 : tz < 0 ? 2.6 : 6.2, tl = Math.hypot(tx, tz), k = tl > cap ? cap / tl : 1, da = dt * (act?.name === 'Jump' ? 3 : tl > vel.length() ? 9 : 14); va.set(tx * k - vel.x, 0, tz * k - vel.z); const L0 = va.length(); if (L0 > da) va.multiplyScalar(da / L0); vel.add(va); crouch = near(crouch, crouching ? 1 : 0, dt * 4.2);
      busyT = Math.max(0, busyT - dt); aimK = near(aimK, (aiming || busyT > 0 || trigger) && !still ? 1 : 0, dt * (busyT > 0 || trigger ? 11 : 5)); pitch += (pitchTo * (act?.name === 'Death' || act?.name === 'Victory' ? 0 : 1) - pitch) * Math.min(1, dt * 14);
      const L = plan(); let S = 0, W = 0, D = 0; for (const [c, w] of gait) { S += c.speed * w; D += c.time * w; W += w; } if (W > 0) { S /= W; D /= W; phase += dt / D * clamp(L.v / S, 0.3, 1.9); api.gone.addScaledVector(vel, dt); } else phase = 0;
      // the legs, then whatever the arms are doing
      legs(work, L); const up = Math.max(aimK * L.go * Math.max(L.run, crouch > 0 ? 0 : 0) , 0); if (up > 0.002) { sample(clips[set + (crouch > 0.5 ? 'Crouch' : 'Aim')], idle, over, 1, 0); dress(work, over, up); }
      if (load) { // the left hand of the body and the magazine of the gun are on the same clock
        load.t += dt; const m = gun, tube = H.tube, c = clips[set + (load.empty && !tube && set === 'Rifle' ? 'ReloadEmpty' : 'Reload')]; let seq, t = load.t, end = c.time; if (!load.gone && t >= LEAD - 1e-6) { load.gone = m.reload(); if (!load.gone) load = null; else busyT = 0; }
        seq = m.check.seq; if (load) { if (tube && load.gone) { if (m.reloading) { const n = (seq.t - 0.16) / 0.46; load.hold = seq.end ? load.hold : LEAD + (n < 0 ? 0.53 + 0.44 * sm(-0.35, 0, n) : 0.53 + 0.44 * (0.5 + 0.5 * Math.cos(2 * Math.PI * (n - 0.22)))); t = load.hold; if (seq.end) t = near(load.hold, LEAD + 0.94, 9); load.last = load.t; } else t = LEAD + 1.0 + (load.t - (load.last ?? load.t)); }
          else if (H.bolt && load.gone) end = c.time; load.u = t - LEAD; sample(c, Math.min(t, c.time), over, 1, 0); loadK = near(loadK, t > end - 0.12 && !m.reloading ? 0 : 1, dt * 8); if (t >= end && !m.reloading && loadK <= 0) load = null; } } else loadK = near(loadK, 0, dt * 8);
      if (loadK > 0) dress(work, over, loadK);
      if (act) { const c = clips[act.clip]; act.t += dt; const end = act.end ?? c.time, out = !act.stay && act.t >= end - 0.2; act.k = near(act.k, out ? 0 : 1, dt * (act.name === 'Death' && out ? 1.4 : act.name === 'Jump' ? 9 : 5)); sample(c, act.name === 'Death' && out ? c.time : act.t, over, 1, 0); const w = act.k * act.k * (3 - 2 * act.k); work.hip.lerp(over.hip, w); for (let i = 0; i < bones.length; i++) work.q[i].slerp(over.q[i], w); if (act.name === 'Jump') { if (!act.land && act.t > 0.62) { act.land = true; emit('land'); } if (!act.off && act.t > 0.2) { act.off = true; emit('off'); } } else if (act.name === 'Death' && !act.land && act.t > 1.05) { act.land = true; emit('drop'); } if (out && act.k <= 0) act = null; }
      if (apart > 0) { const e = sm(0, 1, apart); work.hip.lerp(va.copy(bones[0].at), e); for (let i = 0; i < bones.length; i++) work.q[i].slerp(bones[i].rest, e); }
      solve(work);
      // aim up and down, and the push of a shot, over the length of the back
      if (gun) { const f = gun.check.frame; kick = f ? clamp(-f.position.z * 14, 0, 1.2) : 0; } const p = -pitch - kick * (set === 'Pistol' ? 0.02 : 0.035); if (Math.abs(p) > 1e-4) { qx.setFromAxisAngle(ax, p); turnBone(work, 'Spine', qx, 0.3); turnBone(work, 'Spine1', qx, 0.35); turnBone(work, 'Spine2', qx, 0.35); }
      gunOf(gp, gq); if (gun) { // the hands go where this gun wants them
        const lone = act ? act.name === 'Jump' ? 1 : 1 - act.k : 1, G = grip[set], c = gun.check, hands = lone * (1 - sm(0, 0.6, apart)); off.set(0, 0, 0); if (H && !H.pistol) { const u = load ? load.u : 9, m = load ? (load.empty && !H.tube && u > 1 ? sm(1, 1.12, u) : 0) : 0, w = load ? sm(-LEAD, 0, u) * (1 - sm(1.0, 1.3, u)) : 0; va.set(...H.fore).sub(FORE); if (H.pump) va.z -= H.pump * c.st.b; vb.set(...H.well).sub(WELL); off.copy(va).lerp(vb, Math.max(w, 0)); if (m && H.pull) { vc.set(...H.pull); off.lerp(vc, m * (1 - sm(1.42, 1.66, u))); } }
        const l = B('LeftHand'); if (hands > 0) { if (loadK > 0) { tp.copy(off).applyQuaternion(gq).add(l.p); tq.copy(l.w); const f = V3().copy(G.p).add(va.set(...(H.pistol ? [0, 0, 0] : H.fore)).sub(H.pistol ? va.clone() : FORE)).applyQuaternion(gq).add(gp); tp.lerp(f, 1 - loadK); tq.slerp(qc.copy(gq).multiply(G.q), 1 - loadK); } else { tp.copy(G.p).add(off).applyQuaternion(gq).add(gp); tq.copy(gq).multiply(G.q); } reach(work, 'Left', tp, tq, hands); }
        const s = c.seq; if (H.bolt && s && s.kind === 'hand' || H.bolt && load && load.empty && c.st.r > 0) { const r = c.st.r, b = c.st.b, a = (54 - 74 * r) * Math.PI / 180, t = s?.kind === 'hand' ? s.t : 0.5, w = hands * (s?.kind === 'hand' ? sm(0.1, 0.34, t) * (1 - sm(1.04, 1.12, t) * 0.4) : 1); const h = B('RightHand'); tp.set(-0.053 * Math.cos(a) - 0.012, (-0.53 * Math.sin(a) + 0.75) / 10 - 0.012, 0.015 - 0.096 * b).applyQuaternion(gq).add(h.p); api.bolt = near(api.bolt || 0, w, dt * 9); reach(work, 'Right', tp, h.w, api.bolt); } else if (api.bolt > 0) { api.bolt = near(api.bolt, 0, dt * 7); const h = B('RightHand'); tp.set(-0.05, 0.03, 0.01).applyQuaternion(gq).add(h.p); reach(work, 'Right', tp, h.w, api.bolt); }
        if (act?.name === 'Death' && act.t > 0.62) { const d = act.gun ??= { p: gp.clone(), q: gq.clone(), v: V3(-0.5, 0.5, 0.35), t: 0 }; d.t += dt; d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); const low = 0.035; if (d.p.y < low) { d.p.y = low; if (d.v.y < -1.2 && !d.hit) { d.hit = true; emit('clatter'); } d.v.set(d.v.x * 0.5, d.v.y < -1 ? -d.v.y * 0.18 : 0, d.v.z * 0.5); } LIE.setFromAxisAngle(va.set(0, 1, 0), -0.7).multiply(qx.setFromAxisAngle(va.set(0, 0, 1), Math.PI / 2)); d.q.slerp(LIE, 1 - Math.exp(-dt * 9)); hand.position.copy(d.p); hand.quaternion.copy(d.q); if (act.k < 1 && !act.stay) { hand.position.lerp(gp, 1 - act.k); hand.quaternion.slerp(gq, 1 - act.k); } }
        else { hand.position.copy(gp); hand.quaternion.copy(gq); } if (apart > 0) { const e = sm(0, 1, apart); hand.position.lerp(va.set(0.62, 0.62, 0.1), e); hand.quaternion.slerp(APART, e); }
        if (trigger && !load && !act && aimK > 0.75) { if (!gun.trigger) { gun.fire(); gun.trigger = true; } } gun.floor = -(gp.y - H.grip[1] / 10) + 0.004; }
      // feet: tell when one comes down
      ground = Math.min(B('LeftToeBase').p.y, B('RightToeBase').p.y); const half = Math.floor(phase * 2 + 0.56); if (half !== foot) { if (L.go > 0.4 && !act) emit('step', L.v); foot = half; }
      real.forEach((b, i) => { three[i].matrixWorld.compose(b.p, b.w, one); }); for (const q of parts) { q.pin.copy(q.off).applyQuaternion(qa.copy(q.bone.w).multiply(qb.copy(q.bone.r0 ??= rest0(q.bone)).invert())).add(q.bone.p); }
      if (rig.visible) bones.forEach((b, i) => { const to = long[i], len = to.length(), thick = Math.min(0.022, len * 0.16); qa.setFromUnitVectors(UP, va.copy(to).normalize()); m4.compose(b.p, qb.copy(b.w).multiply(qa), vb.set(thick, len, thick)); sticks.setMatrixAt(i, m4); m4.compose(b.p, b.w, vb.setScalar(Math.min(0.014, 0.004 + len * 0.05))); balls.setMatrixAt(i, m4); }); sticks.instanceMatrix.needsUpdate = balls.instanceMatrix.needsUpdate = true; return true;
    },
  };
  // the direction every bone has in the plain standing pose, for pins and offsets
  const rests = {}; const rest0 = b => rests[b.name] || (() => { const q = Q(), chain = []; for (let x = b; x; x = bones[x.up]) chain.unshift(x); chain.forEach(x => q.multiply(x.rest)); return rests[b.name] = q; })();
  mats.forEach((m, i) => { m.name = i ? 'gear' : 'body'; }); api.update(1 / 60); return api;
}
