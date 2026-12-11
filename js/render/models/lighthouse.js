// The lighthouse set piece (the "Relight the Lighthouse" project, js/game/projects.js): a stone tower on a rocky skerry with
// a landing with steps, rocks, gulls and scaffolding, in five stages. Pure model code: `buildLighthouse` writes parts
// into a Kit (batch them with bakeMeshes afterwards), `makeBeamRig` and `makeLitWaterGlow` build the live night effects. Reusable on
// its own: the origin is the centre of the skerry at the sea surface (y 0), the camera side of the island is +z and +x.
//
//   stage 0  ruined stump of the tower, fallen stones, moss
//   stage 1  scaffolding, a half ring of new stone, hoist, stone and plank piles
//   stage 2  the whole tower in raw stone with its gallery (no lantern room yet: a timber frame and a boom), the lantern in a crate
//   stage 3  painted tower, lantern room fitted but dark, the last scaffolding on one side
//   stage 4  finished: no scaffolding, lit windows, flag, flowers, a dinghy at the landing, lantern lit at night (the live parts)
import * as THREE from "three";
import { G, markShared, rideSea } from "../kit.js";
import { LIGHTHOUSE } from "../../game/lighthouse.js";
import { bareChunks, painted } from "./sceneryShapes.js";

const { PI, sin, cos } = Math;
const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.88, ...extra });

// Materials of this model; stone, wood, grass, plaster and so on come from the shared palette (M).
export const LH = {
  paintWhite: mat("#e9dfc7"), paintRed: mat("#b46551"), paintRedDark: mat("#955345"),
  verdigris: mat("#648d81"), verdigrisDark: mat("#50776d"),
  iron: mat("#3a3f46", { metalness: 0.3, roughness: 0.6 }), rust: mat("#8d5434"), windowDark: mat("#3c4a58", { roughness: 0.4 }),
  gullGrey: mat("#a9b4bb"), gullDark: mat("#4d5258"), gullRed: mat("#d4503c"), legs: mat("#d98b6a"), gullWhite: mat("#f4f1ea"), beak: mat("#e8a23a"), sand: mat("#d8c9a0"),
  // The lantern glass is see-through; its emissive intensity is driven per frame (projects view). The core is the lamp itself.
  glass: new THREE.MeshStandardMaterial({ color: "#bfe3e6", emissive: "#ffd27a", emissiveIntensity: 0, roughness: 0.25, transparent: true, opacity: 0.62, depthWrite: false, flatShading: true }),
  core: new THREE.MeshStandardMaterial({ color: "#fff4d0", emissive: "#ffd27a", emissiveIntensity: 0.1, roughness: 0.5 }),
};
/** Materials that cast no shadow (glass, foam). */
export const NO_SHADOW = new Set([LH.glass, LH.core]);

// Where things are, relative to the skerry's centre. Heights are above the sea surface; T is the platform top.
const T = LIGHTHOUSE.top;
const TOWER = { x: -1.4, z: -0.8, base: 0.7, bands: [1.3, 1.3, 1.5, 1.5, 1.6, 1.6], r0: 2.1, r1: 1.4 };
const SHAFT = TOWER.bands.reduce((a, b) => a + b, 0);                  // height of the shaft above its plinth
const GALLERY_Y = T + TOWER.base + SHAFT;                               // underside of the gallery deck
const LANTERN_Y = GALLERY_Y + 0.4;                                      // floor of the lantern room
export const LAMP = { x: TOWER.x, y: LANTERN_Y + 0.8, z: TOWER.z };    // the lamp, in the model's frame
const rAt = h => TOWER.r0 + (TOWER.r1 - TOWER.r0) * (h / SHAFT);       // tower radius at a height above its plinth
const at = (a, r) => [TOWER.x + sin(a) * r, TOWER.z + cos(a) * r];     // a point round the tower: angle from +z toward +x

const BOX = G.box(1, 1, 1);
const box = (k, m, w, h, d, x, y, z, rot) => k.part(BOX, m, [x, y, z], rot, [w, h, d]);
const UP = new THREE.Vector3(0, 1, 0);
/** A rod between two points (rails, braces, rafters). */
function rod(k, m, radius, from, to, sides = 5) {
  const a = new THREE.Vector3(...from), d = new THREE.Vector3(...to).sub(a), len = d.length();
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
  k.part(G.cyl(1, 1, 1, sides), m, a.addScaledVector(d, len / 2).toArray(), [e.x, e.y, e.z], [radius, len, radius]);
}
const rock = (k, x, y, z, s, sy, m, seed) => k.part(bareChunks[Math.abs(Math.floor(x * 3 + seed * 5)) % 6], m, [x, y, z], [0.3 + seed, seed * 2.1 + x * 3, 0.15], [s, s * sy, s * 0.9]);

