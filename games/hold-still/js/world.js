/*
 * Builds a museum at night from a level map (see levels.js): rooms with patterned walls,
 * paintings, statues, plants, glass cases, the pedestals you can hide on, pickups,
 * the spot-lit masterpiece on its easel and the exit door. Static parts are merged per
 * material so a whole level draws in a few dozen calls.
 */
import * as THREE from './three-shim.js';
import { BufferGeometryUtils } from './three-shim.js';
import { toon, part, Mannequin, STATUE_POSES as MANNEQUIN_POSES, INK } from './rig.js';
import { thiefReady, statueGeometry, STATUE_POSES, poseLabel } from './actor.js';
import { drawFiller, drawMasterpiece, drawPlaque, drawTiles } from './art.js';
import { TILE } from './levels.js';

export const WALL_H = 3.4;
const T = TILE;

export const THEMES = {
  classic: {
    wall: '#a63a49', wallPat: ['damask', '#8a2c3a'], wains: '#5e1f2a', trim: '#e3b356', cap: '#2a1016',
    floor: ['#e7dcc6', '#bfb095', 'checker'], frame: '#d9a441', bg: 0x0a0812,
  },
  egypt: {
    wall: '#d9ad68', wallPat: ['hiero', '#8a5a34'], wains: '#2f6f8f', trim: '#ffc93c', cap: '#2c1d10',
    floor: ['#e2c793', '#c9a96f', 'checker'], frame: '#ffc93c', bg: 0x0d0a08,
  },
  modern: {
    wall: '#e9e6df', wallPat: null, wains: '#cfcac0', trim: '#2f2840', cap: '#1d1b24',
    floor: ['#cfccc4', '#9f9b92', 'concrete'], frame: '#2f2840', bg: 0x08090f,
  },
};

const C = c => new THREE.Color(c);
function canvasTex(c, repeat = null) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/** Tile centre in world coordinates. */
export const tx = c => c * T + T / 2;
export const tz = r => r * T + T / 2;

/** Merge every mesh under `group` into one mesh per material (fewer draw calls). */
export function mergeStatic(group) {
  group.updateMatrixWorld(true);
  const buckets = new Map();
  const keep = [];
  group.traverse(o => {
    if (!o.isMesh) return;
    if (o.userData.keep) { keep.push(o); return; }
    let g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (g.index) g = g.toNonIndexed();
    const key = o.material.uuid;
    if (!buckets.has(key)) buckets.set(key, { mat: o.material, geos: [], shadow: false, receive: false });
    const b = buckets.get(key);
    b.geos.push(g);
    b.shadow = b.shadow || o.castShadow;
    b.receive = b.receive || o.receiveShadow;
  });
  const out = new THREE.Group();
  for (const b of buckets.values()) {
    const merged = BufferGeometryUtils.mergeGeometries(b.geos, false);
    if (!merged) continue;
    const m = new THREE.Mesh(merged, b.mat);
    m.castShadow = b.shadow; m.receiveShadow = b.receive;
    out.add(m);
  }
  keep.forEach(o => { o.matrix.copy(o.matrixWorld); o.matrix.decompose(o.position, o.quaternion, o.scale); out.add(o); });
  return out;
}

/** A flat fan on the floor; game.js reshapes it every frame to show what a guard or camera can see. */
export function viewFan(color, opacity, segments = 28) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((segments + 2) * 3), 3));
  const idx = [];
  for (let i = 1; i <= segments; i++) idx.push(0, i, i + 1);
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }));
  m.frustumCulled = false;
  m.renderOrder = 3;
  m.userData.segments = segments;
  return m;
}

function textPlate(text, bg, fg, w = 512, h = 128) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  x.strokeStyle = fg; x.lineWidth = 10; x.strokeRect(8, 8, w - 16, h - 16);
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  let size = h * 0.55; x.font = `${size}px "Lilita One", sans-serif`;
  while (x.measureText(text).width > w - 50 && size > 16) { size -= 2; x.font = `${size}px "Lilita One", sans-serif`; }
  x.fillText(text, w / 2, h / 2 + 4);
  return c;
}

