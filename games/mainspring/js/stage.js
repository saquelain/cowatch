/* The 3D stage: movement, light, camera, stray jewels, part pictures and the finishing ceremony. */
import * as THREE from './three-shim.js';
import { CALIBRES, FITS, PARTS } from './data.js';
import { basePlates, crown, desk, holder } from './bench.js';
import { ZONES } from './layout.js';
import { M, TONE, calibreColours, makeMaterials, studioLight } from './metal.js';
import { PICTURE, PIC_ZOOM, TRAIN, balanceCock, buildJewel } from './parts.js';
import { allPieces } from './pieces.js';
import { TAU, arbor, bake, group, mesh, screw } from './shapes.js';
import { buildWatch } from './watch.js';

const PHONE = matchMedia('(pointer: coarse)').matches, HOME = { yaw: -0.12, pitch: 0.5, zoom: 1 };
let gl, scene, cam, sun, movement, rim, stem, turn, el, W = 0, H = 0, ratio = 1, slow = 0, frames = 0, calm = false;
const view = { ...HOME, tx: 0, ty: 0 }, cur = { ...view }, fits = [], live = [], gears = [], drops = [], colours = [];
const t = { time: 0, beat: 0, swing: 0, snap: 1, tock: 0, crown: 0, power: 0, rotor: 1.7, chimeA: 1, chimeB: 1, ring: 0 }; let phase = 0, crownTo = 0, rotorV = 0, chimeT = 9, last = 0, shot = null;
export const hooks = { tick() {}, land() {}, lost() {} };

export async function init(canvas) {
  gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); gl.toneMapping = TONE; gl.toneMappingExposure = 1.02; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
  makeMaterials(); scene = new THREE.Scene(); scene.environment = studioLight(gl); scene.environmentIntensity = 0.92; cam = new THREE.PerspectiveCamera(30, 1, 4, 120); cam.up.set(0, 0, 1); el = canvas;
  sun = new THREE.DirectionalLight('#fff1dc', 2.3); sun.position.set(-9, 12, 19); sun.castShadow = true; sun.shadow.mapSize.setScalar(PHONE ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 14, bottom: -14, near: 4, far: 50 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 5; scene.add(sun);
  movement = group(bake(group(basePlates(), balanceCock()))); rim = bake(group(holder())); scene.add(movement, rim, (bench = bake(group(desk())))); stem = crown(); turn = stem.userData.turn; scene.add(stem);
  buildAll(); movement.traverse(o => { if (o.isMesh) o.matrixAutoUpdate = true; });
}
function buildAll() {
  for (const f of allPieces()) { f.want = FITS[f.piece]; f.on = false; f.obj.visible = false; if (!f.nested) movement.add(f.obj); if (f.obj.userData.tick) live.push(f.obj); fits.push(f); if (f.gear !== undefined) { const [, , teeth, , p, a] = TRAIN[f.gear]; gears[f.gear] = { g: f.obj, teeth, p, a: a === null ? null : a * Math.PI / 180, r: 0 }; } }
  const [x, y] = ZONES.balance, a = arbor(0.09, -0.7, 1.05); a.position.x = x; a.position.y = y; movement.add(a);
}

/** Puts pieces on the plate to match what the player owns. New ones drop in. */
export function sync(S, quick = false) {
  for (const f of fits) { const on = S.parts[f.part] >= f.want; if (on === f.on) continue; f.on = on; f.obj.visible = on; if (on && !quick) { drops.push({ f, k: heart === 0 && f.part === 4 ? -1.1 : -0.12 * drops.filter(d => d.k < 0.4).length }); f.obj.visible = false; } else f.obj.position.z = f.z; }
}
/** A still copy of a piece, without the pieces that ride on it. */
function copy(o, mat, top = true) { if (!top && o.userData.piece) return null; const c = o.isMesh ? new THREE.Mesh(o.geometry, mat || o.material) : new THREE.Group(); c.position.copy(o.position); c.quaternion.copy(o.quaternion); c.scale.copy(o.scale); if (!mat) c.castShadow = c.receiveShadow = true; c.frustumCulled = o.frustumCulled; for (const k of o.children) { const q = copy(k, mat, false); if (q) c.add(q); } return c; }

