// The unlockable outfit pieces (game/wardrobe.js): hats, a layer over the top, neck charms, wrist pieces and things carried on
// the back or hip. Built like the village cast's clothes (npcParts.js) in the creator's own units and added to the same art groups
// of a rig made by makeHero, so they follow the body, the poses and the skin batch. Gold uses the shared gold material (bodyMesh.js).
import * as THREE from 'three';
import { COLORS, GOLD, GOLD_DEEP, GOLD_LIGHT, bead, group, loft, meshes, stroke, tint } from './bodyMesh.js';
import { dimensions } from './body.js';
import { buildHat, hatRings } from './hair.js';
import { EXTRAS, HEAD_EXTRAS, buildNpcHat, torsoAt } from './npcParts.js';

const TAU = Math.PI * 2;

// --- Hats ---------------------------------------------------------------------------------------------------------------------
const HAT_MAKERS = {
  minerHat(look) {
    const hat = buildNpcHat('helmet', look.hatColor);
    const add = hat.userData.factory;
    bead(add, hat, 0, .56, .6, .115, .085, .07, COLORS.brass);
    bead(add, hat, 0, .56, .665, .06, .052, .03, '#fff1b0');
    stroke(add, hat, [0, .5, .56], [0, .64, .58], .012, tint(COLORS.brass, '#2f2a27', .3));
    return hat;
  },
  hardHat: look => buildNpcHat('hardhat', look.hatColor),
  keeperCap(look) {
    const hat = buildNpcHat('captain', look.hatColor);
    bead(hat.userData.factory, hat, 0, .52, .52, .045, .045, .02, GOLD_LIGHT);
    return hat;
  },
  captainCap(look) {
    const hat = buildNpcHat('captain', look.hatColor);
    const add = hat.userData.factory;
    bead(add, hat, 0, .52, .52, .06, .06, .024, GOLD_LIGHT);
    bead(add, hat, -.1, .5, .5, .035, .035, .02, GOLD_LIGHT);
    bead(add, hat, .1, .5, .5, .035, .035, .02, GOLD_LIGHT);
    return hat;
  },
  rangerHat: look => buildNpcHat('ranger', look.hatColor),
  beret: look => buildNpcHat('beret', look.hatColor),
  bandana: look => buildNpcHat('bandana', look.hatColor),
  ternCap(look) {
    const hat = buildHat({ ...look, hat: 'flatcap' });
    const add = meshes();
    const quill = group(-.52, .56, -.02);
    hat.add(quill);
    quill.rotation.set(-.15, 0, .62);
    bead(add, quill, 0, .2, 0, .075, .36, .03, '#f4f0e6');
    bead(add, quill, 0, .46, 0, .04, .1, .022, '#2f2a27'); // the black crest tip of a tern
    stroke(add, quill, [0, -.02, 0], [0, .4, 0], .01, '#d9cfb8');
    return hat;
  },
  goldHat() {
    const hat = new THREE.Group();
    hatRings(hat, [[.25, .90, .73, -.012], [.28, .93, .76, -.012], [.34, .66, .52, -.01], [.45, .6, .47, -.014],
      [.62, .55, .44, -.03], [.76, .44, .36, -.05], [.82, .2, .19, -.06], [.835, .02, .02, -.06]], '#e9b53a');
    hatRings(hat, [[.33, .668, .53, -.01], [.38, .64, .51, -.012], [.45, .618, .49, -.013]], '#6a3f26');
    hatRings(hat, [[.25, .905, .735, -.012], [.268, .92, .75, -.012]], '#f7dc84');
    const add = meshes();
    const fish = group(0, .385, .535);
    hat.add(fish);
    bead(add, fish, 0, 0, 0, .1, .052, .03, GOLD_LIGHT);
    bead(add, fish, -.115, 0, 0, .042, .05, .026, GOLD_LIGHT).rotation.z = .6;
    bead(add, fish, .055, .012, .026, .012, .012, .01, '#5a3a28');
    return hat;
  },
};

