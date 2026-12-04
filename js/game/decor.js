// ONE source of truth for everything solid around buildings, as plain data: the render layer (buildings.js) draws
// its back/side/front props from these layouts and the walk grid (terrain.js) blocks from the very same entries,
// so a prop cannot be drawn in one place and blocked in another. No DOM, no Three.js.
//
// A building's decor is a list of items in the building's local frame (x along its width, z along its depth,
// +z = the door side, f = d / 2 = the front wall). Items either sit on a wall ({ wall: "back" | "west" | "east",
// s: offset along it }) or stand free ({ x, z, ry }). Ground-standing types have a footprint in FOOT; wall-mounted
// ones (windows, doors, ivy...) never block. { type: "solid", w, d } is a footprint-only item for props that the
// builder functions draw themselves (porch posts, crates, fridges...). Gaps people must walk through (the home's
// flower arch opening, the shop doors) are left out on purpose.
// Non-building furniture (plaza flowerbeds and benches, beach umbrellas) is listed below.
import { MAP } from "./map.js";

const { PI, cos, sin } = Math;

// Plaza furniture (shared with environment.js): [x, z, yaw].
export const PLAZA_FLOWERBEDS = [[-3.6, -7.4, 0], [3.6, -7.4, 0], [-3.6, 7.4, Math.PI], [3.6, 7.4, Math.PI]];
export const PLAZA_BENCHES = [[-7.6, 2.5, Math.PI / 2], [7.6, -2.5, -Math.PI / 2], [-27.8, 15.4, Math.PI * 0.85]];
export const BEACH_UMBRELLAS = [[-33, 84.4], [-23.5, 83.6], [-19, 86.2]];
const BENCH = { w: 1.7, d: 0.5 }, FLOWERBED = { w: 2.3, d: 1.0 };

/** Cottage styles; the id picks one, plus independent bits for the back and side decor. */
export const COTTAGES = [
  { wall: "cream", roof: "roofRed", trim: "roofRedDark", door: "roofGreen", porch: 0, flowers: true, chimney: -1 },
  { wall: "plaster", roof: "roofGreen", trim: "roofGreenDark", door: "terracotta", porch: 1, flowers: false, chimney: 1 },
  { wall: "sand", roof: "boatTrim", trim: "steelDark", door: "blue", porch: 2, flowers: true, chimney: 1 },
  { wall: "woodLight", roof: "roofRedDark", trim: "woodDark", door: "terracotta", porch: 3, flowers: false, chimney: -1 },
];

/** Deterministic per-id look: the style (as before) plus independent bits for the back and side decor. */
export function cottageVariant(b) {
  let hash = 0;
  for (const char of String(b.id)) hash = (Math.imul(hash, 31) + char.codePointAt(0)) | 0;
  hash >>>= 0;
  let m = hash ^ 0x9e3779b9;
  m = Math.imul(m ^ (m >>> 16), 0x7feb352d);
  m = Math.imul(m ^ (m >>> 15), 0x846ca68b);
  m = (m ^ (m >>> 16)) >>> 0;
  return {
    style: COTTAGES[hash % COTTAGES.length],
    side: m & 1 ? 1 : -1, back: (m >>> 1) & 3, west: (m >>> 3) & 3, east: (m >>> 5) & 3, door: ((m >>> 7) & 3) !== 0,
  };
}

/** How far the outer face of log, plank or stone walls sticks out past w/2, d/2. */
export const WALL_OUT = { lodge: 0.12, hunterLodge: 0.12, boathouse: 0.065, hut: 0.06 };

/** A free-standing item `depth` deep, set against a wall at `s` along it. */
function against(b, wall, s, depth, item) {
  const o = (WALL_OUT[b.kind] ?? 0) + depth / 2;
  const at = wall === "back" ? { x: s, z: -b.d / 2 - o, ry: PI }
    : wall === "west" ? { x: -b.w / 2 - o, z: s, ry: -PI / 2 }
      : wall === "east" ? { x: b.w / 2 + o, z: s, ry: PI / 2 }
        : { x: s, z: b.d / 2 + o, ry: 0 };
  return { ...at, ...item };
}

