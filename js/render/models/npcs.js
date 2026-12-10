// The village cast: every villager, shopkeeper and Wren is built by the creator's own builder (hero.js, the same one that makes
// the player) from a preset in game/npcLooks.js, then reshaped (age, build), dressed (character/npcParts.js) and given a prop.
// Same skeleton, poses and batching as the player, so animatePerson, the bike seat and the skinned batch work unchanged.
import { THREE, finish, pivot, egg, cord, boot, small, detail } from "./softKit.js";
import { makeHero } from "./hero.js";
import { animatePerson, box, spool, propInHand } from "./people.js";
import { meshes } from "./character/bodyMesh.js";
import { dimensions } from "./character/body.js";
import { EXTRAS, HEAD_EXTRAS, buildNpcHat } from "./character/npcParts.js";
import { AGES, BUILDS, NPC_HATS, NPC_IDS, NPC_LOOKS } from "../../game/npcLooks.js";
import { HAT_COLORS, pick, skirtedLook, toModelLook } from "../../game/look.js";

const WORLD_SCALE = 1.515; // the player's world scale: a build/age factor of 1 is as tall as the player

const wood = finish(0x9a6a47), bark = finish(0x514037), cream = finish(0xe7d2a4);
const paper = finish(0xf2e6c8), straw = finish(0xd4ac7f), iron = finish(0x62747d), leaf = finish(0x70834f);
const sun = finish(0xe3b341), tomato = finish(0xc9533f);

// --- Props: what the hands hold. Written in rig units (one unit = the player's height / 1.5), like the old villagers. ---
function paddleTool(rig, type) {
  const tool = propInHand(rig, 1, -0.02, -0.75);
  tool.rotation.set(-0.15, 0, -0.21);
  const height = type === "cane" ? 0.59 : type === "axe" ? 0.35 : 0.19;
  spool(tool, bark, 0.024, 0.026, height, 0, -height * 0.38, 0, 6);
  if (type === "cane") {
    cord(tool, bark, [[0, 0, 0], [0, 0.075, 0], [0, 0.108, 0.035], [0, 0.061, 0.087]], 0.024, 4);
  } else if (type === "axe") {
    box(tool, iron, 0.182, 0.126, 0.053, 0.045, 0.031, 0);
  } else {
    spool(tool, iron, 0.062, 0.062, 0.028, 0, 0.066, 0, 6).rotation.x = Math.PI / 2;
    box(tool, bark, 0.07, 0.05, 0.034, 0, 0.112, 0);
  }
  return tool;
}

