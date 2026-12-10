// Playtime check: a simulated player fishes the best place it can handle, sells when the bag is full and buys
// upgrades in a sensible order. Catch rates come from the human model of fight-sim.mjs (model "human", the default; "bot" is
// the old machine-like best case) and times include aiming/casting overhead, walking, catch cards and selling. The milestone
// table at the end compares each purchase with its design target (TARGETS) and flags deviations over 15%. Survey and offshore trial completion are assumed by the
// time the trawler repair is affordable. Usage: node tools/progression-sim.mjs
//
// The open world matters: fish are sold at Mira's store in the village (full price) or, when the village is far away,
// at the local kiosk (Forest Lodge, River Camp, Mountain Hut, Beach: 90% of the price). Travel times come from the
// map (docs/open-world.md, walking 6.5 u/s); the bike and the truck shorten them and the truck cooler holds more fish.
import { pathToFileURL } from "node:url";
import * as C from "../js/game/content.js";
import { createState } from "../js/game/state.js";
import * as fishing from "../js/game/fishing.js";
import * as skills from "../js/game/skills.js";
import { bagCapacity, buyVehicle, priceOf } from "../js/game/economy.js";
import { handIn, reachableLocations } from "../js/game/orders.js";
import { BAITS } from "../js/game/bait.js";
import { projectDone, missingConditions } from "../js/game/projects.js";
import { gearAt, REFERENCE_TIER, winRate } from "./balance-sim.mjs";
import { rate as humanRate } from "./fight-sim.mjs";

// Player model. "human" (default) uses the fight-sim human model: reaction 220-480 ms, tracking noise, attention lapses, a
// missed hook or a nibble struck too early. The catch rate per cast comes out at about 70-90% at stage gear (it dips to 55-65%
// at the Mountain Lake and in the far waters, where the stage gear is rough). On top of that every cast costs HUMAN_CAST_OVERHEAD_S
// of aiming, charging, looking around and re-casting that a bot never spends, and the first minutes go into Wren's tour. Pass
// model "bot" for the old machine-like best case (balance-sim bot, 220 ms, no overhead).
export const HUMAN_CAST_OVERHEAD_S = 4;
export const TOUR_S = 300; // Wren's tour, the first catch and the shop visit before the real fishing starts
const HOOK_RATE = { lake: 0.95, forestLake: 0.93, river: 0.9, forestRiver: 0.89, mountainLake: 0.87, mine: 0.87, sea: 0.86, offshore: 0.82, trench: 0.78 }; // bites hooked (nibbles, reaction)
const CARD_S = 3;

// Vehicles. Mirror VEHICLES in content.js once merged (prices and speeds are defined here only for now).
export const WALK_SPEED = 6.5; // units per second
export const BIKE = { price: C.VEHICLES.bike.price, speedMult: C.VEHICLES.bike.speed }; // everywhere; buyable after the Forest Lake permit
export const TRUCK = { price: C.VEHICLES.truck.price, roadMult: C.VEHICLES.truck.speed, trailMult: C.VEHICLES.truck.speed, coolerSlots: C.VEHICLES.truck.coolerSlots }; // buyable after the Sea permit
import { KIOSK_RATE } from "../js/game/content.js"; // kiosks pay 90% of the price, Mira (any village shop) 100%
export { KIOSK_RATE };
export const KIOSK_MAX_WALK_S = 40; // village round trip longer than this (with the transport owned) -> sell at the local kiosk
export const SELL_UI_S = 15; // stepping up to the counter, selling, confirming and finding the spot again
export const BUY_UI_S = 20; // a purchase visit (Permit Office, Hook & Reel, Garage)
export const VEHICLE_S = 3; // getting on or off per leg
export const AVG_DEPTH = rod => Math.min(1, 0.5 + 0.1 * rod); // average cast depth 0..1: longer rods reach farther from the shore

