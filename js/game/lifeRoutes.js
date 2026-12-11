// Walking helpers for the villagers: land checks, detours around trees and trims, road routes and a route cache.
// Pure rules (no DOM, no Three.js). The day planner (lifePlan.js) and the wildlife (life.js) share these.
import { MAP } from "./map.js";
import { worldPoint } from "./decor.js";
import { isLandWalkable, roadEdgeAt } from "./terrain.js";
import { guideRoute } from "./tutorial.js";

const TAU = Math.PI * 2;
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const point = ([x, z]) => ({ x, z });

/** A dry standing point at or near `origin` (doors in the blueprint may sit on the building's centre). */
export function nearbyLand(origin, toward = origin) {
  if (isLandWalkable(origin.x, origin.z)) return origin;
  for (let r = 0.75; r <= 12; r += 0.75) {
    const heading = Math.atan2(toward.z - origin.z, toward.x - origin.x);
    for (let i = 0; i < 16; i++) {
      const a = heading + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * TAU / 16;
      const p = { x: origin.x + r * Math.cos(a), z: origin.z + r * Math.sin(a) };
      if (isLandWalkable(p.x, p.z)) return p;
    }
  }
  return origin;
}

/** Is the straight line between two points dry, walkable ground all the way? */
export function landLine(a, b) {
  const steps = Math.ceil(distance(a, b) / 0.08);
  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    if (!isLandWalkable(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
  }
  return true;
}

// The road graph's center lines can brush a tree, sign or solid building trim. Repair only those links
// in the walk grid. Neighbors are cardinal so a detour cannot cut a solid corner.
export function detour(from, to) {
  const cell = 0.5;
  const ix = x => Math.floor(x / cell);
  const at = i => (i + 0.5) * cell;
  const targetX = ix(to.x), targetZ = ix(to.z);
  const start = { x: ix(from.x), z: ix(from.z), prev: null };
  for (const margin of [8, 20]) {
    const minX = Math.min(start.x, targetX) - margin, maxX = Math.max(start.x, targetX) + margin;
    const minZ = Math.min(start.z, targetZ) - margin, maxZ = Math.max(start.z, targetZ) + margin;
    const width = maxX - minX + 1;
    const key = (x, z) => (z - minZ) * width + x - minX;
    const visited = new Uint8Array(width * (maxZ - minZ + 1));
    const queue = [start];
    visited[key(start.x, start.z)] = 1;
    const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    for (let i = 0; i < queue.length; i++) {
      const current = queue[i];
      if (current.x === targetX && current.z === targetZ) {
        const path = [to];
        for (let p = current; p.prev; p = p.prev) path.push({ x: at(p.x), z: at(p.z) });
        path.reverse();
        const simple = [];
        let last = from;
        for (let j = 0; j < path.length; j++) {
          let k = j;
          while (k + 1 < path.length && landLine(last, path[k + 1])) k++;
          last = path[k];
          simple.push(last);
          j = k;
        }
        return simple;
      }
      for (const [dx, dz] of dirs) {
        const x = current.x + dx, z = current.z + dz, index = key(x, z);
        if (x < minX || x > maxX || z < minZ || z > maxZ || visited[index] || !isLandWalkable(at(x), at(z))) continue;
        visited[index] = 1;
        queue.push({ x, z, prev: current });
      }
    }
  }
  return [];
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const CORRIDOR = 4; // a shortcut may stray this far from the road route it replaces

/** Distance from a point to the polyline points[i..j]. */
function toPolyline(x, z, points, i, j) {
  let best = Infinity;
  for (let k = i; k < j; k++) {
    const a = points[k], b = points[k + 1];
    const dx = b.x - a.x, dz = b.z - a.z, len2 = dx * dx + dz * dz;
    const t = len2 ? clamp(((x - a.x) * dx + (z - a.z) * dz) / len2, 0, 1) : 0;
    best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
  }
  return best;
}

/**
 * String-pulling: drop waypoints when the chord stays on dry ground within CORRIDOR of the route it replaces. It removes the
 * stubs and hairpins where a walker leaves a stand for the nearest road point and walks back, and the zig-zags of nearby vertices,
 * but a real detour (a long way around) stays.
 */
export function pullString(points) {
  if (points.length < 3) return points;
  const out = [points[0]];
  let i = 0;
  while (i < points.length - 1) {
    let k = i + 1;
    for (let j = Math.min(points.length - 1, i + 6); j > i + 1; j--) {
      const a = points[i], b = points[j], d = distance(a, b);
      if (d > 40) continue;
      let ok = true;
      for (let s = 1, n = Math.ceil(d / 0.5); s < n && ok; s++) ok = toPolyline(a.x + (b.x - a.x) * s / n, a.z + (b.z - a.z) * s / n, points, i, j) <= CORRIDOR;
      if (ok && landLine(a, b)) { k = j; break; }
    }
    out.push(points[k]);
    i = k;
  }
  return out;
}

/** Replace every sharp corner by a short arc (a quadratic curve cut `radius` back along both sides), if it stays on dry land. */
export function roundCorners(points, radius = 2.2) {
  if (points.length < 3) return points;
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1], p = points[i], b = points[i + 1];
    const d1 = distance(a, p), d2 = distance(p, b);
    if (d1 < 0.2 || d2 < 0.2) { out.push(p); continue; }
    const ux = (a.x - p.x) / d1, uz = (a.z - p.z) / d1, vx = (b.x - p.x) / d2, vz = (b.z - p.z) / d2;
    const turn = Math.acos(clamp(-(ux * vx + uz * vz), -1, 1));
    if (turn < 0.12) { out.push(p); continue; }
    let rounded = null;
    for (const scale of [1, 0.5, 0.25]) {
      const cut = Math.min(radius * scale, d1 * 0.45, d2 * 0.45);
      const p1 = { x: p.x + ux * cut, z: p.z + uz * cut }, p2 = { x: p.x + vx * cut, z: p.z + vz * cut };
      const n = Math.max(3, Math.ceil(turn / 0.3));
      const arc = [p1];
      for (let k = 1; k < n; k++) {
        const t = k / n, w0 = (1 - t) * (1 - t), w1 = 2 * t * (1 - t), w2 = t * t;
        arc.push({ x: w0 * p1.x + w1 * p.x + w2 * p2.x, z: w0 * p1.z + w1 * p.z + w2 * p2.z });
      }
      arc.push(p2);
      let from = out[out.length - 1], ok = true;
      for (const q of arc) { if (!landLine(from, q)) { ok = false; break; } from = q; }
      if (ok) { rounded = arc; break; }
    }
    if (rounded) out.push(...rounded); else out.push(p);
  }
  out.push(points[points.length - 1]);
  return out;
}

