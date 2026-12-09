// Villager day plans: determinism, variety, walkable ground, roads for cyclists, homes at night, weather.
// Usage: node tools/life-check.mjs [days]   (default 60)
import { applySite, makeCast } from "../js/game/life.js";
import { siteBucketOf } from "../js/game/lifeSites.js";
import { BUCKET_S, DAY_S, LIGHTS_OUT, NIGHTFALL, dayWeathers, planActor, scheduledPose } from "../js/game/lifePlan.js";
import { MAP } from "../js/game/map.js";
import { isLandWalkable, roadEdgeAt } from "../js/game/terrain.js";

const DAYS = Number(process.argv[2]) || 60;
const STEP = 3;
const SEEDS = [12345, 987654321];
let failures = 0;
const fail = message => { failures++; if (failures <= 40) console.log(`FAIL ${message}`); };

// A route may graze the corner of a blocked 0.5 m cell, so a point counts as standing on land when it, or a spot
// 8 cm beside it, is walkable. Anything deeper in a blocked cell fails.
const solid = (x, z) => [[0, 0], [0.08, 0], [-0.08, 0], [0, 0.08], [0, -0.08]].some(([dx, dz]) => isLandWalkable(x + dx, z + dz));
const buildings = MAP.buildings.filter(b => b.kind !== "pier");
function insideBuilding(x, z) {
  for (const b of buildings) {
    const dx = x - b.x, dz = z - b.z, c = Math.cos(b.ry ?? 0), s = Math.sin(b.ry ?? 0);
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    if (Math.abs(lx) < b.w / 2 - 0.05 && Math.abs(lz) < b.d / 2 - 0.05) return b.id;
  }
  return null;
}

/** Sample one actor's whole day: a flat array of [t, x, z, visible, moving] rounded to millimetres, plus the pose list. */
function sampleDay(actor) {
  const out = [];
  const pose = {};
  for (let t = 0; t < DAY_S; t += STEP) {
    const visible = scheduledPose(actor, t, pose);
    out.push(visible ? `${t}:${pose.x.toFixed(3)},${pose.z.toFixed(3)},${pose.facing.toFixed(2)},${pose.activity}` : `${t}:-`);
  }
  return out;
}

const routesOf = new Set();
const innCrowd = { clear: [0, 0], wet: [0, 0] };
const stats = { places: {}, outdoor: { clear: [0, 0], fog: [0, 0], rain: [0, 0], storm: [0, 0] }, outings: {}, talk: 0, gatherSecs: 0 };
const pose = {};
const hashOf = list => { let h = 0; for (const line of list) for (let i = 0; i < line.length; i++) h = (Math.imul(h, 31) + line.charCodeAt(i)) | 0; return h; };

