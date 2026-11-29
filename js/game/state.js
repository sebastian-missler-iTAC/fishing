// Plain-data game state, plus (de)serialization with defensive validation for saves.
import { STARTING_COINS, DAY_LENGTH_MS, FISH_BY_ID, GEAR, GEAR_SLOTS, RARITIES, FISH, REGIONS, BAGS, XP_FIRST_CATCH, STREAK, MILESTONES } from "./content.js";
import { WORLD, isWalkable } from "./world.js";
import { catchXp, sanitizeSkills } from "./skills.js";
import { sanitizeLakeOrder, sanitizeOrders } from "./orders.js";
import { milestoneDone } from "./collection.js";
import { isBetterRecord } from "./economy.js";
import { sanitizeRumour } from "./rumours.js";
import { sanitizeTutorial } from "./tutorial.js";

// v2: construction-barrier unlocks + per-species best-catch records. v3: bag tier. v4: xp + skills; hook & tackle removed.
// v5: home interior (area "home"), trophy shelf, catch streak, day counter + notice-board orders. v6: weather seed.
// v7: claimed collection milestones. v8: Ironhull Trawler, harpoon and the Deep Trench as its own area.
// v9: the balance pass: a new skill tree (all points refunded), five gear tiers.
// v10: automatic discovery, size-first records, Nell's lake order, trawler survey and pinned rumour.
// v11: new-game tutorial progress (older saves never get the tour).
export const SAVE_VERSION = 11;
export const TROPHY_SLOTS = 3;
// Coins refunded for pre-v4 purchases that no longer exist (cumulative hook tier prices, tackle prices).
const LEGACY_HOOK_REFUND = [0, 120, 420];
const LEGACY_TACKLE_REFUND = { tackle_float: 150, tackle_heavy_sinker: 200, tackle_spinner: 350 };

export function createState(seed = (Date.now() ^ 0x5eed) >>> 0) {
  return {
    coins: STARTING_COINS,
    // Owned tier index per gear slot (tiers are sequential); equipped = highest owned.
    gear: { rod: 0, reel: 0, line: 0 },
    bag: 0, // tier index into BAGS (capacity of sellable fish)
    xp: 0, // total XP; level and skill points derive from it
    skills: {}, // { skillId: rank }
    boatOwned: false,
    trawlerSurveyed: false,
    trawlerOwned: false, // Ironhull Trawler: sails to the Deep Trench
    harpoonOwned: false, // harpoon for giants at the trawler's bow
    unlocked: [], // region ids from REGIONS whose construction barrier was cleared
    discovered: [], // species ids
    // Longest specimen per species, with rarity breaking size ties.
    records: {},
    inventory: [], // [{ uid, speciesId, rarity, sizeCm, value }]
    streak: 0, // fish landed in a row (catch streak)
    trophies: Array(TROPHY_SLOTS).fill(null), // fish on the home trophy shelf (not in the bag, not sellable)
    nextFishUid: 1,
    player: { x: WORLD.spawn.x, z: WORLD.spawn.z, facing: Math.PI, area: "land" },
    timeMs: 20 * 1000, // start early in Dawn
    day: 0, // in-game days passed (orders refresh at dawn)
    orders: null, // { day, list } — generated on demand by orders.ensureOrders
    lakeOrder: { progress: 0, done: false },
    rumour: null,
    milestonesClaimed: [], // milestone ids whose reward was claimed at the collection board
    tutorial: null, // { done: [step ids] } while Wren's new-game tour runs (see tutorial.js); a New Game starts it
    rngSeed: seed >>> 0,
    weatherSeed: Math.imul(seed ^ 0x3c6ef372, 0x2545f491) >>> 0, // fixed per save: weather is derived from it
  };
}