/** Legs { from, to, start, span, facing } along a polyline (legs under 5 cm are skipped). */
export function legsOf(points) {
  let length = 0;
  const legs = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const span = distance(a, b);
    if (span < 0.05) continue;
    legs.push({ from: a, to: b, start: length, span, facing: Math.atan2(b.x - a.x, b.z - a.z) });
    length += span;
  }
  return { legs, length, end: points[points.length - 1] };
}

/** { legs: [{ from, to, start, span, facing }], length, end } along the waypoints, detouring around obstacles; corners are rounded. */
export function walkRoute(from, waypoints) {
  const points = [from];
  for (const end of waypoints) {
    const next = nearbyLand(end);
    const previous = points[points.length - 1];
    if (distance(next, previous) < 0.06) continue;
    if (landLine(previous, next)) points.push(next);
    else {
      const around = detour(previous, next);
      if (!around.length) break;
      points.push(...around);
    }
  }
  return legsOf(roundCorners(pullString(points)));
}

/** Where a route is after `traveled` units: fills out { x, z, facing } (binary search over the legs). */
export function routeAt(route, traveled, out) {
  const { legs } = route;
  let lo = 0, hi = legs.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (legs[mid].start <= traveled) lo = mid; else hi = mid - 1;
  }
  const leg = legs[lo];
  const f = clamp((traveled - leg.start) / leg.span, 0, 1);
  out.x = leg.from.x + (leg.to.x - leg.from.x) * f;
  out.z = leg.from.z + (leg.to.z - leg.from.z) * f;
  out.facing = leg.facing;
  return out;
}