export const isWardrobeHat = id => Object.hasOwn(HAT_MAKERS, id);
/** The hat group of a wardrobe hat for a model look, or null for the creator's own hats. */
export function buildWardrobeHat(look) {
  return isWardrobeHat(look.hat) ? HAT_MAKERS[look.hat](look) : null;
}

// --- Layer over the top ----------------------------------------------------------------------------------------------------------
const LAYERS = {
  anglerVest: (add, node, d, grow) => EXTRAS.vest(add, node, d, '#7d8a52', true, grow),
  huntVest: (add, node, d, grow) => EXTRAS.vest(add, node, d, '#8a5a36', true, grow),
  cookApron: (add, node, d, grow) => EXTRAS.apron(add, node, d, '#efe3c8', grow),
  goldVest(add, node, d, grow) {
    EXTRAS.vest(add, node, d, GOLD, true, grow);
    const [w, z, c] = torsoAt(d, 1.78);
    const badge = group(-w * .5, 1.76, z + c + .075 + grow);
    node.add(badge);
    bead(add, badge, 0, 0, 0, .062, .034, .016, GOLD_LIGHT);
    bead(add, badge, -.07, 0, 0, .028, .036, .014, GOLD_LIGHT).rotation.z = .6;
    for (const side of [-1, 1]) stroke(add, node, [side * w * .3, 1.34, torsoAt(d, 1.34)[1] + .058 + grow], [side * w * .3, 1.62, torsoAt(d, 1.62)[1] + .06 + grow], .008, GOLD_DEEP);
  },
};

// --- Neck -------------------------------------------------------------------------------------------------------------------------
// A chain sagging from the collar; returns where the charm hangs.
function chain(add, node, d, color, grow) {
  const points = Array.from({ length: 9 }, (_, i) => {
    const t = (i - 4) / 4;
    const y = 2.052 - .16 * (1 - t * t);
    const [w, z, c] = torsoAt(d, y);
    return [t * Math.min(w * .6, d.neck * 1.8), y, z + c + .03 + grow];
  });
  for (let i = 0; i < 8; i++) stroke(add, node, points[i], points[i + 1], .0075, color);
  const [, y, z] = points[4];
  return { x: 0, y, z };
}

// Charms are drawn in a small unit and enlarged so they read at the game camera.
const charm = (node, at, lift = 0) => {
  const g = group(at.x, at.y - .09, at.z + lift + .006);
  g.scale.setScalar(1.75);
  node.add(g);
  return g;
};

