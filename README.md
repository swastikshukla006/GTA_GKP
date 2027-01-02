# Gorakhpur Unleashed — V13.0.1

[Play the V13 preview](https://gta-gorakhpur.vercel.app/play.html) · [Controls, tests, map register, limitations and rollback](docs/v13/README.md)
The 25 km² metric city core connects to the original regional roads within about 8 km of Mohaddipur. Locations, public interiors and schedules include fictional approximations.

## Play and install
- Hosted frontend: https://gta-gorakhpur.vercel.app (protected owner deployment).
- Open the home page, choose **Launch game**, or go to /play.html. WASD moves/drives, F enters/exits a vehicle, E interacts, C changes camera, M opens map, T opens phone. Touch controls are included.
- **Settings & downloads** offers Low/Medium/High/Ultra render scale, draw distance and detail, day/night and weather, FPS display, PWA browser installation, and a downloadable offline ZIP. Extract the ZIP and use START_GAME.bat on Windows with Node.js 22+, or run node start-game.mjs. The offline edition has single-player gameplay and local saves/settings; online phone services require the hosted backend.
- The game contains a custom WebGL renderer with a CPU fallback. Lighting, terrain, street details and wet surface appearance are procedural approximations. It is not a full PBR/HDRI/WebGPU renderer. Imported road/building/DEM data can be provided using scripts/import_geo.py (license/attribution required); bundled default is the stylized city.
- The private animated player model is only on the protected owner deployment, not this public repository or the downloaded ZIP. The generic avatar is used if the optional assets/avatar.anim file is unavailable.

## Development
Node.js 22+:
```
npm ci
npm test
npm run build
npm run dev
```
Open http://localhost:3000. Without a MongoDB URI the offline game still works. Environment values must stay in .env or the hosting platform's secret storage. Never commit credentials.
The frontend uses native HTML/CSS/JS, WebGL and a service worker. The existing Node.js HTTP API and MongoDB driver are retained for compatibility.

## Online accounts and phone
The portal supports registration via invitation, login, logout, profiles, password changes, and a one-use random recovery code generated after confirming the current password. The recovery code must be saved securely; no mail service is configured. Changing/resetting a password revokes other sessions; a reset consumes the recovery code. Online simulated social posts, grocery/food orders, rider jobs, balances and cloud saves use the same account/session. These are fictional apps and virtual currency, not integrations with real service providers.

## Administrator access
The same login is used for admins; authorization is always enforced on the server. An Atlas project owner must explicitly assign role: "admin" to an existing verified user document. Never allow sign-up or client-side forms to set roles. The admin page shows recent users/posts, totals, account enable/disable and post moderation. Disabling accounts revokes their sessions. Admin users cannot disable other admins or themselves. Do not make a public first-user-admin mechanism.

## Deploy
- Render: GTA_GKP (main branch automatically deploys); backend https://gta-gkp.onrender.com. Set MONGODB_URI, MONGODB_DB=gta_gorakhpur, REGISTRATION_INVITE, NODE_ENV=production and ALLOWED_ORIGINS to the trusted frontend origins. The Atlas application account should have readWrite only on gta_gorakhpur, with service IP allowlisting. Transactions need an Atlas replica set.
- Vercel: static dist folder; /api/* proxies to Render via vercel.json. No database secret on Vercel. The original private character requires a protected, owner-only asset deployment; do not commit to this public repo or relax deployment protection.
- API health: GET /api/health. Anonymous /api/me, /api/state and /api/admin/overview are rejected. Test npm test and npm run build before deployment.

Privacy/security: passwords use salted scrypt, random opaque server-side sessions are hashed in the database and use Secure, HttpOnly, SameSite cookies in production, rate limiting and JSON validation; the API checks trusted origins for writes. Recovery tokens are random and hashed at rest. User/admin permissions are enforced on each protected route. HTTPS supplied by Render and Vercel. No real financial transactions.

## Version 5 additions
- Settings → Real map data can download an OpenStreetMap Overpass JSON extract for the 8 km region (the browser contacts the public map endpoint only at user request), or import a downloaded extract. The data is stored in IndexedDB on the device; the baseline stylized map remains available. Real geometry includes road ways, mapped building footprints, named public POIs, rail ways and tagged railway level crossings. Building heights come from map tags where present; otherwise estimated. Terrain DEM remains optional using the Python importer; detailed photorealistic facades and interiors are not included. The public map source is OpenStreetMap, ODbL: https://www.openstreetmap.org/copyright. The public store locator identifies the SMART Bazaar Mohaddipur pin: https://stores.reliancesmartbazaar.com/reliance-smart-bazaar-hypermarket-mohhadipur-crossing-gorakhpur-280157/Photos-Videos.
- Settings can manage graphics and map. Phone: friend requests (mutual acceptance), contacts, unique in-game usernames only (no real social integration), local game screenshot camera, authenticated bug reports and admin moderation.
- Hindi NPC dialogue and train crossing reactions are simulated. Traffic is fictional AI, not real-time surveillance or live vehicle data.
- HDR-inspired filmic color grading is an SDR rendering approximation, not a hardware HDR output or photorealistic HDRI pipeline.
- Story cheat codes: GKP500, GKPTURBO, GKPHOME (offline only). Environment: GKP DAY, GKP NIGHT, GKP RAIN, GKP CLEAR.
- A donation QR must be supplied by its authorized owner; no QR, payment details or real payment processing are bundled.

Version 5.1: the game start screen offers Load Real Map; social identity uses only the registered game username. Real-map data is never represented as bundled or loaded without a successful import. Donation details pending a privacy-preserving QR from the owner.

## Version 6 — Indian Streets graphics upgrade (28 December 2026)

The original game engine now renders a GGX/Schlick physically based approximation with procedural high-dynamic-range sky and ground radiance, solar colour, normal-mapped PBR assets, soft directional shadow-map PCF, atmospheric fog, cloud motion, wet-asphalt specular highlights, tone mapping, night sign/window/street/vehicle lighting, and screen-space edge smoothing and bloom. The output is SDR. No photographic HDRI, SSAO, screen-space reflections, or WebGPU backend is shipped.

Nine self-contained, optimized GLB assets are in `dist/assets/models`: Indian sedan, auto-rickshaw, bus, motorcycle, Indian building, delivery van, and Poly Haven utility box, street lamp, roller shutter. The source scans retain 1024px diffuse textures; Poly Haven props retain 512px base colour, normal and metallic/roughness textures. Blender conversion is reproducible through `scripts/convert_assets.py` with the original licensed FBX/GLB files. The GLBs total about 6.9 MiB, loaded two at a time on demand, with a distant procedural LOD. The sedan has three verified separate wheel meshes; other wheel geometry is fused in the scan and deliberately left intact. Driving uses a model-specific wheelbase, steering angle, acceleration, braking and maximum speed; NPC lane-following includes simulated stopping distance and rail-crossing reaction. Lights are original overlays, not fully editable vehicle interiors.

Mapped buildings preserve their footprint geometry with additional estimated façade detail; the Indian building asset replaces selected generic buildings in the stylized fallback only. Shop signs are generated locally and describe fictional shops. A new shared-model draw path uses ANGLE_instanced_arrays where supported; the ordinary WebGL draw path and CPU renderer remain available. Distance-based vehicle LOD, frustum culling, chunk generation budget, bounded cache, adjustable render distance and resolution, and adaptive resolution help support integrated GPUs. Low disables the shadow map and postprocessing, Medium uses 512px shadows, High uses 1024px and Ultra 1536px.

See [complete asset attribution](dist/assets/ATTRIBUTION.txt), including CC-BY source notices, MIT license, CC0 source metadata and excluded repositories. RoadwayVR CC-BY version is unspecified by their README; authorship and adaptation are credited directly. Mint and Tevy external catalogs were reviewed but not bundled. The real 8 km OpenStreetMap extract is still loaded/imported on demand, not packaged, and no imagery or proprietary 3D city data is scraped. Buildings, landmarks and terrain are not surveyed photorealistic replicas. The private player model remains excluded from the public repository and offline download.

Verification: `npm test` checks the nine GLB files, texture references, asset budgets, map conversion, API security utilities, and a mocked browser/GPU gameplay/render smoke test; `npm run build` verifies the deployment layout. The shader sources were independently compiled and linked using Mesa OpenGL ES, including the instanced shader variant. A real hardware/browser FPS benchmark remains required.

## v7 — Real City and GKP OS

- Bundled geographic snapshot now loads automatically, including in the offline ZIP. No external map request is needed to start.
- OSM road/rail snapshot dated 2026-12-28T21:21:02Z (Geofabrik Central Zone); open Google Research Open Buildings 2023 building-footprint parts, modeled heights, mapped water/land cover and crossings. See `dist/assets/world/manifest.json` for exact counts and `dist/assets/ATTRIBUTION.txt` for licensing.
- A* road-network routing respects mapped one-way direction for vehicles; routes snap to real mapped streets and no fictional connector is inserted. Disconnected routes are reported, not drawn as straight routes.
- GKP OS uses the supplied branding and 14 app icons, persistent dark/light/system theme, location and virtual-wallet widgets, and additional repeatable NPC delivery requests. All shared balances/account actions stay server-side.
- Simulated left-hand traffic, more pedestrians, roadside vendors, trees, rooftop details, and Hindi conversations. Models and PBR rendering from v6 remain available. Use Low or Medium for integrated GPUs.
- The map is a metre-scale playable adaptation, not a real-world navigation system. The bundled data remains stored at 1:5 for compatibility and is expanded at runtime. Google Open Buildings 2023 estimates are not live observations; facades, street furniture, heights and traffic are not photographic or surveyed. No private Google Maps data was downloaded.

Map conversion: prepare an OSM GeoPackage of the 8 km region, using GDAL's OSM driver with access, one-way, width, bridge and railway tags; supply the authorized z13 Open Buildings tiles named x-y.pbf in a directory. Run `python scripts/bundle_world.py local.gpkg tiles dist/assets/world --date <OSM replication timestamp>`. The resulting compressed geographic database is offered under ODbL 1.0.

## v8 — Project Realism (29 December 2026)

- The bundled real geographic map is now rendered using a new indexed-by-footprint architecture system. It retains building outlines; version 12 renders mapped and estimated heights in metres. **36 curated architectural profiles** attach to existing source polygons (24 exact named footprints, 12 proximity-based interpretations); the other mapped buildings use deterministic residential, railway-colony, commercial and civic styles. Names and approximate positions do not imply surveyed building identity.
- Each polygon gets distance-based façade geometry, slabs, window frames and glazing, balconies, roller shutter surfaces, trim, awnings, parapets and roofs; specific landmark styles include temple spires, a planetarium dome, rail-station styling, retail glazing and campus/heritage finishes. Some landmarks receive bilingual signs. Real footprint geometry comes from the V7 dataset, not Google Maps imagery. The curated registry is reproducible with `python scripts/curate_landmarks.py`.
- A single original 512×256 procedural atlas supplies albedo, relief normal, ambient-occlusion/roughness/metallic maps. On Low, distant footprints use simple textured geometry; nearby Medium/High buildings gain detail. Chunk meshes are bounded and recycled. The renderer still uses WebGL PBR with an existing CPU fallback, not WebGPU or hardware HDR.
- Public recreation areas receive bench/lighting details on clear land; main-road shoulders have curb/drain detail. NPCs now use rounded body geometry and shared animated walking poses. A generated non-recorded 9.4-second city ambience loop is opt-out in graphics settings.
- In-game public retail frontages support a simulated, walkable fictional shop interior in WebGL. Press E near a shop during 08:00–22:00 game hours; walk to the counter and press E for story-mode purchasing, or return to the entrance and press E to exit. The shop stock, interiors and hours are fictional and are not affiliated with named businesses. Online economy remains server-controlled; purchases use local story credits only and are disabled online.
- The offline ZIP includes the architecture registry, material generator, ambience asset and map pack. Private avatar and personal details remain excluded.
- Tests cover the exact curated footprint keys, material atlas channels, LOD geometry, both map modes, routes, scene startup and shop interaction. Real GLSL ES shader compile/link was also checked with Mesa llvmpipe. A live browser visual inspection and measured FPS on the owner's physical GPU are still required.

Further work: authorized reference photos, surveys and models are needed for exact façades, interiors, architectural dimensions and terrain. Modelled geometry, signage and simulated traffic are not a photographic digital twin or live geographic service.

## v9 — Living City (29 December 2026)

- Geographic vegetation and neighbourhood ecology are generated deterministically from all mapped building polygons, roads, railways and water/landcover. No additional invented building footprints. Market, residential, park, forest, agricultural, lakeside and open-land environments use different species and scenery.
- Vegetation, planters, benches, market stalls, crates, bins and walls use original 3D geometry with chunk/LOD budgets. Utility poles are placed along mapped road ways only in clear areas; sagging lines connect paired poles and omit obstructed spans.
- Six original animal silhouettes (dog, cat, rat, pigeon, crow, cow) use shared pose meshes, local movement and proximity reactions; birds take flight near players. Wildlife density is graphics-preset dependent, with no wildlife simulation in CPU fallback. These are simulated ecosystems, not surveys of real animal or infrastructure locations.
- The map draws real footprint outlines at detail zoom and real landcover polygons. Public map landmark selections show licensed, locally bundled real-world reference photos for Gorakhnath Mandir and Gorakhpur Junction. Roof details are photograph-inspired approximations constrained to mapped roofs, not photogrammetry. See `dist/assets/ATTRIBUTION.txt`.
- Offline ZIP includes the new renderer module and photos. Private personal avatar is not included in Git or offline packaging.


## V10 — Indian street life (29 December 2026)
- 15 CC0 GLBs from Mint, Poly Haven, Kenney and Quaternius, converted with original texture maps (256px budget), mesh simplification, and baked cow/dog pose animations. See `dist/assets/ATTRIBUTION.txt` for source-by-source attribution and excluded sources.
- 18 original vendor categories with fictional menus, schedules, prices and Hindi/Bhojpuri lines; plus electric rickshaw hire. Press V (or STREET on mobile) near a vendor, repair stall or animal. E remains the general interaction key. Buy, bargain, service vehicles, accept delivery missions and take rides along the mapped road network. Story cash/rewards are local, independent of authenticated phone balances.
- Deterministic roadway-relative placements, clearance against building polygons, rail and water, neighbourhood-specific vendors, crowd and rain schedules, signal-controlled traffic, speed humps, storefront lights, street furniture. Twelve animal types use local movement, feeding, sleeping and threat reactions. Cow/dog use sampled animated CC0 poses; pig uses a licensed stationary model and other wildlife uses original approximations. This is not photorealistic skeletal simulation.
- Uses the retained 28 Dec 2026 OSM snapshot and Google Open Buildings 2023 footprints, not Google Maps imagery. Mohaddipur, Civil Lines, Golghar, station and public landmark anchors are sourced from the map; Kauwa Bagh and Padleganj anchor placements are approximate. Individual vendors, signals, infrastructure and street props are generated, not field-verified.
- Low/Medium/High/Ultra and adjustable pedestrian, vehicle, wildlife and prop density; chunk culling, capped street model counts and lazy GLB loading. WebGL PBR-style existing renderer with software fallback, not WebGPU; no KTX2 loader. Full physical HDRI, exact building facades, interiors, photorealistic wildlife and real-device FPS remain unverified.
- License and asset checks, layout clearances, mapped routing, interaction logic and mocked WebGL scene tests: `npm test`. Mock renderer timings are CPU test measurements, not real GPU FPS. No credentials or private player avatar in Git or the public download.

## V11 — JEEVA foundation
- Original JEEVA local simulation: persistent 24-minute game day, fictional resident identities and routines, contact memories, friendship and time-limited meetup missions, local transaction receipts. Approach a pedestrian and press E; use the GKP Connect and JEEVA Life phone apps. Dialogue is lightweight rule-based Hindi/Hinglish/English, not a trained language model.
- Incremental chunk construction, collision independent of visible detail, fixed-step movement and camera obstruction handling retain the V10 assets and controls. Clock and story ledger migrate from the previous local save; online balance remains separate. Forced day/night settings are lighting previews only.
- Reproducible asset inventory: `python scripts/asset_inventory.py`; `npm test`; `npm run build`. See [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) for verified scope, measurements and priority backlog.


## V12 — geographic scale, model integration, movement and rail audit

- The geographic dataset (15,455 road ways, 137,010 building outlines, 155 railway lines, 92 crossings) is expanded from compact source coordinates to one game unit per metre. Heights were already measured or estimated in metres. Existing saves migrate exactly once; source dates, estimates and attribution remain visible. No private Google Maps imagery or building data were extracted.
- 13 distinct licensed CC0 models have been added as 19 renderer-compatible GLBs (1,892,176 bytes). Imported buildings fit only eligible mapped polygons, not invented building locations. Named landmarks retain curated architectural interpretations. The asset catalog records all 66 archive entries; imported files are distinct from archived candidates. See `dist/assets/models/library-models.json` and `library-catalog.json`.
- Metre-scale player/vehicle proportions, camera-relative walking, eased facing and vehicle steering, orbit/zoom and first-person/bonnet view. Pedestrians and traffic use local road paths, avoid prohibited road classes, respect mapped one-way tags, slow at market hazards and crossings, and render interpolated poses. These are simplified rules, not a complete simulation of Indian traffic laws or a surveyed sidewalk network.
- Train consists stay together on connected mapped track. Crossing closures consider every coach, not just the head. A story wallet restart now resets the actual ledger and mission-award IDs. Delivery completion and duplicate payout checks remain tested.
- The existing phone, JEEVA residents, local vendor interactions, shop interiors, street furniture, wildlife, account and API systems remain in place. No new surveyed facade, licensed fully rigged character, functional train interior, aircraft cabin/flight simulator or airport terminal interior is claimed. Airport mission remains a geographic check-in.
- Regression tests cover the new coordinate migration, model fit, camera direction and train consistency, plus existing game/GLB/routing/auth and street interactions. The mocked WebGL scene submitted a licensed GLB and produced 13 eligible model placements; a test run measured median 18.79 ms / p95 25.24 ms CPU frame time with 123 average draw calls. These are mocked CPU timings, not a physical GPU benchmark or verified laptop FPS.

- V12.0.1: all four owner-approved generated Hindi dialogue recordings now play at their matching events; browser Hindi speech is a fallback. The compatibility renderer caches stationary ground rasterization, and crossing occupancy is indexed once per simulation step.
