/* Everything you can tune: guns, soldiers, modes, difficulty. Distances in metres, times in seconds, angles in radians. */

/* damage: body; head and legs are multiples. near/far: full damage up to near, `least` of it from far on.
 * hip/aim: spread of the first shot; bloom: what every shot adds; kick: [up, sideways] of the view; move: walking speed factor.
 * like: distance the bots try to keep. The reload times are the lengths of the arm animations. */
export const GUNS = {
  ar: { name: 'Vanta AR', kind: 'Assault rifle', mag: 30, spare: 120, rate: 60 / 690, auto: true, damage: 24, head: 2.1, legs: .8, near: 24, far: 48, least: .7, hip: .026, aim: .0016, bloom: .0024, kick: [.0088, .0042], fov: 50, aimTime: .2, move: .97, reload: 1.68, reloadEmpty: 2.38, like: [7, 26], text: 'Steady at every distance' },
  smg: { name: 'Hornet SMG', kind: 'Submachine gun', mag: 32, spare: 160, rate: 60 / 900, auto: true, damage: 18, head: 1.9, legs: .85, near: 11, far: 28, least: .55, hip: .021, aim: .0042, bloom: .0019, kick: [.0062, .0048], fov: 56, aimTime: .15, move: 1.05, reload: 1.68, reloadEmpty: 2.3, like: [3, 13], text: 'Fast, for rooms and corners' },
  shotgun: { name: 'Breaker 12', kind: 'Pump shotgun', mag: 6, spare: 36, rate: .95, auto: false, pellets: 9, damage: 17, head: 1.3, legs: .85, near: 9, far: 22, least: .22, hip: .052, aim: .040, bloom: 0, kick: [.05, .012], fov: 58, aimTime: .19, move: 1, reload: 0, reloadEmpty: 0, shell: .46, like: [1.5, 5], text: 'One good shot up close' },
  sniper: { name: 'Longreach', kind: 'Bolt-action sniper', mag: 5, spare: 25, rate: 1.3, auto: false, damage: 92, head: 2.5, legs: .8, near: 80, far: 100, least: 1, hip: .075, aim: .0002, bloom: 0, kick: [.045, .008], fov: 17, scope: true, aimTime: .27, move: .92, reload: 1.68, reloadEmpty: 2.22, like: [16, 48], text: 'Owns the long lanes' },
  pistol: { name: 'Pike Sidearm', kind: 'Pistol', mag: 15, spare: 90, rate: .14, auto: false, damage: 27, head: 2.1, legs: .8, near: 14, far: 32, least: .6, hip: .017, aim: .0028, bloom: .006, kick: [.015, .006], fov: 58, aimTime: .14, move: 1.07, reload: 1.64, reloadEmpty: 2.3, like: [4, 14], text: 'Always with you' },
};
export const PRIMARY = ['ar', 'smg', 'shotgun', 'sniper'];

/* each: how many you get per life; fuse: seconds after it leaves the hand.
 * flash: full = seconds of plain white, fade = seconds until you see normally again. Seen on the screen: the whole time.
 * Off the screen: less, the further it is from the edge of the screen (nothing at `turn` radians) and from you (nothing at `far` metres).
 * frag: full damage up to near, none from far on.
 * smoke: grow = seconds until the cloud is full, last = seconds it stays thick, fade = seconds until it is gone; hide = metres of smoke nobody can see through. */
export const NADES = {
  flash: { name: 'Flash grenade', each: 2, fuse: 1.35, full: 2, fade: 1.1, turn: 2.6, far: 26 },
  frag: { name: 'Frag grenade', each: 1, fuse: 2.2, damage: 165, near: 1.6, far: 7.5 },
  smoke: { name: 'Smoke grenade', each: 1, fuse: 1.3, grow: 1.5, last: 13, fade: 3.5, hide: 3 },
};
/* half of what a bot sees at once, sideways and up: the same as your screen */
export const VIEW = [.94, .65];

