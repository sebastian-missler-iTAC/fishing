# Driftwood Cove character workshop

Run `node tools/serve.mjs 8080` and open [Character Workshop](../tools/characters.html). The workshop has the game’s 19-unit orthographic framing, day, dusk and night light, and a 1.7-unit reference post. Select a model for its mesh budget and front, side and back turnaround. The phase slider pauses on a pose.

Triangles include accessories and equipment. Materials are counted by the number of shared material instances each model uses. These are asset and preview rigs. Gameplay integration, tuning the interaction sockets and applying LOD policies are a later step.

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
