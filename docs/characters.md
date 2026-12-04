# Driftwood Cove character workshop

Run `node tools/serve.mjs 8080` and open [Character Workshop](../tools/characters.html). The workshop has the game’s 19-unit orthographic framing, day, dusk and night light, and a 1.7-unit reference post. Select a model for its mesh budget and front, side and back turnaround. The phase slider pauses on a pose.

Triangles include accessories and equipment. Materials are counted by the number of shared material instances each model uses. These are asset and preview rigs. Gameplay integration, tuning the interaction sockets and applying LOD policies are a later step. Cast, takeoff and landing use elapsed time in the selected pose.

## People

Game camera in [daylight](screens/characters/people-day.png) and at [dusk](screens/characters/people-dusk.png). Turnarounds for the [player](screens/characters/player-turnaround.png) and [Hugo](screens/characters/hugo-turnaround.png).

| Model | Triangles | Materials | Idle height | States |
| --- | ---: | ---: | ---: | --- |
| Player | 1,492 | 5 | 2.25 | idle, walk, run, talk, sit, wave, carry, cast, reel, aim, aim-rifle, ride |
| Player · biscuit vest | 1,492 | 5 | 2.25 | idle, walk, run, talk, sit, wave, carry, cast, reel, aim, aim-rifle, ride |
| Mira | 1,296 | 5 | 1.552 | idle, walk, run, talk, sit, wave, carry |
| Nell | 1,412 | 5 | 1.633 | idle, walk, run, talk, sit, wave, carry |
| Captain Olsen | 1,468 | 5 | 1.566 | idle, walk, run, talk, sit, wave, carry |
| Wren | 1,296 | 5 | 1.578 | idle, walk, run, talk, sit, wave, carry |
| Agnes | 1,340 | 5 | 1.468 | idle, walk, run, talk, sit, wave, carry |
| Finn | 1,400 | 5 | 1.728 | idle, walk, run, talk, sit, wave, carry |
| Rosa | 1,416 | 5 | 1.57 | idle, walk, run, talk, sit, wave, carry |
| Birch | 1,224 | 5 | 1.585 | idle, walk, run, talk, sit, wave, carry |
| Tomas | 1,440 | 5 | 1.696 | idle, walk, run, talk, sit, wave, carry |
| Ingrid | 1,392 | 5 | 1.716 | idle, walk, run, talk, sit, wave, carry |
| Kai | 1,420 | 5 | 1.643 | idle, walk, run, talk, sit, wave, carry |
| Hugo | 1,432 | 5 | 1.692 | idle, walk, run, talk, sit, wave, carry, aim, aim-rifle |
| Pip | 1,420 | 5 | 1.653 | idle, walk, run, talk, sit, wave, carry |
| Martha | 1,380 | 5 | 1.509 | idle, walk, run, talk, sit, wave, carry |
| Otto | 1,340 | 5 | 1.574 | idle, walk, run, talk, sit, wave, carry |
| Grandpa Abe | 1,392 | 5 | 1.878 | idle, walk, run, talk, sit, wave, carry, cast, reel |
| Juniper | 1,388 | 5 | 1.643 | idle, walk, run, talk, sit, wave, carry |
| Toby | 1,312 | 5 | 1.111 | idle, walk, run, talk, sit, wave, carry |
| Elsie | 1,284 | 5 | 1.631 | idle, walk, run, talk, sit, wave, carry |
| Rowan | 1,348 | 5 | 1.728 | idle, walk, run, talk, sit, wave, carry |
| Gus | 1,436 | 5 | 1.542 | idle, walk, run, talk, sit, wave, carry |
| Hazel | 1,360 | 5 | 1.759 | idle, walk, run, talk, sit, wave, carry |
| Maribel | 1,446 | 5 | 1.621 | idle, walk, run, talk, sit, wave, carry |
| Lark | 1,496 | 5 | 1.703 | idle, walk, run, talk, sit, wave, carry |
| Silas | 1,456 | 5 | 1.509 | idle, walk, run, talk, sit, wave, carry |
| Hiker | 1,492 | 5 | 1.643 | idle, walk, run, talk, sit, wave, carry |
| Hiker · berry | 1,492 | 5 | 1.643 | idle, walk, run, talk, sit, wave, carry |
| Angler | 1,468 | 5 | 1.93 | idle, walk, run, talk, sit, wave, carry, cast, reel |
| Angler · russet | 1,468 | 5 | 1.93 | idle, walk, run, talk, sit, wave, carry, cast, reel |
| Cyclist | 1,260 | 5 | 2.005 | idle, walk, run, talk, sit, wave, carry, ride |
| Cyclist · sage | 1,260 | 5 | 2.005 | idle, walk, run, talk, sit, wave, carry, ride |
| Kid · kite | 1,208 | 5 | 1.111 | idle, walk, run, talk, sit, wave, carry |
| Kid · ball | 1,272 | 5 | 1.114 | idle, walk, run, talk, sit, wave, carry |
| Forester | 1,396 | 5 | 1.614 | idle, walk, run, talk, sit, wave, carry |
| Forester · slate | 1,396 | 5 | 1.614 | idle, walk, run, talk, sit, wave, carry |
| Bow | 64 | 2 | — | Static |
| Rifle | 56 | 2 | — | Static |

