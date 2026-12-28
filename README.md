# Gorakhpur Unleashed — GTA_GORAKHPUR v3
Original open-world city game, not an official GTA title. Public source edition; personal character assets are excluded. The default player model is used when the private animation is absent.

## Run on your laptop
Requires Node 22+. In the project directory:
```sh
npm ci
npm run dev
```
Open http://localhost:3000; the offline game needs no database. Use WASD, F (vehicle), E (mission), C (camera), Shift (boost), Space (jump/brake), M (map), T (phone). Touch controls work on supported mobile browsers. The generic player model is available by default. A private supplied character can optionally be baked locally into avatar.anim using scripts/bake_avatar.py; it is intentionally ignored by Git.

## Phone
CityCircle and PicLoop (fictional social services); QuickBasket (grocery); FoodExpress (food); Rider Hub (delivery work); Orders, Navigator, Wallet, Account. Offline orders, posts and NPC courier jobs persist separately in localStorage. Offline mode is strictly virtual; NPC customer orders complete after 35 seconds. Online accounts use shared posts, likes, player-to-player deliveries, a database-backed phone wallet and a manual cloud progress snapshot. Story-mission wallet stays separate. No real transactions, APIs, real social credentials, photo uploads, or real food orders. Multiplayer driving is not implemented.

## GitHub repository
The public source is hosted at https://github.com/swastikshukla006/GTA_GKP. Personal character assets are never committed to this public repository. Do not publish private assets or credentials.

## MongoDB Atlas
Use your existing gta0gkp cluster. The Atlas owner must enable AI client access if using the connector. Create one application database user with readWrite on **gta_gorakhpur only**, scoped to the desired cluster; use a strong generated password and TLS Atlas SRV connection URI. Add only trusted Render service outbound IP ranges to the Atlas network access list; do **not** open to 0.0.0.0/0. Set URI as a Render secret (not Git, browser JS, or chat). For local development copy .env.example to .env and enter credentials locally. Database connection is lazily established and indexed. Production registrations require an invitation; use a long random code. A live MongoDB replica set is required for the transaction-based wallet state transitions.

Collections: users, sessions (hashed tokens, TTL), posts, orders. Sessions use HttpOnly SameSite cookies, Secure in production; passwords are salted scrypt hashes. JSON request limits, inputs, server-calculated prices, rate limits, ownership checks and atomic transactions protect core flows. Location checks use client-reported game place, not verified anti-cheat. The server has no real payment integration. Rate limiter is in memory (single instance), and the API is not penetration-tested or intended for large public deployment.

## Render
Connect the repository to Render, create a free Node web service in Singapore from render.yaml (or use the settings therein), set secret variables MONGODB_URI and REGISTRATION_INVITE plus ALLOWED_ORIGINS to the exact Vercel preview/production origins. Use the /api/health check; returns 503 if the database is unavailable. Verify successful deploy and database connection. Render free-tier cold starts can delay login.

## Vercel
Connect the same repository to the Vercel project gta-gorakhpur. Keep Deployment Protection on. Run the following with the actual existing Render service URL and commit the resulting vercel.json:
```sh
node scripts/configure-render.mjs https://YOUR-SERVICE.onrender.com
```
Vercel serves dist and forwards /api/* same-origin to Render. No database secret is required on Vercel. With no proxy, phone remains offline. Do not publish private avatar files without permission. Deploy preview first; verify registration and login, two accounts ordering/claiming/delivering, and cancellation/refunds before production. API unit tests: npm test.

## Actual city data import (not bundled)
Current playable city is geographically anchored to 58 public locations but **procedural** with compressed 1:5 distances. The 8km radius contains around 201km². Exact roads, building footprints and terrain were not downloaded (map service timed out). To replace procedural roads and buildings:
1. Obtain an OpenStreetMap Overpass JSON file using scripts/gorakhpur.overpass.txt at https://overpass-turbo.eu/ (export raw data; public service may require splitting large queries). For big datasets, a regional export is more appropriate. Follow service usage rules. Combine split results by way ID.
2. Run `python scripts/import_geo.py data.json` in the project root. This writes dist/geo-data.js, enabling mapped way centerlines, polygon building footprints, and land cover. Heights use OSM height/levels or 6m approximation. OSM geometry is not a complete survey, multipolygon relations and detailed structures are not guaranteed. Retains fictional landmarks/railway/lake as approximate guidepoints, small landmark-access connectors, and simplified traffic.
3. Optional real elevation: obtain an authorized 30m SRTM / DEM GeoTIFF covering the entire extent (USGS EarthExplorer), install rasterio locally and run `python scripts/import_geo.py data.json --dem elevation.tif`. The importer samples raster elevations, converts horizontal/vertical scale, and uses terrain heights for ground and entities. No actual DEM included. Test visual and collision behavior after import.
4. Credit © OpenStreetMap contributors (https://www.openstreetmap.org/copyright, ODbL); preserve attribution, and provide any adapted database under ODbL as required. Respect DEM source terms.

## Checks
`npm test` covers password hashing, validation, pricing and rate limiting. The provided mobile/desktop browser game uses GPU WebGL with CPU renderer fallback. Backend and online integration require active hosted database credentials.
