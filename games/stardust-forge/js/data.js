'use strict';
/* All game content: machines, upgrades, star stages, perks and awards. */

const GENERATORS = [
  { id: 'drone',   name: 'Dust Drone',    icon: 'delivery-drone', color: '#9ad0ff', cost: 12,     prod: 0.12,
    desc: 'A tiny drone that sweeps loose stardust out of the void.' },
  { id: 'catcher', name: 'Comet Catcher', icon: 'comet-spark', color: '#7ff5d1', cost: 130,    prod: 1.1,
    desc: 'Nets passing comets and shakes the sparkle off their tails.' },
  { id: 'drill',   name: 'Moon Drill',    icon: 'drill', color: '#dcdcff', cost: 1600,   prod: 9,
    desc: 'Bores into moonrock veins packed with crystallised light.' },
  { id: 'sail',    name: 'Solar Sail',    icon: 'sailboat', color: '#ffe27a', cost: 2e4,    prod: 60,
    desc: 'Kilometre-wide sails that catch dust riding the solar wind.' },
  { id: 'pump',    name: 'Nebula Pump',   icon: 'gas-pump', color: '#ff9ad5', cost: 2.6e5,  prod: 380,
    desc: 'Siphons glowing gas from nearby nebulae and condenses it.' },
  { id: 'well',    name: 'Gravity Well',  icon: 'vortex', color: '#a58bff', cost: 3.5e6,  prod: 2400,
    desc: 'Bends space so that dust falls straight into your forge.' },
  { id: 'pulsar',  name: 'Pulsar Engine', icon: 'orbital-rays', color: '#66e3ff', cost: 5e7,    prod: 16000,
    desc: 'Harnesses a spinning neutron star, one pulse at a time.' },
  { id: 'loom',    name: 'Star Loom',     icon: 'spinning-wheel', color: '#ffb36b', cost: 7.5e8,  prod: 1.1e5,
    desc: 'Weaves raw starlight into dense, glittering threads.' },
  { id: 'quasar',  name: 'Quasar Heart',  icon: 'fire-gem', color: '#7dffb0', cost: 1.2e10, prod: 8e5,
    desc: 'A captured galactic core, beating with impossible energy.' },
  { id: 'seed',    name: 'Galaxy Seed',   icon: 'galaxy', color: '#ff7b9c', cost: 2e11,   prod: 6e6,
    desc: 'Plant it, wait a moment, and harvest an entire galaxy.' },
];

/** Owning this many of one machine doubles its output (each step). */
const MILESTONES = [25, 50, 100, 150, 200, 250, 300, 400, 500, 600, 700, 800, 900, 1000];

/** Per-machine upgrade tiers. Each doubles that machine's output. */
const GEN_TIERS = [
  { req: 1,   costMult: 10,   prefix: 'Polished' },
  { req: 10,  costMult: 60,   prefix: 'Reinforced' },
  { req: 25,  costMult: 500,  prefix: 'Overclocked' },
  { req: 50,  costMult: 6000, prefix: 'Quantum' },
  { req: 100, costMult: 1.2e5, prefix: 'Celestial' },
  { req: 200, costMult: 5e6,  prefix: 'Eternal' },
];

const CLICK_UPGRADES = [
  { name: 'Star-Touched Gloves', icon: 'gloves', cost: 100,  mult: 2 },
  { name: 'Resonant Fingertips', icon: 'musical-notes', cost: 2000, mult: 2 },
  { name: 'Spark Conduction',    icon: 'power-lightning', cost: 5e4,  pct: 0.01 },
  { name: 'Photon Palms',        icon: 'glowing-hands', cost: 1e6,  mult: 3 },
  { name: 'Gravity Grip',        icon: 'magnet', cost: 3e7,  pct: 0.02 },
  { name: 'Cosmic Knuckles',     icon: 'fist', cost: 1e9,  mult: 3 },
  { name: 'Hand of the Nebula',  icon: 'falling-star', cost: 5e10, pct: 0.03 },
  { name: 'Big Bang Tap',        icon: 'bright-explosion', cost: 3e12, pct: 0.04 },
];

