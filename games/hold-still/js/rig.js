/*
 * Characters for Hold Still!
 *
 * Built-in "mannequin" characters made of rounded parts with ink outlines, posed by joints:
 * the guards, and the thief if the Mixamo model (actor.js) cannot load. Both share this interface:
 *
 *   ch.root                      THREE.Group placed in the world (feet at y = 0, facing +Z)
 *   ch.setPose(name)             snap towards a named pose from POSES
 *   ch.setMode('walk'|'sneak'|'idle'|'pose', opts)
 *   ch.update(dt)                animate
 *   ch.headWorld(target)         world position above the head (for speech bubbles)
 */
import * as THREE from './three-shim.js';
import { BufferGeometryUtils } from './three-shim.js';

export const INK = 0x231a33;
const D2R = Math.PI / 180;

// ---------------------------------------------------------------------------
// Materials
let gradient = null;
export function toonGradient() {
  if (gradient) return gradient;
  const data = new Uint8Array([110, 110, 110, 255, 190, 190, 190, 255, 255, 255, 255, 255]);
  gradient = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
  gradient.generateMipmaps = false;
  gradient.needsUpdate = true;
  return gradient;
}
const matCache = new Map();
export function toon(color, map = null) {
  const key = map ? null : (color && color.isColor ? color.getHex() : new THREE.Color(color).getHex());
  if (key != null && matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshToonMaterial({ color, gradientMap: toonGradient(), map });
  if (key != null) matCache.set(key, m);
  return m;
}
const outlineMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });

/** A copy of the geometry pushed out along its normals: drawn back-faced in ink it gives a cartoon outline. */
const outlineCache = new WeakMap();
function outlineGeo(geo, w) {
  let byW = outlineCache.get(geo);
  if (!byW) { byW = new Map(); outlineCache.set(geo, byW); }
  if (byW.has(w)) return byW.get(w);
  const g = geo.clone();
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * w, p.getY(i) + n.getY(i) * w, p.getZ(i) + n.getZ(i) * w);
  byW.set(w, g);
  return g;
}
/** Mesh with an ink outline child. */
export function part(geo, mat, { outline = 0.018, shadow = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = shadow;
  if (outline > 0) {
    const o = new THREE.Mesh(outlineGeo(geo, outline), outlineMat);
    o.raycast = () => {};
    m.add(o);
  }
  return m;
}

// shared geometries
const G = {};
function geo(key, make) { return G[key] || (G[key] = make()); }
const sphere = (r, w = 20, h = 14) => geo(`s${r}`, () => new THREE.SphereGeometry(r, w, h));
const capsule = (r, len) => geo(`c${r}_${len}`, () => new THREE.CapsuleGeometry(r, len, 6, 14));

// ---------------------------------------------------------------------------
// Fabric textures
const texCache = new Map();
export function fabric(kind, a, b) {
  const key = `${kind}|${a}|${b}`;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = a; x.fillRect(0, 0, 64, 64);
  x.fillStyle = b;
  if (kind === 'stripes') { for (let y = 0; y < 64; y += 16) x.fillRect(0, y, 64, 8); }
  else if (kind === 'dots') { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.beginPath(); x.arc(8 + i * 16 + (j % 2) * 8, 8 + j * 16, 4, 0, 7); x.fill(); } }
  else if (kind === 'check') { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) x.fillRect(i * 16, j * 16, 16, 16); }
  else if (kind === 'hivis') { x.fillRect(0, 26, 64, 12); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  texCache.set(key, t);
  return t;
}

