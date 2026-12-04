// Hunting rules (pure: no DOM, no Three.js). Shots really fly, wind pushes them, and on arrival the shot is tested
// against the animal's hit ellipses where the animal is NOW, so running targets need leading.
// The encounter director keeps animals rare: a small group budget, out-of-view spawns, a quiet period after loud shots
// and a pity counter for a "sought" species. Coordinates are the ground plane (x, z); facing 0 looks along +z.

const TAU = Math.PI * 2;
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
    id: "hare", name: "Hare", kind: "mammal", value: 30, weights: { dawn: 3, day: 3, dusk: 3, night: 1 },
    walk: 1.4, flee: 8.5, alertRadius: 7, alertTime: 1.2, groupSize: [1, 1], bodyHits: 1, wander: 4,
    body: { rx: 0.25, rz: 0.42, cz: 0 }, vital: { rx: 0.11, rz: 0.12, cz: 0.2 },
  },
  pheasant: {
    id: "pheasant", name: "Pheasant", kind: "bird", value: 45, weights: { dawn: 3, day: 2, dusk: 2, night: 0 },
    walk: 1.0, flee: 9, alertRadius: 6, alertTime: 0.9, groupSize: [1, 2], bodyHits: 1, wander: 3,
    body: { rx: 0.24, rz: 0.34, cz: 0 }, vital: { rx: 0.1, rz: 0.11, cz: 0.15 },
  },
  roe: {
    id: "roe", name: "Roe deer", kind: "mammal", value: 110, weights: { dawn: 4, day: 1.5, dusk: 4, night: 1 },
    walk: 1.5, flee: 8, alertRadius: 10, alertTime: 2.4, groupSize: [1, 3], bodyHits: 2, wander: 6,
    body: { rx: 0.38, rz: 0.8, cz: 0 }, vital: { rx: 0.17, rz: 0.18, cz: 0.42 },
  },
  boar: {
    id: "boar", name: "Wild boar", kind: "mammal", value: 160, weights: { dawn: 1, day: 1, dusk: 2, night: 3 },
    walk: 1.3, flee: 6.5, alertRadius: 8, alertTime: 3, groupSize: [1, 3], bodyHits: 3, wander: 5,
    body: { rx: 0.5, rz: 0.88, cz: 0 }, vital: { rx: 0.2, rz: 0.22, cz: 0.45 },
  },
  fox: {
    id: "fox", name: "Red fox", kind: "mammal", value: 120, weights: { dawn: 1.2, day: 0.4, dusk: 3, night: 3 },
    walk: 1.6, flee: 9, alertRadius: 9, alertTime: 1.3, groupSize: [1, 1], bodyHits: 1, wander: 7, lookBack: true,
    body: { rx: 0.27, rz: 0.55, cz: 0 }, vital: { rx: 0.12, rz: 0.13, cz: 0.28 },
  },
  stag: {
    id: "stag", name: "White stag", kind: "mammal", value: 800, weights: { dawn: 0.45, day: 0.05, dusk: 0.3, night: 0.1 },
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
export function animalZone(a, zone, vitalScale = 1) {
  const e = a.sp[zone], s = Math.sin(a.facing), c = Math.cos(a.facing), k = zone === "vital" ? vitalScale : 1;
  return { x: a.x + s * e.cz, z: a.z + c * e.cz, rx: e.rx * k, rz: e.rz * k, facing: a.facing };
}

/** "vital" | "body" | null for a point on the ground. */
export function hitTest(a, x, z, vitalScale = 1) {
  for (const zone of ["vital", "body"]) {
    const e = animalZone(a, zone, vitalScale);
    const dx = x - e.x, dz = z - e.z, s = Math.sin(a.facing), c = Math.cos(a.facing);
    const lz = dx * s + dz * c, lx = dx * c - dz * s;
    if ((lx * lx) / (e.rx * e.rx) + (lz * lz) / (e.rz * e.rz) <= 1) return zone;
  }
  return null;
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
 * for it (`sp.grounds`). hunt.effects holds skill multipliers { notice, vital } (1 = none).
 * eligible(sp): may this species spawn right now (legends check their time, weather and once-a-day rule here).
 * spawnOk(sp, x, z): may this species appear at this spot (the Golden Pheasant only at the reed edge of a pool).
 * The pity counter for a sought species only counts groups spawned while the sought one was eligible too.
 */
export function createHunt(rng, { bounds = { minX: -60, maxX: 60, minZ: -60, maxZ: 60 }, isWalkable = () => true, bucket = "day", sought = null, tuning = {}, obstacles = [], species = ANIMALS_DEMO, groundAt = null, eligible = () => true, spawnOk = () => true } = {}) {
  const T = { spawning: true, groupBudget: 2, spawnDist: 28, spawnInterval: [20, 45], pityN: 4, vitalScale: 1, despawnDist: 45, quietAfterLoud: 60, ...tuning };
  const hunt = {
    animals: [], projectiles: [], events: [], groups: [], tuning: T, bounds,
    bucket, sought, pity: 0, quiet: 0, time: 0, spawnTimer: 2, nextId: 1,
    stats: { shots: 0, hits: 0, vital: 0, body: 0, misses: 0, kills: 0 },
    player: { x: 0, z: 0, moving: false, sneak: false }, wind: { dx: 0, dz: 0, speed: 0 },
    species, ground: null, effects: { notice: 1, vital: 1 },
  };
  const { animals, projectiles, events, groups, player } = hunt;
  let delivered = 0; // events already handed out by the previous update (shots fired between updates are kept)
  const emit = ev => events.push(ev);
  const inBounds = (x, z) => x > bounds.minX + 1 && x < bounds.maxX - 1 && z > bounds.minZ + 1 && z < bounds.maxZ - 1;
  const alive = a => a.state !== "down";

  // ---- spawning --------------------------------------------------------------------------------------------
  function makeGroup(speciesId, x, z, count) {
    const sp = species[speciesId];
    if (!sp) return null;
    const n = count ?? sp.groupSize[0] + Math.floor(rng.next() * (sp.groupSize[1] - sp.groupSize[0] + 1));
    const group = { id: hunt.nextId++, speciesId, members: [] };
    for (let i = 0; i < n; i++) {
      const ang = rng.range(0, TAU), r = i ? rng.range(1.2, 3) : 0;
      const px = x + Math.cos(ang) * r, pz = z + Math.sin(ang) * r;
      const a = {
        id: hunt.nextId++, speciesId, sp, group, x: inBounds(px, pz) ? px : x, z: inBounds(px, pz) ? pz : z, y: 0, facing: rng.range(0, TAU),
        state: "graze", timer: rng.range(1, 6), home: { x, z }, target: null, threat: { x: 0, z: 0 },
        hits: 0, limp: false, flying: false, flyT: 0, fleeT: 0, calmUntil: 0, dist: 0, panic: false, born: hunt.time,
      };
      group.members.push(a);
      animals.push(a);
      emit({ type: "spawn", id: a.id, speciesId, x: a.x, z: a.z });
    }
    groups.push(group);
    return group;
  }

  const livesHere = sp => (!hunt.ground || !sp.grounds || sp.grounds.includes(hunt.ground)) && eligible(sp);
  const soughtHere = () => !!hunt.sought && !!species[hunt.sought] && livesHere(species[hunt.sought]);
  function pickSpecies() {
    if (soughtHere() && hunt.pity >= T.pityN) return hunt.sought;
    const table = Object.values(species).filter(livesHere);
    let total = 0;
    for (const sp of table) total += sp.weights[hunt.bucket] ?? 0;
    if (total <= 0) return null;
    let roll = rng.next() * total;
    for (const sp of table) {
      roll -= sp.weights[hunt.bucket] ?? 0;
      if (roll <= 0) return sp.id;
    }
    return table[table.length - 1].id;
  }

  /** A spot out of view: at least spawnDist from the player, on the ground and walkable. */
  function spawnSpot(sp = null) {
    for (let i = 0; i < 24; i++) {
      const ang = rng.range(0, TAU), d = T.spawnDist + 3 + rng.range(0, 12);
      const x = player.x + Math.cos(ang) * d, z = player.z + Math.sin(ang) * d;
      if (inBounds(x, z) && isWalkable(x, z) && (!groundAt || groundAt(x, z) === hunt.ground) && (!sp || spawnOk(sp, x, z))) return { x, z };
    }
    return null;
  }

  // Director spawn (counts toward the pity counter). Returns the group or null.
  function spawnNow(speciesId) {
    let spot = spawnSpot();
    if (!spot) return null;
    const counts = soughtHere(); // checked before the spawn: a legend's once-a-day rule flips on its own spawn
    const id = speciesId ?? pickSpecies();
    if (!id) return null;
    // A species with a place of its own looks again for a spot it likes; none in reach means no spawn this time.
    if (species[id] && !spawnOk(species[id], spot.x, spot.z) && !(spot = spawnSpot(species[id]))) return null;
    const group = makeGroup(id, spot.x, spot.z);
    if (group && hunt.sought) hunt.pity = id === hunt.sought ? 0 : counts ? hunt.pity + 1 : hunt.pity;
    return group;
  }

  const activeGroups = () => groups.filter(g => g.members.some(alive)).length;

  function director(dt) {
    hunt.quiet = Math.max(0, hunt.quiet - dt);
    hunt.spawnTimer -= dt;
    if (hunt.spawnTimer > 0) return;
    if (!T.spawning || hunt.quiet > 0 || activeGroups() >= T.groupBudget || (groundAt && !hunt.ground)) { hunt.spawnTimer = 1; return; }
    hunt.spawnTimer = spawnNow() ? rng.range(T.spawnInterval[0], T.spawnInterval[1]) : 1.5;
  }

  // ---- animal behaviour ------------------------------------------------------------------------------------
  function turnTo(a, ang, dt, rate = 10) {
    let d = ang - a.facing;
    d = ((d + Math.PI) % TAU + TAU) % TAU - Math.PI;
    a.facing += d * Math.min(1, dt * rate);
  }

  /** Move along (ux, uz); sidesteps around blocked ground. */
  function moveDir(a, ux, uz, step, dt, free = false) {
    for (const off of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) {
      const c = Math.cos(off), s = Math.sin(off), vx = ux * c - uz * s, vz = ux * s + uz * c;
      const nx = a.x + vx * step, nz = a.z + vz * step;
      if (free || (inBounds(nx, nz) && isWalkable(nx, nz))) {
        a.x = nx; a.z = nz;
        turnTo(a, Math.atan2(vx, vz), dt);
        return true;
      }
    }
    return false;
  }

  function noticeRadius(a) {
    return a.sp.alertRadius * (player.sneak ? 0.7 : player.moving ? 1.25 : 1) * hunt.effects.notice;
  }

  /** Start fleeing from a point; wounded animals keep their limp. Group mates follow after a short beat. */
  function startFlee(a, from, spread = true) {
    if (!alive(a) || a.state === "flee" || a.state === "wounded") return;
    a.threat.x = from.x; a.threat.z = from.z;
    a.chase = from === player;
    a.state = a.hits > 0 ? "wounded" : "flee";
    a.limp = a.hits > 0;
    a.fleeT = 0; a.flyT = 0;
    a.flying = a.sp.kind === "bird";
    emit({ type: "flee", id: a.id, speciesId: a.speciesId, x: a.x, z: a.z });
    if (!spread) return;
    for (const m of a.group.members) {
      if (m === a || !alive(m) || m.state === "flee" || m.state === "wounded" || m.state === "alert") continue;
      if (Math.hypot(m.x - a.x, m.z - a.z) < 16) { m.state = "alert"; m.timer = rng.range(0.1, 0.4); m.panic = true; m.threat.x = from.x; m.threat.z = from.z; }
    }
  }

  // Alert is over: foxes trot off and glance back once before bolting, everything else runs.
  function spook(a) {
    if (a.sp.lookBack && !a.looked) { a.looked = true; a.state = "trot"; a.timer = 1.1; a.limp = false; return; }
    startFlee(a, player);
  }

  function startAlert(a, toward) {
    if (a.state !== "graze" && a.state !== "walk") return;
    a.state = "alert"; a.timer = a.sp.alertTime * rng.range(0.85, 1.15); a.panic = false;
    a.threat.x = toward.x; a.threat.z = toward.z;
  }

  function removeAnimal(a, reason) {
    const i = animals.indexOf(a);
    if (i >= 0) animals.splice(i, 1);
    const gi = a.group.members.indexOf(a);
    if (gi >= 0) a.group.members.splice(gi, 1);
    if (!a.group.members.length) groups.splice(groups.indexOf(a.group), 1);
    emit({ type: "despawn", id: a.id, speciesId: a.speciesId, reason, x: a.x, z: a.z, quality: a.quality });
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
      if (a.timer <= 0) removeAnimal(a, "down");
      return;
    }
    if (d > T.despawnDist) { removeAnimal(a, a.hits > 0 ? "escaped" : "far"); return; }

    if (a.state === "graze" || a.state === "walk") {
      // Skittish animals (open mountain slopes) skip the stare and bolt the moment they notice you.
      if (d < noticeRadius(a) && hunt.time >= a.calmUntil) { if (sp.skittish) startFlee(a, player); else startAlert(a, player); return; }
      a.timer -= dt;
      if (a.state === "graze") {
        if (a.timer <= 0) {
          const ang = rng.range(0, TAU), r = rng.range(1, sp.wander);
          const tx = a.home.x + Math.cos(ang) * r, tz = a.home.z + Math.sin(ang) * r;
          if (inBounds(tx, tz) && isWalkable(tx, tz)) { a.target = { x: tx, z: tz }; a.state = "walk"; a.timer = 12; }
          else a.timer = 1;
        }
      } else {
        const tx = a.target.x - a.x, tz = a.target.z - a.z, left = Math.hypot(tx, tz);
        if (left < 0.25 || a.timer <= 0) { a.state = "graze"; a.timer = rng.range(3, 9); }
        else if (!moveDir(a, tx / left, tz / left, sp.walk * dt, dt)) { a.state = "graze"; a.timer = 2; }
      }
      return;
    }

    if (a.state === "alert") {
      turnTo(a, Math.atan2(player.x - a.x, player.z - a.z), dt, 6);
      a.timer -= dt;
      const radius = noticeRadius(a);
      if (a.panic) { if (a.timer <= 0) { a.panic = false; startFlee(a, a.threat, false); } return; }
      if (d < radius * 0.6) spook(a);
      else if (a.timer <= 0) {
        if (d < radius * 0.85) spook(a);
        else { a.state = "graze"; a.timer = rng.range(2, 5); a.calmUntil = hunt.time + 3; }
      }
      return;
    }

    if (a.state === "trot") {
      a.timer -= dt;
      const ux = a.x - player.x, uz = a.z - player.z, len = Math.hypot(ux, uz) || 1;
      moveDir(a, ux / len, uz / len, sp.walk * 2.2 * dt, dt);
      if (a.timer <= 0) { a.state = "alert"; a.timer = 0.8; a.panic = true; a.threat.x = player.x; a.threat.z = player.z; }
      return;
    }

    // flee / wounded: run away from the threat point (the player until something else scared it)
    a.fleeT += dt;
    if (a.chase) { a.threat.x = player.x; a.threat.z = player.z; }
    let ux = a.x - a.threat.x, uz = a.z - a.threat.z, len = Math.hypot(ux, uz) || 1;
    ux /= len; uz /= len;
    // Near the edge of the ground: bend back toward the middle so animals are not pinned against it.
    const mx = (bounds.minX + bounds.maxX) / 2 - a.x, mz = (bounds.minZ + bounds.maxZ) / 2 - a.z;
    const edge = Math.min(a.x - bounds.minX, bounds.maxX - a.x, a.z - bounds.minZ, bounds.maxZ - a.z);
    if (edge < 8) {
      const k = (1 - edge / 8) * 0.8, ml = Math.hypot(mx, mz) || 1;
      ux = ux * (1 - k) + (mx / ml) * k; uz = uz * (1 - k) + (mz / ml) * k;
    }
    const speed = sp.flee * (a.state === "wounded" ? 0.75 : 1);
    if (a.flying) {
      a.flyT += dt;
      moveDir(a, ux, uz, speed * dt, dt, true);
      a.y = Math.min(3.2, a.flyT * 5);
      if (a.flyT > 2.8) removeAnimal(a, "flew");
      return;
    }
    moveDir(a, ux, uz, speed * dt, dt);
    if (a.state === "flee" && a.fleeT > 3.5 && d > sp.alertRadius * 2) {
      a.state = "graze"; a.timer = rng.range(2, 5); a.home = { x: a.x, z: a.z }; a.calmUntil = hunt.time + 4;
    }
    if (a.state === "wounded" && a.fleeT > 40) removeAnimal(a, "escaped");
  }

  // ---- shots -----------------------------------------------------------------------------------------------
  function drop(a, quality) {
    a.state = "down"; a.timer = 1.1; a.quality = quality; a.flying = false; a.y = 0;
    hunt.stats.kills++;
    emit({ type: "down", id: a.id, speciesId: a.speciesId, quality, value: a.sp.value, x: a.x, z: a.z });
  }

  /** Resolve a shot where it stopped: hit = { animal, zone } when it struck an animal, blocked = it struck a tree or rock. */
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
      } else {
        hunt.stats.body++;
        a.hits++;
        if (a.hits >= a.sp.bodyHits) {
          emit({ type: "hit", zone: "body", quality: "good", id: a.id, speciesId: a.speciesId, weapon: p.wid, x: a.x, z: a.z });
          drop(a, "good");
        } else {
          emit({ type: "hit", zone: "body", quality: "wounded", id: a.id, speciesId: a.speciesId, weapon: p.wid, x: a.x, z: a.z });
          emit({ type: "wound", id: a.id, speciesId: a.speciesId, x: a.x, z: a.z });
          a.state = "idle"; // force startFlee to re-run even if it was already running
          a.limp = true;
          startFlee(a, shooter);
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
      if (w.loud ? fromShooter < w.noise : (fromImpact < 3.5 || a.id === p.targetId) && !best) {
        const before = a.state;
        startFlee(a, shooter);
        if (a.state !== before) scared++;
      } else if (!w.loud && fromShooter < w.noise) startAlert(a, shooter);
    }
    if (scared) emit({ type: "scare", count: scared, x: p.x, z: p.z });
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
      let hit = null;
      for (const a of animals) {
        if (!alive(a)) continue;
        const t = segmentZone(a, "body", px, pz, nx, nz);
        // An arrow high in its arc sails over an animal; it only strikes on the way down.
        if (t !== null && heightAt(t) <= (a.flying ? 3 : a.sp.height ?? 1.3) && (!hit || t < hit.t)) hit = { t, animal: a };
      }
      const stopT = Math.min(block?.t ?? 2, hit?.t ?? 2);
      const k = stopT <= 1 ? stopT : 1;
      p.x = px + (nx - px) * k; p.z = pz + (nz - pz) * k;
      p.y = shotHeight(p, w, u0 + (u - u0) * k);
      p.u = u;
      if (hit && hit.t === stopT) {
        // Struck the body; the vital zone counts if the line through the animal crosses the chest.
        const ex = p.x + p.dirX * 3, ez = p.z + p.dirZ * 3;
        hit.zone = segmentZone(hit.animal, "vital", p.x, p.z, ex, ez, T.vitalScale * hunt.effects.vital) !== null ? "vital" : "body";
        projectiles.splice(i, 1); landShot(p, hit);
      } else if (block && block.t === stopT) {
        projectiles.splice(i, 1); landShot(p, null, true);
      } else if (u >= 1) { projectiles.splice(i, 1); landShot(p); }
    }
  }

  // ---- public ----------------------------------------------------------------------------------------------
  function update(dt, { player: pl, wind } = {}) {
    events.splice(0, delivered);
    if (pl) { player.x = pl.x; player.z = pl.z; player.moving = !!pl.moving; player.sneak = !!pl.sneak; }
    if (groundAt) hunt.ground = groundAt(player.x, player.z);
    if (wind) { hunt.wind.dx = wind.dx; hunt.wind.dz = wind.dz; hunt.wind.speed = wind.speed; }
    hunt.time += dt;
    director(dt);
    for (let i = animals.length - 1; i >= 0; i--) if (animals[i]) updateAnimal(animals[i], dt);
    updateProjectiles(dt);
    delivered = events.length;
    return hunt;
  }

  Object.assign(hunt, {
    obstacles, update, fire, spawnNow, aimSpread, spawn: (speciesId, x, z, count) => makeGroup(speciesId, x, z, count),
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
      animals.length = 0; projectiles.length = 0; events.length = 0; groups.length = 0; delivered = 0;
      Object.assign(hunt, { pity: 0, quiet: 0, time: 0, spawnTimer: 2 });
      Object.assign(hunt.stats, { shots: 0, hits: 0, vital: 0, body: 0, misses: 0, kills: 0 });
    },
    activeGroups,
  });
  return hunt;
}
