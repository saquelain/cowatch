# Mainspring

An idle game about building a mechanical watch. Wind the crown, fit parts, and watch a real 3D movement come to
life: the gears mesh, the balance swings, the moon shows tonight's moon. HTML5, no build step.

## The game

- **12 parts** from Steel Pinion to Minute Repeater. Each one appears in the movement and turns. Nine of them also do
  something special the first time you fit one. Output doubles at 10, 25, 50, 100… owned.
- **109 upgrades**, with "Buy everything I can afford" and a "Coming up" list.
- **The spring**: winding fills it, and a full spring runs everything faster. It unwinds slowly.
- **7 calibres**: as you earn, metals and tabletop change, and all parts run 10% faster each time.
- **Stray jewels** drift past. Catch one for ticks, everything ×3 or winding ×5.
- **Orders**: three small goals at a time that pay right away.
- **Finish the watch** (prestige): the movement turns over and becomes one of **28 watches** for the cabinet, and
  you earn Hallmarks (+3% speed each, forever) to spend on **9 workshop perks**.
- **52 awards**, offline earnings (2 hours at 50%, better with parts and perks), save codes.
- **Ads**: rewarded for Overtime ×2, doubling offline earnings and extra Hallmarks. One midgame ad after a finished
  watch, at most every 3 minutes.

Mouse, touch and keyboard (Space). Drag to look around, scroll or pinch to zoom. Landscape and portrait.

## Run, build, tune

```bash
cd games && python3 -m http.server 8000        # http://localhost:8000/mainspring/
python3 tools/build.py mainspring              # dist/mainspring and dist/mainspring.zip
node mainspring/tools/balance.mjs 3            # a bot plays 3 hours and prints when things happen
```

CrazyGames wants loose files: upload the contents of `dist/mainspring/`, not the zip.

| File | What |
|---|---|
| `js/data.js` | every number and name: parts, upgrades, calibres, perks, watches, awards |
| `js/sim.js` | the rules, without drawing, so the bot can run them |
| `js/main.js`, `js/sound.js` | input, panel, messages; all sounds and the music box |
| `js/stage.js` | camera, light, jewels, pictures, the finishing scene |
| `js/parts.js`, `js/bench.js`, `js/watch.js` | the 3D models: parts, plates and desk, finished watches |
| `js/metal.js`, `js/shapes.js` | metals and finishes; gears, screws, jewels, bridges |
| `js/layout.js` | where the gears sit (made by `tools/make-layout.mjs` so that they mesh) |
| `tools/stage-test.html` | draws the movement or all pictures for checking |

Every model, texture and sound is made in code. Icons: Lucide (ISC). Font: Jost (OFL). 3D: three.js 0.187 (MIT).
