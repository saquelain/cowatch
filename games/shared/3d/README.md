# Shared 3D machines

Realistic models that any game in this folder can use. Everything is drawn in code: no model files, no textures to load.

| File | What it gives you |
| --- | --- |
| `engine.js` | `createEngine()`: a V8 with a real crank, pistons, valves, chains and belt |
| `lock.js` | `createLock()`: a six-pin padlock that only opens when the pins line up |
| `robot.js` | `createRobot()`: a walking humanoid whose planted feet do not slide |
| `rifle.js` | `createRifle()`: a coil rifle that fires, heats up, runs empty and reloads |
| `racer.js` | `createRacer()`: a 1960s Grand Prix car with the V8, gears, steering and suspension |
| `safe.js` | `createSafe()`: a bank safe with a true three-wheel combination lock |
| `excavator.js` | `createExcavator()`: a 20-tonne excavator that digs, turns and drives |
| `locomotive.js` | `createLocomotive()`: a steam locomotive with working rods and valve gear |
| `helicopter.js` | `createHelicopter()`: a light helicopter whose stick, lever and pedals really work the rotor blades |
| `motorbike.js` | `createMotorbike()`: a roadster whose engine, gears, chain, springs and levers all work |
| `jet.js` | `createJet()`: a fighter jet whose stick, wheels, canopy, air brake and engine nozzle all work |
| `pinball.js` | `createPinball()`: a pinball table you can really play. `pinball-play.js` has the ball, the rules and the lamps without any graphics; `pinball-art.js` has the drawings |
| `tank.js` | `createTank()`: a battle tank with fourteen sprung wheels, tracks that follow them, a steadied gun and an automatic loader |
| `watch.js` | `createWatch()`: a hand-wound tourbillon wristwatch with true tooth counts from the mainspring to the hands |
| `typewriter.js` | `createTypewriter()`: a manual typewriter that types: 43 arms on their own wires, stepping carriage, bell, two-colour ribbon and paper that fills up |
| `piano.js` | `createPiano()`: a grand piano that plays: 88 keys, each with its own hammer, damper and strings, and three pieces it can play by itself |
| `guns.js` | `createCarbine()`, `createSmg()`, `createSniper()`, `createShotgun()`, `createPistol()`: five guns that fire, throw out their cases and reload |
| `operator.js` | `loadOperator()`: characters for shooting games (an operator in two outfits, Ghost, Spectre and Wraith), each of whom walks, runs, crouches, jumps, aims, fires, reloads and falls with any of the five guns |
| `sounds.js` | a set of sounds for each machine, made in code |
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
| Robot | about 390,000 | about 190,000 |
| Rifle | about 113,000 | about 73,000 |
| Car, engine included | about 765,000 | about 440,000 |
| Safe | about 104,000 | about 53,000 |
| Excavator | about 266,000 | about 178,000 |
| Locomotive | about 464,000 | about 202,000 |
| Helicopter | about 282,000 | about 143,000 |
| Motorbike | about 445,000 | about 201,000 |
| Jet | about 510,000 | about 285,000 |
| Pinball table | about 188,000 | about 105,000 |
| Tank | about 333,000 | about 182,000 |
| Watch | about 218,000 | about 166,000 |
| Typewriter | about 154,000 | about 116,000 |
| Piano | about 200,000 | about 138,000 |
| AR-style rifle | about 137,000 | about 91,000 |
| Submachine gun | about 132,000 | about 80,000 |
| Sniper rifle | about 104,000 | about 58,000 |
| Pump shotgun | about 113,000 | about 68,000 |
| Pistol | about 63,000 | about 40,000 |

These are made to be the main object on screen. Show one or two, not a crowd: a street of cars or a squad of robots needs simpler models.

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

## Robot

- `speed`: metres per second, 0 to about 1.5. It walks on the spot, so move it yourself: `robot.object.translateZ(robot.pace * dt)`. Then its planted feet stay still on the ground
- `crouch` (0 to 1), `grip` (0 open hand, 1 fist), `wave()`, `watch(point)` turns head and body to a point, `watch()` looks ahead
- `bones.handR`, `bones.head` and so on: `robot.bones.handR.add(thing)` puts a thing in its hand. Bones count in decimetres
- `foot('left', 'heel')`: a point under a foot, for dust or footprints
- `paint(colour)`; events: `step` ('left' or 'right'), `wave`, `servo`
- sound: `robotSounds(Synth)`, then play `robot-step` and `robot-servo`

