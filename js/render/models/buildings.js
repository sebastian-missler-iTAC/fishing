// Low-poly village kit. Closed façades use local +Z for their front.
import * as THREE from "three";
import { G, GroupSink, Kit } from "../kit.js";
import { fenceLine, prop } from "../models.js";

const { PI, cos, sin } = Math;
const UNIT_BOX = G.box(1, 1, 1);
const FRONT_DISC = [PI / 2, 0, 0];
const UP = new THREE.Vector3(0, 1, 0);

/** The shared createMaterials() key. Raise mats[BUILDING_WINDOW].emissiveIntensity at night. */
export const BUILDING_WINDOW = "window";

function box(k, mat, w, h, d, x = 0, y = 0, z = 0, rotation) {
  k.part(UNIT_BOX, mat, [x, y, z], rotation, [w, h, d]);
}

function rod(k, mat, radius, from, to, sides = 5) {
  const start = new THREE.Vector3(...from);
  const delta = new THREE.Vector3(...to).sub(start);
  const length = delta.length();
  const orientation = new THREE.Quaternion().setFromUnitVectors(UP, delta.normalize());
  const r = new THREE.Euler().setFromQuaternion(orientation);
  k.part(G.cyl(1, 1, 1, sides), mat, start.addScaledVector(delta, length / 2).toArray(),
    [r.x, r.y, r.z], [radius, length, radius]);
}

function base(k, M, w, d, h = 0.28) {
  box(k, M.stoneDark, w, h, d, 0, h / 2);
  const count = Math.max(2, Math.round(w / 0.88));
  for (let i = 0; i < count; i++) {
    const x = w * ((i + 0.5) / count - 0.5);
    box(k, i % 3 ? M.stone : M.stoneLight, w / count - 0.076, h * 0.72, 0.09, x, h / 2, d / 2);
  }
}

function shell(k, M, w, d, eaves, walls, frame = M.woodDark, plinth = 0.28) {
  base(k, M, w, d, plinth);
  box(k, walls, w, eaves - plinth, d, 0, (eaves + plinth) / 2);
  for (const x of [-w / 2, w / 2]) {
    for (const z of [-d / 2, d / 2]) {
      box(k, frame, 0.22, eaves - plinth, 0.22, x, (eaves + plinth) / 2, z);
    }
    box(k, frame, 0.18, 0.18, d + 0.12, x, eaves - 0.08);
  }
  for (const z of [-d / 2, d / 2]) box(k, frame, w + 0.12, 0.18, 0.18, 0, eaves - 0.08, z);
}

const GABLE = new THREE.ExtrudeGeometry(new THREE.Shape([
  new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1),
]), { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);

/** Gable faces the street; to run the ridge across the front, swap w/d under a quarter turn. */
function roof(k, M, w, d, eaves, rise, roofMat, trim, gableMat) {
  k.part(GABLE, gableMat, [0, eaves, 0], undefined, [w, rise, d]);
  const run = w / 2 + 0.36;
  const length = d + 0.84;
  const pitch = Math.atan2(rise, w / 2);
  const slopeLength = run / cos(pitch);
  const ridgeY = eaves + rise;
  for (const side of [-1, 1]) {
    const angle = -side * pitch;
    for (let i = 0; i < 4; i++) {
      const along = run * (i + 0.5) / 4;
      box(k, roofMat, slopeLength / 4 + 0.09, 0.15, length, side * along,
        ridgeY - along * Math.tan(pitch) + (i % 2 ? 0.095 : 0.06), 0, [0, 0, angle]);
      box(k, trim, 0.085, 0.10, length + 0.03, side * run * (i + 1) / 4,
        ridgeY - run * (i + 1) / 4 * Math.tan(pitch) + 0.10, 0, [0, 0, angle]);
    }
    for (const z of [-length / 2, length / 2]) {
      box(k, trim, slopeLength + 0.10, 0.22, 0.16, side * run / 2,
        ridgeY - run / 2 * Math.tan(pitch) + 0.04, z, [0, 0, angle]);
    }
  }
  box(k, trim, 0.26, 0.20, length + 0.15, 0, ridgeY + 0.17);
}

function crossRoof(k, M, w, d, eaves, rise, paint, trim, gable) {
  k.push(0, 0, 0, PI / 2);
  roof(k, M, d, w, eaves, rise, paint, trim, gable);
  k.pop();
}

function windowUnit(k, M, { x = 0, y, z, ry = 0, w = 1.25, h = 1.25, shutter, flowers = false }) {
  k.push(x, y, z, ry);
  box(k, M.cream, w + 0.19, h + 0.17, 0.14);
  box(k, M[BUILDING_WINDOW], w, h, 0.08, 0, 0, 0.077);
  box(k, M.cream, 0.056, h, 0.055, 0, 0, 0.127);
  box(k, M.cream, w, 0.056, 0.055, 0, 0, 0.127);
  box(k, M.woodLight, w + 0.26, 0.11, 0.26, 0, -h / 2 - 0.09, 0.10);
  if (shutter) {
    for (const side of [-1, 1]) {
      const sash = side * (w / 2 + 0.24);
      box(k, shutter, 0.27, h + 0.10, 0.11, sash, 0, 0.03, [0, side * 0.22, 0]);
      for (const band of [-0.28, 0.28]) {
        box(k, M.woodLight, 0.25, 0.054, 0.04, sash, h * band, 0.104);
      }
    }
  }
  if (flowers) {
    box(k, M.woodDark, w + 0.02, 0.23, 0.32, 0, -h / 2 - 0.19, 0.24);
    for (let i = 0; i < 4; i++) {
      const offset = w * (i / 4 - 0.38);
      k.part(G.ico(0.13), M.leafStill, [offset, -h / 2 - 0.025, 0.29], undefined, [1.32, 0.8, 1]);
      k.part(G.ico(0.093), [M.pink, M.petalYellow, M.petalWhite, M.red][i],
        [offset, -h / 2 + 0.065 + (i % 2) * 0.045, 0.32]);
    }
  }
  k.pop();
}

function door(k, M, z, y, paint, { w = 1.38, h = 2.24, trim = M.woodDark, glass = false } = {}) {
  box(k, trim, w + 0.26, h + 0.13, 0.20, 0, y + h / 2 + 0.025, z + 0.03);
  box(k, paint, w, h, 0.09, 0, y + h / 2, z + 0.147);
  for (const fraction of [-0.26, 0, 0.26]) {
    box(k, trim, 0.044, h * 0.8, 0.028, w * fraction, y + h / 2, z + 0.196);
  }
  box(k, M.woodLight, w * 0.91, 0.095, 0.055, 0, y + h * 0.21, z + 0.203);
  if (glass) {
    box(k, trim, w * 0.57, h * 0.31, 0.065, 0, y + h * 0.70, z + 0.216);
    box(k, M[BUILDING_WINDOW], w * 0.48, h * 0.24, 0.035, 0, y + h * 0.70, z + 0.258);
  }
  k.part(G.ico(0.088), M.yellow, [w * 0.34, y + h * 0.47, z + 0.244]);
}

