# HTML5 games studio

The web games we publish on CrazyGames (and other HTML5 portals). Plain HTML, CSS and JavaScript:
no frameworks, no build step during development, no image or sound files needed.

| Game | Genre | Folder |
|---|---|---|
| Stardust Forge | Idle / incremental (space) | [`stardust-forge/`](stardust-forge/) |
| Hamster Blast | Launch & upgrade (physics) | [`hamster-blast/`](hamster-blast/) |
| Hold Still! | 3D stealth comedy (pose to hide) | [`hold-still/`](hold-still/) |
| Mainspring | Idle / incremental (mechanical watch, 3D) | [`mainspring/`](mainspring/) |
| Machine showroom | Not a game: 3D machines to reuse ([how](shared/3d/README.md)) | [`showroom/`](showroom/) |
| Steepfall | 3D downhill ski escape | [`steepfall/`](steepfall/) |
| Till Sunrise | 3D motorbike night ride through traffic | [`till-sunrise/`](till-sunrise/) |
| Dead City | 3D first-person shooter with bots | [`dead-city/`](dead-city/) |

## Folder layout

```
games/
  shared/            the starter kit every game uses
    platform.js      CrazyGames SDK v3: ads, gameplay events, cloud saves (+ standalone fallback)
    synth.js         synthesised sound effects (Web Audio)
    kit.js / kit.css boot + game loop, saves, toasts, modals, loading screen, buttons
    format.js        1.23M / 4h 5m number and time formatting
  _template/         copy this to start a new game
  tools/build.py     makes the upload-ready zip
  tools/make_icons.js writes a game's js/icons.js from game-icons.net
  <game>/            one folder per game
  dist/              build output (not committed)
```

## Run a game locally

Serve the **games** folder, so the `../shared/` links work:

```bash
cd games
python3 -m http.server 8000
# open http://localhost:8000/hamster-blast/
```

Without the CrazyGames SDK, rewarded ads are replaced by a 2-second placeholder so every reward can be tested.

## Build for CrazyGames

```bash
cd games
python3 tools/build.py hamster-blast     # or: python3 tools/build.py --all
```

This writes `dist/hamster-blast.zip`, with `index.html` at the root and the shared kit copied inside.
Upload that zip in the CrazyGames Developer Portal. On Windows, use `python` instead of `python3`.

## Start a new game

1. Copy `_template/` to a new folder, for example `games/my-new-game/`.
2. Change the `<title>`, the loading screen text and `SAVE_KEY` (every game needs its own).
3. Replace `js/game.js` with the game. Use `Kit.boot({ init, frame, save, saveKey })` for the loop and saves,
   `Synth.define` / `Synth.play` for sounds, `Kit.toast` / `Kit.modal` for UI,
   and `Platform.rewarded()` / `Platform.midgame()` for ads.
4. Pick icons on [game-icons.net](https://game-icons.net) and generate `js/icons.js`, then copy
   `assets/fonts/` from another game (see *Icons and fonts* below).
5. Add the game to the table above and give it a README.

## Icons and fonts

Games use SVG icons and real fonts, never emoji, so they look hand-made and render the same on every device.

```bash
# once: get the icon set (CC BY 3.0)
mkdir -p /tmp/icons && cd /tmp/icons && npm pack @iconify-json/game-icons && tar xzf iconify-json-game-icons-*.tgz
# then, from games/: list the icon names the game needs
node tools/make_icons.js --json /tmp/icons/package/icons.json --out my-game/js/icons.js rocket trophy cog sound-on sound-off
```

Use them with `icon('rocket')` in HTML strings, or `<span data-icon="rocket"></span>` in index.html.
Hand-made icons (like a currency) go after the `// ---- custom ----` line in icons.js; the tool keeps them.
Fonts: Fredoka (text) and Lilita One (titles and numbers), both OFL; copy `assets/fonts/` and the `@font-face` rules.
Credit both in the game's settings screen (see Hamster Blast or Stardust Forge).

## Weekly routine (2–3 games a week)

| Step | What |
|---|---|
| Day 1 | Pick a genre, write a one-paragraph design, build the core loop and make it fun |
| Day 2 | Content, polish, ads, test on a phone, cover art, build the zip, upload |

**Quality checklist before uploading**
- [ ] Fun in the first 10 seconds, with no long menus before playing
- [ ] Works with mouse, touch and keyboard; layout works in landscape and portrait
- [ ] Loads fast, has a sound on/off button, saves progress
- [ ] Basic Launch: `<html data-ads="off">` in index.html, and no button, perk or award that needs an ad is visible
      (check `Platform.ads`). Remove the attribute for Full Launch
- [ ] Rewarded ads give something players actually want; at most one midgame ad every 3 minutes
- [ ] No console errors; tested in the CrazyGames preview
- [ ] Original idea, art and name (no copies of existing games)
- [ ] Good thumbnail and cover art
- [ ] No emoji as icons: use real fonts and SVG icons (see `hamster-blast/js/icons.js` and `assets/fonts/`),
      and credit them in the game's settings screen (game-icons.net is CC BY 3.0, fonts are OFL)

## Tracking

Fill in after each release and check weekly. Put more work into the games that players come back to.

| Game | Released | Genre | Avg. playtime | Full launch? | Revenue / month | Notes |
|---|---|---|---|---|---|---|
| Stardust Forge | | Idle | | | | |
| Hamster Blast | | Launch & upgrade | | | | |
| Hold Still! | | 3D stealth comedy | | | | |
| Mainspring | | Idle (3D) | | | | |
| Steepfall | | Ski escape (3D) | | | | |
