# Verdant Acres — a garden tale

![best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)
![rank](https://make.fun/badge/best-gardening-game-20261201-2200/ice-makefun/best-gardening-game-20261201-2200/rank.svg)
![reward](https://make.fun/badge/best-gardening-game-20261201-2200/ice-makefun/best-gardening-game-20261201-2200/reward.svg)

An entry for the [best gardening game competition](https://make.fun/bounty/best-gardening-game-20261201-2200).

## The game

You are a gardener with 28 days and one small plot of land. Plant seeds,
keep the soil wet, chase off the pests, and sell the harvest — reach 1,000
coins by the end of Day 28 and the village throws a Harvest Festival in
your honour.

- **Four crops, four schedules:** Sproutleaf is ready in 2 days and cheap;
  Sunberry in 3; Starroot in 4; Moonmelon takes 5 days but pays 60 coins.
  The choice that matters is what to plant now against what the season
  rewards.
- **Water carries between days:** a bed watered today is still damp
  tomorrow, but summer dries the soil faster than the other seasons. Rain
  waters every bed for free — and shows up as a real downpour.
- **Seasons change the growth:** Spring is steady, Summer is fast and
  thirsty, Autumn is slow, Winter is hard on everything. A 28-day season
  calendar runs across the top of the screen, the current day highlighted.
- **Pests:** from Day 3 a beetle may settle on a planted bed. Click it to
  shoo it away — leave it overnight and it eats the crop.
- **A living economy:** seeds cost coins, harvests pay coins, and the
  market stall adds a few coins each morning so a bad day never ends the
  season. The seed shop, the watering can and the harvest tally all live
  in the bottom bar, always on screen.
- **Controls:** WASD or arrows to walk, mouse to tend the beds (click a
  bed to plant, water or harvest), 1–5 to pick a tool, N to sleep and end
  the day early, P to pause, M to mute, R to restart.
- **Sound:** everything is synthesized with WebAudio — a planting plip, a
  watering wash, a harvest chime, coin dings, a daybreak arpeggio and a
  soft pad under the title. No audio files, no network, nothing loads but
  the game's own files.
- **Look:** soil that darkens when wet, plants that grow through four
  visible stages, a gardener in a straw hat with the watering can in hand,
  and a season calendar that turns from spring green to winter pale — all
  drawn with canvas primitives. No image assets.

The HUD always shows the coins, the day and season, the 28-day calendar,
the daylight left, the seed shop with counts and prices, the watering can
with its water level, and the season's harvest tally.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080/game/index.html in a desktop browser.

Deterministic scenes for screenshots: `game/index.html?shot=title`,
`?shot=play`, `?shot=harvest`, `?shot=over`. A scripted self-test runs at
`game/index.html?selftest=1` and writes SELFTEST PASS/FAIL into the page
title and the `#selftest` element.

## Structure

- `game/index.html` — the page, canvas 1280x720
- `game/src/config.js` — tuning constants
- `game/src/random.js` — seeded RNG (mulberry32)
- `game/src/input.js` — keyboard and mouse input
- `game/src/audio.js` — WebAudio synth sounds
- `game/src/world.js` — state, planting, watering, growth, days, seasons, economy, pests
- `game/src/render.js` — all canvas drawing: garden, gardener, HUD, screens
- `game/src/shots.js` — deterministic screenshot staging
- `game/src/main.js` — entry point, frame loop, self-test
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json`
- `serve.ts` — static file server for local play-testing

Built with [make.fun](https://make.fun/?ref=gak74db0).
