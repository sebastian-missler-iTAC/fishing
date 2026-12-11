# Open world: map blueprint

Data: `js/game/map.js` (`MAP`, pure data, validated). Preview: `tools/map.html`. World glue: `js/game/world.js`, terrain and scenery in `js/render/`.

320 x 440 units (x -160..160, z -300..140). +x east, +z south (toward the camera), north is the top.

```
z -300  ^^^^^^^^^^^^^^^^^^^^^ NORTHERN PEAKS (backdrop, unwalkable) ^^^^^^^^^^^^^^^^^^^^^
        ^^  old mine      [Mountain Lake ~~~]==> Skyfall Falls        ^^
z -220  pines        Eagle Bend   hut  plateau h14     |gorge (bend)   ^^
        spring o~~~~~~ Forest River ~~~~~~~~~~~~~~~~~~~~~~+ Mountain River
z -140  stone circle      ===bridge===                    |
        WHISPERING WOODS     mountain road (switchbacks)  |  heron
z  -85  [Forest Lake] lodge                               | (eddy) camp | far bank
z  -20        windmill    VILLAGE  plaza  garage ========bridge========
z    0   pond  bakery  home  town hall  store  tackle     |            | foxes
z   60        inn  cottages     dunes                     |
z   80  cove ... old pier ===== coast road ===== docks ===== river mouth
z   96  ~~~~~~~~~~~~~~~~~~~~~~~~~~~~ OCEAN ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
x       -160          -80           0            80     ~115     160
```

Heights: village 0, forest 1-6, Forest Lake shore 3, plateau 14, falls foot 5.5 (8-unit waterfall), beach 0.4, sea -0.5. Roads and trails stay at or below 18% grade in the validator; only the falls cliff and the peaks are steep.

## Zones

| Zone | Where | Notes |
|---|---|---|
| Driftwood Village | around (0, 0) | plaza, Permit Office, Mira's store, Hook & Reel, Garage, inn, bakery, windmill, home |
| Village Pond | (-38, 20) | free to fish |
| Whispering Woods | z -205..-55 | trails, deer clearing, stone circle |
| Forest Lake | (-100, -85) | Forest Lodge kiosk, sunken rowboat |
| Forest River | spring (-40, -188) to the join at (110, -112) | creek bridge |
| Mountain River | falls (100, -226) to the sea (128, 118) | River Camp kiosk; zones by path fraction: `falls` 0-0.05, `bend` 0.10-0.27 (rapids), `eddy` 0.47-0.60 (calm pools) |
| Mountain Lake plateau | (48, -246) | Mountain Hut kiosk, Eagle Bend, old mine |
| Far Bank Meadows | x 134..160 | fox dens, tide pools |
| Driftwood Beach and Ocean | z 62..96 and beyond | docks, Olsen's boathouse, beach kiosk, old pier and trawler, smugglers' cove; the boat sails the real sea (`docs/boat.md`, deep water south of the atlas to z 330), only the trench is a separate room |

Key coordinates: spawn (-24, -10), plaza/board (0, -2), Permit Office (-10, -26), Mira (20, -17), Hook & Reel (22, 14), Garage (44, -22), Forest Lodge (-68, -90), creek bridge (14, -139), Mountain Hut (30, -216), Skyfall Falls (96, -233), River bridge (116, -20), River Camp (140, -30), docks (-2, 95), old pier (-70, 102).

## Roads and travel

Truck roads (5 wide): `road_plaza`, `road_mountain` (plaza north, creek bridge, five switchbacks, hut), `road_forest`, `road_east` (garage, stone bridge, camp), `road_south`, `road_coast`. Trails (2.5) loop the lakes and follow the rivers; village footpaths and doorstep walks connect the front and back entrances to the road network. Players may cut across open ground.

Eleven small houses fill the gaps at Hearth Lane, North Lane, Market Lane, Baker Lane and Store Yard. Market customers gather near the fish counter, and the map uses separate symbols for fish sales and Hook & Reel. Paths marked `courtyard` dress approaches and yards while the existing through-streets keep their villager and cyclist centrelines. Run `node tools/entrance-check.mjs` after moving a building or a path to verify entrance connectivity and village wall clearance.

Walk 6.5 u/s; the game uses bike x1.6 and truck x2.25 everywhere (the plan said more, play-testing halved it). Targets met: village to ocean 17 s on foot, village to the Mountain Hut about 50 s walking, 14 s by truck (accepted; no switchback removed). On trails the bike beats the truck, a reason to own both.

## Data notes for the renderer

- Regions are checked in order, first match wins; `meadows` is the full-map fallback.
- Rivers carry `surfaceAt` (height per path point, only falling); the creek ends at the river's height at the join.
- Piers (`kind: "pier"`) sit over water on purpose; every other building is on dry land (validated).
- Pads apply after peaks; `fallsGorge` comes after `plateau` so it cuts the cliff.
- Forest polygons are organic outlines that keep a margin around roads, trails, water, buildings and POIs; woods crossed by a road, creek or trail are one polygon per side. Forest `density` is trees per 100 u2 (about 1,000 trees), which needs instancing and distance culling.

## Decisions

- Bike 700 coins right after the Forest Lake permit; truck 95,000 after the Sea Shore permit.
- Kiosks buy at 90% (`KIOSK_RATE`) and sell local bait; Hook & Reel buys no fish; village shops pay full price, so driving the truck cooler home pays off.
- The old map's saves (v11 and older) are not migrated; New Game is required.
- The home interior, the trench and the mine sit at coordinates far outside the map.
