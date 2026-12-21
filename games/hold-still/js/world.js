/*
 * Builds one museum hall for a level: floor, walls, paintings, statues, rope barriers,
 * the statue pedestals you can hide on, coins and the masterpiece at the far end.
 * The hall runs from z = +4 (entrance) towards negative z; the path is the line x = 0.
 */
import * as THREE from './vendor/three.min.js';
import { BufferGeometryUtils } from './vendor/three.min.js';
import { toon, part, Mannequin, POSES, STATUE_POSES, INK } from './rig.js';
import { drawFiller, drawMasterpiece, drawPlaque, drawTiles } from './art.js';

export const HALL_W = 10, WALL_H = 5.4, PATH_X = 0;

export const THEMES = {
  classic: {
    name: 'Grand Gallery', wall: '#a63a49', wallPat: ['damask', '#8a2c3a'], wains: '#5e1f2a', trim: '#e3b356',
    floor: ['#efe6d4', '#cbbda3', 'checker'], runner: '#b3303d', ceiling: '#3a1a22', sky: 0xfff1dc, ground: 0x6a4a40, fog: 0x2a1218, frame: '#d9a441',
  },
  egypt: {
    name: 'Desert Wing', wall: '#e2b874', wallPat: ['hiero', '#8a5a34'], wains: '#2f6f8f', trim: '#ffc93c',
    floor: ['#ecd39f', '#d1b37a', 'checker'], runner: '#2f6f8f', ceiling: '#4a3420', sky: 0xfff2d0, ground: 0x7a5a30, fog: 0x3a2814, frame: '#ffc93c',
  },
  modern: {
    name: 'Modern Wing', wall: '#f4f2ec', wallPat: null, wains: '#dedad2', trim: '#2f2840',
    floor: ['#d8d5cd', '#a7a39a', 'concrete'], runner: null, ceiling: '#e6e3dc', sky: 0xffffff, ground: 0x9a968e, fog: 0xbfbcb4, frame: '#2f2840',
  },
  night: {
    name: 'Night Shift', wall: '#3a3f7a', wallPat: ['damask', '#2c3066'], wains: '#22264f', trim: '#b8c2ff',
    floor: ['#5a5f8a', '#474b75', 'checker'], runner: '#5a2a5a', ceiling: '#0c0e24', sky: 0x7f8aff, ground: 0x1a1c3a, fog: 0x080a1c, frame: '#b8c2ff',
  },
};

function canvasTex(c, repeat = null) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
const C = c => new THREE.Color(c);

/** Merge every mesh under `group` into one mesh per material (fewer draw calls). */
export function mergeStatic(group) {
  group.updateMatrixWorld(true);
  const buckets = new Map();
  const keep = [];
  group.traverse(o => {
    if (!o.isMesh || o.userData.keep) return;
    const g = o.geometry.index ? o.geometry.clone() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const nonIndexed = g.index ? g.toNonIndexed() : g;
    const key = o.material.uuid;
    if (!buckets.has(key)) buckets.set(key, { mat: o.material, geos: [], shadow: false, receive: false });
    const b = buckets.get(key);
    b.geos.push(nonIndexed);
    b.shadow = b.shadow || o.castShadow;
    b.receive = b.receive || o.receiveShadow;
  });
  group.traverse(o => { if (o.isMesh && o.userData.keep) keep.push(o); });
  const out = new THREE.Group();
  for (const b of buckets.values()) {
    const merged = BufferGeometryUtils.mergeGeometries(b.geos, false);
    if (!merged) continue;
    const m = new THREE.Mesh(merged, b.mat);
    m.castShadow = b.shadow; m.receiveShadow = b.receive;
    out.add(m);
  }
  keep.forEach(o => { o.updateMatrixWorld(true); o.matrix.copy(o.matrixWorld); o.matrix.decompose(o.position, o.quaternion, o.scale); out.add(o); });
  return out;
}

/** A statue (marble mannequin) baked into plain meshes. */
function bakedStatue(pose, x, z, rotY, plinthH) {
  const m = new Mannequin('statue');
  m.setPose(pose, true);
  m.root.position.set(x, plinthH, z);
  m.root.rotation.y = rotY;
  m.root.updateMatrixWorld(true);
  return m.root;
}

