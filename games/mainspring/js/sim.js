/* The rules, without any drawing or sound, so a bot can play them in Node (tools/balance.mjs). */
import { PARTS, GROW, STEPS, UPGRADES, UP, CALIBRES, PERKS, WATCHES, AWARDS, FITS } from './data.js';

export const fresh = () => ({ v: 1, ticks: 0, run: 0, all: 0, parts: PARTS.map(() => 0), upg: {}, power: 0, marks: 0, marksAll: 0, perks: {}, watches: {}, built: {}, awards: {}, orders: [], orderN: 0,
  boost: 0, orderT: 0, rush: 0, rushX: 1, hot: 0, jewelT: 30, chimeT: 60, saw: {}, stats: { taps: 0, jewels: 0, orders: 0, finished: 0, boosts: 0, time: 0, best: 0, runTime: 0 }, last: 0, sound: true, music: true, calm: false, buy: 1 });
const perk = (S, id) => S.perks[id] || 0, has = (S, i) => S.parts[i] > 0;

export const calibre = S => { let c = 0; CALIBRES.forEach((k, i) => { if (S.run >= k.at) c = i; }); return c; };
export const steps = n => STEPS.filter(s => n >= s).length, nextStep = n => STEPS.find(s => s > n) || null;
/** How many of a part's five pieces are in the watch, how many you must own for the next one, and all fitted pieces. */
export const fitted = n => FITS.filter(f => n >= f).length, nextFit = n => FITS.find(f => f > n) || null, pieces = S => S.parts.reduce((a, n) => a + fitted(n), 0);
/** The next piece for the watch that costs least from here, among parts the player can see. */
export function nextPiece(S, open = PARTS.length) { let best = null; for (let i = 0; i < open; i++) { const f = nextFit(S.parts[i]); if (!f) continue; const cost = priceOf(S, i, f - S.parts[i]); if (!best || cost < best.cost) best = { i, cost, need: f - S.parts[i], at: f, piece: fitted(S.parts[i]) }; } return best; }
export const perkCost = (S, p) => Math.ceil(p.base * p.grow ** perk(S, p.id));
/** Hallmarks for finishing the watch now. */
export const hallmarks = S => Math.floor(5 * (S.run / 1e10) ** 0.2 * (S.run >= 1e10 ? 1 : 0));
/** How far the watch is, 0 to 1. Ticks grow like interest, so this follows the time it takes rather than the ticks. */
export const way = S => Math.min(1, (Math.log10(1 + S.run) / 10) ** 2);
export const hallmarkAt = n => Math.max(1e10, 1e10 * (n / 5) ** 5);
export const watchBonus = S => Object.keys(S.watches).length * 0.04 + [0, 1, 2, 3, 4, 5, 6].filter(c => [0, 1, 2, 3].every(k => S.watches[c * 4 + k])).length * 0.2;

/** All multipliers at once. */
export function rates(S) {
  let all = 1, wind = 1, pct = 0, spring = 1, often = 1, more = 1, long = 1; const m = PARTS.map((_, i) => 2 ** steps(S.parts[i]));
  for (const id in S.upg) { const u = UP[id]; if (!u) continue; if (u.kind === 'part') m[u.part] *= 2; if (u.all) all *= u.all; if (u.wind) wind *= u.wind; if (u.pct) pct += u.pct; if (u.spring) spring += u.spring; if (u.jewel === 'often') often *= 1.2; if (u.jewel === 'more') more *= 1.5; if (u.jewel === 'long') long *= 1.4; }
  if (has(S, 9)) all *= 1.25; if (has(S, 6)) spring += 0.5; if (has(S, 5)) often *= 1.25;
  spring += perk(S, 'spring') * 0.5; often *= 1 + perk(S, 'eye') * 0.15;
  all *= (1 + calibre(S) * 0.1) * (1 + S.marksAll * (0.03 + perk(S, 'mark') * 0.01)) * (1 + watchBonus(S)) * (1 + Object.keys(S.awards).length * 0.01);
  const each = PARTS.map((p, i) => (S.was && p.was || p.prod) * m[i] * all), base = each.reduce((a, v, i) => a + v * S.parts[i], 0);
  const speed = 1 + S.power / 100 * spring, burst = (S.boost > 0 ? 2 : 1) * (S.rush > 0 ? S.rushX : 1);
  return { each, base, speed, burst, spring, cps: base * speed * burst, tap: (1 * wind * 2 ** perk(S, 'hand') * (1 + (all - 1) * 0.5) + base * pct) * burst * (S.hot > 0 ? 5 : 1), often, more, long };
}
export const priceOf = (S, i, n = 1) => PARTS[i].cost * (1 - perk(S, 'supplier') * 0.03) * GROW ** S.parts[i] * (GROW ** n - 1) / (GROW - 1);
export const canBuy = (S, i) => Math.max(0, Math.floor(Math.log(S.ticks * (GROW - 1) / priceOf(S, i, 1) + 1 + 1e-9) / Math.log(GROW)));
export function buyPart(S, i, n) { if (n < 1) return 0; const c = priceOf(S, i, n); if (S.ticks < c * (1 - 1e-12)) return 0; S.ticks = Math.max(0, S.ticks - c); S.parts[i] += n; return n; }
export const upgradeOpen = (S, u) => !S.upg[u.id] && (u.kind === 'part' ? S.parts[u.part] >= u.own : (!u.need || S.upg[u.need]) && S.run >= u.cost * 0.25);
export function buyUpgrade(S, id) { const u = UP[id]; if (!u || !upgradeOpen(S, u) || S.ticks < u.cost) return false; S.ticks -= u.cost; S.upg[id] = 1; return true; }
export function buyPerk(S, id) { const p = PERKS.find(q => q.id === id), c = perkCost(S, p); if (perk(S, id) >= p.max || S.marks < c) return false; S.marks -= c; S.perks[id] = perk(S, id) + 1; return true; }
export function earn(S, v) { S.ticks += v; S.run += v; S.all += v; }

