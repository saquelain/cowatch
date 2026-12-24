/* The showroom page. Each machine is one entry in ITEMS: how to build it, how to look at it and which controls it gets. */
import { THREE } from '../../shared/3d/three.js';
import { createEngine } from '../../shared/3d/engine.js';
import { createLock } from '../../shared/3d/lock.js';
import { createRobot } from '../../shared/3d/robot.js';
import { createRifle } from '../../shared/3d/rifle.js';
import { createRacer } from '../../shared/3d/racer.js';
import { createSafe } from '../../shared/3d/safe.js';
import { createExcavator } from '../../shared/3d/excavator.js';
import { createLocomotive } from '../../shared/3d/locomotive.js';
import { createHelicopter } from '../../shared/3d/helicopter.js';
import { createMotorbike } from '../../shared/3d/motorbike.js';
import { createJet } from '../../shared/3d/jet.js';
import { createPinball } from '../../shared/3d/pinball.js';
import { createTank } from '../../shared/3d/tank.js';
import { createWatch } from '../../shared/3d/watch.js';
import { createTypewriter } from '../../shared/3d/typewriter.js';
import { createPiano } from '../../shared/3d/piano.js';
import { createCarbine, createPistol, createShotgun, createSmg, createSniper } from '../../shared/3d/guns.js';
import { loadOperator } from '../../shared/3d/operator.js';
import { ballSound, bikeSound, bikeSounds, diggerSounds, engineSound, gunSounds, heliSounds, jetSound, pianoSound, jetSounds, lockSounds, locoChuff, locoSounds, pinballSounds, rifleSounds, robotSounds, rotorSound, safeSounds, tankSound, tankSounds, soldierSounds, typeSlide, typeSounds, watchSound, watchSounds } from '../../shared/3d/sounds.js';
import { CALM, PHONE, column, cradle, createStage, deskPad, heap, mount, plaza, posts, rollers, treadmill, watchStand } from './stage.js';

const $ = s => document.querySelector(s), el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), detail = PHONE ? 'low' : 'high', S = Synth;
const stage = createStage($('#stage')), dock = $('#dock'), pin = $('#pin'); let item = null, chosen = null, mode = 'whole', sound = true; const LOCKY = 4.35, LS = 55, EY = 0.5;
lockSounds(S); robotSounds(S); rifleSounds(S); safeSounds(S); diggerSounds(S); locoSounds(S); heliSounds(S); bikeSounds(S); jetSounds(S); pinballSounds(S); tankSounds(S); watchSounds(S); typeSounds(S); gunSounds(S); soldierSounds(S); S.define({ tick: { minGap: 40, play() { S.tone(1300, 0.025, { type: 'triangle', vol: 0.05 }); } }, starter() { for (let i = 0; i < 6; i++) { S.noise(0.07, { vol: 0.2, from: 1500, to: 350, when: i * 0.085 }); S.tone(170, 0.075, { type: 'sawtooth', vol: 0.06, when: i * 0.085, slide: 125 }); } }, thump: { minGap: 45, play() { S.tone(92, 0.13, { type: 'triangle', vol: 0.34, slide: 46 }); S.noise(0.07, { vol: 0.2, from: 900, to: 120 }); } } });

// ---- control pieces ----
const pressed = (b, v) => b.setAttribute('aria-pressed', v), button = (cls, text, f) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = f; return b; };
const segment = (label, list, value, f) => { const g = el('div', 'seg'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label); const bs = list.map(([id, text]) => { const b = button('', text, () => { g.set(id); S.play('tick'); f(id); }); g.append(b); return [id, b]; }); g.set = v => bs.forEach(([id, b]) => pressed(b, id === v)); g.set(value); return g; };
const slider = (label, f, step = 0.01) => { const w = el('label', 'slide'), i = el('input'), o = el('output'); i.type = 'range'; i.min = 0; i.max = 1; i.step = step; i.value = 0; i.oninput = () => { w.set(+i.value); f(+i.value); }; w.append(el('span', '', label), o, i); w.set = v => { i.value = v; i.style.setProperty('--k', v * 100 + '%'); }; w.say = t => { if (o.textContent !== t) o.textContent = t; }; w.held = () => i.matches(':active'); w.input = i; return w; };
const toggle = (text, v, f) => { const b = button('check', '', () => { b.set(b.getAttribute('aria-pressed') !== 'true'); S.play('tick'); f(b.getAttribute('aria-pressed') === 'true'); }); const [one, ...rest] = text.split(' '), t = el('span', '', one); t.append(el('em', '', ' ' + rest.join(' '))); b.append(el('i'), t); b.set = x => pressed(b, x); b.set(v); return b; };
const paints = (label, list, f) => { const g = el('div', 'paint'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label); list.forEach(([name, c], i) => { const b = button('', '', () => { [...g.children].forEach(o => pressed(o, o === b)); f(c); stage.touch(false); S.play('tick'); }); b.setAttribute('aria-label', name); b.title = name; b.style.setProperty('--c', c); b.append(el('i')); pressed(b, !i); g.append(b); }); return g; };
const meter = label => { const w = el('div', 'slide meter'), o = el('output'), b = el('i'); w.append(el('span', '', label), o, b); w.set = v => b.style.setProperty('--k', v * 100 + '%'); w.say = t => { if (o.textContent !== t) o.textContent = t; }; return w; };
const starter = m => { const b = button('main', 'Start', () => { if (m.running) m.stop(); else { S.play('starter'); b.disabled = true; setTimeout(() => { m.start(); b.disabled = false; label(); b.focus({ preventScroll: true }); }, 480); } label(); }), label = () => { b.textContent = m.running ? 'Stop' : 'Start'; b.classList.toggle('on', m.running); }; label(); return b; };
/** The engine note of an item, heard only while it is on show. */
const hum = (it, rpm, throttle, slow) => { if (sound && rpm > 0 && item === it && !document.hidden && !it.note && S.context) it.note = engineSound(S.context, S.output); if (it.note) it.note.set(item === it && sound ? rpm : 0, throttle, slow < 1 ? 0 : 0.9); };
/** A button that works for as long as it is held down. */
const holder = (cls, text, f) => { const b = button(cls, text), set = v => { if (b.held === v) return; b.held = v; b.classList.toggle('on', v); f(v); }; b.held = false; b.onclick = null; b.onpointerdown = e => { if (e.button === 0) { b.setPointerCapture(e.pointerId); set(true); } }; b.onpointerup = b.onpointercancel = b.onblur = () => set(false); b.oncontextmenu = e => e.preventDefault(); b.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); set(true); } }; b.onkeyup = () => set(false); return b; };
/** A small joystick for two directions. It springs back when you let go; the arrow keys move it too. */
const joystick = (label, f) => { const w = el('div', 'joy'), p = el('div', 'pad'), k = el('i'), keys = new Set(); p.tabIndex = 0; p.setAttribute('role', 'application'); p.setAttribute('aria-label', label + ': arrow keys lean it'); p.append(k); w.append(el('span', '', label), p); const set = (x, y) => { const d = Math.max(1, Math.hypot(x, y)); x /= d; y /= d; k.style.transform = `translate(${x * 17}px,${-y * 17}px)`; f(x, y); }, from = e => { const b = p.getBoundingClientRect(); set((e.clientX - b.left - b.width / 2) / 20, -(e.clientY - b.top - b.height / 2) / 20); }, arrow = () => set((keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0), (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0)); p.onpointerdown = e => { if (e.button) return; p.setPointerCapture(e.pointerId); p.classList.add('on'); from(e); }; p.onpointermove = e => { if (p.classList.contains('on')) from(e); }; p.onpointerup = p.onpointercancel = () => { p.classList.remove('on'); set(0, 0); }; p.onkeydown = e => { if (e.key.startsWith('Arrow')) { e.preventDefault(); keys.add(e.key); arrow(); } }; p.onkeyup = e => { if (keys.delete(e.key)) arrow(); }; p.onblur = () => { keys.clear(); set(0, 0); }; return w; };
const MODES = [['whole', 'Whole'], ['inside', 'See inside'], ['apart', 'Apart']];

