# Balance

**Pacing goal:** each place takes a little longer than the one before.

| Place | Fishing time for the next place | Upgrades bought here (fishing time) |
|---|---|---|
| Lake | ~5 min → river gate | — |
| River | ~15 min → sea gate | tier-1 set (~3 min) |
| Sea | ~30 min → boat | tier-2 set + basket (~10 min) |
| Offshore | Survey the wreck, complete the sea trial, then fund repairs | tier-3 set + Big Creel |
| Trench | — | harpoon, then tier-4 set |

The gear bought at a place makes that place comfortable and gets the player through the next one. Nell's fixed three-catch order pays 80 coins and 20 XP on the way to the 350-coin river gate. Across 96 simulated starts using individual catches, sales and orders, the median was 4:58 to the gate and 1:04 to claim the welcome order.

Every number lives in `js/game/content.js`.

## Tools

- `node tools/balance-sim.mjs [fights]` plays the real catch minigame with a human-like bot (220 ms reaction delay, slight aim noise, lets go near the tension limit). It prints win rates per place and gear tier, for odd catches, and with a few Angler skills. Before the balance pass, the bot won 99–100% everywhere except the trench, which matched the player's experience.
- `node tools/progression-sim.mjs` estimates purchase timing from average catch income. It includes Nell's lake order and assumes the sea trial and survey are complete when you can afford repairs.

  The budget model reaches the river at roughly 6 minutes, the sea at 26, the boat at 63, the trawler at 1 h 50 min and the harpoon at 2 h 19 min. It buys the last tier-4 upgrade at about 3 h 14 min. Hunt scheduling, exploration and collection completion vary by player and save.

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
| River | tier 0 | ~99% | tier 1 | ~100% |
| Sea | tier 1 | ~98% | tier 2 | ~100% |
| Offshore | tier 2 | ~97% | tier 3 | ~100% |
| Trench | tier 3 | ~96% | tier 4 | ~100% |

The bot plays better than a person on a phone, so expect about 80–90% for a player with the gear they arrive with. Two tiers too low drops the bot to ~80%, three tiers to ~20–30%. Angler skills (Steady Hands, Iron Grip, Strong Arm) raise every row noticeably.

## Money

Average coins per landed fish, including rarity and odd catches, and the bot's income:

| Place | Coins per fish | Coins/min with arriving gear | Coins/min after the upgrade |
|---|---|---|---|
| Lake | ~13 | ~69 | — |
| River | ~45 | ~198 | ~239 |
| Sea | ~105 | ~375 | ~454 |
| Offshore | ~307 | ~1,094 | ~1,300 |
| Trench | ~550 | ~1,920 | ~2,399 |

Odd catches are worth about 5 times their place's regular fish. Legends and myths have set prices from 700 (Old Whiskers) to 25,000 (Moby Dick).

Prices:

| Item | Price |
|---|---|
| River gate | 350 |
| Sea gate | 3,000 |
| Boat | 13,500 |
| Trawler | 45,000 (after the survey and the sea trial) |
| Harpoon | 75,000 (needs the trawler) |
| Bags | 900 (14 slots), 5,000 (20 slots) |
| Rods, tier 1–4 | 160 · 1,000 · 6,000 · 54,000 |
| Reels, tier 1–4 | 145 · 900 · 5,500 · 52,000 |
| Lines, tier 1–4 | 145 · 900 · 5,500 · 50,000 |

The trench gate is tier 3 in every slot. The Kraken, Moby Dick, the Giant Squid and the Starfin Shark want tier 4.

Village orders are about the two best reachable places, so their rewards grow with the player.

## XP and levels

- **XP per catch:** `LOCATION_XP` (lake 5, river 8, sea 12, offshore 18, trench 25) × rarity × `KIND_XP` (odd ×3, giant ×5, legend ×12, myth ×20) × up to +50% for size.
- **Bonuses:** a first catch adds 40, a perfect hook 3.
- **Level curve:** `xpToNext(L) = 150 + 80(L−1) + 6(L−1)²`, cap 25. In the simulation that gives level 5 at the sea gate, level 10 at about 1.3 h, and level ~20 when everything is bought; levels 21–25 come from the collection.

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

The catalog has 125 species across eight waters. The commands below benchmark all eight locations. The purchase simulation still follows the current gates while the map and permits are in development.

| Location | Reference gear tier | Win rate at reference tier | Tier 0 | Tier 1 | Tier 2 | Tier 3 | Tier 4 | Coins / landed fish |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Village Pond | 0 | 100% | 100% | 100% | 100% | 100% | 100% | 13.07 |
| Forest Lake | 0 | 99% | 99% | 100% | 100% | 100% | 100% | 25.28 |
| Mountain River | 0 | 97% | 97% | 100% | 100% | 100% | 100% | 44.89 |
| Forest River | 1 | 100% | 99% | 100% | 100% | 100% | 100% | 65.17 |
| Mountain Lake | 1 | 100% | 96% | 100% | 100% | 100% | 100% | 84.93 |
| Sea Shore | 1 | 99% | 88% | 99% | 100% | 100% | 100% | 105.25 |
| Offshore | 2 | 98% | 25% | 87% | 98% | 100% | 100% | 307.20 |
| Deep Trench | 3 | 96% | 1% | 40% | 80% | 96% | 100% | 550.82 |

- `node tools/balance-sim.mjs` ran 300 hooked fights per location and tier, on the ordinary clear-weather species pool with no skills. At one tier above the reference gear, Rare odd catches landed at 100% in the five freshwater locations, 97% at the shore, 98% offshore and 96% in the trench.
- `node tools/progression-sim.mjs` estimated coins per landed fish from the clear-weather rod tables across all four time buckets, including odd catches. It used the reference gear and omitted skills, streaks and named hunts for the income comparison. The existing purchase plan finished at 3.25 hours and level 19.
