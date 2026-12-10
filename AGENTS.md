# Agent guide: Driftwood Cove

Cozy 2.5D fishing and hunting game for the browser/PWA. Plain JavaScript ES modules, HTML, CSS, Web APIs and Three.js (vendored in `vendor/three/`, loaded via an import map). **No build step, no npm dependencies, no frameworks.** `README.md` has controls and progression, `docs/` the tuning and design notes (`balance.md`, `ui-style.md`, `deep-trench.md`, `fish-expansion.md`, `open-world.md`).

## Skills (read before working)

Project skills live in `.claude/skills/`:

- `cozy-fishing-game`: the base game spec (fish, rarity, pricing, minigame, gear, boat, wallboard, definition of done). Supersedes the legacy `web-game-platform/GAME-SKILL.md`.
- `cozy-game-design`: visual direction (low-poly, warm palette, lighting per time of day, cozy UI). Same content as `web-game-platform/DESIGN-SKILL.md`.
- `web-game-platform`: tech rules (allowed stack, simulation separate from rendering, persistence, PWA, verification loop).
- `web-pwa`: hand-written service worker and manifest rules.

**The user's explicit requests override the skills.** The game has diverged from `cozy-fishing-game` on purpose; the constants and files below are the entry points. Don't "fix" these back to the spec.

### Fishing and economy
- Bag capacity 8/14/20 with bag upgrades; automatic discovery on a landed fish, golden first-catch card, home showroom with the longest specimen per species.
- **Permits** instead of barriers (`PERMITS` in `content.js`, `state.permits`), each needing the previous: Forest Lake 300, Mountain River 1,000, Forest River 6,500, Mountain Lake 12,000, Sea Shore 14,000; the Village Pond is free. Nell's three-catch order leads to the first permit; Olsen's boat needs the sea permit.
- **Free casting**, no fixed spots: with the rod the mouse points at the ground (`renderer.pickGround`), hold the left button or `Space` to charge distance, release to cast, like the bow's reticle (`js/game/casting.js`, `CAST`). A mouse click never walks (tap-to-walk is touch only); the cast button and touch cast in the facing direction (`aimRodAtMouse` in `main.js`). The landing point decides the water (`waterAt`); river `zone` eddy/bend picks the old spot variant; far casts raise rare weights a little. Off a boat deck any landing counts as that area's water. The only fixed spot is the trench harpoon (`mode: "harpoon"`).
- **Shops** (`SHOPS`, `ui.openShop(state, { shop })`): Mira buys fish at full price and sells bags and the skill refund; Hook & Reel (Finn) sells rods, reels, lines, all bait and buys no fish; the four kiosks (Lodge, River Camp, Mountain Hut, Beach) buy at `KIOSK_RATE` 0.9 (also the truck cooler) and sell the bait that fits their water (`BAITS[].sold`). Keepers are collision NPCs (`KEEPERS` in `world.js`).
- **Vehicles:** Rosa's Garage sells the bike (700, after the Forest Lake permit) and the truck (95,000, after the Sea Shore permit). They park in the garage yard and keep their position in saves. The truck has a 20-fish cooler that Mira buys at full price while it is parked nearby. The boat is sold by an NPC at the sea dock.
- **Consumable bait** (`js/game/bait.js`, `state.bait = { equipped, stock }`): worms free and unlimited, other bait bought in packs, one spent per bite. `B` cycles; the cast uses it for weights (`baitWeight`), stats (`applyBait`), bait-only fish and the Fish Finder.
- **Skills:** coins buy gear, XP buys technique, no hooks or tackle. Four branches, 28 skills, 52 ranks (`SKILLS`, `TIER_POINTS` 0/3/6/10), one point per level plus a bonus every `SKILL_BONUS_EVERY` (5), `LEVEL_CAP` 35. Points derive from XP, so removed skill ids are dropped by `sanitizeSkills` and their points come back.
- Daily village orders (counted on catch, never consume fish, reward is a bonus on top), catch streaks, 4 named legends; river Calm Eddy and Fast Bend; one pinned rumour with an eligible-window forecast and guaranteed encounters after repeated eligible casts.
- Weather (`js/game/weather.js`, weather-only species), moon phase from the day counter, a 24-minute day and a bed to sleep until any time of day. Fish expansion (`docs/fish-expansion.md`), Deep Trench (`docs/deep-trench.md`), balance pass (`docs/balance.md`). The real species total is `FISH.length`.
- Home: enterable house with the collection board (Fishing, Hunting, Letters tabs), a 3-spot trophy shelf, keepsakes, milestone decor, a cellar hatch (`state.cellar`, 400 / 1,500 coins, 24 / 48 slots, `js/game/cellar.js`; cellar items cannot be sold) and the mirror that reopens the character creator.

