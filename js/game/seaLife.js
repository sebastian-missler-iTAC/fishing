// Life on the open sea: three NPC fishing boats on slow daily routes and the floating finds (bottles, crates, driftwood) you collect by driving
// into them. Pure data and functions of (save seed, day, time), like js/game/life*.js: a pose is never stored, so save/reload restores the scene.
// Routes and finds are data below; boat.js snaps berths and finds onto navigable water and tools/boat-check.mjs proves them (clearance, reach).
import { dayFraction } from "./time.js";
import { weatherAt } from "./weather.js";
import { createRng } from "./rng.js";
import { freeSpotNear, canFloat, berthNear } from "./boat.js";
import { decksVersion } from "./terrain.js";

// --- NPC boats -----------------------------------------------------------------------------------------------------------------------------
// Each route is a closed loop that starts and ends at the boat's berth (its first point). Boats leave the berth at `start` (a fraction of the
// 24-minute day), sail `laps` laps at about `speed` u/s and are back at the berth at `end`; the rest of the day and the whole night they lie
// at the berth. A storm keeps a boat in port. `scale` shrinks the model (the player's is 1).
export const NPC_BOATS = [
  { id: "anders", name: "Anders' crabber", hull: "#b9573f", trim: "#f0e2c4", scale: 0.85, speed: 1.4, start: 0.27, end: 0.72,
    berth: [-8.2, 109], route: [[-8.2, 109], [-20, 116], [-46, 122], [-50, 134], [-24, 132], [-9, 118]] },
  { id: "mara", name: "Mara's skiff", hull: "#3f7f86", trim: "#f2d36b", scale: 0.8, speed: 1.7, start: 0.30, end: 0.74,
    berth: [8.4, 111], route: [[8.4, 111], [24, 130], [50, 156], [98, 160], [100, 152], [56, 150], [28, 124]] },
  { id: "olli", name: "Olli's trawl skiff", hull: "#d9a441", trim: "#4a4036", scale: 0.95, speed: 2.4, start: 0.34, end: 0.70,
    berth: [-14, 108], route: [[-14, 108], [-14, 140], [-100, 170], [-110, 230], [40, 262], [120, 210], [40, 160], [0, 126]] },
];
const DAY_S = 24 * 60;

const hash = (...values) => {
  let h = 0x811c9dc5;
  for (const v of values) { h = Math.imul(h ^ (v | 0), 0x01000193); h ^= h >>> 13; h = Math.imul(h, 0x85ebca6b); }
  return (h ^ (h >>> 16)) >>> 0;
};

let resolved = null, resolvedKey = -1;
/** Berths and routes with their points snapped onto floating water (needs the navigation field; rebuilt when it changes). */
function boats() {
  const key = decksVersion;
  if (resolved && resolvedKey === key) return resolved;
  resolvedKey = key;
  resolved = NPC_BOATS.map(def => {
    const snap = ([x, z]) => { const s = berthNear(x, z) ?? { x, z }; return [s.x, s.z]; };
    const points = def.route.map(snap);
    const legs = points.map((p, i) => { const q = points[(i + 1) % points.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]); });
    const length = legs.reduce((a, b) => a + b, 0);
    return { ...def, points, legs, length, berthPose: { x: points[0][0], z: points[0][1], heading: 0 } };
  });
  return resolved;
}
export const npcBoatDefs = () => boats();

/** What a boat does on a day: { out, dir, start, end, laps }. Deterministic in (weather seed, day, boat). */
export function boatPlan(def, seed, day) {
  const rng = createRng(hash(seed, day, def.id.length * 977 + def.id.charCodeAt(0)));
  const stormy = weatherAt(seed, day * 4 + 1) === "storm" || weatherAt(seed, day * 4 + 2) === "storm";
  const start = def.start + (rng.next() - 0.5) * 0.04, end = def.end + (rng.next() - 0.5) * 0.04;
  const dir = rng.next() < 0.5 ? 1 : -1;
  const out = !stormy && rng.next() < 0.88; // an occasional day in port
  const laps = Math.max(1, Math.round((end - start) * DAY_S * def.speed / def.length));
  return { out, dir, start, end, laps };
}

function pointAt(def, u) {
  let s = ((u % 1) + 1) % 1 * def.length;
  for (let i = 0; i < def.legs.length; i++) {
    if (s <= def.legs[i] || i === def.legs.length - 1) {
      const a = def.points[i], b = def.points[(i + 1) % def.points.length], t = def.legs[i] ? Math.min(1, s / def.legs[i]) : 0;
      return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, heading: Math.atan2(b[0] - a[0], b[1] - a[1]) };
    }
    s -= def.legs[i];
  }
  return { ...def.berthPose };
}