// ---- the outline of the next piece, at the place where it will sit ----
let ghosts = [], ghostKey = ''; const GHOST = new THREE.MeshBasicMaterial({ color: '#0f7bff', transparent: true, opacity: 0.3, depthTest: false, depthWrite: false });
export function setNext(n) { const key = n ? n.i + '/' + n.piece : ''; if (key === ghostKey) return; ghostKey = key; ghosts.forEach(q => q.g.removeFromParent()); ghosts = !n ? [] : fits.filter(f => f.part === n.i && f.piece === n.piece && !f.on).map(f => { const g = copy(f.obj, GHOST); g.position.z = f.z; g.renderOrder = 5; g.traverse(o => { o.renderOrder = 5; }); f.obj.parent.add(g); return { g, f }; }); }
/** Where the name tag of a piece points, on the page. */
export function pinPos(part, piece) { const f = fits.find(q => q.part === part && q.piece === piece); if (!f) return null; if (f.ride && !f.pin) return toPage(Math.cos(t.rotor) * f.ride, Math.sin(t.rotor) * f.ride, 0.2); if (f.pin) return toPage(...f.pin); if (!f.nested) return toPage(f.x, f.y, f.z + 0.1); f.obj.getWorldPosition(P); return toPage(P.x, P.y, P.z); }
/** Moves the camera close to a piece for a moment. */
export function visit(part, piece) { const f = fits.find(q => q.part === part && q.piece === piece); if (!f) return; const p = f.pin || (f.nested ? f.obj.getWorldPosition(P).toArray() : f.ride ? [Math.cos(t.rotor) * 6, Math.sin(t.rotor) * 6] : [f.x, f.y]); Object.assign(view, { tx: p[0], ty: p[1], zoom: 0.42, pitch: 0.45, yaw: 0 }); visitT = 3.2; }
let visitT = 0, heart = 1;
/** The first balance wheel: call before `sync`. The camera goes there, the wheel drops in at rest and starts to swing. */
export function heartbeat() { heart = 0; visit(4, 0); visitT = 5.4; }
export function setCalibre(c, quick) { colours.length = 0; calibreColours(CALIBRES[c]).forEach(([m, to]) => { if (quick) m.color.copy(to); else colours.push({ m, from: m.color.clone(), to, k: 0 }); }); }
export const setCalm = v => { calm = v; };
export function wound() { crownTo += 0.62; rotorV += (rotorV >= 0 ? 1 : -1) * 0.5; }
export function chime() { chimeT = 0; }

// ---- stray jewel ----
const glow = col => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.2, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: new THREE.Color(col).lerp(new THREE.Color('#ffffff'), 0.35), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.75 })); s.scale.setScalar(4.4); return s; };
let gem = null, lift = 0;
const CUTS = [['#d3133a', '#5e0014'], ['#1b57d6', '#041a5c'], ['#12915a', '#01351c'], ['#eef4ff', '#5d7ba6']];
/** The jewel is well inside the picture. */
export const jewelOut = () => { if (!gem) return false; const p = gem.m.position; P.set(p.x, p.y, p.z).project(cam); return Math.abs(P.x) < 0.88 && Math.abs(P.y) < 0.92; };
export function dropJewel() {
  if (gem) return; const s = [[0, -0.66], [0.3, -0.32], [0.64, 0.1], [0.64, 0.17], [0.52, 0.32], [0.36, 0.42], [0, 0.42]].map(p => new THREE.Vector2(...p)), g = new THREE.LatheGeometry(s, 8).toNonIndexed(); g.computeVertexNormals(); g.rotateX(Math.PI / 2); const [col, em] = CUTS[Math.random() * 4 | 0];
  const m = mesh(g, new THREE.MeshPhysicalMaterial({ color: col, emissive: em, emissiveIntensity: 0.7, roughness: 0.05, metalness: 0.85, envMapIntensity: 1.9, clearcoat: 1, clearcoatRoughness: 0.02, flatShading: true })); m.scale.setScalar(1.25); m.add(glow(col)); scene.add(m); const wide = cam.aspect > 1, side = Math.random() < 0.5 ? -1 : 1; gem = { m, side, k: 0, y: wide ? -3.4 + Math.random() * 6 : (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 3), rx: wide ? 8.6 : 5.2 }; }
