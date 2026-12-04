# Codex: next tasks for Driftwood Cove

Written 2026-12-04, after hunting H1–H5 (`main` at the commit that adds this file). Read `AGENTS.md` first: its rules
(stack, code placement, service worker, saves, controls, code quality, git) apply to every task here and win over this
file if they ever disagree.

## How to run this

- Work in **parallel subagents**, one per workstream (A–H below), each in **its own git worktree and branch**
  (`codex/<workstream>`), branched from `main`. Never push. Never merge into `main` yourself: leave each branch with
  clean commits and a short report (what changed, how it was checked, open issues). The user merges.
- **File ownership** is listed per workstream. Two workstreams that run at the same time must not edit the same files.
  The few shared files (`js/main.js`, `sw.js`, `style.css`, `TODO.md`) get only small, local edits; expect a trivial
  merge there and keep those edits in their own clearly named commits.
- `sw.js`: bump `CACHE` in every branch that changes a precached file (the user resolves the number on merge). Add new
  files to `PRECACHE`; `node tools/check-precache.mjs` must pass.
- Saves stay `SAVE_VERSION` 12. New state fields get safe defaults in `deserialize()` and must never throw.
- **Testing:** isolated Playwright only (never the user's own browser tab: it holds their real save). Serve with
  `node tools/serve.mjs <port>` (use a different port per subagent: 8081, 8082, ...). Before loading the game:
  unregister the service worker and clear caches from an off-app URL like `/icons/icon-192.png`, then load
  `?debug&reset` once (later reloads `?debug` only, or the save is wiped). Call `page.bringToFront()`, or headless
  frames get throttled to ~1 fps. `window.cozy` has `state`, `teleport(x, z, area)`, `setTime(ms)`,
  `setWeather(id|null)`, `saveNow()`, `renderInfo()`, `forceLetter(id)`; modules load with
  `await import('./js/game/world.js')`.
- **Done means:** no console errors; 1280×720 and 1440×900 look right (844×390 for touch-facing UI); save and reload
  still work; an offline reload works; `renderInfo().calls` at dusk stays under 250 near the change; and all node checks
  pass: `node tools/check-precache.mjs`, `node tools/hunt-check.mjs`, `node tools/hunt-sim.mjs`,
  `node tools/clues-check.mjs`, `node tools/balance-sim.mjs`, `node tools/progression-sim.mjs`.
- Keep the look: low-poly, soft and round (the style of `js/render/models/people.js`, `fauna.js`, `game.js`), warm
  palette, shared palette materials (every new material costs draw calls). Icons over text in the UI. No emojis in the
  UI or docs except the status markers.

### Suggested order

| Wave | Workstreams (in parallel) |
|---|---|
| 1 | A (people in the world), C (UI readability), D (map variety), E (vehicle lights) |
| 2 | B (small ambient animals; after A, it shares `js/game/life.js`), F (hunting follow-ups), G (bug list) |
| 3 | H (Phase 9: tour, docs, performance pass), then the optional `main.js` split (needs the user's OK) |

---

## Inventory: what exists and what is missing

**In `main` and in use:** the player, 22 named NPCs (`WORLD_OUTFITS` in `js/render/models/people.js`), all 14 game
animals plus 5 legends and the bundles (`js/render/models/game.js`), the bike, the truck, the small boat and the
trawler, and some ambient fauna: heron, marmot, eagle, frogs, songbirds, dragonflies, fish jumps, gulls, pond ducks and
honey butterflies.

**Built but never placed in the world** (they only show in the model galleries):

- People (`people.js`, gallery entries at the end): Maribel the beekeeper (`makeBeekeeper`), Lark the mail carrier
  (`makeMailCarrier`), Silas the woodcarver (`makeWoodcarver`), hikers (`makeHiker(0|1)`), anglers (`makeAngler(0|1)`),
  cyclists (`makeCyclist(0|1)`, riding pose), kids (`makeKid(0|1)`), foresters (`makeForester(0|1)`).
- Animals (`fauna.js`, `AMBIENT`): squirrel, hedgehog, badger, owl, woodpecker, otter, beaver, cat, dog, chicken,
  goose pair, crab, seal, puffin, blue and rose butterflies; also bear, sheep and cow (see the rule below).

**Rule from the user:** no big wild animal is ambient: every big animal in the wild is huntable. So:
- the **bear** stays out of the world (do not add it as ambience; adding it as game is a separate decision for the user);
- **sheep and cows** only as farm animals inside a fenced pen in the village or at a farm, never loose in the wild.
  Ask the user before adding them if in doubt; skip them otherwise;
- small animals (squirrel, hedgehog, birds, otter, beaver, crab, seal, puffin, cat, dog, chicken) are fine as ambience.

---

## A. People in the world

**Branch** `codex/people-world`. **Owns:** `js/game/life.js`, `js/render/life.js`, `MAP.npcs` / villager data in
`js/game/map.js` (only the NPC parts), `js/render/models/people.js` (only if a pose is missing).

1. Place Maribel, Lark and Silas as villagers with rounds, lines and a place they belong to:
   - Maribel at beehives near the meadow;
   - Lark walking a mail route between the houses;
   - Silas at a woodcarving bench near the sawmill or forest edge.
   Give each 4 lines (dawn/day/dusk plus one weather line), like `VILLAGER_ROLES` in `js/game/life.js`.
2. Roaming NPCs outside the village:
   - 2 hikers on forest and mountain trails;
   - 1 angler at each of 2–3 lakes, standing at the shore in the fishing pose and never blocking the player's casting
     spots;
   - 1–2 foresters in the Whispering Woods;
   - 2 kids playing near the village.
   Keep them off the hunting grounds' shooting lines where possible. If one stands in a hunting ground, arrows and
   bullets must not hit them: they are not obstacles for animals, but `firstObstacle` must treat them like a tree.
3. Cyclists: 1–2 NPCs riding bikes along the roads (reuse the bike model and the riding pose), looping a route, slowing
   near the player.
4. Villagers go home at night (user request, `TODO.md` §2): at about 22:00 game time villagers walk to their house
   door and disappear inside, and they come out again in the morning. Shop and kiosk keepers stay at their counters.
   Wren stays at her spot.
5. Talking: the new villagers can be talked to with `E` (`life.talk`). At most one clue each is fine but optional.
   If you add clues, `node tools/clues-check.mjs` must still pass.

**Checks:** draw calls at dusk in the village and on the busiest trail; NPCs never block doors, counters, piers or
bridges; save/reload has no effect on them (they are not saved).

## B. Small ambient animals

**Branch** `codex/fauna-world` (start after A is merged, or work only in new files and wire them in with a few lines).
**Owns:** a new `js/game/fauna.js` plus `js/render/fauna.js` if needed, small hooks in `js/render/life.js` and `js/main.js`.

- Spread the small animals by biome, a handful near the player at a time, all **non-interactive** and **not
  huntable**:
  - forest: squirrels (climb pose), a hedgehog at dusk, an owl at night, a woodpecker by day;
  - rivers and lakes: otters and beavers, plus a goose pair;
  - coast: crabs on the beach, seals on rocks, puffins on the cliffs;
  - village: a cat, a dog and chickens near a house;
  - meadows: blue and rose butterflies.
- Use the time of day (owls only at night and so on). They flee or hide when the player comes close.
- Animals on a hunting ground must not be confusable with game: keep them small, or keep them off the grounds.
- **Performance:** bake or batch distant ones like `bakeActor` does for butterflies in `js/render/scene.js`. Stay under
  250 draw calls at dusk.

## C. UI readability (user requests, `TODO.md` §3c)

**Branch** `codex/ui-readability`. **Owns:** `style.css` (dialog and toast sections), `index.html`, `js/ui/guide.js`,
`js/ui/ui.js` (dialog layout only), a new settings field in the settings UI.

1. Dialog lines (villagers, keepers, Wren and Hugo) sit at the **bottom** of the screen, are **bigger**, and use the
   **letter font** (the handwritten font of the bottle letters, `--letter-hand` in `style.css`).
2. **Treasure and easter-egg reward card:** replace the small, quickly fading popup with a card that stays until closed
   (`E` or a click). It names the reward clearly (coins with the amount, a cosmetic with a picture, a new letter) and
   says where it went (shelf, Letters tab).
3. **Fixed dialog sizes:** tabbed dialogs (Village orders: Orders and Rumours, the collection board, the shops) must not
   jump in size between tabs. Give each a fixed width and height (sized for its largest tab) and let the body scroll.
4. **UI size slider** in Settings (80–140%), via a CSS variable or root font size, saved with the other settings in
   `localStorage`. Check 1280×720, 1440×900 and 844×390 at 80% and 140%.

## D. Map variety (`TODO.md` §2)

**Branch** `codex/map-variety`. **Owns:** `js/game/terrain.js` (scatter and decor), `js/render/environment.js`,
`js/render/models.js` (new props), the map regions in `js/game/map.js` (not the NPCs).

1. **More tree kinds**, sharing palette materials: willow by the water, autumn maple, a dead snag, a big old oak,
   saplings, fruit trees in the village. Birch already exists on the heath (`REGION_DETAIL`).
2. **2–3 real dense forests** with their own character:
   - a dark pine forest on the way to the Mountain Lake;
   - a birch and fern grove near the Forest Lake;
   - a mossy old-growth patch along the Forest River.
   Give them clearings, fallen logs, undergrowth and a path through. **Do not** make the hunting grounds unplayable:
   trees are shot obstacles (`obstacles()` in `js/main.js` reads `terrain.trees()` and `terrain.rocks()`), so keep open
   lanes in the Whispering Woods.
3. **Roadside variety:** fences, haystacks, carts, signposts, benches, wood piles, a picnic spot, ruins, beehives (for
   Maribel), scarecrows, viewpoints, campfire spots, rock formations.
4. The mountain peaks are not visible as a backdrop (`TODO.md` §4). Add a cheap far backdrop if it fits the budget.

**Checks:**
- triangle budget (~600k) and draw calls at dusk in each changed area;
- the props must not block the paths to doors, piers or casting spots;
- `node tools/hunt-sim.mjs` must still pass: the sim has no map, but report if the woods became much denser.

## E. Vehicle lights (`TODO.md` §1 and §2)

**Branch** `codex/vehicle-lights`. **Owns:** `js/render/vehicles.js`, `js/render/models/vehicles.js`.

1. **The truck has only one headlight beam at night**: `addHeadlight()` adds one `SpotLight` at `x = 0`, while the
   model has two lamps at `x = ±0.64`. Preferred fix: keep one real light for the ground and add two soft additive cone
   meshes (the trench lighthouse beam trick), so the player sees two beams without a second dynamic light.
2. **Bike headlight** at dusk and night: a small front lamp with a glow and an additive cone, no new dynamic light.

**Checks:** no shader-recompile stutter when the lights switch on; draw calls at night with both vehicles in view.

## F. Hunting follow-ups

**Branch** `codex/hunting-followups`. **Owns:** `js/game/hunting.js`, `js/game/hunt.js`, `js/render/hunt.js`, the
hunting parts of `js/game/content.js` and `js/main.js`, `tools/hunt-sim.mjs`.

1. **Save the legend sightings:** `game.legendSeen` (legend id → the game day it appeared) is not saved, so a reload
   allows a second sighting the same day. Move it into the state (v12, safe default `{}`), sanitize it in
   `deserialize()`, and keep only known legend ids.
2. **"All 5 legends" milestone** (`MILESTONES` in `content.js`, `milestoneProgress` in `js/game/collection.js`) with a
   cosmetic reward at home, for example a mounted white antler crown or a legend plaque wall in `js/render/scene.js`.
   Fish milestones must not change.
3. **Golden Pheasant at the reed edge:** today it is dawn + rain anywhere in the marsh. Let it spawn only near reeds or
   pools (`REGION_DECOR` pools in `js/game/terrain.js`), via a spawn-spot filter for that species in `createHunt`.
4. **Highland obstacles in the sim:** the scree blocks many rifle shots in the real game (2 of 6 test shots). Measure
   the share of blocked lines of sight on the Highland Slopes (sample shooter and animal points 15–22 apart on walkable
   ground against `terrain.rocks()`/`trees()`), give `tools/hunt-sim.mjs` a per-ground terrain factor from that, and
   re-tune highland values (only those) so the rifle row stays at 0.7–1.3x of fishing. Explain the numbers in the
   commit.
5. **Wind indicator:** wind pushes arrows but the player cannot see it. Add a small HUD wind arrow (icon) shown only
   while a bow is in hand.
6. The bag's empty text says "Go fishing!" even for hunters; make it neutral.

## G. Bug and polish list (`TODO.md` §3 and §4)

**Branch** `codex/polish-bugs`. Small, independent fixes; one commit each. **Owns:** whatever each fix needs, but stay
out of files owned by a workstream running at the same time.

- The Forest Lodge keeper stands behind his building; Finn's and Birch's counters are hidden behind roofs (camera cut or
  keeper position).
- The secret glint is very subtle, even after two enlargements.
- The keeper clue chip in the shop header: verify it in the real game (it works for Hugo; check a kiosk too).
- The bait model on the bobber is tiny.
- The bait picker brushes the minimap at 844×390.
- A road-cap bulge where roads meet bridges.
- About 101 Mountain Lake shore samples are unreachable on foot: check whether good casting spots are lost.
- The aim arc starts high, at the rod tip.
- Legends and myths: show their water as always known in the clue card (`js/game/clues.js`, `js/ui/clueCard.js`); the
  board already lists them under their water.

## H. Phase 9: tour, docs, performance (`TODO.md` §4)

**Branch** `codex/phase9`. Start after C (it shares `js/ui/guide.js`).

1. **Wren's tour for the open world** (`js/game/tutorial.js`, `js/ui/guide.js`): village, cast at the pond, the Permit
   Office, a kiosk, the map, the garage. Keep step events (`tourEvent(id)` in `js/main.js`); old saves keep working.
2. **The welcome journey strip** shows only 5 stops; match the permit chain (Pond → Forest Lake → Mountain River →
   Forest River → Mountain Lake → Sea → boat → trench), plus a hint that hunting starts at Hugo's lodge.
3. **Full sim pass** and update `docs/balance.md` with the hunting numbers from `node tools/hunt-sim.mjs`.
4. **Performance pass**, especially at dusk: report draw calls and triangles at the village, each lake, each hunting
   ground and the sea. Fix the worst spots by batching, not by removing content.
5. **Docs:** `README.md` (controls, map, progression) and the divergence list in `AGENTS.md` for everything A–G added.

## Optional, only with the user's OK: split `js/main.js`

`js/main.js` is about 1,750 lines (hunting, letters, tours, rumours, vehicles, the main loop). Propose a split first
(for example `js/app/hunting.js`, `js/app/letters.js`, `js/app/tours.js`, keeping `main.js` as the wiring and the loop),
wait for the user's OK, and do it **after** every other branch is merged: it touches everything. No behaviour change,
same checks as above.