const PROPS = {
  letter(rig) {
    const part = propInHand(rig, 0, -0.02, -1.02);
    part.rotation.z = -0.2;
    box(part, paper, 0.17, 0.133, 0.028);
    egg(part, tomato, detail, 0, -0.02, 0.019, 0.023, 0.025, 0.011);
  },
  map(rig) {
    const map = propInHand(rig, 0, 0, -0.84);
    spool(map, paper, 0.045, 0.043, 0.282, 0, -0.008, 0.025, 7).rotation.z = 1.12;
    spool(map, tomato, 0.049, 0.049, 0.036, 0, -0.008, 0.025, 7).rotation.z = 1.12;
  },
  clipboard(rig) {
    const board = propInHand(rig, 0, -0.2, -0.75);
    box(board, bark, 0.176, 0.21, 0.025);
    box(board, paper, 0.14, 0.168, 0.018, 0, -0.009, 0.017);
    const stamp = propInHand(rig, 1, 0, -0.57);
    spool(stamp, bark, 0.019, 0.03, 0.08, 0, 0, 0, 5);
    spool(stamp, wood, 0.044, 0.045, 0.028, 0, -0.043, 0, 5);
  },
  wrench(rig) { paddleTool(rig, "wrench"); },
  cane(rig) { rig.cane = paddleTool(rig, "cane"); },
  axe(rig) {
    const axe = paddleTool(rig, "axe");
    axe.parent.remove(axe);
    rig.backSocket.add(axe);
    rig.handProps = [];
    axe.position.set(0.06, 0.34, 0.14);
    axe.rotation.set(0.22, 0.13, -0.37);
  },
  loaf(rig) {
    const loaf = propInHand(rig, 0, -0.08, -0.98);
    egg(loaf, straw, boot, 0, 0, 0.05, 0.147, 0.078, 0.097);
    for (const s of [-1, 0, 1]) box(loaf, wood, 0.008, 0.014, 0.058, s * 0.055, 0.067, 0.05).rotation.y = -0.31;
  },
  tray(rig) {
    const tray = propInHand(rig, 0, -0.2, -0.95);
    tray.rotation.x = 1.15; // forearm pitch (0.2 + 0.95) cancelled, so the disc is level
    spool(tray, bark, 0.17, 0.157, 0.026, 0, 0, 0, 9);
    spool(tray, cream, 0.055, 0.042, 0.082, -0.067, 0.05, 0.015, 6);
    spool(tray, cream, 0.052, 0.046, 0.075, 0.051, 0.047, -0.048, 6);
  },
  can(rig) {
    const can = propInHand(rig, 0, 0.04, -0.54);
    egg(can, leaf, boot, 0, -0.031, 0.035, 0.124, 0.105, 0.091);
    cord(can, leaf, [[0.08, -0.056, 0.047], [0.169, -0.003, 0.059], [0.219, 0.056, 0.061]], 0.029, 4);
    egg(can, cream, detail, 0.233, 0.061, 0.062, 0.033, 0.044, 0.04).rotation.z = -0.39;
    cord(can, bark, [[-0.08, -0.074, 0.034], [-0.161, -0.006, 0.04], [-0.078, 0.068, 0.038]], 0.011, 4);
  },
  jar(rig) {
    const jar = propInHand(rig, 0, -0.15, -1);
    // An open wire outline lets the frog read through the jar with opaque shared paints.
    for (const y of [-0.036, 0.103]) spool(jar, cream, 0.082, 0.082, 0.025, 0, y, 0, 7);
    for (const side of [-1, 1]) box(jar, cream, 0.013, 0.136, 0.014, side * 0.077, 0.034, 0.02);
    egg(jar, leaf, small, 0, 0.019, 0.021, 0.069, 0.048, 0.066);
    for (const side of [-1, 1]) egg(jar, leaf, detail, side * 0.036, 0.052, 0.056, 0.027, 0.029, 0.021);
  },
  palette(rig) {
    const palette = propInHand(rig, 0, -0.17, -0.89);
    egg(palette, wood, small, 0, 0, 0, 0.134, 0.076, 0.023);
    for (const [x, y, color] of [[-0.076, 0.025, tomato], [-0.024, 0.039, sun], [0.036, 0.04, finish(0x4a82b5)]]) {
      egg(palette, color, detail, x, y, 0.022, 0.022, 0.02, 0.011);
    }
    const brush = propInHand(rig, 1, 0, -0.49);
    spool(brush, bark, 0.013, 0.017, 0.212, 0, 0, 0, 5);
    egg(brush, tomato, detail, 0, 0.112, 0, 0.025, 0.037, 0.023);
  },
  optics(rig) {
    const optics = propInHand(rig, 1, -0.13, -0.85);
    for (const side of [-1, 1]) {
      spool(optics, bark, 0.045, 0.036, 0.133, side * 0.047, 0, 0.031, 7).rotation.x = Math.PI / 2;
      spool(optics, iron, 0.032, 0.033, 0.013, side * 0.047, 0, 0.105, 7).rotation.x = Math.PI / 2;
    }
    box(optics, bark, 0.06, 0.043, 0.061, 0, 0, 0.016);
  },
  net(rig) {
    const net = propInHand(rig, 1, -0.09, -0.7);
    net.rotation.x = 0.9; // swing the hoop forward, out of his chest
    spool(net, bark, 0.023, 0.02, 0.33, 0, -0.009, -0.009, 6);
    net.add(new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.014, 4, 8), cream)).position.set(0, 0.229, 0);
    for (const angle of [-0.72, 0.72]) box(net, cream, 0.011, 0.199, 0.011, 0, 0.229, 0).rotation.z = angle;
  },
  poles(rig) {
    for (const side of [0, 1]) {
      const pole = propInHand(rig, side, -0.035, -0.52);
      pole.rotation.x = 0.32;
      spool(pole, bark, 0.018, 0.018, 0.56, 0, -0.243, 0, 5);
      box(pole, wood, 0.038, 0.075, 0.032, 0, 0.032, 0);
    }
  },
  hive(rig) {
    const hive = pivot(rig.arms[0].fore, -0.125, -0.113, 0.039);
    hive.rotation.set(1.12, 0, -0.18);
    box(hive, sun, 0.255, 0.19, 0.22);
    box(hive, cream, 0.285, 0.044, 0.25, 0, 0.106);
    box(hive, bark, 0.264, 0.031, 0.228, 0, -0.087);
    box(hive, bark, 0.09, 0.021, 0.013, 0, -0.048, 0.113);
    rig.carry.removeFromParent();
    rig.carry = hive;
    rig.carryAlways = true;
  },
  carve(rig) {
    const carving = pivot(rig.arms[0].hand, 0, 0, 0.045);
    egg(carving, wood, detail, 0, 0.031, 0, 0.054, 0.087, 0.044);
    box(carving, wood, 0.065, 0.06, 0.055, 0.036, 0.102, 0.014).rotation.z = 0.25;
    const knife = pivot(rig.arms[1].hand, 0, -0.032, 0.015);
    box(knife, bark, 0.038, 0.08, 0.037, 0, 0, 0);
    box(knife, iron, 0.021, 0.065, 0.036, 0, -0.07, 0).rotation.x = 0.32;
    (rig.handProps ??= []).push(carving, knife);
  },
  kite(rig) {
    const hand = propInHand(rig, 0, -0.04, -0.72);
    // Outward is -x for this hand.
    cord(hand, bark, [[0, 0, 0], [-0.1, 0.09, 0.028], [-0.22, 0.266, -0.092]], 0.006, 5);
    const kite = box(hand, tomato, 0.17, 0.17, 0.015, -0.238, 0.293, -0.086);
    kite.rotation.z = -0.78;
    box(hand, sun, 0.017, 0.201, 0.016, -0.238, 0.293, -0.069);
  },
  ball(rig) {
    const hand = propInHand(rig, 0, -0.04, -0.72);
    egg(hand, tomato, boot, 0, -0.028, 0.07, 0.099, 0.099, 0.099);
    egg(hand, cream, small, 0, -0.029, 0.137, 0.069, 0.076, 0.035);
  },
};

