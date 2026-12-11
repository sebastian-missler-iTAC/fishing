// Low-poly model kit. Static builders write into a Kit (merged later); dynamic builders return Groups.
import * as THREE from "three";
import { G, Kit, GroupSink } from "./kit.js";
import { foliageCrowns, firBough, fieldStones } from "./models/sceneryShapes.js";

const PI = Math.PI;

// ---------------------------------------------------------------------------------------------
// Vegetation
// ---------------------------------------------------------------------------------------------
export function tree(k, M, kind, s) {
  k.push(0, 0, 0, 0, s);
  if (kind === "pine") {
    k.part(G.cyl(0.15, 0.26, 1.4, 7), M.trunk, [0, 0.7, 0]);
    [[1.35, 1.7, 1.55], [1.05, 1.5, 2.35], [0.72, 1.3, 3.05], [0.38, 0.8, 3.6]].forEach(([r, h, y], i) =>
      k.part(firBough, M.pine[i % 2], [0, y, 0], [0, i * 0.7, 0], [r, h, r]));
  } else if (kind === "birch") {
    k.part(G.cyl(0.12, 0.17, 2.8, 7), M.birch, [0, 1.4, 0]);
    for (let i = 0; i < 5; i++) k.part(G.box(0.2, 0.05, 0.08), M.birchMark, [Math.cos(i * 2) * 0.1, 0.5 + i * 0.45, Math.sin(i * 2) * 0.1], [0, i * 1.3, 0.2]);
    k.part(G.cyl(0.04, 0.05, 0.9, 5), M.birch, [0.3, 2.3, 0], [0, 0, -0.8]);
    [[0, 3.1, 0, 0.95], [0.55, 2.65, 0.2, 0.7], [-0.45, 2.7, -0.2, 0.72], [0.1, 3.7, 0.1, 0.6]].forEach(([x, y, z, r], i) =>
      k.part(foliageCrowns[i % foliageCrowns.length], M.leaf[3 - (i % 2)], [x, y, z], [i, i * 2, 0], [r, r * 0.9, r]));
  } else if (kind === "willow") {
    k.part(G.cyl(0.21, 0.39, 2.45, 7), M.trunk, [0.08, 1.15, 0], [0, 0, -0.07]);
    k.part(G.cyl(0.08, 0.19, 1.8, 6), M.trunk, [-0.39, 1.8, 0], [0, 0, 0.62]);
    k.part(foliageCrowns[1], M.leaf[1], [0, 3.2, 0], [0.4, 0, 0], [1.32, 0.9, 1.2]);
    for (let i = 0; i < 6; i++) {
      const a = i * PI / 3;
      k.part(foliageCrowns[i % foliageCrowns.length], M.leaf[i % 3], [Math.cos(a) * 1.05, 2.25 + (i % 3) * 0.13, Math.sin(a) * 0.91],
        [0.16 * Math.sin(a), a, -0.24 * Math.cos(a)], [0.56, 1.19 + (i % 2) * 0.22, 0.58]);
    }
  } else if (kind === "snag") {
    k.part(G.cyl(0.17, 0.35, 2.7, 7), M.woodDark, [0, 1.32, 0], [0, 0, 0.07]);
    k.part(G.cyl(0.16, 0.16, 0.035, 7), M.woodLight, [-0.09, 2.67, 0], [0, 0, 0.19]);
    for (const [x, y, angle, h] of [[-0.42, 1.33, 1, 1.08], [0.39, 1.88, -0.8, 1.12], [0.07, 2.6, -0.3, 0.45]]) {
      k.part(G.cyl(0.058, 0.14, h, 5), M.trunk, [x, y, 0], [0, 0, angle]);
    }
    k.part(G.ico(1, 0), M.moss, [0.21, 0.37, 0.08], [0.2, 0, -0.28], [0.2, 0.4, 0.26]);
  } else if (kind === "sapling") {
    k.part(G.cyl(0.06, 0.17, 1.6, 6), M.trunk, [0, 0.8, 0], [0, 0, -0.09]);
    for (let i = 0; i < 4; i++) {
      const angle = i * 2.4;
      k.part(foliageCrowns[i % foliageCrowns.length], M.leaf[1 + i % 3], [Math.cos(angle) * 0.45, 0.85 + i * 0.34, Math.sin(angle) * 0.45],
        [angle, i, 0.6], [0.35, 0.57, 0.34]);
    }
  } else if (kind === "fruit") {
    k.part(G.cyl(0.13, 0.26, 1.7, 7), M.trunk, [0, 0.82, 0], [0, 0, -0.09]);
    k.part(G.cyl(0.07, 0.11, 0.9, 6), M.trunk, [-0.34, 1.3, 0], [0, 0, 0.9]);
    for (const [i, x, y, z, r] of [[0, 0, 2.25, 0, 0.96], [1, -0.55, 1.77, -0.11, 0.72], [2, 0.62, 1.85, 0.17, 0.72]]) {
      k.part(foliageCrowns[i % foliageCrowns.length], M.leaf[i], [x, y, z], [0.2, i, 0.4], [r, r * 0.85, r]);
    }
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      k.part(G.ico(0.11, 0), M.red, [Math.cos(a) * (0.82 + i % 2 * 0.18), 1.7 + i % 3 * 0.32, Math.sin(a) * 0.74]);
    }
  } else if (kind === "maple") {
    const autumn = [M.terracotta, M.roofRed, M.orange];
    k.part(G.cyl(0.16, 0.27, 2.0, 7), M.trunk, [0, 0.97, 0]);
    for (const [i, x, y, z, r] of [[0, 0, 3.35, 0, 0.98], [1, 0.6, 2.7, 0.24, 0.81], [2, -0.72, 2.72, -0.14, 0.88], [3, 0.05, 2.16, 0.67, 0.75], [4, -0.12, 2.56, -0.64, 0.8]]) {
      k.part(foliageCrowns[i % foliageCrowns.length], autumn[i % 3], [x, y, z], [0.2 + i * 0.5, i, 0.4], [r, r * 0.88, r]);
    }
  } else if (kind === "oldOak") {
    k.part(G.cyl(0.3, 0.54, 2.7, 8), M.woodDark, [0, 1.31, 0], [0, 0, 0.06]);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.6;
      k.push(0, 0, 0, a);
      k.part(G.cyl(0.16, 0.19, 0.92, 5), M.trunk, [0.35, 0.17, 0], [0, 0, 1.16]);
      k.part(G.cyl(0.1, 0.22, 1.65, 6), M.trunk, [0.58, 2.35 + i * 0.17, 0], [0, 0, -0.85]);
      k.part(foliageCrowns[i % foliageCrowns.length], M.leaf[i % 3], [1.09, 3.17 + i * 0.16, 0.08], [0.2, i, 0.3], [1.35, 0.93, 1.05]);
      k.pop();
    }
    k.part(foliageCrowns[2], M.leaf[2], [0, 4.1, -0.22], [0.2, 0.3, 0], [1.38, 0.9, 1.2]);
    k.part(G.ico(1, 0), M.moss, [0.35, 0.31, 0.22], [0.2, 0, 0.55], [0.33, 0.4, 0.28]);
  } else if (kind === "spruce") {
    // Tall, narrow and dark: six thin tiers under a slim spire.
    k.part(G.cyl(0.14, 0.27, 1.2, 7), M.trunk, [0, 0.6, 0]);
    [[1.2, 1.4, 1.35], [1.02, 1.35, 2.0], [0.86, 1.3, 2.65], [0.68, 1.2, 3.3], [0.5, 1.1, 3.9], [0.3, 1.0, 4.45]].forEach(([r, h, y], i) =>
      k.part(firBough, M.pineDark[i % 2], [0, y, 0], [0, i * 0.8, 0], [r, h, r]));
  } else if (kind === "poplar") {
    // Slim and upright, so a row of them lines a road like a hedge of green flames.
    k.part(G.cyl(0.1, 0.18, 1.5, 6), M.birch, [0, 0.75, 0]);
    [[0, 2.0, 0.62, 1.15], [0.05, 2.9, 0.58, 1.15], [-0.04, 3.8, 0.5, 1.05], [0.02, 4.55, 0.34, 0.8]].forEach(([x, y, r, h], i) =>
      k.part(foliageCrowns[i % foliageCrowns.length], M.leaf[2 + (i % 2)], [x, y, 0], [i * 0.9, i, 0], [r, h, r * 0.9]));
  } else if (kind === "blossom") {
    // A cherry-like tree in full flower: pink and white puffs on a dark crooked trunk.
    k.part(G.cyl(0.14, 0.27, 1.5, 7), M.woodDark, [0, 0.72, 0], [0, 0, -0.1]);
    k.part(G.cyl(0.07, 0.12, 0.95, 5), M.woodDark, [0.36, 1.45, 0], [0, 0, -0.85]);
    k.part(G.cyl(0.07, 0.12, 0.85, 5), M.woodDark, [-0.34, 1.4, 0.05], [0, 0, 0.8]);
    [[0, 2.55, 0, 1.0, 0], [0.8, 2.15, 0.2, 0.74, 1], [-0.78, 2.15, -0.1, 0.78, 2], [0.1, 2.0, 0.78, 0.66, 1], [-0.1, 3.05, -0.3, 0.62, 2], [0.1, 1.95, -0.75, 0.6, 0]].forEach(([x, y, z, r, c], i) =>
      k.part(foliageCrowns[i % foliageCrowns.length], [M.pink, M.petalWhite, M.pink][c], [x, y, z], [i * 0.6, i, 0.2], [r, r * 0.82, r]));
  } else if (kind === "windPine") {
    // A coastal pine bent by the sea wind: leaning trunk, flat tiers swept to one side.
    k.part(G.cyl(0.13, 0.25, 2.8, 7), M.woodDark, [0.3, 1.38, 0], [0, 0, -0.22]);
    [[0.95, 0.55, 2.7, 0.45], [0.8, 0.5, 3.25, 0.7], [0.55, 0.42, 3.7, 0.95]].forEach(([r, h, y, x], i) =>
      k.part(foliageCrowns[i], M.pine[i % 2], [x, y, 0.05 * i], [0, i, -0.23 - i * 0.05], [1.5 * r, h * 0.75, 0.85 * r]));
    k.part(foliageCrowns[3], M.pine[1], [-0.25, 2.33, 0.2], [0.1, 1, 0.3], [0.75, 0.35, 0.54]);
  } else {
    // Oak: flared roots, a side branch and a clustered canopy.
    k.part(G.cyl(0.2, 0.34, 1.7, 7), M.trunk, [0, 0.85, 0]);
    for (let i = 0; i < 3; i++) k.part(G.box(0.16, 0.2, 0.5), M.trunk, [Math.sin(i * 2.1) * 0.28, 0.1, Math.cos(i * 2.1) * 0.28], [0.3, i * 2.1, 0]);
    k.part(G.cyl(0.07, 0.1, 0.9, 5), M.trunk, [0.35, 1.6, 0], [0, 0, -0.9]);
    [[0, 2.5, 0, 1.3], [0.9, 2.15, 0.35, 0.9], [-0.8, 2.25, -0.3, 0.95], [0.15, 3.25, -0.1, 0.85], [-0.3, 2.1, 0.8, 0.75]].forEach(([x, y, z, r], i) =>
      k.part(foliageCrowns[i % foliageCrowns.length], M.leaf[i % 3], [x, y, z], [i * 0.7, i * 1.3, 0], [r, r * 0.88, r]));
  }
  k.pop();
}

