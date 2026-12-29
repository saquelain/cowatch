/* The leaderboard on ordinary websites such as CrazyGames: asks the game's own small server (tools/server).
 * The server plays every wall again by the same rules (sim.js) and counts the points itself, so the wall is sent, not the points.
 * Same functions as the board of a claude.ai page in board.js. */
import { SONGS } from './songs.js'; import { ON, key, cleanName, sum, count, BOARDS } from './period.js';
/** Address of the server, without a slash at the end. Empty: no leaderboard. */
const SERVER = '';
const test = typeof location !== 'undefined' && /^(localhost|127)/.test(location.hostname) && new URLSearchParams(location.search).get('server'), base = test || (ON ? SERVER : '');
let me = null, told = () => {}, busy = Promise.resolve(); const ids = new Set(SONGS.map(s => s.id));
/** Plain text on purpose: browsers then send one request instead of two. */
async function ask(path, body) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 10000);
  try { const r = await fetch(base + path, body ? { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body), signal: stop.signal } : { signal: stop.signal }), d = await r.json(); if (!r.ok) throw Object.assign(new Error(d.error || r.status), { code: d.error }); return d; } finally { clearTimeout(t); }
}
const queue = f => { const p = busy.then(f, f); busy = p.catch(() => {}); return p; };
/** Runs that still have to be sent: for every song the best one, and the best one of a wall begun today. */
function keep(run) { const L = [...me.wait, run], today = key('day'), best = {}; for (const r of L) { const d = key('day', r.first) === today ? 'd' : key('week', r.first) === key('week') ? 'w' : 'a'; for (const k of d === 'd' ? ['d', 'w', 'a'] : d === 'w' ? ['w', 'a'] : ['a']) { const n = k + r.song; if (!best[n] || r.pts > best[n].pts) best[n] = r; } } me.wait = [...new Set(Object.values(best))]; }
async function flush() { while (me.name && me.auth && me.wait.length) { const L = me.wait.slice(0, 1); try { await ask('/run', { ...me.auth, runs: L.map(({ song, wall, hints, first }) => ({ song, wall, hints, first })) }); } catch (e) { if (e.code === 'player') { me.auth = null; me.name = ''; throw e; } if (e.code !== 'run') throw e; } me.wait = me.wait.filter(r => !L.includes(r)); } }
export const Online = {
  here: !!base, state: 'on', may: true, get name() { return me?.name || ''; }, get points() { return k => me && me[k].key === key(k) ? sum(me[k].s) : 0; },
  async init(kept, best, changed) { me = kept; told = changed; me.name = cleanName(me.name); me.wait = (Array.isArray(me.wait) ? me.wait : []).filter(r => ids.has(r?.song)); if (!me.auth?.id) { me.auth = null; me.name = ''; } for (const k of BOARDS) me[k] = me[k]?.s ? me[k] : { key: key(k), at: 0, s: {} }; if (base && me.name && me.wait.length) this.send().then(told, () => {}); },
  add(song, pts, first, wall, hints) { if (base) keep({ song, pts, first, wall, hints: hints || 0 }); return count(me, song, pts, first); },
  send() { return me.name ? queue(flush) : Promise.resolve(); },
  async join(name) { await queue(async () => { const d = await ask('/join', { ...me.auth, name: cleanName(name) }); me.auth = { id: d.id, key: d.key || me.auth?.key }; me.name = d.name; }); told(); await this.send().catch(() => {}); },
  async leave() { await queue(async () => { await ask('/leave', me.auth); me.auth = null; me.name = ''; }); },
  watch(kind, next, fail) {
    let on = true, seen = false; const go = async () => { if (seen && document.hidden) return; try { const d = await ask(`/board?k=${kind}` + (me.auth ? `&id=${encodeURIComponent(me.auth.id)}` : '')); if (!on) return; seen = true; const f = r => ({ ...r, name: cleanName(r.name) || 'No name', points: Number(r.points) || 0, songs: Number(r.songs) || 0 }), L = d.rows.map(f); next(L, d.own && !L.some(r => r.me) ? f(d.own) : null); } catch (e) { if (on && !seen) fail(); } }, t = setInterval(go, 30000); go();
    return () => { on = false; clearInterval(t); };
  },
  async place(kind) { const d = await ask(`/board?k=${kind}&now=1&id=${encodeURIComponent(me.auth.id)}`); return d.own && { rank: d.own.rank, of: d.rows.length, points: d.own.points }; },
};
