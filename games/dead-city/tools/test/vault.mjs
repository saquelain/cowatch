/* node tools/test/vault.mjs : every place that can be vaulted, and what happens there */
import fs from 'node:fs'; import { makeWorld } from '../../js/world.js'; import { SIZES } from '../../js/data.js'; import { newMatch, step } from '../../js/sim.js';
const town = JSON.parse(fs.readFileSync(new URL(process.argv[2] || '../../assets/map/town.json', import.meta.url))), P = (who, human = 1) => ({ who, name: who, gun: 'ar', human });
for (const size of ['1v1', '3v3']) {
  const t0 = performance.now(), W = makeWorld(town, SIZES[size].map), ms = performance.now() - t0, M = newMatch(W, { size, rules: 'dm', players: [[P('ghost')], [P('vex')]] }); while (M.phase !== 'live') step(M, 1 / 60);
  const p = M.people[0], got = new Map(), bad = []; let tries = 0, done = 0, shut = 0; M.people[1].x = 500; const far = W.zone;
  for (let i = 0; i < W.points; i++) for (let a = 0; a < 8; a++) {
    const [x, y, z] = W.point(i), yaw = a * Math.PI / 4, l = W.ledge(x, y, z, yaw); if (!l) continue; if (l.shut) { shut++; continue; } tries++; const k = `${far(x, y + .5, z)?.name || ''} -> ${far(l.x, l.floor + .5, l.z)?.name || ''} height ${l.h.toFixed(2)} drop ${(y - l.floor).toFixed(1)}`; got.set(k, (got.get(k) || 0) + 1);
    Object.assign(p, { x, y, z, vx: 0, vy: 0, vz: 0, ground: true, vault: null, h: 1.8, crouch: false, eye: 1.66, act: '', slide: 0, alive: true, hp: 100, step: 0 }); Object.assign(p.input, { yaw, pitch: 0, f: 0, s: 0, jump: true }); M.clock = 300; let hit = 0, t = 0, why;
    for (; t < 200; t++) { step(M, 1 / 60); const v = p.vault; if (v ? W.block(p.x, p.y + .5, p.z, .18, .55) >= 0 : W.block(p.x, p.y + .02, p.z, .3, p.h - .04) >= 0) { hit++; why ||= [v ? 'over' : 'after', v ? +(v.t / v.T).toFixed(2) : 0, W.list[W.block(p.x, p.y + (v ? .5 : .02), p.z, v ? .18 : .3, v ? .55 : p.h - .04)].name]; } if (!p.vault && p.ground && t > 10) break; }
    if (Math.abs(p.y - l.floor) > .05 || Math.hypot(p.x - l.x, p.z - l.z) > 1.8 || hit > 0 || !isFinite(p.x)) bad.push([k, [x, y, z, a], 'ended', [p.x, p.y, p.z].map(v => +v.toFixed(2)), 'wanted', l.floor, 'inside', hit, why, +l.face.toFixed(2), +l.thick.toFixed(2), +l.len.toFixed(2)]); else done++;
  }
  console.log(size, `world ready in ${ms.toFixed(0)} ms, ${W.leaps} vault links for bots, ${tries} tries, ${done} good, ${shut} refused because that part is closed`); if (size === '3v3') console.log([...got].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} x ${k}`).join('\n')); console.log(bad.slice(0, 8).map(b => JSON.stringify(b)).join('\n'));
}
