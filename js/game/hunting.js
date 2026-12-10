// Hunting rules (pure: no DOM, no Three.js). Shots really fly, wind pushes them, and on arrival the shot is tested
// against the animal's hit ellipses where the animal is NOW, so running targets need leading.
// The encounter director keeps animals rare: a small group budget, out-of-view spawns, a quiet period after loud shots
// and a pity counter for a "sought" species. Coordinates are the ground plane (x, z); facing 0 looks along +z.

const TAU = Math.PI * 2;
const DRIFT_SPEED = 1.4; // u/s: a downed animal on the water drifts to the nearest shore
const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));

export const TIME_BUCKETS = ["dawn", "day", "dusk", "night"];

// Weapons live in content.js (Hugo sells them); re-exported here for the tools.
import { WEAPONS } from "./content.js";
export { WEAPONS };

/**
 * The hunting demo's species (tools/hunt-demo.html, tools/hunt-check.mjs, createHunt's default). Not dead code: the
 * animal models in js/render/models/game.js are scaled to these hit ellipses. The game itself uses GAME_SPECIES in
 * content.js; keep the shared ellipses equal (the stag here matches the red stag there).
 * body/vital are ellipses in the animal's local frame (rx across, rz along the facing, cz forward offset).
 * bodyHits = body hits that drop it (the first ones only wound); a vital hit always drops it cleanly.
 */
export const ANIMALS_DEMO = {
  hare: {
    id: "hare", size: "small", name: "Hare", kind: "mammal", value: 30, weights: { dawn: 3, day: 3, dusk: 3, night: 1 },
    walk: 1.4, flee: 8.5, alertRadius: 7, alertTime: 1.2, groupSize: [1, 1], bodyHits: 1, wander: 4,
    body: { rx: 0.25, rz: 0.42, cz: 0 }, vital: { rx: 0.11, rz: 0.12, cz: 0.2 },
  },
  pheasant: {
    id: "pheasant", size: "small", name: "Pheasant", kind: "bird", value: 45, weights: { dawn: 3, day: 2, dusk: 2, night: 0 },
    walk: 1.0, flee: 9, alertRadius: 6, alertTime: 0.9, groupSize: [1, 2], bodyHits: 1, wander: 3,
    body: { rx: 0.24, rz: 0.34, cz: 0 }, vital: { rx: 0.1, rz: 0.11, cz: 0.15 },
  },
  roe: {
    id: "roe", size: "big", name: "Roe deer", kind: "mammal", value: 110, weights: { dawn: 4, day: 1.5, dusk: 4, night: 1 },
    walk: 1.5, flee: 8, alertRadius: 10, alertTime: 2.4, groupSize: [1, 3], bodyHits: 2, wander: 6,
    body: { rx: 0.38, rz: 0.8, cz: 0 }, vital: { rx: 0.17, rz: 0.18, cz: 0.42 },
  },
  boar: {
    id: "boar", size: "big", name: "Wild boar", kind: "mammal", value: 160, weights: { dawn: 1, day: 1, dusk: 2, night: 3 },
    walk: 1.3, flee: 6.5, alertRadius: 8, alertTime: 3, groupSize: [1, 3], bodyHits: 3, wander: 5,
    body: { rx: 0.5, rz: 0.88, cz: 0 }, vital: { rx: 0.2, rz: 0.22, cz: 0.45 },
  },
  fox: {
    id: "fox", size: "big", name: "Red fox", kind: "mammal", value: 120, weights: { dawn: 1.2, day: 0.4, dusk: 3, night: 3 },
    walk: 1.6, flee: 9, alertRadius: 9, alertTime: 1.3, groupSize: [1, 1], bodyHits: 1, wander: 7, lookBack: true,
    body: { rx: 0.27, rz: 0.55, cz: 0 }, vital: { rx: 0.12, rz: 0.13, cz: 0.28 },
  },
  stag: {
    id: "stag", size: "big", name: "White stag", kind: "mammal", value: 800, weights: { dawn: 0.45, day: 0.05, dusk: 0.3, night: 0.1 },
    walk: 1.4, flee: 8.5, alertRadius: 13, alertTime: 2.2, groupSize: [1, 1], bodyHits: 2, wander: 6, rare: true,
    body: { rx: 0.44, rz: 0.95, cz: 0 }, vital: { rx: 0.19, rz: 0.2, cz: 0.5 }, // = the game's red stag (GAME_SPECIES)
  },
};

/** Multiplier on the spread radius by distance: mild inside the range, strong up to the falloff, hopeless beyond. */
export function distanceFactor(weapon, dist) {
  if (dist <= weapon.range) return 1 + 0.25 * (dist / weapon.range);
  const u = Math.min(1, (dist - weapon.range) / Math.max(0.01, weapon.falloff - weapon.range));
  if (dist <= weapon.falloff) return 1.25 * (1 + 4 * u * u * (3 - 2 * u));
  return 1.25 * 5 * (1 + (dist - weapon.falloff) / 4);
}

/** Radius of the circle the shot lands in. Moving spreads wide; standing still and holding aim tightens it. */
export function aimSpread(weapon, { aimTime = 0, moving = false, dist = 0 } = {}) {
  const t = moving ? 0 : clamp(aimTime / weapon.aimTime);
  const eased = t * t * (3 - 2 * t);
  return (weapon.baseSpread + (weapon.minSpread - weapon.baseSpread) * eased) * distanceFactor(weapon, dist);
}

/** World-space ellipse of a zone ("body" | "vital") for hit tests and debug drawing. */
/** Engine noise: multiplies the alert radius while a vehicle moves. VEHICLE_HIT: speed needed (u/s, walking is 6.5) and body radius. */
const VEHICLE_NOISE = { bike: 1.6, truck: 2.4 };
export const VEHICLE_HIT = { bike: { minSpeed: 7.5, radius: 0.5 }, truck: { minSpeed: 5, radius: 0.9 } };

export function animalZone(a, zone, vitalScale = 1) {
  const e = a.sp[zone], s = Math.sin(a.facing), c = Math.cos(a.facing), k = zone === "vital" ? vitalScale : 1;
  return { x: a.x + s * e.cz, z: a.z + c * e.cz, rx: e.rx * k, rz: e.rz * k, facing: a.facing };
}

/**
 * Height of a shot at fraction u of its flight. It leaves the bow or rifle at 1.1 and comes down to the ground exactly
 * at the aimed point (p.dist away), so the aim line, the shot and the reticle centre all line up in the iso view.
 * Arrows add an arc on top; a bullet keeps skimming low past the reticle.
 */
export function shotHeight(p, w, u) {
  const s = w.arc ? u : Math.min(1, (u * p.flight) / Math.max(0.01, p.dist ?? p.flight));
  return 1.1 - 1.05 * s + w.arc * p.flight * 4 * u * (1 - u);
}

/** Where segment a→b first enters the unit circle around the origin, as a fraction 0..1 (0 if it starts inside), or null. */
function enterUnitCircle(ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, A = dx * dx + dz * dz, B = 2 * (ax * dx + az * dz), C = ax * ax + az * az - 1;
  if (C <= 0) return 0;
  if (A < 1e-12) return null;
  const disc = B * B - 4 * A * C;
  if (disc < 0) return null;
  const t = (-B - Math.sqrt(disc)) / (2 * A);
  return t >= 0 && t <= 1 ? t : null;
}

/** Fraction along a→b where the segment enters a zone ellipse of animal `a`, or null. */
export function segmentZone(a, zone, ax, az, bx, bz, vitalScale = 1) {
  const e = animalZone(a, zone, vitalScale), s = Math.sin(a.facing), c = Math.cos(a.facing);
  const local = (x, z) => { const dx = x - e.x, dz = z - e.z; return [(dx * c - dz * s) / e.rx, (dx * s + dz * c) / e.rz]; };
  const [px, pz] = local(ax, az), [qx, qz] = local(bx, bz);
  return enterUnitCircle(px, pz, qx, qz);
}

/**
 * Where segment a→b first enters an oriented box obstacle { x, z, w, d, ry } (ry as in the map: world→local is
 * lx = dx·cos − dz·sin, lz = dx·sin + dz·cos), as a fraction 0..1, or null. A segment starting inside is ignored.
 */