### Difficulty and balance tools
`node tools/balance-sim.mjs`, `progression-sim.mjs` (pacing: milestone table vs the long-game targets, human model; `calibrate-prices.mjs` solves prices for the targets), `fight-sim.mjs` (human-like difficulty check, the one that counts), `hunt-sim.mjs`, `species-table.mjs`. Targets and tables: `docs/balance.md`. `LOCATION_FIGHT` rises from the Forest River on, `LOCATION_FIGHT.mechMult` strengthens fight rules at depth, `BOSS_FIGHT.placeSpeedShare` lets the place's speed count 60% for legends and giants. Never change save data or balance numbers as part of a cleanup.

### Hunting
- Hugo's Hunter's Lodge (opens with the Forest Lake permit) sells bow (200), longbow (3,000, replaces the bow in the `Q` cycle) and rifle (12,000, level 12, loud). Four big-game grounds (`HUNT_GROUNDS`) plus ambient habitats (`habitats` in `content.js`); 42 species in `GAME_SPECIES`, five `GAME_LEGENDS`; the Driftwood Village stays animal-free and closed to shooting. In player text say animals or wildlife, never "game".
- **Permits gate hunting** (`HUNT_PERMIT_BY_REGION`, `huntBlock`): both the player's spot and the aim point are checked; animals spawn only at open points (`huntPlaces(isWalkable, open)`, live check) and shots fly past animals in closed spots (`canHitAt`).
- **Hunting should earn about as much as fishing at the same stage**: recheck with `node tools/hunt-sim.mjs` whenever values or fishing income change (details in `docs/balance.md`).
- **Visibility** (`hunt-sim --sightings`, a walker should see an animal about 30-40% of the time): the director spawns just outside the screen's ground footprint (`spawnView` in `HUNT_TUNING`; camera offset (9, 26, 22), so recheck it when the camera or view size changes), mostly ahead of the walking direction, and recycles calm animals left behind. Noticing is the same for everyone (walk 1.25x, stand 1x, sneak 0.7x of the alert radius) plus noise, wind scent (`scentMult`) and the `F` flashlight; skittish animals bolt for a few seconds (`skittishRun`).
- Size: "small" always drops, "big" drops on a body hit with `bigKillChance` else it is wounded. Downed animals wait `BUNDLE_S` (180 s of play time, not paused) as saved `state.bundles`. Game items share the bag (`kind: "game"`); `state.huntLog`, `state.weapons`, `state.tool`.
- Bears: `danger` makes a species charge (states `warn`/`charge`/`maul`/`retreat` in `hunting.js`); never on a safe player (riding, village), never two at once; a reached player is knocked down once (`knockDown`) and drops one bag item (`dropBagItem`, `state.dropped`). Bears are rare on purpose.
- A bike (7.5 u/s or faster) or truck (5 u/s) that touches an animal hits it (`runOver`, `VEHICLE_HIT`): small animals and lucky big ones drop, the rest are wounded, bears are only wounded, closed spots are exempt.

