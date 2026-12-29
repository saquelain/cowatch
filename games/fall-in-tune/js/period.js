/* Days, weeks and names of the leaderboard: used by the game and by its server. */
const DAY = 864e5, iso = t => new Date(t).toISOString().slice(0, 10), monday = t => t - (Math.floor(t / DAY) + 3) % 7 * DAY;
/** The leaderboard is switched off for now: no button, no line on the result card, nothing sent. true brings it back. */
export const ON = false;
export const BOARDS = ['day', 'week', 'all'];
/** The name of the present day, week, or of all time. Days change at 00:00 UTC, weeks on Monday. */
export const key = (kind, t = Date.now()) => kind === 'day' ? iso(t) : kind === 'week' ? 'w' + iso(monday(t)) : 'all';
/** Milliseconds until the next day or week begins. */
export const leftOf = (kind, t = Date.now()) => kind === 'day' ? DAY - t % DAY : 7 * DAY - (t - Math.floor(monday(t) / DAY) * DAY);
export const cleanName = s => String(s ?? '').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16).trim();
export const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
/** Adds a run to a player's own three lists {key, at, s: {song: points}}. Says for which of them it counted. */
export function count(me, song, pts, first, now = Date.now()) { const won = {}; for (const k of BOARDS) { const c = key(k, now); if (me[k].key !== c) me[k] = { key: c, at: 0, s: {} }; won[k] = key(k, first) === c; const q = me[k]; if (won[k] && pts > (q.s[song] || 0)) { q.s[song] = pts; q.at = now; } } return won; }
