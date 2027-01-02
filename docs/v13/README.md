# Gorakhpur Unleashed V13 · playable preview

This preview extends the original WebGL and Canvas game. It retains the V12.3 story, fast travel, sports, zoo, social and online services. The full master specification remains open. The game has no connection to real dispatchers, payment networks or ticketing.

## Reproduce

Use Node 22+ from the repository root. The test machine ran Node 24.24.0.

```sh
npm ci --ignore-scripts
npm run build
node scripts/check-city.mjs
npm test
npm start
```

Open http://localhost:3000/play.html for local development. Without an account or Atlas, stay in guest mode. A static-only alternative for the offline story is `python -m http.server 8181 -d dist` and http://localhost:8181/play.html. The build script checks distribution files. There is no bundler or hidden generation step.

## Route to try

1. Start at Mohaddipur in daylight. Press F by the starter sedan, then C four times for the cabin view. R resets orbit. Stop before F to get out.
2. Use X by a market or cash point. At a cloth counter, try a shirt, negotiate, pay and check your GKP Pay receipt. Teal restores the default appearance including an optional device avatar. At vendors press V. Use only a made-up game PIN.
3. Press T and open Patrol outdoors. Choose a reason and confirm the current location. Close the phone for time to advance. Reopen Patrol to check status. Cancellation is available to the caller while the car is responding.
4. Choose Trips for directions or M for a regional destination. At Junction, Cantt or the airport go on foot and press J or Travel. Walk forward along the hall. E buys a ticket, validates or checks in, boards and sits. After arrival walk to the front with W and press E, then proceed through arrivals. X refunds an unused outbound ticket. Junction–Cantt costs ₹25. The simulated Lucknow return costs ₹180 including the inbound leg. B retains the quick coach and flying practice.
5. Use I for recent performance and JEEVA events. In GKP OS settings try GKP RAIN and GKP CLEAR. Press Escape to resume.

## Scope and recovery

The metric projection uses the bundled origin 26.74967778 N, 83.39764167 E, east x and south z, 111320 metres per degree with longitude scaled by cosine of origin latitude. Local half-open bounds are x [−3250,1750), z [−2250,2750). This west-biased core includes the Junction, Civil Lines, Golghar, Kauwa Bagh and Nauka Vihar. The outer eight-kilometre source region stays traversable. Geometry streams continuously past the gold line. All source road and building data are still downloaded at boot. The original archive and the existing ID space are preserved. Sector ownership uses floor(x/250) and floor(z/250). Core display IDs run from city:000 to city:399. The four sectors around Chowk receive a preference for shops and cash points subject to existing clearances.