// --- Walking lane: a slow sideways wander so two walkers on the same road never share one exact line -------------------
/** Random wander parameters (amplitude in units, two slow sine waves along the route) around a fixed lane: `side` units to the right of travel (right-hand traffic, so opposing walkers use opposite sides of a road). */
export function makeLane(rng, amp = 0.34, side = 0) {
  return { amp: rng.range(amp * 0.35, amp), k1: rng.range(0.14, 0.3), p1: rng.range(0, TAU), k2: rng.range(0.4, 0.8), p2: rng.range(0, TAU), side: -side };
}
/** The sideways offset (to the right of travel) `s` units into a route of `length`; zero at both ends. */
export function laneOffset(lane, s, length) {
  const ramp = Math.min(1, s / 3, (length - s) / 3);
  return ramp <= 0 ? 0 : ramp * ((lane.side ?? 0) + lane.amp * (0.7 * Math.sin(lane.k1 * s + lane.p1) + 0.3 * Math.sin(lane.k2 * s + lane.p2)));
}
const laneA = {}, laneB = {};
/**
 * Move a route pose (already filled by routeAt) sideways by the wander lane. The sideways direction comes from the route about
 * 1.5 units either side, so it turns smoothly through a corner instead of swinging with each short leg.
 */
export function applyLane(route, lane, s, pose) {
  const o = laneOffset(lane, s, route.length);
  if (!o) return pose;
  routeAt(route, Math.max(0, s - 3), laneA);
  routeAt(route, Math.min(route.length, s + 3), laneB);
  const dx = laneB.x - laneA.x, dz = laneB.z - laneA.z, len = Math.hypot(dx, dz);
  if (len < 0.01) return pose;
  pose.x += dz / len * o;
  pose.z -= dx / len * o;
  return pose;
}
/** Does a wander lane keep a route's walkers on dry, clear ground (samples every 20 cm)? */
export function laneFits(route, lane) {
  const p = {};
  let lastX = NaN, lastZ = NaN;
  for (let s = 0.4; s < route.length; s += 0.2) {
    routeAt(route, s, p);
    applyLane(route, lane, s, p);
    if (!isLandWalkable(p.x, p.z)) return false;
    // A lane around a tight corner must not make the walker faster than the walk itself (the outside of a bend is longer).
    if (Number.isFinite(lastX) && Math.hypot(p.x - lastX, p.z - lastZ) > 0.2 * 1.25) return false;
    lastX = p.x; lastZ = p.z;
  }
  return true;
}

/** Walk along the roads, trails and paths from one stand to another. */
export function roadWalk(from, to) {
  return walkRoute(from, guideRoute(from, to).map(point));
}

// Routes between fixed stands never change, so every villager shares them. null = unreachable.
const cache = new Map();
const keyOf = p => `${Math.round(p.x * 10)},${Math.round(p.z * 10)}`;

/** Cached road route a -> b, or null when the walk cannot reach b. Callers must not mutate the result. */
export function routeBetween(a, b) {
  const key = `${keyOf(a)}>${keyOf(b)}`;
  let route = cache.get(key);
  if (route === undefined) {
    route = distance(a, b) < 0.06 ? null : roadWalk(a, b);
    if (route && (!route.legs.length || distance(route.end, b) > 0.3)) route = null;
    cache.set(key, route);
  }
  return route;
}

// --- Cyclists: ride in a lane, never on the centre line or the stone edge ----------------------------------------------
const PLAZA_EDGE = 9; // the cobbled plaza is a square of this half-size; the ring road runs along its edge
const RING_BAND = 1.3;
const onRing = (x, z) => Math.abs(Math.max(Math.abs(x), Math.abs(z)) - PLAZA_EDGE) < RING_BAND && Math.max(Math.abs(x), Math.abs(z)) < 12;

/** The road's half width at a centre-line point (the terrain stores the signed distance to the road edge). */
const halfWidthAt = p => clamp(-roadEdgeAt(p.x, p.z), 0.8, 3);

/** Nearest point of any road centre line to p: { x, z, tx, tz } with the unit direction of that segment. */
function nearestCentre(p) {
  let best = null;
  for (const road of MAP.roads) {
    if (road.courtyard) continue;
    const pts = road.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz;
      const t = len2 ? clamp(((p.x - ax) * dx + (p.z - az) * dz) / len2, 0, 1) : 0;
      const x = ax + dx * t, z = az + dz * t, d = Math.hypot(p.x - x, p.z - z);
      if (!best || d < best.d) { const len = Math.sqrt(len2) || 1; best = { x, z, tx: dx / len, tz: dz / len, d }; }
    }
  }
  return best;
}

