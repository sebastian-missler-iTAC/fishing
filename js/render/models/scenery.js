// Small scenery uses the same palette and batch kit as the buildings and trees.
import { G } from "../kit.js";
import { flower, prop } from "../models.js";
import { pebbleStones, timber } from "./sceneryShapes.js";
import { produceBasket } from "./props.js";

const { PI, sin, cos } = Math;
const box = (k, m, w, h, d, x, y, z, rotation) => k.part(G.box(w, h, d), m, [x, y, z], rotation);
// The cloth kit is optional so static scenery can render on its own.
function fabric(k, M, mat, pin, w, h, d, x, y, z, rotation) {
  const sway = M.windCloth?.(mat, pin);
  if (sway) k.part(sway.box, sway.cloth, [x, y, z], rotation, [w, h, d]);
  else box(k, mat, w, h, d, x, y, z, rotation);
}
const post = (k, m, x, z, height, width = 0.1) => box(k, m, width, height, width, x, height / 2, z);

export function clover(k, M, variant) {
  for (let j = 0; j < 5; j++) {
    const a = j * 2.4 + variant, r = j * 0.08, y = 0.05 + (j % 3) * 0.07;
    k.push(cos(a) * r, y, sin(a) * r, a);
    for (let i = 0; i < 3; i++) {
      const turn = i * 2 * PI / 3;
      k.part(G.ico(0.083, 0), M.leafStill, [cos(turn) * 0.068, 0, sin(turn) * 0.068], [0, -turn, 0], [1, 0.24, 0.77]);
    }
    if (j === 3 && variant % 3 === 0) k.part(G.ico(0.07, 0), M.petalWhite, [0, 0.08, 0]);
    k.pop();
  }
}

export function bracken(k, M, variant) {
  for (let j = 0; j < 3; j++) {
    k.push(0, 0, 0, j * 2.4 + variant);
    for (let i = 1; i <= 4; i++) {
      const t = i / 4, reach = 0.53 * t, y = 0.51 * sin(t * 1.8);
      for (const side of [-1, 1]) k.part(G.ico(1, 0), M.fern, [reach, y, side * (0.12 - 0.06 * t)], [0, side * 0.9, 0.16], [0.18 - 0.08 * t, 0.035, 0.059]);
    }
    k.pop();
  }
}

export function fallenLeaves(k, M, variant) {
  for (let j = 0; j < 6; j++) {
    const a = j * 2.4 + variant, r = 0.13 + j * 0.095;
    k.part(G.ico(1, 0), [M.terracotta, M.woodLight, M.mushroomTan][j % 3], [cos(a) * r, 0.03, sin(a) * r],
      [0, a, 0.12], [0.11, 0.015, 0.066]);
  }
}

export function bankStones(k, M, variant) {
  for (let j = 0; j < 3; j++) {
    const x = (j - 1) * 0.3, z = (j % 2 - 0.5) * 0.38, big = j === 1 ? 0.3 : 0.2;
    k.part(pebbleStones[(variant + j) % 5], j % 2 ? M.stone : M.stoneDark, [x, -0.01, z], [0, variant + j, 0], [big * 1.2, big * 0.9, big]);
  }
}

function pot(k, M) {
  k.part(G.cyl(0.28, 0.18, 0.38, 9), M.terracotta, [0, 0.19, 0]);
  k.part(G.cyl(0.31, 0.31, 0.09, 9), M.roofRed, [0, 0.37, 0]);
  k.part(G.cyl(0.255, 0.255, 0.02, 9), M.soil, [0, 0.421, 0]);
  k.push(0, 0.42, 0, 0, 1);
  flower(k, M, -0.13, 0.06, M.pink, 0.38);
  flower(k, M, 0.09, 0, M.petalYellow, 0.48);
  flower(k, M, 0.05, -0.12, M.petalWhite, 0.35);
  k.pop();
}

function windowBox(k, M) {
  box(k, M.woodDark, 1.38, 0.21, 0.34, 0, -0.1, 0.16);
  box(k, M.soil, 1.3, 0.04, 0.28, 0, 0.02, 0.16);
  for (let j = 0; j < 6; j++) flower(k, M, (j - 2.5) * 0.21, 0.19, [M.pink, M.petalWhite, M.lilac][j % 3], 0.25 + 0.07 * (j % 2));
}

