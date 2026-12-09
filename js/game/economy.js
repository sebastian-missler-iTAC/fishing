// Inventory, collection, selling, shop and boat rules on plain state.
import { GEAR, BOAT_PRICE, TRAWLER, HARPOON, PERMIT_BY_ID, FREE_WATER, RARITY_RANK, BAGS, STREAK, VEHICLES, regularAt } from "./content.js";
import { skillEffects } from "./skills.js";
import { defaultParking } from "./vehicles.js";
import { mineOpen } from "./mine.js";
import { BAITS_BY_ID, DEFAULT_BAIT, MAX_BAIT_STOCK, addBaitPack, baitsSoldAt, equipBait } from "./bait.js";

export const bagCapacity = state => BAGS[state.bag].slots + skillEffects(state).bagBonus;
/** Fish the truck cooler holds (Big Cooler adds slots). */
export const coolerCapacity = state => VEHICLES.truck.coolerSlots + skillEffects(state).coolerBonus;
export const bagFull = state => state.inventory.length >= bagCapacity(state);

export const streakBonus = (streak, mult = 1) => Math.min(streak, STREAK.maxFish) * STREAK.perFish * mult; // mult: Hot Streak

/**
 * Catch streak bookkeeping for a finished session. A landed fish extends the streak and carries its bonus;
 * a snapped line, escape, missed hook or spooked fish resets it (reeling in an empty line doesn't count). Returns the streak lost, if any.
 */
export function updateStreak(state, outcome, encounter) {
  if (outcome === "caught") {
    state.streak += 1;
    encounter.streakBonus = streakBonus(state.streak, skillEffects(state).streakMult);
    return 0;
  }
  if (outcome === "broke" || outcome === "escaped" || outcome === "missed" || outcome === "spooked") {
    const lost = state.streak;
    state.streak = 0;
    return lost;
  }
  return 0;
}

/** True if a is longer than b. Rarity breaks ties at the same length. */
export function isBetterRecord(a, b) {
  if (!b) return true;
  if (a.sizeCm !== b.sizeCm) return a.sizeCm > b.sizeCm;
  return RARITY_RANK[a.rarity] > RARITY_RANK[b.rarity];
}

export const isFirstCatch = (state, encounter) => !state.discovered.includes(encounter.speciesId);

/** Log the catch in the collection and keep the fish when the bag has room. */
export function addCatch(state, encounter) {
  const { speciesId, rarity, sizeCm, value } = encounter;
  const discovered = isFirstCatch(state, encounter);
  if (discovered) state.discovered.push(speciesId);

  let fish = null;
  const released = bagFull(state);
  if (!released) {
    fish = { uid: state.nextFishUid++, ...encounter };
    state.inventory.push(fish);
  }

  const previous = state.records[speciesId];
  const better = isBetterRecord(encounter, previous);
  if (better) {
    state.records[speciesId] = { rarity, sizeCm, value, uid: fish?.uid ?? null, sold: false, released };
  }
  return { discovered, fish, released, newRecord: better && !!previous };
}

/** Sell price today: fish.value (base) plus the catch streak, Haggler and Trophy Hunter bonuses. Game only gets Game Dealer. */
export function priceOf(state, fish) {
  const fx = skillEffects(state);
  if (fish.kind === "game") return Math.max(1, Math.round(fish.value * (1 + fx.gameBonus)));
  let mult = 1 + fx.sellBonus + (fish.streakBonus ?? 0);
  if (fx.trophyHunter) mult += fish.rarity === "legendary" ? 0.75 : fish.rarity === "rare" ? 0.35 : 0;
  return Math.max(1, Math.round(fish.value * mult));
}
/** Price at a shop that pays `rate` of the full price (kiosks 0.9, village shops 1). `rate` may also be a function of the
 * item (fish and game sell at different rates, see itemRate in content.js); a rate of 0 means the shop doesn't buy it. */
