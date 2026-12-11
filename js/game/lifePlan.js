// Villager day plans. Each villager's day is a timeline of segments (walk, stand, step indoors) generated from a seeded
// RNG of (save seed, day, villager, time of day, weather), so a position is a pure function of (day, time): save/reload
// and re-rendering give the same scene. Plans are built once per day (and again only if the weather of the day changes),
// never per frame. Pure rules: no DOM, no Three.js. The runtime in life.js only calls planActor() and scheduledPose().
import { BUCKET_LENGTH_MS, DAY_LENGTH_MS } from "./content.js";
import { PLAZA_BENCHES, worldPoint } from "./decor.js";
import { createRng } from "./rng.js";
import { isLandWalkable, roadEdgeAt } from "./terrain.js";
import { weatherAt } from "./weather.js";
import { cycleRoute, distance, frontStep, hopRoute, applyLane, laneFits, laneSpot, landLine, makeLane, nearbyLand, point, routeAt, routeBetween, wanderPoint } from "./lifeRoutes.js";

const TAU = Math.PI * 2;
export const BUCKET_S = BUCKET_LENGTH_MS / 1000;
export const DAY_S = DAY_LENGTH_MS / 1000;
export const NIGHTFALL = BUCKET_S * 3;
// Night starts around 21:00. An hour into the eight-hour night is one eighth of its bucket.
export const LIGHTS_OUT = NIGHTFALL + BUCKET_S / 8;
/** Walkers and riders set off and pull up gently: seconds of acceleration (the same of braking) at both ends of a route. */
export const WALK_RAMP = 0.7;
export const RIDE_RAMP = 1.6;
const bucketOf = t => Math.min(3, Math.max(0, Math.floor(t / BUCKET_S)));
const wetOf = weather => (weather === "storm" ? 2 : weather === "rain" ? 1 : 0);

// The inn and bakery doors face south, towards the camera: these spots stand in the yards in front of them.
export const PLAZA = [[-5.0, 2.4], [4.15, 2.7], [0.65, 5.6], [-4.7, -4.1], [4.9, -4.8]];
export const INN = [[-13.2, 38.0], [-7.8, 38.1], [-4.4, 37.0], [-11.6, 38.9], [-6.2, 38.9]];
export const BAKERY = [[-17.8, 13.6], [-15.0, 14.0], [-12.6, 13.2], [-10.8, 12.0]];

// --- Places to be --------------------------------------------------------------------------------------------
// spots: where people stand; door: a building door they can step through (indoors they are not drawn); look: what they
// face; shop: busy indoors in bad weather; water/scenic: where fishing / painting / watching fit; mood: time-of-day pull.
const POI_DEFS = {
  plaza: { spots: PLAZA, look: [0, -2], scenic: true, mood: [0.9, 1, 1.6] },
  bakery: { spots: BAKERY, building: [-16, 8], look: [-16, 8], shop: true, mood: [2.2, 1, 0.5] },
  inn: { spots: INN, building: [-10, 30], look: [-10, 30], shop: true, mood: [0.3, 1, 2.6] },
  market: { spots: [[17.8, -8.0], [22.7, -8.4], [15.1, -8.3], [20.3, -7.8], [26.2, -9.5]], building: [20, -17], look: [20, -17], shop: true, mood: [1.4, 1.5, 0.4] },
  tackle: { spots: [[21, 19], [27, 19.5], [23, 20]], look: [22, 14], mood: [0.6, 1, 0.5] },
  garage: { spots: [[41, -15], [47, -15.5], [44, -14]], building: [44, -22], look: [44, -22], shop: true, mood: [0.5, 1, 0.3] },
  permit: { spots: [[-13, -20], [-7, -20], [-10, -18.5]], building: [-10, -26], look: [-10, -26], shop: true, mood: [0.4, 1, 0.2] },
  pond: { spots: [[-30, 12], [-33, 10], [-27, 14], [-36, 9]], look: [-38, 20], water: true, scenic: true, mood: [1, 1, 1] },
  pier: { spots: [[-3.1, 98.5], [-0.9, 98.5], [-2, 101]], look: [-2, 130], water: true, scenic: true, mood: [1.6, 1, 1.2] },
  dunes: { spots: [[60, 70], [58, 68], [62, 68]], look: [60, 100], scenic: true, mood: [1.1, 1, 1.5] },
  well: { spots: [[4.0, 42.2], [8.6, 46.4]], look: [6.2, 44.4], mood: [1, 1, 0.8] },
  picnic: { spots: [[37, 4.7], [34.5, 4], [39.1, 4]], look: [36.8, 2.7], mood: [0.5, 1.4, 1] },
  beach: { spots: [[-28, 83.5], [-25, 84], [-31, 84]], look: [-28, 88], scenic: true, mood: [0.6, 1.2, 1.2] },
  bench: { spots: PLAZA_BENCHES.map(([x, z, ry]) => { const p = worldPoint({ x, z, ry }, 0, 1.15); return [p.x, p.z]; }), look: null, mood: [0.8, 1, 1.5] },
};