## Game animals and props

Game camera in [daylight](screens/characters/game-day.png) and at [dusk](screens/characters/game-dusk.png). Turnarounds for the [red stag](screens/characters/red-stag-turnaround.png) and [fox](screens/characters/fox-turnaround.png). Hit ellipses are local to the model. Each tuple gives (rx, rz, cz) in game units. Hit height bounds the vertical range. Idle height includes visible antlers and ears. The six demo species share exact hit ellipses with the hunting rules. The fox torso follows the 1.10-unit hit-ellipse diameter, with the head and tail extending beyond it.

| Model | Triangles | Materials | Idle height | States | Body ellipse | Vital ellipse | Height |
| --- | ---: | ---: | ---: | --- | --- | --- | ---: |
| Hare | 500 | 3 | 0.971 | idle, walk, run, graze, alert, sleep, rest, wounded, down | (0.25, 0.42, 0) | (0.11, 0.12, 0.2) | 0.59 |
| Red fox | 984 | 3 | 1.222 | idle, walk, run, graze, alert, sleep, rest, wounded, down | (0.27, 0.55, 0) | (0.12, 0.13, 0.28) | 0.883 |
| Roe deer | 1,032 | 3 | 2.737 | idle, walk, run, graze, alert, sleep, rest, wounded, down | (0.38, 0.8, 0) | (0.17, 0.18, 0.42) | 1.742 |
| Red stag | 1,436 | 3 | 2.818 | idle, walk, run, graze, alert, sleep, rest, wounded, down | (0.44, 0.92, 0) | (0.19, 0.2, 0.48) | 1.956 |
| Wild boar | 1,184 | 3 | 1.475 | idle, walk, run, graze, alert, sleep, rest, wounded, down | (0.5, 0.88, 0) | (0.2, 0.22, 0.45) | 1.349 |
| Chamois | 1,004 | 3 | 1.833 | idle, walk, run, graze, alert, sleep, rest, wounded, down | (0.279, 0.579, 0) | (0.168, 0.211, 0.224) | 1.318 |
| Mountain goat | 1,012 | 3 | 1.944 | idle, walk, run, graze, alert, sleep, rest, wounded, down | (0.356, 0.628, 0) | (0.224, 0.232, 0.237) | 1.357 |
| Pheasant | 572 | 3 | 0.973 | idle, walk, peck, takeoff, fly, glide, land, down | (0.24, 0.34, 0) | (0.1, 0.11, 0.15) | 0.581 |
| Wild turkey | 572 | 3 | 0.873 | idle, walk, peck, takeoff, fly, glide, land, down | (0.227, 0.3, 0) | (0.131, 0.105, 0.087) | 0.479 |
| Mallard | 576 | 3 | 0.577 | idle, walk, peck, takeoff, fly, glide, land, swim, down | (0.181, 0.3, 0) | (0.105, 0.105, 0.087) | 0.347 |
| Greylag goose | 556 | 3 | 0.706 | idle, walk, peck, takeoff, fly, glide, land, swim, down | (0.172, 0.3, 0) | (0.1, 0.105, 0.087) | 0.335 |
| Grouse | 560 | 3 | 0.757 | idle, walk, peck, takeoff, fly, glide, land, down | (0.315, 0.3, 0) | (0.183, 0.105, 0.087) | 0.535 |
| Ptarmigan | 480 | 2 | 0.689 | idle, walk, peck, takeoff, fly, glide, land, down | (0.315, 0.3, 0) | (0.183, 0.105, 0.087) | 0.535 |
| Woodcock | 532 | 3 | 0.711 | idle, walk, peck, takeoff, fly, glide, land, down | (0.223, 0.3, 0) | (0.129, 0.105, 0.087) | 0.53 |
| White Stag | 1,436 | 3 | 2.818 | idle, walk, run, graze, alert, sleep, rest, wounded, down | (0.44, 0.92, 0) | (0.19, 0.2, 0.48) | 1.956 |
| Old One-Ear | 1,184 | 3 | 1.867 | idle, walk, run, graze, alert, sleep, rest, wounded, down | (0.578, 1.042, 0) | (0.349, 0.365, 0.417) | 1.704 |
| Silverhorn Ram | 1,260 | 3 | 1.734 | idle, walk, run, graze, alert, sleep, rest, wounded, down | (0.399, 0.719, 0) | (0.237, 0.282, 0.271) | 1.434 |
| Golden Pheasant | 512 | 3 | 1.06 | idle, walk, peck, takeoff, fly, glide, land, down | (0.24, 0.34, 0) | (0.139, 0.119, 0.099) | 0.581 |
| Ghost Goose | 556 | 3 | 0.706 | idle, walk, peck, takeoff, fly, glide, land, swim, down | (0.172, 0.3, 0) | (0.1, 0.105, 0.087) | 0.335 |
| Fur bundle | 248 | 2 | 0.211 | Static | — | — | — |
| Feather bundle | 248 | 2 | 0.211 | Static | — | — | — |
| Arrow | 104 | 3 | 0.085 | Static | — | — | — |

