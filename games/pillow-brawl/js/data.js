/* Everything you can fight, wear, swing and buy. Tuned with tools/balance.mjs. */
import { BASE } from './sim.js';

// ---- arenas (one per league, each with its own trick) -------------------------------------------
export const ARENAS = [
  { id: 'bedroom', name: 'The Sleepover', trick: 'A big bouncy bed. Good place to learn.', sim: {} },
  { id: 'granny', name: "Granny's Place", trick: 'Watch out for the cat. Hop over it!', sim: { cat: 1 } },
  { id: 'hotel', name: 'Hotel Fancypants', trick: 'It is a water bed. It wobbles.', sim: { waves: 0.09 } },
  { id: 'truck', name: 'Moving Day', trick: 'The road is bumpy. Hold on!', sim: { bumps: 1 } },
  { id: 'pool', name: 'Pool Party', trick: 'The airbed tips towards the heavy side.', sim: { tilt: 1, W: 2.6 } },
  { id: 'cloud', name: 'Cloud Nine', trick: 'Dream gravity. Everybody floats.', sim: { g: 7.6, W: 2.9 } },
];

// ---- looks (see body.js for what the words mean) --------------------------------------------------
const cloth = (pat, a, b) => ({ pat, a, b });
const S1 = '#f6c9a4', S2 = '#e8ad82', S3 = '#c98a5e', S4 = '#9a6240', S5 = '#6e432c';

/*
 * ai: react (s), aggro, aim, dodge. st: multipliers on top of the ladder curve.
 */
