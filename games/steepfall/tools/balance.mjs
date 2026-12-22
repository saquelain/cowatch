/* A bot skis many runs: node tools/balance.mjs [runs]. Shows how far each kind of player gets. */
import { bot, newRun, step } from '../js/sim.js';
const N = +(process.argv[2] || 60), q = (l, p) => l.sort((a, b) => a - b)[Math.floor(l.length * p)] | 0;
for (const [name, skill, gear] of [['beginner', 0.15, 0], ['average', 0.5, 0], ['average, half gear', 0.5, 3], ['good', 0.8, 1], ['good, full gear', 0.85, 5]]) {
  const d = [], t = [], c = [], st = [], f = [], v = [], why = {}, a = []; for (let i = 0; i < N; i++) { const R = newRun(1000 + i, { gear: { wax: gear, edge: gear, legs: gear, reach: gear, airbag: gear > 3 ? 1 : 0 } }), B = {}; let vs = 0, n = 0; while (!R.over && R.t < 600) { const [u, j] = bot(R, B, 1 / 60, skill); step(R, 1 / 60, u, j); for (const e of R.events) if (e.k === 'crash') why[e.why] = (why[e.why] || 0) + 1; R.events.length = 0; vs += R.v; n++; if (!isFinite(R.x + R.y + R.v)) throw 'nan'; } d.push(R.s); t.push(R.t); c.push(R.crashes); st.push(R.style); f.push(R.flags); v.push(vs / n * 3.6); a.push(R.airBest * 10); }
  console.log(name.padEnd(20), 'metres', q(d, 0.2), q(d, 0.5), q(d, 0.8), ' seconds', q(t, 0.2), q(t, 0.5), q(t, 0.8), ' crashes', q(c, 0.5), ' style', q(st, 0.5), ' flags', q(f, 0.5), ' km/h', q(v, 0.5), ' air', q(a, 0.5) / 10, JSON.stringify(why));
}
