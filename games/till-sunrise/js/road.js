/* The road from the city to the sea: eight hours of night, one stretch per hour. No drawing in here, so the rules and the test rider can use it.
   A place on the road is (s, x): s metres from the start, x metres to the right of the centre line. */
export const HOUR = 2400, HOURS = 8, LANE = 3.4, END = HOUR * HOURS, FROM = 22;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);
export const rng = seed => { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** bend: tightest curve as 1/radius. ours, theirs: open lanes each way. busy: cars per lane and kilometre. hill: steepest slope. */
export const ZONES = [
  { id: 'city', name: 'Downtown', bend: 1 / 620, hill: 0.012, ours: 3, theirs: 2, busy: 13, trucks: 0.12 },
  { id: 'high', name: 'Skyway', bend: 1 / 430, hill: 0.022, ours: 3, theirs: 2, busy: 14, trucks: 0.18 },
  { id: 'tunnel', name: 'River Tunnel', bend: 1 / 520, hill: 0.03, ours: 3, theirs: 2, busy: 14, trucks: 0.22 },
  { id: 'bridge', name: 'Long Bridge', bend: 0, hill: 0.02, ours: 3, theirs: 2, busy: 15, trucks: 0.2 },
  { id: 'port', name: 'Container Port', bend: 1 / 420, hill: 0.008, ours: 3, theirs: 2, busy: 14, trucks: 0.55 },
  { id: 'forest', name: 'Pine Hills', bend: 1 / 215, hill: 0.05, ours: 2, theirs: 1, busy: 10, trucks: 0.24 },
  { id: 'cliff', name: 'Cliff Road', bend: 1 / 190, hill: 0.04, ours: 2, theirs: 1, busy: 10.5, trucks: 0.16 },
  { id: 'coast', name: 'Coast Highway', bend: 1 / 330, hill: 0.014, ours: 3, theirs: 2, busy: 15, trucks: 0.14 },
];
export const zoneAt = s => ZONES[clamp(Math.floor(s / HOUR), 0, HOURS - 1)];
/** How far a value has changed over to the next stretch at s. The change happens over the last 160 m of each hour. */
const over = s => { const i = clamp(Math.floor(s / HOUR), 0, HOURS - 1), k = clamp((s - (i + 1) * HOUR + 160) / 160); return [ZONES[i], ZONES[Math.min(HOURS - 1, i + 1)], ease(k)]; };
/** The two edges of the lanes. */
export const edges = s => { const [a, b, k] = over(s); return [-LANE * mix(a.theirs, b.theirs, k), LANE * mix(a.ours, b.ours, k)]; };
/** Middle of a lane. Ours are 0, 1, 2 to the right; theirs are -1, -2 to the left. */
export const laneX = i => LANE * (i + 0.5);
export const open = (i, s) => { const [l, r] = edges(s), x = laneX(i); return x > l + 1.5 && x < r - 1.5; };
/** 22:00 at the start, 06:00 at the end. */
export const clock = s => { const m = Math.floor(FROM * 60 + Math.max(0, s) / HOUR * 60 + 1e-6) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

const STEP = 2, BACK = 400;
/** The line of the road in the world, as a table every two metres. x to the right, y up, z towards you, so the road starts out along -z. */
export class Road {
  constructor(seed = 1) {
    const r = rng(seed * 7919 + 13), n = this.n = Math.ceil((END + BACK + 2600) / STEP), P = this.P = new Float32Array(n * 4), K = this.K = new Float32Array(n), G = this.G = new Float32Array(n), w = [];
    for (let i = 0; i < 6; i++) w.push([r() * 6.28, r() * 6.28]); this.seed = seed;
    const wave = (s, q, l) => (Math.sin(s / l + w[q][0]) + Math.sin(s / (l * 0.618) + w[q][1]) * 0.7) / 1.7;
    let x = 0, y = 0, z = BACK, h = 0; for (let i = 0; i < n; i++) {
      const s = i * STEP - BACK, [a, b, k] = over(s), bend = mix(a.bend, b.bend, k), hill = mix(a.hill, b.hill, k), calm = clamp((s - 60) / 200) * clamp((END + 200 - s) / 300);
      let t = wave(s, 0, 118 + 60 * (1 - bend * 190)); t = Math.sign(t) * Math.min(1, Math.abs(t) * 1.5); K[i] = bend * t * calm - h * (bend ? 0.0016 : 0.004) * calm;
      const zone = zoneAt(s), u = (s % HOUR + HOUR) % HOUR / HOUR; let g = wave(s, 2, 150) * hill; if (zone.id === 'bridge') g = Math.cos(clamp((u - 0.04) / 0.92) * Math.PI) * 0.034 * clamp((u - 0.02) * 30) * clamp((0.98 - u) * 30); if (zone.id === 'tunnel') g = (u < 0.2 ? -0.035 * Math.sin(u / 0.2 * Math.PI) : u > 0.8 ? 0.035 * Math.sin((u - 0.8) / 0.2 * Math.PI) : 0); G[i] = g * calm;
      h += K[i] * STEP; x += Math.sin(h) * STEP; z -= Math.cos(h) * STEP; y += G[i] * STEP; P.set([x, y, z, h], i * 4);
    }
  }
  _at(s) { const f = clamp((s + BACK) / STEP, 0, this.n - 2), i = Math.floor(f); return [i, f - i]; }
  bend(s) { const [i, k] = this._at(s); return mix(this.K[i], this.K[i + 1], k); }
  slope(s) { const [i, k] = this._at(s); return mix(this.G[i], this.G[i + 1], k); }
  heading(s) { const [i, k] = this._at(s); return mix(this.P[i * 4 + 3], this.P[i * 4 + 7], k); }
  /** World place of (s, x), `up` metres above the road. Writes x, y, z into `o`. */
  at(s, x = 0, up = 0, o = {}) { const [i, k] = this._at(s), P = this.P, j = i * 4, h = mix(P[j + 3], P[j + 7], k); o.x = mix(P[j], P[j + 4], k) + Math.cos(h) * x; o.y = mix(P[j + 1], P[j + 5], k) + up; o.z = mix(P[j + 2], P[j + 6], k) + Math.sin(h) * x; return o; }
}
