/*
 * Bakes Mixamo clips into assets/moves.bin: body motion that ANY character in the game can play.
 *
 *   node tools/bake-moves.mjs
 *
 * Reads packed clips (<name>-clips.bin + <name>.glb, written by hold-still/tools/convert-mixamo.cjs) and stores,
 * 15 times a second, how far each of 15 bones has turned from the T-pose (world space) plus the hip movement
 * (in units of the hip height). body.js applies those turns to its own skeleton, so proportions do not matter.
 *
 * File: uint32 header length, JSON { fps, moves: [{ n, frames, loop }] }, int16 frames: hips xyz * 4096, 15 quaternions * 32767.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from '../js/vendor/three.min.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = [path.join(HERE, '../../hold-still/assets/models'), path.join(HERE, '../mixamo/packed')];
const BONES = ['Hips', 'Spine2', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
const FPS = 15;
/** name in the game: [model, clip, from, to, loop] */
const MOVES = {
  breathe: ['thief', 'Breathing Idle', 0, 4.95, 1], wave: ['thief', 'Waving', 0, 4, 0], laugh: ['thief', 'Laughing', 0.2, 4.2, 0],
  angry: ['thief', 'Angry', 0.3, 4, 0], silly: ['thief', 'Silly Dancing', 0, 5.4, 1], hiphop: ['thief', 'Hip Hop Dancing', 0, 6, 1],
  chicken: ['thief', 'Chicken Dance', 0, 4.8, 1], salsa: ['thief', 'Salsa Dancing', 0, 4.5, 1], pump: ['thief', 'Fist Pump', 0.3, 3.4, 0],
  cheer: ['thief', 'Cheering', 0, 1.9, 1], victory: ['thief', 'Victory', 0, 4.4, 0], flex: ['thief', 'Mutant Flexing Muscles', 0, 4.6, 0],
  yawn: ['thief', 'Yawn', 0.6, 6.6, 0], cry: ['thief', 'Crying', 0, 4.5, 1], defeat: ['thief', 'Defeated', 0, 4.5, 0], sad: ['thief', 'Sad Idle', 0, 2.8, 1],
  scared: ['thief', 'Terrified', 0, 3.5, 0], no: ['thief', 'Shaking Head No', 0, 1.8, 0], bow: ['thief', 'Quick Formal Bow', 0, 2.7, 0],
  salute: ['thief', 'Salute', 0, 2.8, 0], think: ['thief', 'Thinking', 0, 4.2, 1], surprised: ['thief', 'Surprised', 0, 2.6, 0], sit: ['thief', 'Sitting Idle', 0, 4.3, 1],
  clap: ['guard', 'Clapping', 0, 1.2, 1], dizzy: ['guard', 'Dizzy Idle', 0, 4.3, 1], drink: ['guard', 'Drinking', 0.5, 5.5, 0],
  yell: ['guard', 'Yelling', 0, 4, 0], bashful: ['guard', 'Bashful', 0, 5, 0], 
  // made on The Boss, for Pillow Brawl
  boxing: ['boss', 'Boxing', 0, 1.73, 1], loser: ['boss', 'Loser', 0, 3.2, 0], rejected: ['boss', 'Rejected', 0, 4.4, 0], swing: ['boss', 'Swing Dancing', 0, 6, 1], taunt: ['boss', 'Taunt', 0, 2.8, 0], zombie: ['boss', 'Zombie Idle', 0, 6, 1],
  sleep: ['guard', 'Sleeping Idle', 0, 4, 1], point: ['guard', 'Pointing Forward', 0, 3.2, 0],
};

