// Hunting income check: a human-like bot plays the real hunting rules (js/game/hunting.js) on each hunting ground with
// each weapon and reports kills, coins and XP per minute next to what fishing pays at the same stage of the game
// (progression-sim.mjs). Hunting is meant to be a career of its own: about as good as fishing at the matching stage,
// slower per animal but worth more per animal. Usage: node tools/hunt-sim.mjs [sim minutes per cell]
//
// The bot sneaks toward the nearest animal, stops just outside the distance it would be noticed at (or at the weapon's
// range when the animal is warier than that), aims fully at the vital zone with a human aim error, leads running
// targets, chases wounded animals at walking pace and walks over to pick up what it downed. The real map has trees,
// rocks and water in the way and animals spawn behind cover, so the result is scaled by terrainFactor(): a base for
// detours and cover, minus the measured share of blocked lines of fire on that ground with that weapon (LOS_BLOCKED;
// re-measure after map changes with `node tools/hunt-sim.mjs --los`).
// `node tools/hunt-sim.mjs --sightings` measures how much a plain walker sees (see walkerSightings).
import { pathToFileURL } from "node:url";
import * as C from "../js/game/content.js";
import { createHunt, animalZone, TIME_BUCKETS } from "../js/game/hunting.js";
import { expectedGameValue } from "../js/game/hunt.js";
import { createRng } from "../js/game/rng.js";
import { createState } from "../js/game/state.js";
import { perCast } from "./progression-sim.mjs";
import { gearAt, REFERENCE_TIER } from "./balance-sim.mjs";
import { WORLD } from "../js/game/world.js";
import { MINE, ROOST, minePlaces, mineSolid, mineSightClear, minePillars, mineSpawnPoints, mineGroundAt, mineWalkable } from "../js/game/mine.js";

const MINUTES = Number(process.argv[2]) || 120;
const DT = 0.05;
const WALK = 6.5, SNEAK = WALK * 0.55; // u/s (main.js: speedMult 0.55 while sneaking with a weapon)
const PICKUP_S = 2.5; // stepping onto the bundle, E, the toast
const TERRAIN_BASE = 0.9; // detours around trees, rocks and pools, spawns behind cover
const BLOCK_COST = 0.6; // share of an approach lost per blocked line of fire (stepping aside spooks many animals)
// Share of lines of fire blocked by trees, rocks, hides and hay bales (with each weapon's real arc) between walkable
// points of the same ground at that weapon's usual shooting distance: bow 7-11 u, longbow 10-14 u, rifle 16-22 u.
// Measured on the real map with `--los` (2026-12-05).
export const LOS_BLOCKED = {
  woods: { bow: 0.12, longbow: 0.16, rifle: 0.27 },
  heath: { bow: 0.12, longbow: 0.16, rifle: 0.29 },
  marsh: { bow: 0.04, longbow: 0.05, rifle: 0.09 },
  highlands: { bow: 0.21, longbow: 0.28, rifle: 0.52 },
  mine: { bow: 0.3, longbow: 0.38, rifle: 0.55 }, // walls, pillars and tunnel bends (measure with --los)
};
export const terrainFactor = (ground, weaponId) => TERRAIN_BASE - BLOCK_COST * (LOS_BLOCKED[ground]?.[weaponId] ?? 0.15);
const LOS_BANDS = { bow: [7, 11], longbow: [10, 14], rifle: [16, 22] };
const BOUNDS = { minX: -400, maxX: 400, minZ: -400, maxZ: 400 };
const XP_CLEAN = 1.25; // main.js pickUpBundle

// Selling: where each ground's game goes and the round trip there. Hugo's lodge stands in the woods (full price);
// everywhere else the local kiosk (KIOSK_RATE) is closer than the village.
export const GROUND_SALE = {
  woods: { rate: 1, rt: 30 },
  heath: { rate: C.KIOSK_RATE, rt: 55 },
  marsh: { rate: C.KIOSK_RATE, rt: 55 },
  highlands: { rate: C.KIOSK_RATE, rt: 45 },
  mine: { rate: 1, rt: 100 }, // out of the mine, down the mountain road to the Hunter's Lodge
  // Habitats outside the grounds (informational rows): the nearest kiosk or the village.
  lake: { rate: C.KIOSK_RATE, rt: 45 },
  shore: { rate: C.KIOSK_RATE, rt: 45 },
  coast: { rate: C.KIOSK_RATE, rt: 40 },
  mountain: { rate: C.KIOSK_RATE, rt: 50 },
};
const SELL_UI_S = 15;

