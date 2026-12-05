# To-do — Driftwood Cove

State as of 2026-12-05 (`main` after the tour, hunting, world and night-light merges). Check items off here as they
land. The Codex plan for the same work is `docs/codex-next.md`.

## Open

### UI
- [ ] Optional: an aim ring on the ground while hovering with the rod, before the mouse button is pressed (today only the
  custom cursor ring shows; the ground ring appears while charging).

### World
- [ ] The Village Pond is a small starter pool: only 3 regular species at dawn and night. Watch whether it feels too thin
  early on (balance decision, report before changing).
- [ ] About 101 Mountain Lake shore samples are unreachable on foot (probably cliffs). Check that no good casting spots
  are lost.
- [ ] The aim arc starts high, at the rod tip.

### Checks nobody has done in the real game yet
- [ ] The keeper clue chip in the shop header has not been seen working in the real game.
- [ ] The secret glint was enlarged again (visible from 9 units); confirm by eye that it is findable but not loud.
- [ ] Performance: the busiest views (the plaza with several villagers and a cyclist) are at about 195 draw calls at dusk
  in headless software GL (shadow pass included), up to about 230 seen in the real game. There is little room left there
  for more villagers or props; see the shadow notes in `AGENTS.md`.

### Housekeeping
- [ ] Seven empty folders of removed worktrees could not be deleted while Codex held them open:
  `C:\code-projekte\fishing-{fauna-world,npc-concepts,people-world,polish-bugs,ui-hud,vehicle-lights}` and
  `%LOCALAPPDATA%\Temp\driftwood-combined-check`. Delete them once Codex is closed.

## Done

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
