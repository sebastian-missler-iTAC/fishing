// Hunting in the world (pure: no DOM, no Three.js): weapons the player owns, the tool in hand, hunting grounds on the
// map, game items in the bag and the hunting log. The shot and animal rules live in hunting.js.
import { WEAPONS, GAME_BY_ID, GAME_QUALITY, GAME_RARITY_WEIGHTS, HUNT_GROUNDS, HUNTER_UNLOCK, HUNT_PERMIT_BY_REGION, FREE_WATER, RARITIES, RARITY_MULTIPLIER, RARITY_RANK, MOON } from "./content.js";
import { regionAt, decor, trees, rocks, waterAt } from "./terrain.js";
import { decorSolids } from "./decor.js";
import { levelOf } from "./skills.js";
import { mineOpen, inMineArea, mineGroundAt } from "./mine.js";
import { MAP } from "./map.js";

const GROUND_BY_REGION = Object.fromEntries(HUNT_GROUNDS.map(g => [g.region, g.id]));

/** Hunting ground id at a point on land, or null (village, beach, roads and the rest stay animal-free). */
export const groundAt = (x, z) => mineGroundAt(x, z) ?? GROUND_BY_REGION[regionAt(x, z).id] ?? null;

/** Why a point is closed to hunting: "closed", the missing permit id, or null if open. */
export function huntBlock(state, x, z) {
  if (inMineArea(x, z)) return mineOpen(state) ? null : "closed"; // the Old Mine: open once its project is done (that stands in for the permit)
  const region = regionAt(x, z).id;
  const landPermit = HUNT_PERMIT_BY_REGION[region];
  if (!landPermit) return "closed"; // the village (and any region without a permit) wins over water rules
  const permit = waterAt(x, z)?.location ?? landPermit;
  return permit === FREE_WATER || state.permits.includes(permit) ? null : permit; // free water needs no permit
}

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
 * open(x, z): live check that the player may hunt there (huntBlock is null); animals only spawn at open points.
 */
