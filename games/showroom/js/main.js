/* The showroom page. Each machine is one entry in ITEMS: how to build it, how to look at it and which controls it gets. */
import { THREE } from '../../shared/3d/three.js';
import { createEngine } from '../../shared/3d/engine.js';
import { createLock } from '../../shared/3d/lock.js';
import { engineSound, lockSounds } from '../../shared/3d/sounds.js';
import { CALM, PHONE, cradle, createStage, mount } from './stage.js';

const $ = s => document.querySelector(s), el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), detail = PHONE ? 'low' : 'high', S = Synth;
const stage = createStage($('#stage')), dock = $('#dock'), pin = $('#pin'); let item = null, chosen = null, mode = 'whole', sound = true; const LOCKY = 4.35, LS = 55, EY = 0.5;
lockSounds(S); S.define({ tick: { minGap: 40, play() { S.tone(1300, 0.025, { type: 'triangle', vol: 0.05 }); } }, starter() { for (let i = 0; i < 6; i++) { S.noise(0.07, { vol: 0.2, from: 1500, to: 350, when: i * 0.085 }); S.tone(170, 0.075, { type: 'sawtooth', vol: 0.06, when: i * 0.085, slide: 125 }); } }, thump: { minGap: 45, play() { S.tone(92, 0.13, { type: 'triangle', vol: 0.34, slide: 46 }); S.noise(0.07, { vol: 0.2, from: 900, to: 120 }); } } });

// ---- control pieces ----
const pressed = (b, v) => b.setAttribute('aria-pressed', v), button = (cls, text, f) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = f; return b; };
const segment = (label, list, value, f) => { const g = el('div', 'seg'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label); const bs = list.map(([id, text]) => { const b = button('', text, () => { g.set(id); S.play('tick'); f(id); }); g.append(b); return [id, b]; }); g.set = v => bs.forEach(([id, b]) => pressed(b, id === v)); g.set(value); return g; };
const slider = (label, f, step = 0.01) => { const w = el('label', 'slide'), i = el('input'), o = el('output'); i.type = 'range'; i.min = 0; i.max = 1; i.step = step; i.value = 0; i.oninput = () => { w.set(+i.value); f(+i.value); }; w.append(el('span', '', label), o, i); w.set = v => { i.value = v; i.style.setProperty('--k', v * 100 + '%'); }; w.say = t => { if (o.textContent !== t) o.textContent = t; }; w.held = () => i.matches(':active'); w.input = i; return w; };
const toggle = (text, v, f) => { const b = button('check', '', () => { b.set(b.getAttribute('aria-pressed') !== 'true'); S.play('tick'); f(b.getAttribute('aria-pressed') === 'true'); }); const [one, ...rest] = text.split(' '), t = el('span', '', one); t.append(el('em', '', ' ' + rest.join(' '))); b.append(el('i'), t); b.set = x => pressed(b, x); b.set(v); return b; };
const paints = (label, list, f) => { const g = el('div', 'paint'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label); list.forEach(([name, c], i) => { const b = button('', '', () => { [...g.children].forEach(o => pressed(o, o === b)); f(c); stage.touch(false); S.play('tick'); }); b.setAttribute('aria-label', name); b.title = name; b.style.setProperty('--c', c); b.append(el('i')); pressed(b, !i); g.append(b); }); return g; };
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
    const m = this.model, go = this.go = button('main', 'Start', () => { if (m.running) { m.stop(); } else { S.play('starter'); go.disabled = true; setTimeout(() => { m.start(); go.disabled = false; label(); go.focus({ preventScroll: true }); }, 480); } label(); }), label = this.label = () => { go.textContent = m.running ? 'Stop' : 'Start'; go.classList.toggle('on', m.running); };
    this.gas = slider('Throttle', v => { m.throttle = v ** 1.6; }); this.slow = toggle('Slow motion', m.slow < 1, v => { this.crawl(v); }); label(); this.gas.set(m.throttle ** (1 / 1.6)); return [go, this.gas, this.seg = segment('View', MODES, mode, setMode), this.slow, paints('Cover colour', [['Red', '#a80f16'], ['Blue', '#173f7d'], ['Green', '#1d4a35'], ['Graphite', '#2b2e31']], c => m.paint(c))];
  },
  crawl(v) { this.model.slow = v ? 1 / 45 : 1; }, onMode(k) { if (k === 'inside') { this.slow.set(true); this.crawl(true); } },
  update(dt) {
    const m = this.model, on = m.rpm > 0; m.update(dt); this.gas.say(on || m.running ? `${Math.round(m.rpm / 10) * 10} rpm` : 'Off');
    if (sound && on && item === this && !document.hidden) { if (!this.note && S.context) this.note = engineSound(S.context, S.output); } if (this.note) this.note.set(item === this && sound ? m.rpm : 0, m.throttle, m.slow < 1 ? 0 : 0.9); return on;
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
}];

