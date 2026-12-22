/* What you can ski, buy and aim for. */
export const GEAR = [
  { id: 'wax', icon: 'gauge', name: 'Wax', text: 'A higher top speed', unit: n => `+${(n * 2.2).toFixed(1)}% speed` },
  { id: 'edge', icon: 'spline', name: 'Edges', text: 'Quicker, tighter turns', unit: n => `+${n * 5}% grip` },
  { id: 'legs', icon: 'chevrons-up', name: 'Legs', text: 'Higher jumps, faster spins', unit: n => `+${n * 7}% spring` },
  { id: 'reach', icon: 'flag', name: 'Reach', text: 'Grab trail flags from further away', unit: n => `${(1.15 + n * 0.28).toFixed(1)} m reach` },
  { id: 'airbag', icon: 'backpack', name: 'Airbag', text: 'Each one throws you clear of the avalanche once per run', unit: n => (n === 1 ? '1 escape per run' : `${n} escapes per run`), max: 2, cost: [900, 3600] },
];
export const gearMax = g => g.max || 5, gearCost = (g, n) => (g.cost || [70, 180, 420, 900, 1800])[n];
/** speed, turn and air from 0 to 5 */
export const SKIS = [
  { id: 'fir', name: 'Fir 78', text: 'Hut rentals. They go downhill.', cost: 0, speed: 0, turn: 0, air: 0, color: '#d9dcdc' },
  { id: 'lark', name: 'Lark 84', text: 'Short and quick on its edges', cost: 260, speed: 0, turn: 2, air: 1, color: '#2f7fd1' },
  { id: 'kestrel', name: 'Kestrel 90', text: 'Soft tips that love a kicker', cost: 640, speed: 1, turn: 1, air: 3, color: '#e0b021' },
  { id: 'granite', name: 'Granite 100', text: 'Heavy, calm and fast in a line', cost: 1300, speed: 3, turn: 1, air: 1, color: '#4a5058' },
  { id: 'fjord', name: 'Fjord 95', text: 'Good at everything', cost: 2400, speed: 2, turn: 3, air: 2, color: '#0f8f86' },
  { id: 'comet', name: 'Comet 88', text: 'Built for the park', cost: 4200, speed: 2, turn: 2, air: 5, color: '#b5338a' },
  { id: 'plumb', name: 'Plumb Line 104', text: 'Made for people who do not turn', cost: 6500, speed: 5, turn: 2, air: 2, color: '#111417' },
  { id: 'summit', name: 'Summit One', text: 'Hand-pressed. The best on the mountain.', cost: 11000, speed: 5, turn: 4, air: 4, color: '#c9502a' },
];
export const SUITS = [
  { id: 'patrol', name: 'Patrol', cost: 0, c1: '#e8501c', c2: '#1c2430', c3: '#20262e', helm: '#f2f3f2', gog: '#ff8a2a' },
  { id: 'glacier', name: 'Glacier', cost: 150, c1: '#2b8fd6', c2: '#0d2a4a', c3: '#12202f', helm: '#ffffff', gog: '#5fd0ff' },
  { id: 'spruce', name: 'Spruce', cost: 300, c1: '#2c6b4c', c2: '#d8c9a4', c3: '#2a2722', helm: '#d8c9a4', gog: '#e0a53a' },
  { id: 'saffron', name: 'Saffron', cost: 500, c1: '#f0b400', c2: '#22252a', c3: '#22252a', helm: '#22252a', gog: '#ffcf4a' },
  { id: 'heather', name: 'Heather', cost: 800, c1: '#7d5aa8', c2: '#2b2140', c3: '#d9d4e2', helm: '#efeaf5', gog: '#d48cff' },
  { id: 'ember', name: 'Ember', cost: 1200, c1: '#b3182a', c2: '#f4efe6', c3: '#1b1b1d', helm: '#b3182a', gog: '#ff5a3c' },
  { id: 'whiteout', name: 'Whiteout', cost: 2000, c1: '#eef1f3', c2: '#c4ccd3', c3: '#dfe4e8', helm: '#ffffff', gog: '#9fb8cc' },
  { id: 'midnight', name: 'Midnight', cost: 3000, c1: '#12161c', c2: '#0a0c10', c3: '#0d1014', helm: '#0c0e12', gog: '#46e0c0' },
  { id: 'retro', name: 'Eighty-six', cost: 4500, c1: '#e23d86', c2: '#1fb5b0', c3: '#3a2f8f', helm: '#ffe14d', gog: '#ff5fb0' },
  { id: 'gold', name: 'Champion', cost: 8000, c1: '#c99a2e', c2: '#101214', c3: '#101214', helm: '#c99a2e', gog: '#ffd66b' },
];
/** race: time, three seconds added for a missed gate. style: points. escape: outrun the avalanche to the finish. `m` = bronze, silver, gold (from tools/medals.mjs). */
export const COURSES = [
  { id: 'c1', name: 'First tracks', type: 'race', seed: 41, len: 900, kinds: ['bowl'], hard: 0, day: 1500, m: [58, 49, 43.5] },
  { id: 'c2', name: 'Kicker field', type: 'style', seed: 1207, len: 1100, kinds: ['bowl', 'glades'], hard: 0.1, day: 300, m: [200, 500, 1000] },
  { id: 'c3', name: 'Loose slab', type: 'escape', seed: 88, len: 1300, kinds: ['bowl', 'forest'], hard: 0.1, day: 2300, chase: 0.94 },
  { id: 'c4', name: 'Village slalom', type: 'race', seed: 512, len: 1200, kinds: ['resort'], hard: 0.2, day: 3500, m: [74, 65, 58] },
  { id: 'c5', name: 'Rooftops', type: 'style', seed: 640, len: 1400, kinds: ['resort'], hard: 0.2, day: 4300, m: [700, 1600, 2800] },
  { id: 'c6', name: 'Through the gully', type: 'escape', seed: 733, len: 1600, kinds: ['bowl', 'gully'], hard: 0.35, day: 400, chase: 1 },
  { id: 'c7', name: 'Birch giant', type: 'race', seed: 806, len: 1500, kinds: ['glades'], hard: 0.4, day: 2600, m: [92, 78, 70] },
  { id: 'c8', name: 'The steps', type: 'style', seed: 915, len: 1500, kinds: ['cliffs'], hard: 0.4, day: 1300, m: [150, 450, 900] },
  { id: 'c9', name: 'Last light', type: 'escape', seed: 1024, len: 2000, kinds: ['cliffs', 'forest'], hard: 0.55, day: 4400, chase: 1.03 },
  { id: 'c10', name: 'Night slalom', type: 'race', seed: 1133, len: 1500, kinds: ['resort', 'forest'], hard: 0.55, day: 5600, m: [88, 76, 67.5] },
  { id: 'c11', name: 'Northern lights', type: 'style', seed: 1240, len: 1800, kinds: ['bowl', 'glades'], hard: 0.6, day: 6200, m: [500, 1200, 2400] },
  { id: 'c12', name: 'The whole mountain', type: 'escape', seed: 1351, len: 3000, kinds: ['bowl', 'forest', 'resort', 'cliffs', 'gully', 'glades'], hard: 0.7, day: null, chase: 1.05 },
];
export const TYPES = { race: { name: 'Race', icon: 'timer', text: 'Beat the clock. A missed gate costs three seconds.' }, style: { name: 'Style', icon: 'rotate-3d', text: 'Score points with jumps, spins and flips.' }, escape: { name: 'Escape', icon: 'mountain-snow', text: 'Reach the finish before the avalanche. Fewer falls, better medal.' } };
export const MEDALS = ['None', 'Bronze', 'Silver', 'Gold'], MEDAL_PAY = [0, 60, 90, 150];
/** 0 none … 3 gold */
export function medal(c, R, time) { if (R.over !== 'finish') return 0; if (c.type === 'escape') return R.crashes === 0 ? 3 : R.crashes <= 2 ? 2 : 1; const v = c.type === 'race' ? time : R.style; let n = 0; c.m.forEach((q, i) => { if (c.type === 'race' ? v <= q : v >= q) n = i + 1; }); return n; }
export const raceTime = R => R.t + R.missed * 3;
export const nextMedal = (c, got) => { const n = Math.min(3, got + 1); return c.type === 'escape' ? ['', 'Reach the finish', 'Two falls or fewer', 'No falls'][n] : c.type === 'race' ? `${c.m[n - 1].toFixed(1)} s` : `${c.m[n - 1]} points`; };