const WIND = { dx: 1, dz: 0 }; // the wind blows toward +x

/** A hunt on a ground, and where the hunter starts. The Old Mine is a room of its own with spawn points, rock and still air (as in main.js makeMineHunt);
 * its walls are not simulated for the hunter's walk, which LOS_BLOCKED.mine and the terrain factor pay for. */
function newHunt(rng, ground, species, bucket, groundTuning) {
  if (ground !== "mine") return { hunt: createHunt(rng, { bounds: BOUNDS, species, tuning: C.HUNT_TUNING, bucket, groundTuning }), start: { x: 0, z: 0 } };
  const mp = minePlaces();
  const hunt = createHunt(rng, {
    bounds: WORLD.mine, isWalkable: mp.landOk, groundAt: mineGroundAt, placeAt: mp.placeAt, swimOk: mp.swimOk, wetAt: mp.wetAt, shoreOf: mp.shoreOf, groundTuning,
    species, tuning: { ...C.HUNT_TUNING, roost: { x: MINE.cx + ROOST.x, z: MINE.cz + ROOST.z } }, obstacles: minePillars(), bucket,
    solidAt: mineSolid, sightClear: mineSightClear, spawnPoints: mineSpawnPoints(),
  });
  return { hunt, start: { x: MINE.cx, z: MINE.cz - 2 } };
}
const MINE_WIND = { dx: 0, dz: 0, speed: 0 };
const gauss = rng => Math.sqrt(-2 * Math.log(1 - rng.next())) * Math.cos(2 * Math.PI * rng.next());