export const OPPONENTS = [
  // The Sleepover
  { id: 'benny', name: 'Benny Bedtime', line: 'It is past my bedtime. Let us make it quick.', look: { h: 0.82, head: 1.12, skin: S1, hair: 'mop', hairC: '#7a4a2a', top: cloth('dino', '#7fd08a', '#3f9a5a'), pants: cloth('dino', '#7fd08a', '#3f9a5a'), feet: '#3f9a5a', cheeks: 1 }, ai: { react: 0.75, aggro: 0.3, aim: 0.05, dodge: 0 }, st: {} },
  { id: 'pippa', name: 'Pippa Popcorn', line: 'I had nine sodas. NINE.', look: { h: 0.84, head: 1.12, skin: S3, hair: 'pigtails', hairC: '#2a1a16', top: cloth('dots', '#ff8fb4', '#ffffff'), pants: cloth('plain', '#ffd34f'), feet: '#ff5f8f', lashes: 1, cheeks: 1 }, ai: { react: 0.6, aggro: 0.85, aim: 0.05, dodge: 0.1 }, st: { hop: 1.08, energy: 0.95 } },
  { id: 'max', name: 'Marshmallow Max', line: 'I ate the pillow mints. All of them.', look: { h: 0.86, w: 1.25, belly: 1.3, head: 1.1, skin: S1, hair: 'bowl', hairC: '#c9793a', top: cloth('stripes', '#fff3e0', '#ffa24f'), pants: cloth('plain', '#4a7fd0'), feet: '#ffffff', cheeks: 1 }, ai: { react: 0.62, aggro: 0.35, aim: 0.2, dodge: 0.05 }, st: { weight: 1.2, energy: 1.12, hop: 0.92 } },
  { id: 'dot', name: 'Dot the Babysitter', line: 'I get paid by the hour, you know.', look: { h: 1, w: 0.9, skin: S4, hair: 'bun', hairC: '#1f1512', glasses: 'round', top: cloth('hearts', '#9a7be0', '#ffffff'), pants: cloth('plain', '#5b46a0'), feet: '#ffd6ef', lashes: 1 }, ai: { react: 0.5, aggro: 0.5, aim: 0.3, dodge: 0.2 }, st: {} },
  { id: 'boris', boss: 1, name: 'Big Brother Boris', line: 'GET OUT OF MY ROOM!', taunt: 'loser', look: { h: 1.14, w: 1.05, head: 0.95, skin: S2, hair: 'mop', hairC: '#1f1b2b', hat: 'capback', hatC: '#d8344a', top: cloth('skull', '#23263a', '#e9ecff'), pants: cloth('check', '#8a2f3f', '#4a1a28'), feet: '#e9ecff', brow: 'angry' }, ai: { react: 0.42, aggro: 0.7, aim: 0.4, dodge: 0.2 }, st: { power: 1.12, energy: 1.15, weight: 1.1 }, quirk: 'rage', super: 'mega' },
  // Granny's Place
  { id: 'gramps', name: 'Grandpa Snooze', line: 'Zzz... huh? Is it Tuesday?', look: { h: 0.94, skin: S1, hair: 'ring', hairC: '#e9e6e0', beard: 'walrus', beardC: '#e9e6e0', glasses: 'round', hat: 'nightcap', hatC: '#5b8fd6', top: cloth('stripes', '#dfe9f7', '#7ba3d8'), pants: cloth('stripes', '#dfe9f7', '#7ba3d8'), feet: '#8a5a3a', nose: 1.3 }, ai: { react: 0.62, aggro: 0.2, aim: 0.55, dodge: 0.1 }, st: { energy: 1.15, power: 1.05 }, regen: 1.6 },
  { id: 'curlers', name: 'Auntie Curlers', line: 'My hair is not ready but I am.', taunt: 'boxing', look: { model: 'granny', bigHead: 1.35, h: 1.08, w: 1.12, belly: 1.1, skin: S2, hair: 'curlers', hairC: '#c2603a', hatC: '#ff8fc0', top: cloth('flowers', '#ffe0ec', '#ff6f9f'), pants: cloth('plain', '#ff9fc4'), feet: '#ffb8d8', lashes: 1, robe: '#8fd6d0' }, ai: { react: 0.45, aggro: 0.75, aim: 0.3, dodge: 0.2 }, st: { wind: 0.92 } },
  { id: 'catdad', name: 'Gary Ninecats', line: 'Mister Whiskers says you will lose.', look: { h: 1.02, w: 1.1, belly: 1.2, skin: S1, hair: 'ring', hairC: '#6a4a30', beard: 'full', beardC: '#6a4a30', top: cloth('cats', '#f2a65a', '#4a2f22'), pants: cloth('plain', '#6f7f5a'), feet: '#e9d6b8' }, ai: { react: 0.45, aggro: 0.45, aim: 0.45, dodge: 0.3 }, st: { weight: 1.1 } },
  { id: 'nora', name: 'Knit-Wit Nora', line: 'I made this pillow. It is organic.', look: { h: 1.02, w: 0.86, skin: S4, hair: 'afro', hairC: '#2a1a16', glasses: 'square', top: cloth('zigzag', '#2f8f83', '#f4c95a'), pants: cloth('plain', '#33415e'), feet: '#f4c95a', lashes: 1 }, ai: { react: 0.38, aggro: 0.5, aim: 0.45, dodge: 0.45 }, st: { hop: 1.08 } },
  { id: 'granny', boss: 1, name: 'Granny Thunder', line: 'I knitted your defeat, dear.', look: { h: 0.86, w: 1.12, belly: 1.05, head: 1.12, skin: S1, hair: 'grannybun', hairC: '#eceaf2', glasses: 'round', top: cloth('flowers', '#c7a4f0', '#fff3a8'), pants: cloth('plain', '#7a5bb0'), feet: '#ffb0d0', lashes: 1, brow: 'angry', robe: '#7d4fc0', nose: 1.15 }, ai: { react: 0.34, aggro: 0.75, aim: 0.55, dodge: 0.35 }, st: { power: 1.18, energy: 1.12, wind: 0.95 }, quirk: 'rage', super: 'tornado' },
  // Hotel Fancypants
  { id: 'basil', name: 'Bellboy Basil', line: 'May I take your teeth, sir?', look: { h: 0.98, w: 0.86, skin: S1, hair: 'slick', hairC: '#3a2418', hat: 'pillbox', hatC: '#c8283f', top: cloth('buttons', '#c8283f', '#ffd36b'), pants: cloth('plain', '#23263a'), feet: '#15161f' }, ai: { react: 0.36, aggro: 0.6, aim: 0.4, dodge: 0.4 }, st: { hop: 1.1 } },
  { id: 'souffle', name: 'Chef Souffle', line: 'You will be flattened like a crepe.', look: { h: 1.02, w: 1.2, belly: 1.35, skin: S2, hair: 'slick', hairC: '#2a1a16', beard: 'curl', beardC: '#2a1a16', hat: 'chef', hatC: '#ffffff', top: cloth('buttons', '#fbfaf4', '#3a3f52'), pants: cloth('check', '#e9ecf5', '#9aa3ba'), feet: '#2a2d3a', nose: 1.3 }, ai: { react: 0.42, aggro: 0.45, aim: 0.6, dodge: 0.15 }, st: { power: 1.12, weight: 1.15 } },
  { id: 'rita', name: 'Room Service Rita', line: 'Towels? No. Pain? Yes.', look: { h: 1, w: 0.95, skin: S3, hair: 'bob', hairC: '#7a1f2f', top: cloth('dots', '#3f6fb0', '#ffffff'), pants: cloth('plain', '#ffffff'), feet: '#3f6fb0', lashes: 1, hat: 'bow', hatC: '#ffffff' }, ai: { react: 0.32, aggro: 0.8, aim: 0.45, dodge: 0.35 }, st: { wind: 0.9 } },
  { id: 'vegas', name: 'Big Vegas', line: 'One night only. Yours is over.', taunt: 'swing', look: { model: 'vegas', bigHead: 1.45, h: 1.1, w: 1.3, belly: 1.35, skin: S1, hair: 'side', hairC: '#1d1a22', glasses: 'none', top: cloth('plain', '#ffffff'), pants: cloth('plain', '#ffffff'), feet: '#2b2438', robe: '#ffffff', nose: 1.2 }, ai: { react: 0.36, aggro: 0.35, aim: 0.75, dodge: 0.45 }, st: { reach: 1.08 } },
  { id: 'kumo', boss: 1, name: 'Big Kumo', line: 'The bed ordered extra springs for me.', look: { h: 1.12, w: 2.0, belly: 2.0, head: 1.0, skin: S2, hair: 'topknot', hairC: '#15121c', top: cloth('waves', '#3b63b8', '#dff1ff'), pants: cloth('plain', '#27407e'), feet: S2, brow: 'angry', cheeks: 1 }, ai: { react: 0.4, aggro: 0.55, aim: 0.6, dodge: 0.1 }, st: { power: 1.25, energy: 1.25, weight: 1.75, hop: 0.9, hopX: 0.85 }, super: 'meteor' },
  // Moving Day
  { id: 'jack', name: 'Lumber Jack', line: 'I have been sawing logs all night.', taunt: 'flex', look: { h: 1.12, w: 1.15, skin: S1, hair: 'short', hairC: '#a8442a', beard: 'full', beardC: '#a8442a', hat: 'beanie', hatC: '#2f5a3a', top: cloth('check', '#c8343f', '#2b1a20'), pants: cloth('plain', '#3f5a86'), feet: '#7a5230' }, ai: { react: 0.36, aggro: 0.55, aim: 0.55, dodge: 0.2 }, st: { power: 1.15, weight: 1.15, wind: 1.05 } },
  { id: 'barb', name: 'Biker Barb', line: 'Vroom vroom, goodnight.', taunt: 'taunt', look: { h: 1.06, w: 1.1, skin: S2, hair: 'mohawk', hairC: '#ff3fa0', top: cloth('skull', '#1d1f2a', '#ff7ac0'), pants: cloth('plain', '#2a2d3c'), feet: '#15161f', brow: 'angry', lashes: 1, glasses: 'shades' }, ai: { react: 0.3, aggro: 0.9, aim: 0.45, dodge: 0.25 }, st: { power: 1.08 } },
  { id: 'keith', name: 'Conehead Keith', line: 'Caution: falling pillows.', look: { h: 1, w: 1.05, belly: 1.15, skin: S3, hair: 'short', hairC: '#1f1512', hat: 'cone', hatC: '#ff7a1a', top: cloth('hivis', '#ff8a1f', '#f6f2c4'), pants: cloth('plain', '#3a4a7a'), feet: '#c98a3a' }, ai: { react: 0.32, aggro: 0.5, aim: 0.6, dodge: 0.4 }, st: { energy: 1.12 } },
  { id: 'tess', name: 'Trucker Tess', line: 'I drove eleven hours for this nap.', look: { h: 1.08, w: 1.18, skin: S1, hair: 'bob', hairC: '#e0b45a', hat: 'cap', hatC: '#2f7fd0', top: cloth('check', '#4f8fd0', '#ffffff'), pants: cloth('plain', '#4a3f52'), feet: '#8a4a2a', lashes: 1 }, ai: { react: 0.28, aggro: 0.65, aim: 0.6, dodge: 0.35 }, st: { weight: 1.2 } },
  { id: 'nod', boss: 1, name: 'Officer Nod', line: 'You are under a rest.', look: { h: 1.12, w: 1.1, skin: S1, hair: 'short', hairC: '#3a2418', hat: 'cap', hatC: '#23304a', beard: 'tash', beardC: '#3a2418', glasses: 'shades', top: cloth('badge', '#4f7590', '#ffd36b'), pants: cloth('plain', '#283a48'), feet: '#1e2126', brow: 'angry' }, ai: { react: 0.26, aggro: 0.7, aim: 0.7, dodge: 0.4 }, st: { power: 1.18, energy: 1.18, reach: 1.06 }, super: 'mega' },
  // Pool Party
  { id: 'larry', name: 'Lifeguard Larry', line: 'No running, no diving, no mercy.', taunt: 'no', look: { h: 1.1, w: 1.08, skin: S3, hair: 'surfer', hairC: '#ffd76b', top: cloth('plain', '#ff4a3f'), pants: cloth('waves', '#ff4a3f', '#ffffff'), feet: S3, glasses: 'shades' }, ai: { react: 0.28, aggro: 0.65, aim: 0.55, dodge: 0.5 }, st: { hop: 1.12 } },
  { id: 'drool', name: 'Captain Drool', line: 'Arrr. Me pillow be damp.', taunt: 'drink', look: { h: 1.04, w: 1.12, belly: 1.2, skin: S2, hair: 'long', hairC: '#1f1512', beard: 'full', beardC: '#1f1512', hat: 'pirate', hatC: '#1f1b2b', glasses: 'patch', top: cloth('stripes', '#f4efe6', '#c8343f'), pants: cloth('plain', '#3b2a1e'), feet: '#2a1a12', nose: 1.3 }, ai: { react: 0.3, aggro: 0.75, aim: 0.6, dodge: 0.25 }, st: { power: 1.12 } },
  { id: 'doug', name: 'Disco Doug', line: 'Stayin\u2019 asleep, stayin\u2019 asleep.', taunt: 'silly', look: { h: 1.04, w: 0.9, skin: S5, hair: 'bigafro', hairC: '#1a1210', beard: 'tash', beardC: '#1a1210', glasses: 'shades', top: cloth('stars', '#7a2fd0', '#ffd93c'), pants: cloth('plain', '#f4f1ff'), feet: '#ffd93c' }, ai: { react: 0.24, aggro: 0.6, aim: 0.55, dodge: 0.65 }, st: { hop: 1.12, wind: 0.94 }, quirk: 'doublehop' },
  { id: 'inga', name: 'Viking Inga', line: 'To Valhalla! Or at least to bed.', look: { h: 1.14, w: 1.15, skin: S1, hair: 'braids', hairC: '#e8b04a', hat: 'viking', hatC: '#9aa4b4', top: cloth('zigzag', '#8a5a34', '#e9d6b8'), pants: cloth('plain', '#4a3628'), feet: '#6a4a30', lashes: 1, brow: 'angry' }, ai: { react: 0.26, aggro: 0.85, aim: 0.65, dodge: 0.25 }, st: { power: 1.18, weight: 1.15 }, quirk: 'rage' },
  { id: 'shadow', boss: 1, name: 'Shadow Nap', line: '...', taunt: 'bow', look: { h: 1.02, w: 0.92, skin: S1, hair: 'none', mask: '#1f2233', top: cloth('plain', '#23263a'), pants: cloth('plain', '#1a1c2c'), feet: '#1a1c2c', robe: '#d8344a', brow: 'angry' }, ai: { react: 0.24, aggro: 0.7, aim: 0.6, dodge: 0.45 }, st: { hop: 1.1, wind: 0.95, power: 0.95 }, quirk: 'blink', super: 'tornado' },
  // Cloud Nine
  { id: 'sal', name: 'Sleepwalker Sal', line: 'mmmf... five more minutes...', taunt: 'zombie', look: { h: 1.08, w: 0.92, skin: '#b9c9a8', hair: 'mop', hairC: '#4a5a4a', glasses: 'sleepmask', hatC: '#7a5bd0', top: cloth('moons', '#5a6fb8', '#fff3a8'), pants: cloth('moons', '#5a6fb8', '#fff3a8'), feet: '#8fa0d8' }, ai: { react: 0.26, aggro: 0.95, aim: 0.5, dodge: 0.1 }, st: { energy: 1.2 }, regen: 2 },
  { id: 'napula', name: 'Count Napula', line: 'I vant to suck your thumb.', look: { h: 1.1, w: 0.9, skin: '#dfe0ea', hair: 'widow', hairC: '#15121c', top: cloth('buttons', '#f4f1ea', '#c8283f'), pants: cloth('plain', '#1f1b2b'), feet: '#15121c', robe: '#3a1030', brow: 'angry', fangs: 1, nose: 1.2 }, ai: { react: 0.23, aggro: 0.65, aim: 0.7, dodge: 0.45 }, st: { energy: 0.95 }, quirk: 'vampire', super: 'tornado' },
  { id: 'prof', name: 'Professor Zzz', line: 'I calculated your bedtime: now.', look: { h: 1, w: 0.92, skin: S1, hair: 'mad', hairC: '#eceaf2', glasses: 'goggles', top: cloth('buttons', '#f4f7fb', '#7fa8d0'), pants: cloth('plain', '#4a5a6a'), feet: '#2a2d3a', robe: '#f4f7fb', nose: 1.3 }, ai: { react: 0.22, aggro: 0.45, aim: 0.88, dodge: 0.5 }, st: { wind: 0.9 }, super: 'bomb' },
  { id: 'don', name: 'Don Snorleone', line: 'I will make you a pillow you cannot refuse.', look: { h: 1.02, w: 1.35, belly: 1.5, skin: S2, hair: 'slick', hairC: '#1f1512', beard: 'tash', beardC: '#1f1512', hat: 'fedora', hatC: '#23263a', top: cloth('stripes', '#23263a', '#4a4f6a'), pants: cloth('stripes', '#23263a', '#4a4f6a'), feet: '#15121c', brow: 'angry' }, ai: { react: 0.22, aggro: 0.6, aim: 0.8, dodge: 0.35 }, st: { power: 1.15, energy: 1.12, weight: 1.4 }, super: 'mega' },
  { id: 'sandman', boss: 1, name: 'The Sandman', line: 'Everyone sleeps in the end.', look: { h: 1.24, w: 1.1, head: 1, skin: '#8fa6e8', hair: 'flame', hairC: '#ffe48a', beard: 'long', beardC: '#ffe48a', hat: 'nightcap', hatC: '#3a2f8a', top: cloth('stars', '#2f2a7a', '#ffe48a'), pants: cloth('stars', '#2f2a7a', '#ffe48a'), feet: '#ffe48a', robe: '#4a3fb0', brow: 'angry', glow: 1 }, ai: { react: 0.17, aggro: 0.75, aim: 0.85, dodge: 0.5 }, st: { power: 1.22, energy: 1.3, reach: 1.08, weight: 1.2 }, quirk: 'blink', super: 'bomb' },
];
OPPONENTS.forEach((o, i) => { o.i = i; o.league = Math.floor(i / 5); });

