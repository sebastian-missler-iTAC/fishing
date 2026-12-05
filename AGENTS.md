# Agent guide — Driftwood Cove

Cozy 2.5D fishing game for the browser/PWA. Plain JavaScript ES modules, HTML, CSS, Web APIs and Three.js (vendored in `vendor/three/`, loaded via an import map). **No build step, no npm dependencies, no frameworks.** See `README.md` for controls, progression and layout.

## Skills (read before working)

Project skills live in `.claude/skills/`:

- `cozy-fishing-game` — **canonical game spec** (fish, rarity, pricing, minigame, gear, boat, wallboard, definition of done). Supersedes the legacy `web-game-platform/GAME-SKILL.md`.
- `cozy-game-design` — visual direction (low-poly, warm palette, lighting per time of day, cozy UI). Same content as `web-game-platform/DESIGN-SKILL.md`.
- `web-game-platform` — tech rules: allowed stack, architecture (simulation separate from rendering), persistence, PWA, verification loop.
- `web-pwa` — hand-written service worker and manifest rules.

**The user's explicit requests override the skills.** The game has intentionally diverged from `cozy-fishing-game` in these ways:
- bag capacity 8/14/20 with bag upgrades;
- automatic discovery on a landed fish, a golden first-catch card, and a home showroom with the longest specimen per species;
- fishing permits instead of construction barriers: bought from Agnes at the Permit Office (`PERMITS` in `content.js`, `state.permits`; Forest Lake 300, Mountain River 500, Forest River 1,150, Mountain Lake 2,000, Sea Shore 4,800, each needing the previous; the Village Pond is free). Nell's three-catch welcome order leads to the Forest Lake permit, and Captain Olsen's boat needs the sea permit;
- free casting instead of fixed fishing spots: with the rod the mouse points at the ground (`renderer.pickGround`) and sets the cast direction, hold the left mouse button or `Space` to charge the distance, release to cast, just like the bow's reticle (a mouse click never walks, anywhere; tap-to-walk is touch only; the cast button and touch cast in the facing direction, `aimRodAtMouse` in `main.js`) (`js/game/casting.js`, `CAST` in `content.js`); the landing point decides the water (`waterAt`), river `zone` eddy/bend picks the old spot variant, and far-from-shore casts raise the rare weights a little. Off the deck of the boat or trawler any landing point counts as that area's water. The only fixed spot left is the trench harpoon (`mode: "harpoon"`);
- the boat is sold by an NPC at the sea dock;
- Rosa sells bikes (700 coins after the Forest Lake permit) and trucks (12,000 coins after the Sea Shore permit) at the Garage. Vehicles park in the garage yard on purchase, appear on the map, and keep their positions in v12 saves. The truck has a 20-fish cooler, and Mira buys its contents at full price (kiosks at 90%) when it is parked nearby;
- shopkeeper, boat-seller and notice-board (Nell) NPCs;
- shops and kiosks (`SHOPS` in `content.js`, `ui.openShop(state, { shop })`): Mira's store buys fish at full price and sells bags plus the skill refund; **Hook & Reel** (Finn) sells rods, reels, lines and all bait but buys no fish; the Forest Lodge, River Camp, Mountain Hut and Beach kiosks (`KIOSK_RATE` = 0.9) buy fish at 90% (also the truck cooler) and sell the bait that fits their water (`BAITS[].sold`). Keepers are collision NPCs at their counters (`KEEPERS` in `world.js`);
- consumable bait (`js/game/bait.js`, `state.bait = { equipped, stock }`, still save v12): worms are free and unlimited, other bait is bought in packs and one is spent when a fish bites. `B` cycles the bait, the HUD button above the cast button opens a picker; the cast uses the equipped bait for species weights (`baitWeight`), stats (`applyBait`), bait-only fish, the Fish Finder and the model on the hook;
- leveling + skill tree (coins buy gear, XP buys technique), no hooks or tackle;
- an enterable house with the collection board and a 3-spot trophy shelf;
- daily village orders (counted on catch, never consuming fish; the reward is a bonus on top of selling), catch streaks and 4 named legendary fish;
- the river's Calm Eddy and Fast Bend, plus one pinned rumour with an eligible-window forecast, a bed shortcut and guaranteed encounters after repeated eligible casts;
- weather (clear/rain/fog/storm per time of day, `js/game/weather.js`) with 5 weather-only species;
- a main menu (New Game / Load Game / Settings) with its own menu music, and an `Esc` pause menu with manual saving; any number of separate saved games, each with exactly one save, written manually, every 10 minutes and on leaving the tab (no continuous saving); recorded MP3 music per time of day.
- the fish expansion (`docs/fish-expansion.md`): odd catches and mythics (71 species then; the balance pass below grew the roster to 125 fish, 9 to 23 per water), the Deep Trench, five extra fight rules, a moon phase from the day counter and collection milestones. `tools/portraits.html` renders every portrait (add `?sil`) for art checks.
- the Deep Trench update (`docs/deep-trench.md`): the trench is its own storm-swept area (`area: "trench"`, far out at `WORLD.trench`) reached on the Ironhull Trawler, with harder fights (`LOCATION_FIGHT`), a harpoon bow spot (`mode: "harpoon"`) for giants with a harpoon round before the reel fight, and Moby Dick. The player rides a moving boat deck through `standOnDeck` in `scene.js`.
- the balance pass (`docs/balance.md`): much higher prices, five gear tiers, harder fights and fish values rising with each place (`LOCATION_FIGHT`, nibbles), a slimmer skill tree, a 24-minute day and a bed at home to sleep until any time of day. Check changes with `node tools/balance-sim.mjs` and `node tools/progression-sim.mjs`.

