# Codex: what is left for Driftwood Cove

Written 2026-12-05 (`main` at `a405512`, cache v123); sections A to E marked done the same day. Read `AGENTS.md` first: its rules (stack, code placement,
service worker, saves, controls, code quality, git) apply to every task here and win over this file if they ever
disagree. `TODO.md` is the short checklist of the same work.

## Claude's changes (landed on `main`, kept for reference)

These are merged. They touch `js/main.js`, `js/game/hunting.js`, `js/game/fauna.js`, `js/game/content.js` and `sw.js`.

1. **Huntable wildlife:**
   - Every wild ambient animal becomes huntable: squirrel, beaver, otter, goose on the lake, owl, woodpecker, hedgehog,
     heron, puffin, seal and so on. Pets and farm animals stay unshootable.
   - Prey that dies on water drifts to the shore.
   - More spawns.
   - Kill chance: 100% for small animals, 80% for big ones per hit.
   - A rate-limited scare tip: "Heard you" for noise, "Caught your scent" for wind.
2. **Controls and cursor:**
   - No click-to-walk with the mouse.
   - The player faces the WASD direction and only turns to the mouse while aiming the rod, bow or rifle.
   - A custom cursor in the HUD style.
3. **Music:** 4 new tracks, one each for dawn, day, dusk and night.

## How to run this

- Work in **parallel subagents**, one per workstream below.
  - Each works in **its own git worktree and branch** (`codex/<workstream>`), branched from `main`.
  - Never push, and never merge into `main` yourself. Leave clean commits and a short report: what changed, how it was
    checked, and what is open. The user merges.
- **File ownership** is listed per workstream, and two parallel workstreams must not edit the same files.
  - `js/main.js`, `sw.js`, `style.css`, `ui.css` and `TODO.md` get only small, local edits, each in its own clearly
    named commit.
- `sw.js`: bump `CACHE` in every branch that changes a precached file; the user resolves the number on merge. Add new
  files to `PRECACHE`, and `node tools/check-precache.mjs` must pass.
- Saves stay `SAVE_VERSION` 12. New state fields get safe defaults in `deserialize()`, must never throw, and go into
  the rich save in `tools/save-check.mjs`.
- **Testing:** isolated Playwright only. Never test in the user's own browser tab: it holds their real save.
  - Serve with `node tools/serve.mjs <port>`, one port per subagent (8081, 8082, ...).
  - Before loading the game, unregister the service worker and clear caches from `/icons/icon-192.png`.
  - Load `?debug&reset` once; after that, only `?debug`.
  - Call `page.bringToFront()`.
  - `window.cozy` has `state`, `teleport(x, z, area)`, `setTime(ms)`, `setWeather(id|null)`, `saveNow()`,
    `renderInfo()` and `forceLetter(id)`.
- **Done means:**
  - no console errors;
  - 1280×720 and 1440×900 look right (844×390 for touch UI);
  - save/reload and an offline reload work;
  - `renderInfo().calls` at dusk is under 250 near the change;
  - all node checks pass: `check-precache`, `save-check`, `hunt-check`, `hunt-sim`, `clues-check`, `balance-sim`,
    `progression-sim` and `species-table` (all in `tools/`).
- Keep the look: low-poly, soft and round (`js/render/models/people.js`, `fauna.js`, `game.js`), a warm palette, shared
  palette materials, and icons over text. No emojis except the status markers.

### Suggested order

| Wave | Workstreams (in parallel) |
|---|---|
| 1 | A (night lights), B (UI leftovers), D (world polish) |
| 2 | C (tour and journey), E (hunting leftovers, after Claude's wildlife change) |
| 3 | F (docs and performance) |

## A. Night lights (DONE)

Done: the `F` flashlight (warm cone, HUD chip, runtime only, off while riding and indoors, animals notice it sooner with a "Your light scared it" tip) and a bike ground light (one per mounted bike).

## B. UI leftovers (DONE)

Done: Agnes's portrait framing, the boat art in the purchase dialog, a distinct `O` badge, animal portraits in bag and shops, no arrow-key map panning, `C` and `B` toggles checked. Open: only the optional hover aim ring.

## C. Wren's tour and the journey strip (DONE)

Done: a 10-step open-world tour (hotbar, pond, permits, kiosk, map, garage; `O` counts for the board step) and a journey strip that follows the permit chain.

## D. World polish (DONE)

Done: the inn and the bakery face the camera, map variety (tree kinds, forests, roadside props), weak spots fixed (bridge approaches, peaks, glint, bait on the bobber). Open: the thin Village Pond, unreachable Mountain Lake shore samples, the aim arc height.

## E. Hunting leftovers (DONE)

Done: hit ellipses fitted to the models, 6 highland species (rifle game), `LOS_BLOCKED` refreshed, fewer articulated animals in crowds.

## F. Docs and performance (docs done, performance pass done once)

Done 2026-12-05: README, the AGENTS.md divergence list, `docs/ui-style.md` and `TODO.md` are current. The performance pass cut the plaza from 224 to about 195 draw calls at dusk (shadow pass trimmed: window panes and lamp glass, tiny player, guide and bike meshes, baked secret props). Draw calls at dusk, headless software GL (before to after): plaza 224 to 196, market 142 to 128, inn 137 to 129, beach 90 to 65, woods 90 to 82, heath 64 to 59, marsh 111 to 92, highlands 76 to 62, forest lake 109 to 110, sea on the boat 81 to 75. More room needs bigger changes (see the open items below).

Still open from this section: more draw-call room in the plaza (villagers' separate shoe and knee meshes, scenery split by sway variant), and the open items in `TODO.md`.

## Housekeeping (the user does this)

- Seven empty folders of removed worktrees were locked by the Codex app. Delete them once Codex is closed:
  - `C:\code-projekte\fishing-{fauna-world,npc-concepts,people-world,polish-bugs,ui-hud,vehicle-lights}`
  - `%LOCALAPPDATA%\Temp\driftwood-combined-check`
