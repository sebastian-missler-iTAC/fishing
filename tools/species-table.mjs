// Species per water and per hunting ground: how many catchable creatures of each kind, what an average catch pays in coins
// and XP (reference tackle, clear weather, village price) and the best regular fish. Use it after moving species between
// waters or changing values: every newly unlocked place should offer at least as much variety as the one before and pay
// more per catch. Usage: node tools/species-table.mjs
import * as C from "../js/game/content.js";
import { createState } from "../js/game/state.js";
import { perCast } from "./progression-sim.mjs";
import { gearAt, REFERENCE_TIER } from "./balance-sim.mjs";
import { expectedGameValue } from "../js/game/hunt.js";
import { catchXp } from "../js/game/skills.js";
import { salePrice } from "../js/game/fishing.js";

const kind = f => (f.mythic ? "myth" : f.legendary ? "legend" : f.giant ? "giant" : f.special ? "odd" : f.weather ? "weather" : f.bait ? "bait" : "fish");
const KINDS = ["fish", "weather", "bait", "odd", "giant", "legend", "myth"];

console.log("Fish per water: species by kind, average value and XP per landed catch (reference tackle), best regular fish");
console.log("water".padEnd(15), "total", KINDS.map(k => k.padStart(7)).join(""), "  coins/catch  XP/catch  best regular (base value)");
const totals = {};
for (const loc of C.LOCATIONS) {
  const list = C.FISH.filter(f => f.location === loc && !f.pier); // pier fish are a bonus on top (own row below)
  const n = Object.fromEntries(KINDS.map(k => [k, list.filter(f => kind(f) === k).length]));
  const state = createState(7);
  state.gear = gearAt(REFERENCE_TIER[loc]);
  const r = perCast(state, loc, {}, "bot");
  const regular = list.filter(f => kind(f) === "fish");
  const best = regular.reduce((a, f) => (f.baseValue > a.baseValue ? f : a), regular[0]);
  totals[loc] = list.length;
  console.log(C.LOCATION_LABELS[loc].padEnd(15), String(list.length).padStart(5), KINDS.map(k => String(n[k]).padStart(7)).join(""),
    `  ${r.fullPrice.toFixed(1).padStart(10)}  ${(r.xp / r.land).toFixed(1).padStart(8)}  ${best.name} (${best.baseValue})`);
}
{ // Forest Lake cast from the finished pier: the same table plus the pier fish (species.pier)
  const state = createState(7);
  state.gear = gearAt(REFERENCE_TIER.forestLake);
  const shore = perCast(state, "forestLake", {}, "bot"), pier = perCast(state, "forestLake", { pier: true }, "bot");
  const extra = C.FISH.filter(f => f.pier === "forestPier");
  console.log("Forest Lake pier".padEnd(15), `+${extra.length}`.padStart(5), `  ${pier.fullPrice.toFixed(1).padStart(10)} per catch (shore ${shore.fullPrice.toFixed(1)}), ${(pier.xp / pier.land).toFixed(1)} XP: ${extra.map(f => `${f.name} (${f.baseValue})`).join(", ")}`);
}
{ // Sea Shore cast from Tern Isle or the finished Island Bridge: the same table plus the island fish
  const state = createState(7);
  state.gear = gearAt(REFERENCE_TIER.sea);
  const shore = perCast(state, "sea", {}, "bot"), isle = perCast(state, "sea", { pier: "islandBridge" }, "bot");
  const extra = C.FISH.filter(f => f.pier === "islandBridge");
  console.log("Island waters".padEnd(15), `+${extra.length}`.padStart(5), `  ${isle.fullPrice.toFixed(1).padStart(10)} per catch (shore ${shore.fullPrice.toFixed(1)}), ${(isle.xp / isle.land).toFixed(1)} XP: ${extra.map(f => `${f.name} (${f.baseValue})`).join(", ")}`);
}
{ // The Sea Shore cast into the finished lighthouse's lit water: the same table plus its night species (averaged over all four times of day, so the real night gain is about double)
  const state = createState(7);
  state.gear = gearAt(REFERENCE_TIER.sea);
  const shore = perCast(state, "sea", {}, "bot"), lit = perCast(state, "sea", { pier: "lighthouse" }, "bot");
  const extra = C.FISH.filter(f => f.pier === "lighthouse");
  console.log("Lighthouse water".padEnd(15), `+${extra.length}`.padStart(5), `  ${lit.fullPrice.toFixed(1).padStart(10)} per catch (shore ${shore.fullPrice.toFixed(1)}), ${(lit.xp / lit.land).toFixed(1)} XP: ${extra.map(f => `${f.name} (${f.baseValue})`).join(", ")}`);
}
const WATERS = C.LOCATIONS.filter(l => l !== "mine"); // the mine lake is a side trip with its own two fish: not part of the climb
const order = WATERS.map(l => totals[l]);
const dips = WATERS.filter((l, i) => i > 0 && totals[l] < totals[WATERS[i - 1]]);
console.log(dips.length ? `\nVariety dips at: ${dips.map(l => C.LOCATION_LABELS[l]).join(", ")}` : `\nVariety never drops: ${order.join(" <= ")}`);

console.log("\nFish tables per time of day (regular fish + odd catches without gear or weather conditions):");
for (const loc of C.LOCATIONS) {
  const row = C.TIME_BUCKETS.map(b => C.FISH.filter(f => f.location === loc && !f.legendary && !f.weather && !f.bait && !f.gear && !f.pier && f.times.includes(b)).length);
  console.log(C.LOCATION_LABELS[loc].padEnd(15), C.TIME_BUCKETS.map((b, i) => `${b} ${row[i]}`).join("   "));
}

console.log("\nHunting grounds: species, value per clean kill at mid weight (time-weighted average) and XP");
console.log("ground".padEnd(18), "species legends  avg coins  best coins  avg XP");
for (const g of C.HUNT_GROUNDS) {
  const list = C.GAME_SPECIES.filter(sp => sp.grounds.includes(g.id) && !sp.legend);
  const legends = C.GAME_SPECIES.filter(sp => sp.grounds.includes(g.id) && sp.legend).length;
  let w = 0, v = 0, xp = 0;
  for (const sp of list) for (const b of C.TIME_BUCKETS) {
    const wt = sp.weights[b] ?? 0, mid = (sp.weightKg[0] + sp.weightKg[1]) / 2;
    w += wt; v += wt * expectedGameValue(sp.id, "clean", mid); xp += wt * sp.xp * 1.25;
  }
  const best = Math.max(...list.map(sp => sp.value));
  console.log(g.name.padEnd(18), String(list.length).padStart(7), String(legends).padStart(7), (v / w).toFixed(0).padStart(10), String(best).padStart(11), (xp / w).toFixed(0).padStart(8), "  ", list.map(sp => sp.id).join(" "));
}
// (the unused imports keep the helpers handy when poking at single species from the REPL)
void catchXp; void salePrice;
