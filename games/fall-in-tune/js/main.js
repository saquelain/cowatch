/* Fall in Tune: menus, building the wall, the run and the points. */
import { run, where, under, fits, times, judge, stars, sizeOf, heard, WIDE } from './sim.js';
import { SONGS, KINDS, noteName } from './songs.js'; import { DEMO } from './demo.js'; import { Stage, colorOf } from './stage.js'; import { Sound } from './sound.js'; import { Staff } from './staff.js'; import { icon } from './icons.js'; import { finish } from './solver.js';
const { $, $$ } = Kit, FREE = { id: 'free', name: 'Free wall', by: 'your own music', kind: 'glass', unit: .25, wall: 0, notes: [], free: true }, FIRST = .45;
let save = { songs: {}, guide: true, sound: true, tips: 0, last: 0, free: [], freeKind: 'glass' }, mode = 'load', song = SONGS[0], T = [], P = [], items = [], sel = null, armed = null, drag = null, hist = [], path = null, pan = null, play = null, clock = 0, listen = null, hints = 0, demo = null, chips = [], menuPics = {};
const rec = id => save.songs[id] || {}, open = i => i < 2 || rec(SONGS[i - 1].id).stars > 0 || rec(SONGS[i].id).stars > 0, say = (e, s) => { if (e.textContent !== s) e.textContent = s; };
const setMode = m => { mode = document.body.dataset.mode = m; if (m !== 'menu') layout(); };

// ---------- what the marble would do now ----------
function plan(without = null, list = P) {
  const L = without ? list.filter(p => p !== without) : list, low = Math.min(0, ...L.map(p => p.y)), r = run(L, { until: 30, floor: low - 4 }), H = heard(r.hits), J = song.free || !H.length ? null : judge(song, r.hits, L);
  let next = 0, goalT = FIRST; if (song.free) { next = -1; goalT = H.length ? H[H.length - 1].t + .5 : FIRST; } else if (J) { next = J.list.findIndex(q => !q.ok || !q.pitch || !q.kind); if (next >= 0) { goalT = J.t0 + T[next].t; if (next && goalT < J.list[next - 1].t + .12) goalT = J.list[next - 1].t + .3; } else goalT = J.list[T.length - 1].t; }
  const lastT = H.length ? H[H.length - 1].t : 0;
  return { r, H, J, next, goalT, lastT, L, end: next < 0 ? lastT + (song.free ? 1.1 : .7) : save.guide ? goalT + .22 : lastT + 1.05 };
}
function refresh() {
  if (mode !== 'build') return; const q = path = plan(drag?.p && !drag.turn ? drag.p : null), goal = q.next >= 0 && save.guide ? where(q.r.legs, q.goalT) : null;
  Stage.path(q.r.legs, 0, q.end, goal, goal ? colorOf(T[q.next].midi, .72, .19) : '#fff'); Staff.cue(save.guide && q.next >= 0 ? q.next : null);
  $('#b-drop').classList.toggle('ready', !song.free && q.next < 0 && P.length > 0 && !drag); if (!drag) { chipCounts(); frameBuild(); tips(); }
}
function frameBuild() {
  const q = path, g = where(q.r.legs, Math.max(q.goalT, .3)), y = pan ?? Math.min(-1.3, g.y + .55), low = Math.min(-2, g.y, ...P.map(p => p.y)); path.low = low; Stage.look(0, Math.max(y, low - 2.5), WIDE + .28, innerHeight < 480 ? 1.6 : 2.2, .1, .13, 6);
}
const snapshot = () => { hist.push(P.map(p => ({ ...p }))); if (hist.length > 60) hist.shift(); $('#b-undo').disabled = false; };
function put(list) { for (const it of [...Stage.pieces]) Stage.remove(it); P = list.map(p => ({ ...p })); items = P.map(p => Stage.add(p)); select(null); store(); refresh(); }
const itemOf = p => Stage.pieces.find(i => i.p === p); const store = () => { const c = P.map(p => [+p.x.toFixed(9), +p.y.toFixed(9), +p.a.toFixed(9), p.midi, p.kind]); if (song.free) save.free = c; else (save.songs[song.id] ||= {}).wall = c; };

