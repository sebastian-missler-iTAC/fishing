// The hero: one parametric builder for the girl and the guy (look = state.look, see game/look.js). The two bodies have their own
// frame (broad and a little taller for the guy, narrow with hips for the girl, models/people.js `proportions`), their own head
// shape and face, hands and shoes, but the same legs, stride, ride seat and attachment points as the villagers' frame, so every
// pose (walk, cast, bow, rifle, bike, truck, boat, carry) works for any look. A look picks colours (shared materials by colour)
// and which few meshes get added: hair + hat (heroHair.js), top + bottoms (heroClothes.js), face, shoes. No pack, no bedroll.
import { THREE, finish, mesh, egg, cord, small, detail } from "./softKit.js";
import { person, addRod, addHuntingProps, addRideLegs, spool } from "./people.js";
import { markShared } from "../kit.js";
import { sanitizeLook, pick, SKINS, HAIR_COLORS, TOP_COLORS, BOTTOM_COLORS, SHOE_COLORS, HAT_COLORS } from "../../game/look.js";
import { hex, darker, lighter, mixColor, headGeometry, torsoGeometry } from "./heroKit.js";
import { buildHair, buildHat } from "./heroHair.js";
import { buildTop, buildBottoms } from "./heroClothes.js";

const EYE = 0x3a2a22, LASH = 0x2a1c16, MOUTH = 0x92504a, WHITE = 0xfffaf0;
const glassRing = markShared(new THREE.TorusGeometry(1, 0.09, 5, 18));

/** Leg stance per body (the villagers' frame is 0.118): the guy stands a little wider, the girl a little closer. */
const STANCE = { girl: 0.112, guy: 0.128 };

export function makeHero(rawLook) {
  const look = sanitizeLook(rawLook);
  const guy = look.hero === "guy";
  const skinSpec = pick(SKINS, look.skin);
  const skin = hex(skinSpec.color), blush = hex(skinSpec.blush);
  const hairC = hex(pick(HAIR_COLORS, look.hairColor).color);
  const topC = hex(pick(TOP_COLORS, look.topColor).color);
  const bottomC = hex(pick(BOTTOM_COLORS, look.bottomColor).color);
  const shoeC = hex(pick(SHOE_COLORS, look.shoes).color);
  const hatC = hex(pick(HAT_COLORS, look.hatColor).color);
  const trimC = look.top === "vest" ? lighter(topC, 0.72) : darker(topC, 0.18);

  return person(look.hero, [topC, trimC, skin, blush, bottomC], rig => {
    const mats = {
      top: finish(topC), topDark: finish(darker(topC, 0.18)), topLight: finish(lighter(topC, 0.4)), shirt: finish(lighter(topC, 0.72)),
      skin: finish(skin), skinDark: finish(darker(skin, 0.1)), blush: finish(blush), blushSoft: finish(mixColor(skin, blush, 0.45)),
      hair: finish(hairC), hairDark: finish(darker(hairC, 0.28)), hairLight: finish(lighter(hairC, 0.22)),
      bottom: finish(bottomC), bottomDark: finish(darker(bottomC, 0.2)),
      shoe: finish(shoeC), sole: finish(shoeC === hex(SHOE_COLORS[2].color) ? 0xb9ae98 : lighter(shoeC, 0.34)),
      hat: finish(hatC), hatDark: finish(darker(hatC, 0.2)), hatLight: finish(lighter(hatC, 0.3)),
      straw: finish(0xe3c57c), strawDark: finish(0xc6a25a),
      belt: finish(0x5a3d2b), brass: finish(0xd0aa5c), wood: finish(0x9a6a47), cream: finish(0xf2e6c9), accent: finish(0xc9533f),
    };
    rig.heroKind = look.hero;
    const torsoGeo = torsoGeometry(look.hero); // the guy has a squarer block than the girl's egg
    if (torsoGeo) rig.torso.children.find(c => c.isMesh).geometry = torsoGeo;
    const ctx = { look, guy, skin, hairC };
    buildHead(rig, ctx, mats);
    buildHair(rig, look, mats);
    buildHat(rig, look, mats);
    buildTop(rig, look, mats);
    buildBottoms(rig, look, mats);
    buildShoes(rig, look, mats);
    buildHands(rig, look, mats);
    addRod(rig, mats.wood, -rig.shape.depth - 0.05, finish(0x514037));
    addHuntingProps(rig, false, mats.wood, finish(0x393631));
    addRideLegs(rig);
    // Ride legs: the shin follows the bottoms (skin below shorts and a skirt).
    const bare = ["shorts", "skirt", "longskirt"].includes(look.bottom) || look.top === "dress";
    for (const knee of rig.knees) knee.children[0].material = bare ? mats.skin : mats.bottom;
    rig.plainCrate = true;
    // The Myth Hunter reward: a golden wristband (setHeroBand). Hidden until earned.
    rig.band = spool(rig.arms[1].fore, finish(0xf2c24a), 0.066, 0.07, 0.05, 0, -0.095, 0, 10);
    rig.band.scale.z = 0.95;
    rig.band.castShadow = false;
    rig.band.visible = false;
  }, { ownHead: true, stance: STANCE[look.hero] });
}