/** How strong the ladder is at step i (0..29): grows about as fast as the upgrades can be bought. */
export function ladder(i) {
  const k = i / 29;
  return { power: 0.62 + 1.22 * k, energy: 0.6 + 1.4 * k };
}
export function opponentStats(i, step = i) {
  const o = OPPONENTS[i], L = ladder(step), st = o.st;
  return {
    power: L.power * (st.power || 1), energy: Math.round(BASE.energy * L.energy * (st.energy || 1)),
    wind: BASE.wind * (st.wind || 1), hop: BASE.hop * (st.hop || 1), hopX: BASE.hopX * (st.hopX || 1),
    weight: st.weight || 1, reach: BASE.reach * (st.reach || 1), kb: 1, regen: o.regen || 0,
  };
}

// ---- the player ---------------------------------------------------------------------------------
export const UPGRADES = [
  { id: 'power', name: 'Arm Power', icon: 'biceps', what: 'Hit harder', per: 0.095 },
  { id: 'energy', name: 'Strong Coffee', icon: 'coffee-cup', what: 'More energy before you doze off', per: 0.12 },
  { id: 'wind', name: 'Quick Wrists', icon: 'fast-arrow', what: 'Wind up faster', per: 0.035 },
  { id: 'hop', name: 'Springy Slippers', icon: 'boots', what: 'Hop higher and further', per: 0.022 },
  { id: 'weight', name: 'Midnight Snacks', icon: 'cupcake', what: 'Harder to knock off the bed', per: 0.055 },
];
export const MAX_LEVEL = 10;
export const upgradeCost = lvl => Math.round((45 * Math.pow(1.47, lvl)) / 5) * 5;