// ---------- songs ----------
async function start(s) {
  stopListen(); song = s; T = times(s); hist = []; hints = 0; pan = null; armed = null; demo = null; drag = null; if (s.free) s.kind = save.freeKind; else save.last = SONGS.indexOf(s); setMode('build'); $('#end').classList.add('hidden');
  say($('#s-name'), s.name); say($('#s-by'), s.by); const b = rec(s.id).best; say($('#s-best'), b ? `best ${b}` : ''); $('#b-listen').classList.toggle('hidden', !!s.free); $('#b-hint').classList.toggle('hidden', !!s.free); $('#b-guide').classList.toggle('hidden', !!s.free); $('#b-undo').disabled = true;
  await Stage.wall(s.wall); makeTray(); Staff.set(s, { guide: save.guide, cue: null }); layout(); put((s.free ? save.free : rec(s.id).wall || []).map(([x, y, a, midi, kind]) => ({ x, y, a, midi, kind }))); Stage.snap(); Platform.gameplayStart(); setTimeout(() => Sound.warm(chips.map(c => [c.kind, c.midi])), 60);
}
function makeTray() {
  const m = new Map(); if (song.free) for (const n of [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84]) m.set(n, { kind: song.kind, midi: n, all: 99 }); else for (const n of T) { const k = n.kind + n.midi; if (!m.has(k)) m.set(k, { kind: n.kind, midi: n.midi, all: 0 }); m.get(k).all++; }
  chips = [...m.values()].sort((a, b) => a.midi - b.midi); const pics = Stage.pictures(chips.map(c => [c.kind, c.midi])); const t = $('#tray'); t.innerHTML = song.free ? `<button class="kind" id="b-kind">${icon('swap')}<span>${KINDS[song.kind]}</span></button>` : '';
  chips.forEach((c, i) => { c.e = Kit.el('button', 'chip', `<img src="${pics[i]}" alt=""><b>${noteName(c.midi)}</b><i></i>`); c.e.setAttribute('aria-label', `${KINDS[c.kind]}, ${noteName(c.midi)}`); c.e.addEventListener('pointerdown', e => chipDown(e, c)); t.appendChild(c.e); });
  if (song.free) $('#b-kind').onclick = () => { const k = Object.keys(KINDS); song.kind = save.freeKind = k[(k.indexOf(song.kind) + 1) % k.length]; makeTray(); chipCounts(); Sound.note(song.kind, 72, { vol: .5 }); };
}
const left = c => c.all - P.filter(p => p.midi === c.midi && p.kind === c.kind).length;
function chipCounts() { for (const c of chips) { const n = left(c); c.e.querySelector('i').textContent = song.free ? '' : n > 1 ? '×' + n : ''; c.e.classList.toggle('none', n <= 0); c.e.classList.toggle('on', armed === c); } }

