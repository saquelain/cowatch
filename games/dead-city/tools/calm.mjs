/* Do the bots move like people? node tools/calm.mjs [size] [rules] [level] [matches]. Counts, per living bot and minute: quick reversals of the turn, changes of the way they walk, crouching on and off. */
import fs from 'node:fs'; import { makeWorld } from '../js/world.js'; import { newMatch, step, wrap } from '../js/sim.js'; import { SIZES, SQUADS, SOLDIERS } from '../js/data.js';
const town = JSON.parse(fs.readFileSync(new URL(`../assets/map${process.env.MAP === 'harbor' ? '-harbor' : ''}/town.json`, import.meta.url))), [size = '1v1', rules = 'dm', level = 'easy', n = 8] = process.argv.slice(2), W = makeWorld(town, SIZES[size].map), c = { turn: 0, bigturn: 0, way: 0, fastway: 0, crouch: 0, fastcrouch: 0, aim: 0, jump: 0 }; let time = 0, worst = [];
for (let m = 0; m < +n; m++) {
  const sq = m & 1 ? ['iron', 'night'] : ['night', 'iron'], M = newMatch(W, { size, rules, level, seed: m * 31 + 7, side: m & 1, players: SIZES[size].teams.map((k, t) => Array.from({ length: k }, (_, i) => { const w = SQUADS[sq[t]].soldiers[(i + m) % 3]; return { who: w, name: w, gun: SOLDIERS[w].gun }; })) }), H = new Map();
  while (M.phase !== 'over' && M.t < 240) {
    step(M, 1 / 60); M.events.length = 0;
    for (const p of M.people) { if (!p.alive) { H.delete(p.id); continue; } let h = H.get(p.id); if (!h) { H.set(p.id, h = { yaw: p.yaw, dir: 0, acc: 0, wd: null, wt: 0, cr: p.crouch, ct: 0, aim: p.input.aim, g: true, marks: [] }); continue; } time += 1 / 60; h.wt += 1 / 60; h.ct += 1 / 60; const mark = k => { c[k]++; h.marks.push(M.t); };
      const d = wrap(p.yaw - h.yaw); h.yaw = p.yaw; if (Math.sign(d) === h.dir || Math.abs(d) < 1e-4) h.acc += Math.abs(d); else { if (h.acc > .06 && h.t2 && M.t - h.t2 < .4) mark(h.acc > .35 ? 'bigturn' : 'turn'); h.t2 = M.t; h.dir = Math.sign(d); h.acc = Math.abs(d); }
      const v = Math.hypot(p.vx, p.vz); if (v > .8) { const a = wrap(Math.atan2(-p.vx, -p.vz) - p.yaw), q = Math.round(a / (Math.PI / 2)) & 3; if (h.wd == null) h.wd = q; else if (q !== h.wd && Math.abs(wrap(a - h.wd * Math.PI / 2)) > 1) { mark(h.wt < .5 ? 'fastway' : 'way'); h.wd = q; h.wt = 0; } }
      if (p.crouch !== h.cr) { mark(h.ct < .8 ? 'fastcrouch' : 'crouch'); h.cr = p.crouch; h.ct = 0; } if (p.input.aim !== h.aim) { mark('aim'); h.aim = p.input.aim; } if (!p.ground && h.g) mark('jump'); h.g = p.ground;
      h.marks = h.marks.filter(t => t > M.t - 2); if (h.marks.length > 7) { worst.push([m, p.id, +M.t.toFixed(1), h.marks.length, p.bot.mode, p.bot.seen]); h.marks = []; } }
  }
}
for (const k in c) c[k] = +(c[k] / time * 60).toFixed(1); console.log(size, rules, level, (time / 60).toFixed(1), 'min', JSON.stringify(c), 'busy spells a minute', (worst.length / time * 60).toFixed(2), JSON.stringify(worst.slice(0, 5)));