// Where each place is, as the player usually fishes it. dist = units from the casting spot to Mira's store (plaza
// distances from the travel table + ~25 to the store door), road = share of that path on truck roads, kioskRt = round
// trip on foot to the nearest kiosk, sail = seconds each way by boat (offshore leaves from the docks, the trench from
// the old pier; selling there means sailing back to the beach, where the kiosk is).
export const GEO = {
  lake: { dist: 55, road: 0, kioskRt: null, sail: 0 }, // plaza -> pond 7 s
  forestLake: { dist: 148, road: 0.8, kioskRt: 12, sail: 0 }, // lodge 19 s from the plaza
  river: { dist: 140, road: 0.9, kioskRt: 12, sail: 0 }, // bridge 17 s, camp 20 s
  forestRiver: { dist: 168, road: 0.85, kioskRt: 30, sail: 0 }, // creek bridge 22 s; the kiosks are a trail away
  mountainLake: { dist: 347, road: 0.93, kioskRt: 14, sail: 0 }, // hut 49 s
  mine: { dist: 290, road: 0.6, kioskRt: 14, sail: 0 }, // the door in the western mountains, then through the tunnel to the lake
  sea: { dist: 125, road: 0.8, kioskRt: 12, sail: 0 }, // beach via road_south
  offshore: { dist: 134, road: 0.9, kioskRt: 12, sail: 15 }, // docks 17 s
  trench: { dist: 230, road: 0.7, kioskRt: 14, sail: 20 }, // old pier, docks 15 s further along the coast
};

/** One-way seconds on land from a place to Mira's store with the vehicles owned (the fastest per path segment). */
export function landS(loc, own = {}) {
  const { dist, road } = GEO[loc];
  const walk = dist / WALK_SPEED;
  let roadS = walk * road, trailS = walk * (1 - road);
  if (own.bike) { roadS = Math.min(roadS, walk * road / BIKE.speedMult); trailS = Math.min(trailS, walk * (1 - road) / BIKE.speedMult); }
  if (own.truck) { roadS = Math.min(roadS, walk * road / TRUCK.roadMult); trailS = Math.min(trailS, walk * (1 - road) / TRUCK.trailMult); }
  return roadS + trailS + (own.bike || own.truck ? VEHICLE_S : 0);
}
/** How the player sells at a place: village (100%) or the local kiosk (75%), and the seconds one sale trip costs. */
export function sellTrip(loc, own = {}) {
  const g = GEO[loc], rt = 2 * landS(loc, own);
  if (g.kioskRt != null && rt > KIOSK_MAX_WALK_S) return { rate: KIOSK_RATE, secs: SELL_UI_S + g.kioskRt + 2 * g.sail, kiosk: true };
  return { rate: 1, secs: SELL_UI_S + rt + 2 * g.sail, kiosk: false };
}
/** Seconds for a purchase visit: the village is a round trip away when the player sells at a kiosk. */
export function buyVisit(loc, own = {}) {
  const g = GEO[loc];
  return BUY_UI_S + (sellTrip(loc, own).kiosk ? 2 * landS(loc, own) + 2 * g.sail : 0);
}