// ---- the machines ----
const ITEMS = [{
  id: 'engine', inner: ['crank', 'timing'], tab: 'Engine', title: 'V8 engine', text: 'Four camshafts, 32 valves, and eight cylinders that fire in turn. Start it, then look inside.',
  views: { whole: { yaw: 0.72, pitch: 0.2, r: 4.2, at: [0, 3.55, 0] }, inside: { yaw: 0.5, pitch: 0.16, r: 4, at: [0, 3.5, 0] }, apart: { yaw: 0.78, pitch: 0.16, r: 6.9, at: [0, 6, 0] } },
  build() {
    const m = this.model = createEngine({ detail }), g = this.object = new THREE.Group(), w = new THREE.Group(); w.scale.setScalar(10); w.position.y = EY; w.add(m.object); g.add(w, cradle(1.7, 4.4)); this.shadow = [6.4, 7.4];
    m.on('fire', () => { if (m.slow < 1 && m.rpm * m.slow < 260) S.play('thump'); });
  },
  controls() {
    const m = this.model, go = starter(m); this.gas = slider('Throttle', v => { m.throttle = v ** 1.6; }); this.slow = toggle('Slow motion', m.slow < 1, v => { this.crawl(v); }); this.gas.set(m.throttle ** (1 / 1.6)); return [go, this.gas, this.seg = segment('View', MODES, mode, setMode), this.slow, paints('Cover colour', [['Red', '#a80f16'], ['Blue', '#173f7d'], ['Green', '#1d4a35'], ['Graphite', '#2b2e31']], c => m.paint(c))];
  },
  crawl(v) { this.model.slow = v ? 1 / 45 : 1; }, onMode(k) { if (k === 'inside') { this.slow.set(true); this.crawl(true); } },
  update(dt) {
    const m = this.model, on = m.rpm > 0; m.update(dt); this.gas.say(on || m.running ? `${Math.round(m.rpm / 10) * 10} rpm` : 'Off');
    hum(this, m.rpm, m.throttle, m.slow); return on;
  },
}, {
  id: 'lock', inner: ['spring', 'plug', 'keyPins', 'drivers', 'springs', 'cam', 'balls'], tab: 'Lock', title: 'Padlock', text: 'The key lifts six pins to one line. Only then can it turn, and the shackle springs up.',
  views: { whole: { yaw: 0.45, pitch: 0.1, r: 4.95, at: [0, 5.35, 0] }, inside: { yaw: 0.2, pitch: 0.06, r: 4.15, at: [0, 6.2, 0] }, apart: { yaw: 0.3, pitch: 0.12, r: 5.5, at: [-0.7, 5.3, 0] } },
  build() { this.object = new THREE.Group(); this.hang = new THREE.Group(); this.hang.scale.setScalar(LS); this.hang.position.y = LOCKY; this.object.add(this.hang, mount(LOCKY + 1.45, -0.66)); this.shadow = [2.9, 2.9]; this.good = this.make(); this.use(this.good); },
  make(keyCuts) { const m = createLock({ detail, keyCuts }); for (const e of ['pin', 'in', 'out', 'turn', 'pop', 'shut', 'jam']) m.on(e, () => S.play('lock-' + e)); m.on('jam', () => { if (!chosen) say('The cuts are wrong', 'The pins stop at the wrong height and block the plug, so the key cannot turn.'); }); return m; },
  use(m) { if (this.model) this.hang.remove(this.model.object); this.model = m; this.hang.add(m.object); if (this.colour) m.colour(this.colour); },
  controls() {
    const go = this.go = button('main', 'Unlock', () => { const m = this.model; if (this.wanted) { this.wanted = false; m.close(); } else { this.wanted = true; m.open(); if (!chosen) say(this.title, this.text); } this.label(); }); this.label = () => { go.textContent = this.wanted ? 'Lock' : 'Unlock'; go.classList.toggle('on', !!this.wanted); };
    this.hand = slider('By hand', v => { const m = this.model, s = m.fits ? v * 4 : Math.min(v * 4, 1.045); m.step = s; this.wanted = s > 2; this.label(); if (!m.fits && v * 4 > 1.1 && !this.stuck) { this.stuck = true; S.play('lock-jam'); } else if (v * 4 < 1) this.stuck = false; stage.touch(); }, 0.002); this.label();
    return [go, this.hand, this.seg = segment('View', MODES, mode, setMode), segment('Key', [['good', 'Right key'], ['bad', 'Wrong key']], this.model.fits ? 'good' : 'bad', id => { this.bad = this.bad || (id === 'bad' ? this.make([5, 2, 6, 3, 1, 7]) : null); const old = this.model, next = id === 'bad' ? this.bad : this.good; if (next === old) return; const see = old.glass, open = old.apart; next.step = 0; this.wanted = false; this.label(); this.use(next); next.look(see); next.explode(open); if (chosen) choose(next.parts.find(p => p.id === chosen.id), false); else say(this.title, this.text); listParts(); stage.touch(); }), paints('Body colour', [['Brass', '#ecc98a'], ['Steel', '#c9cdd1'], ['Graphite', '#4a4f55'], ['Blue', '#3f6fb8']], c => { this.colour = c; this.model.colour(c); })];
  },
  update(dt) { const m = this.model; m.update(dt); if (!m.busy && this.wanted && m.step === 0) { this.wanted = false; this.label(); } if (!this.hand.held()) this.hand.set(m.step / 4); this.hand.say(m.step === 0 ? 'Key out' : m.step <= 1.05 ? (m.step < 1 ? 'Going in' : 'Key in') : m.step <= 2 ? 'Turning' : m.step < 4 ? 'Unlocked' : 'Open'); if (m.busy || m.step !== this.seen) { this.seen = m.step; stage.touch(); return true; } return false; },
}, {
  id: 'robot', inner: [], tab: 'Robot', title: 'Walking robot', text: 'It stands 1.69 metres tall, walks on its own two feet and looks at you while you look at it.',
  views: { whole: { yaw: 0.5, pitch: 0.06, r: 4.15, at: [0, 3.85, 0] }, inside: { yaw: 0.35, pitch: 0.04, r: 4.15, at: [0, 3.85, 0] }, apart: { yaw: 0.6, pitch: 0.08, r: 5.7, at: [0, 5, 0] } },
  build() { const m = this.model = createRobot({ detail }), w = new THREE.Group(); this.belt = treadmill(2.1, 5.8); w.scale.setScalar(4); w.position.y = 0.42; w.add(m.object); this.object = new THREE.Group(); this.object.add(w, this.belt.object); this.shadow = [4.6, 8]; m.on('step', () => S.play('robot-step')); m.on('servo', () => S.play('robot-servo')); },
  controls() {
    const m = this.model; this.walk = slider('Walk', v => { m.speed = v * 1.5; stage.touch(); }); this.walk.set(m.speed / 1.5);
    return [button('main', 'Wave', () => { m.wave(); stage.touch(); }), this.walk, this.seg = segment('View', MODES, mode, setMode), toggle('Crouch', m.crouch > 0, v => { m.crouch = v ? 1 : 0; S.play('robot-servo'); }), paints('Shell colour', [['White', '#d3d6d6'], ['Graphite', '#3c4145'], ['Yellow', '#d99a1c'], ['Blue', '#3d6a94']], c => m.paint(c))];
  },
  update(dt) { const m = this.model; m.watch(mode === 'apart' ? null : stage.eye); const moves = m.update(dt); this.belt.run(m.pace * 4 * dt); this.walk.say(m.speed > 0 ? `${(m.speed * 3.6).toFixed(1)} km/h` : 'Standing'); if (moves) stage.touch(); return moves || !CALM; },
}, {
  id: 'rifle', inner: [], leave() { this.model.trigger = false; }, tab: 'Coil rifle', title: 'Coil rifle', text: 'Copper coils light up one after the other and pull the shot down the barrel. Hold the button to keep firing.',
  views: { whole: { yaw: 0.42, pitch: 0.13, r: 2.75, at: [0.7, 3.2, 0], fit: 0.56 }, inside: { yaw: 0.12, pitch: 0.06, r: 2.7, at: [0.8, 3.2, 0], fit: 0.56 }, apart: { yaw: 0.4, pitch: 0.16, r: 3.6, at: [1, 3.1, 0], fit: 0.58 } },
  build() { const m = this.model = createRifle({ detail }), w = new THREE.Group(), Y = 3.05, k = 0.74; w.scale.setScalar(k * 10); w.position.set(-0.2, Y, 0); w.rotation.y = Math.PI / 2; w.add(m.object); this.rack = posts([[-0.2 - 2.62 * k, Y + 0.27 * k], [-0.2 + 4.72 * k, Y + 0.05 * k]]); this.object = new THREE.Group(); this.object.add(w, this.rack.object); this.shadow = [9.4, 3]; for (const e of ['fire', 'empty', 'overheat', 'cool', 'eject', 'insert', 'bolt', 'ready']) m.on(e, () => S.play('rifle-' + e)); m.on('overheat', () => { if (!chosen) say('Too hot', 'The side vents open. It fires again once the barrel has cooled.'); }); m.on('cool', () => { if (!chosen && item === this) say(this.title, this.text); }); this.speed = 1; },
  controls() {
    const m = this.model, go = button('main', 'Fire'), hold = v => { if (v && !m.trigger) m.fire(); m.trigger = v; go.classList.toggle('on', v); stage.touch(); }; go.onpointerdown = e => { if (e.button === 0) { go.setPointerCapture(e.pointerId); hold(true); } }; go.onpointerup = go.onpointercancel = go.onblur = () => hold(false); go.oncontextmenu = e => e.preventDefault(); go.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) hold(true); } }; go.onkeyup = () => hold(false); go.onclick = e => { if (e.detail === 0 && !m.trigger) { m.fire(); stage.touch(); } };
    this.left = meter('Shots left'); this.re = button('plain', 'Reload', () => { m.reload(); stage.touch(); }); return [go, this.left, this.re, this.seg = segment('View', MODES, mode, setMode), toggle('Slow motion', this.speed < 1, v => { this.speed = v ? 0.07 : 1; }), paints('Cover colour', [['Olive', '#5b6259'], ['Sand', '#a8967a'], ['White', '#cfd2d1'], ['Graphite', '#33373a']], c => m.paint(c))];
  },
  update(dt) { const m = this.model, on = m.update(dt * this.speed); this.rack.fold(clamp(m.apart * 2.5)); this.left.set(m.reloading ? 0 : m.ammo / m.capacity); this.left.say(m.reloading ? 'Loading' : m.overheated ? 'Too hot' : m.ammo ? String(m.ammo) : 'Empty'); this.re.disabled = m.reloading; if (on) stage.touch(); return on; },
}, {
  id: 'racer', inner: [], tab: 'Car', title: 'Grand Prix car', text: 'A 1960s racing car with the V8 from the first tab behind the seat. Start it and work up through five gears.',
  views: { whole: { yaw: 0.86, pitch: 0.2, r: 2.75, at: [0, 1.15, 0.15], fit: 0.62 }, inside: { yaw: 1.2, pitch: 0.16, r: 2.7, at: [0, 1.1, 0], fit: 0.46 }, apart: { yaw: 0.95, pitch: 0.26, r: 4, at: [0, 1.9, -0.2], fit: 0.5 } },
  build() { const m = this.model = createRacer({ detail }), w = new THREE.Group(), c = cradle(1.1, 3); w.scale.setScalar(2.25); w.position.y = 0.27; w.add(m.object); c.position.z = 0.5; this.object = new THREE.Group(); this.object.add(w, c); this.shadow = [6.2, 10.6]; },
  controls() {
    const m = this.model; this.gas = slider('Throttle', v => { m.throttle = v; }); this.gas.set(m.throttle); const steer = slider('Steering', v => { m.steer = Math.abs(v - 0.5) < 0.04 ? 0 : 1 - v * 2; steer.say(m.steer ? (m.steer > 0 ? 'Left' : 'Right') : 'Straight'); }); steer.set((1 - m.steer) / 2); steer.say(m.steer ? (m.steer > 0 ? 'Left' : 'Right') : 'Straight'); steer.classList.add('mid');
    return [starter(m), this.gas, steer, this.seg = segment('View', MODES, mode, setMode), paints('Body colour', [['Green', '#0d3b2a'], ['Red', '#9c1016'], ['Blue', '#123a78'], ['Silver', '#a9adb0']], c => m.paint(c))];
  },
  update(dt) { const m = this.model, was = m.steer; m.brake = !m.running ? 0.8 : m.throttle < 0.02 ? 0.35 : 0; const on = m.update(dt); this.gas.say(!m.running ? 'Off' : m.speed < 0.3 ? 'Idling' : `${Math.round(m.speed * 3.6)} km/h, gear ${m.gear}`); hum(this, m.rpm, m.engine.throttle, 1); if (was !== this.seen) { this.seen = was; this.turning = 1; } if (this.turning > 0) { this.turning -= dt; stage.touch(); } return on; },
}, {
  id: 'safe', inner: ['lock', 'bolts'], tab: 'Safe', title: 'Bank safe', text: 'The code is 32 left, 71 right, 15 left, then right until it stops. Turn the dial yourself, or press Open and watch.',
  views: { whole: { yaw: -0.3, pitch: 0.1, r: 4.15, at: [0, 3.45, 0.4] }, inside: { yaw: 0.3, pitch: 0.08, r: 3.5, at: [0, 3.5, 1] }, apart: { yaw: 0.85, pitch: 0.14, r: 5.2, at: [0, 3.5, 2.6] } },
  build() { const m = this.model = createSafe({ detail }), w = new THREE.Group(); w.scale.setScalar(8); w.add(m.object); w.position.z = -0.4; this.object = new THREE.Group(); this.object.add(w); this.shadow = [7.4, 7.4]; for (const e of ['tick', 'pick', 'drop', 'lift', 'jam', 'bolts', 'shot', 'door', 'shut']) m.on(e, () => S.play('safe-' + e)); m.on('jam', () => { if (!chosen && item === this) say('Still locked', 'The notches in the three wheels are not in line, so the handle cannot pull the bolts back.'); }); m.on('done', () => this.label && this.label()); const look = v => { if (item === this && mode === 'whole' && !chosen) { stage.touched = true; stage.view(v); } }; m.on('door', () => look({ yaw: -0.62, pitch: 0.1, r: 4.7, at: [0.9, 3.4, 0.9], fit: 0.8 })); m.on('shut', () => look(this.views.whole)); this.way = 0; this.fast = 0; },
  leave() { this.way = 0; },
  controls() {
    const m = this.model, go = button('main', 'Open', () => { if (m.busy) return; if (m.door > 0) m.close(); else { if (!chosen) say(this.title, this.text); if (this.bad && m.unlocked) m.turn(1); m.open(this.bad ? [58, 9, 40] : undefined); } this.label(); stage.touch(); }); this.label = () => { go.textContent = m.door > 0 ? 'Close' : 'Open'; go.classList.toggle('on', m.door > 0); go.disabled = m.busy; }; this.label();
    this.num = meter('Dial'); this.num.classList.add('short'); const l = this.left = holder('plain', 'Left', v => { this.way = v ? 1 : 0; this.fast = 0; stage.touch(); }), r = this.right = holder('plain', 'Right', v => { this.way = v ? -1 : 0; this.fast = 0; stage.touch(); });
    return [go, l, this.num, r, this.seg = segment('View', MODES, mode, setMode), segment('Code', [['good', 'Right code'], ['bad', 'Wrong code']], this.bad ? 'bad' : 'good', k => { this.bad = k === 'bad'; if (!chosen) say(this.title, this.text); }), paints('Body colour', [['Blue', '#1d2935'], ['Green', '#1c3a2c'], ['Grey', '#5b6064'], ['Red', '#6a1216']], c => m.paint(c))];
  },
  update(dt) {
    const m = this.model; if (this.way && !m.busy && m.handle === 0) { this.fast += dt; m.turn(this.way * dt * Math.min(110, 5 + Math.max(0, this.fast - 0.35) * 55)); } const on = m.update(dt) || this.way !== 0, n = Math.floor(m.dial + 0.02) % 100, shut = m.busy || m.handle > 0; this.num.set(m.dial / 100); this.num.say(String(n)); this.left.disabled = this.right.disabled = shut; if (this.was !== m.busy) { this.was = m.busy; this.label(); } if (on) stage.touch(); return on;
  },
}, {
  id: 'excavator', inner: ['works'], tab: 'Excavator', title: 'Excavator', text: 'Hydraulic rams move the arm from pin to pin. Press Dig to move the heap, one bucket at a time.',
  views: { whole: { yaw: 1.0, pitch: 0.17, r: 3.5, at: [0.3, 2.3, 0.4], fit: 0.74 }, inside: { yaw: 1.15, pitch: 0.14, r: 3.4, at: [0, 2.3, 0.3], fit: 0.62 }, apart: { yaw: 1.05, pitch: 0.18, r: 4.4, at: [0, 3, 0.6], fit: 0.62 } },
  build() {
    const m = this.model = createExcavator({ detail }), w = new THREE.Group(), K = 0.8, Z = -1.15, A = 0.1, B = 1.35, D = 4.8; this.belt = treadmill(2.5, 3.7); this.belt.object.position.z = Z; w.scale.setScalar(K); w.position.set(0, 0.42, Z); w.add(m.object); this.object = new THREE.Group(); this.heaps = [A, B].map((a, i) => { const h = heap(1.12, 0.95, i + 2); h.object.position.set(Math.sin(a) * D * K, 0, Z + Math.cos(a) * D * K); this.object.add(h.object); return h; }); this.object.add(w, this.belt.object); this.shadow = [6, 7]; this.at = [A, B]; this.D = D; this.full = [1, 0]; this.aim = null; this.rev = 0;
    m.on('bite', () => S.play('digger-bite')); m.on('stop', () => S.play('digger-stop')); this.fill();
  },
  fill() { this.heaps.forEach((h, i) => h.fill(this.full[i])); },
  dig() { const m = this.model; if (m.busy) return; if (this.full[0] < 0.02) this.from = 1; else if (this.full[1] < 0.02) this.from = 0; this.from = this.from || 0; this.aim = null; m.dig({ at: this.at[this.from], to: this.at[1 - this.from], distance: this.D }); },
  controls() {
    const m = this.model, L = m.limits.boom, turn = this.turn = slider('Turn', v => { this.aim = this.aim || { swing: m.angles.swing, boom: m.angles.boom }; this.aim.swing = (0.5 - v) * 5; stage.touch(); }), arm = this.arm = slider('Arm', v => { this.aim = this.aim || { swing: m.angles.swing, boom: m.angles.boom }; this.aim.boom = -0.12 + v * (L[1] + 0.12); stage.touch(); }); turn.classList.add('mid'); this.low = L;
    this.dug = button('main', 'Dig', () => { this.dig(); stage.touch(); }); return [this.dug, turn, arm, this.seg = segment('View', MODES, mode, setMode), toggle('Tracks turning', this.rolls, v => { this.rolls = v; m.left = m.right = v ? 1 : 0; stage.touch(); }), paints('Body colour', [['Yellow', '#e2a10d'], ['Orange', '#d4560f'], ['White', '#d3d6d6'], ['Green', '#3f6b34']], c => m.paint(c))];
  },
  update(dt) {
    const m = this.model, was = m.load; for (const k of ['swing', 'boom']) m.levers[k] = this.aim && !m.busy ? clamp((this.aim[k] - m.angles[k]) * 5, -1, 1) * (Math.abs(this.aim[k] - m.angles[k]) > 0.004) : 0; const on = m.update(dt), d = m.load - was; if (d && this.from !== undefined) { const i = d > 0 ? this.from : 1 - this.from; this.full[i] = clamp(this.full[i] - d / 3); if (d < 0 && !this.spill) S.play('digger-dump'); this.fill(); } this.spill = d < 0;
    const pace = m.pace || 0; this.belt.run(pace * 0.8 * dt); if (!this.turn.held()) this.turn.set(clamp(0.5 - m.angles.swing / 5)); if (!this.arm.held()) this.arm.set(clamp((m.angles.boom + 0.12) / (this.low[1] + 0.12))); this.turn.say(Math.round(-m.angles.swing * 57.3) + '°'); this.arm.say(`${Math.max(0, m.teeth.y / 0.8 - 0.52).toFixed(1)} m up`); this.dug.disabled = m.busy;
    this.idle = on ? 0 : (this.idle || 0) + dt; this.rev += ((this.idle < 1.2 ? (on ? 1350 : 850) : 0) - this.rev) * Math.min(1, dt * 2.5); hum(this, this.rev > 300 ? this.rev : 0, on ? 0.35 : 0.05, 1); if (on) stage.touch(); return on;
  },
}, {
  id: 'locomotive', inner: ['inside'], tab: 'Locomotive', title: 'Steam locomotive', text: 'Two pistons turn six wheels through the rods. Open the steam and watch the valve gear keep time.',
  views: { whole: { yaw: 0.85, pitch: 0.12, r: 2.75, at: [0, 2.1, 0.1], fit: 0.53 }, inside: { yaw: 1.25, pitch: 0.08, r: 2.6, at: [0, 1.95, 0], fit: 0.52 }, apart: { yaw: 0.95, pitch: 0.17, r: 4, at: [0, 2.9, 0], fit: 0.55 } },
  build() { const m = this.model = createLocomotive({ detail }), w = new THREE.Group(); this.rig = rollers([[3.36, 0.42], [1.7, 0.72], [0.1, 0.72], [-1.5, 0.72], [-3.3, 0.42]]); w.scale.setScalar(0.9); w.position.y = 0.36; w.add(m.object, this.rig.object); this.object = new THREE.Group(); this.object.add(w); this.shadow = [4.6, 11]; m.on('chuff', v => { if (item === this && sound) locoChuff(S, v * m.slow); }); m.on('whistle', () => S.play('loco-whistle')); },
  controls() {
    const m = this.model; this.gas = slider('Steam', v => { m.regulator = v; stage.touch(); }); this.gas.set(m.regulator); return [button('main', 'Whistle', () => { m.whistle(); stage.touch(); }), this.gas, this.seg = segment('View', MODES, mode, setMode), toggle('Reverse', m.reverser < 0, v => { m.reverser = v ? -1 : 1; }), toggle('Slow motion', m.slow < 1, v => { m.slow = v ? 0.12 : 1; }), paints('Body colour', [['Crimson', '#5c0f14'], ['Green', '#12381f'], ['Blue', '#143a63'], ['Black', '#141618']], c => m.paint(c))];
  },
  update(dt) { const m = this.model; m.brake = m.regulator < 0.02 ? 0.7 : m.speed * m.reverser < -0.05 ? 1 : 0; const on = m.update(dt); this.rig.run(m.speed * m.slow * dt); this.gas.say(Math.abs(m.speed) < 0.05 ? 'Standing' : `${Math.round(Math.abs(m.speed) * 3.6)} km/h`); if (on) stage.touch(); return on; },
}, {
  id: 'helicopter', inner: ['engine', 'gearbox'], tab: 'Helicopter', title: 'Helicopter', text: 'Start it and raise the lift. Then press Rotor and lean the stick to see the plate tilt. Slow shows each blade twist.',
  views: { whole: { yaw: 0.72, pitch: 0.11, r: 2.75, at: [0, 2.3, 0], fit: 0.62 }, rotor: { yaw: 1.1, pitch: 0.17, r: 0.62, at: [0, 2.47, 0.63], fit: 0.8 }, inside: { yaw: 1.05, pitch: 0.12, r: 1.75, at: [0, 2.15, 0.65], fit: 0.6 }, apart: { yaw: 0.95, pitch: 0.13, r: 3.9, at: [0, 2.9, 0], fit: 0.55 } },
  build() { const m = this.model = createHelicopter({ detail }), w = new THREE.Group(); w.scale.setScalar(0.82); w.position.z = 0.55; w.add(m.object); m.flies = true; m.tether = 1.15; this.object = new THREE.Group(); this.object.add(w); this.shadow = [3.6, 6.5]; for (const e of ['start', 'open', 'shut', 'land']) m.on(e, () => S.play('heli-' + e)); },
  leave() { const m = this.model; m.cyclic.x = m.cyclic.y = 0; },
  onMode(k) { const m = this.model; if (k === 'apart') { this.up.set(0); m.collective = 0; } },
  controls() {
    const m = this.model, up = this.up = slider('Lift', v => { m.collective = v; stage.touch(); }), nose = this.nose = slider('Pedals', v => { m.pedals = Math.abs(v - 0.5) < 0.05 ? 0 : v * 2 - 1; stage.touch(); }); up.classList.add('short'); nose.classList.add('short', 'mid'); up.set(m.collective); const home = () => { nose.set(0.5); m.pedals = 0; stage.touch(); }; home(); nose.input.addEventListener('pointerup', home); nose.input.addEventListener('blur', home);
    const go = starter(m); this.go = () => { go.textContent = 'Start'; go.classList.remove('on'); }; return [go, up, joystick('Stick', (x, y) => { m.cyclic.x = x; m.cyclic.y = y; stage.touch(); }), nose, this.seg = segment('View', [MODES[0], ['rotor', 'Rotor'], MODES[1], MODES[2]], mode, setMode), this.slow = toggle('Slow', m.slow < 1, v => { m.slow = v ? 0.12 : 1; }), toggle('Doors', m.doors > 0, v => { m.doors = v ? 1 : 0; stage.touch(); }), paints('Body colour', [['Blue', '#123f6b'], ['Red', '#a3161c'], ['Green', '#1d4a35'], ['Graphite', '#2b2e31']], c => m.paint(c))];
  },
  update(dt) {
    const m = this.model; if (mode === 'apart' && m.running) { m.stop(); this.go(); } const on = m.update(dt); if (mode === 'rotor' && !chosen && on) { const p = m.object.position, v = this.views.rotor.at; Object.assign(stage.at, { x: v[0] + p.x * 0.82, y: v[1] + p.y * 0.82, z: v[2] + p.z * 0.82 }); } this.up.say(m.flying ? `${m.height.toFixed(1)} m` : m.running && m.rotor < 1 ? `${Math.round(m.rotor * 100)}%` : m.running ? 'Ready' : 'Off'); this.nose.say(m.pedals ? (m.pedals < 0 ? 'Left' : 'Right') : '');
    if (sound && m.turbine > 0 && item === this && !document.hidden && !this.sing && S.context) this.sing = rotorSound(S.context, S.output); if (this.sing) this.sing.set(m.rotor, m.turbine, m.collective, sound ? (m.slow < 1 ? 0.3 : 0.9) : 0); this.note = this.sing && { set: () => this.sing.set(0, 0, 0, 0) }; if (on) stage.touch(); return on;
  },
}, {
  id: 'motorbike', inner: ['crank', 'gears', 'cams'], tab: 'Motorbike', title: 'Motorbike', text: 'Start it and turn up the throttle. It changes gear by itself, dives when you brake and leans into bends.',
  views: { whole: { yaw: 0.98, pitch: 0.1, r: 2.75, at: [0, 2.2, 0], fit: 0.6 }, motor: { yaw: 1.12, pitch: 0.12, r: 1.3, at: [0, 2.3, 0.15], fit: 0.72 }, inside: { yaw: 1.12, pitch: 0.1, r: 2.1, at: [0, 2.2, 0], fit: 0.6 }, apart: { yaw: 0.95, pitch: 0.12, r: 4.1, at: [0, 3.1, 0], fit: 0.56 } },
  build() { const m = this.model = createMotorbike({ detail }), w = new THREE.Group(); this.belt = treadmill(1.7, 7.7); w.scale.setScalar(3.7); w.position.y = 0.42; w.add(m.object); this.object = new THREE.Group(); this.object.add(w, this.belt.object); this.shadow = [3.4, 8.6]; m.on('shift', () => S.play('bike-shift')); m.on('stand', () => S.play('bike-stand')); m.on('stop', () => this.gas.set(0)); },
  leave() { const m = this.model; m.lean = m.brake = 0; },
  controls() {
    const m = this.model, gas = this.gas = slider('Throttle', v => { m.throttle = v; stage.touch(); }), lean = this.tip = slider('Lean', v => { m.lean = Math.abs(v - 0.5) < 0.04 ? 0 : v * 2 - 1; stage.touch(); }), home = () => { lean.set(0.5); m.lean = 0; stage.touch(); }; gas.classList.add('short', 'ride'); lean.classList.add('short', 'mid'); gas.set(m.throttle); home(); lean.input.addEventListener('pointerup', home); lean.input.addEventListener('blur', home);
    return [starter(m), gas, this.stopper = holder('plain', 'Brake', v => { m.brake = v ? 1 : 0; stage.touch(); }), lean, this.seg = segment('View', [MODES[0], ['motor', 'Engine'], MODES[1], MODES[2]], mode, setMode), toggle('Slow', m.slow < 1, v => { m.slow = v ? 0.05 : 1; }), paints('Body colour', [['Copper', '#8f3512'], ['Silver', '#8d9398'], ['Green', '#123a26'], ['Black', '#15171a']], c => m.paint(c))];
  },
  update(dt) {
    const m = this.model; if (!this.stopper.held) m.brake = m.running ? 0 : 0.6; const on = m.update(dt); this.belt.run(m.speed * m.slow * dt * 3.7); this.gas.say(m.speed > 0.3 ? `${Math.round(m.speed * 3.6)} km/h` : m.running ? 'Idle' : 'Off'); this.tip.say(m.lean ? (m.lean < 0 ? 'Left' : 'Right') : '');
    if (sound && m.rpm > 0 && item === this && !document.hidden && !this.sing && S.context) this.sing = bikeSound(S.context, S.output); if (this.sing) this.sing.set(sound ? m.rpm : 0, m.running ? m.throttle : 0, m.slow < 1 ? 0.25 : 0.9); this.note = this.sing && { set: () => this.sing.set(0) }; if (on) stage.touch(); return on;
  },
}, {
  id: 'jet', inner: ['engine', 'radar'], tab: 'Jet', title: 'Fighter jet', text: 'Start it and pull the wheels up. Lean the stick to bank, and push the throttle to the end to light the afterburner.',
  views: { whole: { yaw: 0.82, pitch: 0.13, r: 2.75, at: [0, 1.6, 0], fit: 0.56 }, nozzle: { yaw: 2.62, pitch: 0.1, r: 1.05, at: [0, 1.32, -3.0], fit: 0.8 }, inside: { yaw: 1.2, pitch: 0.1, r: 2.1, at: [0, 1.35, 0], fit: 0.56 }, apart: { yaw: 0.9, pitch: 0.2, r: 3.7, at: [0, 0.75, -0.6], fit: 0.55 } },
  build() { const m = this.model = createJet({ detail }), w = this.lifted = new THREE.Group(); w.scale.setScalar(0.6); w.position.z = -0.5; w.add(m.object); this.post = column(2.4); this.post.object.position.z = -0.5; this.object = new THREE.Group(); this.object.add(w, this.post.object); this.shadow = [4.6, 7.6]; this.high = 0; this.up = false; for (const e of ['gear', 'locked', 'open', 'shut', 'airbrake', 'burner']) m.on(e, () => S.play('jet-' + e)); this.place(); },
  place() { this.lifted.position.y = this.high; this.post.rise(mode === 'apart' || this.high < 0.02 ? 0 : 0.8 + this.high); },
  leave() { const m = this.model; m.stick.x = m.stick.y = 0; },
  controls() {
    const m = this.model, gas = this.gas = slider('Throttle', v => { m.throttle = v; stage.touch(); }), go = starter(m); gas.classList.add('short'); gas.set(m.throttle); this.go = () => { go.textContent = 'Start'; go.classList.remove('on'); };
    return [go, gas, joystick('Stick', (x, y) => { m.stick.x = x; m.stick.y = y; stage.touch(); }), this.seg = segment('View', [MODES[0], ['nozzle', 'Nozzle'], MODES[1], MODES[2]], mode, setMode), toggle('Wheels', !this.up, v => { this.up = !v; stage.touch(); }), toggle('Canopy', m.canopy > 0, v => { m.canopy = v ? 1 : 0; stage.touch(); }), toggle('Brake', m.airbrake > 0, v => { m.airbrake = v ? 1 : 0; stage.touch(); }), paints('Paint', [['Grey', '#76828a'], ['Sand', '#a98d64'], ['Night blue', '#34506b'], ['Green', '#66745a']], c => m.paint(c))];
  },
  update(dt) {
    const m = this.model, e = 1 - Math.exp(-dt * 2.2); if (mode === 'apart' && m.running) { m.stop(); this.go(); } const lift = this.up || mode === 'apart', h0 = this.high; if (this.up) { if (h0 > 0.4) m.gear = 0; } else m.gear = 1; const to = lift ? 1.35 : m.gearNow === 1 ? 0 : 1.35; this.high += (to - h0) * e; if (Math.abs(to - this.high) < 0.002) this.high = to; this.place(); const on = m.update(dt) || this.high !== h0;
    if (!chosen) { const y = this.views[mode].at[1] + this.high * (mode === 'nozzle' || mode === 'inside' ? 1 : mode === 'apart' ? 0.9 : 0.8); if (stage.at.y !== y) { stage.at.y = y; stage.touch(false); } } this.gas.say(!m.running ? 'Off' : m.burner > 0.05 ? 'Burner' : m.throttle < 0.03 ? 'Idle' : `${Math.round(m.throttle * 100)}%`);
    if (sound && m.rpm > 0 && item === this && !document.hidden && !this.sing && S.context) this.sing = jetSound(S.context, S.output); if (this.sing) this.sing.set(m.rpm, m.throttle, m.burner, sound ? 0.9 : 0); this.note = this.sing && { set: () => this.sing.set(0, 0, 0, 0) }; if (on) stage.touch(); return on;
  },
}, {
  id: 'pinball', inner: ['works', 'power'], tab: 'Pinball', title: 'Pinball table', text: 'It plays by itself until you press Play. Then hold Pull and let go to send the ball up, and keep it there with the flippers.',
  views: { whole: { yaw: 0.62, pitch: 0.17, r: 3.75, at: [0, 3.4, 0], fit: 0.72 }, play: { yaw: 0, pitch: 0.98, r: 2.12, at: [0, 3.5, -0.2], fit: 1.3 }, inside: { yaw: 0.72, pitch: 0.24, r: 2.6, at: [0, 3.2, 0], fit: 0.7 }, apart: { yaw: 0.62, pitch: 0.24, r: 5, at: [0, 4.3, -0.3], fit: 0.72 } },
  build() {
    const m = this.model = createPinball({ detail }), w = new THREE.Group(); w.scale.setScalar(3.7); w.add(m.object); this.object = new THREE.Group(); this.object.add(w); this.shadow = [3.6, 6.4]; m.auto = true; this.idle = 0; const names = { flip: 'flip', 'drop back': 'back', bumper: 'bumper', sling: 'sling', target: 'target', 'target down': 'down', reset: 'reset', spin: 'spin', rollover: 'roll', bank: 'bank', saucer: 'cup', kick: 'kick', ramp: 'ramp', land: 'land', launch: 'launch', serve: 'serve', drain: 'drain', saved: 'saved', jackpot: 'star', over: 'over', knock: 'knock' };
    for (const [e, n] of Object.entries(names)) m.on(e, () => { if (!m.play.auto && item === this) S.play('pin-' + n); }); this.keys = { left: ['ArrowLeft', 'z', 'Z', 'a', 'A'], right: ['ArrowRight', '/', 'm', 'M', 'd', 'D'], pull: [' ', 'ArrowDown'] };
    const key = down => e => { if (item !== this || !this.mine() || e.ctrlKey || e.metaKey || e.altKey) return; for (const [k, list] of Object.entries(this.keys)) if (list.includes(e.key)) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) this.do(k, down); } }; addEventListener('keydown', key(true), true); addEventListener('keyup', key(false), true); addEventListener('blur', () => { if (this.pulling || m.playing) for (const k of ['left', 'right', 'pull']) this.do(k, false); });
    stage.onPress(x => { if (item !== this || !this.mine()) return null; const k = m.waiting ? 'pull' : x < 0.5 ? 'left' : 'right'; this.do(k, true); return () => this.do(k, false); });
  },
  mine() { const m = this.model; return mode === 'play' && m.playing && !m.auto; },
  do(k, down) { const m = this.model; if (k !== 'pull') { m.flip(k, down); return; } if (down && m.auto) return; if (this.pulling && !down) m.release(); this.pulling = down; },
  leave() { this.model.stop(); this.model.auto = true; this.pulling = false; if (this.sing) this.sing.set(0, false, 0); },
  controls() {
    const m = this.model, go = button('main', 'Play', () => { S.play('tick'); if (m.playing && !m.auto) m.stop(); else { if (mode !== 'play') { setMode('play'); this.seg.set('play'); } else if (chosen) choose(null); m.auto = false; m.start(); this.idle = 0; } this.label(); }); this.label = () => { const on = m.playing && !m.auto; if (go.textContent !== (on ? 'Stop' : 'Play')) { go.textContent = on ? 'Stop' : 'Play'; go.classList.toggle('on', on); } if (document.body.classList.contains('playing') !== on) { document.body.classList.toggle('playing', on); layout(); } };
    this.seg = segment('View', [MODES[0], ['play', 'Table'], MODES[1], MODES[2]], mode, setMode); this.label(); return [go, holder('plain', 'Left', v => this.do('left', v)), holder('plain', 'Pull', v => this.do('pull', v)), holder('plain', 'Right', v => this.do('right', v)), this.seg, paints('Paint', [['Night blue', '#14305a'], ['Red', '#6e1c1c'], ['Green', '#12433a'], ['Black', '#1a1c22']], c => m.paint(c))];
  },
  update(dt) {
    const m = this.model, on = m.playing && !m.auto; if (this.pulling) m.pull = Math.min(1, m.pull + dt * 0.95); if (m.playing) this.idle = 0; else if ((this.idle += dt) > (m.play.auto ? 3 : 7) && mode !== 'apart') { m.auto = true; } m.update(dt); this.label(); if (!chosen) { const t = on || (!m.playing && !m.play.auto && m.score) ? `${m.score}`.replace(/\B(?=(\d{3})+$)/g, ',') : this.title, p = !on ? (t === this.title ? this.text : 'Game over. Press Play for another one.') : m.waiting ? (PHONE ? 'Hold Pull or the table, then let go.' : 'Hold Pull or the space bar, then let go.') : `Ball ${m.ball} of 3. ${PHONE ? 'Tap the left or right side to flip.' : 'Flip with the left and right arrow keys.'}`; if (this.said !== t + p || $('#info h1').textContent !== t) { this.said = t + p; say(t, p); } }
    if (sound && on && item === this && !document.hidden && !this.sing && S.context) this.sing = ballSound(S.context, S.output); if (this.sing) this.sing.set(on && item === this && mode !== 'apart' ? m.speed : 0, m.play.ball.on === 'rail', sound ? 0.9 : 0); return true;
  },
}, {
  id: 'tank', inner: ['engine', 'gearbox', 'springs', 'crew', 'loader'], tab: 'Tank', title: 'Battle tank', text: 'Start it and give it some speed. The wheels ride over the bumps one by one while the gun stays on target. Then press Fire.',
  views: { whole: { yaw: 0.78, pitch: 0.13, r: 2.5, at: [0.2, 1.4, 0.45], fit: 0.52 }, tracks: { yaw: 1.3, pitch: 0.05, r: 1.7, at: [0.9, 0.95, 0.15], fit: 0.52 }, inside: { yaw: 1.05, pitch: 0.27, r: 2.0, at: [0, 1.45, -0.35], fit: 0.5 }, apart: { yaw: 0.92, pitch: 0.17, r: 4.1, at: [0, 2.35, 0.2], fit: 0.55 } },
  build() {
    const m = this.model = createTank({ detail }), w = new THREE.Group(), K = this.K = 0.8, Z = -0.45, GAP = 4.8; w.scale.setScalar(K); w.position.set(0, 0.42, Z); w.add(m.object); this.belt = treadmill(3.1, 6.3); this.belt.object.position.z = Z; this.object = new THREE.Group(); this.object.add(w, this.belt.object); this.shadow = [6, 9]; this.on = true; this.high = 1; this.way = 0; this.gap = GAP;
    // half-round bars that travel with the belt, left and right in turn; they sink into it before its ends
    const g = new THREE.CylinderGeometry(1, 1, 0.74, 28, 1, false, -Math.PI / 2, Math.PI).rotateZ(-Math.PI / 2).rotateX(0), stuff = new THREE.MeshStandardMaterial({ color: '#c58a12', roughness: 0.7, metalness: 0.1 }); this.bars = [1, -1].flatMap(s => [0, 1].map(i => { const o = new THREE.Mesh(g, stuff); o.castShadow = o.receiveShadow = true; o.userData = { s, i }; w.add(o); return o; })); this.height = z => 0.2 * this.high * clamp((3.55 - Math.abs(z)) * 2.2);
    m.ground = (x, z) => { const q = (z + this.way) / GAP + (x > 0 ? 0 : 0.36), f = Math.abs(q - Math.round(q)) * GAP; return f < 0.34 ? this.height(z) * Math.sqrt(1 - (f / 0.34) ** 2) : 0; }; this.place();
    for (const [e, n] of [['fire', 'fire'], ['stub', 'stub'], ['ram', 'ram'], ['chain', 'chain'], ['loaded', 'loaded']]) m.on(e, () => { if (item === this) S.play('tank-' + n); }); m.on('breech', v => { if (item === this) S.play('tank-' + v); });
  },
  place() { for (const o of this.bars) { const { s, i } = o.userData, span = this.gap * 2; let z = (i - (s > 0 ? 0 : 0.36)) * this.gap - this.way; z = ((z + span / 2) % span + span) % span - span / 2; const h = this.height(z); o.visible = h > 0.004; o.position.set(s * 1.42, 0, z); o.scale.set(1, Math.max(h, 0.001), 0.34); } },
  leave() { const m = this.model; m.aim.x = m.aim.y = 0; if (this.sing) this.sing.set(0, 0, 0, 0, 0); },
  controls() {
    const m = this.model, gas = this.gas = slider('Speed', v => { m.throttle = v; stage.touch(); }), go = starter(m); gas.classList.add('short'); gas.set(m.throttle); this.go = () => { go.textContent = 'Start'; go.classList.remove('on'); gas.set(0); }; this.shoot = button('plain fire', 'Fire', () => { m.fire(); stage.touch(); });
    return [go, gas, joystick('Aim', (x, y) => { m.aim.x = x; m.aim.y = y; stage.touch(); }), this.shoot, this.seg = segment('View', [MODES[0], ['tracks', 'Tracks'], MODES[1], MODES[2]], mode, setMode), toggle('Bumps', this.on, v => { this.on = v; stage.touch(); }), toggle('Hatches', m.hatches > 0, v => { m.hatches = v ? 1 : 0; S.play('tank-lid'); stage.touch(); }), paints('Paint', [['Forest', '#4d5638'], ['Desert', '#a08256'], ['Winter', '#c9ccc8'], ['Grey', '#6a7073']], c => m.paint(...{ '#4d5638': ['#4d5638', '#23271f', '#8a7550'], '#a08256': ['#a08256', '#5e4a32', '#c2a878'], '#c9ccc8': ['#c9ccc8', '#5a635c', '#8d9894'], '#6a7073': ['#6a7073', '#2f3437', '#8f9696'] }[c]))];
  },
  update(dt) {
    const m = this.model; if (mode === 'apart' && m.running) { m.stop(); this.go(); } const h = this.high, y0 = m.yaw; m.lights = m.running; this.high += ((this.on && mode !== 'apart' ? 1 : 0) - h) * (1 - Math.exp(-dt * 3)); this.way += m.speed * dt; this.belt.run(m.speed * this.K * dt); this.place(); const on = m.update(dt) || Math.abs(this.high - h) > 0.0005, turret = Math.min(1, Math.abs(m.yaw - y0) / dt / 0.9 + Math.abs(m.aim.y) * 0.4);
    this.gas.say(!m.running ? 'Off' : `${Math.round(Math.abs(m.speed) * 3.6)} km/h`); this.shoot.disabled = !m.loaded || mode === 'apart'; if (sound && (m.rpm > 0 || turret > 0.02) && item === this && !document.hidden && !this.sing && S.context) this.sing = tankSound(S.context, S.output); if (this.sing) this.sing.set(m.rpm, clamp(Math.abs(m.throttle * 18.5 - m.speed) / 5), m.speed, turret, sound ? 0.9 : 0); this.note = this.sing && { set: () => this.sing.set(0, 0, 0, 0, 0) }; if (on) stage.touch(); return on;
  },
}, {
  id: 'watch', inner: ['barrel', 'train', 'fixed'], tab: 'Watch', title: 'Tourbillon watch', text: 'It shows your own time. Hold Wind and watch the spring tighten, or turn it over to see the wheels from behind.',
  views: { whole: { yaw: 0.42, pitch: 0.09, r: 2.55, at: [0, 3.02, 0], fit: 0.8 }, heart: { yaw: 0.36, pitch: 0.16, r: 1.05, at: [0, 2.36, 0.1], fit: 0.85 }, inside: { yaw: 0.5, pitch: 0.12, r: 1.9, at: [0, 3.2, 0], fit: 0.8 }, apart: { yaw: 0.95, pitch: 0.16, r: 3.8, at: [0, 3.05, 0.45], fit: 0.62 } },
  build() {
    const m = this.model = createWatch({ detail }), w = this.spin = new THREE.Group(), g = new THREE.Group(); g.scale.setScalar(86); g.position.y = 1.12; g.add(m.object); w.add(g, watchStand(1.12 + 1.9 * 0.086, -4.3 * 0.086)); this.object = new THREE.Group(); this.object.add(w); this.shadow = [3.4, 3]; this.over = false; this.a = 0;
    m.on('click', () => S.play('watch-click')); m.on('full', () => S.play('watch-full')); m.on('pull', () => S.play('watch-pull')); m.on('push', () => S.play('watch-push')); m.on('beat', () => { if (m.rate < 0.5 && item === this) S.play('watch-tick'); });
  },
  clock() { const d = new Date(); return d.getHours() % 12 * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000; },
  leave() { const m = this.model; m.winding = false; m.setting = 0; m.rate = 1; if (this.sing) this.sing.set(0, 0); },
  onMode(k) { if (k === 'heart' && this.over) this.turn(false); },
  turn(v) { this.over = v; stage.touch(); },
  controls() {
    const m = this.model; m.rate = 1; m.now(); this.fix = this.mine = false; const set = this.set = slider('Set', v => { m.setting = Math.abs(v - 0.5) < 0.05 ? 0 : v * 2 - 1; this.fix = false; this.mine = true; stage.touch(); }), home = () => { set.set(0.5); m.setting = 0; stage.touch(); }; set.classList.add('short', 'mid'); set.set(0.5); set.input.addEventListener('pointerup', home); set.input.addEventListener('blur', home);
    this.power = meter('Power'); this.power.classList.add('short'); const slow = toggle('Slow motion', false, v => { m.rate = v ? 0.06 : 1; fast.set(false); stage.touch(); }), fast = toggle('Fast', false, v => { m.rate = v ? 60 : 1; slow.set(false); stage.touch(); });
    const all = [holder('main', 'Wind', v => { m.winding = v; stage.touch(); }), this.power, set, this.flip = button('plain turner', '', () => { S.play('tick'); if (mode === 'heart') { setMode('whole'); this.seg.set('whole'); } this.turn(!this.over); }), this.seg = segment('View', [MODES[0], ['heart', 'Heart'], MODES[1], MODES[2]], mode, setMode), slow, fast, paints('Case', [['Steel', '#c3c7ca'], ['Rose gold', '#d49a7a'], ['Gold', '#dcb263'], ['Black', '#2b2d30']], c => m.paint({ '#c3c7ca': 'steel', '#d49a7a': 'rose', '#dcb263': 'gold', '#2b2d30': 'black' }[c]))]; this.flip.append('Turn', el('em', '', ' over')); this.flip.setAttribute('aria-label', 'Turn over'); return all;
  },
  update(dt) {
    const m = this.model, to = this.over ? Math.PI : 0, a0 = this.a; this.a += (to - a0) * (1 - Math.exp(-dt * 4.2)); if (Math.abs(to - this.a) < 0.001) this.a = to; this.spin.rotation.y = this.a; const d = ((this.clock() - m.time) % 43200 + 64800) % 43200 - 21600; if (!this.mine && m.rate === 1 && m.running && Math.abs(d) > 2) this.fix = true; if (this.fix && m.rate === 1) { const s = clamp(d * 4 * dt, -7200 * dt, 7200 * dt); if (Math.abs(d) < 0.5) { m.now(); this.fix = false; } else m.shift(s); }
    const on = m.update(dt) || this.a !== a0, t = m.time, h = Math.floor(t / 3600) || 12; this.power.set(m.hours / 48); this.power.say(`${Math.round(m.hours)} h`); this.set.say(`${h}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}`);
    if (sound && m.running && item === this && !document.hidden && !this.sing && S.context) this.sing = watchSound(S.context, S.output); if (this.sing) this.sing.set(m.rate, m.running && sound && item === this ? (mode === 'heart' ? 1 : 0.6) : 0); this.note = this.sing && { set: () => this.sing.set(0, 0) }; if (on) stage.touch(); return on;
  },
}, {
  id: 'typewriter', inner: ['links', 'levers', 'escapement', 'drum', 'bell', 'tray'], tab: 'Typewriter', title: 'Typewriter', text: PHONE ? 'Tap its keys to type. Or press Write and watch it write a letter by itself.' : 'Type on your own keyboard, or click its keys. Or press Write and watch it write a letter by itself.',
  views: { whole: { yaw: 0.42, pitch: 0.34, r: 2.15, at: [0, 1.42, 0.05], fit: 0.86 }, type: { yaw: 0, pitch: 0.7, r: 1.78, at: [0, 1.28, 0.3], fit: 1.2 }, inside: { yaw: -0.62, pitch: 0.3, r: 2.2, at: [0, 1.3, 0.1], fit: 0.9 }, apart: { yaw: 0.6, pitch: 0.24, r: 3.5, at: [0, 2.2, 0.2], fit: 0.72 } },
  letter: 'Dear visitor,\n\nnobody touched a key, and yet this\nletter writes itself. Every letter\nhas its own steel arm. It swings up,\nhits the ribbon and leaves its ink.\n\nDo you hear the bell? It means the\nline is nearly full.\n\nNow it is your turn. Press any key!\n',
  build() {
    const m = this.model = createTypewriter({ detail }), w = this.big = new THREE.Group(), pad = deskPad(4.3, 3.9); w.scale.setScalar(9.6); w.position.y = 0.05; w.add(m.object); this.object = new THREE.Group(); this.object.add(w, pad); this.shadow = [3.7, 3.4]; this.near = m.spots(); this.v = new THREE.Vector3();
    const heard = { strike: 'strike', space: 'space', bell: 'bell', feed: 'feed', home: 'home', stuck: 'stuck', up: 'up', down: 'down', sheet: 'sheet' }; for (const [e, n] of Object.entries(heard)) m.on(e, () => { if (item === this) S.play('type-' + n); }); m.on('slide', t => { if (item === this) typeSlide(S, Math.min(1.5, t)); });
    let byTab = false; addEventListener('pointerdown', () => { byTab = false; }, true); addEventListener('keydown', e => {
      if (e.key === 'Tab') byTab = true; if (item !== this || mode === 'apart' || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'Shift') { if (!e.repeat) { m.shift(true); stage.touch(); } return; } const a = document.activeElement, press = e.key === ' ' || e.key === 'Enter'; if (press && byTab && a && a.tagName === 'BUTTON') return; const ch = { Enter: '\n', Backspace: '\b' }[e.key] || (e.key.length === 1 ? e.key : ''); if (!ch) return;
      e.preventDefault(); e.stopPropagation(); this.put(ch); }, true); addEventListener('keyup', e => { if (e.key === 'Shift' && item === this) { m.shift(false); stage.touch(); } }, true); addEventListener('blur', () => m.shift(false));
    stage.onPress((_, x, y) => { const k = item === this && mode !== 'apart' && this.under(x, y); if (!k) return null; this.tap(k.id); return () => {}; });
  },
  /** The key under a finger, or the nearest one if it is close. */
  under(x, y) { if (Math.cos(stage.now.yaw) < 0.3 || stage.now.pitch < 0.12) return null; const p = k => stage.screen(this.model.object.localToWorld(this.v.copy(k.at))), a = p(this.near.find(k => k.id === 'q')), b = p(this.near.find(k => k.id === 'w')); let best = null, d = Math.max(9, Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.72); for (const k of this.near) { const s = p(k), q = Math.hypot(s[0] - x, s[1] - y); if (q < d) { d = q; best = k; } } return best; },
  tap(id) { const m = this.model; if (id === 'lock') { this.caps = m.lock(); S.play(this.caps ? 'type-up' : 'type-down'); stage.touch(); return; } if (id === 'shiftL' || id === 'shiftR') { this.once = !this.once; m.shift(this.once); stage.touch(); return; } if (id === 'space') return this.put(' '); if (id === 'back') return this.put('\b'); const c = m.check.keys.find(k => k.id === id).c; this.put(this.once || this.caps ? c.up : c.low); if (this.once) { this.once = false; m.shift(false); } },
  put(ch) { const m = this.model; if (m.writing) m.stop(); stage.touched = true; if (chosen) choose(null, false); if (m.type(ch) && ch === '\b') S.play('type-back'); stage.touch(); },
  leave() { this.model.stop(); this.model.shift(false); this.once = false; },
  onMode(k) { if (k === 'apart') this.model.stop(); },
  controls() {
    const m = this.model; m.rate = 1; const go = button('main', 'Write', () => { S.play('tick'); if (m.writing) m.stop(); else { if (mode === 'apart') { setMode('whole'); this.seg.set('whole'); } if (m.line + 11 > 23 || m.col > 0) m.sheet(); m.write(this.letter); } stage.touch(); }); go.style.minWidth = '92px'; this.label = () => { const t = m.writing ? 'Stop' : 'Write'; if (go.textContent !== t) { go.textContent = t; go.classList.toggle('on', m.writing); } this.ret.classList.toggle('on', m.full); };
    const fresh = button('plain', 'New', () => { m.stop(); m.sheet(); stage.touch(); }); fresh.append(el('em', '', ' sheet')); fresh.setAttribute('aria-label', 'New sheet'); this.ret = button('plain typer', 'Return', () => { this.put('\n'); }); return [go, this.ret, fresh, this.seg = segment('View', [MODES[0], ['type', 'Type'], MODES[1], MODES[2]], mode, setMode), toggle('Red ink', m.ink === 'red', v => { m.ink = v ? 'red' : 'black'; }), toggle('Slow motion', false, v => { m.rate = v ? 0.07 : 1; }), paints('Paint', [['Black', '#17181b'], ['Green', '#1c4438'], ['Wine red', '#56121c'], ['Cream', '#d9cfb8']], c => m.paint(c))];
  },
  update(dt) {
    const m = this.model, on = m.update(dt); this.label(); if (!chosen) { const t = m.full ? (PHONE ? 'The line is full. Press Return and the carriage runs back.' : 'The line is full. Press Return or Enter and the carriage runs back.') : this.text; if (this.said !== t || $('#info p').textContent !== t) { this.said = t; say(this.title, t); } } if (on) stage.touch(); return on;
  },
}, {
  id: 'piano', inner: ['liner', 'bridges', 'plate', 'levers', 'action', 'hammers'], tab: 'Piano', title: 'Grand piano', text: PHONE ? 'Press Play and it plays by itself. Or press Keys and play it with your fingers.' : 'Play it on your own keyboard: the letters are on the keys. Or click them, or press Play and it plays by itself.',
  views: { whole: { yaw: 0.72, pitch: 0.3, r: 2.0, at: [0, 1.38, 0], fit: 0.86 }, keys: { yaw: 0, pitch: 0.92, r: 0.64, at: [0.12, 1.2, 0.86], fit: 2 }, inside: { yaw: 0.48, pitch: 0.29, r: 0.72, at: [0.1, 1.3, 0.38], fit: 0.8 }, apart: { yaw: 0.72, pitch: 0.2, r: 2.75, at: [-0.1, 2.1, 0], fit: 0.8 } },
  tunes: { bach: 'Prelude in C, by Johann Sebastian Bach', elise: 'For Elise, by Ludwig van Beethoven', satie: 'Gymnopédie No. 1, by Erik Satie' }, codes: 'KeyA KeyW KeyS KeyE KeyD KeyF KeyT KeyG KeyY KeyH KeyU KeyJ KeyK KeyO KeyL KeyP Semicolon Quote'.split(' '),
  build() {
    const m = this.model = createPiano({ detail }), w = new THREE.Group(), K = this.K = 1.55; w.scale.setScalar(K); w.position.z = -0.42; w.add(m.object); this.object = new THREE.Group(); this.object.add(w); this.shadow = [3.4, 4.6]; this.tune = 'bach'; this.from = m.hints(!PHONE, 39); this.held = new Map(); this.wait = 0;
    m.on('hit', (n, v) => { if (item === this && sound && this.sing) this.sing.on(n, v); }); m.on('off', n => { if (this.sing) this.sing.off(n); }); m.on('pedal', v => { if (this.sing) this.sing.pedal(v); });
    let byTab = false; addEventListener('pointerdown', () => { byTab = false; }, true); addEventListener('keydown', e => {
      if (e.key === 'Tab') byTab = true; if (item !== this || mode === 'apart' || e.ctrlKey || e.metaKey || e.altKey) return; const a = document.activeElement, i = this.codes.indexOf(e.code); if (e.code === 'Space') { if (byTab && a && a.tagName === 'BUTTON') return; if (!e.repeat) this.foot(true); } else if (e.code === 'KeyZ' || e.code === 'KeyX') { if (!e.repeat) this.octave(e.code === 'KeyZ' ? -1 : 1); } else if (i < 0) return; else if (!e.repeat) this.press(e.code, this.from + i);
      e.preventDefault(); e.stopPropagation(); }, true); addEventListener('keyup', e => { if (e.code === 'Space' && this.space) { this.foot(false); if (item === this) e.preventDefault(); } this.release(e.code); }, true); addEventListener('blur', () => this.drop());
    let id = 0; stage.onPress((_, x, y) => { const n = item === this && mode !== 'apart' && !(PHONE && mode === 'whole') ? this.under(x, y) : -1; if (n < 0) return null; const me = 'f' + id++; let at = n; this.press(me, n); const end = () => this.release(me); end.move = (a, b) => { const k = this.under(a, b); if (k === at) return; this.release(me); at = k; if (k >= 0) this.press(me, k); }; return end; });
  },
  under(x, y) { const o = this.model.object, [a, b] = stage.ray(x, y).map(p => o.worldToLocal(p)); b.sub(a); return a.z > 0.8 && a.y > 0.78 && b.y < 0 ? this.model.keyAt(a, b) : -1; },
  press(who, n) { const m = this.model; if (m.playing) m.stop(); if (n > 87) return; stage.touched = true; if (chosen) choose(null, false); this.release(who); this.held.set(who, n); m.down(n, 0.68 + Math.random() * 0.1); stage.touch(false); },
  release(who) { const n = this.held.get(who); if (n === undefined) return; this.held.delete(who); if (![...this.held.values()].includes(n)) this.model.up(n); stage.touch(false); },
  foot(v) { this.space = v; this.ped.set(v || this.stay); if (!this.model.playing) this.model.sustain(v || this.stay); stage.touch(false); },
  drop() { for (const k of [...this.held.keys()]) this.release(k); if (this.space) this.foot(false); },
  octave(d) { this.drop(); this.from = this.model.hints(!PHONE, this.from + d * 12); this.low.disabled = this.from <= 3; this.high.disabled = this.from >= 75; S.play('tick'); this.aim(); if (mode === 'keys') stage.view(this.views.keys); stage.touch(false); },
  /** On a phone the camera stands close, in front of two octaves. */
  aim() { const v = this.views.keys; if (!PHONE) return; const flat = innerHeight < 481; v.r = flat ? 0.24 : 0.26; v.fit = 1; v.at[0] = clamp(((this.from - 39) / 12 * 7 + (flat ? 1 : 0)) * 0.0235 * this.K, -0.7, 0.7) + (flat ? 0 : 0.03); v.at[2] = flat ? 0.92 : 0.86; v.at[1] = 1.16; },
  onMode(k) { if (k === 'keys') this.aim(); if (k === 'apart') this.drop(); },
  leave() { this.model.stop(); this.drop(); this.model.sustain(false); if (this.sing) this.sing.quiet(); },
  controls() {
    const m = this.model; m.rate = 1; this.stay = this.space = false; const go = button('main grand', 'Play', () => { S.play('tick'); if (m.playing) m.stop(); else { this.drop(); m.play(this.tune); } m.sustain(m.playing ? m.sustained : this.stay); this.label(); stage.touch(false); }); this.label = () => { const t = m.playing ? 'Stop' : 'Play'; if (go.textContent !== t) { go.textContent = t; go.classList.toggle('on', m.playing); } }; this.low = button('plain', 'Lower', () => this.octave(-1)); this.high = button('plain', 'Higher', () => this.octave(1)); this.low.disabled = this.from <= 3; this.high.disabled = this.from >= 75;
    const piece = segment('Piece', [['bach', 'Bach'], ['elise', 'Beethoven'], ['satie', 'Satie']], this.tune, k => { this.tune = k; m.play(k); this.label(); }); piece.classList.add('piece'); this.ped = toggle('Pedal', false, v => { this.stay = v; if (!m.playing) m.sustain(v); });
    return [go, piece, this.low, this.high, this.seg = segment('View', [MODES[0], ['keys', 'Keys'], MODES[1], MODES[2]], mode, setMode), this.ped, toggle('Slow', false, v => { m.rate = v ? 0.1 : 1; }), paints('Finish', [['Black', '#0c0d0f'], ['White', '#ece9e2'], ['Red', '#7a0f16'], ['Walnut', '#4a2615']], c => m.paint(c))];
  },
  update(dt) {
    const m = this.model; if (sound && item === this && !this.sing && S.context) this.sing = pianoSound(S.context, S.output); if (this.sing && (this.wait += dt) > 0.12) { this.wait = 0; this.sing.warm(); } if (this.sing && !sound && this.sing.count) this.sing.quiet(0.04);
    const on = m.update(dt); this.label(); if (!chosen) { const t = m.playing ? this.tunes[this.tune] + '.' : this.text; if (this.said !== t || $('#info p').textContent !== t) { this.said = t; say(this.title, t); } } if (on) stage.touch(false); return on;
  },
}, {
  id: 'guns', inner: ['bolt', 'spring', 'barrel'], tab: 'Guns', kind: 'carbine', all: {},
  kinds: {
    carbine: { make: createCarbine, title: 'AR-style rifle', text: 'Hold Fire and it keeps shooting until the magazine is empty. Turn on Slow to see the cases fly out.', k: 7.4, at: [-0.57, 3.05], posts: [[-1.55, -0.16], [3.35, -0.24]], shadow: [9, 3], paint: 'Black', views: { whole: { yaw: 0.36, pitch: 0.12, r: 2.0, at: [0, 2.85, 0], fit: 0.5 }, near: { yaw: 0.34, pitch: 0.16, r: 1.02, at: [-0.25, 2.8, 0], fit: 0.62 }, inside: { yaw: 0.16, pitch: 0.06, r: 1.8, at: [0.05, 2.75, 0], fit: 0.52 }, apart: { yaw: 0.42, pitch: 0.15, r: 3.1, at: [0.1, 3.1, 0], fit: 0.5 } } },
    sniper: { make: createSniper, title: 'Sniper rifle', text: 'One shot at a time. After each one the bolt goes up, back, forward and down to load the next.', k: 5.9, at: [-0.9, 1.36], posts: [[-3.72, -1.42]], shadow: [9.6, 3.4], paint: 'Sand', views: { whole: { yaw: 0.4, pitch: 0.16, r: 2.0, at: [0, 1.3, 0], fit: 0.46 }, near: { yaw: 0.42, pitch: 0.26, r: 0.95, at: [-0.95, 1.4, 0.05], fit: 0.6 }, inside: { yaw: 0.2, pitch: 0.12, r: 1.6, at: [-0.15, 1.3, 0], fit: 0.55 }, apart: { yaw: 0.45, pitch: 0.17, r: 3.0, at: [0.2, 1.75, 0], fit: 0.5 } } },
    smg: { make: createSmg, title: 'Submachine gun', text: 'Hold Fire. It is small, quick and shoots fifteen times a second. The windows in the magazine show what is left.', k: 9.6, at: [0, 3.05], posts: [[-1.95, -0.095], [2.12, -0.2]], shadow: [8, 3], paint: 'Black', views: { whole: { yaw: 0.4, pitch: 0.12, r: 1.95, at: [0, 2.75, 0], fit: 0.52 }, near: { yaw: 0.42, pitch: 0.2, r: 0.95, at: [0.15, 2.95, 0], fit: 0.62 }, inside: { yaw: 0.16, pitch: 0.06, r: 1.7, at: [0.1, 2.7, 0], fit: 0.56 }, apart: { yaw: 0.42, pitch: 0.15, r: 3.1, at: [0.3, 3.1, 0], fit: 0.52 } } },
    shotgun: { make: createShotgun, title: 'Pump shotgun', text: 'After each shot the pump goes back and forward: the red shell flies out and the next one comes up from the tube.', k: 7, at: [-0.35, 2.75], posts: [[-2.5, -0.68], [3.85, -0.41]], shadow: [9.4, 3], paint: 'Black', views: { whole: { yaw: 0.36, pitch: 0.12, r: 2.0, at: [0, 2.5, 0], fit: 0.5 }, near: { yaw: 0.4, pitch: 0.16, r: 0.98, at: [-0.3, 2.6, 0], fit: 0.62 }, inside: { yaw: 0.16, pitch: 0.06, r: 1.75, at: [0.05, 2.45, 0], fit: 0.52 }, apart: { yaw: 0.42, pitch: 0.15, r: 3.2, at: [0.2, 2.75, 0], fit: 0.5 } } },
    pistol: { make: createPistol, title: 'Pistol', text: 'One shot for every press. The slide flies back, throws out the empty case and loads the next one.', k: 19, at: [0.15, 3.95], posts: [[0.62, -0.31], [0.88, -0.31]], shadow: [4.4, 2.6], paint: 'Black', views: { whole: { yaw: 0.42, pitch: 0.12, r: 2.35, at: [0, 2.9, 0], fit: 0.8 }, near: { yaw: 0.5, pitch: 0.24, r: 1.25, at: [0.1, 3.75, 0], fit: 0.72 }, inside: { yaw: 0.2, pitch: 0.07, r: 2.0, at: [0, 2.95, 0], fit: 0.8 }, apart: { yaw: 0.5, pitch: 0.15, r: 5.0, at: [0.2, 4.6, 0], fit: 0.68 } } },
  },
  colours: [['Black', '#33363a'], ['Sand', '#8a7a5c'], ['Olive', '#4d5440'], ['White', '#c9ccca']],
  get views() { return this.kinds[this.kind].views; }, get title() { return this.kinds[this.kind].title; }, get text() { return this.kinds[this.kind].text; }, get shadow() { return this.kinds[this.kind].shadow; }, get model() { return this.all[this.kind] && this.all[this.kind].m; },
  build() {
    this.object = new THREE.Group(); this.speed = 1; this.use(this.kind); const mine = e => item === this && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(BUTTON|INPUT)$/.test((document.activeElement || {}).tagName || ''); addEventListener('keydown', e => { if (!mine(e)) return; if (e.key === ' ') { e.preventDefault(); if (!e.repeat) this.hold(true); } else if (e.key === 'r' || e.key === 'R') this.load(); }); addEventListener('keyup', e => { if (e.key === ' ' && item === this) this.hold(false); }); addEventListener('blur', () => this.hold(false));
  },
  /** Puts one of the guns on the stand, and makes it the first time. */
  use(kind) {
    const K = this.kinds[kind]; if (!this.all[kind]) { const m = K.make({ detail }), w = new THREE.Group(), k = K.k / 10; w.scale.setScalar(K.k); w.rotation.y = Math.PI / 2; w.position.set(K.at[0], K.at[1], 0); w.add(m.object); m.floor = -K.at[1] / K.k; const rack = posts(K.posts.map(([x, y]) => [K.at[0] + x * k, K.at[1] + y * k])), set = new THREE.Group(); set.add(w, rack.object); this.all[kind] = { m, rack, set, paint: K.paint }; const play = n => { if (item === this) S.play('gun-' + n); }; m.on('fire', () => play(m.rate < 1 ? 'slow' : kind)); for (const e of ['dry', 'out', 'in', 'pull', 'release', 'up', 'back', 'forward', 'down', 'lock', 'shell']) m.on(e, () => play(m.single && (e === 'back' || e === 'forward') ? 'pump-' + e : e)); m.on('close', () => { if ((kind !== 'carbine' && kind !== 'smg') || m.rate < 1) play('close'); }); m.on('clink', () => play('clink')); }
    this.kind = kind; this.object.clear(); this.object.add(this.all[kind].set);
  },
  hold(v) { const m = this.model; if (!m || (v && mode === 'apart')) return; if (v && !m.trigger) { if (!m.fire() && m.busy && (m.single || !m.reloading)) this.next = m.reloading ? 1.4 : 0.6; } m.trigger = v; if (this.go) this.go.classList.toggle('on', v); stage.touch(); },
  load() { if (mode !== 'apart' && this.model.reload()) stage.touch(); },
  leave() { this.hold(false); this.next = 0; }, onMode(k) { if (k === 'apart') this.hold(false); },
  swap(kind) {
    if (kind === this.kind) return; const old = this.model, see = old.glass, open = old.apart; this.hold(false); this.next = 0; if (chosen) choose(null, false); stage.mark(null); old.look(0); old.explode(0); this.use(kind); const m = this.model; m.look(see); m.explode(open); say(this.title, this.text); this.said = ''; listParts(); layout(); stage.ground(...this.shadow); stage.view({ ...this.views[mode], yaw: undefined }); this.show(); stage.touch();
  },
  show() { [...this.bar.children].forEach(b => pressed(b, b.title === this.all[this.kind].paint)); },
  controls() {
    const go = this.go = button('main grand arms', 'Fire'), hold = v => this.hold(v); go.onpointerdown = e => { if (e.button === 0) { go.setPointerCapture(e.pointerId); hold(true); } }; go.onpointerup = go.onpointercancel = go.onblur = () => hold(false); go.oncontextmenu = e => e.preventDefault(); go.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) hold(true); } }; go.onkeyup = () => hold(false); go.onclick = e => { if (e.detail === 0 && !this.model.trigger) { this.model.fire(); stage.touch(); } };
    this.left = meter('Rounds left'); this.re = button('plain', 'Reload', () => this.load()); this.speed = 1; this.bar = paints('Colour', this.colours, c => { this.model.paint(c); this.all[this.kind].paint = this.colours.find(q => q[1] === c)[0]; }); this.show();
    return [go, this.left, this.re, segment('Gun', [['carbine', 'AR'], ['smg', 'SMG'], ['sniper', 'Sniper'], ['shotgun', 'Shotgun'], ['pistol', 'Pistol']], this.kind, k => this.swap(k)), this.seg = segment('View', [MODES[0], ['near', 'Close up'], MODES[1], MODES[2]], mode, setMode), toggle('Slow', false, v => { this.speed = v ? 0.04 : 1; }), this.bar];
  },
  update(dt) {
    const m = this.model, c = m.check; if (this.next > 0) { this.next -= dt; if (!m.busy && m.fire()) this.next = 0; } // slowest while the shot itself happens, quicker for the hands and for cases that fall
    m.rate = this.speed === 1 ? 1 : m.reloading ? 0.4 : (c.seq && (c.seq.kind === 'auto' || c.seq.t < 0.06)) || c.flash > 0 || m.trigger ? 0.04 : 0.2; const on = m.update(dt); this.all[this.kind].rack.fold(clamp(m.apart * 2.5)); this.left.set(m.reloading && !m.single ? 0 : m.ammo / (m.capacity + 1)); this.left.say(m.reloading && !m.single ? 'Loading' : m.ammo ? String(m.ammo) : 'Empty'); this.re.disabled = m.reloading; this.re.classList.toggle('on', m.empty);
    if (!chosen) { const t = m.empty && !m.busy ? 'Empty. Press Reload.' : this.text; if (this.said !== t || $('#info p').textContent !== t) { this.said = t; say(this.title, t); } } if (on) stage.touch(); return on;
  },
}];