export function bush(k, M, s, i = 0) {
  k.push(0, 0, 0, i, s);
  [[0, 0.45, 0, 0.62], [0.45, 0.35, 0.15, 0.45], [-0.4, 0.35, -0.1, 0.48], [0.05, 0.75, -0.05, 0.4]].forEach(([x, y, z, r], j) =>
    k.part(foliageCrowns[j], M.leaf[(i + j) % 3], [x, y, z], [j, j, 0], r));
  if (i % 2 === 0) for (let j = 0; j < 5; j++) k.part(G.sphere(0.07, 6, 4), M.red, [Math.cos(j * 1.3) * 0.5, 0.5 + (j % 2) * 0.25, Math.sin(j * 1.3) * 0.5]);
  k.pop();
}

// `i` is a seed and may be fractional or negative.
const stoneAt = i => fieldStones[((Math.floor(i) % fieldStones.length) + fieldStones.length) % fieldStones.length];

export function rock(k, M, s, i = 0) {
  k.push(0, 0, 0, i * 1.7, s);
  k.part(stoneAt(i), M.stone, [0, 0.37, 0], [i, 0, 0.18], [1, 0.73, 0.9]);
  k.part(stoneAt(i + 2), M.stoneDark, [0.68, 0.2, 0.28], [0, i, 0], [0.55, 0.48, 0.58]);
  k.part(stoneAt(i + 4), M.stoneLight, [-0.59, 0.15, 0.37], [0.12, i, -0.09], [0.39, 0.31, 0.39]);
  k.pop();
}

export function flower(k, M, x, z, color, h = 0.35) {
  k.part(G.cyl(0.015, 0.015, h, 3), M.leaf[2], [x, h / 2, z]);
  k.part(G.sphere(0.08, 6, 4), color, [x, h, z], [0, 0, 0], [1, 0.5, 1]);
  k.part(G.sphere(0.035, 5, 3), M.petalYellow, [x, h + 0.035, z]);
}

export function grassTuft(k, M, x, z, i) {
  for (let j = 0; j < 3; j++) k.part(G.cone(0.05, 0.38 + (j % 2) * 0.12, 3), M.grassLight, [x + (j - 1) * 0.07, 0.19, z + ((i + j) % 3) * 0.04], [0.15 * (j - 1), i + j, 0.2 * (j - 1)]);
}

export function reeds(k, M, i) {
  for (let j = 0; j < 7; j++) {
    const a = j * 2.4 + i, r = 0.15 + (j % 3) * 0.15, h = 0.9 + (j % 4) * 0.25;
    k.part(G.cyl(0.025, 0.035, h, 4), M.reed, [Math.cos(a) * r, h / 2, Math.sin(a) * r], [0.08 * Math.cos(a), 0, 0.08 * Math.sin(a)]);
    if (j % 2 === 0) k.part(G.cyl(0.05, 0.05, 0.22, 5), M.reedTop, [Math.cos(a) * r, h - 0.05, Math.sin(a) * r]);
  }
}

export function lilyPad(k, M, i) {
  k.part(G.cyl(0.45, 0.45, 0.03, 10), M.lily, [0, 0.07, 0], [0, i, 0]);
  if (i % 2 === 0) {
    for (let j = 0; j < 5; j++) k.part(G.cone(0.07, 0.18, 4), M.pink, [Math.cos(j * 1.26) * 0.07, 0.15, Math.sin(j * 1.26) * 0.07], [Math.sin(j * 1.26) * 0.6, 0, -Math.cos(j * 1.26) * 0.6]);
    k.part(G.sphere(0.05, 6, 4), M.petalYellow, [0, 0.17, 0]);
  }
}

