# Driftwood Cove character workshop

Run `node tools/serve.mjs 8080` and open [Character Workshop](../tools/characters.html). The workshop has the game’s 19-unit orthographic framing, day, dusk and night light, and a 1.7-unit reference post. Select a model for its mesh budget and front, side and back turnaround. The phase slider pauses on a pose.

Triangles include accessories and equipment. Materials are counted by the number of shared material instances each model uses. These are asset and preview rigs. Gameplay integration and terrain contact still need an in-game pass. When the player rig is swapped in, the current hat-band tint setter needs to select a shared material preset. Cast, takeoff and landing use elapsed time in the selected pose.

## People

Game camera in [daylight](screens/characters/people-day.png) and at [dusk](screens/characters/people-dusk.png). Turnarounds for the [player](screens/characters/player-turnaround.png) and [Hugo](screens/characters/hugo-turnaround.png).

| Model | Triangles | Materials | States |
| --- | ---: | ---: | --- |
| Player | 1,492 | 5 | idle, walk, run, talk, sit, wave, carry, cast, reel, aim, aim-rifle, ride |
| Player · biscuit vest | 1,492 | 5 | idle, walk, run, talk, sit, wave, carry, cast, reel, aim, aim-rifle, ride |
| Mira | 1,296 | 5 | idle, walk, run, talk, sit, wave, carry |
| Nell | 1,412 | 5 | idle, walk, run, talk, sit, wave, carry |
| Captain Olsen | 1,468 | 5 | idle, walk, run, talk, sit, wave, carry |
| Wren | 1,296 | 5 | idle, walk, run, talk, sit, wave, carry |
| Agnes | 1,340 | 5 | idle, walk, run, talk, sit, wave, carry |
| Finn | 1,400 | 5 | idle, walk, run, talk, sit, wave, carry |
| Rosa | 1,416 | 5 | idle, walk, run, talk, sit, wave, carry |
| Birch | 1,224 | 5 | idle, walk, run, talk, sit, wave, carry |
| Tomas | 1,440 | 5 | idle, walk, run, talk, sit, wave, carry |
| Ingrid | 1,392 | 5 | idle, walk, run, talk, sit, wave, carry |
| Kai | 1,420 | 5 | idle, walk, run, talk, sit, wave, carry |
| Hugo | 1,432 | 5 | idle, walk, run, talk, sit, wave, carry, aim, aim-rifle |
| Pip | 1,420 | 5 | idle, walk, run, talk, sit, wave, carry |
| Martha | 1,380 | 5 | idle, walk, run, talk, sit, wave, carry |
| Otto | 1,340 | 5 | idle, walk, run, talk, sit, wave, carry |
| Grandpa Abe | 1,392 | 5 | idle, walk, run, talk, sit, wave, carry, cast, reel |
| Juniper | 1,388 | 5 | idle, walk, run, talk, sit, wave, carry |
| Toby | 1,312 | 5 | idle, walk, run, talk, sit, wave, carry |
| Elsie | 1,284 | 5 | idle, walk, run, talk, sit, wave, carry |
| Rowan | 1,348 | 5 | idle, walk, run, talk, sit, wave, carry |
| Gus | 1,436 | 5 | idle, walk, run, talk, sit, wave, carry |
| Hazel | 1,360 | 5 | idle, walk, run, talk, sit, wave, carry |
| Maribel | 1,446 | 5 | idle, walk, run, talk, sit, wave, carry |
| Lark | 1,496 | 5 | idle, walk, run, talk, sit, wave, carry |
| Silas | 1,456 | 5 | idle, walk, run, talk, sit, wave, carry |
| Hiker | 1,492 | 5 | idle, walk, run, talk, sit, wave, carry |
| Hiker · berry | 1,492 | 5 | idle, walk, run, talk, sit, wave, carry |
| Angler | 1,468 | 5 | idle, walk, run, talk, sit, wave, carry, cast, reel |
| Angler · russet | 1,468 | 5 | idle, walk, run, talk, sit, wave, carry, cast, reel |
| Cyclist | 1,260 | 5 | idle, walk, run, talk, sit, wave, carry, ride |
| Cyclist · sage | 1,260 | 5 | idle, walk, run, talk, sit, wave, carry, ride |
| Kid · kite | 1,208 | 5 | idle, walk, run, talk, sit, wave, carry |
| Kid · ball | 1,272 | 5 | idle, walk, run, talk, sit, wave, carry |
| Forester | 1,396 | 5 | idle, walk, run, talk, sit, wave, carry |
| Forester · slate | 1,396 | 5 | idle, walk, run, talk, sit, wave, carry |
| Bow | 64 | 2 | Static |
| Rifle | 56 | 2 | Static |

