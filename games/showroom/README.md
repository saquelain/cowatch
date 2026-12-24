# Machine showroom

A page to look at the machines in `shared/3d/` before using them in a game. Not a game itself.

- Drag to turn, scroll or pinch to zoom, tap a part to read what it does
- Engine: start, throttle, slow motion, see inside, apart, cover colour
- Lock: unlock, move the key by hand, right or wrong key, see inside, apart, body colour
- Robot: wave, walk, crouch, see inside, apart, shell colour. It looks at the visitor
- Coil rifle: hold to fire, reload, slow motion, see inside, apart, cover colour
- Car: start, throttle, steering, see inside, apart, body colour
- Safe: open, turn the dial by hand, right or wrong code, see inside, apart, body colour
- Excavator: dig, turn, move the arm, run the tracks, see inside, apart, body colour
- Locomotive: steam, reverse, whistle, slow motion, see inside, apart, body colour
- Helicopter: start, lift, stick, pedals, doors, slow motion, close view of the rotor, see inside, apart, body colour
- Motorbike: start, throttle, brake, lean, slow motion, close view of the engine, see inside, apart, body colour
- Jet: start, throttle with afterburner, stick, wheels, canopy, air brake, close view of the nozzle, see inside, apart, paint
- Pinball table: play it with the arrow keys and the space bar, the buttons, or taps on the table; table view, see inside, apart, paint. It plays by itself when nobody does
- Tank: start, speed, aim, fire, bumps, hatches; track view, see inside, apart, paint
- Watch: wind, set the hands, turn over, slow motion, fast; close view of the balance, see inside, apart, case metal. It shows the time of the visitor's device until they set it
- Typewriter: type on the keyboard or tap its keys, write a letter by itself, return, new sheet, red ink, slow motion; view from the chair, see inside, apart, paint. The ink uses the font Special Elite (Apache 2.0, licence in `assets/fonts`)
- Piano: play it on the keyboard (letters on the keys, Z and X for the octave, space for the pedal), click or slide along the keys, or let it play Bach, Beethoven or Satie; slow motion, view of the keys, see inside, apart, finish
- Guns: an AR-style rifle, a submachine gun, a sniper rifle, a pump shotgun and a pistol on one tab. Fire (hold it for the first two; the space bar works too), reload (R), slow motion, close view, see inside, apart, colour. Names and shapes are made up
- Operator: a character for shooting games in two outfits (Blue, Tan). Stand, walk, run in any direction (W A S D and Shift, or the stick), crouch (C), jump (Space), aim, fire (F), reload (R), fall and get up, with any of the five guns; slow, close view, see inside (the bones), apart. Its files are in `assets/operator` and are fetched when the tab is opened
- Ghost, Spectre, Wraith: three characters with the same moves and controls as the operator and a shape of their own (long coat and hood; sensor visor and antenna; slim, with a trailing scarf)

`js/stage.js` is the room (camera, light, floor, picking). `js/main.js` holds one entry per machine and the controls. How to use the models in a game: `../shared/3d/README.md`.

Run it from the `games` folder with `python3 -m http.server`, then open `http://localhost:8000/showroom/`. Font: Barlow (SIL Open Font License, in `assets/fonts`).
