/* The 3D stage: movement, light, camera, stray jewels, part pictures and the finishing ceremony. */
import * as THREE from './three-shim.js';
import { CALIBRES, PARTS } from './data.js';
import { basePlates, crown, desk, holder } from './bench.js';
import { ZONES } from './layout.js';
import { M, TONE, calibreColours, makeMaterials, studioLight } from './metal.js';
import { LAYER, PICTURE, PIC_ZOOM, TRAIN, balanceCock, buildBalance, buildBarrel, buildCalendar, buildEscape, buildJewel, buildMoon, buildPinion, buildRepeater, buildRotor, buildSpring, buildTourbillon, buildWheel, tourbillonBridge } from './parts.js';
import { TAU, arbor, bake, group, jewel, mesh } from './shapes.js';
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
  movement = group(bake(group(basePlates(), balanceCock(), tourbillonBridge()))); rim = bake(group(holder())); scene.add(movement, rim, bake(group(desk()))); stem = crown(); turn = stem.userData.turn; scene.add(stem);
  buildAll(); movement.traverse(o => { if (o.isMesh) o.matrixAutoUpdate = true; });
}
/** `want` says from how many owned the piece is there. */
const add = (part, want, obj, x = 0, y = 0, z = 0) => { obj.position.set(x, y, z); obj.visible = false; movement.add(obj); fits.push({ part, want, obj, z, on: false }); if (obj.userData.tick) live.push(obj); return obj; };
function buildAll() {
  const steps = [1, 2, 3, 5, 8, 12, 17, 23, 30, 40], n = { pinion: 0, wheel: 0 }, axles = [];
  TRAIN.forEach(([x, y, teeth, l, p, a, k], i) => { const g = bake(group(k === 'wheel' ? buildWheel(teeth) : buildPinion(teeth), arbor(0.07, -LAYER[l] - 0.05, 0.3))), ax = axles.find(q => Math.hypot(q.x - x, q.y - y) < 0.01) || (axles.push({ x, y, top: 0 }), axles[axles.length - 1]); ax.top = Math.max(ax.top, LAYER[l] + 0.22);
    add(k === 'wheel' ? 1 : 0, steps[n[k]++], g, x, y, LAYER[l]); gears[i] = { g, teeth, p, a: a === null ? null : a * Math.PI / 180, r: 0 }; });
  // rubies: first on the axles, then around the plate
  axles.forEach((q, i) => add(2, [1, 2, 3, 5, 7, 9, 12, 15, 18][i] || 20, bake(group(buildJewel())), q.x, q.y, q.top + 0.1)); [[4.95, 1.02], [-4.72, -0.86], [1.3, 5.0], [-1.35, 5.02], [4.75, -0.95], [-4.6, 1.75]].forEach(([x, y], i) => { const j = bake(group(jewel(0.15))); add(2, 25 + i * 8, j, x, y, 0.06); });
  const [bx, by] = ZONES.balance; add(3, 1, buildSpring(), bx, by, 0.62); add(4, 1, buildBalance(), bx, by, 0.36); bearing(bx, by); add(5, 1, buildEscape(), ...ZONES.escape.slice(0, 2), 0.05); add(6, 1, buildBarrel(), ...ZONES.barrel.slice(0, 2), 0.02);
  add(7, 1, buildRotor(false), 0, 0, -0.1); add(8, 1, buildMoon(), ...ZONES.moon.slice(0, 2), -0.12); add(9, 1, buildTourbillon(), ...ZONES.tourbillon.slice(0, 2), 0.02); add(10, 1, buildCalendar(), ...ZONES.calendar.slice(0, 2), -0.06);
  const r = add(11, 1, buildRepeater(false), ...ZONES.repeater.slice(0, 2), 0.04); add(11, 1, r.userData.fixed, 0, 0, 0);
}
const bearing = (x, y) => { const a = arbor(0.09, -0.7, 1.05); a.position.x = x; a.position.y = y; movement.add(a); };

/** Puts pieces on the plate to match what the player owns. New ones drop in. */
export function sync(S, quick = false) {
  for (const f of fits) { const on = S.parts[f.part] >= f.want; if (on === f.on) { extras(f, S); continue; } f.on = on; f.obj.visible = on; extras(f, S); if (on && !quick) drops.push({ f, k: -0.12 * drops.filter(d => d.k < 0.4).length }); else f.obj.position.z = f.z; }
}
const extras = (f, S) => f.obj.traverse(o => { if (o.userData.at) o.visible = S.parts[f.part] >= o.userData.at; });
export function setCalibre(c, quick) { colours.length = 0; calibreColours(CALIBRES[c]).forEach(([m, to]) => { if (quick) m.color.copy(to); else colours.push({ m, from: m.color.clone(), to, k: 0 }); }); }
export const setCalm = v => { calm = v; };
export function wound() { crownTo += 0.62; rotorV += (rotorV >= 0 ? 1 : -1) * 0.5; }
export function chime() { chimeT = 0; }

