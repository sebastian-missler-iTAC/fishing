// Rules check for the ambient fly-overs (js/game/flyovers.js): nothing in the mine, at home or in the trench, weather and place filters,
// the spacing between events, the cap of two at once, the share of rare surprises, and that every event has a picture.
// Usage: node tools/flyover-check.mjs
import { FLYOVERS, allowedFlyovers, pickFlyover, createScheduler, MAX_ACTIVE, GAP_MIN, GAP_MAX, SURPRISE_CHANCE, nextGap } from "../js/game/flyovers.js";

let bad = 0;
const check = (ok, msg) => { if (!ok) { bad++; console.error(`FAIL ${msg}`); } };
let seed = 12345;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

const BUCKETS = ["dawn", "day", "dusk", "night"], WEATHER = ["clear", "rain", "fog", "storm"];
const BIOMES = ["beach", "forest", "meadow", "mountain", "river", "sea", "village"], WATERS = [null, "pond", "lake", "river", "sea"];
const base = { bucket: "day", weather: "clear", area: "land", biome: "meadow", water: null };

// Every event has a known layer, a sane duration and filters; ids are unique. (The pictures are checked in the browser: the art
// module needs a canvas, but its ids are compared by regex here.)
check(new Set(FLYOVERS.map(f => f.id)).size === FLYOVERS.length, "duplicate ids");
for (const f of FLYOVERS) {
  check(["far", "mid", "near"].includes(f.layer) && f.dur[0] > 0 && f.dur[1] >= f.dur[0], `${f.id}: bad layer or duration`);
  check(f.buckets.length && f.weather.length && f.weight > 0, `${f.id}: empty filters`);
}
const { readFileSync } = await import("node:fs");
const art = readFileSync(new URL("../js/render/flyoverArt.js", import.meta.url), "utf8");
const artIds = [...art.matchAll(/^  (\w+): \{$/gm)].map(m => m[1]);
for (const f of FLYOVERS) check(artIds.includes(f.id), `${f.id}: no art`);
for (const id of artIds) check(FLYOVERS.some(f => f.id === id), `${id}: art without a rule`);

// Never in the mine, at home or in the trench, whatever the time, weather or place.
for (const area of ["mine", "home", "trench"]) for (const bucket of BUCKETS) for (const weather of WEATHER) for (const biome of BIOMES) for (const water of WATERS)
  check(allowedFlyovers({ area, bucket, weather, biome, water }).length === 0 && !pickFlyover({ area, bucket, weather, biome, water }, rnd), `${area} must stay empty`);

// Weather filters: rain and storm only let the wind-blown events through, fog only the soft ones.
for (const weather of ["rain", "storm"]) for (const bucket of BUCKETS) for (const biome of BIOMES) for (const water of WATERS)
  for (const f of allowedFlyovers({ ...base, weather, bucket, biome, water })) check(["windLeaves", "gulls"].includes(f.id), `${f.id} in ${weather}`);
for (const bucket of BUCKETS) for (const biome of BIOMES)
  for (const f of allowedFlyovers({ ...base, weather: "fog", bucket, biome })) check(["birdFlock", "lightShafts", "fogWisps", "owl", "sailboat", "fallingLeaves"].includes(f.id), `${f.id} in fog`);
check(allowedFlyovers({ ...base, weather: "fog" }).some(f => f.id === "fogWisps"), "fog wisps missing in fog");
check(!allowedFlyovers({ ...base, weather: "clear" }).some(f => f.id === "fogWisps"), "fog wisps in clear weather");

// Time of day and place.
const ids = ctx => allowedFlyovers({ ...base, ...ctx }).map(f => f.id);
check(!ids({ bucket: "night" }).includes("birdFlock") && ids({ bucket: "night", biome: "forest" }).includes("fireflies"), "night birds / fireflies");
check(ids({ bucket: "dusk" }).includes("bats") && !ids({ bucket: "day" }).includes("bats"), "bats only at dusk");
check(ids({ bucket: "night" }).includes("shootingStar") && !ids({ bucket: "day" }).includes("shootingStar"), "shooting star only at night");
check(ids({ biome: "mountain" }).includes("eagle") && !ids({ biome: "village" }).includes("eagle"), "eagle in the mountains only");
check(ids({ biome: "beach" }).includes("gulls") && ids({ biome: "beach" }).includes("sailboat") && !ids({ biome: "forest" }).includes("gulls"), "sea events at the beach only");
check(ids({ biome: "forest" }).includes("fallingLeaves") && !ids({ biome: "beach" }).includes("fallingLeaves"), "falling leaves in forests only");
check(ids({ water: "lake" }).includes("ducks") && !ids({ water: null }).includes("ducks") && !ids({ water: "sea" }).includes("ducks"), "ducks by fresh water only");
check(ids({ water: "pond" }).includes("dragonflies") && !ids({ water: null }).includes("dragonflies"), "dragonflies by water only");
check(ids({ area: "offshore", biome: "offshore" }).includes("gulls") && !ids({ area: "offshore", biome: "offshore" }).includes("butterflies"), "on the boat: sea events");

// Picking: weighted, rare surprises about 1 in 6 where one fits.
const village = { ...base, biome: "village" };
let rare = 0;
for (let i = 0; i < 6000; i++) {
  const d = pickFlyover(village, rnd);
  if (d.rare) rare++;
  check(allowedFlyovers(village).includes(d), "picked an event that does not fit");
}
check(Math.abs(rare / 6000 - SURPRISE_CHANCE) < 0.03, `surprise share ${(rare / 6000).toFixed(3)}`);
check(pickFlyover({ ...village, weather: "storm" }, rnd)?.id === "windLeaves", "storm in the village picks wind leaves");

// Timing: the gap is 40-120 s, never more than two at once, and a full screen or a closed place starts nothing.
for (let i = 0; i < 1000; i++) { const g = nextGap(rnd); check(g >= GAP_MIN && g <= GAP_MAX, `gap ${g}`); }
{
  const s = createScheduler(rnd);
  let t = 0, active = 0, peak = 0;
  const started = [];
  for (let step = 0; step < 36000; step++) { // an hour of play at 10 Hz, events lasting about 50 s
    t += 0.1;
    if (s.tick(0.1, base, active)) { started.push(t); active++; peak = Math.max(peak, active); }
    if (active && rnd() < 0.002) active--;
  }
  const gaps = started.slice(1).map((v, i) => v - started[i]);
  check(started.length > 20 && started.length < 120, `events per hour: ${started.length}`);
  check(Math.min(...gaps) >= GAP_MIN - 0.2, `gap too short: ${Math.min(...gaps).toFixed(1)}`);
  check(peak <= MAX_ACTIVE, `peak ${peak}`);
  const full = createScheduler(rnd);
  let n = 0; for (let i = 0; i < 3000; i++) if (full.tick(0.1, base, MAX_ACTIVE)) n++;
  check(n === 0, "started an event at the cap");
  const none = createScheduler(rnd);
  n = 0; for (let i = 0; i < 3000; i++) if (none.tick(0.1, { ...base, area: "mine" }, 0)) n++;
  check(n === 0, "started an event in the mine");
}

console.log(bad ? `${bad} problem(s)` : `flyover-check ok (${FLYOVERS.length} events)`);
process.exit(bad ? 1 : 0);
