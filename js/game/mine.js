// The Old Mine (pure: no DOM, no Three.js): a small hand-made cave far outside the map, entered through the boarded door
// at the western mountains once the restoration project is done. Three chambers joined by tunnels:
//   Bat Gallery (a high cavern with a roost), Lion's Den (narrow ledges and dead ends) and the Underground Lake
//   (still black water with a small shore). One door in and out, at the south end.
// All queries take world coordinates (the cave sits at MINE.cx, MINE.cz); the layout below is local: +x east, +z south
// (toward the camera), so the way in is at the bottom of the screen.

export const MINE = { cx: 6000, cz: 0 };
/**
 * The way in from the overworld, in ONE place: where the tunnel mouth is on the western mountain (world coordinates) and how close
 * you must stand to use it. Everything outside reads this (TRAVEL.fromMine, the door interaction in main.js); nothing depends on the
 * old secret prop's position. The door is offered when no closer secret interaction exists: the secret prop (its own radius) wins
 * while it still has something to give, otherwise standing within `reach` of this point enters.
 */
export const MINE_DOOR = { x: -54.55, z: -220.89, reach: 2.2 }; // in front of the timber portal (js/render/projects.js), facing the camera
/**
 * The second way in and out, behind Skyfall Falls, in ONE place like MINE_DOOR. Outside (world coordinates): the timber-propped
 * opening in the rock just east of the falls' lip, its reach, and where you step out when you leave the mine this way. Inside
 * (local coordinates, see SHAPES): the rear exit of the Seep Chamber, the spot you arrive at, and the same reach. It only exists
 * while the mine is open (mineOpen); the overworld secret `secret_falls_cave` keeps its own spot and wins E while it has something to give.
 */
export const FALLS_DOOR = { x: 103.4, z: -233.8, reach: 1.7 };
/**
 * Collision circles of the Falls entrance mound (js/render/projects.js fallsRoot), in world coordinates. The mound is drawn only
 * while the mine is open, so these only count then (`fallsSolids(state)`, fed to terrain.setDynamicSolids by main.js syncProjects).
 * Local frame: +z is the front (toward the camera); the opening is walled off by two circles until you press E at FALLS_DOOR.
 */
const FALLS_LOCAL = [[-1.2, 0.1, 0.45], [1.2, 0.1, 0.45], [-0.5, -0.1, 0.5], [0.5, -0.1, 0.5], [-2.6, -0.6, 0.8], [2.6, -0.6, 0.8],
  [-2.8, -1.5, 1.0], [-1.4, -1.5, 1.0], [0, -1.5, 1.0], [1.4, -1.5, 1.0], [2.8, -1.5, 1.0], [-2.4, -2.7, 1.1], [0, -2.7, 1.2], [2.4, -2.7, 1.1], [-1.8, -0.2, 0.5], [1.8, -0.2, 0.5], [-1.5, -3.8, 1.0], [0, -3.8, 1.0], [1.5, -3.8, 1.0]];
const FALLS_YAW = Math.atan2(9, 22); // = SECRET_YAW in letters.js (everything faces the camera)
export const fallsSolids = state => (!mineOpen(state) ? [] : FALLS_LOCAL.map(([lx, lz, r]) => ({
  x: FALLS_DOOR.x + lx * Math.cos(FALLS_YAW) + lz * Math.sin(FALLS_YAW), z: FALLS_DOOR.z - lx * Math.sin(FALLS_YAW) + lz * Math.cos(FALLS_YAW), r })));
export const FALLS_ARRIVE = { x: 104.5, z: -232.2, facing: 0 };
export const FALLS_INSIDE = { x: 52, z: -23.6, reach: 1.7, enterX: 52, enterZ: -21.3, facing: 0 };
/** The mine opens when the other branch's restoration project is done (state.projects is optional here). */
export const mineOpen = state => state?.projects?.oldMine?.done === true;

