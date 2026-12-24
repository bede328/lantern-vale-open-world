# lantern-vale-open-world

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/bede328/lantern-vale-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/bede328/lantern-vale-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Lantern Vale — Courier of the Open Roads.** An original open-world game:
you are Wren, courier of a lantern-lit valley, carrying ten parcels between
ten landmarks — Emberwick Town, Tallow Windmill, Minnow Harbor, Gullspire
Light, the Eldergrove, Vesper Observatory, Thornkeep, Saffron Farm, Bramble
Market and Mirror Falls.

- **A world you cross your way:** follow the gold road route on the minimap,
  or cut cross-country. Bridges cross the lake and river; wading is slow.
- **On foot or by Sun-Scooter:** sprint, jump, ride the hover scooter and
  boost it. Buy Swift Boots, a Scooter Booster and a Bottomless Satchel
  from Fen at Bramble Market.
- **Tasks with stakes:** each parcel has a timer — beat it for a swift bonus.
  Discovering landmarks and collecting 24 lantern shards pays coins.
- **A living valley:** day/dawn/dusk/night cycle, rain, birds, wandering
  townsfolk with something to say, a rotating windmill, a sweeping
  lighthouse beam, boats, and a waterfall under a rainbow.
- Keyboard + mouse (WASD, drag camera, wheel zoom, E/F/M/H), synthesized
  WebAudio sound, progress saved locally, zero network requests — plain
  static files under `game/`, rendered by a small software-3D Canvas engine.

## Run it

```sh
python3 -m http.server --directory game 8080
# then open http://localhost:8080
```

To produce the make.fun hand-in (copies `game/` and `screenshots/` to the
output directory and writes `dossier.json`), with Node.js 22:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