function dress(rig, spec, look) {
  const d = dimensions(look.body);
  const add = meshes();
  for (const [id, color] of spec.extras ?? []) {
    if (EXTRAS[id]) EXTRAS[id](add, rig.art.torso, d, color);
    else HEAD_EXTRAS[id](add, rig.art.head, look, color);
  }
}

function reshape(rig, spec, look) {
  const build = BUILDS[spec.build], age = AGES[spec.age];
  const skirted = skirtedLook(look);
  const g = build.girth;
  const hips = 1 + (g - 1) * 0.8;
  const thick = (group, x, z = x) => { group.scale.x *= x; group.scale.z *= z; };
  const { art, shape } = rig;
  thick(art.torso, g, g * (g > 1 ? 1.06 : 1));
  thick(art.neck, Math.sqrt(g));
  thick(art.lower, hips, hips * (g > 1 ? 1.06 : 1));
  for (const { upper, fore } of rig.armArt) { thick(upper, Math.sqrt(g)); thick(fore, Math.sqrt(g)); }
  for (const { thigh, shin } of rig.legArt) { thick(thigh, g ** 0.6); thick(shin, g ** 0.5); }
  shape.shoulder *= g;
  shape.stance *= hips;
  shape.lean = age.lean;
  shape.pace = age.pace;
  shape.stride = skirted ? Math.min(0.22, age.stride) : age.stride;
  if (spec.age === "elder") shape.bounce = 0.019;
  if (age.head !== 1) {
    art.head.scale.multiplyScalar(age.head);
    art.head.position.y += 0.56 * (age.head - 1) * 0.455;
  }
  rig.worldScale = WORLD_SCALE * build.height * age.height;
}

/** Builds the rig of one world outfit id (see NPC_LOOKS). */
export function makeNpc(id) {
  const spec = NPC_LOOKS[id] ?? NPC_LOOKS.shopkeeper;
  const custom = NPC_HATS.includes(spec.look.hat);
  // The creator's own hair tucks under a hat of its size, so a hat of ours borrows the flat cap for the hair fit.
  const rig = makeHero({ ...spec.look, hat: custom ? "flatcap" : spec.look.hat ?? "none" });
  const look = toModelLook({ ...spec.look, hat: "none" });
  if (custom) {
    rig.art.hat.removeFromParent();
    rig.art.head.add(buildNpcHat(spec.look.hat, pick(HAT_COLORS, spec.look.hatColor).color));
  }
  for (const part of ["rifle", "band"]) { rig[part].removeFromParent(); rig[part] = null; }
  if (!spec.hunter) { rig.bow.removeFromParent(); rig.bow = null; }
  rig.stowsBow = Boolean(spec.hunter);
  if (!spec.rod) { rig.rod.removeFromParent(); rig.rod = null; rig.tip = null; }
  reshape(rig, spec, look);
  dress(rig, spec, look);
  PROPS[spec.prop]?.(rig);
  rig.npcId = id;
  animatePerson(rig, 0);
  return rig;
}

export { animatePerson };

/** world outfit id -> [maker, world scale]; the heights stay a little different per build and age. */
export const WORLD_OUTFITS = Object.fromEntries(NPC_IDS.map(id => {
  const { build, age } = NPC_LOOKS[id];
  return [id, [() => makeNpc(id), WORLD_SCALE * BUILDS[build].height * AGES[age].height]];
}));

export function makeWorldPerson(outfit) {
  const id = NPC_LOOKS[outfit] ? outfit : "shopkeeper";
  const rig = makeNpc(id);
  rig.root.scale.setScalar(rig.worldScale);
  if (NPC_LOOKS[id].rod) {
    rig.jobRod = true; // out only when fishing
    rig.rod.visible = false;
  }
  return rig;
}

const HUMAN = ["idle", "walk", "run", "talk", "sit", "wave", "carry"];
/** The model gallery (tools/characters.html). */
export const PEOPLE = NPC_IDS.map(id => {
  const spec = NPC_LOOKS[id];
  const states = id === "cyclist" ? [...HUMAN, "ride"] : spec.rod ? [...HUMAN, "cast", "reel"] : spec.hunter ? [...HUMAN, "aim", "aim-rifle"] : HUMAN;
  return { id, name: spec.name === "Hiker" || spec.name === "Angler" || spec.name === "Kid" ? `${spec.name} (${id})` : spec.name, make: () => { const rig = makeNpc(id); rig.root.scale.setScalar(rig.worldScale / WORLD_SCALE * 1.0); return rig; }, states };
});
