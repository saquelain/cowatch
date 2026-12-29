/* Leaderboard: today, this week, all time. Every player has one row of their own; the three boards are three ways to read those rows.
 * Points of a board = the best run of every song in that time, added up. Days and weeks (from Monday) change at 00:00 UTC, the same for everyone.
 * The rows live in the page's own shared store (`claude.use('db')`), where a player can write only the row under their own id.
 * Without that store (another website, a computer without the net) `Board.here` is false and the game shows no leaderboard. */
import { SONGS } from './songs.js';
const DAY = 864e5, TOP = 100, MAX = SONGS.length * 1000, KINDS = ['day', 'week', 'all'], ids = new Set(SONGS.map(s => s.id));
const iso = t => new Date(t).toISOString().slice(0, 10), monday = t => t - (Math.floor(t / DAY) + 3) % 7 * DAY;
/** The name of the present day, week, or of all time. */
export const key = (kind, t = Date.now()) => kind === 'day' ? iso(t) : kind === 'week' ? 'w' + iso(monday(t)) : 'all';
/** Milliseconds until the next day or week begins. */
export const leftOf = (kind, t = Date.now()) => kind === 'day' ? DAY - t % DAY : 7 * DAY - (t - Math.floor(monday(t) / DAY) * DAY);
export const cleanName = s => String(s ?? '').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16).trim();
const num = v => typeof v === 'number' && Number.isFinite(v) ? v : 0, songsOf = o => { const r = {}; for (const k in o || {}) if (ids.has(k)) { const v = Math.round(num(o[k])); if (v > 0) r[k] = Math.min(1000, v); } return r; }, sum = o => Object.values(o).reduce((a, b) => a + b, 0);
const within = (p, ms = 10000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))]);

let db = null, id = null, me = null, state = 'wait', may = true, busy = Promise.resolve(), told = () => {};
const ready = () => state === 'on' && !!me;

/** Joins two states of the same time: the better run of every song. */
function join(a, b) { if (!b || b.key < a.key) return a; if (b.key > a.key) return { key: b.key, at: num(b.at), s: songsOf(b.s) }; const s = { ...a.s }, t = songsOf(b.s); for (const k in t) s[k] = Math.max(s[k] || 0, t[k]); const n = sum(s); return { key: a.key, s, at: n === sum(t) && num(b.at) ? n === sum(a.s) && a.at ? Math.min(a.at, num(b.at)) : num(b.at) : a.at || Date.now() }; }
const parts = d => Object.fromEntries(KINDS.map(k => [k, { key: String(d[k + 'Key'] ?? ''), at: d[k + 'At'], s: d[k + 'Songs'] }]));
function row() { const d = { name: me.name }; for (const k of KINDS) { const q = me[k]; d[k + 'Key'] = q.key; d[k + 'Songs'] = q.s; d[k + 'Points'] = sum(q.s); d[k + 'At'] = q.at; } return d; }
/** Reads the own row first and joins it, so that nothing from another device is lost; then writes it, but only when it changed. */
async function sync() { const ref = db.doc('board/' + id), got = await within(ref.get()), d = got.exists ? got.data() : null; if (d) { const p = parts(d); for (const k of KINDS) me[k] = join(me[k], p[k]); me.name ||= cleanName(d.name); } if (!me.name || !may) return; const want = row(); if (d && JSON.stringify(want) === JSON.stringify(Object.fromEntries(Object.keys(want).map(k => [k, d[k]])))) return; await within(ref.set(want)); }
const queue = f => { const p = busy.then(f, f); busy = p.catch(() => {}); return p; };