// ---------- placing ----------
/** Does the marble still play all it played before, and then this piece at the moment t? */
function clean(others, p, t, more = .02) { const a = heard(run(others, { until: t - .01 }).hits), b = heard(run([...others, p], { until: t + more }).hits); return b.length === a.length + 1 && a.every((h, k) => Math.abs(h.t - b[k].t) < .002) && b[a.length].i === others.length && Math.abs(b[a.length].t - t) < .02; }
/** The way a piece lies best for the notes after it: looks a few notes ahead, so that nobody runs into a dead end. */
function ahead(i, t, others) { const n = Math.min(T.length, i + 5), Q = finish(T.slice(0, n), others, i, t - T[i].t, { tries: 24, budget: 70, rounds: 3 }) || finish(T.slice(0, Math.min(n, i + 3)), others, i, t - T[i].t, { tries: 30, budget: 60, rounds: 2 }); return Q && Q[others.length].a; }
/** The way a piece lies so that the marble flies on well: towards the emptier side, a little upwards. */
function aim(q, t, midi, kind, others, before) {
  const s0 = q.x > .25 ? -1 : q.x < -.25 ? 1 : q.vx < 0 ? -1 : 1, W = [[.72, .7], [.9, .35], [.45, .9], [.98, 0]], C = []; for (const s of [s0, -s0]) for (const w of W) C.push([w[0] * s, w[1]]); if (before != null) C.unshift(null);
  const v = Math.hypot(q.vx, q.vy) || 1; let ok = null;
  for (const w of C) {
    let a = before; if (w) { let nx = w[0] - q.vx / v, ny = w[1] - q.vy / v; const l = Math.hypot(nx, ny); if (l < .25) continue; a = Math.atan2(-nx / l, ny / l); if (Math.abs(a) > 1.45) continue; }
    const vn = -q.vx * Math.sin(a) + q.vy * Math.cos(a); if (vn > -.95) continue; const p = { ...under(q.x, q.y, a, midi), kind }; if (!fits(p, others)) continue; ok ??= p; if (clean(others, p, t, .3)) return p;
  } return ok;
}
function follow(px, py) { // the piece in hand goes to the pointer, and onto the line when that is near
  const w = Stage.toWall(px, py), q = drag.base, p = drag.p, it = itemOf(p); let bt = -1, bd = .5;
  for (let t = .16; t < q.end; t += .008) { const m = where(q.r.legs, t), d = Math.hypot(m.x - w.x, m.y + Math.sign(m.vy || 1) * 0 - w.y - .1); if (d < bd) { bd = d; bt = t; } }
  const n = q.next, help = save.guide && n >= 0; if (help && bt >= 0 && Math.abs(bt - q.goalT) <= .035) { bt = q.goalT; if (!drag.keep && p.midi === T[n].midi && p.kind === T[n].kind) { drag.best ??= ahead(n, bt, q.L) ?? 9; if (drag.best < 9) drag.a = drag.best; } }
  let on = false, tag = '', cls = '';
  if (bt >= 0) { const m = where(q.r.legs, bt), a = drag.keep ? { ...under(m.x, m.y, p.a, p.midi) } : aim(m, bt, p.midi, p.kind, q.L, drag.a); if (a) { p.x = a.x; p.y = a.y; p.a = a.a; drag.a = a.a; on = true; const vn = -m.vx * Math.sin(p.a) + m.vy * Math.cos(p.a); if (vn > -.9) on = false; if (help) [tag, cls] = beat(bt - q.goalT); if (on && fits(p, q.L) && !clean(q.L, p, bt)) { tag = 'in the marble’s way'; cls = 'bad'; } } }
  if (!on) { p.x = Math.max(-WIDE + .3, Math.min(WIDE - .3, w.x)); p.y = w.y; if (!drag.keep) p.a = 0; tag = ''; }
  drag.good = fits(p, q.L); it.bad = !drag.good; if (!drag.good) { tag = 'no room here'; cls = 'bad'; } showTag(tag, cls, p); const r = run([...q.L, p], { until: 30, floor: Math.min(p.y, ...q.L.map(o => o.y)) - 3 }); Stage.path(r.legs, 0, on ? bt + .75 : q.end, q.next >= 0 && save.guide ? where(q.r.legs, q.goalT) : null, q.next >= 0 && save.guide ? colorOf(T[q.next].midi, .72, .19) : '#fff');
}
const beat = d => Math.abs(d) <= .035 ? ['on the beat', 'good'] : [`${Math.abs(d).toFixed(2)} s ${d < 0 ? 'early' : 'late'}`, ''];
function showTag(s, cls, p) { const t = $('#tag'); document.body.classList.toggle('held', !!drag); t.classList.toggle('hidden', !s); if (!s) return; say(t, s); t.className = cls; const q = Stage.toScreen(p.x, p.y - .3); t.style.left = q.x + 'px'; t.style.top = q.y + 14 + 'px'; }
function take(p, e, fresh) { if (!fresh) snapshot(); drag = { p, fresh, keep: !fresh, from: { ...p }, lift: e.pointerType === 'mouse' ? 0 : 58 }; drag.base = plan(p); select(null); follow(e.clientX, e.clientY - drag.lift); }
function fresh(c, e) { if (left(c) <= 0) return; snapshot(); const p = { x: 0, y: 0, a: 0, midi: c.midi, kind: c.kind }; P.push(p); Stage.add(p); take(p, e, true); }
function drop() {
  const d = drag; drag = null; showTag(''); if (!d) return; const it = itemOf(d.p); it.bad = 0;
  if (!d.good) { if (d.fresh) { P.splice(P.indexOf(d.p), 1); Stage.remove(it); hist.pop(); } else Object.assign(d.p, d.from); Sound.thud(.3, 0, 110); } else { Sound.thud(.22, 0, 190); Sound.note(d.p.kind, d.p.midi, { vol: .45, pan: d.p.x / 5 }); it.e = .6; armed = left(armed || {}) > 0 ? null : null; pan = null; }
  store(); refresh(); if (d.good) select(d.p);
}
function select(p) { sel = p; $('#giz').classList.toggle('on', !!p); $('#b-del').classList.toggle('hidden', !p); }
function removeSel() { if (!sel) return; snapshot(); const p = sel; select(null); Stage.remove(itemOf(p)); P.splice(P.indexOf(p), 1); store(); refresh(); Sound.thud(.2, 0, 130); }
function pivot(p) { const h = plan().r.hits.find(h => h.i === P.indexOf(p)); return h ? { x: h.x, y: h.y, on: true } : { x: p.x, y: p.y }; }
function turnTo(p, a, c) { while (a > Math.PI / 2) a -= Math.PI; while (a < -Math.PI / 2) a += Math.PI; const o = { ...p }; Object.assign(p, c.on ? under(c.x, c.y, a, p.midi) : { a }); const ok = fits(p, P.filter(q => q !== p)); itemOf(p).bad = !ok; return ok || o && false; }
function nudge(da, dx = 0, dy = 0) { if (!sel) return; snapshot(); const p = sel, o = { ...p }; if (da) turnTo(p, p.a + da, pivot(p)); else { p.x += dx; p.y += dy; } if (!fits(p, P.filter(q => q !== p))) { Object.assign(p, o); hist.pop(); } itemOf(p).bad = 0; store(); refresh(); }
function gizmo() {
  if (!sel || mode !== 'build') return; const c = Stage.toScreen(sel.x, sel.y), e = Stage.toScreen(sel.x + Math.cos(sel.a) * sizeOf(sel.midi) / 2, sel.y + Math.sin(sel.a) * sizeOf(sel.midi) / 2), r = Math.max(56, Math.hypot(e.x - c.x, e.y - c.y) + 26), a = -sel.a;
  $$('#giz > circle').forEach(o => { o.setAttribute('cx', c.x); o.setAttribute('cy', c.y); o.setAttribute('r', r); }); const g = (n, s) => $(n).setAttribute('transform', `translate(${c.x + s * Math.cos(a) * r} ${c.y + s * Math.sin(a) * r}) rotate(${a * 180 / Math.PI})`); g('#knob', 1); g('#knob2', -1);
  const d = $('#b-del'); d.style.left = c.x + r * .72 + 'px'; d.style.top = c.y - r * .72 + 'px'; if (Math.abs(a - -.785) < .35) { d.style.left = c.x - r * .72 + 'px'; }
}

