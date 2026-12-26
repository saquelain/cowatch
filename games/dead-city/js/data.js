/* Everything you can tune: guns, soldiers, modes, difficulty. Distances in metres, times in seconds, angles in radians. */

/* damage: chest and stomach; head, arms (.85 if not given) and legs are multiples. sure: a hit in the head, body or arms always kills, vest or not. near/far: full damage up to near, `least` of it from far on.
 * hip/aim: spread of the first shot; bloom: what every shot adds; kick: [up, sideways] of the view; move: walking speed factor.
 * like: distance the bots try to keep. The reload times are the lengths of the arm animations. */
export const GUNS = {
  ar: { name: 'Vanta AR', kind: 'Assault rifle', mag: 30, spare: 120, rate: 60 / 690, auto: true, damage: 24, head: 2.1, legs: .8, near: 24, far: 48, least: .7, hip: .026, aim: .0016, bloom: .0024, kick: [.0088, .0042], fov: 50, aimTime: .2, move: .97, reload: 1.68, reloadEmpty: 2.38, like: [7, 26], text: 'Steady at every distance' },
  smg: { name: 'Hornet SMG', kind: 'Submachine gun', mag: 32, spare: 160, rate: 60 / 900, auto: true, damage: 19, head: 1.9, legs: .85, near: 11, far: 28, least: .55, hip: .021, aim: .0042, bloom: .0019, kick: [.0062, .0048], fov: 56, aimTime: .15, move: 1.05, reload: 1.68, reloadEmpty: 2.3, like: [3, 13], text: 'Fast, for rooms and corners' },
  shotgun: { name: 'Breaker 12', kind: 'Pump shotgun', mag: 6, spare: 36, rate: .95, auto: false, pellets: 9, damage: 22, head: 1.3, legs: .85, near: 11, far: 26, least: .28, hip: .044, aim: .032, bloom: 0, kick: [.05, .012], fov: 58, aimTime: .19, move: 1, reload: 0, reloadEmpty: 0, shell: .46, like: [2, 9], text: 'One good shot up close' },
  sniper: { name: 'Longreach', kind: 'Bolt-action sniper', mag: 5, spare: 25, rate: 1.45, auto: false, damage: 120, head: 2.5, arms: 1, legs: .75, sure: true, near: 80, far: 100, least: 1, hip: .075, aim: .0002, bloom: 0, kick: [.045, .008], fov: 17, scope: true, aimTime: .27, move: .92, reload: 1.68, reloadEmpty: 2.22, like: [16, 48], text: 'One hit in the body kills, vest or not' },
  scout: { name: 'Harrier', kind: 'Light sniper rifle', mag: 6, spare: 36, rate: .95, cycle: 1.35, auto: false, damage: 101, head: 2.2, legs: .8, near: 60, far: 100, least: .9, hip: .05, aim: .0003, bloom: 0, kick: [.03, .006], fov: 24, scope: true, aimTime: .19, move: 1.02, reload: 1.68, reloadEmpty: 2.22, like: [12, 40], text: 'Light and quick. A vest stops the first hit' },
  pistol: { name: 'Pike Sidearm', kind: 'Pistol', mag: 15, spare: 90, rate: .14, auto: false, damage: 27, head: 2.1, legs: .8, near: 14, far: 32, least: .6, hip: .017, aim: .0028, bloom: .006, kick: [.015, .006], fov: 58, aimTime: .14, move: 1.07, reload: 1.64, reloadEmpty: 2.3, like: [4, 14], text: 'Always with you' },
};
export const PRIMARY = ['ar', 'smg', 'shotgun', 'sniper', 'scout'];

/* The vest everybody starts a life with. full: what it can take; part: how much of a hit goes into it. Only chest and stomach are covered: not the head, arms and legs, and it does not help against explosions. */
export const VEST = { full: 50, part: .5 };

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
/* gun: what this soldier carries as a bot. The two marksmen always carry the same rifle in a match, one time the heavy one, one time the light one (`or`): otherwise the side with the Longreach wins nearly always. */
export const SOLDIERS = {
  ghost: { name: 'Ghost', squad: 'night', gun: 'ar', role: 'Long coat, quiet steps' },
  spectre: { name: 'Spectre', squad: 'night', gun: 'smg', role: 'First through the door' },
  wraith: { name: 'Wraith', squad: 'night', gun: 'sniper', or: 'scout', role: 'Watches the long lanes' },
  vex: { name: 'Vex', squad: 'iron', gun: 'smg', or: 'ar', role: 'Always on the move' },
  brick: { name: 'Brick', squad: 'iron', gun: 'shotgun', role: 'Heavy plates, short range' },
  zero: { name: 'Zero', squad: 'iron', gun: 'sniper', or: 'scout', role: 'One arm is a machine' },
};

