/*
 * Plays the whole career with bots standing in for players of different skill and prints how it goes.
 *   node tools/balance.mjs [runs]
 */
import { Fighter, Match, STEP } from '../js/sim.js';
import { OPPONENTS, ARENAS, opponentStats, playerStats, UPGRADES, MAX_LEVEL, upgradeCost, winCoins, PILLOWS } from '../js/data.js';
const N = +process.argv[2] || 60;
const SKILL = {
  beginner: { react: 0.55, aggro: 0.5, aim: 0.15, dodge: 0.08 },
  average: { react: 0.36, aggro: 0.55, aim: 0.4, dodge: 0.25 },
  good: { react: 0.24, aggro: 0.6, aim: 0.7, dodge: 0.45 },
};
function fight(ps, ai, i, need = 2) {
  const o = OPPONENTS[i];
  const a = new Fighter(-1, ps, { ai, superKind: 'mega' }), b = new Fighter(1, opponentStats(i), { ai: o.ai, quirk: o.quirk, superKind: o.super });
  const m = new Match(a, b, { ...ARENAS[o.league].sim, snacks: i >= 2 ? 1 : 0 });
  let time = 0; const ends = { sleep: 0, off: 0 }, rounds = [];
  while (Math.max(...m.wins) < need) {
    m.live = true;
    let t = 0;
    while (!m.over && t < 90) { m.step(STEP); t += STEP; }
    if (!m.over) { console.log('stuck', o.id, a.state, b.state, a.x, b.x); break; }
    ends[m.over.how]++; rounds.push(t); time += t + 4; m.events.length = 0; m.startRound();
  }
  return { win: m.wins[0] > m.wins[1], time, ends, rounds, a: a.stats };
}
const pct = x => String(Math.round(x * 100)).padStart(3) + '%';
for (const [name, ai] of Object.entries(SKILL)) {
  const fightsAt = OPPONENTS.map(() => 0), lv = OPPONENTS.map(() => 0); let T = 0, len = 0, nr = 0, off = 0, ends = 0, stuckAt = 0;
  for (let r = 0; r < N; r++) {
    const save = { up: {}, pillow: 'classic' }, own = new Set(['classic']); let coins = 0;
    for (let i = 0; i < 30; i++) {
      let tries = 0;
      for (;;) {
        // spend: cheapest upgrade first, pillows when affordable
        for (;;) {
          const u = UPGRADES.filter(x => (save.up[x.id] || 0) < MAX_LEVEL).sort((x, y) => (save.up[x.id] || 0) - (save.up[y.id] || 0))[0];
          const next = PILLOWS.find(p => !own.has(p.id) && p.price <= coins * 0.8);
          if (next) { coins -= next.price; own.add(next.id); save.pillow = next.id; continue; }
          if (u && upgradeCost(save.up[u.id] || 0) <= coins) { coins -= upgradeCost(save.up[u.id] || 0); save.up[u.id] = (save.up[u.id] || 0) + 1; continue; }
          break;
        }
        const f = fight(playerStats(save), ai, i); tries++; T += f.time + 12;
        len += f.rounds.reduce((x, y) => x + y, 0); nr += f.rounds.length; off += f.ends.off; ends += f.rounds.length;
        coins += Math.round(winCoins(i) * (f.win ? 1 : 0.3)) + f.a.perfect * 3;
        if (f.win) break;
        if (tries >= 25) { stuckAt++; break; }
      }
      fightsAt[i] += tries; lv[i] += Object.values(save.up).reduce((a, b) => a + b, 0);
    }
  }
  console.log(`\n${name}: career ${(T / N / 60).toFixed(0)} min, round ${(len / nr).toFixed(1)} s, falls off ${pct(off / ends)}, gave up ${stuckAt / N}`);
  console.log(' tries per opponent: ' + fightsAt.map((x, i) => (OPPONENTS[i].boss ? '*' : '') + (x / N).toFixed(1)).join(' '));
  console.log(' upgrade levels:     ' + lv.map(x => (x / N).toFixed(0)).join(' '));
}