function enterBox(o, ax, az, bx, bz) {
  const c = Math.cos(o.ry ?? 0), s = Math.sin(o.ry ?? 0);
  const px = (ax - o.x) * c - (az - o.z) * s, pz = (ax - o.x) * s + (az - o.z) * c;
  const dx = (bx - ax) * c - (bz - az) * s, dz = (bx - ax) * s + (bz - az) * c;
  const hw = o.w / 2, hd = o.d / 2;
  if (Math.abs(px) <= hw && Math.abs(pz) <= hd) return null;
  let t0 = 0, t1 = 1;
  for (const [p, d, h] of [[px, dx, hw], [pz, dz, hd]]) {
    if (Math.abs(d) < 1e-12) { if (Math.abs(p) > h) return null; continue; }
    let a = (-h - p) / d, b = (h - p) / d;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b);
    if (t0 > t1) return null;
  }
  return t0;
}

/**
 * First obstacle on the segment a→b, or null. Obstacles are { x, z, r } circles (trees, rocks, people) or oriented
 * boxes { x, z, w, d, ry, r } (building walls; r = bounding radius for a cheap reject). Obstacles the segment starts
 * inside (the shooter standing against a trunk) are ignored. Returns { t, x, z, obstacle }.
 */
export function firstObstacle(obstacles, ax, az, bx, bz, heightAt = null) {
  let best = null;
  for (const o of obstacles) {
    if (o.w !== undefined) {
      const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
      const u = L > 1e-12 ? Math.max(0, Math.min(1, ((o.x - ax) * dx + (o.z - az) * dz) / L)) : 0;
      if (Math.hypot(ax + dx * u - o.x, az + dz * u - o.z) > o.r) continue; // segment never comes near the box
    } else if (Math.hypot(ax - o.x, az - o.z) <= o.r) continue;
    const t = o.w !== undefined ? enterBox(o, ax, az, bx, bz) : enterUnitCircle((ax - o.x) / o.r, (az - o.z) / o.r, (bx - o.x) / o.r, (bz - o.z) / o.r);
    // o.h = obstacle height (trees have none: the canopy catches everything). A shot above it flies over.
    if (t !== null && heightAt && o.h !== undefined && heightAt(t) > o.h) continue;
    if (t !== null && (!best || t < best.t)) best = { t, obstacle: o };
  }
  if (best) { best.x = ax + (bx - ax) * best.t; best.z = az + (bz - az) * best.t; }
  return best;
}

/**
 * species: { id: species } table (the demo's by default). groundAt(x, z): the hunting ground id at a point, or null; when
 * given, the director only spawns while the player stands in a ground, only inside that ground and only species listed
 * for it (`sp.grounds`). hunt.effects holds skill multipliers { notice, vital, scent, lamp, patience } (1 = none) and bigKill (added chance, 0 = none).
 * hotspots: [{ x, z, r }] small habitats (Tern Isle) where the director also tries a random point out of view when the player is near.
 * placeAt(x, z): { ground, tags, wet } for a point where animals may live, or null (village, open plain). When given it
 * replaces the ground rule: the director spawns anywhere a species lives (`sp.grounds` or `sp.habitats` tags), also
 * away from the grounds. swimOk(x, z): water a swimming animal (`sp.swims`, spawned on water) may move on.
 * wetAt(x, z): any water (a downed animal there drifts to shore: shoreOf(x, z) is the nearest dry point or null).
 * eligible(sp): may this species spawn right now (legends check their time, weather and once-a-day rule here).
 * spawnOk(sp, x, z): may this species appear at this spot (the Golden Pheasant only at the reed edge of a pool).
 * canHitAt(x, z): is an animal at this point in play? False (a closed area): shots fly past it and a bear there never charges.
 * The pity counter for a sought species only counts groups spawned while the sought one was eligible too.
 * The Old Mine (js/game/mine.js) is a hunt of its own with more hooks: solidAt(x, z) = rock (shots stop in it), sightClear(ax, az, bx, bz)
 * = walls hide the player from animals (noticing needs a clear line), spawnPoints = [{ x, z, zone }] where the director may put
 * animals (out of sight, or at least `hiddenFar` away) and tuning flags `windless` / `scentOmni` (scent in every direction, a short
 * way), `loudNoiseMult` (a loud shot is heard that much farther and wakes the roost: event "burst" at `roost`). A place may carry a
 * `zone`, and a species with `zones` only lives in those. A species with `danger.stalk` follows silently (state "stalk"), see below.
 */