/** A hat (rig units: the mannequin head's centre at 0, hat sitting on top). */
export function buildHat(type, color) {
  const c = toon(new THREE.Color(color));
  const g = new THREE.Group(); g.position.y = 0.2; g.scale.setScalar(1.09);
  const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
  if (type === 'beanie') {
    const cap = add(part(new THREE.SphereGeometry(0.228, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), c), 0, 0.03, 0);
    cap.scale.set(1, 0.9, 1);
    add(part(new THREE.TorusGeometry(0.215, 0.04, 8, 24), c), 0, 0.05, 0).rotation.x = Math.PI / 2;
  } else if (type === 'tophat') {
    add(part(new THREE.CylinderGeometry(0.34, 0.34, 0.03, 28), c), 0, 0.16, 0);
    add(part(new THREE.CylinderGeometry(0.19, 0.2, 0.34, 24), c), 0, 0.33, 0);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.202, 0.202, 0.06, 24), toon(0xc8343f)), 0, 0.2, 0);
  } else if (type === 'pirate') {
    const h = add(part(new THREE.CylinderGeometry(0.2, 0.25, 0.2, 3), c), 0, 0.22, 0); h.rotation.y = Math.PI / 6;
    add(part(new THREE.CylinderGeometry(0.4, 0.42, 0.05, 3), c), 0, 0.14, 0).rotation.y = Math.PI / 6 + Math.PI / 3;
    add(new THREE.Mesh(sphere(0.045), toon(0xffffff)), 0, 0.24, 0.17);
  } else if (type === 'chef') {
    add(part(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 24), c), 0, 0.17, 0);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; add(part(sphere(0.13), c), Math.cos(a) * 0.12, 0.33, Math.sin(a) * 0.12); }
    add(part(sphere(0.15), c), 0, 0.38, 0);
  } else if (type === 'cone') {
    add(part(new THREE.ConeGeometry(0.24, 0.55, 24), c), 0, 0.37, 0);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.185, 0.08, 24), toon(0xffffff)), 0, 0.34, 0);
    add(part(new THREE.BoxGeometry(0.5, 0.04, 0.5), c), 0, 0.12, 0);
  } else if (type === 'party') {
    add(part(new THREE.ConeGeometry(0.16, 0.42, 20), toon(0xffffff, fabric('stripes', color, '#ffe36b'))), 0, 0.34, 0).rotation.z = 0.15;
    add(part(sphere(0.06), toon(0xff6fae)), -0.03, 0.56, 0);
  } else if (type === 'viking') {
    add(part(new THREE.SphereGeometry(0.235, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), c), 0, 0.03, 0);
    for (const s of [-1, 1]) {
      const h = add(part(new THREE.ConeGeometry(0.06, 0.3, 12), toon(0xfff3d6)), s * 0.25, 0.17, 0);
      h.rotation.z = -s * 0.9;
    }
  } else if (type === 'crown') {
    add(part(new THREE.CylinderGeometry(0.19, 0.17, 0.12, 20, 1, true), c), 0, 0.15, 0);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(part(new THREE.ConeGeometry(0.04, 0.12, 8), c), Math.cos(a) * 0.17, 0.26, Math.sin(a) * 0.17); }
    add(new THREE.Mesh(sphere(0.04), toon(0xe0344a)), 0, 0.17, 0.19);
  } else if (type === 'banana') {
    const tip = add(part(new THREE.ConeGeometry(0.1, 0.3, 14), c), 0, 0.28, -0.02); tip.rotation.x = -0.35;
    add(part(new THREE.CylinderGeometry(0.03, 0.04, 0.08, 8), toon(0x6a4a2a)), 0, 0.44, -0.08);
  } else if (type === 'cap') {
    add(part(new THREE.CylinderGeometry(0.22, 0.235, 0.14, 24), c), 0, 0.1, 0);
    const top = add(part(new THREE.CylinderGeometry(0.26, 0.22, 0.06, 24), c), 0, 0.19, 0.01);
    top.scale.z = 1.05;
    const brim = add(part(new THREE.CylinderGeometry(0.15, 0.15, 0.025, 20, 1, false, -Math.PI / 2, Math.PI), toon(0x151f3c)), 0, 0.05, 0.16);
    brim.scale.set(1.2, 1, 1);
    add(new THREE.Mesh(sphere(0.04), toon(0xffc93c)), 0, 0.12, 0.225).scale.set(1, 1, 0.4);
  } else if (type === 'kidcap') {
    add(part(new THREE.SphereGeometry(0.225, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), c), 0, 0.03, 0);
    const brim = add(part(new THREE.CylinderGeometry(0.16, 0.16, 0.025, 20, 1, false, -Math.PI / 2, Math.PI), c), 0, 0.05, 0.15);
    brim.scale.set(1.1, 1, 1.3);
  }
  return g;
}