export function huntPlaces(isWalkable, open = () => true) {
  const village = (x, z) => regionAt(x, z).id === "village";
  const landOk = (x, z) => isWalkable(x, z) && !village(x, z);
  const swimOk = (x, z) => freshWater(waterAt(x, z)) && !village(x, z);
  const wetAt = (x, z) => !!waterAt(x, z);
  function placeAt(x, z) {
    const region = regionAt(x, z).id;
    if (region === "village" || !open(x, z)) return null;
    const w = waterAt(x, z);
    if (w) return freshWater(w) ? { ground: null, tags: [w.kind === "river" ? "river" : "lake", w.id], wet: true } : null;
    if (!isWalkable(x, z)) return null;
    const ground = groundAt(x, z), tags = [];
    if (nearTrees(x, z)) tags.push("trees");
    if (nearFreshWater(x, z, 4)) tags.push("shore");
    if (region === "mountainRiver" && nearFreshWater(x, z, 7)) tags.push("mountainBank"); // brown bears fish the Mountain River
    if (region === "beach") tags.push("coast");
    if (region === "ternIsle") tags.push("island", "coast"); // the islet of the Island Bridge: puffins and seals sun there too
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

/** Small habitats where the director also looks for a spawn point (see createHunt `hotspots`): the islets of the map. */
export const HUNT_HOTSPOTS = (MAP.islands ?? []).map(i => ({ x: i.x, z: i.z, r: i.r * 0.7 }));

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
  const moon = ((day % MOON.cycle) + MOON.cycle) % MOON.cycle; // a legend of the dark waits for its moon phase
  return (!sp.times || sp.times.includes(bucket)) && (!sp.weather || sp.weather.includes(weather)) && (!sp.moon || moon === MOON[sp.moon]) && seenDay !== day;
}

/** Where a bear may not charge the player: the village (the hunt never spawns there, but a bear can follow into it). */
export const attackSafe = (x, z) => regionAt(x, z).id === "village";

export const DROP_LIMIT = 6;
/**
 * The maul: one random bag item (fish or animal, never coins, never a trophy) falls to the ground behind the player, to be
 * picked up again later. It is kept in state.dropped so it survives a reload. Returns the drop { id, x, z, item } or null
 * (empty bag). `walkable(x, z)` keeps the item out of water and walls (it then lies at the player's feet).
 */
export function dropBagItem(state, rng, x, z, dirX = 0, dirZ = 1, walkable = () => true) {
  if (!state.inventory.length || state.dropped.length >= DROP_LIMIT) return null;
  const [item] = state.inventory.splice(Math.min(state.inventory.length - 1, Math.floor(rng.next() * state.inventory.length)), 1);
  const bx = x - dirX * 1.6, bz = z - dirZ * 1.6, ok = walkable(bx, bz);
  const drop = { id: `drop${item.uid}`, x: ok ? bx : x, z: ok ? bz : z, item };
  state.dropped.push(drop);
  return drop;
}

/** Take a dropped item back into the bag (the same item, same uid). Returns it, or null when the bag is full. */
export function pickUpDropped(state, drop, capacity) {
  if (state.inventory.length >= capacity) return null;
  const i = state.dropped.indexOf(drop);
  if (i >= 0) state.dropped.splice(i, 1);
  state.inventory.push(drop.item);
  return drop.item;
}

export const BUNDLE_S = 180; // a downed animal waits this many game-active seconds to be picked up
export const BUNDLE_LIMIT = 12;
/** Saves: downed animals waiting on the ground, [{ id, x, z, speciesId, quality, left }]. Bad entries are dropped; never throws. */
export function sanitizeBundles(list) {
  const out = [];
  if (!Array.isArray(list)) return out;
  for (const b of list.slice(0, BUNDLE_LIMIT)) {
    if (!b || typeof b !== "object" || !GAME_BY_ID[b.speciesId] || !GAME_QUALITY[b.quality] || !Number.isFinite(b.x) || !Number.isFinite(b.z)) continue;
    const left = Number(b.left);
    if (!Number.isFinite(left) || left <= 0) continue;
    out.push({ id: `bundle${out.length}_${Math.round(b.x * 10)}_${Math.round(b.z * 10)}`, x: b.x, z: b.z, speciesId: b.speciesId, quality: b.quality, left: Math.min(BUNDLE_S, left) });
  }
  return out;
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

// Redistribute the old average payout among rarity tiers, using the same multipliers as fish.
const GAME_RARITY_MEAN = RARITIES.reduce((sum, rarity) => sum + GAME_RARITY_WEIGHTS[rarity] * RARITY_MULTIPLIER[rarity], 0);

function gameBaseValue(sp, quality, weightKg) {
  const [lo, hi] = sp.weightKg, u = Math.max(0, Math.min(1, (weightKg - lo) / (hi - lo)));
  return sp.value * GAME_QUALITY[quality].mult * (0.85 + 0.3 * u);
}

export function gameValue(speciesId, quality, weightKg, rarity = "common") {
  const sp = GAME_BY_ID[speciesId];
  const mult = sp.legend ? 1 : RARITY_MULTIPLIER[rarity] / GAME_RARITY_MEAN;
  return Math.max(1, Math.round(gameBaseValue(sp, quality, weightKg) * mult));
}

/** Average payout at a given weight, including each tier's rounding, for the balance tools. */
export function expectedGameValue(speciesId, quality, weightKg) {
  if (GAME_BY_ID[speciesId].legend) return gameValue(speciesId, quality, weightKg, "legendary");
  return RARITIES.reduce((sum, rarity) => sum + GAME_RARITY_WEIGHTS[rarity] * gameValue(speciesId, quality, weightKg, rarity), 0);
}

/** A picked-up animal as a bag item (same list as fish, told apart by kind "game"). */
export function makeGameItem(rng, speciesId, quality) {
  const sp = GAME_BY_ID[speciesId], [lo, hi] = sp.weightKg;
  const precision = hi < 1 ? 100 : 10;
  const weightKg = Math.max(lo, Math.min(hi, Math.round(rng.range(lo, hi) * precision) / precision));
  const roll = sp.legend ? 1 : rng.next();
  const rarity = roll < GAME_RARITY_WEIGHTS.common ? "common"
    : roll < GAME_RARITY_WEIGHTS.common + GAME_RARITY_WEIGHTS.rare ? "rare" : "legendary";
  return { kind: "game", speciesId, quality, weightKg, rarity, value: gameValue(speciesId, quality, weightKg, rarity) };
}

/** Log the animal and put it in the bag. Returns { first, record, item } or null when the bag is full. */
export function addGame(state, item, capacity) {
  if (state.inventory.length >= capacity) return null;
  const log = state.huntLog[item.speciesId] ?? { count: 0, bestKg: 0, clean: 0, rarities: {} };
  const first = log.count === 0;
  const better = !log.record || item.weightKg > log.record.weightKg ||
    (item.weightKg === log.record.weightKg && RARITY_RANK[item.rarity] > (RARITY_RANK[log.record.rarity] ?? -1));
  const stored = { ...item, uid: state.nextFishUid++ };
  log.count++;
  log.bestKg = Math.max(log.bestKg, item.weightKg);
  log.clean += item.quality === "clean" ? 1 : 0;
  log.rarities ??= {};
  log.rarities[item.rarity] = (log.rarities[item.rarity] ?? 0) + 1;
  if (better) log.record = { ...stored };
  state.huntLog[item.speciesId] = log;
  state.inventory.push(stored);
  return { first, record: better && !first && item.weightKg >= log.bestKg, item: stored };
}

const num = (v, fallback) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);

/** Restore an animal and preserve the original payout of Common animals held when v12 was migrated. */
export function cleanGame(g, legacy = false) {
  if (!g || typeof g !== "object" || g.kind !== "game" || typeof g.speciesId !== "string" ||
      !Object.hasOwn(GAME_BY_ID, g.speciesId) || !Number.isSafeInteger(g.uid) || g.uid < 1) return null;
  const sp = GAME_BY_ID[g.speciesId], [lo, hi] = sp.weightKg;
  const quality = g.quality === "clean" ? "clean" : "good";
  const weightKg = Math.max(lo, Math.min(hi, num(g.weightKg, lo)));
  const rarity = sp.legend ? "legendary" : !legacy && RARITIES.includes(g.rarity) ? g.rarity : "common";
  const oldValue = Math.max(1, Math.round(gameBaseValue(sp, quality, weightKg)));
  const value = rarity === "common" && (legacy || g.value === oldValue) ? oldValue : gameValue(sp.id, quality, weightKg, rarity);
  return { uid: g.uid, kind: "game", speciesId: sp.id, quality, weightKg, rarity, value };
}

export const sanitizeWeapons = list => Object.keys(WEAPONS).filter(id => Array.isArray(list) && list.includes(id));

export const sanitizeTool = (tool, weapons) => (weapons.includes(tool) ? tool : "rod");

export function sanitizeHuntLog(log, legacy = false) {
  const out = {};
  if (!log || typeof log !== "object") return out;
  for (const [id, e] of Object.entries(log)) {
    if (!Object.hasOwn(GAME_BY_ID, id) || !e || typeof e !== "object") continue;
    const count = boundedCount(e.count);
    if (!count) continue;
    const raw = e.record;
    let specimen = null;
    if (raw && typeof raw === "object") {
      if (!legacy && RARITIES.includes(raw.rarity) && Number.isFinite(raw.value) && raw.value > 0) {
        specimen = cleanGame({ ...raw, kind: "game", speciesId: id });
        if (specimen && Number.isSafeInteger(raw.soldFor) && raw.soldFor > 0) specimen.soldFor = raw.soldFor;
      } else {
        // Historical specimens can have a weight and shot quality even when rarity and value were never recorded.
        const [lo, hi] = GAME_BY_ID[id].weightKg;
        if (Number.isFinite(raw.weightKg) && raw.weightKg >= lo && raw.weightKg <= hi) {
          specimen = { kind: "game", speciesId: id, weightKg: raw.weightKg };
          if (typeof raw.quality === "string" && Object.hasOwn(GAME_QUALITY, raw.quality)) specimen.quality = raw.quality;
        }
      }
    }
    const rarities = {};
    let remaining = count - (specimen?.rarity ? 1 : 0);
    for (const rarity of RARITIES) {
      if (GAME_BY_ID[id].legend && rarity !== "legendary") continue;
      const reserved = Number(specimen?.rarity === rarity);
      const n = Math.max(0, Math.min(remaining, boundedCount(legacy ? 0 : e.rarities?.[rarity]) - reserved));
      remaining -= n;
      if (reserved || n) rarities[rarity] = reserved + n;
    }
    out[id] = {
      count,
      bestKg: Math.max(specimen?.weightKg ?? 0, Math.min(GAME_BY_ID[id].weightKg[1], num(e.bestKg, 0))),
      clean: Math.min(count, boundedCount(e.clean)),
      rarities,
    };
    if (specimen) out[id].record = specimen;
  }
  return out;
}

const boundedCount = value => Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Math.floor(num(value, 0))));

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
