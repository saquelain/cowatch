# Hamster Blast 🐹💥

A launch-and-upgrade physics game. Fire a hamster in a ball out of a cannon, bounce across six worlds,
collect sunflower seeds and spend them on upgrades so every launch goes farther.

## How it plays

1. **Aim:** the cannon sweeps up and down. Tap to stop it at a good angle.
2. **Power:** a power bar slides back and forth. Tap again; stopping in the red *PERFECT* zone gives +10%.
3. **Fly:** the ball bounces over rolling hills. **Hold** the screen to fire the rocket booster, and once the fuel
   runs out, hold while falling to open the glider chute.
4. When the ball stops, you collect seeds: the ones you picked up, plus a distance bonus, goal rewards and mission rewards.

## Features

- **Physics:** gravity, air drag, slopes, bouncing, rolling friction, and low gravity in the space worlds.
- **Course objects:** seed trails (gold seeds are worth ×5), trampolines, speed rings, balloons to pop,
  birds to bump off (UFOs in space) and mud pits that slow you down. The course is generated fresh every launch.
- **6 worlds:** Sunny Meadow → Desert Dunes (500 m) → Frosty Peaks (1.3 km) → Candy Hills (2.6 km) → Moon Base (4 km,
  low gravity) → Rainbow Nebula (5.5 km), each with its own sky, hills and decorations.
- **7 upgrades** (117 levels in total): Cannon Power, Bouncy Ball, Rocket Booster, Glider Chute, Aerodynamics,
  Seed Magnet, Lucky Seeds.
- **Missions:** three at a time, from 9 types (distance, seeds, height, trampolines, rings, bounces, birds, air time,
  balloons). Each one gets harder and pays more every time you complete it.
- **15 distance goals** with one-time seed rewards, a "BEST" flag on the course and distance signs every 100 m.
- **6 hamster balls** to unlock (cosmetic): Clear, Bubblegum, Watermelon, Golden, Galaxy, Disco.
- **Ads:** *Super Launch* (+50% launch, rewarded), *Collect ×2* on the results screen (rewarded),
  *Free seeds* in the shop (rewarded, 90-second cooldown), and a midgame ad between launches
  (CrazyGames only, at most once every 3 minutes).
- Synthesised sound effects, autosave, stats screen and progress reset.
- **Art:** a flat cartoon look with dark ink outlines, all drawn in code on the canvas (no image files):
  layered mountains and hills, textured soil, grass tufts, outlined props, cannon and hamster.
  The menus use cream panels with the same outlines, real fonts and SVG icons instead of emoji.

Balance (simulated with a player who buys the cheapest upgrade after every launch): the desert after about 10 launches,
the Moon after about 55, the final world after about 75. All the numbers are in `js/data.js`.

## Files

```
index.html       page, HUD and menu buttons
assets/fonts/    Fredoka and Lilita One (woff2) with their licences
css/game.css     game styles (shared base styles come from ../shared/kit.css)
js/icons.js      SVG icons (game-icons.net) and the seed icon
js/data.js       upgrades, balls, worlds, goals, missions, default save
js/world.js      terrain shape, world colours, course generation
js/run.js        one launch: aim, power, flight physics, pickups
js/render.js     camera and all canvas drawing
js/sounds.js     sound effects
js/ui.js         HUD, shop, missions, balls, settings, results
js/main.js       save data, economy, input, boot
```

Run it and build it as described in [`../README.md`](../README.md).

## Credits

- Icons: [game-icons.net](https://game-icons.net) by Lorc, Delapouite and contributors,
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Credited in the game's settings screen.
  Taken from the `@iconify-json/game-icons` npm package and stored in `js/icons.js`.
- Fonts: [Fredoka](https://fonts.google.com/specimen/Fredoka) and
  [Lilita One](https://fonts.google.com/specimen/Lilita+One), SIL Open Font License 1.1
  (licence texts in `assets/fonts/`). Taken from the `@fontsource` npm packages.
- The seed icon, all canvas art and all sounds were made for this game.
