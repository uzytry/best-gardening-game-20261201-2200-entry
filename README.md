# ☀ Sunpatch Garden

[![make.fun](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/competitions/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/uzytry/best-gardening-game-20261201-2200-entry/rank.svg)](https://make.fun/competitions/best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/uzytry/best-gardening-game-20261201-2200-entry/reward.svg)](https://make.fun/competitions/best-gardening-game-20261201-2200)

A cozy, complete gardening game that runs offline in a desktop browser from
its own static files. Till the beds, plant with the calendar, keep the soil
moist, and turn a pocketful of seeds into a garden worth boasting about.

## How to play

- **Till** a bed with the hoe, **plant** a seed, then **water** it. Crops
  grow overnight — and only if their soil stayed moist.
- The year turns through **four 7-day seasons**. Every crop has a favourite
  season: in season it grows faster and sells for more; out of season it
  sulks. In winter, only the greenhouse (and hardy carrots) grow.
- Soil remembers: moisture, fertilizer and tired soil carry between days.
  Replanting the same crop in the same bed tires the soil — rotate.
- Weather matters: rain waters for free, heatwaves parch the beds, storms
  batter tall crops, and aphids wander in on warm nights.
- Harvest ripe crops (careful watering earns ★★★ quality), sell them into a
  market whose prices drift daily, and fill **customer orders** for bonus
  coins. Spend earnings on more beds, a copper can, a dawn sprinkler, hearty
  breakfasts (+energy) and a glass greenhouse.
- Each season sets a **goal** with a coin reward. Reach **Garden Level 10**
  to become a Master Gardener. Your garden saves itself in localStorage.

Controls: click a bed to use the selected tool · keys **1–6** pick tools ·
**arrow keys / WASD** move the cursor · **Space** uses the tool · **E**
ends the day · **B** opens the shop.

## Run it

```
node serve.ts        # then open http://localhost:8080
```

Hand in (writes `out/` with game/, screenshots/ and dossier.json):

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/` — the playable game: `index.html` plus ES modules in `game/src/`
  (crops, weather, state, sim, economy, render, particles, input, ui,
  audio, scenes, main). No network, no build step, no libraries.
- `screenshots/` — four renders of the game (cover, shop, autumn, winter).
- `main.ts` — the make.fun hand-in program; `vendor/makefun-game.ts` is the
  kit's dossier library, unchanged.
- `shots.json` — the screenshot scenes used to take the renders
  (`?scene=cover|shop|autumn|winter`).

## License

MIT — see [LICENSE](LICENSE).
