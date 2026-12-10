# Balance

Tuning reference. Numbers live in `js/game/content.js`; the sims below are the check. Run them after changing fish values, prices, `LOCATION_FIGHT`, `MINIGAME`, gear stats or skills.

**Pacing goal:** each place takes a little longer than the one before (about +30-50% per step). Fights stay short (about 4 s at the lake, 7-9 s elsewhere); difficulty comes from how the fish move, not from long fights (a 15-25 s version was no fun on a phone).

## Tools

- `node tools/progression-sim.mjs`: when each purchase happens at average catch income (walk 6.5 u/s, bike x1.6, truck x2.25, 15 s per sale and 20 s per purchase visit, kiosks pay `KIOSK_RATE` 0.9, depth bonus 0.5 + 0.1 per rod tier, worms only, bait-only fish left out).
- `node tools/balance-sim.mjs [fights]`: the old machine-like bot (220 ms reaction), the best case. Win rates per place and gear tier.
- `node tools/fight-sim.mjs [n]` (`--behaviors`, `--legends`): human-like model (reaction 220-480 ms, noise, lapses). This is the difficulty check.
- `node tools/hunt-sim.mjs` (`--sightings`): hunting income and how often a walker sees an animal. `node tools/species-table.mjs`: fish and hunting tables per water.
- `node tools/make-save.mjs` writes `output/unlock-all-save.json` (level 35, 2,000,000 coins, everything owned and found); load it through Load Game > Import. `output/` is gitignored.

## Timeline (progression-sim)

| Step | Price | Minutes of play |
|---|---|---|
| Forest Lake permit | 300 | 6 |
| Mountain River permit | 500 | 13 |
| Forest River permit | 1,150 | 21 |
| Mountain Lake permit | 2,000 | 37 |
| Bike | 700 | 42 |
| Sea Shore permit | 4,800 | 1 h 01 |
| Boat | 14,000 | 1 h 40 |
| Truck | 12,000 | 1 h 52 |
| Trawler | 45,000 | 2 h 40 |
| Harpoon | 75,000 | 3 h 10 |
| Last tier-4 part | 50,000 | 4 h 07 |

Other prices: bags 900 (14 slots) and 5,000 (20); rods 160 / 1,000 / 6,000 / 54,000, reels 145 / 900 / 5,500 / 52,000, lines 145 / 900 / 5,500 / 50,000 (tiers 1-4). Nell's three-catch order pays 80 coins and 20 XP on the way to the first permit. The trench needs tier 3 in every slot; Kraken, Moby Dick, Giant Squid and Starfin Shark want tier 4. The permit prices are what the sim needed to hit the pacing goal (Forest River 1,150, Mountain Lake 2,000, Sea Shore 4,800 and the boat 14,000 were raised when kiosks went from 75% to 90%).

## Difficulty

`LOCATION_FIGHT` (fish speed, progress, bursts, tension growth, zone width, hook window, fake nibbles, swells at sea) rises with every place. `mechMult` (trench 1.25) lengthens and strengthens the special fight rules at depth; the jellyfish sting scales with the line. Legends and myths keep boss tuning and count only 60% of the place's fish speed (`BOSS_FIGHT.placeSpeedShare`).

The gear curve is flat at the top on purpose (rod zone .14 / .20 / .228 / .236 / .24, reel speed 1 / 1.36 / 1.5 / 1.54 / 1.56, line 100 / 140 / 160 / 167 / 170): cheap middle tiers carry the player, the top tiers are comfort. The win rate is a cliff: each notch that costs top gear 10 points costs the stage gear 40, so do not make the freshwater fights harder. Angler skills stay modest (Steady Hands +1% zone per rank, Iron Grip 7%, Strong Arm 5%).

Fight win rate of ordinary fish, human model (`fight-sim 400`):

