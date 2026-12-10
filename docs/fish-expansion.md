# Fish expansion: design notes

Prices, requirements and species per water changed in later passes: `js/game/content.js` is the source of truth, `docs/balance.md` the tuning, `docs/deep-trench.md` the trench. This file keeps the rules that are not obvious from the data.

Tone: whimsical and cozy; sharks and the Kraken feel epic but friendly, nothing is gory. Everything is data in `content.js` and old saves stay valid (saved ids are validated against `FISH`).

## Kinds

| Kind | Where it bites | Notes |
|---|---|---|
| Regular fish | normal table | needed for the location "Keeper" milestones and some mythic conditions |
| Odd catch (`special: true`) | normal table, low weight (`SPECIAL_MAX_RARITY`: never above Rare) | some need a minimum gear tier (`gear`); never used by order templates; about 1 cast in 17-33 |
| Legend | hunt window only, always Legendary | named hunts with rumours |
| Mythic (`legendary` + `mythic`) | hunt window plus extra conditions | boss fight; the Kraken has its own three-round fight |
| Giant | harpoon bow spot only | see `docs/deep-trench.md` |

## Mythic conditions

All conditions use existing systems: hunt window (a fraction of a time of day), gear tier, skill, level, discovered species or the moon. Examples: Crystal Koi (dawn, all lake regulars found), Moonglow Fish (night, full moon), Ghost-Ship Fish (night, new moon), Aurora Eel (dawn, Twilight Angler skill), Kraken (night, top-3 gear, all trench regulars, level 12). Windows at the same place never overlap. Nell's rumours list every legend and myth with each condition marked done or not.

Moon phase is `moonPhase(day)` (`MOON.cycle` 6 days, 0 new, 3 full), derived from `state.day`, nothing is saved; the HUD time chip shows it.

## Extra fight rules

One rule on top of the normal, burst, tired cycle; tuning in `MECHANICS` (`mechMult` scales them at depth).

| Rule | Used by | Effect |
|---|---|---|
| ink | squids, octopus | each burst hides the fish marker for 1.2 s; the zone still glows when it is inside |
| sting | jellyfish | when it glows, having it in the zone adds tension even without reeling |
| tentacle | Mimic Octopus, Giant Squid | each burst a tentacle drags the zone away from the fish |
| jolt | electric eels | it charges, then zaps; holding reel during the zap adds tension |
| kraken | Kraken | three rounds split at the rage thresholds: tentacles, ink, both |

## Milestones and collection

Milestones are cosmetic only (progress from `state.discovered`, claimed at home, ids in `state.milestonesClaimed`): per-water Keeper pennants, Curiosity Cabinet (all odd catches, golden bobber), Myth Hunter (all legends and myths, golden wristband), Master of the Cove (everything, weathervane), Harpooneer. Counters use `FISH.length`.

## Art

Fish-shaped species reuse `SHAPES` and patterns; non-fish bodies (`eel`, `serpent`, `squid`, `octopus`, `kraken`, `jelly`, `ray`, `crab`, `lobster`, `turtle`) have their own renderers in `js/ui/fishArt.js` in the same visual language (viewBox 224x120 facing right, back/colour/belly gradient, outline `shade(back, -0.35)`). Silhouette mode is a flat grey fill for every body. The held 3D catch (`makeHeldFish`) has a simple low-poly variant per body type. `tools/portraits.html` renders every portrait.