export function createHunt(rng, { bounds = { minX: -60, maxX: 60, minZ: -60, maxZ: 60 }, isWalkable = () => true, bucket = "day", sought = null, tuning = {}, obstacles = [], species = ANIMALS_DEMO, groundAt = null, eligible = () => true, spawnOk = () => true, placeAt = null, hotspots = [], swimOk = () => false, wetAt = () => false, shoreOf = null, groundTuning = {}, canHitAt = () => true, solidAt = null, sightClear = null, spawnPoints = null } = {}) {
  const T = { spawning: true, groupBudget: 4, spawnDist: 24, spawnReach: [3, 15], spawnView: null, recycleDist: Infinity, spawnAhead: 0, aheadArc: 1.1, spawnInterval: [9, 22], pityN: 4, vitalScale: 1, despawnDist: 50, quietAfterLoud: 60, bigKillChance: 0.8, skittishRun: { time: 7, turn: 1.45, speed: 0.6 }, scentMult: 1.5, attackCooldown: 150, windless: false, scentOmni: 0.85, loudNoiseMult: 1, hiddenFar: 17, roost: null, ...tuning };
  const hunt = {
    animals: [], projectiles: [], events: [], groups: [], tuning: T, bounds,
    bucket, sought, pity: 0, quiet: 0, time: 0, spawnTimer: 2, nextId: 1,
    attackCooldown: 0, attacks: 0, // bears: seconds until the next one may charge, mauls so far
    stats: { shots: 0, hits: 0, vital: 0, body: 0, misses: 0, kills: 0 },
    player: { x: 0, z: 0, moving: false, sneak: false, facing: 0, flashlight: false, safe: false, vehicle: null, speed: 0 }, wind: { dx: 0, dz: 0, speed: 0 },
    species, ground: null, effects: { notice: 1, vital: 1, scent: 1, lamp: 1, patience: 1, bigKill: 0 }, heading: null,
  };
  const { animals, projectiles, events, groups, player } = hunt;
  let delivered = 0; // events already handed out by the previous update (shots fired between updates are kept)
  const emit = ev => events.push(ev);
  const inBounds = (x, z) => x > bounds.minX + 1 && x < bounds.maxX - 1 && z > bounds.minZ + 1 && z < bounds.maxZ - 1;
  const alive = a => a.state !== "down";

  // ---- spawning --------------------------------------------------------------------------------------------
  /** May this animal stand here? Swimmers that spawned on water stay on water, everything else on walkable ground. */
  const canStand = (a, x, z) => inBounds(x, z) && (a.wet ? swimOk(x, z) : isWalkable(x, z));
  function makeGroup(speciesId, x, z, count, wet = false) {
    const sp = species[speciesId];
    if (!sp) return null;
    const n = count ?? sp.groupSize[0] + Math.floor(rng.next() * (sp.groupSize[1] - sp.groupSize[0] + 1));
    const group = { id: hunt.nextId++, speciesId, members: [] };
    for (let i = 0; i < n; i++) {
      const ang = rng.range(0, TAU), r = i ? rng.range(1.2, 3) : 0;
      const px = x + Math.cos(ang) * r, pz = z + Math.sin(ang) * r;
      const ok = i === 0 || canStand({ wet }, px, pz);
      const a = {
        id: hunt.nextId++, speciesId, sp, group, x: ok ? px : x, z: ok ? pz : z, y: 0, facing: rng.range(0, TAU),
        state: "graze", timer: rng.range(1, 6), home: { x, z }, target: null, threat: { x: 0, z: 0 },
        hits: 0, limp: false, flying: false, flyT: 0, sleeping: !!sp.sleeps, lit: false, fleeT: 0, calmUntil: 0, dist: 0, panic: false, born: hunt.time, wet,
      };
      group.members.push(a);
      animals.push(a);
      emit({ type: "spawn", id: a.id, speciesId, x: a.x, z: a.z });
    }
    groups.push(group);
    return group;
  }

  // Where a species lives. With placeAt: the spot's ground or habitat tags; without: the player's ground (old rule).
  const livesAt = (sp, place) => (placeAt
    ? !!place && (sp.grounds?.includes(place.ground) || !!sp.habitats?.some(t => place.tags.includes(t))) && (!sp.zones || !place.zone || sp.zones.includes(place.zone))
    : !hunt.ground || !sp.grounds || sp.grounds.includes(hunt.ground)) && eligible(sp);
  const livesHere = sp => (!hunt.ground || !sp.grounds || sp.grounds.includes(hunt.ground)) && eligible(sp);
  const soughtHere = () => !!hunt.sought && !!species[hunt.sought] && livesHere(species[hunt.sought]);
  /** Weighted pick among the species that live at this place (null: nothing lives here at this time of day). */
  function pickSpecies(place = null) {
    const table = Object.values(species).filter(sp => livesAt(sp, place));
    const weight = sp => (sp.weights[hunt.bucket] ?? 0) * (placeAt && !sp.grounds?.includes(place.ground) ? sp.habitatMult ?? 1 : 1);
    let total = 0;
    for (const sp of table) total += weight(sp);
    if (total <= 0) return null;
    let roll = rng.next() * total;
    for (const sp of table) {
      roll -= weight(sp);
      if (roll <= 0) return sp.id;
    }
    return table[table.length - 1].id;
  }

  /**
   * Distance along a direction at which a spot is just off screen: the edge of the spawnView rectangle (the screen's ground
   * footprint), never less than spawnDist. Without a view it is spawnDist.
   */
  function offscreenDist(ang) {
    const v = T.spawnView, floor = (groundTuning[hunt.ground] ?? {}).spawnDist ?? T.spawnDist;
    if (!v) return floor;
    const c = Math.cos(ang), s = Math.sin(ang);
    const along = Math.abs(c * v.axis[0] + s * v.axis[1]) || 1e-6, across = Math.abs(-c * v.axis[1] + s * v.axis[0]) || 1e-6;
    return Math.max(floor, Math.min(v.depth / along, v.across / across));
  }

  /** A spot out of view: just beyond the screen edge. With placeAt anywhere animals may live, else in the player's ground. */
  function spawnSpot() {
    if (spawnPoints) return spawnAtPoint();
    // Small habitats (an islet) are too small for the random ring below to hit often: now and then try a point of a hotspot near the player.
    if (placeAt && hotspots.length && rng.next() < 0.3) {
      const near = hotspots.filter(h => Math.hypot(h.x - player.x, h.z - player.z) < T.despawnDist - 10);
      for (let i = 0; near.length && i < 4; i++) {
        const h = near[Math.floor(rng.next() * near.length)], a = rng.range(0, TAU), r = Math.sqrt(rng.next()) * h.r, x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r;
        if (Math.hypot(x - player.x, z - player.z) < offscreenDist(Math.atan2(z - player.z, x - player.x)) || !inBounds(x, z)) continue; // never pop in on screen
        const place = placeAt(x, z);
        if (place) return { x, z, place };
      }
    }
    for (let i = 0; i < 24; i++) {
      // A moving player meets new animals ahead of them more often than behind: they are the ones that come into view.
      const ang = T.spawnAhead > 0 && hunt.heading && rng.next() < T.spawnAhead ? hunt.heading.ang + rng.range(-T.aheadArc, T.aheadArc) : rng.range(0, TAU), d = offscreenDist(ang) + rng.range(T.spawnReach[0], T.spawnReach[1]);
      const x = player.x + Math.cos(ang) * d, z = player.z + Math.sin(ang) * d;
      if (!inBounds(x, z)) continue;
      if (placeAt) { const place = placeAt(x, z); if (place) return { x, z, place }; continue; }
      if (isWalkable(x, z) && (!groundAt || groundAt(x, z) === hunt.ground)) return { x, z, place: null };
    }
    return null;
  }

  /** Mine director: one of the cave's spawn points, far enough away and out of sight (or far enough that darkness hides it). */
  function spawnAtPoint() {
    const ok = spawnPoints.filter(p => {
      const d = Math.hypot(p.x - player.x, p.z - player.z);
      if (d < T.spawnDist || d > T.despawnDist - 8 || animals.some(m => Math.hypot(m.x - p.x, m.z - p.z) < 5)) return false;
      return d >= T.hiddenFar || !sightClear || !sightClear(p.x, p.z, player.x, player.z);
    });
    if (!ok.length) return null;
    let pool = ok;
    if (T.spawnAhead > 0 && hunt.heading && rng.next() < T.spawnAhead) {
      const hx = Math.cos(hunt.heading.ang), hz = Math.sin(hunt.heading.ang);
      const ahead = ok.filter(p => { const d = Math.hypot(p.x - player.x, p.z - player.z) || 1; return ((p.x - player.x) * hx + (p.z - player.z) * hz) / d > 0.25; });
      if (ahead.length) pool = ahead;
    }
    const p = pool[Math.floor(rng.next() * pool.length)];
    const x = p.x + rng.range(-1, 1), z = p.z + rng.range(-1, 1), at = placeAt && (placeAt(x, z) ? { x, z } : placeAt(p.x, p.z) ? { x: p.x, z: p.z } : null);
    if (!at) return null;
    return { x: at.x, z: at.z, place: placeAt(at.x, at.z) };
  }

  // Director spawn (counts toward the pity counter when it lands in the player's ground). Returns the group or null.
  function spawnNow(speciesId) {
    const counts = soughtHere(); // checked before the spawn: a legend's once-a-day rule flips on its own spawn
    const forced = speciesId ?? (counts && hunt.pity >= T.pityN ? hunt.sought : null);
    for (let tries = 0; tries < 6; tries++) {
      const spot = spawnSpot();
      if (!spot) return null;
      const place = spot.place;
      const id = forced ?? pickSpecies(place);
      if (!id || !species[id]) continue;
      // A species with a place of its own (or a legend, which only lives in its ground) looks again for another spot.
      if (!spawnOk(species[id], spot.x, spot.z)) continue;
      if (forced && place && place.ground !== hunt.ground) continue;
      const group = makeGroup(id, spot.x, spot.z, undefined, !!place?.wet && !!species[id].swims);
      if (group && species[id].danger?.stalk && !player.safe) for (const m of group.members) if (species[id].legend || rng.next() < 0.75) startStalk(m); // a legend of the dark is always on your trail
      if (group && hunt.sought && (!place || place.ground === hunt.ground)) hunt.pity = id === hunt.sought ? 0 : counts ? hunt.pity + 1 : hunt.pity;
      return group;
    }
    return null;
  }

  const activeGroups = () => groups.filter(g => g.members.some(alive)).length;

  function director(dt) {
    hunt.quiet = Math.max(0, hunt.quiet - dt);
    hunt.spawnTimer -= dt;
    if (hunt.spawnTimer > 0) return;
    const local = groundTuning[hunt.ground] ?? {}, budget = local.groupBudget ?? T.groupBudget, interval = local.spawnInterval ?? T.spawnInterval;
    if (!T.spawning || hunt.quiet > 0 || activeGroups() >= budget || (groundAt && !placeAt && !hunt.ground)) { hunt.spawnTimer = 1; return; }
    hunt.spawnTimer = spawnNow() ? rng.range(interval[0], interval[1]) : 1.5;
  }

  // ---- animal behaviour ------------------------------------------------------------------------------------
  function turnTo(a, ang, dt, rate = 10) {
    let d = ang - a.facing;
    d = ((d + Math.PI) % TAU + TAU) % TAU - Math.PI;
    a.facing += d * Math.min(1, dt * rate);
  }

  // Steering offsets off the desired heading (radians): 30, 60, 90 and 120 degrees. Fleeing never turns back toward the threat.
  const STEER = [0, 0.52, 1.05, 1.57, 2.09];
  const STUCK_WINDOW = 1.5, STUCK_GIVE_UP = 4;
  const fits = (a, x, z) => canStand(a, x, z) && canStand(a, (a.x + x) / 2, (a.z + z) / 2);

  /**
   * Move along (ux, uz) by `step` on ground the animal may stand on (the same walkability as the player, plus the map
   * bounds). A blocked heading is steered around: the nearest free angle off it, on the side it last turned to (no
   * jitter), never more than 90 degrees off while `fleeing`. Cornered animals stop and turn. `free` (flying birds) only
   * respects the bounds. Returns whether it moved; also feeds the stuck detector (see watchStuck).
   */
  function moveDir(a, ux, uz, step, dt, free = false, fleeing = false) {
    if (a.detour && hunt.time < a.detour.until) { ux = Math.cos(a.detour.ang); uz = Math.sin(a.detour.ang); }
    const side = a.side ?? 1, max = fleeing ? 4 : STEER.length;
    for (let i = 0; i < max; i++) {
      for (const sgn of i ? [side, -side] : [1]) {
        const off = STEER[i] * sgn, c = Math.cos(off), s = Math.sin(off), vx = ux * c - uz * s, vz = ux * s + uz * c;
        const nx = a.x + vx * step, nz = a.z + vz * step;
        if (free ? inBounds(nx, nz) : fits(a, nx, nz)) {
          if (i) a.side = sgn;
          a.x = nx; a.z = nz;
          turnTo(a, Math.atan2(vx, vz), dt);
          return true;
        }
      }
    }
    turnTo(a, Math.atan2(ux, uz), dt); // cornered: stand and face where it wants to go
    return false;
  }

  /**
   * Stuck detector for the walking states: every STUCK_WINDOW seconds of trying to move, an animal that got less than a
   * third of the way it should have picks a new heading for a moment; after STUCK_GIVE_UP seconds it gives up: a far
   * animal despawns, a near wounded one stands at bay, anything else forgets what scared it and grazes.
   */
  function watchStuck(a, dt, speed) {
    const w = a.walkWatch ??= { t: 0, x: a.x, z: a.z, stuck: 0 };
    w.t += dt;
    if (w.t < STUCK_WINDOW) return;
    const moved = Math.hypot(a.x - w.x, a.z - w.z);
    w.stuck = moved < speed * w.t * 0.33 ? w.stuck + w.t : 0;
    w.t = 0; w.x = a.x; w.z = a.z;
    if (!w.stuck) return;
    a.detour = { ang: rng.range(0, TAU), until: hunt.time + 1.2 };
    a.side = -(a.side ?? 1);
    if (w.stuck < STUCK_GIVE_UP) return;
    w.stuck = 0;
    if (a.hits > 0 && a.dist < 30) { a.atBay = true; return; } // a wounded animal the player tracks: it stands at bay
    if (a.dist > 28 && !inView(a)) { removeAnimal(a, "stuck"); return; }
    if (a.state === "walk" || a.state === "flee" || a.state === "trot") { a.state = "graze"; a.timer = rng.range(2, 4); a.home = { x: a.x, z: a.z }; a.calmUntil = hunt.time + 3; a.target = null; }
  }

  const driving = () => !!player.vehicle && player.speed > 0.5;
  function noticeRadius(a, illuminated = true) {
    let light = 1;
    if (illuminated && player.flashlight) {
      const dx = a.x - player.x, dz = a.z - player.z, d = Math.hypot(dx, dz) || 1;
      const facing = (dx * Math.sin(player.facing) + dz * Math.cos(player.facing)) / d;
      light = 1 + (facing > 0.75 ? 0.6 : 0.2) * hunt.effects.lamp; // Shaded Lantern halves it
    }
    // A running engine is heard from far away and nobody sneaks on a bike or truck.
    const engine = driving() ? VEHICLE_NOISE[player.vehicle] ?? 1.5 : 0;
    return a.sp.alertRadius * (engine || (player.sneak ? 0.7 : player.moving ? 1.25 : 1)) * hunt.effects.notice * light;
  }

  const noticeCause = (a, d) => {
    if (!player.flashlight || d < noticeRadius(a, false)) return "noise";
    return scentReaches(a, d) ? "scent" : "light";
  };

  /**
   * Start fleeing from a point; wounded animals keep their limp. Group mates follow after a short beat.
   * cause ("noise" | "scent" | null) says what scared an unhurt animal; the flee event carries it for the scare tip.
   */
  let fleeFlip = 1;
  function startFlee(a, from, spread = true, cause = null) {
    if (!alive(a) || a.state === "flee" || a.state === "wounded") return;
    if (a.sp.danger && (mauling(a) || a.state === "retreat")) return; // a charging bear is not scared off by noise
    a.threat.x = from.x; a.threat.z = from.z;
    a.chase = from === player;
    a.state = a.hits > 0 ? "wounded" : "flee";
    a.limp = a.hits > 0;
    a.fleeT = 0; a.fleeJit = Math.sin(a.id * 12.9898 + hunt.time * 7.31) * 0.3; a.flyT = a.sp.flier ? (a.y || 0) / 5 : 0; a.fleeSide = fleeFlip = -fleeFlip; // alternates, so neighbours part ways
    a.flying = a.sp.kind === "bird" || !!a.sp.flier; a.sleeping = false; a.stalk = null;
    emit({ type: "flee", id: a.id, speciesId: a.speciesId, x: a.x, z: a.z, cause: a.hits > 0 ? null : cause });
    if (!spread) return;
    for (const m of a.group.members) {
      if (m === a || !alive(m) || m.state === "flee" || m.state === "wounded" || m.state === "alert") continue;
      if (Math.hypot(m.x - a.x, m.z - a.z) < 16) { m.state = "alert"; m.timer = rng.range(0.1, 0.4); m.panic = true; m.cause = cause; m.threat.x = from.x; m.threat.z = from.z; }
    }
  }

  // Alert is over: foxes trot off and glance back once before bolting, everything else runs; a bear that is surprised close
  // by charges instead.
  function spook(a, cause = "noise") {
    if (a.sp.danger && a.dist < surpriseRadius(a) && startCharge(a)) return;
    if (stalker(a)) { startStalk(a); return; }
    if (a.sp.lookBack && !a.looked) { a.looked = true; a.state = "trot"; a.timer = 1.1; a.limp = false; return; }
    startFlee(a, player, true, cause);
  }

  // ---- bears: charge, maul, retreat ------------------------------------------------------------------------
  // A species with `danger` does not flee from a hit or a surprise: after a short warning (warn, rearing up) it charges at
  // the player; if it reaches them it mauls once (event "maul", the main loop knocks the player down) and then retreats and
  // leaves. Never when the player is `safe` (on a boat or vehicle, indoors, in the village), never twice within
  // T.attackCooldown seconds, and never two bears at once. A charging bear can be shot: normal hit rules apply.
  const mauling = a => a.state === "warn" || a.state === "charge" || a.state === "maul";
  const surpriseRadius = a => a.sp.danger.surprise * (player.sneak ? 0.7 : 1);
  function startCharge(a) {
    const d = a.sp.danger;
    if (!d || !alive(a)) return false;
    if (mauling(a)) return true;
    if (player.safe || !canHitAt(a.x, a.z) || hunt.attackCooldown > 0 || animals.some(m => m !== a && mauling(m))) return false; // never out of a closed area
    a.state = "warn"; a.timer = d.warn; a.chargeT = 0; a.limp = false; a.chase = false; a.flying = false; a.sleeping = false; a.stalk = null;
    emit({ type: "charge", id: a.id, speciesId: a.speciesId, x: a.x, z: a.z });
    return true;
  }
  function retreat(a) {
    a.state = "retreat"; a.timer = 6; a.limp = a.hits > 0;
    a.threat.x = player.x; a.threat.z = player.z;
  }
  function updateMauler(a, dt, d, dx, dz) {
    const dg = a.sp.danger;
    if (a.state === "retreat") {
      a.timer -= dt;
      const len = d || 1;
      if (!moveDir(a, -dx / len, -dz / len, dg.charge * 0.7 * dt, dt, false, true)) a.timer -= dt; // boxed in: leave sooner
      if ((a.timer <= 0 || d > 30) && (!inView(a) || a.timer < -15)) removeAnimal(a, "left"); // keeps walking off until out of view
      return;
    }
    turnTo(a, Math.atan2(dx, dz), dt, a.state === "warn" ? 8 : 12);
    if (player.safe || (a.state !== "maul" && !canHitAt(a.x, a.z))) { retreat(a); return; } // a charge stops at a closed area's edge
    if (a.state === "warn") {
      a.timer -= dt;
      if (a.timer <= 0) { a.state = "charge"; a.chargeT = 0; }
    } else if (a.state === "charge") {
      a.chargeT += dt;
      if (a.chargeT > dg.giveUp) { retreat(a); return; } // the player got away
      if (d <= dg.reach) {
        a.state = "maul"; a.timer = 0.9;
        hunt.attackCooldown = T.attackCooldown; hunt.attacks++;
        emit({ type: "maul", id: a.id, speciesId: a.speciesId, x: player.x, z: player.z, dirX: dx / (d || 1), dirZ: dz / (d || 1) });
        return;
      }
      moveDir(a, dx / (d || 1), dz / (d || 1), dg.charge * dt, dt);
    } else { // maul: the swipe, then off it goes
      a.timer -= dt;
      if (a.timer <= 0) retreat(a);
    }
  }

  // ---- stalkers: the mountain lion and the Pale Queen -------------------------------------------------------
  // A species with `danger.stalk` that notices the player (or spawns on their trail) does not run or warn: it follows silently
  // in the `stalk` state, keeping `dist` away, behind the player and out of their sight when it can (it holds still while you
  // look its way, with a wall in between it closes in). Two things decide how it ends:
  //  - Light: while the player's flashlight beam holds it (inside beamCos / beamRange) it hesitates; after `light` seconds in
  //    the beam it backs off for `backoff` seconds, and after `rebuffs` such rebuffs it gives up and leaves.
  //  - Back turned: while it is behind the player (the player looks more than backCos away from it) within pounceDist, a
  //    clock runs; after `patience` seconds it pounces (startCharge: the same charge, maul, knock-down and retreat as a bear).
  //    Facing it (even without light) winds the clock back. It never pounces on a safe player, within the attack cooldown or
  //    while another animal is mauling. Tells: event "stalkTell" (a soft sound; `close` once the clock is past 60%), eyes in the beam (a.lit).
  const stalker = a => !!a.sp.danger?.stalk && !player.safe;
  const sees = a => !sightClear || sightClear(a.x, a.z, player.x, player.z);
  function startStalk(a) {
    if (!alive(a) || a.state === "stalk" || !a.sp.danger?.stalk) return;
    a.state = "stalk"; a.limp = false; a.chase = false; a.flying = false; a.sleeping = false; a.lit = false;
    a.stalk = { t: 0, backT: 0, litT: 0, back: 0, rebuffs: a.stalk?.rebuffs ?? 0, tell: rng.range(2.5, 5), side: rng.next() < 0.5 ? -1 : 1, warned: false };
    emit({ type: "stalk", id: a.id, speciesId: a.speciesId, x: a.x, z: a.z });
  }
  function updateStalk(a, dt, d, dx, dz) {
    const st = a.sp.danger.stalk, S = a.stalk, len = d || 1;
    S.t += dt;
    a.lit = false;
    if (player.safe) { a.state = "graze"; a.timer = rng.range(2, 5); a.home = { x: a.x, z: a.z }; a.calmUntil = hunt.time + 8; return; }
    if (S.t > st.maxTime) { retreat(a); return; }
    if (d > st.lose && !inView(a)) { removeAnimal(a, "far"); return; }
    const fx = Math.sin(player.facing), fz = Math.cos(player.facing);
    const cosA = (fx * -dx + fz * -dz) / len; // 1: the player looks straight at it, -1: it is right behind them
    const inBeam = player.flashlight && cosA > st.beamCos && d < st.beamRange && sees(a);
    a.lit = inBeam;
    if (S.back > 0) { // backing off from the light
      S.back -= dt;
      moveDir(a, -dx / len, -dz / len, st.speed * 0.8 * dt, dt, false, true);
      return;
    }
    if (inBeam) {
      S.litT += dt;
      if (S.litT >= st.light) {
        S.litT = 0; S.backT = 0; S.back = st.backoff; S.side = -S.side; S.warned = false;
        emit({ type: "stalkRebuff", id: a.id, speciesId: a.speciesId, x: a.x, z: a.z });
        if (++S.rebuffs >= st.rebuffs) retreat(a);
        return;
      }
    } else S.litT = Math.max(0, S.litT - dt * 0.5);
    // The clock: it only runs while the lion is behind the player and close enough to spring.
    if (cosA < st.backCos && d < st.pounceDist) S.backT += dt;
    else S.backT = Math.max(0, S.backT - dt * (cosA > 0.3 ? 2 : 0.5));
    const patience = st.patience * hunt.effects.patience; // Cave Calm
    if (!S.warned && S.backT > patience * 0.6) { S.warned = true; emit({ type: "stalkTell", id: a.id, speciesId: a.speciesId, x: a.x, z: a.z, close: true }); }
    if (S.backT < patience * 0.3) S.warned = false;
    if (S.backT >= patience) {
      if (startCharge(a)) return; // the pounce: a short crouch, then the same charge as a bear
      S.backT = patience * 0.55; // cooldown or someone else is mauling: not now
    }
    S.tell -= dt;
    if (S.tell <= 0 && d < 18) { emit({ type: "stalkTell", id: a.id, speciesId: a.speciesId, x: a.x, z: a.z, close: false }); S.tell = rng.range(5.5, 10); }
    // Where it wants to be: behind the player, `dist` away, a little to one side. Watched (and not lit) it holds still.
    const watched = cosA > 0.35 && sees(a);
    if (watched && d < st.dist * 1.6) { turnTo(a, Math.atan2(dx, dz), dt, 6); return; }
    if (d < st.dist * 0.75) { moveDir(a, -dx / len, -dz / len, st.speed * 0.5 * dt, dt, false, true); return; } // too close: eases away
    const ang = Math.atan2(-fz, -fx) + S.side * 0.6, tx = player.x + Math.cos(ang) * st.dist - a.x, tz = player.z + Math.sin(ang) * st.dist - a.z, left = Math.hypot(tx, tz);
    if (left > 1.2) { moveDir(a, tx / left, tz / left, st.speed * dt, dt); watchStuck(a, dt, st.speed); } else turnTo(a, Math.atan2(dx, dz), dt, 6);
  }

  function startAlert(a, toward, cause = "noise") {
    if (a.state !== "graze" && a.state !== "walk") return;
    a.sleeping = false;
    a.state = "alert"; a.timer = a.sp.alertTime * rng.range(0.85, 1.15); a.panic = false; a.cause = cause;
    a.threat.x = toward.x; a.threat.z = toward.z;
  }

  /** Wind carries scent from the player to the animal when the animal is downwind of them (inside a ~60 degree cone). */
  const scentRadius = a => a.sp.alertRadius * T.scentMult * hunt.effects.scent;
  function scentReaches(a, d) {
    if (T.windless) return !a.sp.skittish && d > 1e-6 && d < a.sp.alertRadius * T.scentOmni; // still air: every way, a short way
    const w = hunt.wind, wl = Math.hypot(w.dx, w.dz);
    if (a.sp.skittish || w.speed < 0.2 || wl < 1e-6 || d >= scentRadius(a) || d < 1e-6) return false;
    return ((a.x - player.x) * w.dx + (a.z - player.z) * w.dz) / (d * wl) > 0.5;
  }

  /**
   * Is this animal where the player can see it (the screen's ground footprint `spawnView` plus VIEW_MARGIN, or within NEAR_KEEP
   * of the player)? Nothing is ever removed while this is true: a chased animal keeps running until it is off screen.
   */
  const VIEW_MARGIN = 7, NEAR_KEEP = 10;
  function inView(a) {
    const dx = a.x - player.x, dz = a.z - player.z, d = Math.hypot(dx, dz);
    if (d < NEAR_KEEP) return true;
    const v = T.spawnView;
    if (!v) return d < T.spawnDist + VIEW_MARGIN;
    const along = dx * v.axis[0] + dz * v.axis[1], across = -dx * v.axis[1] + dz * v.axis[0];
    return Math.abs(along) <= v.depth + VIEW_MARGIN && Math.abs(across) <= v.across + VIEW_MARGIN;
  }

  function removeAnimal(a, reason) {
    const i = animals.indexOf(a);
    if (i >= 0) animals.splice(i, 1);
    const gi = a.group.members.indexOf(a);
    if (gi >= 0) a.group.members.splice(gi, 1);
    if (!a.group.members.length) groups.splice(groups.indexOf(a.group), 1);
    emit({ type: "despawn", id: a.id, speciesId: a.speciesId, reason, x: a.x, z: a.z, quality: a.quality, drifted: !!a.drift });
  }

  function updateAnimal(a, dt) {
    if (a.frozen) return;
    if (a.scripted) {
      a.x += a.scripted.vx * dt; a.z += a.scripted.vz * dt;
      a.facing = Math.atan2(a.scripted.vx, a.scripted.vz);
      return;
    }
    const sp = a.sp;
    const dx = player.x - a.x, dz = player.z - a.z, d = Math.hypot(dx, dz);
    a.dist = d;
    if (a.state === "down") {
      a.timer -= dt;
      if (a.drift) {
        const gx = a.drift.x - a.x, gz = a.drift.z - a.z, left = Math.hypot(gx, gz);
        if (left > 0.05) { const step = Math.min(left, DRIFT_SPEED * dt); a.x += gx / left * step; a.z += gz / left * step; }
      }
      if (a.timer <= 0) { if (a.drift) { a.x = a.drift.x; a.z = a.drift.z; } removeAnimal(a, "down"); }
      return;
    }
    if (d > T.despawnDist && !inView(a)) { removeAnimal(a, a.hits > 0 ? "escaped" : "far"); return; }
    // Calm, unhurt animals left far behind give their place to new ones near the player (out of view, nobody sees it).
    if (d > T.recycleDist && a.hits === 0 && !sp.danger && (a.state === "graze" || a.state === "walk") && !inView(a)) { removeAnimal(a, "far"); return; }
    if (sp.danger && (mauling(a) || a.state === "retreat")) { updateMauler(a, dt, d, dx, dz); return; }

    if (a.state === "graze" || a.state === "walk") {
      if (a.state === "graze") a.walkWatch = null; // standing still is not being stuck
      if (sp.danger && d < surpriseRadius(a) && startCharge(a)) return; // walked right up to a bear
      if (a.sleeping) { a.timer = 5; return; } // a sleeper only wakes when you step too close (above), are hit or make a loud noise
      // Skittish animals (open mountain slopes) skip the stare and bolt the moment they notice you.
      if (hunt.time >= a.calmUntil) {
        if (d < noticeRadius(a) && sees(a)) { const cause = noticeCause(a, d); if (stalker(a)) startStalk(a); else if (sp.skittish || driving()) startFlee(a, player, true, cause); else startAlert(a, player, cause); return; }
        if (scentReaches(a, d)) { if (stalker(a)) startStalk(a); else startAlert(a, player, "scent"); return; }
      }
      if (sp.flier) { a.flying = true; a.y = 1.15 + 0.4 * Math.sin(hunt.time * 2.3 + a.id * 1.7); } // bats flutter in a loose swarm
      a.timer -= dt;
      if (a.state === "graze") {
        if (a.timer <= 0) {
          const ang = rng.range(0, TAU), r = rng.range(1, sp.wander);
          const tx = a.home.x + Math.cos(ang) * r, tz = a.home.z + Math.sin(ang) * r;
          if (canStand(a, tx, tz)) { a.target = { x: tx, z: tz }; a.state = "walk"; a.timer = 12; }
          else a.timer = 1;
        }
      } else {
        const tx = a.target.x - a.x, tz = a.target.z - a.z, left = Math.hypot(tx, tz);
        if (left < 0.25 || a.timer <= 0) { a.state = "graze"; a.timer = rng.range(3, 9); }
        else if (!moveDir(a, tx / left, tz / left, sp.walk * dt, dt)) { a.state = "graze"; a.timer = 2; a.target = null; }
        else watchStuck(a, dt, sp.walk);
      }
      return;
    }

    if (a.state === "stalk") { updateStalk(a, dt, d, dx, dz); return; }

    if (a.state === "alert") {
      turnTo(a, Math.atan2(player.x - a.x, player.z - a.z), dt, 6);
      if (sp.danger && d < surpriseRadius(a) && startCharge(a)) return;
      a.timer -= dt;
      const radius = noticeRadius(a);
      if (driving() && !a.panic && d < radius) { spook(a, "noise"); return; } // no time to stare at an engine
      if (a.panic) { if (a.timer <= 0) { a.panic = false; startFlee(a, a.threat, false, a.cause ?? "noise"); } return; }
      if (d < radius * 0.6) spook(a, a.cause ?? "noise");
      else if (a.timer <= 0) {
        if (d < radius * 0.85) spook(a, a.cause ?? "noise");
        else if (a.cause === "scent" && scentReaches(a, d)) spook(a, "scent"); // still upwind of it: it has your scent
        else { a.state = "graze"; a.timer = rng.range(2, 5); a.calmUntil = hunt.time + 3; }
      }
      return;
    }

    if (a.state === "trot") {
      a.timer -= dt;
      const ux = a.x - player.x, uz = a.z - player.z, len = Math.hypot(ux, uz) || 1;
      moveDir(a, ux / len, uz / len, sp.walk * 2.2 * dt, dt, false, true);
      watchStuck(a, dt, sp.walk * 2.2);
      if (a.timer <= 0) { a.state = "alert"; a.timer = 0.8; a.panic = true; a.threat.x = player.x; a.threat.z = player.z; }
      return;
    }

    // flee / wounded: run away from the threat point (the player until something else scared it)
    a.fleeT += dt;
    if (a.chase) { a.threat.x = player.x; a.threat.z = player.z; }
    let ux = a.x - a.threat.x, uz = a.z - a.threat.z, len = Math.hypot(ux, uz) || 1;
    ux /= len; uz /= len;
    const awayX = ux, awayZ = uz;
    { const c = Math.cos(a.fleeJit ?? 0), s = Math.sin(a.fleeJit ?? 0); [ux, uz] = [ux * c - uz * s, ux * s + uz * c]; } // a little jitter, never toward the threat
    let runMult = 1;
    // Skittish animals (open slopes) bolt across the slope rather than straight away, so a walker sees them run past.
    if (a.state === "flee" && sp.skittish && !a.flying && a.fleeT < T.skittishRun.time && !driving()) {
      const turn = a.fleeSide * T.skittishRun.turn, c = Math.cos(turn), s = Math.sin(turn);
      [ux, uz] = [ux * c - uz * s, ux * s + uz * c];
      runMult = T.skittishRun.speed;
    }
    // Near the edge of the ground: bend back toward the middle so animals are not pinned against it.
    const mx = (bounds.minX + bounds.maxX) / 2 - a.x, mz = (bounds.minZ + bounds.maxZ) / 2 - a.z;
    const edge = Math.min(a.x - bounds.minX, bounds.maxX - a.x, a.z - bounds.minZ, bounds.maxZ - a.z);
    if (edge < 8) {
      let k = (1 - edge / 8) * 0.8;
      const ml = Math.hypot(mx, mz) || 1;
      let bx = ux * (1 - k) + (mx / ml) * k, bz = uz * (1 - k) + (mz / ml) * k;
      while (k > 0.05 && (bx * awayX + bz * awayZ) / (Math.hypot(bx, bz) || 1) < 0.4) { // never bend back across the threat
        k *= 0.5; bx = ux * (1 - k) + (mx / ml) * k; bz = uz * (1 - k) + (mz / ml) * k;
      }
      if ((bx * awayX + bz * awayZ) / (Math.hypot(bx, bz) || 1) >= 0.4) { ux = bx; uz = bz; }
    }
    const speed = sp.flee * (a.state === "wounded" ? 0.75 : 1) * runMult;
    if (a.flying) {
      a.flyT += dt;
      moveDir(a, ux, uz, speed * dt, dt, true); // birds fly over trees but stay inside the map
      a.y = Math.min(3.2, a.flyT * 5);
      if (a.flyT > 2.8 && (!inView(a) || a.flyT > 14)) removeAnimal(a, "flew"); // flies on until off screen (14 s cap: pinned at the map edge)
      return;
    }
    if (a.atBay) turnTo(a, Math.atan2(player.x - a.x, player.z - a.z), dt, 6); // cornered and hurt: it stands and faces you
    else { moveDir(a, ux, uz, speed * dt, dt, false, true); watchStuck(a, dt, speed); }
    if (a.state === "flee" && a.fleeT > 3.5 && d > sp.alertRadius * 2) {
      a.state = "graze"; a.timer = rng.range(2, 5); a.home = { x: a.x, z: a.z }; a.calmUntil = hunt.time + 4;
    }
    if (a.state === "wounded" && a.fleeT > 40 && !inView(a)) removeAnimal(a, "escaped"); // it runs out of the screen first
  }

  // ---- shots -----------------------------------------------------------------------------------------------
  function drop(a, quality, by = null) {
    a.state = "down"; a.timer = 1.1; a.quality = quality; a.flying = false; a.y = 0;
    // Dead on the water: it drifts to the nearest shore (the bundle appears there) and floats meanwhile.
    a.floating = !!wetAt(a.x, a.z);
    a.drift = null;
    if (a.floating && shoreOf) {
      const shore = shoreOf(a.x, a.z);
      if (shore) { a.drift = shore; a.timer = Math.min(40, Math.hypot(shore.x - a.x, shore.z - a.z) / DRIFT_SPEED + 0.8); }
    }
    hunt.stats.kills++;
    emit({ type: "down", id: a.id, speciesId: a.speciesId, quality, value: a.sp.value, x: a.x, z: a.z, by, drifting: !!a.drift });
  }

  /** Resolve a shot where it stopped: hit = { animal, zone } for an eligible animal, blocked = the shot was stopped. */
  function landShot(p, hit = null, blocked = false) {
    const w = WEAPONS[p.wid];
    const living = animals.filter(alive);
    const best = hit?.animal ?? null, bestZone = hit?.zone ?? null;
    const shooter = { x: p.fromX, z: p.fromZ };
    if (best) {
      const a = best;
      hunt.stats.hits++;
      if (bestZone === "vital") {
        hunt.stats.vital++;
        emit({ type: "hit", zone: "vital", quality: "clean", id: a.id, speciesId: a.speciesId, weapon: p.wid, x: a.x, z: a.z });
        drop(a, "clean");
      } else if (a.sp.size === "small") {
        // Small animals drop from any hit, cleanly.
        hunt.stats.body++;
        emit({ type: "hit", zone: "body", quality: "clean", id: a.id, speciesId: a.speciesId, weapon: p.wid, x: a.x, z: a.z });
        drop(a, "clean");
      } else {
        hunt.stats.body++;
        // A body hit on a big animal drops it with bigKillChance; otherwise it is wounded (the second hit, or third, drops it).
        const lucky = rng.next() < (a.sp.bigKillChance ?? T.bigKillChance) + hunt.effects.bigKill;
        a.hits++;
        if (lucky || a.hits >= a.sp.bodyHits) {
          emit({ type: "hit", zone: "body", quality: "good", id: a.id, speciesId: a.speciesId, weapon: p.wid, x: a.x, z: a.z });
          drop(a, "good");
        } else {
          emit({ type: "hit", zone: "body", quality: "wounded", id: a.id, speciesId: a.speciesId, weapon: p.wid, x: a.x, z: a.z });
          emit({ type: "wound", id: a.id, speciesId: a.speciesId, x: a.x, z: a.z });
          a.limp = true;
          // A hurt bear charges instead of fleeing (and keeps charging, or retreating, when hit again).
          if (!(a.sp.danger && (mauling(a) || a.state === "retreat" || startCharge(a)))) {
            a.state = "idle"; // force startFlee to re-run even if it was already running
            startFlee(a, shooter);
          }
        }
      }
    } else {
      hunt.stats.misses++;
      if (blocked) hunt.stats.blocked = (hunt.stats.blocked ?? 0) + 1;
      emit({ type: blocked ? "blocked" : "miss", weapon: p.wid, x: p.x, z: p.z, dirX: p.dirX, dirZ: p.dirZ });
    }
    // Everything that heard it. Loud shots send all of it running; quiet ones only startle what is close.
    let scared = 0;
    for (const a of living) {
      if (a === best || !alive(a)) continue;
      const fromShooter = Math.hypot(a.x - shooter.x, a.z - shooter.z), fromImpact = Math.hypot(a.x - p.x, a.z - p.z);
      if (w.loud ? fromShooter < w.noise * T.loudNoiseMult : (fromImpact < 3.5 || a.id === p.targetId) && !best) {
        const before = a.state;
        startFlee(a, shooter, true, "noise");
        if (a.state !== before) scared++;
      } else if (!w.loud && fromShooter < w.noise) startAlert(a, shooter);
    }
    if (scared) emit({ type: "scare", count: scared, x: p.x, z: p.z });
    if (w.loud && T.roost) emit({ type: "burst", x: T.roost.x, z: T.roost.z }); // the echo wakes the whole roost
    // The animal that was hit can still alarm the quiet-shot group mates.
    if (best && !w.loud) for (const m of best.group.members) if (m !== best && alive(m)) startAlert(m, shooter);
  }

  function fire(weaponOrId, { from, target, aimTime = 0, moving = false }) {
    const w = typeof weaponOrId === "string" ? WEAPONS[weaponOrId] : weaponOrId;
    const dist = Math.hypot(target.x - from.x, target.z - from.z);
    const spread = aimSpread(w, { aimTime, moving, dist });
    const ang = rng.range(0, TAU), rr = spread * Math.sqrt(rng.next());
    let toX = target.x + Math.cos(ang) * rr, toZ = target.z + Math.sin(ang) * rr;
    let flight = Math.hypot(toX - from.x, toZ - from.z);
    const dirX = flight > 1e-6 ? (toX - from.x) / flight : 0, dirZ = flight > 1e-6 ? (toZ - from.z) / flight : 1;
    // A bullet does not stop at the reticle: it keeps going along the line until it hits something or runs out.
    // An arrow comes down where it was aimed.
    if (!w.arc) { flight = Math.max(flight, w.falloff + 6); toX = from.x + dirX * flight; toZ = from.z + dirZ * flight; }
    let targetId = null, nearest = 2.5;
    for (const a of animals) {
      const d = Math.hypot(a.x - target.x, a.z - target.z);
      if (alive(a) && d < nearest) { nearest = d; targetId = a.id; }
    }
    const p = {
      id: hunt.nextId++, wid: w.id, fromX: from.x, fromZ: from.z, toX, toZ, x: from.x, z: from.z, y: 1.1,
      t: 0, T: Math.max(0.02, flight / w.speed), flight, spread, aimX: target.x, aimZ: target.z, dist, targetId, dirX, dirZ,
    };
    projectiles.push(p);
    // Skittish game bolts at the twang of a quiet bow within its alert radius, before the arrow lands (a loud shot scares everything anyway).
    if (!w.loud) for (const a of animals) if (a.sp.skittish && alive(a) && Math.hypot(a.x - from.x, a.z - from.z) < a.sp.alertRadius) startFlee(a, from, true, "noise");
    hunt.stats.shots++;
    if (w.loud) hunt.quiet = T.quietAfterLoud;
    emit({ type: "shot", weapon: w.id, x: from.x, z: from.z, spread, dist });
    emit({ type: "noise", x: from.x, z: from.z, radius: w.noise, loud: w.loud });
    return p;
  }

  function updateProjectiles(dt) {
    const { dx, dz, speed } = hunt.wind;
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i], w = WEAPONS[p.wid];
      p.t += dt;
      // Wind pushes the landing point while the shot is in the air.
      const push = speed * w.drift * 0.35 * dt;
      p.toX += dx * push; p.toZ += dz * push;
      const u = Math.min(1, p.t / p.T), px = p.x, pz = p.z;
      const nx = p.fromX + (p.toX - p.fromX) * u, nz = p.fromZ + (p.toZ - p.fromZ) * u;
      // Sweep this tick's stretch of the line: the first tree, rock or animal on it stops the shot.
      const u0 = Math.min(1, (p.t - dt) / p.T);
      const heightAt = t => shotHeight(p, w, u0 + (u - u0) * t);
      const block = firstObstacle(obstacles, px, pz, nx, nz, heightAt);
      let wallT = null; // rock (the mine's walls) stops a shot too
      if (solidAt) { const steps = Math.max(1, Math.ceil(Math.hypot(nx - px, nz - pz) / 0.4)); for (let k = 1; k <= steps; k++) if (solidAt(px + (nx - px) * k / steps, pz + (nz - pz) * k / steps)) { wallT = k / steps; break; } }
      let hit = null;
      for (const a of animals) {
        if (!alive(a) || !canHitAt(a.x, a.z)) continue; // an animal in a closed area is not there for the shot: it flies past
        const t = segmentZone(a, "body", px, pz, nx, nz);
        // An arrow high in its arc sails over an animal; it only strikes on the way down.
        if (t !== null && heightAt(t) <= (a.flying ? 3 : a.sp.height ?? 1.3) && (!hit || t < hit.t)) hit = { t, animal: a };
      }
      const stopT = Math.min(block?.t ?? 2, wallT ?? 2, hit?.t ?? 2);
      const k = stopT <= 1 ? stopT : 1;
      p.x = px + (nx - px) * k; p.z = pz + (nz - pz) * k;
      p.y = shotHeight(p, w, u0 + (u - u0) * k);
      p.u = u;
      if (hit && hit.t === stopT) {
        // Struck the body; the vital zone counts if the line through the animal crosses the chest.
        const ex = p.x + p.dirX * 3, ez = p.z + p.dirZ * 3;
        hit.zone = segmentZone(hit.animal, "vital", p.x, p.z, ex, ez, T.vitalScale * hunt.effects.vital) !== null ? "vital" : "body";
        projectiles.splice(i, 1); landShot(p, hit);
      } else if (stopT <= 1) {
        projectiles.splice(i, 1); landShot(p, null, true);
      } else if (u >= 1) { projectiles.splice(i, 1); landShot(p); }
    }
  }

  // ---- public ----------------------------------------------------------------------------------------------
  let prevX = 0, prevZ = 0;
  /**
   * A bike or truck at speed that touches an animal's body ellipse (the path since last frame counts): small animals and
   * lucky big ones drop as a "good" (not clean) kill, other big ones are wounded and flee; a bear is only knocked off
   * (wounded, never killed). Nothing happens in a closed spot (canHitAt) or below VEHICLE_HIT.minSpeed.
   */
  function runOver(px, pz) {
    const v = VEHICLE_HIT[player.vehicle];
    if (!v || player.speed < v.minSpeed || !canHitAt(player.x, player.z)) return;
    const seg = Math.hypot(player.x - px, player.z - pz), n = seg > 0.3 && seg < 4 ? Math.ceil(seg / 0.3) : 1;
    for (const a of animals) {
      if (!a || !alive(a) || a.flying || a.scripted || !canHitAt(a.x, a.z) || hunt.time - (a.vehHit ?? -9) < 1.5) continue;
      const e = animalZone(a, "body"), s = Math.sin(a.facing), c = Math.cos(a.facing);
      let touched = false;
      for (let i = 1; i <= n && !touched; i++) {
        const t = n === 1 ? 1 : i / n, dx = px + (player.x - px) * t - e.x, dz = pz + (player.z - pz) * t - e.z;
        const lf = dx * s + dz * c, lr = dx * c - dz * s;
        touched = (lr / (e.rx + v.radius)) ** 2 + (lf / (e.rz + v.radius)) ** 2 <= 1;
      }
      if (!touched) continue;
      a.vehHit = hunt.time;
      hunt.stats.hits++; hunt.stats.body++;
      if (a.sp.danger || (a.sp.size !== "small" && rng.next() >= (a.sp.bigKillChance ?? T.bigKillChance) + hunt.effects.bigKill)) {
        if (a.state === "flee" && a.sp.danger) continue;
        a.hits++; a.limp = true;
        emit({ type: "hit", zone: "body", quality: "wounded", id: a.id, speciesId: a.speciesId, weapon: "vehicle", x: a.x, z: a.z });
        emit({ type: "wound", id: a.id, speciesId: a.speciesId, x: a.x, z: a.z });
        if (!a.sp.danger && a.hits >= a.sp.bodyHits) { drop(a, "good", "vehicle"); continue; }
        a.state = "idle";
        startFlee(a, player, true, "noise");
      } else {
        emit({ type: "hit", zone: "body", quality: "good", id: a.id, speciesId: a.speciesId, weapon: "vehicle", x: a.x, z: a.z });
        drop(a, "good", "vehicle");
      }
    }
  }

  function update(dt, { player: pl, wind } = {}) {
    events.splice(0, delivered);
    prevX = player.x; prevZ = player.z;
    if (pl) {
      const mx = pl.x - player.x, mz = pl.z - player.z;
      prevX = player.x; prevZ = player.z;
      if (mx * mx + mz * mz > 1e-4 && mx * mx + mz * mz < 25) hunt.heading = { ang: Math.atan2(mz, mx) }; // which way the player last walked
      player.x = pl.x; player.z = pl.z; player.moving = !!pl.moving; player.sneak = !!pl.sneak;
      player.facing = pl.facing ?? player.facing;
      player.flashlight = !!pl.flashlight;
      player.safe = !!pl.safe;
      player.vehicle = pl.vehicle ?? null; player.speed = pl.speed ?? 0;
    }
    if (groundAt) hunt.ground = groundAt(player.x, player.z);
    if (wind) { hunt.wind.dx = wind.dx; hunt.wind.dz = wind.dz; hunt.wind.speed = wind.speed; }
    hunt.time += dt;
    hunt.attackCooldown = Math.max(0, hunt.attackCooldown - dt);
    director(dt);
    for (let i = animals.length - 1; i >= 0; i--) if (animals[i]) updateAnimal(animals[i], dt);
    runOver(prevX, prevZ);
    updateProjectiles(dt);
    delivered = events.length;
    return hunt;
  }

  Object.assign(hunt, {
    obstacles, update, fire, spawnNow, aimSpread, spawn: (speciesId, x, z, count, wet = false) => makeGroup(speciesId, x, z, count, wet),
    setBucket(b) { if (TIME_BUCKETS.includes(b)) hunt.bucket = b; },
    setSought(id, pity = 0) { hunt.sought = species[id] ? id : null; hunt.pity = hunt.sought ? Math.max(0, pity | 0) : 0; },
    setTuning(partial) { Object.assign(T, partial); },
    animalAt(x, z, pad = 0) {
      let best = null, bd = Infinity;
      for (const a of animals) {
        if (!alive(a)) continue;
        const b = animalZone(a, "body"), d = Math.hypot(x - b.x, z - b.z);
        if (d < Math.max(b.rx, b.rz) + pad && d < bd) { best = a; bd = d; }
      }
      return best;
    },
    reset() {
      hunt.heading = null; animals.length = 0; projectiles.length = 0; events.length = 0; groups.length = 0; delivered = 0;
      Object.assign(hunt, { pity: 0, quiet: 0, time: 0, spawnTimer: 2, attackCooldown: 0, attacks: 0 });
      Object.assign(hunt.stats, { shots: 0, hits: 0, vital: 0, body: 0, misses: 0, kills: 0 });
    },
    activeGroups,
  });
  return hunt;
}
