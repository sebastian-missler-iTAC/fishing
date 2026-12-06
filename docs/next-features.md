# Next features: restoration projects, the Old Mine, derbies, friendship

Plan written 2026-12-06. Nothing here is built yet. Numbers are first guesses: check them with `balance-sim`,
`progression-sim` and `hunt-sim` before shipping.

Today's progression for reference (`progression-sim`):

| Unlock | Time |
|---|---|
| Sea Shore permit | 57 min |
| Truck | 1 h 42 |
| Trawler | 2 h 21 |
| Tier 4 gear | 3 h 33 |

After that, coins have little left to buy, and the village never changes.

## Recommended order

1. **Restoration projects**, with **"Reopen the Old Mine"** as one of the projects. This builds the framework and the
   new hunting area in one go.
2. **Fishing derbies.** The smallest of the four, and it reuses the core loop.
3. **Friendship and villager stories.** The largest, mostly content and writing, so a good fit for Codex.

---

## 1. Village restoration projects

**Idea:** the village has a few broken things. You fund their repair with coins plus specific catches, in several
stages. Each finished project visibly changes the map and unlocks something to play.

**Projects (first set):**

| Project | Needs (guess) | Unlocks | Available after |
|---|---|---|---|
| Forest Lake Pier | 1,500 coins, 5 Forest Lake fish | a long pier into the Forest Lake with a new casting spot in deeper water; casting from the finished pier adds 3 fish that bite nowhere else (`pier` field on the species) | Forest Lake permit |
| **Reopen the Old Mine** | 6,000 coins, 2 highland animals, 1 hide or trophy item | the **Old Mine** hunting area (section 2) | Mountain Lake permit, level 10 |
| Relight the Lighthouse | 12,000 coins, 3 sea fish, 1 offshore fish | night fishing at sea: lit water near the lighthouse with its own night species weights, a safe boat route at night | boat |
| The Island Bridge | 25,000 coins, 1 legendary catch of any kind | a small island off the beach with new fish and a rare game bird | trawler |

**How it plays:**
- **Where:** a "Village projects" tab on Nell's board, also reachable with `O`.
- **Paying in parts:** you pay any amount, any time. Catches are handed in from the bag; they're used up, unlike
  orders.
- **Stages:** each project has 2–3 visible stages: scaffolding, half built, done. Villagers stand around it and comment.
- **Finishing:** a small celebration (toast, sound, Wren or Nell reacts), and the project becomes a keepsake in the
  house.

**Code:**
- **Rules and data:** `PROJECTS` in `content.js`; rules in a new `js/game/projects.js` (pay, hand in, stage, done).
- **Save:** `state.projects = { [id]: { paid, handed: [...], stage } }`, with a safe default and added to
  `save-check`'s rich save.
- **Drawing:** the stages in `js/render/projects.js`, swapping batched meshes per stage.
- **Map:** the pier, lighthouse beam and bridge as data in `map.js`, only walkable or castable once finished.
- **Tests:** `economy-check` covers prices and requirements, and `progression-sim` gains the projects as purchases.

**Open decisions:**
- Should projects use catches at all, or only coins? Catches give fishing a goal beyond selling, but players may hate
  giving up a big fish. My suggestion: ask for any fish of a water, never a specific one, and never trophies.
- Should finished projects also earn a small daily income (the pier sells tickets)? I'd say no: keep them about play,
  not money.

---

## 2. The Old Mine: a new hunting area

**Entrance:** the boarded-up **Old Mine** door in the western mountains (`secret_old_mine` at (-55, -222)). Today it's
a secret with the Fossil Fish keepsake. The secret stays as it is. Once the restoration project is finished, the boards
come off and `E` at the door takes you inside.

**How the area works:**
- **A separate area,** like the house and the trench: `area: "mine"`, its own small world (a rect in `WORLD`, a
  hand-made cave layout in a new `js/game/mine.js`). You go in and out through the door.
- **Layout:** three chambers joined by tunnels:
  - **Bat Gallery:** a high chamber with a roost;
  - **Lion's Den:** narrow ledges and dead ends;
  - **Underground Lake:** still black water with a small shore.
- **Always dark:** the flashlight (`F`) works in the mine at any time of day. It is the main light and the main risk:
  its beam warns animals sooner, as it does outside.

**What makes hunting here different:** the cave is **bow country**, the opposite of the highlands, where the rifle
wins.
- **Noise:** sound carries in the tunnels. A rifle shot scares every animal in the mine and wakes the bat roost. The bow
  and longbow are quiet enough.
- **Scent:** there's no wind, so scent spreads in all directions but only a short way.
- **Light:** sneaking with the light off is safest, but you can barely see.

**Species (first set):**

| Species | Size | Behaviour | Value (guess) |
|---|---|---|---|
| Cave bat | small | flies in loose swarms through the Bat Gallery; a roost bursts when disturbed | 120 |
| Cave salamander | small | slow, on wet rocks at the lake shore | 300 |
| Mountain lion | big, **danger** | stalks you (below) | 6,000 |
| Cave bear | big, **danger** | sleeps in the Den; surprise it and it charges like the outside bears | 7,500 |
| Legend: "The Pale Queen" (a white mountain lion) | big, danger | only at new moon, only after a clue; a game legend with a rumour and sighting notes | 20,000 |

