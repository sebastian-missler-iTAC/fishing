// Villager day plans: determinism, variety, walkable ground, roads for cyclists, homes at night, weather.
// Usage: node tools/life-check.mjs [days]   (default 60; the 0.25 s motion check samples the first 8 days)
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
      if (actor.homed && visibleSecs < 60) fail(`${actor.id} day ${day}: only ${visibleSecs}s outdoors`);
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

// --- Motion quality: fine time steps, speed caps, jumps, turning, lanes, Wren's tour ---------------------------------------
// Samples every villager every 0.25 s of game time over several days. The raw schedule must never move faster than the cap or jump,
// and the pose the game draws (follow() in life.js: speed-capped, turn-limited) must stay inside the same limits at any frame rate.
{
  const { follow, WALK_CAP, RIDE_CAP } = await import("../js/game/life.js");
  const { createGuideWalker, GUIDE_HURRY, GUIDE_UNSEEN_SPEED, GUIDE_VISIBLE } = await import("../js/game/guideWalk.js");
  const { GUIDE_HOME, TUTORIAL_STEPS } = await import("../js/game/tutorial.js");
  const FINE = 0.25, FINE_DAYS = Math.min(DAYS, 8), EPS = 0.02;
  const TURN_WALK = 6, TURN_RIDE = 3.2; // rad/s, as in life.js
  const m = { rawSpeed: 0, rawJump: 0, rawTurn: 0, sharpTurns: 0, drawnSpeed: 0, drawnTurn: 0, samples: 0, appear: 0, cycleNearEdge: 0, cycleMoving: 0, cycleOff: 0, minCycleEdge: 9, wanderMax: 0 };
  const dad = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const nearCobbleEdge = (x, z, facing, moving) => {
    const cx = Math.abs(x), cz = Math.abs(z), cheb = Math.max(cx, cz);
    if (cheb > 12 || Math.abs(cheb - 9) > 0.6) return false;
    if (!moving) return true;
    // Riding along the stone: the heading is parallel to the edge it is closest to.
    const along = cx > cz ? Math.abs(Math.cos(facing)) : Math.abs(Math.sin(facing)); // |dz| share for the x edges, |dx| for the z edges
    return along > 0.9;
  };
  for (const seed of SEEDS) {
    const actors = makeCast(seed);
    for (let day = 1; day <= FINE_DAYS; day++) {
      const weathers = dayWeathers(seed, day);
      for (const actor of actors) {
        planActor(actor, day, seed, weathers, actors);
        const cycling = Boolean(actor.role.vehicle);
        const cap = cycling ? RIDE_CAP : WALK_CAP, turnCap = cycling ? TURN_RIDE : TURN_WALK;
        const raw = {}, drawn = {};
        const sim = { shown: null };
        let last = null, lastDrawn = null;
        for (let t = 0; t < DAY_S; t += FINE) {
          if (!scheduledPose(actor, t, raw)) { last = lastDrawn = null; sim.shown = null; continue; }
          m.samples++;
          const here = { x: raw.x, z: raw.z, facing: raw.facing, moving: raw.moving, activity: raw.activity, speed: raw.pace };
          if (last) {
            const d = Math.hypot(here.x - last.x, here.z - last.z);
            m.rawSpeed = Math.max(m.rawSpeed, d / FINE);
            m.rawJump = Math.max(m.rawJump, d);
            if (d / FINE > cap + EPS) fail(`${actor.id} day ${day} t=${t}: scheduled speed ${(d / FINE).toFixed(2)} u/s (cap ${cap})`);
            if (here.moving && last.moving) {
              const turn = dad(here.facing, last.facing) / FINE;
              m.rawTurn = Math.max(m.rawTurn, turn);
              if (dad(here.facing, last.facing) > 0.9) m.sharpTurns++;
            }
          } else m.appear++;
          const out = follow(sim, here, FINE, cycling);
          if (lastDrawn) {
            const d = Math.hypot(out.x - lastDrawn.x, out.z - lastDrawn.z), turn = dad(out.facing, lastDrawn.facing) / FINE;
            m.drawnSpeed = Math.max(m.drawnSpeed, d / FINE);
            m.drawnTurn = Math.max(m.drawnTurn, turn);
            if (d / FINE > cap + EPS) fail(`${actor.id} day ${day} t=${t}: drawn speed ${(d / FINE).toFixed(2)} u/s`);
            if (turn > turnCap + EPS) fail(`${actor.id} day ${day} t=${t}: drawn turn ${turn.toFixed(2)} rad/s`);
          }
          if (!solid(out.x, out.z)) fail(`${actor.id} day ${day} t=${t}: drawn pose off walkable land at ${out.x.toFixed(2)},${out.z.toFixed(2)}`);
          if (cycling) {
            const edge = roadEdgeAt(raw.x, raw.z);
            m.minCycleEdge = Math.min(m.minCycleEdge, -edge);
            if (raw.moving) m.cycleMoving++;
            if (edge > -0.45) { m.cycleOff++; if (m.cycleOff <= 5) fail(`${actor.id} day ${day} t=${t}: rider on the road edge (${(-edge).toFixed(2)} inside) at ${raw.x.toFixed(1)},${raw.z.toFixed(1)}`); }
            if (nearCobbleEdge(raw.x, raw.z, raw.facing, raw.moving)) { m.cycleNearEdge++; if (m.cycleNearEdge <= 5) fail(`${actor.id} day ${day} t=${t}: rider on the plaza's stone edge at ${raw.x.toFixed(1)},${raw.z.toFixed(1)}`); }
          }
          last = here;
          lastDrawn = out;
        }
      }
    }
  }
  console.log(`motion: ${m.samples} samples at ${FINE}s over ${FINE_DAYS} days x ${SEEDS.length} seeds; scheduled max ${m.rawSpeed.toFixed(2)} u/s, biggest step ${m.rawJump.toFixed(2)} m, raw turn up to ${m.rawTurn.toFixed(1)} rad/s (${m.sharpTurns} sharp), drawn max ${m.drawnSpeed.toFixed(2)} u/s, drawn turn up to ${m.drawnTurn.toFixed(1)} rad/s`);
  console.log(`cyclists: ${m.cycleMoving} riding samples, min distance inside the road edge ${m.minCycleEdge.toFixed(2)}, ${m.cycleNearEdge} on the stone edge, ${m.cycleOff} on the road edge`);

  // Wren's tour: every stop to the next with the player trailing, waiting at the stop, and far away, at 30 fps.
  const stops = [GUIDE_HOME, ...TUTORIAL_STEPS.map(s => s.guide), GUIDE_HOME];
  const w = { speed: 0, turn: 0, steps: 0, hurriedNear: 0 };
  const trips = [];
  for (let i = 0; i + 1 < stops.length; i++) trips.push([stops[i], stops[i + 1]]);
  trips.push([stops[3], stops[9]], [stops[9], stops[2]], [stops[5], stops[1]]);
  for (const [from, to] of trips) {
    if (from.x === to.x && from.z === to.z) continue;
    for (const mode of ["trailing", "waiting", "far"]) {
      const walker = createGuideWalker();
      walker.place(from.x, from.z, from.facing);
      walker.retarget(to);
      const player = mode === "far" ? { x: from.x + 120, z: from.z } : mode === "waiting" ? { x: to.x, z: to.z } : { x: from.x - 3, z: from.z };
      let prev = { x: walker.x, z: walker.z, facing: walker.facing };
      let t = 0, arrived = false;
      for (; t < 900 && !arrived; t += 1 / 30) {
        const dist = Math.hypot(player.x - walker.x, player.z - walker.z);
        const leading = Math.hypot(player.x - to.x, player.z - to.z) < Math.hypot(walker.x - to.x, walker.z - to.z) ? false : true;
        arrived = !walker.step(1 / 30, dist, leading, to);
        const v = Math.hypot(walker.x - prev.x, walker.z - prev.z) * 30, turn = dad(walker.facing, prev.facing) * 30;
        w.steps++;
        w.speed = Math.max(w.speed, dist <= GUIDE_VISIBLE ? v : 0);
        w.turn = Math.max(w.turn, turn);
        if (dist <= GUIDE_VISIBLE && v > GUIDE_HURRY + EPS) fail(`Wren ${mode} ${from.x},${from.z}>${to.x},${to.z}: ${v.toFixed(2)} u/s in view`);
        if (v > GUIDE_UNSEEN_SPEED + EPS) fail(`Wren ${mode}: ${v.toFixed(2)} u/s even unseen`);
        if (turn > 6.5) fail(`Wren ${mode}: turns ${turn.toFixed(1)} rad/s`);
        if (!solid(walker.x, walker.z)) fail(`Wren ${mode} ${from.x},${from.z}>${to.x},${to.z}: off walkable land at ${walker.x.toFixed(2)},${walker.z.toFixed(2)}`);
        if (insideBuilding(walker.x, walker.z)) fail(`Wren ${mode}: inside building ${insideBuilding(walker.x, walker.z)}`);
        prev = { x: walker.x, z: walker.z, facing: walker.facing };
        if (mode === "waiting" && t > 0) player.x = to.x;
      }
      if (!arrived) fail(`Wren ${mode} ${from.x},${from.z}>${to.x},${to.z}: never arrived`);
      else if (Math.hypot(walker.x - to.x, walker.z - to.z) > 0.5) fail(`Wren ended ${Math.hypot(walker.x - to.x, walker.z - to.z).toFixed(2)} from her stand`);
    }
  }
  console.log(`Wren: ${trips.length} tour walks x 3 modes, ${w.steps} frames, max speed in view ${w.speed.toFixed(2)} u/s (limit ${GUIDE_HURRY}), turn up to ${w.turn.toFixed(1)} rad/s`);
}