const GLOBAL_UPGRADES = [
  { name: 'Harmonic Hum',      icon: 'sound-waves', cost: 5e4,  mult: 1.15 },
  { name: 'Orbital Resonance', icon: 'orbit', cost: 5e6,  mult: 1.2 },
  { name: 'Cosmic Choir',      icon: 'musical-score', cost: 5e8,  mult: 1.25 },
  { name: 'Gravity Symphony',  icon: 'violin', cost: 5e10, mult: 1.3 },
  { name: 'Aurora Engine',     icon: 'rainbow-star', cost: 5e12, mult: 1.4 },
  { name: 'Song of Creation',  icon: 'dove', cost: 5e14, mult: 1.5 },
];

const COMET_UPGRADES = [
  { id: 'cm0', name: 'Comet Beacon',   icon: 'radar-dish', cost: 2e4,  desc: 'Comets appear 20% more often.' },
  { id: 'cm1', name: 'Tail Sifter',    icon: 'full-metal-bucket', cost: 2e6,  desc: 'Comet rewards are 50% bigger.' },
  { id: 'cm2', name: 'Comet Lure',     icon: 'fishing-hook', cost: 2e9,  desc: 'Comets appear another 20% more often.' },
  { id: 'cm3', name: 'Stardust Halo',  icon: 'spiked-halo', cost: 2e11, desc: 'Comet boosts last 30% longer.' },
];

/** Every upgrade in one flat list: { id, kind, name, icon, desc, cost, req(S), reqText }. */
const UPGRADES = [];
GENERATORS.forEach((g, i) => {
  GEN_TIERS.forEach((t, k) => {
    UPGRADES.push({
      id: `g${i}_${k}`, kind: 'gen', gen: i, tier: k,
      name: `${t.prefix} ${g.name}s`, icon: g.icon,
      desc: `${g.name}s produce twice as much.`,
      cost: g.cost * t.costMult,
      req: S => S.gens[i] >= t.req,
      reqText: `Own ${t.req} ${g.name}${t.req > 1 ? 's' : ''}`,
    });
  });
});
CLICK_UPGRADES.forEach((u, k) => {
  const parts = [];
  if (u.mult) parts.push(`Taps are ×${u.mult} stronger`);
  if (u.pct) parts.push(`taps also gain ${Math.round(u.pct * 100)}% of your production`);
  const desc = parts.join(', ');
  UPGRADES.push({
    id: `c${k}`, kind: 'click', name: u.name, icon: u.icon, cost: u.cost,
    desc: desc.charAt(0).toUpperCase() + desc.slice(1) + '.',
    req: S => S.runEarned >= u.cost * 0.25 && (k === 0 || !!S.upg[`c${k - 1}`]),
    reqText: k === 0 ? 'Earn more Stardust' : `Buy ${CLICK_UPGRADES[k - 1].name}`,
  });
});
GLOBAL_UPGRADES.forEach((u, k) => {
  UPGRADES.push({
    id: `u${k}`, kind: 'global', name: u.name, icon: u.icon, cost: u.cost,
    desc: `All production ×${u.mult}.`,
    req: S => S.runEarned >= u.cost * 0.3 && (k === 0 || !!S.upg[`u${k - 1}`]),
    reqText: k === 0 ? 'Earn more Stardust' : `Buy ${GLOBAL_UPGRADES[k - 1].name}`,
  });
});
COMET_UPGRADES.forEach((u, k) => {
  UPGRADES.push({
    id: u.id, kind: 'comet', name: u.name, icon: u.icon, cost: u.cost, desc: u.desc,
    req: S => S.runEarned >= u.cost * 0.3 && S.stats.comets >= 1 && (k === 0 || !!S.upg[COMET_UPGRADES[k - 1].id]),
    reqText: 'Catch a comet first',
  });
});
const UPG_BY_ID = Object.fromEntries(UPGRADES.map(u => [u.id, u]));

