// Low-poly village kit. Closed faÃ§ades use local +Z for their front.
import * as THREE from "three";
import { G, GroupSink, Kit, windCloth } from "../kit.js";
import { fenceLine, prop } from "../models.js";
import { foliageCrowns, pebbleStones } from "./sceneryShapes.js";
import { WALL_OUT, cottageVariant, decorFor, solidsFor, worldPoint } from "../../game/decor.js";

export { decorFor, solidsFor };

const { PI, cos, sin } = Math;
const UNIT_BOX = G.box(1, 1, 1);
const FRONT_DISC = [PI / 2, 0, 0];
const UP = new THREE.Vector3(0, 1, 0);
const SIDES = [-1, 1];
const paintCache = new WeakMap();
const ROOF_TONES = [0.74, 0.88, 1.0, 1.10, 1.25];

// These standard materials are still combined by the world's per-chunk colour bake.
function paint(material, brightness, color) {
  let variants = paintCache.get(material);
  if (!variants) {
    variants = new Map();
    paintCache.set(material, variants);
  }
  const key = `${brightness}:${color ?? ""}`;
  if (!variants.has(key)) {
    const variant = material.clone();
    if (color) variant.color.set(color);
    variant.color.multiplyScalar(brightness);
    variants.set(key, variant);
  }
  return variants.get(key);
}

function facetGeometry(positions) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function stoneFace(outline, center) {
  const positions = [];
  for (let i = 0; i < outline.length; i++) {
    positions.push(...outline[i], ...outline[(i + 1) % outline.length], ...center);
  }
  return facetGeometry(positions);
}

const FOUNDATION_FACES = [
  stoneFace([[-0.48, -0.31, 0], [0.19, -0.5, 0], [0.50, -0.37, 0], [0.38, 0.34, 0], [-0.28, 0.47, 0], [-0.50, 0.17, 0]], [0.03, -0.1, 0.82]),
  stoneFace([[-0.48, -0.38, 0], [0.37, -0.49, 0], [0.50, -0.17, 0], [0.41, 0.32, 0], [-0.12, 0.50, 0], [-0.50, 0.24, 0]], [-0.08, 0.04, 0.64]),
  stoneFace([[-0.50, -0.18, 0], [-0.32, -0.47, 0], [0.33, -0.42, 0], [0.50, 0.08, 0], [0.32, 0.40, 0], [-0.44, 0.44, 0]], [-0.13, 0.06, 0.70]),
];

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
  const colors = [M.stone, paint(M.stone, 0.78), paint(M.stone, 0.92), M.stoneLight, paint(M.stone, 1, "#929783")];
  for (let side = 0; side < 4; side++) {
    const span = side % 2 ? d : w;
    const depth = side % 2 ? w : d;
    k.push(0, 0, 0, side * PI / 2);
    const layers = h > 0.43 ? 2 : 1;
    for (let row = 0; row < layers; row++) {
      const count = Math.max(2, Math.round(span / 0.78) + row);
      for (let i = 0; i < count; i++) {
        const x = span * ((i + 0.5) / count - 0.5);
        const variation = i * 7 + row * 11 + side * 3;
        const tilt = ((variation % 5) - 2) * 0.024;
        k.part(FOUNDATION_FACES[variation % FOUNDATION_FACES.length], colors[variation % colors.length],
          [x, h * ((row + 0.5) / layers) + tilt * 0.16, depth / 2 + 0.006], [0, 0, tilt],
          [span / count - 0.035, h * 0.92 / layers, 0.05]);
      }
    }
    k.pop();
  }
}

function shell(k, M, w, d, eaves, walls, frame = M.woodDark, plinth = 0.28) {
  base(k, M, w, d, plinth);
  box(k, wallPaint(M, walls), w, eaves - plinth, d, 0, (eaves + plinth) / 2);
  for (const x of SIDES.map(s => s * w / 2)) {
    for (const z of SIDES.map(s => s * d / 2)) {
      box(k, frame, 0.22, eaves - plinth, 0.22, x, (eaves + plinth) / 2, z);
    }
    box(k, frame, 0.18, 0.18, d + 0.12, x, eaves - 0.08);
  }
  for (const z of [-d / 2, d / 2]) box(k, frame, w + 0.12, 0.18, 0.18, 0, eaves - 0.08, z);
  if (walls === M.woodLight || walls === M.plank || walls === M.boatTrim) {
    lapBoards(k, w, d, plinth, eaves, paint(wallPaint(M, walls), 0.85));
  }
}

function wallPaint(M, material) {
  if (material === M.plaster) return paint(material, 1, "#d5b998");
  if (material === M.cream) return paint(material, 1, "#e4d1ad");
  if (material === M.boatTrim) return paint(material, 1, "#778f80");
  return material;
}

function lapBoards(k, w, d, sill, eaves, seam) {
  const count = Math.max(3, Math.round((eaves - sill) / 0.40));
  for (let i = 1; i < count; i++) {
    const y = sill + (eaves - sill) * i / count;
    for (const side of SIDES) {
      box(k, seam, w - 0.16, 0.042, 0.027, 0, y, side * d / 2);
      box(k, seam, 0.027, 0.042, d - 0.16, side * w / 2, y);
    }
  }
}

const GABLE = new THREE.ExtrudeGeometry(new THREE.Shape([
  new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1),
]), { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);

const shingleCache = new Map();

function shingleProfile(w, d, rise, bias) {
  const key = `${w}:${d}:${rise}:${bias}`;
  if (shingleCache.has(key)) return shingleCache.get(key);
  const groups = ROOF_TONES.map(() => []);
  const length = d + 0.84;
  const columns = Math.max(6, Math.round(length / 0.89));
  const column = length / columns;
  for (const side of SIDES) {
    const span = w / 2 - side * bias;
    const run = span + 0.36;
    const slope = rise / span;
    const rows = Math.max(5, Math.min(7, Math.round(run / 0.69)));
    for (let row = 0; row < rows; row++) {
      const innerX = row * run / rows;
      const outerX = (row + 1) * run / rows;
      for (let i = 0; i <= columns; i++) {
        const offset = (row % 2) * column * 0.5;
        const start = -length / 2 + i * column - offset;
        const a = Math.max(start + 0.014, -length / 2);
        const b = Math.min(start + column - 0.014, length / 2);
        if (b - a < 0.04) continue;
        const variation = (i * 13 + row * 17 + side * 11 + 12) % 29;
        const inner = 0.051 + variation * 0.0007;
        const lip = 0.087 + variation * 0.0011;
        const corner = variation % 3 === 0 ? 0.029 : 0;
        const nearLeft = [bias + side * innerX, inner - innerX * slope, a];
        const nearRight = [bias + side * innerX, inner - innerX * slope, b];
        const farLeft = [bias + side * (outerX - corner), lip - (outerX - corner) * slope, a];
        const farRight = [bias + side * outerX, lip - outerX * slope, b];
        const tint = groups[variation % ROOF_TONES.length];
        if (side > 0) tint.push(...nearLeft, ...farRight, ...farLeft, ...nearLeft, ...nearRight, ...farRight);
        else tint.push(...nearLeft, ...farLeft, ...farRight, ...nearLeft, ...farRight, ...nearRight);
      }
    }
  }
  const profile = groups.map(facetGeometry);
  shingleCache.set(key, profile);
  return profile;
}

