/* A six-pin padlock that really works: the key's cuts lift the pins to the shear line, only then can the plug turn, the cam lets the balls in and the shackle springs up.
   const lock = createLock(); scene.add(lock.object); lock.open(); each frame: lock.update(dt);
   Modelled in centimetres, delivered in metres. Keyway at the bottom, y up, standing on y = 0. */
import { THREE } from './three.js';
import { ghost, mat, own, words } from './studio.js';
import { TAU, V3, alongX, at, bake, bolts, boxUV, clamp, coil, cost, crease, cut, disc, ease, faceUV, free, group, hole, lathe, merge, mesh, pocket, poly, rect, rod, spring } from './shapes.js';

const W = 5.6, H = 5.2, D = 2.4, AX = -0.6, R = 0.65, LEG = 1.85, LR = 0.45, BALL = 0.3, BY = 4.1, END = 2.55, REST = -0.28, TOP = 0.36, DRIVER = 0.5, UP = 1.78, OUT = 3.6;
const PY = [0, 1, 2, 3, 4, 5].map(i => 0.75 + i * 0.42), depth = c => 0.3 - clamp(c, 0, 9) * 0.055;
/** Cam radius facing a ball, by how far the plug has turned. */
const camR = a => 0.18 + 0.15 * Math.min(1, Math.abs(Math.cos(a)) * 1.25) ** 3;

