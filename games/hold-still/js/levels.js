/*
 * The museum levels. Each map is a grid of 2 m tiles, drawn in text:
 *
 *   #  wall                      .  floor                  S  start, and the exit door
 *   M  the masterpiece (easel)    P  statue pedestal: stand on it and strike the pose on its sign to hide
 *   O  statue on a plinth         p  big potted plant       (both block movement and sight)
 *   C  glass case with a vase     J  jewellery case: hold the action key next to it to open it
 *   h  sofa: crouch behind it and flashlights pass over you
 *   x  crates: low cover, like a sofa
 *   b  bench (the thief sits down when things are calm)     t  table
 *   r  velvet rope barrier: jump over it; guards walk round
 *   V  air vent in a wall: crouch to crawl through; guards cannot follow or see in
 *   =  pipe overhead: jump to grab it and hang       +  pipe over a laser floor
 *   ~  laser floor: step on it and the guards come running
 *   z  laser gate that blinks on and off
 *   F  frying pan on a stool: knock a guard out from behind, then take his uniform
 *   o  a stone to throw
 *
 * Guards walk their `path` (tile coordinates [col, row]) in a loop, pausing `wait` seconds at each corner
 * to look around. A guard with one point stands guard and slowly looks left and right (`look`, degrees,
 * 0 = facing south / down the map, 90 = east).
 * Cameras hang on a wall tile and sweep `sweep` degrees around the direction they `face` (N, E, S or W).
 */
import { MASTERPIECES } from './art.js';

export const TILE = 2;
const HT = TILE / 2;

// ---- what each tile is made of: collision boxes, sight and cover ---------------------------------
const SQUARE = { '#': 0, V: 0, O: 0.4, p: 0.5, C: 0.33, J: 0.33, M: 0.38, t: 0.34, F: 0.55, x: 0.22 };
const OPAQUE = new Set(['#', 'V', 'O', 'p']);
const LOW = new Set(['h', 'x']);                     // hides a crouching thief
export const PIPE = new Set(['=', '+']);
export const LASER = new Set(['~', '+', 'z']);
const ROPE_LINKS = new Set(['r', '#']);

const atOf = grid => (c, r) => (r < 0 || r >= grid.length || c < 0 || c >= grid[0].length ? '#' : grid[r][c]);

/** Which way a sofa faces (0 = south / +z, PI/2 = east): its back to a wall, or to the sofa behind it. */
export function sofaYaw(grid, c, r) {
  const at = atOf(grid);
  if (at(c, r - 1) === '#') return 0;
  if (at(c, r + 1) === '#') return Math.PI;
  if (at(c - 1, r) === '#') return Math.PI / 2;
  if (at(c + 1, r) === '#') return -Math.PI / 2;
  if (at(c, r + 1) === 'h') return Math.PI;     // back to back
  if (at(c, r - 1) === 'h') return 0;
  return 0;
}
/** Which neighbours a rope or pipe tile joins up with: { n, s, e, w } */
export function links(grid, c, r, set) {
  const at = atOf(grid);
  return { n: set.has(at(c, r - 1)), s: set.has(at(c, r + 1)), e: set.has(at(c + 1, r)), w: set.has(at(c - 1, r)) };
}
/** The axis a vent runs along: 'z' if it joins rooms to the north and south, else 'x'. */
export function ventAxis(grid, c, r) {
  const at = atOf(grid);
  return at(c, r - 1) !== '#' && at(c, r + 1) !== '#' ? 'z' : 'x';
}

/**
 * The shape of one tile for collision, sight and path-finding.
 * boxes: [x0, z0, x1, z1] relative to the tile centre. pass: who may go through anyway
 * ('crouch' = a crouching thief, 'jump' = a jumping thief).
 */