**New danger rule: the stalker.** Bears today only charge when wounded or surprised. A mountain lion is different:
- It follows you silently at a distance; you only notice it by a soft sound or eyes in the flashlight beam.
- If you face it with the light on, it hesitates and backs off. If you turn away too long, it pounces.
- A pounce uses the bears' knock-down (`knockDown`, `dropBagItem`), then it retreats.
- It is built on the same `danger` system (`startCharge`, `updateMauler`), with a new `stalk` state before `warn`.

**Fishing as a bonus:** the Underground Lake has a few cave fish (a blind cavefish, a pale eel), so the area isn't
hunting-only. They use the normal casting rules with `location: "mine"`.

**Rules that must still hold:**
- **Income:** hunting should still earn about as much as fishing at the same stage. Check with `hunt-sim`, with the
  mine as a new stage after the highlands.
- **Visibility:** an animal should be in sight about 30–40% of the time while walking. The mine is small, so the
  spawner needs its own tuning.
- **Draw calls:** stay under 250. The cave is small and dark, so this should be easy.

**Code:**
- **Area and layout:** `js/game/mine.js` (layout, walkability, spawn points).
- **Species:** in `GAME_SPECIES`, with a new ground `mine` in `HUNT_GROUNDS`.
- **Rules:** stalker behaviour in `hunting.js`; noise multiplier per area in `HUNT_TUNING`.
- **Drawing:** `js/render/mine.js` (rock mesh, roost, lake, drips, the beam glinting off wet walls); models in
  `js/render/models/wild.js` (bat, salamander, mountain lion, cave bear).
- **Save and checks:** the save only needs `state.projects` (the door is open once the project is done). `hunt-check`
  gets the stalker cases and `clues-check` the new legend.

**Open decisions:**
- Should the mine need the rifle at all? My suggestion: no. The rifle should be a bad idea there.
- Is one door enough, or should a second exit lead out behind the waterfall (`secret_falls_cave`)? That would be a nice
  link between two secrets, at the cost of a bigger layout.

---

## 3. Fishing derbies

**Idea:** every few in-game days, a derby is held at one water. It lasts one in-game hour (6 real minutes). You compete
against named rival anglers for the biggest single fish.

**How it plays:**
- **Schedule:** Nell's board and `O` show the next derby: place, day, time and prize. It rotates through the waters
  you have permits for.
- **Entry:** sign up at the board for a small entry fee. When it starts, rival anglers stand at the shore and visibly
  fish. They are the hiker and angler villagers, so this connects to the new day plans.
- **Leaderboard:** a small HUD board shows the top 3 lengths and updates when anyone lands a fish. Rivals' catches are
  seeded per derby, so a reload doesn't change the result.
- **Prizes:**
  - coins;
  - a ribbon on the trophy shelf;
  - first win per water: a cosmetic float colour or rod wrap;
  - win all waters: a golden rod cosmetic.

**Rules:**
- Rivals scale with your gear tier, so derbies stay a challenge.
- Only one derby a day, never during storms.
- No new counters beyond won and entered, which the ribbons show anyway.

**Code:**
- **Rules:** `js/game/derby.js` (schedule from the save seed and day, rival catches, scoring); data in `content.js`.
- **Save:** `state.derby = { signedUp, best, results: {} }`.
- **UI and villagers:** HUD leaderboard in `js/ui/`. Rival placement comes from `lifePlan.js`, which reserves the
  derby's anglers that day.
- **Tests:** a small `derby-check` (determinism; rivals beatable with the expected gear).

---

## 4. Friendship and villager stories

**Idea:** villagers have hearts (0 to 5). You raise them by talking once a day and by giving gifts from the bag. Each
villager has likes and dislikes, mostly fish and game: Fern loves trout, the baker hates eels. Hearts unlock:

- **1 heart:** a personal greeting and a small fact about them.
- **2 hearts:** their clue lines (some clues move here from always-on).
- **3 hearts:** a short story of 2–3 steps. Examples:
  - Fern wants the fish from her late father's recipe.
  - Tess wants to see a legendary fish with her own eyes, so you have to bring one while it's fresh.
- **4 hearts:** a letter in the mailbox, and a small discount if they run a shop.
- **5 hearts:** they join you fishing or hunting for a while and comment, with a tiny bonus such as a faster nibble
  or spotting animals.

**Scope for the first version:** 6 villagers with full stories, and hearts plus likes for everyone else.

**Code:**
- **Rules and data:** `js/game/friends.js` (hearts, gift rules, daily limits); likes and stories as data in
  `js/game/villagers.js`. That file is mostly writing, which suits Codex.
- **Talking:** `talk` in `life.js` already exists. Gifts get a "Give" button in the talk dialog that opens the bag.
- **Save:** `state.friends = { [id]: { hearts, points, talkedDay, giftDay, story } }`.
- **UI:** a "Village" tab on the collection board with portraits and hearts.
- **Tests:** `clues-check` must still find every clue (some now behind hearts), plus a `friends-check` (every story
  completable, no gift needs something unobtainable).

**Open decisions:**
- Should clues move behind hearts? It gives friendship a purpose, but makes legends slower to find. My suggestion: only
  the second clue of a legend, never the first.

---

## Split between Claude and Codex

- **Claude:**
  - the restoration framework and the mine area;
  - the stalker rule (rules-heavy, touches `hunting.js`);
  - the derby rules.
- **Codex** (content and art, in parallel once the framework exists):
  - the mine's cave art and animal models;
  - the projects' stage models;
  - the villager stories and likes.
