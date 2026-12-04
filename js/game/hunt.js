// Hunting in the world (pure: no DOM, no Three.js): weapons the player owns, the tool in hand, hunting grounds on the
// map, game items in the bag and the hunting log. The shot and animal rules live in hunting.js.
import { WEAPONS, GAME_BY_ID, GAME_QUALITY, HUNT_GROUNDS, HUNTER_UNLOCK } from "./content.js";
import { regionAt, decor, trees, rocks } from "./terrain.js";
import { decorSolids } from "./decor.js";
import { levelOf } from "./skills.js";

const GROUND_BY_REGION = Object.fromEntries(HUNT_GROUNDS.map(g => [g.region, g.id]));

/** Hunting ground id at a point on land, or null (village, beach, roads and the rest stay animal-free). */
export const groundAt = (x, z) => GROUND_BY_REGION[regionAt(x, z).id] ?? null;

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
