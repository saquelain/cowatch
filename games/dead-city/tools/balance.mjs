/* Plays matches without graphics: node tools/balance.mjs [size] [rules] [level] [matches]. The first player of team 0 is "you", played by a bot of the level YOU (env, default normal). */
import fs from 'node:fs'; import { makeWorld } from '../js/world.js'; import { newMatch, step } from '../js/sim.js'; import { SIZES, SQUADS, SOLDIERS, LEVELS, GUNS } from '../js/data.js';
const town = JSON.parse(fs.readFileSync(new URL('../assets/map/town.json', import.meta.url))), [size = '3v3', rules = 'dm', level = 'normal', n = 20] = process.argv.slice(2), you = LEVELS[process.env.YOU || 'normal'];
const W = makeWorld(town, SIZES[size].map), win = [0, 0, 0], len = [], how = {}, life = [], dist = [], T0 = Date.now(), mine = { k: 0, d: 0 }; let vaults = 0, jumps = 0; let ticks = 0, kills = 0, heads = 0, out = 0, slow = 0, still = 0, moving = 0;
for (let m = 0; m < +n; m++) {
  const sq = m & 1 ? ['iron', 'night'] : ['night', 'iron'], players = SIZES[size].teams.map((c, t) => Array.from({ length: c }, (_, i) => { const w = SQUADS[sq[t]].soldiers[(i + m) % 3]; return { who: w, name: SOLDIERS[w].name, gun: process.env.GUN && !t && !i ? process.env.GUN : SOLDIERS[w].gun, level: !t && !i ? you : undefined }; }));
  const M = newMatch(W, { size, rules, level, players, seed: m * 77 + 5, side: m >> 1 & 1 }), born = new Map();
  while (M.phase !== 'over' && M.t < 1500) {
    const t = performance.now(); step(M, 1 / 60); slow = Math.max(slow, performance.now() - t); ticks++;
    for (const p of M.people) { if (!p.alive) continue; if (!isFinite(p.x + p.y + p.z + p.yaw)) throw new Error('NaN'); if (Math.abs(p.x) > 29.5 || Math.abs(p.z) > 18.5 || p.y > 5.5 || p.y < -.01) out++; if (M.phase === 'live') { moving++; if (Math.hypot(p.vx, p.vz) < .3) still++; } }
    for (const e of M.events) { if (e.type === 'vault') vaults++; if (e.type === 'jump') jumps++; if (e.type === 'spawn') born.set(e.id, M.t); if (e.type === 'kill') { kills++; heads += e.head ? 1 : 0; how[e.how] = (how[e.how] || 0) + 1; life.push(M.t - born.get(e.id)); if (e.by >= 0) { const a = M.people[e.by], b = M.people[e.id]; dist.push(Math.hypot(a.x - b.x, a.z - b.z)); } } } M.events.length = 0;
  }
  win[M.over ?? 2]++; len.push(M.t); mine.k += M.people[0].kills; mine.d += M.people[0].deaths; if (process.env.V) console.log(M.over, M.score.map(Math.round), M.t.toFixed(0) + 's', M.people.map(p => `${p.who}(${p.primary}) ${p.kills}/${p.deaths}`).join('  '));
}
const med = a => a.sort((x, y) => x - y)[a.length >> 1]; console.log(`${size} ${rules} ${level}: wins ${win}, ${med(len)?.toFixed(0)} s a match, ${(kills / (len.reduce((a, b) => a + b, 0) / 60)).toFixed(1)} kills a minute, ${vaults} vaults, ${jumps} jumps, life ${med(life)?.toFixed(1)} s, distance ${med(dist)?.toFixed(1)} m, heads ${(heads / kills * 100).toFixed(0)} %, you ${mine.k}/${mine.d}, standing ${(still / moving * 100).toFixed(0)} %, outside ${out}, step ${((Date.now() - T0) / ticks).toFixed(3)} ms, slowest ${slow.toFixed(1)}`, how);
