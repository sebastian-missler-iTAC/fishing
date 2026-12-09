# Driftwood Cove — cozy fishing MVP

A small single-player 2.5D fishing game for the browser/PWA. Plain JavaScript ES modules, HTML, CSS, standard Web APIs and Three.js (vendored in `vendor/three/`). No build step, no dependencies to install.

## Run

```bash
node tools/serve.mjs 8080
```

Open http://localhost:8080/. Append `?debug` to expose a `window.cozy` test hook (skips the title screen unless `&title`; state, clock, teleport, `setWeather("rain")` / `setWeather(null)`) — used for automated browser verification only.

## Controls

| Action | Desktop | Touch |
|---|---|---|
| Move | WASD / arrow keys. A mouse click never walks anywhere; the body faces the walking direction and turns to the mouse only while you charge a cast or aim a weapon | Virtual joystick (bottom left) or tap the ground (tap-to-walk is touch only) |
| Interact: talk, mount/dismount, Continue, confirm/close dialogs | `E` (or `Enter`), or the action button | Action button |
| Truck cooler (near or aboard the truck) | `C` | Cooler button (top right) |
| Bike bell / truck horn | `H` while riding | — |
| Flashlight (on foot at dusk and night; animals notice it sooner) | `F` | Flashlight button (top right) |
| Bait: cycle / pick | `B`, or the bait button above the cast button | Bait button |
| Quick slots (rod, bait, bag) | Click a hotbar slot or press its number (`1` to `6`) | Tap a slot |
| Cast with the rod: point the mouse where to throw, hold the mouse button (or `Space`) to charge the distance, release to throw | Hold the mouse button or `Space` | Hold the cast button |
| Hook on a bite | `Space` or mouse click | Tap |
| Reel (minigame) | Hold `Space` or hold the mouse button | Press & hold |
| Switch tool (rod, bow or longbow, rifle) | `Q` (or the hotbar slot) | Tool button |
| Aim and shoot (weapon in hand): hold to steady, release to shoot | Hold the mouse button or `Space`, point with the mouse | Hold the shoot button |
| Sneak (weapon in hand) | Hold `Shift` | Move slowly |
| Bag / Skills / Village orders / Map / close | `I` or `Tab` / `K` / `O` / `M` / `Esc` | Buttons (top right and hotbar), each shows its key. The key that opens a panel also closes it (`C` cooler, `B` bait picker too); pressing another panel's key swaps to it. The map cannot be dragged: scroll or pinch to zoom, tap to pin a waypoint |
| Game menu (pause) | `Esc` | Menu button (top right) |
| UI size | Settings slider (main menu or game menu), 80 to 140% | Same |
| Cheat: +10000 coins | `X` `X` `X` (three quick presses) | — |

## Progression

**New-game tour:** every New Game starts with **Wren**, the village guide in the yellow raincoat. She greets you next to the spawn and explains the journey, which follows the permit chain (Village Pond, Forest Lake, Mountain River, Forest River, Mountain Lake, Sea Shore, boat, Deep Trench; coins for gear, XP for skills). The tour has 10 event-based steps: say hello, try the hotbar quick slots, open Nell's notice board (`O` counts too), a first catch at the Village Pond, selling at Mira's shop, a peek into Rosa's garage, a visit to the Permit Office, opening the map, the Beach Kiosk, and a goodbye with Wren. A card under the HUD shows the current objective (with keyboard or touch wording), a green beacon marks the spot and an arrow at your feet points the way. Steps count when you really do them, in any order; the tour can be skipped from the card or Wren's dialog and its progress is saved. Loaded older games never get the tour. Outside the tour Wren waits on the lake path west of the house, in every game: talk to her for tips that fit your progress or to replay the tour.

Start with no coins. Catch three lake fish for **Nell** to earn 80 coins and 20 XP, then sell fish to **Mira** and buy the first fishing permit (**Forest Lake, 300 coins**). The lake opener targets about five minutes. Permits then open the waters in order: **Mountain River 500, Forest River 1,150, Mountain Lake 2,000, Sea Shore 4,800**. Kiosks at the Forest Lodge, River Camp, Mountain Hut and the beach buy fish at 90% of the price (and sell local bait); Mira pays in full. **Rosa's garage** sells a bike (700 coins) and later a truck (12,000 coins, with a bigger cooler). **Captain Olsen** sells the **small boat (14,000 coins)** at the sea dock. Mira sells bag upgrades and can refund your skill points for 150 coins per level; **Finn at Hook & Reel** sells rods, reels, lines and bait. **Bait** is optional: worms are free and unlimited, special bait comes in packs and is spent when a fish bites (it boosts certain fish and unlocks a few bait-only species). Press `B` to switch bait, or use the bait button above the cast button.