export function buildWorld(level, { silhouettes }) {
  const Th = THEMES[level.theme] || THEMES.classic;
  const { grid, W, H } = level;
  const at = (c, r) => (r < 0 || r >= H || c < 0 || c >= W ? '#' : grid[r][c]);
  const isWall = (c, r) => at(c, r) === '#';
  const root = new THREE.Group();
  const statics = new THREE.Group();
  const rand = rng(level.n * 31 + 7);

  // ---- floor -----------------------------------------------------------------
  const floorTex = canvasTex(drawTiles(Th.floor[0], Th.floor[1], Th.floor[2]), [W, H]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W * T, H * T), toon(0xffffff, floorTex));
  floor.rotation.x = -Math.PI / 2; floor.position.set(W * T / 2, 0, H * T / 2); floor.receiveShadow = true; floor.userData.keep = true;
  root.add(floor);

  // ---- walls: only the faces you can see, with wallpaper, wainscot, trim and a dark top ----------
  const wallMat = Th.wallPat ? toon(0xffffff, canvasTex(drawTiles(Th.wall, Th.wallPat[1], Th.wallPat[0]), [1, 1])) : toon(C(Th.wall));
  const wainsMat = toon(C(Th.wains)), trimMat = toon(C(Th.trim)), capMat = new THREE.MeshBasicMaterial({ color: C(Th.cap) });
  const upperH = WALL_H - 1.1;
  const faceGeo = new THREE.PlaneGeometry(T, upperH), wainsGeo = new THREE.PlaneGeometry(T, 1.1);
  const trimGeo = new THREE.BoxGeometry(T, 0.1, 0.08), capGeo = new THREE.PlaneGeometry(T, T);
  const DIRS = [[0, 1, 0], [0, -1, Math.PI], [1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2]]; // [dc, dr, rotation to face the neighbour]
  const faces = []; // wall faces looking into the museum, for paintings, lamps and cameras
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    if (!isWall(c, r)) continue;
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.rotation.x = -Math.PI / 2; cap.position.set(tx(c), WALL_H, tz(r)); statics.add(cap);
    for (const [dc, dr, rot] of DIRS) {
      const nc = c + dc, nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= W || nr >= H || isWall(nc, nr)) continue;
      const x = tx(c) + dc * T / 2, z = tz(r) + dr * T / 2;
      const up = new THREE.Mesh(faceGeo, wallMat); up.position.set(x, 1.1 + upperH / 2, z); up.rotation.y = rot; up.receiveShadow = true; statics.add(up);
      const lo = new THREE.Mesh(wainsGeo, wainsMat); lo.position.set(x, 0.55, z); lo.rotation.y = rot; lo.receiveShadow = true; statics.add(lo);
      const tr = new THREE.Mesh(trimGeo, trimMat); tr.position.set(x + dc * 0.04, 1.12, z + dr * 0.04); tr.rotation.y = rot; statics.add(tr);
      const tr2 = new THREE.Mesh(trimGeo, trimMat); tr2.position.set(x + dc * 0.04, WALL_H - 0.06, z + dr * 0.04); tr2.rotation.y = rot; statics.add(tr2);
      faces.push({ c, r, dc, dr, rot, x, z });
    }
  }

  // ---- paintings and wall lamps ------------------------------------------------
  const pool = [0, 1, 2, 3, 4, 5].map(i => toon(0xffffff, canvasTex(drawFiller(level.theme === 'egypt' ? 'egypt' : level.theme, level.n * 10 + i))));
  const frameMat = toon(C(Th.frame));
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd98a });
  const camTiles = new Set(level.cams.map(k => `${k.at[0]},${k.at[1]}`));
  const nearExit = f => Math.abs(f.c - level.start[0]) + Math.abs(f.r - level.start[1]) <= 1;
  faces.forEach((f, i) => {
    if (camTiles.has(`${f.c},${f.r}`) || nearExit(f)) return;
    const roll = rand();
    if (roll < 0.42) {
      const pw = 1.15 + rand() * 0.25, ph = 0.85 + rand() * 0.3;
      const fr = part(new THREE.BoxGeometry(pw + 0.18, ph + 0.18, 0.07), frameMat, { outline: 0.015, shadow: false });
      fr.position.set(f.x + f.dc * 0.04, 2.15, f.z + f.dr * 0.04); fr.rotation.y = f.rot; statics.add(fr);
      const pic = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), pool[Math.floor(rand() * pool.length)]);
      pic.position.set(f.x + f.dc * 0.08, 2.15, f.z + f.dr * 0.08); pic.rotation.y = f.rot; statics.add(pic);
    } else if (roll < 0.58) {
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.26, 10), lampMat);
      lamp.position.set(f.x + f.dc * 0.14, 2.55, f.z + f.dr * 0.14); statics.add(lamp);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.16), trimMat);
      arm.position.set(f.x + f.dc * 0.07, 2.42, f.z + f.dr * 0.07); arm.rotation.y = f.rot; statics.add(arm);
    }
  });

  // ---- props ------------------------------------------------------------------
  const marble = toon(0xe9e4da), plinthMat = toon(0xd8d1c4), potMat = toon(0xb5653a), leafMat = toon(0x3f8f4a), leafMat2 = toon(0x58ad5a);
  const caseMat = toon(0x3a3440), goldMat = toon(0xf0b93a);
  const glassMat = new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.22, depthWrite: false });
  const benchMat = toon(0x6b4630);
  const spots = [], stones = [], loot = [], benches = [];
  const plaqueTex = {};
  const gemGeo = new THREE.OctahedronGeometry(0.22, 0), gemMats = [0x5ee0ff, 0xff5ea8, 0x7dff7a, 0xffd23c].map(c => new THREE.MeshToonMaterial({ color: c, emissive: c, emissiveIntensity: 0.45 }));
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const ch = grid[r][c], x = tx(c), z = tz(r);
    if (ch === 'O') {
      const pl = part(new THREE.BoxGeometry(1.15, 0.9, 1.15), plinthMat, { outline: 0.02 }); pl.position.set(x, 0.45, z); pl.castShadow = true; statics.add(pl);
      // a marble statue of... the thief himself, in one of the poses (or the mannequin as a fallback)
      let st;
      if (thiefReady()) st = part(statueGeometry(STATUE_POSES[Math.floor(rand() * STATUE_POSES.length)]), marble, { outline: 0.016 });
      else { const m = new Mannequin('statue'); m.setPose(MANNEQUIN_POSES[Math.floor(rand() * MANNEQUIN_POSES.length)], true); st = m.root; }
      st.position.set(x, 0.9, z); st.rotation.y = [0, Math.PI / 2, -Math.PI / 2, Math.PI][Math.floor(rand() * 4)];
      st.traverse(o => { if (o.isMesh && o.material.side !== THREE.BackSide) o.castShadow = true; });
      statics.add(st);
    } else if (ch === 'p') {
      const pot = part(new THREE.CylinderGeometry(0.42, 0.32, 0.7, 14), potMat); pot.position.set(x, 0.35, z); pot.castShadow = true; statics.add(pot);
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2 + rand(), rr = i ? 0.35 : 0;
        const leaf = part(new THREE.IcosahedronGeometry(0.42 + rand() * 0.15, 0), i % 2 ? leafMat : leafMat2, { outline: 0.02 });
        leaf.position.set(x + Math.cos(a) * rr, 1.15 + rand() * 0.6 + (i ? 0 : 0.5), z + Math.sin(a) * rr); leaf.castShadow = true; statics.add(leaf);
      }
    } else if (ch === 'C') {
      const base = part(new THREE.BoxGeometry(1.3, 0.95, 1.3), caseMat, { outline: 0.02 }); base.position.set(x, 0.475, z); base.castShadow = true; statics.add(base);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.85, 1.2), glassMat); glass.position.set(x, 1.38, z); glass.renderOrder = 4; glass.userData.keep = true; root.add(glass);
      const pts = [[0, 0], [0.16, 0.02], [0.2, 0.2], [0.11, 0.38], [0.08, 0.5], [0.15, 0.56], [0, 0.56]].map(([a, b]) => new THREE.Vector2(a, b));
      const vase = part(new THREE.LatheGeometry(pts, 14), goldMat, { outline: 0.012 }); vase.position.set(x, 0.96, z); statics.add(vase);
    } else if (ch === 'b') {
      benches.push({ x, z });
      const seat = part(new THREE.BoxGeometry(1.6, 0.14, 0.6), benchMat); seat.position.set(x, 0.48, z); seat.castShadow = true; statics.add(seat);
      for (const s of [-1, 1]) { const leg = part(new THREE.BoxGeometry(0.12, 0.42, 0.5), benchMat, { outline: 0.01 }); leg.position.set(x + s * 0.65, 0.21, z); statics.add(leg); }
    }
  }
  // pedestals you can hide on, each with a sign showing the pose to strike
  const pedMat = toon(0xf1ece2), standMat = toon(0x4a3a2a);
  level.spots.forEach(sp => {
    const x = tx(sp.c), z = tz(sp.r);
    const ped = part(new THREE.CylinderGeometry(0.66, 0.74, 0.26, 28), pedMat, { outline: 0.025 }); ped.position.set(x, 0.13, z); ped.receiveShadow = true; statics.add(ped);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.03, 6, 32), trimMat); ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.27, z); statics.add(ring);
    if (!plaqueTex[sp.pose]) plaqueTex[sp.pose] = toon(0xffffff, canvasTex(drawPlaque(poseLabel(sp.pose), silhouettes[sp.pose], level.theme)));
    const post = part(new THREE.BoxGeometry(0.07, 0.8, 0.07), standMat, { outline: 0.01 }); post.position.set(x + 0.95, 0.4, z + 0.55); statics.add(post);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.39), plaqueTex[sp.pose]);
    board.position.set(x + 0.95, 0.88, z + 0.58); board.rotation.x = -0.5; statics.add(board);
    const back = part(new THREE.BoxGeometry(0.66, 0.43, 0.03), standMat, { outline: 0.01 }); back.position.set(x + 0.95, 0.875, z + 0.565); back.rotation.x = -0.5; statics.add(back);
    spots.push({ ...sp, x, z });
  });
  // stones to throw: a little pile that sparkles
  const stoneMat = toon(0x8f8a99), stoneGeo = new THREE.DodecahedronGeometry(0.12, 0);
  level.stones.forEach(([c, r]) => {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) { const s = part(stoneGeo, stoneMat, { outline: 0.012 }); s.position.set((i - 1) * 0.16, 0.1, (i % 2) * 0.12); s.rotation.set(i, i * 2, 0); g.add(s); }
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 24), new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.5, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; g.add(ring); g.userData.ring = ring;
    g.position.set(tx(c), 0, tz(r)); root.add(g);
    stones.push({ x: tx(c), z: tz(r), mesh: g, taken: false });
  });
  level.loot.forEach(([c, r], i) => {
    const g = new THREE.Group();
    const gem = part(gemGeo, gemMats[i % gemMats.length], { outline: 0.015 }); gem.scale.set(1, 1.4, 1); g.add(gem);
    g.position.set(tx(c), 0.75, tz(r)); root.add(g);
    loot.push({ x: tx(c), z: tz(r), mesh: g, taken: false });
  });

  // ---- the masterpiece on its easel, under a spotlight ----------------------------
  const [mc, mr] = level.targetTile;
  const mx = tx(mc), mz = tz(mr);
  const wood = toon(0x7a4a2a);
  for (const [lx, rz, rx] of [[-0.45, 0.1, 0.08], [0.45, 0.1, 0.08], [0, -0.35, -0.3]]) {
    const leg = part(new THREE.BoxGeometry(0.08, 2.3, 0.08), wood, { outline: 0.012 });
    leg.position.set(mx + lx, 1.1, mz + rz); leg.rotation.set(rx, 0, -lx * 0.12); leg.castShadow = true; statics.add(leg);
  }
  const ledge = part(new THREE.BoxGeometry(1.3, 0.08, 0.2), wood, { outline: 0.012 }); ledge.position.set(mx, 0.86, mz + 0.18); statics.add(ledge);
  const target = new THREE.Group();
  const tw = 1.05, th = 1.32;
  const canvas = new THREE.Mesh(new THREE.PlaneGeometry(tw, th), new THREE.MeshBasicMaterial({ map: canvasTex(drawMasterpiece(level.target.id)) }));
  canvas.position.z = 0.05; target.add(canvas);
  target.add(part(new THREE.BoxGeometry(tw + 0.24, th + 0.24, 0.08), toon(0xe8b84a), { outline: 0.02 }));
  target.position.set(mx, 0.9 + th / 2 + 0.12, mz + 0.2); target.rotation.x = -0.08;
  root.add(target);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshBasicMaterial({ map: canvasTex(textPlate(level.target.name, '#e8c26a', INK)) }));
  plate.position.set(mx, 0.62, mz + 0.62); plate.rotation.x = -0.35; statics.add(plate);
  const masterLight = new THREE.SpotLight(0xffd9a0, 60, 9, 0.42, 0.5, 1.4);
  masterLight.position.set(mx, WALL_H + 1.2, mz + 1.6); masterLight.target.position.set(mx, 1.2, mz);
  root.add(masterLight, masterLight.target);
  const glow = new THREE.Mesh(new THREE.ConeGeometry(1.25, WALL_H + 1, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  glow.position.set(mx, (WALL_H + 1) / 2, mz + 0.4); root.add(glow);

  // ---- the exit: an open door with a green sign -------------------------------------
  const [sc, sr] = level.start;
  const ex = tx(sc), ez = tz(sr) + T / 2;
  const doorFrame = toon(0x3a2a22);
  for (const s of [-1, 1]) { const jamb = part(new THREE.BoxGeometry(0.2, 2.7, 0.35), doorFrame); jamb.position.set(ex + s * 0.9, 1.35, ez); statics.add(jamb); }
  const lintel = part(new THREE.BoxGeometry(2, 0.22, 0.35), doorFrame); lintel.position.set(ex, 2.75, ez); statics.add(lintel);
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.65), new THREE.MeshBasicMaterial({ color: 0x050407 }));
  dark.position.set(ex, 1.33, ez + 0.1); dark.rotation.y = Math.PI; statics.add(dark);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.32), new THREE.MeshBasicMaterial({ map: canvasTex(textPlate('EXIT', '#1f9d55', '#eafff1', 256, 80)) }));
  sign.position.set(ex, 3.05, ez - 0.2); sign.rotation.y = Math.PI; root.add(sign);
  const exitPad = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.75, 32), new THREE.MeshBasicMaterial({ color: 0x3dff8a, transparent: true, opacity: 0.0, depthWrite: false }));
  exitPad.rotation.x = -Math.PI / 2; exitPad.position.set(tx(sc), 0.03, tz(sr)); root.add(exitPad);

  // ---- light: cold moonlight, a little warm fill --------------------------------------
  const hemi = new THREE.HemisphereLight(0x7f90ff, 0x241a2c, 0.8);
  root.add(hemi);
  const moon = new THREE.DirectionalLight(0x9fb0ff, 0.85);
  const lowPower = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  moon.castShadow = true;
  moon.shadow.mapSize.set(lowPower ? 1024 : 2048, lowPower ? 1024 : 2048);
  const sc2 = moon.shadow.camera; sc2.left = -16; sc2.right = 16; sc2.top = 16; sc2.bottom = -16; sc2.near = 1; sc2.far = 50;
  moon.shadow.bias = -0.0006;
  root.add(moon, moon.target);

  root.add(mergeStatic(statics));

  return {
    root, spots, stones, loot, benches, target, glow, masterLight, hemi, moon, exitPad,
    targetPos: new THREE.Vector3(mx, 0, mz + 0.9), exitPos: new THREE.Vector3(tx(sc), 0, tz(sr)),
    theme: Th,
    follow(x, z) { moon.position.set(x - 8, 18, z + 6); moon.target.position.set(x, 0, z); },
    update(dt, t) {
      for (const s of stones) if (!s.taken) { s.mesh.userData.ring.scale.setScalar(1 + Math.sin(t * 3) * 0.12); }
      for (const l of loot) if (!l.taken) { l.mesh.rotation.y = t * 2 + l.x; l.mesh.position.y = 0.75 + Math.sin(t * 2.5 + l.z) * 0.08; }
      glow.material.opacity = 0.08 + Math.sin(t * 2) * 0.015;
    },
    dispose() {
      root.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material && o.material.map && o.material.map.isCanvasTexture) o.material.map.dispose();
      });
    },
  };
}