/** People: the operator and the three others share everything except their files, their name and what is said about them. */
const person = (id, title, about, suits, up = 0) => ({ // up: room for something tall on the head
  id, inner: [], tab: title, title, team: suits[0][0], kind: 'carbine', all: {}, guns: {}, pace: 1.9, speed: 1, stick: [0, 0], keys: new Set(), turn: 0,
  make: { carbine: createCarbine, smg: createSmg, sniper: createSniper, shotgun: createShotgun, pistol: createPistol },
  text: about + (PHONE ? ' Push the stick to move, further to run.' : ' W A S D moves, Shift runs, C crouches, Space jumps, F fires, R reloads.'),
  views: { whole: { yaw: 0.62, pitch: 0.07, r: 4.45 + up, at: [0, 3.72 + up * 0.8, 0] }, near: { yaw: 0.5, pitch: 0.05, r: 1.75 + up * 0.3, at: [0, 5.75 + up * 0.3, 0.2] }, inside: { yaw: 0.5, pitch: 0.05, r: 4.3 + up, at: [0, 3.72 + up * 0.8, 0] }, apart: { yaw: 0.62, pitch: 0.09, r: 5.2 + up * 1.6, at: [0, 4.1 + up * 1.4, 0] } },
  async build() {
    this.object = new THREE.Group(); this.ground = plaza(4.4, 0.36); this.floor = new THREE.Group(); this.floor.scale.setScalar(3.6); this.floor.position.y = 0.36; this.object.add(this.ground.object, this.floor); this.shadow = [5, 5]; await this.use(this.team);
    const mine = e => item === this && !e.ctrlKey && !e.metaKey && !e.altKey, WASD = { KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1, ShiftLeft: 1, ShiftRight: 1 }, onButton = () => /^(BUTTON|INPUT)$/.test((document.activeElement || {}).tagName || '');
    addEventListener('keydown', e => { if (!mine(e)) return; if (WASD[e.code]) this.keys.add(e.code); else if (e.repeat) return; else if (e.code === 'Space' && !onButton()) { e.preventDefault(); this.jump(); } else if (e.code === 'KeyF') this.fire(true); else if (e.code === 'KeyR') this.load(); else if (e.code === 'KeyC') this.low.click(); });
    addEventListener('keyup', e => { this.keys.delete(e.code); if (e.code === 'KeyF' && item === this) this.fire(false); }); addEventListener('blur', () => { this.keys.clear(); this.fire(false); });
  },
  /** Puts on an outfit, and fetches it the first time. */
  async use(team) {
    const op = this.all[team] || await loadOperator({ base: 'assets/operator/', team }); if (!this.all[team]) { this.all[team] = op; op.on('step', v => this.say('step-' + (v > 3.4 ? 'run' : 'walk'))); for (const e of ['land', 'off', 'drop', 'clatter']) op.on(e, () => this.say('step-' + e)); }
    const old = this.model; this.team = team; if (old && old !== op) { this.fire(false); this.floor.remove(old.object); old.hold(null); op.look(old.glass); op.explode(old.apart); op.crouch = old.crouch; op.aim = old.aim; } this.model = op; this.floor.add(op.object); this.take(this.kind);
  },
  say(n) { if (item === this) S.play(n); },
  take(kind) {
    if (!this.guns[kind]) { const m = this.guns[kind] = this.make[kind]({ detail: 'low' }), play = n => { if (item === this) S.play('gun-' + n); }; if (kind === 'sniper') m.paint('#8a7a5c'); m.on('fire', () => play(this.speed < 1 ? 'slow' : kind)); for (const e of ['dry', 'out', 'in', 'pull', 'release', 'up', 'back', 'forward', 'down', 'lock', 'shell']) m.on(e, () => play(m.single && (e === 'back' || e === 'forward') ? 'pump-' + e : e)); m.on('clink', () => play('clink')); }
    this.fire(false); this.kind = kind; this.model.hold(this.guns[kind]); stage.touch();
  },
  fire(v) { const m = this.model; if (!m || (v && mode === 'apart')) return; if (v && m.down) this.up(); m.trigger = v; if (this.go) this.go.classList.toggle('on', v); stage.touch(); }, load() { if (mode !== 'apart' && this.model.reload()) stage.touch(); }, jump() { if (this.model.down) this.up(); else this.model.jump(); stage.touch(); }, up() { this.model.rise(); },
  leave() { this.fire(false); this.keys.clear(); this.stick = [0, 0]; }, onMode(k) { if (k === 'apart') { this.fire(false); this.set.set(0); this.pace = 0; } },
  controls() {
    const go = this.go = button('main grand arms ops', 'Fire'), hold = v => this.fire(v); go.onpointerdown = e => { if (e.button === 0) { go.setPointerCapture(e.pointerId); hold(true); } }; go.onpointerup = go.onpointercancel = go.onblur = () => hold(false); go.oncontextmenu = e => e.preventDefault(); go.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) hold(true); } }; go.onkeyup = () => hold(false); go.onclick = null;
    this.re = button('plain', 'Reload', () => this.load()); this.hop = button('plain', 'Jump', () => this.jump()); this.down = button('plain drop', 'Fall', () => { if (this.model.down) this.up(); else this.model.fall(); stage.touch(); }); this.speed = 1; this.low = toggle('Crouch', this.model.crouch, v => { this.model.crouch = v; stage.touch(); }); this.eye = toggle('Aim', this.model.aim, v => { this.model.aim = v; stage.touch(); });
    const suit = suits.length > 1 && segment('Outfit', suits, this.team, t => { if (t === this.team || this.wait) return; this.wait = true; $('#wait').textContent = 'Getting dressed'; $('#wait').hidden = !!this.all[t]; if (chosen) choose(null, false); stage.mark(null); this.use(t).then(() => { listParts(); layout(); }, () => suit.set(this.team)).then(() => { this.wait = false; suit.set(this.team); $('#wait').hidden = true; $('#wait').textContent = 'Building it'; stage.touch(); }); });
    return [go, this.re, this.hop, this.set = segment('Pace', [[0, 'Stand'], [1.9, 'Walk'], [5.8, 'Run']], this.pace, v => { this.pace = v; if (v && this.model.down) this.up(); if (v && mode === 'apart') { setMode('whole'); this.seg.set('whole'); } stage.touch(); }), joystick('Direction', (x, y) => { this.stick = [x, y]; stage.touch(); }), this.low, this.eye, segment('Gun', [['carbine', 'AR'], ['smg', 'SMG'], ['sniper', 'Sniper'], ['shotgun', 'Shotgun'], ['pistol', 'Pistol']], this.kind, k => this.take(k)), ...(suit ? [suit] : []), this.seg = segment('View', [MODES[0], ['near', 'Close up'], MODES[1], MODES[2]], mode, setMode), toggle('Slow', false, v => { this.speed = v ? 0.12 : 1; }), this.down];
  },
  update(dt) {
    const m = this.model, g = this.guns[this.kind], K = this.keys, d = dt * this.speed; let x = (K.has('KeyA') ? 1 : 0) - (K.has('KeyD') ? 1 : 0), z = (K.has('KeyW') ? 1 : 0) - (K.has('KeyS') ? 1 : 0), v = K.has('ShiftLeft') || K.has('ShiftRight') ? 5.8 : 1.9; const [sx, sy] = this.stick, sl = Math.hypot(sx, sy);
    if (!x && !z) { if (sl > 0.12) { x = -sx / sl; z = sy / sl; v = this.pace > 3 || sl > 0.92 && z > 0.6 && PHONE ? 5.8 : 1.9; } else { z = 1; v = this.pace; } } else { const l = Math.hypot(x, z); x /= l; z /= l; if (m.down) this.up(); } m.move(x * v, z * v); m.gone.set(0, 0, 0);
    m.update(d); g.update(d); this.ground.run(m.gone.x * 3.6, m.gone.z * 3.6); const label = m.down ? 'Get up' : 'Fall'; if (this.down.textContent !== label) this.down.textContent = label; this.re.disabled = m.busy === 'Reload' || m.down; this.re.classList.toggle('on', g.empty); if (!chosen) { const t = g.empty && !m.busy ? 'Empty. Press Reload.' : this.text; if (this.said !== t || $('#info p').textContent !== t) { this.said = t; say(this.title, t); } } stage.touch(); return true;
  },
});
ITEMS.push(person('operator', 'Operator', 'A fighter for shooting games, in two outfits.', [[1, 'Blue'], [2, 'Tan']]),
  person('ghost', 'Ghost', 'The deceiver: a long coat and a deep hood. The coat has bones of its own and swings.', [['ghost', 'Ghost']], 0.2),
  person('spectre', 'Spectre', 'The tracker: a sensor band across the eyes and a tall antenna.', [['spectre', 'Spectre']], 0.75),
  person('wraith', 'Wraith', 'The infiltrator: slim and quiet, with a long scarf that trails behind.', [['wraith', 'Wraith']]));