/** Play `minutes` of hunting on a ground with a weapon. Returns per-minute rates and shot stats. */
export function huntRun(ground, weaponId, { minutes = MINUTES, seed = 11, capacity = 14, legends = false } = {}) {
  const weapon = C.WEAPONS[weaponId];
  // A ground's species, or a habitat's (their weights are scaled by habitatMult there, as in the director).
  const species = Object.fromEntries(C.GAME_SPECIES.filter(sp => (sp.grounds.includes(ground) || sp.habitats?.includes(ground)) && (legends || !sp.legend))
    .map(sp => [sp.id, sp.grounds.includes(ground) || sp.habitatMult === undefined ? sp : { ...sp, weights: Object.fromEntries(Object.entries(sp.weights).map(([k, w]) => [k, w * sp.habitatMult])) }]));
  const rng = createRng(seed), aimRng = createRng(seed * 7 + 1);
  const groundTuning = Object.fromEntries(C.HUNT_GROUNDS.filter(g => g.tuning).map(g => [g.id, g.tuning]));
  const { hunt, start } = newHunt(rng, ground, species, "dawn", groundTuning);
  if (C.GROUND_NAMES[ground]) hunt.ground = ground; // habitats (lake, shore...) have no ground
  const me = { ...start };
  let t = 0, coins = 0, xp = 0, kills = 0, clean = 0, walkS = 0;
  let aim = 0, reload = 0, target = null, last = new Map();
  const total = minutes * 60;
  while (t < total) {
    hunt.setBucket(TIME_BUCKETS[Math.floor(t / (total / 4))] ?? "night"); // a quarter of the time in each part of the day
    reload = Math.max(0, reload - DT);
    // Pick the nearest animal worth going after: grazing or alert ones, or a wounded one still in reach.
    const live = hunt.animals.filter(a => a.state !== "down" && !a.flying);
    if (!target || !live.includes(target) || (target.state === "flee" && !target.limp)) {
      target = live.filter(a => a.state !== "flee" || a.limp).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0] ?? null;
      aim = 0;
    }
    let moving = false, sneak = true;
    if (target) {
      const d = Math.hypot(target.x - me.x, target.z - me.z);
      const notice = target.sp.alertRadius * 0.7 * hunt.effects.notice;
      const chasing = target.limp;
      // Shooting distance: a little inside its notice radius is too close, so stop just outside it, or at the weapon's
      // comfortable range when the animal is warier than that.
      // Skittish animals bolt the moment they notice you: take the long shot from outside their radius instead.
      const want = chasing ? weapon.range * 0.8 : target.sp.skittish ? notice * 1.04 : Math.max(4, Math.min(weapon.range * 0.9, notice * 0.92));
      const alert = target.state === "alert";
      // An alert animal farther than 0.85x its notice radius calms down again: freeze and wait. Closer, it will bolt,
      // so shoot as soon as the aim allows.
      const bolting = alert && d < notice * 0.85;
      if (!alert && d > want) {
        const step = (chasing ? WALK : SNEAK) * DT;
        // Come in from downwind: the wind carries your scent to an animal that is downwind of you (WIND below).
        let gx = target.x, gz = target.z;
        const side = ((me.x - target.x) * WIND.dx + (me.z - target.z) * WIND.dz) / d;
        if (!chasing && side < 0.3 && d > want * 1.2) { gx += WIND.dx * want * 0.9; gz += WIND.dz * want * 0.9; }
        const gd = Math.hypot(gx - me.x, gz - me.z) || 1;
        me.x += (gx - me.x) / gd * step; me.z += (gz - me.z) / gd * step;
        moving = true; sneak = !chasing; aim = 0; walkS += DT;
      } else if (d <= Math.max(weapon.range * 1.05, want + 0.5)) {
        aim += DT; // standing still steadies the aim, also while it stares
        const need = chasing ? weapon.aimTime * 0.5 : bolting ? Math.min(weapon.aimTime, target.timer * 0.8) : weapon.aimTime * 1.05;
        if ((!alert || bolting) && aim >= need && reload <= 0) {
          const v = animalZone(target, "vital", hunt.effects.vital);
          const prev = last.get(target.id) ?? { x: target.x, z: target.z };
          const vx = (target.x - prev.x) / DT, vz = (target.z - prev.z) / DT, flight = d / weapon.speed;
          const err = 0.07 + 0.012 * d; // a human's hand and judgement of the lead
          hunt.fire(weapon, { from: { ...me }, target: { x: v.x + vx * flight + gauss(aimRng) * err, z: v.z + vz * flight + gauss(aimRng) * err }, aimTime: aim, moving: false });
          reload = weapon.reload; aim = 0;
        }
      }
    }
    for (const a of hunt.animals) last.set(a.id, { x: a.x, z: a.z });
    hunt.update(DT, { player: { x: me.x, z: me.z, moving, sneak, facing: target ? Math.atan2(target.x - me.x, target.z - me.z) : 0, flashlight: ground === "mine" }, wind: ground === "mine" ? MINE_WIND : { ...WIND, speed: 0.6 } });
    t += DT;
    for (const e of hunt.events) {
      if (e.type !== "down") continue;
      const sp = C.GAME_BY_ID[e.speciesId], mid = (sp.weightKg[0] + sp.weightKg[1]) / 2;
      const walk = Math.hypot(e.x - me.x, e.z - me.z) / WALK + PICKUP_S;
      me.x = e.x; me.z = e.z; t += walk; walkS += walk;
      kills++; if (e.quality === "clean") clean++;
      coins += expectedGameValue(e.speciesId, e.quality, mid);
      xp += sp.xp * (e.quality === "clean" ? XP_CLEAN : 1);
    }
  }
  // Selling: a trip per full bag, at the ground's rate.
  const sale = GROUND_SALE[ground];
  const sellS = kills / capacity * (SELL_UI_S + sale.rt);
  const mins = (t + sellS) / 60 / terrainFactor(ground, weaponId);
  const s = hunt.stats;
  return {
    killsPerMin: kills / mins, coinsPerMin: coins * sale.rate / mins, xpPerMin: xp / mins, coinsPerKill: kills ? coins * sale.rate / kills : 0,
    clean: kills ? clean / kills : 0, hitRate: s.shots ? s.hits / s.shots : 0, shots: s.shots,
  };
}

/**
 * How much game a walker sees: crosses a ground at walking pace (no sneaking, no shooting, turning a little every 20 s)
 * for `minutes` and counts the time an animal is within the view radius (18 u, about the screen), animals met per minute,
 * species seen and the time to the first sighting. Targets: woods, heath and marsh an animal on screen 30-40% of the time
 * and a first sighting in under 40 s; the highlands 10-20% and under 2 minutes.
 */