/** One turn of the crown. */
export function wind(S, R = rates(S), rnd = Math.random, auto = false) {
  const lucky = has(S, 4) && rnd() < 0.06, v = R.tap * (lucky ? 10 : 1); earn(S, v); S.power = Math.min(100, S.power + (auto ? 1.2 : 3)); if (!auto) S.stats.taps++; return { v, lucky };
}
const JEWELS = { ticks: 5, rush: 3, hot: 2 };
export function catchJewel(S, R = rates(S), rnd = Math.random) {
  let k = rnd() * 10; const kind = Object.keys(JEWELS).find(q => (k -= JEWELS[q]) < 0) || 'ticks'; S.stats.jewels++;
  if (kind === 'ticks') { const v = Math.max(30, R.base * R.speed * 50) * R.more; earn(S, v); return { kind, v }; }
  if (kind === 'rush') { S.rush = 20 * R.long; S.rushX = R.more > 1 ? 4 : 3; return { kind, v: S.rushX, sec: S.rush }; }
  S.hot = 12 * R.long; return { kind, v: 5, sec: S.hot };
}

// ---- orders: three small goals at a time ----
const ORDERS = {
  own: { make: (S, r) => { const o = PARTS.map((_, i) => i).filter(i => S.parts[i] > 0).slice(-4), i = o.length ? o[Math.floor(r() * o.length)] : 0, n = Math.ceil((S.parts[i] + 5 + Math.floor(r() * 8)) / 5) * 5; return { i, n }; }, at: (S, o) => S.parts[o.i], text: o => `Own ${o.n} ${PARTS[o.i].many}` },
  wind: { make: (S, r) => ({ n: 40 + 10 * Math.floor(r() * 7), from: S.stats.taps }), at: (S, o) => S.stats.taps - o.from, text: o => `Wind the crown ${o.n} times` },
  jewel: { make: (S, r) => ({ n: 1 + Math.floor(r() * 2), from: S.stats.jewels }), at: (S, o) => S.stats.jewels - o.from, text: o => `Catch ${o.n} stray jewel${o.n > 1 ? 's' : ''}` },
  upg: { make: (S, r) => ({ n: 2 + Math.floor(r() * 3), from: Object.keys(S.upg).length }), at: (S, o) => Object.keys(S.upg).length - o.from, text: o => `Buy ${o.n} upgrades` },
  full: { make: S => ({ n: 1, from: 0, on: 0, id: S.orderN }), at: (S, o) => (o.on = o.on || (S.power >= 99.5 ? 1 : 0)), text: () => 'Wind the spring all the way' },
};
export const orderText = o => ORDERS[o.k].text(o), orderAt = (S, o) => Math.min(o.n, Math.max(0, ORDERS[o.k].at(S, o)));
export const orderPay = (S, R) => Math.max(12 * (S.orderN + 1), R.base * R.speed * 45) * (1 + perk(S, 'client') * 0.4);
export function fillOrders(S, rnd = Math.random) {
  const first = [{ k: 'wind', n: 15, from: 0 }, { k: 'own', i: 0, n: 5 }, { k: 'own', i: 1, n: 5 }];
  while (S.orders.length < 3 && (S.orderN < 3 || S.orderT <= 0)) { S.orderT = 75; const n = S.orderN++; if (n < 3) { S.orders.push({ ...first[n] }); continue; } const ks = Object.keys(ORDERS).filter(k => !S.orders.some(o => o.k === k && k !== 'own')), k = ks[Math.floor(rnd() * ks.length)], o = { k, ...ORDERS[k].make(S, rnd) }; if (k === 'own' && S.orders.some(q => q.k === 'own' && q.i === o.i)) { S.orderN--; continue; } S.orders.push(o); }
}
export function payOrder(S, idx, R = rates(S), rnd = Math.random) { const o = S.orders[idx]; if (!o || orderAt(S, o) < o.n) return 0; const v = orderPay(S, R); earn(S, v); S.stats.orders++; S.orders.splice(idx, 1); fillOrders(S, rnd); return v; }

