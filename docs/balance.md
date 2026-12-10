# Balance

**Pacing goal:** each place takes a little longer than the one before (about +30–50% per step).

Simulated timeline (`node tools/progression-sim.mjs`, minutes of play when the item is bought; before = the first open-world draft with the old gate prices and a flat sell trip per place):

| Step | Price now | Before | Now | Gap now |
|---|---|---|---|---|
| Forest Lake permit | 300 | 6 min | 6 min | 6 min |
| Mountain River permit | 500 | 21 min | 13 min | 7 min |
| Forest River permit | 1,150 | 34 min | 21 min | 8 min |
| Mountain Lake permit | 2,000 | 56 min | 37 min | 16 min |
| Bike | 700 | — | 41 min | — |
| Sea Shore permit | 4,800 | 1 h 18 | 57 min | 20 min |
| Boat | 14,000 | 1 h 46 | 1 h 31 | 34 min |
| Truck | 12,000 | — | 1 h 42 | — |
| Trawler | 45,000 | 2 h 31 | 2 h 21 | 40 min after the truck |
| Harpoon | 75,000 | 2 h 59 | 2 h 46 | 25 min |
| Last tier-4 part | 50,000 | 3 h 53 | 3 h 33 | 47 min |

Purchase order in the sim: Forest Lake, Mountain River and Forest River permits, then the tier-1 set (rod, reel, line), the Mountain Lake permit, the bike, the Sea permit, the tier-2 set and the Big Creel, the boat, the truck, the tier-3 set, the trawler, the harpoon and the tier-4 set. The rivers and the lakes are done at tier 0–1 (win rates 97–100%); tier 2 arrives at the sea because the boat and offshore need it.

The gear bought at a place makes that place comfortable and gets the player through the next one. Nell's fixed three-catch order pays 80 coins and 20 XP on the way to the first permit.

Every number lives in `js/game/content.js`.

## Tools

- `node tools/balance-sim.mjs [fights]` plays the real catch minigame with a human-like bot (220 ms reaction delay, slight aim noise, lets go near the tension limit). It prints win rates per place and gear tier, for odd catches, and with a few Angler skills. Before the balance pass, the bot won 99–100% everywhere except the trench, which matched the player's experience.
- `node tools/progression-sim.mjs` estimates purchase timing from average catch income. It includes Nell's lake order and assumes the sea trial and survey are complete when you can afford repairs.

  The budget model reaches the Forest Lake permit at roughly 6 minutes, the sea at 57, the boat at 1 h 31, the trawler at 2 h 21 and the harpoon at 2 h 46. It buys the last tier-4 upgrade at about 3 h 30 min. Hunt scheduling, exploration and collection completion vary by player and save.

  **Open-world assumptions** (all in the sim, so they can be changed in one place):

  - Walking is 6.5 units per second; every place has a distance to Mira's store taken from the travel table in `docs/open-world.md` (plus about 25 units to the store door) and a share of road for the truck.
  - A sale takes 15 s at the counter plus the walk; a purchase visit takes 20 s. Several purchases at the same moment share one visit.
  - **Kiosks** (Forest Lodge, River Camp, Mountain Hut, Beach) pay 90% (`KIOSK_RATE`). The sim sells at the local kiosk when the round trip to the village is over 40 s with the transport owned, otherwise it walks to Mira and gets the full price. On foot that means kiosks at the Forest Lake, Mountain River, Forest River, Mountain Lake and offshore; Sea Shore (about 38 s) and the pond use Mira. Offshore and the trench add the boat trip (15 s and 20 s each way).
  - **Bike** (700 coins, bought after the Forest Lake permit): everything at ×1.6 speed (halved boost after play-testing).
  - **Truck** (12,000 coins, after the Sea permit): ×2.25 on and off roads, +20 cooler slots.
  - The **depth bonus** assumes an average cast depth of 0.5 plus 0.1 per rod tier (longer rods reach farther from the shore), which gives rare and legendary weights up to +15% × depth.
  - **Bag size** comes from `bagCapacity` (8, 14, 20 and Extra Pockets), plus the truck cooler.
  - Bait-only fish (Burbot, Oilfish, Barreleye) are left out of income: casts have no bait yet.
  - Vehicle prices and speeds are constants in the sim until `VEHICLES` lands in `content.js`.

