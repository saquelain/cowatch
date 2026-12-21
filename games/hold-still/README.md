# Hold Still!

A funny 3D museum heist for the web (HTML5 + three.js). Hold to sneak up the gallery towards the masterpiece.
When a guard turns around, stop on a pedestal and strike the pose shown on its sign, then hold still.
Get caught moving, standing on the bare floor or striking the wrong pose and you're **BUSTED!**

Made to be published on **CrazyGames** (SDK v3 built in). It also runs anywhere else as a plain web page.

## How it plays

- **Hold** (mouse, touch, Space, W or ↑) to sneak forward. **Let go** near a pedestal and you hop onto it.
- **Pose buttons** (or keys 1–5) strike a statue pose: The Thinker, Victory, Flex, Teapot, Dab, Hero,
  Ballerina, Tree Pose, Egyptian. The sign on each pedestal shows which one.
- Watch the guards. A **"!"** bubble and a head twitch mean one is about to turn. When the red view cone is
  on the floor, don't move, don't stand on the floor, and match the sign. A wrong pose fills the
  suspicion meter fast.
- **Security cameras** (from level 8) only see movement. Let go and freeze anywhere while the red beam passes.
- Grab the coins on the way, reach the painting, and the thief walks off with it while the guards stare at the empty wall.

## Features

- **30 levels** in three wings (Grand Gallery, Desert Wing, Modern Wing). Each level adds one new idea:
  more poses, fake-outs, side guards, double takes, cameras.
- **Guard director:** guards take turns, one look at a time, and after every look everyone stays turned away
  for a moment. "He just looked away" always means "go now". Waiting too long is the risky part.
- **3 stars per level:** steal it, collect every coin, beat the par time.
- **8 disguises** to buy with coins (Gentleman, Pirate, Chef, Road Worker, Party Animal, Viking, Royalty, Banana).
- **Rewarded ads:** *Second chance* when busted (once per attempt) and *Collect ×2* on the results.
  **Midgame ad** between levels (rate-limited by the shared platform code).
- Level 1 is an interactive tutorial (slow motion while you learn to pose).
- **Art:** chunky toon-shaded characters with ink outlines, all built in code. Paintings, plaques
  and floor tiles are drawn on canvas. The pose icons are rendered from the 3D characters at startup.
- Synthesised sound effects and a walking-bass music loop (no audio files), sound and music toggles.
- Saves with the CrazyGames data module (falls back to `localStorage`).
- Landscape and portrait, mouse, touch and keyboard.

## Run it locally

Serve the parent `games/` folder (the game loads the shared kit from `../shared/`):

```bash
cd games
python3 -m http.server 8000
# open http://localhost:8000/hold-still/
```

In the browser console, `HoldStill.startLevel(12)` jumps to a level.

## Build for CrazyGames

```bash
cd games && python3 tools/build.py hold-still   # -> games/dist/hold-still.zip (about 340 KB)
```

Unzip it and drag the files into the CrazyGames upload zone (it does not accept archives).

## Code layout

```
index.html            page structure (canvas, HUD, menu)
css/game.css          all styling
js/main.js            boot, renderer, input, menus, level flow, ads, saving
js/game.js            gameplay: thief, guards (+ director), cameras, rules, endings, camera moves
js/levels.js          the 30 level layouts and the difficulty curve
js/world.js           builds a museum hall from a level (walls, paintings, statues, pedestals, coins, lights)
js/rig.js             the mannequin characters, outfits and all poses
js/art.js             canvas art: the masterpieces, filler paintings, pose plaques, floor tiles
js/ui.js              HUD, hints, speech bubbles and all pop-ups
js/audio.js           sound effects and the music sequencer
js/icons.js           SVG icons (game-icons.net)
js/vendor/three.min.js three.js r187 + GLTFLoader, SkeletonUtils, BufferGeometryUtils (one ES module)
```

To change the difficulty, edit `makeLevel()` in `js/levels.js`: pedestal gaps, the `beat` between guard looks,
`warn` (how long the "!" lasts), `look` durations, and the fake-out and double-take chances.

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
(`root`, `setPose(name)`, `setMode('idle' | 'walk' | 'sneak')`, `update(dt)`, `surprised(on)`, `headWorld(v)`),
so a Mixamo model can replace `Mannequin` in `js/rig.js` without touching the gameplay code.

What to download from Mixamo:

1. **Characters:** thief and guard, *FBX Binary*, *With Skin*, T-pose.
2. **Animations** for each pose, *FBX Binary*, *Without Skin*, 30 fps (*In Place* for walks):
   sneaking walk, idle, the statue poses (thinking, victory, flexing, a teapot-style pose, dab,
   hero pose, ballerina, tree/yoga, an "Egyptian" walk pose), hands up (busted), carrying overhead
   (steal), looking at phone and hands on hips (guard idles), pointing (guard alert), and a surprised look.
3. They get converted to compressed GLB files in `assets/models/`, loaded with `GLTFLoader`, and played
   with `AnimationMixer`. A held pose uses the last frame of its animation.

## Credits

- 3D engine: [three.js](https://threejs.org), MIT licence (`js/vendor/LICENSE-three.txt`).
- Icons: [game-icons.net](https://game-icons.net) by Lorc, Delapouite and contributors,
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Credited in the game's settings.
- Fonts: [Fredoka](https://fonts.google.com/specimen/Fredoka) and
  [Lilita One](https://fonts.google.com/specimen/Lilita+One), SIL Open Font License 1.1 (`assets/fonts/`).
- Characters, paintings, levels, sounds and music were made for this game.