export function takeJewel() { if (!gem) return; scene.remove(gem.m); gem.m.geometry.dispose(); gem.m.material.dispose(); gem = null; }
const P = new THREE.Vector3();
/** Where a point of the scene is on the page. */
export function toPage(x, y, z) { P.set(x, y, z).project(cam); const r = el.getBoundingClientRect(); return [r.left + (P.x + 1) / 2 * r.width, r.top + (1 - P.y) / 2 * r.height]; }
export function jewelAt(px, py) { if (!gem) return false; const p = gem.m.position, [x, y] = toPage(p.x, p.y, p.z); return Math.hypot(px - x, py - y) < Math.max(48, W * 0.045); }
export const jewelPos = () => { const p = gem && gem.m.position; return p ? toPage(p.x, p.y, p.z) : null; };
export const partPos = i => { const f = fits.find(q => q.part === i && q.on) || fits.find(q => q.part === i); return toPage(f.obj.position.x, f.obj.position.y, 0.5); };

// ---- camera ----
export function look(dx, dy) { if (shown) { shown.to += dx * 0.009; shown.tilt = clamp(shown.tilt + dy * 0.006, -0.75, 0.75); shown.idle = 0; return; } visitT = 0; view.yaw = clamp(view.yaw - dx * 0.0045, -1.15, 1.15); view.pitch = clamp(view.pitch + -dy * 0.004, 0.02, 1.12); }
export function zoom(f) { visitT = 0; view.zoom = clamp(view.zoom * f, 0.42, shown ? 2.4 : 1.25); }
/** True while the watch fills the whole stage, so the figures need a backing. */
export const near = () => !shown && cur.zoom < 0.74;
export function home() { visitT = 0; Object.assign(view, HOME, { tx: 0, ty: 0 }); }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = k => 1 - (1 - k) ** 3;
export function resize(w, h) { W = w; H = h; ratio = Math.min(devicePixelRatio || 1, PHONE ? 1.6 : 2); fit(); }
function fit() { gl.setPixelRatio(ratio); gl.setSize(W, H, false); cam.aspect = W / Math.max(1, H); cam.updateProjectionMatrix(); }
function aim(dt) {
  const k = 1 - Math.exp(-dt * 7); for (const q of ['yaw', 'pitch', 'zoom', 'tx', 'ty']) cur[q] += (view[q] - cur[q]) * k; const a = cam.aspect, need = Math.max(7.45, 8.3 / a), base = need / Math.tan(cam.fov * Math.PI / 360) * (a < 1 ? 0.95 : 1.02);
  const d = base * cur.zoom, sway = calm ? 0 : Math.sin(t.time * 0.17) * 0.025, y = cur.yaw + sway, p = cur.pitch; cam.position.set(Math.sin(y) * Math.sin(Math.max(p, 0.02)) * d + Math.sin(y) * 2, -Math.sin(p) * Math.cos(y) * d, Math.cos(p) * d); const low = lift += ((shot || shown ? -0.13 * d * Math.tan(cam.fov * Math.PI / 360) * 2 : 0) - lift) * k; cam.position.y += low + cur.ty; cam.position.x += cur.tx; if (shown) { cam.up.set(0, 1, 0); cam.position.x = 0; } else cam.up.set(0, 0, 1); cam.lookAt(shown ? 0 : 0.25 + cur.tx, (a > 1 ? -0.1 : 0) + low + cur.ty, 0);
}