const n3 = v => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, '\u2009');
/** kind 'run': in one run. 'sum': added up over many runs. */
export const GOALS = [
  { id: 'dist', kind: 'run', get: r => r.s, text: n => `Ski ${n3(n)} m in one run`, lv: [600, 1200, 2000, 2800, 3600, 4600, 5800, 7200, 9000] },
  { id: 'flags', kind: 'run', get: r => r.flags, text: n => `Collect ${n} flags in one run`, lv: [15, 35, 60, 85, 110, 140, 180, 230] },
  { id: 'air', kind: 'run', get: r => r.airBest, text: n => `Stay in the air for ${n.toFixed(1)} s`, lv: [1.2, 1.8, 2.4, 3, 3.5, 4] },
  { id: 'flips', kind: 'sum', get: r => r.flipN, text: n => (n === 1 ? 'Land a backflip' : `Land ${n} backflips`), lv: [1, 3, 8, 15, 30, 60] },
  { id: 'spins', kind: 'sum', get: r => r.spinN, text: n => (n === 1 ? 'Land a 360' : `Land ${n} spins`), lv: [1, 4, 10, 20, 40, 80] },
  { id: 'near', kind: 'run', get: r => r.near, text: n => (n === 1 ? 'Pass right beside a tree or rock' : `Have ${n} close calls in one run`), lv: [1, 2, 4, 6, 9] },
  { id: 'style', kind: 'run', get: r => r.style, text: n => `Score ${n3(n)} style in one run`, lv: [250, 700, 1500, 3000, 5000, 8000, 12000] },
  { id: 'speed', kind: 'run', get: r => r.maxV * 3.6, text: n => `Reach ${n} km/h`, lv: [100, 112, 122, 130, 138] },
  { id: 'mult', kind: 'run', get: r => r.multBest, text: n => `Build a ×${n} multiplier`, lv: [2, 3, 4, 5] },
  { id: 'clean', kind: 'run', get: r => r.clean, text: n => `Ski ${n3(n)} m without falling`, lv: [500, 1000, 1600, 2400, 3400, 4500] },
  { id: 'gates', kind: 'sum', get: r => r.gates, text: n => `Ski through ${n} gates`, lv: [5, 20, 50, 120, 250] },
  { id: 'trick', kind: 'run', get: r => r.bestTrick, text: n => ({ 150: 'Land a trick worth 150', 230: 'Land a trick worth 230', 340: 'Land a trick worth 340' }[n]), lv: [150, 230, 340] },
  { id: 'metres', kind: 'sum', get: r => r.s, text: n => `Ski ${n / 1000} km in total`, lv: [5, 15, 40, 100, 250].map(k => k * 1000) },
];
export const goalPay = lv => 30 + lv * 25;
const RANKS = ['Day tripper', 'Regular', 'Local', 'Instructor', 'Racer', 'Patroller', 'Guide', 'Freerider', 'Mountaineer', 'Legend'];
export const rankName = n => RANKS[Math.min(RANKS.length - 1, Math.floor((n - 1) / 2))];
export { n3 };
