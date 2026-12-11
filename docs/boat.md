# The boat (real-sea driving)

The boat bought from Captain Olsen (needs the Sea Shore permit) is a small motorboat you drive in the real sea of the main map. The old
"offshore room" (a 3 x 6.8 deck far outside the map, entered by a teleport) is gone; `WORLD.offshore` and its drawing code stay in the files
only as dead data (area `"offshore"` is never set), and a save from inside it loads on the dock.

## Files

| File | What |
| --- | --- |
| `js/game/boatDrive.js` | Pure physics (`stepBoat`): throttle, rudder, drag, slip. Same input shape as the car (`vehicleDrive.js`). |
| `js/game/boat.js` | Navigation field, hull blocking (`makeBlocked`, `canFloat`), berth, dismount spot, recall pose, sea edge. |
| `js/game/seaLife.js` | NPC boat routes and daily plans, floating finds (`SEA_FINDS`), claiming them. |
| `js/app/boating.js` | Frame-loop glue: board, get off, recall, drive, hold (anchor), pick up finds, view data for the renderer. |
| `js/render/boatWorld.js` | The player's boat (`models.makeBoat`, the same builder as the boat at the dock), NPC variants, finds, pooled wake. |
| `tools/boat-check.mjs` | Pure check of all of the above (run it after touching any of them). |

State: `state.boat = { x, z, heading } | null` (null = at the dock berth), `state.riding = "boat"` while aboard (the player's x/z follow the
boat, `player.facing` is the aim, not the heading), `state.seaFinds = [ids]`. All optional, no save version bump; `restoreBoat` in `state.js`
moves an unfloatable pose to the nearest water and drops the pose when no boat is owned.

## Drive model (`BOAT_DRIVE`)

Heading-based like the truck (arcade-responsive: instant start, quick rudder), with a short glide and a little slide. Velocity is a world vector split each frame into along-the-bow and sideways parts.

| Parameter | Value | Effect |
| --- | --- | --- |
| `top` | 9 u/s | full throttle (bike 10.4, truck 14.6); about 1.6 s to 90% (bike and truck about 0.9 s) |
| `kick` | 0.3 | the boat jumps to 30% of the top the moment W goes down (arcade start; 40% after 0.2 s) |
| `accel` + `taper` | 5.4 u/s^2, 0.6 | after the kick, shrinks to 40% at the top |
| `coast` + `drag` | 2.5 + 1.1 * speed | a short glide of about 1.5 s after the throttle is released |
| `brake` | 14 u/s^2 | S against the motion stops from the top in about 0.65 s, then reverse (capped at 40% of the top) |
| `grip` | 1.8 1/s | sideways velocity bleeds off quickly: a little slide in turns |
| `wheelBase`, `maxAngle` | 2.6, 0.55 rad | rudder: radius 4.2 u at low speed |
| `speedSteer` | 0.3 | the rudder bites a little less with speed: radius about 5.8 u at the top speed (the radius is nearly speed independent) |
| `steerRate` / `centreRate` / `yawLag` | 7 / 10 / 8 | rudder over in ~0.15 s, the bow follows quickly |
| `propWash` | 1.6 | a held throttle lets a boat at rest turn |

Blocking: three hull circles (`BOAT.body`) must stay `radius` clear of the "shallows" (water under 0.8 deep, beach, docks, piers, bridge
decks, the skerry, islets, the moored trawler, the wreck's mast). A blocked move slides along the free axis and scrapes speed off, a blocked
turn is cancelled. NPC boats block the player like people do (a hull may always move away). The edge of the sea (`BOAT.limit`) is an invisible
wall with a "Rough water ahead" toast. Classic controls (Settings) steer toward the wanted direction (`inputForDirection`).

## The sea

`MAP.openSea` (`maxZ` 330) extends the sea south of the atlas (z > 140): `waterAt` and `regionAt` answer "sea" there, the seabed is the
clamped last row, `environment.js` draws one big plane of the same swell (`offshoreSea`). The map art does not cover it, so the boat marker
sits on the atlas edge out there. The navigation field is rebuilt when a project changes a deck (`decksVersion`); a finished Island Bridge
or causeway blocks hulls.

## Fishing from the boat

Every cast made from the boat (aboard, any sea water) is an offshore cast (`casting.aimAt`: `riding === "boat"` turns `sea` into `offshore`);
casts from land and docks stay the shore sea. The Sea Shore permit and the boat are still the gate (`waterOpen`). A charging cast or a line out
holds the boat (`boating.hold`: anchored, it cannot be driven until the line is in). First offshore cast shows a toast.

## Getting on and off, recall

- E at the end of the sea dock boards the boat when it lies within 6.2 of you, else calls it to the berth. E near a parked boat boards it too.
- E aboard gets off onto the nearest walkable spot (dock, pier, beach, wading depth) within 6.2 of the hull and below 2.2 u/s; in open water it says so.
- R twice (or the anchor button) sends the boat to the berth (`berth()`, beside the dock end) and puts you on the dock, with a fade.

## NPC boats (`NPC_BOATS` in `seaLife.js`)

Three boats, each a closed loop of waypoints that starts at its berth. A plan is a pure function of (weather seed, day, boat): direction, start and end
jitter, an occasional day in port, and a storm keeps them in. Between `start` and `end` (fractions of the 24-minute day) a boat sails
`laps` laps at about `speed` u/s and is back at its berth at `end`; at night it lies at the berth. Points snap onto floating water (`berthNear`);
`boat-check` proves the whole route clears the shallows by 2.5 u and stays floating for 20 days. They are pushed aside (`steerAround`) when the
player's boat is within 5 u.

## Finds and the wreck

`SEA_FINDS`: 3 bottles (each a letter, `SEA_LETTER_IDS`), 3 crates (60/80/100 coins), 2 driftwood pouches (35/45 coins); hints `at: [x, z]` are
snapped onto floating water; driving within 2.5 u takes them (once each, `state.seaFinds`). The wreck of the Gull is the secret
`secret_captains_wreck` (poi at -128, 128, the western bay, on the atlas, so the map shows a "?" once found): E from the boat (its reach point is
3.2 u in front of the mast), 220 coins, the letter `captains_last_entry` and the wardrobe piece `hat:captainCap` (Captain's cap). Its bottle
`sea_bottle_deep` tells where it lies.

## Numbers to tune by hand

Top speed 9, `kick` 0.3 / `accel` 5.4 (the start), `brake` 14, `coast` + `drag` (the glide), `grip` 1.8, `maxAngle` 0.55 / `speedSteer` 0.3 / `wheelBase` 2.6 (turn radius), `BOAT.scale` 1.1 and the hull circles, `navDepth` 0.8
(how close to the beach), `boardReach` 6.2, NPC `speed` (1.4 to 2.4 u/s). The wake and the engine hum (`worldAudio.js` `boat`) are by ear.