// --- The skerry ----------------------------------------------------------------------------------------------------
function skerry(k, M, stage) {
  k.part(G.cyl(6.0, 7.0, 3.8, 9), M.trenchRockWet, [0, -1.5, 0], [0, 0.2, 0]);               // wet base under the surface
  k.part(G.cyl(5.7, 6.2, 1.4, 9), M.stoneDark, [0, 0.55, 0], [0, 0.55, 0]);                    // dark rock at the waterline
  k.part(G.cyl(5.35, 5.75, 0.85, 10), M.stone, [0, 1.35, 0], [0, 0.1, 0]);                     // upper rock
  k.part(G.cyl(5.0, 5.35, 0.34, 10), M.stoneLight, [0, T - 0.17, 0], [0, 0.3, 0]);                  // the lip of the platform
  k.part(G.cyl(4.55, 4.75, 0.14, 10), M.grassDark, [0, T - 0.04, 0], [0, 0.3, 0]);             // grass on top
  k.part(G.cyl(3.9, 4.2, 0.1, 10), M.grass, [0, T - 0.01, 0], [0, 0.1, 0]);                      // a lighter painted patch in the middle
  // Boulders round the rim, layered by size (none where the steps go down at the south-west).
  const rim = [[0.2, 5.5, 1.2, 0.9], [0.9, 5.7, 1.5, 0.8], [1.6, 5.4, 1.1, 0.9], [2.3, 5.6, 1.6, 0.85], [3.0, 5.5, 1.2, 0.9], [3.7, 5.5, 1.0, 0.9], [4.2, 5.6, 1.4, 0.85], [5.0, 5.7, 1.7, 0.8], [5.6, 5.5, 1.2, 0.9], [6.1, 5.6, 1.0, 0.9]];
  rim.forEach(([a, r, s, sy], i) => {
    if (a > 3.35 && a < 4.0) return; // steps
    rock(k, sin(a) * r, 0.4 + (i % 3) * 0.12, cos(a) * r, s * 0.7, sy, i % 3 === 0 ? M.stoneDark : i % 3 === 1 ? M.stone : M.stoneLight, i * 0.37);
  });
  for (const [a, r, s] of [[0.5, 6.4, 0.55], [2.7, 6.2, 0.5], [4.9, 6.4, 0.6], [1.9, 6.6, 0.4]]) rock(k, sin(a) * r, 0.0, cos(a) * r, s, 0.7, M.stoneDark, a); // wave-worn stones at the waterline
  // A quiet foam line where the swell meets the rock.
  k.part(G.torus(6.0, 0.16, 4, 20), M.skerryFoam, [0, 0.14, 0], [PI / 2, 0, 0]);
  k.part(G.torus(6.9, 0.1, 4, 22), M.skerryFoam, [0, 0.14, 0], [PI / 2, 0.1, 0]);
  // Tufts and wild flowers on the turf. They use the still grass materials on purpose: the swaying ones (beachGrass, grassLight) measure
  // their bend from the ground under the model, which here is the sea floor, so a tuft on the platform used to slide about.
  for (const [x, z] of turfSpots(stage >= 4 ? 16 : 7)) {
    const a = x * 2.3 + z * 1.7;
    k.part(G.cone(0.2, 0.34, 5), M.leafStill, [x, T + 0.15, z], [0.1, a, 0.1]);
    k.part(G.cone(0.15, 0.26, 5), M.grass, [x + 0.18, T + 0.12, z - 0.1], [-0.1, a, 0.2]);
    k.part(G.cone(0.12, 0.22, 4), M.leafStill, [x - 0.12, T + 0.1, z + 0.12], [0.15, a + 1, -0.1]);
  }
  if (stage >= 4) {
    const heads = [M.pink, M.petalWhite, M.petalYellow, M.lilac, M.pink, M.petalWhite];
    turfSpots(12, 1, 0.55).forEach(([x, z], i) => {
      const h = 0.26 + (i % 3) * 0.06;
      k.part(G.cyl(0.012, 0.016, h, 4), M.leafStill, [x, T + h / 2, z]);
      k.part(G.sphere(0.07, 6, 5), heads[i % heads.length], [x, T + h + 0.03, z]);
      k.part(G.sphere(0.04, 5, 4), M.petalYellow, [x, T + h + 0.08, z]);
    });
  }
}