export function buildWorld(level, { silhouettes }) {
  const T = THEMES[level.theme] || THEMES.classic;
  const L = level.length;
  const root = new THREE.Group();
  const statics = new THREE.Group();
  const zStart = 5, zEnd = -L - 2;
  const len = zStart - zEnd, midZ = (zStart + zEnd) / 2;
  const hw = HALL_W / 2;

  // floor
  const floorTex = canvasTex(drawTiles(T.floor[0], T.floor[1], T.floor[2]), [HALL_W / 2, len / 2]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, len), toon(0xffffff, floorTex));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, midZ); floor.receiveShadow = true; floor.userData.keep = true;
  statics.add(floor);
  if (T.runner) {
    const run = new THREE.Mesh(new THREE.PlaneGeometry(2.3, len), toon(C(T.runner)));
    run.rotation.x = -Math.PI / 2; run.position.set(0, 0.006, midZ); run.receiveShadow = true;
    statics.add(run);
    for (const s of [-1, 1]) {
      const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.12, len), toon(C(T.trim)));
      edge.rotation.x = -Math.PI / 2; edge.position.set(s * 1.1, 0.008, midZ); statics.add(edge);
    }
  }
  // walls with a patterned upper part, wainscot and trims
  const wallMat = T.wallPat ? toon(0xffffff, canvasTex(drawTiles(T.wall, T.wallPat[1], T.wallPat[0]), [len / 2.2, WALL_H / 2.2])) : toon(C(T.wall));
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(len, WALL_H), wallMat);
    w.position.set(s * hw, WALL_H / 2, midZ); w.rotation.y = -s * Math.PI / 2; w.receiveShadow = true; w.userData.keep = true;
    statics.add(w);
    const wa = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.1, len), toon(C(T.wains)));
    wa.position.set(s * (hw - 0.07), 0.55, midZ); statics.add(wa);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, len), toon(C(T.trim)));
    rail.position.set(s * (hw - 0.1), 1.12, midZ); statics.add(rail);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, len), toon(C(T.trim)));
    crown.position.set(s * (hw - 0.18), WALL_H - 0.15, midZ); statics.add(crown);
    // pilasters
    for (let z = zStart - 1; z > zEnd + 1; z -= 6) {
      const p = part(new THREE.BoxGeometry(0.5, WALL_H, 0.6), toon(C(T.wains)), { outline: 0.02, shadow: false });
      p.position.set(s * (hw - 0.2), WALL_H / 2, z); statics.add(p);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.25, 0.8), toon(C(T.trim)));
      cap.position.set(s * (hw - 0.3), WALL_H - 0.5, z); statics.add(cap);
    }
  }
  // end wall and entrance wall
  for (const [z, face] of [[zEnd, 1], [zStart, -1]]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, WALL_H), wallMat.clone());
    if (w.material.map) { w.material.map = w.material.map.clone(); w.material.map.repeat.set(HALL_W / 2.2, WALL_H / 2.2); w.material.map.needsUpdate = true; }
    w.position.set(0, WALL_H / 2, z); if (face < 0) w.rotation.y = Math.PI; w.userData.keep = true; w.receiveShadow = true;
    statics.add(w);
    const wa = new THREE.Mesh(new THREE.BoxGeometry(HALL_W, 1.1, 0.14), toon(C(T.wains)));
    wa.position.set(0, 0.55, z + face * 0.07); statics.add(wa);
  }
  // ceiling
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, len), toon(C(T.ceiling)));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, WALL_H, midZ); statics.add(ceil);
  // skylights / lamps along the ceiling
  for (let z = zStart - 3; z > zEnd + 1; z -= 6) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 1.4), new THREE.MeshBasicMaterial({ color: level.theme === 'night' ? 0x6a74c8 : 0xfff6dc }));
    lamp.position.set(0, WALL_H - 0.05, z); statics.add(lamp);
  }

  // rope barriers along the path
  const postMat = toon(C(T.trim)), ropeMat = toon(C(level.theme === 'modern' ? '#2f2840' : '#c8343f'));
  const posts = [];
  for (let z = zStart - 2; z > zEnd + 3.5; z -= 3) posts.push(z);
  for (const s of [-1, 1]) {
    posts.forEach((z, i) => {
      const p = part(new THREE.CylinderGeometry(0.05, 0.05, 0.95, 10), postMat, { outline: 0.015 }); p.position.set(s * 1.75, 0.48, z); statics.add(p);
      const b = part(new THREE.CylinderGeometry(0.18, 0.2, 0.06, 16), postMat, { outline: 0.015 }); b.position.set(s * 1.75, 0.03, z); statics.add(b);
      const t = part(new THREE.SphereGeometry(0.08, 12, 8), postMat, { outline: 0.012 }); t.position.set(s * 1.75, 0.98, z); statics.add(t);
      if (i < posts.length - 1) {
        const z2 = posts[i + 1];
        const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(s * 1.75, 0.9, z), new THREE.Vector3(s * 1.75, 0.55, (z + z2) / 2), new THREE.Vector3(s * 1.75, 0.9, z2));
        statics.add(part(new THREE.TubeGeometry(curve, 12, 0.035, 6), ropeMat, { outline: 0.012 }));
      }
    });
  }

  // wall decor: paintings and statues on plinths, alternating
  const paintings = [];
  const plinthMat = toon(level.theme === 'modern' ? 0xfbfbf8 : 0xe9e4da);
  let k = 0;
  for (let z = zStart - 3.5; z > zEnd + 4; z -= 4.2, k++) {
    for (const s of [-1, 1]) {
      const kind = (k + (s > 0 ? 1 : 0)) % 3;
      if (kind !== 2) {
        const pw = 2.1 + ((k * 7 + s) % 3) * 0.3, ph = pw * 0.75;
        const tex = canvasTex(drawFiller(level.theme, (level.seed || 0) + k * 2 + (s > 0 ? 1 : 0)));
        const pic = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: tex }));
        pic.position.set(s * (hw - 0.14), 2.6, z); pic.rotation.y = -s * Math.PI / 2; pic.userData.keep = true;
        statics.add(pic);
        paintings.push(pic);
        const frame = part(new THREE.BoxGeometry(0.1, ph + 0.3, pw + 0.3), toon(C(T.frame)), { outline: 0.02, shadow: false });
        frame.position.set(s * (hw - 0.06), 2.6, z); statics.add(frame);
      } else {
        const ph = 0.9;
        const pl = part(new THREE.BoxGeometry(0.9, ph, 0.9), plinthMat, { outline: 0.02 }); pl.position.set(s * (hw - 1.1), ph / 2, z); statics.add(pl);
        const top = part(new THREE.BoxGeometry(1.0, 0.1, 1.0), plinthMat, { outline: 0.02 }); top.position.set(s * (hw - 1.1), ph + 0.05, z); statics.add(top);
        const pose = STATUE_POSES[(k * 3 + (s > 0 ? 1 : 0) + (level.seed || 0)) % STATUE_POSES.length];
        statics.add(bakedStatue(pose, s * (hw - 1.1), z, -s * Math.PI / 2 + (s > 0 ? 0.25 : -0.25), ph + 0.1));
      }
    }
  }

  // the masterpiece on the end wall
  const tw = 2.2, th = 2.75;
  const target = new THREE.Group();
  const canvas = new THREE.Mesh(new THREE.PlaneGeometry(tw, th), new THREE.MeshBasicMaterial({ map: canvasTex(drawMasterpiece(level.target.id)) }));
  canvas.position.z = 0.07; target.add(canvas);
  const tframe = part(new THREE.BoxGeometry(tw + 0.5, th + 0.5, 0.12), toon(0xe8b84a), { outline: 0.03 });
  target.add(tframe);
  const inner = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.16, th + 0.16, 0.13), toon(0xa8741f)); target.add(inner);
  target.position.set(0, 2.5, zEnd + 0.1);
  root.add(target);
  // a pale rectangle stays on the wall when the painting is gone
  const ghost = new THREE.Group();
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(tw + 0.5, th + 0.5), toon(C(T.wall).offsetHSL(0, -0.25, 0.22)));
  ghost.add(patch);
  const nail = part(new THREE.SphereGeometry(0.05, 8, 6), toon(0x5a5a66), { outline: 0.015 });
  nail.position.set(0, th / 2 + 0.05, 0.04); ghost.add(nail);
  const string = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.5, 0.01), toon(0x3a2a22));
  string.position.set(0, th / 2 - 0.2, 0.03); string.rotation.z = 0.06; ghost.add(string);
  ghost.position.set(0, 2.5, zEnd + 0.02); ghost.visible = false; root.add(ghost);
  // spotlight glow on the masterpiece
  const glow = new THREE.Mesh(new THREE.ConeGeometry(2.4, WALL_H - 0.4, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  glow.position.set(0, (WALL_H - 0.4) / 2, zEnd + 1.6); root.add(glow);
  // velvet rope with a stand in front of it
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshBasicMaterial({ map: canvasTex(nameplate(level.target.name)) }));
  sign.position.set(0, 0.95, zEnd + 0.12); root.add(sign);

  // pedestals (where you can pretend to be a statue)
  const spots = level.spots.map(sp => {
    const g = new THREE.Group();
    g.position.set(PATH_X, 0, sp.z);
    const base = part(new THREE.CylinderGeometry(0.62, 0.7, 0.22, 28), plinthMat, { outline: 0.02 });
    base.position.y = 0.11; base.receiveShadow = true; g.add(base);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 6, 32), toon(C(T.trim)));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.22; g.add(ring);
    // plaque on a little lectern, readable from behind the thief
    const lect = part(new THREE.CylinderGeometry(0.04, 0.05, 0.75, 8), postMat, { outline: 0.012 }); lect.position.set(0.95, 0.38, 0.55); g.add(lect);
    const plq = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.45), new THREE.MeshBasicMaterial({ map: canvasTex(drawPlaque(POSES[sp.pose].label, silhouettes[sp.pose], level.theme)) }));
    plq.position.set(0.95, 0.82, 0.58); plq.rotation.x = -0.75; plq.rotation.y = 0.18; g.add(plq);
    const back = part(new THREE.BoxGeometry(0.78, 0.5, 0.04), postMat, { outline: 0.012 }); back.position.set(0.95, 0.81, 0.56); back.rotation.copy(plq.rotation); g.add(back);
    root.add(g);
    return { ...sp, group: g, ring };
  });

  // coins
  const coinGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.045, 20).rotateX(Math.PI / 2);
  const coinMat = toon(0xffc93c);
  const coins = level.coins.map(z => {
    const m = part(coinGeo, coinMat, { outline: 0.015 });
    m.position.set(PATH_X, 0.95, z);
    root.add(m);
    return { mesh: m, z, taken: false };
  });

  // lights
  const hemi = new THREE.HemisphereLight(T.sky, T.ground, level.theme === 'night' ? 1.1 : 1.6);
  root.add(hemi);
  const sun = new THREE.DirectionalLight(level.theme === 'night' ? 0x9aa6ff : 0xfff4e0, level.theme === 'night' ? 1.3 : 2.1);
  sun.position.set(3, 12, 5);
  sun.castShadow = true;
  const lowPower = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  sun.shadow.mapSize.set(lowPower ? 512 : 1024, lowPower ? 512 : 1024); // phones: cheaper shadows
  const sc = sun.shadow.camera; sc.left = -7; sc.right = 7; sc.top = 9; sc.bottom = -9; sc.near = 1; sc.far = 30;
  sun.shadow.bias = -0.0008;
  root.add(sun); root.add(sun.target);

  const merged = mergeStatic(statics);
  root.add(merged);

  return {
    root, spots, coins, target, ghost, glow, sun, theme: T, paintings,
    zStart, zEnd, stealZ: zEnd + 2.6, length: L,
    /** keep the shadow camera around the action */
    follow(z) { sun.position.set(3, 12, z + 5); sun.target.position.set(0, 0, z - 2); },
    update(dt, t) {
      for (const c of coins) if (!c.taken) c.mesh.rotation.y = t * 3 + c.z;
      glow.material.opacity = 0.1 + Math.sin(t * 2) * 0.02;
    },
    dispose() {
      root.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material && o.material.map && o.material.map.isCanvasTexture) o.material.map.dispose();
      });
    },
  };
}

function nameplate(name) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#e8c26a'; x.fillRect(0, 0, 512, 128);
  x.strokeStyle = INK_HEX; x.lineWidth = 12; x.strokeRect(6, 6, 500, 116);
  x.fillStyle = INK_HEX; x.textAlign = 'center'; x.textBaseline = 'middle';
  let size = 46; x.font = `${size}px "Lilita One", sans-serif`;
  while (x.measureText(name).width > 470 && size > 20) { size -= 2; x.font = `${size}px "Lilita One", sans-serif`; }
  x.fillText(name, 256, 66);
  return c;
}
const INK_HEX = '#231a33';