export function serialize(state, rng) {
  return {
    version: SAVE_VERSION,
    savedAt: Date.now(),
    coins: state.coins,
    gear: { ...state.gear },
    bag: state.bag,
    xp: state.xp,
    skills: { ...state.skills },
    boatOwned: state.boatOwned,
    trawlerSurveyed: state.trawlerSurveyed,
    trawlerOwned: state.trawlerOwned,
    harpoonOwned: state.harpoonOwned,
    unlocked: [...state.unlocked],
    discovered: [...state.discovered],
    records: structuredClone(state.records),
    inventory: state.inventory.map(f => ({ ...f })),
    trophies: state.trophies.map(f => (f ? { ...f } : null)),
    streak: state.streak,
    nextFishUid: state.nextFishUid,
    player: { ...state.player },
    timeMs: Math.floor(state.timeMs),
    day: state.day,
    orders: state.orders ? structuredClone(state.orders) : null,
    lakeOrder: { ...state.lakeOrder },
    rumour: state.rumour ? { ...state.rumour } : null,
    weatherSeed: state.weatherSeed,
    milestonesClaimed: [...state.milestonesClaimed],
    tutorial: state.tutorial ? { done: [...state.tutorial.done] } : null,
    rngSeed: rng ? rng.seed : state.rngSeed,
  };
}

const num = (v, fallback) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);

/** Build a valid state from possibly missing/corrupt/older save data. Never throws. */
export function deserialize(data) {
  const s = createState();
  if (!data || typeof data !== "object") return s;
  s.coins = Math.max(0, Math.floor(num(data.coins, s.coins)));
  if (data.gear && typeof data.gear === "object") {
    for (const slot of GEAR_SLOTS) {
      const tier = num(data.gear[slot], 0);
      // Out-of-range tiers are treated as corrupt and reset, never promoted to better gear.
      s.gear[slot] = Number.isInteger(tier) && tier >= 0 && tier < GEAR[slot].length ? tier : 0;
    }
  }
  const bag = num(data.bag, 0);
  s.bag = Number.isInteger(bag) && bag >= 0 && bag < BAGS.length ? bag : 0;
  s.boatOwned = data.boatOwned === true;
  s.trawlerOwned = s.boatOwned && data.trawlerOwned === true;
  s.trawlerSurveyed = s.boatOwned && (s.trawlerOwned || data.trawlerSurveyed === true);
  s.harpoonOwned = s.trawlerOwned && data.harpoonOwned === true;
  if (Array.isArray(data.discovered)) {
    const order = FISH.map(f => f.id);
    s.discovered = order.filter(id => data.discovered.includes(id));
  }
  if (data.version === 1) s.unlocked = Object.keys(REGIONS); // v1 had every area open
  else if (Array.isArray(data.unlocked)) s.unlocked = Object.keys(REGIONS).filter(id => data.unlocked.includes(id));
  if (data.records && typeof data.records === "object") {
    for (const id of Object.keys(data.records)) {
      const r = data.records[id];
      if (!Object.hasOwn(FISH_BY_ID, id)) continue;
      if (!r || !RARITIES.includes(r.rarity)) continue;
      s.records[id] = {
        rarity: r.rarity,
        sizeCm: num(r.sizeCm, FISH_BY_ID[id].sizeCm[0]),
        value: Math.max(1, Math.round(num(r.value, 1))),
        uid: Number.isInteger(r.uid) ? r.uid : null,
        sold: r.sold === true,
        ...(Number.isFinite(r.soldFor) && r.sold === true ? { soldFor: Math.max(1, Math.round(r.soldFor)) } : {}),
        released: r.released === true,
      };
    }
  }
  if (Array.isArray(data.inventory)) s.inventory = data.inventory.map(cleanFish).filter(Boolean);
  if (Array.isArray(data.trophies)) {
    const seen = new Set(s.inventory.map(f => f.uid));
    s.trophies = s.trophies.map((_, i) => {
      const f = cleanFish(data.trophies[i]);
      if (!f || seen.has(f.uid)) return null;
      seen.add(f.uid);
      return f;
    });
  }
  s.streak = Math.max(0, Math.floor(num(data.streak, 0)));
  const kept = [...s.inventory, ...s.trophies.filter(Boolean)];
  s.nextFishUid = Math.max(num(data.nextFishUid, 1), ...kept.map(f => f.uid + 1), 1);
  const p = data.player;
  if (p && typeof p === "object") {
    const area = p.area === "offshore" && s.boatOwned ? "offshore" : p.area === "trench" && s.trawlerOwned ? "trench" : p.area === "home" ? "home" : "land";
    const x = num(p.x, s.player.x);
    const z = num(p.z, s.player.z);
    if (isWalkable(x, z, area, s.unlocked) && (!["offshore", "trench"].includes(area) || s.unlocked.includes("sea"))) s.player = { x, z, facing: num(p.facing, Math.PI), area };
  }
  if ((num(data.version, 1)) < 4) migrateToV4(s, data);
  else {
    s.xp = Math.max(0, Math.floor(num(data.xp, 0)));
    s.skills = data.version >= 9 ? sanitizeSkills(data.skills, s.xp) : {}; // pre-v9: the tree changed, refund every point
  }
  if (num(data.version, 1) < 10) migrateCollection(s, kept);
  s.timeMs = ((num(data.timeMs, s.timeMs) % DAY_LENGTH_MS) + DAY_LENGTH_MS) % DAY_LENGTH_MS;
  s.rngSeed = Math.floor(num(data.rngSeed, s.rngSeed)) >>> 0;
  s.day = Math.max(0, Math.floor(num(data.day, 0)));
  s.orders = sanitizeOrders(data.orders, s.day);
  s.lakeOrder = sanitizeLakeOrder(data.lakeOrder, s.discovered, s.unlocked.includes("river"));
  s.rumour = sanitizeRumour(data.rumour);
  if (s.rumour && s.discovered.includes(s.rumour.speciesId)) s.rumour = null;
  s.weatherSeed = Math.floor(num(data.weatherSeed, Math.imul(s.rngSeed ^ 0x3c6ef372, 0x2545f491))) >>> 0; // pre-v6: derive once
  // Only known milestones that this save has actually reached (older saves start with nothing claimed).
  if (Array.isArray(data.milestonesClaimed)) s.milestonesClaimed = MILESTONES.filter(m => data.milestonesClaimed.includes(m.id) && milestoneDone(s, m)).map(m => m.id);
  s.tutorial = num(data.version, 1) >= 11 ? sanitizeTutorial(data.tutorial) : null; // pre-v11 games are already under way
  return s;
}