export function playerStats(save) {
  const u = save.up, p = PILLOWS.find(x => x.id === save.pillow) || PILLOWS[0];
  const L = id => u[id] || 0, per = id => UPGRADES.find(x => x.id === id).per;
  return {
    power: (1 + per('power') * L('power')) * p.power,
    energy: Math.round(BASE.energy * (1 + per('energy') * L('energy'))),
    wind: BASE.wind * (1 - per('wind') * L('wind')) * p.wind,
    hop: BASE.hop * (1 + per('hop') * L('hop')), hopX: BASE.hopX * (1 + per('hop') * L('hop')),
    weight: 1 + per('weight') * L('weight'), reach: BASE.reach * p.reach, kb: p.kb, regen: 0,
  };
}

/** shape + colours for pillow.js; stats are multipliers */
export const PILLOWS = [
  { id: 'classic', name: 'Trusty Pillow', price: 0, shape: 'pillow', a: '#f7f3ea', b: '#8fb7e8', pat: 'stripes', power: 1, wind: 1, reach: 1, kb: 1 },
  { id: 'heart', name: 'Heart Cushion', price: 250, shape: 'heart', a: '#ff5f7e', b: '#ffffff', pat: 'plain', power: 1, wind: 0.93, reach: 0.98, kb: 1 },
  { id: 'body', name: 'Body Pillow', price: 450, shape: 'long', a: '#a5dcc8', b: '#ffffff', pat: 'dots', power: 1, wind: 1.06, reach: 1.18, kb: 1.03 },
  { id: 'melon', name: 'Melon Slice', price: 700, shape: 'melon', a: '#ff5a5f', b: '#2f9a4f', pat: 'melon', power: 1.08, wind: 1, reach: 1, kb: 1.03 },
  { id: 'bread', name: 'Stale Baguette', price: 1000, shape: 'bread', a: '#d9964a', b: '#f3cf92', pat: 'bread', power: 1.12, wind: 1.04, reach: 1.15, kb: 1 },
  { id: 'fish', name: 'Sleepy Trout', price: 1400, shape: 'fish', a: '#6fa8d8', b: '#f7c65a', pat: 'fish', power: 1.1, wind: 0.95, reach: 1.06, kb: 1.06 },
  { id: 'duck', name: 'Rubber Duck', price: 1900, shape: 'duck', a: '#ffd23c', b: '#ff8a1f', pat: 'plain', power: 1.14, wind: 0.92, reach: 1, kb: 1.05 },
  { id: 'cactus', name: 'Hugging Cactus', price: 2600, shape: 'cactus', a: '#5fb86a', b: '#ff8fc0', pat: 'plain', power: 1.24, wind: 1.03, reach: 1.06, kb: 1 },
  { id: 'donut', name: 'Giant Donut', price: 3400, shape: 'donut', a: '#e3a765', b: '#ff8fc0', pat: 'donut', power: 1.2, wind: 0.95, reach: 1.04, kb: 1.1 },
  { id: 'star', name: 'Fallen Star', price: 4600, shape: 'star', a: '#ffe06b', b: '#ffffff', pat: 'plain', power: 1.28, wind: 0.9, reach: 1.06, kb: 1.08, glow: 1 },
  { id: 'gold', name: 'Golden Goose', price: 6500, shape: 'pillow', a: '#ffc93c', b: '#fff3b0', pat: 'stars', power: 1.36, wind: 0.9, reach: 1.1, kb: 1.1, metal: 1 },
  // not for sale: prizes for stars
  { id: 'chicken', name: 'Rubber Chicken', price: 0, stars: 20, shape: 'chicken', a: '#ffd23c', b: '#e8483f', pat: 'plain', power: 1.16, wind: 0.9, reach: 1.12, kb: 1.08 },
  { id: 'anvil', name: 'Plush Anvil', price: 0, stars: 60, shape: 'anvil', a: '#6f7590', b: '#aab2cc', pat: 'plain', power: 1.42, wind: 0.96, reach: 1.04, kb: 1.16 },
];

