# Hold Still!

A funny 3D night-time museum heist for the web (HTML5 + three.js). Roam the dark galleries, slip past
guards with flashlights, throw stones to send them the wrong way, steal the masterpiece and run for the exit.
Cornered? Jump on a pedestal, strike the pose on its sign and **hold still**: the guards walk right past a statue.

Made to be published on **CrazyGames** (SDK v3 built in). It also runs anywhere else as a plain web page.

## How it plays

- **Move** with WASD or the arrow keys (touch: a joystick under the left thumb). **Shift** (touch: RUN) runs,
  but running is loud: guards nearby hear your footsteps.
- **Look around** with the mouse: click the game once and it captures the cursor, then just move the mouse
  (Esc frees it and pauses). Where the browser doesn't allow that, click and drag. Touch: drag on the right side.
  Mouse wheel zooms. The radar in the corner shows the rooms, guards, their view cones, cameras, pans and an arrow to your goal.
- **Guards** see what their flashlight lights up (the cone on the floor; walls, statues and plants block it).
  When they see you, their **"?"** fills up fast: they stop and stare, walk over to check, then **"!"**
  and they chase you. Get caught and you're **BUSTED!** Distance matters, and so does what you do: running fills
  it fastest, crouching still slowest. Break line of sight and a chasing guard loses you after a few seconds.
- **Crouch** (C or Ctrl; touch: CROUCH) to sneak slowly and quietly. Crouched behind a **sofa** or **crates**,
  guards further than a couple of metres can't see you. Crouch to crawl through **vents** in the walls.
- **Jump** (Space; touch: JUMP) over **velvet ropes**. Under a **pipe**, jump to grab it and hang: walk along the
  pipe over the **laser floor**, Space again to drop. Touch a laser and the alarm calls the three nearest guards.
  Some lasers are **gates** that blink on and off.
- **Jewellery** sits in glass cases. Hold E/F (touch: OPEN) to lift the lid and pocket it (+50 coins, a little noise).
- **Frying pans** lie on stools. Walk over one to pick it up, sneak up behind a guard and hold E (BONK) to knock him
  out. Then TAKE his uniform: dressed as a guard, the others and the cameras ignore you while you walk calmly
  (running, opening cases or standing right in their face still looks odd). After about a minute and a quarter the
  guard wakes up in his underwear, angry, and hunts around for you; he sees through the disguise at once.
  A guard who finds a knocked-out colleague goes over to wake him up.
- **Stones:** hold the left mouse button or T (touch: the stone button), aim with the camera, let go. Guards within
  earshot walk over to check the noise. Pick up more from stone piles.
- **Statue poses:** step onto a pedestal and press 1–4 (or tap the glowing pose) for the pose on its sign. While you
  hold still, guards and cameras see just another statue, unless they watched you climb up.
- **Security cameras** sweep a red beam. If it catches you, the two nearest guards come to check.
- **Steal** the painting (hold E or STEAL). The alarm goes off, the lights turn red, guards walk faster and
  some head for the empty easel. Get the painting out through the green EXIT.

## Levels

Every level brings one new idea, explained in its briefing (and in hints while you play):

| # | Level | New | Guards / cameras |
|---|---|---|---|
| 1 | The Night Shift | crouch, sofas, jewellery cases | 5 / 0 |
| 2 | Velvet Ropes | jumping over ropes | 6 / 1 |
| 3 | Tomb of Secrets | crawling through vents | 6 / 3 |
| 4 | Laser Hall | hanging from pipes over lasers | 7 / 2 |
| 5 | Staff Only | the frying pan and the guard uniform | 8 / 3 |
| 6 | The Grand Finale | everything, plus blinking laser gates | 8 / 4 |

The maps grow from 30x20 to 38x28 tiles (60x40 to 76x56 metres).

## Features

- **6 big levels** in three wings (Grand Gallery, Desert Wing, Modern Wing), many rooms each, with sofas, crates,
  tables, ropes, vents, pipes and lasers.
- **Tension score:** a heartbeat over a dark drone. It follows how much danger you are in: the heartbeat speeds up
  (about 56 to 150 bpm) and gets louder, the drone opens up, a pulsing two-note figure comes in, then trembling strings,
  and drums in a chase. It rises slowly and calms down even slower. A siren hums in the background after the steal.
  The edges of the screen throb with it and turn red while someone is watching you.