function steps(k, M, w, z, height, count, tread = 0.38) {
  for (let i = 0; i < count; i++) {
    const rise = height * (1 - i / count);
    box(k, i % 2 ? M.stone : M.stoneLight, w + i * 0.19, rise, tread + 0.02,
      0, rise / 2, z + tread * (i + 0.5));
  }
}

function chimney(k, M, x, z, y, h, mat = M.roofRed) {
  box(k, mat, 0.83, h, 0.77, x, y + h * 0.5, z);
  for (const fraction of [0.27, 0.62, 0.88]) {
    box(k, M.roofRedDark, 0.85, 0.07, 0.78, x, y + h * fraction, z);
  }
  box(k, M.stoneLight, 1.02, 0.17, 0.97, x, y + h, z);
  box(k, M.steelDark, 0.61, 0.06, 0.59, x, y + h + 0.10, z);
}

function lantern(k, M, x, y, z) {
  box(k, M.woodDark, 0.10, 0.10, 0.33, x, y + 0.25, z + 0.13);
  box(k, M.lampGlass, 0.26, 0.31, 0.24, x, y, z + 0.25);
  box(k, M.woodDark, 0.34, 0.085, 0.31, x, y - 0.19, z + 0.25);
  k.part(G.cone(0.25, 0.22, 4), M.roofGreenDark, [x, y + 0.22, z + 0.25], [0, PI / 4, 0]);
}

function porch(k, M, z, w, depth, h = 0.28) {
  box(k, M.woodDark, w, h, depth, 0, h * 0.5, z + depth * 0.5);
  for (let i = 0; i < 6; i++) {
    box(k, i % 3 ? M.plank : M.plankDark, w + 0.08, 0.06, depth / 6 - 0.015,
      0, h, z + depth * (i + 0.5) / 6);
  }
  steps(k, M, w * 0.67, z + depth, h * 0.59, 1, 0.33);
}

function awning(k, M, z, w, y, paint, stripe = M.cream, count = 9) {
  const step = w / count;
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * step - w * 0.5;
    const colour = i % 2 ? stripe : paint;
    box(k, colour, step - 0.016, 0.095, 1.37, x, y, z + 0.69, [0.26, 0, 0]);
    box(k, colour, step - 0.022, 0.29, 0.07, x, y - 0.28, z + 1.34);
  }
  for (const x of [-w / 2 + 0.21, w / 2 - 0.21]) {
    rod(k, M.woodDark, 0.048, [x, y - 0.65, z], [x, y - 0.15, z + 1.18]);
  }
}

function placeProp(k, M, type, i, x, z, ry = 0, scale = 1) {
  k.push(x, 0, z, ry, scale);
  prop(k, M, type, i);
  k.pop();
}

function home(k, M, { w, d }) {
  const f = d / 2;
  const eaves = 3.80;
  shell(k, M, w, d, eaves, M.plaster);
  crossRoof(k, M, w, d, eaves, 2.23, M.roofHome, M.roofHomeDark, M.cream);
  chimney(k, M, -w * 0.32, -d * 0.17, eaves + 0.65, 1.98);
  porch(k, M, f, 3.18, 0.93);
  door(k, M, f, 0.29, M.roofGreen, { glass: true });
  for (const x of [-w * 0.285, w * 0.285]) {
    windowUnit(k, M, { x, y: 1.88, z: f + 0.01, shutter: M.roofGreen, flowers: true });
  }
  windowUnit(k, M, { x: w / 2, y: 2, z: 0.28, ry: PI / 2, shutter: M.roofGreen });
  lantern(k, M, -1.02, 2.27, f);
  placeProp(k, M, "mailbox", 0, w / 2 - 0.49, f + 0.92, -0.18, 1.03);
  // flower arch over the front path
  const az = f + 2.5;
  for (const x of [-1.05, 1.05]) {
    box(k, M.woodLight, 0.14, 2.3, 0.14, x, 1.15, az);
    for (let i = 0; i < 4; i++) k.part(G.ico(0.13), i % 2 ? M.pink : M.petalWhite, [x * 1.04, 0.5 + i * 0.5, az + 0.08]);
  }
  box(k, M.woodLight, 2.3, 0.14, 0.14, 0, 2.3, az);
  for (let i = 0; i < 7; i++) {
    k.part(G.ico(0.14), i % 3 === 0 ? M.petalYellow : i % 3 === 1 ? M.pink : M.lilac, [-0.96 + i * 0.32, 2.36, az + 0.04]);
  }
  for (const x of [-0.24, 0.24]) {
    placeProp(k, M, "log", 0, w / 2 + 0.5 + x, -d * 0.26, PI / 2, 0.63);
  }
}

function notice(k, M, x, z) {
  box(k, M.woodDark, 1.62, 1.17, 0.16, x, 1.84, z + 0.1);
  box(k, M.woodLight, 1.36, 0.91, 0.07, x, 1.84, z + 0.21);
  for (const [dx, dy, angle, paper] of [[-0.37, 0.04, -0.12, M.cream], [0.10, -0.11, 0.18, M.petalWhite], [0.40, 0.13, -0.17, M.sand]]) {
    box(k, paper, 0.31, 0.56, 0.03, x + dx, 1.84 + dy, z + 0.261, [0, 0, angle]);
    box(k, M.roofRedDark, 0.045, 0.045, 0.034, x + dx, 2.04 + dy, z + 0.290);
  }
}