export const botGun = (who, light) => light && SOLDIERS[who].or || SOLDIERS[who].gun;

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
  // against the dead: how many of you there are
  ...Object.fromEntries([1, 2, 3, 4, 5, 6].map(n => ['z' + n, { teams: [n, 0], map: '3v3', crew: n, text: n === 1 ? 'Alone. You get up by yourself once.' : `You and ${n - 1} other${n > 2 ? 's' : ''}. Help each other up.` }])),
};
export const RULES = {
  dm: { name: 'Deathmatch', text: 'Respawn and keep fighting. First side to the target wins.', limit: { '1v1': 10, '2v2': 20, '3v3': 30, '2v3': 25 }, time: 300, respawn: 3, tough: 1.1 },
  rounds: { name: 'Rounds', text: 'One life each. First side to win 5 rounds.', limit: { '1v1': 5, '2v2': 5, '3v3': 5, '2v3': 5 }, time: 90, respawn: 0, tough: 2.7 },
  hold: { name: 'Hold the $', text: 'Stand at the $ to score. First side to 100.', limit: { '1v1': 60, '2v2': 100, '3v3': 100, '2v3': 100 }, time: 360, respawn: 3, tough: 3 },
  waves: { name: 'Zombies', text: 'All of you against the dead. Every wave is bigger. How long can you hold out?', limit: {}, time: 0, respawn: 0, tough: 0, crew: true },
};
/** the sizes that go with a rule */
export const sizes = rule => Object.keys(SIZES).filter(k => !!SIZES[k].crew === !!RULES[rule].crew);
export const sizeName = k => SIZES[k].crew === 1 ? 'Alone' : SIZES[k].crew ? String(SIZES[k].crew) : k;

/* The dead. grow: more health per wave; speed: first waves, later waves, how much it varies; reach: how close they have to be to hit; hurt: per hit; quick/swing: speed of getting up and of hitting */
export const ZOMBIES = {
  walker: { name: 'Walker', size: 1, hp: 85, grow: .1, speed: [1.25, 2.2, .5], hurt: 20, reach: 1.25, turn: 3.4, quick: 1, swing: 1.05, lunge: .8, slam: .4, pts: 60 },
  runner: { name: 'Runner', size: 1, hp: 60, grow: .085, speed: [4.7, 5.6, .8], hurt: 13, reach: 1.25, turn: 6, quick: 1.5, swing: 1.4, lunge: 1, slam: .25, pts: 80 },
  brute: { name: 'Brute', size: 1.16, hp: 750, grow: .11, speed: [1.9, 2.7, .3], hurt: 50, reach: 1.75, turn: 2.4, quick: .8, swing: .95, lunge: .7, slam: .75, push: 9, pts: 400 },
};
/* first, rest: seconds before the first wave and between waves; start, bonus, head, assist, revive: points; bleed: seconds on the ground; help: seconds to help somebody up; wind: seconds until you get up by yourself */
export const WAVES = { first: 14, rest: 24, start: 300, bonus: 120, head: 40, assist: 25, revive: 100, bleed: 40, help: 2.6, wind: 4.5, runners: 3, brutes: 5, joggers: 6, atOnce: 26, most: 150 };
/* damage of your shots after each 'Stronger rounds' */
export const POWER = [1, 1.5, 2.2, 3.2, 4.5];
export const SHOP = {
  ammo: { name: 'Ammunition', text: 'Both guns full', cost: 250 }, vest: { name: 'New vest', text: 'Takes half of every hit', cost: 250 }, nades: { name: 'Grenades', text: 'Frag, flash and smoke', cost: 300 },
  power: { name: 'Stronger rounds', text: 'All your shots hurt more', costs: [1000, 2500, 5000, 9000] }, wind: { name: 'Second wind', text: 'Gets you up by yourself once', cost: 1200 }, gun: { name: 'Another gun', text: '', cost: 600 },
};

/* react: seconds until a bot shoots at someone it sees; err: how far off it aims at first; settle: how fast that shrinks;
 * turn: how fast it turns; hurt: how much its bullets hurt you; dead: health and strength of zombies; brave: how often it pushes instead of holding an angle */
export const LEVELS = {
  easy: { name: 'Easy', react: .62, err: .085, floor: .017, settle: 1.1, turn: 4.2, hurt: .55, brave: .45, fov: 1.0, burst: .75, dead: [.8, .65] },
  normal: { name: 'Normal', react: .4, err: .058, floor: .0095, settle: .72, turn: 6.5, hurt: .8, brave: .6, fov: 1.15, burst: 1, dead: [1, 1] },
  hard: { name: 'Hard', react: .26, err: .038, floor: .0055, settle: .5, turn: 9.5, hurt: 1, brave: .7, fov: 1.3, burst: 1.25, dead: [1.25, 1.35] },
};