// ---------------------------------------------------------------------------
// Outfits (thief disguises) and other character looks
export const OUTFITS = [
  { id: 'classic', name: 'Classic Thief', price: 0, shirt: ['stripes', '#f4efe6', '#2b2438'], pants: '#2b2438', hat: 'beanie', hatColor: '#2b2438' },
  { id: 'gent', name: 'Gentleman', price: 300, shirt: ['solid', '#3a3550', '#3a3550'], pants: '#2a2638', hat: 'tophat', hatColor: '#1f1b2b' },
  { id: 'pirate', name: 'Pirate', price: 600, shirt: ['stripes', '#f4efe6', '#c8343f'], pants: '#3b2a1e', hat: 'pirate', hatColor: '#1f1b2b' },
  { id: 'chef', name: 'Chef', price: 900, shirt: ['solid', '#fbfbf6', '#fbfbf6'], pants: '#3d3d4a', hat: 'chef', hatColor: '#ffffff' },
  { id: 'roadwork', name: 'Road Worker', price: 1300, shirt: ['hivis', '#ff8a1f', '#f6f2c4'], pants: '#3a4a7a', hat: 'cone', hatColor: '#ff7a1a' },
  { id: 'party', name: 'Party Animal', price: 1800, shirt: ['dots', '#ff6fae', '#ffe36b'], pants: '#5a3a8a', hat: 'party', hatColor: '#3fb7ff' },
  { id: 'viking', name: 'Viking', price: 2400, shirt: ['check', '#8a5a34', '#6f4526'], pants: '#4a3628', hat: 'viking', hatColor: '#9aa4b4' },
  { id: 'royal', name: 'Royalty', price: 3200, shirt: ['solid', '#7a3fd0', '#7a3fd0'], pants: '#3d2a6a', hat: 'crown', hatColor: '#ffc93c' },
  { id: 'banana', name: 'Banana', price: 4500, shirt: ['solid', '#ffd93c', '#ffd93c'], pants: '#ffd93c', hat: 'banana', hatColor: '#ffd93c', skin: '#ffd93c' },
];
const LOOKS = {
  guard: { shirt: ['solid', '#2f4a8a', '#2f4a8a'], pants: '#22325e', hat: 'cap', hatColor: '#22325e', skin: '#f2b98f', mustache: true, belly: 1.12 },
  kid: { shirt: ['stripes', '#ffd23c', '#ff6a3d'], pants: '#3a78d8', hat: 'kidcap', hatColor: '#e04a4a', skin: '#f5c29c' },
  // a guard whose uniform the thief has taken: vest and heart-pink boxer shorts
  stripped: { shirt: ['solid', '#f4f1ea', '#f4f1ea'], pants: '#ff7fa8', hat: null, skin: '#f2b98f', mustache: true, belly: 1.12, bare: true },
};
/** The guard's uniform, worn by the thief as a disguise (not for sale). */
export const GUARD_OUTFIT = { id: 'guard', name: 'Guard uniform', price: 0, shirt: ['solid', '#2f4a8a', '#2f4a8a'], pants: '#22325e', hat: 'cap', hatColor: '#22325e' };