const cache = new Map();
const tierKey = s => `${s.gear.rod}${s.gear.reel}${s.gear.line}|${JSON.stringify(s.skills)}`;
const ordinary = f => !f.legendary && !f.giant && !f.weather && !f.bait && !f.pier;
/** { win: landed per cast, hook: share of bites hooked, time: seconds per hooked fight } for the player model. */
function fight(state, loc, model = "human") {
  const k = `${model}|${loc}|${tierKey(state)}`;
  if (!cache.has(k)) {
    if (model === "bot") { const r = winRate(state, loc, { n: 150 }); cache.set(k, { win: r.win * HOOK_RATE[loc], hook: HOOK_RATE[loc], time: r.time }); }
    else { const r = humanRate(state, loc, C.FISH.filter(f => f.location === loc && ordinary(f)), 200); cache.set(k, { win: r.cast, hook: r.hook, time: r.time }); }
  }
  return cache.get(k);
}
/** Expected coins, XP and seconds per cast at a place (averaged over times of day, clear weather). */
export function perCast(state, loc, own = {}, model = "human") {
  const stats = fishing.getStats(state, "day", "clear");
  const rareMult = stats.rareWeightMult * (1 + C.CAST.depthRare * AVG_DEPTH(state.gear.rod));
  let value = 0, xp = 0, n = 0;
  for (const bucket of C.TIME_BUCKETS) {
    const table = fishing.fishTable(loc, bucket, "clear", state.gear, "rod", null, own.pier === true ? "forestPier" : own.pier || null); // no bait yet: bait-only species never show up; own.pier = the finished project site cast from (true = the Forest Lake Pier, or a project id such as "lighthouse")
    const total = table.reduce((a, f) => a + (f.weight ?? 1), 0);
    const w = fishing.rarityWeights(loc, rareMult), wt = w.common + w.rare + w.legendary;
    for (const f of table) for (const r of C.RARITIES) {
      const rr = (f.special || f.giant) && r === "legendary" ? "rare" : r;
      const p = ((f.weight ?? 1) / total) * (w[r] / wt);
      const mid = (f.sizeCm[0] + f.sizeCm[1]) / 2;
      value += p * priceOf(state, { speciesId: f.id, rarity: rr, sizeCm: mid, value: fishing.salePrice(f, rr, mid) });
      xp += p * skills.catchXp(f, rr, mid);
    }
    n++;
  }
  const fr = fight(state, loc, model), land = fr.win;
  const secs = 0.6 + 3.5 * stats.biteWaitMult + 0.4 + fr.hook * fr.time + CARD_S + (model === "bot" ? 0 : HUMAN_CAST_OVERHEAD_S);
  const trip = sellTrip(loc, own), cap = bagCapacity(state) + (own.truck ? TRUCK.coolerSlots : 0);
  const fullPrice = value / n; // coins per fish at the village price
  const coinsPerFish = fullPrice * trip.rate;
  const totalSecs = secs + land / cap * trip.secs;
  return { value: coinsPerFish * land, xp: (xp / n) * land, secs: totalSecs, land, hook: fr.hook, coinsPerFish, fullPrice, kiosk: trip.kiosk, cap };
}

// Purchase order: the fishing permits in their fixed order (each needs the one before it), with the tier-1/2/3 tackle in
// between (the river is fine at tier 0: ~97% wins). The bike comes right after the first permit (it makes the lake and
// the river trips short), the first bag upgrade before the river, the truck after the boat (its cooler and full-price sales
// pay back offshore first). The four restoration projects are bought on the way (coins only in the sim; the catches they ask
// for are folded into PROJECT_EXTRA_S).
export const PLAN = [
  ["permit", "forestLake"], ["bike"], ["bag"], ["permit", "river"], ["permit", "forestRiver"], ["gear", "rod"], ["gear", "reel"], ["gear", "line"],
  ["gear", "rod"], ["gear", "reel"], ["gear", "line"], ["permit", "mountainLake"], ["project", "forestPier"], ["project", "oldMine"], ["permit", "sea"],
  ["boat"], ["bag"], ["truck"], ["gear", "rod"], ["project", "lighthouse"], ["gear", "reel"], ["gear", "line"], ["trawler"],
  ["harpoon"], ["gear", "rod"], ["gear", "reel"], ["project", "islandBridge"], ["gear", "line"],
];
// Extra play time per project (s) for what the catches cost: 5 Forest Lake fish are a few casts, the mine wants 2 highland animals
// (rifle country, sparse) plus one more big animal, ~4 min of hunting each.
const PROJECT_EXTRA_S = { forestPier: 3 * 60, oldMine: 12 * 60, lighthouse: 10 * 60, islandBridge: 20 * 60 };
const SKILL_ORDER = ["steady_hands", "strong_arm", "haggler", "iron_grip", "extra_pockets", "steady_hands", "strong_arm", "fish_courier", "haggler",
  "quick_reflexes", "steady_hands", "strong_arm", "keen_eye", "second_wind", "haggler", "iron_grip", "extra_pockets", "good_neighbour", "fish_finder",
  "patience", "patience", "keen_eye", "trophy_hunter", "iron_grip", "keen_eye"];