Run both after changing fish values, prices, `LOCATION_FIGHT`, `MINIGAME`, gear stats or the skills. Prices were derived as *target minutes × coins per minute* at the gear the player has then.

## Testing with an unlock-all save

`node tools/make-save.mjs` writes `output/unlock-all-save.json` (level 35 with all skill points free, 2,000,000 coins, every permit, gear, bait, boats, vehicles, weapons, full collection and hunting log, all secrets, day 30 morning) and proves that `deserialize` returns it unchanged. The four restoration projects stay open, with fish and animals for every hand-in spread over the cellar, truck cooler and bag.
Then use Load Game > Import in the game. The `output/` folder is gitignored.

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
| Village Pond | T0 | ~12 | 47 | 47 | 58 |
| Forest Lake | T0 | ~27 | 94k | 89 | 119 |
| Mountain River | T0 | ~49 | 164k | 157 | 207 |
| Forest River | T1 | ~71 | 205k | 216 | 292 |
| Mountain Lake | T1 | ~93 | 279k | 279k | 327k |
| Sea Shore | T1 | ~117 | 299 | 313 | 387 |
| Offshore | T2 | ~307 | 722k | 725 | 1,006 |
| Deep Trench | T3 | ~589 | 1,241k | 1,241k | 1,740 |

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

- **XP per catch:** `LOCATION_XP` (pond 5, Forest Lake 6, river 8, Forest River 10, Mountain Lake 12, sea 14, offshore 19, trench 26) × rarity × `KIND_XP` (odd ×3, giant ×5, legend ×12, myth ×20) × up to +50% for size.
- **Bonuses:** a first catch adds 40, a perfect hook 3.
- **Level curve:** `xpToNext(L) = 150 + 80(L−1) + 6(L−1)²`, cap 35 (the curve is the same polynomial, so levels 1-25 cost what they always did). In the simulation that gives level 5 at the Mountain Lake permit, level 6 at the sea permit, level 10 at about 1.5 h, and level ~19 when everything is bought; levels 21–25 come from the collection.

## Skills

Four branches (Angler, Naturalist, Merchant, Hunter) with 52 ranks in 28 skills. Points: one per level plus a bonus point on every fifth level (`SKILL_BONUS_EVERY`), so 23 points at level 20 (the end of the purchase plan, about 4 h), 29 at 25 and 41 at the cap of 35. Before, it was 24 points at level 25 for 36 ranks, i.e. at the end of the purchase plan 19 points for 36 ranks (53%); now 23 for 52 (44%), and the cap still cannot take everything (41 of 52). Tiers open at 0 / 3 / 6 / 10 points in a branch; the fourth row only exists in Angler and Hunter.

The money skills are strong on purpose:

- **Haggler:** +12% sell price per rank.
- **Trophy Hunter:** Rare +35%, Legendary +75%.
- **Good Neighbour:** village orders +25% per rank.

Added with the bigger game (none of them touch the fight numbers; Angler fight skills are unchanged, see *Difficulty at max gear*):

