/*
 * The museum levels. Each map is a grid of 2 m tiles, drawn in text:
 *
 *   #  wall                     .  floor                 S  start, and the exit door
 *   M  the masterpiece (easel)   P  statue pedestal: stand on it and strike the pose on its sign to hide
 *   O  statue on a plinth        p  big potted plant      (both block movement and sight: cover)
 *   C  glass display case        b  bench                 (both block movement, but guards see through/over)
 *   o  a stone to throw          $  loot (gold and gems)
 *
 * Guards walk their `path` (tile coordinates [col, row]) in a loop, pausing `wait` seconds at each corner
 * to look around. A guard with one point stands guard and slowly looks left and right.
 * Cameras hang on a wall tile and sweep `sweep` degrees around the direction they `face` (N, E, S or W).
 */
import { MASTERPIECES } from './art.js';

export const TILE = 2;

const LEVEL_DEFS = [
  {
    name: 'The Night Shift', theme: 'classic', target: 'duck', stones: 1,
    poses: ['thinker', 'victory'],
    intro: { title: 'Welcome, thief!', text: 'Sneak through the museum, steal the masterpiece and get back out the door. Guards see what their flashlight sees. Stay out of the light, or hide in plain sight: stand on a pedestal and strike the pose on its sign.' },
    map: [
      '#################',
      '#.....#.......b.#',
      '#..M..#..$..C...#',
      '#.....#.........#',
      '#..P......P..o..#',
      '#.....#.........#',
      '###.#####.#######',
      '#...............#',
      '#.O...P....p..$.#',
      '#.o.b...........#',
      '########S########',
    ],
    guards: [
      { path: [[12, 7], [15, 7]], wait: 2.4 },
      { path: [[1, 1]], look: [60, 150] },
    ],
    cams: [],
  },
  {
    name: 'Cats and Columns', theme: 'classic', target: 'cat', stones: 1,
    poses: ['thinker', 'victory', 'flex'],
    intro: { title: 'Two guards', text: 'Watch where the flashlights go before you move. A thrown stone (hold T, or the stone button) makes a guard walk over to check the noise.' },
    map: [
      '###################',
      '#...#.......#.....#',
      '#.M.#..O.O..#..$..#',
      '#...#.......#.....#',
      '#...#...P...#..P..#',
      '##.###.....###.####',
      '#.................#',
      '#..P..C.....C..P..#',
      '#.................#',
      '#.$.p.b.o...p...o.#',
      '#########S#########',
    ],
    guards: [
      { path: [[1, 6], [17, 6]], wait: 2 },
      { path: [[6, 1], [10, 1], [10, 4], [6, 4]], wait: 1.6 },
    ],
    cams: [],
  },
  {
    name: 'Eyes Everywhere', theme: 'egypt', target: 'banana', stones: 2,
    poses: ['victory', 'flex', 'tango'],
    intro: { title: 'Security cameras', text: 'Cameras sweep a red beam across the floor. If it catches you, guards come running to check. Freeze in a correct pose on a pedestal and the camera only sees a statue.' },
    map: [
      '#####################',
      '#.....#.......#.....#',
      '#..M..#..O.O..#.$...#',
      '#.....#.......#.....#',
      '#..P..#...P...#..P..#',
      '#.....##.....##.....#',
      '###.####.....####.###',
      '#...................#',
      '#.C.C.C...O...C.C.C.#',
      '#...................#',
      '#..P....o...o.b..P..#',
      '#.$...............$.#',
      '##########S##########',
    ],
    guards: [
      { path: [[1, 7], [7, 7]], wait: 1.8 },
      { path: [[1, 1], [5, 1], [5, 5], [1, 5]], wait: 1.2 },
    ],
    cams: [{ at: [13, 6], face: 'S', sweep: 70 }],
  },
  {
    name: 'Tomb of the Toast', theme: 'egypt', target: 'toast', stones: 2,
    poses: ['flex', 'tango', 'disco', 'ballerina'],
    intro: { title: 'Desert Wing', text: 'Three guards tonight. Plants and statues block their view: use them as cover.' },
    map: [
      '#####################',
      '#...#.....#.....#...#',
      '#.$.#..O..#..M..#.$.#',
      '#...#.....#.....#...#',
      '#...#..P..#..P..#...#',
      '##.###...###...###.##',
      '#...................#',
      '#.O..p..O...O..p..O.#',
      '#...................#',
      '####.###.....###.####',
      '#.b.o..#..P..#..o...#',
      '#..P...#.....#...P..#',
      '##########S##########',
    ],
    guards: [
      { path: [[1, 6], [19, 6], [19, 8], [1, 8]], wait: 1.2 },
      { path: [[11, 1], [15, 1], [15, 4], [11, 4]], wait: 1.4 },
      { path: [[7, 1]], look: [-40, 40] },
    ],
    cams: [{ at: [10, 5], face: 'S', sweep: 80 }, { at: [0, 7], face: 'E', sweep: 50 }],
  },
  {
    name: 'The Glass House', theme: 'modern', target: 'pizza', stones: 2,
    poses: ['victory', 'pitcher', 'hero', 'disco'],
    intro: { title: 'The Modern Wing', text: 'Glass cases stop you, but not the guards’ eyes. Plan your route.' },
    map: [
      '#####################',
      '#.........#.........#',
      '#.C.C.C...#..C.M.C..#',
      '#.........#.........#',
      '#..P...C.....C...P..#',
      '#.........#.........#',
      '#####.#######.#######',
      '#.........#.........#',
      '#.$.C..P..#..C...o..#',
      '#.........#.........#',
      '#..o..C.......C..$..#',
      '#...b...............#',
      '##########S##########',
    ],
    guards: [
      { path: [[1, 1], [9, 1], [9, 5], [1, 5]], wait: 1.0 },
      { path: [[11, 3], [19, 3], [19, 5], [11, 5]], wait: 1.3 },
      { path: [[1, 7], [8, 7]], wait: 1.4 },
    ],
    cams: [{ at: [8, 6], face: 'N', sweep: 70 }, { at: [20, 8], face: 'W', sweep: 60 }],
  },
  {
    name: 'The Grand Finale', theme: 'classic', target: 'goose', stones: 3,
    poses: ['thinker', 'ballerina', 'pitcher', 'hero'],
    intro: { title: 'The big one', text: 'Four guards and three cameras guard the Scream of the Goose. Take your time.' },
    map: [
      '#######################',
      '#.....#.....M.....#...#',
      '#.$...#...........#.$.#',
      '#.....#..O.....O..#...#',
      '#..P......P...P.......#',
      '#.....#...........#...#',
      '###.#####.......#####.#',
      '#.......#...o...#.....#',
      '#..O....#.......#..P..#',
      '#.......###.#####.....#',
      '#...P...............o.#',
      '#.C...C.....p.....C...#',
      '#.....o...P.....P...$.#',
      '#...b.................#',
      '###########S###########',
    ],
    guards: [
      { path: [[7, 2], [17, 2], [17, 5], [7, 5]], wait: 1.0 },
      { path: [[12, 3]], look: [-60, 60] },
      { path: [[1, 10], [21, 10]], wait: 1.2 },
      { path: [[9, 6], [15, 6]], wait: 2.2 },
    ],
    cams: [{ at: [8, 8], face: 'W', sweep: 60 }, { at: [22, 11], face: 'W', sweep: 60 }, { at: [6, 1], face: 'W', sweep: 50 }],
  },
];