/** Rows as they come from the store are other people's input: check every field, then sort. */
function tidy(docs, kind) { const k = key(kind), L = []; for (const s of docs) { const d = s.data?.() || {}, p = num(d[kind + 'Points']); if (d[kind + 'Key'] !== k || !(p > 0) || p > MAX) continue; L.push({ id: s.id, me: s.id === id, name: cleanName(d.name) || 'No name', points: Math.round(p), songs: Object.keys(songsOf(d[kind + 'Songs'])).length, at: num(d[kind + 'At']) }); } return L.sort((a, b) => b.points - a.points || a.at - b.at).map((r, i) => ({ ...r, rank: i + 1 })); }
const query = kind => db.collection('board').where(kind + 'Key', '==', key(kind));
/** The own place when it is further down than the list goes. */
async function below(kind, L) { if (L.length < TOP || L.some(r => r.me) || !me?.name) return null; const p = sum(me[kind].s); if (!p || me[kind].key !== key(kind)) return null; const n = (await within(query(kind).where(kind + 'Points', '>', p).limit(1000).get())).size; return { id, me: true, name: me.name, points: p, songs: Object.keys(me[kind].s).length, rank: Math.max(n, TOP) + 1 }; }

export const Board = {
  here: typeof window !== 'undefined' && typeof window.claude?.use === 'function',
  get state() { return state; }, get name() { return me?.name || ''; }, get may() { return may; }, get points() { return kind => me && me[kind].key === key(kind) ? sum(me[kind].s) : 0; },
  /** `kept` is the part of the save that belongs to the board; `best` the best points of every song so far. */
  async init(kept, best, changed) {
    me = kept; told = changed; me.name = cleanName(me.name); for (const k of KINDS) { const q = me[k] || {}; me[k] = { key: q.key || key(k), at: num(q.at), s: songsOf(q.s) }; } me.all = join(me.all, { key: 'all', at: 0, s: best }); if (!this.here) return;
    try { const [d, u] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); id = d && u ? await u.id() : null; if (!d) { state = 'off'; return told(); } db = d; if (!id) may = false; else if (await u.can('data.write') === false) may = false; if (id) await queue(sync); state = 'on'; } catch (e) { console.info('[Board]', e.code || e.message); state = db ? 'on' : 'off'; } told();
  },
  /** A run for points. `first` is when this wall was handed in for the first time: it counts for the day and the week of that moment. Says for which boards it counted. */
  add(songId, pts, first) { const now = Date.now(), won = {}; for (const k of KINDS) { const c = key(k, now); if (me[k].key !== c) me[k] = { key: c, at: 0, s: {} }; won[k] = key(k, first) === c; const q = me[k]; if (won[k] && pts > (q.s[songId] || 0)) { q.s[songId] = pts; q.at = now; } } return won; },
  send() { return ready() && id && me.name && may ? queue(sync) : Promise.resolve(); },
  /** Takes part under this name, or changes the name. Nothing is sent before a player has chosen one. */
  async join(name) { const old = me.name; me.name = cleanName(name); try { await queue(sync); } catch (e) { me.name = old; throw e; } },
  /** Takes the own row off all three boards. */
  async leave() { await queue(() => within(db.doc('board/' + id).delete())); me.name = ''; },
  /** Keeps a list up to date until the returned function is called. next(rows, own) ; fail(). */
  watch(kind, next, fail) {
    let on = true, seen = false; const t = setTimeout(() => { if (on && !seen) fail(); }, 10000), off = query(kind).orderBy(kind + 'Points', 'desc').limit(TOP).onSnapshot(s => { if (!on || s.metadata?.fromCache && s.empty) return; seen = true; clearTimeout(t); const L = tidy(s.docs, kind); next(L, null); below(kind, L).then(o => { if (on && o) next(L, o); }, () => {}); }, () => { clearTimeout(t); if (on) fail(); });
    return () => { on = false; clearTimeout(t); off(); };
  },
  /** The own place on a board now, and how many are on it (up to 100). */
  async place(kind) { const L = tidy((await within(query(kind).orderBy(kind + 'Points', 'desc').limit(TOP).get())).docs, kind), m = L.find(r => r.me) || await below(kind, L); return m && { rank: m.rank, of: L.length, points: m.points }; },
};
