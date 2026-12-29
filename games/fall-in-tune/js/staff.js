/* The song as a strip of paper: five lines, a dot for every note, the marble's real hits underneath. */
import { times, CLEAN, LATE } from './sim.js'; import { colorOf } from './stage.js';
const STEP = [0, 0, 1, 2, 2, 3, 3, 4, 4, 5, 6, 6], line = m => Math.floor(m / 12) * 7 + STEP[m % 12];
let svg, song, T, W = 600, H = 84, x0, x1, y0, dy, D, marks = [], opt = {}, old = false;
const ink = m => !m.ok || !m.pitch ? '#d02d45' : Math.abs(m.off) <= CLEAN ? '#0b9a5b' : Math.abs(m.off) < LATE * .6 ? '#e09a00' : '#d02d45';
const X = t => x0 + (x1 - x0) * t / D, Y = m => y0 - (line(m) - line(64)) * dy;
export const Staff = {
  init(e) { svg = e; }, set(s, o = {}) { song = s; opt = { ...opt, ...o }; T = times(s); marks = []; old = false; Staff.draw(); },
  draw() {
    if (!song) return; const r = svg.getBoundingClientRect(); if (r.width < 10) return; W = r.width; H = r.height; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); let h = '';
    if (!song.notes.length) { svg.innerHTML = `<text x="4" y="${H / 2 + 4}" font-size="15" fill="currentColor">No song here. Hang what you like and listen.</text>`; return; }
    D = T[T.length - 1].t + .35; x0 = 10; x1 = W - 12; const L = song.notes.map(n => line(n[0])), lo = Math.min(...L, line(64)), hi = Math.max(...L, line(77)), top = 9, low = H - 17; dy = Math.min(5.2, (low - top) / (hi - lo || 1)); y0 = low - (line(64) - lo) * dy - Math.max(0, (low - top - (hi - lo) * dy) / 2);
    for (let i = 0; i < 5; i++) h += `<line class="l" x1="0" x2="${W}" y1="${y0 - i * 2 * dy}" y2="${y0 - i * 2 * dy}"/>`;
    for (let t = 0; t < D; t += song.unit) h += `<line class="b" x1="${X(t)}" x2="${X(t)}" y1="4" y2="${H - 11}"/>`;
    const rr = Math.min(6.6, dy * 1.55, (x1 - x0) / T.length * .5);
    T.forEach((n, i) => { const c = colorOf(n.midi, .6), x = X(n.t), y = Y(n.midi), e = X(i + 1 < T.length ? T[i + 1].t : n.t + .3) - rr - 3, l = line(n.midi) - line(64); for (let q = -2; q >= l; q -= 2) h += `<line class="l" x1="${x - 9}" x2="${x + 9}" y1="${y0 - q * dy}" y2="${y0 - q * dy}"/>`; for (let q = 10; q <= l; q += 2) h += `<line class="l" x1="${x - 9}" x2="${x + 9}" y1="${y0 - q * dy}" y2="${y0 - q * dy}"/>`; if (e > x + rr) h += `<line class="d" stroke="${c}" x1="${x}" x2="${e}" y1="${y}" y2="${y}"/>`; h += n.kind !== song.kind ? `<rect class="n" data-i="${i}" x="${x - rr}" y="${y - rr}" width="${rr * 2}" height="${rr * 2}" rx="1.5" fill="${c}"/>` : `<circle class="n" data-i="${i}" cx="${x}" cy="${y}" r="${rr}" fill="${c}"/>`; });
    const cue = opt.cue; if (cue != null && T[cue]) h += `<circle class="cue" cx="${X(T[cue].t)}" cy="${Y(T[cue].midi)}" r="${rr + 4}"/>`;
    h += `<g id="mk" class="${old ? 'old' : ''}"></g><line id="hd" class="hd" y1="2" y2="${H - 2}" style="display:none"/>`; svg.innerHTML = h; paint();
  },
  cue(i) { if (opt.cue !== i) { opt.cue = i; Staff.draw(); } }, stale() { old = marks.length > 0; svg.querySelector('#mk')?.classList.toggle('old', old); },
  head(t) { const h = svg.querySelector('#hd'); if (!h) return; h.style.display = t == null || t < 0 || t > D ? 'none' : ''; if (t != null) { h.setAttribute('x1', X(t)); h.setAttribute('x2', X(t)); } svg.querySelectorAll('.n').forEach(e => { const n = T[e.dataset.i]; e.classList.toggle('now', t != null && t >= n.t - .01 && t < n.t + .16); }); },
  /** list: [{t, off, ok, pitch}] : where the marble really was heard */
  marks(l) { marks = l; old = false; paint(); },
};
function paint() { const g = svg.querySelector('#mk'); if (!g) return; g.classList.toggle('old', old); g.innerHTML = marks.map(m => `<line class="m" stroke="${ink(m)}" x1="${X(Math.min(m.t, D))}" x2="${X(Math.min(m.t, D))}" y1="${H - 9}" y2="${H - 3}"/>`).join(''); }

/** Two strips one above the other: the song, and what the marble played. Returns head(t). */
export function compare(e, T, mine) {
  const W = e.getBoundingClientRect().width || 300, h = 46, H = h * 2 + 10, end = Math.max(T[T.length - 1].t, mine.length ? mine[mine.length - 1].t : 0) + .2, x = t => 8 + (W - 16) * t / end, L = [...T, ...mine].map(n => line(n.midi)), lo = Math.min(...L), hi = Math.max(...L), y = (m, row) => row * (h + 10) + h - 9 - (line(m) - lo) / (hi - lo || 1) * (h - 18), r = Math.min(5, (W - 16) / T.length * .42);
  e.setAttribute('viewBox', `0 0 ${W} ${H}`); e.style.height = H + 'px'; e.innerHTML = [0, 1].map(k => `<rect class="bg" x="0" y="${k * (h + 10)}" width="${W}" height="${h}" rx="9"/>`).join('') + T.map(n => `<line class="v" x1="${x(n.t)}" x2="${x(n.t)}" y1="${y(n.midi, 0)}" y2="${H - 4}"/>`).join('') + T.map(n => `<circle cx="${x(n.t)}" cy="${y(n.midi, 0)}" r="${r}" fill="${colorOf(n.midi, .6)}"/>`).join('') + mine.map(n => `<circle cx="${x(n.t)}" cy="${y(n.midi, 1)}" r="${r}" fill="${colorOf(n.midi, .6)}"/><line class="m" stroke="${ink(n)}" x1="${x(n.t) - 3}" x2="${x(n.t) + 3}" y1="${H - 3}" y2="${H - 3}"/>`).join('') + `<line class="hd" y1="0" y2="${H}" style="display:none"/>`;
  const b = e.querySelector('.hd'); return t => { b.style.display = t == null || t < 0 || t > end ? 'none' : ''; if (t != null) { b.setAttribute('x1', x(t)); b.setAttribute('x2', x(t)); } };
}
