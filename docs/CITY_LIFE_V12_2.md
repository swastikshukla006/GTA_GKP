# V12.2 — city activity, transport and JEEVA update

## Implemented
- Real mapped connectivity: vehicle route filtering excludes pedestrian paths and wrong-way edges; route snapping tries alternate nearby legal nodes. NPC and hired vehicles use lane offsets, braking, crossing checks, and smooth orientation. Connected road fallback is explicitly approximate. Added nearby entry/exit button, 9 m range, distinct starter vehicle bays, safe exit checks, camera reset and seat poses.
- Existing 8 km radius data and infrastructure preserved: mapped roads, terrain, building polygons, rail lines, bridges/underpass and under-flyover market. No new mapping dataset or image-derived Google Maps assets downloaded. Existing map credits remain intact.
- Activity positions are chosen on clear accessible land around the public anchor or near an actual mapped road, checked against buildings, water and vendor props. Public park polygons now expose activities. Simulated neighbourhood activities are only added in appropriate developed chunks; never fill water/fields with random buildings.
- Syed Modi Railway Stadium corrected to OSM way 204122929 (26.75138, 83.39669); Cassia public location anchor (26.77421, 83.38265); approximate Geeta Vatika anchor. Madhuban Park remains approximate, pending verified precise location. Fictional colony residence is not the user's private address, and is not a real mill/house reconstruction.
- Activities: prayer, park relaxation, cricket practice, food and drinks, tobacco-free paan, help a resident in need, zoo visit, guest house rest, simulated dealership rentals, opening hours, local story-credit purchases, safe water-only boating at Nauka Vihar. Cassia/Cafe original themed interior, not real business layout. Public activity geometry and menus are simplified; cricket is a short practice animation rather than a full match.
- Short original procedural eating, drinking, prayer, cricket, seated and vehicle-entry poses; auto offers when an existing nearby auto stops while player waits close to a road; optional local Hindi voice. Existing licensed models and approved dialogue audio preserved.
- JEEVA persistent local clock/calendar, life stats, scheduled occupations and local walking targets, opening hours, story ledger, bank, simulated game PIN lockout, virtual ATM/deposit/withdraw/pay, fictional story calls and local civic/cybercrime reports. Calls from an imagined MP office are explicitly fictional, not real calls or an imitation of a real person. Local bank and reports are not real secure banking/police services.
- GKP Phone: new Calls, GKP Pay, CityNet screens; camera, online account/social/food and delivery features preserved. The story bank is separate from the existing server wallet.
- Existing mapped-building silhouettes retained even on CPU renderer; near storefront/plinth/grille/colony frontage detail added, with existing PBR material atlas and streaming. No exact facade survey or new photogrammetric assets. 
- Service worker cache version updated; no database schema or hosting credential changes.

## Geographic sources
- OpenStreetMap contributors, ODbL: https://www.openstreetmap.org/copyright ; stadium https://www.openstreetmap.org/way/204122929
- District tourism references: https://gorakhpur.nic.in/places-of-interest/
- Cassia and Geeta Vatika public listing locations; approximate anchor where noted.
- Ramgarh Tal protected wetland and boating references: https://moef.gov.in/uploads/2019/09/Raamgarh-Taal_UP.pdf ; https://steller.co/p/ramgarh-tal-boating-4EbHUcqGb4T2hApJWYqcP8g

## Verification
Run `node --test server/city-life.test.mjs server/infrastructure.test.mjs server/world-scale.test.mjs`. 
The compatibility harness tests camera, vehicle button/key, mapped legal route, safe activity anchor, walkable original restaurant, mapped-water boat launch and docking, railway coach and flight controls, CPU and WebGL stubs, and local persistence/economy. It is not an actual laptop GPU FPS benchmark. Some large GLB files are absent from the local partial checkout; existing repository blobs remain unchanged.

## Outstanding
Exact Madhuban Park footprint and private-house reference, full real building facade modelling, bespoke rigs for all Indian characters/vehicles/food, complete zoo habitats and full sports/hotel gameplay, detailed interior replicas and real route updates remain asset/data-dependent. The algorithmic JEEVA core is not the future trained JEEVA Micro neural model. The simulated city is not a perfectly faithful real-time Gorakhpur replica.
