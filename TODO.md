# To-do: Driftwood Cove

Open items only; finished work lives in git history. Codex task rules: `docs/codex-next.md`.

## Waiting on the user
- [ ] Hand play of what headless Chrome could not show: vehicles killing animals, animals fleeing and staying in view, shadow pop-in at the screen edge, the truck with the new heroes, the trench trip and harpoon scene, the 3D whale in the real scene, a natural Crested Tern spawn.
- [ ] Steam release decisions (`docs/release/README.md`, "Publisher decisions").

## Known low issues (from `docs/playtest-2026-12.md`)
- [ ] Casts near the shoreline can land on dry sand and still count as water.
- [ ] A bike can ride into a parked truck (circle collider, long model).
- [ ] Fully paid projects show "1 / 1 / All" pay chips.
- [ ] The Old Mine slab text still mentions the boarded door once it is open.
- [ ] Hero cards on New Game are framed unevenly; the whale's flukes look detached.

## Performance
- [ ] Recheck draw calls (`cozy.renderInfo().calls`, limit 250) in the busiest real views after new props or villagers; headless plaza is about 150 at dusk.
