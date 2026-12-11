// The player's boat in the real sea: navigation rules on plain data (no DOM, no Three.js). The physics are in boatDrive.js, the sea life
// (NPC boats, floating finds) in seaLife.js, the scene in js/render/boatWorld.js and the glue in js/app/boating.js. Numbers: docs/boat.md.
//
//   navigation field  a 1-unit grid over the sea (x -160..160, z 80..332) that holds the distance to the nearest place a hull may not go
//                     (beach and wet sand, docks and piers, bridge decks, the lighthouse skerry, islets, the moored trawler, the wreck's
//                     mast, and water shallower than BOAT.navDepth). Built once (about 70 ms), rebuilt when a project adds or changes a
//                     deck (terrain.js decksVersion). Beyond the atlas (z > 140) the sea is plain deep water (MAP.openSea).
//   hull              three circles along the heading; a hull is blocked when a circle is closer to the shallows than its radius
//   offshore pool     every cast made from the aboard boat uses the "offshore" fish table (casting.js); no distance rule
import { MAP } from "./map.js";
import { waterAt, heightAt, deckAt, decksVersion } from "./terrain.js";
import { onSkerry } from "./lighthouse.js";
import { WORLD, isWalkable, PLAYER_RADIUS } from "./world.js";

const WRECK = MAP.pois.find(p => p.id === "secret_captains_wreck");

export const BOAT = {
  scale: 1.1,                 // the model's scale in the world (js/render/boatWorld.js; the model is about 5.3 long at scale 1)
  body: [[1.6, 1.0], [0, 1.15], [-1.5, 1.1]], // hull circles: [offset along the heading, radius]
  navDepth: 0.8,              // water shallower than this is "shallows": no hull goes there
  boardReach: 6.2,            // you can board a parked boat from this far (centre to feet)
  limit: { minX: -156, maxX: 156, maxZ: 326 }, // the edge of the sea (an invisible wall; the toast says "rough water")
};

// --- Static obstacles that are not terrain -------------------------------------------------------------------------
// Circles [x, z, r] that block hulls: the old pier's moored trawler and the captain's wreck (the model: js/render/models/treasure.js).
const OBSTACLES = [
  [WORLD.trawlerMooring.x, WORLD.trawlerMooring.z, 3.8],
  [WRECK.x, WRECK.z, 0.8], // small on purpose: E on the wreck reaches 2.3 from its centre, and the hull's bow circle is 1.0 wide
];

const SEA_SURFACE = MAP.water.find(w => w.kind === "sea").surfaceY;
const RIVER_SEA_Z = 98; // the river ribbon ends at z 97.5 (waterBodies.js SEA_CLIP)

// --- The navigation field -------------------------------------------------------------------------------------------
const FX0 = -160, FZ0 = 80, FW = 320, FH = 252; // 1-unit cells
let field = null;

function classify(x, z) {
  const w = waterAt(x, z);
  // The river's last stretch lies under the sea (its ribbon ends at the beach): out there it is sea; upstream it is land to a hull.
  if (!w || (w.kind !== "sea" && !(w.kind === "river" && z > RIVER_SEA_Z))) return 2;
  if (deckAt(x, z) || onSkerry(x, z)) return 2;
  const h = heightAt(x, z), surface = w.kind === "sea" ? w.surfaceY : SEA_SURFACE;
  if (h > surface - 0.12) return 2;
  for (const [ox, oz, r] of OBSTACLES) if (Math.hypot(x - ox, z - oz) < r) return 2;
  return surface - h < BOAT.navDepth ? 1 : 0;
}

/** Two-pass chamfer distance from every cell to the nearest set cell (0 on it), in units from the cell edge. */
function distanceField(set) {
  const d = new Float32Array(FW * FH), big = 1e4, S = Math.SQRT2;
  for (let i = 0; i < d.length; i++) d[i] = set[i] ? 0 : big;
  for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) {
    const k = j * FW + i;
    let v = d[k];
    if (i > 0) v = Math.min(v, d[k - 1] + 1);
    if (j > 0) {
      v = Math.min(v, d[k - FW] + 1);
      if (i > 0) v = Math.min(v, d[k - FW - 1] + S);
      if (i < FW - 1) v = Math.min(v, d[k - FW + 1] + S);
    }
    d[k] = v;
  }
  for (let j = FH - 1; j >= 0; j--) for (let i = FW - 1; i >= 0; i--) {
    const k = j * FW + i;
    let v = d[k];
    if (i < FW - 1) v = Math.min(v, d[k + 1] + 1);
    if (j < FH - 1) {
      v = Math.min(v, d[k + FW] + 1);
      if (i < FW - 1) v = Math.min(v, d[k + FW + 1] + S);
      if (i > 0) v = Math.min(v, d[k + FW - 1] + S);
    }
    d[k] = v;
  }
  for (let i = 0; i < d.length; i++) d[i] = d[i] ? Math.max(0, d[i] - 0.5) : 0;
  return d;
}

function buildField() {
  const shallow = new Uint8Array(FW * FH);
  for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) shallow[j * FW + i] = classify(FX0 + i + 0.5, FZ0 + j + 0.5) ? 1 : 0;
  return { version: decksVersion, nav: distanceField(shallow) };
}

/** The field (built on first use, rebuilt when the decks of the village projects changed). */
export function navField() {
  if (!field || field.version !== decksVersion) field = buildField();
  return field;
}