/** Gable faces the street; to run the ridge across the front, swap w/d under a quarter turn. */
function roof(k, M, w, d, eaves, rise, roofMat, trim, gableMat, ridgeOffset = 0) {
  const bias = ridgeOffset * w;
  const material = wallPaint(M, gableMat);
  if (bias === 0) k.part(GABLE, material, [0, eaves, 0], undefined, [w, rise, d]);
  else {
    const gables = [];
    for (const side of SIDES) {
      const z = side * d / 2;
      gables.push(-side * w / 2, 0, z, side * w / 2, 0, z, bias, rise, z);
    }
    k.part(facetGeometry(gables), material, [0, eaves, 0]);
  }
  const length = d + 0.84;
  const ridgeY = eaves + rise;
  const color = roofMat === M.roofGreen || roofMat === M.roofGreenDark ? "#778251"
    : roofMat === M.roofHome || roofMat === M.boatTrim ? "#647f7d"
      : roofMat === M.roofRed || roofMat === M.roofRedDark ? "#ab7059" : undefined;
  const roofPaint = paint(roofMat, 1, color);
  for (const side of SIDES) {
    const span = w / 2 - side * bias;
    const run = span + 0.36;
    const pitch = Math.atan2(rise, span);
    const slopeLength = run / cos(pitch);
    const angle = -side * pitch;
    const center = bias + side * run / 2;
    box(k, paint(roofPaint, 0.65), slopeLength + 0.025, 0.078, length, center,
      ridgeY - run * Math.tan(pitch) / 2, 0, [0, 0, angle]);
    for (const z of [-length / 2, length / 2]) {
      box(k, trim, slopeLength + 0.08, 0.19, 0.14, center,
        ridgeY - run / 2 * Math.tan(pitch) + 0.04, z, [0, 0, angle]);
    }
  }
  for (const [i, geometry] of shingleProfile(w, d, rise, bias).entries()) {
    if (geometry.attributes.position.count) k.part(geometry, paint(roofPaint, ROOF_TONES[i]), [0, ridgeY, 0]);
  }
  box(k, trim, 0.20, 0.13, length + 0.13, bias, ridgeY + 0.095);
}

function crossRoof(k, M, w, d, eaves, rise, paint, trim, gable, ridgeOffset = 0) {
  k.push(0, 0, 0, PI / 2);
  roof(k, M, d, w, eaves, rise, paint, trim, gable, ridgeOffset);
  k.pop();
}

const hipCache = new Map();
function hipProfile(w, d, rise) {
  const key = `${w}:${d}:${rise}`;
  if (hipCache.has(key)) return hipCache.get(key);
  const x = w / 2 + 0.34, z = d / 2 + 0.31;
  const ridge = Math.max(0, x - z * 0.83);
  const rim = [[-x, 0, z], [x, 0, z], [x, 0, -z], [-x, 0, -z]];
  const peaks = [[-ridge, rise, 0], [ridge, rise, 0], [ridge, rise, 0], [-ridge, rise, 0]];
  const mix3 = (from, to, t) => from.map((value, i) => value + (to[i] - value) * t);
  const groups = ROOF_TONES.map(() => []);
  const deck = [];
  for (let side = 0; side < 4; side++) {
    const next = (side + 1) % 4;
    const point = (r, u, lift = 0) => {
      const a = mix3(rim[side], peaks[side], r), b = mix3(rim[next], peaks[next], r);
      const p = mix3(a, b, u);
      p[1] += lift;
      return p;
    };
    deck.push(...point(0, 0), ...point(0, 1), ...point(1, 0));
    if (side % 2 === 0 && ridge) deck.push(...point(0, 1), ...point(1, 1), ...point(1, 0));
    const columns = Math.max(5, Math.round((side % 2 ? d : w) / 0.83));
    const rows = Math.max(3, Math.round(Math.min(w, d) * 0.65));
    for (let row = 0; row < rows; row++) {
      for (let i = 0; i <= columns; i++) {
        const shift = (row % 2) * 0.5;
        const u1 = Math.max(0, (i - shift + 0.024) / columns);
        const u2 = Math.min(1, (i - shift + 0.976) / columns);
        if (u2 <= u1) continue;
        const r1 = row / rows, r2 = (row + 1) / rows;
        const tone = (i * 3 + side * 4 + row * 2 + i % 4) % groups.length;
        const p = point(r1, u1, 0.058), q = point(r1, u2, 0.058);
        const a = point(r2, u1, 0.014), b = point(r2, u2, 0.014);
        groups[tone].push(...p, ...q, ...a);
        if (r2 < 1 || (side % 2 === 0 && ridge)) groups[tone].push(...q, ...b, ...a);
      }
    }
  }
  const profile = { deck: facetGeometry(deck), tiles: groups.map(facetGeometry), ridge };
  hipCache.set(key, profile);
  return profile;
}

function hipRoof(k, w, d, eaves, rise, material, trim) {
  const { deck, tiles, ridge } = hipProfile(w, d, rise);
  k.part(deck, paint(material, 0.67), [0, eaves, 0]);
  for (const [i, geometry] of tiles.entries()) {
    if (geometry.attributes.position.count) k.part(geometry, paint(material, ROOF_TONES[i]), [0, eaves, 0]);
  }
  for (const side of SIDES) {
    box(k, trim, w + 0.72, 0.16, 0.13, 0, eaves, side * (d / 2 + 0.31));
    box(k, trim, 0.13, 0.16, d + 0.72, side * (w / 2 + 0.34), eaves, 0);
  }
  box(k, trim, ridge * 2 + 0.17, 0.11, 0.16, 0, eaves + rise + 0.053);
}

