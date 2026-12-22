/* A bot plays the game: node tools/balance.mjs [hours] [taps per second]. Prints when things happen. */
import * as G from '../js/sim.js'; import { PARTS, UPGRADES, PERKS, CALIBRES } from '../js/data.js';
const H = +(process.argv[2] || 4), TPS = +(process.argv[3] || 2.5), S = G.fresh(); G.fillOrders(S); let t = 0, gap = 0, big = 0, bigAt = 0; const fm = s => `${s / 60 | 0}m${String(s % 60 | 0).padStart(2, 0)}`, log = (...a) => console.log(fm(t).padStart(7), ...a); let cal = 0, seen = new Set(), tapAcc = 0, run0 = 0, last = 0;
while (t < H * 3600) {
  t += 0.5; const R = G.rates(S); const e = G.step(S, 0.5, R); tapAcc += 0.5 * (t < 600 ? TPS * 1.6 : S.power < 60 ? TPS : TPS * 0.2); while (tapAcc >= 1) { tapAcc--; G.wind(S, R); } if (e.jewel && Math.random() < 0.7) G.catchJewel(S, R);
  if (t % 1) continue; S.orders.forEach((_, i) => G.payOrder(S, i)); G.newAwards(S);
  // buy what pays back first
  for (let k = 0; k < 30; k++) { const Q = G.rates(S); let b = null; PARTS.forEach((p, i) => { if (i && !S.parts[i - 1]) return; const c = G.priceOf(S, i), m = G.nextStep(S.parts[i]), v = Q.each[i] * (m && m - S.parts[i] <= 3 ? 4 : 1); if (!b || c / v + Math.max(0, c - S.ticks) / Q.cps < b.s) b = { s: c / v + Math.max(0, c - S.ticks) / Q.cps, c, f: () => G.buyPart(S, i, 1) }; });
    for (const u of UPGRADES) if (G.upgradeOpen(S, u)) { const v = u.kind === 'part' ? Q.each[u.part] * S.parts[u.part] : u.all ? Q.base * (u.all - 1) : u.spring ? Q.base * u.spring * 0.5 : u.kind === 'w' ? Q.base * 0.05 + Q.tap : Q.base * 0.04; const s = u.cost / Math.max(v, 1e-9) + Math.max(0, u.cost - S.ticks) / Q.cps; if (s < b.s) b = { s, c: u.cost, f: () => G.buyUpgrade(S, u.id) }; }
    if (S.ticks < b.c || !b.f()) break; if (t - last > gap && !run0) { gap = t - last; } last = t; }
  PARTS.forEach((p, i) => { if (S.parts[i] && !seen.has(i)) { seen.add(i); log('first', p.name, `(run ${fm(t - run0)})`); } }); const c = G.calibre(S); if (c > cal) { cal = c; log('calibre', CALIBRES[c].name); }
  const h = G.hallmarks(S); if (h && !big) { big = 1; log('can finish'); } const want = Math.max(10, S.marksAll * 0.6);
  if (h >= want) { const f = G.finish(S); log(`FINISHED ${f.w.name}, +${f.g} hallmarks, run took ${fm(t - run0)}, total ${S.marksAll}`); run0 = t; cal = 0; for (;;) { const p = PERKS.filter(q => (S.perks[q.id] || 0) < q.max).sort((a, b) => G.perkCost(S, a) - G.perkCost(S, b))[0]; if (!p || !G.buyPerk(S, p.id)) break; } }
}
console.log('longest wait in the first watch', gap, 's; awards', Object.keys(S.awards).length, 'watches', S.stats.finished, 'parts', S.parts.join(' '));