// --- Layout (local coordinates) ------------------------------------------------------------------------------------
// ellipse: centre (x, z) and radii; capsule: a tunnel along a→b with half-width w. `zone` names the chamber for spawns.
const E = (x, z, rx, rz, zone) => ({ t: "e", x, z, rx, rz, zone });
const C = (ax, az, bx, bz, w, zone) => ({ t: "c", ax, az, bx, bz, w, zone });
export const SHAPES = [
  E(0, 31, 5, 3.6, "entrance"),
  C(0, 28, 1.5, 19.5, 2.1, "tunnel"), C(1.5, 19.5, 0, 10, 2.1, "tunnel"),
  E(0, -2, 16, 12, "gallery"),
  C(-14, -2, -27, -4, 1.9, "tunnel"),
  // Lion's Den: a ledge down into the dark with dead ends, a high pocket for the bear and a spur on each side.
  C(-27, -4, -37, -9, 1.75, "den"), C(-37, -9, -46, -8, 1.6, "den"), E(-49, -6, 4.2, 3.4, "den"),
  C(-37, -9, -41, -20, 1.4, "den"), E(-41.5, -21.5, 2.2, 2, "den"),
  C(-30, -4.5, -33, 7, 1.5, "den"), E(-34, 9, 2.4, 2.1, "den"),
  C(-46, -8, -51, -17, 1.4, "den"), E(-52, -19, 2.4, 2.1, "den"),
  C(14, -2, 27, -1, 1.9, "tunnel"),
  E(40, -1, 14, 11.5, "lake"),
  // The way to the falls: from the lake's north shore up a damp tunnel into the Seep Chamber (a safe transit, no animals), rear exit north.
  C(43, -9.5, 49, -17.5, 1.7, "falls"), E(52, -20.5, 4.6, 3.7, "falls"),
];
/** Pillars and stalagmites on the floor: [x, z, radius]. They block walking and shots. */
export const PILLARS = [[-6, 3, 1.1], [7, -5, 1.3], [3.5, 5.5, 0.8], [-9.5, -7, 1.0], [34, 8, 0.9], [47, -9, 1.0], [-42.5, -9.5, 0.8], [-33, -5.5, 0.7]];
/** The lake's water, a polygon inside the lake chamber ([x, z] pairs): not walkable, castable. */
export const LAKE = [[34, -3], [36, -6.2], [41, -7.4], [46, -6.2], [49.2, -2], [48, 2.2], [44, 4.4], [38, 3.8], [34.4, 1]];
export const LAKE_Y = -0.12; // water surface height (the floor is 0)
export const ROOST = { x: 0, z: -10.5 }; // where the bats hang (north end of the gallery)
export const DOOR = { x: 0, z: 33.4 }; // the way out, in the entrance chamber
export const ENTER = { x: 0, z: 29.8, facing: Math.PI }; // where you stand when you come in (looking north)
/** Where the mine director may put animals, with the chamber they are in (jittered a little at spawn). */
export const SPAWN_POINTS = [
  [-8, -6, "gallery"], [6, -9, "gallery"], [0, -10.5, "gallery"], [-12, 0, "gallery"], [12, 2, "gallery"], [-3, 6, "gallery"], [10, -8, "gallery"],
  [0, 17, "tunnel"], [1, 23, "tunnel"], [-20, -3, "tunnel"], [20, -1.5, "tunnel"],
  [-33, -7, "den"], [-40, -9, "den"], [-40, -16, "den"], [-33, 4, "den"], [-50.4, -16, "den"], [-49, -6, "den"],
  [30, -1, "lake"], [40, 8.5, "lake"], [46, 8, "lake"], [38, -9.5, "lake"], [51, -1, "lake"], [35, 7, "lake"],
];
/**
 * Hidden treasures (world coordinates, read by the secret spots in letters.js). The prospector's cache sits in the back of the
 * Den's north dead end; the miner's journal on a ledge at the far (east) shore of the Underground Lake.
 */
export const MINE_SPOTS = {
  secret_prospector_cache: { x: MINE.cx - 41.5, z: MINE.cz - 22.4 },
  secret_miners_journal: { x: MINE.cx + 51.6, z: MINE.cz - 4.4 },
};
/** Decor that blocks walking (not shots): the two treasure props and the carved stone by the journal ledge, [x, z, radius] local. */
export const PROPS = [[-41.5, -22.4, 0.75], [51.6, -4.4, 0.7], [52.3, 0.5, 0.5]];
/** The carved stone (a standing slab with a heart) near the journal, local coordinates. */
export const CARVED_STONE = { x: 52.3, z: 0.5 };
/** The bear's bed in the Den (the sleeper spawns here). */
export const BEAR_BED = { x: -49, z: -6 };

// The hunting ground's rectangle (world coordinates) and the area the camera and shots care about.
export const MINE_BOUNDS = { minX: MINE.cx - 62, maxX: MINE.cx + 60, minZ: MINE.cz - 28, maxZ: MINE.cz + 38 };
/** Is a world point somewhere inside the mine's rectangle (as opposed to the overworld)? */
export const inMineArea = (x, z) => x > MINE_BOUNDS.minX && x < MINE_BOUNDS.maxX && z > MINE_BOUNDS.minZ && z < MINE_BOUNDS.maxZ;

const toLocal = (x, z) => [x - MINE.cx, z - MINE.cz];
function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
function segDist(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
  const u = l > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)) : 0;
  return Math.hypot(x - ax - dx * u, z - az - dz * u);
}
function insideShape(s, x, z, m) {
  if (s.t === "e") { const rx = s.rx - m, rz = s.rz - m; return rx > 0 && rz > 0 && ((x - s.x) / rx) ** 2 + ((z - s.z) / rz) ** 2 < 1; }
  return s.w - m > 0 && segDist(x, z, s.ax, s.az, s.bx, s.bz) < s.w - m;
}
/** Open cave (rock walls excluded) at a local point, `m` units in from the wall; pillars and the lake count as open here. */
export const openLocal = (x, z, m = 0) => SHAPES.some(s => insideShape(s, x, z, m));
const inPillar = (x, z, pad = 0) => PILLARS.some(([px, pz, r]) => Math.hypot(x - px, z - pz) < r + pad);
const inLake = (x, z) => pointInPoly(x, z, LAKE);
const inProp = (x, z, pad = 0) => PROPS.some(([px, pz, r]) => Math.hypot(x - px, z - pz) < r + pad);