function windowUnit(k, M, { x = 0, y, z, ry = 0, w = 1.25, h = 1.25, shutter, flowers = false }) {
  k.push(x, y, z, ry);
  const trim = wallPaint(M, M.cream);
  box(k, M.woodDark, w + 0.23, h + 0.21, 0.11);
  box(k, trim, w + 0.16, h + 0.15, 0.14, 0, 0, 0.016);
  box(k, M[BUILDING_WINDOW], w, h, 0.08, 0, 0, 0.077);
  box(k, trim, 0.056, h, 0.055, 0, 0, 0.127);
  box(k, trim, w, 0.056, 0.055, 0, 0, 0.127);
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

function clothPanel(k, mat, w, h, d, x, y, z, pinnedEdge, rotation) {
  const { box: panel, cloth } = windCloth(mat, pinnedEdge);
  k.part(panel, cloth, [x, y, z], rotation, [w, h, d]);
}

function awning(k, M, z, w, y, paint, stripe = M.cream, count = 9) {
  const step = w / count;
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * step - w * 0.5;
    const colour = i % 2 ? stripe : paint;
    clothPanel(k, colour, step - 0.016, 0.095, 1.37, x, y, z + 0.69, "back", [0.26, 0, 0]);
    clothPanel(k, colour, step - 0.022, 0.29, 0.07, x, y - 0.28, z + 1.34, "top");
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

function clockFace(k, M, y, z, turn = 0) {
  k.push(0, y, z, turn);
  k.part(G.cyl(0.94, 0.94, 0.16, 16), M.woodDark, undefined, FRONT_DISC);
  k.part(G.cyl(0.80, 0.80, 0.10, 16), M.cream, [0, 0, 0.12], FRONT_DISC);
  for (let i = 0; i < 12; i++) {
    const angle = i * PI / 6;
    box(k, M.wood, 0.057, i % 3 ? 0.075 : 0.14, 0.045, 0.64 * sin(angle), 0.64 * cos(angle), 0.18, [0, 0, -angle]);
  }
  box(k, M.black, 0.075, 0.55, 0.05, 0.114, 0.241, 0.22, [0, 0, -0.5]);
  box(k, M.black, 0.075, 0.44, 0.05, -0.151, -0.07, 0.22, [0, 0, -1.27]);
  k.pop();
}

function plaque(k, M, { x = 0, y, z, side = 1, w, h, color }, symbol) {
  k.push(x, y, z, side < 0 ? PI : 0);
  box(k, M.woodDark, w + 0.14, h + 0.13, 0.14);
  box(k, color, w, h, 0.09, 0, 0, 0.09);
  symbol();
  k.pop();
}

function permitOffice(k, M, { w, d }) {
  const f = d / 2;
  const eaves = 4.65;
  const floor = 0.58;
  shell(k, M, w, d, eaves, M.cream, M.stoneDark, floor);
  const copper = paint(M.roofGreen, 1, "#789186");
  const civicStone = paint(M.stone, 1, "#bbae95");
  hipRoof(k, w, d, eaves, 1.38, copper, M.roofGreenDark);

  const towerW = 3.55, towerD = 3;
  k.push(0, 0, f - towerD / 2 + 0.08);
  box(k, civicStone, towerW, 4.8, towerD, 0, 6.62);
  for (const ribY of [5.45, 6.07, 8.29, 8.91]) {
    box(k, M.stoneLight, towerW + 0.15, 0.12, towerD + 0.15, 0, ribY);
  }
  for (const side of SIDES) {
    clockFace(k, M, 7.24, side * (towerD / 2 + 0.11), side > 0 ? 0 : PI);
    for (const x of [-towerW * 0.37, towerW * 0.37]) {
      box(k, M.stoneLight, 0.17, 2.98, 0.12, x, 7.47, side * (towerD / 2 + 0.055));
    }
    box(k, M.roofGreenDark, 0.07, 1.34, 0.73, side * (towerW / 2 + 0.02), 7.26, 0);
    for (const height of [6.82, 7.02, 7.22, 7.42, 7.61]) {
      box(k, M.woodDark, 0.065, 0.045, 0.60, side * (towerW / 2 + 0.065), height, 0);
    }
  }
  hipRoof(k, towerW + 0.08, towerD + 0.08, 9.02, 1.62, copper, M.roofGreenDark);
  k.part(G.ico(0.13), M.yellow, [0, 10.79, 0]);
  k.pop();
  box(k, M.stoneLight, w, 0.23, 0.20, 0, 3.76, f + 0.05);
  box(k, civicStone, 5.23, 0.52, 0.74, 0, 4.23, f + 0.17);
  for (const x of [-2.4, 2.4]) {
    box(k, M.stoneLight, 0.36, 3.56, 0.38, x, 2.36, f + 0.14);
    box(k, M.stoneDark, 0.57, 0.27, 0.55, x, floor + 0.13, f + 0.16);
  }
  steps(k, M, 4.89, f, floor, 3, 0.48);
  door(k, M, f, floor, M.boatTrim, { w: 1.80, h: 2.75, trim: M.woodDark, glass: true });
  plaque(k, M, { y: 4.22, z: f + 0.58, w: 1.60, h: 0.64, color: M.roofGreenDark }, () => {
    box(k, M.cream, 0.56, 0.45, 0.07, 0, 0, 0.16, [0, 0, 0.12]);
    for (const y of [-0.11, 0, 0.11]) box(k, M.wood, 0.33, 0.032, 0.026, 0.006, y, 0.205);
    k.part(G.ico(0.13), M.roofRed, [0.26, -0.13, 0.214], undefined, [1, 1, 0.36]);
  });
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
  const eaves = 3.88;
  const jade = paint(M.boatTrim, 1, "#60837c");
  const tile = paint(M.roofGreen, 1, "#7b875a");
  shell(k, M, w, d, eaves, M.sand, jade);
  hipRoof(k, w, d, eaves, 1.12, tile, M.roofGreenDark);
  awning(k, M, f, w - 0.18, 3.13, jade, M.cream, 11);
  door(k, M, f, 0.28, M.roofRed, { glass: true, trim: jade });
  steps(k, M, 1.65, f, 0.28, 2, 0.34);
  for (const x of [-w * 0.29, w * 0.29]) {
    windowUnit(k, M, { x, y: 1.76, z: f, w: 2.10, h: 1.26 });
    box(k, jade, 2.25, 0.56, 0.13, x, 0.69, f + 0.064);
  }
  windowUnit(k, M, { x: w / 2, y: 2.12, z: 0.5, ry: PI / 2, shutter: M.roofGreen });
  placeProp(k, M, "crate", 0, 2.4, f + 0.87, 0.12, 1.08);
  placeProp(k, M, "crate", 1, -2.35, f + 0.81, -0.08, 1.10);
  placeProp(k, M, "crate", 1, -3.32, f + 1.07, 0.20, 0.88);
  for (let i = 0; i < 6; i++) {
    const x = -2.61 + i % 3 * 0.26;
    k.part(G.ico(0.16), i % 2 ? M.orange : M.roofRed, [x, 0.84, f + 0.69 + Math.floor(i / 3) * 0.28]);
  }
  // The fish and ice sit on the counter's existing crate footprint.
  box(k, M.cream, 1.00, 0.12, 0.81, 2.41, 0.80, f + 0.84);
  box(k, paint(M.stoneLight, 1, "#a9c8c0"), 0.85, 0.085, 0.66, 2.41, 0.879, f + 0.84);
  for (let i = 0; i < 3; i++) {
    const body = [2.41, 0.956, f + 0.64 + i * 0.19];
    k.part(G.sphere(1, 8, 4), i === 1 ? M.boatTrim : M.steelLight, body, undefined, [0.24, 0.047, 0.075]);
    k.part(G.cone(0.074, 0.14, 3), M.steelLight, [body[0] - 0.29, body[1], body[2]], [PI / 2, 0, -PI / 2]);
  }
  for (const side of SIDES) {
    plaque(k, M, { y: 3.72, z: side * (f + 0.46), side, w: 3.63, h: 1.10, color: jade }, () => fishEmblem(k, M));
  }
}

function fishEmblem(k, M) {
  k.part(G.sphere(1, 10, 5), M.cream, [0.24, 0.02, 0.19], [0, 0, 0.04], [1.04, 0.37, 0.105]);
  k.part(G.cone(0.34, 0.58, 3), M.cream, [-0.94, 0.008, 0.20], [0, 0, -PI / 2], [1, 1, 0.26]);
  k.part(G.ico(0.085), M.woodDark, [0.90, 0.103, 0.28]);
  box(k, M.woodLight, 0.48, 0.071, 0.044, 0.22, 0.04, 0.30, [0, 0, -0.26]);
}

const HOOK_CREST = new THREE.TorusGeometry(0.36, 0.069, 5, 14, PI * 1.2);
function tackleEmblem(k, M) {
  const metal = M.cream;
  k.part(HOOK_CREST, metal, [-0.45, -0.08, 0.21], [0, 0, PI]);
  rod(k, metal, 0.069, [-0.81, -0.08, 0.21], [-0.80, 0.40, 0.21], 5);
  k.part(G.torus(0.105, 0.051, 5, 8), metal, [-0.80, 0.40, 0.21]);
  rod(k, metal, 0.05, [-0.16, 0.13, 0.21], [-0.30, 0.08, 0.22], 5);
  k.part(G.cyl(0.35, 0.35, 0.09, 12), M.woodLight, [0.53, 0, 0.20], FRONT_DISC);
  k.part(G.torus(0.26, 0.047, 5, 14), metal, [0.53, 0, 0.252]);
  for (const angle of [0, PI / 3, 2 * PI / 3]) box(k, metal, 0.39, 0.05, 0.045, 0.53, 0, 0.267, [0, 0, angle]);
}

function tackleShop(k, M, { w, d }) {
  const f = d / 2;
  const eaves = 3.65;
  const slate = paint(M.boatTrim, 1, "#506575");
  shell(k, M, w, d, eaves, M.boatTrim, slate);
  roof(k, M, w, d, eaves, 3.02, M.boatTrim, slate, M.boatTrim, 0.15);
  box(k, M.boatTrim, w, 0.41, 0.11, 0, 0.52, f + 0.027);
  door(k, M, f, 0.28, M.terracotta, { glass: true });
  steps(k, M, 1.65, f, 0.28, 2, 0.32);
  for (const side of SIDES) {
    const signY = side > 0 ? 4.86 : 5.08;
    for (const x of [-0.38, 1.19]) {
      box(k, M.woodDark, 0.10, 0.12, 0.53, x, signY + 0.39, side * (f + 0.22));
    }
    plaque(k, M, { x: w * 0.055, y: signY, z: side * (f + 0.47), side, w: 2.40, h: 1.15, color: slate },
      () => tackleEmblem(k, M));
  }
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
  const zinc = paint(M.stoneDark, 1, "#757d79");
  shell(k, M, w, d, eaves, M.plank, M.steelDark, 0.12);
  hipRoof(k, w, d, eaves, 0.97, zinc, M.steelDark);
  // A workshop clerestory gets a low metal cap and two continuous bands of glazing.
  box(k, M.woodDark, w * 0.59, 1.24, 1.82, 0, eaves + 0.87);
  for (const side of SIDES) {
    box(k, M[BUILDING_WINDOW], w * 0.55, 0.57, 0.085, 0, eaves + 1.14, side * 0.921);
    for (let i = -3; i <= 3; i++) {
      box(k, M.woodDark, 0.09, 0.62, 0.075, i * w * 0.078, eaves + 1.14, side * 0.975);
    }
  }
  crossRoof(k, M, w * 0.62, 1.84, eaves + 1.51, 0.38, zinc, M.steelDark, M.woodDark);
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
  for (const side of SIDES) {
    plaque(k, M, { y: 4.21, z: side * (f + 0.19), side, w: 2.86, h: 0.75, color: M.steelDark }, () => {
      box(k, M.steelLight, 1.20, 0.14, 0.09, -0.10, 0, 0.16, [0, 0, 0.20]);
      k.part(G.torus(0.17, 0.059, 4, 8), M.steelLight, [-0.79, -0.13, 0.18]);
      for (const jaw of SIDES) {
        box(k, M.steelLight, 0.44, 0.11, 0.09, 0.64, 0.13 + jaw * 0.12, 0.17, [0, 0, jaw * 0.35]);
      }
    });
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

function dormer(k, M, x, z, y, side, color, trim) {
  const w = 1.50, d = 1.30, wall = 1.39;
  k.push(x, y, z, side > 0 ? 0 : PI);
  box(k, wallPaint(M, M.plaster), w, wall, d, 0, wall / 2);
  roof(k, M, w, d, wall, 0.59, color, trim, M.plaster);
  windowUnit(k, M, { y: 0.75, z: d / 2, w: 0.67, h: 0.80 });
  k.pop();
}

function inn(k, M, { w, d }) {
  const f = d / 2;
  const eaves = 6.06;
  shell(k, M, w, d, eaves, M.cream);
  crossRoof(k, M, w, d, eaves, 2.30, M.roofRed, M.roofRedDark, M.plaster);
  for (const side of SIDES) {
    for (const x of [-w * 0.24, 0, w * 0.24]) dormer(k, M, x, side * d * 0.32, eaves + 0.53, side, M.roofRed, M.roofRedDark);
  }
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
  const brick = paint(M.terracotta, 1, "#ad765f");
  shell(k, M, w, d, eaves, M.plaster, brick);
  roof(k, M, w, d, eaves, 1.70, M.roofRed, M.roofRedDark, M.cream, -0.10);
  for (const side of SIDES) {
    box(k, brick, w - 0.16, 0.57, 0.08, 0, 0.55, side * (f + 0.008));
    box(k, M.stoneLight, w - 0.16, 0.12, 0.11, 0, 0.86, side * (f + 0.036));
  }
  const ovenX = w * 0.34;
  const ovenZ = -d * 0.27;
  k.part(G.cyl(0.56, 0.79, 2.60, 10), brick, [ovenX, 4.58, ovenZ]);
  for (const y of [4.52, 5.39, 5.81]) k.part(G.cyl(0.64, 0.64, 0.15, 10), M.roofRedDark, [ovenX, y, ovenZ]);
  k.part(G.cyl(0.44, 0.44, 0.055, 10), M.steelDark, [ovenX, 5.91, ovenZ]);
  awning(k, M, f, 3.25, 3.08, brick, paint(M.cream, 1, "#eeceb0"), 5);
  door(k, M, f, 0.28, M.terracotta, { glass: true });
  steps(k, M, 1.65, f, 0.28, 2, 0.35);
  for (const x of [-w * 0.27, w * 0.27]) windowUnit(k, M, { x, y: 1.88, z: f, w: 1.18, shutter: M.roofRed, flowers: true });
  windowUnit(k, M, { x: w / 2, y: 1.92, z: 0, ry: PI / 2, w: 1.40 });
  for (const side of SIDES) {
    plaque(k, M, { x: -0.28, y: side > 0 ? 4.21 : 4.70, z: side * (f + 0.20), side, w: 2.26, h: 0.78, color: M.roofRedDark }, () => {
      k.part(G.sphere(1, 10, 5), M.yellow, [0, 0.01, 0.18], [0, 0, -0.12], [0.94, 0.35, 0.142]);
      for (const x of [-0.40, -0.04, 0.32]) {
        box(k, M.cream, 0.078, 0.22, 0.056, x, 0.14 - x * 0.13, 0.312, [0, 0, -0.47]);
      }
    });
  }
  placeProp(k, M, "barrel", 0, w * 0.40, f + 0.58, 0, 0.76);
}

function cottage(k, M, b) {
  const { w, d } = b;
  const { style } = cottageVariant(b);
  const f = d / 2;
  const eaves = 3.03 + style.porch * 0.12;
  const fisher = style.porch === 2;
  const walls = fisher ? M.boatTrim : M[style.wall];
  const timber = fisher ? paint(M.woodDark, 1, "#516b60") : M.woodDark;
  const tile = M[style.roof], trim = M[style.trim];
  shell(k, M, w, d, eaves, walls, timber);
  const cross = style.porch === 1 || style.porch === 3;
  const makeRoof = cross ? crossRoof : roof;
  makeRoof(k, M, w, d, eaves, [2.28, 1.65, 1.95, 1.36][style.porch], tile, trim, walls, fisher ? 0.11 : 0);
  chimney(k, M, style.chimney * w * 0.28, -0.83, eaves + 0.57, 1.38);
  if (style.porch === 0) {
    steps(k, M, 1.65, f, 0.28, 2, 0.34);
    for (const side of SIDES) {
      box(k, timber, w, 0.115, 0.095, 0, eaves - 0.03, side * (f + 0.024));
      for (const x of [-w * 0.28, w * 0.28]) {
        box(k, timber, 0.11, 0.65, 0.081, x, eaves + 0.30, side * (f + 0.022));
      }
    }
  } else if (style.porch === 1) {
    porch(k, M, f, 2.10, 0.65);
    for (const side of SIDES) dormer(k, M, 0.34, side * d * 0.24, eaves + 0.34, side, tile, trim);
    for (const side of SIDES) {
      box(k, M.plankDark, w - 0.2, 0.19, 0.06, 0, 0.47, side * (f + 0.024));
    }
  } else {
    porch(k, M, f, style.porch === 3 ? w - 0.40 : 2.10, 0.53 + style.porch * 0.12);
    if (fisher) {
      box(k, tile, 2.43, 0.16, 1.02, 0, 2.86, f + 0.43, [0.18, 0, 0]);
      for (const x of [-1.01, 1.01]) box(k, M.wood, 0.13, 2.53, 0.14, x, 1.51, f + 0.74);
    } else {
      // The deep porch is covered by a wall-supported lean-to, clear of the walkway.
      box(k, paint(tile, 1, "#8c6b5b"), w - 0.23, 0.14, 1.15, 0, 2.86, f + 0.44, [0.17, 0, 0]);
      box(k, M.woodDark, w - 0.19, 0.14, 0.11, 0, 2.77, f + 0.99);
      for (const x of [-w * 0.39, w * 0.39]) {
        rod(k, M.woodDark, 0.067, [x, 2.21, f + 0.02], [x, 2.76, f + 0.88], 4);
      }
    }
  }
  door(k, M, f, 0.28, M[style.door], { w: 1.13, h: 2.09, glass: style.porch % 2 === 0 });
  for (const x of [-w * 0.29, w * 0.29]) {
    windowUnit(k, M, { x, y: 1.73, z: f, w: 0.97, h: 1.08, shutter: fisher ? undefined : M[style.roof], flowers: style.flowers });
  }
  windowUnit(k, M, { x: w / 2, y: 1.81, z: 0.21, ry: PI / 2, w: 0.96, h: 1.05, shutter: M[style.roof] });
  if (!cross) windowUnit(k, M, { x: fisher ? w * 0.085 : 0, y: eaves + (fisher ? 0.57 : 0.83), z: f, w: 0.48, h: 0.50 });
}

// --- Backs and sides ---------------------------------------------------------------------------------
// The game camera looks from the south-east, so a building turned to face north shows its back and west wall.
// Every kind gets a laid-out back/side treatment: plain data from decorFor(b) (no Three.js), drawn by DRAW and,
// for things that stand on the ground, blocked by FOOT (see solidsFor). Items either sit on a wall
// ({ wall: "back" | "west" | "east", s: offset along it }) or stand free ({ x, z, ry } in building space,
// +Z of the item pointing away from the wall it leans on).

/** Frame on a wall face: origin `s` along it (local x for back/front, local z for the sides), +Z out of the wall. */
function onWall(k, { w, d }, wall, s, out = 0) {
  if (wall === "back") k.push(s, 0, -d / 2 - out, PI);
  else if (wall === "west") k.push(-w / 2 - out, 0, s, -PI / 2);
  else if (wall === "east") k.push(w / 2 + out, 0, s, PI / 2);
  else k.push(s, 0, d / 2 + out);
}

// Right-angled wedge, high side at -Z: fills the gable of a lean-to.
const WEDGE = new THREE.ExtrudeGeometry(new THREE.Shape([
  new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(-0.5, 1),
]), { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5).rotateY(-PI / 2);
// Upturned hull: the top half of a sphere.
const HULL = new THREE.SphereGeometry(1, 10, 3, 0, PI * 2, 0, PI / 2);

function woodpile(k, M, len) {
  // Each course is one block of bark with the cut log ends pressed onto its face (cheap, reads as stacked logs).
  const per = Math.max(3, Math.floor(len / 0.34));
  const step = (len - 0.24) / per;
  for (let row = 0; row < 3; row++) {
    const count = per - row;
    const y = 0.15 + row * 0.25;
    box(k, row % 2 ? M.wood : M.trunk, step * count, 0.25, 0.74, -len / 2 + 0.12 + step * (count / 2 + row * 0.5), y, -0.02);
    for (let i = 0; i < count; i++) {
      const x = -len / 2 + 0.12 + step * (i + 0.5 + row * 0.5);
      k.part(G.cyl(0.125, 0.125, 0.05, 5), (i + row) % 3 ? M.woodLight : M.plank, [x, y, 0.37], [PI / 2, i * 0.9, 0]);
    }
  }
  // A little plank roof on two posts keeps the wood dry.
  // Kept low (top ~1.2) so it tucks under a window sill.
  for (const x of [-len / 2 - 0.02, len / 2 + 0.02]) {
    box(k, M.woodDark, 0.12, 0.96, 0.12, x, 0.48, 0.38);
    box(k, M.woodDark, 0.12, 1.16, 0.12, x, 0.58, -0.42);
  }
  box(k, M.roofRedDark, len + 0.36, 0.08, 1.12, 0, 1.08, 0, [0.25, 0, 0]);
}

/** An 8-sided barrel (the shared prop has ~200 triangles; walls carry several of these). */
function barrel(k, M, x = 0, z = 0, scale = 0.85) {
  k.part(G.cyl(0.36, 0.36, 0.9, 8), M.wood, [x, 0.45 * scale, z], undefined, scale);
  k.part(G.cyl(0.395, 0.395, 0.18, 8), M.wood, [x, 0.45 * scale, z], undefined, scale);
  k.part(G.cyl(0.375, 0.375, 0.06, 8), M.metal, [x, 0.78 * scale, z], undefined, scale);
}

function flowerBed(k, M, len) {
  box(k, M.soil, len, 0.22, 0.62, 0, 0.11, 0);
  box(k, M.woodDark, len + 0.08, 0.26, 0.07, 0, 0.13, 0.33);
  const n = Math.max(3, Math.round(len / 0.42));
  const petals = [M.pink, M.petalYellow, M.lilac, M.petalWhite, M.red];
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5 - n / 2) * (len - 0.2) / n;
    k.part(G.ico(0.16), M.leafStill, [x, 0.3, (i % 2 ? 0.08 : -0.1)], [i, 0, 0], [1.2, 0.85, 1]);
    k.part(G.ico(0.085), petals[i % petals.length], [x + 0.05, 0.44, (i % 2 ? 0.14 : -0.02)]);
  }
}

function lowBoat(k, M, { len, beam, tall, hull, trim, lift }) {
  k.part(HULL, M[hull], [0, lift, 0], undefined, [len / 2, tall, beam / 2]);
  k.part(G.cyl(1, 1, 0.07, 10), M[trim], [0, lift + 0.03, 0], undefined, [len / 2 + 0.02, 1, beam / 2 + 0.02]);
  box(k, M.woodDark, len * 0.82, 0.07, 0.08, 0, lift + tall + 0.01, 0);
  for (const x of [-len * 0.28, len * 0.28]) {
    for (const z of [-beam * 0.32, beam * 0.32]) rod(k, M.woodDark, 0.045, [x, 0, z * 1.25], [x, lift + 0.02, z * 0.6], 4);
    box(k, M.wood, 0.12, 0.1, beam * 0.95, x, lift - 0.02, 0);
  }
}

/** Ground and wall details, keyed by item.type. Each runs in the item's own frame. */
const DRAW = {
  window: (k, M, it) => windowUnit(k, M, { y: it.y, z: 0, w: it.w, h: it.h, shutter: M[it.shutter], flowers: it.flowers }),
  door(k, M, it) {
    const { y = 0.28, w = 1.05, h = 2.05 } = it;
    door(k, M, 0, y, M[it.paint], { w, h, glass: it.glass });
    const count = Math.round(y / 0.29);
    if (count) steps(k, M, w + 0.3, 0.02, y, count, 0.32);
  },
  ivy(k, M, it) {
    const { h, spread = 0.55 } = it;
    rod(k, M.trunk, 0.035, [0, 0.05, 0.05], [spread * 0.3, h, 0.05], 4);
    const n = Math.max(4, Math.round(h / 0.42));
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const x = Math.sin(i * 2.39 + (it.seed ?? 0)) * spread * (0.4 + t * 0.6);
      k.part(G.ico(0.24), i % 3 ? M.leafStill : M.moss, [x, 0.25 + t * (h - 0.25), 0.07], [i, i * 0.7, 0], [1.3, 1, 0.5]);
      if (t < 0.5 && i % 2 === 0) k.part(G.ico(0.2), M.moss, [-x * 0.8, 0.45 + t * (h - 0.25), 0.07], [0, i, i], [1.2, 1, 0.5]);
      if (i % 4 === 2) k.part(G.ico(0.06), M.petalWhite, [x + 0.1, 0.3 + t * (h - 0.25), 0.2]);
    }
  },
  pipe: (k, M, it) => {
    rod(k, M.metal, 0.06, [0, it.top, 0.12], [0, 0.32, 0.12], 6);
    rod(k, M.metal, 0.06, [0, 0.34, 0.12], [0, 0.08, 0.34], 6);
    for (let y = 0.9; y < it.top - 0.3; y += 1.1) box(k, M.steelDark, 0.2, 0.06, 0.16, 0, y, 0.06);
  },
  rainBarrel(k, M, it) {
    barrel(k, M);
    rod(k, M.metal, 0.06, [0, it.top, -0.28], [0, 1.02, -0.28], 6);
    rod(k, M.metal, 0.06, [0, 1.04, -0.28], [0, 0.92, -0.04], 6);
    for (let y = 1.6; y < it.top - 0.3; y += 1.1) box(k, M.steelDark, 0.2, 0.06, 0.14, 0, y, -0.34);
  },
  barrel: (k, M, it) => barrel(k, M, 0, 0, it.scale ?? 0.85),
  barrels(k, M) {
    barrel(k, M, -0.38, 0, 0.8);
    barrel(k, M, 0.38, 0.03, 0.8);
    k.part(G.cyl(0.2, 0.2, 0.42, 6), M.wood, [0.38, 0.93, 0.03], [0, 0, PI / 2]);
  },
  crates(k, M) {
    placeProp(k, M, "crate", 1, -0.42, 0, 0.08, 0.95);
    placeProp(k, M, "crate", 1, 0.44, 0.04, -0.14, 0.88);
    k.push(-0.2, 0.665, 0.02, 0.22, 0.82);
    prop(k, M, "crate", 1);
    k.pop();
  },
  sacks(k, M) {
    for (const [x, y, z, ry, mat] of [[-0.26, 0.22, 0, 0.3, "cream"], [0.27, 0.22, 0.04, -0.4, "sand"], [0.02, 0.56, -0.02, 1.2, "sand"]]) {
      k.part(G.sphere(0.3, 7, 4), M[mat], [x, y, z], [0, ry, 0.08], [1.15, 0.75, 0.9]);
      k.part(G.ico(0.06), M.rope, [x - 0.24, y + 0.06, z], [0, ry, 0]);
    }
  },
  woodpile: (k, M, it) => woodpile(k, M, it.len),
  flowerbed: (k, M, it) => flowerBed(k, M, it.len ?? 2),
  bench: (k, M) => placeProp(k, M, "bench", 0, 0, 0, 0, 1),
  line(k, M, it) {
    const L = it.len / 2;
    for (const x of [-L, L]) {
      box(k, M.woodDark, 0.12, 2.1, 0.12, x, 1.05, 0);
      box(k, M.woodDark, 0.1, 0.1, 0.62, x, 1.98, 0);
    }
    for (const z of [-0.24, 0.24]) rod(k, M.rope, 0.022, [-L, 1.98, z], [L, 1.98, z], 3);
    const clothes = [[-0.62, 0.24, 0.78, 0.72, "cream"], [0.18, 0.24, 0.5, 0.56, "pink"], [0.7, 0.24, 0.42, 0.48, "blue"],
      [-0.12, -0.24, 0.66, 0.6, "petalWhite"], [0.58, -0.24, 0.5, 0.42, "terracotta"]];
    for (const [t, z, cw, ch, mat] of clothes) {
      clothPanel(k, M[mat], cw, ch, 0.035, t * L, 1.97 - ch / 2, z, "top");
      box(k, M.woodLight, 0.04, 0.09, 0.05, t * L - cw * 0.35, 1.97, z);
    }
  },
  shed(k, M, it) {
    const { w, d, h = 2.1 } = it;
    const front = h - 0.55;
    box(k, M.stoneDark, w + 0.08, 0.14, d + 0.08, 0, 0.07, 0);
    box(k, M[it.walls ?? "plank"], w, front - 0.14, d, 0, (front + 0.14) / 2, 0);
    k.part(WEDGE, M[it.walls ?? "plank"], [0, front, 0], undefined, [w, h - front, d]);
    for (const x of [-w / 2, w / 2]) box(k, M.woodDark, 0.12, front, 0.12, x, front / 2, d / 2);
    const slope = Math.atan2(h - front, d);
    box(k, M[it.roof ?? "roofGreen"], w + 0.3, 0.1, Math.hypot(d, h - front) + 0.36, 0, (h + front) / 2 + 0.09, 0.12, [slope, 0, 0]);
    box(k, M.woodDark, 0.78, 1.3, 0.05, -w * 0.18, 0.14 + 0.65, d / 2 + 0.02);
    box(k, M.woodLight, 0.7, 0.07, 0.03, -w * 0.18, 0.62, d / 2 + 0.05, [0, 0, 0.55]);
    k.part(G.ico(0.05), M.yellow, [-w * 0.18 + 0.27, 0.82, d / 2 + 0.06]);
    box(k, M.cream, 0.48, 0.42, 0.06, w * 0.24, 1.05, d / 2 + 0.01);
    box(k, M[BUILDING_WINDOW], 0.36, 0.3, 0.04, w * 0.24, 1.05, d / 2 + 0.04);
  },
  tank(k, M) {
    for (const x of [-0.62, 0.62]) {
      box(k, M.steelDark, 0.12, 0.46, 0.72, x, 0.23, 0);
      box(k, M.steelDark, 0.16, 0.08, 0.86, x, 0.47, 0);
    }
    k.part(G.cyl(0.4, 0.4, 1.8, 10), M.roofGreenDark, [0, 0.86, 0], [0, 0, PI / 2]);
    for (const x of [-0.92, 0.92]) k.part(G.cyl(0.33, 0.4, 0.08, 10), M.roofGreen, [x, 0.86, 0], [0, 0, PI / 2]);
    k.part(G.cyl(0.07, 0.07, 0.28, 6), M.steelDark, [0.35, 1.32, 0]);
    k.part(G.cyl(0.12, 0.12, 0.05, 8), M.yellow, [0.35, 1.47, 0]);
    rod(k, M.tyre, 0.035, [-0.6, 1.2, 0.2], [-0.92, 0.12, 0.52], 4);
  },
  tyres(k, M) {
    for (let i = 0; i < 3; i++) {
      k.part(G.torus(0.4, 0.135, 4, 8), M.tyre, [(i % 2) * 0.05, 0.14 + i * 0.26, 0], [PI / 2 + (i - 1) * 0.04, 0, 0]);
    }
  },
  pots(k, M) {
    for (const [x, y, ry] of [[-0.33, 0, 0.1], [0.34, 0, -0.08], [0, 0.46, 0.2]]) {
      k.push(x, y, 0, ry);
      box(k, M.rope, 0.6, 0.44, 0.5, 0, 0.22, 0);
      for (const bx of [-0.2, 0.2]) box(k, M.woodDark, 0.05, 0.47, 0.53, bx, 0.22, 0);
      box(k, M.woodDark, 0.63, 0.05, 0.53, 0, 0.44, 0);
      k.pop();
    }
    k.part(G.sphere(0.13, 6, 4), M.red, [0.3, 0.62, 0.1]);
  },
  boat: (k, M, it) => lowBoat(k, M, it),
  stack(k, M, it) {
    const top = it.top;
    box(k, M.stoneDark, 1.22, 0.6, 0.86, 0, 0.3, 0.02);
    box(k, M.stone, 1.0, top, 0.68, 0, top / 2, 0);
    for (let y = 1.1; y < top - 0.4; y += 0.95) box(k, M.stoneLight, 1.03, 0.09, 0.71, 0, y, 0);
    box(k, M.stoneLight, 1.18, 0.16, 0.84, 0, top, 0);
    box(k, M.steelDark, 0.48, 0.12, 0.38, 0, top + 0.12, 0);
  },
  ladder(k, M, it) {
    const { h } = it;
    const foot = Math.min(0.9, h * 0.22);
    for (const x of [-0.24, 0.24]) rod(k, M.wood, 0.045, [x, 0.02, foot], [x, h, 0.12], 4);
    for (let y = 0.35; y < h - 0.1; y += 0.38) box(k, M.woodLight, 0.5, 0.06, 0.07, 0, y, foot + (0.12 - foot) * y / h);
  },
  hatch(k, M) {
    box(k, M.stoneDark, 1.5, 0.3, 1.0, 0, 0.15, 0.48);
    for (const x of [-0.35, 0.35]) {
      box(k, M.woodDark, 0.66, 0.07, 1.04, x, 0.38, 0.47, [0.3, 0, 0]);
      box(k, M.wood, 0.6, 0.03, 0.07, x, 0.43, 0.24, [0.3, 0, 0]);
      box(k, M.wood, 0.6, 0.03, 0.07, x, 0.29, 0.72, [0.3, 0, 0]);
    }
    for (const x of [-0.08, 0.08]) k.part(G.ico(0.045), M.metal, [x, 0.4, 0.62]);
  },
  buoy: (k, M, it) => {
    box(k, M.woodDark, 0.08, 0.08, 0.18, 0, it.y + 0.4, 0.08);
    lifebuoy(k, M, 0, it.y, 0.16);
  },
  net: (k, M, it) => hangingNet(k, M, 0, it.y, 0.12),
  oars(k, M) {
    for (const [x, rz] of [[-0.14, 0.05], [0.16, -0.08]]) {
      k.push(x, 0, 0.42, 0, 1, -0.17, rz);
      box(k, M.woodLight, 0.07, 2.35, 0.07, 0, 1.18, 0);
      box(k, M.boatTrim, 0.22, 0.62, 0.05, 0, 0.32, 0);
      box(k, M.woodDark, 0.09, 0.22, 0.09, 0, 2.28, 0);
      k.pop();
    }
  },
  rods(k, M) {
    box(k, M.woodDark, 0.95, 0.1, 0.18, 0, 1.75, 0.08);
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.3;
      k.push(x, 0, 0.3, 0, 1, -0.12, (i - 1) * 0.06);
      box(k, M.woodLight, 0.04, 2.6, 0.04, 0, 1.3, 0);
      box(k, M.woodDark, 0.075, 0.5, 0.075, 0, 0.3, 0);
      box(k, M.metal, 0.08, 0.14, 0.14, 0.07, 0.62, 0);
      k.pop();
    }
  },
  skis(k, M) {
    for (const x of [-0.1, 0.1]) {
      k.push(x, 0, 0.3, 0, 1, -0.12, x * 0.4);
      box(k, M.roofRed, 0.1, 1.8, 0.035, 0, 0.92, 0);
      box(k, M.roofRed, 0.1, 0.2, 0.035, 0, 1.86, 0.06, [0.6, 0, 0]);
      box(k, M.black, 0.11, 0.08, 0.06, 0, 0.8, 0.03);
      k.pop();
    }
  },
  vent(k, M, it) {
    const { y, w = 0.9, h = 0.6 } = it;
    box(k, M.steelDark, w, h, 0.12, 0, y, 0.04);
    const n = Math.max(2, Math.round(h / 0.15));
    for (let i = 0; i < n; i++) box(k, M.steelLight, w - 0.12, 0.05, 0.05, 0, y - h / 2 + (i + 0.5) * h / n, 0.12, [0.4, 0, 0]);
  },
  pipes(k, M, it) {
    const { y, len } = it;
    const L = len / 2;
    rod(k, M.steelDark, 0.075, [-L, y, 0.2], [L, y, 0.2], 6);
    rod(k, M.rust, 0.055, [-L * 0.6, y - 0.32, 0.16], [L * 0.85, y - 0.32, 0.16], 6);
    for (const x of [-L, L]) rod(k, M.steelDark, 0.075, [x, y, 0.2], [x, 0.1, 0.2], 6);
    rod(k, M.rust, 0.055, [L * 0.85, y - 0.32, 0.16], [L * 0.85, 0.1, 0.16], 6);
    for (let x = -L + 1; x < L - 0.5; x += 2.2) box(k, M.steelDark, 0.1, 0.5, 0.2, x, y - 0.16, 0.1);
    k.part(G.torus(0.17, 0.035, 4, 8), M.red, [-L, 1.4, 0.34]);
    box(k, M.steelLight, 0.5, 0.4, 0.14, L * 0.85 - 0.5, 1.5, 0.12);
    k.part(G.ico(0.07), M.yellow, [L * 0.85 - 0.5, 1.5, 0.21]);
  },
  wheel(k, M) {
    k.push(0, 0.56, 0, 0, 1, -0.22);
    k.part(G.torus(0.52, 0.07, 4, 12), M.woodDark);
    for (let i = 0; i < 4; i++) box(k, M.wood, 0.06, 1.0, 0.05, 0, 0, 0, [0, 0, i * PI / 4]);
    k.part(G.cyl(0.12, 0.12, 0.16, 8), M.metal, [0, 0, 0], [PI / 2, 0, 0]);
    k.pop();
  },
  millDoor(k, M) {
    box(k, M.stone, 1.6, 2.25, 0.56, 0, 1.12, 0);
    box(k, M.stoneLight, 1.76, 0.19, 0.64, 0, 2.3, 0.02);
    box(k, M.stoneLight, 1.6, 0.17, 0.6, 0, 0.085, 0.38);
    door(k, M, 0.24, 0.17, M.woodDark, { w: 1.08, h: 1.92 });
  },
  coil(k, M) {
    k.part(G.torus(0.28, 0.07, 4, 10), M.rope, [0, 0.07, 0], [PI / 2, 0, 0]);
    k.part(G.torus(0.17, 0.065, 4, 8), M.rope, [0.02, 0.19, 0], [PI / 2, 0, 0]);
  },
  bucket(k, M) {
    k.part(G.cyl(0.22, 0.17, 0.36, 8), M.boatTrim, [0, 0.18, 0]);
    k.part(G.cyl(0.23, 0.23, 0.05, 8), M.metal, [0, 0.35, 0]);
    k.part(G.torus(0.16, 0.015, 3, 8), M.metal, [0, 0.4, 0], [0, 0.3, 0]);
  },
};

function drawDecor(k, M, b) {
  const out = WALL_OUT[b.kind] ?? 0;
  for (let it of decorFor(b)) {
    // The hipped roofs have no gable walls. Move or remove the former attic fixtures.
    if (b.kind === "generalStore" && it.type === "window" && it.y > 4) continue;
    if (b.kind === "permitOffice" && it.type === "window" && it.y > 5) continue;
    if (b.kind === "tackleShop" && it.type === "window" && it.y > 4) continue;
    if (b.kind === "garage" && it.type === "vent" && it.y > 4.5) it = { ...it, y: 3.93 };
    const draw = DRAW[it.type];
    if (!draw) continue;
    if (it.wall) onWall(k, b, it.wall, it.s, out);
    else k.push(it.x, it.y ?? 0, it.z, it.ry ?? 0);
    draw(k, M, it);
    k.pop();
  }
}

const ENTRANCE_CLEARANCE = {
  home: 1.45, permitOffice: 1.68, generalStore: 0.92, tackleShop: 0.86, garage: 1.24,
  inn: 1.46, bakery: 0.90, windmill: 0.76, cottage: 1.45, kiosk: 0.72, lodge: 2.66,
  hut: 0.87, boathouse: 2.69, pier: 0.35, hunterLodge: 2.66,
};

/** Stand outside the approach facing the door or counter. For piers the approach is the shore end (-Z). */
export function doorFor(b) {
  const pier = b.kind === "pier";
  const distance = b.d / 2 + (ENTRANCE_CLEARANCE[b.kind] ?? 0.75);
  const facing = (b.ry ?? 0) + (pier ? 0 : PI);
  return { ...worldPoint(b, 0, pier ? -distance : distance), facing };
}

const DRESSED = new Set(["home", "permitOffice", "generalStore", "tackleShop", "garage", "inn", "bakery", "windmill", "cottage", "kiosk", "lodge", "hut", "hunterLodge", "boathouse"]);

/**
 * Settles a building into the ground: mossy stones at every corner and, behind it, a leafy shrub with a few blossoms
 * (variation from the building id, so every house gets its own arrangement). Purely visual; the footprint is unchanged.
 */
function dressing(k, M, b) {
  if (!DRESSED.has(b.kind)) return;
  const seed = [...b.id].reduce((sum, ch) => sum * 31 + ch.charCodeAt(0), 7) >>> 0;
  const hw = b.kind === "windmill" ? b.w * 0.3 : b.w / 2, hd = b.kind === "windmill" ? b.d * 0.3 : b.d / 2;
  const petals = [M.pink, M.petalYellow, M.lilac, M.petalWhite, M.red];
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], i) => {
    const j = (seed + i * 3) % 5, x = sx * (hw + 0.34 + ((seed >> i) % 3) * 0.06), z = sz * (hd + 0.3);
    k.part(pebbleStones[j], i % 2 ? M.stone : M.stoneDark, [x, -0.04, z], [0, seed + i, 0], [0.36, 0.26, 0.3]);
    k.part(pebbleStones[(j + 2) % 5], M.stoneLight, [x + sx * 0.34, -0.04, z - sz * 0.08], [0, i * 2, 0], [0.18, 0.13, 0.16]);
    if (sz < 0 && (seed >> (i + 2)) % 3 !== 0) {
      k.part(foliageCrowns[(seed + i) % 4], M.leafStill, [x + sx * 0.5, 0.3, z - 0.3], [i, seed, 0], [0.55, 0.42, 0.5]);
      for (let f = 0; f < 3; f++) k.part(G.ico(0.07, 0), petals[(seed + f + i) % 5], [x + sx * (0.4 + f * 0.1), 0.6 + (f % 2) * 0.05, z - 0.3 + (f - 1) * 0.16], [f, i, 0]);
    }
  });
}

