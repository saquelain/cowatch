// hvault.mjs [town.json]: where one can climb over something: top .45 to 1.35 m over the feet, 1.15 m of free height above it, at most .9 m thick, free floor behind
import fs from 'node:fs'; const { makeWorld } = await import(process.env.WORLD || './sim/js/world.js'), J = JSON.parse(fs.readFileSync(process.argv[2] || 'pack/town.json')), W = makeWorld(J, '3v3'), P = J.nav.nodes, by = {}; let n = 0;
for (let i = 0; i < P.length; i += 3) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
  const [x, y, z] = P.slice(i, i + 3); let c = -1, d = 0; for (d = .1; d < .7 && c < 0; d += .1) c = W.block(x + dx * d, y + .37, z + dz * d, .3, 1.2); if (c < 0) continue; const t = W.top(c) - y; if (t < .45 || t > 1.35 || W.block(x + dx * d, y + t + .02, z + dz * d, .2, 1.13) >= 0) continue;
  for (let e = d; e < d + 1.7; e += .1) if (W.block(x + dx * e, y + .05, z + dz * e, .3, 1.7) < 0) { const f = W.block(x + dx * e, y - .4, z + dz * e, .2, .38) >= 0 || y < .4; const k = (W.list[c].name || W.list[c].surface).replace(/^prop-/, '') + (f ? '' : ' (drop behind)'); by[k] = (by[k] || 0) + 1; n++; break; }
}
console.log('places to climb over', n, by);