/** Deterministic spots on the skerry's turf (spiral, model frame) clear of the tower, the door steps, the landing and the causeway. */
function turfSpots(count, phase = 0, gap = 0.9) {
  const out = [];
  for (let i = 0; out.length < count && i < 1500; i++) {
    const a = (i + phase * 0.37) * 2.399963 + phase, r = 4.0 * Math.sqrt((i * 0.61803 + phase * 0.3) % 1);
    const x = sin(a) * r, z = cos(a) * r;
    if (Math.hypot(x, z) > 4.05) continue;
    if (Math.hypot(x - TOWER.x, z - TOWER.z) < 3.0) continue;            // tower plinth and the cut stone round it
    if (x > -2.6 && x < -0.1 && z > 0.8 && z < 4.2) continue;                       // door steps and the way down to the landing
    if (Math.hypot(x + 3.0, z - 2.6) < 2.2) continue;                    // landing stairs
    if (x > 2.4 && z < 0.2 && z > -3.6) continue;                        // the causeway's end, the lamp posts and the stage piles
    if (out.some(([ox, oz]) => Math.hypot(x - ox, z - oz) < gap)) continue;
    out.push([x, z]);
  }
  return out;
}

// --- The tower ------------------------------------------------------------------------------------------------------
/** The shaft up to `count` bands, painted or raw stone; each band has a slim ring on top, like a course of coping. */
function shaft(k, M, count, painted) {
  const paint = [M.stone, M.stoneLight, LH.paintWhite, LH.paintRed, LH.paintWhite, LH.paintRed];
  let h = 0;
  for (let i = 0; i < count; i++) {
    const h1 = h + TOWER.bands[i], band = TOWER.bands[i];
    const m = painted ? paint[i] : i % 2 ? M.stoneLight : M.stone;
    k.part(G.cyl(rAt(h1), rAt(h), band + 0.02, 12), m, [TOWER.x, T + TOWER.base + h + band / 2, TOWER.z], [0, i * 0.26, 0]);
    k.part(G.cyl(rAt(h1) + 0.06, rAt(h1) + 0.08, 0.1, 12), painted && i >= 2 ? (i % 2 ? LH.paintWhite : LH.paintRedDark) : M.stoneDark, [TOWER.x, T + TOWER.base + h1, TOWER.z], [0, i * 0.26, 0]);
    h = h1;
  }
  return h;
}

/** A slit window with sill and lintel on the tower, at angle `a` and height `h` above the plinth. */
function slit(k, M, a, h, lit) {
  const r = rAt(h) + 0.03, [x, z] = at(a, r);
  box(k, lit ? M.window : LH.windowDark, 0.26, 0.56, 0.12, x, T + TOWER.base + h, z, [0, a, 0]);
  const [sx, sz] = at(a, r + 0.04);
  box(k, M.stoneLight, 0.42, 0.07, 0.2, sx, T + TOWER.base + h - 0.34, sz, [0, a, 0]);
  box(k, M.stoneLight, 0.42, 0.1, 0.2, sx, T + TOWER.base + h + 0.34, sz, [0, a, 0]);
}

function plinthAndDoor(k, M, painted, lit) {
  k.part(G.cyl(2.5, 2.8, TOWER.base, 12), M.stoneDark, [TOWER.x, T + TOWER.base / 2, TOWER.z]);
  k.part(G.cyl(2.3, 2.55, 0.16, 12), M.stone, [TOWER.x, T + TOWER.base + 0.02, TOWER.z], [0, 0.26, 0]);
  const [dx, dz] = at(0, 2.18);
  box(k, M.stoneLight, 0.2, 1.75, 0.34, dx - 0.58, T + TOWER.base + 0.85, dz, [0, 0, 0]);      // jambs
  box(k, M.stoneLight, 0.2, 1.75, 0.34, dx + 0.58, T + TOWER.base + 0.85, dz, [0, 0, 0]);
  box(k, M.woodDark, 0.96, 1.62, 0.18, dx, T + TOWER.base + 0.8, dz + 0.02, [0, 0, 0]);       // door
  k.part(G.cyl(0.48, 0.48, 0.18, 10), M.woodDark, [dx, T + TOWER.base + 1.6, dz + 0.02], [PI / 2, 0, 0]);
  for (const x of [-0.3, 0.3]) box(k, M.metal, 0.05, 1.5, 0.04, dx + x, T + TOWER.base + 0.8, dz + 0.13);
  box(k, M.metal, 0.1, 0.1, 0.05, dx + 0.32, T + TOWER.base + 0.8, dz + 0.16);
  for (let i = 0; i < 3; i++) { // three worn steps down from the door sill
    const h = 0.62 - i * 0.22;
    box(k, i % 2 ? M.stone : M.stoneLight, 1.7 - i * 0.12, h, 0.5, dx, T + h / 2 - 0.01, dz + 0.45 + i * 0.42);
  }
  if (painted) {
    // A wall lantern beside the door (glows with the other lamps at dusk).
    box(k, M.woodDark, 0.06, 0.4, 0.06, dx + 0.95, T + TOWER.base + 1.9, dz + 0.05);
    box(k, lit ? M.lampGlass : LH.windowDark, 0.2, 0.26, 0.2, dx + 0.95, T + TOWER.base + 1.65, dz + 0.15);
    k.part(G.cone(0.17, 0.14, 4), LH.iron, [dx + 0.95, T + TOWER.base + 1.86, dz + 0.15], [0, PI / 4, 0]);
  }
}

