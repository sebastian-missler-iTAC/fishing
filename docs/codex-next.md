# Codex: what is left for Driftwood Cove

Written 2026-12-05 (`main` at `a405512`, cache v123). Read `AGENTS.md` first: its rules (stack, code placement,
service worker, saves, controls, code quality, git) apply to every task here and win over this file if they ever
disagree. `TODO.md` is the short checklist of the same work.

## Claude is doing these right now: don't touch them

These land on `main` soon. **Start every Codex branch from `main` after they are committed** (check `git log`), because
they touch `js/main.js`, `js/game/hunting.js`, `js/game/fauna.js`, `js/game/content.js` and `sw.js`.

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

## A. Night lights: player flashlight and bike light (new, user request)

**Owns:** `js/render/vehicles.js`, a new `js/render/flashlight.js`, and the light hook in `js/render/scene.js`. Small
edits in `js/main.js` (key), `js/game/hunting.js` (scare rule), `index.html`/`style.css` (HUD chip) and `README.md`.

- **Flashlight for the player:**
  - The new hotkey **`F`** toggles it (free today; check `js/main.js` keydown).
  - It is a warm, soft `SpotLight` cone from the player's hand in the facing direction. Add a faint additive beam like
    the vehicle beams in `vehicles.js` (`addHeadlightBeams`, unique `customProgramCacheKey`).
  - It works on foot; it is off while riding and in the house.
  - It only shows at dusk and night. At dawn and day `F` gives a short tip instead ("It's bright enough").
  - Keep the light object in the scene all the time and switch only its intensity. Adding or removing a light
    recompiles every material and stutters; the truck's ground light already does it this way.
- **The flashlight scares animals:**
  - While it is on, animals inside its cone or close by notice the player sooner: for example `alertRadius` × 1.6 in
    the cone and × 1.2 elsewhere.
  - Use the noticing rule in `js/game/hunting.js` as Claude leaves it, and its scare tip, with a new reason: "Your light
    scared it, switch it off (F)".
  - It is a trade-off: you see more but hunt worse. Document it in `README.md` and `AGENTS.md` (controls list).
- **State:** runtime only (`game.flashlight`), not saved, so there is no save change. It resets to off on load.
- **HUD:** a small lamp icon chip with the `F` key badge in the HUD style (`docs/ui-style.md`), lit while on. It shows
  only at dusk and night, or always as a dim icon; pick whichever is calmer.
- **Bike light:**
  - Today the bike has only the faint beam mesh (`addHeadlightBeams`). The ground light (`addGroundLight`) is
    truck-only, so on the bike you see almost nothing at night.
  - Give the bike a smaller ground `SpotLight` with a shorter range and a narrower cone, on at dusk and night like the
    truck's.
  - Use one bike light per mounted bike only, not per parked bike, to keep the light count low. Check draw calls and
    frame time.
- **Checks:** at night, the flashlight toggles with `F`, the cone points where you walk, and animals flee earlier with
  it on (tip shown). The bike lights the road. No recompile stutter on toggle. Dusk draw calls under 250.

## B. UI leftovers (`TODO.md` §1)

**Owns:** `js/render/npcPortraits.js`, `js/ui/ui.js`, `js/ui/mapView.js`, `ui.css`, plus small `js/main.js` edits.

- Agnes's portrait crops her hair at the top edge. Fix the framing in `js/render/npcPortraits.js`.
- The boat purchase dialog shows Olsen's portrait instead of the boat. Show the boat picture, or both.
- The `O` key badge reads like a zero in the badge font. Use a font or glyph where O and 0 differ.
- Animals in the bag and shops show a paw or feather icon. Use the animal portrait (`js/render/gamePortraits.js`, as
  the collection board does), with the icon as a fallback.
- Arrow keys still pan a zoomed map (mouse and touch drag are already off). Turn that off too.
- Test the toggle keys `C` (cooler) and `B` (bait picker) in the browser. `C` must not close another open panel when no
  truck is near.
