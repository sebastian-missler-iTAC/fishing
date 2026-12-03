// Consumable bait rules. Worms are always available and have no stock entry.
import { FISH } from "./content.js";

export const DEFAULT_BAIT = "worm";

export const BAITS = [
  {
    id: "worm", name: "Worm", price: 0, stack: Infinity,
    sold: [], locations: [], effects: {},
    description: "There’s always another worm in the little tin.",
  },
  {
    id: "cricket", name: "Cricket", price: 30, stack: 10,
    sold: ["tackle", "lodgeKiosk", "campKiosk"], locations: ["lake", "forestLake", "river", "forestRiver"],
    effects: { biteWaitMult: 0.77, tagWeights: { small: 1.45 } },
    description: "A paper box of chirping crickets brings the little fish out of the reeds.",
  },
  {
    id: "minnow", name: "Minnow", price: 75, stack: 10,
    sold: ["tackle", "lodgeKiosk", "campKiosk", "hutKiosk"], locations: ["forestLake", "river", "forestRiver", "mountainLake"],
    effects: { rarityMult: 1.12, tagWeights: { predator: 1.60 } },
    description: "A silvery minnow wiggles just enough to tempt the big fish from their hiding places.",
  },
  {
    id: "glowbait", name: "Glowbait", price: 320, stack: 8,
    sold: ["hutKiosk", "beachKiosk"], locations: ["mountainLake", "offshore", "trench"],
    effects: { rarityMult: 1.08, nightBonus: 1.22, tagWeights: { night: 1.35 } },
    description: "A little jar of green light makes the deep water look as if it has fireflies.",
  },
  {
    id: "shrimp", name: "Shrimp", price: 120, stack: 10,
    sold: ["beachKiosk"], locations: ["sea", "offshore"],
    effects: { biteWaitMult: 0.83, tagWeights: { bottom: 1.5, saltwater: 1.12 } },
    description: "A rosy shrimp draws curious fish out from between the tidepool stones.",
  },
  {
    id: "squidstrip", name: "Squid Strip", price: 240, stack: 8,
    sold: ["beachKiosk"], locations: ["sea", "offshore", "trench"],
    effects: { rarityMult: 1.18, tagWeights: { predator: 1.30, night: 1.10 } },
    description: "A ribbon of squid flutters in the swell like a bit of bunting.",
  },
].map(bait => ({ ...bait, unlocks: FISH.filter(fish => fish.bait === bait.id).map(fish => fish.id) }));

export const BAITS_BY_ID = Object.fromEntries(BAITS.map(bait => [bait.id, bait]));
const isBait = id => typeof id === "string" && Object.hasOwn(BAITS_BY_ID, id);

for (const fish of FISH) {
  if (fish.bait !== undefined && !isBait(fish.bait)) {
    throw new Error(`Unknown bait "${fish.bait}" for species "${fish.id}"`);
  }
}

const bottomShapes = ["catfish", "carp", "sturgeon", "flat", "ray", "crab", "lobster", "octopus"];
const seaLocations = ["sea", "offshore", "trench"];

/**
 * Gameplay tags are heuristics based on the existing fish data.
 * Small has a maximum length of 30 cm. Predator means a catch without the
 * special flag can reach 75 cm and uses one of the active fight behaviors.
 * Bottom uses the artwork family as a proxy for bottom dwellers.
 * Night favors fish active at night and absent by day.
 */
export function speciesTags(fish) {
  const tags = [];
  const maxSize = fish.sizeCm[1];
  if (maxSize <= 30) tags.push("small");
  if (!fish.special && maxSize >= 75 && fish.behavior !== "calm") tags.push("predator");
  if (bottomShapes.includes(fish.art?.shape)) tags.push("bottom");
  if (fish.times.includes("night") && !fish.times.includes("day")) tags.push("night");
  if (seaLocations.includes(fish.location)) tags.push("saltwater");
  return tags;
}