function laundry(k, M) {
  for (const x of [-1.6, 1.6]) post(k, M.woodDark, x, 0, 2.22, 0.13);
  for (const x of [-0.8, 0.8]) box(k, M.rope, 1.62, 0.025, 0.025, x, 2.02, 0, [0, 0, x < 0 ? -0.12 : 0.12]);
  const clothes = [[-0.98, 0.68, 0.7, M.cream], [-0.22, 0.62, 0.55, M.boatTrim], [0.5, 0.55, 0.72, M.pink], [1.04, 0.32, 0.43, M.plaster]];
  for (const [x, w, h, mat] of clothes) {
    const top = 1.93 + 0.12 * Math.abs(x);
    for (let i = 0; i < 3; i++) fabric(k, M, mat, "top", w / 3 + 0.02, h, 0.045, x + (i - 1) * w / 3, top - h / 2, i % 2 * 0.04, [0.08, (i - 1) * 0.17, 0]);
    for (const side of [-1, 1]) box(k, M.woodLight, 0.035, 0.09, 0.045, x + side * w * 0.35, top, 0.022);
  }
}

function rows(k, M, kind) {
  const garden = kind === "garden", w = garden ? 3.18 : 4.9, d = garden ? 2.25 : 2.8;
  box(k, M.soil, w, 0.28, d, 0, 0.05, 0);
  k.push(0, 0.13, 0);
  for (const z of [-0.77, 0, 0.77]) {
    box(k, M.woodDark, w - 0.42, 0.045, 0.43, 0, 0.083, z);
    for (let x = -w / 2 + 0.35; x < w / 2 - 0.15; x += 0.38) {
      if (garden) {
        k.part(G.ico(0.135, 0), M.leafStill, [x, 0.19, z], [0, x, 0], [1.2, 0.75, 1]);
        k.part(G.ico(0.13, 0), z === 0 ? M.moss : M.petalYellow, [x, 0.24, z], [0, x, 0], [0.7, 0.8, 0.7]);
      } else {
        for (const side of [-1, 1]) k.part(G.cone(0.065, 0.42, 3), M.beachGrass, [x + 0.08 * side, 0.27, z], [0, x, 0.25 * side]);
        k.part(G.ico(0.09, 0), M.petalYellow, [x, 0.51, z], [0, x, 0], [0.58, 1.5, 0.57]);
      }
    }
  }
  k.pop();
  if (garden) {
    for (const z of [-d / 2, d / 2]) {
      for (const x of [-w / 2, 0, w / 2]) post(k, M.wood, x, z, 0.65);
      box(k, M.woodLight, w, 0.1, 0.08, 0, 0.45, z);
    }
    for (const x of [-w / 2, w / 2]) box(k, M.woodLight, 0.08, 0.1, d, x, 0.45, 0);
  }
}

function choppingBlock(k, M) {
  k.part(G.cyl(0.49, 0.58, 0.58, 9), M.trunk, [0, 0.28, 0]);
  k.part(G.cyl(0.45, 0.45, 0.025, 9), M.woodLight, [0, 0.58, 0]);
  k.part(G.cyl(0.044, 0.052, 0.71, 5), M.woodDark, [0.21, 0.91, 0.04], [0, 0, -0.65]);
  box(k, M.stoneDark, 0.28, 0.19, 0.065, -0.02, 0.64, 0.04, [0, 0, -0.36]);
  box(k, M.stoneLight, 0.064, 0.23, 0.068, -0.16, 0.69, 0.04, [0, 0, -0.36]);
}