const NECKS = {
  scarf: (add, node, d) => EXTRAS.scarf(add, node, d, '#b5483a'),
  furCollar(add, node, d) {
    const n = d.neck;
    loft(add, node, [[2.3, n * 1.55, n * 1.45, -.012], [2.2, n * 2.15, n * 2.0, 0], [2.1, n * 2.55, n * 2.3, 0], [2.03, n * 2.5, n * 2.25, 0]], '#e8ddc6', 14);
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * TAU;
      bead(add, node, Math.sin(a) * n * 2.55, 2.05 + (i % 2) * .035, Math.cos(a) * n * 2.3, .04, .05, .04, i % 2 ? '#fbf5e6' : '#d4c3a1');
    }
  },
  lurePendant(add, node, d, grow) {
    const g = charm(node, chain(add, node, d, GOLD_DEEP, grow), .01);
    bead(add, g, 0, -.02, 0, .03, .082, .028, GOLD).rotation.z = .35;
    bead(add, g, .015, .035, .012, .012, .012, .01, '#3a2a22');
    stroke(add, g, [-.03, -.095, 0], [-.055, -.13, 0], .007, GOLD_LIGHT);
    stroke(add, g, [-.055, -.13, 0], [-.025, -.14, 0], .007, GOLD_LIGHT);
  },
  bottleCharm(add, node, d, grow) {
    const g = charm(node, chain(add, node, d, '#6a4630', grow), .012);
    bead(add, g, 0, -.02, 0, .034, .062, .03, '#78bcc9');
    bead(add, g, 0, .05, 0, .016, .02, .015, '#c58a54');
    bead(add, g, 0, -.03, 0, .016, .018, .012, '#f0ead6');
    bead(add, g, 0, -.012, 0, .002, .03, .002, '#7a5640').rotation.z = .3;
  },
  moonPendant(add, node, d, grow) {
    const g = charm(node, chain(add, node, d, '#6a4630', grow), .012);
    const ring = add(g, new THREE.TorusGeometry(.05, .009, 5, 14), COLORS.brass);
    ring.position.set(0, -.02, 0);
    bead(add, g, 0, -.02, 0, .044, .044, .016, '#f1eee4');
    bead(add, g, -.012, -.012, .012, .014, .014, .006, '#d8d4c6');
  },
  compass(add, node, d, grow) {
    const g = charm(node, chain(add, node, d, GOLD_DEEP, grow), .014);
    bead(add, g, 0, -.03, 0, .066, .066, .02, GOLD);
    bead(add, g, 0, -.03, .012, .05, .05, .01, '#f6efd8');
    bead(add, g, 0, .045, 0, .016, .016, .012, GOLD);
    stroke(add, g, [-.014, -.05, .02], [.014, -.01, .02], .006, '#b5483a');
    stroke(add, g, [.014, -.01, .02], [.022, -.002, .02], .006, '#3b3f47');
  },
  ternFeather(add, node, d, grow) {
    const g = charm(node, chain(add, node, d, '#6a4630', grow), .012);
    bead(add, g, 0, -.04, 0, .018, .09, .006, '#f6f2e8').rotation.z = .25;
    bead(add, g, .012, -.085, 0, .014, .03, .006, '#2f3338').rotation.z = .25;
    stroke(add, g, [0, .008, 0], [-.01, -.07, 0], .004, '#c9c2b0');
    bead(add, g, 0, .01, 0, .014, .014, .014, COLORS.brass);
  },
  nuggetPendant(add, node, d, grow) {
    const g = charm(node, chain(add, node, d, GOLD_DEEP, grow), .014);
    bead(add, g, 0, -.03, 0, .056, .05, .045, GOLD).rotation.set(.2, .5, .3);
    bead(add, g, .022, -.012, .02, .028, .026, .026, GOLD_LIGHT);
    bead(add, g, -.02, -.05, .01, .022, .02, .02, GOLD_DEEP);
  },
};

// --- Wrist (the left forearm, in the elbow's own frame; see body.js arm()) --------------------------------------------------------
function wristRadius(look, d) {
  const long = ['sweater', 'jacket', 'hoodie'].includes(look.top);
  return long ? (d.arm + .032) * .69 + .024 : d.arm * .56 + .026;
}
const ring = (add, elbow, w, y1, y2, color) => loft(add, elbow, [[y1, w, w * .96, .046], [y2, w * .98, w * .94, .047]], color, 12);
const CUFF = [-.282, -.343]; // the band of the forearm every wrist piece sits on

