# Gorakhpur Unleashed — implementation status
29 December 2026 · V11 foundation milestone

This is an original single-player city simulator. Status is assessed against the owner’s two master specifications; a working prototype is not equivalent to a finished simulation. V10's audited public Git revision: `9faf3c0bd84d24d40f8502f49df0a1d343400888`. Do not replace the existing engine or expose the owner's private avatar, payment details, credentials or real citizens' private identities.

## Baseline / architectural decisions
- Static HTML, CSS and JavaScript frontend, custom WebGL PBR-style renderer with a CPU fallback, no React/Three.js/WebGPU migration. Node 22 HTTP server with the official MongoDB driver, optional hosted accounts and services. Vercel hosts the front end; Render hosts Node.
- V10 contained 8 story missions, 14 phone apps, four quality presets, fictional shop interiors, vendors, wildlife, vehicle models, mapped routes and local save v2. The renderer was constructing an entire batch of city chunks synchronously. Walkers had no persistent identity, environment time could reset, and story credits were separate from authenticated balances.
- Data snapshot: 15,455 road segments, 137,010 building polygon parts, 155 rail ways, 92 crossings and 231 POIs (manifest counts, not ground-truth counts). OSM snapshot 2026-12-28 21:21 UTC, Google Research Open Buildings 2023 release. Not Google Maps 3D tiles. Kauwa Bagh and Padleganj anchors approximate. Original facades, infrastructure, business hours and animal placements simulated. Existing 8 km **radius** map and 1:5 horizontal compression retained; requested 8×8 km square is a later coordinate/traffic migration, not silently a new map.
- V10 static payload approximately 16.4 MB including all model/map assets. Initial transfer must be measured independently with a clean browser, not inferred from disk usage. Public pack excludes the private avatar.
- 24 licensed GLBs, 12,250,864 bytes, 98,949 stored mesh/pose triangles (not all rendered simultaneously). `dist/assets/models/asset-manifest.json` contains source links, creator, license, measured bytes, counts, SHA256. Retained V10 source license audit in `dist/assets/ATTRIBUTION.txt`; no new downloads or paid credits. CC-BY version unspecified for RoadwayVR source; retain source notices. No unverified Sketchfab or non-redistributable packs.
- No proprietary Google Maps imagery, exact replicas of other games, personal private homes, real financial transfers, or real social-network integration. Offline story wallet distinct from authenticated app balances. Future synchronization requires server validation, a versioned protocol, and user-specific permissions.

## V11 implemented vertical slice
| Feature | Status | Evidence / limit |
| --- | --- | --- |
| Cooperative chunk generation | Tested | Generator slices, time/step budget, cancel distant pending work, retain old meshes during upgrades. Single expensive step may still overrun budget; not background worker or data-tile streaming. |
| Footprint collision / camera | Tested | Use source polygons independent of visible LOD; camera pulls forward when obstructed. Existing road/bridge exception retained. |
| Fixed step movement | Tested | 30 Hz capped physics accumulator; not a full vehicle dynamics solver. |
| Persistent world time | Tested | One game minute per active second; a full day = 24 real minutes. Paused in menus, hidden document and phone. Lighting override does not change city time. Auto weather from simulation time. Train position derives from shared time, not official schedule. |
| Citizen identity / schedule | Tested | 192 fictional deterministic residents, eight districts, routine, age, role, home/work and family identifier. Live nearby walkers can be associated with residents. City-wide activity counts are abstract, not 192 persistent pathfinding agents. |
| NPC dialogue and memory | Tested | Approach visible pedestrian, press E, talk using Hindi/Hinglish/English rule-based intents. Persistent relationship, last contact, bounded conversation history and journal. Not neural inference or voice recognition. |
| Friends and meetup | Tested | Gain trust in conversations spaced by game time; establish friendship; ask to meet, accept in GKP Connect, follow map then E within destination radius, single completion receipt. Expiry uses city time. |
| Story economy | Tested | Shared bounded integer ledger for story missions, purchases, repairs, rides and local delivery; migration preserves local credits. No new real payments or online authority. Existing online/phone wallet stays separate. No inventory/stock production or salary economy yet. |
| JEEVA Life and GKP Connect | Implemented | Phone views profile, schedule counts, journal and receipts; contacts, messages, invitations and destination routing. Existing 14 apps retained. |
| Save migration | Tested | Version 3 on existing local key, legacy credits, bounded schema validation, backup, autosave and pagehide. Local only, not encrypted, not authoritative for online services. |
| Inventory / packaging | Tested | All 24 GLB hashes/counts checked; attribution, new module and manifest in build/offline ZIP. |
| Full visual/device QA | In progress | Existing WebGL lighting/textures and imported models retained. Actual Ryzen 5/8GB FPS and full Android compatibility remain unmeasured. |

