# The Deep Trench (late game)

Its own storm-swept area (`area: "trench"`, far out at `WORLD.trench`), reached on the Ironhull Trawler. Scenery: `js/render/trench.js`. The trench is always overcast with lightning whatever the forecast.

## Getting there
1. Own the small boat, then survey the trawler wreck on the old pier (`E`); this opens free harpoon practice (practice never awards catches or uses items).
2. Sea trial: land the Abyssal King offshore in the first half of the night with at least a Master Rod, Pro Reel and Heavy Line, or log six different regular offshore fish.
3. Pay 150,000 coins for the hull repairs; `E` at the floating trawler sails to the trench.
4. Stern and bow need Master Rod, Pro Reel and Heavy Line or better. The Whaler's Harpoon (420,000) opens the bow spot.

## Rules
- `LOCATION_FIGHT.trench` makes every non-legend fight harder (see `docs/balance.md`); big swells shove the zone aside every 3-5 s. `TRENCH_WAVES` is about twice the open sea and grows in storms (`TRENCH_GAIN`).
- Giants (Narwhal, Orca, Humpback, Sperm Whale) only bite at the bow (`mode: "harpoon"`): wait for a spout, press `Space`, then the harpoon round (`HARPOON_GAME`: time the swinging aim, 2-4 hits, 5 spare harpoons plus 1 for a perfect sighting), then the normal reel fight. Running out of harpoons lets it escape.
- Kraken: three hits and the finest tackle. Moby Dick: four hits, a stormy night, Leviathan Rod + Abyss Reel + Titan Line, the harpoon, every giant found and level 15.
- Boats pitch and roll; the player rides them through `standOnDeck` in `scene.js` (turns the deck position by pitch and roll). Anything attached to the deck must follow it.
- Harpooneer milestone (all giants) hangs a carved whale at home. The save stores only whether the wreck was surveyed; the sea trial reads the collection.
