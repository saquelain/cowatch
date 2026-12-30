/* Fall in Tune: menus, building the wall, the run and the points. */
import { run, where, under, fits, times, judge, stars, sizeOf, heard, WIDE, CLEAN } from './sim.js';
import { SONGS, LONG, KINDS, noteName } from './songs.js'; import { dayOf, dateOf, tuneOf, streak } from './daily.js'; import { MARBLES, isOpen, nextOf } from './marbles.js'; import { DEMO } from './demo.js'; import { Stage, colorOf } from './stage.js'; import { Sound } from './sound.js'; import { Staff, compare } from './staff.js'; import { icon } from './icons.js'; import { finish } from './solver.js'; import { Board, leftOf } from './board.js';
const { $, $$ } = Kit, FREE = { id: 'free', name: 'Free wall', by: 'your own music', kind: 'glass', unit: .25, wall: 0, notes: [], free: true }, FIRST = .45;
let save = { songs: {}, sound: true, knows: {}, last: 0, free: [], freeKind: 'glass', board: {}, level: 'easy', medium: {}, hard: {}, days: {}, since: 0, run: 0, marble: 'sea', seen: [] }, mode = 'load', song = SONGS[0], T = [], P = [], items = [], sel = null, armed = null, drag = null, hist = [], path = null, pan = -1.3, panX = 0, marks = new Map(), play = null, clock = 0, listen = null, spot = false, last = null, gap = 1, demo = null, chips = [], menuPics = {};
/** Easy: the short songs. Medium: the same songs, going on for about twice as long. Both say how many seconds a note is off.
 * Hard: the long songs only by ear: the paper hides the notes, and nothing on the wall says what is right, nearly right or wrong. The result card does.
 * Every level has its own walls, points and stars; a song that is open in one is open in all. */
const LEVELS = { easy: ['Easy', 'Short songs. The seconds are shown.'], medium: ['Medium', 'Longer, harder songs. The seconds are shown.'], hard: ['Hard', 'Long songs, only by ear. No marks, notes hidden.'] }, level = () => LEVELS[save.level] ? save.level : 'easy', list = (l = level()) => l === 'easy' ? SONGS : LONG;
const book = l => save[l === 'easy' ? 'songs' : l], shelf = s => s.day ? save.days : book(level()), rec = s => shelf(s)[s.id] || {}, mine = () => shelf(song)[song.id] ||= {}, levelOf = s => s.day ? s.level : level(), blind = () => !song.free && levelOf(song) === 'hard';
const won = i => Object.keys(LEVELS).some(l => book(l)[list(l)[i].id]?.stars > 0 || book(l)[SONGS[i].id]?.stars > 0), open = i => i < 2 || won(i - 1) || won(i), say = (e, s) => { if (e.textContent !== s) e.textContent = s; };
const setMode = m => { mode = document.body.dataset.mode = m; if (m !== 'menu') layout(); };

// ---------- what the marble would do now ----------
function plan(without = null, list = P) {
  const L = without ? list.filter(p => p !== without) : list, low = Math.min(0, ...L.map(p => p.y)), r = run(L, { until: 30, floor: low - 4 }), H = heard(r.hits), J = song.free || !H.length ? null : judge(song, r.hits, L);
  let next = 0, goalT = FIRST; if (song.free) { next = -1; goalT = H.length ? H[H.length - 1].t + .5 : FIRST; } else if (J) { next = J.list.findIndex(q => !q.ok || !q.pitch || !q.kind); if (next >= 0) { goalT = J.t0 + T[next].t; if (next && goalT < J.list[next - 1].t + .12) goalT = J.list[next - 1].t + .3; } else goalT = J.list[T.length - 1].t; }
  const lastT = H.length ? H[H.length - 1].t : 0;
  return { r, H, J, next, goalT, lastT, L, end: spot && next >= 0 ? Math.max(lastT + gap, goalT + .22) : lastT + gap };
}
function refresh() { stillTrue();
  if (mode !== 'build') return; const q = path = plan(drag?.p && !drag.turn ? drag.p : null); line(q.r.legs, q.end, q); Staff.cue(spot && q.next >= 0 ? q.next : null); if (!drag) { chipCounts(); frameBuild(); tips(); }
}
/** The dotted line. Its bigger dots are the beats of the song, counted from the first note. The ring is there only after a hint. */
function line(legs, end, q) { const g = spot && q.next >= 0 ? where(q.r.legs, q.goalT) : null; Stage.path(legs, 0, end, g, g ? colorOf(T[q.next].midi, .72, .19) : '#fff', q.H.length ? { t0: q.H[0].t, unit: song.unit } : null); }
/** The camera stands still while building. Only the player moves it: wheel, a pull on the empty wall, or the arrows. */
function frameBuild(k = 14) {
  const p = Stage.room(), hh = innerHeight < 480 ? 1.6 : 2.2, hw = Math.min(WIDE + .28, p.w / 2 / 54), far = where(path.r.legs, path.end).y, low = Math.min(-2.6, far, ...P.map(p => p.y)); path.low = low; pan = Math.max(Math.min(low + .6, -1.3), Math.min(-1.3, pan)); panX = Math.max(hw - WIDE - .28, Math.min(WIDE + .28 - hw, panX)); Stage.look(panX, pan, hw, hh, .1, .13, k);
}
function arrows() { // is there more of the line above or below what one sees?
  const on = mode === 'build' && path && !drag, H = innerHeight, a = $('#top').getBoundingClientRect().bottom, b = $('#bottom').getBoundingClientRect().top, y = on ? Stage.toScreen(0, Math.min(where(path.r.legs, path.lastT).y - .35, ...P.map(p => p.y))).y : 0, g = on && spot && path.next >= 0 ? Stage.toScreen(0, where(path.r.legs, path.goalT).y).y : 0; $('#b-down').classList.toggle('hidden', !on || Math.max(y, g) < b - 6); $('#b-up').classList.toggle('hidden', !on || pan > -1.6);
}
const snapshot = () => { hist.push(Object.assign(P.map(p => ({ ...p })), { hints: rec(song).hints, sent: rec(song).sent })); if (hist.length > 60) hist.shift(); $('#b-undo').disabled = false; };
function put(list) { for (const it of [...Stage.pieces]) Stage.remove(it); P = list.map(p => ({ ...p })); items = P.map(p => Stage.add(p)); select(null); spot = false; store(); refresh(); }
const itemOf = p => Stage.pieces.find(i => i.p === p); const store = () => { const c = P.map(p => [+p.x.toFixed(9), +p.y.toFixed(9), +p.a.toFixed(9), p.midi, p.kind]); if (song.free) save.free = c; else { const r = mine(); r.wall = c; if (!c.length) delete r.sent; } };

