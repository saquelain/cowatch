# Pillow Brawl

A one-button 3D pillow fight for the browser (desktop and phone, landscape and portrait).

- **Tap** (Space, click or touch) to hop. Tap again just as you land to bounce higher.
- **Hold** to wind up, **let go** to smack. Let go when the ring flashes gold for a perfect smack.
- Win a round by putting the other one to sleep or by knocking them off the bed.
- Fill the blue bar, then charge all the way for a super move.
- Hop over a swing to dodge it. Snacks float down on parachutes: energy, faster wind-ups, one huge hit, a startled opponent, or a fuller blue bar.
- **Stars:** each opponent has three (win, do not lose a round, a trick). Stars unlock coins and two prize pillows.
- **2 players:** W and ↑ on one keyboard, or the two halves of one touch screen.

30 opponents in six rooms (each bed has a trick), five upgrades, 13 pillows, 4 super moves, 12 outfits,
a daily gift, a daily challenge, three daily goals, and an endless mode after the last boss.

## Files

| File | What it does |
| --- | --- |
| `js/sim.js` | The fight rules and the computer players. No graphics, so it can run in Node. |
| `js/data.js` | Everything to tune: opponents, prices, upgrades, pillows, rewards. |
| `js/stage.js` | Shows a fight: camera, effects, slow motion, knockouts. |
| `js/arena.js` | The six rooms and the springy mattress. |
| `js/body.js`, `js/people.js`, `js/build.js`, `js/pillow.js` | Characters, ragdoll physics and pillows, all modelled in code. |
| `js/model.js` | Puts a Mixamo character (GLB) on the same skeleton, with cartoon faces from its picture sheet: Auntie Curlers and Big Vegas, as opponents and outfits. |
| `js/look.js` | The look of the picture: studio light and the film-like colour grade. |
| `js/crowd.js`, `js/snacks.js` | The audience in each room; the parachute snacks. |
| `js/fx.js`, `js/audio.js` | Feathers and effects; sounds and music (synthesised). |
| `js/main.js`, `css/game.css` | Menus, career, shop, daily things, input. |
| `assets/moves.bin` | 36 dances and gestures baked from Mixamo animations (`tools/bake-moves.mjs`). |
| `assets/models/*.glb` | The two Mixamo characters (`tools/convert-mixamo.cjs`, from `mixamo/*.fbx`). The Pirate is kept in `mixamo/` but not used: too realistic next to the toys. |
| `assets/faces.webp`, `assets/beds.webp` | Portraits and room pictures (`tools/render-faces.js`). Render them again after changing the look. |
| `js/icons.js` | Line icons (`tools/make-icons.mjs`). |

## Work on it

```
cd games && python3 -m http.server 8000     # then open http://localhost:8000/pillow-brawl/
node pillow-brawl/tools/balance.mjs 30      # bots play the career; prints difficulty and length
python3 tools/build.py pillow-brawl         # makes games/dist/pillow-brawl and the zip
```

CrazyGames wants the files, not the zip: drop the contents of `dist/pillow-brawl` into the upload box.

## Credits

Icons: Lucide (ISC). Font: Outfit (OFL). Animations, Sporty Granny and Big Vegas: Mixamo. 3D engine: three.js (MIT).