export function walkerSightings(ground, bucket, seed, { minutes = 60, view = 18 } = {}) {
  const species = Object.fromEntries(C.GAME_SPECIES.filter(sp => sp.grounds.includes(ground) && !sp.legend).map(sp => [sp.id, sp]));
  const groundTuning = Object.fromEntries(C.HUNT_GROUNDS.filter(g => g.tuning).map(g => [g.id, g.tuning]));
  const rng = createRng(seed), dirRng = createRng(seed + 5);
  const { hunt, start } = newHunt(rng, ground, species, bucket, groundTuning);
  hunt.ground = ground;
  const me = { ...start };
  const mine = ground === "mine", path = mine ? [[0, -2], [-14, -3], [-30, -5], [-40, -9], [-30, -5], [-14, -3], [0, -2], [14, -1], [28, -1], [36, 2], [28, -1], [14, -1]].map(([x, z]) => ({ x: MINE.cx + x, z: MINE.cz + z })) : null;
  let leg = 0;
  let ang = 0, t = 0, visT = 0, firstSeen = null;
  const seen = new Set(), kinds = new Set();
  while (t < minutes * 60) {
    if (mine) { // a walker tours the chambers along the tunnels (the room is small, so it loops)
      const g = path[leg % path.length], d = Math.hypot(g.x - me.x, g.z - me.z);
      if (d < 1) leg++; else { me.x += (g.x - me.x) / d * WALK * DT; me.z += (g.z - me.z) / d * WALK * DT; ang = Math.atan2(g.x - me.x, g.z - me.z); }
    } else {
      if (Math.floor(t / 20) !== Math.floor((t - DT) / 20)) ang += (dirRng.next() - 0.5) * 2;
      me.x = Math.max(-380, Math.min(380, me.x + Math.cos(ang) * WALK * DT)); me.z = Math.max(-380, Math.min(380, me.z + Math.sin(ang) * WALK * DT));
    }
    hunt.update(DT, { player: { x: me.x, z: me.z, moving: true, sneak: false, facing: mine ? ang : 0, flashlight: mine }, wind: mine ? MINE_WIND : { ...WIND, speed: 0.6 } });
    const vis = hunt.animals.filter(a => a.state !== "down" && Math.hypot(a.x - me.x, a.z - me.z) < view);
    if (vis.length) { visT += DT; firstSeen ??= t; }
    for (const a of vis) { seen.add(a); kinds.add(a.speciesId); }
    t += DT;
  }
  return { pct: visT / t * 100, perMin: seen.size / minutes, kinds: kinds.size, total: Object.keys(species).length, first: firstSeen ?? minutes * 60 };
}

/** Mean of several runs (seeds), field by field. */
const average = runs => Object.fromEntries(Object.keys(runs[0]).map(k => [k, runs.reduce((sum, r) => sum + r[k], 0) / runs.length]));

/** Fishing coins and XP per minute at a place with its reference tackle (no skills), on foot or by bike. */
export function fishingRate(loc, own = {}) {
  const state = createState(7);
  state.gear = gearAt(REFERENCE_TIER[loc]);
  const r = perCast(state, loc, own, "bot");
  return { coinsPerMin: r.value / r.secs * 60, xpPerMin: r.xp / r.secs * 60 };
}