/** The broken top of a stump: tilted blocks of different heights round the ring. */
function jaggedTop(k, M, h, count, from, span, fresh) {
  for (let i = 0; i < count; i++) {
    const a = from + (i / Math.max(1, count - 1)) * span, r = rAt(h) - 0.22;
    const up = 0.3 + ((i * 37) % 5) * 0.22, [x, z] = at(a, r);
    box(k, fresh ? M.stoneLight : i % 2 ? M.stoneDark : M.stone, 0.95, up, 0.5, x, T + TOWER.base + h + up / 2 - 0.02, z, [((i * 3) % 4 - 1.5) * 0.04, a, ((i * 5) % 3 - 1) * 0.05]);
  }
}

/** The gallery under the lantern room: corbels, deck, posts and rails (railed: with the two rails). */
function gallery(k, M, railed, painted) {
  const rTop = rAt(SHAFT);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * PI * 2, [x, z] = at(a, rTop + 0.18);
    box(k, painted ? LH.paintWhite : M.stoneLight, 0.3, 0.34, 0.52, x, GALLERY_Y - 0.12, z, [0, a, 0]);
  }
  k.part(G.cyl(2.28, 2.1, 0.22, 16), painted ? LH.iron : M.stoneDark, [TOWER.x, GALLERY_Y + 0.11, TOWER.z]);
  k.part(G.cyl(2.3, 2.3, 0.05, 16), M.stoneDark, [TOWER.x, GALLERY_Y + 0.23, TOWER.z]);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * PI * 2, [x, z] = at(a, 2.15);
    box(k, LH.iron, 0.07, 0.62, 0.07, x, GALLERY_Y + 0.55, z);
  }
  if (railed) {
    k.part(G.torus(2.15, 0.045, 4, 16), LH.iron, [TOWER.x, GALLERY_Y + 0.86, TOWER.z], [PI / 2, 0, 0]);
    k.part(G.torus(2.15, 0.03, 4, 16), LH.iron, [TOWER.x, GALLERY_Y + 0.55, TOWER.z], [PI / 2, 0, 0]);
  }
}

/** The lantern room: iron base, glass, mullions, lamp core and lens rings, the eave and the verdigris roof with its vane. */
function lantern(k, M) {
  const x = TOWER.x, z = TOWER.z;
  k.part(G.cyl(1.4, 1.52, 0.34, 12), LH.iron, [x, LANTERN_Y + 0.0, z]);
  k.part(G.cyl(1.2, 1.4, 0.16, 12), LH.iron, [x, LANTERN_Y + 0.22, z]);
  k.part(G.cyl(1.04, 1.12, 1.62, 12), LH.glass, [x, LANTERN_Y + 1.0, z]);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2 + PI / 12, [mx, mz] = [x + sin(a) * 1.1, z + cos(a) * 1.1];
    box(k, LH.iron, 0.09, 1.66, 0.09, mx, LANTERN_Y + 1.0, mz, [0, a, 0]);
  }
  for (const y of [0.3, 1.0, 1.82]) k.part(G.torus(1.08, 0.04, 4, 12), LH.iron, [x, LANTERN_Y + y, z], [PI / 2, 0, 0]);
  k.part(G.sphere(0.34, 8, 6), LH.core, [x, LANTERN_Y + 1.0, z]);
  for (const y of [0.64, 1.0, 1.36]) k.part(G.torus(0.5, 0.06, 4, 10), LH.core, [x, LANTERN_Y + y, z], [PI / 2, 0, 0]);
  k.part(G.cyl(0.07, 0.07, 1.4, 5), LH.iron, [x, LANTERN_Y + 1.0, z]);
  k.part(G.cyl(1.52, 1.25, 0.2, 12), LH.verdigrisDark, [x, LANTERN_Y + 1.92, z]);
  k.part(G.cone(1.42, 1.15, 12), LH.verdigris, [x, LANTERN_Y + 2.6, z], [0, 0.26, 0]);
  k.part(G.cyl(0.14, 0.34, 0.3, 8), LH.verdigrisDark, [x, LANTERN_Y + 3.2, z]);
  k.part(G.sphere(0.2, 8, 6), LH.verdigris, [x, LANTERN_Y + 3.45, z]);
  k.part(G.cyl(0.025, 0.025, 0.8, 4), LH.iron, [x, LANTERN_Y + 3.9, z]);
  box(k, LH.iron, 0.6, 0.04, 0.04, x, LANTERN_Y + 4.05, z, [0, 0.5, 0]);                          // vane arm
  k.part(G.cone(0.1, 0.24, 4), LH.paintRed, [x + sin(0.5) * 0.36, LANTERN_Y + 4.05, z + cos(0.5) * 0.36], [PI / 2, 0.5, 0], [1, 1, 0.4]);
}

