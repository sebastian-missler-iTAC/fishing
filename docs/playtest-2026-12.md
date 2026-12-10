# Playtest 2026-12 (summary)

Method: isolated headless Chromium (Playwright, software GL, about 6 fps), `?debug&nointro`, `window.cozy` setup, 1280x720 and 1440x900. No console errors; `hunt-check`, `life-check` and `fight-sim` ran clean. No high or medium bugs.

## Low findings (check whether still open)

1. A cast can land on dry sand and still start a session (Tern Isle, mainland beach): `waterAt` may be a little wider than the visible waterline (`js/game/casting.js`, `terrain.waterAt`).
2. A bike can ride inside a parked truck (`RADII.truck` 1.2 in `vehicles.js`, the model is about 3.4 long).
3. Project pay chips read "1 / 1 / All" when a project is fully paid (`js/ui/projects.js`).
4. The Old Mine secret slab text still mentions the boarded door once it is open.
5. New Game hero cards are unevenly framed (`js/render/npcPortraits.js`).
6. The sperm whale's flukes look detached from the body (standalone render only).
7. The first `E` after "Dig the cellar" closes the dialog; a second opens the cellar.

## Verified

Boot and intro, hero creator and both bodies, Island Bridge and Lighthouse (all five stages), site-gated fish tables, Old Mine (door, falls exit, both treasures), cellar and hand-ins, pins, skills and respec, shop dialogs, Edda following the pier stage, offline reload. Dusk draw calls all under 250 (plaza 152, garage 150, forest pier 92).

## Not verified

Vehicle kills and animal flight in a real browser (headless frame rate), shadow pop-in at the screen edge, truck driving and cooler with the new heroes, the trench trip, harpoon round and the 3D whale in the real scene, hand-played difficulty, hunting income, sleeping, weather, touch layouts and other resolutions. Simulated difficulty: Mountain Lake and offshore at stage gear are the roughest spots (see `docs/balance.md`).