// Which fishing stage each hunting setup belongs to: the bow comes with the Forest Lake permit, the longbow costs
// about what the Mountain Lake permit does, the rifle needs level 12 (around the boat and the truck).
export const STAGES = [
  { ground: "woods", weapon: "bow", vs: "river", capacity: 8, check: true, note: "bow: just after the Forest Lake permit" },
  { ground: "heath", weapon: "bow", vs: "forestRiver", capacity: 8, check: true },
  { ground: "marsh", weapon: "bow", vs: "forestRiver", capacity: 8, check: true },
  { ground: "heath", weapon: "longbow", vs: "sea", capacity: 14, check: true, note: "longbow: around the Mountain Lake and Sea Shore" },
  { ground: "marsh", weapon: "longbow", vs: "sea", capacity: 14, check: true },
  { ground: "highlands", weapon: "rifle", vs: "offshore", capacity: 14, check: true, note: "rifle: level 12, around the boat" },
  { ground: "mine", weapon: "longbow", vs: "sea", capacity: 14, check: true, note: "the Old Mine: dark, close quarters, a bow and a flashlight" },
  // Habitats outside the grounds (informational): small game at lakes, banks, the beach and the mountain rocks.
  { ground: "lake", weapon: "bow", vs: "forestLake", capacity: 8, note: "habitats outside the grounds, for comparison" },
  { ground: "shore", weapon: "bow", vs: "forestLake", capacity: 8 },
  { ground: "coast", weapon: "bow", vs: "sea", capacity: 8 },
  { ground: "mountain", weapon: "longbow", vs: "mountainLake", capacity: 14 },
  // Off-stage (informational): the early woods later on, the highlands without a rifle (meant to be poor), the rifle
  // on open heath (its noise empties the area for a minute after every shot).
  { ground: "woods", weapon: "longbow", vs: "mountainLake", capacity: 14, note: "off-stage, for comparison" },
  { ground: "mine", weapon: "bow", vs: "mountainLake", capacity: 8 },
  { ground: "highlands", weapon: "longbow", vs: "sea", capacity: 14, poor: true },
  { ground: "heath", weapon: "rifle", vs: "offshore", capacity: 14 },
];

