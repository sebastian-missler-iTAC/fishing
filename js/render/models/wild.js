// Wild animals that live in the hunt (small game and wildlife): the soft models of the former ambient life, with the
// state names the hunt view maps onto. models/game.js has the classic game animals; render/hunt.js and the board
// portraits take both lists. Hit ellipses live in the species (GAME_SPECIES in content.js), fitted to these models.
import { makeBadger, makeBeaver, makeBlackBear, makeBrownBear, makeEagle, makeHedgehog, makeHeron, makeMarmot, makeOtter, makeOwl, makePuffin, makeSeal, makeSquirrel, makeWoodpecker } from "./fauna.js";

// scale: the soft models are tiny, so they are enlarged to a size worth aiming at (the species' hit ellipses are fitted to it).
// Hunt state -> model state. `swim` replaces the moving and resting states of an animal on the water.
const MAMMAL_POSE = { graze: "graze", walk: "walk", alert: "alert", flee: "run", wounded: "walk", swim: "swim" };
// Bears: a hurt one limps, a warning is a rear-up, a charge is a run and the maul a swipe from the hind legs.
const BEAR_POSE = { ...MAMMAL_POSE, wounded: "wounded", warn: "rear", charge: "run", maul: "swipe", retreat: "run" };
const BIRD_POSE = { graze: "peck", walk: "walk", alert: "idle", flee: "fly", wounded: "fly", swim: "swim" };

export const WILD = [
  { id: "squirrel", scale: 1.3, make: makeSquirrel, pose: MAMMAL_POSE },
  { id: "hedgehog", scale: 1.3, make: makeHedgehog, pose: MAMMAL_POSE },
  { id: "badger", scale: 1.2, make: makeBadger, pose: MAMMAL_POSE },
  { id: "black-bear", scale: 1.5, make: makeBlackBear, pose: BEAR_POSE },
  { id: "brown-bear", scale: 1.8, make: makeBrownBear, pose: BEAR_POSE },
  { id: "marmot", scale: 1.3, make: makeMarmot, pose: { ...MAMMAL_POSE, alert: "sit" } },
  { id: "otter", scale: 1.3, make: makeOtter, pose: MAMMAL_POSE },
  { id: "beaver", scale: 1.2, make: makeBeaver, pose: MAMMAL_POSE },
  { id: "seal", scale: 1.5, make: makeSeal, pose: { ...MAMMAL_POSE, walk: "flop", flee: "flop", wounded: "flop" } },
  { id: "woodpecker", scale: 1.35, make: makeWoodpecker, pose: { ...BIRD_POSE, graze: "idle" } }, // it clings to trunks when it pecks
  { id: "owl", scale: 1.15, make: makeOwl, pose: { ...BIRD_POSE, graze: "idle" } },
  { id: "heron", scale: 1.4, make: makeHeron, pose: BIRD_POSE },
  { id: "puffin", scale: 1.35, make: makePuffin, pose: BIRD_POSE },
  { id: "eagle", scale: 1.6, make: makeEagle, pose: BIRD_POSE },
];
export const WILD_BY_ID = Object.fromEntries(WILD.map(w => [w.id, w]));

/** A fresh model for a wild species, sized for the hunt. */
export function makeWild(id) {
  const w = WILD_BY_ID[id], model = w.make();
  model.scale.multiplyScalar(w.scale);
  return model;
}