/** Temporary top for stage 2: four timber posts, a plank floor and a boom with a block, where the lantern room goes. */
function tempTop(k, M) {
  const x = TOWER.x, z = TOWER.z;
  for (const [dx, dz] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) k.part(G.cyl(0.07, 0.08, 2.2, 5), M.wood, [x + dx, LANTERN_Y + 1.1, z + dz]);
  for (const y of [0.6, 2.1]) {
    for (const s of [-1, 1]) { box(k, M.woodDark, 2.5, 0.08, 0.1, x, LANTERN_Y + y, z + s * 1.2); box(k, M.woodDark, 0.1, 0.08, 2.5, x + s * 1.2, LANTERN_Y + y, z); }
  }
  rod(k, M.wood, 0.03, [x - 1.2, LANTERN_Y + 0.6, z + 1.2], [x + 1.2, LANTERN_Y + 2.1, z + 1.2], 4);
  rod(k, M.wood, 0.03, [x + 1.2, LANTERN_Y + 0.6, z - 1.2], [x + 1.2, LANTERN_Y + 2.1, z + 1.2], 4);
  // The boom: a mast with an arm out over the water and a rope down to a block of stone.
  k.part(G.cyl(0.07, 0.09, 3.0, 5), M.woodDark, [x + 1.2, LANTERN_Y + 3.0, z - 1.2]);
  rod(k, M.woodDark, 0.06, [x + 1.2, LANTERN_Y + 4.2, z - 1.2], [x + 3.0, LANTERN_Y + 3.6, z - 1.2]);
  rod(k, M.rope, 0.015, [x + 3.0, LANTERN_Y + 3.6, z - 1.2], [x + 3.0, LANTERN_Y + 1.8, z - 1.2], 4);
  box(k, M.stoneLight, 0.5, 0.4, 0.5, x + 3.0, LANTERN_Y + 1.6, z - 1.2, [0, 0.4, 0]);
}

// --- Scaffolding, hoist, piles --------------------------------------------------------------------------------------
/** A square scaffold round the tower up to `top` above the platform. `open` leaves the east face off, `clear` also keeps the
 *  camera-facing south face free of rails, planks and braces (only the corner posts stay) so the tower front stays readable. */
function scaffold(k, M, top, { planks = true, open = false, clear = false } = {}) {
  const half = 2.95, x = TOWER.x, z = TOWER.z, levels = [];
  for (let y = 1.7; y < top; y += 1.9) levels.push(y);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.part(G.cyl(0.07, 0.09, top, 6), (sx + sz) % 2 ? M.wood : M.woodDark, [x + sx * half, T + top / 2, z + sz * half]);
  levels.forEach((y, i) => {
    for (const s of [-1, 1]) {
      if (!(clear && s > 0)) box(k, M.woodDark, half * 2 + 0.2, 0.1, 0.1, x, T + y, z + s * half);
      if (!((open || clear) && s > 0)) box(k, M.woodDark, 0.1, 0.1, half * 2 + 0.2, x + s * half, T + y, z);
    }
    if (planks && i % 2 === 0) {
      const side = clear ? -1 : 1; // the working deck sits on the back (north) side when `clear`
      for (let p = 0; p < 4; p++) box(k, p % 2 ? M.plank : M.woodLight, half * 2 + 0.3, 0.07, 0.34, x, T + y + 0.09, z + side * (half - 0.17 - p * 0.35));
      box(k, M.woodDark, half * 2 + 0.3, 0.2, 0.05, x, T + y + 0.3, z + side * (half + 0.1)); // toe board
    }
  });
  // Diagonal braces on the front and the east face, a ladder on the west face.
  if (!clear) rod(k, M.wood, 0.035, [x - half, T + 0.2, z + half + 0.05], [x + half, T + Math.min(top, levels[levels.length - 1] ?? top), z + half + 0.05], 4);
  if (clear) rod(k, M.wood, 0.035, [x - half, T + 0.2, z - half - 0.05], [x + half, T + Math.min(top, levels[levels.length - 1] ?? top), z - half - 0.05], 4);
  if (!open && !clear) rod(k, M.wood, 0.035, [x + half + 0.05, T + 0.2, z + half], [x + half + 0.05, T + Math.min(top, levels[levels.length - 1] ?? top), z - half], 4);
  const lx = x - half - 0.2, lz = z + 0.4;
  for (const s of [-0.22, 0.22]) rod(k, M.woodLight, 0.04, [lx, T, lz + s - 0.2], [lx - 0.1, T + top - 0.5, lz + s - 0.2], 4);
  for (let y = 0.4; y < top - 0.6; y += 0.45) box(k, M.woodLight, 0.06, 0.05, 0.5, lx - y * 0.02, T + y, lz - 0.2);
}