- **3 stars per level:** steal it, take every piece of jewellery, and never get chased (ghost).
- **8 disguises** to buy with coins (Gentleman, Pirate, Chef, Road Worker, Party Animal, Viking, Royalty, Banana).
- **Rewarded ads:** *Second chance* when busted (once per attempt, you go back to your last safe spot) and
  *Collect ×2* on the results. **Midgame ad** between levels (rate-limited by the shared platform code).
- **The thief is a Mixamo character** (the chubby mafia guy with the yellow hat and cigar) with **63 Mixamo
  animations**, cel-shaded with an ink outline to match the rest of the art. He tiptoes, crouch-walks, crawls on his
  belly through vents, runs (a faster run once the alarm is on), side-steps and back-pedals while aiming a stone, winds
  up and throws, hops, dive-rolls over velvet ropes, does a forward roll if you crouch at a run, jumps up to a pipe,
  hangs from it and shimmies along hand over hand, drops down, brings the pan down on a guard's head, rummages in
  jewellery cases, hops onto pedestals, trips if he runs into a wall, sits down
  on benches, yawns and looks around nervously when idle, chuckles when a stone fools a guard,
  pulls the painting off the easel and carries it overhead, limps for a while after a second chance, panics and
  sulks / cries / argues when busted, and dances when he gets away. On the title screen he shows off his moves.
- **Statue poses are frames of the animations** (The Thinker, Victory, The Flex, Ballerina, The Hero, The Tango,
  Disco, The Pitcher, plus The Salute, The Prayer, The Boss and The Chicken on the decorative statues), so the
  marble statues in the museum are all of him.
- **The guards are a Mixamo Swat officer** with **24 animations**, drawn the same way. They patrol with the
  flashlight held out, stand about and look around, check their phone, drink, yawn, search, run you down,
  point and laugh when they catch you, scratch their head when the painting is gone, kneel to shake a friend awake,
  fall flat when the pan hits, lie there breathing, then get up dizzy, or, without their uniform, embarrassed
  and then angry. Without his uniform a guard is recoloured by body part: white undershirt, pink boxer
  shorts, bare arms and shins (helmet and boots stay on).
- **Art:** paintings, plaques
  and floor tiles are drawn on canvas; jewellery, cases, sofas, pipes and lasers are built in code.
  The pose icons are rendered from the 3D models at startup.
- Synthesised sound effects and music (no audio files), sound and music toggles.
- Saves with the CrazyGames data module (falls back to `localStorage`).
- Landscape and portrait, mouse, touch and keyboard. On touch, CROUCH and JUMP sit left of the stone and RUN
  buttons, with the action button (OPEN / BONK / TAKE / STEAL) above them.

## Run it locally

Serve the parent `games/` folder (the game loads the shared kit from `../shared/`):

```bash
cd games
python3 -m http.server 8000
# open http://localhost:8000/hold-still/
```

In the browser console, `HoldStill.startLevel(4)` jumps to a level.

## Build for CrazyGames

```bash
cd games && python3 tools/build.py hold-still   # -> games/dist/hold-still.zip (about 2.1 MB)
```

Unzip it and drag the files into the CrazyGames upload zone (it does not accept archives).

## Code layout

```
index.html            page structure (canvas, HUD, menu)
css/game.css          all styling
js/main.js            boot, renderer, keyboard / mouse / touch input, menus, level flow, ads, saving
js/game.js            gameplay: the map grid (collision, sight, A* paths), thief, guards, cameras, stones,
                      detection, the steal, endings and the follow camera
js/levels.js          the 6 level maps (text grids), tile shapes, guard routes, cameras and briefings
js/world.js           builds the museum from a map (walls, paintings, props, cases, sofas, ropes, vents, pipes,
                      lasers, pans, statues, pedestals, stones, lights, exit)
js/actor.js           the Mixamo thief, and loading / toon materials / outline for both characters; outfits, which clip plays when,
                      statue poses (frames of clips) and statues baked into static meshes
js/guard-actor.js     the Mixamo guards: which clip plays when, the flashlight in his hand, the undressed look
js/rig.js             the mannequin characters (used if a model cannot load), outfits, hats
js/art.js             canvas art: the masterpieces, filler paintings, pose plaques, floor tiles
js/ui.js              HUD, radar, touch buttons, hints, guard bubbles and all pop-ups
js/audio.js           sound effects and the tension score
js/three-shim.js      re-exports three.js (swap this one file to load three.js from elsewhere)
js/icons.js           SVG icons (game-icons.net)
js/vendor/three.min.js three.js r187 + GLTFLoader, SkeletonUtils, BufferGeometryUtils (one ES module)
assets/models/        thief.glb / guard.glb (model + textures) and thief-clips.bin / guard-clips.bin (animations), made by tools/
mixamo/               the original Mixamo FBX downloads (not part of the build)
tools/                convert-mixamo.*: turns mixamo/ into assets/models/
```