// --- Head and face -----------------------------------------------------------------------------------------------------
// The girl has a rounder face with big eyes, long lashes, a small nose and blush; the guy a squarer jaw, smaller eyes under
// heavy straight brows, a bigger nose and bigger ears. Face extras (freckles, glasses, stubble, moustache, beard) go on top.

function buildHead(rig, { look, guy, skin, hairC }, m) {
  const { head } = rig;
  const [w, h, d] = rig.shape.face;
  const hero = look.hero;
  mesh(head, m.skin, headGeometry(hero)).scale.set(w, h, d);
  // Ears peek out from under the hair.
  const ear = guy ? [0.04, 0.062, 0.044] : [0.031, 0.05, 0.036];
  for (const side of [-1, 1]) egg(head, m.skin, small, side * w * 0.97, -h * 0.05, -d * 0.02, ...ear);
  const faceZ = (x, y) => d * 0.985 * Math.sqrt(Math.max(0.05, 1 - (x / (w * 0.97)) ** 2 - (y / (h * 0.98)) ** 2));
  const eyeY = guy ? -h * 0.09 : -h * 0.05, eyeX = guy ? w * 0.4 : w * 0.37;
  const eyeSize = guy ? [0.031, 0.042, 0.02] : [0.04, 0.057, 0.022];
  const lashMat = finish(LASH);
  for (const side of [-1, 1]) {
    const x = side * eyeX;
    const z = faceZ(x, eyeY) - 0.014;
    egg(head, finish(EYE), small, x, eyeY, z, ...eyeSize).castShadow = false;
    egg(head, finish(WHITE), detail, x + side * -0.011, eyeY + eyeSize[1] * 0.4, z + 0.018, 0.0105, 0.0125, 0.007).castShadow = false;
    if (guy) {
      // Heavy, straight brows low over the eyes, the inner ends a touch lower (a steady look).
      const browY = eyeY + h * 0.2;
      const brow = egg(head, m.hairDark, detail, x, browY, faceZ(x, browY) - 0.004, 0.06, 0.0185, 0.017);
      brow.rotation.z = side * 0.07;
      brow.castShadow = false;
      // A hint of cheek only.
      const cheek = egg(head, m.blushSoft, detail, side * w * 0.6, -h * 0.3, faceZ(side * w * 0.6, -h * 0.3) - 0.004, 0.034, 0.02, 0.012);
      cheek.rotation.y = side * 0.5;
      cheek.castShadow = false;
    } else {
      // Thin arched brows, upper lash lines with a flick at the outer corner, and a stronger blush.
      const browY = eyeY + h * 0.3;
      const brow = egg(head, m.hairDark, detail, x, browY, faceZ(x, browY) - 0.006, 0.046, 0.0095, 0.013);
      brow.rotation.z = side * -0.16;
      brow.castShadow = false;
      egg(head, lashMat, detail, x, eyeY + eyeSize[1] * 0.86, z + 0.006, 0.047, 0.0085, 0.012).castShadow = false;
      const flick = egg(head, lashMat, detail, x + side * 0.036, eyeY + eyeSize[1] * 0.78, z + 0.004, 0.02, 0.0072, 0.01);
      flick.rotation.z = side * 0.55;
      flick.castShadow = false;
      const rosy = look.face === "rosy";
      const cheek = egg(head, m.blush, detail, side * w * 0.6, -h * 0.3, faceZ(side * w * 0.6, -h * 0.3) - 0.004, rosy ? 0.062 : 0.048, rosy ? 0.04 : 0.028, 0.012);
      cheek.rotation.y = side * 0.5;
      cheek.castShadow = false;
    }
  }
  const nose = guy ? egg(head, m.skinDark, detail, 0, -h * 0.22, faceZ(0, -h * 0.22) + 0.008, 0.033, 0.034, 0.034) : egg(head, m.skinDark, detail, 0, -h * 0.22, faceZ(0, -h * 0.22) + 0.003, 0.02, 0.017, 0.02);
  nose.castShadow = false;
  const beard = look.face === "beard";
  const mouthY = guy ? -h * 0.47 : -h * 0.45;
  const half = guy ? 0.05 : 0.036, lift = guy ? 0.004 : 0.012;
  const mouthZ = (x, y) => faceZ(x, y) + (beard ? 0.026 : look.face === "stubble" ? 0.008 : 0);
  cord(head, finish(MOUTH), [[-half, mouthY + lift, mouthZ(-half, mouthY)], [0, mouthY - (guy ? 0.002 : 0.008), mouthZ(0, mouthY) + 0.004], [half, mouthY + lift, mouthZ(half, mouthY)]], guy ? 0.0085 : 0.0068, 4).castShadow = false;

  // --- Face extras
  const extra = look.face;
  if (extra === "freckles") {
    const freckle = finish(mixColor(skin, 0x6a3a22, 0.45));
    for (const side of [-1, 1]) for (const [fx, fy] of [[0.03, -0.17], [0.07, -0.21], [0.115, -0.16], [0.14, -0.235], [0.09, -0.275]]) {
      const x = side * fx * (w / 0.25), y = h * fy;
      egg(head, freckle, detail, x, y, faceZ(x, y) - 0.002, 0.0085, 0.0075, 0.006).castShadow = false;
    }
  } else if (extra === "glasses") {
    const frame = finish(0x4a3426);
    for (const side of [-1, 1]) {
      const x = side * eyeX, z = faceZ(x, eyeY) + 0.012;
      const ring = mesh(head, frame, glassRing, x, eyeY, z);
      ring.scale.setScalar(guy ? 0.058 : 0.062);
      ring.castShadow = false;
      cord(head, frame, [[side * (eyeX + 0.058), eyeY, z - 0.004], [side * (w * 0.93), eyeY + 0.004, z - 0.1]], 0.0042, 2, 3).castShadow = false;
    }
    egg(head, frame, detail, 0, eyeY + 0.012, faceZ(0, eyeY) + 0.012, 0.016, 0.0055, 0.0055).castShadow = false;
  } else if (extra === "stubble" || beard) {
    const hairMat = beard ? m.hair : finish(mixColor(skin, hairC, 0.34));
    const from = Math.acos(beard ? -0.2 : -0.3);
    const shell = mesh(head, hairMat, headGeometry(hero, from));
    shell.scale.set(w, h, d).multiplyScalar(beard ? 1.075 : 1.014);
    shell.castShadow = false;
    if (beard) {
      egg(head, m.hair, small, 0, -h * 0.9, d * 0.5, w * 0.55, h * 0.2, d * 0.34); // the chin
      for (const side of [-1, 1]) egg(head, m.hair, small, side * w * 0.93, -h * 0.12, d * 0.0, 0.028, h * 0.3, d * 0.34); // sideburns
    }
  }
  if (extra === "moustache" || beard) {
    for (const side of [-1, 1]) {
      const y = -h * 0.35, x = side * 0.032;
      const stache = egg(head, m.hair, small, x, y, faceZ(x, y) + (beard ? 0.024 : 0.002), 0.05, 0.019, 0.02);
      stache.rotation.z = side * -0.28;
      stache.castShadow = false;
    }
  }
}