/** The star evolves as you earn Stardust in a run. Each stage: +10% production. */
const STAGES = [
  { name: 'Protostar',    at: 0,    core: '#ffe9cf', mid: '#ff8a4c', edge: '#a8294f', glow: [255, 120, 70],
    neb: [[120, 40, 90], [40, 30, 110], [150, 60, 40]] },
  { name: 'Red Dwarf',    at: 1e4,  core: '#ffd9c2', mid: '#ff5e3a', edge: '#8e1f3c', glow: [255, 80, 60],
    neb: [[140, 30, 60], [60, 20, 100], [120, 50, 30]] },
  { name: 'Yellow Sun',   at: 1e6,  core: '#fffbe0', mid: '#ffd24a', edge: '#e07b1c', glow: [255, 200, 80],
    neb: [[60, 50, 140], [130, 60, 40], [30, 80, 120]] },
  { name: 'Blue Giant',   at: 1e9,  core: '#f2fbff', mid: '#7cc8ff', edge: '#2f5fd8', glow: [110, 180, 255],
    neb: [[30, 60, 150], [70, 30, 140], [20, 100, 120]] },
  { name: 'Neutron Star', at: 1e12, core: '#ffffff', mid: '#b5f5ff', edge: '#3fb7d0', glow: [160, 240, 255],
    neb: [[20, 90, 110], [60, 40, 130], [30, 120, 100]] },
  { name: 'Quasar',       at: 1e15, core: '#fff0ff', mid: '#e08bff', edge: '#7a2fd0', glow: [220, 140, 255],
    neb: [[110, 30, 150], [40, 30, 120], [150, 40, 110]] },
  { name: 'Cosmic Forge', at: 1e18, core: '#ffffff', mid: '#ffe9a8', edge: '#ff6fae', glow: [255, 220, 170],
    neb: [[150, 60, 120], [60, 60, 160], [160, 110, 40]] },
];

/** Permanent perks bought with Dark Matter. cost = ceil(base * growth^level). `ad`: only useful with ads, hidden without. */
const PERKS = [
  { id: 'resonance', name: 'Dark Resonance', icon: 'evil-moon', max: 10, base: 5, growth: 2.2,
    desc: 'Each Dark Matter gives +1% more production.',
    effect: l => `Each ${DM_SVG} gives +${3 + l}% production` },
  { id: 'touch', name: 'Stellar Touch', icon: 'hand', max: 10, base: 2, growth: 2,
    desc: 'Taps are twice as strong per level.',
    effect: l => `Taps ×${Math.pow(2, l)}` },
  { id: 'autotap', name: 'Auto-Tapper', icon: 'vintage-robot', max: 10, base: 4, growth: 2.3,
    desc: 'A little robot taps the star once per second per level.',
    effect: l => `${l} auto-tap${l === 1 ? '' : 's'} per second` },
  { id: 'headstart', name: 'Head Start', icon: 'rocket', max: 5, base: 3, growth: 3,
    desc: 'Begin every new run with a pile of Stardust.',
    effect: l => l ? `Start with ${DUST_SVG}${Fmt.num(Math.pow(10, 2 + l))}` : 'Start with nothing' },
  { id: 'thrift', name: 'Cosmic Thrift', icon: 'price-tag', max: 10, base: 4, growth: 2.4,
    desc: 'All machines are 2% cheaper per level.',
    effect: l => `Machines −${l * 2}% cost` },
  { id: 'sleep', name: 'Long Sleep', icon: 'night-sleep', max: 8, base: 2, growth: 2,
    desc: 'Offline earnings last 2h longer and are 5% more efficient per level.',
    effect: l => `Offline: ${2 + 2 * l}h at ${50 + 5 * l}%` },
  { id: 'magnet', name: 'Comet Magnet', icon: 'magnet', max: 8, base: 3, growth: 2.2,
    desc: 'Comets appear 15% more often per level.',
    effect: l => `Comets +${15 * l}% more often` },
  { id: 'orbit', name: 'Golden Orbit', icon: 'moon-orbit', max: 8, base: 3, growth: 2.2,
    desc: 'Comet rewards are 25% bigger per level.',
    effect: l => `Comet rewards +${25 * l}%` },
  { id: 'warp', ad: true, name: 'Warp Coils', icon: 'spiral-arrow', max: 5, base: 6, growth: 3,
    desc: 'Warp Boost lasts 5 minutes longer per level.',
    effect: l => `Warp Boost lasts ${10 + 5 * l} min` },
];
const PERK_BY_ID = Object.fromEntries(PERKS.map(p => [p.id, p]));

