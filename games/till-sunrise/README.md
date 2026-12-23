# Till Sunrise

One night, one motorbike. Ride from ten in the evening downtown to the first light at the sea, as close to the traffic
as you dare. Every checkpoint is an hour, and every hour is another road.

- **Ride**: the whole night, 22:00 to 06:00, in eight stretches: Downtown, Skyway, River Tunnel, Long Bridge, Container Port
  (in the rain), Pine Hills, Cliff Road and Coast Highway. How late you got is your record. Reach an hour and you can
  start two hours earlier next time. Get to sunrise and the next night begins: more traffic, a quarter more money.
- **Close passes** pay, fill the boost and raise the multiplier (up to ×5). Oncoming cars, gaps between two cars and the wrong side pay more. Lorries and buses give you a slipstream.
- **Jobs**: 16 deliveries with three stars each: be quick, keep the cake whole, ride the wrong side for a film crew.
- **Tonight**: one road a day, the same for everyone, with a bonus for coming back.
- **Garage**: engine, boost tank, tyres, brakes, nerves and armour; 8 paints and 8 sets of leathers. **Goals and ranks** on top.

| | Keyboard | Touch |
|---|---|---|
| Steer | ← → or A D | drag anywhere on the left |
| Boost | Space, ↑ or Shift | Boost button |
| Brake | ↓ or S | Brake button |
| Helmet view | C | in the settings |
| Pause | Esc or P | pause button |

## Files

| File | What it does |
|---|---|
| `js/road.js` | the road as numbers: bends, slopes, lanes, hours, from a seed |
| `js/sim.js` | the rules: riding, traffic that brakes and signals, close passes, crashes, and a test rider |
| `js/data.js` | parts, paints, leathers, jobs, goals |
| `js/night.js` | sky from night to sunrise, wet road, street lamps, water, buildings, glows, reflections |
| `js/world.js` | everything beside the road, built 60 m at a time |
| `js/cars.js` | the eight kinds of vehicles |
| `js/rider.js` | the rider: one smooth body on fourteen bones, holding the real bars |
| `js/thin.js` | rough copies for the distance; joins machine parts that never move against each other |
| `js/stage.js` | camera, crash, rain, sparks, light, quality control |
| `js/sound.js` | engine, wind, cars going by, and a score that adds layers with the multiplier |
| `js/main.js` | input, screens, money, saves |

The motorbike is [`shared/3d/motorbike.js`](../shared/3d/README.md), with its working gearbox, chain and suspension.

Developer tools (Node needs `{"type":"module"}` in a `package.json` next to a copy of `js/` and `tools/`): `tools/balance.mjs`
(how late test riders get), `tools/jobs.mjs` (what they manage on every job), `tools/make-icons.mjs` (writes `js/icons.js`).

Ads are off for the CrazyGames basic launch (`data-ads="off"` in `index.html`). Without it, a video gets you back on the bike once per night
or doubles your money, and a short ad may play between rides, at most every three minutes.

Credits: [three.js](https://threejs.org) (MIT), [Archivo](https://github.com/Omnibus-Type/Archivo) (OFL), [Lucide](https://lucide.dev) icons (ISC). The models, textures and sounds are made by the game's own code. Every brand on the lorries and signs is invented.