It walks on flat ground in a straight line. In tight turns the feet will slip a little, and it does not climb stairs.

## Rifle

- `trigger = true` keeps firing, `fire()` fires once, `reload()`
- `ammo`, `capacity`, `heat` (0 to 1), `overheated`, `reloading`; `rate`: shots a second; `limits = false`: never hot, never empty
- `muzzle`: `{ position, direction }` in the scene. The `fire` event passes the same, so start your shot there. The rifle itself draws only the flash
- `paint(colour)`; events: `fire`, `empty`, `overheat`, `cool`, `eject`, `insert`, `bolt`, `ready`
- sound: `rifleSounds(Synth)`, then play `'rifle-' + event`

## Car

- `start()`, `stop()`, `throttle` (0 to 1), `brake` (0 to 1), `steer` (-1 right to 1 left)
- `drives = true`: the car moves itself through the scene. `false`: its wheels turn on the spot and you move it
- `speed` (metres per second), `gear`, `rpm`, `engine` (everything from the engine section), `wheels`
- `createRacer({ paint, stripe, number })`, `paint(colour)`; event: `shift` (the new gear)
- sound: `engineSound`, with `car.rpm` and `car.engine.throttle`

The gears shift by themselves and it always grips. Crashing, skidding and hills are for the game to add.

## Safe

- `open()` dials the code, turns the handle and opens the door; `open([10, 20, 30])` tries another code and ends with a stuck handle; `close()`, `busy`, `isOpen`
- `createSafe({ code: [32, 71, 15] })`: three numbers from 0 to 99
- `inside`: put your own things in here, `safe.inside.add(thing)`. It counts in decimetres: floor at y = 1.13, shelf at 4.6
- `paint(colour)`; events: `tick`, `pick`, `drop`, `lift`, `jam`, `bolts`, `shot`, `door`, `open`, `shut`, `done`
- sound: `safeSounds(Synth)`, then play `'safe-' + event` for `tick`, `pick`, `drop`, `lift`, `jam`, `bolts`, `shot`, `door` and `shut`

A safe-cracking game needs no new model:

```js
safe.turn(3);             // three marks to the left; less than 0 turns right
safe.dial;                // the number under the mark
safe.set;                 // which wheels are in place, such as [true, false, false]
if (safe.unlocked) { safe.handle = 1; safe.door = 1; }
```

By hand: left past the first number three times and stop on it the fourth time, right past the second twice and stop on it the third time, left past the third once and stop on it the second time, then right until it stops.

## Excavator

- `levers.boom`, `.stick`, `.bucket`, `.swing`: hold each between -1 and 1, like the real joysticks. `limits` says how far each goes, `angles` where it is
- `dig({ at, to, distance })`: one full scoop, from one angle to another. `reach(distance, height)` moves the teeth to a spot. `busy` while it works
- `left`, `right`: track speeds in metres per second. `drives = true` moves it through the scene
- `load` (0 to 1): soil in the bucket. `teeth`: where the teeth are in the scene
- `paint(colour)`; events: `bite`, `full`, `dump`, `done`, `stop` (a ram reached its end)
- sound: `diggerSounds(Synth)` has `digger-bite`, `digger-dump` and `digger-stop`; `engineSound` at 800 to 1400 rpm works as its diesel

It does not feel the ground: it can push its bucket through a floor, so the game must stop it.

## Locomotive

- `regulator` (0 to 1, the steam), `reverser` (1 forward to -1 back), `brake` (0 to 1), `train` (1 alone, 4 a long train)
- `speed` in metres per second, read or set. `drives = true` moves it along +z. On a curve, set `speed` and place it yourself
- `angle`: turns the wheels by hand. `slow`: slow motion. `steam = false`: no clouds
- `whistle()`, `paint(colour)`, `createLocomotive({ paint, number })`
- events: `chuff` (four in every turn of the wheels, with the speed), `whistle`
- sound: `locoSounds(Synth)`, `loco.on('chuff', v => locoChuff(Synth, v))`, `loco.on('whistle', () => Synth.play('loco-whistle'))`