// ---------------------------------------------------------------------------
// Poses. Directions are in character space: +Y up, +Z forward, +X = the character's left.
// arm: [upper-arm direction, forearm direction]; leg: { foot: ankle target, knee: knee pole } (solved with IK);
// hips/spine/head: Euler degrees [x (lean forward), y (turn), z (tilt)]; drop: lower the hips (m).
export const POSES = {
  stand: { label: 'Stand' },
  thinker: {
    label: 'The Thinker', drop: 0.34, spine: [28, 0, 0], head: [18, 0, 0],
    armR: [[0.1, -0.35, 1], [-0.15, 1, 0.25]], armL: [[0.1, -1, 0.6], [-0.4, -0.1, 1]],
    legL: { foot: [0.17, 0.08, 0.18], knee: [0.3, 0, 1] }, legR: { foot: [-0.17, 0.08, 0.18], knee: [-0.3, 0, 1] },
  },
  victory: {
    label: 'Victory', spine: [-6, 0, 0], head: [-14, 0, 0],
    armL: [[0.55, 1, 0.05], [0.4, 1, 0]], armR: [[-0.55, 1, 0.05], [-0.4, 1, 0]],
    legL: { foot: [0.2, 0.08, 0] }, legR: { foot: [-0.2, 0.08, 0] },
  },
  flex: {
    label: 'The Flex', drop: 0.06, spine: [-4, 0, 0], head: [-8, 0, 0],
    armL: [[1, 0.05, 0], [0, 1, 0.15]], armR: [[-1, 0.05, 0], [0, 1, 0.15]],
    legL: { foot: [0.26, 0.08, 0.02], knee: [0.6, 0, 1] }, legR: { foot: [-0.26, 0.08, 0.02], knee: [-0.6, 0, 1] },
  },
  teapot: {
    label: 'The Teapot', spine: [0, 0, -12], head: [0, 0, -12], hips: [0, 0, 6],
    armL: [[1, -0.5, 0.2], [-0.4, 0.15, 0.6]], armR: [[-1, 0.55, 0], [-1, 0.55, 0]],
    legL: { foot: [0.16, 0.08, 0] }, legR: { foot: [-0.12, 0.08, 0.04] },
  },
  dab: {
    label: 'The Dab', spine: [12, -10, 0], head: [32, -30, 10],
    armR: [[-1, 0.6, 0.15], [-1, 0.75, 0.15]], armL: [[-0.35, 0.45, 1], [-1, 0.05, 0.1]],
    legL: { foot: [0.2, 0.08, 0] }, legR: { foot: [-0.2, 0.08, 0] },
  },
  ballerina: {
    label: 'Ballerina', spine: [16, 0, 0], head: [-8, 0, 0],
    armL: [[0.4, 0.15, 1], [0.2, 0.25, 1]], armR: [[-1, 0.3, -0.2], [-1, 0.25, -0.3]],
    legL: { foot: [0.1, 0.08, 0.02] }, legR: { foot: [-0.12, 0.62, -0.68], knee: [0, -1, 0] },
  },
  hero: {
    label: 'The Hero', spine: [-4, 0, 0], head: [-10, 20, 0],
    armR: [[-0.3, 0.6, 1], [-0.3, 0.7, 1]], armL: [[1, -0.55, 0.05], [-0.45, 0.1, 0.5]],
    legL: { foot: [0.17, 0.08, 0.2] }, legR: { foot: [-0.18, 0.08, -0.12] },
  },
  egyptian: {
    label: 'Egyptian', hips: [0, 90, 0], spine: [0, -90, 0], head: [0, 0, 0],
    armL: [[0.9, 0.1, 0], [0, 1, 0]], armR: [[-0.9, 0.1, 0], [0, -1, 0]],
    legL: { foot: [0.08, 0.08, 0.22] }, legR: { foot: [-0.08, 0.08, -0.16] },
  },
  tree: {
    label: 'Tree Pose', head: [0, 0, 0],
    armL: [[0.2, 1, 0], [-0.5, 1, 0]], armR: [[-0.2, 1, 0], [0.5, 1, 0]],
    legL: { foot: [0.02, 0.08, 0] }, legR: { foot: [-0.05, 0.5, 0.05], knee: [-1, 0, 0.3] },
  },
  // ---- not statue poses ----
  handsup: {
    label: 'Busted', head: [-10, 0, 0], spine: [-6, 0, 0],
    armL: [[0.9, 0.9, 0], [0.15, 1, 0]], armR: [[-0.9, 0.9, 0], [-0.15, 1, 0]],
    legL: { foot: [0.15, 0.08, 0] }, legR: { foot: [-0.15, 0.08, 0] },
  },
  carry: {
    label: 'Carry', spine: [-6, 0, 0], head: [-10, 0, 0],
    armL: [[0.4, 1, 0.1], [0.1, 1, 0.1]], armR: [[-0.4, 1, 0.1], [-0.1, 1, 0.1]],
    legL: { foot: [0.2, 0.08, 0.05] }, legR: { foot: [-0.2, 0.08, -0.05] },
  },
  phone: {
    label: 'On the phone', head: [26, 0, 0], spine: [6, 0, 0],
    armR: [[-0.2, -0.9, 0.4], [0, 0.5, 1]], armL: [[0.2, -1, 0.05], [0.1, -1, 0.1]],
  },
  hips: {
    label: 'Hands on hips', spine: [-4, 0, 0], head: [-4, 0, 0],
    armL: [[1, -0.7, -0.15], [-0.6, -0.3, 0.3]], armR: [[-1, -0.7, -0.15], [0.6, -0.3, 0.3]],
    legL: { foot: [0.17, 0.08, 0] }, legR: { foot: [-0.17, 0.08, 0] },
  },
  squint: {
    label: 'Suspicious', spine: [22, 0, 0], head: [-14, 0, 0],
    armL: [[1, -0.7, -0.15], [-0.6, -0.3, 0.3]], armR: [[-0.35, -0.3, 1], [0.1, 1, 0.35]],
    legL: { foot: [0.17, 0.08, 0.06] }, legR: { foot: [-0.17, 0.08, -0.06] },
  },
  point: {
    label: 'Hey you!', spine: [6, 0, 0], head: [-4, 0, 0],
    armR: [[-0.2, 0.15, 1], [-0.2, 0.2, 1]], armL: [[1, -0.7, -0.15], [-0.6, -0.3, 0.3]],
    legL: { foot: [0.17, 0.08, 0.12] }, legR: { foot: [-0.17, 0.08, -0.08] },
  },
};
/** Poses a statue can strike (in unlock order). */
export const STATUE_POSES = ['thinker', 'victory', 'flex', 'teapot', 'dab', 'hero', 'ballerina', 'tree', 'egyptian'];