| Water | Target top gear, no skills | Now | Stage gear, no skills | Top + Angler skills |
|---|---|---|---|---|
| Village Pond | ~99 | 100 | 98 | 100 |
| Forest Lake | ~97 | 100 | 95 | 100 |
| Mountain River | 93-95 | 100 | 83 (T0) | 100 |
| Forest River | 93-95 | 100 | 96 | 100 |
| Mountain Lake | 85-90 | 97 | 65 | 100 |
| Sea Shore | 80-85 | 91 | 82 | 100 |
| Offshore | 70-80 | 78 | 68 | 100 |
| Deep Trench | 55-70 | 67 | 61 | 97 |

Stage gear = the tier the player has on arrival (T1 for Forest River and Mountain Lake, T2 sea and offshore, T3 trench). Mountain Lake (65%) and offshore (68%) are the roughest spots. Legends and myths top out at 55-70% in the far waters. If the tail feels slow, the cheapest lever is `progressGain` of the far waters.

## Money

Average coins per landed fish at the village price and income at the reference gear (clear weather, no skills or streak, `balance-sim`/`progression-sim`):

| Place | Gear | Coins per fish | Coins/min on foot | With bike and truck |
|---|---|---|---|---|
| Village Pond | T0 | 12 | 47 | 58 |
| Forest Lake | T0 | 27 | 94 | 119 |
| Mountain River | T0 | 49 | 164 | 207 |
| Forest River | T1 | 71 | 197 | 277 |
| Mountain Lake | T1 | 93 | 202 | 226 |
| Sea Shore | T1 | 117 | 219 | 262 |
| Offshore | T2 | 307 | 585 | 777 |
| Deep Trench | T3 | 589 | 1,027 | 1,378 |

On foot the far waters earn 25-45% less per minute than with vehicles; that is what the bike, truck and Big Creel are for. Odd catches are worth about 5x their place's regular fish; legends and myths have fixed prices from 700 (Old Whiskers) to 25,000 (Moby Dick). Bait is an optional sink: the cheapest fitting pack costs 4-11% of an average fish (pond 25%, where it is not needed).

## XP, levels, skills

- XP per catch: `LOCATION_XP` (5 / 6 / 8 / 10 / 12 / 14 / 19 / 26 from the pond to the trench) x rarity x `KIND_XP` (odd 3, giant 5, legend 12, myth 20) x up to +50% for size; first catch +40, perfect hook +3.
- `xpToNext(L) = 150 + 80(L-1) + 6(L-1)^2`, cap 35. The plan finishes around level 20 at about 4 h.
- Four branches (Angler, Naturalist, Merchant, Hunter), 28 skills, 52 ranks, tiers open at 0 / 3 / 6 / 10 points in a branch. Points: one per level plus a bonus every fifth level (23 at level 20, 41 at the cap, so not everything fits). The money skills are strong on purpose (Haggler +12% per rank, Trophy Hunter, Good Neighbour +25% orders). Points derive from XP, so a removed skill id is dropped by `sanitizeSkills` and its points come back; items above a raised capacity are kept after a respec.

## Species per water

Every newly opened water offers at least as many species as the one before (`species-table.mjs`): 9, 11, 12, 13, 13, 22, 22, 23 (pond to trench; pier, bridge, lighthouse and secret fish come on top). The ordinary-fish pool that can bite at any time of day also never shrinks along the permit chain (5 at pond, lake and river at every time of day). The freshwater total is fixed, so a strictly rising count was not possible without inventing species. Fish values follow the water they live in, so coins per catch rise at every unlock. Weather and bait-only fish pay about 1.6x their water's average.

## Hunting

Hunting should earn about as much as fishing at the same stage: every intended setup stays inside 0.7-1.3x of fishing in `hunt-sim` (the last pass left every row at 1.00-1.26x; the longbow in the mine about 1.2x of Sea Shore fishing). When fishing income changes, recheck it. Only cut species that live on one ground; shared species (boar, pheasant, hare) move several rows at once. The highlands stay sparse on purpose: a cheap shared animal there either lets a bow hunter farm the slopes or dilutes the rifle income.