[Map register](map-register.txt) records southwest and northeast bounds, source labels, computed membership and coverage using the bundled OSM snapshot dated 2026-12-28 and Google Open Buildings 2023. Labels are inherited, not a fresh survey. The building count uses the first ring vertex. The road count uses any vertex in bounds. Cells without road vertices can include traversing ways or water. Madhuban Park stays approximate. [Local reporting](https://timesofindia.indiatimes.com/city/varanasi/revamped-madhuban-park-opens-in-rly-colony/articleshow/132202230.cms) supports the colony and outdoor badminton court only.

Save v5 keeps metre coordinates, player sector, existing mission and delivery IDs, vehicle positions, damage and occupied parked vehicle, JEEVA, and new passenger stages. A checksum catches accidental edits. The previous valid snapshot is kept at gu_save_backup. gu_before_v13 captures the first valid pre-v5 save on migration. A failed load tries backup then safe spawn. Guest data is per browser. Storage failures show a warning. If rollback is necessary, back up all site storage first, redeploy commit 8eec533d47960f136a009c7a96f1ec55ae00fdf0 and restore the pre-upgrade gu_before_v13 value to gu_save_v2 with the game closed. Retain backups. New trip, stock and clothing state will not carry back. Quick coach, practice flight, minigames, hired rides and shop interiors use exterior recovery. Player-supplied avatar files remain local.

## Source and events

- dist/world-scale.js and game.js handle regional membership, leading streaming ring, bounded cache, save checks, seat camera, wet driving, intersections, kiosks, passenger rooms, patrol rendering and diagnostics. dist/play.html, portal.js and sw.js update the visible version, geography and cache.
- dist/jeeva.js owns story wallet denominations, bank, sales, wardrobe, stock, memory and case lifecycle. Existing API-owned balances stay separate. dist/phone.js displays Trips, Patrol and local receipts.
- A synchronous command checks the current revision and available funds before both legs of a transfer are recorded. The wallet total is counted in paise. Inputs and legacy projections are whole rupees. Change uses automatic decomposition with an unlimited merchant float. The local nextId revision is consumed once. A pending single-player offer is released on cancel, expiry or reload. Bargaining considers remaining stock and visits. A receipt retains source, cash and bank deltas, change and local minute. Stock and seller histories have 400-key bounds. This does not coordinate simultaneous tabs or online buyers.
- Runtime event schema 2 carries type, ID, entity, in-game minute, correlation and event-specific fields. Delivery is synchronous, recent history is bounded to 80 events. A shop sale emits story.transaction and shop.sale with the same local ID. A withdrawal emits story.transaction then bank.transaction. A patrol report moves through assigned, approach, attending and resolved, or cancellation. A compressed trip emits travel.update through ticket, checked, cabin, moving, arrived, exit and complete. Weather changes use weather.changed. The journey state machine still runs in game.js. The existing small intent classifier and rules remain in place. This is not a general neural city model.
- New authored geometry and animations are generated in game.js without external downloads. The open-window sedan has a 2.6 m wheelbase, 0.32 m wheel radius, steering and hinged door. Driver socket is x −0.43 and z 0.06. Counters, ATM, clothing, public halls, seats and window scenery use estimated dimensions and solid materials. Cabin and terminal share simple walk boundaries. These are fictional adaptations. [Asset register](../../dist/assets/models/asset-manifest.json) and [credits](../../dist/assets/ATTRIBUTION.txt) retain prior provenance. scripts/check-city.mjs checks manifest hashes, GLB headers, position accessors and credit fields. It cannot establish original licence rights. No new third-party files were introduced.

## Results and remaining release gates

Tested patch [b833f42](https://github.com/swastikshukla006/GTA_GKP/commit/b833f42440fe9e2d1ec0fa5e85b9efd8c21e2ab4) on branch upgrade/jeeva-city-v13. This report accompanies the public preview.

The baseline build 8eec533 passed 12 local tests. A cloud Chrome session started in Mohaddipur with ₹500 and entered a sedan. Before this change closed cars skipped driver drawing, the airport launched flight practice, quick coach trips lacked tickets, regional tiles measured 160 m, and subscribers could observe an ATM transfer before the bank leg. V13 introduced the systems above. The earlier public game remains recoverable from the base commit. No Atlas data or deployment secrets were changed.

On [5dbba9d](https://github.com/swastikshukla006/GTA_GKP/commit/5dbba9d1c589ae06fa6de378344dd2be58f3efd9) the production site showed V13.0. Both hosting services reported a successful rollout. In cloud Chrome, the game retained ₹500 on migration. The driver was visible in external and cabin views. Fast travel to Junction, J, W and E purchased a ₹25 ticket, validated it and boarded. Reload during travel restored the same trip with 10 seconds left and ₹475. The player walked through arrivals and exited at Cantt with ₹475. The diagnostic history showed the following local game minutes and IDs.

| Minute | Event | Correlation | Result |
| --- | --- | --- | --- |
| 1487 | weather.changed | tick:1487 | Clear |
| 1516 | story.transaction | local:1 | Rail ticket |
| 1516 | travel.update | journey:local:1 | Ticket |
| 1524 | travel.update | journey:local:1 | Checked |
| 1526 | travel.update | journey:local:1 | Cabin |
| 1534 | travel.update | journey:local:1 | Moving |

[Regression run](regression.txt) and [post-fix run](regression-13.0.1.txt) use the available server test files in a partial checkout. npm run build, npm test and node scripts/check-city.mjs returned 0. The coverage harness uses a simulated WebGL context and Canvas API, manual time steps and position injection. Ten rapid F cycles exercise state changes at spawn, not ten fully timed animations. Passing those commands does not cover every route, browser or server feature. The first repeated-entry test was placed after boating, out of range of a parked car. It now explicitly exercises the starter car. Existing boating tests remain.

| Gate | Status | Verified scope and open work |
| --- | --- | --- |
| G1 Geography | PARTIAL | 400 unique IDs, scale, migration, map register and regional rail arrival. Exact park boundary, full route and seam audit pending. |
| G2 Architecture | PARTIAL | New authored rooms and kiosks. No comprehensive facade replacement, accurate surveyed interiors, props collision audit or fixed-view comparison. |
| G3 Movement | PARTIAL | Driver and cabin visible, controls exercised. Remaining cars need custom cabin geometry, safe approach paths, precise gripping, rig animation and collision checks. |
| G4 Traffic | PARTIAL | Legal route, grade and crossing logic, junction reservations. No exhaustive jam, opposing traffic and navigation-layer test. Vehicles may stop or intersect. |
| G5 Economy | PARTIAL | Ten sales, ten cancels, ten withdrawals, replay, insufficient funds, sold out, expiry and wardrobe state tested. Merchant float, physical handoff, multi-tab authority and complete UI runs pending. |
| G6 JEEVA | PARTIAL | Bounded event history and bank, sale, weather, incident and travel tests. Some legacy interactions remain direct, schedules and profiles remain rule-driven. No general neural model. |
| G7 Police | PARTIAL | Mapped route resolved in harness. Unit cancellation and witness flow tested in isolation. Patrol start is inferred from reachable nodes. Walking leg is direct. Needs a persistent fleet, safe parking, full nav and visible exit animation. |
| G8 Transport | PARTIAL | Live rail trip with reload. Both ticketed modes exercised in harness. Needs train-to-platform alignment, articulated simulation, timetables, capacity and missed departures, NPC boarding, authored aircraft and hands-on flight verification. |
| G9 City life | PARTIAL | Prior local activities, deterministic weather response and calls remain. No broad new LifePath, school, family, property, speech or sports overhaul. |
| G10 Technical | PARTIAL | Builds and 16 tests passed. Device, 20-minute mixed-route soak, cold budget, full preset sweep, asset failure recovery and leak tests outstanding. |

## Performance and reproducibility

Cloud Chrome used the Canvas CPU fallback. Warm, adaptive samples from the pause and diagnostics panels are descriptive only. Conditions changed during play, so these figures cannot establish a speedup. The cloud machine is not the target laptop.

| Scene | Frames | Measured average | p95 frame time | JS heap |
| --- | ---: | ---: | ---: | ---: |
| V12.3 stationary sedan, dynamic night | 150 | 15 FPS | 167 ms | unavailable |
| V13.0 Chowk, Medium, 622 × 427, cloudy night | 300 | 22.8 FPS | 99.9 ms | 214 MB |
| V13.0 sedan, Low, 818 × 562, clear day | 300 | 21.7 FPS | 116.7 ms | 235 MB |
| V13.0 restored passenger service, Low, 752 × 517 | 128 | 18.9 FPS | 133.3 ms | 219 MB |

Chowk showed four built chunks and a 20 ms slowest generator step. The warm resource counter reported 1 KiB, which excludes service-worker cached bodies. Do not use that value as initial download size. V13.0.1 responds to the dark street, tight boarding view and blocky CPU silhouettes observed during this check. It changes CPU exposure, adds projected ellipses and tapered limbs, filters parking conflicts, caches fixed interior projections, and moves the coach camera back. Earlier samples do not benchmark this patch.

To reproduce a comparable run, start a fresh profile, set a 1280 × 720 viewport, disable adaptive scaling, select Low, Day and Clear, and launch at Mohaddipur. Record the Network panel transfer total including the document and game assets. Check I after 300 active frames. Enter and leave the sedan, drive toward Junction, board, ride, change to Rain, and repeat the street route for 20 minutes. Repeat with each preset and record actual canvas dimensions. Target laptop, hardware WebGL, cold transfer and 20-minute soak are NOT TESTED. The observed cloud samples did not achieve 30 FPS. No matched screenshot archive or video recording was saved. Browser views were inspected directly. The local standalone Chromium executable was missing.

Highest priorities are profiling the target device, safe traffic separation and seating, followed by asset-backed interiors and architecture, stronger validation of civic and travel paths, and expanded daily-life content. All public transport, patrols, shopping and account values in this story are simulations.