const WRISTS = {
  trollBand(add, e, look, d) {
    const w = wristRadius(look, d);
    ring(add, e, w, -.292, -.314, '#d1ae70');
    ring(add, e, w * 1.015, -.314, -.336, '#9c703c');
    bead(add, e, -w * 1.0, -.314, .046, .03, .05, .05, COLORS.brass);
  },
  fossilCuff(add, e, look, d) {
    const w = wristRadius(look, d) + .006;
    ring(add, e, w, ...CUFF, '#b0a590');
    bead(add, e, -w * 1.03, -.312, .046, .02, .05, .07, '#5f574b');
    stroke(add, e, [-w * 1.07, -.332, .02], [-w * 1.07, -.292, .072], .007, '#b0a590');
  },
  keeperCuff(add, e, look, d) {
    const w = wristRadius(look, d) + .006;
    ring(add, e, w, ...CUFF, COLORS.brass);
    ring(add, e, w * 1.02, -.286, -.294, '#e9d08a');
    ring(add, e, w * 1.02, -.331, -.339, '#e9d08a');
    bead(add, e, -w * 1.03, -.312, .046, .026, .05, .05, '#f1c862'); // a little lamp-glass bead on the outside of the wrist
  },
  shellBand(add, e, look, d) {
    const w = wristRadius(look, d);
    ring(add, e, w * .98, -.306, -.324, '#e8d6c0');
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * TAU;
      bead(add, e, Math.sin(a) * w * 1.03, -.315, .046 + Math.cos(a) * w * .97, .032, .032, .032, i % 2 ? '#f6e6d8' : '#e8a08e');
    }
  },
  goldBangle(add, e, look, d) {
    const w = wristRadius(look, d) + .006;
    ring(add, e, w, ...CUFF, GOLD);
    ring(add, e, w * 1.02, -.286, -.294, GOLD_LIGHT);
    ring(add, e, w * 1.02, -.331, -.339, GOLD_LIGHT);
  },
  goldWatch(add, e, look, d) {
    const w = wristRadius(look, d);
    ring(add, e, w, -.288, -.338, GOLD);
    const face = group(-w * 1.0, -.313, .046);
    e.add(face);
    bead(add, face, 0, 0, 0, .04, .082, .082, GOLD_LIGHT);
    bead(add, face, -.02, 0, 0, .018, .062, .062, '#fbf3dc');
    stroke(add, face, [-.03, 0, 0], [-.03, .036, 0], .007, '#3b3f47');
    stroke(add, face, [-.03, 0, 0], [-.03, -.006, .026], .007, '#3b3f47');
    bead(add, face, 0, 0, -.05, .016, .016, .016, GOLD_DEEP);
    bead(add, face, 0, 0, .05, .016, .016, .016, GOLD_DEEP);
  },
};

// --- Back and hip -----------------------------------------------------------------------------------------------------------------
const BACKS = {
  satchel: (add, node, d) => EXTRAS.satchel(add, node, d, '#8a5a36'),
  cedarPack: (add, node, d) => EXTRAS.backpack(add, node, d, '#b97a4a'),
  hollowSack: (add, node, d) => EXTRAS.sack(add, node, d, '#a98a5c'),
  // Hangs from a cord over the shoulder at the lower back, so it shows from behind and the side.
  glowLantern(add, node, d) {
    const back = -torsoAt(d, 1.4)[1] - .1;
    const lamp = group(d.waist * .62, 1.3, back);
    lamp.scale.setScalar(1.7);
    node.add(lamp);
    stroke(add, node, [d.waist * .62, 1.72, back + .03], [d.waist * .62, 1.46, back], .012, '#6a4630');
    stroke(add, lamp, [0, .09, 0], [0, .05, 0], .008, '#6a4630');
    bead(add, lamp, 0, 0, 0, .055, .075, .055, '#9cf0c4');
    bead(add, lamp, 0, .07, 0, .1, .045, .1, '#d96f5a');
    bead(add, lamp, 0, -.07, 0, .045, .02, .045, '#7a5640');
    for (const [x, z] of [[.045, .045], [-.05, .03], [.01, -.06]]) bead(add, lamp, x, .09, z, .018, .012, .018, '#fbf3dc');
  },
};

/** Adds the layer, neck, wrist and back pieces of a model look (hex colours) to the art groups of buildBody. */
export function dressWardrobe(look, art) {
  const d = dimensions(look.body);
  const add = meshes();
  const grow = ['sweater', 'hoodie', 'jacket'].includes(look.top) ? .045 : .012; // roomy tops stand further off the body
  LAYERS[look.layer]?.(add, art.torso, d, grow);
  NECKS[look.neck]?.(add, art.torso, d, grow);
  BACKS[look.back]?.(add, art.torso, d, grow);
  WRISTS[look.wrist]?.(add, art.elbows[0], look, d);
}

/** The gold meshes of a rig. They stay separate from the skin batch so the metal keeps its sheen (see hero.js). */
export function goldMeshes(root) {
  const found = [];
  root.traverse(node => { if (node.isMesh && node.material.userData?.gold) found.push(node); });
  return found;
}
