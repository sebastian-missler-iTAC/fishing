# Playtest 2026-12 (HEAD 8dd49f1)

Method: isolated headless Chromium (Playwright, swiftshader, ~6 fps so game time runs at about 0.3x), `node tools/serve.mjs 8131`, `?debug&nointro` with `window.cozy` setup.
Screenshots (not committed): `.claude/playtest/*.png`. Console: no errors or page errors during the whole run (only WebGL driver perf warnings).
Node checks run: `hunt-check` (all pass, includes vehicle kills), `life-check` OK, `fight-sim 300`.

## Findings (by severity)

No high or medium bugs found. All of the following are low.

1. **Cast can land on dry sand and still start a session (Low).**
   Repro: stand on Tern Isle (66,128), `Space`/mouse-hold toward the beach edge: the bobber sits on the sand and the cast counts as "sea" (`18-cast.png`). Same on the mainland beach at (34,94) aimed near the shoreline: landing (36.1, 99.6, y -0.5) but the bobber is drawn on wet sand (`22-lh-cast.png`). Probably `waterAt` is a bit wider than the visible waterline. Suspect: `js/game/casting.js` / `terrain.waterAt`.
2. **Bike can ride inside a parked truck (Low).**
   Repro: Garage yard, mount the bike at (52,-13), ride east: the rider overlaps the truck at (56,-13) (`31-bike.png`). Truck collision is a circle (`RADII.truck = 1.2` in `js/game/vehicles.js`) but the model is about 3.4 long. Also the two parked vehicles overlap visually in `30-garage.png`.
3. **Project pay chips when a project is fully paid (Low, cosmetic).**
   Orders panel > Projects, Lighthouse with 12,000/12,000 paid: chips read "1 / 1 / All" (disabled, `data-pay` is 100/1000/1) instead of hiding or showing the real amounts (`44-proj-lh.png`). Suspect: `js/ui/projects.js` clamps amounts to the remaining 0 -> 1.
4. **Slab text mentions a boarded door after the mine is open (Low, copy).**
   `57-slab-open.png` "A fish with tiny ribs is pressed into a loose slab beside the boarded door." (`SECRETS.secret_old_mine` text). The secret only works after the door is open.
5. **New Game hero cards are unevenly framed (Low, cosmetic).**
   `03-after-newgame.png`: the girl portrait is cropped at the feet, the guy is framed larger. Suspect: `js/render/npcPortraits.js` (the `HEROES` crop uses `faceH * 3.1` for both).
6. **3D sperm whale/Moby model: flukes look detached (Low, cosmetic).**
   Rendered `makeGiant(art)` offline from the page (`91-giant-trench_sperm_whale.png`): the bulbous head is fine, but the two tail flukes read as separate plates floating behind the cone peduncle. Not checked in the real harpoon scene.
7. **Cellar: first E after "Dig the cellar" does not open the cellar (Low, UX).**
   After confirming the dig the dialog closes; a second E opens it. Probably intended, just noting.
8. **Pinned goals card is hidden at home, offshore and while any dialog is open (Info).**
   `46-hud-pins-home.png`. Probably by design, but a pinned goal can not be read while in the house (hand-ins from the cellar happen there).

## Verified OK

- Boot: loading art shows first (`02-loading.png`), the title follows; New Game shows "Who goes fishing?" with Girl and Guy; slideshow plays after Start and `Skip` works (`05-slide2.png`, `06-after-skip.png`). Hero `guy` is kept through save, reload and offline reload. Guy seen in the village, fishing cast, bike, boat cast, bow and rifle aim, home interior.
- Island Bridge: arch is walkable end to end (`walkable` and `standHeight` along z 90-118, rail edges blocked), Tern Isle lit and scenic, no cottage on the skerry. Crested tern shows up when spawned on the island (`160-tern.png`); natural spawn not confirmed in the short wait.
- Fish tables (1,500 casts each): island fish only with `pier: islandBridge` (trevally day, parrotfish day/dusk, lionfish dusk/night), lighthouse fish only in the lit ring at dusk/night (pollock, squid at night, eel), nothing from either site without the site (`castSite` returned `lighthouse` for a real cast at (36.1, 99.6)).
- Lighthouse, 5 stages (`21-lh0..4.png`): ruined stump, scaffolding, tower rising, lamp room dark, relit with beam and glow. All correct.
- Old Mine: boarded to open door swaps correctly (`50`, `51`); entrance mound is solid (player stops at the jamb, NE and E are open ground), slab prompt "Look at the stone slab" works, falls opening works (`72-falls-in.png`), flashlight cone looks right, both treasures work (cache +150 coins and nugget; journal opens the shift book letter `66-journal.png`).
- Cellar: dig (400), deposit by chip and by slot, withdraw, close with Esc; Projects hand-in "Fill 3 slots from storage" draws from the cellar; pin, unpin (flag toggles), 3 pins, HUD tracker counts cellar items ("3 ready"), map shows pinned flags for the Sea Shore goal.
- Skills: tree fits at 1280x720 and 1440x900, buy ranks, respec at Mira (4,800 at Lv 32), level-up toast "Level 2! +1 skill point".
- Shops: Mira and Beach Kiosk dialogs have no NPC speech panel (a "Chat"/"Clue" button instead) and fit 1280x720 (dialog 50..670 px, no scroll).
- Forest Lake Pier villager (Edda) follows the pier stage: on the bank at stage 0, on the half deck at stage 2, off the camera at the finished pier (`120-pier0..2.png`).
- Draw calls at dusk (`renderInfo().calls`): plaza 152, garage 150, beach 67, island bridge 55, lighthouse ring 66, woods 57, forest pier 92. All under 250.
- Offline reload works (SW cache `driftwood-cove-v188`).

## Difficulty impression (simulated, not hand played)

`node tools/fight-sim.mjs 300`, top gear, no skills, win rate of the fight (full cast incl. hook/nibbles): sea 91% (87%), offshore 80% (71%), trench 66% (62%); with Angler skills 100/100/97%. The stage-appropriate tier without skills dips at Mountain Lake (63% [60%], 25 s average fight) and offshore 68%; that is the roughest spot in the curve.

## Could not verify

- Vehicle kills in the browser: bike and truck ran at speed (10.4 u/s) but the spawned animals fled or were recycled before contact, so no kill was observed live. The rules are covered by `node tools/hunt-check.mjs` (PASS for bike/truck kills, bear knock-off, closed spots).
- "Animals flee away" and "shadows do not pop in at the screen edge while walking": not testable at ~6 fps headless (the shadow footprint change needs real frame pacing).
- Truck: E-mount from (58,-11) did not mount (probably out of reach, my test position); truck driving, truck cooler and the guy model on the truck were not checked.
- Deep Trench, harpoon round and the in-game 3D whale (only the standalone model render); trawler trip.
- Hand-played difficulty, hunting income, sleeping, weather.
- Touch layout and any resolution other than 1280x720 / 1440x900 (1440x900 only checked for the skills tree).
