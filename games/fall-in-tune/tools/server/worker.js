/* Fall in Tune, leaderboard server: a Cloudflare Worker with a D1 database bound as DB.
 *   POST /join  {name, id?, key?}       -> {id, key?, name}     a new player, or a new name
 *   POST /run   {id, key, runs: [{song, wall: [[x, y, a, midi, kind]], hints, first}]}   one run
 *   GET  /board?k=day|week|all&id=&now= -> {rows: [{rank, name, points, songs, me}], own}
 *   POST /leave {id, key}               everything about this player is deleted
 * Points never come from the player: the wall is played again here, by the rules of the game (sim.js).
 * Kept per player: a chosen name, the points, a random number and the hash of a random key. No address, no account. */
import { run, judge, WIDE } from '../../js/sim.js'; import { SONGS, KINDS } from '../../js/songs.js'; import { DEMO } from '../../js/demo.js'; import { BOARDS, key, cleanName } from '../../js/period.js';
const TOP = 100, FAR = 1000, TABLES = [
  'CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, hash TEXT NOT NULL, name TEXT NOT NULL, made INTEGER NOT NULL) WITHOUT ROWID',
  'CREATE TABLE IF NOT EXISTS best (player TEXT NOT NULL, board TEXT NOT NULL, song TEXT NOT NULL, points INTEGER NOT NULL, PRIMARY KEY (player, board, song)) WITHOUT ROWID',
  'CREATE TABLE IF NOT EXISTS totals (player TEXT NOT NULL, board TEXT NOT NULL, points INTEGER NOT NULL, songs INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (player, board)) WITHOUT ROWID',
  'CREATE INDEX IF NOT EXISTS ranking ON totals (board, points DESC, at)',
];
class No extends Error { constructor(code, status = 400) { super(code); this.status = status; } }
const HEAD = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8' }, answer = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: HEAD });
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''), random = n => hex(crypto.getRandomValues(new Uint8Array(n))), hash = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));

/** A small brake against floods, per address and only in memory. */
const seen = new Map(); let seenAt = 0; function brake(who, what, most) { const m = Math.floor(Date.now() / 6e4); if (m !== seenAt) { seen.clear(); seenAt = m; } const k = what + who, n = (seen.get(k) || 0) + 1; seen.set(k, n); if (n > most) throw new No('slow down', 429); }

/** Words no name may contain, also written with digits or signs. Longer words that merely contain one by chance are rare enough in 16 letters. */
const WORDS = 'fuck shit cunt nigg faggot bitch whore slut penis vagina pussy porn hitler nazi rapist hentai dildo cum69 kkk pedo'.split(' '), LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i', '|': 'i' };
export function nameOk(n) { if ([...n].length < 2 || !/[\p{L}\p{N}]/u.test(n) || /https?:|www\.|\.(com|net|org|gg|io|ru)\b|\d{7,}/i.test(n)) return false; const a = n.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, ''), b = [...a].map(c => LEET[c] || c).join('').replace(/[^a-z]/g, ''), c = b.replace(/(.)\1+/g, '$1'); return !WORDS.some(w => a.includes(w) || b.includes(w) || c.includes(w.replace(/(.)\1+/g, '$1')) && w !== 'kkk' && w !== 'nigg'); }

/** Points of a wall, or an error when nobody could have built it in the game. */
export function points({ song, wall, hints }) {
  const s = SONGS.find(q => q.id === song); if (!s || !Array.isArray(wall) || wall.length !== s.notes.length) throw new No('run');
  const P = wall.map(q => { if (!Array.isArray(q)) throw new No('run'); const [x, y, a, midi, kind] = q; if (![x, y, a, midi].every(Number.isFinite) || Math.abs(x) > WIDE || y > -.1 || y < -400 || Math.abs(a) > 100 || !Object.hasOwn(KINDS, kind)) throw new No('run'); return { x, y, a, midi, kind }; });
  const bag = L => L.sort().join(); if (bag(P.map(p => p.kind + p.midi)) !== bag(s.notes.map(n => (n[2] || s.kind) + n[0]))) throw new No('run');
  if (DEMO[song].every((d, i) => P.some(p => Math.hypot(p.x - d[0], p.y - d[1]) < .002))) throw new No('run'); // the walls that play on the home page
  const r = run(P, { until: 40, floor: Math.min(-1, ...P.map(p => p.y)) - 5, notes: 80 }), n = Number.isFinite(hints) ? Math.min(40, Math.max(0, Math.floor(hints))) : 40; return Math.max(0, judge(s, r.hits, P).points - 25 * n);
}