// ---- parts ----
const say = (h, p) => { $('#info h1').textContent = h; $('#info p').textContent = p; };
function choose(p, fly = true) { if (p && mode === 'whole' && item.inner.includes(p.id)) { setMode('inside'); item.seg.set('inside'); } chosen = p || null; stage.mark(p ? p.object : null); $('#info').classList.toggle('part', !!p); if (p) say(p.name, p.info); else say(item.title, item.text); [...$('#parts ul').children].forEach(li => pressed(li.firstChild, p && li.firstChild.dataset.id === p.id)); pin.hidden = !p; if (p) pin.lastElementChild.textContent = p.name; if (fly) { const v = item.views[mode]; if (!p) stage.view({ r: v.r, at: v.at, fit: v.fit }); else { spot(p); const k = mode === 'apart' ? 0.42 : 0.55; const dx = where.x - v.at[0], dz = where.z - v.at[2], face = Math.atan2(dx, dz), away = Math.hypot(dx, dz) > 0.8 && Math.cos(face - stage.at.yaw) < 0.25; stage.view({ yaw: away ? face : undefined, fit: v.fit, r: v.r * 0.86, at: v.at.map((a, i) => a + ([where.x, where.y, where.z][i] - a) * k) }); stage.touched = true; } } sheet(false); }
const where = new THREE.Vector3(), spot = p => p.object.localToWorld(where.copy(p.pin)); // each pin is given in its part's own space
function listParts() { const ul = $('#parts ul'); ul.replaceChildren(...item.model.parts.map(p => { const li = el('li'), b = button('', p.name + (/R$/.test(p.id) ? ', right' : /L$/.test(p.id) ? ', left' : ''), () => { S.play('tick'); choose(chosen && chosen.id === p.id ? null : item.model.parts.find(q => q.id === p.id)); }); b.dataset.id = p.id; pressed(b, !!chosen && chosen.id === p.id); li.append(b); return li; })); }
const sheet = v => { $('#parts').classList.toggle('open', v); const b = $('.list'); if (b) b.setAttribute('aria-expanded', v); };
stage.onTap(o => { let p = null; for (; o && !p; o = o.parent) p = item.model.parts.find(q => q.object === o); if (p && chosen && p.id === chosen.id) p = null; if (p || chosen) { S.play('tick'); choose(p); } else sheet(false); });