const rateOf = (rate, item) => (typeof rate === "function" ? rate(item) : rate);
export const priceAt = (state, fish, rate = 1) => Math.max(1, Math.round(priceOf(state, fish) * rateOf(rate, fish)));
const sellable = (rate, item) => rateOf(rate, item) > 0;
export const inventoryWorth = (state, rate = 1) => state.inventory.reduce((sum, f) => sum + (sellable(rate, f) ? priceAt(state, f, rate) : 0), 0);

export const coolerWorth = (state, rate = 1) => state.cooler.reduce((sum, fish) => sum + (sellable(rate, fish) ? priceAt(state, fish, rate) : 0), 0);

function markSold(state, fish, price) {
  if (fish.kind === "game") {
    const record = state.huntLog[fish.speciesId]?.record;
    if (record?.uid === fish.uid) record.soldFor = price;
    return;
  }
  const rec = state.records[fish.speciesId];
  if (rec && rec.uid === fish.uid) { rec.sold = true; rec.soldFor = price; }
}

export function sellOne(state, uid, rate = 1) {
  const i = state.inventory.findIndex(f => f.uid === uid);
  if (i < 0 || !sellable(rate, state.inventory[i])) return 0;
  const price = priceAt(state, state.inventory[i], rate);
  const [fish] = state.inventory.splice(i, 1);
  markSold(state, fish, price);
  state.coins += price;
  return price;
}

export function sellAll(state, rate = 1) {
  let total = 0;
  for (const fish of state.inventory) {
    if (!sellable(rate, fish)) continue;
    const price = priceAt(state, fish, rate);
    markSold(state, fish, price);
    total += price;
  }
  state.inventory = state.inventory.filter(f => !sellable(rate, f));
  state.coins += total;
  return total;
}

export function sellCooler(state, rate = 1) {
  if (!state.vehicles.truck) return 0;
  let total = 0;
  for (const fish of state.cooler) {
    if (!sellable(rate, fish)) continue;
    const price = priceAt(state, fish, rate);
    markSold(state, fish, price);
    total += price;
  }
  state.cooler = state.cooler.filter(f => !sellable(rate, f));
  state.coins += total;
  return total;
}

export function moveCoolerFish(state, uid, toCooler) {
  if (!state.vehicles.truck) return false;
  const from = toCooler ? state.inventory : state.cooler;
  const to = toCooler ? state.cooler : state.inventory;
  const capacity = toCooler ? coolerCapacity(state) : bagCapacity(state);
  const index = from.findIndex(f => f.uid === uid);
  if (index < 0 || to.length >= capacity) return false;
  const [fish] = from.splice(index, 1);
  to.push(fish);
  return true;
}

/** Put a bag fish on the trophy shelf; a trophy already in that spot goes back into the bag (needs no extra room). */
export function mountTrophy(state, uid, slot) {
  const i = state.inventory.findIndex(f => f.uid === uid && f.kind !== "game"); // the shelf holds fish only
  if (i < 0 || !(slot in state.trophies)) return false;
  const [fish] = state.inventory.splice(i, 1);
  if (state.trophies[slot]) state.inventory.push(state.trophies[slot]);
  state.trophies[slot] = fish;
  return true;
}

/** Take a trophy down into the bag. Never releases anything: fails when the bag is full. */
export function unmountTrophy(state, slot) {
  const fish = state.trophies[slot];
  if (!fish || bagFull(state)) return false;
  state.inventory.push(fish);
  state.trophies[slot] = null;
  return true;
}

export function buyBag(state) {
  const next = BAGS[state.bag + 1];
  if (!next || state.coins < next.price) return false;
  state.coins -= next.price;
  state.bag += 1;
  return true;
}

/** May the player fish this water? The Village Pond is free, the boat and trawler waters need the vehicle (checked by
 * the caller through the area), every other water needs its permit. */
export const hasPermit = (state, location) => location === FREE_WATER || !PERMIT_BY_ID[location] || state.permits.includes(location);

/** Is this water open to the player? The pond is free, land waters need their permit, the offshore deck needs the boat and
 * the Deep Trench the trawler. (Gear gates for the trench are a separate rule, see reachableLocations in orders.js.) */