The wheels fit rails 1.435 metres apart with their tops at y = 0. Rails and carriages are for the game to add.

## Helicopter

- `start()`, `stop()`; `rotor` and `turbine` (0 to 1) show how far they have spun up. It takes about four seconds
- `collective` (0 to 1): the lever for up and down. `cyclic.x` and `cyclic.y` (-1 to 1): the stick, right and forward. `pedals` (-1 left to 1 right)
- `flies = true`: it moves itself through the scene. It then flies like an arcade game: half lift holds the height, letting go of the stick stops it. `top` and `climb` set its speeds, `floor` the height of the ground under it, `height` and `velocity` tell where it is going
- `tether = 1.2`: keeps it that many metres from where it took off, for menus and shop windows
- `flies = false`: only the parts move, and you move `heli.object` yourself
- `slow`: slows the turning parts only. At `0.12` you can see each blade twist as it goes round. `blades`: that twist in radians
- `doors` (0 to 1), `paint(colour)`, `createHelicopter({ paint, mark })`; `mark` is the lettering on the tail
- events: `start`, `ready` (full rotor speed), `lift`, `land` (with the speed it came down at), `stop`, `still`, `open`, `shut`
- sound: `const note = rotorSound(Synth.context, Synth.output)`, then `note.set(heli.rotor, heli.turbine, heli.collective)` every frame; `heliSounds(Synth)` has `heli-start`, `heli-open`, `heli-shut` and `heli-land`

It does not notice trees, walls or hard landings: the game must do that.

## Motorbike

- `start()`, `stop()`; `throttle` and `brake` (0 to 1); `lean` (-1 left to 1 right). It balances and changes gear by itself
- `drives = true`: it rides through the scene. It starts from where you put `bike.object` and follows its lean. With `false` the wheels turn on the spot, for menus and shop windows
- `speed` (metres per second), `gear` (1 to 6), `rpm`, `running`, `angle` (how far it leans, in radians), `stand` (1 parked, 0 riding)
- `slow`: slows the turning parts only. At `0.05` you can follow the pistons, valves and gears
- `nimble`: how quickly it follows `lean` (3.2; more is quicker). `mount`: where a rider's hands, feet and seat belong
- `paint(colour)`, `leather(colour)`, `createMotorbike({ paint, seat, mark })`; `mark` is the lettering on the tank
- events: `start`, `stop`, `shift` (with the new gear), `stand` (`true` when it is down)
- sound: `const note = bikeSound(Synth.context, Synth.output)`, then `note.set(bike.rpm, bike.throttle)` every frame; `bikeSounds(Synth)` has `bike-shift` and `bike-stand`

The spokes and brake holes turn into a blur at speed, so the wheels never seem to stand still. It rides on flat ground at the height of `bike.object`. It does not notice hills, walls or falls, and it has no rider: the game must add those.

## Jet

- `start()`, `stop()`; `throttle` (0 to 1): above 0.8 the afterburner lights. `rpm`, `burner` and `nozzle` (read, 0 to 1)
- `stick.x` (-1 left to 1 right), `stick.y` (1 forward, nose down); `pedals` (-1 to 1). Tailplanes, ailerons, rudders and the nose wheel follow
- `gear` (1 wheels down, 0 up), `canopy` (0 shut, 1 open), `airbrake` (0 flat, 1 up). They move at their own speed; `gearNow` and `canopyNow` tell how far they are. The flaps come down with the wheels
- `banks = true`: with the wheels up it leans and pitches with the stick, on the spot. For a game that flies it, set `false` and turn `jet.object` yourself
- `paint(colour, second)`: without a second colour it takes a darker shade. `createJet({ paint, second, number })`; `number` is on the nose and fins
- events: `start`, `stop`, `gear` and `locked` (`'up'` or `'down'`), `open`, `shut`, `airbrake`, `burner`
- sound: `const note = jetSound(Synth.context, Synth.output)`, then `note.set(jet.rpm, jet.throttle, jet.burner)` every frame; `jetSounds(Synth)` has a `jet-` sound for `gear`, `locked`, `open`, `shut`, `airbrake` and `burner`

It does not fly by itself: speed, lift and stalls are for the game to add. Its panel lines are one large drawing, made once (about 60 MB of graphics memory, 15 MB with `detail: 'low'`).

