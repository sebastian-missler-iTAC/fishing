# Codex: next tasks for Driftwood Cove

Written 2026-12-05, refreshed 2026-12-06. Everything from the earlier Codex waves, including the living-world wave
(`codex/dense-scenery`, `codex/ambient-motion`), is merged into `main`. Claude's "drop the hunt counts" commit
(`dd3ab2b`) is on `main`, so task 1 can start.

**Claude is working in parallel** on two branches (`claude/projects`, `claude/old-mine`): village restoration projects
(a Projects tab on Nell's board, the Old Pier) and the Old Mine hunting area (`js/game/hunting.js`, `content.js`,
`world.js`, `state.js`, `main.js`, `js/render/secrets.js` and new mine and project files). Avoid those files where your
task allows. If you must touch one, keep the change small and mention it in your report, because the user will merge
both sides.

## For the orchestrator (read this, then spawn subagents)

You are the coordinator. **Do not do the tasks yourself.** Spawn one subagent per task below and use a **cheaper,
smaller model** for them; these are well-scoped tasks. Give each subagent the "Shared rules" section plus its own task
section, word for word.

- **Run tasks 1, 2 and 3 in parallel.** They touch different files.
- **Run task 4 last**, after you have reviewed tasks 1–3 and the user has merged them.
- **Your job as coordinator:**
  - start the subagents;
  - read their reports;
  - check that each branch has commits (`git log main..codex/<name>`) and that the node checks pass on it;
  - give the user one short summary: branch, what changed, what is open.
- **Never merge into `main` and never push.** The user merges.
- **One rule went wrong last time:** three branches ended with no commits, only uncommitted edits in the worktree. Every
  subagent must commit its work on its branch before it reports.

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
  - New files go into `PRECACHE`.
  - Relative URLs only.
- **Saves:**
  - Don't change `SAVE_VERSION` (currently 13).
  - New state fields get safe defaults in `deserialize()`, never throw, and go into the rich save in
    `tools/save-check.mjs`.
  - Never change save data or balance numbers unless your task says so.
- **Testing:** isolated Playwright only. Never the user's own browser tab: it holds their real save.
  - Serve your worktree with `node tools/serve.mjs <your port>` in the background, and stop it at the end.
  - First open `http://localhost:<port>/icons/icon-192.png`, unregister service workers and delete all caches.
  - Start with a fresh isolated browser context for empty save storage. Load `?debug` and call `page.bringToFront()`.
  - `window.cozy` has `state`, `game`, `ui`, `teleport(x, z, area)`, `setTime(ms)`, `setWeather(id|null)`,
    `saveNow()` and `renderInfo()`.
- **Done means:**
  - no console errors;
  - 1280×720 and 1440×900 look right (844×390 if the change touches touch UI);
  - save/reload and an offline reload work;
  - dusk draw calls (`cozy.renderInfo().calls`) under 250 near the change;
  - all node checks pass: `node tools/check-precache.mjs`, `save-check`, `hunt-check`, `hunt-sim`, `clues-check`,
    `balance-sim`, `progression-sim` and `species-table` (all in `tools/`).
- **Look:** low-poly, soft and round, a warm palette, shared palette materials, icons over text (`docs/ui-style.md`).
  No emojis.
- **Report** (short):
  - branch and commits;
  - what changed;
  - how you checked it;
  - screenshot paths (keep screenshots out of the commits);
  - what is open.

## Task 1: same collection slots for fish and animals (port 8081, branch `codex/collection-parity`)

The house collection board (`js/ui/ui.js`: board slots, `exhibitHtml`, `specimenStats`, `huntingExhibit`) should show
fish and hunted animals the same way. Claude already removed the per-animal counts: no "Collected", "Clean shots" or
per-rarity counts, because the user doesn't want them.

- **Board slots:** fish and animal slots use one shared layout and size: portrait or silhouette, name, the record's
  rarity icon and its measure (cm for fish, kg for animals). Factor a shared slot helper instead of two near-copies.
- **Exhibits:** a fish exhibit and an animal exhibit show the same fields in the same order: picture, place, best
  measure, rarity, value or "sold for", where it is now (bag, cooler, trophy wall), and shot quality for animals only.
- **No new counters.** Don't add any count of how often something was caught or hunted.
- **Report:** screenshots of a fish and an animal slot row and of both exhibits.

## Task 2: performance pass at the plaza (port 8082, branch `codex/perf-plaza`)

The busiest view, the village plaza at dusk with villagers and a cyclist, is at about 195 draw calls in headless
software GL (shadow pass included). The real game shows up to about 230, and the budget is 250.

- **Measure** draw calls and frame time at dusk at: the plaza, market, inn, beach, woods, a lake with wildlife and the
  sea on the boat.
- **Find savings with no visual or gameplay change.** Candidates:
  - villager rigs (`js/render/people.js` `batchPerson` and `freezePerson`, `js/render/life.js` `animateAt`), including
    separate shoe and knee meshes;
  - scenery split by sway variant;
  - shadow casters on small or distant meshes;
  - unbatched static props;
  - per-frame allocations.
- **Keep:** the deliberate rule that every villager on screen animates (commit `8469f56`).
- **Report:** a before/after table per spot.

## Task 3: small polish (port 8083, branch `codex/small-polish`, one commit per item)

1. **Keeper clue wording:** at the River Camp kiosk Tomas only says "Quick Reel", while the clue's fact line shows
   "Quick Reel, Strong Line" (the fish's real gear).
   - Make every keeper's lines in `js/game/clues.js` (`KEEPER_CLUES`) match the facts they teach.
   - Extend `tools/clues-check.mjs` so a mismatch fails.
2. **Rod hover ring on water:** the ring that follows the mouse with the rod (`updateHover` in `js/render/scene.js`)
   was only checked on land.
   - Check it over the pond, a river, the sea from the boat deck and the trench.
   - It must sit on the water surface, never under it.
3. **Secret glint at the waterfall:** from the normal approach, it lands at the top screen edge or under the HUD.
   - Check whether the spot is still findable.
   - If not, move the glint or prop slightly (the secret data). Don't change the reward or where it is.
   - **Skip the Old Mine glint.** Claude is changing the mine door right now (project stages and a door into the new
     cave).
4. **Offshore has fewer species:** at day it has 7 regular species, fewer than the Sea Shore's 9. The user wants each
   later water to have at least as many as the one before.
   - Report the numbers from `node tools/species-table.mjs` and a proposal (which existing species' time windows to
     widen).
   - **Don't change it**; it's a balance decision for the user.

## Task 4: playtest round with a bug list (port 8084, branch `codex/playtest`; only after tasks 1–3 are merged)

Play like a new player for a long session (isolated Playwright):
1. **A fresh start:**
   - New Game from the title (`?debug&title`), and Wren's full tour.
   - The first fish, Nell's order and the Forest Lake permit.
   - The bike and the bow from Hugo.
2. **Hunting and night:** hunting in the woods and at a lake (pick-up, selling), then a night with the `F` flashlight
   and the bike light.
3. **Saves and the house:** saving and loading, an offline reload, the house gallery and the collection board.
4. **Later stages:** jump ahead with `cozy.state` (coins, permits) and check the sea, boat, trawler, trench and harpoon.

**Write `docs/playtest-2026-12.md`:**
- every bug (steps, expected, actual, screenshot path);
- every confusing moment;
- balance impressions (where it feels too slow or too fast).

**Fixes:** only obvious one-line bugs, each in its own commit; list everything else. Commit the report on the branch.