// ---------- hands ----------
const V = $('#view'); let hold = null;
function chipDown(e, c) {
  if (mode !== 'build') return; stopListen(); if (left(c) <= 0) { Kit.shake(c.e); return; } Sound.note(c.kind, c.midi, { vol: .5 }); const x = e.clientX, y = e.clientY, id = e.pointerId; let made = false; c.e.releasePointerCapture?.(id);
  const mv = m => { if (m.pointerId !== id) return; if (!made && y - m.clientY > (e.pointerType === 'mouse' ? 10 : 16)) { made = true; armed = null; fresh(c, m); } else if (made && drag) follow(m.clientX, m.clientY - drag.lift); };
  const up = m => { if (m.pointerId !== id) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (made) drop(); else if (m.type === 'pointerup' && Math.abs(m.clientX - x) < 8) { armed = armed === c ? null : c; chipCounts(); tips(); } };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
V.addEventListener('pointerdown', e => {
  if (mode !== 'build' || e.button > 0) return; stopListen(); V.setPointerCapture(e.pointerId); if (drag?.float) { drag.float = false; hold = { id: e.pointerId, place: true }; follow(e.clientX, e.clientY - drag.lift); return; } if (armed) { fresh(armed, e); hold = { id: e.pointerId, place: true }; return; }
  const it = Stage.pick(e.clientX, e.clientY, e.pointerType === 'mouse' ? .1 : .24); hold = { id: e.pointerId, x: e.clientX, y: e.clientY, p: it?.p, pan: Stage.eye.ty, w: Stage.toWall(e.clientX, e.clientY).y }; if (it) { Sound.note(it.p.kind, it.p.midi, { vol: .4 }); it.e = .5; select(it.p); }
});
V.addEventListener('pointermove', e => {
  if (mode !== 'build') return; if (!hold) { if (armed && e.pointerType === 'mouse') { if (!drag) { fresh(armed, e); if (drag) drag.float = true; } else follow(e.clientX, e.clientY); } return; } if (hold.id !== e.pointerId) return;
  if (hold.place) { if (drag) follow(e.clientX, e.clientY - drag.lift); return; } if (!hold.go && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) < 6) return; hold.go = true;
  if (hold.p) { if (!drag) take(hold.p, e); else follow(e.clientX, e.clientY - drag.lift); } else { const a = Stage.toWall(0, hold.y).y, b = Stage.toWall(0, e.clientY).y; hold.y = e.clientY; pan = Math.max((path.low || -2) - 2, Math.min(-1.2, (pan ?? viewY()) + a - b)); frameBuild(); Stage.eye.k = 30; }
});
const viewY = () => Math.min(-1.3, where(path.r.legs, Math.max(path.goalT, .3)).y + .55);
const lift = e => { if (!hold || hold.id !== e.pointerId) return; const h = hold; hold = null; if (h.place || drag) { drop(); armed = null; chipCounts(); } else if (!h.p && !h.go) select(null); tips(); }; V.addEventListener('pointerup', lift); V.addEventListener('pointercancel', lift);
V.addEventListener('wheel', e => { if (mode !== 'build') return; e.preventDefault(); if (sel && e.altKey) return nudge(Math.sign(e.deltaY) * -.03); pan = Math.max((path.low || -2) - 2, Math.min(-1.2, (pan ?? viewY()) - Math.max(-1.2, Math.min(1.2, e.deltaY * .006)))); frameBuild(); }, { passive: false });
for (const [n, s] of [['#knob', 1], ['#knob2', -1]]) {
  const k = $(n); k.addEventListener('pointerdown', e => { if (!sel) return; e.preventDefault(); e.stopPropagation(); k.setPointerCapture(e.pointerId); snapshot(); const p = sel; drag = { p, turn: true, c: pivot(p), good: p.a, s }; });
  k.addEventListener('pointermove', e => { if (!drag?.turn) return; const p = drag.p, c = Stage.toScreen(p.x, p.y), a = -Math.atan2((e.clientY - c.y) * s, (e.clientX - c.x) * s); if (turnTo(p, a, drag.c)) drag.good = p.a; refresh(); });
  const up = () => { if (!drag?.turn) return; const d = drag; drag = null; turnTo(d.p, d.good, d.c); itemOf(d.p).bad = 0; Sound.thud(.12, 0, 210); store(); refresh(); if (save.tips === 2) { save.tips = 3; tips(); } }; k.addEventListener('pointerup', up); k.addEventListener('pointercancel', up);
}
addEventListener('keydown', e => {
  if (e.repeat && !/Arrow|Key[QE]/.test(e.code) || Kit.modalOpen) return; const c = e.code; if (mode === 'run') { if (c === 'Space' || c === 'Escape') { e.preventDefault(); halt(); } return; } if (mode === 'end') { if (c === 'Escape' || c === 'Space') { e.preventDefault(); again(); } return; } if (mode !== 'build') return;
  const d = e.shiftKey ? .1 : .02, f = { Space: go, KeyL: toggleListen, KeyZ: undo, Delete: removeSel, Backspace: removeSel, KeyQ: () => nudge(e.shiftKey ? .1 : .025), KeyE: () => nudge(e.shiftKey ? -.1 : -.025), ArrowLeft: () => nudge(0, -d), ArrowRight: () => nudge(0, d), ArrowUp: () => nudge(0, 0, d), ArrowDown: () => nudge(0, 0, -d), Escape: () => { if (drag?.float) { drag.good = false; drop(); } armed = null; select(null); chipCounts(); } }[c]; if (f) { e.preventDefault(); f(); }
});
function undo() { if (!hist.length || drag) return; const h = hist.pop(); const k = hist.length; put(h); $('#b-undo').disabled = !k; }
function hint() { // hangs the next right piece, in a way that the whole song can still be finished
  if (drag || !path || path.next < 0) return; const q = path, i = q.next, D = DEMO[song.id], same = P.length === i && P.every((p, k) => Math.hypot(p.x - D[k][0], p.y - D[k][1]) + Math.abs(p.a - D[k][2]) < 1e-7), full = same ? D.map(([x, y, a, midi, kind]) => ({ x, y, a, midi, kind })) : finish(T, P, i, q.goalT - T[i].t); if (!full) return tip('From here the song cannot be finished. Turn the last piece, or take it off.');
  snapshot(); hints++; const p = { ...full[P.length] }; P.push(p); Stage.add(p).e = 1; Sound.note(p.kind, p.midi, { vol: .6 }); pan = null; store(); refresh(); select(p);
}

