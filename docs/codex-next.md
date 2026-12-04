# Codex: next tasks for Driftwood Cove

Written 2026-12-04, after hunting H1–H5 (`main` at the commit that adds this file). Read `AGENTS.md` first: its rules
(stack, code placement, service worker, saves, controls, code quality, git) apply to every task here and win over this
file if they ever disagree.

## Status: where you stopped (2026-12-04, out of tokens)

**All six branches are merged into `main`:** people-world, fauna-world, map-variety, vehicle-lights, polish-bugs and ui-hud.
- The only conflicts were `CACHE` numbers in `sw.js`; it is now v102.
- Every node check passes on `main`, including the new `tools/save-check.mjs`.
- In Playwright: no console errors, save and reload work, the offline reload works, and 1280×720 and 1440×900 look right.
- Dusk draw calls: plaza 152, garage 93, woods 83, heath 71, marsh 103, highlands 74, sea 101 (all under 250).

**Start every new branch from the current `main`.** The old `codex/*` branches are merged, so don't commit to them again. The temporary worktree `C:/Users/sebas/AppData/Local/Temp/driftwood-combined-check` is no longer needed.

**Also on `main` now, from Claude:**
- F, the hunting follow-ups;
- `tools/save-check.mjs`: add any new state field to its rich save;
- bigger goose, Ghost Goose and turkey models;
- NPC model fixes in `js/render/models/people.js` (hat bands, axe, tray, net, kite, hive, knife);
- **NPC portraits:** `js/render/npcPortraits.js` exports `npcPortrait(outfitId)` (a PNG data URL or null), passed to the UI as `handlers.npcPortrait`. Gallery: `tools/npc-portraits.html`.

**Resume here, in this order (branch `codex/resume` from `main`):**

1. **Use the NPC portraits in the UI.** Use `<img src="${handlers.npcPortrait(outfit)}" alt="" draggable="false">`, and keep today's icon or SVG when it returns null:

   | Place | Where | Outfit id |
   |---|---|---|
   | Wren's tour | `#guide-portrait` in `js/ui/guide.js`, replacing `GUIDE_PORTRAIT` | `guide` |
   | Hugo's hunting tour | the same element, replacing `HUNTER_PORTRAIT` | `hugo` |
   | Shop and kiosk header plus the keeper's line | `openShop` in `js/ui/ui.js` (`.shop-keeper`, `#shop-line`) | from `shop.npc`: store `shopkeeper`, tackle `finn`, lodgeKiosk `birch`, campKiosk `tomas`, hutKiosk `ingrid`, beachKiosk `kai`, hunter `hugo` |
   | Orders dialog (Nell) | `#orders-dialog` heading | `courier` |
   | Permit dialog (Agnes) | `#permit-dialog` heading | `agnes` |
   | Garage (Rosa) | `#garage-title` | `rosa` |
   | Boat purchase (Olsen) | `#unlock-art` in the dock boat purchase | `sailor` |
   | Villager chat toast | `case "villager"` in `js/main.js` | `it.outfit` |

   Then delete the now unused hand-drawn SVG portraits.
2. **Hunting wind arrow** (section F): a small HUD wind arrow, shown only while a bow or longbow is in hand, from `huntWind()` in `js/main.js`. Fit it into the new HUD style. (The empty-bag text is already neutral.)
3. **Verify the treasure and easter-egg reward card:** it must stay until closed (`E` or a click), name the reward and say where it went. Build it if it's missing.
4. **G leftovers:**
   - the Forest Lodge keeper standing behind his building;
   - verify the keeper clue chip at a kiosk;
   - the ~101 unreachable Mountain Lake shore samples;
   - the bait picker vs the minimap at 844×390.
5. **Wave 3 (H):** Wren's tour for the open world (show the new hotbar), the journey strip, the sim pass plus `docs/balance.md`, the performance pass and the docs (README, AGENTS divergence list for everything A–G added).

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
  pass: `node tools/check-precache.mjs`, `node tools/save-check.mjs` (add any new state field to its rich save), `node tools/hunt-check.mjs`, `node tools/hunt-sim.mjs`,
  `node tools/clues-check.mjs`, `node tools/balance-sim.mjs`, `node tools/progression-sim.mjs`.