/** Design targets in minutes of active play: [step key, label, minutes]. Steps not listed here still happen in the plan. */
export const TARGETS = [
  ["permit:forestLake", "Forest Lake permit", 15], ["bike", "Bike", 25], ["permit:river", "Mountain River permit", 50],
  ["permit:forestRiver", "Forest River permit", 105], ["permit:mountainLake", "Mountain Lake permit", 180], ["project:forestPier", "Forest Lake Pier", 215],
  ["project:oldMine", "Old Mine", 255], ["permit:sea", "Sea Shore permit", 300], ["boat", "Boat", 420], ["truck", "Truck", 540],
  ["project:lighthouse", "Lighthouse", 660], ["trawler", "Trawler", 780], ["harpoon", "Harpoon", 1020], ["project:islandBridge", "Island Bridge", 1350],
  ["tier4", "Last tier-4 part", 1500],
];
export const TARGET_TOLERANCE = 0.15;

/** The key of a plan step as it stands now (gear and bag steps carry their tier). */
const stepKey = (state, [kind, what]) => kind === "gear" ? `gear:${what}:${state.gear[what] + 1}` : kind === "bag" ? `bag:${state.bag + 1}` : kind === "permit" || kind === "project" ? `${kind}:${what}` : kind;

/** Play the purchase plan; returns the milestones [{ key, t (s), label }] and every purchase in `events` ({ key, t }).
 *  `prices` overrides a step's price by its key (used when retuning); `log` prints each event. */
