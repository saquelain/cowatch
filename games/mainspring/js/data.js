/* Everything in the game: parts, upgrades, calibres, workshop perks, awards, orders. Tune here. */

/** The twelve parts of a movement. cost and prod are for one; `was` is the older prod, kept for a watch begun before the opening got faster; `gift` is what the first one does besides ticking. */
export const PARTS = [
  { id: 'pinion', name: 'Steel Pinion', many: 'Steel Pinions', cost: 15, prod: 0.2, desc: 'A small gear that starts everything.', pieces: ['Centre pinion', 'Third-wheel pinions', 'Fourth-wheel pinions', 'Motion pinions', 'Setting pinions'] },
  { id: 'wheel', name: 'Brass Wheel', many: 'Brass Wheels', cost: 90, prod: 1.6, desc: 'Carries the motion across the plate.', pieces: ['Centre wheel', 'Third wheels', 'Fourth wheels', 'Motion wheels', 'Setting wheels'] },
  { id: 'jewel', name: 'Ruby Jewel', many: 'Ruby Jewels', cost: 550, prod: 4.5, was: 9, desc: 'Every axle turns in a polished ruby.', gift: 'The spring unwinds 15% slower', pieces: ['First ruby bearing', 'Train rubies', 'Upper train rubies', 'Setting rubies', 'Plate rubies'] },
  { id: 'spring', name: 'Hairspring', many: 'Hairsprings', cost: 3800, prod: 24, was: 62, desc: 'A ribbon thinner than a hair. It breathes.', pieces: ['Hairspring', 'Regulator', 'Stud holder', 'Swan-neck spring', 'Gold regulator scale'] },
  { id: 'balance', name: 'Balance Wheel', many: 'Balance Wheels', cost: 2.5e4, prod: 80, was: 430, desc: 'The beating heart, four times a second.', gift: '6% of winds count ten times', pieces: ['Balance wheel', 'Rim screws', 'Poising weights', 'Shock spring', 'Diamond endstone'] },
  { id: 'escape', name: 'Escapement', many: 'Escapements', cost: 3.5e5, prod: 620, was: 3100, desc: 'Turns force into tick and tock.', gift: 'Stray jewels appear 25% more often', pieces: ['Escape wheel and lever', 'Escape bridge', 'Escape ruby', 'Banking pins', 'Bridge screws'] },
  { id: 'barrel', name: 'Mainspring Barrel', many: 'Mainspring Barrels', cost: 8e6, prod: 6500, was: 2.3e4, desc: 'A steel ribbon with days of energy inside.', gift: 'A full spring runs 50% faster still', pieces: ['Mainspring barrel', 'Ratchet wheel', 'Barrel bridge and click', 'Crown wheel', 'Power reserve dial'] },
  { id: 'rotor', name: 'Winding Rotor', many: 'Winding Rotors', cost: 8e8, prod: 1e5, was: 1.75e5, desc: 'A gold weight that winds the watch by itself.', gift: 'The spring never drops below 35%', pieces: ['Winding rotor', 'Ball race', 'Rotor engraving', 'Rotor screws', 'Diamond edge'] },
  { id: 'moon', name: 'Moon Phase', many: 'Moon Phases', cost: 2e10, prod: 1.35e6, desc: 'Follows the real moon for 122 years.', gift: 'Earn 15% more while you are away', pieces: ['Moon phase', 'Moon-age scale', 'Moon pointer', 'Gold stars', 'Diamond bezel'] },
  { id: 'tourbillon', name: 'Tourbillon', many: 'Tourbillons', cost: 3.9e11, prod: 1.08e7, desc: 'A heart that turns in its own cage.', gift: 'All parts run 25% faster', pieces: ['Tourbillon', 'Tourbillon bridge', 'Seconds ring', 'Gold poise screws', 'Cage rubies'] },
  { id: 'calendar', name: 'Perpetual Calendar', many: 'Perpetual Calendars', cost: 8e12, prod: 8.9e7, desc: 'Knows every leap year until 2100.', gift: 'Earn 4 more hours while you are away', pieces: ['Date dial', 'Weekday dial', 'Month dial', 'Leap-year disc', 'Jumper spring'] },
  { id: 'repeater', name: 'Minute Repeater', many: 'Minute Repeaters', cost: 1.7e14, prod: 7.6e8, desc: 'Two hammers and two gongs tell the time.', gift: 'Chimes every minute for 15 seconds of ticks', pieces: ['Hammer and gong', 'Second hammer and gong', 'Governor', 'Hour snail', 'Cathedral gong'] },
];
/** A part puts its next piece into the watch when you own this many. The same counts also double its output. */
export const FITS = [1, 10, 25, 50, 100], PIECES = PARTS.length * FITS.length;
export const GROW = 1.15;
/** Owning this many of a part doubles its output each time. */
export const STEPS = [10, 25, 50, 100, 150, 200, 250, 300, 400, 500, 600, 700, 800, 900, 1000];