Once you own the small boat, visit the wrecked **Ironhull Trawler** at the west pier. Survey the wreck to unlock free harpoon practice. For the sea trial, land the Abyssal King or record six different regular offshore species. Fund the remaining repairs for **45,000 coins** to sail to the Deep Trench. Trawler owners can buy the **Whaler's Harpoon (75,000 coins)** at the old pier.

**Difficulty and pay grow with every place** (see `docs/balance.md`). Later waters have faster fish, shorter hook windows, and more fake nibbles. Out at sea, swells can shove the catch zone. New tackle and Angler skills help keep fights short. Each new area pays enough to make its gear and the next unlock attainable there.

Fishing permits (bought from Agnes at the Permit Office) open the waters in order: Forest Lake, Mountain River, Forest River, Mountain Lake and the sea shore; the Village Pond is free. Cast anywhere along a bank or pier. On the river, cast into the calm pools (**Calm Eddy**) for easier fights or the rapids (**Fast Bend**) for more odd catches and a current that pushes your catch zone. Casts that land far from the shore slightly improve your chance of rare fish.

**Garage.** Rosa sells the **bike for 700 coins** after the Forest Lake permit and the **truck for 12,000 coins** after the Sea Shore permit. Pick up either vehicle in the garage yard. The bike travels at 1.6× walking speed and the truck at 2.25×, on and off the road. Park and dismount to fish or go inside. The truck cooler holds 20 fish. Transfer catches from your bag with `C`, then park within 15 units of Mira to sell the cooler at full price. Both vehicles show on the map and minimap.

**Day and night:** a day lasts 24 real minutes (6 per time of day). The **bed** at home lets you sleep until the start of any time of day: later today, or tomorrow.

At dusk and night, press `F` to toggle your warm flashlight (a lamp chip with the key sits in the HUD). It points where you face and lights the ground ahead, but animals in or near its beam notice you sooner ("Your light scared it"); turn it off when hunting. It is off while riding and indoors, and is not saved. The bike has its own small headlight and ground light at dusk and night, the truck a stronger one.