## Protected ambient fauna

Game camera in [daylight](screens/characters/ambient-day.png) and at [dusk](screens/characters/ambient-dusk.png). Turnarounds for the [bear](screens/characters/bear-turnaround.png) and [cat](screens/characters/cat-turnaround.png).

| Model | Triangles | Materials | Idle height | States |
| --- | ---: | ---: | ---: | --- |
| Bear | 1,432 | 3 | 1.332 | idle, walk, run, graze, alert, sleep |
| Squirrel | 536 | 3 | 0.728 | idle, walk, run, graze, alert, sleep, climb |
| Hedgehog | 580 | 3 | 0.425 | idle, walk, run, graze, alert, sleep |
| Badger | 760 | 3 | 0.434 | idle, walk, run, graze, alert, sleep |
| Owl | 516 | 3 | 0.557 | idle, walk, peck, takeoff, fly, glide, land, perch |
| Woodpecker | 408 | 3 | 0.407 | idle, walk, peck, takeoff, fly, glide, land, perch |
| Marmot | 508 | 3 | 0.376 | idle, walk, run, graze, alert, sleep, sit |
| Heron | 436 | 3 | 0.597 | idle, walk, peck, takeoff, fly, glide, land, swim |
| Otter | 736 | 3 | 0.393 | idle, walk, run, graze, alert, sleep, swim, float |
| Beaver | 636 | 3 | 0.46 | idle, walk, run, graze, alert, sleep, swim |
| Frog | 456 | 3 | 0.308 | idle, walk, run, graze, alert, sleep, swim, hop |
| Dragonfly | 88 | 3 | 0.03 | idle, takeoff, fly, glide, land |
| Fish jump splash | 284 | 2 | 0.116 | idle, jump, splash |
| Songbird flock | 500 | 3 | 0.234 | idle, walk, peck, takeoff, fly, glide, land |
| Honey butterfly | 88 | 3 | 0.066 | idle, takeoff, fly, glide, land |
| Blue butterfly | 88 | 3 | 0.066 | idle, takeoff, fly, glide, land |
| Rose butterfly | 88 | 3 | 0.066 | idle, takeoff, fly, glide, land |
| Eagle | 424 | 3 | 0.428 | idle, walk, peck, takeoff, fly, glide, land |
| Gull | 384 | 3 | 0.315 | idle, walk, peck, takeoff, fly, glide, land, swim |
| Cat | 992 | 3 | 0.682 | idle, walk, run, graze, alert, sleep, sit, stretch |
| Dog | 736 | 3 | 0.654 | idle, walk, run, graze, alert, sleep, sit, follow, wag |
| Chicken | 484 | 3 | 0.587 | idle, walk, peck, takeoff, fly, glide, land |
| Sheep | 1,120 | 3 | 0.791 | idle, walk, run, graze, alert, sleep |
| Cow | 1,236 | 3 | 1.016 | idle, walk, run, graze, alert, sleep |
| Pond mallard | 576 | 3 | 0.577 | idle, walk, peck, takeoff, fly, glide, land, swim |
| Goose pair | 1,112 | 3 | 0.707 | idle, walk, peck, takeoff, fly, glide, land, swim |
| Crab | 596 | 3 | 0.277 | idle, walk, run, graze, alert, sleep |
| Seal | 672 | 3 | 0.35 | idle, walk, run, graze, alert, sleep, swim, flop |
| Puffin | 544 | 3 | 0.39 | idle, walk, peck, takeoff, fly, glide, land, swim |
