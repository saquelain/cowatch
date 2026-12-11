'use strict';
/* Terrain, biomes and the procedurally generated objects along the course. Units are metres, y points up. */
const World = (() => {
  const CHUNK = 40;
  let objects = [];
  let generatedTo = 0;
  let rng = Math.random;

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---- terrain -------------------------------------------------------------
  function ground(x) {
    if (x < 20) return 0;
    const a = Math.min(1, (x - 20) / 60);
    return a * (2.2 * Math.sin(x * 0.021) + 1.2 * Math.sin(x * 0.057 + 1.3) + 0.5 * Math.sin(x * 0.13 + 0.4));
  }
  const slope = x => (ground(x + 0.05) - ground(x - 0.05)) / 0.1;

  // ---- biomes --------------------------------------------------------------
  function biomeIndex(x) {
    let idx = 0;
    for (let i = 0; i < BIOMES.length; i++) if (x >= BIOMES[i].at) idx = i;
    return idx;
  }
  const biomeAt = x => BIOMES[biomeIndex(x)];

  function hexToRgb(h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const rgbCache = {};
  const rgb = h => rgbCache[h] || (rgbCache[h] = hexToRgb(h));
  function mix(a, b, t) {
    const A = rgb(a), B = rgb(b);
    return `rgb(${Math.round(A[0] + (B[0] - A[0]) * t)},${Math.round(A[1] + (B[1] - A[1]) * t)},${Math.round(A[2] + (B[2] - A[2]) * t)})`;
  }
  /** Colour `key` of the biome at x, blended into the next biome over the last 150 m. */
  function color(x, key) {
    const i = biomeIndex(x);
    const cur = BIOMES[i], next = BIOMES[i + 1];
    if (!next) return cur[key];
    const t = Math.max(0, Math.min(1, (x - (next.at - 150)) / 150));
    return t > 0 ? mix(cur[key], next[key], t * t * (3 - 2 * t)) : cur[key];
  }
  function starAlpha(x) {
    const i = biomeIndex(x);
    const cur = BIOMES[i], next = BIOMES[i + 1];
    let a = cur.stars ? 1 : 0;
    if (next && next.stars !== cur.stars) {
      const t = Math.max(0, Math.min(1, (x - (next.at - 150)) / 150));
      a = cur.stars ? 1 - t : t;
    }
    return a;
  }

  // ---- objects -------------------------------------------------------------
  function newRun(seed) {
    rng = mulberry32(seed || (Math.random() * 1e9) | 0);
    objects = [];
    generatedTo = 25;
    // a guaranteed friendly start: a trail of seeds where early launches land, then a trampoline
    for (let x = 14; x <= 62; x += 1.6) objects.push({ type: 'seed', x, y: ground(x) + 0.75, value: 1, gold: false });
    seedArc(40, 3, 7);
    objects.push({ type: 'tramp', x: 66, w: 3 });
  }

  function seedArc(cx, h, n) {
    const baseY = ground(cx) + h;
    for (let i = 0; i < n; i++) {
      const x = cx + (i - (n - 1) / 2) * 1.4;
      const y = baseY + Math.sin((i / Math.max(1, n - 1)) * Math.PI) * 2.2;
      const gold = rng() < 0.05;
      objects.push({ type: 'seed', x, y, value: gold ? 5 : 1, gold });
    }
  }

  function genChunk(x0) {
    const hs = Math.min(6, 1 + x0 / 400); // things sit higher the farther you go
    const arcs = rng() < 0.7 ? 1 : 2;
    for (let k = 0; k < arcs; k++) {
      seedArc(x0 + 4 + rng() * 32, 1.4 + rng() * 7 * hs, 5 + Math.floor(rng() * 4));
    }
    let trampX = null;
    if (rng() < 0.35) {
      trampX = x0 + 5 + rng() * 30;
      objects.push({ type: 'tramp', x: trampX, w: 3 });
    }
    if (x0 > 60 && rng() < 0.22) {
      const x = x0 + rng() * 30;
      if (trampX === null || Math.abs(x - trampX) > 9) objects.push({ type: 'mud', x, w: 4 + rng() * 5 });
    }
    if (rng() < 0.3) {
      const x = x0 + rng() * CHUNK;
      objects.push({ type: 'ring', x, y: ground(x) + 5 + rng() * 14 * hs, used: false });
    }
    if (x0 > 80 && rng() < 0.25) {
      const x = x0 + rng() * CHUNK;
      objects.push({ type: 'bird', x, y: ground(x) + 7 + rng() * 18 * hs, vx: -2 - rng() * 2, vy: 0, hit: false, ph: rng() * 6 });
    }
    if (rng() < 0.2) {
      const x = x0 + rng() * CHUNK;
      const colors = ['#ff5a5f', '#ffb020', '#4fc3ff', '#7ddc5a', '#c77dff'];
      objects.push({ type: 'balloon', x, y: ground(x) + 4 + rng() * 12 * hs, ph: rng() * 6, color: colors[Math.floor(rng() * colors.length)], popped: false });
    }
  }

  /** Make sure objects exist up to x, and drop the ones far behind. */
  function ensure(xAhead, xBehind) {
    while (generatedTo < xAhead) {
      genChunk(generatedTo);
      generatedTo += CHUNK;
    }
    if (objects.length > 400) objects = objects.filter(o => o.x > xBehind || o.type === 'mud' && o.x + o.w > xBehind);
  }

  const trampAt = x => objects.find(o => o.type === 'tramp' && Math.abs(o.x - x) <= o.w / 2);
  const mudAt = x => objects.some(o => o.type === 'mud' && x >= o.x && x <= o.x + o.w);

  // ---- deterministic decoration (does not affect gameplay) ----------------
  function hash(i) {
    let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b);
    h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  return {
    ground, slope, biomeIndex, biomeAt, color, starAlpha, newRun, ensure, trampAt, mudAt, hash,
    get objects() { return objects; },
  };
})();
