/* What there is to earn, buy and do. */
import { HOUR, clock } from './road.js';
export const n3 = v => Math.round(v).toLocaleString('en-US'), money = v => `<span><i class="cur">$</i>${n3(v)}</span>`, secs = v => `${v.toFixed(1)} s`;

export const PARTS = [
  { id: 'engine', icon: 'gauge', name: 'Engine', text: 'Higher top speed, stronger pull.', max: 8, cost: 60, up: 1.72, unit: n => `${Math.round((41 + n * 2.4) * 3.6)} km/h` },
  { id: 'nerve', icon: 'zap', name: 'Boost tank', text: 'Holds more boost.', max: 8, cost: 50, up: 1.66, unit: n => `${(2.6 * (1 + n * 0.22)).toFixed(1)} s of boost` },
  { id: 'tyres', icon: 'spline', name: 'Tyres', text: 'Quicker from lane to lane.', max: 8, cost: 55, up: 1.68, unit: n => `${100 + n * 9}% grip` },
  { id: 'brakes', icon: 'circle-stop', name: 'Brakes', text: 'Slows you down sooner.', max: 8, cost: 40, up: 1.62, unit: n => `${100 + Math.round(n * 13.3)}% braking` },
  { id: 'reach', icon: 'move-horizontal', name: 'Nerves', text: 'A pass counts as close from further away.', max: 5, cost: 90, up: 1.95, unit: n => `within ${Math.round(85 + n * 7)} cm` },
  { id: 'armour', icon: 'shield', name: 'Armour', text: 'Get back up after a crash.', max: 3, cost: 220, up: 4, unit: n => (n ? `${n} crash${n > 1 ? 'es' : ''} a night` : 'none yet') },
];
export const partCost = (p, n) => { const v = p.cost * p.up ** n; return v < 200 ? Math.round(v / 5) * 5 : v < 2000 ? Math.round(v / 10) * 10 : Math.round(v / 50) * 50; };

export const PAINTS = [
  { id: 'rust', name: 'Copper', c: '#8f3512', seat: '#4b2614', cost: 0 }, { id: 'racing', name: 'Racing green', c: '#0f3a26', seat: '#5a3a1e', cost: 150 }, { id: 'midnight', name: 'Midnight', c: '#101d3f', seat: '#17181b', cost: 300 }, { id: 'bone', name: 'Bone', c: '#cfc6b0', seat: '#3a2416', cost: 500 },
  { id: 'signal', name: 'Signal yellow', c: '#c98a08', seat: '#141414', cost: 900 }, { id: 'plum', name: 'Plum', c: '#3d1236', seat: '#241418', cost: 1500 }, { id: 'raw', name: 'Bare metal', c: '#8d9298', seat: '#2a1a12', cost: 2800 }, { id: 'ink', name: 'Black on black', c: '#08090b', seat: '#0b0b0c', cost: 5000 },
];
export const SUITS = [
  { id: 'ember', name: 'Ember', c1: '#16181b', c2: '#b8431c', c3: '#e8e2d4', cost: 0 }, { id: 'works', name: 'Works team', c1: '#d8d3c6', c2: '#17375e', c3: '#b02a22', cost: 200 }, { id: 'fir', name: 'Fir', c1: '#141a17', c2: '#1f5a3c', c3: '#d9c48a', cost: 350 }, { id: 'dust', name: 'Dust', c1: '#6b5438', c2: '#2b2119', c3: '#d8c7a4', cost: 600 },
  { id: 'cobalt', name: 'Cobalt', c1: '#12151d', c2: '#1b4fb0', c3: '#dfe6ee', cost: 1000 }, { id: 'wasp', name: 'Wasp', c1: '#121212', c2: '#d29a10', c3: '#121212', cost: 1700 }, { id: 'ghost', name: 'Ghost', c1: '#c9ccd0', c2: '#8a8f96', c3: '#1a1c20', cost: 3000 }, { id: 'none', name: 'Nobody', c1: '#0b0c0e', c2: '#121418', c3: '#33373d', cost: 5500 },
];