function permitOffice(k, M, { w, d }) {
  const f = d / 2;
  const eaves = 4.65;
  const floor = 0.58;
  shell(k, M, w, d, eaves, M.cream, M.stoneDark, floor);
  roof(k, M, w, d, eaves, 3.38, M.roofGreen, M.roofGreenDark, M.plaster);
  box(k, M.stoneLight, w, 0.23, 0.20, 0, 3.76, f + 0.05);
  box(k, M.stone, 2.36, 0.33, 0.37, 0, 5.02, f + 0.12);
  for (const x of [-2.4, 2.4]) {
    box(k, M.stoneLight, 0.36, 3.56, 0.38, x, 2.36, f + 0.14);
    box(k, M.stoneDark, 0.57, 0.27, 0.55, x, floor + 0.13, f + 0.16);
  }
  k.part(G.cyl(0.91, 0.91, 0.16, 16), M.woodDark, [0, 6.43, f + 0.13], FRONT_DISC);
  k.part(G.cyl(0.77, 0.77, 0.10, 16), M.cream, [0, 6.43, f + 0.25], FRONT_DISC);
  for (let i = 0; i < 4; i++) {
    const angle = i * PI / 2;
    box(k, M.wood, 0.077, 0.14, 0.05, 0.60 * sin(angle), 6.43 + 0.60 * cos(angle), f + 0.32, [0, 0, -angle]);
  }
  box(k, M.black, 0.078, 0.48, 0.065, 0.09, 6.60, f + 0.34, [0, 0, -0.5]);
  box(k, M.black, 0.078, 0.36, 0.065, -0.14, 6.39, f + 0.34, [0, 0, -1.27]);
  steps(k, M, 4.89, f, floor, 3, 0.48);
  door(k, M, f, floor, M.boatTrim, { w: 1.80, h: 2.75, trim: M.woodDark, glass: true });
  for (const x of [-w * 0.34, w * 0.34]) {
    windowUnit(k, M, { x, y: 2.81, z: f, w: 1.55, h: 1.53, shutter: M.boatTrim });
  }
  windowUnit(k, M, { x: w / 2, y: 2.56, z: 0, ry: PI / 2, w: 1.50, h: 1.54 });
  notice(k, M, w * 0.34, f);
  lantern(k, M, -1.45, 2.62, f + 0.14);

  const pole = { x: -w * 0.37, y: 5.75, z: f + 0.39 };
  rod(k, M.woodDark, 0.07, [pole.x, 3.92, pole.z], [pole.x, 6.13, pole.z], 6);
  k.part(G.ico(0.16), M.yellow, [pole.x, 6.17, pole.z]);
  const flag = new THREE.Group();
  flag.name = "permitFlag";
  const cloth = new Kit(new GroupSink(flag));
  for (let i = 0; i < 3; i++) {
    box(cloth, [M.boatTrim, M.cream, M.boatTrim][i], 0.53, 0.68 - i * 0.08, 0.085,
      0.26 + i * 0.52, -0.33 - i * 0.02, i % 2 ? -0.031 : 0.032, [0, i % 2 ? -0.23 : 0.23, 0]);
  }
  return { object: flag, ...pole };
}

function generalStore(k, M, { w, d }) {
  const f = d / 2;
  const eaves = 3.9;
  shell(k, M, w, d, eaves, M.sand, M.woodDark);
  crossRoof(k, M, w, d, eaves, 1.84, M.roofGreen, M.roofGreenDark, M.cream);
  awning(k, M, f, w - 0.31, 3.18, M.roofGreen);
  door(k, M, f, 0.28, M.roofRed, { glass: true });
  steps(k, M, 1.65, f, 0.28, 2, 0.34);
  for (const x of [-w * 0.29, w * 0.29]) windowUnit(k, M, { x, y: 1.76, z: f, w: 1.75, h: 1.25 });
  windowUnit(k, M, { x: w / 2, y: 2.12, z: 0.5, ry: PI / 2, shutter: M.roofGreen });
  placeProp(k, M, "crate", 0, 2.4, f + 0.87, 0.12, 1.08);
  placeProp(k, M, "crate", 1, -2.35, f + 0.81, -0.08, 1.10);
  placeProp(k, M, "crate", 1, -3.32, f + 1.07, 0.20, 0.88);
  for (let i = 0; i < 6; i++) {
    const x = -2.61 + i % 3 * 0.26;
    k.part(G.ico(0.16), i % 2 ? M.orange : M.roofRed, [x, 0.84, f + 0.69 + Math.floor(i / 3) * 0.28]);
  }
  box(k, M.wood, 3.15, 0.47, 0.22, 0, 3.62, f + 0.13);
  for (const x of [-1.24, 1.24]) k.part(G.ico(0.1), M.yellow, [x, 3.62, f + 0.28]);
  box(k, M.cream, 1.60, 0.088, 0.08, 0, 3.61, f + 0.27);
}

function fishSign(k, M, y, z) {
  box(k, M.woodDark, 2.05, 0.33, 0.12, 0, y, z - 0.10);
  k.part(G.sphere(1, 10, 5), M.woodLight, [0.15, y, z], [0, 0, 0.04], [1.26, 0.50, 0.18]);
  k.part(G.cone(0.46, 0.67, 3), M.woodLight, [-1.14, y, z], [0, 0, -PI / 2], [1, 1, 0.32]);
  k.part(G.ico(0.10), M.woodDark, [0.92, y + 0.12, z + 0.17]);
  box(k, M.wood, 0.58, 0.105, 0.060, 0.10, y + 0.082, z + 0.183, [0, 0, -0.18]);
}

function tackleShop(k, M, { w, d }) {
  const f = d / 2;
  const eaves = 3.65;
  shell(k, M, w, d, eaves, M.plaster, M.boatTrim);
  roof(k, M, w, d, eaves, 2.21, M.boatTrim, M.steelDark, M.cream);
  box(k, M.boatTrim, w, 0.41, 0.11, 0, 0.52, f + 0.027);
  door(k, M, f, 0.28, M.terracotta, { glass: true });
  steps(k, M, 1.65, f, 0.28, 2, 0.32);
  fishSign(k, M, 4.53, f + 0.20);
  for (const x of [-w * 0.29, w * 0.29]) windowUnit(k, M, { x, y: 2.12, z: f, w: 1.35, shutter: M.boatTrim });
  windowUnit(k, M, { x: w / 2, y: 1.89, z: 0, ry: PI / 2, w: 1.3, shutter: M.boatTrim });
  // Angled cane rods and a cream-lidded bait fridge flank the entrance.
  for (let i = 0; i < 3; i++) {
    const x = -w * 0.33 + i * 0.23;
    const start = [x, 0.13, f + 0.67];
    const end = [x + 0.5 + i * 0.07, 2.66 + i * 0.22, f + 0.13];
    rod(k, M.woodLight, 0.038, start, end);
    rod(k, M.woodDark, 0.073, start, [x + 0.09, 0.60, f + 0.57]);
    k.part(G.torus(0.099, 0.024, 4, 8), M.metal, [x + 0.14, 0.70, f + 0.61]);
  }
  box(k, M.boatTrim, 1.47, 1.04, 0.81, w * 0.29, 0.54, f + 0.62);
  box(k, M.cream, 1.54, 0.16, 0.89, w * 0.29, 1.10, f + 0.62);
  box(k, M.steelLight, 0.47, 0.08, 0.09, w * 0.29, 0.92, f + 1.06);
}