let POIS = null;
/** Resolved places: { id, spots: [{x, z}], door: {x, z} | null, look, ... }. Built on first use (the walk grid is lazy). */
export function places() {
  if (POIS) return POIS;
  POIS = {};
  for (const [id, def] of Object.entries(POI_DEFS)) {
    const spots = def.spots.map(s => nearbyLand(point(s)));
    POIS[id] = { id, ...def, spots, door: def.building ? frontStep(point(def.building)) : null, look: def.look ? point(def.look) : null };
    if (id === "bench") POIS[id].looks = PLAZA_BENCHES.map(([x, z]) => ({ x, z }));
  }
  return POIS;
}

// Where a cyclist can stop, all on roads: the plaza ring and the roads out of the village.
const CYCLE_STOP_DEFS = [[-7, -9], [7, -9], [9, 3.5], [-7, 9], [0, 9], [9, -2], [-9, 2], [2, -35], [36, -8], [62, -12], [6, 30], [-6, 48], [-30, -6], [-50, -14]];
let CYCLE_STOPS = null;
export function cycleStops() {
  // Stops are resting spots in the lane next to the road point, not on the centre line (or the plaza's cobble edge).
  CYCLE_STOPS ??= CYCLE_STOP_DEFS.map(point).filter(p => isLandWalkable(p.x, p.z) && roadEdgeAt(p.x, p.z) <= 0.6).map(laneSpot);
  return CYCLE_STOPS;
}

// --- Seeded helpers ------------------------------------------------------------------------------------------
function hash(...values) {
  let h = 0x811c9dc5;
  for (const v of values) {
    h = Math.imul(h ^ (v | 0), 0x01000193);
    h ^= h >>> 13;
    h = Math.imul(h, 0x85ebca6b);
  }
  return (h ^ (h >>> 16)) >>> 0;
}
const WEATHER_ID = { clear: 0, fog: 1, rain: 2, storm: 3 };
const seeded = (...values) => createRng(hash(...values));
const facingTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
const weightedPick = (rng, entries) => {
  let total = 0;
  for (const [, w] of entries) total += w;
  if (total <= 0) return null;
  let r = rng.next() * total;
  for (const [key, w] of entries) if ((r -= w) < 0) return key;
  return entries[entries.length - 1][0];
};

/** The four weathers of a day, from the save's weather seed. */
export function dayWeathers(seed, day) {
  return [0, 1, 2, 3].map(b => weatherAt(seed, day * 4 + b));
}

// --- Gatherings: planned for the whole village, so two villagers really do meet --------------------------------
const GATHERINGS = [
  { id: "bakery", poi: "bakery", span: [140, 320], dur: [60, 120], size: [2, 3], chance: [0.75, 0.6, 0.35], host: "baker" },
  { id: "market", poi: "market", span: [390, 560], dur: [110, 200], size: [3, 4], chance: [0.85, 0.3, 0] },
  { id: "plaza", poi: "plaza", span: [440, 1000], dur: [70, 150], size: [2, 3], chance: [0.65, 0.1, 0], tries: 2 },
  { id: "pond", poi: "pond", span: [420, 900], dur: [80, 160], size: [2, 2], chance: [0.5, 0, 0] },
  { id: "door", poi: "door", span: [450, 950], dur: [60, 120], size: [2, 2], chance: [0.4, 0, 0] },
  { id: "inn", poi: "inn", span: [780, 900], dur: [130, 240], size: [4, 6], chance: [1, 1, 0.85], host: "innkeeper" },
  { id: "kids", poi: "kids", span: [420, 900], dur: [150, 300], size: [2, 2], chance: [0.8, 0.35, 0], kids: ["kit", "fern"] },
];
const KID_PLACES = ["plaza", "pond", "well", "picnic"];
const GATHER_SLOT = 16;