export function frame(dt, S, rate) {
  t.time += dt; frames++; t.power += (S.power / 100 - t.power) * Math.min(1, dt * 4);
  // the beat: the whole train moves in small steps, like a real one
  const old = phase; phase += dt * (2.6 + 1.6 * t.power) * rate; const k = phase % 1; if (Math.floor(phase) !== Math.floor(old)) hooks.tick(Math.floor(phase) % 2); const step = Math.floor(phase) + ease(Math.min(1, k / 0.42)); t.beat = step; if (heart < 1 && fits.some(f => f.part === 4 && f.on) && !drops.some(d => d.f.part === 4)) heart = Math.min(1, heart + dt / 2.4); t.swing = Math.cos(phase * Math.PI) * heart * (2 - heart); t.tock = Math.floor(phase) % 2; t.snap = Math.min(1, k / 0.18) * 2 - 1;
  if (S.parts.some((n, i) => n && i !== 2)) gears.forEach((g, i) => { if (g.p < 0) g.r = step * 0.03; else { const q = gears[g.p]; g.r = g.a === null ? q.r : -(q.teeth / g.teeth) * (q.r - g.a) + g.a + Math.PI + Math.PI / g.teeth; } g.g.rotation.z = g.r; });
  t.crown += (crownTo - t.crown) * Math.min(1, dt * 14); turn.rotation.z = -t.crown; rotorV *= Math.exp(-dt * 0.9); if (Math.abs(rotorV) < 0.12) rotorV = rotorV < 0 ? -0.12 : 0.12; t.rotor += clamp(rotorV, -3.5, 3.5) * dt;
  chimeT += dt; t.chimeA = chimeT % 0.5 / 0.35 * (chimeT < 1.5 ? 1 : 9); t.chimeB = chimeT > 1.5 && chimeT < 3 ? (chimeT % 0.5) / 0.35 : 9; t.ring = chimeT < 5 ? Math.exp(-chimeT * 0.5) : 0;
  for (const g of live) if (g.visible) g.userData.tick(t); GHOST.opacity = 0.38 + Math.sin(t.time * 3.2) * 0.1; for (const q of ghosts) q.g.quaternion.copy(q.f.obj.quaternion);
  if (visitT > 0 && (visitT -= dt) <= 0) home();
  for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.k += dt * 1.7; const q = clamp(d.k, 0, 1), e = q < 0.8 ? (q / 0.8) ** 2 : 1; d.f.obj.visible = d.f.on && d.k > 0; d.f.obj.position.z = d.f.z + (1 - e) * 7; if (q >= 0.8 && !d.hit) { d.hit = 1; hooks.land(d.f.part, d.f.piece); } if (q >= 1) { d.f.obj.position.z = d.f.z; drops.splice(i, 1); } }
  for (let i = colours.length - 1; i >= 0; i--) { const c = colours[i]; c.k = Math.min(1, c.k + dt / 1.6); c.m.color.lerpColors(c.from, c.to, c.k); if (c.k === 1) colours.splice(i, 1); }
  if (gem) { gem.k += dt / 13; const g = gem, w = g.k * 2 - 1; if (g.k >= 1) { takeJewel(); hooks.lost(); } else { const e = Math.sign(w) * Math.abs(w) ** 1.6 * 1.35; g.m.position.set(g.side * e * g.rx * (cam.aspect > 1 ? 1.25 : 1), g.y + Math.sin(g.k * 9) * 0.7, 2.6 + Math.sin(g.k * 14) * 0.25); g.m.rotation.set(0.7 + Math.sin(t.time) * 0.2, t.time * 0.9, t.time * 1.4); } }
  if (shot) ceremony(dt); if (shown) turnWatch(dt); aim(dt); gl.shadowMap.autoUpdate = !PHONE || frames % 2 === 0; gl.render(scene, cam); pace(dt);
}
/** Lowers the resolution a step when the device cannot keep up. */
function pace(dt) { if (frames < 90) return; slow += ((dt > 0.03 ? 1 : 0) - slow) * 0.02; if (slow > 0.6 && ratio > 0.8) { ratio = Math.max(0.8, ratio - 0.25); slow = 0; fit(); } }

// ---- finishing: the movement turns over and becomes a watch ----
export function finishShow(id, onFace) { setNext(null); shot = { k: 0, w: buildWatch(id), onFace }; shot.w.scale.setScalar(1.08); shot.w.visible = false; shot.w.position.z = 1.2; scene.add(shot.w); home(); view.pitch = 0.42; view.yaw = 0; view.zoom = cam.aspect > 1 ? 1.12 : 1.02; }
function ceremony(dt) { const s = shot; s.k += dt / 2.6; const k = clamp(s.k, 0, 1), e = k * k * (3 - 2 * k), up = Math.sin(e * Math.PI) * 6; if (e < 0.5) { movement.rotation.y = e * Math.PI; movement.position.z = up; } else { movement.visible = rim.visible = stem.visible = false; s.w.visible = true; s.w.rotation.y = -(1 - e) * Math.PI; s.w.position.z = 1.4 + up; if (s.k >= 1) { s.w.rotation.y = Math.sin((s.k - 1) * 1.1) * 0.16; if (s.onFace) { s.onFace(); s.onFace = null; } } s.w.userData.second.rotation.z = -t.beat * TAU / 240; if (s.w.userData.heart) s.w.userData.heart.rotation.z = t.swing * 2; } }
export function finishEnd() { if (!shot) return; scene.remove(shot.w); shot.w.userData.free(); shot = null; movement.visible = rim.visible = stem.visible = true; movement.rotation.y = 0; movement.position.z = 0; home(); }