const FINISH = [[1, 10, 'Polished'], [10, 80, 'Bevelled'], [25, 900, 'Hardened'], [50, 1.6e4, 'Black-Polished'], [100, 2e7, 'Engraved'], [150, 3e10, 'Hand-Signed'], [200, 5e13, 'Museum-Grade']];
const seq = (id, list, make) => list.map((u, k) => ({ id: `${id}${k}`, kind: id, ...make(u, k), need: k ? `${id}${k - 1}` : null }));
export const UPGRADES = [
  ...PARTS.flatMap((p, i) => FINISH.map(([own, mult, word], k) => ({ id: `p${i}_${k}`, kind: 'part', part: i, own, mult: 2, cost: p.cost * mult, name: `${word} ${p.many}`, text: `${p.many} tick twice as much` }))),
  ...seq('w', [['Knurled Crown', 90, 2], ['Steady Thumb', 1800, 2], ['Ratchet Wheel', 4.5e4, 0, 0.01], ['Winding Gloves', 9e5, 3], ['Double Click Spring', 2.8e7, 0, 0.015], ['Magnetic Crown', 1.1e9, 3], ['Bidirectional Winding', 6e10, 0, 0.025], ['Master\'s Touch', 4e12, 0, 0.03], ['Perpetual Motion', 5e14, 0, 0.05]],
    ([name, cost, mult, pct]) => ({ name, cost, wind: mult || 1, pct: pct || 0, text: mult ? `Winding is worth ${mult} times more` : `Each wind adds ${pct * 100}% of a second's ticks`.replace(/(\d)\.0/, '$1') })),
  ...seq('a', [['Fine Oil', 3e4, 1.15], ['Dust-Free Bench', 3.5e6, 1.2], ['Temperature Test', 4e8, 1.25], ['Six-Position Timing', 5e10, 1.3], ['Chronometer Certificate', 7e12, 1.4], ['Geneva Hallmark', 9e14, 1.5], ['Grand Prix', 2e17, 1.75]],
    ([name, cost, all]) => ({ name, cost, all, text: `All parts run ${Math.round((all - 1) * 100)}% faster` })),
  ...seq('r', [['Longer Ribbon', 6e3, 25], ['Slipping Bridle', 8e5, 35], ['Twin Barrels', 9e7, 40], ['Constant Force', 1.6e10, 50], ['Eight-Day Spring', 4e12, 75]],
    ([name, cost, v]) => ({ name, cost, spring: v / 100, text: `A full spring adds another ${v}% speed` })),
  ...seq('j', [['Loupe', 2.5e4, 'often', 'Stray jewels appear 20% more often'], ['Velvet Tray', 3e6, 'more', 'Stray jewels are worth 50% more'], ['Diamond Tweezers', 5e9, 'often', 'Stray jewels appear another 20% more often'], ['Gem Setter', 6e11, 'long', 'Jewel boosts last 40% longer']],
    ([name, cost, jewel, text]) => ({ name, cost, jewel, text })),
];
export const UP = Object.fromEntries(UPGRADES.map(u => [u.id, u]));

/** The movement grows into finer calibres as it ticks. Each one runs 10% faster and gives a finer watch when finished.
 *  bg: tabletop, plate / wheel / steel: metals, dark: light text on the stage. */
export const CALIBRES = [
  { name: 'Workshop', at: 0, bg: '#1f5a60', acc: '#1f5a60', plate: '#b9bdc0', wheel: '#e6c283', steel: '#d4d8dc', dark: 1 },
  { name: 'Rose', at: 4.5e5, bg: '#6b1f30', acc: '#7a2338', plate: '#c9c6c4', wheel: '#e8b39b', steel: '#dadbdd', dark: 1 },
  { name: 'Blued', at: 3e9, bg: '#c5d0d6', acc: '#2b4478', plate: '#34486e', wheel: '#e8c888', steel: '#e6e9ec', dark: 0 },
  { name: 'Frosted', at: 5e12, bg: '#1c4fa0', acc: '#1c4fa0', plate: '#e4e6e8', wheel: '#eac98a', steel: '#dfe3e8', dark: 1 },
  { name: 'Onyx', at: 1e16, bg: '#d6bfa0', acc: '#8b5a2c', plate: '#25262a', wheel: '#ecc67e', steel: '#d9dcdf', dark: 0 },
  { name: 'Imperial', at: 2e19, bg: '#1d4f3b', acc: '#1d5a42', plate: '#e4c68c', wheel: '#eceef0', steel: '#3c5fae', dark: 1 },
  { name: 'Grand Complication', at: 1e23, bg: '#17181b', acc: '#2a2c31', plate: '#2c2d31', wheel: '#eecb87', steel: '#f0f2f4', dark: 1 },
];

