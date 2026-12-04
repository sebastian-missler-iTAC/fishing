# To-do — Driftwood Cove

Open work after Phase 8 (`4823057`). Check items off here as they land.

## 1. Bugs

- [ ] **The truck has only one headlight beam at night.** Cause: `addHeadlight()` in `js/render/vehicles.js:12` adds one `SpotLight` at `x = 0`, while the model has two lamps at `x = ±0.64` (`js/render/models/vehicles.js:300`).
  - Fix idea: two spots at `±0.64`. That costs one more dynamic light, and every lit material recompiles its shader when the light count changes, so check for a stutter and for the dusk draw-call budget.
  - Cheaper option: keep one real light for the ground and add two soft additive cone meshes (the same trick as the trench lighthouse beam), so the player sees two beams.

## 2. A livelier, more varied map (user request)

The map still feels empty and samey.

- [ ] **More tree kinds.** Today there is `tree()` (a few kinds) and `alpinePine()`. Ideas: birch, willow by the water, maple/autumn colour, dead snag, big old oak, young saplings, fruit trees in the village.
- [ ] **2–3 real, dense forests** instead of an even scatter. Each one with its own character, e.g. a dark pine forest on the way to the Mountain Lake, a birch/fern grove near the Forest Lake, a mossy old-growth patch along the Forest River. Clearings, fallen logs, undergrowth, a path through the middle.
- [ ] **More objects and variety along the roads:** fences, haystacks, carts, signposts, benches, wood piles, a picnic spot, ruins, beehives, scarecrows, bridges and viewpoints, campfire spots, rock formations.
- [ ] **More NPCs moving around:** today there are about 10 villagers on rounds. Add more, and spread them outside the village (hikers on the forest trails, an angler at each lake, a forester, kids playing).
- [ ] **NPCs riding bikes** along the roads (reuse the bike model and the villager rig).
- ⚠️ **Performance:** dusk already uses ~239 of 250 draw calls. Trees are batched per chunk and material, so more trees mostly cost triangles (budget 600k), but every new *material* costs draw calls. New tree kinds should share the existing palette materials, and dense forests need a triangle check (or a lower-poly far version).

## 3. Redesign of the player and the NPC models (Codex / ChatGPT)

The user liked the animals (`js/render/models/wildlife.js`), the bike and the truck that Codex built, and wants the player and the villagers redone from scratch in that style.

- [ ] First: 3 sample NPCs from scratch in a softer, rounder style (a standalone preview, not wired in). Pick the style.
- [ ] Then run the Codex prompt in the appendix below, in its own worktree and branch, using the chosen style.
- [ ] Review the result in screenshots before merging (player, 3–4 villagers, a keeper, Wren, at day and at night).
- Risk: every system uses the character rig (`makeCharacter()` in `js/render/models.js:994`, `animateCharacter()`, held props, the fishing rod, frozen merged far villagers in `js/render/life.js`). The new models must keep that contract, or casting, walking and the villager rounds break.

## 4. Phase 9 — polish

- [ ] **Wren's tour for the new world** (`js/game/tutorial.js`, `js/ui/guide.js`): village, cast at the pond, Permit Office, a kiosk, the map, the garage.
- [ ] **The welcome journey strip** still shows only 5 stops; it should match the permit chain (Pond → Forest Lake → Mountain River → Forest River → Mountain Lake → Sea → boat → trench).
- [ ] **Full sim pass** (`node tools/balance-sim.mjs`, `node tools/progression-sim.mjs`) and update `docs/balance.md`.
- [ ] **Docs:** `README.md` (controls, map, progression) and the divergence list in `AGENTS.md`.
- [ ] **Performance pass**, especially at dusk (~239/250 draw calls).
- [ ] **Offline reload check** and the usual checks (no console errors, 1280×720 and 1440×900, save/reload).

## 5. Open decision

- [ ] **Legends and myths: always show their water in the clue card?** Today even the water is hidden until learned, although the fish is already listed under its water's tab on the collection board. Recommendation: show the water as always known (`js/game/clues.js`, `js/ui/clueCard.js`).

