'use strict';
/* Hamster Blast content: upgrades, skins, biomes, goals and missions. Edit numbers here to rebalance. */

const SAVE_KEY = 'hamster-blast-save-v1';

/** Upgrades bought with seeds. cost(level) = ceil(base * growth^level). value(level) is used by the physics. */
const UPGRADES = [
  { id: 'power', name: 'Cannon Power', icon: 'cannon-shot', max: 30, base: 20, growth: 1.32,
    desc: 'More gunpowder, faster launch.',
    value: l => 24 + 4.2 * l, show: v => `${Math.round(v)} m/s launch speed` },
  { id: 'bounce', name: 'Bouncy Ball', icon: 'basketball-ball', max: 20, base: 30, growth: 1.38,
    desc: 'Keep more speed every time you hit the ground.',
    value: l => 0.42 + 0.019 * l, show: v => `${Math.round(v * 100)}% bounce` },
  { id: 'fuel', name: 'Rocket Booster', icon: 'rocket-thruster', max: 15, base: 60, growth: 1.45,
    desc: 'Hold the screen in the air to fire a little rocket.',
    value: l => (l ? 0.8 + 0.45 * l : 0), show: v => (v ? `${v.toFixed(1)} s of rocket fuel` : 'Not installed') },
  { id: 'wings', name: 'Glider Chute', icon: 'parachute', max: 10, base: 150, growth: 1.5,
    desc: 'Hold while falling (with no fuel left) to glide.',
    value: l => (l ? 0.62 - 0.035 * l : 1), show: v => (v < 1 ? `Falls ${Math.round((1 - v) * 100)}% slower` : 'Not installed') },
  { id: 'aero', name: 'Aerodynamics', icon: 'windsock', max: 15, base: 40, growth: 1.4,
    desc: 'A smoother ball cuts through the air.',
    value: l => 0.0035 * Math.pow(0.88, l), show: v => `${Math.round((1 - v / 0.0035) * 100)}% less air drag` },
  { id: 'magnet', name: 'Seed Magnet', icon: 'magnet', max: 12, base: 50, growth: 1.42,
    desc: 'Pull in seeds from farther away.',
    value: l => 1.2 + 0.6 * l, show: v => `${v.toFixed(1)} m pickup range` },
  { id: 'lucky', name: 'Lucky Seeds', icon: 'clover', max: 15, base: 80, growth: 1.5,
    desc: 'Every seed and distance bonus is worth more.',
    value: l => 1 + 0.2 * l, show: v => `×${v.toFixed(1)} seed value` },
];
const UPG = Object.fromEntries(UPGRADES.map(u => [u.id, u]));

/** Cosmetic balls. pattern: none | stripes | stars | disco | dots */
const SKINS = [
  { id: 'classic', name: 'Clear Ball',  price: 0,     ball: 'rgba(200,235,255,0.30)', rim: '#cdeeff', fur: '#e8a15a', pattern: 'none' },
  { id: 'bubble',  name: 'Bubblegum',   price: 300,   ball: 'rgba(255,150,205,0.42)', rim: '#ff8cc6', fur: '#f2c08a', pattern: 'dots' },
  { id: 'melon',   name: 'Watermelon',  price: 1500,  ball: 'rgba(110,210,100,0.45)', rim: '#2f8f3a', fur: '#e8a15a', pattern: 'stripes' },
  { id: 'gold',    name: 'Golden Ball', price: 6000,  ball: 'rgba(255,205,70,0.45)',  rim: '#ffcf40', fur: '#fff1d6', pattern: 'none' },
  { id: 'galaxy',  name: 'Galaxy Ball', price: 25000, ball: 'rgba(55,35,120,0.62)',   rim: '#9a7bff', fur: '#b8b8c8', pattern: 'stars' },
  { id: 'disco',   name: 'Disco Ball',  price: 80000, ball: 'rgba(210,220,240,0.55)', rim: '#ffffff', fur: '#3a2a1a', pattern: 'disco' },
];
const SKIN = Object.fromEntries(SKINS.map(s => [s.id, s]));

