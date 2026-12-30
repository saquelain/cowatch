// node tools/solve.mjs [song|all] [seed] : builds each song by itself, with a real bouncing marble, and scores it. Proves that every song can be done. OUT=file writes the walls.
import { run, times, judge } from '../js/sim.js'; import { SONGS, LONG } from '../js/songs.js'; import { TUNES, FEASTS, longer } from '../js/daily.js'; import { finish } from '../js/solver.js'; import fs from 'fs';
let s = +(process.argv[3] || 1), all = {}; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, which = process.argv[2] || 'all';
const DAYS = [...TUNES, ...Object.values(FEASTS)];
for (const g of [...SONGS, ...LONG, ...DAYS, ...DAYS.map(longer)]) { if (which !== 'all' && which !== g.id) continue; const t0 = Date.now(), P = finish(times(g), [], 0, .45, { rnd, budget: 1200, rounds: 80 }); if (!P) { console.log(g.id, 'NO'); process.exitCode = 1; continue; }
  const r = run(P, { until: 40, floor: Math.min(...P.map(p => p.y)) - 4 }), J = judge(g, r.hits, P), V = r.hits.map(h => h.v); all[g.id] = P.map(p => [+p.x.toFixed(9), +p.y.toFixed(9), +p.a.toFixed(9), p.midi, p.kind]);
  if (J.points < 990) process.exitCode = 1; console.log(g.id.padEnd(9), 'points', J.points, 'extra', J.extra, 'notes', P.length, 'deep', (-Math.min(...P.map(p => p.y))).toFixed(1), 'm, hits up to', Math.max(...V).toFixed(1), 'm/s', Date.now() - t0, 'ms'); }
if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(all));