function hoist(k, M, topY) {
  const x = TOWER.x + 2.95, z = TOWER.z - 2.95;
  rod(k, M.woodDark, 0.07, [x + 0.3, T + topY, z - 0.3], [x - 1.5, T + topY + 1.2, z + 1.5]);
  rod(k, M.woodDark, 0.05, [x + 0.3, T + topY, z - 0.3], [x + 1.7, T + topY - 1.4, z - 0.3]);
  rod(k, M.rope, 0.014, [x - 1.5, T + topY + 1.2, z + 1.5], [x - 1.5, T + 1.3, z + 1.5], 4);
  box(k, M.stoneLight, 0.55, 0.42, 0.55, x - 1.5, T + 1.0, z + 1.5, [0, 0.5, 0]);
  k.part(G.cyl(0.14, 0.14, 0.08, 8), LH.iron, [x - 1.5, T + topY + 1.2, z + 1.5], [PI / 2, 0, 0]);
}

function piles(k, M, stage) {
  // Cut stone blocks, a sand tub, barrels and planks, a coil of rope.
  const stones = [[3.4, -1.7, 0.2], [3.9, -1.3, 0.6], [3.5, -1.2, 1.1], [2.8, -2.4, 0.4]];
  stones.forEach(([x, z, r], i) => box(k, i % 2 ? M.stone : M.stoneLight, 0.6, 0.38, 0.45, x, T + 0.2 + (i === 2 ? 0.38 : 0), z, [0, r, 0]));
  k.part(G.cyl(0.38, 0.32, 0.5, 8), M.wood, [-3.2, T + 0.27, 3.0]);
  k.part(G.cyl(0.33, 0.36, 0.06, 8), M.sand, [-3.2, T + 0.5, 3.0]);
  for (const [x, z] of [[-4.0, 2.2], [-3.7, 3.3]]) {
    k.part(G.cyl(0.26, 0.28, 0.6, 8), M.woodDark, [x, T + 0.3, z]);
    for (const y of [0.15, 0.45]) k.part(G.torus(0.28, 0.015, 4, 10), LH.iron, [x, T + y, z], [PI / 2, 0, 0]);
  }
  for (let i = 0; i < 5; i++) box(k, i % 2 ? M.plank : M.woodLight, 1.5, 0.08, 0.3, 0.9, T + 0.06 + i * 0.09, 3.9, [0, 0.12 + (i % 2) * 0.07, 0]);
  k.part(G.torus(0.2, 0.06, 5, 10), M.rope, [-1.5, T + 0.08, 3.9], [PI / 2, 0, 0]);
  if (stage >= 2) {
    // The lantern room, waiting in its crate under a canvas, roped down.
    const x = 3.4, z = -3.0;
    box(k, M.plankDark, 1.5, 1.5, 1.5, x, T + 0.75, z, [0, 0.3, 0]);
    for (const y of [0.35, 1.15]) box(k, M.woodDark, 1.58, 0.1, 1.58, x, T + y, z, [0, 0.3, 0]);
    box(k, M.cream, 1.6, 0.12, 1.6, x, T + 1.55, z, [0, 0.3, 0]);
    k.part(G.cyl(0.62, 0.62, 0.5, 10), LH.glass, [x, T + 1.85, z]);
    k.part(G.torus(0.8, 0.02, 4, 12), M.rope, [x, T + 0.75, z], [PI / 2, 0.3, 0]);
  }
}