// ---------------------------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------------------------
export function prop(k, M, type, i) {
  switch (type) {
    case "bench":
      for (const x of [-0.7, 0.7]) { k.part(G.box(0.1, 0.45, 0.45), M.woodDark, [x, 0.22, 0]); k.part(G.box(0.1, 0.5, 0.08), M.woodDark, [x, 0.7, -0.22]); }
      for (let j = 0; j < 3; j++) k.part(G.box(1.7, 0.06, 0.14), M.woodLight, [0, 0.47, -0.16 + j * 0.16]);
      for (let j = 0; j < 2; j++) k.part(G.box(1.7, 0.12, 0.05), M.woodLight, [0, 0.72 + j * 0.2, -0.25], [-0.15, 0, 0]);
      break;
    case "barrel":
      k.part(G.cyl(0.4, 0.34, 0.45, 10), M.wood, [0, 0.225, 0]);
      k.part(G.cyl(0.34, 0.4, 0.45, 10), M.wood, [0, 0.675, 0]);
      for (const y of [0.12, 0.78]) k.part(G.cyl(0.371, 0.371, 0.06, 10), M.metal, [0, y, 0]);
      k.part(G.cyl(0.33, 0.33, 0.02, 10), M.woodDark, [0, 0.905, 0]);
      break;
    case "crate":
      k.part(G.box(0.8, 0.7, 0.8), M.woodLight, [0, 0.35, 0]);
      for (const z of [-0.41, 0.41]) for (const y of [0.12, 0.58]) k.part(G.box(0.84, 0.1, 0.04), M.wood, [0, y, z]);
      for (const z of [-0.41, 0.41]) k.part(G.box(0.1, 0.72, 0.04), M.wood, [0, 0.35, z], [0, 0, 0.9]);
      if (i % 2 === 0) for (let j = 0; j < 3; j++) k.part(G.sphere(0.15, 8, 5), M.blue, [-0.2 + j * 0.2, 0.74, 0], [0, 0, 0], [1.6, 0.6, 0.7]);
      break;
    case "mailbox":
      k.part(G.box(0.1, 1.0, 0.1), M.woodDark, [0, 0.5, 0]);
      k.part(G.box(0.34, 0.3, 0.5), M.red, [0, 1.1, 0]);
      k.part(G.cyl(0.17, 0.17, 0.5, 10), M.red, [0, 1.25, 0], [PI / 2, 0, 0]);
      k.part(G.box(0.04, 0.2, 0.06), M.yellow, [0.19, 1.3, -0.1]);
      break;
    case "well": {
      // A village spring well: a stone ring on a flagstone apron, a mossy rim, an open frame with windlass and bucket, and a trickle from a
      // stone spout into the basin (the water shaders move on their own).
      k.part(G.cyl(1.12, 1.18, 0.07, 10), M.stoneDark, [0, 0.035, 0]);
      for (let i = 0; i < 6; i++) { // flagstones around the basin
        const a = i * 1.047 + 0.3, r = 1.0;
        k.part(G.box(0.5, 0.05, 0.38), i % 2 ? M.stone : M.stoneLight, [Math.cos(a) * r, 0.08, Math.sin(a) * r], [0, -a + 0.4, 0]);
      }
      k.part(G.cyl(0.93, 0.99, 0.62, 10), M.stone, [0, 0.38, 0]);
      for (let i = 0; i < 10; i++) { // a course of lighter stones on the ring
        const a = (i / 10) * PI * 2;
        k.part(G.box(0.44, 0.2, 0.2), i % 3 ? M.stoneLight : M.stoneDark, [Math.cos(a) * 0.97, 0.52 + (i % 2) * 0.05, Math.sin(a) * 0.97], [0, -a - PI / 2, 0]);
      }
      k.part(G.torus(0.93, 0.11, 5, 10), M.stoneLight, [0, 0.79, 0], [PI / 2, 0, 0]);
      k.part(G.cyl(0.8, 0.8, 0.04, 12), M.lake, [0, 0.74, 0]);
      k.part(G.ico(0.2, 0), M.moss, [0.78, 0.9, 0.62], [0, 0.3, 0], [1.6, 0.4, 1.2]);
      k.part(G.ico(0.17, 0), M.moss, [-0.9, 0.9, -0.3], [0, 0.9, 0], [1.4, 0.4, 1.3]);
      k.part(G.ico(0.14, 0), M.moss, [0.2, 0.2, 1.0], [0, 0, 0], [2, 0.6, 1.2]);
      // The spout: a stone pillar behind the basin with a pipe and a thin ribbon of falling water.
      k.part(G.box(0.34, 1.6, 0.3), M.stone, [0, 0.9, -1.02]);
      k.part(G.box(0.42, 0.1, 0.38), M.stoneLight, [0, 1.75, -1.02]);
      k.part(G.cyl(0.06, 0.06, 0.34, 6), M.metal, [0, 1.4, -0.82], [PI / 2, 0, 0]);
      k.part(G.box(0.08, 0.62, 0.05), M.falls, [0, 1.08, -0.66], [0, 0, PI]);
      k.part(G.cyl(0.14, 0.14, 0.012, 8), M.lake, [0, 0.77, -0.64]); // the splash ring where it lands
      for (const x of [-0.88, 0.88]) k.part(G.box(0.14, 1.4, 0.14), M.woodDark, [x, 1.5, 0.15]);
      k.part(G.cyl(0.08, 0.08, 1.8, 6), M.wood, [0, 2.15, 0.15], [0, 0, PI / 2]);
      k.part(G.cyl(0.18, 0.15, 0.25, 8), M.wood, [0.25, 1.5, 0.15]);
      k.part(G.cyl(0.01, 0.01, 0.5, 3), M.rope, [0.25, 1.85, 0.15]);
      break;
    }
    case "stump":
      k.part(G.cyl(0.45, 0.55, 0.5, 9), M.trunk, [0, 0.25, 0]);
      k.part(G.cyl(0.42, 0.42, 0.02, 9), M.woodLight, [0, 0.51, 0]);
      k.part(G.box(0.4, 0.05, 0.05), M.metal, [0.1, 0.62, 0], [0, 0.5, 0.4]);
      break;
    case "log":
      k.part(G.cyl(0.32, 0.32, 1.8, 9), M.trunk, [0, 0.32, 0], [0, 0, PI / 2]);
      for (const x of [-0.91, 0.91]) k.part(G.cyl(0.29, 0.29, 0.02, 9), M.woodLight, [x, 0.32, 0], [0, 0, PI / 2]);
      k.part(G.ico(0.18, 0), M.moss, [0.3, 0.6, 0.05], [0, 0, 0], [2, 0.5, 1.5]);
      break;
    case "signpost":
      k.part(G.box(0.14, 2.0, 0.14), M.woodDark, [0, 1.0, 0]);
      [[0.35, 1.7, 0.4], [-0.3, 1.35, -0.5], [0.3, 1.0, 0.2]].forEach(([x, y, r]) => {
        k.push(0, y, 0, r);
        k.part(G.box(0.9, 0.24, 0.05), M.woodLight, [x, 0, 0.09]);
        k.part(G.box(0.2, 0.2, 0.05), M.woodLight, [x + Math.sign(x) * 0.5, 0, 0.09], [0, 0, PI / 4], [0.8, 0.8, 1]);
        k.pop();
      });
      break;
    case "flowerbed":
      k.part(G.box(2.2, 0.2, 0.9), M.soil, [0, 0.1, 0]);
      for (const z of [-0.47, 0.47]) k.part(G.box(2.3, 0.26, 0.08), M.woodDark, [0, 0.13, z]);
      for (let j = 0; j < 12; j++) flower(k, M, -0.95 + (j % 6) * 0.38, j < 6 ? -0.18 : 0.2, [M.pink, M.petalYellow, M.lilac, M.petalWhite, M.red][(j + i) % 5], 0.35 + (j % 3) * 0.08);
      break;
    case "umbrella":
      k.part(G.cyl(0.04, 0.04, 2.3, 5), M.white, [0, 1.15, 0], [0.1, 0, 0]);
      k.part(G.cone(1.2, 0.5, 8), M.red, [0.11, 2.3, 0], [0.1, 0, 0]);
      k.part(G.cone(0.62, 0.26, 8), M.white, [0.13, 2.45, 0], [0.1, 0, 0]);
      k.part(G.sphere(0.06, 6, 4), M.white, [0.14, 2.6, 0]);
      break;
    case "towel":
      for (let j = 0; j < 5; j++) k.part(G.box(0.2, 0.02, 1.6), j % 2 ? M.blue : M.white, [-0.4 + j * 0.2, 0.02, 0]);
      break;
    case "shell":
      k.part(G.sphere(0.14, 8, 5), M.pink, [0, 0.05, 0], [0, 0, 0], [1, 0.5, 1.2]);
      k.part(G.cone(0.12, 0.25, 6), M.cream, [0.35, 0.06, 0.2], [0, 0, PI / 2]);
      break;
    case "tacklebox":
      k.part(G.box(0.6, 0.3, 0.35), M.red, [0, 0.15, 0]);
      k.part(G.box(0.62, 0.08, 0.37), M.roofRedDark, [0, 0.33, 0]);
      k.part(G.box(0.3, 0.05, 0.05), M.black, [0, 0.4, 0]);
      break;
    case "bucket":
      k.part(G.cyl(0.2, 0.15, 0.32, 10), M.metal, [0, 0.16, 0]);
      k.part(G.torus(0.19, 0.01, 4, 10), M.metal, [0, 0.36, 0], [0, 0, PI / 2]);
      k.part(G.cyl(0.17, 0.17, 0.02, 10), M.lake, [0, 0.28, 0]);
      break;
    case "beehive":
      for (const x of [-0.29, 0.29]) k.part(G.box(0.1, 0.32, 0.57), M.woodDark, [x, 0.14, 0]);
      for (let j = 0; j < 3; j++) {
        k.part(G.box(0.73, 0.22, 0.64), j === 1 ? M.plaster : M.cream, [0, 0.37 + j * 0.235, 0]);
        k.part(G.box(0.22, 0.055, 0.04), M.woodLight, [0, 0.39 + j * 0.235, 0.336]);
      }
      k.part(G.box(0.86, 0.1, 0.76), i % 2 ? M.roofGreen : M.roofHome, [0, 1, 0]);
      k.part(G.box(0.31, 0.05, 0.06), M.woodDark, [0, 0.31, 0.33]);
      k.part(G.box(0.45, 0.055, 0.16), M.woodLight, [0, 0.27, 0.34]);
      break;
    case "carvingBench":
      for (const x of [-0.73, 0.73]) for (const z of [-0.28, 0.28]) {
        k.part(G.box(0.13, 0.89, 0.13), M.woodDark, [x, 0.39, z]);
      }
      k.part(G.box(1.9, 0.14, 0.83), M.woodLight, [0, 0.86, 0]);
      k.part(G.box(1.56, 0.14, 0.1), M.wood, [0, 0.52, -0.28]);
      k.part(G.cyl(0.11, 0.18, 0.65, 7), M.plankDark, [-0.35, 1.02, -0.09], [0, 0.2, PI / 2]);
      k.part(G.box(0.31, 0.04, 0.055), M.metal, [0.46, 0.96, 0.12], [0, -0.55, 0]);
      k.part(G.box(0.16, 0.065, 0.07), M.woodDark, [0.63, 0.98, 0.23], [0, -0.55, 0]);
      break;
    case "woodpile":
      for (let row = 0; row < 3; row++) for (let col = 0; col < 5 - row; col++) {
        const x = (col - (4 - row) / 2) * 0.27, y = 0.12 + row * 0.21;
        k.part(G.cyl(0.128, 0.135, 0.8, 6), M.trunk, [x, y, 0], [PI / 2, 0, 0]);
        k.part(G.cyl(0.1, 0.1, 0.024, 6), M.woodLight, [x, y, 0.402], [PI / 2, 0, 0]);
      }
      break;
    case "cart":
      k.part(G.box(1.2, 0.13, 1.5), M.woodDark, [0, 0.55, -0.31]);
      for (const x of [-0.55, 0.55]) {
        k.part(G.box(0.11, 0.38, 1.5), M.woodLight, [x, 0.72, -0.32]);
        k.part(G.box(0.11, 0.11, 1.13), M.plankDark, [x, 0.46, 0.62], [-0.24, 0, 0]);
      }
      k.part(G.box(1.2, 0.38, 0.1), M.woodLight, [0, 0.72, -1.02]);
      for (const x of [-0.63, 0.63]) {
        k.part(G.torus(0.37, 0.055, 5, 12), M.woodDark, [x, 0.4, -0.29], [0, PI / 2, 0]);
        for (let j = 0; j < 3; j++) k.part(G.box(0.05, 0.7, 0.04), M.woodLight, [x, 0.4, -0.29], [j * PI / 3, 0, 0]);
      }
      k.push(0.06, 0.6, -0.28, -0.1, 0.81);
      prop(k, M, "crate", 1);
      k.pop();
      break;
    case "splitFence":
      for (const x of [-1.52, 1.52]) k.part(G.box(0.17, 1.15, 0.16), M.woodDark, [x, 0.49, 0], [0, 0, x * 0.04]);
      for (const y of [0.37, 0.75]) k.part(G.box(3.12, 0.13, 0.11), M.woodLight, [0, y, 0], [0, 0, (0.55 - y) * 0.13]);
      break;
    case "scarecrow":
      k.part(G.box(0.11, 1.9, 0.11), M.woodDark, [0, 0.9, 0]);
      k.part(G.box(1.54, 0.095, 0.08), M.woodDark, [0, 1.42, 0], [0, 0, -0.12]);
      k.part(G.cyl(0.29, 0.32, 0.63, 7), M.plaster, [0, 1.28, 0]);
      k.part(G.box(0.21, 0.59, 0.12), M.roofHome, [-0.04, 1.28, 0.28], [0, 0, 0.16]);
      k.part(G.box(0.74, 0.19, 0.23), M.plaster, [0, 1.46, 0], [0, 0, -0.12]);
      k.part(G.ico(0.22, 0), M.woodLight, [0, 1.86, 0]);
      k.part(G.cyl(0.42, 0.42, 0.065, 10), M.petalYellow, [0, 1.98, 0], [0.12, 0, -0.16]);
      k.part(G.cyl(0.2, 0.3, 0.16, 9), M.woodLight, [0, 2.08, 0]);
      break;
    case "picnic":
      for (const x of [-0.71, 0.71]) {
        for (const z of [-0.31, 0.31]) k.part(G.box(0.1, 0.79, 0.11), M.woodDark, [x, 0.34, z], [-z, 0, x * 0.11]);
        k.part(G.box(0.1, 0.12, 1.46), M.woodDark, [x, 0.33, 0]);
      }
      for (const z of [-0.25, 0, 0.25]) k.part(G.box(2.1, 0.075, 0.24), M.woodLight, [0, 0.76, z]);
      for (const z of [-0.64, 0.64]) k.part(G.box(1.95, 0.075, 0.24), M.woodLight, [0, 0.44, z]);
      k.part(G.box(0.78, 0.018, 0.66), M.roofRed, [-0.42, 0.81, 0], [0, 0.12, 0]);
      k.part(G.cyl(0.14, 0.115, 0.2, 7), M.cream, [-0.55, 0.92, -0.01]);
      k.part(G.ico(0.15, 0), M.red, [-0.2, 0.94, 0.14], [0.4, 0, 0]);
      break;
    case "campfire":
      k.part(G.cyl(0.45, 0.46, 0.09, 9), M.soil, [0, 0.02, 0]);
      for (let j = 0; j < 8; j++) {
        const a = j * PI / 4;
        k.part(G.dodeca(0.17), j % 3 ? M.stone : M.stoneDark, [Math.cos(a) * 0.44, 0.075, Math.sin(a) * 0.43],
          [0.4, a * 2, 0], [1.1, 0.68, 0.92]);
      }
      for (const ry of [0.43, -0.54]) k.part(G.cyl(0.077, 0.095, 0.58, 6), M.woodDark, [0, 0.095, 0], [0, ry, PI / 2]);
      break;
    case "mossLog":
      k.part(G.cyl(0.25, 0.34, 2.4, 8), M.woodDark, [0, 0.19, 0], [0, 0, PI / 2 - 0.06]);
      k.part(G.cyl(0.25, 0.25, 0.025, 8), M.plankDark, [1.2, 0.26, 0], [0, 0, PI / 2]);
      k.part(G.cyl(0.09, 0.13, 0.63, 6), M.trunk, [-0.48, 0.43, -0.13], [-0.62, 0, 0.55]);
      for (const x of [-0.82, -0.15, 0.53]) {
        k.part(G.ico(1, 0), M.moss, [x, 0.41, 0.1], [0.24, x, 0], [0.48, 0.13, 0.26]);
      }
      k.push(0.6, 0.26, 0.15, 0.3, 0.65);
      mushrooms(k, M, i);
      k.pop();
      break;
    case "haystack":
      k.part(G.cyl(0.95, 1.0, 0.25, 10), M.woodDark, [0, 0.12, 0]);
      k.part(G.cyl(0.88, 0.97, 0.8, 10), M.woodLight, [0, 0.62, 0]);
      k.part(G.cone(0.95, 1.1, 10), M.woodLight, [0, 1.5, 0]);
      k.part(G.torus(0.9, 0.04, 4, 10), M.rope, [0, 1.0, 0], [PI / 2, 0, 0]);
      k.part(G.cyl(0.04, 0.04, 0.9, 4), M.woodDark, [0, 2.35, 0]);
      break;
    case "milestone":
      k.part(G.box(0.62, 0.9, 0.34), M.stoneLight, [0, 0.45, 0]);
      k.part(G.cyl(0.31, 0.31, 0.34, 8), M.stoneLight, [0, 0.9, 0], [PI / 2, 0, 0]);
      k.part(G.box(0.4, 0.08, 0.04), M.stoneDark, [0, 0.72, 0.18]);
      k.part(G.box(0.26, 0.06, 0.04), M.stoneDark, [0, 0.55, 0.18]);
      k.part(G.ico(1, 0), M.moss, [0.12, 0.05, 0.1], [0, 0.5, 0], [0.34, 0.12, 0.26]);
      break;
    case "lookout":
      for (const x of [-1.1, -0.37, 0.37, 1.1]) k.part(G.box(0.12, 1.1, 0.12), M.woodDark, [x, 0.5, 0.55]);
      for (const y of [0.55, 0.98]) k.part(G.box(2.4, 0.1, 0.09), M.woodLight, [0, y, 0.55]);
      for (const x of [-1.1, 1.1]) for (const y of [0.55, 0.98]) k.part(G.box(0.09, 0.1, 1.1), M.woodLight, [x, y, 0]);
      for (let j = 0; j < 3; j++) k.part(G.box(2.3, 0.07, 0.32), M.plank, [0, 0.04, -0.4 + j * 0.34]);
      for (const x of [-0.18, 0.18]) k.part(G.cyl(0.03, 0.03, 1.1, 4), M.metal, [x, 0.6, -0.1], [0.25, 0, x * 2]);
      k.part(G.cyl(0.09, 0.07, 0.5, 6), M.metal, [0, 1.2, -0.2], [PI / 2 - 0.3, 0, 0]);
      k.part(G.cyl(0.105, 0.105, 0.06, 6), M.steelLight, [0, 1.07, 0.02], [PI / 2 - 0.3, 0, 0]);
      break;
    case "ruins":
      for (let row = 0; row < 3; row++) for (let col = 0; col < 4 - row; col++) {
        const x = (col - 1.5) * 0.59 + row * 0.17, y = 0.17 + row * 0.32;
        k.part(G.box(0.61, 0.32, 0.48), [M.stone, M.stoneDark, M.stoneLight][(row + col) % 3], [x, y, -0.1], [0.04, col * 0.06, -row * 0.07]);
      }
      k.part(G.dodeca(0.44), M.stoneDark, [1.0, 0.06, 0.26], [0.82, 0.6, 0.22], [0.86, 0.58, 0.72]);
      k.part(G.ico(1, 0), M.moss, [-0.52, 0.92, -0.1], [0, 0.6, 0], [0.62, 0.11, 0.31]);
      k.part(G.ico(1, 0), M.leaf[2], [-0.86, 0.44, 0.17], [-0.15, 0.4, 0.32], [0.28, 0.43, 0.24]);
      break;
  }
}