- the new-game tour: Wren (`GUIDE`, outfit `guide`) guides a fresh New Game through 10 steps for the open world (meet, hotbar, orders, lake, shop, garage, permits, map, kiosk, done; `TUTORIAL_STEPS` in `js/game/tutorial.js`; the `O` key counts for the board step, and the journey strip `JOURNEY` follows the permit chain Pond, five permits, boat, trench; card + dialog in `js/ui/guide.js`; walk, beacon and ground arrow in `scene.js`). `state.tutorial` is `{ done: [...] }` while it runs and `null` otherwise; only `newGame()` starts it, saves before v11 never get it. Steps are event-based (`tourEvent(id)` in `main.js`), so they can complete in any order. Wren is not a collision NPC. Outside the tour Wren stands at `GUIDE_HOME` in every game and offers tips (`tipsFor`) or a replay.
- Phase 8, secrets and clues: bottle/ancient letters roll after a landed catch (`letterRollChance`, `rollLetter` in `js/game/letters.js`; reveal + `readLetter` in `main.js`; `cozy.forceLetter(id?)` for tests); the 11 secret spots are hidden interactions (`secretInteraction`, `claimSecret`; props, glint and open animation in `js/render/secrets.js`, shelf keepsakes in `scene.js`); the Letters tab sits on the collection board. Clues: `js/game/clues.js` (`conditionsFor`, `learnClues`, keeper lines), `state.clues`, villager lines in `life.js` (`talk`), letters carry `clues`; the board tooltip is `js/ui/clueCard.js`. `state.letters`, `state.secretsFound` and `state.clues` were added to v12 with safe defaults (no version bump). `node tools/clues-check.mjs` validates every clue source.

