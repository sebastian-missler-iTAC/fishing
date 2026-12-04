// Hunting in the world (pure: no DOM, no Three.js): weapons the player owns, the tool in hand, hunting grounds on the
// map, game items in the bag and the hunting log. The shot and animal rules live in hunting.js.
import { WEAPONS, GAME_BY_ID, GAME_QUALITY, HUNT_GROUNDS, HUNTER_UNLOCK } from "./content.js";
import { regionAt, decor, trees, rocks, waterAt } from "./terrain.js";
import { decorSolids } from "./decor.js";
import { levelOf } from "./skills.js";

const GROUND_BY_REGION = Object.fromEntries(HUNT_GROUNDS.map(g => [g.region, g.id]));

/** Hunting ground id at a point on land, or null (village, beach, roads and the rest stay animal-free). */
export const groundAt = (x, z) => GROUND_BY_REGION[regionAt(x, z).id] ?? null;

// --- Where animals live ---------------------------------------------------------------------------------------------
// Beyond the four grounds, small game lives at habitats (HABITAT_NAMES in content.js): forest edges, lakes, rivers, the
// banks, the beach and the mountain rocks. The Driftwood Village is animal-free: nothing spawns or walks in there.
const freshWater = w => !!w && w.kind !== "sea" && w.kind !== "pond"; // the village pond is in the village anyway
const MOUNTAIN_REGIONS = new Set(["mountainLake", "peaks"]);
const TREE_CELL = 8, TREE_NEAR = 6, TREES_NEEDED = 3;
let treeGrid = null;
function nearTrees(x, z) {
  if (!treeGrid) {
    treeGrid = new Map();
    for (const [tx, tz] of trees()) {
      const key = `${Math.floor(tx / TREE_CELL)},${Math.floor(tz / TREE_CELL)}`;
      (treeGrid.get(key) ?? treeGrid.set(key, []).get(key)).push([tx, tz]);
    }
  }
  let n = 0;
  const cx = Math.floor(x / TREE_CELL), cz = Math.floor(z / TREE_CELL);
  for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) {
    for (const [tx, tz] of treeGrid.get(`${i},${j}`) ?? []) if (Math.hypot(tx - x, tz - z) < TREE_NEAR && ++n >= TREES_NEEDED) return true;
  }
  return false;
}
/** Is fresh water within r of this land point (8 directions)? */
function nearFreshWater(x, z, r) {
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    if (freshWater(waterAt(x + Math.cos(a) * r, z + Math.sin(a) * r)) || freshWater(waterAt(x + Math.cos(a) * r * 0.5, z + Math.sin(a) * r * 0.5))) return true;
  }
  return false;
}

/**
 * Terrain queries for the hunt (main.js hands them to createHunt). isWalkable(x, z) is the world's land walkability.
 * placeAt: { ground, tags, wet } where animals may live, or null. landOk / swimOk: where an animal may walk or swim.
 * wetAt: any water. shoreOf: the nearest dry point to a point on the water (a downed animal drifts there).
 */
export function huntPlaces(isWalkable) {
  const village = (x, z) => regionAt(x, z).id === "village";
  const landOk = (x, z) => isWalkable(x, z) && !village(x, z);
  const swimOk = (x, z) => freshWater(waterAt(x, z)) && !village(x, z);
  const wetAt = (x, z) => !!waterAt(x, z);
  function placeAt(x, z) {
    const region = regionAt(x, z).id;
    if (region === "village") return null;
    const w = waterAt(x, z);
    if (w) return freshWater(w) ? { ground: null, tags: [w.kind === "river" ? "river" : "lake", w.id], wet: true } : null;
    if (!isWalkable(x, z)) return null;
    const ground = groundAt(x, z), tags = [];
    if (nearTrees(x, z)) tags.push("trees");
    if (nearFreshWater(x, z, 4)) tags.push("shore");
    if (region === "beach") tags.push("coast");
    if (MOUNTAIN_REGIONS.has(region)) tags.push("mountain");
    return ground || tags.length ? { ground, tags, wet: false } : null;
  }
  function shoreOf(x, z) {
    for (let r = 1; r <= 40; r += 1) {
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8 + r * 0.7, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        if (!waterAt(px, pz) && landOk(px, pz)) return { x: px, z: pz };
      }
    }
    return null;
  }
  return { placeAt, landOk, swimOk, wetAt, shoreOf };
}