export function createLock({ cuts = [3, 6, 1, 7, 4, 2], keyCuts = cuts, body: colour = null, detail = 'high' } = {}) {
  const hi = detail === 'high', q = n => Math.max(8, Math.round(n * (hi ? 1 : 0.5))), L = (p, n = 40) => lathe(p, q(n)), M = mat;
  const skin = own('brass'), front = own('brass'), plugSkin = own('brassTurned'), inner = own('brassPolish', { roughness: 0.2 }), badge = []; if (colour) { skin.color.set(colour); front.color.set(colour); }
  const parts = [], works = new THREE.Group(), object = new THREE.Group(); object.name = 'lock';
  const part = (id, name, info, shift, pin, ...objs) => { const g = group(objs); works.add(g); parts.push({ id, name, info, object: g, shift: V3(...shift), pin: V3(...pin) }); return g; };

  // ---- body: two halves, the back one with every bore really milled ----
  const solid = (from, to) => { const g = cut(rect(W, H, 0.46, 0, H / 2), D, 0.17, { seg: q(12), soft: hi ? 5 : 3 }).translate(0, 0, -D / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, clamp(p.getZ(i), from, to)); return boxUV(crease(g, 24), 0.5); };
  const x0 = AX - R, x1 = AX + R, lo = LEG - LR - 0.02, hi2 = LEG + LR + 0.02, c0 = AX - 0.5, c1 = AX + 0.5, y0 = BY - BALL - 0.01, y1 = BY + BALL + 0.01, k = 0.46, h = W / 2, ch = PY.slice().reverse().flatMap(y => [[x1, y + 0.15], [AX + END, y + 0.15], [AX + END, y - 0.15], [x1, y - 0.15]]);
  const islands = [[[-hi2, H], [-h, H, k], [-h, 0, k], [x0, 0], [x0, 3.3], [c0, 3.3], [c0, y0], [-lo, y0], [-lo, 0.7], [-hi2, 0.7]], [[x1, 0], [h, 0, k], [h, H, k], [hi2, H], [hi2, 3.45], [lo, 3.45], [lo, y0], [c1, y0], [c1, 3.3], [x1, 3.3], ...ch], [[-lo, H], [lo, H], [lo, y1], [c1, y1], [c1, 4.5], [c0, 4.5], [c0, y1], [-lo, y1]]];
  /** The far half of a drilled hole, seen from inside. */
  const trough = (r, len, x, y, flat) => { const g = new THREE.CylinderGeometry(r, r, len, q(26), 1, true, Math.PI / 2, Math.PI).toNonIndexed(), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i += 3) for (const a of [p, n]) { const t = [a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)]; a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2)); a.setXYZ(i + 2, ...t); } for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); if (flat) g.rotateZ(Math.PI / 2); return mesh(g.translate(x, y, 0), inner); };
  const shell = bake(group(mesh(solid(-D / 2, -0.95), skin), islands.map(p => mesh(boxUV(cut(poly(p), 0.95, 0, { seg: q(12) }).translate(0, 0, -0.95), 0.5), skin)), trough(R, 3.3, AX, 1.65), trough(0.5, 1.2, AX, 3.9), trough(LR + 0.02, 4.5, -LEG, 2.95), trough(LR + 0.02, 1.75, LEG, 4.325), trough(BALL + 0.01, 2 * lo, 0, BY, true), PY.map(y => trough(0.15, END - R, AX + (END + R) / 2, y, true)),
    PY.map(y => mesh(alongX(L([[0, 0], [0.16, 0], [0.16, 0.006], [0.145, 0.012], [0, 0.012]], 22)), M('brassPolish'), h - 0.004, y, 0))));
  const faceplate = mesh(solid(-0.012, D / 2), front), w1 = at(words(3.9, 1.5, [['6 PIN', 0.4, 0.33], ['HARDENED STEEL SHACKLE', 0.135, 0.76]], { color: '#5e3f12', spacing: '9px' }), 0, 2.75, D / 2 + 0.004), line = mesh(cut(pocket(rect(4.72, 4.32, 0.36), rect(4.64, 4.24, 0.32)), 0.004, 0), own('dark', { color: '#7a5418', roughness: 0.5 }), 0, H / 2, D / 2 - 0.001);
  badge.push(w1, line);
  const collar = z => { const s = [-LEG, LEG].map(x => mesh(L([[LR + 0.012, 0], [LR + 0.13, 0], [LR + 0.13, 0.05], [LR + 0.09, 0.09], [LR + 0.012, 0.09]], 44), M('rubber'), x, H - 0.012, 0)); return s; };
  const lid = () => { const s = new THREE.Shape(); s.moveTo(-hi2 - 0.1, 0); s.lineTo(-hi2, 0); s.absarc(-LEG, 0, LR + 0.02, Math.PI, 0, true); s.lineTo(lo, 0); s.absarc(LEG, 0, LR + 0.02, Math.PI, 0, true); s.lineTo(hi2 + 0.1, 0); s.lineTo(hi2 + 0.1, 0.98); s.lineTo(-hi2 - 0.1, 0.98); s.closePath(); return mesh(boxUV(cut(s, 0.02, 0, { seg: q(20) }).rotateX(-Math.PI / 2)), skin, 0, H - 0.0195, 0); };
  const seals = bake(group(collar(), lid(), mesh(L([[R + 0.005, 0], [R + 0.3, 0], [R + 0.3, -0.02], [R + 0.26, -0.045], [R + 0.005, -0.045]], 48), M('steel'), AX, 0.004, 0), mesh(L([[0, 0], [0.13, 0], [0.13, -0.006], [0, -0.006]], 20), M('hole'), 1.5, 0, 0)));

  // ---- shackle ----
  const top = H + 1.35, leg = y => { const p = [[0, y - 0.09], [LR - 0.1, y - 0.09], [LR, y]]; if (y < 2) p.push([LR, 1.88], [LR - 0.05, 1.93], [LR - 0.05, 2.03], [LR, 2.08]); for (let i = 0; i <= 14; i++) { const d = -0.24 + i * 0.48 / 14; p.push([Math.min(LR, 0.63 - Math.sqrt(BALL * BALL - d * d)), BY + d]); } p.push([LR, top], [0, top]); return L(p, 48); };
  const bow = bake(group(mesh(new THREE.TorusGeometry(LEG, LR, q(48), q(96), Math.PI), M('chrome'), 0, top), mesh(leg(1.62), M('chrome'), -LEG), mesh(leg(3.62), M('chrome'), LEG))); for (const m of bow.children) m.position.x += LEG; const swing = group(bow); swing.position.x = -LEG;
  const push = spring(6, 0.3, 0.05, M('steel'), q(24), 10); push.position.set(-LEG, 0.7, 0);

  // ---- plug, pins, springs ----
  const way = [[-0.56, -0.05], [-0.56, 0.05], [-0.5, 0.115], [-0.3, 0.115], [-0.26, 0.05], [-0.14, 0.05], [-0.1, 0.115], [0.42, 0.115], [0.42, -0.115], [0.08, -0.115], [0.04, -0.05], [-0.08, -0.05], [-0.12, -0.115], [-0.5, -0.115]], face = pocket(disc(R - 0.012), poly(way, 0.01));
  const turnUp = g => g.rotateX(-Math.PI / 2), plugBody = mesh(turnUp(cut(face, 3.2, 0.03, { seg: q(32) })), plugSkin, 0, 0.02, 0); faceUV(plugBody.geometry, R, 'y');
  const plugRing = mesh(L([[0.25, 3.24], [0.6, 3.24], [0.6, 3.29], [0.25, 3.29]], 36), M('steel')), keyPins = [], drivers = [], springs = [], sg = coil(9, 0.108, 0.018, q(18), hi ? 8 : 5), dGeo = alongX(L([[0, 0], [0.11, 0], [0.13, 0.02], [0.13, 0.12], [0.085, 0.16], [0.085, 0.34], [0.13, 0.38], [0.13, 0.48], [0.11, 0.5], [0, 0.5]], 26)), LEN = cuts.map(c => R - depth(c));
  PY.forEach((y, i) => { const n = LEN[i]; keyPins.push(mesh(alongX(L([[0, 0], [0.045, 0], [0.13, 0.1], [0.13, n - 0.015], [0.115, n], [0, n]], 26)), M('brassPolish'), 0, y, 0)); drivers.push(mesh(dGeo, M('polish'), 0, y, 0)); const s = mesh(sg, M('steel'), 0, y, 0); s.rotation.z = -Math.PI / 2; springs.push(s); });
  const camShape = new THREE.Shape(); for (let i = 0; i < 72; i++) { const a = i / 72 * TAU, r = camR(a); i ? camShape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : camShape.moveTo(r, 0); } camShape.closePath();
  const cam = bake(group(mesh(turnUp(cut(camShape, 0.56, 0.02)), M('steel'), 0, BY - 0.28), mesh(rod(0.17, 3.24, 4.46, 24), M('polish')), mesh(L([[0, 4.38], [0.3, 4.38], [0.3, 4.43], [0, 4.43]], 30), M('dark')))), turning = group(plugBody, plugRing), pinTurn = group(keyPins), camTurn = group(cam); [turning, pinTurn, camTurn].forEach(g => { g.position.x = AX; });
  const ballGeo = new THREE.SphereGeometry(BALL, q(36), q(24)), balls = [mesh(ballGeo, M('chrome')), mesh(ballGeo, M('chrome'))], plunger = mesh(alongX(L([[0, 0], [0.2, 0], [0.24, 0.03], [0.24, 1.15], [0.2, 1.19], [0, 1.19]], 28)), M('polish'), 0, BY, 0); balls.forEach(b => { b.position.y = BY; });

  // ---- key ----
  const K = keyCuts.map(depth), ridge = y => { let v = TOP; PY.forEach((p, i) => { v = Math.min(v, K[i] + Math.max(0, Math.abs(y - p) - 0.075) * 1.15); }); return Math.min(v, (3.2 - y) * 1.1 - 0.42); }, blade = lowX => { const runs = []; let run = null; const put = (v, y) => { if (v > lowX + 0.012) { if (!run) runs.push(run = [[lowX, y]]); run.push([v, y]); } else if (run) { run.push([lowX, y]); run = null; } }; put(TOP, -0.3); for (let y = 0.2; y <= 3.2; y += 0.0125) put(ridge(y), y); put(-9, 3.2); return runs.map(pts => { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); s.closePath(); return s; }); };
  const layer = (shape, z0, z1) => mesh(boxUV(cut(shape, z1 - z0, 0.006, { soft: 1 })), M('nickel'), 0, 0, z0), strip = (a, b, y = 3.0) => poly([[a, -0.3], [b, -0.3], [b, y - 0.1], [a, y - 0.2]]);
  const head = [[-0.55, -0.12, 0.05], [-0.55, -0.42, 0.12], [-1.28, -0.95, 0.4], [-1.28, -2.75, 0.33], [-0.75, -3.2, 0.33], [0.65, -3.2, 0.33], [1.18, -2.75, 0.33], [1.18, -0.95, 0.4], [0.45, -0.42, 0.12], [0.45, -0.12, 0.05]], hs = poly(head), rimIn = poly([[-1.08, -1.05, 0.34], [-1.08, -2.66, 0.25], [-0.66, -3.0, 0.25], [0.56, -3.0, 0.25], [0.98, -2.66, 0.25], [0.98, -1.05, 0.34], [0.42, -0.66, 0.2], [-0.52, -0.66, 0.2]]); hole(hs, 0.3, -0.05, -2.62);
  const code = [1, -1].map(f => at(words(1.5, 0.6, [[keyCuts.join(' '), 0.42, 0.5]], { color: '#4a443a' }), -0.05, -1.5, f * 0.102, 0, f > 0 ? 0 : Math.PI, 0));
  const keyMesh = bake(group(layer(blade(-0.5), -0.046, 0.046), layer(strip(-0.5, -0.3), 0.044, 0.095), layer(blade(-0.1), 0.044, 0.095), layer(blade(0.08), -0.095, -0.044), layer(strip(-0.5, -0.12), -0.095, -0.044), layer(hs, -0.1, 0.1), ...[-1, 1].map(f => mesh(boxUV(cut(pocket(poly(head), rimIn), 0.07, 0.025)), M('nickel'), 0, 0, f > 0 ? 0.085 : -0.155)), mesh(L([[0.3, 0], [0.37, 0], [0.37, 0.27], [0.3, 0.27]], 34).rotateX(Math.PI / 2), M('nickel'), -0.05, -2.62, -0.135))), keySlide = group(keyMesh, code), keyTurn = group(keySlide); keyTurn.position.x = AX;

  // ---- put together ----
  part('body', 'Body', 'One block of brass. Every bore is drilled where a part has to move.', [0, 0, 0], [2.4, 0.7, 0.9], shell, seals); part('front', 'Front half', 'The near side of the body. Look inside to see through it.', [-5.4, 0, 2.2], [-2.3, 4.7, 1.2], faceplate, w1, line);
  part('shackle', 'Shackle', 'Hardened steel. A notch in each leg catches a locking ball.', [0, 2.6, 1.6], [0, top + LEG + 0.4, 0], swing); part('spring', 'Shackle spring', 'Throws the shackle up when the balls let go.', [0, 0, 1.6], [-LEG, 1.1, 0.4], push);
  part('plug', 'Plug', 'The part the key turns. It can only turn when no pin crosses its edge.', [0, 0, 1.6], [AX - 0.3, 0.3, 0.7], turning); part('keyPins', 'Key pins', 'Each has its own length and rides on the key’s cuts.', [0.75, 0, 2.6], [AX + 0.45, PY[5], 0.2], pinTurn); part('drivers', 'Driver pins', 'Block the plug until all six sit exactly at its edge.', [1.5, 0, 2.6], [AX + 1, PY[2], 0.2], ...drivers); part('springs', 'Pin springs', 'Press the pins down on to the key.', [2.3, 0, 2.6], [AX + 2, PY[4], 0.2], ...springs);
  part('cam', 'Cam', 'Turns with the plug. Its hollows make room for the balls.', [0, 0.5, 1.6], [AX, 4.45, 0.3], camTurn); part('balls', 'Locking balls', 'Two steel balls hold both legs of the shackle.', [0, 0.5, 1.6], [1.2, BY, 0.3], ...balls, plunger); part('key', 'Key', 'Six cuts, one for each pin.', [0, -0.35, 1.6], [AX, -2, 0.2], keyTurn);
  works.scale.setScalar(0.01); object.add(works); const P = Object.fromEntries(parts.map(p => [p.id, p])), on = {}, emit = (n, a) => (on[n] || []).forEach(f => f(a)), fits = LEN.map((n, i) => Math.abs(K[i] + n - R) < 0.02), lifted = PY.map(() => 0);
  let step = 0, goal = 0, apart = 0, see = 0, wait = 0, rattle = 0; const SPEED = [0.75, 1.15, 5.5, 1.5], last = PY.map(() => false);
  const api = {
    object, parts, /** Real size in metres. */ size: V3(W / 100, (top + LEG + LR) / 100, D / 100), cuts, keyCuts, /** True if this key opens this lock. */ fits: fits.every(Boolean), key: keyTurn, busy: false,
    on(n, f) { (on[n] = on[n] || []).push(f); return api; },
    /** The whole movement as one number: 0 key outside, 1 key in, 2 turned, 3 shackle up, 4 swung open. */ get step() { return step; }, set step(v) { step = goal = clamp(v, 0, 4); pose(); }, get isOpen() { return step > 2.9; },
    /** Plays the movement. A key that does not fit jams and slides out again (event `jam`). */ open() { goal = 4; }, close() { goal = 0; },
    /** For lock-picking games: hide the key (`lock.key.visible = false`), lift pin i by k (0 to 1). Returns 'low', 'set' or 'high'. When all are set, open() works without a key. */ pick(i, k) { lifted[i] = clamp(k); pose(); return api.pinState(i); }, pinState(i) { const e = REST + lifted[i] * 0.75 + LEN[i] - R; return e < -0.035 ? 'low' : e > 0.035 ? 'high' : 'set'; }, get picked() { return PY.every((_, i) => api.pinState(i) === 'set'); },
    explode(k) { apart = k; const e = ease(clamp(k)); parts.forEach(p => p.object.position.copy(p.shift).multiplyScalar(e)); }, look(k) { see = k; ghost([front, plugSkin], k); badge.forEach(b => { b.visible = k < 0.35; }); faceplate.castShadow = plugBody.castShadow = k < 0.5; }, get apart() { return apart; }, get glass() { return see; }, colour(c) { skin.color.set(c); front.color.set(c); },
    update(dt) {
      if (rattle > 0) rattle = Math.max(0, rattle - dt); api.busy = step !== goal || wait > 0; if (wait > 0) { wait -= dt; pose(); return; } if (step === goal) { if (rattle > 0) pose(); return; }
      const byHand = !keyTurn.visible, dir = Math.sign(goal - step), i = clamp(dir > 0 ? Math.floor(step + 1e-6) : Math.ceil(step - 1e-6) - 1, 0, 3), was = step; if (byHand && i === 0) { step = dir > 0 ? 1 : 0; pose(); return; }
      step = clamp(step + dir * dt * SPEED[i] * (dir < 0 && i === 2 ? 0.5 : 1), i, i + 1); if (Math.abs(goal - step) < 1e-6 || (goal - step) * dir < 0) step = goal; else if (Math.abs(step - Math.round(step)) < 1e-4) step = Math.round(step);
      if (i === 1 && dir > 0 && !(byHand ? api.picked : api.fits) && step > 1.045) { step = 1.045; goal = 0; rattle = 0.4; wait = 0.55; emit('jam'); }
      if (step === i + (dir > 0 ? 1 : 0) && was !== step) { emit(dir > 0 ? ['in', 'turn', 'pop', 'open'][i] : ['out', 'back', 'shut', 'swing'][i]); wait = [0.18, 0.12, 0.25, 0][i]; } pose();
    },
    cost: () => cost(object), dispose() { free(object, [skin, front, plugSkin, inner, line.material, w1.material]); },
  };
  function pose() {
    const inn = keyTurn.visible ? ease(clamp(step)) : 0, turn = ease(clamp(step - 1)) * Math.PI / 2 + (rattle > 0 ? Math.sin(rattle * 60) * 0.05 * rattle : 0), pop = clamp(step - 2), up = (pop < 1 ? 1 - (1 - pop) ** 2 : 1) * UP, open = ease(clamp(step - 3)), slide = -(1 - inn) * OUT;
    keySlide.position.y = slide; for (const g of [turning, pinTurn, camTurn, keyTurn]) g.rotation.y = -turn; const picked = !keyTurn.visible;
    PY.forEach((y, i) => { let tip = REST + lifted[i] * 0.75; if (!picked) { tip = REST; const l = y - slide; for (const o of [-0.05, 0, 0.05]) if (l + o < 3.2 && l + o > -0.3) tip = Math.max(tip, ridge(l + o)); } const e = Math.max(R, tip + LEN[i]), d = step > 1.001 ? R : tip + LEN[i]; keyPins[i].position.x = step > 1.001 ? Math.min(tip, R - LEN[i]) : tip; drivers[i].position.x = AX + (step > 1.001 ? R : d); springs[i].position.x = drivers[i].position.x + DRIVER; springs[i].scale.y = AX + END - springs[i].position.x; const on2 = tip > REST + 0.02; if (on2 !== last[i]) { last[i] = on2; if (step < 1) emit('pin', i); } void e; });
    const c = camR(turn); balls[0].position.x = AX - c - BALL; plunger.position.x = AX + c; balls[1].position.x = AX + c + 1.19 + BALL; if (step > 2.02) { balls[0].position.x = AX - camR(Math.PI / 2) - BALL; }
    swing.position.y = up; swing.rotation.y = -open * 2.1; push.stretch(0.83 + up);
  }
  pose(); api.explode(0); return api;
}
