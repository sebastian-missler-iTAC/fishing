// Village orders on the notice board: 3 optional requests per in-game day. Landing a matching fish counts toward
// every order it fits; the fish stays in the bag, so the reward is a bonus on top of selling it.
import { FISH_BY_ID, LOCATIONS, LOCATION_GATES, LOCATION_LABELS, RARITIES, RARITY_LABELS, RARITY_RANK, TIME_BUCKETS, TIME_LABELS, ORDERS, LAKE_ORDER, regularAt } from "./content.js";
import { createRng } from "./rng.js";
import { addXp, skillEffects } from "./skills.js";
import { waterOpen } from "./economy.js";

const avg = list => list.reduce((a, b) => a + b, 0) / list.length;

/** Nell's first order stays up until claimed, independent of the three daily requests. */
export function lakeOrder(state) {
  return { ...LAKE_ORDER, kind: "catch", need: { location: "lake" }, ...state.lakeOrder };
}

export function activeOrders(state) {
  const daily = state.orders?.list ?? [];
  return state.lakeOrder.done ? daily : [lakeOrder(state), ...daily];
}

export function sanitizeLakeOrder(raw, caughtSpecies, hasForestLakePermit) {
  if (hasForestLakePermit && !raw) return { progress: LAKE_ORDER.count, done: true };
  const fromCollection = caughtSpecies.filter(id => FISH_BY_ID[id]?.location === "lake").length;
  const progress = Number.isInteger(raw?.progress) ? raw.progress : fromCollection;
  const done = raw?.done === true && progress >= LAKE_ORDER.count;
  return { progress: Math.max(0, Math.min(progress, LAKE_ORDER.count)), done };
}

/** Locations the player can fish for orders: the free pond, every permitted water, the boat deck and the trench (the mine lake is a side trip and never part of orders). */
export function reachableLocations(state) {
  return LOCATIONS.filter(l => l !== "mine" && waterOpen(state, l) && (l === "trench" ? Object.entries(LOCATION_GATES.trench.gear).every(([slot, tier]) => state.gear[slot] >= tier)
    : true));
}

/** The places the village asks about: the two best ones the player can reach (nobody wants to go back to the lake). */
export const orderLocations = state => reachableLocations(state).slice(-2);

// Orders only ask for regular fish available without special weather, bait or the pier (regularAt skips pier fish).
const orderFish = loc => regularAt(loc).filter(f => !f.weather);

// Each template builds one order from a seeded rng. Rewards are ORDERS.rewardMult x the plain market price.
const TEMPLATES = {
  species(rng, locs) {
    const f = rng.pick(locs.flatMap(orderFish));
    const count = f.baseValue < 15 ? 2 : 1;
    return { need: { speciesId: f.id }, count, base: f.baseValue * count };
  },
  rare(rng, locs) {
    const loc = rng.pick(locs);
    return { need: { location: loc, rarity: "rare" }, count: 1, base: avg(orderFish(loc).map(f => f.baseValue)) * 2.5 };
  },
  big(rng, locs) {
    const f = rng.pick(locs.flatMap(orderFish));
    const minSize = Math.round(f.sizeCm[0] + (f.sizeCm[1] - f.sizeCm[0]) * 0.65);
    return { need: { speciesId: f.id, minSize }, count: 1, base: f.baseValue * 1.3 };
  },
  timed(rng, locs) {
    const bucket = rng.pick(TIME_BUCKETS), count = 2 + Math.floor(rng.next() * 2);
    return { need: { bucket }, count, base: avg(orderFish(locs[locs.length - 1]).map(f => f.baseValue)) * 0.8 * count };
  },
  spot(rng, locs) {
    const loc = rng.pick(locs), count = 3;
    return { need: { location: loc }, count, base: avg(orderFish(loc).map(f => f.baseValue)) * 0.9 * count };
  },
};

const orderIsReachable = (order, locations) => {
  const { location, speciesId } = order.need;
  const species = FISH_BY_ID[speciesId];
  return (!location || locations.includes(location))
    && (!speciesId || (species && locations.includes(species.location) && !species.bait && !species.pier));
};

/** The day's 3 orders, deterministic for (save seed, day, reachable places), about the best places reached. */
export function generateOrders(state, locs = orderLocations(state)) {
  const rng = createRng((state.rngSeed ^ Math.imul(state.day + 1, 0x9e3779b1)) >>> 0);
  const kinds = Object.keys(TEMPLATES);
  const picked = [];
  while (picked.length < ORDERS.perDay) {
    const k = rng.pick(kinds);
    const broad = x => x === "timed" || x === "spot";
    if (!picked.includes(k) && !(broad(k) && picked.some(broad))) picked.push(k); // at most one "any fish" order a day
  }
  const list = picked.map((k, i) => {
    const o = TEMPLATES[k](rng, locs);
    const coins = Math.max(10, Math.round((o.base * ORDERS.rewardMult) / 5) * 5);
    return { id: `d${state.day}-${i}`, kind: "catch", need: o.need, count: o.count, coins, xp: Math.round(ORDERS.xpBase + coins * ORDERS.xpPerCoin), progress: 0, done: false };
  });
  return { day: state.day, reach: locs.join(), list };
}