function standSlots(rng, center, count) {
  const out = [];
  const start = rng.range(0, TAU);
  const radius = count === 2 ? 0.58 : 0.95;
  for (let i = 0; i < count; i++) {
    let spot = null;
    for (const r of [radius, radius * 0.65, radius * 0.4]) {
      const a = start + i * TAU / count;
      const p = { x: center.x + Math.cos(a) * r, z: center.z + Math.sin(a) * r };
      if (isLandWalkable(p.x, p.z) && landLine(center, p)) { spot = p; break; }
    }
    spot ??= center;
    out.push({ x: spot.x, z: spot.z, facing: facingTo(spot, center) });
  }
  if (count === 2) {
    out[0].facing = facingTo(out[0], out[1]);
    out[1].facing = facingTo(out[1], out[0]);
  }
  return out;
}

const gatherCache = new Map();
/** The day's gatherings: [{ id, poi, start, dur, center, door, members: { [actorId]: { x, z, facing, inside, i, n } } }]. */
export function gatheringsFor(actors, day, seed, weathers) {
  const key = `${seed}:${day}:${weathers.join()}`;
  let list = gatherCache.get(key);
  if (list) return list;
  list = [];
  const rng = seeded(seed, day, 0x6a7);
  const P = places();
  const busy = new Map(actors.map(a => [a.id, []]));
  const free = (a, from, to) => !busy.get(a.id).some(([s, e]) => from < e && to > s);
  const homed = actors.filter(a => a.homed);
  for (const type of GATHERINGS) {
    for (let attempt = 0; attempt < (type.tries ?? 1); attempt++) {
      const dur = rng.range(...type.dur);
      const start = Math.round(rng.range(type.span[0], Math.min(type.span[1], 1060 - dur)));
      const wet = wetOf(weathers[bucketOf(start)]);
      if (rng.next() >= type.chance[wet]) continue;
      const from = start - 90, to = start + dur + 90;
      let members;
      let center, door = null, poiId = type.poi;
      if (type.kids) {
        members = type.kids.map(id => actors.find(a => a.id === id)).filter(a => a && free(a, from, to));
        if (members.length < 2) continue;
        poiId = rng.pick(KID_PLACES);
        center = rng.pick(P[poiId].spots);
      } else {
        const pool = homed.filter(a => free(a, from, to) && (type.poi === "door" ? !a.role.kid : (a.role.outings?.[type.poi] ?? 0) > 0));
        const want = Math.round(rng.range(type.size[0], type.size[1]));
        members = [];
        const host = type.host && pool.find(a => a.id === type.host);
        if (host) members.push(host);
        const rest = pool.filter(a => a !== host).map(a => [a, (a.role.outings?.[type.poi] ?? 1) + rng.next()]).sort((x, y) => y[1] - x[1]).map(([a]) => a);
        while (members.length < want && rest.length) members.push(rest.shift());
        if (members.length < type.size[0]) continue;
        if (type.poi === "door") {
          const owner = members[members.length - 1];
          center = owner.home;
          poiId = "door";
        } else {
          center = rng.pick(P[type.poi].spots);
          door = P[type.poi].door;
        }
      }
      const poi = P[poiId];
      const indoors = Boolean(door) && wet > 0;
      const slotOf = {};
      const outside = members.filter(() => !indoors && !(door && type.poi === "inn" && rng.next() < 0.25));
      const spots = standSlots(rng, center, Math.max(1, outside.length));
      members.forEach(a => {
        const at = outside.indexOf(a);
        const inside = at < 0;
        slotOf[a.id] = { ...(inside ? { x: door.x, z: door.z, facing: 0 } : spots[at]), inside, i: at, n: outside.length };
        busy.get(a.id).push([from, to]);
      });
      list.push({ id: type.id, poi: poiId, start, dur, center, door, look: poi?.look ?? null, members: slotOf });
    }
  }
  if (gatherCache.size > 6) gatherCache.clear();
  gatherCache.set(key, list);
  return list;
}

