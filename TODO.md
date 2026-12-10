# To-do — Driftwood Cove

State as of 2026-12-05 (`main` after the tour, hunting, world and night-light merges). Check items off here as they
land. The Codex plan for the same work is `docs/codex-next.md`.

## Open

### Waiting on the user
- [ ] Hand play of what headless Chrome could not show: vehicles killing animals, animals fleeing and chased animals staying in view, shadow pop-in at the screen edge, the truck with the new heroes, the trench trip and the harpoon scene, the 3D whale in the real scene, a natural Crested Tern spawn.
- [ ] Steam release decisions (see docs/release/README.md, "Publisher decisions").

### Performance
- [ ] The busiest views (the plaza with several villagers and a cyclist) are at about 150 draw calls at dusk in headless software GL (shadow pass included, limit 250); recheck in the real game after new props or villagers.

## Done

### Final round (2026-12-05)
- Aim ring: with the rod on land and the mouse over the canvas, a thin warm ring follows the mouse point (fades after 2.5 s of rest, hidden on touch, riding, at home and in dialogs); charging swaps it for the existing arc and ring.
- Pond, Forest Lake and Mountain River: time windows widened so each has 5 regular species at every time of day (pond was 3, 4, 3, 3; lake 4, 4, 5, 4; river 4, 4, 5, 5), so the pools never shrink along the permit chain; no species, prices or XP changed.
- Keeper clue chip checked in the real game (River Camp: chip, fact line and the learned clue work).
- Secret glint checked at 5 and 9 units, day and dusk: findable, not loud; the owl hollow glint was hidden inside the oak trunk and now floats in front of it.
- Housekeeping: the old worktree folders and the Temp check folder are gone, only `main` is left.

### Codex waves A to E (2026-12-05)
- Night lights: the `F` flashlight with a HUD chip and a bike ground light; the flashlight makes animals notice you sooner.
- UI leftovers: Agnes's portrait framing, the boat art in the purchase dialog, a distinct `O` badge, animal portraits in
  bag and shops, no arrow-key map panning, the `C` and `B` toggle keys checked.
- Wren's tour for the open world (10 steps, `O` counts for the board step) and the journey strip along the permit chain.
- World polish: the inn and the bakery face the camera, map variety (four new tree kinds, three forest characters,
  roadside props), weak spots (bridge approaches, peaks as a backdrop, bigger secret glint, bait beside the bobber).
- Hunting leftovers: hit ellipses fitted to the models (with `tools/ellipse-audit.html`), the Highland Slopes have 6
  species, `LOS_BLOCKED` refreshed, fewer articulated animals in crowds.

### Earlier
- All wild animals are huntable (kill chance, scent and noise tips), mouse never walks and the body faces the walking
  direction, custom cursors, four new music tracks.
- Bag as a slot grid, the house as an achievement gallery.
- Dialogs: one way out (no X next to Continue/Resume/Not now), slim footers. Map: no drag-to-pan, the tapped waypoint lands
  where you tap at every UI size. Toggle keys (`I`, `K`, `O`, `C`, `M` close their panel), `Tab` for the bag, wider HUD
  buttons with the key next to the icon.
- NPC portraits rendered from the 3D models (`tools/npc-portraits.html`) in the tour cards, shops and dialogs.
- HUD redesign: bottom hotbar, UI size slider in Settings, day tracker, talk of the day, a green "!" over Nell, the time dial.
- Casting works like the bow: the mouse aims, holding the mouse button (or Space) sets the distance.
- Balance: species per water grow with each unlock (9, 11, 12, 13, 13, 22, 22, 23), prices and XP rise per unlock
  (`docs/balance.md`, `tools/species-table.mjs`).
- Vehicles: truck headlight beams, bike headlight, distant vehicle shadows culled. More villagers on rounds, cyclists on
  the roads, villagers go home at night.
- The character redesign (soft models in `js/render/models/people.js`, `game.js`, `fauna.js`).
- Hunting H1 to H5 and the follow-ups (saved legend sightings, Legend Hunter milestone, Golden Pheasant at the pools,
  line-of-fire terrain factor in `hunt-sim`), buildings block shots.
- `tools/save-check.mjs` fuzzes saves; music as 96 kbps AAC, cached on first play, shuffled per time of day.
- Final check rounds: no console errors, both desktop sizes, casting at the pond, boat and trench, save/reload, offline
  reload.