const REED_EDGE = 7; // u from a bog pool's rim: where the reeds grow
let poolList = null;
/** May this species appear here? Species with `spawnNear: "pool"` (the Golden Pheasant) only near the marsh's bog pools. */
export function spawnOk(sp, x, z) {
  if (sp.spawnNear !== "pool") return true;
  poolList ??= decor().filter(d => d[0] === "pool");
  return poolList.some(([, px, pz, s]) => Math.hypot(x - px, z - pz) < REED_EDGE + 2.5 * s);
}

/**
 * May this species spawn now? Regular game always may; a legend needs its time of day and weather and shows up at most
 * once per game day (seenDay = the day it last appeared, or undefined).
 */
export function legendReady(sp, { bucket, weather, day, seenDay }) {
  if (!sp.legend) return true;
  return sp.times.includes(bucket) && (!sp.weather || sp.weather.includes(weather)) && seenDay !== day;
}

/** The Hunter's Lodge opens with the Forest Lake permit. */
export const hunterOpen = state => state.permits.includes(HUNTER_UNLOCK);

/** Tools the player can hold: the rod, then every owned weapon in shop order (the longbow replaces the bow). */
export const ownedTools = state => ["rod", ...Object.keys(WEAPONS).filter(id => state.weapons.includes(id) && !(id === "bow" && state.weapons.includes("longbow")))];

/** Why a weapon can't be bought yet ("level", "lodge", "coins", "owned"), or null. */
export function weaponBlock(state, id) {
  const w = WEAPONS[id];
  if (!w || w.forSale === false) return "missing";
  if (state.weapons.includes(id)) return "owned";
  if (!hunterOpen(state)) return "lodge";
  if (w.level && levelOf(state.xp) < w.level) return "level";
  if (state.coins < w.price) return "coins";
  return null;
}

/** Next tool in the cycle (Q). Returns the tool id. */
export function cycleTool(state) {
  const tools = ownedTools(state);
  state.tool = tools[(tools.indexOf(state.tool) + 1) % tools.length] ?? "rod";
  return state.tool;
}

export const weaponInHand = state => (state.tool !== "rod" && WEAPONS[state.tool]) || null;

export function buyWeapon(state, id) {
  const w = WEAPONS[id];
  if (weaponBlock(state, id)) return false;
  state.coins -= w.price;
  state.weapons.push(id);
  state.tool = id; // the new weapon goes straight into the hands
  return true;
}

/** Coins for a game animal: the species value, scaled by the kill quality and (gently) by its weight. */
export function gameValue(speciesId, quality, weightKg) {
  const sp = GAME_BY_ID[speciesId];
  const [lo, hi] = sp.weightKg, u = Math.max(0, Math.min(1, (weightKg - lo) / (hi - lo)));
  return Math.max(1, Math.round(sp.value * (GAME_QUALITY[quality]?.mult ?? 1) * (0.85 + 0.3 * u)));
}

/** A picked-up animal as a bag item (same list as fish, told apart by kind "game"). */
export function makeGameItem(rng, speciesId, quality) {
  const [lo, hi] = GAME_BY_ID[speciesId].weightKg;
  const weightKg = Math.round(rng.range(lo, hi) * 10) / 10;
  return { kind: "game", speciesId, quality, weightKg, rarity: "common", value: gameValue(speciesId, quality, weightKg) };
}

