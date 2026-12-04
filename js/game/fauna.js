// Small, non-interactive ambient life: crabs, the cottage's cat, dog and chickens, butterflies. Every wild animal that can
// be hunted (squirrel, owl, otter, beaver, geese, seal, puffin...) lives in the hunt instead (js/game/hunt.js), so there
// is never an unshootable twin. Only these local actors react to the player.
import { MAP } from "./map.js";
import { heightAt, isLandWalkable, roadEdgeAt, waterAt } from "./terrain.js";
import { timeBucket } from "./time.js";

const SHOW_DISTANCE = 32;
const MAX_VISIBLE = 6;
const TAU = Math.PI * 2;
const DAYLIGHT = ["dawn", "day", "dusk"];
const DAY = ["dawn", "day"];

// An offshore ledge at the western cove. Its summit is the puffins' landing point.
export const PUFFIN_LEDGE = { x: -145.5, y: 1.85, z: 99.2 };

const closest = (points, x, z) => points.reduce((best, point) =>
  !best || Math.hypot(point[0] - x, point[1] - z) < Math.hypot(best[0] - x, best[1] - z) ? point : best, null);
const dry = (x, z) => !waterAt(x, z) && isLandWalkable(x, z) && roadEdgeAt(x, z) > 0;

/** Find a tight orbit fully within its habitat, shrinking it beside roots, banks and walls. */
function orbit(x, z, radius, fits) {
  if (!radius) return 0;
  for (const scale of [1, 0.65, 0.35]) {
    const r = radius * scale;
    if (Array.from({ length: 16 }, (_, i) => TAU * i / 16).every(a => fits(x + r * Math.cos(a), z + r * Math.sin(a)))) return r;
  }
  return 0;
}

function habitats() {
  const list = [];
  const add = (kind, x, y, z, options = {}) => list.push({
    id: `${kind}-${list.length}`, kind, x, y, z, times: DAYLIGHT, radius: 0, speed: 0.65,
    state: "idle", fleeState: "run", fleeSpeed: 2.8, facing: 0.35, shy: 2.4,
    phase: list.length * 2.39, retreat: "ground", ...options,
  });
  const ground = (kind, x, z, radius, options) => {
    if (!dry(x, z)) {
      const candidates = Array.from({ length: 16 }, (_, i) => [x + 1.6 * Math.cos(TAU * i / 16), z + 1.6 * Math.sin(TAU * i / 16)]);
      const point = closest(candidates.filter(([px, pz]) => dry(px, pz)), x, z);
      if (!point) return;
      [x, z] = point;
    }
    add(kind, x, heightAt(x, z), z, { radius: orbit(x, z, radius, dry), ...options });
  };

  // Crabs stay ambient: too tiny to target sensibly.
  ground("crab", -142, 86.8, 1.5, { state: "walk", speed: 1.1, sideways: true, shy: 2.0 });
  ground("crab", 148, 87.6, 1.15, { state: "walk", speed: 1.1, sideways: true, shy: 2.0 });

  const cottage = MAP.buildings.find(b => b.id === "cottage7");
  ground("cat", cottage.x - 4.8, cottage.z - 1.9, 0, { state: "sit", times: ["day", "dusk"] });
  ground("dog", cottage.x + 5.0, cottage.z - 1.0, 1.25, { state: "walk", speed: 0.68 });
  ground("chicken", cottage.x + 4.5, cottage.z + 2.8, 0, { state: "peck", fleeState: "walk" });
  ground("chicken", cottage.x - 0.15, cottage.z - 5.15, 0, { state: "peck", fleeState: "walk" });

  for (const [px, pz] of [[88, -35], [96, 50], [75, -51]]) {
    for (const [kind, offset] of [["blueButterfly", 0], ["roseButterfly", 1.8]]) {
      ground(kind, px + offset, pz, 1.65, { times: DAY, state: "fly", retreat: "fly", shy: 1.6, speed: 1.3, height: 0.7 });
    }
  }
  return list;
}

function idlePose(actor, elapsed) {
  const a = elapsed * actor.speed + actor.phase;
  if (actor.radius > 0) {
    const x = actor.x + actor.radius * Math.cos(a);
    const z = actor.z + actor.radius * Math.sin(a);
    const surface = actor.waterId ? waterAt(x, z)?.surfaceY : heightAt(x, z);
    const flutter = actor.height ? actor.height + Math.sin(a * 2.9) * 0.22 : 0;
    return {
      x, y: (surface ?? actor.y) + (actor.waterId ? 0.045 : flutter), z,
      facing: Math.atan2(-Math.sin(a), Math.cos(a)) + (actor.sideways ? Math.PI / 2 : 0),
      state: actor.state,
    };
  }
  return { x: actor.x, y: actor.y, z: actor.z, facing: actor.facing, state: actor.state };
}

/** Advance local wildlife without mutating save state or registering game, interactions or colliders. */
export function createFauna() {
  let actors;
  let lastBucket;
  const retreats = new Map();
  return function sample(player, timeMs, weather, elapsed) {
    if (player.area !== "land") {
      retreats.clear();
      return [];
    }
    actors ??= habitats();
    const bucket = timeBucket(timeMs);
    if (bucket !== lastBucket) retreats.clear();
    lastBucket = bucket;
    const candidates = [];
    for (const actor of actors) {
      if (!actor.times.includes(bucket) || weather === "storm" && actor.height) continue;
      if (Math.hypot(player.x - actor.x, player.z - actor.z) > SHOW_DISTANCE) {
        retreats.delete(actor.id);
        continue;
      }
      const pose = idlePose(actor, elapsed);
      let retreat = retreats.get(actor.id);
      const distance = Math.hypot(pose.x - player.x, pose.z - player.z);
      if (retreat && elapsed - retreat.start > 5 && distance > actor.shy + 3) {
        retreats.delete(actor.id);
        retreat = null;
      }
      if (!retreat && distance < actor.shy) {
        const facing = Math.atan2(pose.x - player.x, pose.z - player.z);
        let travel = 0;
        if (actor.retreat === "ground") {
          while (travel < 2.8 && dry(pose.x + Math.sin(facing) * (travel + 0.35), pose.z + Math.cos(facing) * (travel + 0.35))) travel += 0.35;
        }
        retreat = { ...pose, start: elapsed, facing, travel };
        retreats.set(actor.id, retreat);
      }
      if (retreat) {
        const age = elapsed - retreat.start;
        if (age > 1.05) continue;
        Object.assign(pose, retreat);
        const { facing } = retreat;
        if (actor.retreat === "ground") {
          const stride = Math.min(retreat.travel, age * actor.fleeSpeed);
          pose.x += Math.sin(facing) * stride;
          pose.z += Math.cos(facing) * stride;
          pose.y = heightAt(pose.x, pose.z);
          pose.state = actor.fleeState;
        } else if (actor.retreat === "climb") {
          pose.facing = actor.facing;
          pose.y += age * 1.5;
        } else if (actor.retreat === "dive") {
          pose.y -= age;
        } else {
          pose.x += Math.sin(facing) * age * 3;
          pose.z += Math.cos(facing) * age * 3;
          pose.y += age * 1.7;
          pose.state = "fly";
        }
      }
      candidates.push({ ...pose, id: actor.id, kind: actor.kind, phase: actor.phase, distance });
    }
    return candidates.sort((a, b) => a.distance - b.distance).slice(0, MAX_VISIBLE);
  };
}
