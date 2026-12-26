# Dead City

A first-person shooter in the browser. Two squads of three fight over one desert town, with friends or against bots:
1v1, 2v2, 3v3 and 2v3, with three sets of rules (Deathmatch, Rounds, Hold the fountain) and three levels. Or all on one side against waves of zombies, alone up to six.

Run it: `cd games && python3 -m http.server 8000`, then open http://localhost:8000/dead-city/.
Build it: `python3 tools/build.py dead-city`.

## Files

| File | What it does |
|---|---|
| `js/data.js` | every number: guns, soldiers, match sizes, rules, levels, ranks |
| `js/world.js` | the town as boxes: walls, floors, rays, paths, places (no graphics) |
| `js/sim.js` | the match: moving, shooting, health, scoring. Tells what happened through `match.events` |
| `js/bots.js` | how the other players see, hear, aim and decide |
| `js/horde.js` | the zombies: waves, how they walk, hit and fall, going down and helping up, buying, and how the bots help (no graphics) |
| `js/moves.js` | where head, neck, hips, feet and hands of a zombie are in every move, made together with the models |
| `js/crowd.js` | draws them: one instanced mesh per kind, bones in a texture |
| `js/stage.js` | three.js scene: town with baked light, sun, shadows, camera |
| `js/soldiers.js` | the six soldiers and their movements |
| `js/hands.js` | your own arms and gun |
| `js/career.js` | what stays between matches: gun levels, unlocks, challenges of the day (no graphics) |
| `js/parts.js` | sights, muzzles, lasers, magazines and paints, made from simple shapes; `outfit()` puts them on a gun |
| `js/fx.js`, `js/sound.js` | flashes, tracers, dust, holes, shells; sounds placed in the town |
| `js/hud.js`, `js/main.js` | everything flat on the screen; menu, controls, settings, saves, the loop |

Vaulting (`ledge` in `js/world.js`, `vault` in `js/sim.js`): Space in front of a window sill, railing or wall from waist height up (`WAIST`,
0.95 to 1.4 m high, free above and behind) carries you over it in 0.3 to 0.5 s; everywhere else, lower things included, Space jumps.
What is wider than `WIDE` (0.75 m) and has room to stand on, a crate or a wagon, is climbed (`climbing`, clip `RifleClimb` from `tools/anim/climb.py`, test `climb.mjs`).
What is higher, up to where the hands reach (`REACH`, 2.25 m over the boots), is pulled up onto (`grab`, clip `RifleMantle` from `mantle.py`), also in the air: Space, then Space again
reaches 3.1 m. `HIGHEST` keeps people off stacked containers. `camp.mjs` checks that bots still hit someone up there. A reload and a new life end aiming until the button is pressed again.
Bots climb the same places: `makeWorld` lays walking grid on every top that can be reached (`tops`), and `climb()` in `bots.js` does the Space presses. `upbots.mjs` counts climbs, failed tries and bots stuck up there. The bots' paths use the same places. The soldiers' move is
`assets/soldiers/moves.glb`, made by `tools/anim/vault.py`. `node tools/test/vault.mjs` tries every such place; `vault.js` and `hop.js` show it.

Maps (`MAPS` in `js/data.js`): the old town (`assets/map/`) and the harbour (`assets/map-harbor/`, made by `tools/map-harbor/`). Only the chosen map is
loaded; `Stage.loadMap()` swaps them. The node tests take `MAP=harbor`, for example `MAP=harbor node tools/balance.mjs 3v3 dm normal 14`.

Steps: a soldier's legs decide when a boot is heard. `GAIT` in `js/soldiers.js` holds the moment each foot lands in every clip, `feet()` calls
`onStep`, and the camera and your arms swing with the same step. The boots (`assets/sounds/boot*.wav`, `plank*.wav`, `deck*.wav`) are made by `tools/sound/boots.py`.

Grenades (`NADES` in `js/data.js`): one frag, one smoke and two flashes per life. A flash follows one rule for everybody, thrower, friend,
enemy and bot (`dazzle` in `js/sim.js`): on your screen it is plain white for 2 seconds and then fades; off the screen it is weaker
the further it is outside the edge and the further away; behind a wall it does nothing. A frag hurts enemies and the thrower.
Smoke is a heap of soft balls that stop at walls (`smoke()` in `js/sim.js`). `veil()` measures the smoke between two points; the bots' eyes, the
enemy marker, the aim help, muzzle flashes and flash grenades all ask it, and `js/smoke.js` draws the same balls. Bullets go through smoke.
`node tools/test/smoke.mjs` checks it, `node tools/test/stairs.mjs` checks that nobody sees or shoots through stairs.
Hits (`hurt`, `target`, `body` in `js/sim.js`): head, body (chest and stomach), arms and legs are separate. Everybody starts a life with a vest (`VEST`):
it takes half of every hit in the body until 50 points are used up, and nothing of hits in the head, arms or legs or of explosions. The Longreach
(`sure`) kills with any hit except the legs, vest or not; the Harrier kills in one hit only without a vest or in the head. Both marksmen carry the same
rifle in a match (`botGun`), so that no side has the only Longreach. `node tools/test/hits.mjs` checks every case and prints the hits each gun needs,
`node open.js vest.js` shows it. The Harrier's model is `createScout` in `shared/3d/guns.js`; its arms are those of the Longreach, played faster.