// ---------- listening and running ----------
function toggleListen() { if (listen) return stopListen(); if (!T.length) return; Sound.hush(); const t0 = performance.now() + 130; T.forEach(n => Sound.note(n.kind, n.midi, { when: .13 + n.t, vol: .85 })); listen = { t0, end: T[T.length - 1].t + .9 }; $('#b-listen').innerHTML = icon('stop') + 'Stop'; if (save.tips === 0) { save.tips = 1; tips(); } }
function stopListen() { if (!listen) return; listen = null; Sound.hush(); Staff.head(null); $('#b-listen').innerHTML = icon('listen') + 'Listen'; }
function go() {
  if (mode !== 'build' || drag && !drag.float) return; if (drag) { drag.good = false; drop(); } armed = null; stopListen(); select(null); pan = null; const low = Math.min(-1, ...P.map(p => p.y)), r = run(P, { until: 40, floor: low - 5 }), H = heard(r.hits), J = song.free ? null : judge(song, r.hits, P), t0 = H[0]?.t ?? 0; let end = H.length ? H[H.length - 1].t + 1.1 : r.end; if (J && H.length) end = Math.min(end, t0 + T[T.length - 1].t + 1.2); end = Math.min(end, r.end + .2);
  const hits = r.hits.filter(h => h.t <= end && (h.v >= .9 || h.i < 0 && h.v > .5)); for (const h of hits) { const when = .3 + h.t; if (h.i >= 0) Sound.note(P[h.i].kind, P[h.i].midi, { when, vol: .5 + .5 * Math.min(1, h.v / 7), pan: h.x / 5 }); else if (h.i === -2) Sound.thud(.3, when); }
  play = { r, hits, J, t0, end, k: 0, at: performance.now() + 300 + Sound.late * 1000 }; Stage.noPath(); Staff.marks([]); setMode('run'); const b = $('#b-drop'); b.classList.add('stop'); b.classList.remove('ready'); b.innerHTML = icon('stop') + '<span>Stop</span>';
}
const dropFace = () => { const b = $('#b-drop'); b.classList.remove('stop'); b.innerHTML = `<img src="${Stage.ball}" alt=""><span>Drop</span>`; };
function halt() { Sound.hush(); play = null; Stage.dim(); Staff.head(null); dropFace(); setMode('build'); refresh(); }
function strike(h, list) { if (h.i < 0) return; const it = itemOf(list[h.i]); if (it) { Stage.strike(it, h.x, h.y, h.v); it.base = 1; } }
function runFrame(dt) {
  const q = play, t = (performance.now() - q.at) / 1000; while (q.k < q.hits.length && q.hits[q.k].t <= t) strike(q.hits[q.k++], P); const m = where(q.r.legs, Math.max(0, Math.min(t, q.end + .4))); Stage.marble(m, t > 0 ? dt : 0); chase(m, t);
  if (q.J) { Staff.head(q.k ? t - q.t0 : null); const l = heard(q.hits.slice(0, q.k)).map(h => { const j = q.J.list.find(x => x.ok && Math.abs(x.t - h.t) < 1e-6); return j ? { ...j, t: h.t - q.t0 } : { ok: 0, t: h.t - q.t0 }; }); if (l.length !== q.n) { q.n = l.length; Staff.marks(l); } } if (t > q.end) done();
}
function chase(m, t) { const tall = innerHeight > innerWidth; Stage.look(m.x * (tall ? .3 : .5), Math.min(-.9, m.y - .35 + Math.max(-1.1, m.vy * .1)), tall ? 2.75 : 2.9, tall ? 2.6 : 2.05, .2, .27, t < .2 ? 3 : 6.5); }
function done() {
  const q = play; play = null; Staff.head(null); dropFace(); if (song.free || !P.length) { Stage.dim(); setMode('build'); refresh(); return; } setMode('end'); const J = q.J, cost = hints * 25, pts = Math.max(0, J.points - cost), st = stars(pts), r = save.songs[song.id] ||= {}, i = SONGS.indexOf(song), was = r.best || 0, wasOpen = open(Math.min(SONGS.length - 1, i + 1)); r.best = Math.max(was, pts); r.stars = Math.max(r.stars || 0, st); const ear = !save.guide && !hints && pts >= 780; if (ear) r.ear = 1; save.tips = 9; Kit.save();
  say($('#e-song'), song.name); say($('#s-best'), `best ${r.best}`); $('#e-stars').innerHTML = [0, 1, 2].map(k => icon('star').replace('class="ic', `style="animation-delay:${.5 + k * .22}s" class="ic${k < st ? ' on' : ''}`)).join('');
  const miss = T.length - J.right; say($('#e-say'), cost && J.points >= 940 && st < 3 ? 'Every note is right. Now try it with less help.' : st === 3 ? (pts === 1000 ? 'Exactly the song.' : 'That is the song.') : st === 2 ? 'Very close. Everybody would know this one.' : st === 1 ? 'You can hear the song in it.' : J.hit ? 'Not the song yet. Fix the first wrong note, then the next.' : 'The marble did not play a note. Hang a piece on the dotted line.');
  $('#e-rows').innerHTML = [['Right notes', `${J.right} of ${T.length}`], ['Off the beat', J.hit ? `${J.off.toFixed(2)} s on average` : '–'], J.extra ? ['Notes too many', J.extra] : null, cost ? ['Help used', `−${cost}`] : null, ear ? ['Played by ear', 'without the help line'] : null, pts > was && was ? ['New best', `+${pts - was}`] : null].filter(Boolean).map(([a, b]) => `<li><span>${a}</span><b>${b}</b></li>`).join('');
  const nx = $('#e-next'), can = i + 1 < SONGS.length && open(i + 1); nx.classList.toggle('hidden', !can); say(nx, !wasOpen && can ? 'Next song, new' : 'Next song'); $('#e-again').classList.toggle('light', can); $('#end').classList.remove('hidden'); const t0 = performance.now(), up = () => { const k = Math.min(1, (performance.now() - t0) / 900); say($('#e-pts'), String(Math.round(pts * (1 - (1 - k) ** 3)))); if (k < 1 && mode === 'end') requestAnimationFrame(up); }; up(); if (st === 3) { Platform.happytime(); [0, 4, 7, 12].forEach((n, k) => Sound.note('glass', 72 + n, { when: .5 + k * .11, vol: .35 })); }
}
function again() { $('#end').classList.add('hidden'); Stage.dim(); setMode('build'); refresh(); }