/** Workshop: permanent, paid with Hallmarks. */
export const PERKS = [
  { id: 'hand', name: 'Master\'s Hand', icon: 'hand', max: 10, base: 1, grow: 1.9, text: 'Winding is worth twice as much', now: l => `Winding ×${2 ** l}` },
  { id: 'apprentice', name: 'Apprentice', icon: 'user', max: 8, base: 3, grow: 2.2, text: 'Winds the crown for you, once a second', now: l => `${l} ${l === 1 ? 'wind' : 'winds'} a second` },
  { id: 'spare', name: 'Spare Parts', icon: 'package', max: 6, base: 2, grow: 2.6, text: 'Start every watch with parts in the drawer', now: l => (l ? `Start with ${l * 10} pinions and ${l * 5} wheels` : 'Start with an empty drawer') },
  { id: 'supplier', name: 'Good Supplier', icon: 'tag', max: 10, base: 3, grow: 2.2, text: 'All parts cost 3% less', now: l => `Parts cost ${l * 3}% less` },
  { id: 'night', name: 'Night Shift', icon: 'moon', max: 8, base: 2, grow: 2, text: '2 more hours and 5% more while you are away', now: l => `${2 + l * 2} h at ${50 + l * 5}%` },
  { id: 'eye', name: 'Sharp Eye', icon: 'gem', max: 8, base: 2, grow: 2.1, text: 'Stray jewels appear 15% more often', now: l => `${l * 15}% more often` },
  { id: 'mark', name: 'Strong Reputation', icon: 'stamp', max: 10, base: 5, grow: 2.3, text: 'Each Hallmark adds 1% more speed', now: l => `${3 + l}% each` },
  { id: 'spring', name: 'Better Alloy', icon: 'zap', max: 6, base: 4, grow: 2.4, text: 'A full spring adds 50% more speed', now: l => `+${l * 50}% speed` },
  { id: 'client', name: 'Rich Clients', icon: 'scroll', max: 6, base: 3, grow: 2.3, text: 'Orders pay 40% more', now: l => `+${l * 40}% pay` },
];

/** Watches you can finish: four designs for every calibre. `n` is the name on the dial. */
const N = ['Atelier|Petite|Marin|Classic', 'Rosalind|Soirée|Heritage|Opaline', 'Nordic|Regatta|Pilot|Glacier', 'Azure|Polar|Observatory|Voyager', 'Noir|Sahara|Monolith|Eclipse', 'Emerald|Monarch|Palace|Laurel', 'Celestia|Infinity|Opus|Perpetua'].map(s => s.split('|'));
export const WATCHES = N.flatMap((l, c) => l.map((name, k) => ({ id: c * 4 + k, name, cal: c, k })));

const A = (id, name, text, ok) => ({ id, name, text, ok });
const own = i => S => S.parts[i];
export const AWARDS = [
  ...PARTS.map((p, i) => A(`first${i}`, `First ${p.name}`, `Fit a ${p.name}`, S => S.parts[i] >= 1)),
  ...PARTS.map((p, i) => A(`hundred${i}`, `${p.name} Expert`, `Own 100 ${p.many}`, S => own(i)(S) >= 100)),
  ...[[1e3, 'A Good Start'], [1e6, 'In Rhythm'], [1e9, 'Precision'], [1e12, 'Chronometer'], [1e15, 'Timeless'], [1e18, 'Beyond Time'], [1e21, 'Eternity']].map(([v, n], k) => ({ ...A(`earn${k}`, n, '', S => S.all >= v), v })),
  ...[[50, 'Warm Fingers'], [500, 'Winder'], [3000, 'Tireless'], [15000, 'Thumb of Steel']].map(([v, n], k) => A(`tap${k}`, n, `Wind the crown ${v.toLocaleString('en')} times`, S => S.stats.taps >= v)),
  ...[[1, 'Sharp Eyes'], [15, 'Jewel Finder'], [75, 'Treasure Hunter'], [250, 'Ruby Hoarder']].map(([v, n], k) => A(`jewel${k}`, n, `Catch ${v} stray jewel${v > 1 ? 's' : ''}`, S => S.stats.jewels >= v)),
  ...[[1, 'Open for Business'], [20, 'Full Order Book'], [100, 'Talk of the Town']].map(([v, n], k) => A(`order${k}`, n, `Complete ${v} order${v > 1 ? 's' : ''}`, S => S.stats.orders >= v)),
  ...[[1, 'Signed and Sealed'], [5, 'Watchmaker'], [15, 'Master Watchmaker'], [40, 'Living Legend']].map(([v, n], k) => A(`fin${k}`, n, `Finish ${v} watch${v > 1 ? 'es' : ''}`, S => S.stats.finished >= v)),
  ...[[4, 'First Shelf'], [12, 'Collector'], [20, 'Curator'], [28, 'The Full Cabinet']].map(([v, n], k) => A(`cab${k}`, n, `Have ${v} different watches`, S => Object.keys(S.watches).length >= v)),
  A('sixty', 'Every Last Piece', 'Fit all 60 pieces in one watch', S => S.parts.every(n => n >= 100)),
  A('full', 'Fully Wound', 'Fill the spring to 100%', S => S.power >= 99.5),
  { ...A('overtime', 'Overtime', 'Start an Overtime boost', S => S.stats.boosts >= 1), ad: 1 }, // needs an ad: hidden when ads are off
];