Unlocks (`js/data.js`, bottom): ranks open guns, soldiers and five paints (`RANK_GIFTS`); every gun has ten levels of its own (`GUN_POINTS`,
`TRACK`: 10 points a kill, 15 a headshot) that bring parts and paints. `tuned(k, kit)` returns the numbers of a gun with its parts on; only the
player has a kit, bots use plain guns. Each day brings an easy, a middle and a hard challenge (`CHALLENGES`), picked from the date and never
for a gun you do not have. Points for guns and challenges are paid at once, rank points for the match at its end. `node tools/test/career.mjs`
checks all of it, `quiet.mjs` the silencer, `node open.js reward.js` and `gunsmith.js` the screens, `parts.js` draws guns with any parts.

Zombies (`RULES.waves`, sizes `z1` to `z6`; numbers in `ZOMBIES`, `WAVES`, `SHOP`, `POWER` of `js/data.js`): everybody is in team 0. The simulation
owns the move and its frame of each zombie (`clip`, `ph`), so a shot is tested against the very pose on the screen (`corpus`). All of them share one map of ways to
the nearest person (`field()` in `js/world.js`), worked out in small pieces. They come up out of the ground where nobody looks, climb windows and tops like people do, and
one that is stuck out of sight starts again somewhere else. Health at zero puts a person on the ground for 40 seconds (`down`): pistol only, a friend holds E to help; who bleeds out
is back after the wave. Friends cannot hurt each other. Points from kills buy things at any time (B). Models: `assets/zombies/`, packed by `node tools/pack.mjs <folder> <packages> zombies`.
`node tools/test/waves.mjs [people] [level] [evenings]` plays whole evenings with bots, `net.mjs z4 waves 3` does it over a bad line, `RULES=waves node open.js friends.js` in real browser pages.

Windows that lead out of a small match (`window-A`, `window-B` in `town.json`) are boarded up by `boarded()` in `js/stage.js`.

`node tools/test/nades.mjs` checks both, `node tools/throws.mjs` counts how the bots use them.

`sim.js`, `bots.js` and `world.js` know nothing about the picture, so they can also run on a server.

## With friends

"With friends" in the menu opens a game with a code of five letters and a link (`#join-abcde`). Up to six people, bots take the empty places,
and somebody who comes in the middle takes the place of a bot. No server of our own:

- `js/link.js` is the line: WebRTC from browser to browser. The free public PeerJS server only introduces the browsers to each other. Where two
  networks let no direct line through, the free relay turn.evan-brass.net passes everything on (slower). PeerJS's own relays are gone.
- `js/lobby.js` is the lobby and says who sits where. `js/net.js` is the match over the line.
- The browser of whoever created the game runs the match (bots, damage, score). Everybody moves and shoots on their own computer without delay and
  reports hits. The others are shown about 60 ms late, so that they move smoothly.
- The match does not pause for anybody. In a hidden tab a small worker keeps the time.

claude.ai pages allow no WebRTC. A page with `<meta name="friends" content="https://...">` shows that address in place of the lobby.
`node tools/test/net.mjs [size] [rules] [guests] [delay ms] [loss %]` plays whole matches over a bad line; `friends.js` plays with several real browser pages
(`GUESTS=3 LATE=1 OUT=1 node open.js friends.js`), with the meeting server played by the script.

## Tools

- `tools/balance.mjs [size] [rules] [level] [matches]`: bots play whole matches without a picture and count who wins.
- `tools/calm.mjs [size] [rules] [level] [matches]`: counts how nervously the bots turn, crouch and change direction.
- `tools/pack.mjs`: packs the soldiers, guns and arms small (meshopt, WebP).
- `tools/make-icons.mjs`: writes `js/icons.js` from Lucide.
- `tools/test/`: browser checks with Playwright: `node open.js guns.js` (also match, phone, keys, many, gates, poses;
  `jerk.js` and `dance.js` look for bodies that twist or spin). They expect the
  games folder at http://localhost:8790/games/ and use `window.GAME`, which exists only on localhost.
- `tools/map/`: the Blender and Python scripts that made the town. They expect to run in `/tmp/deadcity/map`; read them before reuse.

## Credits

Models, map, textures and sounds were made for this game; the soldiers' movements are Mixamo clips, used inside the game only.
three.js and meshoptimizer (MIT), Archivo (OFL), Lucide icons (ISC).