/** Poses of the NPC boats now: [{ id, x, z, heading, scale, moving, def }]. `seed` is state.weatherSeed. */
export function npcBoatPoses(seed, day, timeMs) {
  const f = dayFraction(timeMs);
  return boats().map(def => {
    const plan = boatPlan(def, seed, day);
    if (!plan.out || f < plan.start || f >= plan.end) return { id: def.id, ...def.berthPose, scale: def.scale, moving: false, def };
    const progress = (f - plan.start) / (plan.end - plan.start);
    const u = plan.dir > 0 ? progress * plan.laps : -progress * plan.laps;
    const p = pointAt(def, u);
    return { id: def.id, x: p.x, z: p.z, heading: plan.dir > 0 ? p.heading : p.heading + Math.PI, scale: def.scale, moving: true, def };
  });
}

/** Push the poses away from other boats (the player's, parked or sailing) so nobody drives through anyone: a small lateral nudge, only onto open water. */
export function steerAround(poses, avoid, gap = 5.2) {
  for (const p of poses) {
    if (!p.moving) continue;
    for (const a of avoid) {
      const dx = p.x - a.x, dz = p.z - a.z, d = Math.hypot(dx, dz);
      if (d >= gap || d < 1e-3) continue;
      const push = gap - d, nx = p.x + dx / d * push, nz = p.z + dz / d * push;
      if (canFloat(nx, nz, p.heading)) { p.x = nx; p.z = nz; }
    }
  }
  return poses;
}

// --- Floating finds ------------------------------------------------------------------------------------------------------------------------
// Bottles carry a letter (js/game/letters.js SEA_LETTERS), crates and driftwood a few coins. Found once each (state.seaFinds). `at` is where
// the item should float; `findSpots()` snaps it onto navigable water. The captain's wreck is a real secret (secret_captains_wreck).
export const SEA_FINDS = [
  { id: "bottle_west", kind: "bottle", at: [-118, 118], letterId: "sea_bottle_west" },
  { id: "crate_bay", kind: "crate", at: [-30, 141], coins: 60 },
  { id: "driftwood_light", kind: "driftwood", at: [20, 150], coins: 35 },
  { id: "crate_east", kind: "crate", at: [118, 132], coins: 80 },
  { id: "bottle_east", kind: "bottle", at: [88, 168], letterId: "sea_bottle_east" },
  { id: "bottle_deep", kind: "bottle", at: [-60, 240], letterId: "sea_bottle_deep" },
  { id: "crate_far", kind: "crate", at: [110, 252], coins: 100 },
  { id: "driftwood_edge", kind: "driftwood", at: [-100, 300], coins: 45 },
];
export const FIND_BY_ID = new Map(SEA_FINDS.map(f => [f.id, f]));
export const FIND_REACH = 2.5;
export const FIND_LABELS = { bottle: "a message in a bottle", crate: "a floating crate", driftwood: "a piece of driftwood with a pouch" };

let spots = null;
export function findSpots() {
  if (!spots) spots = SEA_FINDS.map(f => { const s = freeSpotNear(f.at[0], f.at[1], 0, 25, 2.5) ?? { x: f.at[0], z: f.at[1] }; return { ...f, x: s.x, z: s.z }; });
  return spots;
}

/** The find the boat touches now, or null. */
export function findNear(state, x, z) {
  for (const f of findSpots()) if (!state.seaFinds?.includes(f.id) && Math.hypot(f.x - x, f.z - z) < FIND_REACH) return f;
  return null;
}

/** Take a find: coins are paid, a letter joins the collection. Returns { find, coins, letterId, newLetter } or null. */
export function claimFind(state, id, letters) {
  const f = FIND_BY_ID.get(id);
  if (!f || state.seaFinds.includes(id)) return null;
  state.seaFinds.push(id);
  const coins = f.coins ?? 0;
  state.coins += coins;
  const newLetter = !!f.letterId && !state.letters.includes(f.letterId) && letters.has(f.letterId);
  if (newLetter) state.letters.push(f.letterId);
  return { find: f, coins, letterId: f.letterId ?? null, newLetter };
}

export const sanitizeFinds = raw => (Array.isArray(raw) ? SEA_FINDS.filter(f => raw.includes(f.id)).map(f => f.id) : []);