// --- Crowd: nobody walks through anybody, the roads have lanes, nobody stands around all day ---------------------------------------
// The whole cast every 0.25 s over several days: the scheduled poses (raw), then what the game draws (follow() plus the separation pass
// of lifeSeparation.js). Overlap = two bodies closer than 0.7 u; a planned gathering stands at a normal distance, so it is no exception.
{
  const { follow } = await import("../js/game/life.js");
  const { separate, SEP_RATE } = await import("../js/game/lifeSeparation.js");
  const { laneOffset } = await import("../js/game/lifeRoutes.js");
  const { NPCS, NPC_RADIUS } = await import("../js/game/world.js");
  const FINE = 0.25, CROWD_DAYS = Math.min(DAYS, 4), OVERLAP = 0.7;
  const c = { frames: 0, pairSamples: 0, rawOverlap: 0, drawnOverlap: 0, keeperOverlap: 0, maxDrawnSpeed: 0, maxSep: 0, offGround: 0, worst: 9 };
  const laneStats = { n: 0, sum: 0, sumSq: 0, right: 0, laned: 0, routes: 0 };
  const idleStats = new Map();
  for (const seed of SEEDS) {
    const actors = makeCast(seed);
    for (let day = 1; day <= DAYS; day++) {
      const weathers = dayWeathers(seed, day);
      for (const actor of actors) planActor(actor, day, seed, weathers, actors);
      for (const actor of actors) for (const seg of actor.plan.segs) if (seg.route && !actor.role.vehicle && seg.route.length > 8) { laneStats.routes++; if (seg.lane) { laneStats.laned++; if ((seg.lane.side ?? 0) < -0.1) laneStats.right++; } }
      // Idle: standing still doing nothing (not a job, not a planned conversation, not indoors) in the daytime.
      for (const actor of actors) {
        if (!actor.homed) continue;
        const e = idleStats.get(actor.id) ?? { idle: 0, day: 0 };
        for (const seg of actor.plan.segs) {
          const from = Math.min(seg.t0, NIGHTFALL), to = Math.min(seg.t1, NIGHTFALL);
          if (to > from && !seg.route && !seg.hidden && !seg.gather && seg.activity === "idle") e.idle += to - from;
        }
        e.day += NIGHTFALL;
        idleStats.set(actor.id, e);
      }
      if (day > CROWD_DAYS) continue;
      const raw = actors.map(() => ({}));
      const sims = actors.map(actor => ({ actor, shown: null, sep: { x: 0, z: 0 }, last: null }));
      for (let t = 0; t < DAY_S; t += FINE) {
        const items = [], rawSeen = [];
        for (let i = 0; i < actors.length; i++) {
          const sim = sims[i], actor = actors[i];
          if (!scheduledPose(actor, t, raw[i])) { sim.shown = null; sim.last = null; continue; }
          const cycling = Boolean(actor.role.vehicle);
          const out = follow(sim, { x: raw[i].x, z: raw[i].z, facing: raw[i].facing, moving: raw[i].moving, activity: raw[i].activity, speed: raw[i].pace }, FINE, cycling);
          items.push({ sim, x: out.x, z: out.z, facing: out.facing, rider: cycling, sep: sim.sep });
          rawSeen.push({ x: raw[i].x, z: raw[i].z });
          // Lane spread of walkers on a road: lateral offset from the route line.
          if (!cycling && raw[i].moving) {
            const seg = actor.plan.segs.find(s => s.t0 <= t && t < s.t1);
            if (seg?.lane && seg.route) {
              const span = seg.t1 - seg.t0, travelled = Math.min(seg.route.length, Math.max(0, (t - seg.t0) / span * seg.route.length));
              const o = laneOffset(seg.lane, travelled, seg.route.length);
              laneStats.n++; laneStats.sum += o; laneStats.sumSq += o * o;
            }
          }
        }
        separate(items, NPCS.map(n => ({ x: n.x, z: n.z, r: NPC_RADIUS })), FINE);
        c.frames++;
        for (const it of items) {
          const x = it.x + it.sep.x, z = it.z + it.sep.z, last = it.sim.last;
          c.maxSep = Math.max(c.maxSep, Math.hypot(it.sep.x, it.sep.z));
          if (!solid(x, z)) c.offGround++;
          if (last) c.maxDrawnSpeed = Math.max(c.maxDrawnSpeed, Math.hypot(x - last.x, z - last.z) / FINE - (it.rider ? 6.2 : 2.2));
          it.sim.last = { x, z };
          for (const n of NPCS) if (Math.hypot(x - n.x, z - n.z) < 0.5) c.keeperOverlap++;
        }
        for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
          c.pairSamples++;
          if (Math.hypot(rawSeen[i].x - rawSeen[j].x, rawSeen[i].z - rawSeen[j].z) < OVERLAP) c.rawOverlap++;
          const d = Math.hypot(items[i].x + items[i].sep.x - items[j].x - items[j].sep.x, items[i].z + items[i].sep.z - items[j].z - items[j].sep.z);
          c.worst = Math.min(c.worst, d);
          if (d < OVERLAP) c.drawnOverlap++;
        }
      }
    }
  }
  const sd = Math.sqrt(Math.max(0, laneStats.sumSq / Math.max(1, laneStats.n) - (laneStats.sum / Math.max(1, laneStats.n)) ** 2));
  console.log(`crowd: ${c.frames} frames x ${SEEDS.length} seeds; body pairs closer than ${OVERLAP}: scheduled ${c.rawOverlap}, drawn ${c.drawnOverlap} (of ${c.pairSamples} pair samples), closest drawn pair ${c.worst.toFixed(2)}, keeper overlaps ${c.keeperOverlap}, max nudge ${c.maxSep.toFixed(2)}, drawn speed over cap at most ${Math.max(0, c.maxDrawnSpeed).toFixed(2)}`);
  console.log(`lanes: ${laneStats.laned}/${laneStats.routes} long walks have a lane (${laneStats.right} on the right), lateral offset on road walks: mean ${(laneStats.sum / Math.max(1, laneStats.n)).toFixed(2)}, std ${sd.toFixed(2)} (${laneStats.n} samples)`);
  if (c.drawnOverlap > c.pairSamples * 0.0002) fail(`crowd: ${c.drawnOverlap} drawn body overlaps (limit ${(c.pairSamples * 0.0002).toFixed(0)})`);
  if (c.keeperOverlap > 0) fail(`crowd: ${c.keeperOverlap} samples inside a shopkeeper`);
  if (c.offGround) fail(`crowd: ${c.offGround} nudged poses off walkable land`);
  if (c.maxDrawnSpeed > SEP_RATE + 0.15) fail(`crowd: separation makes bodies faster than the cap by ${c.maxDrawnSpeed.toFixed(2)} u/s`);
  if (sd < 0.25) fail(`lanes: lateral spread on shared roads only ${sd.toFixed(2)} (want >= 0.25)`);
  if (laneStats.right < laneStats.laned * 0.95) fail(`lanes: only ${laneStats.right}/${laneStats.laned} lanes keep right`);
  let worstIdle = null;
  for (const [id, e] of idleStats) {
    const share = e.idle / e.day;
    if (!worstIdle || share > worstIdle.share) worstIdle = { id, share };
    if (share > 0.45) fail(`stale: ${id} stands idle ${Math.round(share * 100)}% of the daytime (limit 45%)`);
  }
  console.log(`idle standing (daytime, jobs and conversations excluded): worst ${worstIdle.id} ${Math.round(worstIdle.share * 100)}%, ${[...idleStats].map(([id, e]) => `${id} ${Math.round(100 * e.idle / e.day)}`).join(" ")}`);
}

