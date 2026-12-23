# Shared 3D machines

Realistic models that any game in this folder can use. Everything is drawn in code: no model files, no textures to load.

| File | What it gives you |
| --- | --- |
| `engine.js` | `createEngine()`: a V8 with a real crank, pistons, valves, chains and belt |
| `lock.js` | `createLock()`: a six-pin padlock that only opens when the pins line up |
| `sounds.js` | `engineSound()` and `lockSounds()`, made in code |
| `studio.js` | metals, paints, rubber, light tent, picture grade, see-through effect, lettering |
| `shapes.js` | plates, turned parts, pipes, springs, bolts, gears, belts, joining meshes |
| `three.js` | the one copy of three.js; import `THREE` from here |

## Put one in a game

```js
import { THREE } from '../../shared/3d/three.js';
import { setup, studioLight } from '../../shared/3d/studio.js';
import { createEngine } from '../../shared/3d/engine.js';

const renderer = setup(new THREE.WebGLRenderer({ canvas, antialias: true }));
scene.environment = studioLight(renderer);      // the metals need this light to look right

const engine = createEngine({ paint: '#173f7d', detail: 'low' });
scene.add(engine.object);                        // real size in metres, standing on y = 0
engine.start();

function frame(dt) { engine.update(dt); renderer.render(scene, camera); }
```

`tools/build.py` finds the shared files a game imports and copies them into its build.

## What every model has

| | |
| --- | --- |
| `object` | the three.js object to add, move, turn and scale |
| `update(dt)` | call once a frame, `dt` in seconds |
| `look(k)` | 0 solid, 1 see-through |
| `explode(k)` | 0 together, 1 taken apart |
| `parts` | list of `{ id, name, info, object, shift, pin }`; `pin` is a good spot for a label |
| `on(event, f)` | listen to what it does |
| `cost()` | triangles and draw calls |
| `dispose()` | frees its memory |

`detail: 'low'` halves the roundness and leaves out the engine's bolts. Use it on phones and for anything far from the camera.

| | Triangles, high | Triangles, low |
| --- | --- | --- |
| Engine | about 450,000 | about 250,000 |
| Lock | about 61,000 | about 31,000 |

The engine is made to be the main object on screen. Show one or two, not a car park.

## Engine

- `start()`, `stop()`, `throttle` (0 to 1), `rpm` (read), `idle`, `redline`
- `slow`: 1 is real speed, `1 / 45` lets you follow the valves
- `angle`: crank angle in degrees, 0 to 720. Set it to turn the engine by hand
- `paint(colour)`: cam covers
- events: `start`, `stop`, `fire` (cylinder 1 to 8, in the order 1-8-4-3-6-5-7-2)
- sound: `const note = engineSound(Synth.context, Synth.output)`, then `note.set(engine.rpm, engine.throttle)` every frame

## Lock

- `open()`, `close()`, `isOpen`, `busy`
- `step`: the whole movement as one number: 0 key out, 1 key in, 2 turned, 3 shackle up, 4 swung open
- `createLock({ cuts, keyCuts })`: six depths from 0 to 9. A key with other cuts jams and comes back out
- `colour(c)`: body colour
- events: `pin`, `in`, `turn`, `pop`, `open`, `jam`, and on the way back `swing`, `shut`, `back`, `out`

A lock-picking game needs no new model:

```js
const lock = createLock({ cuts: [2, 7, 4, 1, 6, 3] });
lock.key.visible = false;
lock.look(1);
lock.pick(0, 0.4);        // lift pin 0; returns 'low', 'set' or 'high'
if (lock.picked) lock.open();
```

## Adding a machine

Make `shared/3d/<name>.js` with the same list of functions, then add one entry to `ITEMS` in `showroom/js/main.js`. The showroom's tab, parts list and views come from that entry.