## Module registry (functional status, not placeholder modules)
| Module | Status | Scope |
| --- | --- | --- |
| Core | Tested | shared local services |
| Micro | In progress | deterministic intent matcher only; trained 3.2M parameter model not yet available |
| Voice | In progress | retained vendor speech/ambience; full licensed NPC voice model not started |
| Listen | Not started | no microphone access requested |
| Memory, Social, Identity | Tested | bounded persistent records and trust, 192 fictional residents |
| Time, Pulse, Memories | Tested | simulated clock, validated event types, bounded life journal |
| Connect | In progress | NPC contact messages and meetup; calls/SMS and online player integration later |
| LifePath | In progress | fictional player profile age 10–100; no ageing, housing or life progression |
| Career, Education | Not started | existing jobs not a career or school system |
| Economy | In progress | story ledger; no full economic model |
| Business, Family | Not started | family identifier only |
| Digital | In progress | existing 14 phone apps; no independent citizen internet |
| Butterfly | Not started | long-term consequences |
| Reality | In progress | existing shops, vendors, rickshaw, repairs, interiors; more functional objects pending |
| Universe | Not started | construction, ageing, evolving calendar |
| India, Culture | In progress | existing street life and Hindi/Bhojpuri; festivals pending |
| Sense | In progress | existing weather, animal/traffic reactions and player proximity |
| Architect | Not started | property and world editor |
| Optimizer | In progress | chunk budget, LOD, caps, lazy GLBs; worker data parsing and GPU benchmark pending |
| Navigation | In progress | mapped routes and legal one-way direction; full pedestrian and lane networks pending |
| Director, Sports, Health, News, Skills, Emotion | Not started | no dummy UI |
| Law, Justice, Emergency, Civic, Utilities, Disaster, Dispatch | Not started | no artificial wanted stars; planned public services and evidence-based legal simulation are future work |
| Security | In progress | existing backend auth/security tests; bounded local migration, not anti-cheat/cloud security |
| Market | In progress | vendor prices and bargaining retained; no stock, wages or market equilibrium |

## Reproducible verification
`npm test` and `npm run build`. Node mock GPU test measures JS CPU, not hardware render time or real FPS. Baseline V10 43/43 tests: mapped warm-frame median 27.17 ms, p95 471.47 ms, mean 183 draw calls. V11 first test run 49/49: 27.53 ms median, 39.97 ms p95, 169 mean draw calls, max individual generator step 207 ms. Comparisons are approximate: cooperative scheduling changes timing of visible chunk availability. Test includes mapped boot and navigation, GLB texture/size checks, input/security tests, NPC schedules, save migration, relationships, invite expiry, wallet and layout. Final package: 50/50 tests and build passed; 34.30 ms median, 72.03 ms p95, 169 mean draw calls, max step 174 ms. Run-to-run CPU variation is substantial; no claimed device FPS or median-speed improvement.

## Priority backlog / acceptance gates
1. **World foundation continuation:** spatially partition bundled polygons; worker parsing; make each chunk's mesh upload bounded; measure median/p95 and actual transfer bytes, start-to-play, heap and FPS on Ryzen 5/8GB. Resolve square/radius/scale with owner before migration. Add better pedestrian-sidewalk graph, crossings, parking and collision.
2. **One excellent Mohaddipur / Civil Lines slice:** survey or legally usable reference photos and model source files; original detailed architecture matched to verified footprints, more convincing Indian surfaces, varied street vendors; original interiors, no fabricated landmarks. Verify landmark matches and terrain/elevation source. Improve full physical lighting, reflection approximations, animated actors and vehicle rigs. WebGPU only via measured compatible backend; KTX2/Meshopt only with loader+offline conversion. No superficial CSS replacement.
3. **Simulation:** schedule active citizen navigation, home/work/school entry, background aggregate residents, serialized tile state; target 50,000 citizens / 2,000 businesses / 200 interiors only after capacity test. 24-minute day implemented; school 12-minute duration and sleep skip not implemented.
4. **Micro/Connect:** licensed or original training corpus, evaluate small neural model vs deterministic rules (15 MB / 3.2M parameters are targets, not measured). Calls, consent-aware speech, reliable contacts and voice options.
5. **Shared economy:** inventory, actual stock, expenses, salaries, delivery and business simulation, safe migration of separate phone balances. Keep online financial state server-controlled.
6. **Public services, life:** fictional evidence-based police, courts, civic, emergencies, utilities, school, career, family, ageing. Railway station, crossing and train interactions with original or licensed rolling stock and interiors. Property, construction, festivals, sports, dynamic stories.
7. **Release:** world editor, QA / settings, actual install/offline extraction and update, backup/restore, privacy, security, profiling. 50 MB initial download target, 30/60 FPS targets not yet established. Multiplayer only after single-player stable.

### V11.1 browser verification and compatibility follow-up
V11 was played on the live production site in a cloud Chrome session. Mapped-data counts, initial courier checkpoint progression, JEEVA Life profile/activity counts, and GKP Connect screen were visible. The cloud session fell back to CPU rendering and displayed 2–3 FPS on Medium and about 13 FPS on Low (short HUD observations, not target laptop or a controlled benchmark). The CPU renderer visibly simplified textures, characters and vehicles; not a realistic WebGL visual acceptance test. The private avatar fetch was unavailable as expected for the public build.
V11.1 keeps the requested GPU preset, caps effective CPU detail to Low only while adaptive mode is enabled, applies resolution scaling to CPU rendering, caches projected static polygons at a stationary camera, and pauses rendering in settings. Phone icons have visible glyph fallbacks while asynchronously loading artwork, and app navigation resets scroll. Final tests: 51/51 including the CPU fallback cache path; build passed. Mock mapped warm-frame median 38.06 ms, p95 55.53 ms, mean draws 169. Device FPS and GPU visual quality still require actual hardware verification.
