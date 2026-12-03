# Open world — map blueprint (Phase 0)

Data: `js/game/map.js` (`MAP`, pure data). Preview: `tools/map.html`. Nothing in the running game reads it yet.

## Overview

320 × 440 units (x −160…160, z −300…140). +x east, +z south (toward the camera), north is the top. The old map was ~52 × 42.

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

Heights: village 0, forest 1–6 (rolling hills), Forest Lake shore 3, plateau 14, falls foot 5.5 (8-unit waterfall), beach 0.4, sea −0.5. All roads and trails stay ≤ 18 % grade in the validator; only the cliff at the falls and the peaks are steep.

## Zones

| Zone | Where | What you see / mood | Landmarks |
|---|---|---|---|
| Driftwood Village | around (0, 0), ~130 × 110 | Flat, warm, lived-in. Cobbled 18 × 18 plaza ringed by a road, flowerbeds, lamps; cottages spread along footpaths. | Notice board (Nell), Permit Office (town hall, N of plaza), Mira's store, Hook & Reel, Garage, inn, bakery, windmill on a knoll (W), Village Pond (W) |
| Village Pond | (−38, 20), ~15 across | Reeds, lilies, a bench, Grandpa Abe's tall tales. Free to fish (old `lake`). | Pond shore, Wren nearby |
| Whispering Woods | z −205…−55 | Oak/birch/pine, dappled light, rolling hills, fireflies at night. Long winding trails. | Deer clearing, stone circle, hollow stump, owl hollow |
| Forest Lake | (−100, −85), ~44 × 32 | Still dark water in a pine bowl, a timber lodge on the east shore, trail loop all around. | Forest Lodge kiosk, lake ridge viewpoint, sunken rowboat |
| Forest River | spring (−40, −188) → joins at (110, −112), ~4.5 wide, 175 long | Shallow meandering creek, mossy stones, two bridges. | Spring, creek bridge, troll nook, creek-mouth footbridge |
| Mountain River | falls (100, −226) → sea (128, 118), ~8 wide, 355 long | East strip. Gorge with white-water rapids under the falls, calm pools by the camp, wide mouth on the beach. | Plunge pool, rapids (`bend`), calm pools (`eddy`), stone bridge, River Camp |
| Mountain Lake plateau | (48, −246), lake ~45 × 32 | Cool, clear, alpine; pines, boulders, marmots, snow on the peaks behind. | Mountain Hut kiosk, top of the falls, Eagle Bend lookout, old mine |
| Far Bank Meadows | x 134…160 | Quiet grassland on the river's east bank, low hills. | Fox dens, trail to the tide pools |
| Driftwood Beach | z 62…96 | Dunes, driftwood, umbrellas, a coast road along the whole shore. | Docks + Olsen's boathouse, beach kiosk, old storm pier + trawler, dune top, smugglers' cove |
| Ocean | z > ~95 | Old `sea` location. Offshore and Deep Trench stay separate rooms. | — |

River zones (fraction of path): `falls` 0–0.05 (plunge pool), `bend` 0.10–0.27 (gorge rapids, ~60 units), `eddy` 0.47–0.60 (calm pools around the bridge and camp, ~46 units).

## Coordinates (key places)

| Place | x, z | Place | x, z |
|---|---|---|---|
| Spawn (home door) | −24, −10 | Forest Lodge | −68, −90 |
| Plaza / board | 0, −2 | Creek bridge | 14, −139 |
| Permit Office | −10, −26 | Mountain Hut | 30, −216 |
| Mira's store | 20, −17 | Skyfall Falls | 96, −233 |
| Hook & Reel | 22, 14 | River bridge | 116, −20 |
| Garage | 44, −22 | River Camp | 140, −30 |
| Village Pond | −38, 20 | Docks / Olsen | −2, 95 / 6, 86 |
| Windmill | −48, −40 | Old pier / trawler | −70, 102 / −70, 110 |

## Road network

Truck roads (5 wide): `road_plaza` (ring, 72), `road_mountain` (plaza N → creek bridge → 5 switchbacks → hut, 316), `road_forest` (plaza W → lodge, 119), `road_east` (plaza E → garage → stone bridge → camp, 129), `road_south` (plaza S → dunes → beach, 96), `road_coast` (old pier → docks → river mouth, 203).

Trails (2.5): forest lake loop (208), woods trail lake → stone circle → spring (143), spring trail to the mine (74), creek trail (94), river west bank north to the falls (202) and south to the mouth (95), east bank (107), mountain lake shores (112 + 63), cove trail (50). Village footpaths (1.8) reach every door.