for (const seed of SEEDS) {
  const actors = makeCast(seed);
  const dayHashes = new Map(actors.map(a => [a.id, []]));
  const placeSets = new Map(actors.map(a => [a.id, new Set()]));
  const t0 = performance.now();
  for (let day = 1; day <= DAYS; day++) {
    const weathers = dayWeathers(seed, day);
    for (const actor of actors) {
      planActor(actor, day, seed, weathers, actors);
      const plan = actor.plan;
      for (const seg of plan.segs) {
        if (!(seg.t1 >= seg.t0) || !Number.isFinite(seg.t0) || !Number.isFinite(seg.t1)) fail(`${actor.id} day ${day}: bad segment times`);
        placeSets.get(actor.id).add(seg.place.replace(":in", ""));
      }
      for (let i = 1; i < plan.segs.length; i++) if (Math.abs(plan.segs[i].t0 - plan.segs[i - 1].t1) > 1e-6) { fail(`${actor.id} day ${day}: gap in plan at ${plan.segs[i].t0}`); break; }
      // Determinism: planning the same day again (from scratch) samples identically.
      const first = sampleDay(actor);
      planActor(actor, day, seed, weathers, actors);
      const second = sampleDay(actor);
      if (hashOf(first) !== hashOf(second)) fail(`${actor.id} day ${day}: plan is not deterministic`);
      dayHashes.get(actor.id).push(hashOf(first));
      if (actor.role.vehicle) for (const seg of plan.segs) if (seg.route) routesOf.add(`${day}:${seg.route.legs[0].from.x.toFixed(0)},${seg.route.legs[0].from.z.toFixed(0)}>${seg.route.end.x.toFixed(0)},${seg.route.end.z.toFixed(0)}`);
      let visibleSecs = 0, lastVisible = null;
      for (let t = 0; t < DAY_S; t += STEP) {
        const visible = scheduledPose(actor, t, pose);
        const bucket = Math.floor(t / BUCKET_S);
        if (visible) {
          visibleSecs += STEP;
          if (!Number.isFinite(pose.x) || !Number.isFinite(pose.z) || !Number.isFinite(pose.facing)) { fail(`${actor.id} day ${day} t=${t}: NaN pose`); continue; }
          if (!solid(pose.x, pose.z)) fail(`${actor.id} day ${day} t=${t}: off walkable land at ${pose.x.toFixed(2)},${pose.z.toFixed(2)}`);
          const inside = insideBuilding(pose.x, pose.z);
          if (inside) fail(`${actor.id} day ${day} t=${t}: inside building ${inside}`);
          if (actor.role.vehicle && roadEdgeAt(pose.x, pose.z) > 1.2) fail(`${actor.id} day ${day} t=${t}: cyclist off the road (${roadEdgeAt(pose.x, pose.z).toFixed(2)})`);
          if (lastVisible && Math.hypot(pose.x - lastVisible.x, pose.z - lastVisible.z) > (actor.role.vehicle ? 8 : 4) * STEP) fail(`${actor.id} day ${day} t=${t}: jumped ${Math.hypot(pose.x - lastVisible.x, pose.z - lastVisible.z).toFixed(1)}m`);
          lastVisible = { x: pose.x, z: pose.z };
          if (pose.activity === "talk") stats.talk += STEP;
        } else lastVisible = null;
        if (actor.homed && t >= LIGHTS_OUT && visible) fail(`${actor.id} day ${day}: still out at ${t}`);
        if (!actor.homed && t >= NIGHTFALL && visible) fail(`${actor.id} day ${day}: visitor still out at ${t}`);
        if (actor.homed && t < 3 && visible) fail(`${actor.id} day ${day}: out at midnight`);
        // Outdoor time by weather of the slot, only for the daytime slots (dawn to dusk).
        if (bucket < 3 && actor.homed) {
          const w = weathers[bucket];
          stats.outdoor[w][0] += visible ? STEP : 0;
          stats.outdoor[w][1] += STEP;
        }
      }
      if (actor.homed && visibleSecs < 120) fail(`${actor.id} day ${day}: only ${visibleSecs}s outdoors`);
    }
    // The inn fills up at dusk (people in the yard and inside), more so when it rains.
    const crowd = actors.filter(a => { const seg = a.plan.segs.find(x => x.t0 <= 900 && 900 < x.t1); return seg && seg.place.startsWith("inn"); }).length;
    const slot = weathers[2] === "rain" || weathers[2] === "storm" ? innCrowd.wet : innCrowd.clear;
    slot[0] += crowd;
    slot[1]++;
  }
  // Variety: nobody does the exact same day three days in a row.
  for (const actor of actors) {
    const h = dayHashes.get(actor.id);
    for (let i = 2; i < h.length; i++) if (h[i] === h[i - 1] && h[i] === h[i - 2]) { fail(`${actor.id}: identical day ${i - 1}..${i + 1}`); break; }
    stats.places[`${seed}:${actor.id}`] = placeSets.get(actor.id).size;
  }
  console.log(`seed ${seed}: ${DAYS} days x ${actors.length} villagers planned and sampled in ${((performance.now() - t0) / 1000).toFixed(1)}s`);

  // The pure-function property across a "reload": a fresh cast planning only day 9 matches a cast that planned days 1..9.
  const fresh = makeCast(seed);
  const target = 9;
  for (const [i, actor] of actors.entries()) {
    planActor(actor, target, seed, dayWeathers(seed, target), actors);
    planActor(fresh[i], target, seed, dayWeathers(seed, target), fresh);
    if (hashOf(sampleDay(actor)) !== hashOf(sampleDay(fresh[i]))) fail(`${actor.id}: reload differs on day ${target}`);
  }
}