- hunting (H1–H5): Hugo's Hunter's Lodge (`hunter` shop, opens with the Forest Lake permit) sells the bow (200), longbow (1,800, replaces the bow in the `Q` cycle) and rifle (6,000, level 12, loud). Big game lives on four grounds (`HUNT_GROUNDS`: woods, heath, marsh, highlands), and wildlife lives in habitats around the world (`habitats`: trees, lake, river, shore, coast, mountain, see `habitatsAt` in `hunt.js`); 34 species in all, the Driftwood Village stays animal-free. The highlands have 6 species (chamois, goat, ptarmigan, mountain hare, hoary marmot, crag eagle), all `skittish` rifle game, kept sparse by the ground's `tuning`. Rules: `js/game/hunting.js` (director, shots, animals), world glue: `js/game/hunt.js`, tour: `js/game/huntTour.js`, render: `js/render/hunt.js`. Game items share the bag (`kind: "game"`), `state.huntLog`, `state.weapons`, `state.tool` (v12, no bump). Every wild ambient animal is huntable (models in `js/render/models/wild.js`, reusing the soft models of `fauna.js`, scaled up; pets and farm animals are not). `size` is "small" (always drops) or "big" (a body hit drops it with `HUNT_TUNING.bigKillChance`, 0.8, else it is wounded); prey that dies on water drifts to the shore; `swims` species move on water. Noticing uses distance, noise and wind scent (`scentMult`, `scentReaches` in `hunting.js`), the `F` flashlight raises the alert radius (x1.6 in its cone, x1.2 beside it), and a rate-limited scare tip names the cause (`scareTips`: noise, scent, light). Ellipses of every species are fitted to their model (`tools/ellipse-audit.html`). Under a crowd only the nearest animals stay articulated, the rest show baked poses. Five game legends (`GAME_LEGENDS`) with conditions, pinned via Nell's rumours (pity = `state.rumour.misses`), clues with facts `ground`/`weapon`, sighting notes (letter kind `note`). Hunting needs the fishing permit of the area (`HUNT_PERMIT_BY_REGION` in `content.js`, `huntBlock` in `hunt.js`): Forest Lake covers the woods and meadows, Mountain River the heath, Forest River the marsh, Mountain Lake the highlands, Sea Shore the beach; the village is closed to shooting, and both the player's spot and the aim point are checked. Animals only spawn at open points (`huntPlaces(isWalkable, open)`, a live check, so a new permit counts at once), shots fly past animals in closed spots and bears never charge out of them (`canHitAt`); while aiming, a closed spot or aim point turns the reticle red and shows the toast once (rate-limited to 2.5 s, short reload on a blocked release), and game-legend rumours only name grounds you may hunt (`huntableGrounds` in `rumours.js`). **Hunting is meant to earn about as much as fishing at the same stage**: check value changes with `node tools/hunt-sim.mjs`.
- HUD and hotbar: a bottom hotbar (`#hotbar`, numbered slots `1`-`6`: owned tools, then bait, bag and cooler; `ui.activateSlot`; hidden while busy or in dialogs), wide HUD buttons with their key chip (`data-key`), a day tracker and weather dial, a wind arrow with a bow in hand, and a **UI size** slider (80-140%) in Settings that sets `--ui-scale`. The bag is a slot grid. Dialogs have one way out (see `docs/ui-style.md`).
- Villagers and cyclists: `js/game/life.js` gives villagers daily rounds between home and work (they go home at night) and cyclists (Tess and others, `vehicle: "bike"`) ride routes on the roads. Everyone on screen is animated (small props skip their shadow casting to save draw calls). Villager, keeper and Wren models are in `js/render/models/people.js`, drawn as one skinned mesh each.
- Vehicle lights and flashlight: the truck has two beams and a ground light, a mounted bike has a smaller ground `SpotLight` and headlight at dusk and night (one light per mounted bike only); `F` toggles the player's flashlight at dusk and night on foot (`js/render/flashlight.js`, `game.flashlight`, runtime only and not saved; off while riding and indoors). Lights are kept in the scene and only their intensity changes (adding or removing a light recompiles every material).
- Map variety: new tree kinds (spruce, poplar, blossom, windPine), forest characters (dark spruce wood, blossoming orchard, windswept shore pines, a poplar avenue) and roadside props (fenced lanes, haystacks, wells, farm yard, picnic spots, carts, old walls, milestones, viewpoints) in `js/game/map.js`, drawn in `js/render/models.js` and `environment.js` with shared palette materials. The inn and the bakery face the camera.
- The house is an achievement gallery: the collection board (Fishing, Hunting, Letters tabs), the three-spot trophy shelf, keepsakes of found secrets (`js/ui/keepsakeArt.js`), milestone decor and wildlife with its rarity.
- Custom cursors (end of `ui.css`; `body.cursor-rod` / `body.cursor-weapon`) beat `style.css` overrides on purpose; see `docs/ui-style.md`.
- Shadow budget (performance): scenery chunks cast shadows only near the player (`SHADOW_RANGE`), window panes and lamp glass never cast, small separate meshes of the player, Wren and cyclists skip casting (`skipTinyShadows` in `kit.js`), and static secret props are baked. Keep dusk draw calls (`cozy.renderInfo().calls`, which includes the shadow pass) under 250 in the busiest views.