/** Ground footprints in the item's frame ([w, d] centred, or a list of rects). Wall-mounted items never block. */
const FOOT = {
  solid: it => [it.w, it.d],
  rainBarrel: () => [0.72, 0.72], barrel: it => [0.8 * (it.scale ?? 0.85), 0.8 * (it.scale ?? 0.85)],
  barrels: () => [1.5, 0.75], crates: () => [1.75, 0.85], sacks: () => [1.2, 0.75], woodpile: it => [it.len + 0.2, 1.0],
  flowerbed: it => [(it.len ?? 2) + 0.1, 0.7], bench: () => [1.8, 0.55], tank: () => [2.0, 0.9], tyres: () => [1.1, 1.1],
  pots: () => [1.3, 0.6], shed: it => [it.w + 0.1, it.d + 0.1], boat: it => [it.len, it.beam], stack: () => [1.22, 0.86],
  line: it => [{ x: -it.len / 2, z: 0, w: 0.3, d: 0.3 }, { x: it.len / 2, z: 0, w: 0.3, d: 0.3 }],
};

/** Back and side treatment of one building, in building-local space (front = +Z). Pure data. */
export function decorFor(b) {
  const make = LAYOUTS[b.kind];
  return make ? make(b) : [];
}

const LAYOUTS = {
  home(b) {
    const { w, d } = b, f = d / 2;
    return [
      // porch things that already stood in front: mailbox, the flower arch posts (walk through the middle), the logs
      { type: "solid", x: w / 2 - 0.49, z: f + 0.92, w: 0.5, d: 0.6 },
      { type: "solid", x: -1.05, z: f + 2.5, w: 0.3, d: 0.3 },
      { type: "solid", x: 1.05, z: f + 2.5, w: 0.3, d: 0.3 },
      { type: "solid", x: w / 2 + 0.5, z: -d * 0.26, w: 1.0, d: 1.25 },
      // back: kitchen door, a garden bench under the flower window, a rain barrel and the washing line
      { type: "window", wall: "back", s: -2.3, y: 2.05, shutter: "roofGreen", flowers: true },
      { type: "door", wall: "back", s: 0.9, y: 0.29, paint: "roofGreen", w: 1.1, h: 2.1, glass: true },
      { type: "window", wall: "back", s: 2.75, y: 2.0, w: 0.85, h: 0.95, shutter: "roofGreen" },
      against(b, "back", -2.3, 0.55, { type: "bench" }),
      against(b, "back", 3.6, 0.8, { type: "rainBarrel", top: 3.72 }),
      { type: "line", x: 0, z: -f - 2.7, ry: 0, len: 6.0 },
      // west gable: window, attic window, flower bed and ivy
      { type: "window", wall: "west", s: -0.7, y: 1.9, shutter: "roofGreen" },
      { type: "window", wall: "west", s: 0, y: 4.55, w: 0.75, h: 0.7 },
      { type: "ivy", wall: "west", s: 1.95, h: 3.4 },
      { type: "window", wall: "east", s: 0, y: 4.55, w: 0.75, h: 0.7 },
    ];
  },
  permitOffice(b) {
    const { w, d } = b, f = d / 2;
    return [
      { type: "solid", x: -2.4, z: f + 0.16, w: 0.57, d: 0.55 }, // stone pillars
      { type: "solid", x: 2.4, z: f + 0.16, w: 0.57, d: 0.55 },
      { type: "window", wall: "back", s: -4.4, y: 2.81, w: 1.55, h: 1.53, shutter: "boatTrim" },
      { type: "window", wall: "back", s: -0.6, y: 2.81, w: 1.55, h: 1.53, shutter: "boatTrim" },
      { type: "door", wall: "back", s: 3.4, y: 0.58, paint: "boatTrim", w: 1.3, h: 2.5 },
      { type: "window", wall: "back", s: 0, y: 6.05, w: 1.0, h: 0.85 },
      { type: "ivy", wall: "back", s: 5.9, h: 4.3, spread: 0.6 },
      against(b, "back", -2.5, 0.55, { type: "bench" }),
      against(b, "back", -w / 2 + 0.6, 0.8, { type: "rainBarrel", top: 4.55 }),
      { type: "window", wall: "west", s: -2.2, y: 2.7, w: 1.5, h: 1.5, shutter: "boatTrim" },
      { type: "window", wall: "west", s: 2.2, y: 2.7, w: 1.5, h: 1.5, shutter: "boatTrim" },
      against(b, "west", d / 2 - 0.75, 0.8, { type: "rainBarrel", top: 4.55 }),
      { type: "ivy", wall: "east", s: -3.3, h: 4.2, spread: 0.6, seed: 2 },
      { type: "pipe", wall: "east", s: d / 2 - 0.35, top: 4.5 },
    ];
  },
  generalStore(b) {
    const { w, d } = b, f = d / 2;
    return [
      { type: "solid", x: 2.4, z: f + 0.87, w: 0.9, d: 0.9 },
      { type: "solid", x: -2.35, z: f + 0.81, w: 0.92, d: 0.92 },
      { type: "solid", x: -3.32, z: f + 1.07, w: 0.75, d: 0.75 },
      // back: the loading door with stock waiting beside it
      { type: "door", wall: "back", s: -1.6, y: 0.28, paint: "roofRed", w: 1.7, h: 2.4 },
      { type: "window", wall: "back", s: 2.5, y: 1.95, w: 1.2, h: 1.1, shutter: "roofGreen" },
      against(b, "back", -3.75, 0.85, { type: "crates" }),
      against(b, "back", 0.75, 0.75, { type: "sacks" }),
      against(b, "back", w / 2 - 0.45, 0.8, { type: "rainBarrel", top: 3.8 }),
      { type: "window", wall: "west", s: 0.9, y: 1.9, w: 1.2, shutter: "roofGreen", flowers: true },
      { type: "window", wall: "west", s: 0, y: 4.55, w: 0.7, h: 0.6 },
      { type: "ladder", wall: "west", s: -1.9, h: 3.8 },
      against(b, "west", -2.85, 0.8, { type: "barrel" }),
      { type: "window", wall: "east", s: 0, y: 4.55, w: 0.7, h: 0.6 },
    ];
  },
  tackleShop(b) {
    const { w, d } = b, f = d / 2;
    return [
      { type: "solid", x: w * 0.29, z: f + 0.62, w: 1.55, d: 0.9 },
      { type: "solid", x: -w * 0.33 + 0.23, z: f + 0.4, w: 0.9, d: 0.8 }, // cane rods leaning on the front wall
      { type: "window", wall: "back", s: -2.0, y: 2.0, w: 1.25, h: 1.2, shutter: "boatTrim" },
      { type: "door", wall: "back", s: 2.0, y: 0.28, paint: "terracotta" },
      { type: "window", wall: "back", s: 0, y: 4.5, w: 0.8, h: 0.65 },
      { type: "net", wall: "back", s: -0.15, y: 2.95 },
      { type: "oars", wall: "back", s: 0.75 },
      against(b, "back", -2.9, 0.6, { type: "pots" }),
      { type: "window", wall: "west", s: 0.5, y: 1.95, w: 1.3, shutter: "boatTrim", flowers: true },
      { type: "rods", wall: "west", s: -1.5 },
      against(b, "west", -d / 2 + 0.55, 0.8, { type: "rainBarrel", top: 3.55 }),
      { type: "buoy", wall: "east", s: -1.95, y: 2.2 },
    ];
  },
  garage(b) {
    const { w, d } = b, f = d / 2;
    return [
      { type: "solid", x: -w * 0.38 + 0.06, z: f + 0.77, w: 1.2, d: 1.2 },
      { type: "solid", x: w * 0.39, z: f + 0.76, w: 0.75, d: 0.75 },
      // back: workshop door, high strip windows, pipes, a fuel tank and drums
      { type: "door", wall: "back", s: -3.8, y: 0.12, paint: "roofGreenDark", w: 1.25, h: 2.3 },
      { type: "window", wall: "back", s: 0, y: 3.3, w: 1.7, h: 0.7 },
      { type: "window", wall: "back", s: 3.4, y: 3.3, w: 1.7, h: 0.7 },
      { type: "pipes", wall: "back", s: 0, y: 4.0, len: 10.8 },
      { type: "vent", wall: "back", s: 1.7, y: 2.3 },
      against(b, "back", 3.0, 0.9, { type: "tank" }),
      against(b, "back", -1.4, 0.75, { type: "barrels" }),
      { type: "window", wall: "west", s: 1.6, y: 2.6, w: 1.6, h: 1.25 },
      { type: "vent", wall: "west", s: 0, y: 5.0, w: 0.9, h: 0.5 },
      { type: "ladder", wall: "west", s: -0.6, h: 4.4 },
      against(b, "west", -2.6, 1.1, { type: "tyres" }),
      { type: "vent", wall: "east", s: 0, y: 5.0, w: 0.9, h: 0.5 },
      { type: "pipe", wall: "east", s: -d / 2 + 0.4, top: 4.45 },
    ];
  },
  inn(b) {
    const { w, d } = b, f = d / 2;
    const upper = { y: 4.88, w: 1.18, h: 1.29, shutter: "roofRed" };
    return [
      { type: "solid", x: -w * 0.31, z: f + 0.75, w: 1.9, d: 0.6 },
      { type: "solid", x: w * 0.31, z: f + 0.75, w: 1.9, d: 0.6 },
      // back: kitchen door, stacked firewood and ale barrels, three guest rooms upstairs
      { type: "window", wall: "back", s: -3.8, y: 2.1, w: 1.5, h: 1.25, shutter: "roofGreen" },
      { type: "door", wall: "back", s: 1.6, y: 0.3, paint: "roofGreenDark", w: 1.25, h: 2.3, glass: true },
      { type: "window", wall: "back", s: 4.3, y: 2.1, w: 1.1, h: 1.2, shutter: "roofGreen" },
      { type: "window", wall: "back", s: -3.8, ...upper },
      { type: "window", wall: "back", s: 0, ...upper, flowers: true },
      { type: "window", wall: "back", s: 3.8, ...upper },
      { type: "ivy", wall: "back", s: -5.55, h: 3.3, spread: 0.45 },
      against(b, "back", -1.0, 1.0, { type: "woodpile", len: 1.8 }),
      against(b, "back", 3.95, 0.75, { type: "barrels" }),
      { type: "window", wall: "west", s: -1.7, y: 2.1, w: 1.3, shutter: "roofGreen" },
      { type: "window", wall: "west", s: 1.7, y: 4.88, w: 1.1, h: 1.2, shutter: "roofRed" },
      { type: "window", wall: "west", s: 0, y: 6.85, w: 0.75, h: 0.65 },
      against(b, "west", 1.7, 0.55, { type: "bench" }),
      { type: "pipe", wall: "west", s: 3.6, top: 5.95 },
      { type: "window", wall: "east", s: 0, y: 6.85, w: 0.75, h: 0.65 },
    ];
  },
  bakery(b) {
    const { w, d } = b, f = d / 2;
    return [
      { type: "solid", x: w * 0.4, z: f + 0.58, w: 0.65, d: 0.65 },
      { type: "door", wall: "back", s: -1.5, y: 0.28, paint: "terracotta" },
      { type: "window", wall: "back", s: 1.5, y: 1.95, w: 1.0, h: 1.0, shutter: "roofRed", flowers: true },
      { type: "window", wall: "back", s: 0, y: 4.2, w: 0.7, h: 0.6 },
      against(b, "back", 2.75, 0.75, { type: "sacks" }),
      { type: "window", wall: "west", s: 0.7, y: 1.9, w: 1.2, shutter: "roofRed" },
      against(b, "west", -1.6, 1.0, { type: "woodpile", len: 2.0 }),
      { type: "ivy", wall: "west", s: 2.45, h: 3.0, spread: 0.45 },
      against(b, "east", -2.3, 0.8, { type: "rainBarrel", top: 3.35 }),
    ];
  },
  windmill: () => [
    // back door in the stone base; the 7 x 7 footprint already blocks around the round tower
    { type: "millDoor", x: 0, z: -3.28, ry: PI },
    { type: "sacks", x: 1.75, z: -3.1, ry: PI - 0.45 },
    { type: "wheel", x: -2.25, z: -2.6, ry: PI + 0.75 },
    { type: "ivy", x: 2.6, z: 1.85, ry: 0.95, h: 2.6, spread: 0.5 },
    { type: "ivy", x: -2.9, z: -1.4, ry: -2.0, h: 2.4, spread: 0.5, seed: 3 },
  ],
  cottage(b) {
    const { w, d } = b, f = d / 2;
    const { style, side, back, west, east, door: hasDoor } = cottageVariant(b);
    const eaves = 3.03 + style.porch * 0.12;
    const gableBack = style.porch === 0 || style.porch === 2;
    const shutter = style.roof;
    const attic = { type: "window", s: 0, y: eaves + 0.62, w: 0.6, h: 0.55 };
    const items = [
      { type: "window", wall: "back", s: -1.35 * side, y: 1.73, w: 0.97, h: 1.08, shutter, flowers: style.flowers },
      hasDoor ? { type: "door", wall: "back", s: 1.4 * side, y: 0.28, paint: style.door, w: 1.0, h: 1.95 }
        : { type: "window", wall: "back", s: 1.4 * side, y: 1.73, w: 0.9, h: 1.0, shutter },
      { ...attic, wall: gableBack ? "back" : "west" },
    ];
    if (!gableBack) items.push({ ...attic, wall: "east" });
    if (style.porch === 2) for (const x of [-1.01, 1.01]) items.push({ type: "solid", x, z: f + 0.74, w: 0.14, d: 0.14 }); // porch posts
    if (back === 0) items.push(against(b, "back", -1.35 * side, 1.0, { type: "woodpile", len: 1.7 }));
    if (back === 1) {
      items.push(against(b, "back", -1.35 * side, 0.55, { type: "bench" }));
      items.push(against(b, "back", 2.6 * side, 0.8, { type: "rainBarrel", top: eaves - 0.1 }));
    }
    if (back === 2) items.push({ type: "line", x: 0, z: -f - 2.3, ry: 0, len: 5.0 });
    if (back === 3) {
      items.push({ type: "hatch", wall: "back", s: -1.35 * side });
      items.push({ type: "ivy", wall: "back", s: 2.6 * side, h: eaves - 0.2, spread: 0.45 });
    }
    const westWindow = { type: "window", wall: "west", y: 1.81, w: 0.96, h: 1.05, shutter };
    if (west === 0) {
      items.push({ ...westWindow, s: 0.95 });
      items.push(against(b, "west", -1.3, 1.3, { type: "shed", w: 2.2, d: 1.3, h: 2.1, walls: "plank", roof: style.roof }));
    } else if (west === 1) {
      items.push({ ...westWindow, s: 0.6 }, { type: "ivy", wall: "west", s: -1.3, h: eaves, seed: 1 });
    } else if (west === 2) {
      items.push({ ...westWindow, s: 0.6 }, { type: "ladder", wall: "west", s: -1.4, h: eaves + 0.2 });
      items.push(against(b, "west", -2.05, 0.8, { type: "rainBarrel", top: eaves - 0.1 }));
    } else {
      items.push({ ...westWindow, s: 0.6, flowers: true });
      items.push(against(b, "west", 0.6, 0.7, { type: "flowerbed", len: 1.9 }));
    }
    if (east === 0) items.push(against(b, "east", -1.9, 0.8, { type: "rainBarrel", top: eaves - 0.1 }));
    if (east === 1) items.push({ type: "ivy", wall: "east", s: -1.6, h: eaves, seed: 4 });
    if (east === 2) items.push(against(b, "east", -1.6, 1.0, { type: "woodpile", len: 1.5 }));
    if (east === 3) items.push(against(b, "east", 1.5, 0.55, { type: "bench" }));
    return items;
  },
  kiosk(b) {
    const { w, d } = b, f = d / 2;
    return [
      { type: "solid", x: 0, z: f - 0.6, w: w - 0.34, d: 0.76 }, // the counter
      ...[-1, 1].flatMap(s => [-f + 0.13, f - 0.17].map(z => ({ type: "solid", x: s * (w / 2 - 0.13), z, w: 0.2, d: 0.2 }))), // roof posts
      against(b, "back", -w * 0.28, 0.85, { type: "crates" }),
      { type: "buoy", wall: "back", s: -w * 0.28, y: 2.35 },
      against(b, "back", w / 2 - 0.6, 0.75, { type: "barrel" }),
    ];
  },
  lodge(b) {
    const { w, d } = b, front = d / 2;
    const deckW = w * 0.82;
    const rail = deckW / 2 - 0.22;
    return [
      // porch posts and the railings either side of the steps
      { type: "solid", x: -(rail + rail * 0.41) / 2, z: front + 1.54, w: rail * 0.59 + 0.3, d: 0.35 },
      { type: "solid", x: (rail + rail * 0.41) / 2, z: front + 1.54, w: rail * 0.59 + 0.3, d: 0.35 },
      { type: "solid", x: w * 0.28, z: front + 0.61, w: 1.7, d: 0.5, ry: PI }, // porch bench
      // back: a stone chimney stack up the gable and a side door to the woodshed
      { type: "door", wall: "back", s: -2.6, y: 0.34, paint: "terracotta", w: 1.1, h: 2.1 },
      { type: "window", wall: "back", s: 0, y: 5.0, w: 0.8, h: 0.65 },
      against(b, "back", 2.6, 0.8, { type: "stack", top: 6.25 }),
      against(b, "west", -2.0, 1.0, { type: "woodpile", len: 2.2 }),
      against(b, "east", -1.75, 0.8, { type: "boat", len: 3.2, beam: 0.8, tall: 0.32, hull: "terracotta", trim: "woodDark", lift: 0.45 }),
    ];
  },
  hunterLodge(b) {
    // The lodge's porch, chimney and woodpile; a game rack stands where the Forest Lodge keeps its boat.
    return LAYOUTS.lodge(b).map(it => it.type === "boat" ? against(b, "east", -1.75, 0.8, { type: "woodpile", len: 2.6 }) : it);
  },
  hut(b) {
    const { w, d } = b;
    return [
      { type: "solid", x: w / 2 + 0.65, z: -d * 0.3, w: 0.5, d: 1.2 },
      { type: "window", wall: "back", s: 1.6, y: 2.0, w: 0.9, h: 0.85, shutter: "woodDark" },
      { type: "window", wall: "back", s: 0, y: 4.1, w: 0.6, h: 0.55 },
      against(b, "back", -1.3, 1.0, { type: "woodpile", len: 2.4 }),
      { type: "skis", wall: "back", s: 2.85 },
      { type: "window", wall: "west", s: 0.5, y: 2.0, w: 1.0, h: 0.9, shutter: "woodDark" },
      { type: "ladder", wall: "west", s: -1.4, h: 3.15 },
    ];
  },
  boathouse(b) {
    return [
      { type: "door", wall: "back", s: -2.2, y: 0.36, paint: "cream", w: 1.1, h: 2.15 },
      { type: "window", wall: "back", s: 1.9, y: 2.1, w: 1.2, h: 0.9 },
      { type: "window", wall: "back", s: 0, y: 4.6, w: 0.75, h: 0.5 },
      { type: "buoy", wall: "back", s: 0.2, y: 2.55 },
      { type: "oars", wall: "back", s: -0.95 },
      against(b, "back", 0.25, 0.6, { type: "pots" }),
      against(b, "west", 0.25, 1.3, { type: "boat", len: 3.4, beam: 1.3, tall: 0.42, hull: "boatHull", trim: "boatTrim", lift: 0.55 }),
      against(b, "east", -1.9, 0.85, { type: "crates" }),
    ];
  },
  pier(b) {
    const { w, d, broken } = b;
    const y = 0.55;
    const end = broken ? -d * 0.05 : d / 2 - 1.6;
    return [
      { type: "coil", x: w * 0.22, y, z: end, ry: 0.4 },
      { type: "bucket", x: -w * 0.24, y, z: end + 0.7, ry: 0 },
    ];
  },
};

