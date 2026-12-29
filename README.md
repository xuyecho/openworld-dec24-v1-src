# openworld-dec24-v1-src

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/ZyanMicky/openworld-dec24-v1-src/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/ZyanMicky/openworld-dec24-v1-src/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Sundara Isles** — an open-world island adventure in the browser. Cross one
whole island on foot, by market bicycle, port buggy and ferry sailboat:
12 named landmarks (lighthouse, nine-bell temple, windmill fields, sunken
arch, observatory, waterfall, crystal cove…), an 8-task story chain that
pulls you across the map, 14 villagers with something to say, 40 sun shards
and 12 shells to gather, a gold route that replans over the road network
(or straight across the bay when you sail), a live minimap and a parchment
big map, day/night with a rotating lighthouse beam, rain showers, and a
procedural WebAudio island theme. No build step, no network requests:
every file lives under `game/`.

Controls: W A S D / arrows walk, Shift run, E talk / pick / ride / ring,
M big map, I traveller's bag, H help, P pause, click to set a waypoint,
mouse wheel to zoom, N for sound.

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
node selftest.mjs   # 38 checks over the pure world/quest modules
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=3p4skphc&utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