### Projects and areas
- **Restoration projects** (`PROJECTS`, `js/game/projects.js`, Projects tab of `O` in `js/ui/projects.js`, world stages `js/render/projects.js`): pay in parts and hand in bag items that match a requirement (any fish of a water, animals of a ground, a big animal, a legend; never a named species, trophies or the cooler). `state.projects = { [id]: { paid, handed, stage, done } }`; `deserialize` only trusts `done` when really paid and handed in. Hand-ins draw from the cellar, the truck cooler (only while `truckCanSell()`) and the bag. Pinned goals: `js/game/projectPins.js` (max 3, HUD `#hud-goals`, map flags).
- **Site-gated fish:** a species with `pier: "<projectId>"` (the field means any project site) only enters `fishTable` when the cast belongs to that finished site: `castSite(state, x, z, location)` in `projects.js` (`pierStand` for the Forest Pier deck) is put on the aim by `aimAt` in `casting.js` and passed on by `startFishing`. `regularAt`, orders, rumours and the Myth Hunter milestone skip these fish; their clue is a free `spot` fact.
- Forest Lake Pier (walkable deck via `terrain.setExtraDecks`), Island Bridge (arched deck, `archHeightAt`, Tern Isle in `MAP.islands`, the Crested Tern lives only there), Lighthouse (`js/game/lighthouse.js`; skerry at `LIGHTHOUSE`, five stages, casts into the lit ring belong to site `lighthouse`; lights stay in the scene and only change intensity).
- **Old Mine** (`area: "mine"`, `js/game/mine.js`, `js/render/mine.js`): a cave far outside the map (`MINE` at 6000, 0), open when `state.projects?.oldMine?.done` (`mineOpen`; `cozy.openMine()` for tests). Doors: `MINE_DOOR` and, behind Skyfall Falls, `FALLS_DOOR` into the Seep Chamber (animal-free, `mineSafeAt`); positions and reach live in `mine.js` only. It has its own hunt instance (`makeMineHunt`, ids from 1e6) using `createHunt` hooks (`solidAt`, `sightClear`, `spawnPoints`, `zones`, `windless`, `scentOmni`, `loudNoiseMult`, `roost`, `sleeps`, `flier`); lions and the Pale Queen are stalkers (`danger.stalk`); the flashlight works at any time. Lighting is lights, not fog. Its lake is castable (`waterOpen`), with the night/full-moon legend Blind Ghost Carp that needs the miner's journal secret. `clues-check` flood-fills the floor for reachability.
- **Secrets:** 11 hidden spots (`secretInteraction`, `claimSecret`, `SECRETS`; mine ones carry `area: "mine"` and a `place`) and bottle/ancient letters rolled after a catch (`js/game/letters.js`, `cozy.forceLetter`). Static secret props are baked.

### Clues, leads and talk
- Clues: `js/game/clues.js` (`conditionsFor`, `learnClues`, keeper lines), `state.clues`; `node tools/clues-check.mjs` validates every source. **Leads** (`js/game/leads.js`, `state.leads`, `leadsSeen`) record who told you what and when; the Rumours tab (`O`) groups unfound leads (newest first) and a collapsed "Found" section. Older saves derive legacy leads.
- Talk (`js/game/talk.js`): small talk comes from per-speaker pools (`SMALL_TALK`) chosen deterministically from (save seed, day, speaker, talks today), never repeating the last line (`state.villagerTalk`). Clue hints (`VILLAGER_CLUES`, `KEEPER_CLUES`) are paced: the first talk gives at most one hint, then at most one per speaker per day with a 1-2 day gap (`hintGap`). `node tools/talk-check.mjs`.