export const SUPERS = [
  { id: 'mega', name: 'Mega Pillow', price: 0, icon: 'resize', what: 'Your pillow grows gigantic for one huge smack.' },
  { id: 'tornado', name: 'Tornado', price: 600, icon: 'tornado', what: 'Spin across the bed and hit up to four times.' },
  { id: 'meteor', name: 'Belly Flop', price: 1500, icon: 'meteor-impact', what: 'Leap to the ceiling and land right on top of them.' },
  { id: 'bomb', name: 'Feather Bomb', price: 3000, icon: 'feather', what: 'The pillow bursts: big blast, and they are stunned.' },
];

export const OUTFITS = [
  { id: 'pj', name: 'Blue Stripes', price: 0, top: cloth('stripes', '#eaf4ff', '#4f9be8'), pants: cloth('stripes', '#eaf4ff', '#4f9be8'), feet: '#ffb020', hat: 'nightcap', hatC: '#4f9be8' },
  { id: 'duckie', name: 'Duckie PJs', price: 200, top: cloth('ducks', '#8fd6ff', '#ffd23c'), pants: cloth('ducks', '#8fd6ff', '#ffd23c'), feet: '#ffd23c', hat: 'none' },
  { id: 'banana', name: 'Banana Split', price: 400, top: cloth('plain', '#ffd93c'), pants: cloth('plain', '#ffd93c'), feet: '#6a4a2a', hat: 'banana', hatC: '#ffd93c' },
  { id: 'pizza', name: 'Midnight Pizza', price: 650, top: cloth('pizza', '#e8483f', '#ffd36b'), pants: cloth('plain', '#2f7f4f'), feet: '#ffffff', hat: 'chef', hatC: '#ffffff' },
  { id: 'cow', name: 'Sleepy Cow', price: 950, top: cloth('cow', '#ffffff', '#23202c'), pants: cloth('cow', '#ffffff', '#23202c'), feet: '#23202c', hat: 'cowears', hatC: '#ffffff' },
  { id: 'hero', name: 'Captain Blanket', price: 1300, top: cloth('badge', '#e0344a', '#ffd93c'), pants: cloth('plain', '#2f4fc0'), feet: '#ffd93c', hat: 'none', robe: '#2f4fc0' },
  { id: 'shark', name: 'Shark Onesie', price: 1800, top: cloth('plain', '#7f9ab8'), pants: cloth('plain', '#7f9ab8'), feet: '#5f7a98', hat: 'shark', hatC: '#7f9ab8' },
  { id: 'disco', name: 'Disco Dreams', price: 2500, top: cloth('stars', '#d02fa0', '#ffe36b'), pants: cloth('stars', '#d02fa0', '#ffe36b'), feet: '#ffe36b', hat: 'party', hatC: '#3fb7ff' },
  { id: 'dragon', name: 'Dragon Nap', price: 3500, top: cloth('zigzag', '#3faa5f', '#ffe36b'), pants: cloth('plain', '#3faa5f'), feet: '#ffe36b', hat: 'dragon', hatC: '#3faa5f' },
  { id: 'king', name: 'King Size', price: 5000, top: cloth('plain', '#7a3fd0'), pants: cloth('plain', '#5a2fa0'), feet: '#ffc93c', hat: 'crown', hatC: '#ffc93c', robe: '#c8283f' },
  { id: 'auntie', name: 'Auntie Curlers', price: 6500, model: 'granny', bigHead: 1.35, h: 1.08 },
  { id: 'vegas', name: 'Big Vegas', price: 8000, model: 'vegas', bigHead: 1.45, h: 1.1 },
];
/** Characters from Mixamo (assets/models/<name>.glb). */
export const MODELS = ['granny', 'vegas'];
export const PLAYER_LOOK = { h: 1, w: 1, skin: S1, hair: 'mop', hairC: '#8a4a26', cheeks: 1 };
export function playerLook(outfit) { if (outfit.model) return { ...playerLook(OUTFITS[0]), model: outfit.model, bigHead: outfit.bigHead, h: outfit.h }; return { ...PLAYER_LOOK, top: outfit.top, pants: outfit.pants, feet: outfit.feet, hat: outfit.hat, hatC: outfit.hatC, robe: outfit.robe }; }
export const PLAYER2_LOOK = { h: 1, w: 1, skin: S4, hair: 'afro', hairC: '#23161a', cheeks: 1, top: cloth('stripes', '#ffe9ea', '#e8505f'), pants: cloth('stripes', '#ffe9ea', '#e8505f'), feet: '#4fc48a' };