## 6. Known weak spots (from earlier phases)

- [ ] The secret glint is very subtle, even after two enlargements.
- [ ] The keeper clue chip in the shop header has not been seen working in the real game yet.
- [ ] The bait model on the bobber is tiny.
- [ ] The bait picker brushes the minimap at 844×390 (phone landscape).
- [ ] A road-cap bulge where roads meet bridges.
- [ ] The mountain peaks are not visible as a backdrop.
- [ ] About 101 Mountain Lake shore samples are unreachable on foot (probably cliffs; check whether any good casting spots are lost).
- [ ] The aim arc starts high, at the rod tip.

---

## Appendix: Codex prompt — character redesign

```text
Project: Driftwood Cove, a cozy 2.5D low-poly fishing game (plain JS ES modules + vendored Three.js,
no build, no npm). Read AGENTS.md and .claude/skills/cozy-game-design first.
Work in your own git worktree on a new branch `codex/characters`. Do not push.

Goal: redesign the player and all human NPCs from scratch, in the same style and quality as the
animals in js/render/models/wildlife.js and the bike and truck in js/render/models/vehicles.js
(which you built earlier and the user loves). Warm, cozy, low-poly, flat-shaded, readable from the
orthographic iso camera at a small size (a character is roughly 1.7 units tall on a ~19-unit-tall
view), with chunky, appealing proportions and a clear silhouette.

Where the code is:
- js/render/models.js: makePlayer(), OUTFITS (all villager/keeper/guide looks),
  makeCharacter(opts), animateCharacter(rig, t, state), and the held props (addCharacterProp).
- Users of the rig: js/render/scene.js (player, keepers, Wren, casting and the rod),
  js/render/life.js (villagers, activities, frozen merged far villagers).

Hard contract (do not break):
- Keep the exported names and signatures: makePlayer(), makeCharacter(opts), OUTFITS,
  animateCharacter(rig, t, state), and the held-prop API.
- makeCharacter must return the same rig fields as today (root, body, torso, head, arms[] with
  { arm, fore }, legs[], prop, the rod/rod tip the casting code reads, and anything else the
  callers read; grep for every `rig.` and `userData` use first and list them in your report).
- Every outfit in OUTFITS must still work (hats, apron, vest, creel, rod, mustache, colours), and
  each villager must stay recognisable by its outfit colours. You may add outfit options.
- Animations (idle, walk, the villager activities: fish, water, hop, paint, watch) must still look
  right with the new proportions.
- Materials: few and shared. Use flatShading MeshStandardMaterial like today; do not add a material
  per character part if a shared palette material works. Far villagers are merged/frozen, so the
  geometry must stay mergeable.
- Budget: the whole scene must stay under 250 draw calls and 600k triangles at 1280x720
  (check `cozy.renderInfo()` with ?debug at the plaza at dusk; it is ~239 calls today, so the new
  characters must not add draw calls). Aim for <= ~1.5k triangles per character.
- Procedural only (no asset files). Relative URLs only. If you add a file, add it to PRECACHE in
  sw.js; bump the CACHE version in sw.js for every precached file you change.
  Run `node tools/check-precache.mjs` and `node --check` on changed files.

Deliverables:
1. A standalone preview page tools/characters.html (like tools/portraits.html) that shows the
   player and every outfit side by side, turnable, with the idle and walk animations, at the game's
   camera angle and at a close-up.
2. The new models wired into the game through the existing API.
3. Screenshots: the player at the village plaza (day and night), 4 villagers, a shopkeeper, Wren,
   and the player casting at the pond.
4. A short report: the rig fields you kept, draw calls and triangles before/after at the plaza at
   dusk, and anything you could not keep.

Test in an isolated browser (Playwright) with ?debug. Never touch the user's own browser save.
Before testing, unregister the service worker and clear caches from /icons/icon-192.png.
Commit on your branch with a clear message.
```