function garage(k, M, { w, d }) {
  const f = d / 2;
  const eaves = 4.53;
  shell(k, M, w, d, eaves, M.plank, M.steelDark, 0.12);
  crossRoof(k, M, w, d, eaves, 1.40, M.roofGreenDark, M.steelDark, M.woodLight);
  box(k, M.steelDark, w * 0.55 + 0.40, 3.62, 0.26, 0, 1.93, f + 0.055);
  box(k, M.stone, w * 0.55, 3.36, 0.12, 0, 1.80, f + 0.205);
  for (let i = 0; i < 10; i++) {
    const y = 0.29 + i * 0.32;
    box(k, i % 2 ? M.steelLight : M.stoneLight, w * 0.55 - 0.14, 0.274, 0.06, 0, y, f + 0.29);
  }
  box(k, M.steelDark, 0.46, 0.08, 0.07, 0, 0.46, f + 0.35);
  box(k, M.stoneDark, w * 0.57, 0.12, 1.07, 0, 0.06, f + 0.53);
  for (const x of [-w * 0.39, w * 0.39]) windowUnit(k, M, { x, y: 2.49, z: f, w: 1.22, h: 1.34 });
  windowUnit(k, M, { x: w / 2, y: 2.60, z: 0, ry: PI / 2, w: 1.8 });
  box(k, M.steelDark, 2.32, 0.59, 0.18, 0, 4.05, f + 0.15);
  box(k, M.steelLight, 1.20, 0.14, 0.09, -0.10, 4.05, f + 0.273, [0, 0, 0.20]);
  k.part(G.torus(0.17, 0.059, 4, 8), M.steelLight, [-0.79, 3.92, f + 0.285]);
  for (const side of [-1, 1]) {
    box(k, M.steelLight, 0.44, 0.11, 0.09, 0.64, 4.18 + side * 0.12, f + 0.28, [0, 0, side * 0.35]);
  }
  for (let i = 0; i < 3; i++) {
    k.part(G.torus(0.41, 0.135, 5, 10), M.tyre,
      [-w * 0.38 + i * 0.06, 0.14 + i * 0.227, f + 0.77], [PI / 2 + i * 0.045, 0, 0]);
  }
  const drum = [w * 0.39, 0.49, f + 0.76];
  k.part(G.cyl(0.33, 0.33, 0.98, 10), M.steel, drum);
  for (const y of [0.13, 0.48, 0.87]) {
    k.part(G.cyl(0.35, 0.35, 0.075, 10), M.steelLight, [drum[0], y, drum[2]]);
  }
  chimney(k, M, w * 0.33, -d * 0.24, 4.58, 1.46, M.stone);
}

function inn(k, M, { w, d }) {
  const f = d / 2;
  const eaves = 6.06;
  shell(k, M, w, d, eaves, M.cream);
  crossRoof(k, M, w, d, eaves, 2.30, M.roofRed, M.roofRedDark, M.plaster);
  chimney(k, M, w * 0.35, -d * 0.18, eaves + 0.80, 1.84);
  for (const x of [-w / 2, w / 2]) box(k, M.woodDark, 0.17, 0.23, d + 0.20, x, 3.47);
  for (const z of [-f, f]) box(k, M.woodDark, w + 0.18, 0.23, 0.17, 0, 3.47, z);
  for (const x of [-w * 0.32, 0, w * 0.32]) {
    windowUnit(k, M, { x, y: 4.88, z: f, w: 1.18, h: 1.29, shutter: M.roofRed, flowers: x === 0 });
  }
  for (const x of [-w * 0.30, w * 0.30]) {
    windowUnit(k, M, { x, y: 2.10, z: f, w: 1.67, shutter: M.roofGreen });
    box(k, M.wood, 0.19, 2.40, 0.15, x * 0.54, 4.79, f + 0.046, [0, 0, x < 0 ? -0.32 : 0.32]);
  }
  for (const y of [2.28, 4.82]) windowUnit(k, M, { x: w / 2, y, z: 0.08, ry: PI / 2, shutter: M.roofRed });
  porch(k, M, f, 3.15, 0.93);
  door(k, M, f, 0.30, M.roofGreenDark, { w: 1.58, h: 2.48, glass: true });
  placeProp(k, M, "bench", 0, -w * 0.31, f + 0.75, 0.05, 1.08);
  placeProp(k, M, "bench", 0, w * 0.31, f + 0.75, -0.05, 1.08);
  const x = -w * 0.29, y = 3.22, z = f + 0.95;
  box(k, M.woodDark, 0.15, 0.15, 1.2, x, y + 0.19, f + 0.50);
  rod(k, M.woodDark, 0.049, [x, y - 0.25, f + 0.07], [x, y + 0.17, f + 0.83]);
  const sign = new THREE.Group();
  sign.name = "innSign";
  const signKit = new Kit(new GroupSink(sign));
  for (const side of [-1, 1]) rod(signKit, M.metal, 0.032, [side * 0.35, 0.15, 0], [side * 0.35, -0.30, 0]);
  box(signKit, M.woodDark, 1.37, 0.79, 0.15, 0, -0.57);
  box(signKit, M.roofGreenDark, 1.18, 0.60, 0.16, 0, -0.57);
  for (const side of [-1, 1]) {
    // Bed pictogram, legible from either side of the bracket.
    box(signKit, M.cream, 0.84, 0.13, 0.032, 0, -0.64, side * 0.093);
    box(signKit, M.cream, 0.093, 0.36, 0.032, -0.40, -0.54, side * 0.093);
    box(signKit, M.yellow, 0.23, 0.13, 0.032, -0.20, -0.52, side * 0.093);
    box(signKit, M.plank, 0.42, 0.18, 0.032, 0.15, -0.54, side * 0.093);
  }
  return { object: sign, x, y, z };
}

function bakery(k, M, { w, d }) {
  const f = d / 2;
  const eaves = 3.46;
  shell(k, M, w, d, eaves, M.plaster, M.terracotta);
  roof(k, M, w, d, eaves, 2.02, M.roofRed, M.roofRedDark, M.cream);
  const ovenX = w * 0.34;
  const ovenZ = -d * 0.27;
  k.part(G.cyl(0.45, 0.63, 2.04, 10), M.terracotta, [ovenX, 4.30, ovenZ]);
  for (const y of [4.52, 5.32]) k.part(G.cyl(0.53, 0.53, 0.17, 10), M.roofRedDark, [ovenX, y, ovenZ]);
  k.part(G.cyl(0.38, 0.38, 0.04, 10), M.steelDark, [ovenX, 5.42, ovenZ]);
  door(k, M, f, 0.28, M.terracotta, { glass: true });
  steps(k, M, 1.65, f, 0.28, 2, 0.35);
  for (const x of [-w * 0.27, w * 0.27]) windowUnit(k, M, { x, y: 1.88, z: f, w: 1.18, shutter: M.roofRed, flowers: true });
  windowUnit(k, M, { x: w / 2, y: 1.92, z: 0, ry: PI / 2, w: 1.40 });
  box(k, M.woodDark, 2.24, 0.66, 0.18, 0, 4.22, f + 0.14);
  k.part(G.sphere(1, 10, 5), M.yellow, [0, 4.23, f + 0.29], [0, 0, -0.12], [0.94, 0.36, 0.175]);
  for (const x of [-0.40, -0.04, 0.32]) {
    box(k, M.cream, 0.078, 0.22, 0.056, x, 4.36 - x * 0.12, f + 0.43, [0, 0, -0.47]);
  }
  placeProp(k, M, "barrel", 0, w * 0.40, f + 0.58, 0, 0.76);
}