Travel times along the network (shortest path; walk 6.5 u/s, bike ×2.2 everywhere, truck ×3.5 on roads and ×1.6 on trails; after play-testing the game uses bike ×1.6 and truck ×2.25 everywhere, so the bike and truck columns below are optimistic). Players may also cut across open ground.

| Route | Length | Walk | Bike | Truck |
|---|---|---|---|---|
| Plaza → Docks | 109 | 17 s | 8 s | 5 s |
| Spawn → Docks | 147 | 23 s | 10 s | 8 s |
| Plaza → Village Pond | 46 | 7 s | 3 s | 3 s |
| Plaza → Forest Lake lodge | 123 | 19 s | 9 s | 6 s |
| Plaza → River bridge | 109 | 17 s | 8 s | 5 s |
| Plaza → River Camp | 129 | 20 s | 9 s | 6 s |
| Plaza → Creek bridge | 143 | 22 s | 10 s | 6 s |
| Plaza → Mountain Hut | 322 | 49 s | 22 s | 14 s |
| Spawn → Mountain Hut | 352 | 54 s | 25 s | 17 s |
| Forest Lake → River Camp | 288 | 44 s | 20 s | 13 s |
| Forest Lake → Mountain Hut (woods trail) | 403 | 62 s | 28 s | 21 s |
| River Camp → Falls foot (west-bank trail) | 235 | 36 s | 16 s | 21 s |
| Mountain Hut → Docks | 466 | 72 s | 33 s | 21 s |
| Docks → Old pier | 96 | 15 s | 7 s | 6 s |

Targets met: village → ocean 17 s walk; village → Mountain Lake 49 s walk / 22 s bike / 14 s truck (the 14 s truck time to the Mountain Hut is accepted; no switchback is removed). On trails the bike beats the truck, which is a nice reason to own both.

## NPCs

| Who | Role | Works at |
|---|---|---|
| Mira | General store: sells fish, bags | Store |
| Nell | Notice board: orders, rumours | Plaza |
| Captain Olsen | Boat seller, sails offshore | Boathouse / docks |
| Wren | Guide and tour | Pond path |
| Agnes | Permit clerk | Permit Office |
| Finn | Hook & Reel: rods, reels, lines, bait | Tackle shop |
| Rosa | Mechanic: bike, truck | Garage |
| Birch / Tomas / Ingrid / Kai | Kiosk keepers | Lodge / River Camp / Mountain Hut / Beach Kiosk |
| Pip, Martha, Otto | Baker, innkeeper, miller | Bakery, inn, windmill |
| Grandpa Abe, Juniper, Toby, Elsie, Rowan, Gus, Hazel | Fisherman, gardener, kid, painter, birdwatcher, old sailor, ranger | Pond, plaza, pond edge, dune top, deer clearing, old pier, lake trail |

21 characters in total, each with a `home` and a `work` point for a later day schedule.

## Shops and kiosks (draft)

- **Permit Office** — fishing permits (progression), a wall map of the waters, later the legend rumours could move here.
- **Mira's General Store** — buys fish at full price, sells bag upgrades, snacks/consumables. Any village shop pays full price.
- **Hook & Reel** — rods, reels, lines and bait (the gear tiers move here from Mira).
- **Garage** — bike (cheap, 700 coins, buyable right after the Forest Lake permit) and later the truck (12,000, buyable after the Sea permit); paint colours as a coin sink.
- **Kiosks** (lodge, camp, hut, beach) — buy fish at 90% of the price so you can sell on the spot with a full bag, sell the bait that fits their water; each keeper gives tips about local fish. Driving the truck cooler back to the village (full price) still pays off.

## Prices (balanced by `tools/progression-sim.mjs`, see `docs/balance.md`)

| Permit | Price | | Vehicle | Price |
|---|---|---|---|---|
| Village Pond | free | | Bike | 700 (buyable right after the Forest Lake permit; the sim buys it with the Mountain Lake) |
| Forest Lake | 300 | | Truck | 12,000 (buyable after the Sea permit; the sim buys it right after the boat) |
| Mountain River | 500 | | Boat (Olsen) | 14,000 |
| Forest River | 1,150 | | | |
| Mountain Lake | 2,000 | | | |
| Sea Shore | 4,800 | | | |

## Secret spots (11)