// ---------------------------------------------------------------------------------------------
// Architecture
// ---------------------------------------------------------------------------------------------
function windowUnit(k, M, x, y, z, ry, shutter, flowers) {
  k.push(x, y, z, ry);
  k.part(G.box(1.15, 1.05, 0.12), M.white, [0, 0, 0]);
  k.part(G.box(0.92, 0.82, 0.06), M.window, [0, 0, 0.05]);
  k.part(G.box(0.06, 0.82, 0.08), M.white, [0, 0, 0.07]);
  k.part(G.box(0.92, 0.06, 0.08), M.white, [0, 0, 0.07]);
  for (const sx of [-0.78, 0.78]) {
    k.part(G.box(0.4, 1.0, 0.06), shutter, [sx, 0, 0.04]);
    for (let j = 0; j < 4; j++) k.part(G.box(0.32, 0.04, 0.04), shutter, [sx, -0.33 + j * 0.22, 0.09], [0.4, 0, 0]);
  }
  k.part(G.box(1.25, 0.08, 0.22), M.woodLight, [0, -0.56, 0.1]);
  if (flowers) {
    k.part(G.box(1.1, 0.24, 0.26), M.woodDark, [0, -0.72, 0.2]);
    for (let j = 0; j < 6; j++) {
      k.part(G.ico(0.1, 0), M.leafStill, [-0.45 + j * 0.18, -0.56, 0.2]);
      k.part(G.sphere(0.07, 6, 4), [M.pink, M.red, M.petalYellow][j % 3], [-0.45 + j * 0.18, -0.5, 0.27]);
    }
  }
  k.pop();
}

export function building(k, M, b) {
  const { w, d, h } = b;
  const wallMat = new THREE.MeshStandardMaterial({ color: b.wall, roughness: 0.95, flatShading: true });
  const roofA = b.id === "home" ? M.roofRed : M.roofGreen, roofB = b.id === "home" ? M.roofRedDark : M.roofGreenDark;
  const shutter = b.id === "home" ? M.leafStill : M.blue;
  const base = 0.4;
  k.push(b.x, 0, b.z);
  // Foundation with chunky stones
  k.part(G.box(w + 0.35, base, d + 0.35), M.stoneDark, [0, base / 2, 0]);
  for (let j = 0; j < Math.floor(w / 0.7); j++) k.part(G.box(0.55, 0.26, 0.1), j % 2 ? M.stone : M.stoneLight, [-w / 2 + 0.4 + j * 0.7, 0.2, d / 2 + 0.2]);
  // Walls + timber frame
  k.part(G.box(w, h, d), wallMat, [0, base + h / 2, 0]);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.part(G.box(0.24, h, 0.24), M.woodDark, [x * w / 2, base + h / 2, z * d / 2]);
  for (const z of [-1, 1]) for (const y of [base + 0.1, base + h - 0.1, base + h * 0.52]) k.part(G.box(w + 0.1, 0.16, 0.1), M.woodDark, [0, y, z * (d / 2 + 0.03)]);
  for (const x of [-1, 1]) {
    k.part(G.box(0.1, 0.16, d + 0.1), M.woodDark, [x * (w / 2 + 0.03), base + h - 0.1, 0]);
    k.part(G.box(0.1, 0.16, Math.hypot(d, h) * 0.95), M.woodDark, [x * (w / 2 + 0.04), base + h / 2, 0], [Math.atan2(h, d), 0, 0]);
  }
  // Roof: gable prism (wall-coloured gables) covered by stepped tile rows, ridge beam and eaves.
  const half = d / 2 + 0.6, rh = d * 0.46, len = w + 0.9;
  const shape = new THREE.Shape([new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0), new THREE.Vector2(0, rh)]);
  const prism = new THREE.ExtrudeGeometry(shape, { depth: len - 0.2, bevelEnabled: false }).translate(0, 0, -(len - 0.2) / 2);
  k.part(prism, wallMat, [0, base + h, 0], [0, PI / 2, 0]);
  const slope = Math.atan2(rh, half), slopeLen = Math.hypot(half, rh), rows = 6;
  for (const s of [1, -1]) for (let r = 0; r < rows; r++) {
    const t = (r + 0.5) / rows, lift = 0.06 + r * 0.025;
    k.part(G.box(len, 0.09, (slopeLen / rows) * 1.12), r % 2 ? roofB : roofA,
      [0, base + h + rh * (1 - t) + lift * Math.cos(slope), s * (half * t + lift * Math.sin(slope))], [s * slope, 0, 0]);
  }
  k.part(G.box(len + 0.1, 0.22, 0.3), roofB, [0, base + h + rh + 0.1, 0]);
  for (const x of [-1, 1]) k.part(G.sphere(0.28, 10, 8), M.white, [x * (w / 2 + 0.46), base + h + rh * 0.42, 0], [0, 0, 0], [0.2, 1, 1]);
  // Door with frame, knob, step
  k.part(G.box(1.35, 2.15, 0.14), M.woodDark, [0, base + 1.07, d / 2 + 0.04]);
  k.part(G.box(1.05, 1.9, 0.1), M.wood, [0, base + 0.95, d / 2 + 0.09]);
  for (let j = 0; j < 3; j++) k.part(G.box(0.9, 0.05, 0.04), M.woodDark, [0, base + 0.4 + j * 0.55, d / 2 + 0.15]);
  k.part(G.sphere(0.06, 6, 4), M.yellow, [0.35, base + 0.95, d / 2 + 0.17]);
  k.part(G.box(1.7, 0.2, 0.7), M.stoneLight, [0, 0.1, d / 2 + 0.5]);
  // Windows (front + sides)
  for (const x of [-w / 3.2, w / 3.2]) windowUnit(k, M, x, base + 1.65, d / 2 + 0.06, 0, shutter, true);
  for (const s of [-1, 1]) windowUnit(k, M, s * (w / 2 + 0.06), base + 1.65, 0, s * PI / 2, shutter, false);
  if (b.id === "home") {
    // Chimney with cap, porch lantern hook, woodpile
    k.part(G.box(0.8, 2.0, 0.8), M.stone, [-w / 4, base + h + 1.1, -0.7]);
    k.part(G.box(0.95, 0.18, 0.95), M.stoneDark, [-w / 4, base + h + 2.15, -0.7]);
    for (let j = 0; j < 6; j++) k.part(G.cyl(0.16, 0.16, 0.9, 7), M.trunk, [w / 2 + 0.45, 0.18 + Math.floor(j / 3) * 0.3, -1.3 + (j % 3) * 0.33 + (j >= 3 ? 0.16 : 0)], [PI / 2, 0, 0]);
  } else {
    // Striped awning on brackets, a big fish weathervane on the ridge, counter with the day's catch
    for (let j = 0; j < 8; j++) k.part(G.box(w / 8, 0.08, 1.3), j % 2 ? M.cream : M.roofGreen, [-w / 2 + w / 16 + (j * w) / 8, base + 2.55, d / 2 + 0.6], [0.38, 0, 0]);
    for (let j = 0; j < 8; j++) k.part(G.cone(w / 16, 0.22, 3), j % 2 ? M.cream : M.roofGreen, [-w / 2 + w / 16 + (j * w) / 8, base + 2.18, d / 2 + 1.22], [PI, 0, 0]);
    for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) k.part(G.box(0.08, 0.08, 1.2), M.woodDark, [x, base + 2.4, d / 2 + 0.55], [0.4, 0, 0]);
    const vy = base + h + rh + 0.2;
    k.part(G.cyl(0.05, 0.06, 1.3, 6), M.metal, [0, vy + 0.6, 0]);
    k.part(G.sphere(0.45, 12, 8), M.yellow, [0.1, vy + 1.35, 0], [0, 0, 0], [2.1, 0.95, 0.4]);
    k.part(G.cone(0.42, 0.7, 4), M.yellow, [-1.15, vy + 1.35, 0], [0, 0, PI / 2], [1, 1, 0.4]);
    k.part(G.cone(0.18, 0.4, 3), M.orange, [0.1, vy + 1.85, 0], [0, 0, -0.3], [1.2, 1, 0.4]);
    for (const z of [-0.19, 0.19]) k.part(G.sphere(0.08, 8, 6), M.black, [0.8, vy + 1.45, z]);
    k.part(G.box(0.7, 0.05, 0.05), M.metal, [0, vy + 0.85, 0]);
    k.part(G.box(0.05, 0.05, 0.7), M.metal, [0, vy + 0.85, 0]);
    // Counter with fish on ice (the shopkeeper stands behind it, against the wall)
    const cx = -w / 2 + 1.5, cz = d / 2 + 1.3;
    k.part(G.box(2.2, 0.9, 0.7), M.wood, [cx, 0.45, cz]);
    for (let j = 0; j < 3; j++) k.part(G.box(2.24, 0.06, 0.74), M.woodDark, [cx, 0.15 + j * 0.3, cz]);
    k.part(G.box(2.1, 0.08, 0.62), M.petalWhite, [cx, 0.93, cz]);
    for (let j = 0; j < 4; j++) {
      k.part(G.sphere(0.13, 8, 5), [M.blue, M.orange, M.stoneLight, M.leafStill][j], [cx - 0.75 + j * 0.5, 1.01, cz], [0, 0.3, 0], [2.2, 0.55, 0.8]);
      k.part(G.cone(0.1, 0.18, 3), [M.blue, M.orange, M.stoneLight, M.leafStill][j], [cx - 1.1 + j * 0.5, 1.01, cz - 0.03], [0, 0.3, PI / 2]);
    }
    k.part(G.box(0.35, 0.3, 0.25), M.metal, [cx + 0.85, 1.12, cz - 0.1]); // cash box
  }
  k.pop();
}

export function wallboardFrame(k, M, wb) {
  k.push(wb.x, 0, wb.z);
  for (const x of [-wb.w / 2 - 0.05, wb.w / 2 + 0.05]) k.part(G.box(0.24, 3.4, 0.24), M.woodDark, [x, 1.7, 0]);
  k.part(G.box(wb.w + 0.2, 2.5, 0.16), M.wood, [0, 1.95, 0]);
  k.part(G.box(wb.w + 0.4, 0.14, 0.28), M.woodDark, [0, 0.66, 0.05]);
  // Little gable roof over the board
  k.part(G.box(wb.w + 0.9, 0.08, 0.75), M.roofRed, [0, 3.4, 0.25], [0.5, 0, 0]);
  k.part(G.box(wb.w + 0.9, 0.08, 0.75), M.roofRedDark, [0, 3.4, -0.25], [-0.5, 0, 0]);
  k.part(G.box(wb.w + 0.95, 0.12, 0.12), M.woodDark, [0, 3.58, 0]);
  // Lantern on the left post
  k.part(G.box(0.2, 0.28, 0.2), M.lampGlass, [-wb.w / 2 - 0.05, 2.6, 0.25]);
  k.pop();
}

export function boardPapers(k, M) {
  const sheets = [
    [-1.72, 2.45, -0.15, M.cream], [1.73, 2.53, 0.1, M.petalWhite],
    [-1.55, 1.49, 0.1, M.plaster], [1.59, 1.57, -0.16, M.sand],
    [-0.73, 1.13, -0.08, M.petalWhite], [0.7, 1.11, 0.06, M.cream],
  ];
  for (const [x, y, angle, paper] of sheets) {
    k.push(x, y, 0.105, 0, 1, 0, angle);
    k.part(G.box(0.37, 0.48, 0.03), paper);
    k.part(G.box(0.12, 0.04, 0.036), M.terracotta, [0.01, 0.20, 0.01]);
    for (let j = 0; j < 3; j++) k.part(G.box(0.23 - j * 0.028, 0.016, 0.033), M.wood, [0, 0.09 - j * 0.07, 0.013]);
    k.pop();
  }
}