## Pinball table

- `start()`: a new game of three balls; `stop()`; `auto = true`: it plays by itself, for shop windows. `playing`, `score`, `best`, `ball` (1 to 3)
- `flip('left' or 'right', down)`: `true` when the button goes down, `false` when it comes up
- `pull` (0 to 1), then `release()`: the plunger. `waiting` is true while the ball stands in front of it. `nudge(x)`: a push from -1 to 1
- `paint(colour)`: repaints the cabinet picture in another base colour
- events: `start`, `serve`, `launch`, `flip`, `drop back`, `bumper`, `sling`, `target`, `target down`, `reset`, `bank`, `spin`, `rollover`, `saucer`, `kick`, `ramp in`, `ramp`, `land`, `knock`, `drain`, `saved`, `jackpot`, `over` (with the score), `score` (with the score)
- sound: `pinballSounds(Synth)` has `pin-` sounds; `const roll = ballSound(Synth.context, Synth.output)`, then `roll.set(table.speed, table.play.ball.on === 'rail')` every frame

Rules: the ramp, the harbour, the three green targets and the three top lanes light one point of the compass, all four falling targets light two. Eight points make the jackpot. The top lanes also raise the multiplier, up to 5. A ball lost in the first nine seconds comes back.

The ball moves in steps of a thousandth of a second, in the plane of the board, with real sizes and a real 6.5 degree slope. `createPlay()` from `pinball-play.js` runs without a page, so rules can be tested by letting `auto` play a few hundred games.

## Tank

```js
import { createTank } from '../../shared/3d/tank.js';
import { tankSound, tankSounds } from '../../shared/3d/sounds.js';

const tank = createTank({ paint: '#4d5638', second: '#23271f', third: '#8a7550', number: '214' });
tank.drives = true; tank.ground = (x, z) => heightOfYourGround(x, z);
tank.start(); tank.throttle = 0.6; tank.steer = -0.4; tank.fire();
```

- driving: `throttle` -1 to 1 (full speed is 18.5 m/s, about 67 km/h), `steer` -1 left to 1 right; standing still it turns on the spot. With `drives = true` it moves through the scene, otherwise only its tracks run. Read `speed`, `gear`, `rpm`, `travel`
- `ground(x, z)`: height of the ground in metres. Each wheel finds its own height, the track bends with them and the body rocks on its springs. Bumps up to about 30 cm are fine
- hills: the wheels only take up bumps. On a slope or higher ground set the height and tilt of `tank.object` yourself; `ground` is compared with `tank.object.position.y`
- gun: `aim.x` and `aim.y` (-1 to 1) turn it by hand, `point(yaw, pitch)` lets it find an angle by itself. `steady = false` turns off the steadying. `muzzle()` gives the end of the barrel in the scene
- `fire()` returns `true` if a round was in. The next one is ready after about three seconds; `loaded` tells you. There is no shell in flight: that is the game's job
- events: `start`, `stop`, `shift` (gear), `fire`, `breech` (`'open'` or `'shut'`), `stub`, `ram`, `chain`, `loaded`
- `hatches` 0 to 1, `lights`, `jolt(pitch, roll)` for a hit, `paint(first, second, third)`
- sound: `const note = tankSound(Synth.context, Synth.output)`, then `note.set(tank.rpm, load, tank.speed, turret)` every frame, with `load` and `turret` from 0 to 1; `tankSounds(Synth)` has the short ones, all starting with `tank-`

## Watch

```js
import { createWatch } from '../../shared/3d/watch.js';
import { watchSound, watchSounds } from '../../shared/3d/sounds.js';

const watch = createWatch({ metal: 'rose', dial: '#0d1a33', name: 'MAINSPRING' });
scene.add(watch.object);
watch.now();            // the time of this device
watch.winding = true;   // while the player holds a button
```