// ---------- songs ----------
const bestLine = b => (song.day ? dayName(song.n) + ', ' + LEVELS[song.level][0].toLowerCase() : LEVELS[level()][0]) + (b ? `, best ${b}` : '');
/** On hard the paper shows a note only after a hint for it. */
const known = () => blind() ? new Set(rec(song).known || []) : null;
function learn(i) { if (!blind()) return; const r = mine(); if (!(r.known ||= []).includes(i)) { r.known.push(i); Staff.show(known()); } }
async function start(s) {
  stopListen(); song = s; T = times(s); gap = s.free ? 1.15 : .25 + Math.max(.8, ...T.slice(1).map((n, i) => n.t - T[i].t)); hist = []; spot = false; last = null; pan = -1.3; panX = 0; clearMarks(); armed = null; demo = null; drag = null; if (s.free) s.kind = save.freeKind; else if (!s.day) save.last = list().indexOf(s); setMode('build'); $('#end').classList.add('hidden');
  say($('#s-name'), s.name); say($('#s-by'), s.by); const b = rec(s).best; say($('#s-best'), s.free ? '' : bestLine(b)); $('#b-listen').classList.toggle('hidden', !!s.free); $('#b-hint').classList.toggle('hidden', !!s.free); $('#b-undo').disabled = true;
  await Stage.wall(s.wall); makeTray(); Staff.set(s, { cue: null, known: known() }); layout(); put((s.free ? save.free : rec(s).wall || []).map(([x, y, a, midi, kind]) => ({ x, y, a, midi, kind }))); Stage.snap(); Platform.gameplayStart(); const w = blind() ? 'hard' : !s.free && levelOf(s) === 'medium' ? 'long' : ''; if (w && !save.knows[w]) { save.knows[w] = 1; tip(w === 'hard' ? 'The paper hides the notes. Press Listen, then tap the instruments below to hear them.' : 'This song goes on for longer. Turn the wheel or pull the empty wall to see more of it.', 9000); } setTimeout(() => Sound.warm(chips.map(c => [c.kind, c.midi])), 60);
}
function makeTray() {
  const m = new Map(); if (song.free) for (const n of [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84]) m.set(n, { kind: song.kind, midi: n, all: 99 }); else for (const n of T) { const k = n.kind + n.midi; if (!m.has(k)) m.set(k, { kind: n.kind, midi: n.midi, all: 0 }); m.get(k).all++; }
  chips = [...m.values()].sort((a, b) => a.midi - b.midi); const pics = Stage.pictures(chips.map(c => [c.kind, c.midi])); const t = $('#tray'); t.innerHTML = song.free ? `<button class="kind" id="b-kind">${icon('swap')}<span>${KINDS[song.kind]}</span></button>` : '';
  chips.forEach((c, i) => { c.e = Kit.el('button', 'chip', `<img src="${pics[i]}" alt=""><b>${noteName(c.midi)}</b><i></i>`); c.e.setAttribute('aria-label', `${KINDS[c.kind]}, ${noteName(c.midi)}`); c.e.addEventListener('pointerdown', e => chipDown(e, c)); t.appendChild(c.e); });
  if (song.free) $('#b-kind').onclick = () => { const k = Object.keys(KINDS); song.kind = save.freeKind = k[(k.indexOf(song.kind) + 1) % k.length]; makeTray(); chipCounts(); Sound.note(song.kind, 72, { vol: .5 }); };
}
const left = c => c.all - P.filter(p => p.midi === c.midi && p.kind === c.kind).length;
function chipCounts() { for (const c of chips) { const n = left(c); c.e.querySelector('i').textContent = song.free ? '' : n > 1 ? '×' + n : ''; c.e.classList.toggle('none', n <= 0); c.e.classList.toggle('on', armed === c); } const full = !song.free && !drag && P.length >= T.length && chips.every(c => left(c) <= 0); $('#bottom').classList.toggle('full', full); return full; }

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
    const vn = -q.vx * Math.sin(a) + q.vy * Math.cos(a); if (vn > -.95) continue; const p = { ...under(q.x, q.y, a, midi), kind }; if (!fits(p, others)) continue; if (clean(others, p, t, gap)) return p; if (clean(others, p, t, .3)) ok = !ok || ok.rough ? p : ok; else ok ??= { ...p, rough: true };
  } if (ok) delete ok.rough; return ok;
}
function follow(px, py) { drag.px = px; drag.py = py; }
/** Once a frame: the piece in hand is exactly at the pointer; the line shows what the marble makes of it. */
function carry(dt) {
  const d = drag, q = d.base, p = d.p, it = itemOf(p), w = Stage.toWall(d.px, d.py), n = q.next, help = spot && n >= 0; p.x = Math.max(-WIDE + .34, Math.min(WIDE - .34, w.x + d.ox)); p.y = Math.min(-.5, w.y + d.oy);
  if (!d.keep) { // it turns by itself into a useful angle when it comes near the line, and keeps that as long as it works
    let bt = -1, bd = .5; for (let t = .16; t < q.end; t += .01) { const m = where(q.r.legs, t), e = Math.hypot(m.x - p.x, m.y - p.y - .2); if (e < bd) { bd = e; bt = t; } }
    if (bt >= 0) { if (help && Math.abs(bt - q.goalT) < .05 && p.midi === T[n].midi && p.kind === T[n].kind) { d.best ??= ahead(n, q.goalT, q.L) ?? 9; if (d.best < 9) d.a = d.best; } const m = where(q.r.legs, bt), ok = d.a != null && -m.vx * Math.sin(d.a) + m.vy * Math.cos(d.a) < -.95 && (d.best < 9 || clean(q.L, { ...under(m.x, m.y, d.a, p.midi), kind: p.kind }, bt, .3)); if (!ok) d.a = aim(m, bt, p.midi, p.kind, q.L)?.a ?? d.a; }
    const to = d.a ?? 0; p.a += (to - p.a) * (1 - Math.exp(-dt * 15));
  }
  d.good = fits(p, q.L); it.bad = !d.good; const r = run([...q.L, p], { until: 30, floor: Math.min(p.y, ...q.L.map(o => o.y)) - 3 }), H = heard(r.hits), k = H.findIndex(h => h.i === q.L.length), at = k >= 0 ? H[k].t : 0;
  let tag = '', cls = ''; if (!d.good) { tag = 'no room here'; cls = 'bad'; } else if (blind()); else if (d.fresh && k >= 0 && k < q.H.length) { tag = 'in the marble’s way'; cls = 'bad'; } else if (help && k >= 0) [tag, cls] = beat(at - q.goalT); showTag(tag, cls, p);
  line(r.legs, k >= 0 ? Math.max(at + .75, d.keep ? q.end : 0) : q.end, q);
}
const beat = d => Math.abs(d) <= .035 ? ['on the beat', 'good'] : [`${Math.abs(d).toFixed(2)} s ${d < 0 ? 'early' : 'late'}`, ''];
function showTag(s, cls, p) { const t = $('#tag'); document.body.classList.toggle('held', !!drag); t.classList.toggle('hidden', !s); if (!s) return; say(t, s); t.className = cls; const q = Stage.toScreen(p.x, p.y - .3); t.style.left = q.x + 'px'; t.style.top = q.y + 14 + 'px'; }
function take(p, e, fresh) { if (!fresh) snapshot(); drag = { p, fresh, keep: !fresh, from: { ...p }, lift: fresh && e.pointerType !== 'mouse' ? 58 : 0, ox: 0, oy: 0 }; drag.base = plan(p); select(null); unmark(p); follow(e.clientX, e.clientY - drag.lift); if (!fresh) { const w = Stage.toWall(hold?.x0 ?? e.clientX, hold?.y0 ?? e.clientY); drag.ox = p.x - w.x; drag.oy = p.y - w.y; } }
function fresh(c, e) { if (left(c) <= 0) return; snapshot(); const p = { x: 0, y: 0, a: 0, midi: c.midi, kind: c.kind }; P.push(p); Stage.add(p); take(p, e, true); }
function drop() {
  if (drag?.turn) return endTurn(); const d = drag; if (d) { carry(0); if (d.a != null && !d.keep) { const a = d.p.a; d.p.a = d.a; if (!fits(d.p, d.base.L)) d.p.a = a; } } drag = null; showTag(''); if (!d) return; const it = itemOf(d.p); it.bad = 0;
  if (!d.good) { if (d.fresh) { P.splice(P.indexOf(d.p), 1); Stage.remove(it); hist.pop(); } else Object.assign(d.p, d.from); Sound.thud(.3, 0, 110); } else { Sound.thud(.22, 0, 190); Sound.note(d.p.kind, d.p.midi, { vol: .45, pan: d.p.x / 5 }); it.e = .6; if (d.fresh) spot = false; armed = null; }
  store(); refresh(); if (d.good) select(d.p);
}
function select(p) { sel = p; $('#giz').classList.toggle('on', !!p); $('#b-del').classList.toggle('hidden', !p); }
function removeSel() { if (!sel) return; snapshot(); const p = sel; select(null); Stage.remove(itemOf(p)); P.splice(P.indexOf(p), 1); store(); refresh(); Sound.thud(.2, 0, 130); }
/** Turns a piece on the spot: its middle stays exactly where the player put it. */
function turnTo(p, a) { p.a = a; const ok = fits(p, P.filter(q => q !== p)); itemOf(p).bad = !ok; return ok; }
const upright = a => a - Math.PI * Math.round(a / Math.PI);
function nudge(da, dx = 0, dy = 0) { if (!sel) return; snapshot(); const p = sel, o = { ...p }; if (da) turnTo(p, upright(p.a + da)); else { p.x += dx; p.y += dy; } if (!fits(p, P.filter(q => q !== p))) { Object.assign(p, o); hist.pop(); } itemOf(p).bad = 0; store(); refresh(); }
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
  const it = Stage.pick(e.clientX, e.clientY, e.pointerType === 'mouse' ? .1 : .24); hold = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, p: it?.p }; if (it) { Sound.note(it.p.kind, it.p.midi, { vol: .4 }); it.e = .5; select(it.p); }
});
V.addEventListener('pointermove', e => {
  if (mode !== 'build') return; if (!hold) { if (armed && e.pointerType === 'mouse') { if (!drag) { fresh(armed, e); if (drag) drag.float = true; } else follow(e.clientX, e.clientY); } return; } if (hold.id !== e.pointerId) return;
  if (hold.place) { if (drag) follow(e.clientX, e.clientY - drag.lift); return; } if (!hold.go && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) < (e.pointerType === 'mouse' ? 3 : 6)) return; hold.go = true;
  if (hold.p) { if (!drag) take(hold.p, e); else follow(e.clientX, e.clientY - drag.lift); } else { const a = Stage.toWall(hold.x, hold.y), b = Stage.toWall(e.clientX, e.clientY); hold.x = e.clientX; hold.y = e.clientY; pan += a.y - b.y; panX += a.x - b.x; frameBuild(40); }
});
const lift = e => { if (!hold || hold.id !== e.pointerId) return; const h = hold; hold = null; if (h.place || drag) { drop(); armed = null; chipCounts(); } else if (!h.p && !h.go) select(null); tips(); }; V.addEventListener('pointerup', lift); V.addEventListener('pointercancel', lift);
V.addEventListener('wheel', e => { if (mode !== 'build') return; e.preventDefault(); if (sel && e.altKey) return nudge(Math.sign(e.deltaY) * -.03); pan -= Math.max(-1.2, Math.min(1.2, e.deltaY * (e.deltaMode ? .1 : .006))); frameBuild(); }, { passive: false });
for (const [n, s] of [['#knob', 1], ['#knob2', -1]]) {
  const k = $(n); k.addEventListener('pointerdown', e => { if (!sel) return; e.preventDefault(); e.stopPropagation(); k.setPointerCapture(e.pointerId); snapshot(); const p = sel; drag = { p, turn: true, good: p.a, a: p.a, was: handAngle(p, e, s) }; });
  k.addEventListener('pointermove', e => { if (!drag?.turn) return; const n = handAngle(drag.p, e, s), d = n - drag.was; drag.was = n; drag.a += d - 2 * Math.PI * Math.round(d / 2 / Math.PI); drag.to = drag.a; });
  k.addEventListener('pointerup', endTurn); k.addEventListener('pointercancel', endTurn); k.addEventListener('lostpointercapture', endTurn);
}
/** Ends a turn of the handle, also when the pointer was lost on the way, so that nothing stays held. */
function endTurn() { if (!drag?.turn) return; const d = drag; if (!P.includes(d.p)) { drag = null; refresh(); return; } turning(); drag = null; turnTo(d.p, upright(d.good)); itemOf(d.p).bad = 0; Sound.thud(.12, 0, 210); save.knows.turn = 1; store(); refresh(); }
function handAngle(p, e, s) { const c = Stage.toScreen(p.x, p.y); return -Math.atan2((e.clientY - c.y) * s, (e.clientX - c.x) * s); }
function turning() { if (drag.to == null) return; if (turnTo(drag.p, drag.to)) drag.good = drag.p.a; drag.to = null; refresh(); }
addEventListener('keydown', e => {
  if (!$('#board').classList.contains('hidden')) { if (e.code === 'Escape') closeBoard(); return; } if (!$('#shelf').classList.contains('hidden')) { if (e.code === 'Escape') closeShelf(); return; }
  if (e.repeat && !/Arrow|Key[QE]/.test(e.code) || Kit.modalOpen) return; const c = e.code; if (mode === 'run') { if (c === 'Space' || c === 'Escape') { e.preventDefault(); halt(); } return; } if (mode === 'end') { if (c === 'Escape' || c === 'Space') { e.preventDefault(); again(); } return; } if (mode !== 'build') return;
  const d = e.shiftKey ? .1 : .02, f = { Space: () => go(), Enter: () => { if (chipCounts()) go(true); }, KeyL: toggleListen, KeyZ: undo, Delete: removeSel, Backspace: removeSel, KeyQ: () => nudge(e.shiftKey ? .1 : .025), KeyE: () => nudge(e.shiftKey ? -.1 : -.025), ArrowLeft: () => nudge(0, -d), ArrowRight: () => nudge(0, d), ArrowUp: () => nudge(0, 0, d), ArrowDown: () => nudge(0, 0, -d), Escape: () => { if (drag?.float) { drag.good = false; drop(); } armed = null; select(null); chipCounts(); } }[c]; if (f) { e.preventDefault(); f(); }
});
function undo() { if (!hist.length || drag) return; const h = hist.pop(); const k = hist.length; put(h); if (!song.free) { const r = rec(song); r.hints = Math.max(r.hints || 0, h.hints || 0); if (h.sent) r.sent = h.sent; } $('#b-undo').disabled = !k; }
function hint() { // shows a ring where the next note belongs, once
  if (drag || !path) return; if (chipCounts() || path.next < 0) return tip(path.next < 0 ? blind() ? 'There is no next note to show.' : 'Every note so far is right.' : blind() ? 'All instruments are up. Drop the marble and listen.' : 'All instruments are up. Drop the marble and look for yellow instruments.');
  if (!spot) { spot = true; mine().hints = (rec(song).hints || 0) + 1; store(); } learn(path.next); select(null); refresh(); { const y = where(path.r.legs, path.goalT); if (y.y < pan - 1.7 || y.y > pan + 1.3) pan = y.y + .3; if (Math.abs(y.x - panX) > 2.6) panX = y.x; frameBuild(6); } tip(`The ring shows where the ${noteName(T[path.next].midi)} belongs. It costs 25 points.`);
}

