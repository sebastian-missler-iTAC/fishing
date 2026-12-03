// Solid decoration that stands in front of or around buildings and on the plaza, as plain data for the walk grid
// (terrain.js). The visible models live in js/render/models/buildings.js and js/render/environment.js; keep the
// positions here in step with them. No DOM, no Three.js.
//
// Building decor is given in the building's local frame (x along its width, z along its depth, +z = the door side,
// f = d / 2 = the front wall) and turned into world shapes by `decorSolids()`:
//   circle { x, z, r }                 round posts, barrels, tyres
//   rect   { x, z, w, d, ry }          benches, crates, flowerbeds (ry = yaw like the models)
// Sizes are the physical size of the object; terrain.js adds the walking margin. Gaps people must walk through
// (the home's flower arch opening, the shop doors) are left out on purpose.
import { MAP } from "./map.js";

// Plaza furniture (shared with environment.js): [x, z, yaw].
export const PLAZA_FLOWERBEDS = [[-3.6, -7.4, 0], [3.6, -7.4, 0], [-3.6, 7.4, Math.PI], [3.6, 7.4, Math.PI]];
export const PLAZA_BENCHES = [[-7.6, 2.5, Math.PI / 2], [7.6, -2.5, -Math.PI / 2], [-27.8, 15.4, Math.PI * 0.85]];
export const BEACH_UMBRELLAS = [[-33, 84.4], [-23.5, 83.6], [-19, 86.2]];

const BENCH = { w: 1.7, d: 0.5 }, CRATE = 0.84, FLOWERBED = { w: 2.3, d: 1.0 };

const hashId = id => { let h = 0; for (const ch of String(id)) h = (Math.imul(h, 31) + ch.codePointAt(0)) | 0; return h >>> 0; };

/** Local-frame decor of one building: { circles: [[x, z, r]], rects: [[x, z, w, d, ry]] }. */
export function decorFor(b) {
  const { w, d } = b, f = d / 2, circles = [], rects = [];
  const circle = (x, z, r) => circles.push([x, z, r]);
  const rect = (x, z, rw, rd, ry = 0) => rects.push([x, z, rw, rd, ry]);
  switch (b.kind) {
    case "home":
      circle(w / 2 - 0.49, f + 0.92, 0.3); // mailbox
      for (const x of [-1.05, 1.05]) circle(x, f + 2.5, 0.16); // flower arch posts; the opening between them stays free
      for (const x of [-0.24, 0.24]) rect(w / 2 + 0.5 + x, -d * 0.26, 0.42, 1.15, 0); // firewood logs along the side wall (yaw PI/2 on the model: long axis along z)
      break;
    case "permitOffice":
      for (const x of [-2.4, 2.4]) rect(x, f + 0.16, 0.57, 0.55, 0); // stone pillars
      break;
    case "generalStore":
      rect(2.4, f + 0.87, CRATE * 1.08, CRATE * 1.08, 0.12);
      rect(-2.35, f + 0.81, CRATE * 1.1, CRATE * 1.1, -0.08);
      rect(-3.32, f + 1.07, CRATE * 0.88, CRATE * 0.88, 0.2);
      break;
    case "tackleShop":
      rect(w * 0.29, f + 0.62, 1.54, 0.89, 0); // bait fridge
      rect(-w * 0.33 + 0.23, f + 0.4, 0.9, 0.8, 0); // cane rods leaning on the wall
      break;
    case "garage":
      circle(-w * 0.38 + 0.06, f + 0.77, 0.5); // tyre stack
      circle(w * 0.39, f + 0.76, 0.35); // oil drum
      break;
    case "inn":
      for (const [x, ry] of [[-w * 0.31, 0.05], [w * 0.31, -0.05]]) rect(x, f + 0.75, BENCH.w * 1.08, BENCH.d * 1.08, ry);
      break;
    case "bakery":
      circle(w * 0.4, f + 0.58, 0.31 + 0.05); // barrel
      break;
    case "cottage":
      if (hashId(b.id) % 4 === 2) for (const x of [-1.01, 1.01]) circle(x, f + 0.74, 0.1); // porch posts
      break;
    case "kiosk": {
      rect(0, f - 0.6, w - 0.34, 0.76, 0); // the counter
      for (const x of [-(w / 2 - 0.13), w / 2 - 0.13]) for (const z of [-f + 0.13, f - 0.17]) circle(x, z, 0.1); // roof posts
      break;
    }
    case "lodge": {
      const deckW = w * 0.82;
      for (const s of [-1, 1]) {
        const px = s * (deckW / 2 - 0.22), inner = px * 0.41;
        circle(px, f + 1.54, 0.12); // porch post
        rect((px + inner) / 2, f + 1.54, Math.abs(px - inner), 0.14, 0); // porch rail
      }
      rect(w * 0.28, f + 0.61, BENCH.w, BENCH.d, Math.PI); // porch bench
      break;
    }
    case "hut":
      rect(w / 2 + 0.65, -d * 0.3, 0.41, 1.15, 0); // log pile beside the wall (yaw PI/2 on the model)
      break;
    default:
  }
  return { circles, rects };
}

// Local frame -> world (the same convention as the models: yaw turns local +z towards (sin ry, cos ry)).
const toWorld = (b, lx, lz) => { const ry = b.ry ?? 0; return [b.x + lx * Math.cos(ry) + lz * Math.sin(ry), b.z - lx * Math.sin(ry) + lz * Math.cos(ry)]; };

/** Every decor solid in world coordinates: { circles: [{ x, z, r }], rects: [{ x, z, w, d, ry }] }. */
export function decorSolids() {
  const circles = [], rects = [];
  for (const b of MAP.buildings) {
    const local = decorFor(b);
    for (const [lx, lz, r] of local.circles) { const [x, z] = toWorld(b, lx, lz); circles.push({ x, z, r }); }
    for (const [lx, lz, w, d, ry] of local.rects) { const [x, z] = toWorld(b, lx, lz); rects.push({ x, z, w, d, ry: (b.ry ?? 0) + ry }); }
  }
  for (const [x, z, ry] of PLAZA_FLOWERBEDS) rects.push({ x, z, w: FLOWERBED.w, d: FLOWERBED.d, ry });
  for (const [x, z, ry] of PLAZA_BENCHES) rects.push({ x, z, w: BENCH.w, d: BENCH.d, ry });
  for (const [x, z] of BEACH_UMBRELLAS) circles.push({ x, z, r: 0.2 });
  return { circles, rects };
}