**Coins buy equipment, XP buys technique.** Every landed fish earns XP (more at later places, for rare, legendary and big fish, and a lot for odd catches, giants, legends and myths; +40 for a species' first catch, +3 for a perfect hook); lost fish earn nothing. Levels go up to 25 (about level 10 after 1–2 hours, level ~20 when everything is bought) and each level gained gives one skill point. Press `K` for the skill tree: three branches with five skills each — **Angler** (Steady Hands, Iron Grip, Quick Reflexes, Strong Arm, Second Wind), **Naturalist** (Fish Finder, Patience, Keen Eye, Twilight Angler, Legend Seeker) and **Merchant** (Haggler, Extra Pockets, Fish Courier, Good Neighbour, Trophy Hunter); tier II opens after 3 points in that branch, the capstone after 6.

**Village orders.** Find Nell at the notice board in the village square. The welcome order counts lake catches as soon as you land them and stays available across days. Every dawn she also pins up three optional requests for your **two best places**. Every matching fish you land counts toward each order it fits; nothing is handed over, so you can sell the catch as well and the reward is a bonus. Opening a new area replaces requests you have yet to start.

**Legendary hunts:** four named giants — Old Whiskers (lake), Silver Ghost (river), Coral Queen (sea shore) and the Abyssal King (offshore) — only bite in a precise time window at their spot, and only if your rod, reel and line are good enough. Nell's notice board lists the rumours with a clue and a ✓/✗ for each piece of gear; with Fish Finder, a golden silhouette shows when one is about. Their fights are about twice as long, with an enraged burst at each third, a golden lane and a slow camera push-in.

Nell's **Rumours** tab lists creatures from waters you can already fish. Pin one to see its next eligible window and requirements. The bed can skip ahead to that window, including the right weather or moon. After 10 eligible bites without sighting a pinned legend or myth, or 15 for another tracked creature, the next eligible cast guarantees an encounter. You still need to hook and land it.

**Weather:** each time of day rolls its own weather — clear, rain, fog or storm (never a storm at dawn; fronts often linger into the next time of day). The HUD chip shows it (hover for the effect and the forecast). Rain makes fish bite faster, fog and storms bring more rare fish, and storms make fights wilder. Five species only bite in their weather: **Tench** (lake, rain), **Grayling** (river, fog), **Garfish** (sea shore, storm), **Moonfish** (offshore, fog) and the **Great White** (offshore, storm). The weather is derived from a per-save seed, so it's deterministic and needs no extra saving.

**137 fish species to collect** (9 at the Village Pond up to 23 in the Deep Trench; 9 of them bite only at a finished restoration project: 3 from the Forest Lake Pier, 3 on Tern Isle and the Island Bridge, 3 in the lit water of the lighthouse; plus 1 secret legend in the Old Mine; hunting adds 42 animals) (see `docs/fish-expansion.md`). The storm-swept **Deep Trench** needs a Master Rod, Pro Reel and Heavy Line or better. At the trawler's bow, aim and throw when the harpoon cue lights up, then reel the giant in. You have five spare throws and earn one more for a perfect sighting. The Kraken needs the harpoon too. **Moby Dick** rises on a stormy night for a level-15 harpooneer with the finest gear and every other giant in the collection. Special creatures use ink, stings, grabs, and jolts in their fights. Mythic sightings can depend on the weather, moon, gear, skills, or collection. Claim cosmetic milestones in the showroom at home.

**Catch streaks:** every fish landed in a row adds +2% sell value to the fish caught during the streak (up to +10% from the 5th fish on). A snapped line, an escape, a missed hook or a spooked fish resets it; reeling in an empty line doesn't.

Every landed species is added to the **Collection Showroom** automatically, including fish released when your bag is full. First catches still get a golden card. Visit the showroom inside your house to see portraits and your longest catch of each species, even after selling it. The bag holds 8 sellable fish, with upgrades to 14 slots for 900 coins or 20 for 5,000. You can still take a fish out of your bag to display on the separate three-slot trophy shelf.

## World and map

The world is one open 320 x 440 map: the Driftwood Village in the middle (plaza, shops, inn, bakery, garage, permit office), the beach and the sea to the south, the Forest Lake and Whispering Woods to the west and north, the river and Far Bank Heath to the east, Westmoor Marsh in the west, and the Highland Slopes and Mountain Lake up in the mountains. Fishing permits (not barriers) decide where you may cast. Villagers walk daily rounds between home and work and go home at night, and cyclists ride the roads. The scenery has several tree kinds (pine, oak, birch, spruce, poplar, blossom, windswept pine), forests with their own character (a dark spruce wood, a blossoming orchard, shore pines), and roadside props: fenced lanes, haystacks, wells, farm yards, picnic spots, carts, old walls, milestones and lookouts.

`M` opens the map (scroll or pinch to zoom, tap to pin a waypoint; it cannot be dragged) and a minimap sits in the HUD; both show vehicles, found secret spots and your waypoint. The house has a **collection board** (Fishing, Hunting and Letters tabs), a **trophy shelf**, and an **achievement gallery** that shows milestone keepsakes, species portraits (wildlife with its rarity) and secret finds; a bed lets you sleep until any time of day.

## Hunting

Hunting is a second career next to fishing: slower per animal, but each animal is worth more, so an hour of hunting at a ground earns about what an hour of fishing earns at the same stage (`node tools/hunt-sim.mjs` checks this).

- **Hunting access** uses the same permits you buy from Agnes. Forest Lake covers the Whispering Woods and Cove Meadows, Mountain River covers Far Bank Heath, Forest River covers Westmoor Marsh, Mountain Lake covers the Highland Slopes and Northern Peaks, and Sea Shore covers Driftwood Beach. You need access to both where you stand and where you aim. The village is closed to hunting.

- **Hugo's Hunter's Lodge** stands at the south edge of the Whispering Woods and opens with the Forest Lake permit. He sells the **Hunting Bow (200)**, the **Longbow (1,800**: farther and steadier, it replaces the bow in hand) and the **Hunting Rifle (6,000, level 12**: twice the reach, but loud, so the area stays empty for a minute after each shot). Arrows and bullets never run out. Hugo pays full price for animals, Mira and the kiosks pay 90%, and the truck cooler holds animals too. Buying the bow or the rifle starts Hugo's short hunting tour.
- **Hunting grounds:** the big game lives on four grounds. The **Whispering Woods** (roe deer, wild boar, hare, pheasant, plus squirrel, hedgehog, badger, woodpecker and owl at the forest edges) pay the least and suit the bow. **Far Bank Heath** (red stag, wild turkey, fox, boar, pheasant) and **Westmoor Marsh** (mallard, greylag goose, grouse, woodcock, hare) pay more. The **Highland Slopes** (chamois, mountain goat, ptarmigan, mountain hare, hoary marmot, crag eagle) pay the most, but their animals are skittish: they bolt the moment they notice you, from farther than any bow reaches. That is rifle country, and the slopes stay sparse on purpose.
- **Bears:** a rare **black bear** (Whispering Woods and forest edges, dusk to dawn) and an even rarer **brown bear** (Highland Slopes and the Mountain River banks, dawn and dusk) are the biggest game of their ground and pay accordingly. A body hit rarely drops a bear (4 or 5 hits, a bow alone is risky); a vital hit always does. **A hurt bear does not run, it charges**: it rears up with a growl and a red flash, then runs at you. So does a bear you stumble upon within a few steps (less when sneaking). You can still shoot it while it charges. If it reaches you, you are knocked down for a moment (nothing worse): one random item from your bag falls to the ground, to pick up again (it stays there, also after saving), and the bear runs off and leaves. It will not charge again for a few minutes. Never on a bike or truck, indoors or in the village. The brown bear notices you from farther than a longbow reaches, so it is rifle game.
- **Wildlife is huntable too:** the ambient animals of the world are game as well (42 species in all). Squirrel, hedgehog, badger, woodpecker and owl live at forest edges, marmot and eagle on the mountain rocks, otter on lakes and rivers, beaver on lakes, heron on the banks, puffin and seal on the sea shore, mallards on lakes and geese on the Mountain Lake. Pets and farm animals are never targets, and the Driftwood Village is animal-free. Prey that dies on water drifts to the shore. Small animals (all birds, hare, squirrel, hedgehog, marmot) always drop from a hit; big ones (fox-sized and up) drop from a body hit with an 80% kill chance, otherwise they are wounded (a vital hit always drops them cleanly).
- **The hunt:** animals notice you by distance, noise and wind scent. Sneaking with `Shift` shrinks the noticing distance, walking grows it, and the flashlight makes it bigger still. Stand upwind of an animal within about 1.5 times its alert radius and it catches your scent (not the skittish highland animals, who run on sight). A rate-limited tip tells you what scared it: "Heard you" for noise, "Caught your scent" for wind, "Your light scared it" for the flashlight. An alert animal stares for a moment; back off or freeze and it may calm down. Stand still to tighten the aim circle, aim at the chest for a clean kill, and mind buildings, trees and rocks (they stop shots) and the wind (it pushes arrows; an arrow shows in the HUD with a bow in hand). Pick up the fur or feather bundle with `E`; it goes into the bag like a fish.
- **Legends:** five legendary animals (Old One-Ear, White Stag, Ghost Goose, Golden Pheasant, Silverhorn Ram) only show up when their ground, time of day and weather are right, at most once a game day. Rowan, Hazel and Hugo know clues, villagers leave sighting notes near hunted animals, and Nell's board can pin a legend: it is then guaranteed after four animal groups that met its conditions. The first one of each gets a gold card.
- **Skills and collection:** the **Hunter** skill branch (Steady Aim, Light Step, Clean Shot, Animal Trader) opens with the first weapon. The collection board's **Hunting** tab (next to **Fishing**) shows every species per ground plus the legends, with ground pennants and a set of antlers at home as milestones.

## Easter eggs and clues

- **Bottle letters:** each landed catch has a small chance (per water) to also bring up a message in a bottle, or an ancient tube in the Mountain Lake and the Deep Trench. A short reveal on the line, then the letter. Letters never repeat. Some name a hidden spot and draw a map. Read them again in the **Letters** tab of the collection board at home.
- **Secret spots (11):** a faint glint shows within a few steps of a hiding place (stump, bridge, wreck, standing stones, mine, tide pools, mushroom ring, hollow oak, behind the falls, the dunes). E searches it for coins, a letter or a keepsake that appears on the shelf at home. The dune dig needs its treasure letter first. Found spots show on the map.
- **Clues:** legends, myths, weather-only, bait-only, moon-dependent, gear-gated and giant creatures have conditions (water, time, weather, moon, bait, tackle, extra requirements). On the collection board, hover (or tap) a tile to see them with icons: known facts show their value, unknown ones a "?" and where to learn them. Catching a creature reveals everything; reading or pinning Nell's rumours, reading letters, villager talk and kiosk keepers each teach some facts ("Clue learned" toast with the silhouette).

## Audio

The game opens on the **main menu** (the world waits behind it, time frozen): **New Game**, **Load Game** and **Settings**; the menu music (`cozy-farming-village`) starts with the first click or key press, because browsers only allow sound after a user gesture. In game, `Esc` or the menu button (top right) pauses and offers **Resume**, **Save Game**, **Settings** and **Main Menu** (it warns if progress would be lost).

**Saves:** every **New Game** is its own saved game (Game 1, Game 2, ...) with exactly one save; starting one never touches the others. **Save Game** writes it, and so does the **autosave** every 10 minutes of active play and when the tab or app is hidden or closed (after at least 30 seconds of play or any progress). Load Game lists all games, most recently saved first; each can be renamed (up to 24 characters, an empty name restores the default) or deleted after a confirmation. **Backup and moving devices:** the download button on a game in Load Game exports its last saved state as a `.json` file, and **Import** (also available with no saves yet) adds such a file as a new game, never overwriting one. Files from a newer version of the game, old pre-open-world saves and anything that is not a save are refused with a message. Same on the web, Android and desktop (`js/persistence/saveFile.js`).

Music is recorded AAC (`.m4a`, 96 kbps) in `assets/music/` (playlists in `js/audio/audio.js`): each time of day has its own playlist (Dawn, Day, Dusk, Night) played in shuffled order, every track once before a new shuffle and never the same track twice in a row; tracks crossfade into the next one and when the time of day changes, and pause while the tab is hidden. Everything else is generated with the Web Audio API: nature ambience (birds, crickets, owls, gulls, river, wind, surf) follows where the player is; footsteps change with the ground surface. Audio starts on the first tap/key press (browser autoplay rules). Volumes for music, sounds and nature, plus mute, are in the settings (main menu or game menu) and stored in `localStorage`.

## Layout

```text
js/game/        content data, state + save validation, time, world map/terrain/collision, fishing sim, hunting, economy, tour
js/render/      Three.js scene built from world data (models in js/render/models/); reads state each frame
js/input/       keyboard, pointer and joystick -> game actions
js/ui/          HUD, fishing panel, shop/bag/wallboard dialogs, procedural fish SVGs
js/app/         glue wired up by js/main.js: saves and menus, discoveries, tours, hunt session, interactions, debug hook
js/persistence/ IndexedDB saves (one per game) and save export/import files
js/audio/       music player (assets/music/*.mp3 playlists), procedural ambience and sound effects
sw.js           hand-written service worker (versioned precache, cache-first)
tools/serve.mjs zero-dependency static dev server
```

## Offline / install

`sw.js` precaches the full app shell on first load; afterwards the game reloads and plays offline. The precache list is hand-maintained — add any new file to `PRECACHE` and bump `CACHE` when a precached file changes. During development, unregister the worker in DevTools → Application if cached files get in the way.

The web app manifest (`manifest.webmanifest`) is Baseline **limited** and is included as a progressive enhancement: browsers that ignore it still run the game normally.

Production hosting must use HTTPS (service workers require a secure context; `localhost` is exempt).

## Deploy (GitHub Pages)

Every push to `main` runs `.github/workflows/deploy.yml`: it checks the JavaScript syntax and the offline file list (`node tools/check-precache.mjs`), copies the game into `_site`, gives `sw.js` a fresh `CACHE` name per commit (so installed copies update), and publishes to GitHub Pages at `https://<user>.github.io/<repo>/`. All URLs in the game are relative, so it runs under that sub-path as well as at a domain root. One-time setup: repo Settings → Pages → Source: **GitHub Actions** (Pages on a private repo needs a paid GitHub plan).

## Android (Google Play)

The Play build is a Trusted Web Activity around the deployed PWA; packaging lives only in `android/` (Bubblewrap config, assetlinks template, step-by-step `android/README.md`). Digital Asset Links must be served from the domain root, which a `/fishing/` project Pages site cannot do. Read the hosting options in `android/README.md` before building.

## Desktop (Steam) build

A thin Electron shell lives in `desktop/` (it assembles the same files the web deploy ships; game code is untouched). `cd desktop && npm install && npm start` to run, `npm run build` to package. See `desktop/README.md` for details and the Steam upload steps.
