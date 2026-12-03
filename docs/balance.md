# Balance

**Pacing goal:** each place takes a little longer than the one before (about +30–50% per step).

Simulated timeline (`node tools/progression-sim.mjs`, minutes of play when the item is bought; before = the first open-world draft with the old gate prices and a flat sell trip per place):

| Step | Price now | Before | Now | Gap now |
|---|---|---|---|---|
| Forest Lake permit | 300 | 6 min | 6 min | 6 min |
| Mountain River permit | 500 | 21 min | 13 min | 7 min |
| Forest River permit | 1,150 | 34 min | 22 min | 9 min |
| Mountain Lake permit | 2,000 | 56 min | 37 min | 15 min |
| Bike | 700 | — | 42 min | — |
| Sea Shore permit | 4,800 | 1 h 18 | 57 min | 20 min |
| Boat | 14,000 | 1 h 46 | 1 h 33 | 36 min |
| Truck | 12,000 | — | 1 h 43 | — |
| Trawler | 45,000 | 2 h 31 | 2 h 23 | 40 min after the truck |
| Harpoon | 75,000 | 2 h 59 | 2 h 49 | 26 min |
| Last tier-4 part | 50,000 | 3 h 53 | 3 h 37 | 48 min |

Purchase order in the sim: Forest Lake, Mountain River and Forest River permits, then the tier-1 set (rod, reel, line), the Mountain Lake permit, the bike, the Sea permit, the tier-2 set and the Big Creel, the boat, the truck, the tier-3 set, the trawler, the harpoon and the tier-4 set. The rivers and the lakes are done at tier 0–1 (win rates 97–100%); tier 2 arrives at the sea because the boat and offshore need it.

The gear bought at a place makes that place comfortable and gets the player through the next one. Nell's fixed three-catch order pays 80 coins and 20 XP on the way to the first permit.

Every number lives in `js/game/content.js`.

## Tools

- `node tools/balance-sim.mjs [fights]` plays the real catch minigame with a human-like bot (220 ms reaction delay, slight aim noise, lets go near the tension limit). It prints win rates per place and gear tier, for odd catches, and with a few Angler skills. Before the balance pass, the bot won 99–100% everywhere except the trench, which matched the player's experience.
- `node tools/progression-sim.mjs` estimates purchase timing from average catch income. It includes Nell's lake order and assumes the sea trial and survey are complete when you can afford repairs.

  The budget model reaches the Forest Lake permit at roughly 6 minutes, the sea at 57, the boat at 1 h 30, the trawler at 2 h 21 and the harpoon at 2 h 47. It buys the last tier-4 upgrade at about 3 h 35 min. Hunt scheduling, exploration and collection completion vary by player and save.

  **Open-world assumptions** (all in the sim, so they can be changed in one place):

  - Walking is 6.5 units per second; every place has a distance to Mira's store taken from the travel table in `docs/open-world.md` (plus about 25 units to the store door) and a share of road for the truck.
  - A sale takes 15 s at the counter plus the walk; a purchase visit takes 20 s. Several purchases at the same moment share one visit.
  - **Kiosks** (Forest Lodge, River Camp, Mountain Hut, Beach) pay 90% (`KIOSK_RATE`). The sim sells at the local kiosk when the round trip to the village is over 40 s with the transport owned, otherwise it walks to Mira and gets the full price. On foot that means kiosks at the Forest Lake, Mountain River, Forest River, Mountain Lake and offshore; Sea Shore (about 38 s) and the pond use Mira. Offshore and the trench add the boat trip (15 s and 20 s each way).
  - **Bike** (700 coins, bought after the Forest Lake permit): everything at ×2.2 speed. A round trip from Forest Lake, the river and the Forest River drops under 40 s, so those sell at full price again; the Mountain Lake stays a kiosk place.
  - **Truck** (12,000 coins, after the Sea permit): ×3.5 on roads, ×1.6 on trails, +20 cooler slots. The Mountain Lake hut is about 19 s away, so it sells at full price with fewer trips.
  - The **depth bonus** assumes an average cast depth of 0.5 plus 0.1 per rod tier (longer rods reach farther from the shore), which gives rare and legendary weights up to +15% × depth.
  - **Bag size** comes from `bagCapacity` (8, 14, 20 and Extra Pockets), plus the truck cooler.
  - Bait-only fish (Burbot, Oilfish, Barreleye) are left out of income: casts have no bait yet.
  - Vehicle prices and speeds are constants in the sim until `VEHICLES` lands in `content.js`.

