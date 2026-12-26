/* The town as numbers: boxes that stop people and bullets, lines of sight, and the walking grid. No graphics in here. */
const CELL = 2, WAIST = .95, WIDE = .75, REACH = 2.25, HIGHEST = 5.2; // REACH: how high the hands get with both boots on the ground

const clampi = (v, n) => v < 0 ? 0 : v >= n ? n - 1 : v;

export function makeWorld(town, mode) {
  const X0 = Math.floor((town.bounds.min[0] - 3) / CELL) * CELL, Z0 = Math.floor((town.bounds.min[2] - 3) / CELL) * CELL, NX = Math.ceil((town.bounds.max[0] + 3 - X0) / CELL), NZ = Math.ceil((town.bounds.max[2] + 3 - Z0) / CELL), HX = X0 + NX * CELL, HZ = Z0 + NZ * CELL;
  const M = town.modes[mode], closed = new Set(M.gatesClosed), list = town.colliders.concat(town.gates.filter(g => closed.has(g.name)), M.clips || []);
  const n = list.length, B = new Float32Array(n * 6), shot = new Uint8Array(n), grid = Array.from({ length: NX * NZ }, () => []), stamp = new Uint32Array(n); let tick = 0;
  list.forEach((c, i) => {
    B.set(c.min, i * 6); B.set(c.max, i * 6 + 3); shot[i] = c.kind === 'solid' || c.kind === 'gate' || c.kind === 'step' ? 1 : 0;   // stairs are solid stone; railings and people-only walls let bullets through
    for (let x = clampi(Math.floor((c.min[0] - X0 - .4) / CELL), NX); x <= clampi(Math.floor((c.max[0] - X0 + .4) / CELL), NX); x++) for (let z = clampi(Math.floor((c.min[2] - Z0 - .4) / CELL), NZ); z <= clampi(Math.floor((c.max[2] - Z0 + .4) / CELL), NZ); z++) grid[z * NX + x].push(i);
  });

  /** Number of the first box that a standing cylinder-like block touches, or -1. */
  function block(x, y, z, r, h) {
    const c = grid[clampi(Math.floor((z - Z0) / CELL), NZ) * NX + clampi(Math.floor((x - X0) / CELL), NX)], y1 = y + h - 1e-4, y0 = y + 1e-4;
    for (let k = 0; k < c.length; k++) { const o = c[k] * 6; if (x + r > B[o] && x - r < B[o + 3] && z + r > B[o + 2] && z - r < B[o + 5] && y1 > B[o + 1] && y0 < B[o + 4]) return c[k]; }
    return -1;
  }
  const top = i => B[i * 6 + 4], bottom = i => B[i * 6 + 1];

  /** Straight line through the town. Fills `ray` and returns the distance to the first thing that stops a bullet. */
  const ray = { d: 0, box: -1, axis: 0, sign: 0 };
  function cast(ox, oy, oz, dx, dy, dz, max) {
    let best = max, box = -1, axis = 1, sign = 1;
    if (dy < 0) { const t = -oy / dy; if (t < best) { best = t; box = -2; } }
    const ix = 1 / (dx || -1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || -1e-9); tick++; // -1e-9: the same side as sx and sz below
    let gx = clampi(Math.floor((ox - X0) / CELL), NX), gz = clampi(Math.floor((oz - Z0) / CELL), NZ);
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, tx = Math.abs(CELL * ix), tz = Math.abs(CELL * iz);
    let nx = ((X0 + (gx + (dx > 0 ? 1 : 0)) * CELL) - ox) * ix, nz = ((Z0 + (gz + (dz > 0 ? 1 : 0)) * CELL) - oz) * iz, t0 = 0;
    for (;;) {
      const c = grid[gz * NX + gx];
      for (let k = 0; k < c.length; k++) {
        const i = c[k]; if (stamp[i] === tick || !shot[i]) continue; stamp[i] = tick; const o = i * 6;
        let a = (B[o] - ox) * ix, b = (B[o + 3] - ox) * ix, lo = Math.min(a, b), hi = Math.max(a, b), ax = 0;
        a = (B[o + 1] - oy) * iy; b = (B[o + 4] - oy) * iy; let l = Math.min(a, b), h = Math.max(a, b); if (l > lo) { lo = l; ax = 1; } if (h < hi) hi = h;
        a = (B[o + 2] - oz) * iz; b = (B[o + 5] - oz) * iz; l = Math.min(a, b); h = Math.max(a, b); if (l > lo) { lo = l; ax = 2; } if (h < hi) hi = h;
        if (hi >= lo && lo > 0 && lo < best) { best = lo; box = i; axis = ax; sign = ax === 0 ? -sx : ax === 1 ? (dy > 0 ? -1 : 1) : -sz; }
      }
      t0 = Math.min(nx, nz); if (t0 > best) break;
      if (nx < nz) { gx += sx; nx += tx; if (gx < 0 || gx >= NX) break; } else { gz += sz; nz += tz; if (gz < 0 || gz >= NZ) break; }
    }
    ray.d = best; ray.box = box; ray.axis = axis; ray.sign = sign; return best;
  }
  const sees = (ax, ay, az, bx, by, bz) => { const x = bx - ax, y = by - ay, z = bz - az, l = Math.hypot(x, y, z); return l < .01 || cast(ax, ay, az, x / l, y / l, z / l, l) >= l - .001; };

  // ---- walking grid -----------------------------------------------------------------------------
  const P = town.nav.nodes.slice(), count = P.length / 3, S = town.nav.cell, key = (x, z) => (Math.round(x / S) + 200) * 1000 + Math.round(z / S) + 200, at = new Map(), adj = Array.from({ length: count }, () => []), r = town.player.radius;
  const open = i => { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; for (const g of town.gates) if (closed.has(g.name) && x > g.min[0] - r && x < g.max[0] + r && z > g.min[2] - r && z < g.max[2] + r && y < g.max[1] && y + 1.8 > g.min[1]) return false; return true; };
  const ok = Uint8Array.from({ length: count }, (_, i) => open(i) ? 1 : 0);
  const link = (a, b) => { if (ok[a] && ok[b]) adj[a].push(b, Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2])); };
  for (let i = 0; i < town.nav.links.length; i += 2) { link(town.nav.links[i], town.nav.links[i + 1]); link(town.nav.links[i + 1], town.nav.links[i]); }
  for (let i = 0; i < town.nav.drops.length; i += 2) link(town.nav.drops[i], town.nav.drops[i + 1]);
  // only the part you can walk to from the starting points (in 1v1 the yards are shut)
  const reach = new Array(count).fill(0);
  for (let i = 0; i < count; i++) if (ok[i]) { const k = key(P[i * 3], P[i * 3 + 2]); (at.get(k) || at.set(k, []).get(k)).push(i); }
  function near(x, y, z) {
    let b = -1, d = 1e9;
    for (let q = 0; q <= 4 && b < 0; q++) for (let i = -q; i <= q; i++) for (let j = -q; j <= q; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== q) continue; const c = at.get(key(x + i * S, z + j * S)); if (c) for (const k of c) { const e = (P[k * 3] - x) ** 2 + 6 * (P[k * 3 + 1] - y) ** 2 + (P[k * 3 + 2] - z) ** 2; if (e < d && Math.abs(P[k * 3 + 1] - y) < (k < count ? 1.4 : .6) && (!any || reach[k])) { d = e; b = k; } } }
    return b;
  }
  let any = false;
  { const s = M.spawns.A[0], q = [near(s.x, s.y, s.z)]; reach[q[0]] = 1; while (q.length) { const i = q.pop(); for (let k = 0; k < adj[i].length; k += 2) if (!reach[adj[i][k]]) { reach[adj[i][k]] = 1; q.push(adj[i][k]); } } any = true; }

  // ---- vaulting: window sills, railings, low walls; climbing: crates, wagons ------------------------------------------------
  /** What is in front of someone at x, y, z looking along yaw, if it can be vaulted: how high, where the hand goes, where the feet land.
   *  Only what reaches the waist, and window sills a little lower: the rest is jumped over (`low` finds those places too, for the bots).
   *  What is wider than WIDE and has room to stand on is climbed instead: then `climb` is set and the feet land on top. */
  function ledge(x, y, z, yaw, low = false, air = false) { return !air && over(x, y, z, yaw, low) || (low ? null : grab(x, y, z, yaw, air ? .35 : 1.3)); }
  function over(x, y, z, yaw, low) {
    const dx = -Math.sin(yaw), dz = -Math.cos(yaw); let c = -1, s = .3; for (; s < 1.06; s += .05) if ((c = block(x + dx * s, y + .42, z + dz * s, .03, .9)) >= 0) break; if (c < 0) return null;
    const b = list[c], t = b.max[1], h = t - y; if (h < (low ? .42 : .8) || h > 1.4 || b.kind === 'gate' || b.kind === 'clip') return null;
    // straight across, not at a slant: over the side that was met first
    const px = x + dx * (s - .05), pz = z + dz * (s - .05), ox = px + .03 <= b.min[0] || px - .03 >= b.max[0], oz = pz + .03 <= b.min[2] || pz - .03 >= b.max[2], alongX = ox && oz ? Math.abs(dx) > Math.abs(dz) : ox, d = alongX ? dx : dz; if (Math.abs(d) < .6) return null;
    const nx = alongX ? Math.sign(d) : 0, nz = alongX ? 0 : Math.sign(d), face = Math.max(0, alongX ? (nx > 0 ? b.min[0] - x : x - b.max[0]) : (nz > 0 ? b.min[2] - z : z - b.max[2]));
    if (!low && h < WAIST - .005 && block(x + nx * (face + .06), t + 1.1, z + nz * (face + .06), .04, .75) < 0) return null; // a window has a frame above, there is no jumping through it
    if (!low && h >= WAIST - .005) { // how far does the top go on, and is there room to stand?
      let wide = .1; while (wide < 1.2 && block(x + nx * (face + wide), t - .2, z + nz * (face + wide), .03, .18) >= 0 && block(x + nx * (face + wide), t + .02, z + nz * (face + wide), .03, 1.6) < 0) wide += .05;
      const k = face + Math.max(.36, Math.min(.42, wide / 2)), qx = x + nx * k, qz = z + nz * k; let clear = true; for (let e = 0; clear && e < face - .3; e += .1) clear = block(x + nx * e, y + .5, z + nz * e, .16, .9) < 0;
      if (wide > WIDE && clear && block(qx, t + .01, qz, r, 1.8) < 0) return { climb: true, x: qx, y: t, z: qz, floor: t, node: -1, top: t, h, nx, nz, face, thick: wide, len: k, hand: [x + nx * (face + .1) + nz * .29, t, z + nz * (face + .1) - nx * .29], surface: b.surface };
    }
    for (const side of [0, .1, -.1, .2, -.2, .3, -.3, .4, -.4, .5, -.5]) { // a narrow window: shift to its middle
      const sx = x + Math.abs(nz) * side, sz = z + Math.abs(nx) * side; let thick = 0, ok = true;
      for (let k = face - .28; ok && k < face + 1.3; k += .05) {
        const qx = sx + nx * k, qz = sz + nz * k; if (block(qx, t + .01, qz, .23, 1.12) >= 0) { ok = false; break; }
        if (k > face + .05 && !thick && block(qx, t - .3, qz, .03, .28) < 0) thick = k - face; if (k < face + .4 || !thick || block(qx, t - .42, qz, r, 1.2) >= 0) continue;
        let q = t - .42, under; while (q > 0 && (under = block(qx, q - .05, qz, r, 1.2)) < 0) q -= .05; q = q <= .001 ? 0 : Math.max(0, under >= 0 ? top(under) : 0); if (block(qx, q, qz, r, 1.2) >= 0) { ok = false; break; }
        const end = Math.max(q, t - 1); if (block(qx, end, qz, r, 1.2) >= 0) { ok = false; break; }
        let n = -1, e = .8 ** 2; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const m of at.get(key(qx + i * S, qz + j * S)) || []) { const g = (P[m * 3] - qx) ** 2 + (P[m * 3 + 2] - qz) ** 2; if (Math.abs(P[m * 3 + 1] - q) < .45 && g < e) { e = g; n = m; } }
        if (n < 0 || !reach[n]) return null; // nowhere to stand, or a part that is closed in this match
        return { x: qx, y: end, z: qz, floor: q, node: n, top: t, h, nx, nz, face, thick, len: k, hand: [sx + nx * (face + Math.min(.26, thick * .7)) + nz * .3, t, sz + nz * (face + Math.min(.26, thick * .7)) - nx * .3], surface: b.surface };
      }
    }
    return null;
  }
  /** Something higher that the hands can still hold on to, from the ground or in a jump: the place on top. */
  function grab(x, y, z, yaw, least) {
    const dx = -Math.sin(yaw), dz = -Math.cos(yaw); let c = -1, s = .3; for (; s < 1.01; s += .05) if ((c = block(x + dx * s, y + .3, z + dz * s, .03, 1.9)) >= 0) break; if (c < 0) return null;
    const b = list[c], px = x + dx * (s - .05), pz = z + dz * (s - .05), ox = px + .03 <= b.min[0] || px - .03 >= b.max[0], oz = pz + .03 <= b.min[2] || pz - .03 >= b.max[2], alongX = ox && oz ? Math.abs(dx) > Math.abs(dz) : ox, d = alongX ? dx : dz; if (Math.abs(d) < .6) return null;
    const nx = alongX ? Math.sign(d) : 0, nz = alongX ? 0 : Math.sign(d), face = Math.max(0, alongX ? (nx > 0 ? b.min[0] - x : x - b.max[0]) : (nz > 0 ? b.min[2] - z : z - b.max[2])), on = k => [x + nx * k, z + nz * k];
    let i = c, t = 0; const e = on(face + .1); for (let n = 0; n < 9 && i >= 0; n++) { if (list[i].kind === 'gate' || list[i].kind === 'clip') return null; t = top(i); if (t - y > REACH) return null; i = block(e[0], t + .02, e[1], .03, .4); }
    const h = t - y; if (i >= 0 || h < least || t > HIGHEST) return null;
    let wide = .1; for (; wide < 1.2; wide += .05) { const q = on(face + wide); if (block(q[0], t - .2, q[1], .03, .18) < 0 || block(q[0], t + .02, q[1], .03, 1.1) >= 0) break; } if (wide < .3) return null;
    const k = face + Math.max(.15, Math.min(.42, wide / 2)), q = on(k), a = on(Math.max(0, face - .3)); if (block(q[0], t + .01, q[1], r, 1.2) >= 0 || block(a[0], y + .5, a[1], .16, h + .6) >= 0) return null;
    return { climb: true, tall: h > 1.45, x: q[0], y: t, z: q[1], floor: t, node: -1, top: t, h, nx, nz, face, thick: wide, len: k, hand: [x + nx * (face + .1) + nz * .29, t, z + nz * (face + .1) - nx * .29], surface: b.surface };
  }
  const leaps = new Map();
  for (let i = 0; i < count; i++) if (reach[i]) for (let k = 0; k < 4; k++) { const l = ledge(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], k * Math.PI / 2, true); if (l && l.node !== i && l.face < .75) { adj[i].push(l.node, 2 + Math.hypot(P[i * 3] - P[l.node * 3], P[i * 3 + 2] - P[l.node * 3 + 2]) * 1.4); leaps.set(i * 1e6 + l.node, [k * Math.PI / 2, 0]); } }

  // tops of crates, wagons, containers and huts: more walking grid that is only reached by climbing (the bots use it)
  const tops = [], stand = (x, y, z) => block(x, y - .1, z, .05, .09) >= 0 && block(x, y + .01, z, r, 1.8) < 0, find = (x, y, z) => { for (const m of at.get(key(x, z)) || []) if (Math.abs(P[m * 3 + 1] - y) < .25) return m; return -1; };
  function lay(x, y, z) { // the whole top around x, z
    const n0 = P.length / 3, add = (x, z) => { const i = P.length / 3, k = key(x, z); P.push(x, y, z); adj.push([]); reach.push(1); (at.get(k) || at.set(k, []).get(k)).push(i); return i; }, q = [add(x, z)];
    while (q.length) { const i = q.pop(), a = P[i * 3], b = P[i * 3 + 2]; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { if (!u && !v) continue; const c = a + u * S, d = b + v * S, m = (a + c) / 2, n = (b + d) / 2; if (!stand(c, y, d) || block(m, y - .1, n, .05, .09) < 0 || block(m, y + .01, n, r, 1.8) >= 0) continue; let j = find(c, y, d); if (j < 0) q.push(j = add(c, d)); adj[i].push(j, S * Math.hypot(u, v)); if (j < count) adj[j].push(i, S * Math.hypot(u, v)); } }
    return n0;
  }
  for (let i = 0; i < P.length / 3; i++) if (reach[i]) for (let k = 0; k < 4; k++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], yaw = k * Math.PI / 2; let l = ledge(x, y, z, yaw), hop = 1; if (!l) { l = ledge(x, y + .8, z, yaw, false, true); hop = 2; } if (!l || !l.climb || l.face > .75) continue;
    let j = -1; for (let e = 1; e < 5 && j < 0; e++) { const a = x + l.nx * e * S, b = z + l.nz * e * S; if ((a - x) * l.nx + (b - z) * l.nz < l.face + .1) continue; if (!stand(a, l.top, b)) { if (e > 2) break; continue; } j = find(a, l.top, b); if (j < 0) j = lay(a, l.top, b); }
    if (j >= 0 && j !== i && !leaps.has(i * 1e6 + j)) { adj[i].push(j, hop > 1 ? 9 : l.tall ? 7 : 5); leaps.set(i * 1e6 + j, [yaw, hop]); }
  }
  for (let i = count; i < P.length / 3; i++) { // and down again over the edge
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; tops.push(i);
    for (let k = 0; k < 4; k++) { const nx = [0, -1, 0, 1][k], nz = [-1, 0, 1, 0][k]; for (let e = 1; e < 4; e++) {
      const a = x + nx * e * S, b = z + nz * e * S; if (block(a, y + .01, b, r, 1.8) >= 0) break; if (block(a, y - .1, b, r, .09) >= 0) continue;
      let q = y; while (q > 0 && block(a, q - .1, b, r, 1.8) < 0) q -= .1; const j = find(a, Math.max(0, q), b); if (j >= 0 && reach[j]) adj[i].push(j, e * S + (y - q) * .8); break; } }
  }

  const all = P.length / 3, G = new Float32Array(all), from = new Int32Array(all), seen = new Uint32Array(all), hf = [], hi = []; let turn = 0;
  const push = (f, i) => { let k = hf.length; hf.push(f); hi.push(i); while (k) { const p = k - 1 >> 1; if (hf[p] <= f) break; hf[k] = hf[p]; hi[k] = hi[p]; k = p; } hf[k] = f; hi[k] = i; };
  const pop = () => { const r = hi[0], f = hf.pop(), i = hi.pop(), n = hf.length; if (n) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= n) break; if (c + 1 < n && hf[c + 1] < hf[c]) c++; if (f <= hf[c]) break; hf[k] = hf[c]; hi[k] = hi[c]; k = c; } hf[k] = f; hi[k] = i; } return r; };
  /** Way from a to b as a list of points: x, y, z, then which way to face and how to get up there (0 over, 1 Space, 2 Space twice), and if it is a roof. `taste` makes different walkers like different streets. */
  function path(ax, ay, az, bx, by, bz, taste = 0) {
    const low = (x, y, z) => { let n = -1; for (let d = 0; d < 6 && n < 0; d += 1.3) n = near(x, y - d, z); return n; }, s = low(ax, ay, az), t = low(bx, by, bz); // someone on top of a container: the street below
 if (s < 0 || t < 0) return null; turn++; hf.length = hi.length = 0;
    const tx = P[t * 3], ty = P[t * 3 + 1], tz = P[t * 3 + 2], H = i => Math.hypot(P[i * 3] - tx, P[i * 3 + 1] - ty, P[i * 3 + 2] - tz);
    const w = i => { if (!taste) return 1; const a = Math.floor((P[i * 3] + 40) / 7), b = Math.floor((P[i * 3 + 2] + 40) / 6), v = Math.sin(a * 12.9898 + b * 78.233 + taste * 37.719 + (P[i * 3 + 1] > 2 ? 9 : 0)) * 43758.5453; return 1 + (v - Math.floor(v)) * 1.1; };
    G[s] = 0; from[s] = -1; seen[s] = turn; push(H(s), s); let found = s === t;
    while (hf.length) {
      const i = pop(); if (i === t) { found = true; break; } const a = adj[i], g = G[i], c = w(i);
      for (let k = 0; k < a.length; k += 2) { const j = a[k], e = g + a[k + 1] * c; if (seen[j] !== turn || e < G[j] - 1e-5) { seen[j] = turn; G[j] = e; from[j] = i; push(e + H(j), j); } }
    }
    if (!found) return null; const out = []; for (let i = t; i >= 0; i = from[i]) out.push([P[i * 3], P[i * 3 + 1], P[i * 3 + 2], ...(leaps.get(from[i] * 1e6 + i) || [null, 0]), i >= count]); return out.reverse();
  }
  /** Can you walk straight from a to b without leaving the grid? */
  function straight(ax, ay, az, bx, by, bz) {
    const l = Math.hypot(bx - ax, bz - az), k = Math.ceil(l / .25); let y = ay;
    for (let i = 1; i <= k; i++) { const x = ax + (bx - ax) * i / k, z = az + (bz - az) * i / k, c = at.get(key(x, z)); let hit = 0; if (c) for (const q of c) if (Math.abs(P[q * 3 + 1] - y) < .4) { y = P[q * 3 + 1]; hit = 1; break; } if (!hit) return false; }
    return Math.abs(y - by) < .45;
  }
  /** The way to the nearest of several places from everywhere at once: worked out in small pieces, the last finished one stays in use. */
  let into = null;
  function field() {
    if (!into) { into = Array.from({ length: all }, () => []); for (let i = 0; i < all; i++) for (let k = 0; k < adj[i].length; k += 2) into[adj[i][k]].push(i, adj[i][k + 1]); }
    const D = [0, 1].map(() => new Float32Array(all).fill(1e9)), N = [0, 1].map(() => new Int32Array(all).fill(-1)), hf = [], hi = []; let cur = 0, d = D[1], n = N[1];
    const push = (f, i) => { let k = hf.length; hf.push(f); hi.push(i); while (k) { const p = k - 1 >> 1; if (hf[p] <= f) break; hf[k] = hf[p]; hi[k] = hi[p]; k = p; } hf[k] = f; hi[k] = i; }, pop = () => { const r = hi[0], f = hf.pop(), i = hi.pop(), n = hf.length; if (n) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= n) break; if (c + 1 < n && hf[c + 1] < hf[c]) c++; if (f <= hf[c]) break; hf[k] = hf[c]; hi[k] = hi[c]; k = c; } hf[k] = f; hi[k] = i; } return r; };
    const F = { busy: false, done: false, next: i => N[cur][i], dist: i => i < 0 ? 1e9 : D[cur][i],
      start(list) { d = D[1 - cur]; n = N[1 - cur]; d.fill(1e9); n.fill(-1); hf.length = hi.length = 0; for (const i of list) { d[i] = 0; push(0, i); } F.busy = true; },
      work(steps) { while (steps-- > 0) { if (!hf.length) { cur = 1 - cur; F.busy = false; F.done = true; return; } const f = hf[0], j = pop(), g = d[j]; if (f > g + 1e-4) continue; const a = into[j]; for (let k = 0; k < a.length; k += 2) { const i = a[k], e = g + a[k + 1]; if (e < d[i] - 1e-5) { d[i] = e; n[i] = j; push(e, i); } } } } };
    return F;
  }
  const zone = (x, y, z) => town.zones.find(q => x >= q.min[0] && x <= q.max[0] && y >= q.min[1] - .3 && y <= q.max[1] && z >= q.min[2] && z <= q.max[2]) || null;
  const cover = town.cover.filter(c => { const k = near(c.x, c.y, c.z); return k >= 0 && Math.hypot(P[k * 3] - c.x, P[k * 3 + 2] - c.z) < 1; }), spots = []; for (let i = 0; i < count; i++) if (reach[i]) spots.push(i);
  return { town, reach: town.bounds.max[0] * 1.38, mode: M, small: !!M.small, list, block, top, bottom, cast, ray, sees, ledge, leaps: leaps.size, tops: tops.map(i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]), path, field, leap: (i, j) => leaps.has(i * 1e6 + j), straight, zone, cover, player: town.player, surface: i => i === -2 ? (Math.abs(ray.d) >= 0 ? 'ground' : '') : list[i]?.surface || 'stone', point: i => [P[spots[i] * 3], P[spots[i] * 3 + 1], P[spots[i] * 3 + 2]], points: spots.length, near, nodes: P };
}