// ---------- words that help the first time ----------
let tipT = 0; function tip(s) { const t = $('#tip'); say(t, s); t.classList.toggle('hidden', !s); clearTimeout(tipT); if (s) tipT = setTimeout(tips, 4500); }
function tips() {
  clearTimeout(tipT); const t = $('#tip'); let s = ''; if (mode === 'build' && !song.free && save.tips < 9) { const n = P.length; s = save.tips === 0 && !n ? 'Press Listen to hear the song.' : !n ? (save.guide ? `Drag the ${noteName(T[0].midi)} onto the dotted line, at the ring.` : 'Drag the first note onto the dotted line.') : n === 1 && save.tips < 3 ? 'Pull a round handle to turn it. The line shows where the marble will fly.' : path?.next > 0 && n < 4 ? `Next note: ${noteName(T[path.next].midi)}. Hang it at the new ring.` : path?.next < 0 ? 'All notes are up. Drop the marble.' : ''; if (n === 1 && save.tips < 2) save.tips = 2; } if (armed) s = 'Now tap the wall where it should hang.'; say(t, s); t.classList.toggle('hidden', !s);
}

// ---------- menu ----------
function menu() {
  stopListen(); Sound.hush(); play = null; drag = null; armed = null; select(null); Stage.noPath(); $('#end').classList.add('hidden'); setMode('menu'); const l = $('#m-list'); l.innerHTML = '';
  const row = (s, i, on) => { const r = rec(s.id), b = Kit.el('button', 'song', `<img src="${menuPics[s.id]}" alt=""><div><b>${s.name}</b><span>${s.by}${s.free ? '' : ', ' + s.notes.length + ' notes'}${r.ear ? ', played by ear' : ''}</span></div><div class="pt">${s.free ? '' : !on ? icon('lock') : r.best ? r.best + `<div class="st">${[0, 1, 2].map(k => icon('star').replace('class="ic', `class="ic${k < r.stars ? ' on' : ''}`)).join('')}</div>` : ''}</div>`); b.disabled = !on; b.onclick = () => { Sound.note(s.kind, s.notes[0]?.[0] || 72, { vol: .4 }); start(s); }; l.appendChild(b); return b; };
  SONGS.forEach((s, i) => row(s, i, open(i))); row(FREE, 0, true); let n = SONGS.findIndex((s, i) => open(i) && !rec(s.id).stars); if (n < 0) n = save.last; $('#m-play').innerHTML = `Play ${SONGS[n].name}`; $('#m-play').onclick = () => start(SONGS[n]); layout(); show(SONGS[n]);
}
async function show(s) { // the marble plays a finished wall behind the menu, without sound
  await Stage.wall(s.wall); if (mode !== 'menu') return; Stage.clear(); const L = DEMO[s.id].map(([x, y, a, midi, kind]) => ({ x, y, a, midi, kind })); L.forEach(p => Stage.add(p)); const r = run(L, { until: 40, floor: Math.min(...L.map(p => p.y)) - 6 }); demo = { L, r, hits: heard(r.hits), k: 0, at: performance.now() + 700, i: SONGS.indexOf(s) }; chaseMenu(where(r.legs, 0)); Stage.snap();
}
function chaseMenu(m) { const tall = innerHeight > innerWidth; Stage.look(m.x * .4, Math.min(-.4, m.y - .3 + Math.max(-1, m.vy * .1)), tall ? 2.6 : 2.5, tall ? 1.7 : 2.0, .24, .3, 5); }
function menuFrame(dt) { const q = demo; if (!q) return Stage.marble({}, 0, false); const t = (performance.now() - q.at) / 1000; while (q.k < q.hits.length && q.hits[q.k].t <= t) strike(q.hits[q.k++], q.L); const m = where(q.r.legs, Math.max(0, t)); Stage.marble(m, t > 0 ? dt : 0); chaseMenu(m); if (t > q.hits[q.hits.length - 1].t + 1.3) { demo = null; show(SONGS[(q.i + 1) % SONGS.length]); } }

