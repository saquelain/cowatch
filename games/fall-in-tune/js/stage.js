/* The wall, the instruments, the marble, light and camera. */
import { THREE } from '../../shared/3d/three.js';
import { GLTFLoader } from '../../shared/3d/vendor/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../../shared/3d/vendor/meshopt_decoder.js';
import { setup, studioLight } from '../../shared/3d/studio.js';
import { sizeOf, THICK, R, WIDE, where } from './sim.js';

export const V = THREE.Vector3; const BACK = 0.47;               // the wall is this far behind the marble
const NAMES = { GlassTube: 'glass', XylophoneBar: 'xylo', BellPlate: 'bell', DrumPad: 'drum', TongueDrum: 'tongue', CrystalBar: 'crystal' };
const WALLS = [['plaster', .82, .8, '#fff'], ['tiles', .16, .9, '#fff'], ['slate', .6, 1.3, '#fff'], ['stone', .55, 1, '#a89c96']];

/** One colour for each of the twelve notes, evenly bright. */
export const HUE = m => (12 + (m % 12) * 30) % 360;
export const colorOf = (m, l = .64, c = .185) => { // oklch to #rrggbb
  const h = HUE(m) * Math.PI / 180, a = c * Math.cos(h), b = c * Math.sin(h), L = (l + .3963 * a + .2158 * b) ** 3, M = (l - .1056 * a - .0639 * b) ** 3, S = (l - .0895 * a - 1.2915 * b) ** 3;
  return '#' + [4.0767 * L - 3.3077 * M + .2310 * S, -1.2684 * L + 2.6098 * M - .3413 * S, -.0042 * L - .7034 * M + 1.7076 * S].map(v => { v = Math.max(0, Math.min(1, v)); v = v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055; return Math.round(v * 255).toString(16).padStart(2, '0'); }).join('');
};

let renderer, scene, cam, sun, env, wall, marble, chute, spot, dots, beats, ring, ripple, W = 1, H = 1; const kinds = {}, geos = new Map(), wallTex = {}, mats = {}, pieces = [];
const eye = { x: 0, y: 0, d: 14, ox: .1, oy: .12, tx: 0, ty: 0, td: 14, tox: .1, toy: .12, k: 5 }, pad = { top: 0, bottom: 0, left: 0, right: 0 };