- built in millimetres, given in metres: 47 mm wide and 49 mm high. Scale the group round it to show it large (the showroom uses 86)
- `winding = true`: turns the crown and tightens the spring until it is full. `hours` is what is left, 0 to 48; at 0 the watch stops
- `setting`: -1 to 1 pulls the crown out, stops the balance and turns the hands; 0 pushes it in and the watch goes on
- `time`: seconds since midnight or noon. `now()` takes the time of the device, `shift(seconds)` moves only the hands
- `rate`: 1 is real time, about 0.05 shows the escapement, 60 shows the wheels turning. Above 3 the balance is drawn as a blur
- `paint(metal)`: `steel`, `rose`, `gold` or `black`
- events: `beat` (six a second), `click`, `full`, `pull`, `push`, `stop`
- everything follows from the beats counted since `time` was set, so the wheels never drift apart. The cage turns once a minute and its blue arrow shows the seconds
- sound: `const tick = watchSound(Synth.context, Synth.output)`, then `tick.set(watch.rate, watch.running ? 1 : 0)` every frame; `watchSounds(Synth)` has the short ones, all starting with `watch-`. Below half speed play `watch-tick` for every `beat`

## Typewriter

```js
import { createTypewriter } from '../../shared/3d/typewriter.js';
import { typeSlide, typeSounds } from '../../shared/3d/sounds.js';

const tw = createTypewriter({ paint: '#17181b', name: 'LARKSPUR' });
tw.type('a'); tw.type('A'); tw.enter(); tw.back(); tw.sheet();
tw.write('Dear visitor,\nthis types itself.');   // stop() ends it
```

- `type(sign)`: every sign on a US keyboard except ``[ ] { } \ | ` ~``; it returns `false` for those. `'\n'` returns the carriage, `'\b'` steps back without rubbing anything out. Signs wait their turn, so any typing speed works
- 36 signs a line and 23 lines a sheet. The bell rings six signs before the end; at the end the machine locks (`full`) until `enter()`. A full sheet is changed by itself
- `lines`: the text on the sheet; `line`, `col`, `busy`, `writing`
- `shift(true)` lifts the carriage and `lock()` turns Shift Lock on or off. Signs that need the carriage up lift it by themselves
- `ink`: `black` or `red`. `rate`: 1 is real speed, 0.07 shows an arm on its way
- `spots()`: the middle of every key top, for taps. Turn the points into the scene with `tw.object.localToWorld`
- the ink font is `font`; load `Special Elite` in the page's css (the showroom has the file), otherwise Courier is used
- events: `strike` (with the sign), `key`, `space`, `step`, `bell`, `end`, `stuck`, `return`, `feed`, `slide` (with its seconds), `home`, `up`, `down`, `sheet`, `fresh`, `done`
- sound: `typeSounds(Synth)` has the short ones, all starting with `type-`; `typeSlide(Synth, seconds)` is the carriage running back

## Piano

```js
import { createPiano } from '../../shared/3d/piano.js';
import { pianoSound } from '../../shared/3d/sounds.js';

const piano = createPiano({ finish: 'black', name: 'NIGHTINGALE' });
const sound = pianoSound(audioContext, output);
piano.on('hit', (n, v) => sound.on(n, v)); piano.on('off', n => sound.off(n)); piano.on('pedal', v => sound.pedal(v));
piano.down(39, 0.7); piano.up(39);   // 39 is middle C, 0 the lowest key, 87 the highest
piano.play('bach');                  // or 'elise', 'satie', or your own notes; stop() ends it
```

- `sustain(true)`: the right pedal. `isDown(n)`, `sustained`, `playing`, `progress` (0 to 1)
- your own piece: `{ step, notes: [[start, key, length, strength]], ped: [[time, 1 or 0]], end }`, times in steps of `step` seconds
- `keyAt(start, direction)`: the key a line of sight meets, in the piano's own space, or -1. For clicks and taps
- `hints(true, 39)`: letters of a computer keyboard on 18 keys, from key 39 up
- `rate`: 1 is real speed, 0.1 shows the hammers fly. `paint`: `black`, `white`, `red`, `walnut` or any colour
- events: `down`, `hit` (key, strength: play the sound here), `off` (the damper is back on the strings), `pedal`, `play`, `stop`
- sound: call `sound.warm()` a few times a second at first; each call prepares one note, so none has to be made in the middle of a piece

## Guns

```js
import { createCarbine, createSmg, createSniper, createShotgun, createPistol } from '../../shared/3d/guns.js';
import { gunSounds } from '../../shared/3d/sounds.js';

