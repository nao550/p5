# p5.js Portfolio
GitHub Pages: https://nao550.github.io/p5/

## 作品
- [NEXUS — Telemetry HUD](https://nao550.github.io/p5/nexus/)
- [ORRERY — Mechanical Telemetry](https://nao550.github.io/p5/orrery/)

- [AZURE LOOP — 蒼の循環](https://nao550.github.io/p5/azure-loop/)

- [CHROMA OSMOSIS — 色彩の浸透](https://nao550.github.io/p5/chroma-osmosis/)

- [VOID ASSEMBLY — 終わりなき空洞](https://nao550.github.io/p5/void-assembly/)

新規作品は `docs/<slug>/index.html` に配置し、`docs/index.html` の作品カードと件数を更新してください。共通のp5.js本体は `docs/p5.min.js`。作品ごとのOGP画像・メタタグは各ディレクトリに設定します。

## NEXUS // Telemetry HUD

Buildless p5.js application (p5.js 1.11.3 vendored). Serve docs/ with any HTTP server. For example, `cd docs && python3 -m http.server 8080`.

- `Meter`: layout, smoothed values, history, instrument renderers (20 types).
- `TelemetrySource`: Perlin-noise simulation and JSON overrides. Future fetch/WebSocket adapters should pass normalized values through the same interface.
- `buildLayout`: responsive, non-overlapping grid packing; reserves cells for all 20 types.
- `window.HUD.setData({values:{M01:0.74,M02:0.32}})`: overrides values (range 0–1).
- `window.HUD.getMeters()`: returns available IDs, types, labels and values.
- `window.HUD.clearData()`: resumes simulation.
- `HUD.setData` replaces the previous override map; unspecified IDs simulate. Module IDs denote placement order, so refresh the mapping after re-layout. Data imports are local and not uploaded.


## ORRERY // Mechanical Telemetry

Original retro-SF analog instrument panel, adapted from NEXUS's layout and telemetry architecture. 20 instrument types, moving needles, CRT displays, five palettes, and the same `window.HUD` JSON interface. Each work has its own rendering code and can run independently.

## AZURE LOOP // 蒼の循環

A closed material-cycle factory with 56 procedurally scattered and individually sized machines, branching conveyors and liquid pipes. Every seed shuffles the physical process order, generates irregular equipment compartments, and calculates orthogonal maze routes around unrelated casings. Separate ports, lane reservations and grade-separated crossings keep carriers distinct. Materials travel in all four directions, across two interconnected processing banks with real transfer conveyors. The animation starts automatically even when reduced-motion is enabled; manual pause is always available. Materials retain mass, form, temperature and grade. Splitters produce two half-mass fragments; fusion waits for two fragments. Liquid is pumped, filtered and cast before solid machining and regeneration. The controls include pause, speed, layout regeneration, zoom, pan, immersive and fullscreen modes. No external services are needed.

- `window.AZURE.stats()`: simulation mass, processed count, cycles, seed and machine count.
- Keyboard: Space pause, R regenerate, H immersive, F fullscreen, Escape exit immersive.
- Wheel zoom, drag pan; the whole plant fits by default.

## CHROMA OSMOSIS // 色彩の浸透

An asynchronous eight-color lattice. Each node emits a drop in its current color toward a randomly selected diagonal neighbor at independent intervals. Drops follow true circular arcs; on arrival, the destination takes a discrete circular-hue midpoint (ties randomized). There are eight logical colors, with visual blending during absorption. Diagonal movement naturally divides the grid into two interleaved neighborhoods. Optional rare mutation keeps colors circulating and avoids permanent uniformity. Controls: speed (0.25–3×), regeneration, mutation and grid toggles, pause, immersive and fullscreen.

- `window.CHROMA.stats()`: exchange count, active drops, palette counts, simulation clock and seed.
- Keyboard: Space pause, R regenerate, G grid, H immersive, F fullscreen.

## VOID ASSEMBLY // 終わりなき空洞

A continuous WEBGL zoom into a nested, irregular stepped aperture. Exact rectangle partitioning produces non-overlapping destinations; asynchronous blocks rotate in three axes, move forward, and settle with a brief seam flash. Projected uncovered area drives arrival scheduling, targeting approximately 30–35% rather than a fixed-size hole. Coordinate rebasing and off-screen culling keep the simulation bounded without visible resets. Themes: MONOLITH, CYBER and CHROMATIC. Controls: speed (0.25–3×), pause, regeneration, immersive and fullscreen.

- `window.VOID_ASSEMBLY.stats()`: seed, elapsed simulation time, progress, aperture fraction, active and assembled block counts.
- Keyboard: Space pause, R regenerate, H immersive, F fullscreen.

## GitHub Pages
Settings → Pages → Deploy from a branch → main /docs.

## Tests
Run `node tests/hud.test.cjs && node tests/orrery.test.cjs && node tests/azure.test.cjs && node tests/chroma.test.cjs && node tests/void.test.cjs` from the repository root.

## Third-party dependency
p5.js 1.11.3 is distributed under LGPL-2.1; see `docs/p5-license.txt` and the [upstream source at v1.11.3](https://github.com/processing/p5.js/tree/v1.11.3). The bundled file is unmodified. You can replace it with another compatible build.