function sample(data, x, z) {
  const fx = x - FX0 - 0.5, fz = z - FZ0 - 0.5;
  if (fz < -0.5) return 0; // north of the field: land
  const i0 = Math.max(0, Math.min(FW - 2, Math.floor(fx))), j0 = Math.max(0, Math.min(FH - 2, Math.floor(fz)));
  const tx = Math.max(0, Math.min(1, fx - i0)), tz = Math.max(0, Math.min(1, fz - j0)), k = j0 * FW + i0;
  const a = data[k] + (data[k + 1] - data[k]) * tx, b = data[k + FW] + (data[k + FW + 1] - data[k + FW]) * tx;
  return a + (b - a) * tz;
}

/** Distance (units) from a point to the nearest place a hull may not float (shallows, land, decks). */
export const clearanceAt = (x, z) => sample(navField().nav, x, z);

/** Is this a place on the boats' sea at all (inside the invisible wall)? */
export function inSea(x, z) {
  const L = BOAT.limit;
  return x >= L.minX && x <= L.maxX && z <= L.maxZ;
}

/** The hull circles of a boat at a pose: [[x, z, r]]. */
export function hullCircles(x, z, heading, scale = 1) {
  const s = Math.sin(heading), c = Math.cos(heading);
  return BOAT.body.map(([o, r]) => [x + s * o * scale, z + c * o * scale, r * scale]);
}

/** May a hull stand here, ignoring other boats? */
export function canFloat(x, z, heading) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !inSea(x, z)) return false;
  for (const [cx, cz, r] of hullCircles(x, z, heading)) {
    if (!inSea(cx, cz) || clearanceAt(cx, cz) < r) return false;
  }
  return true;
}

/**
 * The `blocked(x, z, fromX, fromZ, heading)` test for boatDrive.stepBoat: the sea, plus other boats ([{ x, z, heading, scale? }]) like
 * people are solid: a hull is blocked by a boat unless it moves away from it.
 */
export function makeBlocked(others = []) {
  return (x, z, fx, fz, heading) => {
    if (!canFloat(x, z, heading)) return true;
    if (!others.length) return false;
    const mine = hullCircles(x, z, heading), was = hullCircles(fx, fz, heading);
    for (const o of others) {
      if (Math.abs(o.x - x) > 9 || Math.abs(o.z - z) > 9) continue;
      for (const [ox, oz, or] of hullCircles(o.x, o.z, o.heading, o.scale ?? 1)) {
        for (let i = 0; i < mine.length; i++) {
          const d = Math.hypot(mine[i][0] - ox, mine[i][1] - oz);
          if (d < mine[i][2] + or && d < Math.hypot(was[i][0] - ox, was[i][1] - oz) - 1e-4) return true;
        }
      }
    }
    return false;
  };
}

/** The nearest spot (to x, z) where a hull may float with the given heading, searching outward; null when there is none within `max`. */
export function freeSpotNear(x, z, heading = 0, max = 40, extra = 0) {
  const ok = (px, pz) => canFloat(px, pz, heading) && clearanceAt(px, pz) >= extra;
  if (ok(x, z)) return { x, z };
  for (let r = 1; r <= max; r += 1) {
    const n = Math.max(8, Math.round(r * 5));
    let best = null, bestD = Infinity;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
      if (ok(px, pz)) { const d = Math.hypot(px - x, pz - z); if (d < bestD) { best = { x: px, z: pz }; bestD = d; } }
    }
    if (best) return best;
  }
  return null;
}

// --- The home berth: beside the end of the sea dock ---------------------------------------------------------------
let berthCache = null, berthVersion = -1;
/** Where the boat lies at the dock: { x, z, heading } (bow out to sea). Recall always puts the boat here. */
export function berth() {
  navField();
  if (!berthCache || berthVersion !== decksVersion) {
    const spot = freeSpotNear(WORLD.boatMooring.x + 1.6, WORLD.boatMooring.z + 0.5, 0, 30, 2.0);
    berthCache = { x: spot.x, z: spot.z, heading: 0 };
    berthVersion = decksVersion;
  }
  return berthCache;
}

/** A free berth for another boat near an anchor point: snaps to a floating spot with room around it. */
export const berthNear = (x, z, heading = 0) => freeSpotNear(x, z, heading, 30, 2.0);

// --- Getting off ---------------------------------------------------------------------------------------------------
/**
 * Where the player steps ashore from a boat at a pose: the nearest walkable land or deck spot within BOAT.boardReach of the hull, or null in
 * open water. `peopleAt(x, z, fx, fz, r)` (optional) keeps villagers' feet free.
 */
export function dismountSpot(pose, peopleAt = null) {
  let best = null, bestD = Infinity;
  for (let r = 2.2; r <= 6.2; r += 0.5) {
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2, x = pose.x + Math.sin(a) * r, z = pose.z + Math.cos(a) * r;
      if (!isWalkable(x, z, "land")) continue; // wading depth counts (the walk grid blocks water deeper than 0.3)
      if (peopleAt?.(x, z, x, z, PLAYER_RADIUS)) continue;
      const d = Math.hypot(x - pose.x, z - pose.z);
      if (d < bestD) { best = { x, z }; bestD = d; }
    }
    if (best) break;
  }
  return best;
}

/** The pose a recalled boat takes (the home berth) and the dock spot the player is put on. */
export function recallPose() {
  const b = berth();
  return { boat: { x: b.x, z: b.z, heading: b.heading }, shore: { x: WORLD.boatMooring.x - 3.4, z: WORLD.boatMooring.z - 2.2, facing: Math.PI / 2 } };
}

/** Sea limit hint: how close the boat is to the invisible wall (0 far .. 1 at it). */
export function limitPressure(x, z) {
  const L = BOAT.limit, m = Math.min(x - L.minX, L.maxX - x, L.maxZ - z);
  return Math.max(0, Math.min(1, 1 - m / 14));
}

export const SEA_ATLAS_MAX_Z = MAP.bounds.maxZ;
