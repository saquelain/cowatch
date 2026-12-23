# Machine showroom

A page to look at the machines in `shared/3d/` before using them in a game. Not a game itself.

- Drag to turn, scroll or pinch to zoom, tap a part to read what it does
- Engine: start, throttle, slow motion, see inside, apart, cover colour
- Lock: unlock, move the key by hand, right or wrong key, see inside, apart, body colour

On show: V8 engine, padlock. Planned: robot, sci-fi weapon, vehicle.

`js/stage.js` is the room (camera, light, floor, picking). `js/main.js` holds one entry per machine and the controls. How to use the models in a game: `../shared/3d/README.md`.

Run it from the `games` folder with `python3 -m http.server`, then open `http://localhost:8000/showroom/`. Font: Barlow (SIL Open Font License, in `assets/fonts`).
