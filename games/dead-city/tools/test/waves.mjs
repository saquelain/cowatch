/* Plays evenings against the dead without graphics: node tools/test/waves.mjs [people 1-6] [level] [evenings] [seed]. Everybody is a bot; person 0 counts as the player and buys. MAP=harbor, YOU=easy|normal|hard, LAST=wave to stop at. */
import fs from 'node:fs'; import { makeWorld } from '../../js/world.js'; import { newMatch, step } from '../../js/sim.js'; import { buy, price } from '../../js/horde.js'; import { SOLDIERS, LEVELS, botGun } from '../../js/data.js';
const town = JSON.parse(fs.readFileSync(new URL(`../../assets/map${process.env.MAP === 'harbor' ? '-harbor' : ''}/town.json`, import.meta.url))), [n = 1, level = 'normal', games = 3, seed0 = 1] = process.argv.slice(2), last = +(process.env.LAST || 14), T0 = Date.now(), W = makeWorld(town, '3v3'), tW = Date.now() - T0;
for (let g = 0; g < +games; g++) {
  const who = Object.keys(SOLDIERS), M = newMatch(W, { size: 'z' + n, rules: 'waves', level, seed: +seed0 + g * 77, players: [who.slice(0, +n).map((w, i) => ({ who: w, name: w, gun: i ? botGun(w, true) : process.env.GUN || 'ar', human: !i, level: i ? undefined : LEVELS[process.env.YOU || 'normal'] })), []] }); M.fast = true; const me = M.people[0]; me.auto_ = true;
  const c = {}, times = [], t0 = Date.now(); let ticks = 0, worst = 0, bad = 0, wave0 = 0, most = 0; const add = k => c[k] = (c[k] || 0) + 1;
  while (M.phase !== 'over' && M.t < 2400 && M.horde.wave <= last) {
    const a = performance.now(); step(M, 1 / 30); const d = performance.now() - a; if (d > worst) worst = d; ticks++; most = Math.max(most, M.zeds.length);
    for (const e of M.events) { add(e.type === 'zdead' ? 'dead ' + e.kind : e.type); if (e.type === 'wave') { wave0 = M.t; } if (e.type === 'calm') times.push(Math.round(M.t - wave0)); if (e.type === 'calm' || e.type === 'wave') for (const id of ['ammo', 'power', 'vest', 'wind', 'nades']) if (e.type === 'calm' && price(me, id) && me.cash >= price(me, id)) buy(M, me, id); } M.events.length = 0;
    if (me.guns[0].spare + me.guns[0].mag < 40) buy(M, me, 'ammo');
    for (const z of M.zeds) if (z.state !== 'leap' && z.state !== 'rise') { if (W.block(z.x, z.y + .02, z.z, .28, 1.7) >= 0 || !Number.isFinite(z.x + z.y + z.z)) bad++; }
  }
  console.log(`people ${n} ${level}: wave ${M.horde.wave}, ${Math.round(M.t)} s, kills ${M.people.map(p => p.kills).join('/')} falls ${M.people.map(p => p.falls).join('/')} revives ${M.people.map(p => p.revives).join('/')} cash ${me.cash} power ${me.power}, waves took ${times.join(' ')} s; most at once ${most}; in walls ${bad}; ${(1000 * (Date.now() - t0) / ticks | 0)} us/step worst ${worst.toFixed(1)} ms`); if (!g || process.env.V) console.log('  ', JSON.stringify(c));
} console.log('world', tW, 'ms');