- Bears (`black_bear`, `brown_bear` in `GAME_SPECIES`, 36 species): the `danger` field makes a species charge instead of flee. Rules in `hunting.js` (`startCharge`, `updateMauler`, states `warn` / `charge` / `maul` / `retreat`, events `charge` and `maul`, `hunt.attackCooldown`, `player.safe`): a wounded bear and a bear surprised within `danger.surprise` charge after a short warning, never on a safe player (riding, village), never two at once. A reached player is knocked down once (`knockDown` in `main.js`, `game.knock` = 2 s without input, camera `shake`, red `ui.dangerPulse`), `dropBagItem` in `hunt.js` puts one random bag item on the ground (`state.dropped`, saved in v12 with a safe default, picked up by walking over it or E); the bear retreats and despawns. Bears are rare on purpose (weights, `habitatMult`), so `hunt-sim` income barely moves.

Don't "fix" these back to the spec.

## Run & test

- Dev server: `node tools/serve.mjs 8080` (also in `.claude/launch.json`), then open http://localhost:8080/.
- The game starts on a title screen (music needs a user gesture); `?debug` skips it, `?debug&title` shows it.
- `?debug` exposes `window.cozy`: state, game, rng, content, fishing, economy, `saveNow()`, `setAutosaveElapsed(ms)`, `setTime`, `teleport`, `setWeather(id | null)`, audio (`audio.track` = playing music file, `audio.level()` = output level), `renderInfo`. `?debug&reset` deletes all saves.
- **Test in an isolated browser (Playwright).** Never reset, teleport or edit state in the user's own browser tab; it holds their real save.
- The service worker is cache-first, so dev edits can be served stale. Before testing: unregister the worker and clear caches (for example from an off-app URL like `/icons/icon-192.png`), then reload.
- Before calling work done, check for:
  - no console errors;
  - desktop layouts at 1280×720 and 1440×900;
  - save/reload still working;
  - an offline reload.

## Rules that are easy to miss

- **Service worker:** when you add a file, add it to `PRECACHE` in `sw.js` (`node tools/check-precache.mjs` verifies this, and CI runs it). On **every** change to a precached file, bump the `CACHE` version in `sw.js` (deploys also stamp a per-commit cache name).
- **Relative URLs only** (`js/main.js`, `assets/music/…`, never `/js/main.js`): the game is deployed to GitHub Pages under a sub-path (`/fishing/`). Every push to `main` deploys via `.github/workflows/deploy.yml`.
- **Saves:** they are versioned (`SAVE_VERSION` in `js/game/state.js`). When the state shape changes, bump the version, migrate older saves in `deserialize()`, and keep it defensive: it must never throw and must drop invalid data. `node tools/save-check.mjs` feeds it broken and randomly mutated saves; add new state fields to its rich save.
- **Code placement:**
  - Game rules and content stay in `js/game/` as plain data with no DOM or Three.js. Content (fish, gear, prices, tuning) lives in `js/game/content.js`.
  - Rendering (`js/render/`) only reads state.
  - UI (`js/ui/`) calls handlers wired in `js/main.js`.