- **Angler:** Harpoon Hand (+1 spare harpoon per rank at the trawler's bow), Hot Streak (capstone, catch streak bonus x1.5 / x2).
- **Naturalist:** Thrifty Angler (12% per rank that a bite costs no bait).
- **Merchant:** Big Cooler (+5 truck cooler slots per rank), Cold Storage (+6 cellar slots per rank).
- **Hunter** (now 14 ranks): Quick Nock (reload -12%), Wind Reader (scent reach -20%), Shaded Lantern (the flashlight alerts animals half as much), Deadeye (capstone, +10 points of body-hit kill chance on big animals), Cave Calm (capstone, stalkers wait 40% longer).

Removed as too small or too fiddly: Float Touch, Perfect Strike (merged into Quick Reflexes), Fishing Journal, Tire Them Out, Fish Whisperer and Tall Tales.

Saves from before v9 get every skill point refunded. Points are derived from XP (`pointsFree` = points at the level minus ranks held), so a skill id that no longer exists is simply dropped in `sanitizeSkills` and its points are free again; nothing is ever lost. Items above a raised capacity (cooler, cellar) are kept after a respec, like the bag.

## Open-world fish

The catalog has 137 species (the Island Bridge and Lighthouse fish are not counted below either) across eight waters (125 plus the three Forest Lake Pier fish and the Old Mine's secret Blind Ghost Carp, which only bite from the finished pier and are not counted in the table below) (see *Species per water* below for how they are spread). The commands below benchmark all eight locations. The purchase simulation follows the open-world permits and travel times (see above).

| Location | Reference gear tier | Win rate at reference tier | Tier 0 | Tier 1 | Tier 2 | Tier 3 | Tier 4 | Coins / landed fish |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Village Pond | 0 | 100% | 100% | 100% | 100% | 100% | 100% | 12.21 |
| Forest Lake | 0 | 99% | 99% | 100% | 100% | 100% | 100% | 27.19 |
| Mountain River | 0 | 97% | 97% | 100% | 100% | 100% | 100% | 49.25 |
| Forest River | 1 | 100% | 99% | 100% | 100% | 100% | 100% | 70.69 |
| Mountain Lake | 1 | 100% | 96% | 100% | 100% | 100% | 100% | 92.56 |
| Sea Shore | 1 | 99% | 88% | 99% | 100% | 100% | 100% | 117.45 |
| Offshore | 2 | 98% | 25% | 87% | 98% | 100% | 100% | 307.24 |
| Deep Trench | 3 | 96% | 1% | 40% | 80% | 96% | 100% | 588.99 |

- `node tools/balance-sim.mjs` ran 300 hooked fights per location and tier, on the ordinary clear-weather species pool with no skills. At one tier above the reference gear, Rare odd catches landed at 100% in the five freshwater locations, 97% at the shore, 98% offshore and 96% in the trench.
- `node tools/progression-sim.mjs` estimated coins per landed fish from the clear-weather rod tables across all four time buckets, including odd catches. It used the reference gear, the depth bonus and the village price, and omitted skills, streaks and named hunts for the income comparison. The purchase plan finishes at about 3.6 hours and level 19.

## Shops, kiosks and bait (Phase 4)

- **Kiosk rate 0.9** (was 0.75): kiosks sit at the end of long trips, so selling there is now a small convenience tax, not a punishment. With 0.9 the permit timeline ran 8-13% faster from the Forest River on, so the permits were nudged up to keep the pacing: Forest River 1,000 to 1,150, Mountain Lake 1,500 to 2,000, Sea Shore 3,500 to 4,800 and the boat 12,000 to 14,000. The Forest Lake and Mountain River permits stay as they were.
- **Hook & Reel** (Finn) now sells the gear tiers (unchanged prices); Mira keeps bags and the skill refund.
- **Bait is an optional, modest sink** (`node tools/progression-sim.mjs` prints the table): one bait is spent per bite, and the cheapest pack that suits each water costs about 5-12% of an average fish there (Mountain River and the Forest River 5-7%, Sea Shore 11%, the Deep Trench 5%); only the Village Pond is higher (23%), where crickets are not needed. The progression sim plays with worms only, so worm-only play stays on the timeline above. Bait pays back through its boost (faster bites, more predators or rarer fish, and the bait-only Burbot, Oilfish and Barreleye), not through a big income change (`tools/bait-check.mjs`).

## Species per water and hunting ground

The first waters used to be lopsided: the free Village Pond held 17 species, the Forest Lake only 8, the Mountain River 17 again, and the Forest River and Mountain Lake 8 each. Unlocking the next water could mean *fewer* creatures to find. The 125 species were redistributed (same ids, no new species or art, nothing deleted) so that each newly opened water offers at least as many species as the one before, and the later waters hold the fish that suit them (`node tools/species-table.mjs` prints the current table).

Species per water (fish = ordinary fish; weather = weather-only; bait = needs a bait; odd catches; giants = harpoon only; legend/myth = hunts):

| Water | Before: total (fish / wx / bait / odd / legend / myth) | Now: total | fish | wx | bait | odd | giant | legend | myth | avg coins per catch before → now | avg XP per catch before → now |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Village Pond | 17 (10 / 2 / 0 / 3 / 1 / 1) | **9** | 5 | 1 | 0 | 1 | 0 | 1 | 1 | 13.2 → 12.2 | 7.9 → 7.8 |
| Forest Lake | 8 (5 / 1 / 0 / 1 / 1 / 0) | **11** | 6 | 2 | 0 | 2 | 0 | 1 | 0 | 25.6 → 27.2 | 10.0 → 10.0 |
| Mountain River | 17 (10 / 1 / 1 / 3 / 1 / 1) | **12** | 5 | 1 | 1 | 3 | 0 | 1 | 1 | 45.5 → 49.3 | 13.5 → 13.8 |
| Forest River | 8 (5 / 1 / 0 / 1 / 1 / 0) | **13** | 9 | 1 | 0 | 2 | 0 | 1 | 0 | 66.3 → 70.7 | 15.1 → 17.4 |
| Mountain Lake | 8 (5 / 1 / 0 / 1 / 1 / 0) | **13** | 10 | 1 | 0 | 1 | 0 | 1 | 0 | 86.5 → 92.6 | 17.9 → 20.8 |
| Sea Shore | 23 | **22** | 11 | 1 | 0 | 7 | 0 | 1 | 2 | 107.2 → 117.4 | 22.5 → 26.7 |
| Offshore | 22 | **22** | 11 | 2 | 0 | 6 | 0 | 1 | 2 | 314.9 → 307.2 | 36.4 → 37.4 |
| Deep Trench | 22 | **23** | 7 | 0 | 2 | 7 | 4 | 0 | 3 | 567.7 → 589.0 | 52.9 → 55.2 |

Total per water now only ever grows (9 ≤ 11 ≤ 12 ≤ 13 ≤ 13 ≤ 22 ≤ 22 ≤ 23). The freshwater total is fixed at 58 species, so a strictly rising 9 / 11 / 12 / 13 / 14 was not possible without inventing species; the Forest River and the Mountain Lake tie at 13, but the lake has 10 ordinary fish against 9 and the highest prices. The ordinary-fish pools that can bite at a time of day (odd catches included) also rise from water to water (5 in every pool of the pond, the Forest Lake and the Mountain River at every time of day after the time-window widening below, 4-5 at the Forest Lake and the river, 6-7 at the Forest River and the Mountain Lake, 7-9 at the sea, 7-8 offshore, 8-12 in the trench).

What moved (the pond stays a small starter pool of bluegill, largemouth bass, catfish, rudd and stickleback, plus the Ramshorn Snail, the rain-only Rain Dace, Old Whiskers and the Crystal Koi):

- Pond to Forest Lake: Pumpkinseed, Tench (rain), Snapping Turtle (odd; its Strong Line gate stays).
- Pond to Forest River: Golden Carp, Bitterling, Crayfish (odd).
- Pond to Mountain Lake: Northern Pike, Zander (cold, deep lake predators).
- Mountain River to Forest River: Salmon, Barbel. To Mountain Lake: Arctic Char, Mountain Whitefish, Mottled Sculpin.
- Sea Shore to Offshore: Cod. Offshore to Deep Trench: Oilfish (still bait-only, squid strip).
- Some `times` were widened so that later waters never have fewer fish in a given part of the day than the one before (Pumpkinseed, river Perch, Carp, Trout and Dace, Arctic Char, Herring, Mullet, offshore Mahi-mahi, Barracuda, Pomfret and Marlin, Cod, and four trench fish).
- Crayfish, Snapping Turtle odd weights were lowered (0.16 to 0.09, 0.12 to 0.07) because their new waters have bigger tables.

Time windows (no species added or moved, prices and XP unchanged): the ordinary-fish pool that can bite at a time of day never shrinks along the permit chain. Before, the pond had 3 / 4 / 3 / 3 (dawn / day / dusk / night) against 4 / 4 / 5 / 4 at the Forest Lake and 4 / 4 / 5 / 5 at the Mountain River. Now the pond, the Forest Lake and the Mountain River all offer 5 at every time of day, and the later waters keep 6-9 (offshore and the trench as before).
- Pond: Bluegill dawn, day, dusk; Catfish dawn, dusk, night; Rudd all four; Stickleback day, dusk, night; Ramshorn Snail dawn, day, night (Largemouth Bass already ran all four).
- Forest Lake: Brook Trout all four times; White Sucker dawn, dusk, night.
- Mountain River: Carp all four times; Stonefly Nymph dawn, day, night.
- Effect: coins per catch moved 12.4 → 12.2 (pond), 26.4 → 27.2 (Forest Lake) and 48.5 → 49.3 (Mountain River); the progression timeline moved by at most 2 minutes.

Prices: every species got a base value from the water it now lives in. Ordinary fish: pond 6-12, Forest Lake 17-26, river 26-60, Forest River 36-64, Mountain Lake 52-84, sea 30-120 (sea values were raised about 15% so the sea clearly beats the Mountain Lake), offshore 116-290 (Cod 150), trench 158-580. Weather fish and bait-only fish pay about 1.6x their water's average. Odd catches and legends keep their values (Snapping Turtle 70 to 120 for its new water). Legend and myth prices are unchanged. The coins per catch now rise at every unlock (about x1.9, x1.8, x1.5, x1.3, x1.3, x2.6, x1.9) and the progression timeline moved by 0-5% (table at the top).

XP: `LOCATION_XP` went from 5 / 6 / 8 / 9 / 10 / 12 / 18 / 25 to 5 / 6 / 8 / 10 / 12 / 14 / 19 / 26, so every unlock now adds 17-37% XP per catch (before the Forest River to Mountain Lake to sea steps were only 11-20%). The simulated run ends at level 20 instead of 19.

Hunting grounds (`GAME_SPECIES[].grounds`; a species may live on several grounds):

| Ground | Before: species / legends | Now: species / legends | Species now | Avg coins per clean kill | Avg XP |
|---|---|---|---|---|---|
| Whispering Woods | 6 / 1 | **4** / 1 | hare, pheasant, roe deer, wild boar | 146 → 130 | 44 → 43 |
| Far Bank Heath | 5 / 1 | **5** / 1 | pheasant, wild boar, red fox, red stag, wild turkey | 293 → 342 | 59 → 68 |
| Westmoor Marsh | 4 / 2 | **5** / 2 | hare, woodcock, mallard, greylag goose, grouse | 513 → 445 | 81 → 74 |
| Highland Slopes | 3 / 1 | **3** / 1 | chamois, mountain goat, ptarmigan | 3,254 → 3,254 | 289 → 289 |

The woods lost the fox (now on the heath) and gained nothing; the woodcock moved to the marsh, the hare left the heath for the marsh, and the boar and pheasant now also live on the heath. No game value or XP had to change: every intended setup stays inside 0.7-1.3x of fishing (`node tools/hunt-sim.mjs`: woods bow 0.80, heath bow 1.15, marsh bow 0.95, heath longbow 0.97, marsh longbow 0.79, highlands rifle 0.87). The highlands stay at three species on purpose: any cheap shared animal (hare, fox, stag) there either lets a bow hunter farm the slopes or dilutes the rifle income (0.41-0.54x of fishing in the sim), and a highland animal already pays about 25 times what a woods animal does. Making them richer would need ground-specific animal variants in `hunting.js`.

## Difficulty at max gear (2026-12-09)

Bug report: with level 25, 500,000 coins, top gear and all permits (no skills) the far waters were still trivial. `node tools/fight-sim.mjs` (new) plays hook, nibbles and the fight with a human model (reaction 220-480 ms, tracking noise, attention lapses, each drawn per fight) instead of balance-sim's 220 ms bot. Diagnosis (before): top gear no skills landed 99-100% in every water and 93% in the trench; per behaviour everything was 100% except the trench ink (72%), jolt (71%) and tentacle (84%). Cause: gear gives about 1.7x the catch zone times reeling speed of the starter set and the water factors only moved the fish about 1.7x, so tier 4 sat far above the cliff; the sting did a flat 34 tension a second, nothing a Titan Line (170) noticed; legends (Moby Dick and the like) were 86-97%.

Targets and result (fight win rate of ordinary fish, human model, `node tools/fight-sim.mjs 400`). "Stage" = the gear the player has when settling in (Forest River T1, Mountain Lake T1, sea and offshore T2, trench T3):

| Water | Target top, no skills | Before | Now | Stage now (no skills) | Top + Angler skills |
|---|---|---|---|---|---|
| Village Pond | ~99 | 100 | 100 | 98 | 100 |
| Forest Lake | ~97 | 100 | 100 | 95 | 100 |
| Mountain River | 93-95 | 100 | 100 | 83 (T0) | 100 |
| Forest River | 93-95 | 100 | 100 | 96 | 100 |
| Mountain Lake | 85-90 | 100 | 97 | 65 | 100 |
| Sea Shore | 80-85 | 99 | 91 | 82 | 100 |
| Offshore | 70-80 | 100 | 78 | 68 | 100 |
| Deep Trench | 55-70 | 93 | 67 | 61 | 97 |

Honest limits: the five freshwater places stay near 100% at top gear. Their stage gear is the starter or tier-1 set, and any harder fight there sinks the player who just arrived (the win rate is a cliff: each notch that costs top gear 10 points costs the stage gear 40). Their casts still fail through the hook window and fake nibbles (full-cast rate 96-99%). Sea and the Mountain Lake are at the easy end of the target. Legends and myths now top out at 55-70% in the far waters (Mountain Lake 68, Sea 70, Offshore 60, Trench 55, giants without the harpoon round), they were 86-97%.

What changed:
- Gear curve flattened at the top (tier 0 and tier 4 unchanged, prices unchanged): rod zone .14 / .20 / .228 / .236 / .24 (was .14 / .165 / .19 / .215 / .24), reel speed 1 / 1.36 / 1.5 / 1.54 / 1.56 (was 1 / 1.12 / 1.25 / 1.4 / 1.56), reel recovery 1 / 1.26 / 1.39 / 1.43 / 1.45, line 100 / 140 / 160 / 167 / 170 (was 100 / 115 / 132 / 150 / 170). The cheap middle tiers carry more of the way, so the water factors could rise without sinking the player who has just arrived; the top tiers are comfort and prestige.
- `LOCATION_FIGHT` from the Forest River on (fish speed, progress, bursts, tension, zone; every knob still rises from water to water): fishSpeed 1.5 / 2.4 / 2.45 / 2.6 / 2.5, progressGain .86 / .95 / .95 / .92 / .88, burstMult 1.2 / 1.4 / 1.45 / 1.5 / 1.46, tensionGrowthMult 1.17 / 1.27 / 1.32 / 1.35 / 1.33, zoneWidthMult .86 / .76 / .74 / .72 / .74 (Forest River, Mountain Lake, sea, offshore, trench); swell pushes .34 / .38 / .4 (sea, offshore, trench); the Underground Lake follows the Mountain Lake. Hook windows and nibble counts unchanged. (Trench fish speed is a little below offshore on purpose: the trench pool carries the special rules.)
- Fight rules at depth: `mechMult` (trench 1.25) lengthens ink and tentacle grabs and strengthens the sting and the eel's zap there; the sting's tension now scales with the line (`tensionLimit / 100`), so a tougher line is no shelter from it (it was a flat 34 a second and 100% at top gear). Top gear per behaviour in the trench: ink 25, jolt 31, tentacle 34, frenzy 61, heavy 73, darting 76, sting 76 (all 100 before except ink, jolt, tentacle).
- Legends and myths: the place's fish speed counts only 60% (`BOSS_FIGHT.placeSpeedShare`), so with the new speeds they stay beatable.
- Angler skills toned down so they stay a help and not a requirement: Steady Hands +1% zone per rank (was 1.5%), Iron Grip 7% (was 10%), Strong Arm 5% (was 8%). At top gear they now add +5 to +20 points in the hard waters (a cliff multiplies small effects).

Effect on pacing (`node tools/progression-sim.mjs`): the sea permit at 1 h 01 (was 57 min), the boat 1 h 40 (1 h 31, +10%), the truck 1 h 52 (1 h 42), the trawler 2 h 40 (2 h 21, +13%), the harpoon 3 h 10 (2 h 46) and the last tier-4 part 4 h 07 (3 h 33, +16%), driven by the longer fights and lower win rates at the sea, offshore and the trench. Prices, XP and income per catch are unchanged. The tail is at the edge of the 10-15% budget; the cheapest lever if it feels slow is `progressGain` of the far waters.

Reproduce: `node tools/fight-sim.mjs 400` (table above), `--behaviors` (per fight rule at top gear) and `--legends`. `node tools/balance-sim.mjs` still prints the old bot (the best case: it plays like a machine).

## Hunting value pass (after the fight rebalance)

The fight rebalance lowered fishing income, so five hunting rows rose above 1.3x of fishing. Only species that live on one ground were cut, so the woods rows and the shared species (boar, pheasant, hare) did not move: heath (Red Stag 340 to 270, Red Fox 135 to 115, Turkey 185 to 158), marsh (Mallard 330 to 260, Goose 540 to 420, Grouse 410 to 320, Woodcock 75 to 60), highlands (about -10%: Chamois 3,600, Goat 3,850, Ptarmigan 1,240, Mountain Hare 1,040, Hoary Marmot 1,360, Crag Eagle 2,350) and the Old Mine (Cave Bat 58, Cave Salamander 130, Mountain Lion 410, Cave Bear 510). `node tools/hunt-sim.mjs` now has every intended row at 1.00-1.26x of fishing.