// ---------- listening and running ----------
/** Plays a list of notes {t, midi, kind}; head(t) moves a line, over() runs at the end. */
function playList(L, head, over) { stopListen(); Sound.hush(); L.forEach(n => Sound.note(n.kind, n.midi, { when: .13 + n.t, vol: .85 })); listen = { t0: performance.now() + 130, end: (L.length ? L[L.length - 1].t : 0) + .9, head, over }; }
function toggleListen() { if (listen) return stopListen(); if (!T.length) return; playList(T, Staff.head, () => { $('#b-listen').innerHTML = icon('listen') + 'Listen'; }); $('#b-listen').innerHTML = icon('stop') + 'Stop'; save.knows.listen = 1; tips(); }
function stopListen() { if (!listen) return; const l = listen; listen = null; Sound.hush(); l.head(null); l.over(); }
/** Lets the marble go: as a test, as often as one likes, or for points. */
function go(final = false) {
  if (mode === 'build' && drag?.turn) endTurn(); if (mode !== 'build' || drag && !drag.float) return; if (drag) { drag.good = false; drop(); } armed = null; stopListen(); select(null); clearMarks(); const low = Math.min(-1, ...P.map(p => p.y)), r = run(P, { until: 40, floor: low - 5 }), H = heard(r.hits), J = song.free ? null : judge(song, r.hits, P), t0 = H[0]?.t ?? 0; let end = H.length ? H[H.length - 1].t + (final ? 1.1 : .9) : Math.min(r.end, 1.3); if (J && H.length) end = Math.min(end, t0 + T[T.length - 1].t + 1.2); end = Math.min(end, r.end + .2);
  const hits = r.hits.filter(h => h.t <= end && (h.v >= .9 || h.i < 0 && h.v > .5)); for (const h of hits) { const when = .3 + h.t; if (h.i >= 0) Sound.note(P[h.i].kind, P[h.i].midi, { when, vol: .5 + .5 * Math.min(1, h.v / 7), pan: h.x / 5 }); else if (h.i === -2) Sound.thud(.3, when); }
  play = { r, hits, J, t0, end, final, k: 0, at: performance.now() + 300 + Sound.late * 1000 }; Stage.noPath(); setMode('run'); const b = $('#b-drop'); b.classList.add('stop'); b.innerHTML = icon('stop') + '<span>Stop</span>';
}
const dropFace = () => { const b = $('#b-drop'); b.classList.remove('stop'); b.innerHTML = `<img src="${Stage.ball}" alt=""><span>Drop</span>`; };
function halt() { Sound.hush(); play = null; Stage.dim(); Staff.head(null); dropFace(); setMode('build'); refresh(); }
/** Why a hit does not belong to the song, in words that say what to do about it. */
function why(h, q) {
  if (q.hits.some(x => x.i === h.i && x.v >= .9 && x.t < h.t)) return 'bounced twice'; const L = q.J.list, p = P[h.i], t = i => q.J.t0 + T[i].t; let near = -1; L.forEach((n, i) => { if (!n.ok && T[i].midi === p.midi && T[i].kind === p.kind && (near < 0 || Math.abs(t(i) - h.t) < Math.abs(t(near) - h.t))) near = i; });
  if (near >= 0) return delay(h.t - t(near)); const a = L.findLastIndex(n => n.ok && n.t < h.t), b = L.findIndex(n => n.ok && n.t > h.t); return L.slice(a + 1, b < 0 ? L.length : b).some(n => !n.ok) ? 'wrong note' : 'extra hit';
}
const delay = d => `${Math.max(.04, Math.abs(d)).toFixed(2)} s ${d < 0 ? 'early' : 'late'}`;
/** While the song plays, every instrument shows by itself how well it sounded: a tick; yellow when a little off; red with the reason. */
function mark(h, q) {
  if (blind()) return ''; // on hard only the ear tells
  const p = P[h.i], j = q.J.list.find(x => x.ok && Math.abs(x.t - h.t) < 1e-6), old = marks.get(p); let c = 'good', s = ''; if (!j) { c = 'bad'; s = why(h, q); } else if (!j.pitch || !j.kind) { c = 'bad'; s = 'wrong note'; } else if (Math.abs(j.off) > CLEAN) { c = 'off'; s = delay(j.off); }
  if (old) old.e.remove(); const e = Kit.el('span', 'mark ' + c, s || icon('check')); $('#marks').appendChild(e); marks.set(p, { e, t: h.t, s }); return c;
}
function unmark(p) { marks.get(p)?.e.remove(); marks.delete(p); } function clearMarks() { for (const p of [...marks.keys()]) unmark(p); }
/** A mark goes away as soon as the marble no longer comes to that instrument at that moment. */
function stillTrue() { if (!marks.size) return; const h = run(P, { until: 30, floor: Math.min(0, ...P.map(p => p.y)) - 4 }).hits; for (const [p, m] of [...marks]) if (!h.some(x => P[x.i] === p && Math.abs(x.t - m.t) < .002)) unmark(p); }
function placeMarks() { for (const [p, m] of marks) { const q = Stage.toScreen(p.x, p.y + .2 + Math.abs(Math.sin(p.a)) * .22); m.e.style.transform = `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px) translate(-50%, -100%)`; } }
const LIGHT = { off: '#ffc21a', bad: '#ff3b52' };
function strike(h, list, c) { if (h.i < 0) return; const it = itemOf(list[h.i]); if (it) { Stage.strike(it, h.x, h.y, h.v, LIGHT[c]); it.base = 1; } }
/** What was heard up to now, each note with how well it matched. */
const played = (q, n) => heard(q.hits.slice(0, n)).map(h => { const j = q.J.list.find(x => x.ok && Math.abs(x.t - h.t) < 1e-6); return { ...(j || { ok: 0 }), t: h.t - q.t0, midi: P[h.i].midi, kind: P[h.i].kind }; });
function runFrame(dt) {
  const q = play, t = (performance.now() - q.at) / 1000; while (q.k < q.hits.length && q.hits[q.k].t <= t) { const h = q.hits[q.k++]; strike(h, P, q.J && h.i >= 0 && h.v >= .9 ? mark(h, q) : ''); } const m = where(q.r.legs, Math.max(0, Math.min(t, q.end + .4))); Stage.marble(m, t > 0 ? dt : 0); chase(m, t);
  if (q.J) { Staff.head(q.k ? t - q.t0 : null); } if (t > q.end) q.final ? results() : tested();
}
/** The part of the wall that has to be seen now: the marble, the instrument it comes to next and the one it has just left, all of them whole. */
function scope(m, t) {
  const q = play, b = [m.x - .3, m.x + .3, m.y - .3, m.y + .3], add = h => { const p = P[h.i], l = sizeOf(p.midi) / 2, w = Math.abs(Math.cos(p.a)) * l + .22, v = Math.abs(Math.sin(p.a)) * l + .3; b[0] = Math.min(b[0], p.x - w); b[1] = Math.max(b[1], p.x + w); b[2] = Math.min(b[2], p.y - v); b[3] = Math.max(b[3], p.y + v); };
  const next = q.hits.slice(q.k).find(h => h.i >= 0), was = q.hits[q.k - 1]; if (was?.i >= 0 && t - was.t < .3) add(was); if (next && next.t - t < 1.1) add(next); return b;
}
/** Moves the middle c of a view that reaches r to each side no more than needed to have a..b inside. */
const cover = (c, r, a, b) => b - a > 2 * r ? (a + b) / 2 : Math.max(b - r, Math.min(a + r, c));
/** A test is watched from the place where one builds; the view goes along when the marble or its next instrument would not be seen whole. The last run is filmed. */
function chase(m, t) {
  const s = scope(m, t);
  if (!play.final) { const hh = innerHeight < 480 ? 1.6 : 2.2, hw = Math.min(WIDE + .28, Stage.room().w / 2 / 54), keep = (v, c, a, b) => v > c + a ? v - a : v < c - b ? v + b : c; return Stage.look(cover(panX, hw, s[0], s[1]), cover(keep(m.y, pan, hh * .7, hh * .5), hh, s[2], s[3]), hw, hh, .1, .13, 7); }
  const tall = innerHeight > innerWidth, w = tall ? 2.75 : 2.9, h = tall ? 2.6 : 2.05; Stage.look(cover(m.x * (tall ? .62 : .5), w, s[0], s[1]), cover(Math.min(-.9, m.y - .35 + Math.max(-1.1, m.vy * .1)), h, s[2], s[3]), w, h, .2, .27, t < .2 ? 3 : 6.5); }