/** Time passes. Returns what happened: 'jewel' (one should appear), 'chime' with its value. */
export function step(S, dt, R = rates(S)) {
  const out = {}; earn(S, R.cps * dt); S.stats.time += dt; S.stats.runTime += dt; if (R.cps > S.stats.best) S.stats.best = R.cps;
  const floor = has(S, 7) ? 35 : 0; if (S.power > floor) S.power = Math.max(floor, S.power - dt * 1.1 * (has(S, 2) ? 0.85 : 1)); else S.power = Math.min(floor, S.power + dt * 4);
  for (const k of ['boost', 'rush', 'hot']) if (S[k] > 0) S[k] = Math.max(0, S[k] - dt);
  const a = perk(S, 'apprentice'); if (a) { S.autoT = (S.autoT || 0) + dt * a; while (S.autoT >= 1) { S.autoT--; wind(S, R, Math.random, true); out.auto = 1; } }
  if (S.run > 200 && (S.jewelT -= dt * R.often) <= 0) { S.jewelT = 55 + Math.random() * 45; out.jewel = 1; }
  if (S.orders.length < 3 && (S.orderT -= dt) <= 0) { fillOrders(S); out.order = 1; }
  if (has(S, 11) && (S.chimeT -= dt) <= 0) { S.chimeT = 60; out.chime = R.base * R.speed * 15; earn(S, out.chime); }
  return out;
}
export function away(S, sec) { const h = 2 + perk(S, 'night') * 2 + (has(S, 10) ? 4 : 0), eff = Math.min(1, 0.5 + perk(S, 'night') * 0.05 + (has(S, 8) ? 0.15 : 0)), t = Math.min(sec, h * 3600), keep = [S.boost, S.rush, S.power]; S.boost = S.rush = 0; S.power = has(S, 7) ? 35 : 0; const v = rates(S).cps * t * eff; [S.boost, S.rush, S.power] = [Math.max(0, keep[0] - sec), 0, S.power]; return { v, t, h, eff }; }
export function newAwards(S) { const l = AWARDS.filter(a => !S.awards[a.id] && a.ok(S)); l.forEach(a => { S.awards[a.id] = 1; }); return l; }

/** The watch you would get now: a design of this calibre you do not have yet. When that shelf is full, a gap on the nearest lower shelf. Else a repeat. */
export function nextWatch(S) { const c = calibre({ run: Math.max(S.run, 1e10) }), on = k => WATCHES.filter(w => w.cal === k); for (let k = c; k >= 0; k--) { const free = on(k).find(w => !S.watches[w.id]); if (free) return free; } return on(c)[S.stats.finished % 4]; }
/** What is inside a watch in the cabinet: owned counts for the stage, how many pieces, and its number. Watches finished before this was written down get a typical movement (`old`). */
export function inside(S, id) {
  const b = (S.built || {})[id], w = WATCHES[id], run = Math.max(1e10, (CALIBRES[w.cal + 1] || { at: 1e25 }).at * 0.1), five = b ? [...b.p].map(Number) : PARTS.map(p => fitted(Math.log(Math.max(1, run * 0.02 / p.cost)) / Math.log(GROW)));
  return { parts: five.map(k => k ? FITS[k - 1] : 0), pieces: five.reduce((a, k) => a + k, 0), n: b ? b.n : 0, old: !b };
}
export function finish(S) {
  const g = hallmarks(S); if (g < 1) return null; const w = nextWatch(S), isNew = !S.watches[w.id]; S.watches[w.id] = (S.watches[w.id] || 0) + 1; S.marks += g; S.marksAll += g; S.stats.finished++; S.stats.runTime = 0;
  const made = S.parts.map(fitted), sum = l => [...l].reduce((a, k) => a + +k, 0), old = (S.built = S.built || {})[w.id]; if (!old || sum(made) >= sum(old.p)) S.built[w.id] = { p: made.join(''), n: S.stats.finished };
  const f = fresh(), l = perk(S, 'spare'); Object.assign(S, { ticks: 0, run: 0, parts: f.parts, upg: {}, power: 0, rush: 0, hot: 0, orders: [], orderT: 0, orderN: 3, jewelT: 40, chimeT: 60 }); delete S.was; S.parts[0] = l * 10; S.parts[1] = l * 5; fillOrders(S); return { w, g, isNew };
}
