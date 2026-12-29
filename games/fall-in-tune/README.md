# Fall in Tune

Hang instruments on a wall so that a falling marble plays a famous melody. Points for how close every note is: right note, right moment, right instrument.

- **Play**: Listen, drag a note from the tray onto the dotted line at the ring, turn it by its handles, drop the marble. 12 songs (all long out of copyright), each opens when the one before has a star. Free wall for own music.
- **Points**: 0 to 1000. A note within 0.035 s of its moment is perfect, 0.24 s off is worth nothing; wrong pitch ×0.3, wrong instrument ×0.7, every note too many −0.2 of a note, every hint −25. Stars at 550, 780, 940. Without the help line (curve button) a song can be marked "played by ear".
- **Keys**: Space drop/stop, L listen, Q/E turn, arrows move, Del take off, Z undo, wheel scrolls the wall.

| File | What |
| --- | --- |
| `js/sim.js` | Rules only: exact flight and bounces, what counts as heard, points. The line, the run and the points use the same function, so what you see is what you hear. |
| `js/songs.js`, `js/demo.js` | Songs; one finished wall for each (menu, hints). |
| `js/solver.js` | Finishes a half-built wall: hint, and the suggested first angle (looks up to five notes ahead). |
| `js/stage.js`, `js/sound.js`, `js/staff.js`, `js/main.js` | 3D, instruments (calculated, no recordings), the paper strip, the game. |
| `tools/solve.mjs` | `node tools/solve.mjs all 1` proves every song can be done; `tools/demo.mjs` writes `demo.js`. |
| `tools/art/` | Makes `assets/pieces.glb` from the marble kit and the four walls. |
| `tools/test/open.js` | Opens the game in a browser for a test script. |

A wall is very sensitive: a tiny change to an early piece changes everything after it. So places are saved in full precision; never round them.

Font: Bricolage Grotesque (OFL, `assets/fonts/`). Icons: Lucide (ISC). Build: `python3 tools/build.py fall-in-tune` in `games/`.