// ---- views ----
let glass = 0, apart = 0;
function setMode(k) { mode = k; document.body.classList.toggle('close', k === 'rotor' || k === 'motor' || k === 'nozzle' || k === 'tracks' || k === 'heart' || k === 'type' || k === 'keys' || k === 'near' || k === 'play'); const v = item.views[k]; if (item.onMode) item.onMode(k); if (chosen) choose(null, false); stage.view({ yaw: stage.touched ? undefined : v.yaw, pitch: v.pitch, r: v.r, at: v.at, fit: v.fit }); if (k !== 'whole') { stage.touched = true; stage.view(v); } }
let want = null;
function show(next, first) {
  if (want === next) return; document.body.classList.remove('playing'); want = next; if (item && item.leave) item.leave(); [...$('#tabs').children].forEach(b => { const on = b.dataset.id === next.id; b.setAttribute('aria-selected', on); if (on) $('#tabs').scrollTo({ left: b.offsetLeft - ($('#tabs').clientWidth - b.offsetWidth) / 2, behavior: first || CALM ? 'auto' : 'smooth' }); }); const swap = () => {
    if (item) { stage.mark(null); stage.holder.remove(item.object); item.model.look(0); item.model.explode(0); if (item.note) item.note.set(0); } const made = next.model ? null : next.build(); if (made) { $('#wait').hidden = false; made.then(() => { if (want === next) fill(); }, e => { console.error(e); $('#wait').hidden = false; $('#wait').textContent = 'This one could not be loaded. Please try again.'; }); return; } fill();
  }, fill = () => {
    if (item && item !== next && item.object.parent) stage.holder.remove(item.object); $('#wait').hidden = true; item = next; chosen = null; pin.hidden = true; mode = 'whole'; document.body.classList.remove('close'); glass = apart = 0; stage.holder.add(item.object); item.model.look(0); item.model.explode(0); stage.ground(...item.shadow);
    const list = button('list', 'Parts', () => sheet(!$('#parts').classList.contains('open'))); list.setAttribute('aria-expanded', false); dock.replaceChildren(...item.controls(), list); $('#info').classList.remove('part'); say(item.title, item.text); listParts(); layout(); const v = item.views.whole; stage.touched = false; stage.view({ ...v, yaw: v.yaw - (CALM ? 0 : 0.5), r: v.r * 1.12 }, true); stage.view(v); $('#stage').classList.remove('away');
  }; if (first) swap(); else { $('#stage').classList.add('away'); $('#wait').hidden = !!next.model; setTimeout(() => requestAnimationFrame(() => setTimeout(() => { if (want === next) swap(); }, 0)), CALM ? 0 : 280); }
}
function layout() { const W = innerWidth, H = innerHeight, d = dock.getBoundingClientRect(), i = $('#info').getBoundingClientRect(), h = $('header').getBoundingClientRect(); document.documentElement.style.setProperty('--dock', d.height + 'px'); const narrow = W <= 620 || W < H * 1.2; stage.setFree(narrow || H <= 480 ? 0 : W > 1180 ? 250 : 130, narrow ? i.bottom + 4 : H <= 480 ? h.bottom + 2 : h.bottom - 34, W > 1180 && !narrow ? W - 205 : W, d.top - 8); }
addEventListener('resize', () => { stage.resize(); layout(); }); document.fonts.ready.then(() => item && layout());