export function tileShape(grid, c, r) {
  const ch = atOf(grid)(c, r), boxes = [];
  if (ch in SQUARE) { const k = SQUARE[ch]; boxes.push([-HT + k, -HT + k, HT - k, HT - k]); }
  else if (ch === 'b') boxes.push([-0.82, -0.32, 0.82, 0.32]);
  else if (ch === 'h') {
    const yaw = sofaYaw(grid, c, r), bx = -Math.sin(yaw) * 0.32, bz = -Math.cos(yaw) * 0.32;
    const along = Math.abs(Math.sin(yaw)) < 0.5; // faces north/south: long side along x
    const w = 0.96, d = 0.46;
    boxes.push(along ? [bx - w, bz - d, bx + w, bz + d] : [bx - d, bz - w, bx + d, bz + w]);
  } else if (ch === 'r') {
    const L = links(grid, c, r, ROPE_LINKS), k = 0.12;
    boxes.push([-k, -k, k, k]);
    if (L.e) boxes.push([0, -k, HT, k]);
    if (L.w) boxes.push([-HT, -k, 0, k]);
    if (L.s) boxes.push([-k, 0, k, HT]);
    if (L.n) boxes.push([-k, -HT, k, 0]);
  }
  return {
    ch, boxes, solid: boxes.length > 0, opaque: OPAQUE.has(ch), low: LOW.has(ch),
    pass: ch === 'V' ? 'crouch' : ch === 'r' ? 'jump' : null,
    // guards keep off the laser floors (they know where the lasers are) and cannot use vents or hop ropes
    block: boxes.length > 0 || ch === '~' || ch === '+',
  };
}
const MAP1 = [
  '##############################',
  '#.......p#p........p#P......p#',
  '#.J....J.#.O..M..O..#........#',
  '#........#..........#..h.....#',
  '#......................h.....#',
  '#........#..h....h..#......J.#',
  '#.P..O...#P.........#........#',
  '#........#####..#####........#',
  '#........#......P...#.....h..#',
  '#....h................o...h..#',
  '#.J.o..P.#..hh....J.#........#',
  '#p.......#..........#p.......#',
  '####..########..########..####',
  '#p..........................p#',
  '#.........O.........O........#',
  '#.....hh..............hh.....#',
  '#.............o..............#',
  '#..P.......b.......b......P..#',
  '#............................#',
  '###############S##############',
];
const MAP2 = [
  '################################',
  '#.......O..#orO...OrP#........p#',
  '#.J.r......#.r..M..r.#..h..r...#',
  '#...r......#.r.....r.#..h..r.J.#',
  '#...r..h.....rrrrrrr.......r...#',
  '#.J.r......#.........#.....r...#',
  '#...r...P..#.........#.....r.J.#',
  '#p.........#p.......p#.o.......#',
  '#####..########..########..#####',
  '#.....h.....P...J............o.#',
  '#..rrrrrr..rrrrrrrrrr..rrrrrr..#',
  '#O............................O#',
  '#..rrrrrrrrrrrr..rrrrrrrrrrrr..#',
  '#..................P.....h.....#',
  '####..#########..#########..####',
  '#.......J.#O........O#.o......J#',
  '#.P.......#.rrr..rrr.#.........#',
  '#..............................#',
  '#..hh.....#..........#.....hh..#',
  '#.........#..b....b..#.........#',
  '#p.....b..#..........#..P.....p#',
  '###############S################',
];
const MAP3 = [
  '##################################',
  '#J..O#..O..#.O......O.#.........J#',
  '#....#.....#....M.P...#..........#',
  '#....V.....#..........#...O..O...#',
  '#.J..#..O..V..........#..........#',
  '######.....#.x......x.#..........#',
  '#..........#..........V..........#',
  '#...x....P.#p........p#..........#',
  '#..........#####..#####...x.....J#',
  '#J.....x...#..........#...x......#',
  '#......x...#........P.#..........#',
  '#..........#..........#..........#',
  '#............x...J............P..#',
  '#..o.......#..........#..........#',
  '#..........#...o......#o.........#',
  '#.........p#p........p#.........p#',
  '#####.###V######..######V###.#####',
  '#J...............................#',
  '#.......O.................O......#',
  '#...................o............#',
  '#...x........................x...#',
  '#...........P.........P..........#',
  '#p..............................p#',
  '#################S################',
];
const MAP4 = [
  '##################################',
  '#~~~~~....p#O........O#.........p#',
  '#~J~~~.....#....M.P...#......O...#',
  '#J=+++=..................x.......#',
  '#~~~~~.....#..........#..x.......#',
  '#~~~~~.....#.J......J.#........P.#',
  '#..........#..........#..........#',
  '#..........#####..#####..........#',
  '#.......x..#..=....=..#..........#',
  '#...O...x..#~~+~~~~+~~#.....~~~~~#',
  '#..........#~~+~~~~+~~#.....~~~J~#',
  '#..........#~~+~~~~+~~#....=+++=J#',
  '#.P........#~~+~~~~+~~#.....~~~~~#',
  '#.....J....#~~+~~~~+~~#...h.~~~~~#',
  '#........o.#..=....=..#.o........#',
  '#p..........p........p..........p#',
  '#####.##########..##########.#####',
  '#J..............................J#',
  '#.....O....................O.....#',
  '#..................o.............#',
  '#................................#',
  '#..x.......P..hh......P.......x..#',
  '#................................#',
  '################S#################',
];
const MAP5 = [
  '####################################',
  '#..........#O..........O#..........#',
  '#.J........#.....M..P...#........J.#',
  '#.......P..#............#..P.......#',
  '#..........#.J........J.#..........#',
  '#..................................#',
  '#.....O....#............#....O.....#',
  '#..........#.h........h.#..........#',
  '#..........#p..........p#..........#',
  '#.J........######..######........J.#',
  '#..........#............#..........#',
  '#......h...#P...........#..xx......#',
  '#......h...#.....J......#..........#',
  '#...P..........................P...#',
  '#........o.#..h......h..#.o........#',
  '#p.........#............#.........p#',
  '#####.#########.####.#########.#####',
  '#........p#..............#.........#',
  '#.......F.#.O..........O.#.xx..xx..#',
  '#..t..t...#..............#.x.......#',
  '#................o.......#........F#',
  '#.........#........................#',
  '#.t.......#..hh......hh..#..x..xx..#',
  '#.......h.#..............#.........#',
  '#xx.....h.#.P..........P.#J.......J#',
  '##################S#################',
];
const MAP6 = [
  '######################################',
  '#..........o#.O........O.#....J......#',
  '#.J..J...O..#.....M......V.J......J..#',
  '#...........#.......P....#......O....#',
  '#rrrrrr.....#............#..........J#',
  '#...........z.J........J.z...........#',
  '#...........#............######V######',
  '#........P..#............#...........#',
  '#...hh......V...h....h...#...........#',
  '#...........#............#..xx.....P.#',
  '#p..........#p..........p#o..........#',
  '#####z############..############z#####',
  '#J..........#p..........p#....r......#',
  '#........h..#..=......=..#.h..r....J.#',
  '#........h..#~~+~~~~~~+~~#.h..r......#',
  '#.....O.....#~~+~~~~~~+~~#....r..O...#',
  '#...........z~~+~~~~~~+~~z....r.....o#',
  '#..P........#~~+~~~~~~+~~#....r......#',
  '#...........#..=......=..#..P.r....J.#',
  '#J....x...o.#p..........p#...........#',
  '####z#############..#############.####',
  '#.......x#O.................O#.xx....#',
  '#.F......#.........o.........#.....F.#',
  '#...t......rrrrrrr...rrrrrrr.........#',
  '#........#...................#...t...#',
  '#.....Fh.#....h........h.....#.....x.#',
  '#x.......#...................#.J.....#',
  '###################S##################',
];