/** Worlds you fly through. `at` is the distance in metres where the biome starts. */
const BIOMES = [
  { name: 'Sunny Meadow',  icon: 'daisy', at: 0,    skyTop: '#4fb8ff', skyBot: '#cdf1ff', far: '#93c4e6', mid: '#69c067',
    ground: '#7a5230', grass: '#5fbf4a', gravity: 1, deco: 'flowers', stars: false },
  { name: 'Desert Dunes',  icon: 'cactus', at: 500,  skyTop: '#ffa64d', skyBot: '#ffe5ad', far: '#e7a46c', mid: '#e7bd73',
    ground: '#c48a46', grass: '#f2d08a', gravity: 1, deco: 'cactus', stars: false },
  { name: 'Frosty Peaks',  icon: 'snowflake-1', at: 1300, skyTop: '#76a9f5', skyBot: '#e4f1ff', far: '#b4c9ec', mid: '#dbe7f5',
    ground: '#8299b5', grass: '#ffffff', gravity: 1, deco: 'pines', stars: false },
  { name: 'Candy Hills',   icon: 'spiral-lollipop', at: 2600, skyTop: '#ff8fcf', skyBot: '#ffe0f1', far: '#f3acd9', mid: '#ffc2a3',
    ground: '#8a4a22', grass: '#ff7eb6', gravity: 1, deco: 'lollipops', stars: false },
  { name: 'Moon Base',     icon: 'moon', at: 4000, skyTop: '#04051a', skyBot: '#1c2050', far: '#2a2e5a', mid: '#5d6180',
    ground: '#454960', grass: '#b2b6cc', gravity: 0.45, deco: 'craters', stars: true },
  { name: 'Rainbow Nebula', icon: 'galaxy', at: 5500, skyTop: '#22093f', skyBot: '#7a2a8a', far: '#542a86', mid: '#8a46a6',
    ground: '#34175a', grass: '#ff9af0', gravity: 0.6, deco: 'crystals', stars: true },
];

/** One-time distance rewards. */
const GOALS = [50, 100, 200, 350, 500, 750, 1000, 1300, 1800, 2600, 3300, 4000, 4700, 5500, 6000]
  .map(d => ({ d, reward: Math.round(15 + d * 0.5) }));

/**
 * Missions: three are active at once. Each type has its own level; completing one raises the level
 * (bigger target, bigger reward) and swaps in another type. All are "in one launch".
 */
const MISSIONS = [
  { id: 'dist',    icon: 'checkered-flag', base: 80, scale: 1.5,  text: n => `Fly ${n} m in one launch` },
  { id: 'seeds',   icon: 'sunflower', base: 15, scale: 1.45, text: n => `Collect ${n} seeds in one launch` },
  { id: 'height',  icon: 'mountain-climbing', base: 12, scale: 1.35, text: n => `Reach a height of ${n} m` },
  { id: 'tramps',  icon: 'bouncing-spring', base: 2,  scale: 1.3,  text: n => `Bounce on ${n} trampoline${n > 1 ? 's' : ''}` },
  { id: 'rings',   icon: 'rolling-energy', base: 1,  scale: 1.3,  text: n => `Fly through ${n} boost ring${n > 1 ? 's' : ''}` },
  { id: 'bounces', icon: 'basketball-ball', base: 8,  scale: 1.3,  text: n => `Bounce ${n} times` },
  { id: 'birds',   icon: 'bird-twitter', base: 1,  scale: 1.3,  text: n => `Bump into ${n} bird${n > 1 ? 's' : ''}` },
  { id: 'air',     icon: 'stopwatch', base: 6,  scale: 1.3,  text: n => `Spend ${n} seconds in the air` },
  { id: 'balloons', icon: 'balloons', base: 1, scale: 1.3,  text: n => `Pop ${n} balloon${n > 1 ? 's' : ''}` },
];
const MISSION = Object.fromEntries(MISSIONS.map(m => [m.id, m]));
const missionTarget = (id, lvl) => Math.max(1, Math.round(MISSION[id].base * Math.pow(MISSION[id].scale, lvl)));
const missionReward = lvl => Math.round(40 * Math.pow(1.45, lvl));

function defaultSave() {
  return {
    v: 1,
    seeds: 0,
    best: 0,
    upg: Object.fromEntries(UPGRADES.map(u => [u.id, 0])),
    skins: { classic: true },
    skin: 'classic',
    goals: 0,                         // how many GOALS have been reached
    missions: { active: ['dist', 'seeds', 'tramps'], levels: {} },
    stats: { runs: 0, totalDist: 0, totalSeeds: 0, bounces: 0, tramps: 0, rings: 0, birds: 0, maxHeight: 0, perfects: 0 },
    settings: { sound: true },
    tips: { aim: false, boost: false },
  };
}
