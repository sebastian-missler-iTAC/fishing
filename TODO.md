# To-do — Driftwood Cove

Open work as of 2026-12-04 (`main` at `6fc825e`). Check items off here as
they land. The Codex plan for the same work is `docs/codex-next.md` (its resume list follows the order below).

## 1. UI

- [x] Agnes's portrait crops her hair at the top edge (render framing in `js/render/npcPortraits.js`).
- [x] The boat purchase shows Olsen's portrait instead of the boat picture; maybe show both.
- [x] The `O` key badge reads a little like a zero in the badge font.
- [x] Game items in the bag and shop use species art (shop rows use collection-board portraits with icon fallbacks).
- [ ] Optional: an aim ring while hovering with the rod, before the mouse button is pressed.
- [x] The toggle keys `C` (cooler) and `B` (bait picker) are tested in the browser; unavailable `C` preserves an open
  panel when no truck is near.
- [x] Arrow keys no longer pan a zoomed map (mouse and touch drag are off).

## 2. Phase 9 — polish (Codex wave 3)

- [ ] **Wren's tour for the open world** (`js/game/tutorial.js`, `js/ui/guide.js`): the new hotbar, the pond, the
  Permit Office, a kiosk, the map, the garage.
- [ ] **Wren's tour:** decide whether the `O` key should count for the "open the board" step.
- [ ] **The journey strip** (`JOURNEY` in `js/game/tutorial.js`) still has 5 stops (Lake, River, Sea, Boat, Trench). It
  should follow the permit chain: Pond, Forest Lake, Mountain River, Forest River, Mountain Lake, Sea, boat, trench.
- [ ] **Docs:** `README.md` (controls, map, progression) and the divergence list in `AGENTS.md`, which lack everything
  from the Codex waves (HUD and hotbar, UI size slider, villager rounds and cyclists, map variety, vehicle lights).
- [ ] **Performance pass.** Since every villager on screen is animated (`8469f56`), the plaza peaks at 241 of 250 draw
  calls. There is almost no room left there for more villagers or props.

## 3. Hunting

- [ ] The hit ellipses of the 8 species added with the hunting grounds are estimates. Check them with debug lines like
  in the demo (the legends and the goose, Ghost Goose and turkey are already checked).
- [ ] The Highland Slopes have only 3 species. Richer highlands need ground-specific animal variants in `hunting.js`
  (a shared cheap animal lets a bow hunter earn there or drags rifle income to about 0.5x of fishing).
- [ ] `LOS_BLOCKED` in `tools/hunt-sim.mjs` is 1 point below the new measurement (`--los`) on a few rows; refresh it.

## 4. World

- [ ] **Turn the inn and the bakery to face the camera.** Their doors face north, away from the camera, so Martha and
  Pip now stand beside the door rather than in front of it (`39a71f3`). Turning a building touches paths, the walk
  grid and decor.
- [x] **Music:** dusk has no new calm track yet (the older tracks stay in the shuffle, user decision).
- [ ] The Village Pond is now a small starter pool: only 3 regular species at dawn and night. Watch whether it feels
  too thin early on.
- [ ] Check how much of the map-variety list the merged branch covers: more tree kinds, 2–3 dense forests with their
  own character, objects along the roads (fences, haystacks, carts, signposts, picnic spots, ruins, viewpoints).

## 5. Known weak spots

- [ ] The secret glint is very subtle, even after two enlargements.
- [ ] The keeper clue chip in the shop header has not been seen working in the real game yet.
- [ ] The bait model on the bobber is tiny.
- [x] The bait picker does not overlap the minimap at 844×390 (phone landscape; checked in Playwright).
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

- Dialogs: one way out (no X next to Continue/Resume/Not now), slim footers with 32px buttons on desktop.
- Map: no drag-to-pan, the tapped waypoint lands where you tap at every UI size. Toggle keys (`I`, `K`, `O`, `C`, `M`
  close their panel), `Tab` for the bag, wider HUD buttons with the key next to the icon, notes clear the margin line.
- Final check round (2026-12-04): no console errors, both desktop sizes, casting at the pond, boat and trench, the new
  day marker, save/reload, offline reload, dusk draw calls 69–194 (plaza 194 in headless software GL).

- NPC portraits in the tour cards, shops, Nell's, Agnes's, Rosa's and Olsen's dialogs and the villager chat.
- Buildings block shots and the aim line in hunting.
- HUD: a day tracker, "talk of the day" rumours rotating daily, a green "!" over Nell and a toast for new orders,
  the hotbar gap and the action button in the corner.
- A darker light-brown UI theme, hotkey badges on the HUD buttons, the new `O` key for orders and rumours, and a
  redesigned bag header.
- Casting works like the bow: the mouse aims, holding the mouse button (or Space) sets the distance.
- Balance: species per water grow with each unlock (9, 11, 12, 13, 13, 22, 22, 23), prices and XP rise per unlock
  (`docs/balance.md`, `tools/species-table.mjs`). Already done before: fish legends always show their water, and the
  reward card stays until closed. Dialogs already keep one size across tabs.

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