## Game animals and props

Game camera in [daylight](screens/characters/game-day.png) and at [dusk](screens/characters/game-dusk.png). Turnarounds for the [red stag](screens/characters/red-stag-turnaround.png) and [fox](screens/characters/fox-turnaround.png). Hit ellipses are local to the model. Each tuple gives (rx, rz, cz) in game units. Height bounds the vertical range.

| Model | Triangles | Materials | States | Body ellipse | Vital ellipse | Height |
| --- | ---: | ---: | --- | --- | --- | ---: |
| Hare | 500 | 3 | idle, walk, run, graze, alert, sleep, rest, wounded, down | (0.1, 0.191, 0) | (0.052, 0.072, 0.07) | 0.25 |
| Red fox | 984 | 3 | idle, walk, run, graze, alert, sleep, rest, wounded, down | (0.108, 0.198, 0) | (0.061, 0.072, 0.094) | 0.34 |
| Roe deer | 1,032 | 3 | idle, walk, run, graze, alert, sleep, rest, wounded, down | (0.275, 0.58, 0) | (0.164, 0.21, 0.222) | 1.28 |
| Red stag | 1,388 | 3 | idle, walk, run, graze, alert, sleep, rest, wounded, down | (0.34, 0.672, 0) | (0.209, 0.263, 0.26) | 1.5 |
| Wild boar | 1,184 | 3 | idle, walk, run, graze, alert, sleep, rest, wounded, down | (0.35, 0.61, 0) | (0.219, 0.228, 0.214) | 0.99 |
| Chamois | 1,004 | 3 | idle, walk, run, graze, alert, sleep, rest, wounded, down | (0.218, 0.452, 0) | (0.131, 0.165, 0.175) | 1.03 |
| Mountain goat | 1,012 | 3 | idle, walk, run, graze, alert, sleep, rest, wounded, down | (0.278, 0.491, 0) | (0.175, 0.181, 0.185) | 1.06 |
| Pheasant | 572 | 3 | idle, walk, peck, takeoff, fly, glide, land, down | (0.087, 0.156, 0) | (0.05045999999999999, 0.054599999999999996, 0.045239999999999995) | 0.23685 |
| Wild turkey | 572 | 3 | idle, walk, peck, takeoff, fly, glide, land, down | (0.139, 0.184, 0) | (0.08062, 0.0644, 0.05336) | 0.29373 |
| Mallard | 576 | 3 | idle, walk, peck, takeoff, fly, glide, land, swim, down | (0.102, 0.169, 0) | (0.05915999999999999, 0.05915, 0.04901) | 0.19569999999999999 |
| Greylag goose | 556 | 3 | idle, walk, peck, takeoff, fly, glide, land, swim, down | (0.139, 0.242, 0) | (0.08062, 0.0847, 0.07017999999999999) | 0.27027999999999996 |
| Grouse | 560 | 3 | idle, walk, peck, takeoff, fly, glide, land, down | (0.125, 0.119, 0) | (0.0725, 0.04164999999999999, 0.03451) | 0.21215 |
| Ptarmigan | 480 | 2 | idle, walk, peck, takeoff, fly, glide, land, down | (0.125, 0.119, 0) | (0.0725, 0.04164999999999999, 0.03451) | 0.21215 |
| Woodcock | 532 | 3 | idle, walk, peck, takeoff, fly, glide, land, down | (0.092, 0.124, 0) | (0.05336, 0.043399999999999994, 0.03596) | 0.21903999999999998 |
| White Stag | 1,388 | 3 | idle, walk, run, graze, alert, sleep, rest, wounded, down | (0.34, 0.672, 0) | (0.209, 0.263, 0.26) | 1.5 |
| Old One-Ear | 1,184 | 3 | idle, walk, run, graze, alert, sleep, rest, wounded, down | (0.407, 0.734, 0) | (0.246, 0.257, 0.294) | 1.2 |
| Silverhorn Ram | 1,260 | 3 | idle, walk, run, graze, alert, sleep, rest, wounded, down | (0.312, 0.562, 0) | (0.185, 0.22, 0.212) | 1.12 |
| Golden Pheasant | 512 | 3 | idle, walk, peck, takeoff, fly, glide, land, down | (0.087, 0.156, 0) | (0.05045999999999999, 0.054599999999999996, 0.045239999999999995) | 0.23685 |
| Ghost Goose | 556 | 3 | idle, walk, peck, takeoff, fly, glide, land, swim, down | (0.139, 0.242, 0) | (0.08062, 0.0847, 0.07017999999999999) | 0.27027999999999996 |
| Fur bundle | 248 | 2 | Static | — | — | — |
| Feather bundle | 248 | 2 | Static | — | — | — |
| Arrow | 104 | 3 | Static | — | — | — |