export function simulate({ log = () => {}, plan = PLAN, model = "human", prices = {}, maxHours = 60 } = {}) {
  const state = createState(7);
  state.permits = [];
  const own = {}, marks = [], events = [], levelAt = [];
  const priceOfStep = step => {
    const [kind, what] = step, key = stepKey(state, step);
    if (kind === "gear" && !C.GEAR[what][state.gear[what] + 1]) return undefined;
    if (kind === "bag" && !C.BAGS[state.bag + 1]) return undefined;
    if (kind === "permit" && state.permits.includes(what)) return undefined;
    if (kind === "boat" && state.boatOwned) return undefined;
    if (kind === "trawler" && state.trawlerOwned) return undefined;
    if (kind === "harpoon" && state.harpoonOwned) return undefined;
    if (kind === "bike" && own.bike) return undefined;
    if (kind === "truck" && own.truck) return undefined;
    if (kind === "project" && projectDone(state, what)) return undefined;
    if (prices[key] != null) return prices[key];
    if (kind === "gear") return C.GEAR[what][state.gear[what] + 1].price;
    if (kind === "permit") return C.PERMIT_BY_ID[what].price;
    if (kind === "bag") return C.BAGS[state.bag + 1].price;
    if (kind === "boat") return C.BOAT_PRICE;
    if (kind === "trawler") return C.TRAWLER.price;
    if (kind === "harpoon") return C.HARPOON.price;
    if (kind === "bike") return BIKE.price;
    if (kind === "truck") return TRUCK.price;
    if (kind === "project") return C.PROJECT_BY_ID[what].coins;
  };
  const buy = ([kind, what]) => {
    if (kind === "gear") state.gear[what]++;
    if (kind === "permit") state.permits.push(what);
    if (kind === "bag") state.bag++;
    if (kind === "boat") state.boatOwned = true;
    if (kind === "trawler") state.trawlerOwned = true;
    if (kind === "harpoon") state.harpoonOwned = true;
    if (kind === "bike") own.bike = true;
    if (kind === "truck") own.truck = true;
    if (kind === "project") { state.projects[what] = { paid: C.PROJECT_BY_ID[what].coins, handed: [], stage: 0, done: true }; t += PROJECT_EXTRA_S[what]; }
  };
  let t = model === "bot" ? 0 : TOUR_S, step = 0, levelSeen = 1, skillIdx = 0, lakeCatches = 0, inVillage = false; // inVillage: purchases bought on the same visit share it
  const say = msg => log(`${(t / 3600).toFixed(2).padStart(5)} h  lvl ${String(skills.levelOf(state.xp)).padStart(2)}  ${msg}`);
  const wantCap = plan === PLAN; // the full plan also plays on until the level cap (only when `plan` is the whole plan)
  const capAt = () => levelAt.find(l => l.level === C.LEVEL_CAP)?.t;
  while (t < maxHours * 3600 && (step < plan.length || (wantCap && skills.levelOf(state.xp) < C.LEVEL_CAP))) {
    while (step < plan.length && priceOfStep(plan[step]) === undefined) step++;
    const price = step < plan.length ? priceOfStep(plan[step]) : Infinity;
    const gated = step < plan.length && plan[step][0] === "project" && missingConditions(state, C.PROJECT_BY_ID[plan[step][1]]).length > 0; // e.g. level 10 for the mine
    if (state.coins >= price && !gated) {
      const key = stepKey(state, plan[step]);
      state.coins -= price; buy(plan[step]);
      if (!inVillage) t += buyVisit(state.where, own);
      inVillage = true;
      const [kind, what] = plan[step];
      const label = kind === "gear" ? C.GEAR[what][state.gear[what]].name : plan[step].join(" ");
      say(`bought ${label} (${price})`);
      events.push({ key, t, price, label });
      if (kind === "permit" || kind === "boat" || kind === "trawler" || kind === "harpoon" || kind === "bike" || kind === "truck" || kind === "project") marks.push({ key: kind === "permit" || kind === "project" ? `${kind}:${what}` : kind, t, label });
      if (kind === "gear" && state.gear[what] === 4) { marks.splice(0, marks.length, ...marks.filter(m => m.key !== "tier4")); marks.push({ key: "tier4", t, label }); }
      step++; continue;
    }
    inVillage = false;
    // Fish at the place with the best coins per second (among places the player lands at least half its bites at).
    const opts = reachableLocations(state).map(loc => ({ loc, ...perCast(state, loc, own, model) })).filter(o => o.land / o.hook >= 0.5 || o.loc === "lake");
    const best = opts.sort((a, b) => b.value / b.secs - a.value / a.secs)[0];
    if (best.loc !== state.where) {
      const g = GEO[best.loc];
      t += landS(best.loc, own) + g.sail; // walk (or ride, or sail) out to the new water
      state.where = best.loc;
      say(`fishing at ${best.loc} (${(best.value / best.secs * 60).toFixed(0)} coins/min, ${(best.land * 100).toFixed(0)}% landed, ${best.kiosk ? "kiosk 90%" : "village"})`);
    }
    // One minute of fishing.
    const casts = 60 / best.secs;
    state.coins += Math.round(best.value * casts);
    state.xp += Math.round(best.xp * casts);
    t += 60;
    if (best.loc === "lake" && !state.lakeOrder.done) {
      lakeCatches += best.land * casts;
      state.lakeOrder.progress = Math.min(C.LAKE_ORDER.count, Math.floor(lakeCatches));
      if (handIn(state, C.LAKE_ORDER.id)) {
        t += 22; // round trip to Nell and claiming the order
        say(`claimed Nell's lake order (+${C.LAKE_ORDER.coins} coins)`);
      }
    }
    // (selling is folded into the per-cast time)
    while (skills.levelOf(state.xp) > levelSeen) {
      levelSeen++;
      for (let tries = 0; tries < SKILL_ORDER.length && skillIdx < SKILL_ORDER.length; tries++) {
        const id = SKILL_ORDER[skillIdx++];
        if (skills.learn(state, id)) break;
      }
      levelAt.push({ level: levelSeen, t });
      if (levelSeen % 5 === 0) say(`level ${levelSeen}`);
    }
  }
  say(`done: purchase plan${wantCap ? " and level cap" : ""} complete (level ${skills.levelOf(state.xp)}, ${state.xp} XP)`);
  return { marks, events, t, level: skills.levelOf(state.xp), xp: state.xp, levelAt, capAt: capAt() };
}

