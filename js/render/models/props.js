// Village furniture in the world-art style: hand-cut timber with tone variation, faceted mossy stones, shingled roofs, chunky iron
// and wicker details. Everything is plain scenery parts (merged per material by the chunk batch), so no extra draw calls.
import * as THREE from "three";
import { G } from "../kit.js";
import { boulders, pebbleStones, timber, foliageCrowns } from "./sceneryShapes.js";

const { PI, sin, cos } = Math;
const wood = (k, mat, w, h, d, x, y, z, rot, seed = 0) => k.part(timber(w, h, d, seed), mat, [x, y, z], rot);
const stone = (k, mat, i, x, y, z, sx, sy, sz, ry = 0) => k.part(pebbleStones[((i % 5) + 5) % 5], mat, [x, y, z], [0, ry, 0], [sx, sy, sz]);
const boulder = (k, mat, i, x, y, z, sx, sy, sz, ry = 0) => k.part(boulders[((i % 6) + 6) % 6], mat, [x, y, z], [0, ry, 0], [sx, sy, sz]);

/** An iron street lamp on a mossy stone foot, with a hexagonal lantern under a cap (the glass stays at the old spot for the night lights). */
export function lampPost(k, M) {
  boulder(k, M.stoneDark, 1, 0, -0.02, 0, 0.3, 0.26, 0.28, 0.4);
  stone(k, M.stoneLight, 2, 0.16, 0, 0.1, 0.11, 0.1, 0.1);
  k.part(G.cyl(0.075, 0.1, 2.6, 6), M.roofHomeDark, [0, 1.4, 0]);
  for (const y of [0.42, 1.2, 2.2]) k.part(G.cyl(0.115, 0.115, 0.07, 6), M.roofHome, [0, y, 0]);
  k.part(G.sphere(0.1, 6, 4), M.steelDark, [0, 2.7, 0]);
  wood(k, M.roofHomeDark, 0.7, 0.07, 0.07, 0.3, 2.65, 0);
  k.part(G.torus(0.14, 0.022, 4, 8), M.steelDark, [0.2, 2.5, 0], [0, 0, 0]); // the scroll under the arm
  k.part(G.cyl(0.012, 0.012, 0.2, 3), M.metal, [0.58, 2.52, 0]);
  k.part(G.cone(0.23, 0.2, 6), M.steelDark, [0.58, 2.4, 0], [0, PI / 6, 0]);
  k.part(G.sphere(0.04, 5, 3), M.steelDark, [0.58, 2.53, 0]);
  k.part(G.cyl(0.13, 0.17, 0.3, 6), M.lampGlass, [0.58, 2.15, 0], [0, PI / 6, 0]);
  for (let i = 0; i < 6; i++) k.part(G.box(0.025, 0.32, 0.025), M.steelDark, [0.58 + cos(i * PI / 3) * 0.15, 2.15, sin(i * PI / 3) * 0.15]);
  k.part(G.cyl(0.18, 0.15, 0.045, 6), M.steelDark, [0.58, 1.99, 0]);
}

/** A slatted bench: weathered planks, a leaning back, wooden arms and stone feet. */
export function bench(k, M, i = 0) {
  for (const x of [-0.72, 0.72]) {
    wood(k, M.woodDark, 0.1, 0.42, 0.46, x, 0.25, 0, [0, 0, 0], i + x);
    wood(k, M.woodDark, 0.1, 0.55, 0.09, x, 0.68, -0.24, [-0.18, 0, 0], i + 2);
    wood(k, M.wood, 0.09, 0.07, 0.42, x, 0.58, 0.02, [0, 0, 0], 1);
    stone(k, M.stone, i + 1, x, -0.01, 0.02, 0.2, 0.13, 0.3);
  }
  for (let j = 0; j < 3; j++) wood(k, j % 2 ? M.woodLight : M.plank, 1.74, 0.07, 0.15, 0, 0.47 + (j === 1 ? 0.004 : 0), -0.16 + j * 0.17, [0, 0, 0], i + j);
  for (let j = 0; j < 2; j++) wood(k, j ? M.wood : M.woodLight, 1.72, 0.13, 0.05, 0, 0.74 + j * 0.2, -0.27 - j * 0.04, [-0.2, 0, 0], i + j + 1);
}

/** A hooped barrel: bulging staves, two iron bands, a plank lid. */
export function barrel(k, M, i = 0) {
  k.part(G.cyl(0.33, 0.39, 0.34, 8), M.wood, [0, 0.17, 0], [0, i, 0]);
  k.part(G.cyl(0.4, 0.4, 0.3, 8), M.woodLight, [0, 0.49, 0], [0, i + 0.2, 0]);
  k.part(G.cyl(0.39, 0.33, 0.34, 8), M.wood, [0, 0.8, 0], [0, i, 0]);
  for (const y of [0.1, 0.34, 0.66, 0.9]) k.part(G.cyl(0.405, 0.405, 0.045, 8), M.steelDark, [0, y, 0]);
  k.part(G.cyl(0.31, 0.31, 0.04, 8), M.woodDark, [0, 0.97, 0]);
  for (const x of [-0.1, 0.1]) wood(k, M.plankDark, 0.12, 0.03, 0.54, x, 0.995, 0, [0, i, 0], 1);
}