export function lampPost(k, M) {
  k.part(G.cyl(0.22, 0.28, 0.25, 8), M.stoneDark, [0, 0.12, 0]);
  k.part(G.cyl(0.07, 0.09, 2.6, 7), M.woodDark, [0, 1.4, 0]);
  k.part(G.box(0.7, 0.08, 0.08), M.woodDark, [0.3, 2.65, 0]);
  k.part(G.box(0.08, 0.3, 0.08), M.woodDark, [0.06, 2.5, 0], [0, 0, -0.7]);
  k.part(G.cyl(0.01, 0.01, 0.2, 3), M.metal, [0.58, 2.52, 0]);
  k.part(G.cone(0.2, 0.18, 4), M.black, [0.58, 2.38, 0], [0, PI / 4, 0]);
  k.part(G.box(0.24, 0.3, 0.24), M.lampGlass, [0.58, 2.15, 0]);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.part(G.box(0.03, 0.32, 0.03), M.black, [0.58 + x * 0.12, 2.15, z * 0.12]);
  k.part(G.box(0.26, 0.04, 0.26), M.black, [0.58, 1.99, 0]);
}

export function walkway(k, M, w, withRails) {
  const along = w.maxZ - w.minZ > w.maxX - w.minX ? "z" : "x";
  const len = along === "z" ? w.maxZ - w.minZ : w.maxX - w.minX;
  const width = along === "z" ? w.maxX - w.minX : w.maxZ - w.minZ;
  const cx = (w.minX + w.maxX) / 2, cz = (w.minZ + w.maxZ) / 2;
  k.push(cx, 0, cz, along === "z" ? 0 : PI / 2);
  const n = Math.round(len / 0.42);
  for (let j = 0; j < n; j++) k.part(G.box(width, 0.1, 0.36), j % 3 ? M.plank : M.plankDark, [((j * 7) % 3 - 1) * 0.02, 0.14, -len / 2 + 0.21 + j * (len / n)], [0, ((j * 5) % 3 - 1) * 0.015, 0]);
  for (const s of [-1, 1]) k.part(G.box(0.1, 0.16, len), M.woodDark, [s * (width / 2 - 0.06), 0.05, 0]);
  const posts = Math.max(2, Math.round(len / 2) + 1);
  for (let j = 0; j < posts; j++) for (const s of [-1, 1]) {
    const z = -len / 2 + 0.15 + (j * (len - 0.3)) / (posts - 1);
    k.part(G.cyl(0.13, 0.15, withRails ? 2.3 : 1.5, 7), M.woodDark, [s * (width / 2 + 0.05), withRails ? 0.05 : -0.4, z]);
    if (withRails && j < posts - 1) k.part(G.cyl(0.025, 0.025, (len - 0.3) / (posts - 1), 4), M.rope, [s * (width / 2 + 0.05), 0.95, z + (len - 0.3) / (posts - 1) / 2], [PI / 2, 0, 0]);
  }
  k.pop();
}

/**
 * The old storm pier: the same planks as a walkway, but weathered, crooked and patched, with split and missing
 * planks along the edges, leaning posts (one snapped off), a sagging rope rail and a broken-off end.
 */
export function brokenPier(k, M, w) {
  const len = w.maxZ - w.minZ, width = w.maxX - w.minX;
  const cx = (w.minX + w.maxX) / 2, cz = (w.minZ + w.maxZ) / 2;
  k.push(cx, 0, cz, 0);
  const n = Math.round(len / 0.42);
  for (let j = 0; j < n; j++) {
    const z = -len / 2 + 0.21 + j * (len / n), h = (j * 37) % 11;
    const tilt = ((j * 5) % 3 - 1) * 0.05, dip = ((j * 7) % 4) * 0.015;
    if (h === 3) { // split plank: only half of it is left
      k.part(G.box(width * 0.55, 0.1, 0.36), M.plankDark, [-width * 0.22, 0.12 - dip, z], [0.04, tilt, 0.03]);
      continue;
    }
    if (h === 7) { // a patch nailed over a gap, crosswise
      k.part(G.box(width * 0.9, 0.08, 0.3), M.woodLight, [0.05, 0.12, z], [0, 0.18, 0]);
      continue;
    }
    k.part(G.box(width - (h === 5 ? 0.5 : 0), 0.1, 0.36), j % 3 ? M.plank : M.plankDark, [(h === 5 ? 0.25 : ((j * 7) % 3 - 1) * 0.04), 0.13 - dip, z], [0, tilt, ((j * 3) % 3 - 1) * 0.025]);
  }
  for (const s of [-1, 1]) k.part(G.box(0.1, 0.16, len), M.woodDark, [s * (width / 2 - 0.06), 0.03, 0], [0, 0, s * 0.03]);
  const posts = Math.round(len / 2) + 1;
  for (let j = 0; j < posts; j++) for (const s of [-1, 1]) {
    const z = -len / 2 + 0.15 + (j * (len - 0.3)) / (posts - 1), lean = ((j * 13 + (s > 0 ? 5 : 0)) % 5 - 2) * 0.07;
    const snapped = j === 3 && s > 0;
    k.part(G.cyl(0.13, 0.16, snapped ? 1.2 : 2.1, 6), M.woodDark, [s * (width / 2 + 0.06), snapped ? -0.3 : 0, z], [lean, 0, s * lean]);
    if (!snapped && j < posts - 1 && !(j === 2 && s > 0)) {
      const seg = (len - 0.3) / (posts - 1);
      k.part(G.cyl(0.025, 0.025, seg, 4), M.rope, [s * (width / 2 + 0.06), 0.8 - (j % 2) * 0.1, z + seg / 2], [PI / 2 + 0.05, 0, 0]);
    }
  }
  // Broken-off end: two jagged planks and a post sticking out of the water.
  k.part(G.box(0.8, 0.08, 0.36), M.plankDark, [0.6, 0.02, len / 2 + 0.3], [0.2, 0.3, -0.25]);
  k.part(G.box(0.6, 0.08, 0.3), M.plank, [-0.5, -0.05, len / 2 + 0.55], [-0.15, -0.4, 0.2]);
  k.part(G.cyl(0.12, 0.14, 1.6, 6), M.woodDark, [0.3, -0.5, len / 2 + 1.3], [0.3, 0, -0.2]);
  k.pop();
}

export function fenceLine(k, M, [x1, z1], [x2, z2]) {
  const len = Math.hypot(x2 - x1, z2 - z1), n = Math.ceil(len / 2);
  const ry = -Math.atan2(z2 - z1, x2 - x1);
  k.push((x1 + x2) / 2, 0, (z1 + z2) / 2, ry);
  for (let j = 0; j <= n; j++) k.part(G.box(0.14, 1.0, 0.14), M.woodDark, [-len / 2 + (j * len) / n, 0.5, 0]);
  for (const y of [0.4, 0.78]) k.part(G.box(len, 0.1, 0.06), M.wood, [0, y, 0]);
  k.pop();
}

/** Construction barricades along a line with cones, sandbags and a plank pile near the gate. */
export function barrierLine(k, M, [x1, z1], [x2, z2], gate) {
  const len = Math.hypot(x2 - x1, z2 - z1), n = Math.ceil(len / 2.7);
  const dx = (x2 - x1) / len, dz = (z2 - z1) / len, ry = -Math.atan2(dz, dx);
  for (let j = 0; j < n; j++) {
    const t = (j + 0.5) * (len / n);
    const x = x1 + dx * t, z = z1 + dz * t;
    k.push(x, 0, z, ry);
    for (const sx of [-1.05, 1.05]) for (const s of [-1, 1]) k.part(G.box(0.08, 1.15, 0.08), M.woodLight, [sx, 0.55, s * 0.14], [s * 0.26, 0, 0]);
    k.part(G.box(2.35, 0.36, 0.07), M.barrier, [0, 0.95, 0]);
    k.part(G.box(2.35, 0.26, 0.07), M.barrier, [0, 0.5, 0]);
    if (j % 2) {
      k.part(G.cone(0.24, 0.62, 8), M.cone, [0, 0.33, 0.65]);
      k.part(G.cyl(0.14, 0.17, 0.1, 8), M.white, [0, 0.4, 0.65]);
      k.part(G.box(0.5, 0.05, 0.5), M.cone, [0, 0.025, 0.65]);
    }
    k.pop();
  }
  // Worksite clutter by the gate (on the unlocked side of the line)
  k.push(gate.x, 0, gate.z, ry);
  for (let j = 0; j < 5; j++) k.part(G.box(2.2, 0.1, 0.3), j % 2 ? M.plank : M.plankDark, [0.4, 0.06 + Math.floor(j / 2) * 0.1, 1.3 + (j % 2) * 0.32], [0, 0.05 * j, 0]);
  for (let j = 0; j < 5; j++) k.part(G.sphere(0.26, 8, 5), M.sandWet, [-1.6 + (j % 3) * 0.5, 0.15 + Math.floor(j / 3) * 0.25, -1.2 + (j >= 3 ? 0.25 : 0)], [0, j, 0], [1.3, 0.55, 0.8]);
  k.pop();
}

// ---------------------------------------------------------------------------------------------
// Dynamic models (individual meshes, animated each frame)
// ---------------------------------------------------------------------------------------------
function mesh(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = null) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  if (s) m.scale.set(...s);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function makeBoat(M, scale = 1) {
  const g = new THREE.Group();
  const k = new Kit(new GroupSink(g));
  const outline = [[-1.1, -2.3], [1.1, -2.3], [1.15, 1.2], [0, 3.0], [-1.15, 1.2]];
  const hullGeo = (sc, h) => {
    const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x * sc, -z * sc)));
    return new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).rotateX(-PI / 2);
  };
  k.part(hullGeo(1, 0.8), M.boatHull, [0, -0.3, 0]);
  k.part(hullGeo(1.03, 0.14), M.boatTrim, [0, 0.2, 0]);
  k.part(hullGeo(1.04, 0.08), M.woodDark, [0, 0.48, 0]);
  k.part(hullGeo(0.86, 0.06), M.plank, [0, 0.47, 0]);
  for (let j = 0; j < 6; j++) k.part(G.box(1.8, 0.02, 0.04), M.plankDark, [0, 0.535, -1.8 + j * 0.75]);
  k.part(G.box(2.0, 0.1, 0.4), M.woodLight, [0, 0.75, -0.9]);
  k.part(G.box(1.6, 0.1, 0.4), M.woodLight, [0, 0.75, 1.1]);
  k.part(G.cyl(0.08, 0.08, 3.6, 6), M.woodDark, [0, 2.2, -0.5]);
  k.part(G.cyl(0.04, 0.04, 2.0, 5), M.woodDark, [0, 1.25, 0.45], [PI / 2, 0, 0]);
  const sail = new THREE.BufferGeometry();
  sail.setAttribute("position", new THREE.Float32BufferAttribute([0, 1.3, -0.45, 0, 3.9, -0.45, 0, 1.3, 1.4], 3));
  sail.computeVertexNormals();
  k.part(sail, M.sail, [0.05, 0, 0]);
  for (const s of [-1, 1]) k.part(G.box(0.08, 0.06, 2.2), M.woodLight, [s * 0.8, 0.62, -0.1], [0, s * 0.12, 0]);
  k.part(G.torus(0.22, 0.06, 5, 10), M.rope, [-0.55, 0.58, -1.7], [PI / 2, 0, 0]);
  k.part(G.box(0.5, 0.4, 0.4), M.woodLight, [0.55, 0.72, -1.6]);
  k.part(G.box(0.2, 0.26, 0.2), M.lampGlass, [0, 3.3, -0.35]);
  g.scale.setScalar(scale);
  return g;
}