const COTTAGES = [
  { wall: "cream", roof: "roofRed", trim: "roofRedDark", door: "roofGreen", porch: 0, flowers: true, chimney: -1 },
  { wall: "plaster", roof: "roofGreen", trim: "roofGreenDark", door: "terracotta", porch: 1, flowers: false, chimney: 1 },
  { wall: "sand", roof: "boatTrim", trim: "steelDark", door: "blue", porch: 2, flowers: true, chimney: 1 },
  { wall: "woodLight", roof: "roofRedDark", trim: "woodDark", door: "terracotta", porch: 3, flowers: false, chimney: -1 },
];

function cottage(k, M, b) {
  const id = String(b.id);
  let hash = 0;
  for (const char of id) hash = (Math.imul(hash, 31) + char.codePointAt(0)) | 0;
  const { w, d } = b;
  const style = COTTAGES[(hash >>> 0) % COTTAGES.length];
  const f = d / 2;
  const eaves = 3.03 + style.porch * 0.12;
  shell(k, M, w, d, eaves, M[style.wall]);
  const makeRoof = style.porch === 1 || style.porch === 3 ? crossRoof : roof;
  makeRoof(k, M, w, d, eaves, 1.53 + style.porch * 0.14, M[style.roof], M[style.trim], M[style.wall]);
  chimney(k, M, style.chimney * w * 0.28, -0.83, eaves + 0.57, 1.38);
  if (style.porch === 0) {
    steps(k, M, 1.65, f, 0.28, 2, 0.34);
  } else {
    porch(k, M, f, style.porch === 3 ? w - 0.40 : 2.10, 0.53 + style.porch * 0.12);
    if (style.porch === 2) {
      box(k, M[style.roof], 2.43, 0.16, 1.02, 0, 2.86, f + 0.43, [0.18, 0, 0]);
      for (const x of [-1.01, 1.01]) box(k, M.wood, 0.13, 2.53, 0.14, x, 1.51, f + 0.74);
    }
  }
  door(k, M, f, 0.28, M[style.door], { w: 1.13, h: 2.09, glass: style.porch % 2 === 0 });
  for (const x of [-w * 0.29, w * 0.29]) {
    windowUnit(k, M, { x, y: 1.73, z: f, w: 0.97, h: 1.08, shutter: M[style.roof], flowers: style.flowers });
  }
  windowUnit(k, M, { x: w / 2, y: 1.81, z: 0.21, ry: PI / 2, w: 0.96, h: 1.05, shutter: M[style.roof] });
}

const ENTRANCE_CLEARANCE = {
  home: 1.45, permitOffice: 1.68, generalStore: 0.92, tackleShop: 0.86, garage: 1.24,
  inn: 1.46, bakery: 0.90, windmill: 0.76, cottage: 1.45, kiosk: 0.72, lodge: 2.66,
  hut: 0.87, boathouse: 2.69, pier: 0.35,
};

function worldPoint({ x, z, ry = 0 }, dx, dz) {
  return { x: x + dx * cos(ry) + dz * sin(ry), z: z - dx * sin(ry) + dz * cos(ry) };
}

/** Oriented ground-plane blockers for the walls. The kiosk is open on three sides. */
export function solidsFor(b) {
  const { x, z, w, d, ry = 0, kind } = b;
  if (kind === "pier" || !Object.hasOwn(ENTRANCE_CLEARANCE, kind)) return [];
  if (kind === "kiosk") {
    const thickness = 0.18;
    return [{ ...worldPoint(b, 0, -d / 2 + thickness / 2), w, d: thickness, ry }];
  }
  return [{ x, z, w, d, ry }];
}

/** Stand outside the approach facing the door or counter. For piers the approach is the shore end (-Z). */
export function doorFor(b) {
  const pier = b.kind === "pier";
  const distance = b.d / 2 + (ENTRANCE_CLEARANCE[b.kind] ?? 0.75);
  const facing = (b.ry ?? 0) + (pier ? 0 : PI);
  return { ...worldPoint(b, 0, pier ? -distance : distance), facing };
}

/** Add static parts to the caller's Kit. Any returned pivot is already in world space. */
export function buildBuilding(kit, mats, b) {
  if (!Object.hasOwn(BUILDERS, b.kind)) return {};
  kit.push(b.x, 0, b.z, b.ry ?? 0);
  try {
    const pivot = BUILDERS[b.kind](kit, mats, b);
    if (!pivot) return {};
    const { object, x, y, z } = pivot;
    object.position.set(x, y, z);
    object.applyMatrix4(kit.top);
    return { dynamic: object };
  } finally {
    kit.pop();
  }
}

const BUILDERS = {
  home, permitOffice, generalStore, tackleShop, garage, inn, bakery,
  windmill, cottage, kiosk, lodge, hut, boathouse, pier,
};