/** Add static parts to the caller's Kit. Any returned pivot is already in world space. */
export function buildBuilding(kit, mats, b) {
  if (!Object.hasOwn(BUILDERS, b.kind)) return {};
  kit.push(b.x, 0, b.z, b.ry ?? 0);
  try {
    const pivot = BUILDERS[b.kind](kit, mats, b);
    drawDecor(kit, mats, b);
    dressing(kit, mats, b);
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
  windmill, cottage, kiosk, lodge, hut, boathouse, pier, hunterLodge,
};

/** Hugo's Hunter's Lodge: the log lodge with a pair of antlers over the door and a red hunting-sign board. */
function hunterLodge(k, M, b) {
  lodge(k, M, b);
  const front = b.d / 2 + 0.18, y = 4.95;
  box(k, M.woodDark, 0.62, 0.5, 0.12, 0, y, front);
  for (const side of [-1, 1]) {
    const beam = [side * 0.95, y + 0.75, front + 0.18];
    rod(k, M.cream, 0.06, [side * 0.18, y + 0.05, front + 0.08], beam);
    rod(k, M.cream, 0.05, [side * 0.42, y + 0.32, front + 0.12], [side * 0.36, y + 0.82, front + 0.16]);
    rod(k, M.cream, 0.045, [side * 0.7, y + 0.55, front + 0.15], [side * 0.72, y + 1.0, front + 0.2]);
    rod(k, M.cream, 0.04, beam, [side * 1.18, y + 0.98, front + 0.2]);
  }
  box(k, M.roofRed, 2.1, 0.5, 0.1, 0, 3.75, front + 0.05);
}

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
  const teal = paint(M.boatTrim, 1, "#728e84");
  const linen = paint(M.cream, 1, "#e5d4af");
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * panelW;
    const cloth = paint(i % 2 ? linen : teal, [0.94, 1, 1.045][(i * 7) % 3]);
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

function hangingNet(k, M, x, y, z) {
  box(k, M.woodDark, 1.63, 0.13, 0.16, x, y, z);
  for (let i = -2; i <= 2; i++) {
    const t = i * 0.25;
    rod(k, M.rope, 0.019, [x + t - 0.26, y - 0.09, z], [x + t + 0.26, y - 1.45, z + 0.09], 4);
    rod(k, M.rope, 0.019, [x + t + 0.26, y - 0.09, z], [x + t - 0.26, y - 1.45, z + 0.09], 4);
  }
  for (let i = -2; i <= 2; i++) {
    k.part(G.sphere(0.09, 6, 4), M.terracotta, [x + i * 0.29, y + 0.03, z + 0.04]);
  }
}

function lifebuoy(k, M, x, y, z) {
  k.part(G.torus(0.365, 0.104, 4, 12), M.cream, [x, y, z]);
  for (let i = 0; i < 4; i++) k.part(BUOY_STRAP, M.red, [x, y, z], [0, 0, i * PI / 2 + PI / 8]);
}

function boathouse(k, M, { w, d }) {
  const sill = 0.36;
  const eaves = 3.98;
  const front = d / 2;
  base(k, M, w, d, sill);
  const siding = wallPaint(M, M.boatTrim);
  const boards = [0.85, 0.94, 1.05, 1.12].map(tone => paint(siding, tone));
  box(k, siding, w, eaves - sill, d, 0, (eaves + sill) / 2);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 14; i++) {
      const x = (i - 6.5) * w / 14;
      box(k, boards[(i * 3 + side + 1) % boards.length], w / 14 - 0.033, eaves - sill, 0.09, x, (eaves + sill) / 2, side * front);
    }
    for (let i = 0; i < 10; i++) {
      const z = (i - 4.5) * d / 10;
      box(k, boards[(i * 7 + side + 1) % boards.length], 0.09, eaves - sill, d / 10 - 0.041, side * w / 2, (eaves + sill) / 2, z);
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
  hangingNet(k, M, -w * 0.34, 2.93, front + 0.14);

  const ramp = 2.45;
  k.push(0, 0.20, front + ramp / 2, 0, 1, Math.atan2(0.32, ramp));
  for (let i = 0; i < 8; i++) {
    box(k, i % 3 ? M.plank : M.plankDark, 3.40, 0.09, ramp / 8 - 0.025, 0, 0, (i - 3.5) * ramp / 8);
  }
  for (const x of [-1.40, 1.40]) box(k, M.woodDark, 0.19, 0.12, ramp, x, -0.07, 0);
  k.pop();
}

const MILL_ROOF = (() => {
  const groups = ROOF_TONES.map(() => []);
  const profile = [[6.255, 0.83], [6.63, 0.71], [7, 0.59], [7.38, 0.48], [7.79, 0.28], [8.20, 0.055]];
  const at = ([h, radius], a) => [radius * sin(a), h, radius * cos(a)];
  for (let row = 0; row < profile.length - 1; row++) {
    for (let i = 0; i < 10; i++) {
      const a = i * PI / 5, b = (i + 1) * PI / 5;
      const p = at(profile[row], a), q = at(profile[row], b);
      const r = at(profile[row + 1], a), s = at(profile[row + 1], b);
      groups[(row * 7 + i * 7 + (i % 3)) % groups.length].push(...p, ...q, ...r, ...q, ...s, ...r);
    }
  }
  return groups.map(facetGeometry);
})();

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
  const tile = paint(M.roofRed, 1, "#ad725b");
  for (const [i, geometry] of MILL_ROOF.entries()) {
    k.part(geometry, paint(tile, ROOF_TONES[i]), undefined, undefined, scale);
  }
  k.part(G.circle(0.83, 10), M.roofRedDark, [0, 6.25, 0], [PI, 0, 0], scale);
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
  const paints = [0.83, 0.96, 1.02, 1.10, 1.18].map(tone => paint(M.plank, tone, damaged ? "#a99174" : "#b79b7a"));
  for (let i = 0; i < boards; i++) {
    const chip = damaged && i % 8 === 5;
    if (damaged && i % 9 === 4) continue;
    const z = (i + 0.5) * spacing - length / 2;
    const x = chip ? -w * 0.21 : 0;
    box(k, paints[(i * 7 + (i % 3)) % paints.length], chip ? w * 0.58 : w, 0.15, spacing * 0.94, x, 0, z,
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