function marketStall(k, M, variant) {
  for (const x of [-1.06, 1.06]) for (const z of [-0.63, 0.63]) k.part(timber(0.12, z < 0 ? 2.65 : 2.24, 0.12, x > 0 ? 1 : 2), M.woodDark, [x, (z < 0 ? 2.65 : 2.24) / 2, z]);
  for (let j = 0; j < 4; j++) k.part(timber(2.46, 0.06, 0.34, j), j % 2 ? M.woodLight : M.plank, [0, 0.97, -0.5 + j * 0.34]);
  box(k, M.woodDark, 2.4, 0.1, 1.3, 0, 0.88, 0);
  for (let j = 0; j < 9; j++) k.part(timber(0.24, 0.55, 0.1, j), j % 2 ? M.wood : M.woodLight, [-1.0 + j * 0.25, 0.52, 0.61]);
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 0.32;
    const paint = i % 2 ? M.cream : variant % 2 ? M.roofHome : M.terracotta;
    fabric(k, M, paint, "back", 0.325, 0.07, 1.62, x, 2.47, 0, [0.3, 0, 0]);
    box(k, paint, 0.325, 0.22 - (i % 2) * 0.035, 0.055, x, 2.14, 0.79);
    k.part(G.cone(0.16, 0.14, 3), paint, [x, 2.0, 0.8], [PI, 0, 0], [1, 1, 0.25]);
  }
  for (const x of [-0.64, 0.63]) produceBasket(k, M, x - 0.17, 1.0, 0.1, variant + (x < 0 ? 0 : 1)), produceBasket(k, M, x + 0.2, 1.0, -0.12, variant + (x < 0 ? 2 : 3));
  k.part(G.cyl(0.07, 0.07, 0.12, 5), M.lampGlass, [1.02, 2.5, 0.62], [0, 0, 0]);
}

function fishingHut(k, M) {
  box(k, M.woodDark, 3.25, 0.38, 2.1, 0, 0.09, 0);
  box(k, M.plankDark, 3.12, 1.83, 2.02, 0, 1.11, 0);
  for (let i = 0; i < 9; i++) box(k, i % 3 ? M.wood : M.woodLight, 3.22, 0.18, 0.055, 0, 0.31 + i * 0.20, 1.03);
  for (const side of [-1, 1]) box(k, M.roofGreen, 3.5, 0.13, 1.31, 0, 2.11, side * 0.57, [side * 0.42, 0, 0]);
  box(k, M.woodDark, 0.84, 1.54, 0.1, -0.81, 1.02, 1.07);
  box(k, M.woodLight, 0.74, 0.55, 0.12, 0.65, 1.29, 1.07);
  box(k, M.window, 0.59, 0.41, 0.075, 0.65, 1.29, 1.14);
  box(k, M.plank, 0.94, 0.18, 0.39, -0.81, 0.17, 1.15);
}

function netRack(k, M) {
  for (const x of [-1.16, 1.16]) post(k, M.woodDark, x, 0, 1.88);
  box(k, M.woodLight, 2.43, 0.12, 0.12, 0, 1.78, 0);
  for (let j = 0; j < 10; j++) {
    const x = (j - 4.5) * 0.205, sag = 0.14 * Math.abs(x);
    box(k, M.rope, 0.019, 1.35 - sag, 0.027, x, 1.03 + sag / 2, 0.057 + 0.065 * cos(x * 2));
  }
  for (let j = 0; j < 7; j++) box(k, M.rope, 1.94 - (j === 0 ? 0.17 : 0), 0.019, 0.026, 0, 0.42 + j * 0.2, 0.12);
  for (const x of [-0.75, 0, 0.75]) k.part(G.ico(0.10, 0), M.terracotta, [x, 1.65, 0.12]);
}

function bridgeShrine(k, M) {
  box(k, M.stoneDark, 1.29, 0.23, 0.91, 0, 0.09, 0);
  box(k, M.stone, 0.99, 0.55, 0.66, 0, 0.42, 0);
  box(k, M.stoneLight, 1.15, 0.13, 0.74, 0, 0.74, 0);
  box(k, M.stoneDark, 0.43, 0.57, 0.34, 0, 1.04, 0);
  k.part(G.cone(0.47, 0.27, 4), M.roofGreenDark, [0, 1.42, 0], [0, PI / 4, 0]);
  box(k, M.lampGlass, 0.28, 0.35, 0.06, 0, 1.08, 0.195);
  flower(k, M, 0.34, 0.32, M.petalWhite, 0.77);
}

export const sceneryProps = {
  pot, windowBox, laundry, garden: (k, M) => rows(k, M, "garden"),
  field: (k, M) => { rows(k, M, "field"); k.push(0.1, 0.17, 0); prop(k, M, "scarecrow", 0); k.pop(); },
  choppingBlock, cutStump(k, M) {
    k.part(G.cyl(0.39, 0.49, 0.56, 8), M.trunk, [0, 0.26, 0]);
    k.part(G.cyl(0.34, 0.34, 0.02, 8), M.woodLight, [0, 0.545, 0]);
  },
  marketStall, fishingHut, netRack, bridgeShrine,
};

