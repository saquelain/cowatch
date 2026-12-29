/* Finishes a wall: hangs the notes that are still missing, each where the marble is at the right moment. Used by the hint and by tools/solve.mjs. */
import { run, under, fits, where, heard, R, E } from './sim.js';
const REACH = 3.2; // found walls stay in the middle, so that they fit on a phone
/** T: times(song), P: pieces that hang already, i: next note, t0: when the first note sounds. Returns all pieces, or null. */
export function finish(T, P0, i0, t0, { rnd = Math.random, tries = 40, budget = 400, rounds = 6 } = {}) {
  let work = 0; const old = heard(run(P0, { until: t0 + (T[i0]?.t || 0) - .02 }).hits), had = old.length;
  const deep = (P, i) => {
    if (i === T.length) return P; if (work > budget) return null; const t = t0 + T[i].t, q = where(run(P, { until: t + .001 }).legs, t), next = i + 1 < T.length ? T[i + 1].t - T[i].t : .5, C = [];
    if (Math.abs(q.x) > REACH - R - .3) return null;
    for (let k = 0; k < tries; k++) {
      const a = (rnd() - .5) * 2.5, nx = -Math.sin(a), ny = Math.cos(a), vn = q.vx * nx + q.vy * ny; if (vn > -1.2) continue;
      const p = { ...under(q.x, q.y, a, T[i].midi), kind: T[i].kind }, ox = q.vx * .985 - (.985 + E) * vn * nx, ex = Math.abs(q.x + ox * next); if (ex > (next > .45 && k % 3 === 0 ? REACH + .5 : REACH - .5) || !fits(p, P)) continue;
      C.push([p, (ex > REACH - .5 ? 1.5 : ex * .5) + Math.abs(a) * .6 + rnd() * 1.6 + (Math.abs(ox) < 1.2 ? 1.2 : 0)]);
    }
    C.sort((a, b) => a[1] - b[1]);
    for (const [p] of C.slice(0, 7)) {
      work++; const Q = [...P, p], end = t0 + (i + 1 < T.length ? T[i + 1].t : T[i].t + .4), h = heard(run(Q, { until: end - .02 }).hits), n = had + i + 1 - i0;
      if (h.length !== n || h.some((q, j) => j < had ? Math.abs(q.t - old[j].t) > .002 : q.i !== P0.length + j - had || Math.abs(q.t - t0 - T[i0 + j - had].t) > .012)) continue; const y = deep(Q, i + 1); if (y) return y; if (work > budget) return null;
    } return null;
  };
  for (let k = 0; k < rounds; k++) { work = 0; const y = deep(P0, i0); if (y) return y; } return null;
}