/** Jobs: from (hour), len (metres), a test and three marks. low: smaller is better. */
export const KINDS = {
  time: { icon: 'timer', low: true, get: R => R.t, ask: v => `Arrive within ${v} s`, show: secs }, close: { icon: 'move-horizontal', get: R => R.close, ask: v => `${v} close passes`, show: v => `${v} close passes` }, cargo: { icon: 'package', get: R => Math.round(R.cargo * 100), ask: v => `${v}% intact`, show: v => `${v}% intact` },
  wrong: { icon: 'arrow-down-up', get: R => Math.floor(R.wrong), ask: v => `${v} s on the wrong side`, show: v => `${v} s on the wrong side` }, tight: { icon: 'chevrons-right-left', get: R => R.tight, ask: v => (v > 1 ? `${v} passes closer than 30 cm` : 'Pass a car closer than 30 cm'), show: v => `${v} within 30 cm` }, cash: { icon: 'banknote', get: R => R.cash, ask: v => `Earn $${n3(v)}`, show: v => `$${n3(v)}` },
};
export const JOBS = [
  { id: 'pizza', name: 'Extra large', kind: 'time', from: 0, len: 1900, busy: 0.6, text: 'One pizza, across town. They said it had better be hot.', marks: [48, 44, 38] },
  { id: 'cake', name: 'Two tiers', kind: 'cargo', from: 0.1, len: 1700, busy: 0.6, text: 'A wedding cake on a motorbike. No hard braking, no sudden moves.', marks: [60, 78, 90] },
  { id: 'bet', name: 'The bet', kind: 'close', from: 0.35, len: 2200, busy: 0.85, text: 'Someone on the back seat of a taxi says you will not dare.', marks: [6, 12, 20] },
  { id: 'keys', name: 'Left the keys', kind: 'time', from: 1, len: 2300, busy: 0.65, text: 'The band is on stage in a minute. The van keys are in your pocket.', marks: [58, 52, 45] },
  { id: 'film', name: 'One take', kind: 'wrong', from: 1.05, len: 2300, busy: 0.6, text: 'A film crew needs a rider going the wrong way. They cannot afford a second take.', marks: [6, 12, 20] },
  { id: 'fish', name: 'Mr. Bubbles', kind: 'cargo', from: 2, len: 2200, busy: 0.6, text: 'One goldfish, one glass bowl, one tunnel.', marks: [55, 75, 88] },
  { id: 'echo', name: 'Echo', kind: 'tight', from: 2, len: 2300, busy: 0.8, text: 'In the tunnel everybody hears how close you were.', marks: [1, 3, 6] },
  { id: 'ring', name: 'The ring', kind: 'time', from: 3, len: 2350, busy: 0.65, text: 'He is on one knee in the middle of the bridge. You have the ring.', marks: [60, 54, 46] },
  { id: 'wind', name: 'Side wind', kind: 'wrong', from: 3, len: 2350, busy: 0.65, text: 'The lanes on your right are closed in your head only.', marks: [8, 15, 24] },
  { id: 'crate', name: 'Do not ask', kind: 'cargo', from: 4, len: 2300, busy: 0.65, text: 'A box from the port that hums a little. Keep it level.', marks: [50, 70, 85] },
  { id: 'night4', name: 'Overtime', kind: 'cash', from: 4, len: 2350, busy: 0.75, text: 'The lorries run late, and so do you.', marks: [100, 300, 800] },
  { id: 'vet', name: 'House call', kind: 'time', from: 5, len: 2300, busy: 0.7, text: 'The vet lost her car keys, and a foal is on the way.', marks: [60, 53, 45] },
  { id: 'letter', name: 'Unsent', kind: 'cargo', from: 5, len: 2300, busy: 0.7, text: 'An egg from a very rare bird. It should not hatch before you arrive.', marks: [50, 72, 88] },
  { id: 'ledge', name: 'Ledge', kind: 'close', from: 6, len: 2350, busy: 0.8, text: 'Two lanes, one cliff, a lot of taxis going home.', marks: [8, 15, 24] },
  { id: 'baker', name: 'Moonbake opens at six', kind: 'time', from: 7, len: 2350, busy: 0.7, text: 'The baker overslept. The dough has not.', marks: [62, 54, 46] },
  { id: 'sun', name: 'First light', kind: 'cash', from: 6, len: 4800, busy: 0.75, text: 'Two hours to the sea. Make them count.', marks: [300, 1000, 2200] },
];
export const JOB_PAY = [0, 60, 90, 150], jobPay = (i, a, b) => JOB_PAY.slice(a + 1, b + 1).reduce((x, y) => x + y, 0) * (1 + i * 0.25);
export const stars = (j, R) => { if (R.over !== 'finish') return 0; const v = KINDS[j.kind].get(R); return j.marks.filter(m => (KINDS[j.kind].low ? v <= m : v >= m)).length; };