- Optional: an aim ring while hovering with the rod before pressing. Only after Claude's controls change is merged,
  because it changes aiming.

## C. Wren's tour and the journey strip (`TODO.md` §2)

**Owns:** `js/game/tutorial.js`, `js/ui/guide.js`, the tour bits in `js/render/scene.js`.

- **The tour for the open world:** show the hotbar, the pond, the Permit Office, a kiosk, the map and the garage.
  Steps stay event-based (`tourEvent(id)`).
- Decide whether the `O` key counts for the "open the board" step. It should, because it opens the same orders and
  rumours.
- **The journey strip** (`JOURNEY`) still has 5 stops (Lake, River, Sea, Boat, Trench). It should follow the permit
  chain: Pond, Forest Lake, Mountain River, Forest River, Mountain Lake, Sea, boat, trench.

## D. World polish (`TODO.md` §4 and §5)

**Owns:** `js/game/map.js`, `js/game/terrain.js`, `js/render/environment.js`, `js/render/models.js`.

- **The inn and the bakery face north,** away from the camera, so Martha and Pip stand beside their doors. Turning a
  building touches paths, the walk grid and decor. **Propose the plan to the user first**: it is a larger
  restructuring.
- **The Village Pond is a small starter pool** with only 3 regular species at dawn and at night. Check whether that
  feels thin, and report rather than changing balance alone.
- **Map variety:** check how much of the list exists, and fill the gaps with shared materials:
  - more tree kinds;
  - 2–3 dense forests with their own character;
  - objects along the roads: fences, haystacks, carts, signposts, picnic spots, ruins and viewpoints.
- Known weak spots:
  - the secret glint is still very subtle;
  - the bait model on the bobber is tiny;
  - the road cap bulges where roads meet bridges;
  - the mountain peaks are not visible as a backdrop;
  - the aim arc starts high, at the rod tip;
  - about 101 Mountain Lake shore samples are unreachable on foot (check that no good casting spots are lost);
  - the bait picker brushes the minimap at 844×390.

## E. Hunting leftovers (after Claude's wildlife change is on `main`)

**Owns:** `js/game/hunting.js`, `tools/hunt-sim.mjs`, `tools/hunt-check.mjs`, the hit ellipses in
`js/game/content.js`.

- Check every species' hit ellipse against its model with debug lines, as in the demo. Start with the 8 ground species
  and all the new wildlife species.
  - Old One-Ear's new boar model sticks out about 7–11% past his ellipse, mostly at the rear.
  - The goose, Ghost Goose and turkey are already checked.
- The Highland Slopes have only 3 species. Richer highlands need ground-specific variants. The constraint: a cheap
  shared animal lets a bow hunter earn there, or drags rifle income down to about 0.5x of fishing.
- Refresh `LOS_BLOCKED` in `tools/hunt-sim.mjs`. It is 1 point below the `--los` measurement on a few rows.
- Hunting must keep earning about as much as fishing at the same stage. Report `hunt-sim` before and after.

## F. Docs and performance (last)

- **Docs:**
  - `README.md`: controls (`F` flashlight, no click-to-walk, `O`, `Tab`, `Q`), map, progression, hunting, new animals.
  - The divergence list in `AGENTS.md`: the HUD and hotbar, UI size slider, villager rounds and cyclists, map variety,
    vehicle lights, flashlight, huntable wildlife.
  - `docs/ui-style.md` for the cursor and the flashlight chip.
- **Performance pass:** the plaza is the busiest spot (194 of 250 draw calls in headless software GL, up to 241 seen
  in the real game). Find savings: batching, freezing distant villagers, culling, and shadow casters. Report a before
  and after per spot: plaza, market, inn, beach, woods, a lake with wildlife.

## Housekeeping (the user does this)

- Seven empty folders of removed worktrees were locked by the Codex app. Delete them once Codex is closed:
  - `C:\code-projekte\fishing-{fauna-world,npc-concepts,people-world,polish-bugs,ui-hud,vehicle-lights}`
  - `%LOCALAPPDATA%\Temp\driftwood-combined-check`