/** Can someone stand here (world coordinates)? Walls, pillars and the lake are out. */
export function mineWalkable(wx, wz) {
  const [x, z] = toLocal(wx, wz);
  return openLocal(x, z, 0.5) && !inPillar(x, z, 0.45) && !inProp(x, z, 0.35) && !inLake(x, z);
}
/** Rock at this point: shots stop here (pillars are separate circle obstacles). */
export const mineSolid = (wx, wz) => { const [x, z] = toLocal(wx, wz); return !openLocal(x, z, 0); };
/** Water at a point (the lake), as { y } or null. */
export const mineWaterAt = (wx, wz) => { const [x, z] = toLocal(wx, wz); return inLake(x, z) ? { y: LAKE_Y } : null; };
/** Is there open air all the way between two world points (walls block sight and so noticing)? */
export function mineSightClear(ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / 0.9));
  for (let i = 1; i < n; i++) {
    const [x, z] = toLocal(ax + (bx - ax) * i / n, az + (bz - az) * i / n);
    if (!openLocal(x, z, 0) || inPillar(x, z, 0.1)) return false;
  }
  return true;
}
/** The chamber a world point is in: "entrance", "tunnel", "gallery", "den" or "lake" (the first shape that contains it). */
export function mineZoneAt(wx, wz) {
  const [x, z] = toLocal(wx, wz);
  for (const s of SHAPES) if (insideShape(s, x, z, 0)) return s.zone;
  return null;
}
/** Safe from the mine's predators (nothing charges or pounces here): the entrance chamber and the Seep Chamber behind the falls. */
export const mineSafeAt = (wx, wz) => { const z = mineZoneAt(wx, wz); return z === "entrance" || z === "falls"; };
/** The nearest dry floor to a point on the lake (a downed salamander drifts to it), or null. */
export function mineShoreOf(wx, wz) {
  for (let r = 1; r <= 14; r++) for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8 + r * 0.7, px = wx + Math.cos(a) * r, pz = wz + Math.sin(a) * r;
    if (mineWalkable(px, pz)) return { x: px, z: pz };
  }
  return null;
}
/** Pillars as circle obstacles for the shots (world coordinates, 2 u tall). */
export const minePillars = () => PILLARS.map(([x, z, r]) => ({ x: MINE.cx + x, z: MINE.cz + z, r, h: 2.2 }));
/** Spawn points in world coordinates. */
export const mineSpawnPoints = () => SPAWN_POINTS.map(([x, z, zone]) => ({ x: MINE.cx + x, z: MINE.cz + z, zone }));
/** The huntPlaces-style terrain queries of the mine for createHunt (world coordinates). */
export function minePlaces() {
  return {
    placeAt(x, z) {
      const zone = mineZoneAt(x, z);
      if (!mineWalkable(x, z) || zone === "entrance" || zone === "falls") return null; // the entrance and the Seep Chamber are animal-free
      return { ground: "mine", tags: [], wet: false, zone };
    },
    landOk: (x, z) => mineWalkable(x, z) && mineZoneAt(x, z) !== "falls", swimOk: () => false, wetAt: (x, z) => !!mineWaterAt(x, z), shoreOf: mineShoreOf,
  };
}
/** Hunting ground id at a world point: "mine" inside the mine's rectangle, else null (the overworld has its own). */
export const mineGroundAt = (x, z) => (inMineArea(x, z) ? "mine" : null);
/** Floor height: the mine is flat. */
export const MINE_FLOOR_Y = 0;

/** Wall outline samples for the renderer: [{ x, z, nx, nz }] on the rim of the open cave in local coordinates (nx, nz point out into the rock). */
export function wallSamples(step = 1.5) {
  const out = [];
  const rim = (self, x, z, nx, nz) => { if (!SHAPES.some(o => o !== self && insideShape(o, x, z, -0.5))) out.push({ x, z, nx, nz }); };
  for (const s of SHAPES) {
    if (s.t === "e") {
      const per = Math.PI * (3 * (s.rx + s.rz) - Math.sqrt((3 * s.rx + s.rz) * (s.rx + 3 * s.rz))), n = Math.max(8, Math.round(per / step));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), l = Math.hypot(c / s.rx, sn / s.rz);
        rim(s, s.x + c * s.rx, s.z + sn * s.rz, c / s.rx / l, sn / s.rz / l);
      }
    } else {
      const dx = s.bx - s.ax, dz = s.bz - s.az, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len, n = Math.max(2, Math.round(len / step));
      for (let i = 0; i <= n; i++) for (const side of [-1, 1]) {
        rim(s, s.ax + ux * len * i / n - uz * s.w * side, s.az + uz * len * i / n + ux * s.w * side, -uz * side, ux * side);
      }
    }
  }
  return out;
}