// --- Restoration sites: nobody stands on a deck that is not built yet, on the islet before its bridge, or on the skerry ---------
{
  const { PROJECTS, PROJECT_BY_ID } = await import("../js/game/content.js");
  const { archRects, pierRects, projectDecks, stageOf } = await import("../js/game/projects.js");
  const { deckAt, islandAt, setExtraDecks } = await import("../js/game/terrain.js");
  const { onSkerry } = await import("../js/game/lighthouse.js");
  const fullDecks = PROJECTS.filter(p => p.deck).flatMap(p => (p.deck.kind === "arch" ? archRects : pierRects)(p.deck));
  const onRect = (r, x, z) => {
    const dx = x - r.x, dz = z - r.z, c = Math.cos(r.ry), s = Math.sin(r.ry);
    return Math.abs(dx * c - dz * s) < r.w / 2 && Math.abs(dx * s + dz * c) < r.d / 2;
  };
  // A state for each visible stage (0 = untouched, 2 = half the deck, last = finished) of a project.
  const stateAt = (id, wanted) => {
    const p = PROJECT_BY_ID[id], last = p.stages.length + 1, done = wanted >= last;
    return { paid: done || wanted >= 2 ? p.coins : 0, handed: done ? p.reqs.flatMap(r => Array(r.count).fill(r.id)) : [], stage: 0, done };
  };
  let posed = 0, onBank = 0;
  for (const stage of [0, 2, 3]) {
    const state = { projects: { forestPier: stateAt("forestPier", stage), islandBridge: stateAt("islandBridge", stage), lighthouse: stateAt("lighthouse", stage + 1), oldMine: stateAt("oldMine", stage) } };
    for (const id of ["forestPier", "islandBridge"]) if (stageOf(state, id) !== stage) fail(`site test: ${id} should be at stage ${stage}, got ${stageOf(state, id)}`);
    const bridgeDone = stage === 3;
    setExtraDecks(projectDecks(state));
    for (const seed of SEEDS) {
      const actors = makeCast(seed);
      for (const day of [1, 2, 3, 4, 5, 6]) {
        const weathers = dayWeathers(seed, day);
        for (const actor of actors) {
          // life.js applies the site spot of the project's stage before planning; do the same here.
          applySite(actor, siteBucketOf(state, actor.id));
          planActor(actor, day, seed, weathers, actors);
          for (let t = 0; t < DAY_S; t += STEP) {
            if (!scheduledPose(actor, t, pose)) continue;
            posed++;
            const where = `${actor.id} stage ${stage} day ${day} t=${t} at ${pose.x.toFixed(1)},${pose.z.toFixed(1)}`;
            if (!solid(pose.x, pose.z)) fail(`${where}: off walkable land`);
            if (!pose.moving && !deckAt(pose.x, pose.z, -0.3) && fullDecks.some(r => onRect(r, pose.x, pose.z))) fail(`${where}: on an unbuilt deck`);
            if (!bridgeDone && islandAt(pose.x, pose.z)) fail(`${where}: on Tern Isle before its bridge`);
            if (onSkerry(pose.x, pose.z)) fail(`${where}: on the lighthouse skerry`);
            if (actor.id === "edda" && actor.plan.segs.length) {
              const deck = deckAt(pose.x, pose.z, -0.3)?.id ?? "";
              if (stage === 0 && deck.startsWith("lakePier")) fail(`${where}: Edda on the pier before it exists`);
              if (stage > 0 && pose.activity === "fish") { onBank += deck.startsWith("lakePier") ? 1 : 0; if (!deck.startsWith("lakePier") && stage === 3) fail(`${where}: Edda should fish from the finished pier`); }
            }
          }
        }
      }
    }
  }
  setExtraDecks([]);
  console.log(`site check: ${posed} poses over 3 stages x ${SEEDS.length} seeds, none on an unbuilt deck, Tern Isle or the skerry (Edda on the built deck: ${onBank} samples)`);
}

// --- Summary -------------------------------------------------------------------------------------------------
const rows = Object.entries(stats.places).filter(([key]) => key.startsWith(`${SEEDS[0]}:`)).map(([key, n]) => `${key.split(":")[1]}=${n}`);
console.log(`distinct places per villager over ${DAYS} days: ${rows.join(" ")}`);
const pct = ([a, b]) => (b ? `${Math.round(100 * a / b)}%` : "n/a");
console.log(`residents outdoors (dawn..dusk) by weather: clear ${pct(stats.outdoor.clear)}, fog ${pct(stats.outdoor.fog)}, rain ${pct(stats.outdoor.rain)}, storm ${pct(stats.outdoor.storm)}`);
console.log(`villagers at the inn at 18:00 on average: clear dusk ${(innCrowd.clear[0] / Math.max(1, innCrowd.clear[1])).toFixed(1)}, wet dusk ${(innCrowd.wet[0] / Math.max(1, innCrowd.wet[1])).toFixed(1)}`);
console.log(`distinct cyclist rides over ${DAYS} days (2 seeds): ${routesOf.size}`);
console.log(`time spent talking (all villagers, both seeds): ${Math.round(stats.talk / 60)} min`);
if (stats.outdoor.storm[1] && stats.outdoor.storm[0] / stats.outdoor.storm[1] > stats.outdoor.clear[0] / stats.outdoor.clear[1] - 0.15) fail("storms should keep clearly more residents indoors than clear weather");
if (stats.outdoor.rain[1] && stats.outdoor.rain[0] / stats.outdoor.rain[1] > stats.outdoor.clear[0] / stats.outdoor.clear[1] - 0.1) fail("rain should keep more residents indoors than clear weather");
if (failures) { console.log(`${failures} failures`); process.exit(1); }
console.log("life-check OK");
