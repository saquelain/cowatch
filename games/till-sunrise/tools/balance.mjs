/* Rides many nights with test riders of different skill: node tools/balance.mjs [skill ...] */
import { bot, newRun, step } from '../js/sim.js';
import { clock } from '../js/road.js';
const skills = process.argv.slice(2).map(Number), T0 = Date.now(), med = a => a.sort((x, y) => x - y)[a.length >> 1];
for (const lv of process.env.LV ? [+process.env.LV] : [0, 3, 8]) for (const k of skills.length ? skills : [0.3, 0.6, 0.85, 1]) {
  const o = { s: [], t: [], cash: [], close: [], falls: [] }; let fin = 0, n = 0; const parts = { engine: lv, tyres: lv, brakes: lv, nerve: lv, armour: lv >= 8 ? 3 : lv >= 3 ? 1 : 0, reach: Math.min(5, lv) };
  for (let i = 0; i < 14; i++) { const R = newRun(i + 1, { parts }), B = {}; while (!R.over && R.t < 900) { const [u, q] = bot(R, B, 1 / 60, k); step(R, 1 / 60, u, q); R.events.length = 0; if (!isFinite(R.x + R.s + R.v)) throw new Error('NaN'); } n++; if (R.over === 'finish') fin++; o.s.push(R.s); o.t.push(R.t); o.cash.push(R.cash); o.close.push(R.close); o.falls.push(R.falls); }
  console.log(`parts ${lv} skill ${k}: gets to ${clock(med(o.s))} in ${med(o.t).toFixed(0)} s, $${med(o.cash)}, ${med(o.close)} close, sunrise ${fin}/${n}`);
}
console.log((Date.now() - T0) / 1000, 's');