// ---- looking at a watch from the cabinet: the real movement sits behind the glass back ----
let shown = null, bench = null;
const light = near => { sun.intensity = near ? 1.25 : 2.3; const c = sun.shadow.camera, w = near ? 32 : 17; Object.assign(c, { left: -w, right: w, top: near ? 32 : 14, bottom: near ? -32 : -14, far: near ? 90 : 50 }); c.updateProjectionMatrix(); };
/** `parts`: owned counts of the movement inside. `words`: the engraving on the back. */
export function openWatch(id, cal, parts, words) {
  const first = !shown; if (!first) { scene.remove(shown.g); shown.g.remove(movement); shown.w.userData.free(); } takeJewel(); setNext(null); drops.length = 0; for (const f of fits) { f.obj.position.z = f.z; f.obj.visible = f.on; } sync({ parts }, true); setCalibre(cal, true);
  const w = buildWatch(id, null, words); movement.scale.setScalar(0.7); movement.rotation.y = Math.PI; movement.position.z = -0.75; const g = group(w, movement); g.position.z = 2; scene.add(g); rim.visible = stem.visible = false; bench.position.z = -20; light(true); shown = { g, w, to: first ? -0.22 : shown.to, at: first ? -1.6 : shown.to - 0.7, tilt: first ? -0.05 : shown.tilt, tiltAt: first ? -0.6 : shown.tiltAt, idle: 0 };
  if (first) { visitT = 0; Object.assign(view, { yaw: 0, pitch: 0.02, zoom: cam.aspect > 1 ? 1.48 : 1.15, tx: 0, ty: 0 }); }
}
export const backShown = () => !!shown && Math.cos(shown.to) < 0;
export function turnOver() { if (!shown) return; const n = Math.round(shown.to / Math.PI) + 1; shown.to = n * Math.PI - 0.22; shown.tilt = -0.05; shown.idle = 0; }
function turnWatch(dt) { const s = shown, k = 1 - Math.exp(-dt * 5.5), d = new Date(); s.idle += dt; s.at += (s.to - s.at) * k; s.tiltAt += (s.tilt - s.tiltAt) * k; const sway = calm ? 0 : Math.min(1, s.idle / 3); s.g.rotation.set(s.tiltAt + Math.sin(t.time * 0.5) * 0.03 * sway, s.at + Math.sin(t.time * 0.37) * 0.1 * sway, 0); s.w.userData.hands(d.getHours(), d.getMinutes(), d.getSeconds() + Math.floor(d.getMilliseconds() / 250) / 4); if (s.w.userData.heart) s.w.userData.heart.rotation.z = t.swing * 2; }
export function closeWatch(S, cal) { if (!shown) return; scene.remove(shown.g); shown.g.remove(movement); shown.w.userData.free(); shown = null; scene.add(movement); movement.scale.setScalar(1); movement.rotation.y = 0; movement.position.z = 0; rim.visible = stem.visible = true; bench.position.z = 0; light(false); sync(S, true); setCalibre(cal, true); home(); Object.assign(cur, view); lift = 0; }

// ---- pictures for the shop and the cabinet, taken with the same light ----
function photo(obj, w, h, dist, pitch, light) { const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(22, w / h, 1, 200), l = new THREE.DirectionalLight('#fff1dc', 2.2); l.position.set(-6, 9, 14); s.environment = scene.environment; s.environmentIntensity = light; s.add(obj, l); c.up.set(0, 0, 1); c.position.set(-0.25 * dist * Math.sin(pitch), -Math.sin(pitch) * dist, Math.cos(pitch) * dist); c.lookAt(0, 0, 0);
  const auto = gl.shadowMap.enabled; gl.setPixelRatio(1); gl.setSize(w, h, false); gl.setClearColor(0, 0); gl.render(s, c); const url = gl.domElement.toDataURL('image/png'); gl.shadowMap.enabled = auto; if (W) fit(); return url; }