// ---- stray jewel ----
const glow = col => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.2, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: new THREE.Color(col).lerp(new THREE.Color('#ffffff'), 0.35), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.75 })); s.scale.setScalar(4.4); return s; };
let gem = null, lift = 0;
const CUTS = [['#d3133a', '#5e0014'], ['#1b57d6', '#041a5c'], ['#12915a', '#01351c'], ['#eef4ff', '#5d7ba6']];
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
export function look(dx, dy) { view.yaw = clamp(view.yaw - dx * 0.0045, -1.15, 1.15); view.pitch = clamp(view.pitch + -dy * 0.004, 0.02, 1.12); }
export function zoom(f) { view.zoom = clamp(view.zoom * f, 0.42, 1.25); }
export function home() { Object.assign(view, HOME); }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = k => 1 - (1 - k) ** 3;
export function resize(w, h) { W = w; H = h; ratio = Math.min(devicePixelRatio || 1, PHONE ? 1.6 : 2); fit(); }
function fit() { gl.setPixelRatio(ratio); gl.setSize(W, H, false); cam.aspect = W / Math.max(1, H); cam.updateProjectionMatrix(); }
function aim(dt) {
  const k = 1 - Math.exp(-dt * 7); for (const q of ['yaw', 'pitch', 'zoom']) cur[q] += (view[q] - cur[q]) * k; const a = cam.aspect, need = Math.max(7.45, 8.3 / a), base = need / Math.tan(cam.fov * Math.PI / 360) * (a < 1 ? 0.95 : 1.02);
  const d = base * cur.zoom, sway = calm ? 0 : Math.sin(t.time * 0.17) * 0.025, y = cur.yaw + sway, p = cur.pitch; cam.position.set(Math.sin(y) * Math.sin(Math.max(p, 0.02)) * d + Math.sin(y) * 2, -Math.sin(p) * Math.cos(y) * d, Math.cos(p) * d); const low = lift += ((shot ? -0.13 * d * Math.tan(cam.fov * Math.PI / 360) * 2 : 0) - lift) * k; cam.position.y += low; cam.lookAt(0.25, (a > 1 ? -0.1 : 0) + low, 0);
}

export function frame(dt, S, rate) {
  t.time += dt; frames++; t.power += (S.power / 100 - t.power) * Math.min(1, dt * 4);
  // the beat: the whole train moves in small steps, like a real one
  const old = phase; phase += dt * (2.6 + 1.6 * t.power) * rate; const k = phase % 1; if (Math.floor(phase) !== Math.floor(old)) hooks.tick(Math.floor(phase) % 2); const step = Math.floor(phase) + ease(Math.min(1, k / 0.42)); t.beat = step; t.swing = Math.cos(phase * Math.PI); t.tock = Math.floor(phase) % 2; t.snap = Math.min(1, k / 0.18) * 2 - 1;
  if (S.parts.some((n, i) => n && i !== 2)) gears.forEach((g, i) => { if (g.p < 0) g.r = step * 0.03; else { const q = gears[g.p]; g.r = g.a === null ? q.r : -(q.teeth / g.teeth) * (q.r - g.a) + g.a + Math.PI + Math.PI / g.teeth; } g.g.rotation.z = g.r; });
  t.crown += (crownTo - t.crown) * Math.min(1, dt * 14); turn.rotation.z = -t.crown; rotorV *= Math.exp(-dt * 0.9); if (Math.abs(rotorV) < 0.12) rotorV = rotorV < 0 ? -0.12 : 0.12; t.rotor += clamp(rotorV, -3.5, 3.5) * dt;
  chimeT += dt; t.chimeA = chimeT % 0.5 / 0.35 * (chimeT < 1.5 ? 1 : 9); t.chimeB = chimeT > 1.5 && chimeT < 3 ? (chimeT % 0.5) / 0.35 : 9; t.ring = chimeT < 5 ? Math.exp(-chimeT * 0.5) : 0;
  for (const g of live) if (g.visible) g.userData.tick(t);
  for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.k += dt * 1.7; const q = clamp(d.k, 0, 1), e = q < 0.8 ? (q / 0.8) ** 2 : 1; d.f.obj.visible = d.f.on && d.k > 0; d.f.obj.position.z = d.f.z + (1 - e) * 7; if (q >= 0.8 && !d.hit) { d.hit = 1; hooks.land(d.f.part, d.f.obj.position); } if (q >= 1) { d.f.obj.position.z = d.f.z; drops.splice(i, 1); } }
  for (let i = colours.length - 1; i >= 0; i--) { const c = colours[i]; c.k = Math.min(1, c.k + dt / 1.6); c.m.color.lerpColors(c.from, c.to, c.k); if (c.k === 1) colours.splice(i, 1); }
  if (gem) { gem.k += dt / 13; const g = gem, w = g.k * 2 - 1; if (g.k >= 1) { takeJewel(); hooks.lost(); } else { const e = Math.sign(w) * Math.abs(w) ** 1.6 * 1.35; g.m.position.set(g.side * e * g.rx * (cam.aspect > 1 ? 1.25 : 1), g.y + Math.sin(g.k * 9) * 0.7, 2.6 + Math.sin(g.k * 14) * 0.25); g.m.rotation.set(0.7 + Math.sin(t.time) * 0.2, t.time * 0.9, t.time * 1.4); } }
  if (shot) ceremony(dt); aim(dt); gl.shadowMap.autoUpdate = !PHONE || frames % 2 === 0; gl.render(scene, cam); pace(dt);
}
/** Lowers the resolution a step when the device cannot keep up. */
function pace(dt) { if (frames < 90) return; slow += ((dt > 0.03 ? 1 : 0) - slow) * 0.02; if (slow > 0.6 && ratio > 0.8) { ratio = Math.max(0.8, ratio - 0.25); slow = 0; fit(); } }