/** Clear glass: see-through in the middle, bright at the edge, reflections at full strength. */
function glass(edge = .55) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#f4fbff', roughness: .03, metalness: 0, transparent: true, opacity: 1, depthWrite: false, envMapIntensity: 1.25 });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
    float gf = pow( 1. - abs( dot( normal, normalize( vViewPosition ) ) ), 2.6 ); vec3 gs = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
    float ga = clamp( .05 + gf * ${edge.toFixed(2)} + max( gs.r, max( gs.g, gs.b ) ), 0., 1. ); gl_FragColor = vec4( ( gs + vec3( .72, .82, .9 ) * gf * ${(edge * .55).toFixed(2)} ) / ga, ga );`); };
  m.customProgramCacheKey = () => 'glass' + edge; return m;
}
function materials() {
  const M = (color, metalness, roughness, x) => new THREE.MeshStandardMaterial({ color, metalness, roughness, vertexColors: true, ...x });
  Object.assign(mats, { Brass: M('#e8bb6b', 1, .2), Steel: M('#d5d9df', 1, .18), Gunmetal: M('#565b66', 1, .33), Rubber: M('#1b1c20', 0, .62), 'Black lacquer': new THREE.MeshPhysicalMaterial({ color: '#0e0f14', roughness: .2, clearcoat: 1, clearcoatRoughness: .05, vertexColors: true }),
    Felt: M('#86202e', 0, .95), 'Dark wood': M('#3c2116', 0, .38), 'Clear glass': glass(), 'Marble glass': glass(.8), 'Marble ribbon blue': M('#0d3dff', 0, .3, { emissive: '#0d3dff', emissiveIntensity: .16 }), 'Marble ribbon white': M('#ffffff', 0, .3, { emissive: '#ffffff', emissiveIntensity: .12 }), 'Marble ribbon green': M('#00b56c', 0, .3, { emissive: '#00b56c', emissiveIntensity: .16 }) });
}
const TONE = { glass: { roughness: .34 }, xylo: { roughness: .34, clearcoat: 1, clearcoatRoughness: .08 }, bell: { roughness: .3, metalness: .35, clearcoat: 1, clearcoatRoughness: .05 }, drum: { roughness: .5, clearcoat: .2, clearcoatRoughness: .3 }, tongue: { roughness: .3, metalness: .55, clearcoat: .6, clearcoatRoughness: .1 }, crystal: { roughness: .2, clearcoat: 1 } };

async function load(url) {
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url); g.scene.updateMatrixWorld(true); const v = new V();
  g.scene.traverse(o => { if (!o.isMesh) return; let p = o; while (p && !p.name.includes('|') && !/^(GlassTube|Xylo|Bell|Drum|Tongue|Crystal|MARBLE|CHUTE)/.test(p.name)) p = p.parent; const root = p.name.split('|')[0].replace(/(INST_|_).*$/, ''), key = Object.keys(NAMES).find(k => root.startsWith(k)), k = key ? NAMES[key] : root.startsWith('MARBLE') ? 'marble' : 'chute';
    const mt = o.material.name.startsWith('TONE') ? 'TONE' : o.material.name, G = (kinds[k] ||= {})[mt] ||= { p: [], n: [], c: [], i: [] }, a = o.geometry.attributes, off = G.p.length / 3, nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < a.position.count; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(o.matrixWorld); G.p.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); G.n.push(v.x, v.y, v.z); const c = a.color ? a.color.getX(i) : 1; G.c.push(c, c, c); }
    const ix = o.geometry.index; for (let i = 0; i < ix.count; i++) G.i.push(ix.getX(i) + off); });
}
/** Shape of one part at the size of its note; the mounts are stretched so that all of them end at the wall. */
function shape(kind, mt, midi) {
  const id = kind + mt + midi; if (geos.has(id)) return geos.get(id); const G = kinds[kind][mt], s = midi ? sizeOf(midi) : 1, p = new Float32Array(G.p), z0 = -.17 * s, z1 = -BACK + .072 * s;
  if (midi) for (let i = 0; i < p.length; i += 3) { const z = p[i + 2]; p[i] *= s; p[i + 1] *= s; p[i + 2] = z > -.17 ? z * s : z < -.55 ? -BACK + (z + .622) * s : z0 + (z1 - z0) * (-.17 - z) / .38; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(G.n), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(G.c), 3)); g.setIndex(G.i); geos.set(id, g); return g;
}
function build(kind, midi, tone) {
  const o = new THREE.Group(); for (const mt in kinds[kind]) { const m = new THREE.Mesh(shape(kind, mt, midi), mt === 'TONE' ? tone : mats[mt]), see = /glass$/i.test(mt); m.castShadow = !see; m.receiveShadow = !see; if (see) m.renderOrder = 3; o.add(m); } return o;
}
const dot = (stops, n = 128) => { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (const [k, v] of stops) g.addColorStop(k, v); x.fillStyle = g; x.fillRect(0, 0, n, n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

export const Stage = {
  async init(canvas) {
    renderer = setup(new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })); renderer.setClearColor(0, 0); scene = new THREE.Scene(); scene.environment = env = studioLight(renderer); scene.environmentIntensity = .62; cam = new THREE.PerspectiveCamera(28, 1, .5, 80);
    sun = new THREE.DirectionalLight('#fff1dc', 2.7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -.0004; sun.shadow.normalBias = .012; scene.add(sun, sun.target); scene.add(new THREE.HemisphereLight('#eaf0ff', '#6a6472', .5));
    materials(); await load('assets/pieces.glb');
    wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ roughness: .8 })); wall.position.z = -BACK; wall.receiveShadow = true; scene.add(wall);
    marble = build('marble', 0); marble.scale.setScalar(R / .22); marble.traverse(o => { if (o.isMesh) o.castShadow = o.material !== mats['Marble glass']; }); const ball = new THREE.Mesh(new THREE.SphereGeometry(.2, 20, 14), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); ball.castShadow = true; marble.add(ball); scene.add(marble);
    chute = build('chute', 0); chute.position.y = .1; scene.add(chute); chute.traverse(o => { if (o.isMesh) { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) < -.2) p.setZ(i, -.2 + (p.getZ(i) + .2) * (BACK - .2) / .422); } });
    // side rails: dark wood, a brass edge and a felt strip that the marble touches
    for (const s of [-1, 1]) { const g = new THREE.Group(), bar = (w, d, x, z, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, 90, d), m); q.position.set(s * x, -30, z); q.castShadow = q.receiveShadow = true; g.add(q); }, wood = new THREE.MeshPhysicalMaterial({ color: '#3a2015', roughness: .36, clearcoat: .7, clearcoatRoughness: .2 }); bar(.15, .72, WIDE + .115, -.11, wood); bar(.03, .3, WIDE + .025, .02, new THREE.MeshStandardMaterial({ color: '#5e1420', roughness: 1 })); bar(.022, .022, WIDE + .05, .251, new THREE.MeshStandardMaterial({ color: '#e8bb6b', metalness: 1, roughness: .25 })); scene.add(g); }
    const soft = dot([[0, '#fff'], [.25, 'rgba(255,255,255,.55)'], [.6, 'rgba(255,255,255,.12)'], [1, 'rgba(255,255,255,0)']]); Stage.soft = soft;
    spot = new THREE.PointLight('#fff', 0, 5, 1.6); spot.position.z = .7; scene.add(spot);
    const N = 900, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 4), 4)); g.setDrawRange(0, 0);
    dots = new THREE.Points(g, new THREE.PointsMaterial({ size: .42, map: dot([[0, '#fff'], [.42, '#fff'], [.5, 'rgba(20,24,44,.62)'], [.62, 'rgba(20,24,44,.3)'], [1, 'rgba(20,24,44,0)']], 64), vertexColors: true, transparent: true, depthWrite: false, toneMapped: false })); dots.frustumCulled = false; dots.renderOrder = 5; scene.add(dots);
    beats = new THREE.Points(new THREE.BufferGeometry(), dots.material.clone()); beats.material.size = .8; beats.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(300 * 3), 3)); beats.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(300 * 4), 4)); beats.frustumCulled = false; beats.renderOrder = 5; scene.add(beats);
    ring = new THREE.Group(); for (const [a, b, c, o] of [[R * 1.55, .034, '#ffffff', 1], [R * 1.55, .058, '#141a30', .55]]) { const m = new THREE.Mesh(new THREE.TorusGeometry(a, b / 1, 10, 48), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, toneMapped: false, depthWrite: false })); m.scale.z = .2; m.renderOrder = o === 1 ? 7 : 6; ring.add(m); } ring.visible = false; scene.add(ring);
    ripple = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 56), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); m.renderOrder = 6; m.visible = false; m.t = 9; scene.add(m); return m; });
  },
  resize(w, h, dpr) { W = w; H = h; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); cam.aspect = w / h; },
  pad(t, r, b, l) { Object.assign(pad, { top: t, right: r, bottom: b, left: l }); },
  async wall(i) {
    const [n, rough, bumpy, tint] = WALLS[i]; if (!wallTex[n]) { const L = new THREE.TextureLoader(), t = await Promise.all([L.loadAsync(`assets/${n}.webp`), L.loadAsync(`assets/${n}-n.webp`)]); t.forEach((q, k) => { q.wrapS = q.wrapT = THREE.RepeatWrapping; q.repeat.set(15, 15); q.anisotropy = 8; if (!k) q.colorSpace = THREE.SRGBColorSpace; }); wallTex[n] = t; }
    const m = wall.material; m.color.set(tint); m.map = wallTex[n][0]; m.normalMap = wallTex[n][1]; m.roughness = rough; m.normalScale.setScalar(bumpy); m.envMapIntensity = i === 1 ? 1 : .8; m.needsUpdate = true;
  },
  // ---- instruments ----
  add(p, grey) {
    const c = new THREE.Color(colorOf(p.midi)), tone = new THREE.MeshPhysicalMaterial({ color: c, vertexColors: true, ...TONE[p.kind] }); tone.emissive = c.clone(); tone.emissiveIntensity = 0; const o = build(p.kind, p.midi, tone), len = sizeOf(p.midi);
    const h = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: Stage.soft, color: colorOf(p.midi, .7, .2), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); h.scale.set(len * 3.6, len * 2.5, 1); h.position.z = -BACK + .02; h.renderOrder = 1; o.add(h);
    const f = new THREE.Mesh(h.geometry, h.material.clone()); f.scale.set(len * 2, len * .95, 1); f.position.z = .2; f.renderOrder = 8; o.add(f); o.traverse(q => { q.piece = p; }); const it = { p, o, tone, h, f, e: 0, base: 0, va: p.a, push: 0, bad: 0, len }; pieces.push(it); scene.add(o); return it;
  },
  remove(it) { scene.remove(it.o); it.tone.dispose(); it.h.material.dispose(); it.f.material.dispose(); it.h.geometry.dispose(); pieces.splice(pieces.indexOf(it), 1); },
  clear() { while (pieces.length) Stage.remove(pieces[0]); }, get pieces() { return pieces; },
  strike(it, x, y, v, mark) { it.h.material.color.set(mark || colorOf(it.p.midi, .7, .2)); const lit = mark || colorOf(it.p.midi, .75, .17); it.e = 1; it.push = Math.min(1, v / 7); spot.color.set(lit); spot.intensity = 5; spot.position.set(x, y, .55); const r = ripple.reduce((a, b) => b.t > a.t ? b : a); r.t = 0; r.visible = true; r.position.set(x, y, .02); r.material.color.set(mark || colorOf(it.p.midi, .8, .14)); },
  dim() { for (const it of pieces) { it.e = 0; it.base = 0; } },
  // ---- the line of flight ----
  path(legs, t0, t1, goal, col, beat) {
    { const P = beats.geometry.attributes.position, C = beats.geometry.attributes.color; let n = 0; if (beat) for (let k = 0; n < 300; k++) { const t = beat.t0 + k * beat.unit; if (t > t1) break; const q = where(legs, t), f = (t1 - t) / .3; P.setXYZ(n, q.x, q.y, .01); C.setXYZW(n++, 1, 1, 1, Math.min(1, f)); } beats.geometry.setDrawRange(0, n); P.needsUpdate = C.needsUpdate = true; beats.visible = n > 0; }
    const P = dots.geometry.attributes.position, C = dots.geometry.attributes.color; let n = 0; const dt = .03;
    for (let t = t0; t < t1 && n < 899; t += dt) { const q = where(legs, t), k = (t - t0) / (t1 - t0); P.setXYZ(n, q.x, q.y, 0); C.setXYZW(n++, 1, 1, 1, k > .75 ? (1 - k) * 4 : .95); }
    dots.geometry.setDrawRange(0, n); P.needsUpdate = C.needsUpdate = true; dots.visible = n > 0; ring.visible = !!goal; if (goal) { ring.position.set(goal.x, goal.y, 0); ring.children[0].material.color.set(col); }
  },
  noPath() { dots.visible = beats.visible = ring.visible = false; },
  marble(q, dt, show = true) { marble.visible = show; if (!show) return; marble.position.set(q.x, q.y, 0); if (dt) { marble.rotateOnWorldAxis(Stage.X ||= new V(1, 0, 0), dt * 2.2); marble.rotateOnWorldAxis(Stage.Z ||= new V(0, 0, 1), -(q.vx || 0) * dt / R * .5); } },
  // ---- camera ----
  room() { return { w: Math.max(80, W - pad.left - pad.right), h: Math.max(80, H - pad.top - pad.bottom) }; },
  /** Show a place: x, y, and how much must fit (half width, half height); side view amounts ox, oy. */
  look(x, y, hw, hh, ox = .1, oy = .12, k = 5) {
    const t = Math.tan(cam.fov * Math.PI / 360), w = Math.max(80, W - pad.left - pad.right), h = Math.max(80, H - pad.top - pad.bottom); const d = Math.max(hh / (t * h / H), hw / (t * cam.aspect * w / W));
    const up = 2 * t * d / H; Object.assign(eye, { tx: x - (pad.left - pad.right) / 2 * up, ty: y + (pad.top - pad.bottom) / 2 * up, td: d, tox: ox, toy: oy, k });
  },
  snap() { Object.assign(eye, { x: eye.tx, y: eye.ty, d: eye.td, ox: eye.tox, oy: eye.toy }); },
  toWall(px, py) { const v = new V(px / W * 2 - 1, 1 - py / H * 2, .5).unproject(cam).sub(cam.position), k = -cam.position.z / v.z; return { x: cam.position.x + v.x * k, y: cam.position.y + v.y * k }; },
  toScreen(x, y, z = 0) { const v = new V(x, y, z).project(cam); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H }; },
  pick(px, py, slack = .16) { const q = Stage.toWall(px, py); let best = null, bd = slack; for (const it of pieces) { const c = Math.cos(it.p.a), s = Math.sin(it.p.a), dx = q.x - it.p.x, dy = q.y - it.p.y, u = Math.max(-it.len / 2, Math.min(it.len / 2, dx * c + dy * s)), d = Math.hypot(dx - u * c, dy - u * s) - THICK * it.len; if (d < bd) { bd = d; best = it; } } return best; },
  frame(dt, time) {
    const k = 1 - Math.exp(-dt * eye.k); eye.x += (eye.tx - eye.x) * k; eye.y += (eye.ty - eye.y) * k; eye.d += (eye.td - eye.d) * k; eye.ox += (eye.tox - eye.ox) * k; eye.oy += (eye.toy - eye.oy) * k;
    const l = Math.hypot(eye.ox, eye.oy, 1); cam.position.set(eye.x + eye.ox / l * eye.d, eye.y + eye.oy / l * eye.d, eye.d / l); cam.lookAt(eye.x, eye.y, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const y = Math.round(eye.y * 2) / 2, reach = Math.min(9, eye.d * .36 * Math.max(1, cam.aspect * .8)); wall.position.y = Math.round(eye.y / 4) * 4; sun.position.set(-4.2, y + 7.5, 9); sun.target.position.set(0, y, 0); const sc = sun.shadow.camera; if (Math.abs(sc.right - reach) > .4) { sc.left = sc.bottom = -reach; sc.right = sc.top = reach; sc.near = 1; sc.far = 24; sc.updateProjectionMatrix(); }
    spot.intensity *= Math.exp(-dt * 6);
    for (const it of pieces) {
      it.e *= Math.exp(-dt * 4.2); it.push *= Math.exp(-dt * 9); const e = it.e + it.base * .3; it.tone.emissiveIntensity = e * 1.25 + (it.bad ? .1 : 0); it.h.material.opacity = Math.min(1, e * .62); it.f.material.opacity = it.e * .3; const s = Math.sin(time * 46) * it.push * .016;
      it.o.position.set(it.p.x + Math.sin(it.p.a) * s, it.p.y - Math.cos(it.p.a) * s, 0); it.va += Math.PI * Math.round((it.p.a - it.va) / Math.PI); it.va += (it.p.a - it.va) * (1 - Math.exp(-dt * 40)); it.o.rotation.z = it.va; it.tone.color.set(it.bad ? '#8b3038' : colorOf(it.p.midi));
    }
    for (const r of ripple) { r.t += dt; if (r.t > .6) { r.visible = false; continue; } const q = r.t / .6; r.scale.setScalar(.12 + .5 * (1 - (1 - q) ** 3)); r.material.opacity = (1 - q) ** 2 * .8; }
    if (ring.visible) ring.scale.setScalar(1 + .09 * Math.sin(time * 5)); renderer.render(scene, cam);
  },
  /** Small pictures of instruments for the tray. list: [[kind, midi]]; returns data urls. */
  pictures(list, w = 176, h = 104) {
    const s = new THREE.Scene(); s.environment = env; s.environmentIntensity = .8; const l = new THREE.DirectionalLight('#fff', 2.4); l.position.set(-2, 4, 5); s.add(l); const c = new THREE.PerspectiveCamera(16, w / h, .1, 30), out = [], dpr = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(w, h, false);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d');
    for (const [kind, midi] of list) { const tone = new THREE.MeshPhysicalMaterial({ color: colorOf(midi), vertexColors: true, ...TONE[kind] }), o = build(kind, midi, tone); s.add(o); c.position.set(.62, 1.15, 4.1); c.lookAt(0, .0, -.05); c.fov = 7.6; c.updateProjectionMatrix(); renderer.render(s, c); x.clearRect(0, 0, w, h); x.drawImage(renderer.domElement, 0, 0); out.push(cv.toDataURL()); s.remove(o); tone.dispose(); }
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); return out;
  },
  /** Puts these colours into the marble. */
  skin(c) { ['blue', 'white', 'green'].forEach((n, i) => { const m = mats['Marble ribbon ' + n]; m.color.set(c[i]); m.emissive.set(c[i]); }); },
  /** Pictures of marbles with other colours; the marble keeps its own. */
  marbles(list, w = 176) {
    const was = ['blue', 'white', 'green'].map(n => '#' + mats['Marble ribbon ' + n].color.getHexString()), s = new THREE.Scene(); s.environment = env; s.environmentIntensity = .8; const l = new THREE.DirectionalLight('#fff', 2.6); l.position.set(-2, 4, 5); s.add(l); const c = new THREE.PerspectiveCamera(7.4, 1, .1, 30), out = [], dpr = renderer.getPixelRatio(); c.position.set(0, .5, 3.7); c.lookAt(0, 0, 0); renderer.setPixelRatio(1); renderer.setSize(w, w, false);
    const cv = document.createElement('canvas'); cv.width = cv.height = w; const x = cv.getContext('2d'), o = build('marble', 0); o.rotation.set(.5, .6, .3); s.add(o); for (const k of list) { Stage.skin(k); renderer.render(s, c); x.clearRect(0, 0, w, w); x.drawImage(renderer.domElement, 0, 0); out.push(cv.toDataURL()); }
    Stage.skin(was); renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); return out;
  },
  get info() { return renderer.info.render; }, get cam() { return cam; }, eye,
};