// --- Solid people: the player stops at villagers and riders, never pushes them and slides along -----------------------------------
{
  const { PERSON_RADIUS, RIDER_RADIUS, RIDER_LENGTH, blockedByShapes, shapeOf, penetration, shiftOutOfCircle } = await import("../js/game/npcCollide.js");
  const PR = 0.45, DT = 1 / 60;
  const person = shapeOf({ x: 0, z: 0, facing: 0 });
  const rider = shapeOf({ x: 0, z: 0, facing: Math.PI / 2, vehicle: "bike" });
  if (person.r !== PERSON_RADIUS || rider.r !== RIDER_RADIUS || Math.abs(rider.bx - rider.ax - RIDER_LENGTH) > 1e-6) fail("collide: shape sizes");
  if (!blockedByShapes([person], 0.8, 0, PR)) fail("collide: a step into a person is blocked");
  if (blockedByShapes([person], 0.95, 0, PR)) fail("collide: a step just clear of a person is free");
  if (!blockedByShapes([rider], 0, 1.4, PR) === false) fail("collide: the capsule's long side reaches 0.95 sideways");
  if (blockedByShapes([rider], 0, 1.0, PR)) fail("collide: clear of the capsule's side"); // the capsule lies along x; z = 1.0 is clear
  if (!blockedByShapes([rider], 1.1, 0.3, PR)) fail("collide: capsule end");
  if (!blockedByShapes([rider], 0.6, 0.6, PR)) fail("collide: capsule side");
  if (blockedByShapes([person], 0.7, 0, PR, 0.6, 0)) fail("collide: stepping away while touching is allowed");
  if (!blockedByShapes([person], 0.6, 0, PR, 0.7, 0)) fail("collide: stepping deeper is blocked");
  const push = shiftOutOfCircle(person, 0.5, 0, PR);
  if (!(push.x < 0) || penetration(shapeOf({ x: 0 + push.x, z: 0, facing: 0 }), 0.5, 0, PR) > 1e-6) fail("collide: shift out of a circle moves the shape away until it is clear");
  // The player walks at standing, approaching, crossing, riding and fleeing bodies from every side. He never sinks in, and when a
  // body walks into him it is the drawn body that shifts out (a little each frame), never the player.
  let deepest = 0, stopped = 0, frames = 0, biggestShift = 0, slid = 0, worstMode = "";
  const slide = [0, 0.6, -0.6, 1.2, -1.2];
  const place = (mode, t) => {
    if (mode === "standing") return { x: 0, z: 0, facing: 0 };
    if (mode === "approaching") return { x: 0, z: 3 - t * 0.9, facing: Math.PI };
    if (mode === "crossing") return { x: -5 + t * 1.4, z: 0.2, facing: Math.PI / 2 };
    if (mode === "bike-crossing") return { x: -9 + t * 4.2, z: -0.2, facing: Math.PI / 2, vehicle: "bike" };
    return { x: 0, z: -t * 0.9, facing: Math.PI }; // fleeing
  };
  for (const mode of ["standing", "approaching", "crossing", "bike-crossing", "fleeing"]) {
    for (let angle = 0; angle < 360; angle += 30) {
      const a = angle * Math.PI / 180;
      const p = { x: 6 * Math.sin(a), z: 6 * Math.cos(a) };
      let shown = null; // the body's drawn shape after the last shift
      for (let t = 0; t < 14; t += DT) {
        const sched = place(mode, t);
        const ux = -p.x, uz = -p.z, len = Math.hypot(ux, uz), step = 3.4 * DT;
        const body = shapeOf({ ...sched, x: sched.x + (shown?.dx ?? 0), z: sched.z + (shown?.dz ?? 0) });
        if (len > 0.05) {
          let moved = false;
          for (const s of slide) {
            const cs = Math.cos(s), sn = Math.sin(s);
            const nx = p.x + (ux / len * cs - uz / len * sn) * step, nz = p.z + (ux / len * sn + uz / len * cs) * step;
            if (!blockedByShapes([body], nx, nz, PR, p.x, p.z)) { p.x = nx; p.z = nz; moved = true; if (s) slid++; break; }
          }
          if (!moved) stopped++;
        }
        frames++;
        // The drawn body is the scheduled one shifted out of the player (no nudge when it is clear).
        const raw = shapeOf(sched), shift = shiftOutOfCircle(raw, p.x, p.z, PR);
        const before = shown ?? { dx: 0, dz: 0 };
        shown = { dx: shift.x, dz: shift.z };
        // (A body whose centre passes exactly through the player's is a degenerate case the real villager steers clear of.)
        if (Math.hypot(sched.x - p.x, sched.z - p.z) > 0.5) {
          const jump = Math.hypot(shown.dx - before.dx, shown.dz - before.dz);
          if (jump > biggestShift) { biggestShift = jump; worstMode = `${mode} from ${angle} deg at t=${t.toFixed(2)}`; }
        }
        deepest = Math.max(deepest, penetration(shapeOf({ ...sched, x: sched.x + shift.x, z: sched.z + shift.z }), p.x, p.z, PR));
      }
    }
  }
  console.log(`player vs people: ${frames} frames of walking into standing, approaching, crossing, riding and fleeing bodies; deepest overlap after the step ${deepest.toExponential(1)} u, ${stopped} blocked and ${slid} sliding frames, a body's drawn shift changes by at most ${biggestShift.toFixed(2)} u per frame`);
  if (deepest > 0.02) fail(`collide: a body and the player overlap by ${deepest.toFixed(3)} u`);
  if (biggestShift > 0.4) fail(`collide: a body is shifted ${biggestShift.toFixed(2)} u in one frame (${worstMode})`);
  if (!stopped || !slid) fail("collide: the player should both stop and slide in the test");
}