/** Which way is "the lane" of a centre-line point: unit normal, outwards on the plaza ring, otherwise to the right of travel. */
function laneNormal(c, tx, tz) {
  let nx = -tz, nz = tx; // to the right of travel (x east, z south)
  if (onRing(c.x, c.z) && nx * c.x + nz * c.z < 0) { nx = -nx; nz = -nz; }
  return { nx, nz };
}

/** A resting spot in the lane next to a road point (what a cyclist stops at): never on the centre line or the cobble edge. */
export function laneSpot(p) {
  const c = nearestCentre(p);
  if (!c) return p;
  const half = halfWidthAt(c);
  const { nx, nz } = laneNormal(c, c.tx, c.tz);
  const lat = onRing(c.x, c.z) ? Math.min(1.75, half * 0.7) : half * 0.45;
  for (const f of [1, 0.7, 0.4]) {
    const q = { x: c.x + nx * lat * f, z: c.z + nz * lat * f };
    if (isLandWalkable(q.x, q.z)) return q;
  }
  return p;
}

/**
 * A ride from one lane spot to another along the road centre line: corners rounded, a lane to the right of travel (outside on the
 * plaza ring) and a slow per-ride wander. `lane` = makeLane(rng) plus `bias` (a fixed share of the road's half width, +-0.15).
 * Null when the roads do not connect the two points.
 */