Run both after changing fish values, prices, `LOCATION_FIGHT`, `MINIGAME`, gear stats or the skills. Prices were derived as *target minutes × coins per minute* at the gear the player has then.

## Difficulty per place (`LOCATION_FIGHT`)

The lake and river are meant to be really easy: you should practically always land the fish there. Fights stay short: about 4 s at the lake and 7–9 s elsewhere with the gear the player arrives with, and 3–5 s after upgrading. A harder, 15–25 s version was tested on a phone and was no fun, so difficulty comes mostly from how the fish move, not from long fights. Every place fights harder than the one before:

- faster fish (`fishSpeed`);
- slower progress;
- wilder bursts;
- faster tension;
- a narrower zone;
- a shorter hook window (`hookMult` × `HOOK.windowMs` 700 ms);
- more fake nibbles (striking within `NIBBLE.spookMs` of one spooks the fish and costs the streak);
- at sea, offshore and in the trench, swells that shove the zone.

Legends and myths keep their boss tuning but move at the place's `fishSpeed`.

Bot win rates:

| Place | Gear the player arrives with | Win rate | After the place's upgrade | Win rate |
|---|---|---|---|---|
| Lake | tier 0 | ~100% | — | — |
| Forest Lake, Mountain River, Forest River | tier 0 | 99% / 97% / 99% | tier 1 | ~100% |
| Mountain Lake | tier 1 | ~100% | tier 2 | ~100% |
| Sea | tier 1 | ~99% | tier 2 | ~100% |
| Offshore | tier 2 | ~97% | tier 3 | ~100% |
| Trench | tier 3 | ~96% | tier 4 | ~100% |

The bot plays better than a person on a phone, so expect about 80–90% for a player with the gear they arrive with. Two tiers too low drops the bot to ~80%, three tiers to ~20–30%. Angler skills (Steady Hands, Iron Grip, Strong Arm) raise every row noticeably.

## Money

Average coins per landed fish at the village price (rarity, odd catches and the depth bonus included) and the bot's income at the reference gear, clear weather, no skills or streak. `k` = the sim sells at the kiosk for 75%.

| Place | Reference gear | Coins per fish | Coins/min on foot | With bike | With bike and truck |
|---|---|---|---|---|---|
| Village Pond | T0 | ~13 | 50 | 52 | 62 |
| Forest Lake | T0 | ~26 | 72k | 87 | 111 |
| Mountain River | T0 | ~46 | 120k | 145 | 183 |
| Forest River | T1 | ~66 | 159k | 212 | 274 |
| Mountain Lake | T1 | ~87 | 218k | 218k | 322 |
| Sea Shore | T1 | ~107 | 281 | 306 | 370 |
| Offshore | T2 | ~315 | 582k | 728 | 969 |
| Deep Trench | T3 | ~568 | 997k | 1,189 | 1,700 |

Travel is a real cost in the open world: on foot the far waters earn 25–45% less per minute than with a bike and truck, which is what the vehicles and the Big Creel are for.

Odd catches are worth about 5 times their place's regular fish. Legends and myths have set prices from 700 (Old Whiskers) to 25,000 (Moby Dick).

Prices:

| Item | Price |
|---|---|
| Forest Lake permit | 300 |
| Mountain River permit | 500 |
| Forest River permit | 1,150 |
| Mountain Lake permit | 2,000 |
| Sea Shore permit | 4,800 |
| Bike (buyable after the Forest Lake permit) | 700 (draft, constant in the sim) |
| Truck (buyable after the Sea permit) | 12,000 (draft, constant in the sim) |
| Boat | 14,000 |
| Trawler | 45,000 (after the survey and the sea trial) |
| Harpoon | 75,000 (needs the trawler) |
| Bags | 900 (14 slots), 5,000 (20 slots) |
| Rods, tier 1–4 | 160 · 1,000 · 6,000 · 54,000 |
| Reels, tier 1–4 | 145 · 900 · 5,500 · 52,000 |
| Lines, tier 1–4 | 145 · 900 · 5,500 · 50,000 |

The permit prices are what the sim needed to hit the pacing goal (the gear prices are unchanged); the gaps lengthen because the later permits cost far more coins and the income at the previous place grows only gradually. Legend prices follow the places: Old Whiskers 700, Cedar Crown 800 (Forest Lake), Silver Ghost 900, Willow Warden 1,250 (Forest River), Bell of the Tarn 1,450 (Mountain Lake), Coral Queen 1,600. The new legends keep a hunt window of about a third of a time of day and need a tier-1/2 piece of gear; with the gear they ask for the bot lands them 14–27% of the time (Silver Ghost 24%, Old Whiskers 30%).