// --- Village pets: the dog and the chickens at cottage7 never vanish, never enter a wall, run a short way and come back -----
{
  const { createFauna } = await import("../js/game/fauna.js");
  const { BUCKET_LENGTH_MS } = await import("../js/game/content.js");
  const cottage = MAP.buildings.find(b => b.id === "cottage7");
  const timeMs = BUCKET_LENGTH_MS * 1.5; // midday
  const DT = 1 / 30;
  const pets = ["dog", "chicken"];
  const stat = { frames: 0, maxSpeed: 0, missing: 0, farthest: 0, returned: 0, trials: 0, stuck: 0 };
  for (let angle = 0; angle < 8; angle++) {
    for (const speedKind of ["walk", "run"]) {
      const sample = createFauna();
      const dir = { x: Math.cos(angle * Math.PI / 4), z: Math.sin(angle * Math.PI / 4) };
      const at = { x: cottage.x + dir.x * 14, z: cottage.z + dir.z * 14, area: "land" };
      const aim = { x: cottage.x + 2.2, z: cottage.z + 0.4 }; // the pets' yard
      const v = speedKind === "walk" ? 2 : 5.5;
      let t = 0, leaving = false, calm = 0;
      const last = new Map(), home = new Map(), base = new Map();
      // Rest poses first (player far away) to learn each pet's spot.
      for (const p of sample({ x: cottage.x + 28, z: cottage.z, area: "land" }, timeMs, "clear", 0.1)) if (pets.includes(p.kind)) home.set(p.id, p);
      for (const [id] of home) base.set(id, true);
      let ranOut = false;
      for (; t < 90; t += DT) {
        // Walk to the yard, run through it, then walk away and wait 20 units from the cottage.
        const goal = leaving ? { x: cottage.x - dir.x * 22, z: cottage.z - dir.z * 22 } : aim;
        const dx = goal.x - at.x, dz = goal.z - at.z, d = Math.hypot(dx, dz);
        if (!leaving && d < 1.2) leaving = true;
        if (d > 0.3) { at.x += dx / d * Math.min(d, v * DT); at.z += dz / d * Math.min(d, v * DT); }
        const poses = sample(at, timeMs, "clear", 0.1 + t);
        const byId = new Map(poses.map(p => [p.id, p]));
        for (const id of base.keys()) {
          const p = byId.get(id);
          stat.frames++;
          if (!p) { stat.missing++; if (stat.missing <= 5) fail(`${id} vanished at t=${t.toFixed(2)} (player ${Math.hypot(at.x - cottage.x, at.z - cottage.z).toFixed(1)} away)`); last.delete(id); continue; }
          if (!solid(p.x, p.z) || !isLandWalkable(p.x, p.z)) fail(`${id} stands on blocked ground at ${p.x.toFixed(2)},${p.z.toFixed(2)} (t=${t.toFixed(1)})`);
          if (insideBuilding(p.x, p.z)) fail(`${id} inside building ${insideBuilding(p.x, p.z)}`);
          const was = last.get(id);
          if (was) {
            const speed = Math.hypot(p.x - was.x, p.z - was.z) / DT;
            stat.maxSpeed = Math.max(stat.maxSpeed, speed);
            if (speed > 3.2) fail(`${id} moved ${speed.toFixed(2)} u/s (t=${t.toFixed(2)})`);
          }
          const h = home.get(id);
          stat.farthest = Math.max(stat.farthest, Math.hypot(p.x - h.x, p.z - h.z));
          last.set(id, p);
        }
        if (leaving && Math.hypot(at.x - cottage.x, at.z - cottage.z) >= 19.9) calm += DT;
        if (calm > 30) { ranOut = true; break; }
      }
      if (!ranOut) fail(`pets check ${speedKind} angle ${angle}: did not finish`);
      // After the player has stood far away for a while every pet is back at rest (within 0.6 of its idle pose).
      const rest = sample(at, timeMs, "clear", 0.1 + t + 40);
      for (const id of base.keys()) {
        stat.trials++;
        const p = rest.find(q => q.id === id), h = home.get(id);
        const idle = createFauna()({ x: cottage.x + 28, z: cottage.z, area: "land" }, timeMs, "clear", 0.1 + t + 40).find(q => q.id === id);
        if (!p || !idle || Math.hypot(p.x - idle.x, p.z - idle.z) > 0.6) fail(`${id} did not return (${speedKind}, angle ${angle})`);
        else stat.returned++;
      }
    }
  }
  console.log(`pets: ${stat.frames} frames, always visible (${stat.missing} missing), max speed ${stat.maxSpeed.toFixed(2)} u/s, farthest from rest ${stat.farthest.toFixed(1)} m, ${stat.returned}/${stat.trials} back at rest`);
  // At rest the idle stroll itself stays on dry ground, sampled every 0.2 s for 10 minutes.
  let bad = 0;
  const idleSample = createFauna();
  for (let e = 0; e < 600; e += 0.2) for (const p of idleSample({ x: cottage.x + 28, z: cottage.z, area: "land" }, timeMs, "clear", e)) {
    if (!solid(p.x, p.z) || insideBuilding(p.x, p.z)) { bad++; if (bad <= 3) fail(`${p.id} strolls through a wall at ${p.x.toFixed(2)},${p.z.toFixed(2)}`); }
  }
  console.log(`pets idle stroll: ${bad} samples on blocked ground`);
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