const fmt = s => { const m = Math.round(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`; };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log("Open-world income of the machine-like bot (the hunt-sim yardstick) in clear weather at reference tackle (no skills or streak), on foot / with bike / with truck:");
  for (const loc of C.LOCATIONS) {
    const reference = createState(7);
    const tier = REFERENCE_TIER[loc];
    reference.gear = gearAt(tier);
    const row = [{}, { bike: true }, { bike: true, truck: true }].map(own => {
      const income = perCast(reference, loc, own, "bot");
      return `${(income.value / income.secs * 60).toFixed(0).padStart(5)}${income.kiosk ? "k" : " "}`;
    });
    const income = perCast(reference, loc, {}, "bot");
    console.log(`${C.LOCATION_LABELS[loc].padEnd(15)} T${tier}  ${income.fullPrice.toFixed(2)} coins/fish  ${row.join(" ")} coins/min  (k = sells at the kiosk)`);
  }
  console.log("\nBait is optional (the sim plays with worms). Cheapest pack that suits each water, one bait per bite, against the average fish price:");
  for (const loc of C.LOCATIONS) {
    const options = BAITS.filter(b => b.price > 0 && b.locations.includes(loc)).sort((a, b) => a.price / a.stack - b.price / b.stack);
    if (!options.length) continue;
    const reference = createState(7);
    reference.gear = gearAt(REFERENCE_TIER[loc]);
    const fish = perCast(reference, loc, {}, "bot").fullPrice, bait = options[0];
    console.log(`${C.LOCATION_LABELS[loc].padEnd(15)} ${bait.name.padEnd(10)} ${(bait.price / bait.stack).toFixed(1).padStart(5)} coins/bite vs ${fish.toFixed(1).padStart(6)} coins/fish  (${(100 * bait.price / bait.stack / fish).toFixed(0)}% of a fish)`);
  }
  console.log();
  const { marks, events, level, xp, capAt } = simulate({ log: console.log });
  const at = new Map([...marks.map(m => [m.key, m.t]), ...events.map(e => [e.key, e.t])]);
  console.log(`\nMilestones (human model: fight-sim catch rates, +${HUMAN_CAST_OVERHEAD_S} s per cast, ${TOUR_S / 60} min tour; tolerance ${TARGET_TOLERANCE * 100}%):`);
  console.log("step".padEnd(24) + "price".padStart(9) + "time".padStart(10) + "target".padStart(10) + "dev".padStart(7));
  let off = 0;
  for (const [key, label, minutes] of TARGETS) {
    const t = at.get(key), ev = events.find(e => e.key === key);
    const dev = t == null ? null : t / 60 / minutes - 1, bad = dev == null || Math.abs(dev) > TARGET_TOLERANCE;
    off += bad;
    console.log(label.padEnd(24) + (ev ? ev.price.toLocaleString("en") : "").padStart(9) + (t == null ? "never" : fmt(t)).padStart(10) + fmt(minutes * 60).padStart(10) + (dev == null ? "" : `${dev >= 0 ? "+" : ""}${(dev * 100).toFixed(0)}%`).padStart(7) + (bad ? "  <-- off" : ""));
  }
  console.log(`\nLevel cap ${C.LEVEL_CAP} at ${capAt == null ? "never" : fmt(capAt)} (target 25-30 h), final level ${level}, ${xp.toLocaleString("en")} XP. ${off} milestone(s) off target.`);
}