/** Awards. check(S, C) where C = { dps, totalGens, stage }. Each gives +1% production. */
const ACHIEVEMENTS = [];
function defAch(id, name, icon, desc, check) { ACHIEVEMENTS.push({ id, name, icon, desc, check }); }

[[100, 'First Sparkle'], [1e4, 'Dust Collector'], [1e6, 'Millionaire of Light'], [1e8, 'Glittering Empire'],
 [1e10, 'Lord of Dust'], [1e12, 'Trillion Twinkles'], [1e15, 'Cosmic Hoarder'], [1e18, 'Infinite Shimmer']]
  .forEach(([n, name], k) => defAch(`earn${k}`, name, 'sparkles', `Earn ${DUST_SVG}${Fmt.num(n)} in total.`, S => S.totalEarned >= n));

[[50, 'Curious Finger'], [500, 'Tap Enthusiast'], [2500, 'Star Poker'], [10000, 'Relentless Tapper']]
  .forEach(([n, name], k) => defAch(`tap${k}`, name, 'click', `Tap the star ${Fmt.num(n)} times.`, S => S.stats.clicks >= n));

[[10, 'Humming Forge'], [1000, 'Busy Cosmos'], [1e6, 'Roaring Furnace'], [1e9, 'Engine of Creation'], [1e12, 'Unstoppable']]
  .forEach(([n, name], k) => defAch(`dps${k}`, name, 'cog', `Reach ${DUST_SVG}${Fmt.num(n)} per second.`, (S, C) => C.dps >= n));

['Drone Swarm', 'Comet Net', 'Moon Miner', 'Sail Armada', 'Nebula Network',
 'Well of Wells', 'Pulse Master', 'Weaver of Light', 'Heart of Hearts', 'Gardener of Galaxies']
  .forEach((name, i) => defAch(`own${i}`, name, GENERATORS[i].icon, `Own 50 ${GENERATORS[i].name}s.`, S => S.gens[i] >= 50));

[[100, 'Factory Floor'], [500, 'Industrial Cosmos'], [1500, 'Mega Forge']]
  .forEach(([n, name], k) => defAch(`gens${k}`, name, 'factory', `Own ${n} machines at once.`, (S, C) => C.totalGens >= n));

[[1, 'Shooting Star'], [10, 'Comet Chaser'], [50, 'Comet Whisperer']]
  .forEach(([n, name], k) => defAch(`comet${k}`, name, 'comet-spark', `Catch ${n} comet${n > 1 ? 's' : ''}.`, S => S.stats.comets >= n));

[[1, 'Big Boom'], [5, 'Serial Exploder'], [20, 'Star Recycler']]
  .forEach(([n, name], k) => defAch(`nova${k}`, name, 'bright-explosion', `Go Supernova ${n} time${n > 1 ? 's' : ''}.`, S => S.stats.supernovas >= n));

[[10, 'Tinkerer'], [40, 'Engineer'], [100, 'Architect of Stars']]
  .forEach(([n, name], k) => defAch(`upg${k}`, name, 'wrench', `Buy ${n} upgrades in total.`, S => S.stats.upgrades >= n));

defAch('perk0', 'Dark Apprentice', 'evil-moon', 'Buy your first Dark Perk.', S => Object.keys(S.perks).length > 0);
defAch('warp0', 'Warp Speed', 'film-strip', 'Activate a Warp Boost.', S => S.stats.warps >= 1);
ACHIEVEMENTS[ACHIEVEMENTS.length - 1].ad = true;
defAch('time0', 'Stargazer', 'telescope', 'Play for 1 hour.', S => S.stats.playTime >= 3600);
defAch('time1', 'Night Watch', 'night-sky', 'Play for 10 hours.', S => S.stats.playTime >= 36000);
defAch('stage0', 'Blue Blaze', 'polar-star', 'Grow your star into a Blue Giant.', (S, C) => C.stage >= 3);
defAch('stage1', 'Brighter Than Galaxies', 'rainbow-star', 'Grow your star into a Quasar.', (S, C) => C.stage >= 5);