| Id | Where | Idea |
|---|---|---|
| `secret_falls_cave` | behind Skyfall Falls | Walk through the curtain of water into a glittering cave with an old angler's journal. |
| `secret_hollow_stump` | woods, off the woods trail | A hollow stump you can reach into: a stash left by a squirrel (and a lost lure). |
| `secret_troll_nook` | under the creek bridge | A nook under the planks with a tiny "troll toll" coin jar. |
| `secret_treasure_dig` | dunes W of the docks | The X from a treasure map fished out of a bottle; dig here. |
| `secret_smugglers_cove` | far west beach | A hidden cove past the coastal pines with a wrecked rowboat and a crate. |
| `secret_stone_circle` | deep woods | Mossy standing stones; something happens here at full moon. |
| `secret_old_mine` | foot of the western shoulder | A boarded-up mine entrance, cool air and a glint of ore. |
| `secret_sunken_boat` | Forest Lake NW shallows | A rowboat visible under the surface from a half-hidden jetty. |
| `secret_tidepools` | east coast, past the far bank | A hermit's tide pools with crabs and starfish; a note for the bottle-letter chain. |
| `secret_fairy_ring` | birch copse W of the windmill | A mushroom ring that glows at night. |
| `secret_owl_hollow` | off a mountain-road switchback | An old owl in a hollow oak who hoots the time. |

Status (Phase 8): all 11 are live. Each has a hidden interaction (E within 2.3 units, a glint within 4), a prop from `makeSecretProp`, and a reward in `SECRETS` (coins, a keepsake on the house shelf or a letter). `secret_treasure_dig` stays "disturbed ground" until `robin_dune_chart` is found. Found spots appear on the map. Clue sources (letters, villagers, kiosk keepers) are listed in `js/game/letters.js`, `js/game/life.js` and `js/game/clues.js`.

Plus 5 viewpoints (Eagle Bend, top of the falls, Spray Rock, lake ridge, dune top) and 4 wildlife spots (deer, heron, marmots, foxes).

## Data notes for the renderer

- Regions are checked in order, first match wins; `meadows` is the full-map fallback.
- Rivers carry `surfaceAt` (height per path point, only falling); the creek ends at the river's height at the join.
- Piers (`kind: "pier"`) sit over water on purpose; every other building is on dry land (validated).
- Pads are applied after peaks; `fallsGorge` comes after `plateau` so it cuts the cliff.
- Forest polygons are organic outlines (10–28 vertices) that keep a clear margin around roads, trails, water, buildings and POIs and leave glades; woods crossed by a road, creek or trail are one polygon per side (`woods_central`, `woods_creek_north`, `woods_creek_south`, `woods_west`, `woods_lakeside`, `woods_west_south`). Region polygons follow river banks, the forest edge, the coast and the plateau, with `meadows` as the full-map fallback.
- Forest `density` ≈ trees per 100 u² (~1,000 trees in total, before skipping water and roads): needs instancing and distance culling.

## Decisions

- **Bike is cheap and early:** 700 coins, buyable right after the Forest Lake permit, so the long Forest River and Mountain Lake legs are not a slog. The balance sim buys it after the Mountain Lake permit (about 44 min in), because it cannot pay for it earlier without delaying the permits. The truck (12,000) is buyable after the Sea permit; the sim buys it right after the boat.
- **Kiosks buy fish at 90% of the price** (`KIOSK_RATE`, user decision; first draft said 75%) and sell local bait. Hook & Reel buys no fish. Mira's store (and any village shop) pays full price, so driving the truck cooler back to the village pays off.
- **No save migration:** old saves are not mapped to the new permits. A New Game is required; v11 and older saves show as incompatible.
- **Truck time accepted:** 14 s from the village to the Mountain Hut is fine; no switchback is removed.

## Concerns and open questions

1. **Coordinate clash with the existing rooms.** The home interior (−150, −150) sits inside the new Whispering Woods and the offshore deck (0, 80) on the new beach. Both must move far away (e.g. x ≥ 1,000) before this map goes live. The trench (z 260) is already outside.
2. **Camera and scale.** With a ~19-unit-tall view, the map is ~23 screens tall. Without a map screen or minimap players will get lost; a fold-out map (from `tools/map.html` data) seems essential.
3. **Free casting** needs a shoreline test (water within reach and facing it) instead of fixed spots; river zones then come from the nearest path fraction.
4. **Performance:** large terrain mesh + ~1,000 trees + 21 NPCs on mobile. Chunking or a lower density on phones may be needed.