### People, tour, creator, UI
- **Tour:** Wren guides a fresh New Game through 10 event-based steps (`TUTORIAL_STEPS`, `tourEvent(id)` in `main.js`; `state.tutorial` is `{ done }` while it runs, else `null`; only `newGame()` starts it). Wren is not a collision NPC; at `GUIDE_HOME` she offers tips (`tipsFor`).
- **Villagers and cyclists** (`js/game/life.js`, `lifePlan.js`, `lifeRoutes.js`, `lifeSites.js`): seeded daily plans (save seed, day, weather), everyone goes home at night; poses are a pure function of (day, time) so save/reload restores the scene. `node tools/life-check.mjs`.
- **Character creator** (`js/ui/creator.js`, `js/render/heroPreview.js`; reopened by the home mirror): `state.look` (`js/game/look.js`; `state.hero` always equals `look.hero`; `sanitizeLook`/`fitLook`/`optionsFor`), builder `makeHero(look)` in `js/render/models/hero.js`. Two real bodies (`proportions` in `people.js`) share legs, stride and ride seat so every pose works. `scene.js` keeps one `P` proxy over the active rig and rebuilds it when `lookKey(state.look)` changes: any new player-attached object must follow `P` (like `flashlight.mount`). `tools/hero-lab.html` for art checks.
- **Intro:** `assets/art/loading.webp` is painted before scripts run (`js/ui/intro.js`); `startGame` plays a skippable slideshow (`slide-*.webp`, listed in `SLIDES` and `PRECACHE`). `?nointro` skips it (use it in tests). The title screen shows the live world: `js/app/titleScene.js` puts the throwaway title state on one of three spots (Forest Lake Pier, village plaza, relit lighthouse; rotates per visit, `?titlespot=pier|village|lighthouse` pins one, `?nolive` turns it off), `main.js` draws it with `renderer.render({ title })` (wide shot via `setTitleView`, drifting camera, 30 fps, villagers on, no hunt) until `game.starting`; `assets/art/title.webp` is the `.title-screen::before` still that fades out (0.8 s) after the first live frame and stays if drawing fails. Keep title-view draw calls under 250.
- **HUD:** bottom hotbar (`#hotbar`, slots `1`-`6`, `ui.activateSlot`), key chips (`data-key`), day tracker and weather dial, wind arrow with a bow, UI size slider (`--ui-scale`). Dialogs have one way out (`docs/ui-style.md`). Custom cursors at the end of `ui.css` beat `style.css` on purpose.
- Vehicle lights and the flashlight (`js/render/flashlight.js`, runtime only, not saved) keep lights in the scene and only change intensity (adding or removing a light recompiles every material).
- **Extra sound effects:** `js/audio/sfx.js` (`createSfx`, fed with the voice helpers of `audio.js`) holds the surface footsteps (`step(surface)`, 3 variants each, plus `cave` for the mine), cellar hatch and moves, project pin/hand-in/finish, creator and mirror sounds (UI modules call `handlers.sound(name)`), the vehicle hit and bike mount, and the lit lighthouse's bell (`env.lighthouse` 0..1 from `lighthouseHearing` in `main.js`). All go through `audio.play` (SFX slider and mute); `tools/sfx.html` plays every sound.
- **Shadow budget:** scenery casts shadows only near the player (`SHADOW_RANGE`), glass never casts, tiny separate meshes skip casting (`skipTinyShadows`). Keep dusk draw calls (`cozy.renderInfo().calls`, shadow pass included) under 250 in the busiest views.
- **Ambient fly-overs:** rare decorative screen-space events (birds, geese, balloon, fireflies, owl, gulls, a lantern or kite as a surprise ...; `FLYOVERS` in `js/game/flyovers.js`) on one pointer-less 2D canvas (`#flyovers`, `js/render/flyovers.js`, pictures in `flyoverArt.js`) between the world and the HUD, in three depth layers with parallax against the player's steps. Rules (time, weather, biome, nearby water, never in the mine, at home or in the trench, 40-120 s gaps, max 2 at once, 1 in 6 a surprise) are pure and checked by `node tools/flyover-check.mjs`; the layer is driven from the frame loop, hidden when idle or paused, off with reduced motion or the "Ambient fly-overs" setting (`prefs.flyovers`, default on), and `cozy.flyover(id, progress?)` triggers one in `?debug`.

## Run & test

- Dev server: `node tools/serve.mjs 8080` (also in `.claude/launch.json`), then http://localhost:8080/.
- The game starts on a title screen; `?debug` skips it (`?debug&title` shows it) and exposes `window.cozy` (state, game, rng, content, fishing, economy, `saveNow()`, `setAutosaveElapsed(ms)`, `setTime`, `teleport`, `setWeather(id | null)`, audio, `renderInfo`).
- **Test in an isolated browser (Playwright).** Never reset, teleport or edit state in the user's own browser tab; it holds their real save.
- The service worker is cache-first, so dev edits can be served stale: unregister it and clear caches (from an off-app URL like `/icons/icon-192.png`), then reload.
- Before calling work done: no console errors; layouts at 1280x720 and 1440x900; save/reload works; an offline reload works.
- Node checks (run the ones your change can affect): `check-precache`, `save-check`, `hunt-check`, `hunt-sim`, `clues-check`, `talk-check`, `life-check`, `bait-check`, `economy-check`, `balance-sim`, `progression-sim`, `fight-sim` (all in `tools/`).