/** After a test the marks stay under the notes, and building goes on. */
function tested() { play = null; Staff.head(null); dropFace(); Stage.dim(); if (P.length) save.knows.drop = (save.knows.drop || 0) + 1; for (const s in REDS) if ([...marks.values()].some(m => m.s === s)) save.knows[s] = (save.knows[s] || 0) + 1; setMode('build'); refresh(); }
function results() {
  const q = play; play = null; Staff.head(null); dropFace(); setMode('end'); const J = q.J, r = mine(), cost = (r.hints || 0) * 25, pts = Math.max(0, J.points - cost), st = stars(pts), all = list(), i = song.day ? -1 : all.indexOf(song), was = r.best || 0, wasOpen = open(Math.min(all.length - 1, i + 1)), had = { stars: total(), run: save.run, fresh: !dayOpen() }; r.best = Math.max(was, pts); r.stars = Math.max(r.stars || 0, st); save.knows.all = 1; r.sent ||= Date.now(); boardLine(P.length && level() === 'easy' && !song.day ? Board.add(song.id, pts, r.sent, r.wall, r.hints) : {}, pts); Kit.save(); last = played(q, q.hits.length); gain(had);
  say($('#e-song'), `${song.name}, ${(song.day ? 'song of the day, ' : '') + LEVELS[levelOf(song)][0].toLowerCase()}`); say($('#s-best'), bestLine(r.best)); $('#e-stars').innerHTML = [0, 1, 2].map(k => icon('star').replace('class="ic', `style="animation-delay:${.5 + k * .22}s" class="ic${k < st ? ' on' : ''}`)).join('');
  say($('#e-say'), cost && J.points >= 940 && st < 3 ? 'Every note is right. Now empty the wall and try it without hints.' : st === 3 ? (pts === 1000 ? 'Exactly the song.' : 'That is the song.') : st === 2 ? 'Very close. Everybody would know this one.' : st === 1 ? 'You can hear the song in it.' : J.hit ? 'Not the song yet. Fix the first wrong note, then the next.' : 'The marble did not reach a single instrument.');
  $('#e-rows').innerHTML = [['Right notes', `${J.right} of ${T.length}`], blind() ? null : ['Off the beat', J.hit ? `${J.off.toFixed(2)} s on average` : '–'], J.extra ? ['Hits that don’t fit the song', J.extra] : null, cost ? ['Hints', `−${cost}`] : null, pts > was && was ? ['New best', `+${pts - was}`] : null].filter(Boolean).map(([a, b]) => `<li><span>${a}</span><b>${b}</b></li>`).join('');
  const nx = $('#e-next'), can = st > 0 && (song.day || i + 1 < all.length && open(i + 1)); nx.classList.toggle('hidden', !can); say(nx, song.day ? 'To the songs' : !wasOpen && can ? 'Next song, new' : 'Next song'); $('#e-again').classList.toggle('light', can); $('#end').classList.remove('hidden'); $('#end .card').scrollTop = 0; const bar = compare($('#e-cmp'), T, last, blind() ? new Set(J.list.map((n, i) => n.ok && n.pitch && n.kind ? i : -1)) : null);
  const hear = (b, L, w) => { const e = $(b), face = on => { e.innerHTML = icon(on ? 'stop' : 'play') + w; }; face(false); e.onclick = () => { const on = listen?.b === b; stopListen(); if (on) return; playList(L, bar, () => face(false)); listen.b = b; face(true); }; }; hear('#e-song-play', T, 'The song'); hear('#e-mine-play', last, 'Yours');
  const t0 = performance.now(), up = () => { const k = Math.min(1, (performance.now() - t0) / 900); say($('#e-pts'), String(Math.round(pts * (1 - (1 - k) ** 3)))); if (k < 1 && mode === 'end') requestAnimationFrame(up); }; up(); if (st === 3) { Platform.happytime(); [0, 4, 7, 12].forEach((n, k) => Sound.note('glass', 72 + n, { when: .5 + k * .11, vol: .35 })); }
}
function again() { stopListen(); $('#end').classList.add('hidden'); Stage.dim(); setMode('build'); refresh(); }

