// Walking helpers for the villagers: land checks, detours around trees and trims, road routes and a route cache.
// Pure rules (no DOM, no Three.js). The day planner (lifePlan.js) and the wildlife (life.js) share these.
import { MAP } from "./map.js";
import { worldPoint } from "./decor.js";
import { isLandWalkable } from "./terrain.js";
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

/** { legs: [{ from, to, start, span, facing }], length, end } along the waypoints, detouring around obstacles. */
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