function kiosk(k, M, { w, d }) {
  const edge = w / 2 - 0.13;
  const front = d / 2;
  const counterW = w - 0.5;
  box(k, M.plankDark, w, 0.18, d, 0, 0.09);
  box(k, M.wood, w, 2.8, 0.18, 0, 1.58, -front + 0.09);
  for (const x of [-edge, edge]) {
    for (const z of [-front + 0.13, front - 0.17]) box(k, M.woodDark, 0.19, 3.18, 0.19, x, 1.69, z);
  }
  windowUnit(k, M, { x: 0.85, y: 1.78, z: -front + 0.18, w: 1.3, h: 0.9 });
  windowUnit(k, M, { x: 0.85, y: 1.78, z: -front, ry: PI, w: 1.3, h: 0.9 });

  const roofW = w + 0.65;
  const panelW = roofW / 9;
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * panelW;
    const cloth = i % 2 ? M.cream : M.boatTrim;
    box(k, cloth, panelW, 0.11, Math.hypot(d + 0.64, 0.78), x, 3.48, 0.08, [Math.atan2(0.78, d + 0.64), 0, 0]);
    box(k, cloth, panelW, 0.26, 0.09, x, 2.99, front + 0.40);
  }
  box(k, M.woodDark, counterW, 1.00, 0.60, 0, 0.68, front - 0.60);
  box(k, M.woodLight, counterW + 0.16, 0.12, 0.76, 0, 1.23, front - 0.60);
  for (let i = 0; i < 6; i++) {
    box(k, i % 2 ? M.wood : M.plankDark, counterW / 6 - 0.025, 0.69, 0.08,
      (i - 2.5) * counterW / 6, 0.70, front - 0.28);
  }

  const iceX = -w * 0.25;
  const iceZ = front - 0.70;
  box(k, M.boatTrim, 1.32, 0.27, 0.75, iceX, 1.42, iceZ);
  box(k, M.cream, 1.39, 0.09, 0.79, iceX, 1.58, iceZ);
  box(k, M.boatHull, 1.15, 0.06, 0.62, iceX, 1.63, iceZ);
  for (let i = 0; i < 4; i++) {
    k.part(G.ico(0.12), M.white, [iceX - 0.43 + i * 0.27, 1.65, iceZ + (i % 2 ? 0.10 : -0.07)], [0.2, i, 0.4]);
  }
  k.push(w * 0.26, 1.30, front - 0.59, 0, 0.7);
  prop(k, M, "tacklebox");
  k.pop();

  // A red and cream fishing float marks the bait counter.
  box(k, M.woodDark, 1.22, 0.82, 0.14, 0.40, 2.70, front + 0.34);
  box(k, M.cream, 1.02, 0.65, 0.10, 0.40, 2.70, front + 0.42);
  k.part(G.sphere(0.20, 8, 4), M.roofRed, [0.40, 2.68, front + 0.49], [0, 0, -0.36], [0.73, 1.12, 0.42]);
  box(k, M.yellow, 0.04, 0.27, 0.06, 0.48, 2.87, front + 0.52, [0, 0, -0.34]);
}

function lodge(k, M, { w, d }) {
  const sill = 0.34;
  const eaves = 4.12;
  const front = d / 2;
  const radius = 0.22;
  base(k, M, w, d, sill);
  box(k, M.woodDark, w - 0.20, eaves - sill, d - 0.20, 0, (eaves + sill) / 2);
  // Alternating timber courses interlock over the corners.
  for (let i = 0; i < 9; i++) {
    const y = sill + 0.23 + i * 0.42;
    const timber = i % 3 ? M.wood : M.trunk;
    const overX = i % 2 ? -0.10 : 0.12;
    const overZ = i % 2 ? 0.12 : -0.10;
    for (const side of [-1, 1]) {
      k.part(G.cyl(radius, radius, w + overX, 6), timber, [0, y, side * (front - 0.12)], [0, 0, PI / 2]);
      k.part(G.cyl(radius, radius, d + overZ, 6), timber, [side * (w / 2 - 0.12), y, 0], [PI / 2, 0, 0]);
    }
  }
  roof(k, M, w, d, eaves, 2.25, M.roofGreen, M.roofGreenDark, M.wood);
  box(k, M.woodDark, 0.24, 2.08, 0.14, 0, eaves + 0.98, front + 0.035);
  for (const x of [-w * 0.27, w * 0.27]) {
    windowUnit(k, M, { x, y: 1.98, z: front + 0.12, w: 1.35, h: 1.28, shutter: M.roofGreen });
  }
  for (const side of [-1, 1]) {
    windowUnit(k, M, { x: side * (w / 2 + 0.12), y: 1.98, z: 0, ry: side * PI / 2, shutter: M.roofGreen });
  }
  windowUnit(k, M, { x: 0, y: 1.91, z: -front - 0.12, ry: PI, w: 1.30, h: 1.10 });
  door(k, M, front + 0.12, sill, M.terracotta, { w: 1.52, h: 2.38, glass: true });

  const deckW = w * 0.82;
  const porchZ = front + 0.87;
  box(k, M.woodDark, deckW, 0.20, 1.78, 0, 0.21, porchZ);
  for (let i = 0; i < 6; i++) box(k, i % 2 ? M.plank : M.plankDark, deckW, 0.05, 0.28, 0, 0.315, front + 0.13 + i * 0.29);
  box(k, M.stone, 2.20, 0.15, 0.60, 0, 0.075, front + 2.03);
  box(k, M.stoneLight, 1.96, 0.26, 0.40, 0, 0.13, front + 1.82);
  for (const x of [-deckW / 2 + 0.22, deckW / 2 - 0.22]) {
    box(k, M.woodDark, 0.24, 2.81, 0.24, x, 1.746, front + 1.54);
    rod(k, M.wood, 0.082, [x, 2.49, front + 1.54], [x, 3.09, front + 0.98]);
    const inner = x * 0.41;
    fenceLine(k, M, [x, front + 1.54], [inner, front + 1.54]);
  }
  box(k, M.roofGreen, deckW + 0.46, 0.18, 2.04, 0, 3.40, front + 0.81, [0.26, 0, 0]);
  box(k, M.woodDark, deckW + 0.58, 0.22, 0.18, 0, 3.10, front + 1.82);
  lantern(k, M, -1.15, 2.25, front + 0.15);
  lantern(k, M, 1.15, 2.25, front + 0.15);
  k.push(w * 0.28, 0.34, front + 0.61, PI);
  prop(k, M, "bench");
  k.pop();
}