// ---- finishing: the movement turns over and becomes a watch ----
export function finishShow(id, onFace) { shot = { k: 0, w: buildWatch(id), onFace }; shot.w.scale.setScalar(1.08); shot.w.visible = false; shot.w.position.z = 1.2; scene.add(shot.w); home(); view.pitch = 0.42; view.yaw = 0; view.zoom = cam.aspect > 1 ? 1.12 : 1.02; }
function ceremony(dt) { const s = shot; s.k += dt / 2.6; const k = clamp(s.k, 0, 1), e = k * k * (3 - 2 * k), up = Math.sin(e * Math.PI) * 6; if (e < 0.5) { movement.rotation.y = e * Math.PI; movement.position.z = up; } else { movement.visible = rim.visible = stem.visible = false; s.w.visible = true; s.w.rotation.y = -(1 - e) * Math.PI; s.w.position.z = 1.4 + up; if (s.k >= 1) { s.w.rotation.y = Math.sin((s.k - 1) * 1.1) * 0.16; if (s.onFace) { s.onFace(); s.onFace = null; } } s.w.userData.second.rotation.z = -t.beat * TAU / 240; if (s.w.userData.heart) s.w.userData.heart.rotation.z = t.swing * 2; } }
export function finishEnd() { if (!shot) return; scene.remove(shot.w); shot.w.userData.free(); shot = null; movement.visible = rim.visible = stem.visible = true; movement.rotation.y = 0; movement.position.z = 0; home(); }

// ---- pictures for the shop and the cabinet, taken with the same light ----
function photo(obj, w, h, dist, pitch, light) { const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(22, w / h, 1, 200), l = new THREE.DirectionalLight('#fff1dc', 2.2); l.position.set(-6, 9, 14); s.environment = scene.environment; s.environmentIntensity = light; s.add(obj, l); c.up.set(0, 0, 1); c.position.set(-0.25 * dist * Math.sin(pitch), -Math.sin(pitch) * dist, Math.cos(pitch) * dist); c.lookAt(0, 0, 0);
  const auto = gl.shadowMap.enabled; gl.setPixelRatio(1); gl.setSize(w, h, false); gl.setClearColor(0, 0); gl.render(s, c); const url = gl.domElement.toDataURL('image/png'); gl.shadowMap.enabled = auto; if (W) fit(); return url; }
export function partPictures() { const f = { ...t, beat: 3, swing: 0.2, power: 0.75, snap: 1, chimeA: 1, chimeB: 1 }; setCalibre(0, true); return PARTS.map((p, i) => { const o = PICTURE[i](); if (o.userData.tick) o.userData.tick(f); return photo(group(o), 176, 176, 8.6 / PIC_ZOOM[i], 0.62, 1); }); }
const album = {}; export function watchPicture(id) { if (album[id]) return album[id]; const w = buildWatch(id), u = photo(w, 300, 380, 47, 0.3, 1.05); w.userData.free(); return (album[id] = u); }
export const debug = () => ({ gl, scene, cam, view, cur, t, gem, info: gl.info.render });
export { THREE };
