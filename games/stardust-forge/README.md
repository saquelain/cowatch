# Stardust Forge ✦

An idle / incremental space game for the web (HTML5, no build step, no libraries).
Tap a living star to gather **Stardust**, build cosmic machines that forge it for you, catch comets,
grow your star from a Protostar into a Quasar and go **Supernova** for permanent Dark Matter bonuses.

Made to be published on **CrazyGames** (SDK v3 built in), and it also runs anywhere else as a plain web page.

## Features

- **10 machines**, from Dust Drones to Galaxy Seeds, with buy ×1 / ×10 / ×100 / Max and
  milestone doublings at 25, 50, 100, 150… owned.
- **78 upgrades**: 6 tiers per machine, 8 tap upgrades, 6 global upgrades and 4 comet upgrades,
  plus a "Coming up" preview and "Buy all affordable".
- **7 star stages** (Protostar → Red Dwarf → Yellow Sun → Blue Giant → Neutron Star → Quasar → Cosmic Forge).
  The star changes colour as it grows, and each stage adds +10% production.
- **Comets** fly across the screen. Catch one for a pile of Stardust, a ×5 *Stellar Frenzy* or a ×12 *Star Storm*.
- **Supernova prestige**: reset for Dark Matter (+3% production each, forever) and spend it on
  **8 Dark Perks** (9 with ads): Auto-Tapper, Head Start, Long Sleep, Comet Magnet, Cosmic Thrift and more.
- **44 awards** (45 with ads), each giving +1% production.
- **Offline earnings** with a "welcome back" screen (2h cap at 50%, which perks improve).
- **Rewarded ads**: *Warp Boost* (×2 production for 10+ minutes) and *Collect ×2* on offline earnings.
  **Midgame ad** after a Supernova (at most once every 3 minutes). All ads are **off** for Basic Launch, see below.
- **Art:** a flat cartoon look with dark ink outlines, all drawn in code. The star is a character with a face
  that smiles when you tap it, wears a flame ring and changes colour with each stage. Machines orbit it as
  round icon badges, comets have outlined tails, and the numbers pop in a display font.
  The panel uses outlined cards and buttons, real fonts and SVG icons instead of emoji.
- Synthesised sound effects (no audio files), mute button, number notation, low-effects mode.
- Autosave every 10 seconds plus on close, export and import of save codes, full reset.
- Works with mouse, touch and keyboard (Space or Enter taps the star). The layout adapts to landscape and portrait.

## Run it locally

Serve the parent `games/` folder, because the game loads the shared kit from `../shared/`:

```bash
cd games
python3 -m http.server 8000
# open http://localhost:8000/stardust-forge/
```

Without the CrazyGames SDK the ads are replaced by a 2-second placeholder, so you can test every reward flow.

## Publish on CrazyGames

1. Create a developer account at the CrazyGames Developer Portal and choose **Add game → HTML5**.
2. Build the upload zip (it copies the shared kit inside and puts `index.html` at the root):
   ```bash
   cd games && python3 tools/build.py stardust-forge   # -> games/dist/stardust-forge.zip
   ```
3. Upload the zip and test it in the portal's preview. The SDK detects the CrazyGames environment
   automatically: real ads, `gameplayStart/Stop`, `loadingStart/Stop`, `happytime` and cloud saves
   (`SDK.data`) switch on by themselves.
4. Add a cover image, a description and tags (idle, clicker, space, incremental) and submit for QA.

**Basic Launch or Full Launch:** CrazyGames allows no ads in Basic Launch and rejects games with ad buttons that do
nothing. `<html data-ads="off">` in `index.html` hides the ad buttons, the Warp Coils perk and the Warp Speed award.
For Full Launch, remove `data-ads="off"` and build again.

Before submitting, read the current CrazyGames requirements (docs.crazygames.com/requirements) and
check that nothing in them changed.

### Where the SDK is used

| Where | SDK call |
|---|---|
| Boot | `SDK.init()`, `game.loadingStart()` / `loadingStop()`, `game.gameplayStart()` |
| Warp Boost button, "Collect ×2" | `ad.requestAd('rewarded')` (game pauses and mutes during the ad) |
| After a Supernova | `ad.requestAd('midgame')`, rate-limited to once every 3 minutes |
| Supernova, new awards | `game.happytime()` |
| Saving | `data.setItem / getItem` (falls back to `localStorage`) |
| Platform mute setting | `game.addSettingsChangeListener` |

All of this lives in the shared `../shared/platform.js`. To publish on another portal, swap the calls there.

## Code layout

```
index.html        page structure
assets/fonts/     Fredoka and Lilita One (woff2) with their licences
css/style.css     all styling (desktop side panel, mobile stacked layout)
js/icons.js       SVG icons (game-icons.net) and the Stardust / Dark Matter icons
js/data.js        all content: machines, upgrades, stages, perks, awards
js/audio.js       sound effects (defined on the shared Synth engine)
js/game.js        game state and rules (no DOM)
js/fx.js          canvas scene and effects
js/ui.js          panel, HUD, modals, toasts
js/main.js        boot and main loop

../shared/        format.js (number formatting), platform.js (CrazyGames SDK), synth.js (sound engine)
```

To change the balance, edit the numbers in `js/data.js`: machine `cost` and `prod`, upgrade costs, perk prices.

## Credits

- Icons: [game-icons.net](https://game-icons.net) by Lorc, Delapouite and contributors,
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Credited in the game's Options tab.
  Generated into `js/icons.js` with `../tools/make_icons.js`.
- Fonts: [Fredoka](https://fonts.google.com/specimen/Fredoka) and
  [Lilita One](https://fonts.google.com/specimen/Lilita+One), SIL Open Font License 1.1
  (licence texts in `assets/fonts/`).
- The currency icons, all canvas art and all sounds were made for this game.
