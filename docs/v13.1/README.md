# Gorakhpur Unleashed 13.1.0

Engineering preview on the original engine. Baseline [178a899](https://github.com/swastikshukla006/GTA_GKP/commit/178a899). Engine commit [18e7157](https://github.com/swastikshukla006/GTA_GKP/commit/18e715765fdcd3484272824fdf03a30e9b9594f5). Development branch `upgrade/v13-engine-polish`. [Previous report](../v13/README.md) and [updated source register](map-register.txt). See [test evidence](evidence.txt).

## What changed

- **Architecture** — dist/architecture.js and dist/game.js use the same outward edge normals and floor counts for both windings. The Canvas fallback used 1.7 m storeys, a fixed normal orientation and two arbitrary edges. It now sorts bays with their own glazing, sills and trim. Road-facing openings and recessed trim in WebGL use the street edge. Entry panels are 2.12 m high where the shell allows. Storeys target 3.15 m within the existing source height. These are design assumptions. Sector detail selection now uses distance to the sector boundary. At a four-sector corner, the old centre test could place all four sectors outside the near zone.
- **Assets** — dist/library-scene.js rejects large distortions of the existing CC0 house, apartment and shop-row examples. Incompatible lots use the polygon shell. dist/models.js releases textures on decode failure and retries visible assets after 2.5 and 15 seconds, at most three attempts. No new external models, textures, animation packs, private avatars, paid assets or map imagery. Retained [credits](../../dist/assets/ATTRIBUTION.txt), [asset hashes and licence metadata](../../dist/assets/models/asset-manifest.json) and [building dimensions](../../dist/assets/models/library-models.json). Hash validation checks repository integrity, not an independent re-audit of every historical licence.
- **Driving** — dist/world-scale.js and dist/game.js add a steering actuator, speed-dependent lock, bicycle yaw, grip-limited turning under braking, wet braking distance, slip angle, reverse steering and full-length static clearance probes. Each simulation step is 1/30 s. These dynamics approximate tyre behaviour. No wheel suspension or rigid-body contact solver. The sedan has roof trim, linked steering, door swing and hand and pelvis poses. CPU wheels rotate with projected hubs. The camera now clamps after a critically damped step and uses a sampled radius against structures.
- **Seating and movement** — the mapped player originally spawned 0.27 m sideways and 1.78 m forward of the sedan centre, inside the body. A shared oriented clearance test handles overlap recovery and parked vehicles on foot. F now checks paths around the body to the driver side. Movement and seat ownership are locked during the approach, bend, transfer and door-close sequence. Escape cancels. Save ownership changes at completion. Stop below 0.6 m/s before exiting. C cycles views, R resets, Ctrl crouches, Shift runs and Space jumps or brakes. A blocked driver side requires repositioning. Hold W in the hall and press E at each counter, then at the amber seat.
- **Passenger spaces** — distinct original ticket grilles, arcade and clock at rail halls, bag rollers, scale, clerestory and roof ribs at air terminals, steel rail racks, curved aircraft window rims, cabin trim and CPU counter labels. The camera stays inside the aisle limits. Proximity is enforced on both sides of the counter and seat. A short sit blend follows boarding. Public rooms are illustrative and do not describe restricted facilities.
- **Geography** — dist/city.js now routes airport trips to a simulated transfer on the mapped Gorakhpur Airport Road endpoint. The old airport area was 762.1 m from the nearest bundled road and could not be reached by ordinary GPS within its 120 m interaction radius. Preserve old on-foot entry there for existing saves. The new anchor is not a surveyed airport door. Junction and Cantt are 6.5 and 10.3 m from mapped track geometry. Road graph tests check direction on every link and final transfer range. The [register](map-register.txt) prints the 5 km core bounds and landmark decisions using the existing 2026-12-28 OSM snapshot and 2023 Google Open Buildings source. Approximate markers, including Madhuban Park, remain approximate. No new survey or live traffic data.
- **JEEVA** — dist/jeeva.js owns one booking per story. Purchase and refund use the wallet settlement callback. A booking ID derives from the next ledger revision. Invalid transitions, second purchases, a repeated refund and a return-leg refund are rejected. Travel stages emit schema 2 travel.update events with correlation, entity, stage and seat. The room owns position and animation time. For a flight the trace is ticket → checked → cabin → moving → arrived → exit at the simulated destination → checked → cabin → moving → arrived → exit → complete. A v5 room-only save can initialize its booking once. Inconsistent rooms recover from the booking. NPCs refresh plans every 15 game minutes and at the rain threshold. Cars and walkers evaluate an approaching hazard on their own deck. A resident's citizen.alert is rate-limited across reload. The decision policy remains local and deterministic.
- **Rendering** — dist/game.js indexes static shapes in 28 m cells and rejects offscreen actors before mesh work. The software path clips only when needed, reduces per-face colour and vector arrays, caches stationary body projections and bounds minimap work. dist/play.html, dist/sw.js and package metadata carry the release version.

## Repeatable checks

Run from the repository root with Node 24.24.0 or compatible Node 22+. The deployment serves dist directly. For the local web server install dependencies with `npm ci --ignore-scripts` and use `npm start`. Open /play.html. Guest testing also works with `python -m http.server 8181 -d dist`.

```sh
npm run build
node scripts/check-city.mjs
npm test
GKP_BENCH=1 node server/infrastructure.test.mjs
```

Build checks distribution files. scripts/check-city.mjs verifies GLB headers, primitive positions and hashes and measures GIS offsets. server/infrastructure.test.mjs drives the game loop with stub graphics APIs. server/upgrade.test.mjs checks ticket and ledger replays, hazards, vehicle dynamics, camera response, geometry and model recovery. The harness exercises 10 repeat entry and exit cycles plus a button cycle. It renders selected intermediate frames. It advances several walking and travel stages through simulation state. Route assertions are graph checks, not end-to-end driving.

## Performance evidence

The earlier 23.5 FPS cloud-browser sample cannot be compared directly with these Node timings. One paired run using the same benchmark harness against 178a899 and the optimized 13.1 development build, before final roof, crouch, retry and collision edits. Warm cache, fixed RNG seed 178899, 33.3 ms simulation cadence, Low, Day, Clear, adaptive off, 1280 × 720 client, scale 0.6. Each run begins from a fresh guest spawn. The spawn correction changes the viewpoint slightly. Wall time varies with shared-host contention. CPU time includes process worker threads. Canvas calls have no raster cost here. **These are not browser FPS measurements.**

| Scene | Frames | Mean CPU ms before → after | Wall p95 ms before → after |
| --- | ---: | ---: | ---: |
| Startup | 120 | 61.9 → 67.0 | 96.3 → 111.9 |
| Warm street | 120 | 38.9 → 29.7 | 72.3 → 59.1 |
| Walking | 90 | 66.3 → 61.1 | 128.3 → 116.5 |
| Hall | 120 | 7.6 → 6.5 | 16.8 → 10.2 |

Walking frame spikes and the startup regression remain material. The source world archive is about 3.2 MB and 43 GLBs total 14,143,040 bytes on disk. Neither figure measures cold transfer. For actual FPS use a fresh browser at 1280 × 720 on the Ryzen laptop, choose Day, Clear and Low with adaptive off. Start at Chowk, record Network transfer and I diagnostics after 300 frames, walk and drive to Junction, board, alight at Cantt, return in rain and repeat for 20 minutes. Repeat for Medium, High and Ultra. Record actual internal size, FPS, p95, heap, browser and GPU.

## Open gates from Master Prompt V3

No overall gate is marked PASS. Next steps are grouped by responsible subsystem.

| Gate | Status | Cause, remaining evidence and next work |
| --- | --- | --- |
| G1 Geography | PARTIAL | 400-sector topology, source and three legal route checks. Sparse source coverage and estimated addresses need licensed entrance and terrain surveys. Audit seams and old saves. |
| G2 Architecture | PARTIAL | Sector distance, winding and scale improved. Missing measured facades, bespoke landmarks, all-room navigation, prop clearance and matched captures. Keep mapped outlines until verified models are available. |
| G3 Movement | PARTIAL | Transition, steering, grip and camera tests. Non-sedan cabins, reverse side access, bike mounting, precise grips, avatar-specific clips, continuous 3D camera sweeps and lower-FPS interpolation remain. |
| G4 Traffic | PARTIAL | Directed routes, ramps, crossing logic and deck-aware yielding. No complete lane reservations across joins, jam recovery proof or collision response against every moving body. Test queues and multilayer driving on hardware. |
| G5 Economy | PARTIAL | Local ledger, replay and refunds tested. Merchant float, physical change handoffs, simultaneous clients and full phone/UI journey evidence pending. Keep story currency local. |
| G6 JEEVA | PARTIAL | Booking and resident alert state now drive game behaviour. Legacy direct interactions and partial domain ownership remain. No full neural model, global replay or complete trace coverage. |
| G7 Police | PARTIAL | Existing patrol engine passes response and cancellation tests. No persistent vehicle fleet or navmesh for safe parking, officer exit and foot approach. |
| G8 Transport | PARTIAL | Rail and two-leg air state machines tested. Single reserved seat and scripted travel. Need scheduled capacity, missed departures, NPC boarding, platform alignment, moving local-frame vehicles, realistic alighting and hardware walkthrough. |
| G9 Life/weather | PARTIAL | Rain affects stopping and replanning. Named memory and prior shop rules remain. No full school, career, family, property or sports simulation, speech overhaul or complete weather/activity proof. |
| G10 Technical | PARTIAL | Regression and asset retry tests. Laptop GPU, full preset sweep, cold transfer, 20-minute mixed soak, leak and reconnect checks NOT TESTED. No matched screenshots, gameplay recordings or complete device benchmark. Profile startup and walking first. |

## Recovery

Back up browser storage before rollback. Save format remains v5 with additive booking and NPC memory fields. Finish or refund trips before downgrading. Redeploy 178a899 and reload after its service worker activates. The older engine ignores the new state and restores the old airport location. Do not clear guest storage. No database migration, credentials or private character files are part of this change.