export function partPictures() { const f = { ...t, beat: 3, swing: 0.2, power: 0.75, snap: 1, chimeA: 1, chimeB: 1 }; setCalibre(0, true); return PARTS.map((p, i) => { const o = PICTURE[i](); if (o.userData.tick) o.userData.tick(f); return photo(group(o), 176, 176, 8.6 / PIC_ZOOM[i], 0.62, 1); }); }
const shelf = {};
/** Pictures of single pieces, made when first asked for. Call `redraw` after a batch so the stage does not blink. */
export function piecePicture(part, piece) {
  const key = part + '/' + piece; if (shelf[key]) return shelf[key]; const g = new THREE.Group(); movement.updateMatrixWorld(true);
  for (const f of fits.filter(q => q.part === part && q.piece === piece)) { const c = copy(f.obj); if (f.nested) f.obj.matrixWorld.decompose(c.position, c.quaternion, c.scale); else c.position.z = f.z; g.add(c); }
  // gears, rubies and screws stand far apart in the watch; here they lie side by side
  const cluster = (n, make) => { g.clear(); for (let i = 0; i < n; i++) { const j = make(), a = i * TAU / 3 + piece + (i > 2 ? 1 : 0), r = n < 4 || i < 3 ? 0.25 : 0.52; j.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); g.add(j); } };
  if (part < 2 && g.children.length === 2) { const [a, b] = g.children, w = o => new THREE.Box3().setFromObject(o).getSize(P).x / 2, d = w(a) + w(b) + 0.12; a.position.set(0, 0, 0); b.position.set(d * 0.8, -d * 0.6, 0); }
  if (part === 2 && piece) cluster([1, 3, 3, 4, 6][piece], buildJewel); if (part === 4 && piece === 1) cluster(5, () => screw(0.17, M.gold)); if (part === 4 && piece === 2) cluster(3, () => screw(0.19)); if (part === 9 && piece === 3) cluster(4, () => screw(0.17, M.gold));
  if (part === 11 && piece < 2) { const r = PICTURE[11](), q = piece ? group(copy(r.children[1]), copy(r.userData.gongs[1])) : copy(r); g.clear(); g.add(q); } if (part === 11 && piece === 4) { g.clear(); const q = mesh(new THREE.TorusGeometry(1.2, 0.08, 10, 90, TAU * 0.82), M.gold); q.rotation.z = -1; g.add(q); }
  // long rings are shown as a close-up of one stretch: [angle on the ring, radius, half width]
  const near = { '7/0': [1.15, 6.05, 1], '7/1': [0, 6.05, 1.1], '7/2': [-0.06, 6.05, 1.4], '7/3': [1.19, 6.05, 0.85], '7/4': [0, 5.88, 0.55], '8/1': [0, 1.54, 0.75], '8/4': [0, 1.39, 0.5], '9/2': [0, 1.62, 0.8] }[key], o = group(g);
  if (near) { const [a, r, w] = near; for (const c of g.children) { const f = fits.find(q => q.part === part && q.piece === piece); c.position.set(0, 0, part === 7 ? f.z : 0); c.rotation.set(0, 0, 0); } if (part === 9) g.remove(...g.children.filter(c => { const b = new THREE.Box3().setFromObject(c); return b.max.x - b.min.x < 1; })); g.rotation.z = part === 7 ? Math.PI / 2 - a : 0; g.position.y = -r; o.scale.setScalar(1.6 / w); }
  else { const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3()), q = b.getSize(new THREE.Vector3()); g.position.copy(c).multiplyScalar(-1); o.scale.setScalar(2.75 / Math.max(q.x, q.y * 0.84 + q.z * 0.62, 0.2)); }
  return (shelf[key] = photo(o, 132, 132, 8.6, 0.62, 1));
}
export const redraw = () => { gl.render(scene, cam); };
const album = {}; export function watchPicture(id) { if (album[id]) return album[id]; const w = buildWatch(id), u = photo(w, 300, 380, 47, 0.3, 1.05); w.userData.free(); return (album[id] = u); }
export const debug = () => ({ gl, scene, cam, view, cur, t, gem, info: gl.info.render });
export { THREE };
