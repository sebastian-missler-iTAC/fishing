# Driftwood Cove

A cozy single-player 2.5D fishing and hunting game for the browser (PWA, also an Android TWA and a Steam/Electron shell). Plain JavaScript ES modules, HTML, CSS, Web APIs and Three.js (vendored in `vendor/three/`). No build step, no dependencies to install. All art is procedural; the only asset files are the recorded music and the loading pictures.

## Run

```bash
node tools/serve.mjs 8080
```

Open http://localhost:8080/. `?debug` exposes `window.cozy` (state, clock, teleport, weather, saves) and skips the title screen (`&title` keeps it); `?nointro` skips the loading slideshow. Both are for automated browser tests only. The service worker is cache-first, so during development unregister it and clear caches when files look stale.

## Controls

| Action | Desktop | Touch |
|---|---|---|
| Move (on a bike, truck or boat: W gas, S brake and reverse, A/D steer; Settings has a classic mode) | WASD / arrows (a mouse click never walks) | Joystick (riding: up gas, down brake, left/right steer) or tap the ground |
| Interact, mount/dismount, confirm, close dialogs | `E` or `Enter` | Action button |
| Cast: point the mouse, hold the mouse button or `Space` to charge, release to throw | mouse + `Space` | Hold the cast button |
| Hook on a bite, reel | `Space` or mouse | Tap, press and hold |
| Switch tool (rod, bow/longbow, rifle) | `Q` or hotbar | Tool button |
| Aim and shoot (hold to steady, release) / sneak | mouse or `Space` / `Shift` | Shoot button |
| Hotbar slots (tools, bait, bag, cooler) | `1`-`6` | Tap |
| Bait cycle / flashlight (dusk and night) / horn | `B` / `F` / `H` | Buttons |
| Bag, skills, orders and rumours, map, truck cooler | `I` or `Tab`, `K`, `O`, `M`, `C` | Buttons (each shows its key) |
| Pause menu | `Esc` | Menu button |

The key that opens a panel also closes it; another panel's key swaps to it. UI size is a slider (80-140%) in Settings. The collection board, trophy shelf, cellar hatch, bed, and the mirror (change your look for free) are inside the house.

## How it plays

- **Start:** New Game opens a character creator (girl or guy, hair, clothes, hat) and Wren's tour (10 steps). Nell's board gives a three-catch welcome order; sell fish to Mira and buy the first permit.
- **Permits** (Agnes, Permit Office) open the waters in order: Village Pond (free), Forest Lake 300, Mountain River 1,000, Forest River 6,500, Mountain Lake 12,000, Sea Shore 14,000. Captain Olsen sells the boat (needs the sea permit). It is a drivable motorboat in the real sea (W/S/A/D like the car, `E` boards and gets off at a dock or the shore, `R` sends it home; every cast from the boat is an offshore cast, floating bottles and crates and a hidden wreck wait out there, `docs/boat.md`); the Ironhull Trawler and a harpoon open the Deep Trench (`docs/deep-trench.md`).
- **Garage** (Rosa): bike 700 after the Forest Lake permit, truck 95,000 after the Sea Shore permit (20-slot cooler Mira buys at full price).
- **Gear and skills:** coins buy rods, reels, lines, bags and bait (Hook & Reel, Mira); XP buys technique. Level cap 35 (about 28 hours of play; the whole game is meant to take around 25 hours), four skill branches (Angler, Naturalist, Merchant, Hunter), 28 skills. Bait is consumable; worms are free.
- **Fish:** 137 species (`FISH.length`) from 9 in the pond to 23 in the trench, plus odd catches, giants, weather-only, bait-only and moon-dependent creatures, named legends and mythics. Every landed species goes into the Collection Showroom at home. Catch streaks add up to +10% value.
- **Orders, rumours, clues:** Nell posts daily orders; the Rumours tab (`O`) pins a legend's next window and lists leads from villagers, kiosk keepers and bottle letters. Fifteen hidden finds (the lighthouse keeper's log and the Tern Isle nest among them) give coins, letters and keepsakes.
- **Hunting:** Hugo's Hunter's Lodge sells a bow (200), longbow (3,000) and rifle (12,000, level 12). Four grounds plus habitats everywhere, 42 species, five legends, bears that charge. Hunting needs the area's fishing permit and pays about as much as fishing at the same stage.
- **Restoration projects** (Projects tab of `O`): pay coins and hand in catches to rebuild the Forest Lake Pier, reopen the Old Mine, relight the Lighthouse and build the Island Bridge. Finished sites unlock fish and areas found nowhere else. Hand-ins draw from the bag, truck cooler and the home cellar (dig it for 400 coins).
- **World:** one 320 x 440 map (`docs/open-world.md`), a 24-minute day (6 minutes per time of day), weather (clear, rain, fog, storm), a moon phase, villagers on daily plans and cyclists. `M` opens the map; a minimap sits in the HUD.
- **Saves:** every New Game is its own saved game with exactly one save, written by Save Game, every 10 minutes and when the tab is hidden. Load Game lists them (rename, delete, export, import as a `.json` file). Same on web, Android and desktop.
- **Audio:** a main menu with its own music; recorded AAC tracks per time of day (`assets/music/`, playlists in `js/audio/audio.js`) plus procedural ambience and effects.

## Layout

```text
js/game/        rules and content as plain data (content.js), state and saves, world, fishing, hunting, economy
js/render/      Three.js scene built from world data; reads state each frame
js/ui/          HUD, dialogs, procedural fish and icon SVGs
js/app/         glue wired up by js/main.js: saves and menus, discoveries, tours, hunt session, interactions, debug hook
js/input/       keyboard, pointer, joystick -> game actions
js/persistence/ IndexedDB saves and export/import files
js/audio/       music player, ambience and sound effects
tools/          dev server, checks, simulators and art preview pages
docs/           balance, UI style, design notes (docs/release/ for store builds)
sw.js           hand-written service worker (versioned precache, cache-first)
android/, desktop/   Trusted Web Activity packaging and the Electron/Steam shell
```

## Checks

Run from the repo root (plain Node, no install): `node tools/check-precache.mjs` (service worker file list), `save-check`, `hunt-check`, `clues-check`, `talk-check`, `life-check`, `bait-check`, `economy-check`, and the simulators `balance-sim`, `progression-sim`, `fight-sim`, `hunt-sim` (see `docs/balance.md`). Browser checks use an isolated Playwright context, never your own save. `AGENTS.md` lists the rules for contributors.

## Deploy and packaging

- **Web:** every push to `main` runs `.github/workflows/deploy.yml` (syntax check, precache check, copy into `_site`, per-commit cache name) and publishes to GitHub Pages under `/fishing/`, so all URLs in the code are relative. It needs HTTPS (localhost is exempt).
- **Offline:** `sw.js` precaches the app shell; add new files to `PRECACHE` and bump `CACHE` when a precached file changes. Only the title music is precached, other tracks are cached on first play.
- **Android:** Trusted Web Activity around the deployed PWA, see `android/README.md`.
- **Desktop:** `cd desktop && npm install && npm start` (`npm run build` to package), see `desktop/README.md`. Store notes are in `docs/release/`.
