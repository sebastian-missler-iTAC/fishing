# The Deep Trench (late game)

The trench used to be a second spot on the offshore boat. It is now its own late-game area: rough, dark and dangerous, with its own boat, the hardest fights in the game and a harpoon for the giants.

## Getting there
- **Survey the wreck.** Once you own the small boat, use `E` at the trawler on the old pier west of the beach. Surveying the hull opens free harpoon practice at the rack.
- **Complete the sea trial.** Land the **Abyssal King** offshore in the first half of the night with at least a Master Rod, Pro Reel and Heavy Line, or log six different regular offshore fish. Prior catches count. The repair dialog can track the hunt as a rumour.
- **Fund the hull repairs.** Pay **45,000 coins** to finish repairing the trawler. The repaired boat floats upright, and `E` there sails to the Deep Trench. The deck is at `WORLD.trench`.
- **Bring tackle for the trench.** The stern and bow need a **Master Rod, Pro Reel and Heavy Line** or better. The spot label lists the missing tackle.
- **Buy the Whaler's Harpoon.** Trawler owners can buy it at the old pier rack for **75,000 coins**, opening the bow spot. The practice buoy is available before and after the purchase.

## The place
The water has its own swell: `TRENCH_WAVES` is about twice the height of the open sea and grows further in storms (`TRENCH_GAIN`). The trawler pitches and rolls on it, and the player rides the deck with it (see below).

The scenery is in `js/render/trench.js`:
- jagged sea stacks with foam collars
- a wrecked boat on the rocks
- a lighthouse sweeping its beam
- **the abyss**: a dark, slowly turning whirlpool beside the trawler with glowing plankton, where the stern spot casts
- bow spray and lightning bolts

The trench always looks stormy: it is overcast, with drizzle, haze and lightning whatever the forecast. A mast floodlight keeps the deck readable at night, and it swings forward onto the water while you harpoon.

## Harder fights
`LOCATION_FIGHT.trench` applies to every non-legendary fight there:
- progress ×0.78
- bursts ×1.25
- tension growth ×1.15
- catch zone ×0.88
- **big swells** every 3–5 s shove the zone aside for 0.9 s ("Big wave!")

Legends and myths keep their own boss tuning. Trench fish sell for about 1.5–1.8× their old prices to match.

## Harpoon round and giants
There are four **giants** (a new collection kind, "Giants"): Narwhal, Orca, Humpback Whale and Sperm Whale. They only bite at the bow spot (`mode: "harpoon"`), and their rarity tops out at Rare.

At the bow the flow is:
1. You watch the waves until there's a spout ("Thar she blows!"). The sighting gives you more time to react than a trench rod bite.
2. You press Space, and the **harpoon round** starts (`HARPOON_GAME`):
   - The giant surfaces and swims along the lane, then dives and comes up somewhere else.
   - The aim swings from end to end on its own. Throw with `Space` or a click when it turns green. The cue accounts for the 0.16-second flight, and a slightly late press has a short grace window.
   - Each species needs 2–4 hits and gives 5 spare harpoons, plus 1 more for a perfect sighting. It swims a little faster after each hit. Presses during a dive leave your harpoons untouched.
   - Running out of harpoons lets it escape.
3. After the last hit comes the normal reel fight. Spare harpoons give a small head start.

The 3D view shows the giant surfacing, its spouts, the harpoon in flight, the harpoons stuck in its back and the rope.

The **Kraken** needs three hits and the finest tackle. **Moby Dick** needs four hits, a stormy night at the trench, a Leviathan Rod, Abyss Reel and Titan Line, the harpoon, every giant found and level 15. If both are ready, an undiscovered one bites first, then the harder hunt.

## Collection and milestones
The collection now has 76 species. The trench tab has Fish, Odd catches, Giants and Legends & myths.

A new cosmetic milestone, **Harpooneer** (all giants), hangs a carved wooden whale from the rafters over the rug at home.

## Riding the boat
The boats pitch and roll with the waves. The player used to only move up and down and copy the boat's tilt, so off-centre they floated or sank through the deck. Now `standOnDeck` in `scene.js` turns their deck position by the boat's pitch and roll before lifting it, so they stay on the deck. Their facing turns with the boat too. The markers of the spots on board now ride with the deck.

## Save
Save v10 stores whether the wreck has been surveyed. The sea trial reads the collection. Existing trawler and harpoon owners keep access to their gear and travel, and already qualify for practice. Practice rounds can be replayed and never award catches or consume inventory.