- **Art:**
  - All art is procedural: low-poly meshes (`js/render/models.js`, `kit.js`), SVG fish portraits (`js/ui/fishArt.js`), SVG icons (`js/ui/icons.js`) and Web Audio sound (`js/audio/audio.js`). There are no asset files except the music: recorded tracks in `assets/music/` as AAC `.m4a` at 96 kbps (`ffmpeg -i in.mp3 -c:a aac -b:a 96k -movflags +faststart out.m4a`), one playlist per time of day plus the title-screen loop (`PLAYLISTS` in `js/audio/audio.js`). Only the title track is in `PRECACHE`; every other track is listed in `MUSIC` in `sw.js` and cached in its own cache (`MUSIC_CACHE`) the first time it plays, so a first visit doesn't download all music. The worker answers the media element's byte-range requests from the cache (206), so heard tracks play offline. A new track goes in `PLAYLISTS` and `MUSIC` (`check-precache` verifies both match); a changed track gets a new file name.
  - Static scenery is batched by material.
  - Custom shaders need a unique `customProgramCacheKey`.
- **Controls the user asked for:**
  - `E` interacts everywhere (shops, doors, Agnes, the harpoon spot), including Continue and confirming or closing dialogs. `E` mounts a nearby bike or truck and dismounts while riding. `C` or the cooler button opens the truck cooler, and `H` sounds the bell or horn. Dismount before fishing or entering a building.
  - `F` toggles the runtime flashlight at dusk and night. It works on foot, turns off when riding or indoors, and its beam alerts animals sooner. It is not saved.
  - The mouse aims the cast (the player turns to face the ground point under it); hold the left mouse button or `Space` (or the touch cast button) to charge the distance and release to throw. Without a fresh mouse, `Space` and touch cast in the facing direction, and movement input only turns you while charging. Outside aiming the player always faces the walking direction (never the mouse); only a rod charge or a bow/rifle aim turns the body to the mouse point. Custom cursors live at the end of `ui.css` (inline SVG; `body.cursor-rod` / `body.cursor-weapon` set from `main.js`; hand over clickables, text cursor in inputs, none in `body.touch`).
  - `Space` or mouse click hooks and reels. Catching inputs must never close the catch card.
  - `I` or `Tab` opens the bag (Tab's browser focus-cycling is suppressed in-game, never in text inputs or other dialogs), `K` the skill tree, `O` the village orders and rumours (same as Nell's board, from anywhere; marks the day's orders as seen), and `Esc` closes. Panel keys toggle: the key that opens a panel (`I`/`Tab`, `K`, `O`, `C`, `M`) also closes it, another panel's key swaps to that panel, and `B` closes an open bait picker. The map has no drag-to-pan. HUD buttons show their key as a chip next to the icon (`data-key`, hidden in touch mode). There is no collection hotkey: the collection board and trophy shelf only open inside the house.
- The user prefers icons over text in the UI and a warm, cozy look over generic styling.

See [UI style](docs/ui-style.md) for shared tokens and components.

## Code quality

- Keep an eye on code quality. When features have left slop behind (duplicated helpers, dead code, demo leftovers, files that grew too big), cleaning it up is welcome.
- Keep refactors separate from feature work: their own commit, no behaviour change, and say what was cleaned up.
- Check refactors the same way as features: the node checks (`save-check`, `hunt-check`, `hunt-sim`, `clues-check`, `balance-sim`, `progression-sim`, `check-precache`), plus a browser check and save/reload when runtime code moved.
- Small cleanups next to the code you're touching: just do them. Larger restructuring (splitting `main.js`, changing the save shape, moving modules): propose it first.
- Never change save data or balance numbers as part of a "cleanup".

## Git

- Commit after big changes, with a clear message ending in `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Never push** unless the user asks.
- `.gitignore` covers node_modules, dist, .env and Playwright output.