export function cycleRoute(from, to, lane) {
  const raw = guideRoute(from, to);
  if (raw.length < 3) return null;
  let centre = raw.slice(0, -1).map(point).filter((p, i, all) => i === 0 || distance(p, all[i - 1]) > 0.05);
  if (centre.length < 2) return null;
  // A stand that sits a step beside the road makes a stub (up to the road, then back along it): cut it short.
  const hairpin = (a, b, c) => {
    const d1 = distance(a, b), d2 = distance(b, c);
    return d1 < 4 && d2 > 0.05 && ((b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z)) / (d1 * d2 || 1) < -0.15;
  };
  if (centre.length > 2 && hairpin(centre[0], centre[1], centre[2])) centre.splice(1, 1);
  const m = centre.length;
  if (m > 2 && hairpin(centre[m - 1], centre[m - 2], centre[m - 3])) centre.splice(m - 2, 1);
  centre = roundCorners(centre, 3.2);
  // Sample every ~1.4 units.
  const samples = [];
  for (let i = 0; i < centre.length - 1; i++) {
    const a = centre[i], b = centre[i + 1], d = distance(a, b), n = Math.max(1, Math.ceil(d / 1.4));
    for (let k = 0; k < n; k++) samples.push({ x: a.x + (b.x - a.x) * k / n, z: a.z + (b.z - a.z) * k / n });
  }
  samples.push(centre[centre.length - 1]);
  const n = samples.length;
  let s = 0;
  const half = [], nrm = [], arc = [];
  for (let i = 0; i < n; i++) {
    if (i) s += distance(samples[i], samples[i - 1]);
    arc.push(s);
    const a = samples[Math.max(0, i - 1)], b = samples[Math.min(n - 1, i + 1)], len = distance(a, b) || 1;
    nrm.push(laneNormal(samples[i], (b.x - a.x) / len, (b.z - a.z) / len));
    half.push(halfWidthAt(samples[i]));
  }
  const total = s;
  // Lateral offset of both ends, so the ride leaves and arrives exactly at the given spots.
  const latOf = (p, i) => (p.x - samples[i].x) * nrm[i].nx + (p.z - samples[i].z) * nrm[i].nz;
  const latFrom = clamp(latOf(from, 0), -3, 3), latTo = clamp(latOf(to, n - 1), -3, 3);
  const raw2 = samples.map((p, i) => {
    const ring = onRing(p.x, p.z);
    let want = half[i] * (0.45 + (lane.bias ?? 0)) + laneOffset({ ...lane, amp: lane.amp * half[i] / 2.5 }, arc[i], total + 6) * (lane.waveScale ?? 1);
    want = clamp(want, ring ? 1.0 : 0.15, half[i] * 0.72);
    if (ring) want = clamp(want, 1.3, Math.max(1.3, half[i] * 0.74));
    const wFrom = clamp(1 - arc[i] / 5, 0, 1), wTo = clamp(1 - (total - arc[i]) / 5, 0, 1);
    const ease = w => w * w * (3 - 2 * w);
    return want * (1 - ease(wFrom)) * (1 - ease(wTo)) + latFrom * ease(wFrom) * (1 - ease(wTo)) + latTo * ease(wTo);
  });
  // Smooth the lane over about eight units so a flip of sides never shows as a jerk.
  let lat = raw2;
  for (let pass = 0; pass < 2; pass++) {
    lat = lat.map((v, i) => { let sum = 0, c = 0; for (let k = Math.max(0, i - 2); k <= Math.min(n - 1, i + 2); k++) { sum += lat[k]; c++; } return i === 0 || i === n - 1 ? v : sum / c; });
  }
  const points = [];
  for (let i = 0; i < n; i++) {
    let o = lat[i], q = { x: samples[i].x + nrm[i].nx * o, z: samples[i].z + nrm[i].nz * o };
    for (let tries = 0; tries < 4 && !isLandWalkable(q.x, q.z); tries++) { o *= 0.5; q = { x: samples[i].x + nrm[i].nx * o, z: samples[i].z + nrm[i].nz * o }; }
    points.push(q);
  }
  // Never ride along the plaza's stone edge (junction turns can cut it): ease such stretches outwards to a lane clear of the edge.
  let push = points.map((q, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)], len = distance(a, b) || 1;
    const tx = (b.x - a.x) / len, tz = (b.z - a.z) / len, cx = Math.abs(q.x), cz = Math.abs(q.z), cheb = Math.max(cx, cz);
    if (cheb < PLAZA_EDGE - 0.9 || cheb > PLAZA_EDGE + 0.9 || cheb > 12) return { x: 0, z: 0 };
    const along = cx > cz ? Math.abs(tz) : Math.abs(tx), want = (PLAZA_EDGE + 1.1 - cheb) * clamp((along - 0.25) / 0.3, 0, 1);
    return cx > cz ? { x: Math.sign(q.x) * want, z: 0 } : { x: 0, z: Math.sign(q.z) * want };
  });
  for (let pass = 0; pass < 3; pass++) {
    push = push.map((v, i) => {
      let sx = 0, sz = 0, c = 0;
      for (let k = Math.max(0, i - 2); k <= Math.min(n - 1, i + 2); k++) { sx += push[k].x; sz += push[k].z; c++; }
      return { x: sx / c, z: sz / c };
    });
  }
  points.forEach((q, i) => {
    const moved = { x: q.x + push[i].x, z: q.z + push[i].z };
    if (isLandWalkable(moved.x, moved.z)) { q.x = moved.x; q.z = moved.z; }
  });
  points[0] = { x: from.x, z: from.z };
  points[n - 1] = { x: to.x, z: to.z };
  const route = legsOf(points);
  return route.legs.length && distance(route.end, to) < 0.3 ? route : null;
}

/** A one-leg route for short hops (not cached). */
export function hopRoute(from, to) {
  const span = distance(from, to);
  return { legs: [{ from, to, start: 0, span, facing: Math.atan2(to.x - from.x, to.z - from.z) }], length: span, end: to };
}

/** The dry step in front of a building's door (the south face), looked up by building centre. */
export function frontStep(home) {
  const building = MAP.buildings.find(b => b.x === home.x && b.z === home.z);
  if (!building) return nearbyLand(home);
  for (let distance = 0.63; distance <= 3; distance += 0.24) {
    const step = worldPoint(building, 0, building.d / 2 + distance);
    if (isLandWalkable(step.x, step.z)) return step;
  }
  return nearbyLand(worldPoint(building, 0, building.d / 2 + 3));
}

/** A random dry point between rMin and rMax from `origin` that a straight walk reaches, or null. */
export function wanderPoint(rng, origin, rMin, rMax) {
  for (let i = 0; i < 8; i++) {
    const angle = rng.range(0, TAU), r = rng.range(rMin, rMax);
    const p = { x: origin.x + Math.cos(angle) * r, z: origin.z + Math.sin(angle) * r };
    if (isLandWalkable(p.x, p.z) && landLine(origin, p)) return p;
  }
  return null;
}