// ---- rewards --------------------------------------------------------------------------------------
export const winCoins = i => Math.round((50 + i * 17 + (OPPONENTS[i].boss ? 60 + i * 10 : 0)) / 5) * 5;
export const DAILY = [60, 90, 130, 180, 240, 320, 500];
/** Daily challenge twists: change the arena or the fighters for one fight. */
export const TWISTS = [
  { id: 'moon', name: 'Moon Gravity', what: 'Everyone floats like a feather.', arena: { g: 6.2 } },
  { id: 'glass', name: 'Light Sleepers', what: 'Half the energy. One good smack each.', both: { energy: 0.5 } },
  { id: 'springs', name: 'New Springs', what: 'Super bouncy bed.', both: { hop: 1.45 } },
  { id: 'narrow', name: 'Single Bed', what: 'Half a bed. Do not fall off!', arena: { W: 1.75 } },
  { id: 'feather', name: 'Featherweight', what: 'Every hit sends you flying.', both: { kb: 1.7 } },
  { id: 'espresso', name: 'Espresso Shot', what: 'Everybody winds up twice as fast.', both: { wind: 0.55 } },
  { id: 'catnap', name: 'Cat Night', what: 'The cat will not sit still.', arena: { cat: 1, waves: 0.05 } },
];
/** Small goals, three a day. */
export const QUESTS = [
  { id: 'perfect', text: n => `Land ${n} perfect smacks`, n: 6, r: 80 },
  { id: 'counter', text: n => `Smack ${n} people who are winding up`, n: 5, r: 80 },
  { id: 'win', text: n => `Win ${n} fights`, n: 3, r: 100 },
  { id: 'stomp', text: n => `Bounce on ${n} heads`, n: 2, r: 90 },
  { id: 'off', text: n => `Knock ${n} people off the bed`, n: 2, r: 90 },
  { id: 'supers', text: n => `Use ${n} super moves`, n: 3, r: 80 },
  { id: 'dmg', text: n => `Deal ${n} damage`, n: 600, r: 80 },
];

