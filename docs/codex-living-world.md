# Codex: a denser, livelier world for Driftwood Cove

Written 2026-12-06. This is a separate wave from `docs/codex-next.md`. **Don't run that file's Task 2 (performance pass at
the plaza) at the same time as this wave**: both change what the draw-call budget measures. Run the performance pass
after this wave is merged.

**Claude is working in parallel** in `C:\code-projekte\fishing` on villager movement (random daily routines, cyclists on
varying routes, villagers chatting). Claude owns these files; **don't edit them**:

- `js/game/life.js`
- `js/render/life.js`
- `js/render/models/people.js`
- `tools/life.html`, `tools/life-check.mjs`

Read them freely. If a task seems to need a change there, write it into your report instead.

## For the orchestrator (read this, then spawn subagents)

You are the coordinator. **Do not do the tasks yourself.** Spawn one subagent per task and use a **cheaper, smaller
model** for them. Give each subagent the "Shared rules" section plus its own task section, word for word.

- **Run tasks 1 and 2 in parallel.** They touch different files (see each task's "Files").
- **Your job as coordinator:**
  - start the subagents;
  - read their reports;
  - check that each branch has commits (`git log main..codex/<name>`) and that the node checks pass on it;
  - give the user one short summary: branch, what changed, draw calls before and after, what is open.
- **Never merge into `main` and never push.** The user merges.
- **Every subagent commits its work on its branch before it reports.** Last time three branches ended with only
  uncommitted edits.

## Shared rules (give these to every subagent)

- **Rules and stack:**
  - Read `AGENTS.md` first. Its rules win over this file.
  - Plain JavaScript ES modules, HTML, CSS and Three.js; no build step, no npm, no frameworks.
- **Git:**
  - Work in **your own git worktree** on your own branch `codex/<task-name>`, created from the current `main`.
  - Never edit `C:\code-projekte\fishing` itself; it is the user's and Claude's working copy.
  - Commit on your branch with clear messages, one commit per logical change, **before** you report.
  - Never push, never merge.
- **Code placement:** game rules and content in `js/game/` (no DOM, no Three.js), rendering in `js/render/` (reads
  state only), UI in `js/ui/` through handlers wired in `js/main.js`.
- **Service worker:**
  - Bump `CACHE` in `sw.js` once on your branch if you changed any precached file.
  - New files go into `PRECACHE`. `node tools/check-precache.mjs` verifies it.
  - Relative URLs only.
- **Saves:** don't change `SAVE_VERSION` or the save shape. Nothing in this wave needs saving. Never change balance
  numbers.
- **Art:**
  - All art is procedural: low-poly, soft and round, a warm palette, shared palette materials (`js/render/kit.js`,
    `models.js`). No asset files, no textures from the web.
  - Static scenery is batched by material. Custom shaders need a unique `customProgramCacheKey`.
  - Visual direction: `.claude/skills/cozy-game-design/SKILL.md`.
- **Performance budget (hard):**
  - Dusk draw calls, `cozy.renderInfo().calls` (shadow pass included), stay **under 250** in the busiest views: the
    village plaza, the market, the inn, the beach and the woods.
  - Measure before and after at each view and put the table in your report.
  - Small props never cast shadows. Only chunks within `SHADOW_RANGE` cast at all (`js/render/environment.js`).
  - No per-frame allocations. Animate with shader uniforms or one shared update loop, not one object per prop.
- **Walkability:** new solid props must never block:
  - roads and bridges;
  - building doors and shop counters;
  - casting shores, piers and the harpoon spot;
  - vehicle parking and the garage yard;
  - Wren's tour path;
  - hunting spawn points (`huntPlaces`).

  Check the player can still walk every road, and that the bike and the truck can still drive them.
- **Testing:** isolated Playwright only. Never the user's own browser tab: it holds their real save.
  - Serve your worktree with `node tools/serve.mjs <your port>` in the background, and stop it at the end.
  - First open `http://localhost:<port>/icons/icon-192.png`, unregister service workers and delete all caches.
  - Use a fresh isolated browser context. Load `?debug` and call `page.bringToFront()`.
  - `window.cozy` has `state`, `game`, `teleport(x, z, area)`, `setTime(ms)`, `setWeather(id|null)`, `saveNow()` and
    `renderInfo()`.
- **Done means:**
  - no console errors;
  - 1280×720 and 1440×900 look right;
  - save/reload and an offline reload work;
  - the draw-call budget above holds;
  - all node checks pass: `node tools/check-precache.mjs`, `save-check`, `hunt-check`, `hunt-sim`, `clues-check`,
    `balance-sim`, `progression-sim` (all in `tools/`).
- **Report** (short):
  - branch and commits;
  - what changed;
  - the draw-call table;
  - screenshot paths for before and after at the same camera spots (keep screenshots out of the commits);
  - what is open.

## Task 1: denser scenery (port 8085, branch `codex/dense-scenery`)

The user wants the map "even more alive and dense". Today, open areas between the village, the woods and the waters read
as empty grass. Fill them so that every screen while walking has something to look at, without cluttering paths.

- **Ground cover everywhere outside roads:**
  - grass tufts, wildflower patches (colour by area), clover, fern and bracken under trees;
  - mushrooms in damp woods, pebbles and small rocks, fallen leaves under oaks.
  - Use instanced or merged batches per material and chunk. Density should vary: clearings stay open, forest edges get
    undergrowth.
- **Water edges:**
  - reeds and cattails at the pond, the lakes and the slow river parts, and lily pads on calm water;
  - driftwood, shells and beach grass on the shore, and rocks with moss along the fast river.
  - Keep casting spots clear.
- **The village is lived in:**
  - flower boxes under windows, crates and barrels at shops, a laundry line at houses, firewood stacks;
  - garden patches with fences, benches at the plaza and the pier, lamp posts along the main roads (lit at dusk through
    the existing lamp material, no new lights), market stall awnings, potted plants at doors, a notice board clutter of
    small papers.
- **Between places:**
  - more of the roadside props `map.js` already has (fenced lanes, haystacks, wells, carts, old walls, milestones,
    picnic spots);
  - a few new small scenes: a woodcutter's clearing with stumps and an axe in a log, a beehive row near the orchard, a
    scarecrow field, a fishing hut with nets drying at the forest lake, a stone bridge shrine.
  - Each scene is static, batched and placed in `js/game/map.js` as data.
- **Forests:** raise the forest `density` where it still reads thin, especially the woods by the forest lake and the
  creek, as long as the budget holds. Mix in the newer tree kinds (spruce, poplar, blossom, windPine) where they fit
  the area's character.
- **Files:** `js/game/map.js` (data only), `js/render/environment.js`, `js/render/models.js`, `js/render/kit.js`, and
  new files under `js/render/models/` if `models.js` grows too big.
- **Check the map preview** (`tools/map.html`) still works and shows the new scenes.

## Task 2: ambient motion (port 8086, branch `codex/ambient-motion`)

Things that move without being villagers or huntable animals make the world feel alive. Everything here is render-only
and cosmetic: no game state, no interaction, nothing huntable. The village stays free of huntable animals; small
cosmetic birds in the sky are fine.

- **Smoke and light:**
  - chimney smoke from lived-in houses, the bakery and the inn (soft puffs, thicker in the morning and evening, blown
    by the wind direction the game already has);
  - window light flicker at night.
- **Sky and air:**
  - small bird flocks crossing the sky now and then, gulls circling over the beach and the sea dock;
  - butterflies over flower patches by day, fireflies at dusk near water and meadows, dust motes in sunbeams in the
    woods;
  - falling leaves near oaks and blossom petals at the orchard.
- **Cloth and plants:** flags, banners, market awnings and laundry swaying with the wind; reeds and tall grass swaying
  (reuse the existing sway shader variants if possible, without new draw calls per variant).
- **Water:**
  - sparkles on the water in sun;
  - rings from rising fish now and then (cosmetic only, not tied to the fishing rules);
  - a small sailboat and a rowing boat drifting slowly on the sea far from the docks;
  - foam at the waterfall foot and the fast river bends.
- **Weather tie-in:** rain makes smoke flatter and hides butterflies; fog dims fireflies and fades the far boats; storms
  stop the boats and the birds.
- **Files:** a new `js/render/ambience.js` (one module, one update loop, pooled objects), hooked into
  `js/render/scene.js` with the fewest lines possible. Don't edit `js/render/life.js` or `js/game/life.js`.
- **Turn off with the camera far away or indoors**, and respect the existing quality or low-power settings if there
  are any.