const gun = createCarbine({ paint: '#33363a' });   // points along +z, the barrel is at y = 0
hand.add(gun.object); gunSounds(Synth);
gun.on('fire', () => Synth.play('gun-carbine')); gun.on('dry', () => Synth.play('gun-dry'));
gun.trigger = true;    // the carbine and the submachine gun keep firing while this is true
gun.fire();            // one shot; false if it could not fire
gun.reload();
```

- `ammo`, `capacity` (of the magazine, one more fits in the barrel), `empty`, `reloading`, `busy`
- `rate`: 1 is real speed, 0.04 shows the case being pulled out. `flash`: size of the muzzle flash, 0 for none
- `floor`: height of the ground below the barrel in metres, for the cases to land on
- events: `fire`, `eject`, `dry`, `lock` (empty, bolt stays back), `clink` (a case hits the ground), `out`, `in`, `pull`, `release`, `close`, `ready`; the sniper rifle also has `up`, `back`, `forward`, `down` for its bolt; the shotgun has `back` and `forward` for the pump and `shell` for each one that goes in
- `single`: true for the shotgun, which is loaded one shell at a time. `fire()` breaks off the loading
- `check.moving`: the pieces that move, by name, for example to attach a hand to the pump
- the bullet you see is only for show: work out hits in the game, on `fire`
- names, markings and shapes are made up, so they are free to use in a game

## Operator

A person with 52 bones, 33 moves and loose gear, in two outfits. Unlike the machines it is not drawn by code: the body, clothes and moves come from files, so making one is a promise. The files are in `showroom/assets/operator` (one `.glb` and six pictures per outfit, about 8 MB each); copy that folder into the game.

Ghost, Spectre and Wraith use the same skeleton, moves and controls (about 6 MB each, Spectre has a seventh picture for the parts that shine). Ghost has 8 extra bones for the coat and Wraith 6 for the scarf; their moves carry the motion of that cloth, so it needs no work from the game. Leave out the files of characters you do not use.

```js
import { loadOperator } from '../../shared/3d/operator.js';
import { createCarbine } from '../../shared/3d/guns.js';
const op = await loadOperator({ base: 'assets/operator/', team: 1 });   // 1 blue-grey, 2 tan, 'ghost', 'spectre' or 'wraith'
scene.add(op.object); op.hold(createCarbine({ detail: 'low' }));

op.move(x, z);         // speed over the ground in m/s, seen by the operator: +z forward, +x to the left. Up to 6.2
op.crouch = true; op.aim = true; op.pitch = 0.3;   // pitch: aims up or down, in radians
op.jump(); op.reload(); op.trigger = true;         // hold the trigger for guns that keep firing
op.fall(); op.rise(); op.cheer();
op.update(dt); op.gun.update(dt);                  // every frame, both
```

- Turn the operator with `op.object.rotation.y` and move it by the same speed you give to `move()`: the feet then stay where they step
- The legs mix walking forward, back, left and right, running and sprinting in step. The upper body aims, fires and reloads on its own, so it can do that while running
- The left hand finds the front of every gun; the right hand works the bolt of the sniper rifle; the pump, the magazine and the shotgun shells are followed too. Numbers for a new gun go into `HOLD`
- events: `step` (with the speed), `off` and `land` for the jump, `fire`, `drop` (falls), `clatter` (the gun lands). Sounds: `soldierSounds(Synth)` from `sounds.js` defines `step-walk`, `step-run`, `step-off`, `step-land`, `step-drop`, `step-clatter`
- `op.bone('Head')` gives `{ p, w }`, the place and turn of a bone in the operator's own space, for hit checks or a camera
- `look(1)` shows the bones, `explode(1)` takes the gear off. To leave something out for good: `op.parts.find(p => p.id === 'Backpack').object.visible = false`. Leave the glasses and the scarf on: the face under them is not finished
- About 35,000 triangles and 16 draws, without the gun. The guns of `guns.js` are heavier than that; for a full match use the lighter gun files. Files for other engines (one `.glb` with everything inside, and a lighter one) are in the operator game pack

The human base is from the MakeHuman community (MPFB2 assets, CC0). The moves are Mixamo clips, changed so that the hands hold the guns. Clothes, gear and markings are made up.

## Adding a machine

Make `shared/3d/<name>.js` with the same list of functions, then add one entry to `ITEMS` in `showroom/js/main.js`. The showroom's tab, parts list and views come from that entry.