export const SQUADS = {
  night: { name: 'Nightfall', soldiers: ['ghost', 'spectre', 'wraith'] },
  iron: { name: 'Ironside', soldiers: ['vex', 'brick', 'zero'] },
};
/* gun: what this soldier carries as a bot */
export const SOLDIERS = {
  ghost: { name: 'Ghost', squad: 'night', gun: 'ar', role: 'Long coat, quiet steps' },
  spectre: { name: 'Spectre', squad: 'night', gun: 'smg', role: 'First through the door' },
  wraith: { name: 'Wraith', squad: 'night', gun: 'sniper', role: 'Watches the long lanes' },
  vex: { name: 'Vex', squad: 'iron', gun: 'smg', role: 'Always on the move' },
  brick: { name: 'Brick', squad: 'iron', gun: 'shotgun', role: 'Heavy plates, short range' },
  zero: { name: 'Zero', squad: 'iron', gun: 'ar', role: 'One arm is a machine' },
};

/* dir: folder in assets; hold: what the third rule is about; spot: where the soldier stands in the menu; ground: light that comes back from the floor */
export const MAPS = {
  city: { name: 'Old town', dir: 'assets/map/', hold: 'fountain', spot: { x: -.2, z: 7, yaw: 3.3 }, ground: [.78, .57, .36], size: 14.1e6, text: 'Desert town, short streets.' },
  harbor: { name: 'Harbour', dir: 'assets/map-harbor/', hold: 'crane', spot: { x: 0, z: -11, yaw: 1 }, ground: [.5, .5, .49], size: 14.1e6, text: 'Ship, containers and warehouse. A bigger map.' },
};

/* tough (in RULES): how much extra health the smaller side gets */
/* team sizes [you and yours, the others]; map: which gates and starting points of the town are used */
export const SIZES = {
  '1v1': { teams: [1, 1], map: '1v1', text: 'Duel. The gates are barred, so the map is smaller.' },
  '2v2': { teams: [2, 2], map: '2v2', text: 'You and one partner.' },
  '3v3': { teams: [3, 3], map: '3v3', text: 'Full squads. The whole map.' },
  '2v3': { teams: [2, 3], map: '2v3', text: 'You are one fewer. Your side is tougher.' },
};
export const RULES = {
  dm: { name: 'Deathmatch', text: 'Respawn and keep fighting. First side to the target wins.', limit: { '1v1': 10, '2v2': 20, '3v3': 30, '2v3': 25 }, time: 300, respawn: 3, tough: .8 },
  rounds: { name: 'Rounds', text: 'One life each. First side to win 5 rounds.', limit: { '1v1': 5, '2v2': 5, '3v3': 5, '2v3': 5 }, time: 90, respawn: 0, tough: 1.9 },
  hold: { name: 'Hold the $', text: 'Stand at the $ to score. First side to 100.', limit: { '1v1': 60, '2v2': 100, '3v3': 100, '2v3': 100 }, time: 360, respawn: 3, tough: 2.2 },
};

/* react: seconds until a bot shoots at someone it sees; err: how far off it aims at first; settle: how fast that shrinks;
 * turn: how fast it turns; hurt: how much its bullets hurt you; brave: how often it pushes instead of holding an angle */
export const LEVELS = {
  easy: { name: 'Easy', react: .62, err: .085, floor: .017, settle: 1.1, turn: 4.2, hurt: .55, brave: .45, fov: 1.0, burst: .75 },
  normal: { name: 'Normal', react: .4, err: .058, floor: .0095, settle: .72, turn: 6.5, hurt: .8, brave: .6, fov: 1.15, burst: 1 },
  hard: { name: 'Hard', react: .26, err: .038, floor: .0055, settle: .5, turn: 9.5, hurt: 1, brave: .7, fov: 1.3, burst: 1.25 },
};

export const RANKS = [[0, 'Recruit'], [400, 'Private'], [1200, 'Corporal'], [2600, 'Sergeant'], [4800, 'Lieutenant'], [8000, 'Captain'], [12500, 'Major'], [19000, 'Colonel'], [28000, 'Commander'], [40000, 'Legend']];
export const rank = xp => { let i = 0; while (i + 1 < RANKS.length && xp >= RANKS[i + 1][0]) i++; const a = RANKS[i][0], b = RANKS[i + 1]?.[0]; return { i, name: RANKS[i][1], next: RANKS[i + 1]?.[1], part: b ? (xp - a) / (b - a) : 1, left: b ? b - xp : 0 }; };
/** name and text of a rule on this map */
export const ruleText = (rule, map) => ({ name: RULES[rule].name.replace('$', MAPS[map].hold), text: RULES[rule].text.replace('$', MAPS[map].hold) });
