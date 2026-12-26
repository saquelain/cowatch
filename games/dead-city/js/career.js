/* What stays between matches: gun levels, unlocked things, the challenges of the day. No graphics in here, so it can be tested alone.
 * P is the save: P.xp (rank points), P.guns[k] = { xp, sight, muzzle, mag, side, paint }, P.day = { id, list: [[challenge, count]], all }, P.fresh = things not looked at yet */
import { CHALLENGES, GUNS, GUN_POINTS, PARTS, PRIMARY, PRIZE, RANKS, RANK_GIFTS, SOLDIERS, TRACK, rank } from './data.js';

export const level = xp => { let l = 1; while (l < GUN_POINTS.length && xp >= GUN_POINTS[l]) l++; const a = GUN_POINTS[l - 1], b = GUN_POINTS[l]; return { l, part: b ? (xp - a) / (b - a) : 1, have: xp - a, need: b ? b - a : 0, max: !b }; };
export function mend(P) { // a save from before, or a broken one
  P.guns = P.guns && typeof P.guns === 'object' ? P.guns : {}; for (const k in GUNS) { const G = P.guns[k] ||= {}; if (!(G.xp >= 0)) G.xp = 0; for (const s of ['sight', 'muzzle', 'mag', 'side', 'paint']) if (!usable(P, k, G[s])) G[s] = s === 'paint' ? 'factory' : 'std'; }
  if (!Array.isArray(P.fresh)) P.fresh = []; if (!has(P, P.gun)) P.gun = 'ar'; if (!has(P, P.who)) P.who = 'ghost'; return P;
}
const giftAt = id => RANK_GIFTS.findIndex(a => a.includes(id));
/** guns and soldiers: yours yet? */
export const has = (P, id) => (id in SOLDIERS || PRIMARY.includes(id)) && giftAt(id) <= rank(P.xp).i;
/** what is still needed, as text: 'Sergeant' or 'Level 5'; '' when it is yours */
export function needs(P, k, id) { if (id === 'std' || id === 'factory') return ''; const r = giftAt(id), l = TRACK[k]?.indexOf(id) ?? -1; if (r >= 0) return rank(P.xp).i >= r ? '' : RANKS[r][1]; if (l < 0) return 'x'; return level(P.guns?.[k]?.xp || 0).l >= l + 2 ? '' : `Level ${l + 2}`; }
export const usable = (P, k, id) => !!id && needs(P, k, id) === '';
/** everything that fits a slot of a gun, in the order in which it comes */
export const choices = (k, slot) => slot === 'paint' ? ['factory', ...TRACK[k].filter(id => !PARTS[id]), ...RANK_GIFTS.flat().filter(id => !(id in SOLDIERS) && !(id in GUNS))] : ['std', ...TRACK[k].filter(id => PARTS[id]?.slot === slot)];
/** the part that comes next: [id, level] or null */
export const upcoming = (P, k) => { const l = level(P.guns[k].xp).l; return TRACK[k][l - 1] ? [TRACK[k][l - 1], l + 1] : null; };

/** points for a gun; returns what they unlocked */
export function feed(P, k, n) { const G = P.guns[k]; if (!G || !(n > 0)) return []; const a = level(G.xp).l; G.xp += n; const b = level(G.xp).l, got = TRACK[k].slice(a - 1, b - 1).map(id => ({ gun: k, id, level: TRACK[k].indexOf(id) + 2 })); for (const g of got) P.fresh.push(k + ':' + g.id); return got; }
/** rank points; returns the guns, soldiers and paints the new ranks bring */
export function promote(P, n) { const a = rank(P.xp).i; P.xp += n; const b = rank(P.xp).i, got = RANK_GIFTS.slice(a + 1, b + 1).flat(); for (const id of got) P.fresh.push(id); return got; }

// ---------------------------------------------------------------- challenges of the day
export const today = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
/** a new day brings three new ones: an easy, a middle and a hard one, only with guns you have */
export function newDay(P, id = today()) {
  if (P.day?.id === id && Array.isArray(P.day.list) && P.day.list.every(c => CHALLENGES[c[0]])) return false; const old = new Set((P.day?.list || []).map(c => c[0])); let s = id * 7919 % 2147483647; const r = () => (s = s * 48271 % 2147483647) / 2147483647; r(); r();
  const list = ['a', 'b', 'c'].map(t => { const A = Object.keys(CHALLENGES).filter(k => { const c = CHALLENGES[k]; return c.t === t && !old.has(k) && (!PRIMARY.includes(c.gun) || has(P, c.gun)); }); return [A[r() * A.length | 0], 0]; }); P.day = { id, list, all: false }; return true;
}
/** something happened: counts it, pays for what is finished. Returns [{ id, prize }], id 'all' for the third one done */
export function count(P, what, gun = null, n = 1) {
  const out = []; for (const c of P.day?.list || []) { const C = CHALLENGES[c[0]]; if (C.what !== what || (C.gun && C.gun !== gun) || c[1] >= C.n) continue; c[1] = Math.min(C.n, c[1] + n); if (c[1] >= C.n) out.push({ id: c[0], prize: PRIZE[C.t] }); }
  if (out.length && !P.day.all && P.day.list.every(c => c[1] >= CHALLENGES[c[0]].n)) { P.day.all = true; out.push({ id: 'all', prize: PRIZE.all }); } return out;
}
export const doneToday = P => (P.day?.list || []).filter(c => c[1] >= CHALLENGES[c[0]].n).length;