Levels are drawn as text in `js/levels.js` (the legend is at the top of the file): `#` wall, `P` pedestal,
`o` stones, `J` jewellery case, `h` sofa, `x` crates, `r` rope, `V` vent, `=` pipe, `+` pipe over lasers, `~` laser floor,
`z` laser gate, `F` frying pan, and so on. Each level has a briefing (`intro`) with the new controls it teaches. Guards follow `path` (tile coordinates) and pause `wait` seconds at
each corner. How quickly guards notice you is set at the top of `js/game.js` (`SIGHT`, `HALF`, `DETECT`, `DECAY`, `KO_TIME`) and in `detect()`.

### Rebuilding three.js

The vendor file is three.js bundled with esbuild from this entry file:

```js
export * from 'three';
export * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
export * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
```

```bash
npm install three@0.187.0 esbuild
npx esbuild entry.js --bundle --format=esm --minify --outfile=three.min.js
```

## The Mixamo characters

`mixamo/` holds the downloads (*FBX Binary*; the character *With Skin* in T-pose, the animations *Without Skin*,
30 fps, *In Place* where Mixamo offers it):

- the thief: `thief.fbx` (Mixamo's "The Boss") and 63 animations, listed in `mixamo/list.txt`;
- the guard: `guard/guard.fbx` (Mixamo's "Swat") and 24 animations, listed in `mixamo/guard/list.txt`.

The game does not load FBX: `tools/convert-mixamo.cjs` turns each character into two small files in `assets/models/`:

- `thief.glb` / `guard.glb`: the meshes merged into one skinned mesh on one clean skeleton, a material per part
  (thief: jacket, pants, shoes, hat, skin, cigar, eyes; guard: uniform, helmet, skin) so the game can recolour
  them, and the textures (thief 1024 px, 566 KB; guard 512 px and simplified with meshoptimizer from 19,450 to
  about 9,900 triangles, since there are up to eight of him: 596 KB).
- `thief-clips.bin` / `guard-clips.bin`: the clips, packed (scale and non-root position tracks dropped, the hips
  pinned in place, long clips trimmed, keys that interpolation can rebuild dropped, 16-bit frames and values):
  1007 KB and 376 KB.

To add or change animations, put the FBX files in `mixamo/` (thief) or `mixamo/guard/`, then, with three.js
0.187.0 served at `/three/` and meshoptimizer 1.3.0 at `/meshoptimizer/` on the same server, and Playwright installed:

```bash
cd games && python3 -m http.server 8777 &
ln -s <node_modules>/three three; ln -s <node_modules>/meshoptimizer meshoptimizer   # in games/
node hold-still/tools/convert-mixamo.cjs http://localhost:8777/hold-still/ guard   # or thief, or leave out for both
```

A clip is named after its file. Which clip the thief plays when is decided in `js/actor.js` (`MOVES`, `gait()`,
`think()`, `SHOWCASE`, `busted()`, `celebrate()`); statue poses are `{ clip, t }` frames in `STATUES`.
Disguises recolour the parts and swap the hat (`DRESS`). The guard's clips are picked in `js/guard-actor.js`
(`think()`, `enter()`, `FIDGETS`); his undressed colours are `STRIP` there. If a model cannot load, the game
falls back to the mannequins in `js/rig.js`.

## Credits

- 3D engine: [three.js](https://threejs.org), MIT licence (`js/vendor/LICENSE-three.txt`).
- Icons: [game-icons.net](https://game-icons.net) by Lorc, Delapouite and contributors,
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Credited in the game's settings.
- Fonts: [Fredoka](https://fonts.google.com/specimen/Fredoka) and
  [Lilita One](https://fonts.google.com/specimen/Lilita+One), SIL Open Font License 1.1 (`assets/fonts/`).
- Thief and guard characters and animations: [Mixamo](https://www.mixamo.com) (Adobe), used under the Mixamo terms
  (free for games; the raw files in `mixamo/` are not for redistribution on their own).
- Paintings, levels, sounds and music were made for this game.