function cleanFish(f) {
  if (!f || typeof f !== "object" || !Object.hasOwn(FISH_BY_ID, f.speciesId) || !RARITIES.includes(f.rarity) || !Number.isInteger(f.uid) || f.uid < 1) return null;
  return {
    uid: f.uid,
    speciesId: f.speciesId,
    rarity: f.rarity,
    sizeCm: num(f.sizeCm, FISH_BY_ID[f.speciesId].sizeCm[0]),
    value: Math.max(1, Math.round(num(f.value, 1))),
    ...(num(f.streakBonus, 0) > 0 ? { streakBonus: Math.min(STREAK.maxFish * STREAK.perFish, num(f.streakBonus, 0)) } : {}),
  };
}

/** Older saves may have sold discoveries or kept catches longer than the old rarity-first record. */
function migrateCollection(state, kept) {
  for (const { speciesId, rarity, sizeCm, value, uid } of kept) {
    const fish = { rarity, sizeCm, value, uid, sold: false, released: false };
    if (isBetterRecord(fish, state.records[speciesId])) state.records[speciesId] = fish;
  }
  const discovered = new Set([...state.discovered, ...Object.keys(state.records)]);
  state.discovered = FISH.filter(f => discovered.has(f.id)).map(f => f.id);
}

/** Pre-v4 saves: refund the removed hook tiers and tackle as coins, grant XP for the catches already logged. */
function migrateToV4(s, data) {
  const hook = data.gear?.hook;
  if (Number.isInteger(hook) && hook > 0 && hook < LEGACY_HOOK_REFUND.length) s.coins += LEGACY_HOOK_REFUND[hook];
  if (Array.isArray(data.ownedTackle)) for (const id of new Set(data.ownedTackle)) s.coins += LEGACY_TACKLE_REFUND[id] ?? 0;
  s.xp = Object.entries(s.records).reduce((xp, [id, r]) => xp + catchXp(FISH_BY_ID[id], r.rarity, r.sizeCm), 0)
    + s.discovered.length * XP_FIRST_CATCH;
  s.skills = {};
}
