// Compare bait using the game's encounter odds and sale prices. Run with node tools/bait-check.mjs.
import assert from "node:assert/strict";
import {
  FISH, GEAR, GEAR_SLOTS, LOCATIONS, LOCATION_LABELS, RARITIES, RARITY_RANK, SPECIAL_MAX_RARITY, TIME_BUCKETS,
} from "../js/game/content.js";
import { BAITS, applyBait, baitWeight, consumeOnBite, sanitizeBait } from "../js/game/bait.js";
import { fishTable, getStats, rarityWeights, salePrice } from "../js/game/fishing.js";

const ids = BAITS.map(bait => bait.id);
assert.deepEqual([...ids].sort(), ["cricket", "glowbait", "minnow", "shrimp", "squidstrip", "worm"]);
const shops = ["tackle", "lodgeKiosk", "campKiosk", "hutKiosk", "beachKiosk"];
const gear = Object.fromEntries(GEAR_SLOTS.map(slot => [slot, GEAR[slot].length - 1]));
const reference = { gear, skills: {} };

for (const fish of FISH.filter(fish => fish.bait !== undefined)) {
  assert.ok(ids.includes(fish.bait), `${fish.id} needs unknown bait ${fish.bait}`);
  const [bucket] = fish.times;
  const weather = fish.weather?.[0] ?? "clear";
  const mode = fish.harpoon ? "harpoon" : "rod";
  for (const id of [null, ...ids]) {
    const table = fishTable(fish.location, bucket, weather, gear, mode, id);
    assert.equal(table.includes(fish), id === fish.bait, `${fish.id} eligibility with ${id ?? "no bait"}`);
    assert.equal(baitWeight(fish, id) > 0, id === fish.bait, `${fish.id} weight with ${id ?? "no bait"}`);
  }
}

console.log("Bait catalog");
for (const bait of BAITS) {
  const unlocked = FISH.filter(fish => fish.bait === bait.id);
  assert.deepEqual(bait.unlocks, unlocked.map(fish => fish.id));
  assert.ok(bait.sold.every(id => shops.includes(id)), `${bait.id} has an unknown shop`);
  assert.ok(bait.locations.every(id => LOCATIONS.includes(id)), `${bait.id} has an unknown location`);
  if (bait.id === "worm") {
    assert.equal(bait.price, 0);
    assert.equal(bait.stack, Infinity);
  } else {
    assert.ok(Number.isInteger(bait.price) && bait.price > 0, `${bait.id} has an invalid stack price`);
    assert.ok(Number.isInteger(bait.stack) && bait.stack > 0, `${bait.id} has an invalid stack count`);
  }
  const matches = unlocked.map(fish => `${fish.name} (${fish.id})`).join(", ");
  const cost = bait.id === "worm" ? "free, unlimited" : `${bait.price} coins for ${bait.stack}`;
  console.log(`  ${bait.id} [${cost}] — ${matches || "no exclusive species"}`);
}

const stock = Object.freeze({ cricket: 2 });
assert.deepEqual(consumeOnBite(stock, "worm"), stock);
assert.deepEqual(consumeOnBite(stock, "cricket"), { cricket: 1 });
assert.deepEqual(consumeOnBite({ cricket: 1 }, "cricket"), {});
assert.deepEqual(sanitizeBait({ equipped: "cricket", stock: { cricket: 1200, unknown: 10 } }),
  { equipped: "cricket", stock: { cricket: 999 } });
assert.equal(sanitizeBait({ equipped: "unknown" }).equipped, "worm");
assert.equal(sanitizeBait({ equipped: "cricket", stock: { cricket: -2 } }).equipped, "worm");

const baseStats = Object.freeze({ rareWeightMult: 1.5, biteWaitMult: 0.9 });
const inPond = applyBait(baseStats, "cricket", { location: "lake", bucket: "day" });
assert.ok(inPond.biteWaitMult < baseStats.biteWaitMult);
assert.equal(inPond.rareWeightMult, baseStats.rareWeightMult);
const atSea = applyBait(baseStats, "cricket", { location: "sea", bucket: "day" });
assert.notEqual(atSea, baseStats);
assert.deepEqual(atSea, baseStats);
assert.ok(applyBait(baseStats, "glowbait", { location: "trench", bucket: "night" }).rareWeightMult
  > applyBait(baseStats, "glowbait", { location: "trench", bucket: "day" }).rareWeightMult);

// rollEncounter draws size uniformly, then rounds to tenths of a centimeter. Each rounded result
// contributes its sale price in proportion to the interval of draws that round to it.
function meanSalePrice(fish, rarity) {
  const [min, max] = fish.sizeCm;
  let value = 0;
  for (let tenths = Math.round(min * 10); tenths <= Math.round(max * 10); tenths++) {
    const lower = Math.max(min, (tenths - 0.5) / 10);
    const upper = Math.min(max, (tenths + 0.5) / 10);
    value += salePrice(fish, rarity, tenths / 10) * (upper - lower);
  }
  return value / (max - min);
}

const salePrices = new Map(FISH.map(fish => [
  fish.id, Object.fromEntries(RARITIES.map(rarity => [rarity, meanSalePrice(fish, rarity)])),
]));

function expectedCoins(location, baitId) {
  let total = 0;
  for (const bucket of TIME_BUCKETS) {
    const baseStats = Object.freeze(getStats(reference, bucket, "clear"));
    const stats = baitId ? applyBait(baseStats, baitId, { location, bucket }) : baseStats;
    const table = fishTable(location, bucket, stats.weather, stats.gear, "rod", baitId);
    // rollEncounter's default cast has no depth bonus, no river spot modifier and no active hunt.
    const speciesWeights = table.map(fish => (fish.weight ?? 1) * (baitId ? baitWeight(fish, baitId) : 1));
    const speciesTotal = speciesWeights.reduce((sum, weight) => sum + weight, 0);
    const weights = rarityWeights(location, stats.rareWeightMult);
    const rarityTotal = RARITIES.reduce((sum, rarity) => sum + weights[rarity], 0);
    assert.ok(speciesTotal > 0 && rarityTotal > 0, `Invalid weights for ${location}, ${bucket}, ${baitId ?? "no bait"}`);
    table.forEach((fish, index) => {
      for (const rarity of RARITIES) {
        const capped = (fish.special || fish.giant) && RARITY_RANK[rarity] > RARITY_RANK[SPECIAL_MAX_RARITY];
        const price = salePrices.get(fish.id)[capped ? SPECIAL_MAX_RARITY : rarity];
        total += price * (speciesWeights[index] / speciesTotal) * (weights[rarity] / rarityTotal);
      }
    });
  }
  return total / TIME_BUCKETS.length;
}

console.log("\nExpected gross coins per fish landed");
console.log("Each time of day equally weighted, clear weather, top-tier gear, rod only, no skills or hunts.");
console.log(["Location".padEnd(16), ...["none", ...ids].map(id => id.padStart(10))].join(" "));
for (const location of LOCATIONS) {
  const baseline = expectedCoins(location, null);
  const values = ids.map(id => expectedCoins(location, id));
  assert.equal(values[ids.indexOf("worm")], baseline, `Worm changes the baseline in ${location}`);
  console.log([LOCATION_LABELS[location].padEnd(16), ...[baseline, ...values].map(value => value.toFixed(2).padStart(10))].join(" "));
}
