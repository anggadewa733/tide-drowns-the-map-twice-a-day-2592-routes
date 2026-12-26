# The Tide Drowns the Map Twice a Day

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/anggadewa733/tide-drowns-the-map-twice-a-day-2592-routes/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/anggadewa733/tide-drowns-the-map-twice-a-day-2592-routes/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

![make.fun open world bounty](https://img.shields.io/badge/make.fun-open%20world%20game-ffd166)
![routes](https://img.shields.io/badge/routes-2%2C592-3fa7d6)
![districts](https://img.shields.io/badge/districts-12-7fb84f)
![quests](https://img.shields.io/badge/quests-18-c94f5e)
![license](https://img.shields.io/badge/license-MIT-blue)

**12 districts × 4 tide states × 18 quests × 3 mounts = 2,592 routes**

An open-world game about Vesskar, an island town the sea rewrites twice a day.
The tide swings from 0.4m (LOW) to 3.4m (HIGH) through RISING and FALLING:
at LOW you walk the drained basins and pick tide-pearls off the mud; at HIGH
nine of the twelve districts are underwater, the Saltmarket road is a canal,
and the Sunken Library dome is an island. The same quest is a walk, a boat
ride, or a trap depending on when you attempt it — some deliveries only count
in one named tide state.

## How to play

- **WASD / arrows** — move (the camera glides and looks ahead of travel)
- **Mouse click** — pin a destination and route there
- **F** — change mount: Mudlark Boots (dry roads, wades shallows, stopped by
  deep flood) → Tide-Skiff (sails drowned streets, cannot cross dry land) →
  Roof-Kite (flies over flood and roofs, drains stamina)
- **E** — collect / deliver at the quest star
- **M** — atlas: the full map with the live flood in blue and every district's
  flooded share
- **T** — wait for the next tide state
- **Shift** — sprint on foot

Finish the 18-quest chain between the 12 landmark towers, discover all 12
districts, and gather 60 tide-pearls — half of them in basins only the tide
lets you reach. Twenty-four named Vesskarans live by the tide table: they work
the markets at LOW and walk uphill as the water rises, so you can read the
flood coming from where people stand.

## Run it

Static files, no build step, no network requests:

```sh
node serve.ts        # then open http://localhost:8080
```

Hand-in (writes `dossier.json` beside the copied game + screenshots):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshot presets (real gameplay states, tide held still):
`?shot=cover`, `?shot=lowtide`, `?shot=atlas`, `?shot=kite`.
Headless self-test: `?autotest=1`.

## Source map (one job per file)

| File | Job |
|---|---|
| `game/src/district-atlas.js` | The 12 districts, landmarks, elevations, roads, buildings, pearls |
| `game/src/tide-engine.js` | The hook: LOW/RISING/HIGH/FALLING cycle, flood depth, drowned-district count |
| `game/src/quest-chain.js` | 18 linked errands, some gated to a named tide state |
| `game/src/npc-schedules.js` | 24 named NPCs who climb uphill as the water rises |
| `game/src/mount-and-movement.js` | Boots / skiff / kite movement, flood collision, discovery counters |
| `game/src/isometric-renderer.js` | Extruded isometric island, horizon, stilt houses, landmark towers |
| `game/src/hud-and-minimap.js` | Hook + formula banner, tide gauge, quest card, live minimap, atlas |
| `game/src/tideborne-main.js` | Boot, keyboard + click-to-route input, game loop, shot presets, autotest |

MIT licensed. Built for the make.fun best-open-world-game bounty:
https://make.fun