// ---------- frame, size, start ----------
function layout() { const w = innerWidth, h = innerHeight; Stage.resize(w, h, Math.min(devicePixelRatio || 1, w < 800 || h < 500 ? 1.75 : 2)); if (mode === 'menu') { const l = $('#m-list').getBoundingClientRect(), tall = h > w; tall ? Stage.pad(20, 0, h - $('#m-title').getBoundingClientRect().top, 0) : Stage.pad(20, w - l.left, 20, 0); } else { const a = $('#top').getBoundingClientRect(), b = $('#bottom').getBoundingClientRect(), tall = h > w; Stage.pad(a.bottom + 6, tall ? 0 : 62, mode === 'build' ? Math.max(70, h - b.top + 6) : 30, tall ? 0 : 0); } Staff.draw(); }
function frame(dt) {
  clock += dt; if (mode === 'run' && play) runFrame(dt); else if (mode === 'menu') menuFrame(dt); else if (mode === 'build') { Stage.marble({ x: 0, y: 0, vx: 0 }, 0); gizmo(); if (listen) { const t = (performance.now() - listen.t0) / 1000; Staff.head(t); if (t > listen.end) stopListen(); } } Stage.frame(dt, clock);
}
Kit.boot({
  saveKey: 'fall-in-tune-1', save: () => save, frame,
  async init() {
    save = Kit.loadSave('fall-in-tune-1', save); Synth.setEnabled(save.sound); await Stage.init(V); await document.fonts?.load('700 16px "Bricolage Grotesque"'); layout();
    const all = [...SONGS, FREE], pics = Stage.pictures(all.map(s => [s.kind, s.free ? 72 : s.notes[0][0]])); all.forEach((s, i) => { menuPics[s.id] = pics[i]; }); Stage.ball = ball(); Staff.init($('#staff')); dropFace();
    const set = (id, i, f, t = '') => { const b = $(id); b.innerHTML = icon(i) + t; b.onclick = f; }; set('#b-back', 'back', menu); set('#b-listen', 'listen', toggleListen, 'Listen'); set('#b-undo', 'undo', undo); set('#b-clear', 'trash', () => { if (P.length && !drag) { snapshot(); put([]); } }); set('#b-hint', 'hint', hint); set('#b-del', 'trash', removeSel);
    const snd = () => { set('#b-sound', save.sound ? 'sound' : 'mute', () => { save.sound = !save.sound; Synth.setEnabled(save.sound); if (!save.sound) Sound.hush(); snd(); }); $('#b-sound').classList.toggle('off', !save.sound); }; snd(); const gd = () => { set('#b-guide', 'line', () => { save.guide = !save.guide; gd(); Staff.guide(save.guide); refresh(); tip(save.guide ? 'Help line on: a ring shows where the next note belongs.' : 'By ear: no rings, no colours. Listen, and try.'); }); $('#b-guide').classList.toggle('off', !save.guide); }; gd();
    $('#b-drop').onclick = () => mode === 'run' ? halt() : go(); $('#e-again').onclick = again; $('#e-next').onclick = () => start(SONGS[SONGS.indexOf(song) + 1]); $('#e-hear').onclick = toggleListen; addEventListener('resize', () => { layout(); if (mode === 'build') refresh(); }); menu();
    if (/^(localhost|127)/.test(location.hostname)) window.GAME = { Stage, Sound, Staff, SONGS, FREE, DEMO, start, go, menu, put, plan, aim, ahead, clean, where, under, fits, run, judge, heard, beat, hint, refresh, select, get mode() { return mode; }, get P() { return P; }, get path() { return path; }, get save() { return save; }, get play() { return play; }, get song() { return song; } };
  },
});
function ball() { return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><defs><radialGradient id="g" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#dfe9ff"/><stop offset="1" stop-color="#8fa4d8"/></radialGradient></defs><circle cx="24" cy="24" r="21" fill="url(#g)"/><path d="M8 31C18 33 20 18 29 13c5-3 10-1 13 3-1-3-4-7-8-9-9 0-17 8-20 15-2 4-5 6-9 5 0 1 1 3 3 4z" fill="#0d3dff"/><path d="M14 40c10 1 11-14 19-18 5-2 9 0 11 4 1 5-1 9-3 12-4-6-9-6-13-1-3 4-7 6-10 6-2-1-3-2-4-3z" fill="#00a864"/><ellipse cx="17" cy="13" rx="6" ry="3.6" transform="rotate(-32 17 13)" fill="#fff" opacity=".9"/></svg>'); }