/** Measure LOS_BLOCKED on the real map: random walkable shooter and target points of each ground. Slow (~1 min). */
export async function measureLos(samples = 600) {
  const terrain = await import("../js/game/terrain.js");
  const { isWalkable } = await import("../js/game/world.js");
  const { groundAt, fixedObstacles } = await import("../js/game/hunt.js");
  const { firstObstacle, shotHeight } = await import("../js/game/hunting.js");
  const obs = fixedObstacles(); // the same list main.js uses
  const rng = createRng(5), out = {};
  for (const g of C.HUNT_GROUNDS.map(h => h.id)) {
    const pts = [];
    for (let i = 0; pts.length < samples && i < 400000; i++) { const x = rng.range(-400, 400), z = rng.range(-400, 400); if (groundAt(x, z) === g && isWalkable(x, z, "land")) pts.push([x, z]); }
    out[g] = {};
    for (const [w, [lo, hi]] of Object.entries(LOS_BANDS)) {
      let n = 0, blocked = 0;
      for (const [ax, az] of pts) for (let k = 0; k < 6; k++) {
        const ang = rng.range(0, Math.PI * 2), d = rng.range(lo, hi), bx = ax + Math.cos(ang) * d, bz = az + Math.sin(ang) * d;
        if (groundAt(bx, bz) !== g || !isWalkable(bx, bz, "land")) continue;
        const near = obs.filter(o => { const m = 3 + (o.w !== undefined ? o.r : 0); return o.x > Math.min(ax, bx) - m && o.x < Math.max(ax, bx) + m && o.z > Math.min(az, bz) - m && o.z < Math.max(az, bz) + m; });
        const probe = { flight: d, dist: d };
        n++; if (firstObstacle(near, ax, az, bx, bz, u => shotHeight(probe, C.WEAPONS[w], u))) blocked++;
      }
      out[g][w] = n ? Math.round(blocked / n * 100) / 100 : 0;
    }
  }
  // The Old Mine: random walkable points of the cave, rock and pillars in between.
  const pillars = minePillars(), pts = [];
  for (let i = 0; pts.length < samples && i < 400000; i++) { const x = MINE.cx + rng.range(-62, 60), z = MINE.cz + rng.range(-28, 38); if (mineWalkable(x, z)) pts.push([x, z]); }
  out.mine = {};
  for (const [w, [lo, hi]] of Object.entries(LOS_BANDS)) {
    let n = 0, blocked = 0;
    for (const [ax, az] of pts) for (let k = 0; k < 6; k++) {
      const ang = rng.range(0, Math.PI * 2), d = rng.range(lo, hi), bx = ax + Math.cos(ang) * d, bz = az + Math.sin(ang) * d;
      if (!mineWalkable(bx, bz)) continue;
      const probe = { flight: d, dist: d };
      n++;
      let wall = false;
      for (let i = 1; i < 24 && !wall; i++) wall = mineSolid(ax + (bx - ax) * i / 24, az + (bz - az) * i / 24);
      if (wall || firstObstacle(pillars, ax, az, bx, bz, u => shotHeight(probe, C.WEAPONS[w], u))) blocked++;
    }
    out.mine[w] = n ? Math.round(blocked / n * 100) / 100 : 0;
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href && process.argv[2] === "--los") {
  const m = await measureLos();
  console.log("Blocked lines of fire per ground and weapon (measured | LOS_BLOCKED in this file):");
  for (const [g, row] of Object.entries(m)) console.log(g.padEnd(10), Object.entries(row).map(([w, v]) => `${w} ${(v * 100).toFixed(0)}% | ${((LOS_BLOCKED[g]?.[w] ?? 0) * 100).toFixed(0)}%`).join("   "));
  process.exit(0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href && process.argv[2] === "--sightings") {
  console.log("A walker (no sneaking, no shooting, 6.5 u/s, view radius 18 u) per ground and time of day, 3 x 60 sim min per row:");
  console.log("ground     time   on-screen%  animals/min  species seen/of  first sighting");
  for (const g of C.HUNT_GROUNDS.map(h => h.id)) for (const b of TIME_BUCKETS) {
    const rs = [1, 2, 3].map(seed => walkerSightings(g, b, seed));
    const avg = k => rs.reduce((sum, r) => sum + r[k], 0) / rs.length;
    console.log(`${g.padEnd(10)} ${b.padEnd(6)} ${avg("pct").toFixed(0).padStart(6)}%     ${avg("perMin").toFixed(2).padStart(6)}       ${avg("kinds").toFixed(1)}/${rs[0].total}         ${avg("first").toFixed(0)} s`);
  }
  process.exit(0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(`Hunting vs fishing per minute (3 x ${MINUTES} sim min per row, terrain factor ${TERRAIN_BASE} - ${BLOCK_COST} x blocked lines of fire, no skills).`);
  console.log("ground     weapon    kills/min  coins/kill  hit%  clean%   coins/min   XP/min  |  fishing at          coins/min   XP/min   ratio");
  let bad = 0, rifleCoins = Infinity;
  for (const st of STAGES) {
    if (st.note) console.log(`-- ${st.note}`);
    const h = average([11, 23, 37].map(seed => huntRun(st.ground, st.weapon, { capacity: st.capacity, seed })));
    const f = fishingRate(st.vs, st.weapon === "bow" ? {} : { bike: true });
    const ratio = h.coinsPerMin / f.coinsPerMin;
    if (st.weapon === "rifle" && st.check) rifleCoins = h.coinsPerMin;
    // Without a rifle the highlands stay clearly worse than with one (most animals notice you beyond a bow's reach).
    const flag = st.check ? (ratio < 0.7 || ratio > 1.3 ? "  <-- off" : "") : st.poor && h.coinsPerMin > 0.5 * rifleCoins ? "  <-- should be poor" : "";
    if (flag) bad++;
    console.log(`${st.ground.padEnd(10)} ${st.weapon.padEnd(8)} ${h.killsPerMin.toFixed(2).padStart(9)}  ${h.coinsPerKill.toFixed(0).padStart(10)}  ${(h.hitRate * 100).toFixed(0).padStart(4)}  ${(h.clean * 100).toFixed(0).padStart(6)}  ${h.coinsPerMin.toFixed(0).padStart(10)}  ${h.xpPerMin.toFixed(0).padStart(7)}  |  ${C.LOCATION_LABELS[st.vs].padEnd(16)} ${f.coinsPerMin.toFixed(0).padStart(9)}  ${f.xpPerMin.toFixed(0).padStart(7)}  ${ratio.toFixed(2).padStart(6)}${flag}`);
  }
  console.log("\nGame legends (once a day each, when their conditions hold): value at a clean kill");
  for (const sp of C.GAME_LEGENDS) console.log(`${sp.name.padEnd(16)} ${String(expectedGameValue(sp.id, "clean", (sp.weightKg[0] + sp.weightKg[1]) / 2)).padStart(6)} coins  ${sp.xp} XP`);
  console.log(bad ? `\n${bad} row(s) off target` : "\nEvery intended setup earns 0.7-1.3x of fishing at its stage; the highlands without a rifle stay poor.");
  process.exit(bad ? 1 : 0);
}