The trench gate is tier 3 in every slot. The Kraken, Moby Dick, the Giant Squid and the Starfin Shark want tier 4.

Village orders are about the two best reachable places, so their rewards grow with the player.

## XP and levels

- **XP per catch:** `LOCATION_XP` (lake 5, river 8, sea 12, offshore 18, trench 25) × rarity × `KIND_XP` (odd ×3, giant ×5, legend ×12, myth ×20) × up to +50% for size.
- **Bonuses:** a first catch adds 40, a perfect hook 3.
- **Level curve:** `xpToNext(L) = 150 + 80(L−1) + 6(L−1)²`, cap 25. In the simulation that gives level 5 at the Mountain Lake permit, level 6 at the sea permit, level 10 at about 1.5 h, and level ~19 when everything is bought; levels 21–25 come from the collection.

## Skills

There are 15 skills: 5 per branch, 1–3 ranks each, and 29 ranks in total for 24 points, so the player has to choose. Tiers open at 0 / 3 / 6 points in a branch.

The money skills are strong on purpose:

- **Haggler:** +12% sell price per rank.
- **Trophy Hunter:** Rare +35%, Legendary +75%.
- **Good Neighbour:** village orders +25% per rank.

Removed as too small or too fiddly: Float Touch, Perfect Strike (merged into Quick Reflexes), Fishing Journal, Tire Them Out, Fish Whisperer and Tall Tales.

New:

- **Strong Arm:** reeling progress.
- **Legend Seeker:** hunts bite twice as often.
- **Good Neighbour:** village orders pay more.

Saves from before v9 get every skill point refunded.

## Open-world fish

The catalog has 125 species across eight waters. The commands below benchmark all eight locations. The purchase simulation follows the open-world permits and travel times (see above).

| Location | Reference gear tier | Win rate at reference tier | Tier 0 | Tier 1 | Tier 2 | Tier 3 | Tier 4 | Coins / landed fish |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Village Pond | 0 | 100% | 100% | 100% | 100% | 100% | 100% | 13.22 |
| Forest Lake | 0 | 99% | 99% | 100% | 100% | 100% | 100% | 25.58 |
| Mountain River | 0 | 97% | 97% | 100% | 100% | 100% | 100% | 45.51 |
| Forest River | 1 | 100% | 99% | 100% | 100% | 100% | 100% | 66.28 |
| Mountain Lake | 1 | 100% | 96% | 100% | 100% | 100% | 100% | 86.54 |
| Sea Shore | 1 | 99% | 88% | 99% | 100% | 100% | 100% | 107.21 |
| Offshore | 2 | 98% | 25% | 87% | 98% | 100% | 100% | 314.89 |
| Deep Trench | 3 | 96% | 1% | 40% | 80% | 96% | 100% | 567.70 |

- `node tools/balance-sim.mjs` ran 300 hooked fights per location and tier, on the ordinary clear-weather species pool with no skills. At one tier above the reference gear, Rare odd catches landed at 100% in the five freshwater locations, 97% at the shore, 98% offshore and 96% in the trench.
- `node tools/progression-sim.mjs` estimated coins per landed fish from the clear-weather rod tables across all four time buckets, including odd catches. It used the reference gear, the depth bonus and the village price, and omitted skills, streaks and named hunts for the income comparison. The purchase plan finishes at about 3.6 hours and level 19.

## Shops, kiosks and bait (Phase 4)

- **Kiosk rate 0.9** (was 0.75): kiosks sit at the end of long trips, so selling there is now a small convenience tax, not a punishment. With 0.9 the permit timeline ran 8-13% faster from the Forest River on, so the permits were nudged up to keep the pacing: Forest River 1,000 to 1,150, Mountain Lake 1,500 to 2,000, Sea Shore 3,500 to 4,800 and the boat 12,000 to 14,000. The Forest Lake and Mountain River permits stay as they were.
- **Hook & Reel** (Finn) now sells the gear tiers (unchanged prices); Mira keeps bags and the skill refund.
- **Bait is an optional, modest sink** (`node tools/progression-sim.mjs` prints the table): one bait is spent per bite, and the cheapest pack that suits each water costs about 5-12% of an average fish there (Mountain River and the Forest River 5-7%, Sea Shore 11%, the Deep Trench 5%); only the Village Pond is higher (23%), where crickets are not needed. The progression sim plays with worms only, so worm-only play stays on the timeline above. Bait pays back through its boost (faster bites, more predators or rarer fish, and the bait-only Burbot, Oilfish and Barreleye), not through a big income change (`tools/bait-check.mjs`).