function hut(k, M, { w, d }) {
  const stoneTop = 1.38;
  const eaves = 3.15;
  const front = d / 2;
  base(k, M, w, d, 0.26);
  box(k, M.stoneDark, w, stoneTop - 0.26, d, 0, (stoneTop + 0.26) / 2);
  box(k, M.trunk, w, eaves - stoneTop, d, 0, (eaves + stoneTop) / 2);
  const granite = [M.stone, M.stoneLight, M.stoneDark];
  for (let row = 0; row < 3; row++) {
    const y = 0.44 + row * 0.37;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const x = (i - 3) * w / 7 + (row === 1 ? 0.15 : -0.04);
        if (side > 0 && Math.abs(x) < 0.56) continue;
        box(k, granite[(i + row * 2) % 3], w / 7 - 0.07, 0.30, 0.11, x, y + (i % 2 ? 0.017 : 0), side * front, [0, 0, (i % 3 - 1) * 0.038]);
      }
      for (let i = 0; i < 5; i++) {
        const z = (i - 2) * d / 5 + (row === 1 ? 0.13 : -0.04);
        box(k, granite[(i + row) % 3], 0.11, 0.30, d / 5 - 0.07, side * w / 2, y, z, [(i % 3 - 1) * 0.037, 0, 0]);
      }
    }
  }
  for (const y of [1.50, 1.90, 2.30, 2.70]) {
    for (const side of [-1, 1]) {
      box(k, M.woodDark, w, 0.065, 0.07, 0, y, side * front);
      box(k, M.woodDark, 0.07, 0.065, d, side * w / 2, y, 0);
    }
  }
  roof(k, M, w, d, eaves, 2.35, M.stoneDark, M.woodDark, M.wood);
  const flueX = -w * 0.29;
  const flueZ = -d * 0.22;
  box(k, M.stone, 0.69, 2.20, 0.65, flueX, 4.62, flueZ);
  box(k, M.stoneLight, 0.85, 0.16, 0.81, flueX, 5.79, flueZ);
  box(k, M.stoneDark, 0.53, 0.09, 0.49, flueX, 5.89, flueZ);
  for (const x of [-w * 0.27, w * 0.27]) {
    windowUnit(k, M, { x, y: 1.95, z: front + 0.06, w: 0.96, h: 0.96, shutter: M.woodDark });
  }
  windowUnit(k, M, { x: w / 2 + 0.06, y: 2.07, z: -0.53, ry: PI / 2, w: 1.06, h: 0.91 });
  door(k, M, front + 0.08, 0.24, M.roofRedDark, { w: 1.42, h: 2.30 });
  box(k, M.stoneLight, 1.94, 0.22, 0.72, 0, 0.11, front + 0.26);
  lantern(k, M, 1.03, 2.29, front + 0.16);
  k.push(w / 2 + 0.65, 0, -d * 0.30, PI / 2, 0.64);
  prop(k, M, "log");
  k.pop();
}

const BUOY_STRAP = new THREE.TorusGeometry(0.365, 0.107, 5, 3, PI / 4);

function boathouse(k, M, { w, d }) {
  const sill = 0.36;
  const eaves = 3.98;
  const front = d / 2;
  base(k, M, w, d, sill);
  box(k, M.boatTrim, w, eaves - sill, d, 0, (eaves + sill) / 2);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 14; i++) {
      const x = (i - 6.5) * w / 14;
      box(k, i % 3 ? M.boatTrim : M.blue, w / 14 - 0.033, eaves - sill, 0.09, x, (eaves + sill) / 2, side * front);
    }
    for (let i = 0; i < 10; i++) {
      const z = (i - 4.5) * d / 10;
      box(k, i % 3 ? M.boatTrim : M.blue, 0.09, eaves - sill, d / 10 - 0.041, side * w / 2, (eaves + sill) / 2, z);
    }
    box(k, M.cream, 0.16, 0.17, d + 0.16, side * w / 2, sill + 0.06);
    windowUnit(k, M, { x: side * (w / 2 + 0.065), y: 1.94, z: 0.25, ry: side * PI / 2, w: 1.65, h: 1.09 });
  }
  roof(k, M, w, d, eaves, 1.76, M.roofRed, M.roofRedDark, M.boatTrim);
  windowUnit(k, M, { y: 4.53, z: front + 0.055, w: 1.17, h: 0.65 });
  box(k, M.woodDark, 3.33, 2.96, 0.21, 0, sill + 1.48, front + 0.095);
  for (const side of [-1, 1]) {
    box(k, M.cream, 1.49, 2.70, 0.11, side * 0.78, sill + 1.35, front + 0.20);
    const zx = front + 0.267;
    box(k, M.boatTrim, 1.42, 0.12, 0.09, side * 0.78, 1.11, zx);
    box(k, M.boatTrim, 1.42, 0.12, 0.09, side * 0.78, 2.34, zx);
    rod(k, M.boatTrim, 0.041, [side * 0.14, 1.11, zx], [side * 1.40, 2.34, zx], 4);
    box(k, M.metal, 0.10, 0.17, 0.08, side * 0.19, 1.78, zx + 0.04);
  }

  const buoyX = w * 0.35;
  const buoyZ = front + 0.19;
  k.part(G.torus(0.365, 0.104, 6, 14), M.cream, [buoyX, 2.37, buoyZ]);
  for (let i = 0; i < 4; i++) {
    k.part(BUOY_STRAP, M.red, [buoyX, 2.37, buoyZ], [0, 0, i * PI / 2 + PI / 8]);
  }
  lantern(k, M, buoyX, 3.27, front + 0.11);

  // Diamond net hung to dry against the front.
  const netX = -w * 0.34;
  const netZ = front + 0.14;
  box(k, M.woodDark, 1.63, 0.13, 0.16, netX, 2.93, netZ);
  for (let i = -2; i <= 2; i++) {
    const t = i * 0.25;
    rod(k, M.rope, 0.019, [netX + t - 0.26, 2.84, netZ], [netX + t + 0.26, 1.48, netZ + 0.09], 4);
    rod(k, M.rope, 0.019, [netX + t + 0.26, 2.84, netZ], [netX + t - 0.26, 1.48, netZ + 0.09], 4);
  }
  for (let i = -2; i <= 2; i++) {
    k.part(G.sphere(0.09, 6, 4), M.terracotta, [netX + i * 0.29, 2.96, netZ + 0.04]);
  }

  const ramp = 2.45;
  k.push(0, 0.20, front + ramp / 2, 0, 1, Math.atan2(0.32, ramp));
  for (let i = 0; i < 8; i++) {
    box(k, i % 3 ? M.plank : M.plankDark, 3.40, 0.09, ramp / 8 - 0.025, 0, 0, (i - 3.5) * ramp / 8);
  }
  for (const x of [-1.40, 1.40]) box(k, M.woodDark, 0.19, 0.12, ramp, x, -0.07, 0);
  k.pop();
}