// --- The landing ------------------------------------------------------------------------------------------------------
function landing(k, M, stage) {
  k.push(-3.0, 0, 2.6, -PI / 4);
  for (let i = 0; i < 4; i++) box(k, i % 2 ? M.stone : M.stoneLight, 1.5 - i * 0.04, 0.22, 0.58, 0, T - 0.12 - i * 0.4, 0.3 + i * 0.52);
  const deckY = T - 1.55, z0 = 2.5;
  box(k, M.woodDark, 2.1, 0.12, 2.3, 0, deckY, z0 + 0.7);
  for (let i = 0; i < 5; i++) box(k, i % 2 ? M.plank : M.woodLight, 2.0, 0.06, 0.4, 0, deckY + 0.09, z0 - 0.35 + i * 0.5, [0, 0, 0]);
  for (const [x, z] of [[-1.0, z0 - 0.4], [1.0, z0 - 0.4], [-1.0, z0 + 1.7], [1.0, z0 + 1.7]]) k.part(G.cyl(0.1, 0.13, 3.0, 6), M.woodDark, [x, deckY - 1.2, z]);
  for (const x of [-0.95, 0.95]) {
    k.part(G.cyl(0.09, 0.11, 0.3, 6), LH.iron, [x, deckY + 0.24, z0 + 1.6]);
    k.part(G.sphere(0.1, 6, 4), LH.iron, [x, deckY + 0.42, z0 + 1.6]);
  }
  k.part(G.torus(0.16, 0.05, 5, 9), M.rope, [-0.5, deckY + 0.12, z0 + 0.2], [PI / 2, 0, 0]);
  if (stage >= 4) {
    // A lantern post on the landing and a little rowing boat made fast alongside.
    k.part(G.cyl(0.05, 0.07, 1.7, 5), M.woodDark, [0.9, deckY + 0.95, z0 - 0.1]);
    box(k, M.lampGlass, 0.22, 0.28, 0.22, 0.9, deckY + 1.9, z0 - 0.1);
    k.part(G.cone(0.18, 0.16, 4), LH.iron, [0.9, deckY + 2.1, z0 - 0.1], [0, PI / 4, 0]);
    k.push(1.9, deckY - 0.05, z0 + 0.8, 0.12);
    box(k, M.boatHull, 1.0, 0.34, 2.2, 0, 0.1, 0);
    box(k, M.boatTrim, 1.06, 0.07, 2.26, 0, 0.3, 0);
    box(k, M.woodLight, 0.82, 0.05, 1.9, 0, 0.18, 0);
    box(k, M.woodDark, 0.7, 0.07, 0.2, 0, 0.34, -0.1);
    k.part(G.cone(0.5, 0.7, 4), M.boatHull, [0, 0.12, 1.45], [PI / 2, PI / 4, 0], [1, 1, 0.6]);
    rod(k, M.woodLight, 0.025, [-0.5, 0.45, 0.1], [-1.5, 0.15, 0.5], 4);
    k.pop();
  }
  k.pop();
}

const GULL_BODY = painted(new THREE.IcosahedronGeometry(1, 1), ({ y }) => [0.95 + y * 0.1, 0.95 + y * 0.1, 0.94 + y * 0.08]);

// --- Gulls -----------------------------------------------------------------------------------------------------------
function gull(k, x, y, z, ry) {
  // A perched gull: faceted white body, grey saddle and folded wings, dark wing tips, yellow bill with a red spot, pink legs.
  k.push(x, y, z, ry);
  k.part(GULL_BODY, LH.gullWhite, [0, 0.2, 0], [-0.1, 0, 0], [0.16, 0.15, 0.27]);
  k.part(GULL_BODY, LH.gullGrey, [0, 0.27, -0.03], [-0.1, 0, 0], [0.15, 0.09, 0.24]);
  for (const s of [-1, 1]) {
    k.part(GULL_BODY, LH.gullGrey, [s * 0.13, 0.25, -0.07], [0.1, 0, s * 0.18], [0.05, 0.08, 0.26]);
    k.part(GULL_BODY, LH.gullDark, [s * 0.14, 0.24, -0.3], [0.12, 0, s * 0.18], [0.04, 0.04, 0.09]);
  }
  k.part(GULL_BODY, LH.gullWhite, [0, 0.4, 0.2], [0, 0, 0], [0.095, 0.09, 0.1]);
  k.part(G.cone(0.035, 0.13, 4), LH.beak, [0, 0.38, 0.32], [PI / 2, 0, 0]);
  k.part(G.cone(0.036, 0.03, 4), LH.gullRed, [0, 0.355, 0.35], [PI / 2, 0, 0]);
  k.part(GULL_BODY, LH.gullWhite, [0, 0.2, -0.3], [0.5, 0, 0], [0.07, 0.03, 0.14]);
  for (const s of [-1, 1]) {
    k.part(GULL_BODY, LH.gullDark, [s * 0.05, 0.43, 0.27], [0, 0, 0], [0.012, 0.012, 0.012]);
    box(k, LH.legs, 0.022, 0.12, 0.022, s * 0.06, 0.06, 0.02);
  }
  k.pop();
}