export const LEVEL_COUNT = LEVEL_DEFS.length;
export const WINGS = [
  { name: 'Grand Gallery', from: 1, to: 2 },
  { name: 'Desert Wing', from: 3, to: 4 },
  { name: 'Modern Wing', from: 5, to: 6 },
];
export const INTROS = Object.fromEntries(LEVEL_DEFS.map((d, i) => [i + 1, d.intro]));

export function makeLevel(n) {
  const d = LEVEL_DEFS[Math.max(0, Math.min(LEVEL_COUNT, n) - 1)];
  const grid = d.map.map(r => r.split(''));
  const H = grid.length, W = grid[0].length;
  const spots = [], stones = [], loot = [];
  let start = null, target = null, k = 0;
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const ch = grid[r][c];
    if (ch === 'S') start = [c, r];
    else if (ch === 'M') target = [c, r];
    else if (ch === 'P') spots.push({ c, r, pose: d.poses[(k++ * 2 + c + r) % d.poses.length] });
    else if (ch === 'o') stones.push([c, r]);
    else if (ch === '$') loot.push([c, r]);
  }
  return {
    n, name: d.name, theme: d.theme, wing: WINGS.find(w => n >= w.from && n <= w.to).name,
    grid, W, H, start, targetTile: target, spots, stones, loot,
    startStones: d.stones, poses: d.poses, guards: d.guards, cams: d.cams,
    target: MASTERPIECES.find(m => m.id === d.target) || MASTERPIECES[0],
    tutorial: n === 1, reward: 100 + n * 40,
  };
}