- Keep the look: low-poly, soft and round (the style of `js/render/models/people.js`, `fauna.js`, `game.js`), warm
  palette, shared palette materials (every new material costs draw calls). Icons over text in the UI. No emojis in the
  UI or docs except the status markers.

### Suggested order

| Wave | Workstreams (in parallel) |
|---|---|
| 1 | A (people in the world), C (UI style system and HUD redesign), D (map variety), E (vehicle lights) |
| 2 | B (small ambient animals; after A, it shares `js/game/life.js`), G (bug list) |

F (hunting follow-ups) is done by Claude in parallel. Don't start it; see section F for the files to leave alone.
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

## C. UI style system and HUD redesign (user request)

**Branch** `codex/ui-hud`. One subagent, in sequence: the steps share `style.css`, `index.html` and `js/ui/ui.js`.
**Owns:** `style.css`, a new `ui.css` (or `css/ui-kit.css`), `index.html`, `js/ui/ui.js`, `js/ui/icons.js`,
`js/ui/guide.js`, `js/ui/mapView.js` (minimap only), the HUD parts of `js/main.js`. Nobody else touches these
files while C runs.

**The problem the user sees:** the HUD and the dialogs are separate pieces that don't belong together.
- The top left has a level chip, coins, a time chip with a moon, a weather chip, a region line, the collection count,
  a streak chip, the tour card, the lake goal and the rumour. Each card has its own shape and spacing.
- The bag, skills, cooler, map and menu pills sit in one corner, the bait, tool and cast buttons in another, and the
  minimap is on its own.
- Icons vary in stroke weight, size and style.

**Direction:** the comfortable feel of farming and life sims, like Stardew Valley's bottom hotbar and its one
consistent framed style. Use only the layout idea and the coherence. Do **not** copy its art, frames, fonts or
colours. Keep our own warm palette (`--paper`, `--wood`, `--leaf`, `--coin`), the rounded font and the soft low-poly
look. Icons over text everywhere.

1. **A shared UI kit stylesheet** (do this first; everything else builds on it).
   - One file for design tokens and components, precached in `sw.js`:
     - colours, including the existing map and letter variants as themes;
     - a type scale, spacing, radii, borders, shadows, z-index layers;
     - the UI scale variable for step 6.
   - Components:
     - the frame or panel (one wooden or paper frame used by every HUD card and dialog);
     - the slot (an item cell with a count badge and selected, locked and empty states);
     - buttons and icon buttons;
     - tabs, badges and chips, progress bars (XP, time of day, cast power, tension);
     - tooltips and toasts, the dialog shell (header with an icon, scrolling body, footer).
   - Move the existing rules onto these classes. Delete the duplicates in `style.css`; it holds about 1,560 lines
     today and many dialogs restyle the same things.
   - Add a short `docs/ui-style.md`: the tokens, the components, and "use these, don't invent new card styles".
     AGENTS.md links to it.
2. **Top-left status cluster, redesigned as one piece.** One framed panel shows:
   - level and XP;
   - coins;
   - a clock with a day-phase dial, with weather and moon as small icons on the dial;
   - the region name.
   Streak, rumour, lake goal and tour become compact rows or chips attached under it in the same frame style, not
   loose cards. The collection count moves to the house board (it is noise on the HUD).
3. **Bottom hotbar**, centred, in the slot style:
   - Slots:
     - tools: rod, bow, longbow or rifle (only the owned ones);
     - the equipped bait with its stock count (clicking it opens the bait picker above the bar);
     - the bag with a fill count;
     - the cooler (only when the truck is near).
   - The selected tool is highlighted. `1`–`6` select slots: today digits are used only inside the sleep dialog
     (`ui.js` around line 303), so they are free in the world. `Q`, `B` and `I` keep working.
   - The menus (skills, map, pause) become a small icon group at the bar's end or the top right, in the same style.
   - Touch: the bar stays at the bottom. The cast or shoot button sits at the bottom right above it and must not
     cover it. The catch minigame meters, the hunting reticle and the cast meter must not overlap the bar. Check this
     at 844×390.
   - Hide or dim the bar while riding, at home, in dialogs and during the catch fight, as the current buttons do.
4. **Minimap:**
   - a round or rounded-square frame in the kit style;
   - a north marker and the player arrow;
   - icons for shops, kiosks, the permit office, the lodge and the pinned rumour, from the same icon set as the big
     map (`mapView.js`);
   - a smooth rotation or position update every frame, not jumpy;
   - it never collides with the hotbar or the top-left panel at any of the test sizes.