ITEMS.forEach(it => { const b = button('', it.tab, () => { S.play('tick'); show(it); }); b.setAttribute('role', 'tab'); b.dataset.id = it.id; b.setAttribute('aria-selected', false); $('#tabs').append(b); }); $('#tabs').className = 'seg';
$('#sound').onclick = () => { sound = !sound; S.setEnabled(sound); pressed($('#sound'), sound); S.play('tick'); }; document.addEventListener('visibilitychange', () => { if (document.hidden) S.suspend(); else S.resume(); });

// ---- start: draw the loading bar first, then build ----
const bar = $('#load i'), pause = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
(async () => {
  await pause(); bar.style.width = '35%'; await pause(); show(ITEMS[0], true); bar.style.width = '90%'; await pause(); let before = performance.now();
  const frame = t => { const dt = Math.min(0.1, (t - before) / 1000); before = t; tick(dt); requestAnimationFrame(frame); };
  requestAnimationFrame(t => { before = t; frame(t); $('#load').classList.add('gone'); setTimeout(() => { $('#load').remove(); (window.requestIdleCallback || setTimeout)(() => { if (!ITEMS[1].model) ITEMS[1].build(); }); }, 900); });
})().catch(e => { console.error(e); $('#load').innerHTML = '<p>This page needs 3D graphics (WebGL 2), which this browser has turned off.</p>'; });
function tick(dt) {
  const g = mode === 'inside' ? 1 : 0, a = mode === 'apart' ? 1 : 0, m = item.model, step = CALM ? 9 : dt; if (glass !== g) { glass = clamp(glass + Math.sign(g - glass) * step * 1.7); m.look(glass); stage.touch(); } if (apart !== a) { apart = clamp(apart + Math.sign(a - apart) * step * 0.95); m.explode(apart); stage.touch(); }
  const busy = item.update(dt); if (busy && item.id !== 'pinball' && (glass > 0 || apart > 0 || item.id === 'lock')) stage.touch(); const drawn = stage.draw(dt, busy);
  if (chosen && drawn) { spot(chosen); const [x, y, ok] = stage.screen(where); pin.style.transform = `translate(${x}px,${y}px)`; pin.classList.toggle('flip', x > innerWidth * 0.6); pin.style.visibility = ok ? '' : 'hidden'; }
}
if (/^(localhost|127)/.test(location.hostname)) window.ROOM = { stage, ITEMS, setMode, choose, tick, get item() { return item; } };