const LEVEL_DEFS = [
  {
    name: 'The Night Shift', theme: 'classic', target: 'duck', stones: 1, map: MAP1,
    poses: ['thinker', 'victory'],
    intro: {
      title: 'Crouch and pocket the jewels', icon: 'crown',
      text: 'Five guards on the night shift. Steal the painting and get it out through the EXIT. On the way, empty the glass jewellery cases for extra loot.',
      teach: [['C', 'TAP CROUCH', 'Crouch: quieter, slower, and flashlights pass right over you behind a sofa or crates.'],
        ['hold E', 'hold OPEN', 'Open a jewellery case and grab what is inside.']],
    },
    guards: [
      { path: [[3, 13], [26, 13]], wait: 1.5 },
      { path: [[3, 4], [7, 4], [7, 8], [3, 8]], wait: 1.2 },
      { path: [[22, 2], [27, 2], [27, 10], [22, 10]], wait: 1.2 },
      { path: [[14, 4]], look: [-60, 60] },
      { path: [[11, 9], [18, 9]], wait: 2 },
    ],
    cams: [],
  },
  {
    name: 'Velvet Ropes', theme: 'classic', target: 'goose', stones: 2, map: MAP2,
    poses: ['thinker', 'victory', 'flex'],
    intro: {
      title: 'Jump the ropes', icon: 'footprint',
      text: 'The masterpiece is roped off, and the guards always walk the long way round the velvet ropes. You don’t have to.',
      teach: [['SPACE', 'tap JUMP', 'Jump over a rope barrier. Landing makes a little noise.']],
    },
    guards: [
      { path: [[12, 6], [20, 6]], wait: 1.5 },
      { path: [[6, 2], [9, 2], [9, 6], [6, 6]], wait: 1 },
      { path: [[22, 1], [26, 1], [26, 6], [22, 6]], wait: 1 },
      { path: [[2, 11], [29, 11]], wait: 1 },
      { path: [[1, 16], [8, 16], [8, 19], [1, 19]], wait: 1.2 },
      { path: [[23, 19], [30, 17]], wait: 1.5 },
    ],
    cams: [{ at: [31, 9], face: 'W', sweep: 50 }],
  },
  {
    name: 'Tomb of Secrets', theme: 'egypt', target: 'cat', stones: 2, map: MAP3,
    poses: ['victory', 'flex', 'tango'],
    intro: {
      title: 'Crawl through the vents', icon: 'cctv-camera',
      text: 'Old air vents run through the tomb walls. One of them leads to a treasure room nobody has opened in years. Cameras watch the halls.',
      teach: [['C', 'CROUCH', 'Crouch, then walk into a vent: guards can’t follow you in there, and can’t see you either.']],
    },
    guards: [
      { path: [[16, 4]], look: [-60, 60] },
      { path: [[13, 7], [20, 7]], wait: 1.5 },
      { path: [[13, 10], [19, 10], [19, 14], [13, 14]], wait: 1 },
      { path: [[2, 7], [9, 9], [9, 14], [2, 14]], wait: 1 },
      { path: [[24, 2], [31, 2], [31, 14], [24, 14]], wait: 1 },
      { path: [[2, 17], [31, 17]], wait: 1.2 },
    ],
    cams: [{ at: [12, 8], face: 'S', sweep: 60 }, { at: [33, 10], face: 'W', sweep: 60 }, { at: [0, 20], face: 'E', sweep: 50 }],
  },
  {
    name: 'Laser Hall', theme: 'egypt', target: 'pizza', stones: 2, map: MAP4,
    poses: ['flex', 'tango', 'disco', 'ballerina'],
    intro: {
      title: 'Hang from the pipes', icon: 'siren',
      text: 'Red lines on the floor are lasers: step on one and every guard nearby comes running. Water pipes run right over them.',
      teach: [['SPACE', 'JUMP', 'Under a pipe: jump up and grab it. Move along it hand over hand.'],
        ['SPACE', 'JUMP', 'Hanging: let go and drop. Make sure there is no laser under you!']],
    },
    guards: [
      { path: [[13, 3], [20, 3]], wait: 2 },
      { path: [[13, 15], [20, 15]], wait: 2 },
      { path: [[7, 6], [10, 6], [10, 13], [3, 13]], wait: 1 },
      { path: [[24, 6], [32, 6]], wait: 1.5 },
      { path: [[9, 3]], look: [60, 120] },
      { path: [[24, 3]], look: [-120, -60] },
      { path: [[2, 17], [31, 17]], wait: 1.2 },
    ],
    cams: [{ at: [0, 19], face: 'E', sweep: 50 }, { at: [33, 5], face: 'W', sweep: 60 }],
  },
  {
    name: 'Staff Only', theme: 'modern', target: 'fries', stones: 2, map: MAP5,
    poses: ['victory', 'pitcher', 'hero', 'disco'],
    intro: {
      title: 'Frying pan, then the uniform', icon: 'police-badge',
      text: 'Two guards never leave the masterpiece. Get a frying pan from the staff kitchen. BONG! Wear his uniform and the guards take you for one of them, as long as you walk calmly and keep your distance. He wakes up after a while, and he wants his clothes back.',
      teach: [['E', 'BONK', 'With a pan, sneak up behind a guard and press E.'],
        ['hold E', 'hold TAKE', 'Take the knocked-out guard’s uniform.']],
    },
    guards: [
      { path: [[5, 22]], look: [-100, -80] },
      { path: [[15, 6]], look: [-15, 15] },
      { path: [[20, 6]], look: [-15, 15] },
      { path: [[13, 3], [22, 3]], wait: 1.5 },
      { path: [[12, 10], [23, 10], [23, 15], [12, 15]], wait: 1 },
      { path: [[3, 4], [9, 4], [9, 12], [3, 12]], wait: 1 },
      { path: [[26, 5], [33, 5], [33, 12], [26, 12]], wait: 1 },
      { path: [[26, 20], [33, 20]], wait: 1.5 },
    ],
    cams: [{ at: [11, 3], face: 'W', sweep: 60 }, { at: [35, 8], face: 'W', sweep: 60 }, { at: [12, 9], face: 'S', sweep: 50 }],
  },
  {
    name: 'The Grand Finale', theme: 'modern', target: 'banana', stones: 3, map: MAP6,
    poses: ['thinker', 'ballerina', 'pitcher', 'hero'],
    intro: {
      title: 'Everything at once', icon: 'crown',
      text: 'Ropes, vents, pipes, pans, eight guards and four cameras. And new laser gates that blink on and off: wait for them to go dark, then slip through.',
      teach: [['C', 'CROUCH', 'Crouch behind sofas and through vents.'], ['SPACE', 'JUMP', 'Jump ropes, grab pipes.'], ['E', 'BONK', 'Pans and uniforms.']],
    },
    guards: [
      { path: [[18, 6]], look: [-40, 40] },
      { path: [[14, 3], [23, 3]], wait: 1.5 },
      { path: [[14, 19], [23, 19]], wait: 2 },
      { path: [[3, 13], [7, 13], [7, 18], [3, 18]], wait: 1 },
      { path: [[26, 12], [29, 12], [29, 18], [26, 18]], wait: 1 },
      { path: [[11, 21], [27, 21]], wait: 1.5 },
      { path: [[7, 6], [10, 9], [2, 9], [2, 6]], wait: 1 },
      { path: [[3, 24]], look: [-100, -80] },
    ],
    cams: [{ at: [0, 16], face: 'E', sweep: 50 }, { at: [37, 3], face: 'W', sweep: 60 }, { at: [14, 11], face: 'S', sweep: 50 }, { at: [37, 23], face: 'W', sweep: 60 }],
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
  const spots = [], stones = [], loot = [], pans = [];
  let start = null, target = null, k = 0;
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const ch = grid[r][c];
    if (ch === 'S') start = [c, r];
    else if (ch === 'M') target = [c, r];
    else if (ch === 'P') spots.push({ c, r, pose: d.poses[(k++ * 2 + c + r) % d.poses.length] });
    else if (ch === 'o') stones.push([c, r]);
    else if (ch === 'J') loot.push([c, r]);
    else if (ch === 'F') pans.push([c, r]);
  }
  const has = chs => d.map.some(row => [...chs].some(ch => row.includes(ch)));
  return {
    n, name: d.name, theme: d.theme, wing: WINGS.find(w => n >= w.from && n <= w.to).name,
    grid, W, H, start, targetTile: target, spots, stones, loot, pans,
    startStones: d.stones, poses: d.poses, guards: d.guards, cams: d.cams,
    features: { crouch: true, jump: true, ropes: has('r'), vents: has('V'), pipes: has('=+'), lasers: has('~+z'), pans: pans.length > 0 },
    target: MASTERPIECES.find(m => m.id === d.target) || MASTERPIECES[0],
    tutorial: n === 1, reward: 100 + n * 40,
  };
}