export const waterOpen = (state, location) => hasPermit(state, location)
  && (location === "offshore" ? state.boatOwned : location === "trench" ? state.trawlerOwned : location === "mine" ? mineOpen(state) : true);

/** Permits are bought in order: the previous one must be owned first. */
export const permitAvailable = (state, id) => !!PERMIT_BY_ID[id] && (!PERMIT_BY_ID[id].requires || state.permits.includes(PERMIT_BY_ID[id].requires));

/** "owned" | "buyable" | "locked" (the previous permit is missing) for the permit dialog. */
export const permitStatus = (state, id) => state.permits.includes(id) ? "owned" : permitAvailable(state, id) ? "buyable" : "locked";

export function buyPermit(state, id) {
  const permit = PERMIT_BY_ID[id];
  if (!permit || state.permits.includes(id) || !permitAvailable(state, id) || state.coins < permit.price) return false;
  state.coins -= permit.price;
  state.permits.push(id);
  return true;
}

export function nextGear(state, slot) {
  return GEAR[slot][state.gear[slot] + 1] ?? null;
}

export function buyGear(state, slot) {
  const item = nextGear(state, slot);
  if (!item || state.coins < item.price) return false;
  state.coins -= item.price;
  state.gear[slot] += 1; // new tier is equipped automatically
  return true;
}

/** Buy one pack of bait at a shop that sells it; the new bait is equipped when the worm was. */
export function buyBait(state, id, shopId) {
  const bait = BAITS_BY_ID[id];
  if (!bait || id === DEFAULT_BAIT || !baitsSoldAt(shopId).includes(bait) || state.coins < bait.price) return false;
  if ((state.bait.stock[id] ?? 0) >= MAX_BAIT_STOCK) return false;
  addBaitPack(state.bait, id);
  state.coins -= bait.price;
  if (state.bait.equipped === DEFAULT_BAIT) equipBait(state.bait, id);
  return true;
}

export function buyBoat(state) {
  if (state.boatOwned || !state.permits.includes("sea") || state.coins < BOAT_PRICE) return false;
  state.coins -= BOAT_PRICE;
  state.boatOwned = true;
  return true;
}

export function buyVehicle(state, id) {
  if (!Object.hasOwn(VEHICLES, id)) return false;
  const vehicle = VEHICLES[id];
  if (state.vehicles[id] || !state.permits.includes(vehicle.requires) || state.coins < vehicle.price) return false;
  const parked = defaultParking(state, id);
  if (!parked) return false;
  state.coins -= vehicle.price;
  state.vehicles[id] = true;
  state.parked[id] = parked;
  return true;
}

export function surveyTrawler(state) {
  if (!state.boatOwned || state.trawlerOwned || state.trawlerSurveyed) return false;
  state.trawlerSurveyed = true;
  return true;
}

const offshoreFish = regularAt("offshore");

/** Prior catches count toward the sea trial, including catches made before surveying the wreck. */
export function offshoreTrial(state) {
  const found = offshoreFish.filter(f => state.discovered.includes(f.id)).length;
  const legend = state.discovered.includes(TRAWLER.hunt);
  return { found, legend, done: legend || found >= TRAWLER.speciesGoal };
}

export const canPracticeHarpoon = state => state.trawlerOwned || (state.boatOwned && state.trawlerSurveyed);

/** The Deep Trench trawler requires a hull survey, offshore experience and financing. */
export function buyTrawler(state) {
  if (!state.boatOwned || state.trawlerOwned || !state.trawlerSurveyed || !offshoreTrial(state).done || state.coins < TRAWLER.price) return false;
  state.coins -= TRAWLER.price;
  state.trawlerOwned = true;
  return true;
}

/** The harpoon for giants: only sold to trawler owners. */
export function buyHarpoon(state) {
  if (!state.trawlerOwned || state.harpoonOwned || state.coins < HARPOON.price) return false;
  state.coins -= HARPOON.price;
  state.harpoonOwned = true;
  return true;
}