## Rules that are easy to miss

- **Service worker:** a new file goes into `PRECACHE` in `sw.js` (`node tools/check-precache.mjs` verifies, CI runs it); on **every** change to a precached file bump `CACHE`. Deploys also stamp a per-commit cache name.
- **Relative URLs only** (`js/main.js`, `assets/music/...`, never `/js/main.js`): the game is deployed to GitHub Pages under `/fishing/`. Every push to `main` deploys via `.github/workflows/deploy.yml`.
- **Saves:** versioned (`SAVE_VERSION` in `js/game/state.js`, now 13). When the state shape changes, bump the version, migrate in `deserialize()`, and stay defensive: it must never throw and must drop invalid data. New fields with safe defaults need no bump. `node tools/save-check.mjs` fuzzes saves; add new fields to its rich save. Each saved game has exactly one save, written manually, every 10 minutes and on leaving the tab.
- **Code placement:**
  - Game rules and content stay in `js/game/` as plain data with no DOM or Three.js; content (fish, gear, prices, tuning) in `content.js`.
  - Rendering (`js/render/`) only reads state. UI (`js/ui/`) calls handlers wired in `js/main.js`.
  - Glue lives in `js/app/` as factories wired by `js/main.js` (which keeps the frame loop, fishing session, input keys and the UI handler table): `saves.js`, `discoveries.js`, `tours.js`, `huntSession.js`, `interactions.js`, `debug.js`.
  - The live `state` and `rng` are live bindings in `js/game/runtime.js` (replaced by `setRun` when a game starts); import them instead of passing them around.
- **Art:** all art is procedural (low-poly meshes in `js/render/models.js` and `kit.js`, SVG fish in `js/ui/fishArt.js`, SVG icons in `icons.js`, Web Audio sound). The only asset files are loading and slide pictures and music. Music is AAC `.m4a` at 96 kbps in `assets/music/` (`ffmpeg -i in.mp3 -c:a aac -b:a 96k -movflags +faststart out.m4a`), one playlist per time of day plus the title loop (`PLAYLISTS` in `js/audio/audio.js`). Only the title track is in `PRECACHE`; the rest are listed in `MUSIC` in `sw.js` and cached on first play (`MUSIC_CACHE`, served as 206 ranges); a new track goes in both lists, a changed track gets a new file name. Static scenery is batched by material; custom shaders need a unique `customProgramCacheKey`.
- **Controls the user asked for:**
  - `E` interacts everywhere (shops, doors, Agnes, harpoon) and confirms or closes dialogs; it mounts and dismounts bikes and trucks. Dismount before fishing or entering a building. `C` opens the truck cooler, `H` sounds the horn, `F` toggles the flashlight at dusk and night (on foot, off indoors).
  - The mouse aims the cast (the player turns to the ground point); hold the left button or `Space` to charge, release to throw. Outside aiming the player faces the walking direction, never the mouse.
  - `Space` or click hooks and reels; catching inputs must never close the catch card.
  - `I`/`Tab` bag, `K` skills, `O` orders and rumours, `M` map, `Esc` closes. The key that opens a panel also closes it, another panel's key swaps to it, `B` closes an open bait picker. Tab's focus cycling is suppressed in-game, never in text inputs or other dialogs. The map has no drag-to-pan. There is no collection hotkey: the board and shelf open only inside the house.
- The user prefers icons over text in the UI and a warm, cozy look over generic styling. No emojis in the game.

See [UI style](docs/ui-style.md) for shared tokens and components.

## Code quality

- Cleaning up slop (duplicated helpers, dead code, demo leftovers, oversized files) is welcome. Keep refactors in their own commit with no behaviour change, and say what was cleaned up.
- Check refactors like features: the node checks, plus a browser check and save/reload when runtime code moved.
- Small cleanups next to the code you touch: just do them. Larger restructuring (splitting `main.js`, changing the save shape, moving modules): propose it first.
- Never change save data or balance numbers as part of a cleanup.

## Git

- Commit after big changes, with a clear message ending in `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Never push** unless the user asks.
- `.gitignore` covers node_modules, dist, .env and Playwright output.
