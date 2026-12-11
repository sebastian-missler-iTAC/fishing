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

const FLEE_RUN = 3.2;      // the farthest an animal bolts from its spot
const RETURN_SPEED = 1.15; // a little faster than the idle stroll, so it catches up with its spot
const HOLD_SECONDS = 2.5;
const ROAM = 5; // never farther than this from its home spot
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** How far a straight run from (x, z) towards `facing` stays on dry, walkable ground (steps of 0.3, at most `max`). */
function clearRun(x, z, facing, max) {
  let run = 0;
  while (run < max && dry(x + Math.sin(facing) * (run + 0.3), z + Math.cos(facing) * (run + 0.3))) run += 0.3;
  return run;
}

/** The way to run: away from the player, bent aside when a wall, fence or the water is in the way. */
function fleeDirection(from, player, home) {
  const away = Math.atan2(from.x - player.x, from.z - player.z);
  let best = { facing: away, travel: 0, score: -Infinity };
  for (const k of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
    const facing = away + k * Math.PI / 8;
    let travel = clearRun(from.x, from.z, facing, FLEE_RUN);
    // Stay within reach of home, however often the player startles it.
    while (travel > 0 && Math.hypot(from.x + Math.sin(facing) * travel - home.x, from.z + Math.cos(facing) * travel - home.z) > ROAM) travel -= 0.3;
    const score = travel - Math.abs(k) * 0.25;
    if (travel >= 0.6 && score > best.score) best = { facing, travel, score };
  }
  return best;
}

/** One step towards (tx, tz), sliding along an obstacle when the straight step is blocked. Returns false when it cannot move. */
function stepToward(pos, tx, tz, step) {
  const dx = tx - pos.x, dz = tz - pos.z, d = Math.hypot(dx, dz);
  if (d < 1e-6) return true;
  const k = Math.min(1, step / d);
  const options = [[dx * k, dz * k], [dx * k, 0], [0, dz * k]];
  for (const [mx, mz] of options) {
    if ((mx || mz) && dry(pos.x + mx, pos.z + mz)) { pos.x += mx; pos.z += mz; return true; }
  }
  return false;
}

/**
 * A ground animal startled by the player: it runs a short way along a clear line (never into a wall or the water), stands for a
 * moment and walks back to its spot, which it reaches without a jump. `target` is where it would be at ease right now.
 */
function groundRetreat(actor, target, player, elapsed, retreats) {
  let r = retreats.get(actor.id);
  const toPlayer = Math.hypot(target.x - player.x, target.z - player.z);
  if (!r && toPlayer < actor.shy) {
    const run = fleeDirection(target, player, actor);
    r = { x: target.x, z: target.z, last: elapsed, mode: run.travel > 0 ? "flee" : "hold", facing: run.facing, travel: run.travel, walked: 0, holdUntil: elapsed + HOLD_SECONDS, stuck: 0 };
    retreats.set(actor.id, r);
    r.anim = target.state;
  }
  if (!r) return null;
  const dt = clamp(elapsed - r.last, 0, 0.1);
  r.last = elapsed;
  const near = Math.hypot(r.x - player.x, r.z - player.z);
  if (r.mode !== "flee" && near < actor.shy * 0.8) {
    // The player walked up again: bolt again from here.
    const run = fleeDirection(r, player, actor);
    Object.assign(r, { mode: run.travel > 0 ? "flee" : "hold", facing: run.facing, travel: run.travel, walked: 0, holdUntil: elapsed + HOLD_SECONDS });
  }
  if (r.mode === "flee") {
    const step = Math.min(r.travel - r.walked, actor.fleeSpeed * dt);
    const x = r.x + Math.sin(r.facing) * step;
    const z = r.z + Math.cos(r.facing) * step;
    // The flight preview samples farther apart than a frame. A narrow corner
    // of a garden or doorway can sit between two clear preview samples.
    if (dry(x, z)) {
      r.x = x;
      r.z = z;
      r.walked += step;
      r.anim = actor.fleeState;
    } else {
      r.walked = r.travel;
    }
    if (r.walked >= r.travel - 1e-6) { r.mode = "hold"; r.holdUntil = elapsed + HOLD_SECONDS; }
  } else if (r.mode === "hold") {
    r.anim = actor.kind === "dog" ? "idle" : actor.state === "walk" ? "idle" : actor.state;
    if (elapsed >= r.holdUntil && near > actor.shy + 1.5) r.mode = "return";
  }
  if (r.mode === "return") {
    r.anim = "walk";
    const step = RETURN_SPEED * dt, dx = target.x - r.x, dz = target.z - r.z, d = Math.hypot(dx, dz);
    if (d <= step + 1e-6) { retreats.delete(actor.id); return null; }
    r.facing = Math.atan2(dx, dz);
    // Blocked on the straight way back: head for the home spot (always dry) before giving up and standing.
    if (stepToward(r, r.stuck > 2 ? actor.x : target.x, r.stuck > 2 ? actor.z : target.z, step)) r.stuck = Math.max(0, r.stuck - dt);
    else r.stuck += dt;
  }
  return { x: r.x, z: r.z, y: heightAt(r.x, r.z), facing: r.facing, state: r.anim };
}

/** Advance local wildlife without mutating save state or registering game, interactions or colliders. */
export function createFauna() {
  let actors;
  const retreats = new Map();
  return function sample(player, timeMs, weather, elapsed) {
    if (player.area !== "land") {
      retreats.clear();
      return [];
    }
    actors ??= habitats();
    const bucket = timeBucket(timeMs);
    const candidates = [];
    for (const actor of actors) {
      if (!actor.times.includes(bucket) || weather === "storm" && actor.height) continue;
      if (Math.hypot(player.x - actor.x, player.z - actor.z) > SHOW_DISTANCE) {
        retreats.delete(actor.id);
        continue;
      }
      const pose = idlePose(actor, elapsed);
      if (actor.retreat === "ground") {
        const moved = groundRetreat(actor, pose, player, elapsed, retreats);
        if (moved) Object.assign(pose, moved);
        candidates.push({ ...pose, id: actor.id, kind: actor.kind, phase: actor.phase, distance: Math.hypot(pose.x - player.x, pose.z - player.z) });
        continue;
      }
      let retreat = retreats.get(actor.id);
      const distance = Math.hypot(pose.x - player.x, pose.z - player.z);
      if (retreat && elapsed - retreat.start > 5 && distance > actor.shy + 3) {
        retreats.delete(actor.id);
        retreat = null;
      }
      if (!retreat && distance < actor.shy) {
        retreat = { ...pose, start: elapsed, facing: Math.atan2(pose.x - player.x, pose.z - player.z), travel: 0 };
        retreats.set(actor.id, retreat);
      }
      if (retreat) {
        const age = elapsed - retreat.start;
        if (age > 1.05) continue;
        Object.assign(pose, retreat);
        const { facing } = retreat;
        if (actor.retreat === "climb") {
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
