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
- [ ] **Bike headlight at night** (user request): a small front lamp on the bike, lit at dusk and night. Prefer a glow plus an additive cone mesh over a new dynamic light (see the truck headlight item for the cost).
- [ ] **Villagers go home at night** (user request): at about 10 pm game time they walk to their house door and disappear inside, then come out again in the morning (`js/game/life.js` rounds, `home` in `MAP.npcs`). Shop and kiosk keepers stay at their counters.
- ⚠️ **Performance:** dusk already uses ~239 of 250 draw calls. Trees are batched per chunk and material, so more trees mostly cost triangles (budget 600k), but every new *material* costs draw calls. New tree kinds should share the existing palette materials, and dense forests need a triangle check (or a lower-poly far version).

## 3. Redesign of the player and the NPC models (Codex / ChatGPT)

The user liked the animals (`js/render/models/wildlife.js`), the bike and the truck that Codex built, and wants the player and the villagers redone from scratch in that style.

- [x] First: 3 sample NPCs from scratch in a softer, rounder style (a standalone preview, not wired in). Pick the style.
- [x] Then run the Codex prompt in the appendix below, in its own worktree and branch, using the chosen style.
- [x] Review and merge (`d5b6a8f`). The new API is in `js/render/models/people.js`, `game.js` and `fauna.js`; see `docs/characters.md`.
- [ ] Follow-ups:
  - an offline reload check;
  - the Forest Lodge keeper stands behind his building;
  - Finn's and Birch's counters are hidden behind roofs.
- [ ] Place the unused new villagers in the world: Maribel, Lark, Silas, hikers, anglers, cyclists.

## 3b. Hunting (full feature, plan agreed after the demo)

Demo: `tools/hunt-demo.html`, logic `js/game/hunting.js`, checks `node tools/hunt-check.mjs`. Models in `js/render/models/game.js`.

- **Spawns (as tuned in the demo):**
  - At most 2 groups of animals near the player.
  - They spawn out of view (≥ 28 u), one group every 20–45 s, and despawn beyond 45 u.
  - After a rifle shot the area is quiet for 60 s.
  - Pity: a sought species is guaranteed after 4 other groups.
  - Species weights depend on the time of day.
  - Notice radius × 0.7 when sneaking, × 1.25 when walking.
  - **New:** spawns happen only inside hunting grounds, each with its own species table.
- [x] **H1 core.** Done: `js/game/hunt.js`, `js/render/hunt.js`, `WEAPONS` / `GAME_SPECIES` / `HUNT_TUNING` in `content.js`. Open gaps:
  - Buildings don't block shots (only trees and rocks do).
  - The empty bag text still says "Go fishing!".
  - There is no wind indicator, although wind drifts arrows.
- [x] **No ambient big animals** (user rule): deer, fox, goat and rabbit ambience are removed from `js/game/life.js`. Every deer, fox, hare and goat is game. Only small creatures stay ambient (heron, marmots, eagles, frogs, songbirds, ducks).
- [x] **Hugo's hunting tour** (`js/game/huntTour.js`, `state.huntTour`): starts when the player buys the bow (5 steps: sneak up, shoot, bring down, pick up, sell to Hugo), using the same card and beacon as Wren's tour, with Hugo's portrait. The rifle has its own 3-step tour ready for H5 (a long shot, down, pick-up). It can be skipped; players who already own the bow don't get it.
  - Hugo's Hunter's Lodge at the edge of the Whispering Woods. It opens with the Forest Lake permit.
  - Hugo sells the bow (200). He buys game at full price; Mira and the kiosks pay 90%.
  - `Q` switches between rod and bow. The mouse reticle aims; holding Space or the mouse button draws, and releasing shoots.
  - Pick up a bundle with `E`; it goes into the same bag as fish (the cooler too).
  - XP goes on the shared bar. Arrows are unlimited, and there are no hunting permits.
- [x] **H2 grounds.** Done: `HUNT_GROUNDS` in `content.js`, regions `farBank` (renamed), `westmoor` and `highlands` in `map.js`. Regional props in `terrain.js` (`REGION_DECOR`, `HIDES`) and `environment.js` (`REGION_DETAIL`). Dusk: at most 111 draw calls and 292k triangles (marsh).
  - Whispering Woods: roe, boar, fox, woodcock, pheasant, hare.
  - Far Bank Heath (east bank): hare, pheasant, fox, red stag, wild turkey. Heather, birch clumps, hay bales, 2 hides.
  - Westmoor Marsh (west meadows): hare, mallard, greylag goose, grouse. Reed beds, bog pools (not fishable, they block walking), 1 hide.
  - Highland Slopes (western peaks): chamois, mountain goat, ptarmigan. In H5 they became skittish (no alert stare) with alert radii of 24–26, beyond any bow: rifle country.
  - Legends (Old One-Ear, White Stag, Ghost Goose, Golden Pheasant, Silverhorn Ram) come in H4.
  - Open: the hit ellipses of the 8 new species are estimates. Check them with debug lines like in the demo.