/**
 * Refresh for a new day or a change in access. Keep progress on orders the player can still finish.
 * A saved list can contain an inaccessible order even when its stored reach key matches.
 */
export function ensureOrders(state) {
  const reachable = reachableLocations(state);
  const locations = reachable.slice(-2);
  const sameDay = state.orders?.day === state.day;
  const sameReach = sameDay && state.orders.reach === locations.join();
  if (sameReach && state.orders.list.every(o => orderIsReachable(o, reachable))) return false;
  const fresh = generateOrders(state, locations);
  if (sameDay) {
    fresh.list = fresh.list.map((order, i) => {
      const old = state.orders.list[i];
      return old && orderIsReachable(old, reachable) && (sameReach || old.done || old.progress > 0) ? old : order;
    });
  }
  state.orders = fresh;
  return true;
}

/** What an order pays today (Good Neighbour raises coins and XP). */
export function orderReward(state, order) {
  if (order.id === LAKE_ORDER.id) return { coins: LAKE_ORDER.coins, xp: LAKE_ORDER.xp };
  const m = skillEffects(state).orderMult;
  return { coins: Math.round(order.coins * m), xp: Math.round(order.xp * m) };
}

export function fishMatches(order, fish) {
  const n = order.need, f = FISH_BY_ID[fish.speciesId];
  if (n.speciesId && fish.speciesId !== n.speciesId) return false;
  if (n.rarity && RARITY_RANK[fish.rarity] < RARITY_RANK[n.rarity]) return false;
  if (n.minSize && fish.sizeCm < n.minSize) return false;
  return !!f;
}

export const canHandIn = (state, order) => !order.done && order.progress >= order.count;

/** Count a landed fish toward every open order it fits. */
export function recordCatch(state, encounter, location, bucket) {
  if (!reachableLocations(state).includes(location)) return;
  if (location === "lake" && state.lakeOrder.progress < LAKE_ORDER.count) state.lakeOrder.progress += 1;
  for (const o of state.orders?.list ?? []) {
    if (o.done || o.progress >= o.count) continue;
    if ((o.need.bucket && o.need.bucket !== bucket) || (o.need.location && o.need.location !== location)) continue;
    if (fishMatches(o, encounter)) o.progress += 1;
  }
}

/** Claim a filled order. Pays its coins and XP. Returns { coins, xp, levels } or null. */
export function handIn(state, id) {
  const starter = id === LAKE_ORDER.id;
  const o = starter ? lakeOrder(state) : state.orders?.list.find(x => x.id === id);
  if (!o || !orderIsReachable(o, reachableLocations(state)) || !canHandIn(state, o)) return null;
  const { coins, xp } = orderReward(state, o);
  if (starter) state.lakeOrder.done = true;
  else o.done = true;
  state.coins += coins;
  const levels = addXp(state, xp);
  return { coins, xp, levels };
}

/** Short request text, e.g. "Catch 2 Bluegill" or "Catch 3 fish at Dawn". */
export function orderText(order) {
  const n = order.need;
  const some = order.count > 1 ? `${order.count} ` : "a ";
  if (n.speciesId) return `Catch ${some}${FISH_BY_ID[n.speciesId].name}${n.minSize ? ` over ${n.minSize} cm` : ""}`;
  if (n.rarity) return `Catch ${some}${RARITY_LABELS[n.rarity]} ${LOCATION_LABELS[n.location]} fish`;
  return `Catch ${order.count} fish ${n.bucket ? (n.bucket === "day" ? "during the Day" : `at ${TIME_LABELS[n.bucket]}`) : `at the ${LOCATION_LABELS[n.location]}`}`;
}

/** Defensive restore of saved orders; anything odd is dropped (a fresh set is generated at dawn or on load). */
export function sanitizeOrders(raw, day) {
  if (!raw || typeof raw !== "object" || raw.day !== day || !Array.isArray(raw.list)) return null;
  const int = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
  const list = raw.list.filter(o => o && typeof o === "object" && typeof o.id === "string" && (o.kind === "deliver" || o.kind === "catch")
    && o.need && typeof o.need === "object" && int(o.count, 1, 9) && int(o.coins, 1, 100000) && int(o.xp, 0, 100000) && int(o.progress, 0, 9)
    && (!o.need.speciesId || (FISH_BY_ID[o.need.speciesId] && !FISH_BY_ID[o.need.speciesId].legendary))
    && (!o.need.location || LOCATIONS.includes(o.need.location)) && (!o.need.rarity || RARITIES.includes(o.need.rarity))
    && (!o.need.bucket || TIME_BUCKETS.includes(o.need.bucket)) && (o.need.minSize === undefined || int(o.need.minSize, 1, 1000))
    && (o.need.speciesId || o.need.location || o.need.bucket))
    // Saves from when orders were handed in from the bag: the same request now counts fresh catches.
    .map(o => ({ id: o.id, kind: "catch", need: { ...o.need }, count: o.count, coins: o.coins, xp: o.xp,
      progress: o.kind === "deliver" && o.done !== true ? 0 : o.progress, done: o.done === true }));
  return list.length === ORDERS.perDay ? { day, reach: typeof raw.reach === "string" ? raw.reach : "", list } : null;
}