// ---- parts ----
const say = (h, p) => { $('#info h1').textContent = h; $('#info p').textContent = p; };
function choose(p, fly = true) { if (p && mode === 'whole' && item.inner.includes(p.id)) { setMode('inside'); item.seg.set('inside'); } chosen = p || null; stage.mark(p ? p.object : null); $('#info').classList.toggle('part', !!p); if (p) say(p.name, p.info); else say(item.title, item.text); [...$('#parts ul').children].forEach(li => pressed(li.firstChild, p && li.firstChild.dataset.id === p.id)); pin.hidden = !p; if (p) pin.lastElementChild.textContent = p.name; if (fly) { const v = item.views[mode]; if (!p) stage.view({ r: v.r, at: v.at }); else { spot(p); const k = mode === 'apart' ? 0.42 : 0.55; const dx = where.x - v.at[0], dz = where.z - v.at[2], face = Math.atan2(dx, dz), away = Math.hypot(dx, dz) > 0.8 && Math.cos(face - stage.at.yaw) < 0.25; stage.view({ yaw: away ? face : undefined, r: v.r * 0.86, at: v.at.map((a, i) => a + ([where.x, where.y, where.z][i] - a) * k) }); stage.touched = true; } } sheet(false); }
const where = new THREE.Vector3(), spot = p => p.object.localToWorld(where.copy(p.pin)); // each pin is given in its part's own space
function listParts() { const ul = $('#parts ul'); ul.replaceChildren(...item.model.parts.map(p => { const li = el('li'), b = button('', p.name + (/R$/.test(p.id) ? ', right' : /L$/.test(p.id) ? ', left' : ''), () => { S.play('tick'); choose(chosen && chosen.id === p.id ? null : item.model.parts.find(q => q.id === p.id)); }); b.dataset.id = p.id; pressed(b, !!chosen && chosen.id === p.id); li.append(b); return li; })); }
const sheet = v => { $('#parts').classList.toggle('open', v); const b = $('.list'); if (b) b.setAttribute('aria-expanded', v); };
stage.onTap(o => { let p = null; for (; o && !p; o = o.parent) p = item.model.parts.find(q => q.object === o); if (p && chosen && p.id === chosen.id) p = null; if (p || chosen) { S.play('tick'); choose(p); } else sheet(false); });

// ---- views ----
let glass = 0, apart = 0;
function setMode(k) { mode = k; const v = item.views[k]; if (item.onMode) item.onMode(k); if (chosen) choose(null, false); stage.view({ yaw: stage.touched ? undefined : v.yaw, pitch: v.pitch, r: v.r, at: v.at }); if (k !== 'whole') { stage.touched = true; stage.view({ yaw: v.yaw, pitch: v.pitch, r: v.r, at: v.at }); } }
function show(next, first) {
  if (item === next) return; [...$('#tabs').children].forEach(b => b.setAttribute('aria-selected', b.dataset.id === next.id)); const swap = () => {
    if (!next.model) next.build(); if (item) { stage.mark(null); stage.holder.remove(item.object); item.model.look(0); item.model.explode(0); if (item.note) item.note.set(0); } item = next; chosen = null; pin.hidden = true; mode = 'whole'; glass = apart = 0; stage.holder.add(item.object); item.model.look(0); item.model.explode(0); stage.ground(...item.shadow);
    const list = button('list', 'Parts', () => sheet(!$('#parts').classList.contains('open'))); list.setAttribute('aria-expanded', false); dock.replaceChildren(...item.controls(), list); $('#info').classList.remove('part'); say(item.title, item.text); listParts(); layout(); const v = item.views.whole; stage.touched = false; stage.view({ ...v, yaw: v.yaw - (CALM ? 0 : 0.5), r: v.r * 1.12 }, true); stage.view(v); $('#stage').classList.remove('away');
  }; if (first) swap(); else { $('#stage').classList.add('away'); setTimeout(swap, CALM ? 0 : 280); }
}
function layout() { const W = innerWidth, H = innerHeight, d = dock.getBoundingClientRect(), i = $('#info').getBoundingClientRect(), h = $('header').getBoundingClientRect(); document.documentElement.style.setProperty('--dock', d.height + 'px'); const narrow = W <= 620 || W < H * 1.2; stage.setFree(narrow || H <= 480 ? 0 : W > 1180 ? 250 : 130, narrow ? i.bottom + 4 : H <= 480 ? 8 : h.bottom - 34, W > 1180 && !narrow ? W - 205 : W, d.top - 8); }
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
  const busy = item.update(dt); if (busy && (glass > 0 || apart > 0 || item.id === 'lock')) stage.touch(); const drawn = stage.draw(dt, busy);
  if (chosen && drawn) { spot(chosen); const [x, y, ok] = stage.screen(where); pin.style.transform = `translate(${x}px,${y}px)`; pin.classList.toggle('flip', x > innerWidth * 0.6); pin.style.visibility = ok ? '' : 'hidden'; }
}
if (/^(localhost|127)/.test(location.hostname)) window.ROOM = { stage, ITEMS, setMode, choose, tick, get item() { return item; } };
