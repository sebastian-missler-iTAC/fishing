# To-do — Driftwood Cove

Open work as of 2026-12-04 (`main` at `8469f56`, after the six Codex branches were merged). Check items off here as
they land. The Codex plan for the same work is `docs/codex-next.md` (its resume list follows the order below).

## 1. UI

- [ ] **NPC portraits in the UI.** `npcPortrait(outfitId)` (`js/render/npcPortraits.js`) is passed to the UI as
  `handlers.npcPortrait`, but nothing uses it yet. Wire it into Wren's and Hugo's tour cards (replacing
  `GUIDE_PORTRAIT` / `HUNTER_PORTRAIT` in `js/ui/guide.js`), the shop and kiosk header, the orders (Nell), permit
  (Agnes), garage (Rosa) and boat purchase (Olsen) dialogs, and the villager chat toast. Keep the old icon when it
  returns null, then delete the unused hand-drawn SVG portraits. The table of places and outfit ids is in
  `docs/codex-next.md`.
- [ ] **Verify the treasure and easter-egg reward card** (`#reward-dialog`): it must stay until closed (`E` or a click),
  name the reward clearly (coins with the amount, a cosmetic with a picture, a new letter) and say where it went
  (shelf, wardrobe, Letters tab).
- [ ] **Dialogs keep one fixed size** (user request): tabbed dialogs jump in size when switching tabs (Village orders:
  Orders and Rumours; the collection board; the shop tabs). Give each dialog type a fixed size for its largest tab and
  let the body scroll. Not checked since the HUD redesign.

## 2. Phase 9 — polish (Codex wave 3)

- [ ] **Wren's tour for the open world** (`js/game/tutorial.js`, `js/ui/guide.js`): the new hotbar, the pond, the
  Permit Office, a kiosk, the map, the garage.
- [ ] **The journey strip** (`JOURNEY` in `js/game/tutorial.js`) still has 5 stops (Lake, River, Sea, Boat, Trench). It
  should follow the permit chain: Pond, Forest Lake, Mountain River, Forest River, Mountain Lake, Sea, boat, trench.
- [ ] **Full sim pass** (`node tools/balance-sim.mjs`, `node tools/progression-sim.mjs`) and update `docs/balance.md`.
- [ ] **Docs:** `README.md` (controls, map, progression) and the divergence list in `AGENTS.md`, which lack everything
  from the Codex waves (HUD and hotbar, UI size slider, villager rounds and cyclists, map variety, vehicle lights).
- [ ] **Performance pass.** Since every villager on screen is animated (`8469f56`), the plaza peaks at 241 of 250 draw
  calls. There is almost no room left there for more villagers or props.
- [ ] **Final check round:** an offline reload, no console errors, 1280×720 and 1440×900, save and reload.

## 3. Hunting

- [ ] Buildings don't block shots; only trees and rocks do.
- [ ] The hit ellipses of the 8 species added with the hunting grounds are estimates. Check them with debug lines like
  in the demo (the legends and the goose, Ghost Goose and turkey are already checked).

## 4. World

- [ ] **Turn the inn and the bakery to face the camera.** Their doors face north, away from the camera, so Martha and
  Pip now stand beside the door rather than in front of it (`39a71f3`). Turning a building touches paths, the walk
  grid and decor.
- [ ] **Music:** dawn, day and night each have one new calm track shuffled with two older ones, and dusk has no new
  track yet. Decide whether the older tracks stay.
- [ ] Check how much of the map-variety list the merged branch covers: more tree kinds, 2–3 dense forests with their
  own character, objects along the roads (fences, haystacks, carts, signposts, picnic spots, ruins, viewpoints).

## 5. Open decision

- [ ] **Legends and myths: always show their water in the clue card?** Today even the water is hidden until learned,
  although the fish is already listed under its water on the collection board. Recommendation: show the water as
  always known (`js/game/clues.js`, `js/ui/clueCard.js`).

## 6. Known weak spots

- [ ] The secret glint is very subtle, even after two enlargements.
- [ ] The keeper clue chip in the shop header has not been seen working in the real game yet.
- [ ] The bait model on the bobber is tiny.
- [ ] The bait picker brushes the minimap at 844×390 (phone landscape).
- [ ] A road-cap bulge where roads meet bridges.
- [ ] The mountain peaks are not visible as a backdrop.
- [ ] About 101 Mountain Lake shore samples are unreachable on foot (probably cliffs; check whether any good casting
  spots are lost).
- [ ] The aim arc starts high, at the rod tip.

## Housekeeping

- [ ] Seven empty folders of removed worktrees could not be deleted while Codex held them open:
  `C:\code-projekte\fishing-{fauna-world,npc-concepts,people-world,polish-bugs,ui-hud,vehicle-lights}` and
  `%LOCALAPPDATA%\Temp\driftwood-combined-check`. Delete them once Codex is closed.

## Done since the last update

- Truck: two headlight beams. Bike: a headlight at dusk and night. Distant vehicle shadows are culled.
- More villagers on rounds, cyclists on the roads, villagers go home at night; the unused new villagers are placed.
- The character redesign (soft models in `js/render/models/people.js`, `game.js`, `fauna.js`) and its follow-ups:
  hat bands and props fixed, keepers no longer hidden behind buildings (Birch, Kai, Hugo, Pip, Martha).
- Hunting H1–H5 and the F follow-ups (saved legend sightings, Legend Hunter milestone, Golden Pheasant at the pools,
  line-of-fire terrain factor in `hunt-sim`), plus the HUD wind arrow while a bow is in hand.
- HUD redesign with the bottom hotbar, a UI size slider in Settings, villager dialogs at the bottom in the letter font,
  the time dial fixed (centered weather, a knob for the time, the moon by the label at dusk and night).
- NPC portraits rendered from the 3D models (`tools/npc-portraits.html`).
- `tools/save-check.mjs` fuzzes saves; the bag drops duplicate item uids and clamps sizes to the species range.
- Music as 96 kbps AAC, cached on first play, shuffled per time of day; three calmer tracks for dawn, day and night.
- Fixed: the player's body froze while walking, the permit flag and inn sign spun, NPCs stood still at the screen
  edge, fish models were too big after a catch and on the trophy shelf.