// --- Outings -------------------------------------------------------------------------------------------------
const OUTING_STAY = [1, 0.65, 0.45];
const OUTDOOR_WEATHER = [1, 0.12, 0];
const SHELTER_WEATHER = [1, 1.8, 2.2];
const WORK_WEATHER = [1, 0.55, 0.22];
const HOME_WEATHER = [0.5, 2.5, 5];
const WORK_BUCKET = [1.25, 1, 0.45, 0];
const ACT_FITS = { fish: p => p.water, paint: p => p.scenic, watch: p => p.scenic, hop: () => true };
const DEFAULT_OUTINGS = { plaza: 2, bakery: 1, inn: 1, market: 1, pond: 1, bench: 1 };

/**
 * Build the day plan of one villager: actor.plan = { day, key, segs, end }. `actors` is the whole cast (for gatherings),
 * `weathers` the four weathers of the day. Everything in it is deterministic in (seed, day, actor, weathers).
 */
export function planActor(actor, day, seed, weathers, actors, early = 0) {
  const { role } = actor;
  const P = places();
  const segs = [];
  const myGatherings = actor.homed
    ? gatheringsFor(actors, day, seed, weathers).filter(g => g.members[actor.id]).sort((a, b) => a.start - b.start)
    : [];
  let t = 0, at = actor.work, bucket = -1, rng = seeded(seed, day, actor.index), last = "work", gi = 0;
  let prevOuting = "";
  const wetNow = () => wetOf(weathers[Math.max(0, bucket)]);
  const tick = () => {
    const b = bucketOf(t);
    if (b !== bucket) { bucket = b; rng = seeded(seed, day, actor.index, b, WEATHER_ID[weathers[b]]); }
  };
  let gathering = false; // inside attend(): a planned conversation, not idle standing
  const seg = (dur, props) => { segs.push({ t0: t, t1: t + dur, route: null, x: at.x, z: at.z, facing: 0, activity: "idle", hidden: false, pace: 0, place: last, gather: gathering, ...props }); t += dur; };
  const stay = (dur, activity = "idle", facing = 0, hidden = false) => { if (dur > 0) seg(Math.max(dur, 0.25), { activity, facing, hidden }); };
  const pace = () => actor.speed * rng.range(0.92, 1.08) * [1, 0.97, 0.9, 0.8][WEATHER_ID[weathers[Math.max(0, bucket)]]];
  const moveAct = role.vehicle ? "ride" : role.moving ?? "walk";
  const routeTo = to => {
    const d = distance(at, to);
    if (d < 0.06) return null;
    if (d <= 10 && landLine(at, to)) return hopRoute(at, to);
    return routeBetween(at, to);
  };
  /** Walk to a point: true when there (or already there). */
  const walkTo = (to, place = last) => {
    if (distance(at, to) < 0.06) return true;
    const route = routeTo(to);
    if (!route) return false;
    const p = pace();
    // Right-hand traffic: each walker keeps to its own lane right of the road's line (opposing walkers pass on opposite sides),
    // narrowing it where the ground does not allow it, then falling back to the plain wander.
    let lane = null;
    if (route.length > 8) {
      const side = (actor.laneSide ?? 0.5) * rng.range(0.85, 1.15);
      for (const share of [1, 0.55, 0.25, 0]) {
        lane = makeLane(rng, 0.34, side * share);
        if (laneFits(route, lane)) break;
        lane = null;
      }
    }
    seg(route.length / p + WALK_RAMP, { route, pace: p, activity: moveAct, place, ramp: WALK_RAMP, lane });
    at = route.end;
    return true;
  };
  const eta = to => {
    if (distance(at, to) < 0.06) return 0;
    const route = routeTo(to);
    return route ? route.length / actor.speed : Infinity;
  };
  const lookAround = () => rng.range(-Math.PI, Math.PI);
  const stationActivity = poi => (role.activity && ACT_FITS[role.activity]?.(poi) ? role.activity : "idle");

  // A short walk away from `base` and back, to look around: wandering a few metres off the road.
  const stroll = (base, rMin, rMax) => {
    const p = wanderPoint(rng, base, rMin, rMax);
    if (!p || actor.keepOut?.(p) || !landLine(at, p)) return;
    walkTo(p);
    stay(rng.range(2, 8), "idle", lookAround());
    walkTo(base);
  };

  const standAt = (dur, poi, spot, place) => {
    const act = stationActivity(poi);
    let face = poi.looks ? facingTo(spot, poi.looks.reduce((best, l) => (!best || distance(spot, l) < distance(spot, best) ? l : best), null)) : poi.look ? facingTo(spot, poi.look) : lookAround();
    const end = t + dur;
    last = place;
    while (t < end - 1.5) {
      if (act === "idle" && rng.next() < 0.4) face = lookAround();
      stay(Math.min(end - t, rng.range(12, 40)), act, face);
      if (t < end - 14 && rng.next() < (role.lively ? 0.8 : 0.5)) stroll(spot, 1.2, role.lively ? 4.5 : 3);
    }
  };

  const goInside = (door, dur, place) => {
    last = place;
    if (!walkTo(door, place)) { stay(Math.min(dur, 30)); return; }
    stay(dur, "idle", 0, true);
  };

  function pickOuting() {
    const wet = wetNow();
    const table = role.outings ?? DEFAULT_OUTINGS;
    const entries = [];
    for (const [key, weight] of Object.entries(table)) {
      if (key === "home") { entries.push([key, weight * HOME_WEATHER[wet]]); continue; }
      const poi = P[key];
      if (!poi) continue;
      const weather = poi.shop ? SHELTER_WEATHER[wet] : OUTDOOR_WEATHER[wet] * (weathers[bucket] === "fog" ? 0.85 : 1);
      entries.push([key, weight * weather * poi.mood[Math.min(2, bucket)] * (key === prevOuting ? 0.25 : 1)]);
    }
    if (!table.home) entries.push(["home", HOME_WEATHER[wet] * 0.8]);
    return weightedPick(rng, entries);
  }

  function outing(cap) {
    const wet = wetNow();
    const key = pickOuting();
    prevOuting = key;
    const scale = OUTING_STAY[wet];
    if (key === "home" || !key) {
      goInside(actor.home, Math.min(cap, rng.range(70, 200) * (wet ? 1.2 : 0.7)), "home");
      return;
    }
    const poi = P[key];
    if (poi.door && (wet > 0 || (poi.shop && rng.next() < 0.3))) {
      goInside(poi.door, Math.min(cap, rng.range(35, 110) * (wet ? 1.2 : 1)), `${key}:in`);
      return;
    }
    const started = t;
    const near = poi.spots.filter(s => distance(s, at) > 1.5);
    const spot = rng.pick(near.length ? near : poi.spots);
    if (!walkTo(spot, key)) { stay(Math.min(cap, 15), "idle", lookAround()); return; }
    const dur = Math.min(cap - (t - started), rng.range(30, 100) * scale);
    if (dur >= 6) standAt(dur, poi, spot, key);
  }

  const stops = actor.stops, workFacing = actor.workFacing ?? role.facing; // site villagers face their own spot (lifeSites.js)
  let stopIndex = 0, stopDir = 1;
  function workBlock(dur) {
    const end = t + dur;
    const reach = (role.radius ?? 3) + 1.5;
    last = "work";
    if (!stops.length && distance(at, actor.work) > reach && !walkTo(actor.work, "work")) { stay(Math.min(dur, 20), role.activity ?? "idle", workFacing ?? lookAround()); return; }
    const rest = role.rest ? [role.rest * 0.6, role.rest * 2.2] : role.pause ?? [8, 26];
    const activity = role.activity ?? "idle";
    while (t < end - 3) {
      const piece = Math.min(end - t, rng.range(...rest));
      // Plain standing is kept short: nobody plants themselves for a whole day (about half the pauses are skipped on the move).
      if (activity === "idle" && rng.next() < 0.5) { /* keep walking */ }
      else if (activity === "idle" || rng.next() < 0.2) stay(piece, "idle", workFacing ?? lookAround());
      else stay(piece, activity, workFacing ?? lookAround());
      if (t >= end - 6) break;
      if (stops.length) {
        if (role.backtrack) {
          stopIndex += stopDir * (rng.next() < 0.2 ? 2 : 1);
          if (stopIndex >= stops.length || stopIndex < 0) { stopDir = -stopDir; stopIndex = Math.min(stops.length - 1, Math.max(0, stopIndex + 2 * stopDir)); }
        } else {
          let next = Math.floor(rng.next() * stops.length);
          if (next === stopIndex) next = (next + 1) % stops.length;
          stopIndex = next;
        }
        if (!walkTo(stops[stopIndex], "work")) stay(5);
      } else if (distance(at, actor.work) < 0.5) {
        const p = wanderPoint(rng, actor.work, 1, role.radius ?? 3);
        if (p && !actor.keepOut?.(p)) walkTo(p, "work"); else stay(4);
      } else {
        walkTo(actor.work, "work");
      }
    }
  }

  function attend(g) {
    const slot = g.members[actor.id];
    last = g.id;
    if (slot.inside) {
      if (!walkTo(slot, `${g.id}:in`)) return;
      stay(Math.max(g.start + g.dur - t, 5), "idle", 0, true);
      return;
    }
    if (!walkTo(slot, g.id)) return;
    gathering = true;
    if (t < g.start) stay(g.start - t, "idle", slot.facing);
    const end = g.start + g.dur;
    for (let k = 0; t < end - 0.5; k++) {
      stay(Math.min(GATHER_SLOT, end - t), k % slot.n === slot.i ? "talk" : "idle", slot.facing);
    }
    gathering = false;
  }

  const away = () => {
    const wet = wetNow();
    return wet === 2 || (wet === 1 && role.fair && rng.next() < 0.5);
  };

  if (role.vehicle) {
    // A cyclist's day: a chain of rides between stops on the road network, with the odd pause.
    const stopsOnRoad = cycleStops();
    at = rng.pick(stopsOnRoad);
    for (let guard = 0; t < NIGHTFALL - 6 && guard < 600; guard++) {
      tick();
      const bucketEnd = Math.min(NIGHTFALL, (bucket + 1) * BUCKET_S);
      if (away()) { stay(bucketEnd - t, "idle", 0, true); continue; }
      if (rng.next() < 0.4) stay(rng.range(8, 40), "idle", lookAround());
      const options = stopsOnRoad.filter(s => { const d = distance(s, at); return d > 18 && d < 100; });
      let ok = false;
      for (let tries = 0; tries < 4 && !ok; tries++) {
        const target = rng.pick(options);
        // Every ride has its own lane: a fixed side share and a slow wander, drawn from the plan's seeded stream.
        const lane = { ...makeLane(rng, 0.6), bias: rng.range(-0.12, 0.14) };
        const route = target && cycleRoute(at, target, lane);
        if (!route) continue;
        const p = actor.speed * rng.range(0.82, 1.18) * [1, 0.95, 0.82, 0.7][WEATHER_ID[weathers[bucket]]];
        seg(route.length / p + RIDE_RAMP, { route, pace: p, activity: "ride", place: "road", ramp: RIDE_RAMP });
        at = route.end;
        ok = true;
      }
      if (!ok) stay(10, "idle", lookAround());
    }
  } else if (!actor.homed) {
    // Visitors keep to their ground in daylight, leave when it storms and at nightfall.
    for (let guard = 0; t < NIGHTFALL - 4 && guard < 600; guard++) {
      tick();
      const bucketEnd = Math.min(NIGHTFALL, (bucket + 1) * BUCKET_S);
      // (A visitor does not vanish for the last few seconds of a bucket: it would reappear at its ground metres away.)
      if (away()) {
        if (bucketEnd - t < 6) stay(bucketEnd - t, "idle", workFacing ?? 0);
        else { last = "away"; at = actor.work; stay(bucketEnd - t, "idle", 0, true); }
        continue;
      }
      const dur = Math.min(rng.range(60, 200), bucketEnd - t);
      if (dur < 6) { stay(dur, role.activity ?? "idle", workFacing ?? 0); continue; }
      workBlock(dur);
      if (rng.next() < 0.18 && t < bucketEnd - 25) { last = "stroll"; stroll(actor.work, 4, 9); }
    }
  } else {
    // A resident's day: leave home, work and outings with planned gatherings, home before lights out.
    const homeBy = LIGHTS_OUT - 8 - rng.range(0, 38) - early;
    t = 5 + (actor.index % 16) * 2.2 + rng.range(0, 36);
    if (wetOf(weathers[0]) > 0) t += rng.range(0, 50);
    at = actor.home;
    tick();
    last = "work";
    let first = true;
    for (let guard = 0; guard < 400; guard++) {
      tick();
      if (first) { first = false; if (walkTo(actor.work, "work")) { workBlock(rng.range(40, 120)); continue; } }
      const wet = wetNow();
      const homeEta = eta(actor.home);
      const latest = homeBy - homeEta;
      if (t >= latest) break;
      let cap = latest - t;
      const g = myGatherings[gi];
      if (g) {
        const slot = g.members[actor.id];
        const travel = eta(slot);
        if (!Number.isFinite(travel)) { gi++; continue; }
        if (t + travel + 10 >= g.start || g.start + g.dur >= latest) {
          if (g.start + g.dur < latest + 30) attend(g);
          gi++;
          continue;
        }
        cap = Math.min(cap, g.start - t - travel - 10);
      }
      if (cap < 20) { stay(Math.max(2, Math.min(cap, 25)), "idle", lookAround()); continue; }
      const share = (role.busy ?? 0.6) * WORK_BUCKET[Math.min(3, bucket)] * WORK_WEATHER[wet];
      if (rng.next() < share) {
        const shelter = role.shelter && (wet > 0 || rng.next() < 0.1) ? P[role.shelter].door : null;
        if (shelter) goInside(shelter, Math.min(cap, rng.range(60, 170)), `${role.shelter}:in`);
        else workBlock(Math.min(cap, rng.range(50, 170) * OUTING_STAY[wet]));
      } else {
        outing(cap);
      }
    }
    last = "home";
    if (walkTo(actor.home, "home")) stay(1, "idle", 0, true);
  }
  const end = segs.length ? segs[segs.length - 1].t1 : 0;
  // A long way home (a hill, a pier) can overrun the plan: start home earlier by what it overshot.
  if (actor.homed && end > LIGHTS_OUT - 2 && early < 400) return planActor(actor, day, seed, weathers, actors, early + end - LIGHTS_OUT + 12);
  const plan = { day, key: weathers.join(), segs, end: actor.homed ? end : Math.min(end, NIGHTFALL) };
  actor.plan = plan;
  return plan;
}