## Protected ambient fauna

Game camera in [daylight](screens/characters/ambient-day.png) and at [dusk](screens/characters/ambient-dusk.png). Turnarounds for the [bear](screens/characters/bear-turnaround.png) and [cat](screens/characters/cat-turnaround.png). The goose pair and songbird flock counts are for the complete groups.

| Model | Triangles | Materials | States |
| --- | ---: | ---: | --- |
| Bear | 1,432 | 3 | idle, walk, run, graze, alert, sleep |
| Squirrel | 536 | 3 | idle, walk, run, graze, alert, sleep, climb |
| Hedgehog | 580 | 3 | idle, walk, run, graze, alert, sleep |
| Badger | 760 | 3 | idle, walk, run, graze, alert, sleep |
| Owl | 516 | 3 | idle, walk, peck, takeoff, fly, glide, land, perch |
| Woodpecker | 408 | 3 | idle, walk, peck, takeoff, fly, glide, land, perch |
| Marmot | 508 | 3 | idle, walk, run, graze, alert, sleep, sit |
| Heron | 436 | 3 | idle, walk, peck, takeoff, fly, glide, land, swim |
| Otter | 736 | 3 | idle, walk, run, graze, alert, sleep, swim, float |
| Beaver | 636 | 3 | idle, walk, run, graze, alert, sleep, swim |
| Frog | 456 | 3 | idle, walk, run, graze, alert, sleep, swim, hop |
| Dragonfly | 88 | 3 | idle, takeoff, fly, glide, land |
| Fish jump splash | 284 | 2 | idle, jump, splash |
| Songbird flock | 500 | 3 | idle, walk, peck, takeoff, fly, glide, land |
| Honey butterfly | 88 | 3 | idle, takeoff, fly, glide, land |
| Blue butterfly | 88 | 3 | idle, takeoff, fly, glide, land |
| Rose butterfly | 88 | 3 | idle, takeoff, fly, glide, land |
| Eagle | 424 | 3 | idle, walk, peck, takeoff, fly, glide, land |
| Gull | 384 | 3 | idle, walk, peck, takeoff, fly, glide, land, swim |
| Cat | 992 | 3 | idle, walk, run, graze, alert, sleep, sit, stretch |
| Dog | 736 | 3 | idle, walk, run, graze, alert, sleep, sit, follow, wag |
| Chicken | 484 | 3 | idle, walk, peck, takeoff, fly, glide, land |
| Sheep | 1,120 | 3 | idle, walk, run, graze, alert, sleep |
| Cow | 1,236 | 3 | idle, walk, run, graze, alert, sleep |
| Pond mallard | 576 | 3 | idle, walk, peck, takeoff, fly, glide, land, swim |
| Goose pair | 1,112 | 3 | idle, walk, peck, takeoff, fly, glide, land, swim |
| Crab | 596 | 3 | idle, walk, run, graze, alert, sleep |
| Seal | 672 | 3 | idle, walk, run, graze, alert, sleep, swim, flop |
| Puffin | 544 | 3 | idle, walk, peck, takeoff, fly, glide, land, swim |