// ---------------------------------------------------------------------------
const tmpQ = new THREE.Quaternion(), tmpQ2 = new THREE.Quaternion(), tmpE = new THREE.Euler();
const DOWN = new THREE.Vector3(0, -1, 0);
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
function qDir(dir, out) { return out.setFromUnitVectors(DOWN, v1.copy(dir).normalize()); }
function qEuler(deg, out, order = 'YXZ') { return out.setFromEuler(tmpE.set((deg[0] || 0) * D2R, (deg[1] || 0) * D2R, (deg[2] || 0) * D2R, order)); }
const JOINTS = ['hips', 'spine', 'head', 'uarmL', 'farmL', 'uarmR', 'farmR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];

export class Mannequin {
  /** kind: 'thief' | 'guard' | 'kid' | 'statue'; outfit: OUTFITS entry for the thief */
  constructor(kind = 'thief', outfit = OUTFITS[0], { scale = 1, look = null } = {}) {
    this.kind = kind;
    this.lookName = look;
    this.root = new THREE.Group();
    this.body = new THREE.Group();     // bounces / squashes for juice
    this.root.add(this.body);
    this.dims = { thigh: 0.33, shin: 0.32, ankle: 0.08, upper: 0.27, fore: 0.25, shoulderX: 0.27, shoulderY: 0.44, hipX: 0.115 };
    this.hipH = this.dims.thigh + this.dims.shin + this.dims.ankle;
    this.build(kind, outfit);
    this.bake();
    this.root.scale.setScalar(scale);
    this.cur = {};          // current local quaternions
    this.dst = {};          // target local quaternions
    JOINTS.forEach(j => { this.cur[j] = new THREE.Quaternion(); this.dst[j] = new THREE.Quaternion(); });
    this.curDrop = 0; this.dstDrop = 0;
    this.mode = 'idle';
    this.poseName = 'stand';
    this.phase = Math.random() * 10;
    this.t = Math.random() * 10;
    this.speed = 0;
    this.snap = 14;
    this.pop = 0;
    this.frozen = false;
    this.setPose('stand', true);
  }

  /**
   * Merge the rigid parts riding on each joint into one mesh per material: a character drops
   * from ~57 draw calls to ~25. Parts that change on their own (blinking eyes, the mouths) stay.
   */
  bake() {
    const stops = new Set(Object.values(this.j));
    if (this.eyes) stops.add(this.eyes);
    const keep = new Set([this.mouth, this.mouthO].filter(Boolean));
    this.root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4(), rel = new THREE.Matrix4();
    for (const owner of stops) {
      inv.copy(owner.matrixWorld).invert();
      const buckets = new Map(), taken = [];
      const walk = o => {
        for (const c of o.children) {
          if (stops.has(c) || keep.has(c)) continue;
          if (c.isMesh) {
            rel.multiplyMatrices(inv, c.matrixWorld);
            let g = c.geometry.clone().applyMatrix4(rel);
            for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
            if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
            if (g.index) g = g.toNonIndexed();
            const key = c.material.uuid + (c.castShadow ? 's' : '');
            if (!buckets.has(key)) buckets.set(key, { mat: c.material, cast: c.castShadow, geos: [] });
            buckets.get(key).geos.push(g);
            taken.push(c);
          }
          walk(c);
        }
      };
      walk(owner);
      if (taken.length < 2) continue;
      for (const c of taken) if (c.parent && !taken.includes(c.parent)) c.parent.remove(c);
      for (const b of buckets.values()) {
        const m = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(b.geos, false), b.mat);
        m.castShadow = b.cast;
        owner.add(m);
      }
    }
  }

  build(kind, outfit) {
    const d = this.dims;
    const look = kind === 'thief' ? outfit : kind === 'statue' ? null : LOOKS[this.lookName || kind];
    const marble = toon(0xe9e4da);
    const skin = kind === 'statue' ? marble : toon(new THREE.Color(look.skin || '#f3c19a'));
    let shirt, pants, glove, shoe;
    if (kind === 'statue') { shirt = pants = glove = shoe = marble; }
    else {
      const [pat, a, b] = look.shirt;
      shirt = pat === 'solid' ? toon(new THREE.Color(a)) : toon(0xffffff, fabric(pat, a, b));
      pants = toon(new THREE.Color(look.pants));
      glove = kind === 'thief' ? toon(look.skin ? new THREE.Color(look.skin) : 0x2b2438) : skin;
      shoe = toon(kind === 'thief' && look.skin ? new THREE.Color(look.skin) : 0x2a2433);
    }
    const J = this.j = {};
    const grp = (name, parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); J[name] = g; return g; };

    // hips
    const hips = grp('hips', this.body, 0, this.hipH, 0);
    const pelvis = part(sphere(0.19), pants); pelvis.scale.set(1.12, 0.8, 0.92); hips.add(pelvis);
    // torso
    const spine = grp('spine', hips, 0, 0.02, 0);
    const belly = look && look.belly || 1;
    const torso = part(capsule(0.215, 0.2), shirt); torso.position.y = 0.24; torso.scale.set(belly, 1, belly * 0.92); spine.add(torso);
    // head
    const head = grp('head', spine, 0, 0.56, 0);
    const neck = part(capsule(0.07, 0.06), skin, { outline: 0 }); neck.position.y = 0.02; head.add(neck);
    const skull = part(sphere(0.235, 24, 18), skin); skull.position.y = 0.2; skull.scale.set(1, 0.98, 0.95); head.add(skull);
    this.headTop = 0.42;
    if (kind !== 'statue') this.face(head, kind, look);
    // arms
    for (const s of ['L', 'R']) {
      const sx = s === 'L' ? 1 : -1;
      const sh = grp('sh' + s, spine, sx * d.shoulderX, d.shoulderY, 0);
      const ua = grp('uarm' + s, sh);
      const shoulderBall = part(sphere(0.095), shirt, { outline: 0.012 }); ua.add(shoulderBall);
      const u = part(capsule(0.08, d.upper - 0.06), shirt); u.position.y = -d.upper / 2; ua.add(u);
      const fa = grp('farm' + s, ua, 0, -d.upper, 0);
      const f = part(capsule(0.072, d.fore - 0.06), shirt); f.position.y = -d.fore / 2; fa.add(f);
      const hand = part(sphere(0.092), glove); hand.position.y = -d.fore - 0.02; hand.scale.set(0.95, 1.05, 0.9); fa.add(hand);
      J['hand' + s] = hand;
      if (kind === 'guard' && s === 'R') {
        // the night guard's flashlight, pointing along the forearm
        const torch = part(new THREE.CylinderGeometry(0.06, 0.045, 0.3, 12), toon(0x2a2a33), { outline: 0.012 });
        torch.position.y = -d.fore - 0.1; fa.add(torch);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.058, 14), new THREE.MeshBasicMaterial({ color: 0xfff6c8 }));
        lens.rotation.x = Math.PI / 2; lens.position.y = -d.fore - 0.256; fa.add(lens);
        const tip = new THREE.Object3D(); tip.position.y = -d.fore - 0.27; fa.add(tip);
        this.torchTip = tip;
      }
    }
    // legs
    for (const s of ['L', 'R']) {
      const sx = s === 'L' ? 1 : -1;
      const th = grp('thigh' + s, hips, sx * d.hipX, -0.04, 0);
      const t = part(capsule(0.105, d.thigh - 0.06), pants); t.position.y = -d.thigh / 2; th.add(t);
      const sn = grp('shin' + s, th, 0, -d.thigh, 0);
      const knee = part(sphere(0.095), pants, { outline: 0.012 }); sn.add(knee);
      const sh = part(capsule(0.092, d.shin - 0.06), pants); sh.position.y = -d.shin / 2; sn.add(sh);
      const ft = grp('foot' + s, sn, 0, -d.shin, 0);
      const foot = part(sphere(0.11), shoe); foot.scale.set(0.9, 0.6, 1.5); foot.position.set(0, -0.035, 0.05); ft.add(foot);
    }
    // a loot sack on the thief's back
    if (kind === 'thief') {
      const sack = part(sphere(0.17), toon(0xb08a5a)); sack.position.set(0, 0.28, -0.24); sack.scale.set(1, 1.05, 0.8); spine.add(sack);
      const tie = part(sphere(0.05), toon(0x8a6a44)); tie.position.set(0, 0.44, -0.22); spine.add(tie);
    }
    if (look && look.hat) this.hat(head, look.hat, look.hatColor);
    // the head group stays above the shoulders; Mixamo replacements map their bones onto these joint names
    this.quatTargets = {
      hips, spine, head, uarmL: J.uarmL, farmL: J.farmL, uarmR: J.uarmR, farmR: J.farmR,
      thighL: J.thighL, shinL: J.shinL, footL: J.footL, thighR: J.thighR, shinR: J.shinR, footR: J.footR,
    };
  }

  face(head, kind, look) {
    const eyeW = toon(0xffffff), pupil = toon(INK);
    const eyes = new THREE.Group(); eyes.position.set(0, 0.22, 0.19); head.add(eyes);
    this.eyes = eyes;
    for (const s of [-1, 1]) {
      const e = part(sphere(0.055), eyeW, { outline: 0.01, shadow: false }); e.position.set(s * 0.075, 0, 0.02); e.scale.set(1, 1.15, 0.6); eyes.add(e);
      const p = new THREE.Mesh(sphere(0.026), pupil); p.position.set(s * 0.075, -0.005, 0.052); eyes.add(p);
    }
    const nose = part(sphere(0.045), toon(new THREE.Color(look.skin || '#f3c19a').multiplyScalar(0.92)), { outline: 0.01 });
    nose.position.set(0, 0.16, 0.235); head.add(nose);
    if (kind === 'thief' && !look.skin) {
      // burglar mask: a dark band across the eyes
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.242, 0.242, 0.09, 28, 1, true), toon(0x231a33));
      band.position.y = 0.225; head.add(band);
      eyes.position.z = 0.197;
    }
    if (look.mustache) {
      const m = part(capsule(0.03, 0.13), toon(0x5a3a26), { outline: 0.008 });
      m.rotation.z = Math.PI / 2; m.position.set(0, 0.105, 0.222); head.add(m);
    }
    // mouth: a small dark smile we can swap for an "O" of surprise
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 12, Math.PI), toon(INK));
    mouth.rotation.z = Math.PI; mouth.position.set(0, 0.09, 0.224); head.add(mouth);
    const oh = new THREE.Mesh(sphere(0.03), toon(INK)); oh.scale.set(1, 1.3, 0.5); oh.position.set(0, 0.085, 0.224); oh.visible = false; head.add(oh);
    this.mouth = mouth; this.mouthO = oh;
  }

  hat(head, type, color) { head.add(buildHat(type, color)); }

  // ---- posing --------------------------------------------------------------
  /** Fill `out` (joint -> quaternion) and return the hip drop for a pose. */
  solve(pose, out) {
    const d = this.dims;
    const P = typeof pose === 'string' ? POSES[pose] : pose;
    const drop = P.drop || 0;
    qEuler(P.hips || [0, 0, 0], out.hips);
    qEuler(P.spine || [0, 0, 0], out.spine);
    qEuler(P.head || [0, 0, 0], out.head);
    const spineW = tmpQ.copy(out.hips).multiply(out.spine);
    const spineInv = tmpQ2.copy(spineW).invert();
    for (const s of ['L', 'R']) {
      const arm = P['arm' + s] || [[s === 'L' ? 0.12 : -0.12, -1, 0.02], [s === 'L' ? 0.05 : -0.05, -1, 0.12]];
      const uW = qDir(new THREE.Vector3(...arm[0]), new THREE.Quaternion());
      const faW = qDir(new THREE.Vector3(...arm[1]), new THREE.Quaternion());
      out['uarm' + s].copy(spineInv).multiply(uW);
      out['farm' + s].copy(uW.invert()).multiply(faW);
      // legs: two-bone IK from the hip joint (in character space) to the ankle target
      const sx = s === 'L' ? 1 : -1;
      const leg = P['leg' + s] || { foot: [sx * 0.13, d.ankle, 0] };
      const hipPos = v2.set(sx * d.hipX, this.hipH - drop - 0.04, 0);
      const hipsInv = new THREE.Quaternion().copy(out.hips).invert();
      // rotate the hip joint offset by the hips rotation
      const off = new THREE.Vector3(sx * d.hipX, -0.04, 0).applyQuaternion(out.hips);
      hipPos.set(off.x, this.hipH - drop + off.y, off.z);
      const foot = new THREE.Vector3(...leg.foot);
      const knee = new THREE.Vector3(...(leg.knee || [0, 0, 1]));
      const [tDir, sDir] = ik2(hipPos, foot, d.thigh, d.shin, knee);
      const tW = qDir(tDir, new THREE.Quaternion());
      const sW = qDir(sDir, new THREE.Quaternion());
      out['thigh' + s].copy(hipsInv).multiply(tW);
      out['shin' + s].copy(tW.clone().invert()).multiply(sW);
      // feet stay level, pointing where the leg points (or forward)
      let fwd;
      if (leg.foot[1] > 0.25) fwd = sDir.clone();                       // raised leg: pointed toes
      else { fwd = new THREE.Vector3(...(leg.dir || [0, 0, 1])); fwd.y = 0; if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, 1); }
      const fW = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), fwd.normalize());
      out['foot' + s].copy(sW.invert()).multiply(fW);
    }
    return drop;
  }

  setPose(name, instant = false) {
    if (typeof name === 'string' && !POSES[name]) name = 'victory'; // a Mixamo-only statue pose
    this.poseName = name;
    this.mode = 'pose';
    this.dstDrop = this.solve(name, this.dst);
    if (instant) { JOINTS.forEach(j => this.cur[j].copy(this.dst[j])); this.curDrop = this.dstDrop; this.apply(); }
    else this.pop = 1;
  }
  /** mode: 'idle' (breathing), 'walk', 'sneak', 'run', 'pose' (hold still) */
  setMode(mode, speed = 0) {
    if (mode === 'pose') return;
    if (mode === 'walk' && this.crouch) mode = 'sneak';
    this.mode = mode;
    this.speed = speed;
  }

  gait(dt) {
    // procedural walk / sneak: ankle targets on an ellipse, the rest of the body bobs along
    const sneak = this.mode === 'sneak', run = this.mode === 'run';
    const d = this.dims;
    const stride = run ? 0.95 : sneak ? 0.42 : 0.55, lift = run ? 0.24 : sneak ? 0.2 : 0.1;
    this.phase += dt * (run ? 10.5 : sneak ? 6.2 : 6.4) * Math.min(1.3, Math.max(0.6, this.speed / (run ? 5 : 2.2)));
    const P = { legL: {}, legR: {} };
    for (const s of ['L', 'R']) {
      const ph = this.phase + (s === 'L' ? 0 : Math.PI);
      const sx = s === 'L' ? 1 : -1;
      const z = Math.cos(ph) * stride * 0.5;
      const up = Math.max(0, Math.sin(ph)) * lift;
      P['leg' + s] = { foot: [sx * 0.13, d.ankle + up, z], knee: [0, 0, 1] };
    }
    const bob = Math.abs(Math.sin(this.phase)) * 0.04;
    if (run) {
      // arms pumping, leaning into it
      P.drop = 0.05 - bob;
      P.spine = [16, Math.sin(this.phase) * 9, 0];
      P.head = [-10, 0, 0];
      const sw = Math.sin(this.phase) * 0.8;
      P.armL = [[0.2, -0.75, -sw], [0.05, 0.35, 1]];
      P.armR = [[-0.2, -0.75, sw], [-0.05, 0.35, 1]];
    } else if (sneak) {
      // cartoon tiptoe: hunched, knees up, hands up like little paws
      P.drop = 0.12 - bob;
      P.spine = [24, Math.sin(this.phase) * 6, 0];
      P.head = [-18, Math.sin(this.phase * 0.5) * 22, 0];
      const sw = Math.sin(this.phase) * 0.25;
      P.armL = [[0.4, -0.35, 0.8 + sw], [0, 0.7, 0.5]];
      P.armR = [[-0.4, -0.35, 0.8 - sw], [0, 0.7, 0.5]];
    } else {
      P.drop = 0.02 - bob * 0.6;
      P.spine = [4, Math.sin(this.phase) * 5, 0];
      P.head = [0, 0, 0];
      const sw = Math.sin(this.phase) * 0.55;
      P.armL = [[0.15, -1, -sw], [0.08, -1, -sw + 0.25]];
      P.armR = [[-0.15, -1, sw], [-0.08, -1, sw + 0.25]];
    }
    this.armsFor(P);
    this.dstDrop = this.solve(P, this.dst);
  }
  /** Things the hands are busy with, whatever the legs are doing. */
  armsFor(P) {
    if (this.carry || this.hanging) { P.armL = [[0.35, 0.95, 0.08], [0.12, 1, 0]]; P.armR = [[-0.35, 0.95, 0.08], [-0.12, 1, 0]]; }
    if (this.torchTip && this.torchOn !== false) P.armR = [[-0.22, -0.5, 0.84], [-0.04, -0.12, 1]];
  }

  idle() {
    const b = Math.sin(this.t * 2.2);
    const P = this.kind === 'guard' && this.idlePose ? { ...POSES[this.idlePose] } : { ...POSES.stand };
    P.drop = (P.drop || 0) + b * 0.008;
    if (!P.armL) { P.armL = [[0.14, -1, 0.02 + b * 0.02], [0.06, -1, 0.14]]; P.armR = [[-0.14, -1, 0.02 + b * 0.02], [-0.06, -1, 0.14]]; }
    P.head = [(P.head ? P.head[0] : 0) + b * 1.5 + (this.lookPitch || 0), (P.head ? P.head[1] : 0) + (this.lookYaw || 0), P.head ? P.head[2] : 0];
    this.armsFor(P);
    this.dstDrop = this.solve(P, this.dst);
  }

  apply() {
    const T = this.quatTargets;
    JOINTS.forEach(j => T[j].quaternion.copy(this.cur[j]));
    T.hips.position.y = this.hipH - this.curDrop;
  }

  update(dt) {
    this.t += dt;
    if (this.mode === 'walk' || this.mode === 'sneak' || this.mode === 'run') this.gait(dt);
    else if (this.mode === 'idle') this.idle();
    const k = 1 - Math.exp(-dt * (this.mode === 'pose' ? this.snap : 12));
    JOINTS.forEach(j => this.cur[j].slerp(this.dst[j], k));
    this.curDrop += (this.dstDrop - this.curDrop) * k;
    this.apply();
    // a little squash and stretch when a pose lands
    if (this.pop > 0) {
      this.pop = Math.max(0, this.pop - dt * 5);
      const s = 1 + Math.sin(this.pop * Math.PI) * 0.08;
      this.body.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
    } else this.body.scale.set(1, 1, 1);
    // blink
    if (this.eyes) this.eyes.scale.y = (this.t % 3.7) < 0.12 && this.mode !== 'pose' ? 0.15 : 1;
  }

  /** Put something in the right hand (the frying pan), or empty it with null. */
  hold(obj) {
    if (this.held && this.held.parent) this.held.parent.remove(this.held);
    this.held = obj;
    if (obj) { this.j.handR.add(obj); obj.scale.setScalar(1); obj.position.set(0, -0.06, 0); }
  }

  surprised(on) { if (this.mouth) { this.mouth.visible = !on; this.mouthO.visible = on; } }

  headWorld(out) {
    this.j.head.updateWorldMatrix(true, false);
    return out.set(0, this.headTop + 0.25, 0).applyMatrix4(this.j.head.matrixWorld);
  }
}

/** Two-bone IK: returns [thighDir, shinDir] (unit vectors) from hip to ankle, bending towards `pole`. */
function ik2(hip, target, a, b, pole) {
  const toT = v3.copy(target).sub(hip);
  let dist = toT.length();
  const maxD = a + b - 1e-3;
  if (dist > maxD) { toT.multiplyScalar(maxD / dist); dist = maxD; }
  const dir = toT.clone().normalize();
  // knee angle via law of cosines
  const cosA = (a * a + dist * dist - b * b) / (2 * a * dist);
  const angA = Math.acos(Math.max(-1, Math.min(1, cosA)));
  // bend plane: component of pole perpendicular to dir
  const bend = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir)));
  if (bend.lengthSq() < 1e-6) bend.set(0, 0, 1);
  bend.normalize();
  const thighDir = dir.clone().multiplyScalar(Math.cos(angA)).add(bend.multiplyScalar(Math.sin(angA))).normalize();
  const kneePos = hip.clone().add(thighDir.clone().multiplyScalar(a));
  const shinDir = target.clone().sub(kneePos);
  if (dist >= maxD - 1e-3) shinDir.copy(dir);
  return [thighDir, shinDir.normalize()];
}