// ---- stars: three per opponent (win, win without losing a round, and one trick) ---------------------------
export const GOALS = {
  perfect: { n: 3, text: n => `Land ${n} perfect smacks`, got: t => t.perfect }, counter: { n: 2, text: n => `Counter ${n} times`, got: t => t.counter },
  dodge: { n: 2, text: n => `Hop over ${n} swings`, got: t => t.dodge }, stomp: { n: 1, text: () => 'Bounce on their head', got: t => t.stomp },
  off: { n: 1, text: () => 'Knock them off the bed', got: t => t.off }, combo: { n: 4, text: n => `Hit ${n} times in a row`, got: t => t.best },
  supers: { n: 1, text: () => 'Use a super move', got: t => t.supers }, snacks: { n: 2, text: n => `Grab ${n} snacks`, got: t => t.snacks },
};
const TRICKS = ['off', 'perfect', 'combo', 'counter', 'supers', 'snacks', 'stomp', 'dodge', 'perfect', 'combo', 'dodge', 'off', 'counter', 'snacks', 'supers'];
export const trickOf = i => { const k = TRICKS[i % 15], g = GOALS[k], n = g.n + (i >= 15 && g.n > 1 ? 1 : 0); return { k, n, text: g.text(n), got: t => g.got(t) >= n }; };
/** What the stars buy: at so many stars you get this. */
export const PRIZES = [{ at: 10, coins: 400 }, { at: 20, pillow: 'chicken' }, { at: 35, coins: 1500 }, { at: 60, pillow: 'anvil' }, { at: 90, coins: 10000 }];

