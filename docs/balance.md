# Balance

Tuning reference. Numbers live in `js/game/content.js`; the sims below are the check. Run them after changing fish values, prices, `LOCATION_FIGHT`, `MINIGAME`, gear stats or skills.

**Pacing goal (long game):** the whole game takes about a week of 3-4 h days (about 25 h of active play), not a few hours. Principles:

- Fast early, slow late. The first hour is unchanged (first catch and Nell's order under 10 min, Forest Lake permit about 15 min, bike about 25 min, Mountain River permit about 50 min). After that every gap grows (roughly 1.3-2x the previous one) without cliffs; the late steps are paid with much bigger prices, not with slower fish.
- Prices carry the pacing. Income per minute per water stays as it was (fish values, hunting values, order rewards and legend prices are untouched, so late fish are still worth far more than early ones); permits after the Mountain River, projects, vehicles, the boat, trawler, harpoon and the tier-3/4 tackle follow a rising curve. Early prices (permit 300, bike 700, first bag 900, tier-1 tackle, tier-2 tackle roughly) stay cheap.
- Hunting stays at 0.7-1.3x of fishing at each stage (`hunt-sim`, which compares against the machine-like bot model of `progression-sim`, so both sides share the same optimism).
- Fights stay short (about 4 s at the lake, 7-9 s elsewhere); difficulty comes from how the fish move (see Difficulty).

## Tools

- `node tools/progression-sim.mjs`: when each purchase happens at average catch income (walk 6.5 u/s, bike x1.6, truck x2.25, 15 s per sale and 20 s per purchase visit, kiosks pay `KIOSK_RATE` 0.9, depth bonus 0.5 + 0.1 per rod tier, worms only, bait-only fish left out).
- `node tools/balance-sim.mjs [fights]`: the old machine-like bot (220 ms reaction), the best case. Win rates per place and gear tier.
- `node tools/fight-sim.mjs [n]` (`--behaviors`, `--legends`): human-like model (reaction 220-480 ms, noise, lapses). This is the difficulty check.
- `node tools/hunt-sim.mjs` (`--sightings`): hunting income and how often a walker sees an animal. `node tools/species-table.mjs`: fish and hunting tables per water.
- `node tools/make-save.mjs` writes `output/unlock-all-save.json` (level 35, 2,000,000 coins, everything owned and found); load it through Load Game > Import. `output/` is gitignored.

## Timeline (progression-sim)

`node tools/progression-sim.mjs` prints this table with the targets and flags a step more than 15% off (`<-- off`). Player model ("human", the default): catch rates from `fight-sim` (reaction 220-480 ms, lapses, missed hooks: about 90-97% of casts landed at the pond to Forest River, 60-90% at the Mountain Lake and in the far waters at stage gear), 4 s of aiming and re-casting per cast on top of the bite wait, a 5 min start (Wren's tour), walking and selling as before, skills bought in a fixed order. It is still a steady player: no idle time, no failed shopping. Hand-played rates are unmeasured, so treat the hours as "active play of a focused player".

| Step | Old price | Old time (bot) | New price | New time | Target |
|---|---|---|---|---|---|
| Forest Lake permit | 300 | 6 min | 300 | 14 min | 15 min |
| Bike | 700 | 42 min | 700 | 26 min | 25 min |
| Mountain River permit | 500 | 13 min | 1,000 | 52 min | 50 min |
| Forest River permit | 1,150 | 21 min | 6,500 | 1 h 47 | 1 h 45 |
| Mountain Lake permit | 2,000 | 37 min | 12,000 | 3 h 01 | 3 h 00 |
| Forest Lake Pier | 1,500 | - | 6,000 | 3 h 29 | 3 h 35 |
| Old Mine (level 10) | 6,000 | - | 9,000 | 4 h 14 | 4 h 15 |
| Sea Shore permit | 4,800 | 1 h 01 | 14,000 | 5 h 03 | 5 h 00 |
| Boat | 14,000 | 1 h 40 | 45,000 | 7 h 09 | 7 h 00 |
| Truck | 12,000 | 1 h 52 | 95,000 | 9 h 16 | 9 h 00 |
| Lighthouse | 12,000 | - | 80,000 | 11 h 05 | 11 h 00 |
| Trawler | 45,000 | 2 h 40 | 150,000 | 13 h 29 | 13 h 00 |
| Harpoon | 75,000 | 3 h 10 | 420,000 | 16 h 51 | 17 h 00 |
| Island Bridge | 25,000 | - | 400,000 | 22 h 42 | 22 h 30 |
| Last tier-4 part | 50,000 | 4 h 07 | 160,000 | 23 h 53 | 25 h 00 |
| Level cap 35 | level 20 at 4 h | - | - | 27 h 14 | 25-30 h |

(Old times came from the bot model and are not comparable to the human ones: the old early milestones were that fast only because the bot never idles. The early prices that stayed put now land where the targets are, so the early game feels the same to a player.) The mid game has no purchase worth waiting for at some points, so every gap has a goal in sight: Pier and Mine between the Mountain Lake and the sea, bag and tier-3 tackle between boat and trawler, tier-4 tackle and the bridge after the harpoon. Mountain Lake and the sea are the weakest waters at stage gear (58% / 48% of casts landed with tier-1 tackle), so the plan buys tier 2 before the Mountain Lake.

Other prices: bags 900 (14 slots) and 15,000 (20); rods 160 / 1,800 / 24,000 / 170,000, reels 145 / 1,600 / 22,000 / 160,000, lines 145 / 1,600 / 22,000 / 160,000 (tiers 1-4); bow 200, longbow 3,000, rifle 12,000 (level 12); cellar 400 / 1,500. Nell's three-catch order pays 80 coins and 20 XP on the way to the first permit. The trench needs tier 3 in every slot; Kraken, Moby Dick, Giant Squid and Starfin Shark want tier 4.

### How to retune

1. Edit the targets in `TARGETS` (and `GEAR_TARGETS` in `tools/calibrate-prices.mjs`) if the design changes.
2. `node tools/calibrate-prices.mjs` bisects a price for every plan step so it lands on its target (about a minute). It never edits files and its output is noisy (every step absorbs the previous step's error), so use it as a guide, round to smooth prices and keep permits roughly rising.
3. Put the prices into `content.js` (`PERMITS`, `BOAT_PRICE`, `TRAWLER`, `HARPOON`, `VEHICLES`, `PROJECTS`, `GEAR`, `BAGS`; the economy-check pins the permit chain and project costs), then run `node tools/progression-sim.mjs` and fix anything flagged. `node tools/progression-sim.mjs` also reports when the level cap lands.
4. Check `hunt-sim` (0.7-1.3x), `economy-check`, `save-check`.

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
- `xpToNext(L) = (150 + 80(L-1) + 6(L-1)^2) x (1 + 0.33 x clamp((L-12)/20, 0, 1))` (`LEVEL_XP` in `content.js`): levels 1-12 are the old curve, above that each step is stretched up to +33% (full at level 32). The cap of 35 needs about 151,000 XP and lands at about 27 h in the sim (which counts only fishing XP, so hunting, orders and first catches bring it a little earlier). Old saves keep their XP, so a high-level save may show a lower level after this change (points are derived, so nothing is lost beyond the level number).
- Four branches (Angler, Naturalist, Merchant, Hunter), 28 skills, 54 ranks, tiers open at 0 / 3 / 6 / 10 points in a branch. Points: one per level plus a bonus every fifth level and a second point per level from level 23 (23 at level 20 as before, 54 at the cap = the cost of every rank, so a level-35 player can learn everything; level 34 has 51, `tools/skills-check.mjs`). The money skills are strong on purpose (Haggler +12% per rank, Trophy Hunter, Good Neighbour +25% orders). Points derive from XP, so a removed skill id is dropped by `sanitizeSkills` and its points come back; items above a raised capacity are kept after a respec.

## Species per water

Every newly opened water offers at least as many species as the one before (`species-table.mjs`): 9, 11, 12, 13, 13, 22, 22, 23 (pond to trench; pier, bridge, lighthouse and secret fish come on top). The ordinary-fish pool that can bite at any time of day also never shrinks along the permit chain (5 at pond, lake and river at every time of day). The freshwater total is fixed, so a strictly rising count was not possible without inventing species. Fish values follow the water they live in, so coins per catch rise at every unlock. Weather and bait-only fish pay about 1.6x their water's average.

## Hunting

Hunting should earn about as much as fishing at the same stage: every intended setup stays inside 0.7-1.3x of fishing in `hunt-sim` (the last pass left every row at 1.00-1.26x; the longbow in the mine about 1.2x of Sea Shore fishing). When fishing income changes, recheck it. Only cut species that live on one ground; shared species (boar, pheasant, hare) move several rows at once. The highlands stay sparse on purpose: a cheap shared animal there either lets a bow hunter farm the slopes or dilutes the rifle income.