/**
 * The Ironhull Trawler: a steel storm boat with a wheelhouse, fenders and a harpoon gun on the bow (shown once
 * bought). Bow = +z; the deck top is at y = TRAWLER_DECK (unscaled). userData: { harpoonGun, lights }.
 */
export const TRAWLER_DECK = 0.96;
export function makeTrawler(M, scale = 1) {
  const g = new THREE.Group();
  const k = new Kit(new GroupSink(g));
  const outline = [[-1.9, -5.4], [1.9, -5.4], [2.15, -3], [2.15, 3.2], [1.25, 5.6], [0, 6.9], [-1.25, 5.6], [-2.15, 3.2], [-2.15, -3]];
  const shapeOf = sc => new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x * sc, -z * sc)));
  const hullGeo = (sc, h, hole = 0) => {
    const shape = shapeOf(sc);
    if (hole) shape.holes.push(new THREE.Path(outline.map(([x, z]) => new THREE.Vector2(x * hole, -z * hole)).reverse()));
    return new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).rotateX(-PI / 2);
  };
  k.part(hullGeo(0.96, 1.0), M.steelDark, [0, -1.25, 0]); // keel / waterline
  k.part(hullGeo(1, 1.2), M.steel, [0, -0.3, 0]); // red steel hull
  k.part(hullGeo(1.012, 0.12), M.steelLight, [0, 0.52, 0]); // white band
  k.part(hullGeo(1.015, 0.08), M.steelDark, [0, -0.32, 0]); // boot top
  k.part(hullGeo(1.0, 0.42, 0.9), M.steel, [0, 0.9, 0]); // bulwark
  k.part(hullGeo(1.02, 0.07, 0.88), M.steelLight, [0, 1.3, 0]); // capping rail
  k.part(hullGeo(0.92, 0.06), M.deckSteel, [0, 0.9, 0]); // deck
  for (let j = 0; j < 9; j++) k.part(G.box(3.4, 0.015, 0.05), M.steelDark, [0, 0.965, -2.2 + j * 0.85]);
  // Reinforcing ribs and tyre fenders along both sides.
  for (const sx of [-1, 1]) {
    for (let j = 0; j < 6; j++) k.part(G.box(0.07, 1.25, 0.12), M.steel, [sx * 2.17, 0.3, -4.2 + j * 1.5]);
    for (const z of [-2.4, -0.2, 2]) k.part(G.torus(0.26, 0.11, 6, 10), M.tyre, [sx * 2.28, 0.25, z], [0, PI / 2, 0]);
  }
  // Wheelhouse with a window band, roof, mast, radar and lamps.
  k.part(G.box(2.2, 1.75, 2.0), M.steelLight, [0, 0.96 + 0.875, -3.6]);
  k.part(G.box(2.24, 0.55, 2.04), M.window, [0, 2.2, -3.6]);
  for (const x of [-0.55, 0, 0.55]) k.part(G.box(0.06, 0.57, 2.06), M.steelLight, [x, 2.2, -3.6]);
  k.part(G.box(2.5, 0.14, 2.3), M.steel, [0, 2.78, -3.6]);
  k.part(G.box(0.7, 1.1, 0.06), M.steelDark, [0.55, 1.5, -2.58]); // door
  k.part(G.torus(0.26, 0.07, 6, 12), M.red, [-0.55, 1.5, -2.55]); // life ring
  k.part(G.torus(0.26, 0.072, 2, 4), M.white, [-0.55, 1.5, -2.54], [0, 0, PI / 4]);
  k.part(G.cyl(0.06, 0.07, 2.4, 6), M.steelDark, [0, 4.0, -3.9]);
  k.part(G.box(1.3, 0.08, 0.14), M.steelDark, [0, 4.6, -3.9]);
  k.part(G.box(0.9, 0.12, 0.26), M.steelLight, [0, 3.35, -3.9]); // radar
  k.part(G.cyl(0.32, 0.36, 1.4, 8), M.steel, [0, 3.2, -5.0]); // funnel
  k.part(G.cyl(0.33, 0.33, 0.3, 8), M.steelDark, [0, 3.95, -5.0]);
  // Bow: anchor winch and bollards.
  k.part(G.cyl(0.22, 0.22, 0.9, 8), M.steelDark, [0, 1.2, 4.4], [0, 0, PI / 2]);
  for (const sx of [-1, 1]) k.part(G.cyl(0.12, 0.14, 0.35, 6), M.steelDark, [sx * 1.4, 1.14, 3.6]);
  // Stern: a winch drum, net and crates behind the wheelhouse.
  k.part(G.box(0.7, 0.5, 0.6), M.woodDark, [1.55, 1.2, -1.9]);
  k.part(G.torus(0.3, 0.1, 5, 10), M.rope, [-1.55, 1.02, -2.0], [PI / 2, 0, 0]);
  const lights = [];
  for (const [x, y, z] of [[0.62, 4.62, -3.9], [-0.62, 4.62, -3.9], [0, 1.55, 6.2]]) {
    const l = new THREE.Mesh(G.box(0.16, 0.2, 0.16), M.lampGlass);
    l.position.set(x, y, z);
    g.add(l);
    lights.push(l);
  }
  k.part(G.cyl(0.03, 0.03, 0.4, 4), M.steelDark, [0, 1.35, 6.2]);
  // Harpoon gun on a swivel at the bow.
  const gun = new THREE.Group();
  const gk = new Kit(new GroupSink(gun));
  gk.part(G.cyl(0.2, 0.3, 0.5, 8), M.steelDark, [0, 0.25, 0]);
  gk.part(G.box(0.36, 0.24, 0.5), M.steelDark, [0, 0.6, 0]);
  gk.part(G.cyl(0.08, 0.1, 1.3, 8), M.steelDark, [0, 0.72, 0.5], [PI / 2, 0, 0]);
  gk.part(G.cone(0.1, 0.3, 4), M.metal, [0, 0.72, 1.3], [PI / 2, 0, 0]);
  gk.part(G.box(0.05, 0.3, 0.05), M.steelDark, [0, 0.45, -0.35], [0.4, 0, 0]);
  gk.part(G.torus(0.14, 0.05, 5, 10), M.rope, [0.28, 0.5, -0.05], [0, PI / 2, 0]);
  gun.position.set(0, TRAWLER_DECK, 5.3);
  gun.visible = false;
  g.add(gun);
  g.userData = { harpoonGun: gun, lights };
  g.scale.setScalar(scale);
  return g;
}

/** A hand-thrown harpoon (+y along the shaft like the rod); `tail` is where the rope starts. */
export function makeHarpoon(M) {
  const g = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: "#8a9096", roughness: 0.4, metalness: 0.5, flatShading: true });
  g.add(mesh(G.cyl(0.035, 0.04, 2.0, 6), M.woodDark, 0, 0.8, 0));
  g.add(mesh(G.cyl(0.05, 0.05, 0.12, 6), iron, 0, 1.8, 0));
  g.add(mesh(G.cone(0.07, 0.34, 4), iron, 0, 2.0, 0));
  for (const s of [-1, 1]) g.add(mesh(G.box(0.02, 0.18, 0.02), iron, s * 0.06, 1.88, 0, 0, 0, s * 0.6));
  g.add(mesh(G.torus(0.06, 0.02, 4, 8), M.rope, 0, -0.15, 0));
  const tail = new THREE.Object3D();
  tail.position.y = -0.18;
  g.add(tail);
  g.userData.tail = tail;
  return g;
}

/** A giant for the harpoon round: a low-poly whale (head = +x, about 6 units long) coloured from its portrait art. */
export function makeGiant(art) {
  const g = new THREE.Group();
  const mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, flatShading: true });
  const body = mat(art.color), fin = mat(art.fin), belly = mat(art.belly), eyeMat = mat("#15130f");
  const add = (...a) => g.add(mesh(...a));
  if (art.shape === "kraken") {
    const k = makeHeldFish(art);
    k.scale.setScalar(9);
    k.position.y = -0.4;
    g.add(k);
    return g;
  }
  const box = !!art.boxHead;
  add(G.sphere(1, 12, 8), body, -0.2, 0, 0, 0, 0, 0, [3.0, 0.78, 0.95]);
  if (box) add(G.sphere(1, 14, 10), body, 1.7, 0.08, 0, 0, 0, 0, [1.3, 0.74, 0.86]); // a blunt, rounded block of a head
  else add(G.sphere(0.9, 10, 8), body, 1.6, -0.05, 0, 0, 0, 0, [1.3, 0.8, 0.9]);
  add(G.sphere(0.95, 10, 6), belly, 0.4, -0.35, 0, 0, 0, 0, [2.6, 0.45, 0.8]);
  // Tail stock and fluke.
  add(G.cone(0.55, 1.8, 8), body, -3.6, 0.05, 0, 0, 0, PI / 2, [1, 1, 0.8]);
  add(G.sphere(0.3, 8, 6), body, -4.35, 0.07, 0, 0, 0, 0, [1.5, 0.75, 0.7]); // the wrist the two flukes grow from
  for (const s of [-1, 1]) add(G.sphere(0.6, 6, 4), fin, -4.65, 0.1, s * 0.62, 0, s * 0.5, 0, [0.7, 0.12, 1.3]);
  // Dorsal fin: a tall blade for the orca, a small hump for the others.
  const tall = art.dorsal === "tall";
  add(G.cone(tall ? 0.45 : 0.3, tall ? 1.8 : 0.5, 4), fin, tall ? -0.2 : -1.2, tall ? 1.4 : 0.8, 0, 0, 0, tall ? 0.15 : 0.5, [1, 1, 0.25]);
  const fl = art.flippers ? 2.2 : 0.9;
  for (const s of [-1, 1]) add(G.sphere(0.5, 6, 4), art.flippers ? belly : fin, 0.8, -0.45, s * (0.8 + fl * 0.35), 0, s * 0.6, 0, [fl * 0.6, 0.1, 0.35 + fl * 0.3]);
  if (art.orca) { for (const s of [-1, 1]) add(G.sphere(0.34, 8, 6), belly, 1.9, 0.25, s * 0.66, 0, 0, 0, [1.3, 0.6, 0.4]); add(G.sphere(0.5, 8, 6), mat("#9aa0a6"), -0.8, 0.62, 0, 0, 0, 0, [1.2, 0.3, 0.7]); }
  if (art.tusk) add(G.cone(0.07, 2.4, 5), mat("#efe6cc"), 3.3, 0.05, 0, 0, 0, -PI / 2);
  if (art.grooves) for (let i = 0; i < 4; i++) add(G.box(1.6, 0.03, 0.05), fin, 1.3, -0.62, -0.3 + i * 0.2);
  for (const s of [-1, 1]) add(G.sphere(box ? 0.07 : 0.09, 6, 4), eyeMat, box ? 1.3 : 1.6, box ? -0.05 : 0.02, s * (box ? 0.68 : 0.7));
  return g;
}