/** A slatted crate with corner posts and a lid, sometimes with fish on top. */
export function crate(k, M, i = 0) {
  for (const [x, z] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) wood(k, M.woodDark, 0.1, 0.72, 0.1, x, 0.36, z, [0, 0, 0], i);
  for (let j = 0; j < 3; j++) for (const z of [-0.4, 0.4]) wood(k, j % 2 ? M.woodLight : M.plank, 0.74, 0.17, 0.05, 0, 0.12 + j * 0.23, z, [0, 0, 0], i + j);
  for (let j = 0; j < 3; j++) for (const x of [-0.4, 0.4]) wood(k, j % 2 ? M.plank : M.woodLight, 0.05, 0.17, 0.74, x, 0.12 + j * 0.23, 0, [0, 0, 0], i + j + 1);
  for (let j = 0; j < 4; j++) wood(k, j % 2 ? M.wood : M.woodLight, 0.2, 0.05, 0.86, -0.3 + j * 0.2, 0.74, 0, [0, 0, 0], i + j);
  if (i % 2 === 0) for (let j = 0; j < 3; j++) k.part(G.ico(0.16, 0), M.blue, [-0.22 + j * 0.22, 0.83, (j - 1) * 0.04], [0, j, 0.2], [1.6, 0.55, 0.7]);
}

/** A raised flowerbed: a rim of mossy stones, mounded soil, leafy clumps and blossoms in several colours. */
export function flowerbed(k, M, i = 0) {
  k.part(G.ico(1, 0), M.soil, [0, 0.12, 0], [0, 0.3, 0], [1.02, 0.18, 0.4]);
  for (let j = 0; j < 7; j++) {
    const x = -0.96 + j * 0.32;
    stone(k, j % 2 ? M.stone : M.stoneLight, i + j, x, 0, 0.43, 0.2, 0.2, 0.15, j * 0.6);
    stone(k, j % 2 ? M.stoneLight : M.stone, i + j + 2, x + 0.04, 0, -0.43, 0.2, 0.2, 0.15, j * 0.9);
  }
  for (const x of [-1.08, 1.08]) stone(k, M.stoneDark, i + 3, x, 0, 0, 0.17, 0.2, 0.26, 0.4);
  const petals = [M.pink, M.petalYellow, M.lilac, M.petalWhite, M.red];
  for (let j = 0; j < 6; j++) {
    const x = -0.85 + j * 0.34, z = j % 2 ? 0.14 : -0.14;
    k.part(foliageCrowns[j % 4], M.leafStill, [x, 0.28, z], [j, j, 0], [0.2, 0.15, 0.2]);
    for (let b = 0; b < 3; b++) k.part(G.ico(0.065, 0), petals[(i + j + b) % 5], [x + (b - 1) * 0.09, 0.4 + (b % 2) * 0.05, z + (b === 1 ? 0.07 : -0.03)], [b, j, 0]);
  }
}

const canopies = [];
/** One wedge of an umbrella canopy. */
function wedge(index) {
  if (!canopies[index]) {
    canopies[index] = new THREE.ConeGeometry(1.25, 0.5, 8, 1, true, index * PI / 4, PI / 4);
    canopies[index].userData.shared = true;
  }
  return canopies[index];
}

/** A striped beach parasol: eight panels, a scalloped rim, a wooden pole with a finial. */
export function umbrella(k, M) {
  k.part(G.cyl(0.04, 0.05, 2.3, 5), M.woodLight, [0, 1.15, 0], [0.1, 0, 0]);
  k.push(0.11, 2.3, 0, 0, 1, 0.1);
  for (let j = 0; j < 8; j++) {
    k.part(wedge(j), j % 2 ? M.cream : M.red, [0, 0.25, 0]);
    k.part(G.cone(0.2, 0.18, 3), j % 2 ? M.cream : M.red, [sin((j + 0.5) * PI / 4) * 1.19, 0.03, cos((j + 0.5) * PI / 4) * 1.19], [PI, (j + 0.5) * PI / 4, 0]);
  }
  k.part(G.cone(1.0, 0.3, 8), M.woodDark, [0, -0.02, 0], [PI, 0, 0], [1, 0.2, 1]);
  k.part(G.sphere(0.07, 5, 4), M.yellow, [0, 0.52, 0]);
  k.pop();
}