// --- Shoes and hands ---------------------------------------------------------------------------------------------------

function buildShoes(rig, look, m) {
  const guy = look.hero === "guy";
  const len = guy ? 0.17 : 0.148;
  for (const shoe of rig.shoes) {
    const upper = shoe.children[0];
    upper.geometry = small;
    upper.material = m.shoe;
    upper.scale.set(rig.shape.armWidth * (guy ? 1.25 : 1.4), guy ? 0.09 : 0.078, len);
    upper.position.z += 0.014;
    egg(shoe, m.sole, small, 0, -0.04, 0.01, rig.shape.armWidth * (guy ? 1.3 : 1.46), guy ? 0.032 : 0.026, len * 0.94).castShadow = false;
    egg(shoe, m.shoe, small, 0, 0.012, -0.045, rig.shape.armWidth * 1.14, 0.06, 0.07); // ankle
  }
}

function buildHands(rig, look, m) {
  const size = look.hero === "guy" ? [0.066, 0.07, 0.057] : [0.05, 0.056, 0.045];
  for (const { hand } of rig.arms) egg(hand, m.skin, small, 0, -0.02, 0.004, ...size);
}

// --- Public ------------------------------------------------------------------------------------------------------------

/** The hero as it walks through the world: scaled like the old player, rod reach preserved. Casting distance lives in game/casting.js. */
export function makeWorldPlayer(look) {
  const rig = makeHero(look);
  rig.worldScale = 1.515;
  rig.root.scale.setScalar(rig.worldScale);
  rig.rod.scale.y = 2.75 / (1.44 * rig.worldScale);
  return rig;
}

/** Show or hide the golden wristband (the Myth Hunter milestone reward). */
export function setHeroBand(rig, golden) {
  if (rig.band) rig.band.visible = !!golden;
}