5. **One icon set.**
   - Redraw `js/ui/icons.js` (and the bait icons in `js/ui/baitIcons.js`) on one grid, for example 24×24, with one
     stroke weight, rounded caps, a fill plus an outline in the palette, and the same visual size.
   - Keep the exported names so callers don't change.
   - Check every icon side by side in a small gallery page, `tools/icons.html` (like `tools/portraits.html`).
6. **Dialogs on the kit** (the user requests from `TODO.md` §3c):
   - Dialog lines (villagers, keepers, Wren, Hugo) sit at the bottom of the screen, bigger, in the letter font
     (`--letter-hand`).
   - The treasure and easter-egg reward card stays until closed (`E` or a click), names the reward clearly (coins with
     the amount, a cosmetic with a picture, a new letter) and says where it went (shelf, Letters tab).
   - Tabbed dialogs (village orders, the collection board, the shops) keep a fixed size per dialog with a scrolling
     body. They no longer jump between tabs.
   - The bag, the cooler and the shops use the same slot grid as the hotbar.
   - A UI size slider in Settings (80–140%), saved with the other settings in `localStorage`.

7. **Hunting HUD bits** (moved here from F): the wind arrow and the neutral empty-bag text, see section F.

**Checks:**
- 1280×720, 1440×900 and 844×390, each at 80% and 140% UI size;
- every dialog opened once: bag, cooler, every shop type, skills, permits, map, board tabs, letters, orders and
  rumours, the pause menu, sleep, the catch card, the gold card, the guide;
- keyboard only, `E`/`Esc`/`Space` behaviour unchanged (catching inputs never close the catch card);
- no console errors; offline reload (the new CSS file is precached);
- screenshots before and after in the report.

**Commits:** the kit plus migration with no visual change intended, then the top left, the hotbar, the minimap, the
icons and the dialogs, each separately.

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

## F. Hunting follow-ups: Claude is doing these, not Codex

**Do not work on F.** Claude is doing F1–F4 right now, directly on `main`:
- saving the legend sightings;
- the "all 5 legends" milestone with a home trophy;
- the Golden Pheasant at the reed edge;
- the highland blocked-shot terrain factor in `tools/hunt-sim.mjs`.

While that runs, **do not edit:**
- `js/game/hunting.js`, `js/game/hunt.js`, `js/render/hunt.js`;
- `tools/hunt-sim.mjs`, `tools/hunt-check.mjs`;
- the hunting and `MILESTONES` parts of `js/game/content.js`, and `js/game/collection.js`;
- the home trophy and shelf code in `js/render/scene.js`.

`js/main.js` and `js/game/state.js` get small edits from Claude (`legendSeen` moves into the state). Rebase on `main`
before merging your branch.

Two small hunting UI items belong to **C** instead. Do them after the hotbar:
- **Wind indicator:** wind pushes arrows, but the player cannot see it. Add a small HUD wind arrow (an icon), shown
  only while a bow or longbow is in hand. Use `huntWind()` in `js/main.js`, which returns
  `{ dx, dz, speed }`.
- The bag's empty text says "Go fishing!" even for hunters. Make it neutral.

## G. Bug and polish list (`TODO.md` §3 and §4)

**Branch** `codex/polish-bugs`. Small, independent fixes; one commit each. **Owns:** whatever each fix needs, but stay
out of files owned by a workstream running at the same time.

- The Forest Lodge keeper stands behind his building; Finn's and Birch's counters are hidden behind roofs (camera cut or
  keeper position).
- The secret glint is very subtle, even after two enlargements.
- The keeper clue chip in the shop header: verify it in the real game (it works for Hugo; check a kiosk too).
- The bait model on the bobber is tiny.
- A road-cap bulge where roads meet bridges.
- About 101 Mountain Lake shore samples are unreachable on foot: check whether good casting spots are lost.
- The aim arc starts high, at the rod tip.
- Legends and myths: show their water as always known in the clue card (`js/game/clues.js`, `js/ui/clueCard.js`); the
  board already lists them under their water.

## H. Phase 9: tour, docs, performance (`TODO.md` §4)

**Branch** `codex/phase9`. Start after C is merged (it shares `js/ui/guide.js`, and the tour must point at the new hotbar).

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
