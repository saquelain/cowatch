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
import { TILE, sofaYaw, links, ventAxis, PIPE } from './levels.js';

export const WALL_H = 3.4;
export const PIPE_Y = 3.02;   // height of the overhead pipes the thief can hang from
const T = TILE;

export const THEMES = {
  classic: {
    wall: '#a63a49', wallPat: ['damask', '#8a2c3a'], wains: '#5e1f2a', trim: '#e3b356', cap: '#2a1016',
    floor: ['#e7dcc6', '#bfb095', 'checker'], frame: '#d9a441', bg: 0x0a0812, sofa: '#7a2f4a',
  },
  egypt: {
    wall: '#d9ad68', wallPat: ['hiero', '#8a5a34'], wains: '#2f6f8f', trim: '#ffc93c', cap: '#2c1d10',
    floor: ['#e2c793', '#c9a96f', 'checker'], frame: '#ffc93c', bg: 0x0d0a08, sofa: '#2f6f8f',
  },
  modern: {
    wall: '#e9e6df', wallPat: null, wains: '#cfcac0', trim: '#2f2840', cap: '#1d1b24',
    floor: ['#cfccc4', '#9f9b92', 'concrete'], frame: '#2f2840', bg: 0x08090f, sofa: '#4a5a78',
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
  const blocksFace = (c, r) => at(c, r) === '#' || at(c, r) === 'V';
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
      if (nc < 0 || nr < 0 || nc >= W || nr >= H || blocksFace(nc, nr)) continue;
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
  const sofaMat = toon(C(Th.sofa)), cushionMat = toon(C(Th.sofa).multiplyScalar(1.25));
  const crateMat = toon(0xb5874f), crateMat2 = toon(0xc99a5c), crateBand = toon(0x6e5030);
  const panMat = toon(0x34343c), brassMat = toon(0xe0b04a), ropeMat = toon(0xb3233a), pipeMat = toon(0x8f96a3);
  const ROPE_LINK = new Set(['r', '#']), PIPE_LINK = new Set([...PIPE, '#']);
  const laserMat = new THREE.MeshBasicMaterial({ color: 0xff2a3a, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
  const laserGlow = new THREE.MeshBasicMaterial({ color: 0xff2a3a, transparent: true, opacity: 0.13, depthWrite: false });
  const ventDark = new THREE.MeshBasicMaterial({ color: 0x0b0a10 });
  const jewelGold = new THREE.MeshToonMaterial({ color: 0xf6c444, emissive: 0x6a4a00 });
  const gemColors = [0x5ee0ff, 0xff5ea8, 0x7dff7a, 0xffd23c, 0xb57dff];
  const pearlMat = new THREE.MeshToonMaterial({ color: 0xfaf4ec, emissive: 0x3a3630 });
  const gemMats2 = gemColors.map(k => new THREE.MeshToonMaterial({ color: k, emissive: k, emissiveIntensity: 0.5 }));
  const gemMat = i => gemMats2[((i % gemColors.length) + gemColors.length) % gemColors.length];
  const JEWELS = ['necklace', 'ring', 'crown', 'pearls', 'tiara', 'watch'];
  /** A glass case on a stand with a piece of jewellery on a velvet cushion. */
  function jewelCase(x, z, i, c, r) {
    const base = part(new THREE.BoxGeometry(1.2, 0.95, 1.2), caseMat, { outline: 0.02 }); base.position.set(x, 0.475, z); base.castShadow = true; statics.add(base);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.05, 1.24), goldMat); trim.position.set(x, 0.95, z); statics.add(trim);
    const cushion = part(new THREE.BoxGeometry(0.62, 0.1, 0.62), toon(0x8a1f3a), { outline: 0.01 }); cushion.position.set(x, 1.0, z); statics.add(cushion);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.72, 1.1), glassMat); glass.position.set(x, 1.32, z); glass.renderOrder = 4; root.add(glass);
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(glass.geometry), new THREE.LineBasicMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.7 }));
    glass.add(edge);
    const kind = JEWELS[(i + level.n) % JEWELS.length], item = new THREE.Group();
    const gem = (r2, px, py, pz) => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(r2, 0), gemMat(i + Math.round(px * 10))); m.position.set(px, py, pz); item.add(m); };
    if (kind === 'necklace') {
      const chain = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.014, 6, 28), jewelGold); chain.rotation.x = Math.PI / 2 - 0.5; item.add(chain);
      gem(0.06, 0, -0.08, 0.15);
    } else if (kind === 'ring') {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 8, 20), jewelGold); item.add(band);
      gem(0.06, 0, 0.1, 0);
    } else if (kind === 'crown') {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.15, 0.1, 18, 1, true), jewelGold); band.material.side = THREE.DoubleSide; item.add(band);
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; const sp = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 6), jewelGold); sp.position.set(Math.sin(a) * 0.15, 0.09, Math.cos(a) * 0.15); item.add(sp); }
      gem(0.04, 0, 0.01, 0.16);
    } else if (kind === 'pearls') {
      for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; const pr = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), pearlMat); pr.position.set(Math.sin(a) * 0.16, 0, Math.cos(a) * 0.12); item.add(pr); }
      gem(0.045, 0, 0, 0.14);
    } else if (kind === 'tiara') {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.016, 6, 20, Math.PI), jewelGold); item.add(arc);
      gem(0.06, 0, 0.17, 0); gem(0.035, 0.12, 0.11, 0); gem(0.035, -0.12, 0.11, 0);
    } else {
      const face = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 18), jewelGold); face.rotation.x = Math.PI / 2; item.add(face);
      const dial = new THREE.Mesh(new THREE.CircleGeometry(0.06, 18), new THREE.MeshBasicMaterial({ color: 0xf4f1ea })); dial.position.z = 0.017; item.add(dial);
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 6, 20), jewelGold); strap.rotation.y = Math.PI / 2; item.add(strap);
    }
    const merged = mergeStatic(item); // one mesh per material: a pearl necklace is not 17 draw calls
    merged.position.set(x, 1.22, z); root.add(merged);
    return { x, z, c, r, mesh: merged, glass, taken: false, open: 0, name: kind };
  }
  /** A wall tile with a crawl-through hole near the floor. */
  function buildVent(c, r) {
    const x = tx(c), z = tz(r), along = ventAxis(grid, c, r) === 'z', HOLE = 1.25, half = 0.62;
    const box = (w, h, d, px, py, pz, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(along ? w : d, h, along ? d : w), mat); m.position.set(along ? x + px : x + pz, py, along ? z + pz : z + px); m.receiveShadow = true; statics.add(m); };
    box(T, WALL_H - HOLE, T, 0, HOLE + (WALL_H - HOLE) / 2, 0, wallMat);
    for (const sx of [-1, 1]) box(T / 2 - half, HOLE, T, sx * (half + (T / 2 - half) / 2), HOLE / 2, 0, wainsMat);
    box(half * 2, 0.02, T, 0, 0.01, 0, ventDark);
    const cap = new THREE.Mesh(capGeo, capMat); cap.rotation.x = -Math.PI / 2; cap.position.set(x, WALL_H, z); statics.add(cap);
    // a metal frame round each end of the hole, and dark slats so it reads as a vent
    for (const end of [-1, 1]) {
      const ez = end * (T / 2 + 0.03);
      box(half * 2 + 0.16, 0.1, 0.08, 0, HOLE + 0.05, ez, pipeMat);
      for (const sx of [-1, 1]) box(0.08, HOLE, 0.08, sx * (half + 0.04), HOLE / 2, ez, pipeMat);
      for (let k = 1; k <= 2; k++) box(half * 2, 0.04, 0.04, 0, HOLE - k * 0.12, ez, pipeMat);
    }
  }
  /** The red grid of an armed laser floor. */
  function laserFloor(x, z) {
    for (const o of [-0.62, 0, 0.62]) {
      const a = new THREE.Mesh(new THREE.BoxGeometry(T, 0.025, 0.025), laserMat); a.position.set(x, 0.22, z + o); statics.add(a);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, T), laserMat); b2.position.set(x + o, 0.22, z); statics.add(b2);
    }
    const glow2 = new THREE.Mesh(new THREE.PlaneGeometry(T, T), laserGlow); glow2.rotation.x = -Math.PI / 2; glow2.position.set(x, 0.015, z); statics.add(glow2);
  }
  /** A laser gate across a doorway: beams that blink on and off. */
  function laserGate(c, r, x, z) {
    const across = at(c, r - 1) === '#' && at(c, r + 1) === '#'; // walls north and south: beams run north-south
    const g = new THREE.Group();
    for (const h of [0.3, 0.62, 0.94, 1.26, 1.58]) {
      const beam = new THREE.Mesh(across ? new THREE.BoxGeometry(0.03, 0.03, T) : new THREE.BoxGeometry(T, 0.03, 0.03), laserMat);
      beam.position.set(x, h, z); g.add(beam);
    }
    root.add(g);
    for (const s2 of [-1, 1]) {
      const em = part(new THREE.BoxGeometry(across ? 0.18 : 0.12, 1.7, across ? 0.12 : 0.18), toon(0x2a2a33), { outline: 0.01 });
      em.position.set(across ? x : x + s2 * (T / 2 - 0.06), 0.95, across ? z + s2 * (T / 2 - 0.06) : z); statics.add(em);
    }
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(across ? 0.5 : T, across ? T : 0.5), laserGlow); strip.rotation.x = -Math.PI / 2; strip.position.set(x, 0.015, z); statics.add(strip);
    return { c, r, x, z, gate: true, across, on: true, mesh: g, phase: (c * 0.37 + r * 0.61) % 3.4 };
  }
  const spots = [], stones = [], loot = [], benches = [], pans = [], lasers = [];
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
    } else if (ch === 'J') {
      loot.push(jewelCase(x, z, loot.length, c, r));
    } else if (ch === 'h') {
      const yaw = sofaYaw(grid, c, r), g = new THREE.Group();
      const add = (w, h, d, px, py, pz, mat) => { const m = part(new THREE.BoxGeometry(w, h, d), mat, { outline: 0.018 }); m.position.set(px, py, pz); m.castShadow = true; g.add(m); };
      add(1.86, 0.42, 0.88, 0, 0.21, 0, sofaMat);
      add(1.86, 0.62, 0.22, 0, 0.62, -0.34, sofaMat);
      for (const sx of [-1, 1]) add(0.2, 0.62, 0.88, sx * 0.86, 0.31, 0, sofaMat);
      for (const sx of [-1, 1]) add(0.74, 0.12, 0.62, sx * 0.38, 0.47, 0.08, cushionMat);
      g.position.set(x - Math.sin(yaw) * 0.32, 0, z - Math.cos(yaw) * 0.32); g.rotation.y = yaw;
      statics.add(g);
    } else if (ch === 'x') {
      const a = rand() * 0.3 - 0.15;
      const lo = part(new THREE.BoxGeometry(1.42, 0.74, 1.42), crateMat, { outline: 0.02 }); lo.position.set(x, 0.37, z); lo.rotation.y = a; lo.castShadow = true; statics.add(lo);
      const hi = part(new THREE.BoxGeometry(0.82, 0.46, 0.82), crateMat2, { outline: 0.016 }); hi.position.set(x + 0.18, 0.97, z - 0.12); hi.rotation.y = a + 0.5; hi.castShadow = true; statics.add(hi);
      for (const k of [-0.35, 0.35]) { const band = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.08, 0.06), crateBand); band.position.set(x, 0.37 + k * 0.6, z + 0.71); band.rotation.y = a; statics.add(band); }
    } else if (ch === 't') {
      const top = part(new THREE.BoxGeometry(1.25, 0.08, 1.25), benchMat, { outline: 0.015 }); top.position.set(x, 0.76, z); top.castShadow = true; statics.add(top);
      for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const leg = part(new THREE.BoxGeometry(0.07, 0.72, 0.07), benchMat, { outline: 0.008 }); leg.position.set(x + lx * 0.52, 0.36, z + lz * 0.52); statics.add(leg); }
      const cup = part(new THREE.CylinderGeometry(0.06, 0.05, 0.12, 10), toon(0xf4f1ea), { outline: 0.008 }); cup.position.set(x + 0.25, 0.86, z - 0.2); statics.add(cup);
    } else if (ch === 'F') {
      const stool = part(new THREE.CylinderGeometry(0.34, 0.3, 0.66, 14), benchMat, { outline: 0.015 }); stool.position.set(x, 0.33, z); stool.castShadow = true; statics.add(stool);
      const pan = new THREE.Group();
      const dish = part(new THREE.CylinderGeometry(0.2, 0.15, 0.06, 18), panMat, { outline: 0.012 }); pan.add(dish);
      const handle = part(new THREE.BoxGeometry(0.05, 0.04, 0.3), toon(0x5a3a22), { outline: 0.008 }); handle.position.z = 0.32; pan.add(handle);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 24), new THREE.MeshBasicMaterial({ color: 0xffd23c, transparent: true, opacity: 0.55, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = -0.66 + 0.02; pan.add(ring); pan.userData.ring = ring;
      pan.position.set(x, 0.7, z); pan.rotation.y = rand() * 6; root.add(pan);
      pans.push({ x, z, mesh: pan, taken: false });
    } else if (ch === 'r') {
      const L = links(grid, c, r, ROPE_LINK);
      const base = part(new THREE.CylinderGeometry(0.17, 0.19, 0.05, 16), brassMat, { outline: 0.01 }); base.position.set(x, 0.025, z); statics.add(base);
      const post = part(new THREE.CylinderGeometry(0.035, 0.035, 0.92, 8), brassMat, { outline: 0.01 }); post.position.set(x, 0.48, z); post.castShadow = true; statics.add(post);
      const knob = part(new THREE.SphereGeometry(0.065, 10, 8), brassMat, { outline: 0.01 }); knob.position.set(x, 0.96, z); statics.add(knob);
      // velvet rope, sagging, to the next post (east and south only, so each is drawn once) or to a wall hook
      for (const [dir, dx, dz] of [['e', 1, 0], ['s', 0, 1], ['w', -1, 0], ['n', 0, -1]]) {
        if (!L[dir]) continue;
        const toWall = at(c + dx, r + dz) === '#';
        if (!toWall && (dir === 'w' || dir === 'n')) continue;
        const len = toWall ? T / 2 : T;
        const a = new THREE.Vector3(x, 0.86, z), b2 = new THREE.Vector3(x + dx * len, 0.86, z + dz * len);
        const mid = a.clone().lerp(b2, 0.5); mid.y -= toWall ? 0.12 : 0.24;
        const rope = part(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b2), 10, 0.035, 6, false), ropeMat, { outline: 0.01, shadow: false });
        statics.add(rope);
      }
    } else if (ch === 'V') {
      buildVent(c, r);
    } else if (ch === '~' || ch === '+') {
      laserFloor(x, z);
      lasers.push({ c, r, x, z, gate: false, on: true });
    } else if (ch === 'z') {
      lasers.push(laserGate(c, r, x, z));
    }
    if (ch === '=' || ch === '+') {
      const L = links(grid, c, r, PIPE_LINK);
      for (const [dir, dx, dz] of [['e', 1, 0], ['s', 0, 1], ['w', -1, 0], ['n', 0, -1]]) {
        if (!L[dir]) continue;
        const seg = part(new THREE.CylinderGeometry(0.075, 0.075, T / 2 + 0.08, 10), pipeMat, { outline: 0.012, shadow: false });
        seg.rotation.set(dz ? Math.PI / 2 : 0, 0, dx ? Math.PI / 2 : 0);
        seg.position.set(x + dx * T / 4, PIPE_Y, z + dz * T / 4); statics.add(seg);
        if (at(c + dx, r + dz) === '#') { const flange = part(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 12), pipeMat, { outline: 0.01 }); flange.rotation.copy(seg.rotation); flange.position.set(x + dx * (T / 2 - 0.03), PIPE_Y, z + dz * (T / 2 - 0.03)); statics.add(flange); }
      }
      const joint = part(new THREE.SphereGeometry(0.1, 10, 8), pipeMat, { outline: 0.01 }); joint.position.set(x, PIPE_Y, z); statics.add(joint);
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
    root, spots, stones, loot, benches, pans, lasers, target, glow, masterLight, hemi, moon, exitPad,
    targetPos: new THREE.Vector3(mx, 0, mz + 0.9), exitPos: new THREE.Vector3(tx(sc), 0, tz(sr)),
    theme: Th,
    /** the live laser at (x, z), if any; any: count the gates even while they are dark */
    laserAt(x, z, any = false) {
      const c = Math.floor(x / T), r = Math.floor(z / T);
      for (const l of lasers) {
        if (l.c !== c || l.r !== r) continue;
        if (!l.gate) return l;
        if ((l.on || any) && Math.abs(l.across ? x - l.x : z - l.z) < 0.45) return l;
      }
      return null;
    },
    openCase(l) { l.mesh.visible = false; l.open = 0.001; },
    follow(x, z) { moon.position.set(x - 8, 18, z + 6); moon.target.position.set(x, 0, z); },
    update(dt, t) {
      for (const s of stones) if (!s.taken) { s.mesh.userData.ring.scale.setScalar(1 + Math.sin(t * 3) * 0.12); }
      for (const l of loot) {
        if (!l.taken) { l.mesh.rotation.y = t * 1.2 + l.x; l.mesh.position.y = 1.24 + Math.sin(t * 2 + l.z) * 0.03; }
        else if (l.open < 1) { l.open = Math.min(1, l.open + dt * 3); l.glass.position.y = 1.32 + l.open * 0.5; l.glass.rotation.z = l.open * 0.4; }
      }
      for (const f of pans) if (!f.taken) f.mesh.userData.ring.scale.setScalar(1 + Math.sin(t * 3) * 0.1);
      for (const l of lasers) if (l.gate) { l.on = ((t + l.phase) % 3.4) < 1.9; l.mesh.visible = l.on || ((t + l.phase) % 3.4 > 3.15 && (t * 10) % 1 < 0.5); }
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