export const RANKS = [[0, 'Recruit'], [400, 'Private'], [1200, 'Corporal'], [2600, 'Sergeant'], [4800, 'Lieutenant'], [8000, 'Captain'], [12500, 'Major'], [19000, 'Colonel'], [28000, 'Commander'], [40000, 'Legend']];
export const rank = xp => { let i = 0; while (i + 1 < RANKS.length && xp >= RANKS[i + 1][0]) i++; const a = RANKS[i][0], b = RANKS[i + 1]?.[0]; return { i, name: RANKS[i][1], next: RANKS[i + 1]?.[1], part: b ? (xp - a) / (b - a) : 1, left: b ? b - xp : 0 }; };
/** name and text of a rule on this map */
export const ruleText = (rule, map) => ({ name: RULES[rule].name.replace('$', MAPS[map].hold), text: RULES[rule].text.replace('$', MAPS[map].hold) });

// ---------------------------------------------------------------- what you earn
/* parts for guns. do: what changes in the numbers of the gun. The shapes are in js/parts.js. */
const mul = (g, o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(g[k]) ? g[k].map(x => x * v) : g[k] * v]));
export const PARTS = {
  holo: { slot: 'sight', name: 'Holo sight', text: 'A wide window. Aims 15% faster.', do: g => mul(g, { aimTime: .85 }) },
  scope3: { slot: 'sight', name: '3x scope', text: 'Brings far enemies close. Aims a little slower.', do: g => ({ fov: 25, tube: true, ...mul(g, { aimTime: 1.25, aim: .7 }) }) },
  reflex: { slot: 'sight', name: 'Reflex sight', text: 'A clear red dot. Aims 15% faster.', do: g => mul(g, { aimTime: .85 }) },
  short: { slot: 'sight', name: 'Short scope', text: 'Less zoom, a wider view. Aims 25% faster.', do: g => ({ fov: g.fov < 20 ? 28 : 36, ...mul(g, { aimTime: .75 }) }) },
  brake: { slot: 'muzzle', name: 'Muzzle brake', text: 'A quarter less kick.', do: g => mul(g, { kick: .75 }) },
  choke: { slot: 'muzzle', name: 'Choke', text: 'Keeps the pellets 20% closer together.', do: g => mul(g, { hip: .8, aim: .8 }) },
  silencer: { slot: 'muzzle', name: 'Silencer', text: 'Enemies only hear you close by, and see no flash. A little less range.', do: g => ({ quiet: 14, ...mul(g, { near: .85, far: .85 }) }) },
  ext: { slot: 'mag', name: 'Big magazine', text: 'More rounds before you reload.', do: g => ({ mag: { 30: 42, 32: 45, 6: 8, 5: 8, 15: 22 }[g.mag] }) },
  quick: { slot: 'mag', name: 'Quick magazine', text: 'Reloads 25% faster.', do: g => ({ hurry: 1.25, ...mul(g, { reload: .8, reloadEmpty: .8 }) }) },
  laser: { slot: 'side', name: 'Laser', text: 'A third less spread from the hip.', do: g => ({ laser: true, ...mul(g, { hip: .67 }) }) },
  bolt: { slot: 'side', name: 'Smooth bolt', text: 'The next shot comes 18% sooner.', do: g => ({ cycle: 1.22 * (g.cycle || 1), ...mul(g, { rate: .82 }) }) },
  pump: { slot: 'side', name: 'Smooth pump', text: 'The next shot comes 18% sooner.', do: g => ({ cycle: 1.22, ...mul(g, { rate: .82 }) }) },
};
export const SLOTS = { sight: 'Sight', muzzle: 'Muzzle', mag: 'Magazine', side: 'Extra', paint: 'Paint' };
/* what the gun has from the start in each slot */
export const PLAIN = { sight: { ar: 'Red dot', smg: 'Red dot', shotgun: 'Ghost ring', sniper: 'Long scope', scout: 'Light scope', pistol: 'Iron sights' }, muzzle: 'Standard', mag: 'Standard', side: 'None' };
export const PAINTS = { factory: 'Factory', sand: 'Desert', night: 'Night', woodland: 'Woodland', digital: 'Digital', arctic: 'Arctic', carbon: 'Carbon', tiger: 'Tiger', crimson: 'Crimson', gold: 'Gold' };
/* points a gun needs for level 1, 2, 3 ... and what levels 2, 3 ... bring */
export const GUN_POINTS = [0, 40, 110, 210, 340, 500, 700, 940, 1220, 1550];
export const TRACK = {
  ar: ['brake', 'sand', 'laser', 'holo', 'ext', 'woodland', 'scope3', 'silencer', 'quick'],
  smg: ['laser', 'sand', 'brake', 'ext', 'holo', 'woodland', 'silencer', 'quick', 'scope3'],
  shotgun: ['choke', 'sand', 'reflex', 'ext', 'laser', 'woodland', 'pump', 'silencer', 'digital'],
  sniper: ['brake', 'night', 'short', 'ext', 'bolt', 'woodland', 'silencer', 'quick', 'digital'],
  scout: ['bolt', 'sand', 'ext', 'silencer', 'woodland', 'short', 'quick', 'brake', 'digital'],
  pistol: ['reflex', 'sand', 'laser', 'ext', 'brake', 'woodland', 'silencer', 'quick', 'digital'],
};
/* what each rank brings: guns, soldiers, and paints for every gun */
export const RANK_GIFTS = [[], ['smg', 'spectre'], ['shotgun', 'brick'], ['sniper', 'wraith'], ['scout', 'zero'], ['arctic'], ['carbon'], ['tiger'], ['crimson'], ['gold']];
/** the numbers of a gun with its parts on */
export function tuned(k, kit) { let g = { ...GUNS[k] }; for (const s of ['sight', 'muzzle', 'mag', 'side']) { const q = PARTS[kit?.[s]]; if (q) g = { ...g, ...q.do(g) }; } return g; }