/**
 * Where is the actor at `time` (seconds into the day)? Fills pose { x, z, facing, moving, activity, pace } and returns
 * true when visible; false while at home, indoors or away. A pure function of the actor's plan and the time.
 */
export function scheduledPose(actor, time, pose) {
  pose.moving = false;
  pose.activity = "idle";
  pose.facing = actor.role.facing ?? 0;
  pose.pace = actor.speed;
  const plan = actor.plan;
  if (!plan || !plan.segs.length || time < plan.segs[0].t0 || time >= plan.end) return false;
  const segs = plan.segs;
  let lo = 0, hi = segs.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (segs[mid].t0 <= time) lo = mid; else hi = mid - 1;
  }
  const s = segs[lo];
  if (s.hidden) return false;
  if (!s.route) {
    pose.x = s.x;
    pose.z = s.z;
    pose.facing = s.facing;
    pose.activity = s.activity;
    return true;
  }
  const { route } = s;
  const span = s.t1 - s.t0, ramp = Math.min(s.ramp ?? 0, span / 2), v = route.length / (span - ramp);
  const tau = Math.min(span, Math.max(0, time - s.t0));
  // A trapezoid of speed: ease in over `ramp`, steady at v, ease out over `ramp` (the ends are where walkers stand still).
  const traveled = ramp <= 0 ? Math.min(route.length, tau * v)
    : tau < ramp ? v * tau * tau / (2 * ramp)
    : tau < span - ramp ? v * (ramp / 2 + tau - ramp)
    : route.length - v * (span - tau) * (span - tau) / (2 * ramp);
  routeAt(route, traveled, pose);
  if (s.lane) applyLane(route, s.lane, traveled, pose);
  pose.moving = true;
  pose.activity = s.activity;
  pose.pace = s.pace;
  return true;
}