/** A small caught-fish mesh coloured like the species (held up when celebrating). */
/** The held-up catch (and trophy): a tiny low-poly model per body type, coloured from art.color / art.fin. Head = +x. */
export function makeHeldFish(art) {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: art.color, roughness: 0.69, flatShading: true });
  const fin = new THREE.MeshStandardMaterial({ color: art.fin, roughness: 0.76, flatShading: true });
  const limb = art.limb ? new THREE.MeshStandardMaterial({ color: art.limb, roughness: 0.70, flatShading: true }) : body;
  const eyeMat = new THREE.MeshStandardMaterial({ color: "#1d1a18" });
  const eye = (x, y, z = 0.08, r = 0.035) => { g.add(mesh(G.sphere(r, 6, 4), eyeMat, x, y, z)); g.add(mesh(G.sphere(r, 6, 4), eyeMat, x, y, -z)); };
  const add = (...a) => g.add(mesh(...a));
  switch (art.portrait ?? art.shape) {
    case "ramshorn": {
      add(G.sphere(0.23, 10, 7), body, -0.07, 0.13, 0, 0, 0, 0, [1, 0.95, 0.58]);
      add(G.torus(0.12, 0.018, 4, 10), fin, -0.07, 0.14, 0.117);
      add(G.sphere(0.22, 8, 5), fin, 0.03, -0.075, 0, 0, 0, 0, [1.75, 0.23, 0.5]);
      for (const z of [-0.05, 0.05]) add(G.cyl(0.014, 0.016, 0.18, 5), fin, 0.27, 0.03, z, 0, 0, -0.45);
      eye(0.31, 0.105, 0.05, 0.018);
      break;
    }
    case "pearlMussel": {
      add(G.sphere(0.24, 10, 7), body, 0, 0.025, 0, 0, 0, -0.12, [1.55, 0.6, 0.65]);
      add(G.sphere(0.22, 10, 6), fin, 0, -0.04, 0, 0, 0, -0.12, [1.57, 0.36, 0.68]);
      break;
    }
    case "seahorse": {
      add(G.sphere(0.18, 8, 7), body, 0, 0.04, 0, 0, 0, -0.24, [0.58, 1.26, 0.48]);
      add(G.sphere(0.12, 8, 6), body, 0.07, 0.23, 0);
      add(G.cyl(0.027, 0.05, 0.18, 6), fin, 0.19, 0.21, 0, 0, 0, -PI / 2);
      add(G.sphere(0.11, 6, 5), fin, -0.095, 0.08, 0, 0, 0, 0.25, [1.2, 0.65, 0.26]);
      for (let i = 0; i < 7; i++) {
        const a = i * 0.58;
        add(G.sphere(0.044 - i * 0.003, 6, 5), body, -0.037 - Math.sin(a) * 0.09, -0.25 + 0.10 * Math.cos(a), 0);
      }
      eye(0.12, 0.25, 0.07, 0.024);
      break;
    }
    case "sole": {
      add(G.sphere(0.23, 10, 7), body, 0, 0, 0, 0, 0, 0, [1.55, 0.75, 0.27]);
      add(G.sphere(0.24, 10, 7), fin, -0.02, 0, -0.015, 0, 0, 0, [1.54, 0.83, 0.09]);
      add(G.cone(0.10, 0.17, 5), fin, -0.37, 0, 0, 0, 0, PI / 2, [1, 1, 0.25]);
      add(G.sphere(0.023, 6, 4), eyeMat, 0.22, 0.06, 0.047);
      add(G.sphere(0.021, 6, 4), eyeMat, 0.15, 0.10, 0.044);
      break;
    }
    case "stonefly": case "fairyShrimp": {
      const shrimp = art.portrait === "fairyShrimp";
      const segments = 7;
      for (let i = 0; i < segments; i++) {
        const x = 0.22 - i * 0.085;
        const y = shrimp ? -i * i * 0.004 : 0;
        add(G.sphere(0.096 - i * 0.008, 7, 5), body, x, y, 0, 0, 0, 0, [1.2, 0.64, 0.83]);
        if (shrimp || i < 3) for (const s of [-1, 1]) {
          add(G.cyl(0.009, 0.015, 0.14, 4), fin, x - 0.02, y - 0.07, s * 0.058, s * 0.97, 0, -0.45);
        }
      }
      for (const s of [-1, 1]) {
        add(G.cyl(0.005, 0.011, 0.22, 5), fin, 0.33, 0.07, s * 0.055, s * 0.45, 0, -1.02);
      }
      eye(0.26, 0.035, 0.055, 0.024);
      break;
    }
    case "eel": case "serpent": case "burbot": case "cuskEel": case "grenadier": case "mudpuppy": {
      // Segmented tube along a gentle wave; the serpent gets a frill.
      const n = 9, r = art.shape === "serpent" ? 0.085 : 0.065;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), x = -0.55 + u * 1.05, y = Math.sin(u * 5) * 0.06 * (1 - u);
        const k = 0.45 + 0.55 * Math.sin(Math.min(1, u / 0.8) * PI / 2);
        add(G.sphere(r, 8, 6), body, x, y, 0, 0, 0, 0, [1.5, k, k * 0.9]);
        if (art.shape === "serpent" && i > 1 && i < n - 1) add(G.cone(0.05, 0.12, 3), fin, x, y + r * k + 0.04, 0, 0, 0, -0.3, [1, 1, 0.3]);
      }
      add(G.cone(0.07, 0.16, 4), fin, -0.62, 0, 0, 0, 0, PI / 2, [1, 1, 0.3]);
      if (art.portrait === "mudpuppy") for (const s of [-1, 1]) {
        for (const x of [0.39, 0.32, 0.25]) add(G.cone(0.029, 0.13, 4), fin, x, 0.06, s * 0.085, s * 0.68, 0, 0.35);
        for (const x of [0.26, -0.06]) add(G.box(0.065, 0.028, 0.14), fin, x, -0.035, s * 0.1, 0, s * 0.5, 0);
      }
      eye(0.47, 0.03, 0.05, 0.028);
      break;
    }
    case "squid": {
      add(G.cone(0.13, 0.5, 7), body, -0.2, 0, 0, 0, 0, PI / 2);
      add(G.cone(0.12, 0.12, 3), fin, -0.42, 0, 0, 0, 0, PI / 2, [1, 2, 0.25]);
      add(G.sphere(0.11, 8, 6), body, 0.1, 0, 0);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; add(G.box(0.3, 0.025, 0.035), limb, 0.33, Math.sin(a) * 0.05, Math.cos(a) * 0.05, 0, 0, Math.sin(a) * 0.25); }
      eye(0.12, 0.03, 0.09, 0.04);
      break;
    }
    case "octopus": case "kraken": case "dumbo": case "paperNautilus": {
      const k = art.shape === "kraken" ? 1.25 : 1;
      add(G.sphere(0.17 * k, 10, 8), body, 0, 0.12 * k, 0, 0, 0, 0.35, [1, 1.15, 1]);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * PI * 2, cx = Math.cos(a) * 0.1 * k, cz = Math.sin(a) * 0.1 * k;
        add(G.cyl(0.035 * k, 0.02 * k, 0.22 * k, 5), limb, cx * 1.3, -0.05 * k, cz * 1.3, cz * 3, 0, -cx * 3);
        add(G.cyl(0.02 * k, 0.01 * k, 0.16 * k, 5), limb, cx * 2.4, -0.19 * k, cz * 2.4, cz * 1.5, 0, -cx * 1.5);
      }
      if (art.portrait === "dumbo") for (const s of [-1, 1]) {
        add(G.sphere(0.10, 7, 5), fin, -0.03, 0.18, s * 0.15, s * 0.65, 0, 0, [0.72, 0.92, 0.3]);
      }
      if (art.portrait === "paperNautilus") {
        add(G.sphere(0.245, 10, 7), fin, -0.125, 0.20, 0, 0, 0, 0, [0.88, 1, 0.66]);
        add(G.torus(0.13, 0.017, 4, 10), body, -0.125, 0.20, 0.14);
      }
      eye(0.13 * k, 0.1 * k, 0.07 * k, 0.035 * k);
      break;
    }
    case "jelly": {
      const bell = new THREE.MeshStandardMaterial({ color: art.color, roughness: 0.3, flatShading: true, transparent: true, opacity: 0.85 });
      add(new THREE.SphereGeometry(0.22, 10, 6, 0, PI * 2, 0, PI / 2), bell, 0, 0.1, 0, 0, 0, 0, [1, 0.8, 1]);
      for (let i = 0; i < (art.mane ? 10 : 6); i++) { const a = (i / (art.mane ? 10 : 6)) * PI * 2; add(G.box(0.03, art.mane ? 0.42 : 0.3, 0.012), fin, Math.cos(a) * 0.13, art.mane ? -0.12 : -0.06, Math.sin(a) * 0.13, 0, a, 0); }
      eye(0.2, 0.15, 0.07, 0.025);
      break;
    }
    case "ray": {
      add(G.sphere(0.25, 4, 2), body, 0, 0, 0, 0, 0, 0, [1, 1.55, 0.12]);
      add(G.cyl(0.012, 0.02, 0.45, 4), fin, -0.45, 0, 0, 0, 0, PI / 2);
      if (art.manta) { add(G.cone(0.03, 0.12, 4), fin, 0.28, 0.07, 0, 0, 0, -PI / 2); add(G.cone(0.03, 0.12, 4), fin, 0.28, -0.07, 0, 0, 0, -PI / 2); }
      eye(0.14, 0.06, 0.03, 0.025); eye(0.14, -0.06, 0.03, 0.025);
      break;
    }
    case "crab": case "lobster": {
      const lob = art.shape === "lobster";
      if (lob) for (let i = 0; i < 5; i++) add(G.sphere(0.075 - i * 0.008, 7, 5), body, -0.08 - i * 0.1, -0.01 * i, 0, 0, 0, 0, [1.1, 0.8, 1]);
      add(G.sphere(0.16, 8, 6), body, lob ? 0.12 : 0, 0, 0, 0, 0, 0, lob ? [1.2, 0.7, 0.75] : [1.3, 0.75, 0.95]);
      for (const s of [-1, 1]) {
        add(G.cyl(0.02, 0.02, 0.2, 4), limb, lob ? 0.3 : 0.1, 0.02, s * (lob ? 0.08 : 0.2), s * 0.9, 0, lob ? -1.1 : -0.3);
        add(G.sphere(0.065, 6, 5), limb, lob ? 0.42 : 0.2, lob ? 0.04 : 0.1, s * (lob ? 0.12 : 0.28), 0, 0, 0, [1.4, 0.8, 0.7]);
        for (let i = 0; i < 3; i++) add(G.cyl(0.012, 0.012, 0.16, 4), limb, (lob ? 0.08 : -0.08) + i * 0.08, -0.08, s * 0.13, s * 0.7, 0, 0);
      }
      eye(lob ? 0.26 : 0.16, 0.08, lob ? 0.04 : 0.05, 0.03);
      break;
    }
    case "turtle": {
      const shell = new THREE.MeshStandardMaterial({ color: art.back, roughness: 0.6, flatShading: true });
      add(new THREE.SphereGeometry(0.24, 9, 6, 0, PI * 2, 0, PI / 2), shell, 0, 0, 0, 0, 0, 0, [1.25, 0.8, 1]);
      add(G.cyl(0.29, 0.29, 0.04, 9), new THREE.MeshStandardMaterial({ color: art.belly, roughness: 0.7, flatShading: true }), 0, 0, 0, 0, 0, 0, [1.03, 1, 0.84]);
      add(G.sphere(0.08, 8, 6), fin, 0.34, 0.03, 0, 0, 0, 0, [1.3, 0.9, 0.9]);
      for (const [x, z, r] of [[0.16, 0.2, -0.5], [0.16, -0.2, 0.5], [-0.18, 0.18, 0.4], [-0.18, -0.18, -0.4]]) add(G.box(0.16, 0.025, 0.07), fin, x, -0.02, z, 0, r, 0);
      if (art.island) {
        add(G.cyl(0.018, 0.024, 0.28, 5), new THREE.MeshStandardMaterial({ color: "#9a6a3e", flatShading: true }), 0.02, 0.32, 0, 0, 0, -0.15);
        add(G.cone(0.14, 0.06, 5), new THREE.MeshStandardMaterial({ color: "#6fae52", flatShading: true }), 0.04, 0.47, 0);
      }
      eye(0.4, 0.06, 0.05, 0.022);
      break;
    }
    case "whale": {
      const w = makeGiant(art);
      w.scale.setScalar(0.12);
      g.add(w);
      break;
    }
    default: {
      add(G.sphere(0.2, 10, 8), body, 0, 0, 0, 0, 0, 0, [1.7, art.shape === "puffer" ? 1.3 : 0.75, art.shape === "puffer" ? 1 : 0.45]);
      add(G.cone(0.16, 0.28, 4), fin, -0.42, 0, 0, 0, 0, PI / 2, [1, 1, 0.3]);
      add(G.cone(0.08, 0.18, 3), fin, 0, art.shape === "puffer" ? 0.27 : 0.17, 0, 0, 0, 0, [1.5, 1, 0.3]);
      if (art.hammer) add(G.box(0.07, 0.05, 0.36), body, 0.3, 0.02, 0);
      if (art.wings) for (const s of [-1, 1]) add(G.box(0.26, 0.012, 0.16), fin, 0.02, 0.02, s * 0.14, s * 0.4, 0, 0);
      if (art.mouth === "sword" || art.mouth === "spear") add(G.cone(0.025, 0.3, 4), fin, 0.46, 0, 0, 0, 0, -PI / 2);
      g.add(mesh(G.sphere(0.035, 6, 4), eyeMat, 0.24, 0.04, 0.08));
    }
  }
  return g;
}

