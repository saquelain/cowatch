# Fall in Tune

Hang instruments on a wall so that a falling marble plays a famous melody. Points for how close every note is: right note, right moment, right instrument.

- **Play**: Listen, drag notes from the tray onto the dotted line, turn them by their handles. **Drop** is a free test, as often as one likes; while it plays, every instrument on the wall shows how it sounded (green tick: full marks, yellow: how many seconds early or late, red: wrong) and keeps that until it is moved. When every instrument hangs, the tray turns into **Submit**: one last run, then points and both versions to compare. 12 songs (all long out of copyright), each opens when the one before has a star. Free wall for own music.
- **Easy, medium, hard** (chosen above the songs; each has its own walls, points and stars, a song opened in one is open in all). Easy: 12 short songs. Medium: the same songs going on for about twice as long (`LONG` in `js/songs.js`). Both say how many seconds a note is off. Hard: the long songs only by ear: no mark on the wall at all (no tick, no yellow, no red), and the paper shows grey dots; a note gets its colour there only after a hint. The result card shows what was right.
- **Song of the day** (`js/daily.js`): 31 short old tunes in turn, 6 more on their own days (Christmas, New Year's Eve), by the player's own calendar. One song a day, and each weekday has its level (`WEEK`: Monday easy ... Friday and Sunday hard); medium and hard days use the long version (`longer`), hard days hide everything like the hard level. It opens after the first finished song. The row shows seven days; a missed one can be made up while it is in the row, and then counts for the days in a row.
- **View while the marble runs** (`scope`, `chase`): the view goes sideways early enough to have the marble, its next instrument and the last one on the screen whole.
- **Marbles** (`js/marbles.js`): 10 open with stars (108 stars in the three levels, plus those of the daily songs), 3 with 3, 7 and 30 days in a row. The best run of days is kept, so a marble is never lost. Only looks change.
- `node tools/solve.mjs all` proves that every song can be done, also the long and the daily ones. One id and other seeds (`node tools/solve.mjs march2 3`) help where a run finds nothing: the search is random.
- **Red words** (`why` in `js/main.js`): "0.42 s late" (right instrument, far off; "wrong moment" on medium and hard), "wrong note", "bounced twice" (the marble came back to the same instrument), "extra hit" (the song has no note there). The last two are explained in a line below the first few times.
- **No ring by itself**: the player finds the place. The bigger dots on the line are the song's beats, the same as the thin lines on the paper. The hint button shows the ring for one note.
- **Building**: a piece is exactly where the pointer is, no snapping, and the handles turn it on the spot; the camera only moves when the player scrolls (wheel, pull on the empty wall, arrows). The side rails are 9.2 m apart; phones show the middle and can be pulled sideways. When a machine is slow, the picture gets a little coarser so that moving stays smooth.
- **Home page**: the marble plays the songs aloud. Browsers allow sound only after the first click, so until then a button says "Turn sound on"; any click works.
- **Points**: 0 to 1000. A note within 0.035 s of its moment is perfect, 0.24 s off is worth nothing; wrong pitch ×0.3, wrong instrument ×0.7, every note too many −0.2 of a note, every hint −25 (until the wall is emptied). Stars at 550, 780, 940.
- **Leaderboard, switched off for now** (`ON` in `js/period.js`; to bring it back on the claude.ai page, also declare the store below again). Today, this week, all time: the best run of every song in that time, added up. Days and weeks change at 00:00 UTC, weeks on Monday. A wall counts for the day and week in which it was first submitted; to score the same song again on another day, clear the wall and build it anew (undo does not get around it). Nothing is sent before a player has chosen a name. Two ways to keep the rows, chosen by where the game runs (`js/board.js`):
  - On a claude.ai page: the page's shared store, declared as `user: {}` and `db: {rules: [{path: "board", read: "view", write: "owner"}, {path: "board/{self}", write: "interact"}]}`. Points are worked out in the player's browser there.
  - Anywhere else, such as CrazyGames: `tools/server`, a Cloudflare Worker with a D1 database. The game sends the wall, the server plays it again with the same `sim.js` and counts the points itself. What it still has to believe: how many hints were used and when a wall was begun. While `SERVER` in `js/online.js` is empty, the button stays hidden.
  - Server: `node tools/server/test.mjs` tests it, `node tools/server/local.mjs 8791` runs it here (open the game with `?server=http://localhost:8791`), `node tools/server/deploy.mjs` installs or updates it. After a change to `sim.js`, `songs.js`, `demo.js` or `period.js` install it again, or old and new rules disagree. To take a player off: `DELETE FROM totals WHERE player = …`, the same for `best` and `players`, in the D1 console.
- **Keys**: Space drop/stop, Enter submit, L listen, Q/E turn, arrows move, Del take off, Z undo, wheel scrolls the wall.

| File | What |
| --- | --- |
| `js/sim.js` | Rules only: exact flight and bounces, what counts as heard, points. The line, the run and the points use the same function, so what you see is what you hear. |
| `js/songs.js`, `js/demo.js` | Songs; one finished wall for each (menu). |
| `js/board.js`, `js/online.js`, `js/period.js` | Leaderboard on a claude.ai page, on other websites, and what both share. |
| `js/solver.js` | Finishes a half-built wall: used for the first angle at a hint, and by the tools. |
| `js/stage.js`, `js/sound.js`, `js/staff.js`, `js/main.js` | 3D, instruments (calculated, no recordings), the paper strip, the game. |
| `tools/solve.mjs` | `node tools/solve.mjs all 1` proves every song can be done; `tools/demo.mjs` writes `demo.js`. |
| `tools/art/` | Makes `assets/pieces.glb` from the marble kit and the four walls. |
| `tools/test/open.js` | Opens the game in a browser for a test script. |

A wall is very sensitive: a tiny change to an early piece changes everything after it. So places are saved in full precision; never round them.

Font: Bricolage Grotesque (OFL, `assets/fonts/`). Icons: Lucide (ISC). Build: `python3 tools/build.py fall-in-tune` in `games/`.
