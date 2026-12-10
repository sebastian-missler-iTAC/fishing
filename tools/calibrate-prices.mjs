// Retuning helper: finds the price of every plan step that makes the progression sim buy it at its target time.
// Targets live in tools/progression-sim.mjs (TARGETS for the milestones, GEAR_TARGETS here for the gear and bag steps in between).
// Steps are solved in plan order (a price only changes the later purchases), each by bisection on a log scale, then rounded
// to a tidy number. It prints the table to copy into content.js; it never edits files.
// Usage: node tools/calibrate-prices.mjs [--bot]
import { pathToFileURL } from "node:url";
import { PLAN, TARGETS, simulate } from "./progression-sim.mjs";

/** Target minutes of the steps TARGETS does not list: the second bag and the tier-3/4 tackle (tier 1 and 2 keep their prices). */
export const GEAR_TARGETS = {
  "bag:2": 480, "gear:rod:3": 600, "gear:reel:3": 715, "gear:line:3": 750,
  "gear:rod:4": 1100, "gear:reel:4": 1230, "gear:line:4": 1500,
};
/** Steps whose price stays as it is in content.js (the first hour's purchases). */
const KEEP = new Set(["permit:forestLake", "bike", "bag:1"]);

/** Round to a step that grows with the price so the numbers read as prices (10 below 1,000 up to 10,000 above 300,000). */
export function tidy(v) {
  const step = v < 1000 ? 10 : v < 5000 ? 50 : v < 20000 ? 250 : v < 100000 ? 1000 : v < 300000 ? 5000 : 10000;
  return Math.round(v / step) * step;
}

export function solve({ model = "human", log = () => {} } = {}) {
  const targets = new Map([...TARGETS.map(([k, , m]) => [k, m]), ...Object.entries(GEAR_TARGETS)]);
  const prices = {};
  for (let i = 0; i < PLAN.length; i++) {
    const plan = PLAN.slice(0, i + 1);
    // the key of step i: replay the plan to read it from the events
    const probe = simulate({ plan, model, prices });
    const key = probe.events.at(-1)?.key;
    if (!key || !targets.has(key) || KEEP.has(key)) continue;
    const want = targets.get(key) * 60;
    let lo = 50, hi = 5e6;
    for (let n = 0; n < 40; n++) {
      const mid = Math.sqrt(lo * hi);
      const run = simulate({ plan, model, prices: { ...prices, [key]: mid }, maxHours: 80 });
      const ev = run.events.find(e => e.key === key);
      if (ev && ev.t <= want) lo = mid; else hi = mid;
      if (hi / lo < 1.003) break;
    }
    prices[key] = tidy(Math.sqrt(lo * hi));
    log(`${key.padEnd(24)} ${String(prices[key]).padStart(9)}`);
  }
  return prices;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const prices = solve({ model: process.argv.includes("--bot") ? "bot" : "human", log: console.log });
  console.log("\n", JSON.stringify(prices, null, 1));
}
