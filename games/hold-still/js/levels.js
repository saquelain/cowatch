/*
 * Level layouts. 30 levels in three wings, generated from a seed so they are the same for everyone.
 * New ideas are introduced one at a time:
 *   1 tutorial · 3 fake-outs · 5 side guards · 7 double takes · 8 security cameras · then more of everything.
 */
import { STATUE_POSES } from './rig.js';
import { MASTERPIECES } from './art.js';

export const WINGS = [
  { theme: 'classic', name: 'Grand Gallery', from: 1, to: 10 },
  { theme: 'egypt', name: 'Desert Wing', from: 11, to: 20 },
  { theme: 'modern', name: 'Modern Wing', from: 21, to: 30 },
];
export const LEVEL_COUNT = 30;
export const SNEAK_SPEED = 2.8;

function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const lerp = (a, b, t) => a + (b - a) * t;

/** What each level introduces, shown before it starts. */
export const INTROS = {
  1: { title: 'Welcome, thief!', text: 'Hold to sneak. When the guard turns around, stand on a pedestal and strike the pose on its sign.' },
  2: { title: 'Three poses', text: 'More pedestals, more poses. Check each sign as you walk up to it.' },
  3: { title: 'Fake-outs', text: 'Some guards only pretend to turn around. Stay calm!' },
  5: { title: 'Side guards', text: 'Guards by the walls look across the hall. Same rules: pedestal, right pose, no moving.' },
  7: { title: 'Double take', text: 'Watch out: some guards turn back around a second time.' },
  8: { title: 'Security cameras', text: 'Cameras only see movement. When the red beam sweeps over you, let go and freeze. No pedestal needed!' },
  11: { title: 'The Desert Wing', text: 'New wing, new poses. Walk like an... well, you will see.' },
  21: { title: 'The Modern Wing', text: 'The guards here are the best in the business. Good luck!' },
};

export function wingOf(n) { return WINGS.find(w => n >= w.from && n <= w.to) || WINGS[WINGS.length - 1]; }

export function makeLevel(n) {
  const r = rng(n * 97 + 13);
  const d = Math.min(1, (n - 1) / (LEVEL_COUNT - 1));
  const wing = wingOf(n);
  // poses: unlock one more every two levels, show at most 5 buttons
  const unlocked = STATUE_POSES.slice(0, Math.min(STATUE_POSES.length, n === 1 ? 2 : 2 + Math.floor(n / 2)));
  let poses = unlocked.slice();
  if (wing.theme === 'egypt' && !poses.includes('egyptian')) poses.push('egyptian');
  while (poses.length > 5) poses.splice(Math.floor(r() * (poses.length - 1)), 1); // keep the newest
  const nSpots = Math.min(9, 3 + Math.floor(n / 3));
  const spots = [];
  let z = -5.5;
  let prev = null;
  for (let i = 0; i < nSpots; i++) {
    let pose = poses[Math.floor(r() * poses.length)];
    if (pose === prev && poses.length > 1) pose = poses[(poses.indexOf(pose) + 1) % poses.length];
    if (n === 1) pose = i % 2 ? 'victory' : 'thinker';
    spots.push({ z, pose });
    prev = pose;
    z -= lerp(4.2, 4.9, r()) - d * 0.3;
  }
  const lastZ = spots[spots.length - 1].z;
  const length = Math.round(-lastZ + 6);

  // coins between pedestals
  const coins = [];
  let pz = 0;
  spots.forEach(sp => {
    const gap = pz - sp.z;
    const k = gap > 4.6 ? 3 : 2;
    for (let i = 1; i <= k; i++) coins.push(pz - gap * i / (k + 1));
    pz = sp.z;
  });

  // the head guard, by the masterpiece
  const guards = [{
    kind: 'end', x: -1.7, z: -length + 1.2, weight: 1,
    warn: n === 1 ? 1.4 : lerp(1.15, 0.75, d),
    look: [1.6, lerp(2.4, 2.8, d)],
    fake: n < 3 ? 0 : lerp(0.18, 0.32, d),
    double: n < 7 ? 0 : lerp(0.15, 0.3, d),
    idle: ['phone', 'hips'][n % 2],
  }];
  // Gap k is the stretch of floor that ends at pedestal k (gap 0 starts at the door).
  // Side guards and cameras each watch one gap, and never the same one, so a stretch is never
  // a coin toss between several independent timers.
  const busy = new Set([0]);
  const pickGap = (pref) => {
    const free = [];
    for (let k = 1; k < nSpots; k++) if (!busy.has(k)) free.push(k);
    if (!free.length) return -1;
    free.sort((x, y) => Math.abs(x - pref) - Math.abs(y - pref));
    busy.add(free[0]);
    return free[0];
  };
  const gapMid = k => (spots[k - 1].z + spots[k].z) / 2;
  // side guards
  const sideCount = n >= 24 ? 3 : n >= 14 ? 2 : n >= 5 ? 1 : 0;
  for (let i = 0; i < sideCount; i++) {
    const k = pickGap(1 + Math.floor(r() * (nSpots - 1)));
    if (k < 0) break;
    const side = r() < 0.5 ? -1 : 1;
    guards.push({
      kind: 'side', x: side * 3.2, z: gapMid(k), side,
      weight: 0.6,
      warn: lerp(1.0, 0.75, d), look: [1.2, lerp(1.8, 2.3, d)],
      fake: n < 3 ? 0 : 0.2, double: n < 7 ? 0 : 0.15, idle: ['phone', 'hips'][(n + i) % 2], range: 4.0,
    });
  }
  // security cameras: they only see movement, so freeze when the beam comes past
  const camCount = n >= 25 ? 3 : n >= 16 ? 2 : n >= 8 ? 1 : 0;
  const cams = [];
  for (let i = 0; i < camCount; i++) {
    const k = pickGap(1 + Math.floor((i + 0.5) * (nSpots - 1) / camCount));
    if (k < 0) break;
    const side = (i + n) % 2 ? 1 : -1;
    cams.push({ x: side * 4.75, z: gapMid(k), side, period: lerp(4.6, 3.6, d) + r() * 0.8, sweep: 0.52, half: 0.18, phase: r() * 6 });
  }

  // pause between looks (the director gives guards turns one at a time)
  const beat = [lerp(3.4, 2.5, d), lerp(5.2, 3.8, d)];
  const par = Math.round(length / SNEAK_SPEED + nSpots * 2.2 + 4);
  return {
    n, theme: wing.theme, wing: wing.name, seed: n * 5, length, spots, poses, coins, guards, cams, beat,
    target: MASTERPIECES[(n - 1) % MASTERPIECES.length], par, tutorial: n === 1,
    reward: 40 + n * 10,
  };
}