function windmill(k, M, { w, d }) {
  const towerW = w * 0.50;
  const towerD = d * 0.50;
  const scale = [towerW, 1, towerD];
  const front = d / 2;
  const hubY = 5.78;
  const hubZ = towerD * 0.72 + 0.56;
  k.part(G.cyl(0.91, 1, 0.34, 10), M.stoneDark, [0, 0.17, 0], [0, 0, 0], scale);
  k.part(G.cyl(0.81, 0.93, 2.80, 10), M.stone, [0, 1.69, 0], [0, 0, 0], scale);
  k.part(G.cyl(0.80, 0.85, 0.21, 10), M.stoneLight, [0, 2.95, 0], [0, 0, 0], scale);
  k.part(G.cyl(0.67, 0.80, 3.23, 10), M.plaster, [0, 4.66, 0], [0, 0, 0], scale);
  k.part(G.cyl(0.79, 0.74, 0.22, 10), M.woodDark, [0, 6.21, 0], [0, 0, 0], scale);
  k.part(G.cyl(0.47, 0.83, 1.13, 10), M.roofRed, [0, 6.82, 0], [0, 0, 0], scale);
  k.part(G.cyl(0.055, 0.48, 0.82, 10), M.roofRedDark, [0, 7.79, 0], [0, 0, 0], scale);
  k.part(G.sphere(0.21, 8, 5), M.woodLight, [0, 8.29, 0]);

  for (let i = 0; i < 10; i++) {
    const a = i * PI / 5;
    const x = Math.sin(a);
    const z = Math.cos(a);
    const r = 0.774;
    rod(k, M.woodDark, 0.09, [x * towerW * (r + 0.026), 3.08, z * towerD * (r + 0.026)],
      [x * towerW * (r - 0.105), 6.16, z * towerD * (r - 0.105)], 4);
    if (i !== 0) {
      const y = i % 2 ? 1.06 : 1.75;
      const stoneR = 0.94 - y * 0.037;
      box(k, i % 3 ? M.stoneLight : M.stoneDark, 0.75, 0.26, 0.12, x * towerW * stoneR, y, z * towerD * stoneR, [0, a, 0]);
    }
  }
  for (const side of [-1, 1]) {
    windowUnit(k, M, { x: side * towerW * 0.76, y: 4.28, z: 0, ry: side * PI / 2, w: 0.96, h: 1.14, shutter: M.wood });
  }
  windowUnit(k, M, { y: 4.31, z: -towerD * 0.76, ry: PI, w: 1.03, h: 1.12, shutter: M.wood });
  box(k, M.stone, 1.85, 2.47, 0.56, 0, 1.42, front - 0.24);
  box(k, M.stoneLight, 2.00, 0.21, 0.64, 0, 2.68, front - 0.20);
  box(k, M.stoneLight, 1.84, 0.18, 0.65, 0, 0.09, front + 0.19);
  door(k, M, front + 0.06, 0.19, M.roofGreen, { w: 1.38, h: 2.23, glass: true });
  lantern(k, M, 1.2, 1.99, front - 0.05);
  k.part(G.cyl(0.16, 0.23, 1.09, 8), M.metal, [0, hubY, hubZ - 0.52], [PI / 2, 0, 0]);

  const object = new THREE.Group();
  object.name = "windmillSails";
  const blade = new Kit(new GroupSink(object));
  for (let i = 0; i < 4; i++) {
    blade.push(0, 0, 0, 0, 1, 0, i * PI / 2);
    box(blade, M.woodDark, 0.17, 3.55, 0.16, 0, 1.80);
    box(blade, M.sail, 0.98, 1.94, 0.085, 0.40, 2.42, 0.02, [0, 0, 0.105]);
    box(blade, M.woodDark, 0.10, 1.99, 0.10, 0.89, 2.42, 0.02, [0, 0, 0.105]);
    for (const y of [1.43, 2.06, 2.69, 3.34]) {
      box(blade, M.wood, 0.98 - (y - 1.4) * 0.10, 0.09, 0.12, 0.44 - (y - 1.4) * 0.045, y, 0.027);
    }
    blade.pop();
  }
  blade.part(G.cyl(0.29, 0.36, 0.35, 10), M.wood, [0, 0, 0.13], [PI / 2, 0, 0]);
  blade.part(G.cyl(0.14, 0.17, 0.09, 8), M.metal, [0, 0, 0.36], [PI / 2, 0, 0]);
  return { object, x: 0, y: hubY, z: hubZ };
}

function pierDeck(k, M, w, length, damaged = false) {
  const boards = Math.max(2, Math.min(42, Math.round(length / 0.46)));
  const spacing = length / boards;
  for (let i = 0; i < boards; i++) {
    const chip = damaged && i % 8 === 5;
    if (damaged && i % 9 === 4) continue;
    const z = (i + 0.5) * spacing - length / 2;
    const x = chip ? -w * 0.21 : 0;
    box(k, i % 3 ? M.plank : M.plankDark, chip ? w * 0.58 : w, 0.15, spacing * 0.94, x, 0, z,
      [0, damaged ? (i % 3 - 1) * 0.014 : 0, chip ? -0.08 : 0]);
  }
  for (const x of [-w * 0.32, w * 0.32]) box(k, M.woodDark, 0.19, 0.24, length, x, -0.14);
}

function pier(k, M, { w, d, broken }) {
  const deckY = 0.47;
  const span = broken ? d * 0.74 : d;
  k.push(0, deckY, (span - d) / 2);
  pierDeck(k, M, w, span, broken);
  k.pop();

  const stations = Math.max(2, Math.min(7, Math.round(span / 3.1) + 1));
  const inset = Math.min(0.34, span * 0.20);
  const run = (span - inset * 2) / (stations - 1);
  for (let i = 0; i < stations; i++) {
    const z = -d / 2 + inset + i * run;
    for (const side of [-1, 1]) {
      const x = side * (w / 2 - 0.17);
      const short = broken && i === stations - 1 && side > 0;
      const tint = i % 2 ? M.wood : M.woodDark;
      k.part(G.cyl(0.14, 0.20, short ? 1.84 : 2.70, 7), tint, [x, short ? -0.66 : -0.25, z],
        [broken && i > stations - 3 ? -0.11 : 0, 0, short ? -0.24 : 0]);
      if (!short) k.part(G.cyl(0.16, 0.16, 0.09, 7), M.rope, [x, 0.95, z]);
      if (i === stations - 1 || (broken && i >= stations - 2)) continue;
      rod(k, M.rope, 0.025, [x, 0.94, z], [x, 0.78, z + run / 2], 4);
      rod(k, M.rope, 0.025, [x, 0.78, z + run / 2], [x, 0.94, z + run], 4);
    }
  }

  if (broken) {
    const gapLength = Math.min(0.46, d * 0.10);
    const tail = d - span - gapLength;
    const gap = span - d / 2 + gapLength;
    const dip = 0.31;
    const z = gap + tail * Math.cos(dip) / 2;
    k.push(w * 0.10, deckY - tail * Math.sin(dip) / 2, z, -0.11, 1, dip, 0.13);
    pierDeck(k, M, w * 0.82, tail, true);
    k.pop();
    k.part(G.cyl(0.10, 0.17, 1.73, 7), M.woodDark, [-w * 0.27, -0.76, z], [0.14, 0, -0.17]);
  } else {
    const end = d / 2 - 0.32;
    box(k, M.woodDark, w, 0.16, 0.19, 0, deckY + 0.03, end + 0.19);
    for (const x of [-w * 0.30, w * 0.30]) {
      box(k, M.metal, 0.14, 0.18, 0.15, x, 0.63, end - 0.17);
      box(k, M.metal, 0.36, 0.10, 0.15, x, 0.76, end - 0.17);
    }
  }
}
