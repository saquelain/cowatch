/* node tools/test/stairs.mjs : someone on each stair, someone below. Nobody may see or shoot through the steps. */
import fs from 'node:fs'; import { makeWorld } from '../../js/world.js'; import { SIZES } from '../../js/data.js';
const t = JSON.parse(fs.readFileSync(new URL(`../../assets/map${process.env.MAP === 'harbor' ? '-harbor' : ''}/town.json`, import.meta.url))), W = makeWorld(t, SIZES['3v3'].map), steps = t.colliders.filter(c => c.kind === 'step');
const inside = (c, a, b) => { let t0 = 0, t1 = 1; for (let k = 0; k < 3; k++) { const d = b[k] - a[k]; if (Math.abs(d) < 1e-9) { if (a[k] < c.min[k] || a[k] > c.max[k]) return 0; continue; } let p = (c.min[k] - a[k]) / d, q = (c.max[k] - a[k]) / d; if (p > q) [p, q] = [q, p]; t0 = Math.max(t0, p); t1 = Math.min(t1, q); } return Math.max(0, t1 - t0); };
let hidden = 0, bad = 0, free = 0, open = 0;
for (const s of steps) { const x = (s.min[0] + s.max[0]) / 2, z = (s.min[2] + s.max[2]) / 2, y = s.max[1]; for (let i = 0; i < W.points; i++) { const [a, b, c] = W.point(i), d = Math.hypot(a - x, c - z); if (b > y - .5 || d > 9) continue; for (const h of [.35, .9, 1.35, 1.66]) { const A = [a, b + 1.66, c], B = [x, y + h, z], through = steps.some(q => inside(q, A, B) * Math.hypot(d, B[1] - A[1]) > .1), sees = W.sees(...A, ...B); if (through) { hidden++; if (sees) bad++; } else { free++; if (sees) open++; } } } }
console.log('stairs in the way', hidden, 'times, seen or shot through them', bad, '| stairs not in the way', free, 'times, of these open', open);
if (bad) process.exitCode = 1;