/** A signpost on a stone foot: pointed boards, carved marks, a weathered cap. */
export function signpost(k, M, i = 0) {
  boulder(k, M.stone, 3 + i, 0, -0.03, 0, 0.3, 0.2, 0.3, i);
  wood(k, M.woodDark, 0.15, 2.0, 0.15, 0, 1.0, 0, [0, 0, 0], i);
  k.part(G.cone(0.12, 0.14, 4), M.woodDark, [0, 2.07, 0], [0, PI / 4, 0]);
  [[0.35, 1.7, 0.4], [-0.3, 1.35, -0.5], [0.3, 1.0, 0.2]].forEach(([x, y, r], j) => {
    k.push(0, y, 0, r);
    wood(k, j % 2 ? M.woodLight : M.plank, 0.9, 0.24, 0.05, x, 0, 0.09, [0, 0, 0], i + j);
    k.part(G.cone(0.17, 0.2, 4), j % 2 ? M.woodLight : M.plank, [x + Math.sign(x) * 0.55, 0, 0.09], [0, 0, -Math.sign(x) * PI / 2], [1, 1, 0.3]);
    for (let m = 0; m < 3; m++) wood(k, M.woodDark, 0.12 + (m % 2) * 0.1, 0.03, 0.02, x - 0.2 + m * 0.2, 0, 0.12, [0, 0, 0], m);
    k.pop();
  });
}

/** The notice board frame: carved posts on stone feet, planked panel, and a shingled gable roof. `w` is the panel width. */
export function noticeBoard(k, M, w) {
  for (const s of [-1, 1]) {
    const x = s * (w / 2 + 0.05);
    wood(k, M.woodDark, 0.26, 3.4, 0.26, x, 1.7, 0, [0, 0, 0], s + 2);
    k.part(G.cone(0.2, 0.22, 4), M.woodDark, [x, 3.5, 0], [0, PI / 4, 0]);
    boulder(k, M.stoneDark, s + 4, x, -0.02, 0, 0.33, 0.3, 0.3, s);
    boulder(k, M.stone, s + 2, x + s * 0.3, -0.02, 0.12, 0.17, 0.14, 0.15, s);
  }
  const planks = Math.round(w / 0.5);
  for (let j = 0; j < planks; j++) wood(k, j % 2 ? M.wood : M.woodLight, w / planks + 0.02, 2.5, 0.12, -w / 2 + (j + 0.5) * w / planks, 1.95, 0, [0, 0, 0], j);
  for (const y of [0.74, 3.2]) wood(k, M.woodDark, w + 0.36, 0.16, 0.2, 0, y, 0.03, [0, 0, 0], 1);
  for (const s of [-1, 1]) wood(k, M.woodDark, 0.12, 2.5, 0.2, s * (w / 2 + 0.02), 1.95, 0.03, [0, 0, 0], 2);
  // Gable roof: overlapping courses of shingles in two warm reds, down both slopes from the ridge at y 3.58.
  const tilt = 0.5, cols = Math.round((w + 0.9) / 0.48), span = w + 0.9;
  for (const s of [1, -1]) for (let c = 0; c < 4; c++) {
    const d = 0.12 + c * 0.2;
    for (let n = 0; n < cols; n++) {
      wood(k, (n + c) % 3 ? M.roofRed : M.roofRedDark, span / cols - 0.02, 0.06, 0.27, -span / 2 + (n + 0.5) * span / cols + (c % 2) * 0.1, 3.58 - d * sin(tilt) - 0.02, s * d * cos(tilt), [s * tilt, 0, 0], n + c);
    }
  }
  wood(k, M.woodDark, w + 0.95, 0.13, 0.14, 0, 3.92, 0, [0, 0, 0], 1);
  // The lantern bracket on the left post (the glass stays where the night light expects it).
  wood(k, M.steelDark, 0.08, 0.08, 0.32, -w / 2 - 0.05, 2.75, 0.2, [0, 0, 0], 1);
}

/** The fruit and veg baskets on a stall counter: wicker rounds with a pile of produce. */
export function produceBasket(k, M, x, y, z, kind) {
  k.part(G.cyl(0.19, 0.14, 0.14, 7), M.mushroomTan, [x, y + 0.07, z]);
  const fruit = [[M.roofRed, 0.085], [M.moss, 0.1], [M.orange, 0.085], [M.petalYellow, 0.08]][kind % 4];
  for (let j = 0; j < 6; j++) {
    const a = j * 1.1, r = j < 5 ? 0.09 : 0;
    k.part(G.ico(fruit[1], 0), fruit[0], [x + cos(a) * r, y + 0.17 + (j === 5 ? 0.05 : 0), z + sin(a) * r], [j, a, 0]);
  }
}

/** A campfire ring of mossy stones around ash, two crossed logs. */
export function stoneRing(k, M, n, radius, stoneSize, i = 0) {
  for (let j = 0; j < n; j++) {
    const a = j * PI * 2 / n;
    stone(k, j % 3 ? M.stone : M.stoneDark, i + j, cos(a) * radius, 0, sin(a) * radius * 0.98, stoneSize, stoneSize * 0.9, stoneSize * 0.8, a * 2);
  }
}