/** Adjust a copy of getStats() in the bait's preferred waters. Night bonus stacks with rarityMult. */
export function applyBait(stats, baitId, { location, bucket } = {}) {
  const bait = isBait(baitId) ? BAITS_BY_ID[baitId] : BAITS_BY_ID[DEFAULT_BAIT];
  if (!bait.locations.includes(location)) return { ...stats };
  const { rarityMult = 1, biteWaitMult = 1, nightBonus = 1 } = bait.effects;
  return {
    ...stats,
    rareWeightMult: (stats.rareWeightMult ?? 1) * rarityMult * (bucket === "night" ? nightBonus : 1),
    biteWaitMult: (stats.biteWaitMult ?? 1) * biteWaitMult,
  };
}

/** Species tags stack multiplicatively. fishTable still owns time, weather and gear eligibility. */
export function baitWeight(fish, baitId) {
  const bait = isBait(baitId) ? BAITS_BY_ID[baitId] : BAITS_BY_ID[DEFAULT_BAIT];
  if (fish.bait && fish.bait !== bait.id) return 0;
  const weights = bait.effects.tagWeights;
  return weights ? speciesTags(fish).reduce((weight, tag) => weight * (weights[tag] ?? 1), 1) : 1;
}

/** Spend one unit when a real bite occurs. Empty stacks are omitted. */
export function consumeOnBite(stock, baitId) {
  const next = { ...stock };
  if (!isBait(baitId) || baitId === DEFAULT_BAIT || !Object.hasOwn(next, baitId)) return next;
  if (next[baitId] > 1) next[baitId] -= 1;
  else delete next[baitId];
  return next;
}

/** Baits a shop sells (BAITS in catalog order). */
export const baitsSoldAt = shopId => BAITS.filter(bait => bait.sold.includes(shopId));

export const MAX_BAIT_STOCK = 99;

/** Worm first, then every bait with stock left, in catalog order. */
export function ownedBaits(bait) {
  return BAITS.filter(b => b.id === DEFAULT_BAIT || (bait.stock[b.id] ?? 0) > 0).map(b => b.id);
}
export const baitCount = (bait, id) => (id === DEFAULT_BAIT ? Infinity : bait.stock[id] ?? 0);

/** Equip a bait that is owned (worm always is). */
export function equipBait(bait, id) {
  if (!isBait(id) || !ownedBaits(bait).includes(id)) return false;
  bait.equipped = id;
  return true;
}

/** Next owned bait after the equipped one (wraps around); returns the new id. */
export function cycleBait(bait) {
  const owned = ownedBaits(bait);
  bait.equipped = owned[(owned.indexOf(bait.equipped) + 1) % owned.length] ?? DEFAULT_BAIT;
  return bait.equipped;
}

/** Add one pack to the stock (capped); false when this bait is not sold here, the pack does not fit or it is the worm. */
export function addBaitPack(bait, id) {
  if (!isBait(id) || id === DEFAULT_BAIT) return false;
  const have = bait.stock[id] ?? 0;
  if (have >= MAX_BAIT_STOCK) return false;
  bait.stock[id] = Math.min(MAX_BAIT_STOCK, have + BAITS_BY_ID[id].stack);
  return true;
}

export function sanitizeBait(raw) {
  const stock = {};
  const savedStock = raw?.stock;
  if (savedStock && typeof savedStock === "object" && !Array.isArray(savedStock)) {
    for (const [id, value] of Object.entries(savedStock)) {
      if (!isBait(id) || id === DEFAULT_BAIT || !Number.isFinite(value)) continue;
      const count = Math.min(MAX_BAIT_STOCK, Math.max(0, Math.trunc(value)));
      if (count > 0) stock[id] = count;
    }
  }
  const equipped = raw?.equipped;
  return { equipped: isBait(equipped) && Object.hasOwn(stock, equipped) ? equipped : DEFAULT_BAIT, stock };
}