/* Daily challenges. n: how many; what: which happening counts (see js/career.js); gun: only with this gun; a, b, c: easy, middle, hard - every day brings one of each. */
export const CHALLENGES = {
  kills15: { t: 'a', n: 15, what: 'kill', text: 'Take out 15 enemies' }, climb6: { t: 'a', n: 6, what: 'climb', text: 'Climb onto 6 crates, containers or roofs' }, assist4: { t: 'a', n: 4, what: 'assist', text: 'Get 4 assists' }, blind4: { t: 'a', n: 4, what: 'blind', text: 'Blind 4 enemies with flash grenades' }, play2: { t: 'a', n: 2, what: 'match', text: 'Finish 2 matches' }, pistol3: { t: 'a', n: 3, what: 'kill', gun: 'pistol', text: 'Take out 3 enemies with the pistol' },
  heads5: { t: 'b', n: 5, what: 'head', text: 'Get 5 headshots' }, high3: { t: 'b', n: 3, what: 'high', text: 'Take out 3 enemies who stand lower than you' }, frag2: { t: 'b', n: 2, what: 'kill', gun: 'frag', text: 'Take out 2 enemies with frag grenades' }, double2: { t: 'b', n: 2, what: 'double', text: 'Get 2 double kills' }, slide2: { t: 'b', n: 2, what: 'slide', text: 'Take out 2 enemies during a slide or right after it' }, win2: { t: 'b', n: 2, what: 'win', text: 'Win 2 matches' }, ar10: { t: 'b', n: 10, what: 'kill', gun: 'ar', text: 'Take out 10 enemies with the Vanta AR' }, smg10: { t: 'b', n: 10, what: 'kill', gun: 'smg', text: 'Take out 10 enemies with the Hornet SMG' }, shotgun8: { t: 'b', n: 8, what: 'kill', gun: 'shotgun', text: 'Take out 8 enemies with the Breaker 12' }, sniper6: { t: 'b', n: 6, what: 'kill', gun: 'sniper', text: 'Take out 6 enemies with the Longreach' }, scout6: { t: 'b', n: 6, what: 'kill', gun: 'scout', text: 'Take out 6 enemies with the Harrier' },
  row5: { t: 'c', n: 1, what: 'row', text: 'Take out 5 enemies without dying' }, triple: { t: 'c', n: 1, what: 'triple', text: 'Get a triple kill' }, harbor: { t: 'c', n: 1, what: 'win:harbor', text: 'Win at the harbour' }, city: { t: 'c', n: 1, what: 'win:city', text: 'Win in the old town' }, hold: { t: 'c', n: 1, what: 'win:hold', text: 'Win a match of Hold' }, rounds: { t: 'c', n: 1, what: 'win:rounds', text: 'Win a match of Rounds' }, duel: { t: 'c', n: 1, what: 'win:1v1', text: 'Win a 1v1 duel' }, few: { t: 'c', n: 1, what: 'win:careful', text: 'Win a match and die 3 times or less' },
};
export const PRIZE = { a: 200, b: 300, c: 400, all: 500 };
