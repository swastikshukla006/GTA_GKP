# Gorakhpur Unleashed — v5
Original browser open-world game inspired by Gorakhpur, not an official Grand Theft Auto title. The city is stylized, with a compressed 1:5 world covering public geographic anchors in an approximately 8 km radius around Mohaddipur. It is not a survey-accurate map.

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
- The map is a 1:5 compressed playable adaptation, not a real-world navigation system. Google Open Buildings 2023 estimates are not live observations; facades, street furniture, heights and traffic are not photographic or surveyed. No private Google Maps data was downloaded.

Map conversion: prepare an OSM GeoPackage of the 8 km region, using GDAL's OSM driver with access, one-way, width, bridge and railway tags; supply the authorized z13 Open Buildings tiles named x-y.pbf in a directory. Run `python scripts/bundle_world.py local.gpkg tiles dist/assets/world --date <OSM replication timestamp>`. The resulting compressed geographic database is offered under ODbL 1.0.