/** Log the animal and put it in the bag. Returns { first, record, item } or null when the bag is full. */
export function addGame(state, item, capacity) {
  if (state.inventory.length >= capacity) return null;
  const log = state.huntLog[item.speciesId] ?? { count: 0, bestKg: 0, clean: 0 };
  const first = log.count === 0;
  const record = !first && item.weightKg > log.bestKg;
  state.huntLog[item.speciesId] = {
    count: log.count + 1, bestKg: Math.max(log.bestKg, item.weightKg), clean: log.clean + (item.quality === "clean" ? 1 : 0),
  };
  const stored = { uid: state.nextFishUid++, ...item };
  state.inventory.push(stored);
  return { first, record, item: stored };
}

const num = (v, fallback) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);

/** A saved game item, or null if it is not one. */
export function cleanGame(g) {
  if (!g || typeof g !== "object" || g.kind !== "game" || !Object.hasOwn(GAME_BY_ID, g.speciesId) || !Number.isInteger(g.uid) || g.uid < 1) return null;
  const [lo, hi] = GAME_BY_ID[g.speciesId].weightKg;
  const quality = Object.hasOwn(GAME_QUALITY, g.quality) ? g.quality : "good";
  const weightKg = Math.max(lo, Math.min(hi, num(g.weightKg, lo)));
  return { uid: g.uid, kind: "game", speciesId: g.speciesId, quality, weightKg, rarity: "common", value: gameValue(g.speciesId, quality, weightKg) };
}

export const sanitizeWeapons = list => Object.keys(WEAPONS).filter(id => Array.isArray(list) && list.includes(id));

export const sanitizeTool = (tool, weapons) => (weapons.includes(tool) ? tool : "rod");

export function sanitizeHuntLog(log) {
  const out = {};
  if (!log || typeof log !== "object") return out;
  for (const [id, e] of Object.entries(log)) {
    if (!Object.hasOwn(GAME_BY_ID, id) || !e || typeof e !== "object") continue;
    const count = Math.max(0, Math.floor(num(e.count, 0)));
    if (!count) continue;
    out[id] = { count, bestKg: Math.max(0, num(e.bestKg, 0)), clean: Math.min(count, Math.max(0, Math.floor(num(e.clean, 0)))) };
  }
  return out;
}

/** Legend sightings, { legendId: game day it showed up }: at most once a day, kept across reloads. Unknown ids and bad days are dropped. */
export function sanitizeLegendSeen(seen) {
  const out = {};
  if (!seen || typeof seen !== "object") return out;
  for (const [id, day] of Object.entries(seen)) {
    if (!GAME_BY_ID[id]?.legend || typeof day !== "number" || !Number.isFinite(day) || day < 0) continue;
    out[id] = Math.floor(day);
  }
  return out;
}

let fixedList = null;
/**
 * Everything that catches a shot and never moves (built once; the same list feeds the shots and the aim line):
 * trees, rocks, hides, hay bales and building walls. Walls are the oriented wall boxes of `decorSolids()` (the same
 * footprints that block walking), so a kiosk only has its back wall and piers have none (decks are walkable).
 * Low decor (woodpiles, crates, benches) is skipped. Walls have no height: nothing flies over a house.
 */
export function fixedObstacles() {
  return (fixedList ??= [
    ...trees().map(([x, z, s]) => ({ x, z, r: 0.45 * s })),
    ...rocks().map(([x, z, s]) => ({ x, z, r: 0.85 * s, h: 1.3 + 0.3 * s })),
    // Hides stand tall; hay bales are low, so a high arrow can clear them.
    ...decor().filter(d => d[0] === "hide" || d[0] === "haybale").map(([type, x, z, s]) => (type === "hide" ? { x, z, r: 1.1 } : { x, z, r: 0.7 * s, h: 1.2 })),
    ...decorSolids().filter(r => r.wall).map(r => ({ x: r.x, z: r.z, w: r.w, d: r.d, ry: r.ry, r: Math.hypot(r.w, r.d) / 2 })),
  ]);
}