const cache = {};
function source(name) {
  if (cache[name]) return cache[name];
  const dir = SRC.find(d => fs.existsSync(path.join(d, name + '-clips.bin')));
  if (!dir) throw new Error('no packed clips for ' + name);
  // rest pose from the inverse bind matrices, hierarchy from the nodes
  const g = fs.readFileSync(path.join(dir, name + '.glb')), jl = g.readUInt32LE(12), j = JSON.parse(g.subarray(20, 20 + jl)), bin = g.subarray(20 + jl + 8);
  const parent = {}; j.nodes.forEach((n, i) => (n.children || []).forEach(c => { parent[c] = i; }));
  const skin = j.skins[0], acc = j.accessors[skin.inverseBindMatrices], bv = j.bufferViews[acc.bufferView], off = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const nodes = {};
  j.nodes.forEach((n, i) => {
    const m = new THREE.Matrix4(); if (n.matrix) m.fromArray(n.matrix); else m.compose(new THREE.Vector3(...(n.translation || [0, 0, 0])), new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])), new THREE.Vector3(...(n.scale || [1, 1, 1])));
    const pos = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); m.decompose(pos, q, s);
    nodes[n.name] = { name: n.name, parent: parent[i] === undefined ? null : j.nodes[parent[i]].name, pos, q };
  });
  skin.joints.forEach((ji, k) => {
    const a = new Float32Array(16); for (let i = 0; i < 16; i++) a[i] = bin.readFloatLE(off + k * 64 + i * 4);
    const m = new THREE.Matrix4().fromArray(a).invert(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); m.decompose(p, q, s);
    nodes[j.nodes[ji].name].rest = q; nodes[j.nodes[ji].name].restPos = p;
  });
  const b = fs.readFileSync(path.join(dir, name + '-clips.bin')), n = b.readUInt32LE(0), head = JSON.parse(b.subarray(4, 4 + n));
  let keys = 0; for (const c of head.clips) for (const t of c.t) keys += t[2];
  let fi = 4 + n, vi = 4 + n + keys * 2; const clips = {};
  for (const c of head.clips) {
    const tr = [];
    for (const [bone, q, k] of c.t) {
      const nc = q ? 4 : 3, times = [], vals = [];
      for (let i = 0; i < k; i++) times.push(b.readUInt16LE(fi + i * 2) / head.fps);
      for (let i = 0; i < k * nc; i++) vals.push(b.readInt16LE(vi + i * 2) / (q ? 32767 : 10));
      fi += k * 2; vi += k * nc * 2; tr.push({ bone: head.bones[bone], q: !!q, times, vals });
    }
    clips[c.n] = { d: c.d, tr };
  }
  return cache[name] = { nodes, clips };
}
const A = new THREE.Quaternion(), B = new THREE.Quaternion();
function sample(tr, t, out) {
  let i = 0; while (i < tr.times.length - 1 && tr.times[i + 1] <= t) i++;
  const k = Math.min(i + 1, tr.times.length - 1), u = k === i ? 0 : Math.max(0, Math.min(1, (t - tr.times[i]) / (tr.times[k] - tr.times[i])));
  if (tr.q) { A.fromArray(tr.vals, i * 4); B.fromArray(tr.vals, k * 4); return out.copy(A).slerp(B, u); }
  return out.set(...[0, 1, 2].map(c => tr.vals[i * 3 + c] * (1 - u) + tr.vals[k * 3 + c] * u));
}
const head = { fps: FPS, moves: [] }, out = [];
for (const [n, [model, clip, from, to, loop]] of Object.entries(MOVES)) {
  const { nodes, clips } = source(model), c = clips[clip];
  if (!c) throw new Error(`${model}: no clip ${clip}`);
  const hipH = nodes.mixamorigHips.restPos.y, frames = Math.max(2, Math.round((Math.min(to, c.d) - from) * FPS));
  const byBone = {}; c.tr.forEach(t => { (byBone[t.bone] = byBone[t.bone] || {})[t.q ? 'q' : 'p'] = t; });
  let x0 = 0, z0 = 0; const prev = [];
  for (let f = 0; f < frames; f++) {
    const t = from + f / FPS, memo = {};
    const world = name => {
      if (memo[name]) return memo[name];
      const nd = nodes[name], q = byBone[name] && byBone[name].q ? sample(byBone[name].q, t, new THREE.Quaternion()) : nd.q.clone();
      return memo[name] = nd.parent ? world(nd.parent).clone().multiply(q) : q;
    };
    const p = byBone.mixamorigHips.p ? sample(byBone.mixamorigHips.p, t, new THREE.Vector3()) : nodes.mixamorigHips.restPos.clone();
    if (!f) { x0 = p.x; z0 = p.z; }
    out.push((p.x - x0) / hipH * 4096, (p.y / hipH) * 4096, (p.z - z0) / hipH * 4096);
    BONES.forEach((bn, i) => {
      const nd = nodes['mixamorig' + bn], q = world(nd.name).clone().multiply(nd.rest.clone().invert()).normalize();
      if (prev[i] && prev[i].dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      prev[i] = q; out.push(q.x * 32767, q.y * 32767, q.z * 32767, q.w * 32767);
    });
  }
  head.moves.push({ n, frames, loop });
}
let hs = JSON.stringify(head); while ((4 + hs.length) % 4) hs += ' ';
const buf = Buffer.alloc(4 + hs.length + out.length * 2);
buf.writeUInt32LE(hs.length, 0); buf.write(hs, 4, 'latin1');
out.forEach((v, i) => buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v))), 4 + hs.length + i * 2));
fs.writeFileSync(path.join(HERE, '../assets/moves.bin'), buf);
console.log(`${head.moves.length} moves, ${(buf.length / 1024).toFixed(0)} KB`);