/** A portable easel with a canvas for Elsie's work spot. Faces +Z like the villager. */
export function makeEasel() {
  const easel = new THREE.Group();
  const material = color => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true });
  const wood = material("#a4744e"), frame = material("#d0ae7c");
  const sky = material("#d2ded2"), hills = material("#7c9a83"), water = material("#91b5bd"), sun = material("#edc975");
  for (const s of [-1, 1]) easel.add(mesh(G.box(0.084, 1.62, 0.084), wood, s * 0.232, 0.79, 0.025, -0.13, 0, s * 0.145));
  easel.add(mesh(G.box(0.079, 1.53, 0.079), wood, 0, 0.73, -0.24, 0.43));
  easel.add(mesh(G.box(0.92, 0.084, 0.16), frame, 0, 0.76, 0.129));
  const canvas = new THREE.Group();
  canvas.position.set(0, 1.151, 0.092);
  canvas.rotation.x = -0.13;
  easel.add(canvas);
  canvas.add(mesh(G.box(0.82, 0.72, 0.072), frame));
  canvas.add(mesh(G.box(0.757, 0.657, 0.016), sky, 0, 0, 0.044));
  canvas.add(mesh(G.cyl(0.072, 0.072, 0.015, 9), sun, 0.20, 0.17, 0.057, PI / 2));
  canvas.add(mesh(G.cone(0.29, 0.35, 3), hills, -0.12, -0.078, 0.061, 0, 0, 0, [0.92, 1, 0.09]));
  canvas.add(mesh(G.cone(0.22, 0.26, 3), hills, 0.208, -0.102, 0.065, 0, 0, 0, [0.73, 1, 0.10]));
  canvas.add(mesh(G.box(0.755, 0.165, 0.012), water, 0, -0.243, 0.069));
  return easel;
}

// ---------------------------------------------------------------------------------------------
// Ground detail for the open world (small, walk-through; merged per chunk)
// ---------------------------------------------------------------------------------------------
/** A fern: six arching fronds around a low centre. */
export function fern(k, M, i = 0) {
  for (let j = 0; j < 6; j++) {
    const a = j * 1.05 + i * 0.7, l = 0.55 + ((i + j) % 3) * 0.1;
    k.part(G.cone(0.13, l, 3), M.fern, [Math.cos(a) * l * 0.32, 0.17, Math.sin(a) * l * 0.32], [Math.sin(a) * 1.05, 0, -Math.cos(a) * 1.05], [1, 1, 0.35]);
  }
}

/** Two or three toadstools (red with white dots, or tan). */
export function mushrooms(k, M, i = 0) {
  const red = i % 3 !== 0, n = 2 + (i % 2);
  for (let j = 0; j < n; j++) {
    const x = Math.cos(j * 2.2 + i) * 0.22 * j, z = Math.sin(j * 2.2 + i) * 0.22 * j, h = 0.16 + ((i + j) % 3) * 0.05;
    k.part(G.cyl(0.035, 0.045, h, 5), M.cream, [x, h / 2, z]);
    k.part(G.sphere(0.11, 7, 4), red ? M.red : M.mushroomTan, [x, h, z], [0, 0, 0], [1, 0.55, 1]);
    if (red) k.part(G.sphere(0.025, 4, 3), M.white, [x + 0.05, h + 0.05, z]);
  }
}

/** A slim, dark mountain pine. */
export function alpinePine(k, M, s) {
  k.push(0, 0, 0, 0, s);
  k.part(G.cyl(0.12, 0.2, 1.2, 6), M.trunk, [0, 0.6, 0]);
  [[1.0, 1.6, 1.45], [0.8, 1.45, 2.2], [0.58, 1.3, 2.95], [0.34, 1.0, 3.6]].forEach(([r, h, y], i) =>
    k.part(firBough, M.pineDark[i % 2], [0, y, 0], [0, i * 0.6, 0], [r, h, r]));
  k.pop();
}

/** A low alpine shrub, sometimes with heather blossoms. */
export function shrub(k, M, i = 0) {
  [[0, 0.18, 0, 0.42], [0.32, 0.13, 0.12, 0.3], [-0.28, 0.12, -0.1, 0.32]].forEach(([x, y, z, r], j) =>
    k.part(foliageCrowns[j], M.shrub, [x, y, z], [j, i + j, 0], [r, r * 0.6, r]));
  if (i % 2) for (let j = 0; j < 4; j++) k.part(G.ico(0.07, 0), M.heather, [Math.cos(j * 1.6) * 0.3, 0.32, Math.sin(j * 1.6) * 0.25]);
}

/** A few flat pebbles. */
export function pebbles(k, M, i = 0, n = 3) {
  for (let j = 0; j < n; j++) {
    const a = j * 2.3 + i, r = j ? 0.18 + (j % 2) * 0.14 : 0;
    k.part(G.dodeca(0.09 + ((i + j) % 3) * 0.035), (i + j) % 2 ? M.stone : M.stoneLight, [Math.cos(a) * r, 0.02, Math.sin(a) * r], [a, a * 0.5, 0], [1.2, 0.45, 1]);
  }
}

/** Marram grass on the dunes: tall thin blades. */
export function beachGrass(k, M, i = 0) {
  for (let j = 0; j < 6; j++) {
    const a = j * 1.1 + i, r = 0.05 + (j % 3) * 0.08, h = 0.55 + ((i + j) % 3) * 0.15;
    k.part(G.cone(0.04, h, 3), M.beachGrass, [Math.cos(a) * r, h / 2, Math.sin(a) * r], [Math.sin(a) * 0.3, a, -Math.cos(a) * 0.3]);
  }
}

/** Sun-bleached driftwood with a stubby branch. */
export function driftwood(k, M, i = 0) {
  k.part(G.cyl(0.17, 0.22, 2.0, 6), M.driftwood, [0, 0.16, 0], [0, 0, PI / 2 + 0.05]);
  k.part(G.cyl(0.06, 0.09, 0.7, 5), M.driftwood, [0.45, 0.3, 0.22], [0.9, 0.4 + i, 0]);
}

/** A small cluster of wildflowers. */
const WILDFLOWERS = {
  village: ["pink", "petalYellow", "petalWhite", "red"],
  meadow: ["petalYellow", "petalWhite", "petalYellow", "lilac"],
  forest: ["lilac", "petalWhite", "pink"],
  river: ["blue", "petalWhite", "lilac"],
  mountain: ["lilac", "petalWhite", "petalYellow"],
};
const MIXED_FLOWERS = ["pink", "petalWhite", "petalYellow", "lilac", "red"];
export function flowerCluster(k, M, i = 0, biome) {
  const colors = WILDFLOWERS[biome] ?? MIXED_FLOWERS;
  const n = 1 + (i % 3);
  for (let j = 0; j < n; j++) flower(k, M, Math.cos(j * 2.1 + i) * 0.22 * (j ? 1 : 0), Math.sin(j * 2.1 + i) * 0.22 * (j ? 1 : 0), M[colors[(i + j * 2) % colors.length]], 0.26 + ((i + j) % 3) * 0.06);
}

// --- Hunting grounds (Far Bank Heath, Westmoor Marsh) ------------------------------------------------------------
/** A heather mound: low dark shrub dotted with purple blossoms. */
export function heather(k, M, i = 0) {
  [[0, 0.1, 0, 0.36], [0.28, 0.08, 0.14, 0.26], [-0.24, 0.07, -0.12, 0.28]].forEach(([x, y, z, r], j) =>
    k.part(foliageCrowns[j], M.shrub, [x, y, z], [j, i + j, 0], [r, r * 0.5, r]));
  for (let j = 0; j < 7; j++) {
    const a = j * 2.2 + i, r = 0.1 + (j % 3) * 0.12;
    k.part(G.ico(0.065, 0), j % 3 ? M.heather : M.lilac, [Math.cos(a) * r, 0.2 + (j % 2) * 0.04, Math.sin(a) * r]);
  }
}

/** A round straw bale lying on its side (local x is the axis). */
export function haybale(k, M) {
  k.part(G.cyl(0.62, 0.62, 1.15, 10), M.woodLight, [0, 0.6, 0], [0, 0, PI / 2]);
  for (const x of [-0.58, 0.58]) k.part(G.cyl(0.54, 0.54, 0.03, 10), M.path, [x, 0.6, 0], [0, 0, PI / 2]);
  for (const x of [-0.25, 0.25]) k.part(G.cyl(0.635, 0.635, 0.05, 10), M.rope, [x, 0.6, 0], [0, 0, PI / 2]);
}

/** A bog pool: dark water in a muddy rim, ringed by reeds. r = water radius. */
export function bogPool(k, M, r, i = 0) {
  k.part(G.cyl(r + 0.35, r + 0.45, 0.7, 11), M.soil, [0, -0.33, 0]);
  k.part(G.cyl(r, r, 0.04, 11), M.lake, [0, 0.03, 0]);
  for (let j = 0; j < 6; j++) {
    const a = j * 1.15 + i, d = r + 0.15;
    k.push(Math.cos(a) * d, 0, Math.sin(a) * d, a);
    reeds(k, M, i + j);
    k.pop();
  }
  if (i % 2) k.part(G.cyl(0.22, 0.22, 0.02, 7), M.lily, [r * 0.35, 0.06, -r * 0.2]);
}

/** A raised wooden hunting hide: four legs, a ladder, a little cabin with a slit window and a green roof. */
export function hide(k, M) {
  for (const [x, z] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) k.part(G.box(0.14, 2.2, 0.14), M.woodDark, [x, 1.1, z], [x * 0.06, 0, -z * 0.06]);
  k.part(G.box(1.8, 0.1, 1.8), M.plank, [0, 2.2, 0]);
  k.part(G.box(1.6, 1.0, 1.6), M.wood, [0, 2.75, 0]);
  k.part(G.box(1.2, 0.18, 0.04), M.black, [0, 2.95, 0.81]);
  k.part(G.box(2.0, 0.08, 1.15), M.roofGreen, [0, 3.45, 0.42], [0.45, 0, 0]);
  k.part(G.box(2.0, 0.08, 1.15), M.roofGreenDark, [0, 3.45, -0.42], [-0.45, 0, 0]);
  // Ladder: from the ground at z = -1.6 up to the platform edge at z = -0.9 (leaning 0.31 rad).
  for (const x of [-0.25, 0.25]) k.part(G.box(0.07, 2.31, 0.07), M.woodLight, [x, 1.1, -1.25], [0.31, 0, 0]);
  for (let j = 0; j < 6; j++) { const y = 0.3 + j * 0.34; k.part(G.box(0.55, 0.05, 0.06), M.woodLight, [0, y, -1.6 + (y / 2.2) * 0.7]); }
}