async function player(db, d) { if (typeof d.id !== 'string' || typeof d.key !== 'string' || d.id.length > 64 || d.key.length > 128) throw new No('player', 403); const p = await db.prepare('SELECT id, name, hash FROM players WHERE id = ?').bind(d.id).first(); if (!p || p.hash !== await hash(d.key)) throw new No('player', 403); return p; }
async function join(db, d) {
  const name = cleanName(d.name); if (!nameOk(name)) throw new No('name'); if (d.id) { const p = await player(db, d); await db.prepare('UPDATE players SET name = ? WHERE id = ?').bind(name, p.id).run(); lists.clear(); return { id: p.id, name }; }
  const id = random(12), k = random(24); await db.prepare('INSERT INTO players (id, hash, name, made) VALUES (?, ?, ?, ?)').bind(id, await hash(k), name, Date.now()).run(); return { id, key: k, name };
}
async function play(db, d) {
  if (!Array.isArray(d.runs) || !d.runs.length || d.runs.length > 1) throw new No('run'); const p = await player(db, d), now = Date.now(), todo = [], on = new Set(), got = [];
  for (const r of d.runs) { const pts = points(r), first = Number(r.first) || 0; got.push(pts); if (pts) for (const k of BOARDS) { const b = key(k, now); if (k !== 'all' && (first < now - 8 * 864e5 || first > now + 864e5 || key(k, first) !== b)) continue; on.add(b); todo.push(db.prepare('INSERT INTO best (player, board, song, points) VALUES (?, ?, ?, ?) ON CONFLICT (player, board, song) DO UPDATE SET points = excluded.points WHERE excluded.points > points').bind(p.id, b, r.song, pts)); } }
  for (const b of on) todo.push(db.prepare('INSERT INTO totals (player, board, points, songs, at) SELECT player, board, SUM(points), COUNT(*), ? FROM best WHERE player = ? AND board = ? GROUP BY player, board ON CONFLICT (player, board) DO UPDATE SET points = excluded.points, songs = excluded.songs, at = excluded.at WHERE excluded.points > points').bind(now, p.id, b));
  if (todo.length) { await db.batch(todo); for (const b of on) lists.delete(b); } if (Math.random() < .01) await tidy(db, now); return { points: got };
}
/** Days older than two weeks and weeks older than ten are not needed any more. */
export async function tidy(db, now) { const d = key('day', now - 14 * 864e5), w = key('week', now - 70 * 864e5); await db.batch([
  db.prepare("DELETE FROM best WHERE (player, board) IN (SELECT player, board FROM totals WHERE board >= '2' AND board < ? OR board >= 'w' AND board < ? LIMIT 500)").bind(d, w), db.prepare("DELETE FROM totals WHERE (board >= '2' AND board < ? OR board >= 'w' AND board < ?) AND NOT EXISTS (SELECT 1 FROM best b WHERE b.player = totals.player AND b.board = totals.board)").bind(d, w)]); }
async function leave(db, d) { const p = await player(db, d); await db.batch(['best', 'totals'].map(t => db.prepare(`DELETE FROM ${t} WHERE player = ?`).bind(p.id)).concat(db.prepare('DELETE FROM players WHERE id = ?').bind(p.id))); lists.clear(); return { ok: true }; }
/** The top of a board is kept for a few seconds, so that a crowd does not ask the database again and again. */
const lists = new Map();
async function board(db, kind, id, now) {
  if (!BOARDS.includes(kind)) throw new No('board'); const b = key(kind); let c = lists.get(b); if (!c || now || c.at < Date.now() - 10000) { const r = await db.prepare('SELECT t.player, p.name, t.points, t.songs FROM totals t INDEXED BY ranking JOIN players p ON p.id = t.player WHERE t.board = ? ORDER BY t.points DESC, t.at LIMIT ?').bind(b, TOP).all(); c = { at: Date.now(), rows: r.results }; if (lists.size > 8) lists.clear(); lists.set(b, c); }
  const show = (r, rank) => ({ rank, name: r.name, points: r.points, songs: r.songs, me: !!id && r.player === id }), rows = c.rows.map((r, i) => show(r, i + 1)); let own = rows.find(r => r.me) || null;
  if (!own && id && rows.length >= TOP) { const m = await db.prepare('SELECT t.player, p.name, t.points, t.songs, t.at FROM totals t JOIN players p ON p.id = t.player WHERE t.player = ? AND t.board = ?').bind(id, b).first(); if (m) { const n = await db.prepare('SELECT COUNT(*) AS n FROM (SELECT 1 FROM totals WHERE board = ?1 AND (points > ?2 OR points = ?2 AND at < ?3) LIMIT ?4)').bind(b, m.points, m.at, FAR).first(); own = { ...show(m, n.n + 1), more: n.n >= FAR }; } }
  return { rows, own };
}
let made = null; const tables = db => made ||= db.batch(TABLES.map(s => db.prepare(s))).catch(e => { made = null; throw e; });
export default {
  async fetch(q, env) {
    if (q.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...HEAD, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Max-Age': '86400' } });
    try {
      const u = new URL(q.url), who = q.headers.get('CF-Connecting-IP') || '', db = env.DB; if (q.method === 'GET' && u.pathname === '/') return answer({ game: 'Fall in Tune', ok: true });
      if (q.method === 'GET' && u.pathname === '/board') { brake(who, 'b', 240); await tables(db); return answer(await board(db, u.searchParams.get('k'), (u.searchParams.get('id') || '').slice(0, 64), u.searchParams.has('now'))); }
      const f = q.method === 'POST' && { '/join': [join, 20], '/run': [play, 60], '/leave': [leave, 20] }[u.pathname]; if (!f) throw new No('not found', 404); brake(who, u.pathname, f[1]);
      const s = await q.text(); if (s.length > 12000) throw new No('too long', 413); let d; try { d = JSON.parse(s); } catch (e) { throw new No('json'); } if (!d || typeof d !== 'object') throw new No('json'); await tables(db); return answer(await f[0](db, d));
    } catch (e) { if (e instanceof No) return answer({ error: e.message }, e.status); console.error(e); return answer({ error: 'server' }, 500); }
  },
};
