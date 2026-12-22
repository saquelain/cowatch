# Steepfall

A fast 3D downhill ski game for the browser. A slab has broken loose above you: carve, jump and flip your way down the
mountain while the avalanche closes in. The closer it gets, the louder the roar, the heartbeat and the music.

- **Drop in**: an endless mountain, different every time. It goes from sunrise through day and dusk to a night with northern lights.
- **Courses**: 12 set runs (race, style, escape) with bronze, silver and gold.
- **Daily run**: one mountain a day, the same for everyone, with a bonus for coming back.
- **Goals and ranks**, five gear upgrades, 8 pairs of skis and 10 suits, all paid with the trail flags you collect.

| | Keyboard | Touch |
|---|---|---|
| Turn | ← → or A D | hold the left or right half |
| Jump | Space or ↑ | swipe up, or a second finger |
| In the air | hold a side to spin, Space to backflip | hold a side to spin, swipe up to flip |
| Look back | ↓ or S | |
| Pause | Esc or P | pause button |

## Files

| File | What it does |
|---|---|
| `js/world.js` | the mountain as numbers: snow height and everything that stands on it, from a seed |
| `js/sim.js` | the rules: carving, speed, jumps, tricks, falls, the avalanche, and a bot |
| `js/light.js`, `terrain.js`, `props.js` | snow, light, haze, sky, far peaks, trees, huts, lift, ramps |
| `js/skier.js` | the skier: one smooth body on ten bones, posed from the skiing |
| `js/fx.js` | spray, tracks, flakes and the avalanche |
| `js/stage.js` | camera, rear-view picture, quality control |
| `js/sound.js` | all sound and the score, made in the browser |
| `js/data.js` | gear, skis, suits, courses, goals |
| `js/main.js` | input, screens, money, saves |

Developer tools: `node tools/balance.mjs` (how far bots get), `node tools/medals.mjs` (medal limits),
`tools/stage-test.html` (one still picture of any place), `tools/make-icons.mjs` (writes `js/icons.js`).

Ads: a rewarded video digs you out once per run or doubles your flags; a short ad may play between runs, at most every three minutes.

Credits: [three.js](https://threejs.org) (MIT), [Archivo](https://github.com/Omnibus-Type/Archivo) (OFL), [Lucide](https://lucide.dev) icons (ISC). The models, textures and sounds are made by the game's own code.