/** Local frame -> world (the same convention as the models: yaw turns local +z towards (sin ry, cos ry)). */
export function worldPoint({ x, z, ry = 0 }, dx, dz) {
  return { x: x + dx * cos(ry) + dz * sin(ry), z: z - dx * sin(ry) + dz * cos(ry) };
}

/**
 * Oriented ground-plane blockers of one building ({ x, z, w, d, ry } in world space): the walls (flagged `wall`)
 * plus every piece of decor that stands on the ground around them. The kiosk is open on three sides; piers only
 * carry small walk-over decor.
 */
export function solidsFor(b) {
  const { x, z, w, d, ry = 0, kind } = b;
  if (!Object.hasOwn(LAYOUTS, kind)) return [];
  const solids = kind === "pier" ? []
    : kind === "kiosk" ? [{ ...worldPoint(b, 0, -d / 2 + 0.09), w, d: 0.18, ry, wall: true }]
      : [{ x, z, w, d, ry, wall: true }];
  for (const it of decorFor(b)) {
    const foot = !it.wall && FOOT[it.type];
    if (!foot) continue;
    const rects = foot(it);
    const ir = it.ry ?? 0, c = cos(ir), s = sin(ir);
    for (const r of typeof rects[0] === "number" ? [{ x: 0, z: 0, w: rects[0], d: rects[1] }] : rects) {
      const lx = it.x + r.x * c + r.z * s, lz = it.z - r.x * s + r.z * c;
      solids.push({ ...worldPoint(b, lx, lz), w: r.w, d: r.d, ry: ry + ir });
    }
  }
  return solids;
}

/** Every solid in world coordinates (all buildings plus plaza and beach furniture): { x, z, w, d, ry, wall? }. */
export function decorSolids() {
  const rects = [];
  for (const b of MAP.buildings) rects.push(...solidsFor(b));
  for (const [x, z, ry] of PLAZA_FLOWERBEDS) rects.push({ x, z, w: FLOWERBED.w, d: FLOWERBED.d, ry });
  for (const [x, z, ry] of PLAZA_BENCHES) rects.push({ x, z, w: BENCH.w, d: BENCH.d, ry });
  for (const [x, z] of BEACH_UMBRELLAS) rects.push({ x, z, w: 0.4, d: 0.4, ry: 0 });
  return rects;
}