/** Goals: always three open. kind sum: adds up over nights. */
export const GOALS = [
  { id: 'close', text: n => `${n} close passes in one night`, lv: [6, 15, 30, 55, 90], get: t => t.close }, { id: 'reach', text: n => `Reach ${clock(n * HOUR)}`, lv: [1, 2, 3, 5, 7], get: t => (t.s - t.from >= HOUR ? t.s / HOUR : 0) }, { id: 'boost', text: n => `Boost ${n} times`, lv: [5, 15, 40, 90, 180], get: t => t.boosts, kind: 'sum' }, { id: 'mult', text: n => `Get the multiplier to ×${n}`, lv: [2, 3, 4, 5], get: t => t.bestMult },
  { id: 'wrong', text: n => `${n} s on the wrong side in one night`, lv: [5, 12, 25, 45, 80], get: t => t.wrong }, { id: 'tight', text: n => `${n} passes within 30 cm`, lv: [5, 20, 50, 120, 250], get: t => t.tight, kind: 'sum' }, { id: 'thread', text: n => (n > 1 ? `Thread between two cars ${n} times` : 'Thread between two cars at once'), lv: [1, 4, 10, 25, 60], get: t => t.threads, kind: 'sum' }, { id: 'speed', text: n => `Ride at ${n} km/h`, lv: [185, 205, 230, 255, 280], get: t => t.maxV * 3.6 },
  { id: 'cash', text: n => `Earn $${n3(n)} in one night`, lv: [120, 400, 1000, 2500, 6000], get: t => t.cash }, { id: 'draft', text: n => `Ride ${n} s behind a lorry or bus`, lv: [4, 15, 40, 80, 160], get: t => t.draft, kind: 'sum' }, { id: 'clean', text: n => (n > 1 ? `Ride ${n} hours without touching anything` : 'Ride one hour without touching anything'), lv: [1, 2, 3, 4, 5], get: t => t.clean / HOUR }, { id: 'jobs', text: n => `Earn ${n} job stars`, lv: [3, 9, 18, 30, 45], get: t => t.stars },
  { id: 'chain', text: n => `${n} close passes in a row`, lv: [5, 10, 18, 30, 45], get: t => t.best }, { id: 'km', text: n => `Ride ${n} km`, lv: [10, 40, 100, 250, 500], get: t => (t.s - t.from) / 1000, kind: 'sum' },
];
export const goalPay = lv => [40, 90, 200, 450, 1000][lv];
const RANKS = ['Night shift', 'Lane splitter', 'Regular', 'Headlight', 'Red-eye', 'Ghost rider', 'Local legend', 'Sleepless', 'Moonraker', 'First light']; export const rankName = r => RANKS[Math.min(RANKS.length - 1, Math.floor((r - 1) / 2))];