// --- The whole thing ----------------------------------------------------------------------------------------------------
/** Writes the lighthouse for `stage` (0..4) into the kit. `M` is the shared palette from createMaterials. */
export function buildLighthouse(k, M, stage, { rocks = true } = {}) {
  if (rocks) skerry(k, M, stage);
  const painted = stage >= 3, lit = stage >= 4;
  plinthAndDoor(k, M, painted, lit);
  if (stage <= 1) {
    shaft(k, M, 2, false);
    jaggedTop(k, M, TOWER.bands[0] + TOWER.bands[1], stage === 0 ? 9 : 5, stage === 0 ? 0 : PI * 0.55, stage === 0 ? PI * 2 : PI * 0.9, stage === 1);
    slit(k, M, 0.9, 0.7, false);
    slit(k, M, -1.0, 1.2, false);
    if (stage === 0) {
      // Fallen blocks, the old lantern frame lying in the weeds, ivy on the stump.
      for (const [x, z, r] of [[-3.8, -1.6, 0.6], [-2.4, -3.3, 1.1], [0.2, -3.3, 0.2], [1.2, -2.4, 0.9]]) box(k, M.stone, 0.7, 0.42, 0.55, x, T + 0.22, z, [0.1, r, 0.12]);
      k.part(G.torus(0.8, 0.05, 4, 10), LH.rust, [-3.6, T + 0.1, 0.9], [PI / 2 - 0.15, 0, 0]);
      k.part(G.torus(0.5, 0.04, 4, 8), LH.rust, [-3.3, T + 0.14, 1.2], [PI / 2 + 0.2, 0.4, 0]);
      rock(k, -1.4, T + 3.0, 0.8, 0.45, 0.5, M.moss, 3);
      rock(k, -2.5, T + 1.6, -1.6, 0.5, 0.5, M.moss, 5);
      rock(k, -0.4, T + 0.8, 1.5, 0.35, 0.5, M.moss, 7);
      gull(k, -2.2, T + TOWER.base + 2.55, -1.8, 0.8);
      gull(k, 0.2, T + TOWER.base + 2.9, 0.3, -0.5);
      gull(k, 2.4, T + 0.6, 0.1, 2.2);
    } else {
      scaffold(k, M, 5.6, { clear: true });
      hoist(k, M, 5.6);
      piles(k, M, 1);
      gull(k, 4.4, 1.35, -3.6, 2.0);
    }
  } else {
    shaft(k, M, 6, painted);
    gallery(k, M, stage >= 3, painted);
    slit(k, M, 0, 2.5, lit);
    slit(k, M, 0, 5.2, lit);
    slit(k, M, 1.0, 3.7, lit);
    slit(k, M, -1.0, 3.7, lit);
    slit(k, M, 0.7, 6.9, lit);
    slit(k, M, -0.9, 7.2, lit);
    if (stage === 2) {
      scaffold(k, M, GALLERY_Y - T - 0.3);
      tempTop(k, M);
      piles(k, M, 2);
    } else if (stage === 3) {
      lantern(k, M);
      scaffold(k, M, 4.2, { planks: false, open: true });
      piles(k, M, 3);
    } else {
      lantern(k, M);
      for (const a of [-0.35, 1.1]) gull(k, TOWER.x + sin(a) * 2.15, GALLERY_Y + 0.23, TOWER.z + cos(a) * 2.15, a);
    }
  }
  landing(k, M, stage);
}

// --- Live night effects --------------------------------------------------------------------------------------------------
function beamGeometry(length, radius) {
  const geo = new THREE.ConeGeometry(radius, length, 14, 5, true);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    const t = 1 - (pos.getY(i) / length + 0.5); // 0 at the apex (the lamp), 1 at the far end
    const a = Math.pow(1 - t, 1.6) * 0.55;
    col.set([1, 0.94, 0.72, a], i * 4);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 4));
  return markShared(geo);
}
const BEAM_GEO = beamGeometry(46, 6.5);
const BEAM_MAT = new THREE.MeshBasicMaterial({ color: "#ffffff", vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
export const BEAM_MATERIAL = BEAM_MAT;

/** Two opposite flat beams on a pivot at the lamp; turn `rig.rotation.y`. Placed in the model's frame. */
export function makeBeamRig() {
  const rig = new THREE.Group();
  rig.position.set(LAMP.x, LAMP.y, LAMP.z);
  for (const flip of [0, PI]) {
    const tilt = new THREE.Group();
    tilt.rotation.set(0, flip, -0.17);
    const cone = new THREE.Mesh(BEAM_GEO, BEAM_MAT);
    cone.rotation.z = PI / 2;
    cone.position.x = 23;
    cone.scale.set(0.5, 1, 1);
    cone.renderOrder = 4;
    tilt.add(cone);
    rig.add(tilt);
  }
  return rig;
}

let glowTexture = null;
/** A big soft warm disc lying on the water: the lit water the lighthouse's lamp throws (radius = LIGHTHOUSE.litR). */
export function makeLitWaterGlow() {
  if (!glowTexture) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d"), gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, "rgba(255,226,150,0.55)"); gr.addColorStop(0.55, "rgba(255,214,130,0.3)"); gr.addColorStop(0.92, "rgba(255,206,120,0.08)"); gr.addColorStop(1, "rgba(255,206,120,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    glowTexture = new THREE.CanvasTexture(c);
    glowTexture.colorSpace = THREE.SRGBColorSpace;
  }
  const m = new THREE.Mesh(markShared(new THREE.CircleGeometry(LIGHTHOUSE.litR, 40).rotateX(-PI / 2)),
    rideSea(new THREE.MeshBasicMaterial({ map: glowTexture, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), "litGlow"));
  m.position.y = 0.34; // rides the swell like the foam, so a crest never swallows it
  m.renderOrder = 3;
  return m;
}