// ---- what they shout: [when they hit you, when you hit them, when they win a round] ------------------------------
const SAY = {
  benny: ['Sorry!', 'I am telling Mum!', 'Can I sleep now?'], pippa: ['WHEEE!', 'My sodas!', 'AGAIN! AGAIN!'], max: ['Yummy!', 'My tummy!', 'Got any snacks?'], dot: ['Bedtime!', 'I want a raise!', 'Lights out!'], boris: ['MY room!', 'MUUUM!', 'Loser!'],
  gramps: ['Gotcha, sonny!', 'My hip!', 'Zzz... did I win?'], curlers: ['Take that, dearie!', 'Not the hair!', 'Fabulous!'], catdad: ['Meow!', 'Mind the cats!', 'Whiskers was right!'], nora: ['Purl one!', 'That is hand made!', 'All natural!'], granny: ['Eat your greens!', 'How rude!', 'Good night, dear.'],
  basil: ['Room service!', 'Oh my buttons!', 'That needs a tip!'], souffle: ['Bon appetit!', 'My souffle!', 'Chef\u2019s kiss!'], rita: ['Fresh towels!', 'Do not disturb!', 'Checked out!'], vegas: ['Thank you, thank you!', 'Not the suit!', 'What a show!'], kumo: ['BOING!', 'Hmpf.', 'More springs!'],
  jack: ['TIMBER!', 'My beard!', 'Chop chop!'], barb: ['Vroom!', 'Flat tyre!', 'Eat my dust!'], keith: ['Mind your head!', 'Safety first!', 'Road closed!'], tess: ['Honk honk!', 'My coffee!', 'Delivered!'], nod: ['Stop right there!', 'That is illegal!', 'Case closed.'],
  larry: ['No running!', 'Foul!', 'Everybody out!'], drool: ['Arrr!', 'Me good eye!', 'Walk the plank!'], doug: ['Boogie!', 'Not the hair!', 'Groovy!'], inga: ['VALHALLA!', 'By my braids!', 'Skol!'], shadow: ['...!', '...?', '...'],
  sal: ['Mmmf!', 'Five more minutes...', 'Zzzzz.'], napula: ['Bleh!', 'My cape!', 'Fangs a lot!'], prof: ['As calculated!', 'Impossible!', 'Q.E.D.'], don: ['Nothing personal.', 'You break my heart.', 'Capisce?'], sandman: ['SLEEP.', 'Insolence!', 'Sweet dreams.'],
};
OPPONENTS.forEach(o => { o.say = SAY[o.id]; });