// ---------- reasons to come back: the song of the day, days in a row, marbles ----------
const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], dayName = n => n === dayOf() ? 'Today' : DOW[dateOf(n).getUTCDay()], tune = n => ({ ...tuneOf(n), id: 'day' + n }), done = n => save.days['day' + n]?.stars > 0;
/** The song of the day comes in once the player has made one song. */
const dayOpen = () => SONGS.some((s, i) => won(i)), days = n => `${n} ${n === 1 ? 'day' : 'days'}`, starsOf = n => `${n} ${n === 1 ? 'star' : 'stars'}`;
const total = () => Object.keys(LEVELS).reduce((a, l) => a + tally(l), 0) + Object.values(save.days).reduce((a, d) => a + (d.stars || 0), 0), tally = l => list(l).reduce((a, s) => a + (book(l)[s.id]?.stars || 0), 0);
/** Old days keep their stars, not their walls. */
function tidy() { const d = dayOf(); save.since ||= d; for (const k in save.days) if (+k.slice(3) < d - 6) { const q = save.days[k]; if (q.stars) save.days[k] = { best: q.best, stars: q.stars }; else delete save.days[k]; } }
let dayShown = 0;
/** The card above the songs: today's song and a row of seven days. A missed day can be made up for as long as it is in the row. */
function dayCard(l) {
  const d = dayShown = dayOf(); $('#menu').classList.toggle('daily', dayOpen()); if (!dayOpen()) return; const s = tune(d), r = save.days[s.id] || {}, run = streak(done, d), first = Math.max(save.since, d - 6), h = l.appendChild(Kit.el('section', '')); h.id = 'm-day'; h.setAttribute('aria-label', 'Song of the day'); const pic = 'p' + s.kind + s.notes[0][0]; menuPics[pic] ||= Stage.pictures([[s.kind, s.notes[0][0]]])[0];
  const b = h.appendChild(Kit.el('button', 'song', `<img src="${menuPics[pic]}" alt=""><div><small>Song of the day <i class="${s.level}">${LEVELS[s.level][0]}</i></small><b>${s.name}</b><span>${s.by}, ${s.notes.length} notes</span></div><div class="pt">${r.best ? r.best + starRow(r.stars) : '<em>New</em>'}</div>`)); b.onclick = () => begin(s);
  const w = h.appendChild(Kit.el('div', 'week')); for (let n = first; n < first + 7; n++) { const k = done(n) ? 'done' : n === d ? 'now' : n < d ? 'open' : 'later', e = w.appendChild(Kit.el('button', k, `<i>${k === 'done' ? icon('check') : k === 'later' ? '' : icon('play')}</i>${DOW[dateOf(n).getUTCDay()].slice(0, 2)}`)); e.disabled = k === 'later'; e.setAttribute('aria-label', `${dayName(n)}: ${k === 'done' ? 'done' : k === 'later' ? 'not here yet' : 'play this song'}`); e.title = k === 'later' ? '' : `${tuneOf(n).name}, ${LEVELS[tuneOf(n).level][0].toLowerCase()}`; e.onclick = () => begin(tune(n)); }
  h.appendChild(Kit.el('p', '')).innerHTML = icon('flame') + `<span>${run ? `<b>${run > 1 ? days(run) + ' in a row' : '1 day done'}.</b> ` : ''}${done(d) ? `Next song in ${untilTomorrow()}.` : run ? 'Play today to go on.' : 'A new song every day.'}</span>`;
}
const untilTomorrow = () => { const t = new Date(), m = Math.max(1, Math.ceil((new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1) - t) / 6e4)); return m > 90 ? `${Math.round(m / 60)} hours` : `${m} ${m === 1 ? 'minute' : 'minutes'}`; };
const starRow = n => `<div class="st">${[0, 1, 2].map(k => icon('star').replace('class="ic', `class="ic${k < n ? ' on' : ''}`)).join('')}</div>`, begin = s => { Sound.note(s.kind, s.notes[0]?.[0] || 72, { vol: .4 }); start(s); };
/** On the result card: what this run brought. */
function gain(had) {
  const now = total(), run = save.run = Math.max(save.run, streak(done)), more = now - had.stars, got = MARBLES.filter(m => isOpen(m, now, run) && !isOpen(m, had.stars, had.run)), nx = nextOf(now), b = $('#e-gain'), S = []; if (got.length) S.push(`New marble: ${got.map(m => m.name).join(', ')}`); if (more > 0) { if (song.day && done(dayOf()) && streak(done) > 1) S.push(`${days(streak(done))} in a row`); if (!got.length && nx) S.push(`${starsOf(nx.need - now)} to the next marble`); } if (had.fresh && dayOpen()) S.push('Song of the day is open');
  b.classList.toggle('hidden', !S.length); b.classList.toggle('new', !!got.length); if (!S.length) return; b.innerHTML = `<img src="${pics()[(got[0] || nx || MARBLES[0]).id]}" alt=""><span></span>`; b.lastChild.textContent = S.join('. '); if (got.length) Platform.happytime();
}
let marblePics = null; const pics = () => marblePics ||= Object.fromEntries(Stage.marbles(MARBLES.map(m => m.c)).map((p, i) => [MARBLES[i].id, p]));
const marbleNow = () => MARBLES.find(m => m.id === save.marble && isOpen(m, total(), save.run)) || MARBLES[0];
function wear() { const m = marbleNow(); Stage.skin(m.c); Stage.ball = pics()[m.id]; if (mode !== 'run') dropFace(); $('#m-shelf').innerHTML = `<img src="${Stage.ball}" alt=""><span>Marbles</span>`; }
let backTo = null;
function openShelf() { stopListen(); const n = total(), nx = nextOf(n), g = $('#h-list'); backTo = document.activeElement; g.innerHTML = ''; say($('#h-say'), `You have ${starsOf(n)}. ` + (nx ? `${nx.need - n} more until ${nx.name}.` : 'All star marbles are yours.'));
  for (const m of MARBLES) { const ok = isOpen(m, n, save.run), on = marbleNow() === m, e = g.appendChild(Kit.el('button', 'ball' + (ok ? '' : ' shut'), `<img src="${pics()[m.id]}" alt=""><b>${m.name}</b><span>${on ? 'In use' : ok ? (save.seen.includes(m.id) || !m.need && !m.days ? 'Use' : 'New') : m.days ? `${m.days} days in a row` : `${icon('star')}${m.need} stars`}</span>`)); e.disabled = !ok; e.setAttribute('aria-pressed', on); e.onclick = () => { save.marble = m.id; Kit.save(); wear(); Sound.note('glass', 79, { vol: .4 }); const y = $('#h-list').scrollTop; openShelf(); $('#h-list').scrollTop = y; $('#h-list [aria-pressed=true]').focus({ preventScroll: true }); }; }
  if ($('#shelf').classList.contains('hidden')) { $('#shelf').classList.remove('hidden'); $('#h-close').focus({ preventScroll: true }); g.scrollTop = 0; const e = [...g.children].findLast(b => b.lastChild.textContent === 'New'); e?.scrollIntoView({ block: 'nearest' }); } }
