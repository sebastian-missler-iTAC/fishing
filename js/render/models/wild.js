// Wild animals that live in the hunt (small game and wildlife): the soft models of the former ambient life, with the
// state names the hunt view maps onto. models/game.js has the classic game animals; render/hunt.js and the board
// portraits take both lists. Hit ellipses live in the species (GAME_SPECIES in content.js), fitted to these models.
import { makeBadger, makeBeaver, makeBlackBear, makeBrownBear, makeCaveBear, makeEagle, makeHedgehog, makeHeron, makeMarmot, makeOtter, makeOwl, makePuffin, makeSeal, makeTern, makeSquirrel, makeWoodpecker, mammal, bird, feature, MAMMAL, BIRD } from "./fauna.js";
import { finish, oval, boot, small, detail, accessory } from "./softKit.js";

// scale: the soft models are tiny, so they are enlarged to a size worth aiming at (the species' hit ellipses are fitted to it).
// Hunt state -> model state. `swim` replaces the moving and resting states of an animal on the water.
const MAMMAL_POSE = { graze: "graze", walk: "walk", alert: "alert", flee: "run", wounded: "walk", swim: "swim" };
// Bears: a hurt one limps, a warning is a rear-up, a charge is a run and the maul a swipe from the hind legs.
const BEAR_POSE = { ...MAMMAL_POSE, wounded: "wounded", warn: "rear", charge: "run", maul: "swipe", retreat: "run" };
const BIRD_POSE = { graze: "peck", walk: "walk", alert: "idle", flee: "fly", wounded: "fly", swim: "swim" };

// --- The Old Mine (js/game/mine.js) -------------------------------------------------------------------------------
// A lion stalks (walks low and slow), crouches before the pounce (`warn`) and runs on a charge or a maul.
const LION_POSE = { ...MAMMAL_POSE, stalk: "walk", warn: "sit", charge: "run", maul: "run", retreat: "run", wounded: "walk" };
const BAT_POSE = { graze: "fly", walk: "fly", alert: "fly", flee: "fly", wounded: "fly", stalk: "fly" }; // bats are never still: they hover in the dark

function lionModel(paints, pale = false) {
  return mammal({
    paints, hull: oval, skull: oval,
    barrel: [0.34, 0.16, 0.17, 0.34], headAt: [0.42, 0.29], face: [0.15, 0.135, 0.15],
    ear: { x: 0.09, y: 0.1, z: -0.03, rise: 0.02, tilt: -0.15, size: [0.052, 0.058, 0.045], geometry: boot },
    eyes: [0.07, 0.022, 0.138, 0.026], muzzle: [-0.045, 0.14, 0.095, 0.065, 0.07], muzzleGeometry: small,
    nose: [-0.018, 0.2, 0.034, 0.022, 0.02], socks: true, pawTipsOnly: true,
    hip: 0.24, stance: 0.1, wheelbase: 0.22, paw: [0.052, 0.06, 0.07], pace: 1.9, states: [...MAMMAL, "sit", "stretch"],
  }, ({ head, tail, torso, paint: [coat, light, dark] }) => {
    // A long tail with a dark tip, and a pale belly and chin.
    feature(tail, coat, small, [0, -0.02, -0.2], [0.04, 0.04, 0.26]).rotation.x = 0.18;
    feature(tail, dark, detail, [0, -0.07, -0.44], [0.044, 0.044, 0.07]);
    feature(torso, light, oval, [0, -0.07, 0.02], [0.115, 0.085, 0.27]);
    feature(head, light, detail, [0, -0.07, 0.09], [0.08, 0.05, 0.07]);
    if (pale) feature(torso, finish("fog"), small, [0, 0.13, 0], [0.12, 0.05, 0.3]); // a frosting along the back
  });
}

function batModel() {
  return bird({
    paints: ["soot", "charcoal", "rose"], hull: accessory, skull: boot, wingDark: true, tailDark: true,
    breast: [0.1, 0.05, 0.06, 0.075], headAt: [0.17, 0.055], face: [0.048, 0.042, 0.05],
    eyes: [0.022, 0.01, 0.042, 0.012], bill: [-0.012, 0.05, 0.014, 0.012, 0.016],
    tail: [0.03, 0.012, 0.045], wing: [0.3, 0.013, 0.14], shin: 0.03, stance: 0.02, foot: 0.01,
    pace: 3.4, flap: 1, air: 0.02, states: [...BIRD],
  }, ({ head, coat }) => {
    for (const side of [-1, 1]) feature(head, coat, detail, [side * 0.03, 0.045, -0.005], [0.016, 0.05, 0.012], -side * 0.25); // pointed ears
  });
}

function salamanderModel() {
  return mammal({
    paints: ["peach", "rose", "charcoal"], hull: oval, skull: oval,
    barrel: [0.05, 0.05, 0.042, 0.17], headAt: [0.06, 0.15], face: [0.052, 0.038, 0.065],
    ear: { x: 0.045, y: 0.012, z: -0.03, tilt: 0.5, size: [0.012, 0.034, 0.012], marked: true }, // feathery gills
    eyes: [0.03, 0.02, 0.05, 0.007], hip: 0.032, stance: 0.062, wheelbase: 0.1, paw: [0.022, 0.012, 0.034], pace: 1.2,
  }, ({ tail, paint: [coat] }) => {
    feature(tail, coat, oval, [0, 0, -0.17], [0.026, 0.03, 0.2]);
    feature(tail, coat, small, [0, 0, -0.34], [0.014, 0.018, 0.12]);
  });
}

export const WILD = [
  { id: "cave-bat", scale: 2.2, make: batModel, pose: BAT_POSE },
  { id: "cave-salamander", scale: 3.2, make: salamanderModel, pose: MAMMAL_POSE },
  { id: "mountain-lion", scale: 2.5, make: () => lionModel(["wheat", "cream", "bark"]), pose: LION_POSE },
  { id: "pale-queen", scale: 2.6, make: () => lionModel(["snow", "cream", "slate"], true), pose: LION_POSE },
  { id: "cave-bear", scale: 1.75, make: makeCaveBear, pose: BEAR_POSE },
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
  { id: "tern", scale: 1.6, make: makeTern, pose: BIRD_POSE },
  { id: "eagle", scale: 1.6, make: makeEagle, pose: BIRD_POSE },
];
export const WILD_BY_ID = Object.fromEntries(WILD.map(w => [w.id, w]));

/** A fresh model for a wild species, sized for the hunt. */
export function makeWild(id) {
  const w = WILD_BY_ID[id], model = w.make();
  model.scale.multiplyScalar(w.scale);
  return model;
}
