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
  Mouse wheel zooms. The radar in the
  corner shows the rooms, guards, their view cones, cameras and an arrow to your goal.
- **Guards** see what their flashlight lights up (the cone on the floor; walls, statues and plants block it).
  When they see you, their **"?"** fills up: first they stop and stare, then they walk over to check, then **"!"**
  and they chase you. Get caught and you're **BUSTED!** Distance matters, and so does what you do: running fills
  it fastest, standing still slowest. Break line of sight and a chasing guard loses you after a few seconds.
- **Stones:** hold the left mouse button, Space or T (touch: the stone button), aim with the camera, let go. Guards within earshot walk
  over to check the noise. Pick up more from stone piles.
- **Statue poses:** step onto a pedestal and press 1–4 (or tap the glowing pose) for the pose on its sign. While you
  hold still, guards and cameras see just another statue, unless they watched you climb up.
- **Security cameras** sweep a red beam. If it catches you, the two nearest guards come to check.
- **Steal** the painting (hold E or STEAL). The alarm goes off, the lights turn red, guards walk faster and
  some head for the empty easel. Get the painting out through the green EXIT.

## Features

- **6 levels** in three wings (Grand Gallery, Desert Wing, Modern Wing), several rooms each, from two guards
  to four guards and three cameras.
- **Tension score:** a heartbeat over a dark drone. It follows how much danger you are in: the heartbeat speeds up
  (about 56 to 150 bpm) and gets louder, the drone opens up, a pulsing two-note figure comes in, then trembling strings,
  and drums in a chase. It rises slowly and calms down even slower. A siren hums in the background after the steal.
  The edges of the screen throb with it and turn red while someone is watching you.
- **3 stars per level:** steal it, take every gem, and never get chased (ghost).
- **8 disguises** to buy with coins (Gentleman, Pirate, Chef, Road Worker, Party Animal, Viking, Royalty, Banana).
- **Rewarded ads:** *Second chance* when busted (once per attempt, you go back to your last safe spot) and
  *Collect ×2* on the results. **Midgame ad** between levels (rate-limited by the shared platform code).
- Levels 1 and 2 have hints for every new idea.
- **Art:** chunky toon-shaded characters with ink outlines, all built in code. Paintings, plaques
  and floor tiles are drawn on canvas. The pose icons are rendered from the 3D characters at startup.
- Synthesised sound effects and music (no audio files), sound and music toggles.
- Saves with the CrazyGames data module (falls back to `localStorage`).
- Landscape and portrait, mouse, touch and keyboard.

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
cd games && python3 tools/build.py hold-still   # -> games/dist/hold-still.zip (about 340 KB)
```

Unzip it and drag the files into the CrazyGames upload zone (it does not accept archives).

## Code layout

```
index.html            page structure (canvas, HUD, menu)
css/game.css          all styling
js/main.js            boot, renderer, keyboard / mouse / touch input, menus, level flow, ads, saving
js/game.js            gameplay: the map grid (collision, sight, A* paths), thief, guards, cameras, stones,
                      detection, the steal, endings and the follow camera
js/levels.js          the 6 level maps (text grids), guard routes and cameras
js/world.js           builds the museum from a map (walls, paintings, props, pedestals, stones, gems, lights, exit)
js/rig.js             the mannequin characters, outfits and all poses
js/art.js             canvas art: the masterpieces, filler paintings, pose plaques, floor tiles
js/ui.js              HUD, radar, touch buttons, hints, guard bubbles and all pop-ups
js/audio.js           sound effects and the tension score
js/three-shim.js      re-exports three.js (swap this one file to load three.js from elsewhere)
js/icons.js           SVG icons (game-icons.net)
js/vendor/three.min.js three.js r187 + GLTFLoader, SkeletonUtils, BufferGeometryUtils (one ES module)
```

Levels are drawn as text in `js/levels.js` (the legend is at the top of the file): add a row of `#` to add a wall,
`P` for a pedestal, `o` for stones, and so on. Guards follow `path` (tile coordinates) and pause `wait` seconds at
each corner. How quickly guards notice you is set at the top of `js/game.js` (`SIGHT`, `HALF`) and in `detect()`.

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

## Adding Mixamo characters (planned)

The characters are built-in mannequins for now. Every character goes through the same small interface
(`root`, `setPose(name)`, `setMode('idle' | 'walk' | 'run')`, `update(dt)`, `surprised(on)`, `headWorld(v)`),
so a Mixamo model can replace `Mannequin` in `js/rig.js` without touching the gameplay code.

What to download from Mixamo:

1. **Characters:** thief and guard, *FBX Binary*, *With Skin*, T-pose.
2. **Animations** for each pose, *FBX Binary*, *Without Skin*, 30 fps (*In Place* for walks):
   sneaking walk, run, idle, the statue poses (thinking, victory, flexing, a teapot-style pose, dab,
   hero pose, ballerina, tree/yoga, an "Egyptian" walk pose), hands up (busted), carrying overhead
   (steal), looking at phone and hands on hips (guard idles), pointing (guard alert), holding a flashlight, throwing, and a surprised look.
3. They get converted to compressed GLB files in `assets/models/`, loaded with `GLTFLoader`, and played
   with `AnimationMixer`. A held pose uses the last frame of its animation.

## Credits

- 3D engine: [three.js](https://threejs.org), MIT licence (`js/vendor/LICENSE-three.txt`).
- Icons: [game-icons.net](https://game-icons.net) by Lorc, Delapouite and contributors,
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Credited in the game's settings.
- Fonts: [Fredoka](https://fonts.google.com/specimen/Fredoka) and
  [Lilita One](https://fonts.google.com/specimen/Lilita+One), SIL Open Font License 1.1 (`assets/fonts/`).
- Characters, paintings, levels, sounds and music were made for this game.