function closeShelf() { save.seen = MARBLES.filter(m => isOpen(m, total(), save.run)).map(m => m.id); Kit.save(); $('#shelf').classList.add('hidden'); }

// ---------- leaderboard ----------
let kind = 'day', unwatch = null, ask = false; const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'), many = n => n.toLocaleString('en');
/** On the result card: what this run did for the board. */
async function boardLine(won, pts) {
  const b = $('#e-board'), put = s => { b.innerHTML = icon('trophy') + '<span></span>'; b.lastChild.textContent = s; }; b.classList.toggle('hidden', !Board.here || !pts); if (!Board.here || !pts) return;
  if (!won.day) put('This wall is from an earlier day. Clear it and build the song again to count today.'); else put(!Board.name ? 'Put your points on the leaderboard' : 'Leaderboard'); if (!Board.name || Board.state !== 'on' || !Board.may) return;
  try { await Board.send(); Kit.save(); const [d, w] = await Promise.all([won.day && Board.place('day'), won.week && Board.place('week')]); if (d) put(`${nth(d.rank)} today` + (w ? `, ${nth(w.rank)} this week` : '')); } catch (e) { put('Points kept. The leaderboard can’t be reached now'); }
}
function openBoard() { $('#board').classList.remove('hidden'); ask = false; pickBoard(kind); $('#l-close').focus({ preventScroll: true }); }
function closeBoard() { unwatch?.(); unwatch = null; $('#board').classList.add('hidden'); if (mode === 'end' && last) boardLine({ day: rec(song).sent && leftOf('day', rec(song).sent) + rec(song).sent > Date.now(), week: true }, rec(song).best); }
function pickBoard(k) {
  kind = k; unwatch?.(); unwatch = null; $$('#l-tabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.k === k))); const t = leftOf(k), h = Math.floor(t / 36e5), min = Math.max(1, Math.floor(t / 6e4) % 60);
  say($('#l-when'), 'Your best run of every song, added up. ' + (k === 'all' ? '' : `Starts again in ${h > 47 ? Math.floor(h / 24) + ' days' : h ? `${h} h ${min} min` : min + ' min'}.`)); ownFace();
  const note = s => { const l = $('#l-rows'); l.innerHTML = ''; l.appendChild(Kit.el('li', 'note')).textContent = s; }; if (Board.state === 'wait') return note('Connecting'); if (Board.state === 'off') return note('The leaderboard can’t be reached. If you are signed out, sign in and load the page again.');
  note('Loading'); unwatch = Board.watch(k, (L, own) => rows(L, own, note), () => note('The leaderboard can’t be reached now. Try again in a moment.'));
}
function rows(L, own, note) { if (!L.length) return note(kind === 'day' ? 'Nobody has points today yet. Submit a song and be the first.' : kind === 'week' ? 'Nobody has points this week yet. Submit a song and be the first.' : 'Nobody is on the board yet. Submit a song and be the first.');
  const l = $('#l-rows'), keep = l.scrollTop; l.innerHTML = ''; for (const r of own ? [...L, own] : L) { const e = Kit.el('li', (r.me ? 'me' : '') + (r === own ? ' own' : '') + (r.rank < 4 ? ' top' : ''), '<i></i><b></b><span></span><em></em>'), c = e.children; c[0].textContent = r.more ? '1000+' : r.rank; c[1].textContent = r.name + (r.me ? ' (you)' : ''); c[2].textContent = r.songs + (r.songs === 1 ? ' song' : ' songs'); c[3].textContent = many(r.points); l.appendChild(e); } l.scrollTop = keep; }
/** Below the list: the name one plays under, or the field to choose one. */
function ownFace() {
  const on = Board.state === 'on', form = on && Board.may && (ask || !Board.name); $('#l-form').classList.toggle('hidden', !form); $('#l-own').classList.toggle('hidden', !on || form); if (!on) return; $('#l-leave').classList.toggle('hidden', !Board.name); say($('#l-label'), Board.name ? 'Your name on the board' : 'Choose a name to take part. All players can see it, so don’t use your real name.'); say($('#l-go'), Board.name ? 'Save' : 'Join');
  if (form && document.activeElement !== $('#l-name')) $('#l-name').value = Board.name || Platform.username; const p = Board.points(kind); say($('#l-who'), !Board.may ? 'You can see the board here, but not take part.' : Board.name + (p ? '' : ', no points here yet')); $('#l-edit').classList.toggle('hidden', !Board.may);
}
async function ownDo(f) { const b = $$('#l-form button'), er = $('#l-err'); say(er, ''); b.forEach(x => { x.disabled = true; }); try { await f(); ask = false; Kit.save(); pickBoard(kind); } catch (e) { say(er, e.code === 'name' ? 'Please choose another name.' : e.code === 'quota_exceeded' ? 'The board is full.' : 'That did not work. Try again in a moment.'); } b.forEach(x => { x.disabled = false; }); }
function boardInit() {
  $('#m-board').classList.toggle('hidden', !Board.here); $('#m-board').innerHTML = icon('trophy') + '<span>Leaderboard</span>'; $('#l-close').innerHTML = icon('close'); $('#l-edit').innerHTML = icon('pencil') + 'Change'; $('#m-board').onclick = $('#e-board').onclick = openBoard; $('#l-close').onclick = closeBoard; $('#board').addEventListener('pointerdown', e => { if (e.target === e.currentTarget) closeBoard(); });
  $$('#l-tabs button').forEach(b => { b.onclick = () => pickBoard(b.dataset.k); }); $('#l-edit').onclick = () => { ask = true; ownFace(); $('#l-name').focus(); }; $('#l-leave').onclick = () => ownDo(() => Board.leave());
  $('#l-form').addEventListener('submit', e => { e.preventDefault(); const n = $('#l-name').value.trim(); if ([...n].length < 2) return say($('#l-err'), 'At least 2 letters, please.'); ownDo(() => Board.join(n)); });
  Board.init(save.board, Object.fromEntries(SONGS.map(s => [s.id, rec(s).best || 0])), () => { Kit.save(); if (unwatch || !$('#board').classList.contains('hidden')) pickBoard(kind); });
}

// ---------- words that help the first time ----------
let tipT = 0; function tip(s, ms = 4500) { const t = $('#tip'); say(t, s); t.classList.toggle('hidden', !s); clearTimeout(tipT); if (s) tipT = setTimeout(tips, ms); }
const REDS = { 'bounced twice': 'Bounced twice: the marble came back to the same instrument. Turn it a little, so that the marble flies away.', 'extra hit': 'Extra hit: the song has no note at that moment. Move that instrument out of the marble’s way.' };
function tips() {
  clearTimeout(tipT); const t = $('#tip'), n = P.length, k = save.knows; let s = ''; if (mode === 'build' && !song.free && !k.all) s = !k.listen && !n ? 'Press Listen to hear the song.' : !n ? 'Drag the first note onto the dotted line. ' + (blind() ? 'Tap one to hear it.' : 'The colours are the same as on the paper.') : n === 1 && !k.turn ? 'Pull a round handle to turn it. The line shows where the marble will fly.' : !k.drop ? 'Press Drop to hear what you have so far, as often as you like.' : n < 4 && k.drop < 3 ? 'The big dots on the line are the beats, like the thin lines on the paper. Count them.' : n < T.length && k.drop < 6 && [...marks.values()].some(m => m.e.classList.contains('off')) ? 'Yellow means a little off. Early: move it further along the line. Late: move it back.' : '';
  if (mode === 'build' && !s) for (const w in REDS) if (k[w] <= 4 && [...marks.values()].some(m => m.s === w)) s = REDS[w];
  if (armed) s = 'Now tap the wall where it should hang.'; say(t, s); t.classList.toggle('hidden', !s);
}

// ---------- menu ----------
function menu() {
  stopListen(); Sound.hush(); play = null; drag = null; armed = null; select(null); Stage.noPath(); clearMarks(); $('#end').classList.add('hidden'); setMode('menu'); const n = songList(); layout(); show(SONGS[n]);
}
function songList() {
  const l = $('#m-list'); l.innerHTML = ''; dayCard(l); const L = list(), h = l.appendChild(Kit.el('div', '', `<div role="group" aria-label="Difficulty">${Object.entries(LEVELS).map(([k, v]) => `<button data-l="${k}" aria-pressed="${k === level()}">${v[0]}</button>`).join('')}</div><p>${LEVELS[level()][1]} <b>${tally(level())} of ${L.length * 3} stars</b></p>`)); h.id = 'm-level'; h.querySelectorAll('button').forEach(b => { b.onclick = () => { if (b.dataset.l === level()) return; const y = l.scrollTop; save.level = b.dataset.l; Kit.save(); songList(); l.scrollTop = y; $(`#m-level [data-l=${save.level}]`).focus({ preventScroll: true }); }; });
  const row = (s, i, on) => { const r = rec(s), b = Kit.el('button', 'song', `<img src="${menuPics[s.id]}" alt=""><div><b>${s.name}</b><span>${s.by}${s.free ? '' : ', ' + s.notes.length + ' notes'}</span></div><div class="pt">${s.free ? '' : !on ? icon('lock') : r.best ? r.best + starRow(r.stars) : ''}</div>`); b.disabled = !on; b.onclick = () => begin(s); l.appendChild(b); return b; };
  L.forEach((s, i) => row(s, i, open(i))); row(FREE, 0, true); let n = L.findIndex((s, i) => open(i) && !rec(s).stars); if (n < 0) n = L[save.last] ? save.last : 0; $('#m-play').innerHTML = `Play ${L[n].name}`; $('#m-play').onclick = () => start(L[n]); return n;
}
async function show(s) { // the marble plays the songs behind the menu
  await Stage.wall(s.wall); if (mode !== 'menu') return; Stage.clear(); const L = DEMO[s.id].map(([x, y, a, midi, kind]) => ({ x, y, a, midi, kind })); L.forEach(p => Stage.add(p)); const r = run(L, { until: 40, floor: Math.min(...L.map(p => p.y)) - 6 }); demo = { L, r, hits: heard(r.hits), k: 0, at: performance.now() + 700, i: SONGS.indexOf(s) }; chaseMenu(where(r.legs, 0)); Stage.snap(); if (awake()) Sound.warm(L.map(p => [p.kind, p.midi]));
}
/** Browsers allow sound only after the first click or key. */
let ear = null, heardOnce = false; const wake = () => { ear = Synth.context; }, awake = () => save.sound && ear?.state === 'running';
function soundFace() { const on = awake(), b = $('#m-sound'); if (b.on === on) return; b.on = on; b.innerHTML = icon(on ? 'sound' : 'mute') + (on ? '' : 'Turn sound on'); b.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on'); }
for (const n of ['pointerup', 'keydown']) addEventListener(n, e => { if (mode !== 'menu' || heardOnce || !save.sound) return; heardOnce = true; const was = awake(); wake(); if (!was && demo && !e.target.closest?.('.song, #m-play')) show(SONGS[demo.i]); }, true);
function chaseMenu(m) { const tall = innerHeight > innerWidth; Stage.look(m.x * .4, Math.min(-.4, m.y - .3 + Math.max(-1, m.vy * .1)), tall ? 2.6 : 2.5, tall ? 1.7 : 2.0, .24, .3, 5); }
function menuFrame(dt) { const q = demo; if (!q) return Stage.marble({}, 0, false); const t = (performance.now() - q.at) / 1000; while (q.k < q.hits.length && q.hits[q.k].t <= t) { const h = q.hits[q.k++], p = q.L[h.i]; strike(h, q.L); if (p && t - h.t < .12 && awake()) Sound.note(p.kind, p.midi, { vol: .4 + .35 * Math.min(1, h.v / 7), pan: h.x / 5 }); } soundFace(); const m = where(q.r.legs, Math.max(0, t)); Stage.marble(m, t > 0 ? dt : 0); chaseMenu(m); if (t > q.hits[q.hits.length - 1].t + 1.3) { demo = null; if (dayShown !== dayOf()) { tidy(); songList(); } show(SONGS[(q.i + 1) % SONGS.length]); } }

// ---------- frame, size, start ----------
function layout() { const w = innerWidth, h = innerHeight; Stage.resize(w, h, dpr()); if (mode === 'menu') { const l = $('#m-list').getBoundingClientRect(), tall = h > w; tall ? Stage.pad(20, 0, h - $('#m-title').getBoundingClientRect().top, 0) : Stage.pad(20, w - l.left, 20, 0); } else { const a = $('#top').getBoundingClientRect(), b = $('#bottom').getBoundingClientRect(), tall = h > w; Stage.pad(a.bottom + 6, tall ? 0 : 62, mode === 'build' || mode === 'run' && !play?.final ? Math.max(70, h - b.top + 6) : 30, tall ? 0 : 0); } Staff.draw(); }
function frame(dt) {
  clock += dt; if (mode === 'run' && play) runFrame(dt); else if (mode === 'menu') menuFrame(dt); else if (mode === 'build') { if (drag?.turn) turning(); else if (drag) carry(dt); Stage.marble({ x: 0, y: 0, vx: 0 }, 0); gizmo(); arrows(); } if (listen) { const t = (performance.now() - listen.t0) / 1000; listen.head(t); if (t > listen.end) stopListen(); } if (marks.size) placeMarks(); Stage.frame(dt, clock); pace(dt);
}
/** Draws a little less finely when the machine cannot keep up, so that moving things stays smooth. */
let slow = 0, fine = 1; function pace(dt) { if (document.hidden || dt > .2) return; slow += ((dt > 1 / 45 ? 1 : 0) - slow) * .03; if (slow > .6 && fine > .5) { fine = Math.max(.5, fine * .82); slow = 0; Stage.resize(innerWidth, innerHeight, dpr()); } }
const dpr = () => fine * Math.min(devicePixelRatio || 1, innerWidth < 800 || innerHeight < 500 ? 1.75 : 2);
Kit.boot({
  saveKey: 'fall-in-tune-1', save: () => save, frame,
  async init() {
    save = Kit.loadSave('fall-in-tune-1', save); Synth.setEnabled(save.sound); await Stage.init(V); await document.fonts?.load('700 16px "Bricolage Grotesque"'); layout();
    const all = [...SONGS, FREE], P0 = Stage.pictures(all.map(s => [s.kind, s.free ? 72 : s.notes[0][0]])); all.forEach((s, i) => { menuPics[s.id] = menuPics[s.id + '2'] = P0[i]; }); Staff.init($('#staff')); tidy(); $('#h-close').innerHTML = icon('close'); $('#h-close').onclick = closeShelf; $('#m-shelf').onclick = $('#e-gain').onclick = openShelf; $('#shelf').addEventListener('pointerdown', e => { if (e.target === e.currentTarget) closeShelf(); }); wear();
    const set = (id, i, f, t = '') => { const b = $(id); b.innerHTML = icon(i) + t; b.onclick = f; }; set('#b-back', 'back', menu); set('#b-listen', 'listen', toggleListen, 'Listen'); set('#b-undo', 'undo', undo); set('#b-clear', 'trash', () => { if (P.length && !drag) { snapshot(); if (!song.free) Object.assign(rec(song), { hints: 0, known: [] }); Staff.show(known()); put([]); } }); set('#b-hint', 'hint', hint); set('#b-del', 'trash', removeSel);
    const flip = on => { save.sound = on; Synth.setEnabled(on); if (!on) Sound.hush(); snd(); }, snd = () => { set('#b-sound', save.sound ? 'sound' : 'mute', () => flip(!save.sound)); $('#b-sound').classList.toggle('off', !save.sound); }; snd(); $('#m-sound').onclick = () => { if ($('#m-sound').on) return flip(false); if (!save.sound) { heardOnce = true; flip(true); wake(); if (demo) show(SONGS[demo.i]); } }; $('#b-submit').innerHTML = 'Submit'; $('#b-submit').onclick = () => go(true);
    set('#b-up', 'down', () => { pan += 2.4; frameBuild(6); }); set('#b-down', 'down', () => { pan -= 2.4; frameBuild(6); });
    $('#b-drop').onclick = () => mode === 'run' ? halt() : go(); $('#e-again').onclick = again; $('#e-next').onclick = () => { stopListen(); if (song.day) menu(); else start(list()[list().indexOf(song) + 1]); }; addEventListener('resize', () => { layout(); if (mode === 'build') refresh(); }); wake(); boardInit(); menu();
    if (/^(localhost|127)/.test(location.hostname)) window.GAME = { Board, Stage, Sound, Staff, SONGS, FREE, DEMO, start, go, menu, put, plan, carry, get drag() { return drag; }, aim, ahead, clean, where, under, fits, run, judge, heard, beat, hint, awake, walls: {}, LONG, tune, dayOf, total, demo: n => put((DEMO[song.id] || GAME.walls[song.id]).slice(0, n).map(([x, y, a, midi, kind]) => ({ x, y, a, midi, kind }))), refresh, select, get mode() { return mode; }, get P() { return P; }, get path() { return path; }, get save() { return save; }, get play() { return play; }, get song() { return song; } };
  },
});