- [x] **H3 skills and board.**
  - The Hunter column (7 ranks) opens with the first weapon: Steady Aim (renamed from "Steady Hand", too close to the angler's Steady Hands), Light Step, Clean Shot and Game Dealer.
  - Haggler and Trophy Hunter now raise fish prices only; game gets Game Dealer. `progression-sim` and `balance-sim` give identical results before and after.
  - The board has 4 tabs: Fish (all waters on one page, locked waters dimmed), Game (portraits rendered from the 3D models by `js/render/gamePortraits.js`), Letters and Milestones.
  - 5 game milestones: one pennant per hunting ground, plus Field Guide (antlers at home).
  - Fixed along the way: the bunting only had 5 flags for 8 water pennants (now 12), and `deserialize()` checked milestone claims before `huntLog` was loaded.
- [x] **H4 sightings.**
  - 5 game legends in `GAME_SPECIES` (`legend: true`, `times`, optional `weather`, `weapon` advice): Old One-Ear (woods, night), White Stag (heath, dawn, clear), Ghost Goose (marsh, dawn/dusk, fog), Golden Pheasant (marsh, dawn, rain), Silverhorn Ram (highlands, day, rifle advised, alert radius 22).
  - Spawning: `createHunt({ eligible })` + `legendReady` in `hunt.js` (time, weather, at most once per game day). A spawn shows "Something rare is moving nearby".
  - Nell's board lists "Game legends" once you own a weapon. A pinned one is the hunt's `sought` species; its pity counter (4 groups that met the conditions) lives in `state.rumour.misses`. The bed's rumour sleep works for them too.
  - Clues are generic (`speciesById`, new facts `ground` and `weapon`): Rowan and Hazel have 2 lines each, Hugo has 4 keeper lines.
  - 8 sighting notes (letter kind `note`, a `ground` field, ruled notebook paper), rolled at 12% per picked-up animal on that ground. Every legend has a note, and `clues-check` verifies every legend fact is teachable.
  - The board's Game tab has a Legends row with clue tooltips. A legend pick-up shows the catch card (gold the first time).
  - Legend hit ellipses checked against the models from above: they fit. The goose, Ghost Goose and turkey models were smaller than their hit ellipses and now are scaled to fill them (models only, no balance change).
- [x] **H5.** Longbow, rifle, balance, docs.
  - Weapons get a `kind` ("bow" | "rifle"). The **Longbow** (1,800: range 15, falloff 18, aim 1.0 s) replaces the bow in the `Q` cycle and is drawn 22% taller. The **rifle** is for sale (6,000, needs level 12; the shop shows a "Lv 12" badge until then) and starts Hugo's rifle tour.
  - **Balance changed on request:** hunting is meant to earn about as much as fishing at the same stage, not less. `tools/hunt-sim.mjs` runs a bot on the real hunting rules (sneak, freeze when stared at, full aim, lead, chase wounded animals, pick up, sell trips, terrain factor 0.8) and checks each intended setup at 0.7–1.3x of fishing: woods/heath/marsh with the bow vs the Mountain River and Forest River, heath/marsh with the longbow vs the Sea Shore, highlands with the rifle vs Offshore. Today all six land at 0.85–1.03x.
  - Game values rose about 2x (woods) to 18x (highlands), and XP 1.4x–4.5x; legends are worth 2,000–16,000 (after the follow-ups below).
  - Highland animals are `skittish` (they bolt on notice, no alert stare) with alert radii of 24–26, so even a sneaking hunter is noticed beyond a longbow's reach. The longbow there earns 0.4x of fishing, the rifle 0.9x.
  - Gaps: late-game fishing (the trench, ~3,000 coins/min) stays far above anything hunting pays, because hunting has no gear past the rifle. The sim plays without Hunter skills or legends.

- [x] **Hunting follow-ups** (the F list in `docs/codex-next.md`).
  - Legend sightings are saved (`state.legendSeen`, v12 with a safe default), so a reload no longer allows a second sighting the same day.
  - New **Legend Hunter** milestone: all 5 game legends, rewarded with a White Stag crest over the fireplace.
  - The Golden Pheasant only spawns near the marsh's bog pools (`spawnNear: "pool"`, `spawnOk` in `hunt.js`). The pools cover about 40% of the marsh; its ground clue says "by the reed pools".
  - `tools/hunt-sim.mjs` replaced the flat terrain factor 0.8 with 0.9 − 0.6 × the measured share of blocked lines of fire per ground and weapon (`LOS_BLOCKED`; re-measure with `--los`). In the highlands, 52% of rifle lines are blocked, against 4–28% elsewhere. The highland values were raised 1.38x to compensate (chamois 3,980, goat 4,260, ptarmigan 1,370, Silverhorn 16,000), which brings the rifle row back from 0.65x to 0.90x. The bow rows now read 1.00–1.11x and the longbow rows 0.86–0.92x.
  - Still open, moved to the HUD work (C): the wind arrow and the neutral empty-bag text.

## 3c. UI readability (user request)

- [ ] **Dialogs** (villager, keeper and Wren lines) should sit at the **bottom** of the screen, be **bigger**, and use the **letter font** (the one the bottle letters use).
- [ ] **Treasure and easter-egg finds** (secrets, letters with treasure):
  - The popup is too small and disappears too fast.
  - It is not clear what the player got.
  - Fix: a bigger reward card that stays until it is closed (`E` or a click). It should name the reward clearly (coins with the amount, a cosmetic with a picture, a new letter) and say where to find it (shelf, wardrobe, Letters tab).
- [ ] **Dialogs keep one fixed size** (user request): tabbed dialogs jump in size when switching tabs (Village orders: Orders ↔ Rumours; the collection board; the shop tabs). Give each dialog a fixed width and height (per dialog type, sized for its largest tab) and let the body scroll when the content is longer (e.g. the fish collection).
- [ ] **UI size slider in Settings** (for example 80–140%), via a CSS variable or root font-size, saved with the settings. Check it at 1280×720, 1440×900 and 844×390.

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
