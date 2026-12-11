// Land vehicle collision and parking on plain world coordinates.
import { VEHICLES } from "./content.js";
import { MAP } from "./map.js";
import { deckAt, roadEdgeAt, walkGrid, waterAt } from "./terrain.js";
import { isWalkable, NPCS, PLAYER_RADIUS, PLAYER_SPEED } from "./world.js";
import { inputToward, stepDrive } from "./vehicleDrive.js";

const GARAGE_YARD = MAP.pois.find(p => p.id === "garagePark");
const RADII = { bike: PLAYER_RADIUS, truck: 1.2 };
const VEHICLE_IDS = Object.keys(RADII);
const DIRECTIONS = Array.from({ length: 8 }, (_, i) => i * Math.PI / 4);

function isDry(x, z) {
  return !waterAt(x, z) || deckAt(x, z)?.kind === "bridge";
}

// A parked vehicle blocks like its body, not like one circle: the truck is about 3.4 long, so it is a row of circles along its facing.
const BODY = { bike: [[0, PLAYER_RADIUS]], truck: [[-1.0, 1.0], [0, 1.2], [1.0, 1.0]] }; // [offset along facing, radius]

function nearParked(x, z, radius, parked, skip) {
  return VEHICLE_IDS.some(id => {
    const pose = id !== skip && parked?.[id];
    if (!pose) return false;
    const sx = Math.sin(pose.facing ?? 0), sz = Math.cos(pose.facing ?? 0);
    return BODY[id].some(([off, r]) => Math.hypot(pose.x + sx * off - x, pose.z + sz * off - z) < r + radius);
  });
}

/** Test every walk-grid cell overlapped by the vehicle's circular collision footprint. */
export function isVehicleWalkable(id, x, z, parked) {
  if (!Object.hasOwn(RADII, id) || !Number.isFinite(x) || !Number.isFinite(z) || !isDry(x, z)) return false;
  const radius = RADII[id];
  const { data, cell, width, height, minX, minZ } = walkGrid();
  const lx = x - minX, lz = z - minZ;
  const firstX = Math.floor((lx - radius) / cell), lastX = Math.floor((lx + radius) / cell);
  const firstZ = Math.floor((lz - radius) / cell), lastZ = Math.floor((lz + radius) / cell);
  if (firstX < 0 || firstZ < 0 || lastX >= width || lastZ >= height) return false;
  for (let iz = firstZ; iz <= lastZ; iz++) {
    for (let ix = firstX; ix <= lastX; ix++) {
      const dx = Math.max(ix * cell - lx, lx - (ix + 1) * cell, 0);
      const dz = Math.max(iz * cell - lz, lz - (iz + 1) * cell, 0);
      if (dx * dx + dz * dz >= radius * radius) continue;
      if (data[iz * width + ix]) return false;
      if (!isDry(minX + (ix + 0.5) * cell, minZ + (iz + 0.5) * cell)) return false;
    }
  }
  return !nearParked(x, z, radius, parked, id) &&
    !NPCS.some(npc => Math.hypot(npc.x - x, npc.z - z) < radius + 0.4);
}

export function defaultParking(state, id) {
  // Keep the truck's longer body clear of the bike, with both facing along the road.
  const x = GARAGE_YARD.x + (id === "truck" ? 4 : 0), z = GARAGE_YARD.z;
  const facing = Math.PI / 2;
  if (isVehicleWalkable(id, x, z, state.parked)) return { x, z, facing };
  for (const distance of [2.5, 4, 6]) {
    for (const direction of DIRECTIONS) {
      const nx = x + Math.sin(direction) * distance, nz = z + Math.cos(direction) * distance;
      if (isVehicleWalkable(id, nx, nz, state.parked)) return { x: nx, z: nz, facing };
    }
  }
  return null;
}

export function findDismount(state, peopleAt = null) {
  const { riding, player, parked } = state;
  if (player.area !== "land" || !Object.hasOwn(RADII, riding)) return null;
  const radius = RADII[riding];
  const offsets = [Math.PI / 2, -Math.PI / 2, Math.PI / 4, -Math.PI / 4, 3 * Math.PI / 4, -3 * Math.PI / 4, 0, Math.PI];
  for (const distance of [radius + PLAYER_RADIUS + 0.2, radius + PLAYER_RADIUS + 0.5]) {
    for (const offset of offsets) {
      const angle = player.facing + offset;
      const x = player.x + Math.sin(angle) * distance, z = player.z + Math.cos(angle) * distance;
      if (isWalkable(x, z, "land") && isDry(x, z) && !nearParked(x, z, PLAYER_RADIUS, parked, riding) && !peopleAt?.(x, z, x, z, PLAYER_RADIUS)) return { x, z };
    }
  }
  return null;
}

/** Does the vehicle's body (its circles along the facing) at (x, z), coming from the player's current spot, run into a person? */
function hitsPeople(id, player, x, z, peopleAt) {
  if (!peopleAt) return false;
  const sx = Math.sin(player.facing), sz = Math.cos(player.facing);
  return BODY[id].some(([off, r]) => peopleAt(x + sx * off, z + sz * off, player.x + sx * off, player.z + sz * off, r));
}

/** Step the rider's land pose. Returns true when a click target has been reached or blocked. */
export function driveVehicle(state, ride, mx, mz, dt, targetDistance = Infinity, peopleAt = null) {
  const { player, riding, parked } = state;
  const vehicle = VEHICLES[riding];
  const input = Math.min(1, Math.hypot(mx, mz));
  const limit = vehicle.offRoadSpeed && roadEdgeAt(player.x, player.z) >= 0 ? vehicle.offRoadSpeed : vehicle.speed;
  const topSpeed = PLAYER_SPEED * limit;
  let turn = 0;
  let desiredSpeed = 0;
  if (input >= 0.01) {
    const angle = Math.atan2(mx, mz) - player.facing;
    const delta = Math.atan2(Math.sin(angle), Math.cos(angle));
    const maxTurn = (riding === "truck" ? 6 : 8) * dt;
    turn = Math.max(-maxTurn, Math.min(maxTurn, delta));
    const heading = player.facing + turn;
    player.facing = Math.atan2(Math.sin(heading), Math.cos(heading));
    ride.steer = maxTurn ? turn / maxTurn : 0;
    const alignment = Math.max(0, Math.cos(delta - turn));
    desiredSpeed = Math.min(topSpeed * input * alignment, Math.sqrt(55 * targetDistance));
  } else {
    ride.steer = 0;
  }
  const response = desiredSpeed >= ride.speed ? 8 : 13;
  ride.speed += (desiredSpeed - ride.speed) * (1 - Math.exp(-response * dt));
  if (ride.speed < 0.06 || targetDistance < 0.2) { ride.speed = 0; return targetDistance < 0.2; }
  const distance = Math.min(ride.speed * dt, targetDistance);
  // Substeps keep a fast truck from skipping a blocked grid cell.
  const steps = Math.ceil(distance / 0.3);
  const step = distance / steps;
  const dx = Math.sin(player.facing) * step, dz = Math.cos(player.facing) * step;
  for (let i = 0; i < steps; i++) {
    const x = player.x + dx, z = player.z + dz;
    // People are solid: a bike or truck stops against a villager or a cyclist and never runs one over (only wildlife is hit).
    if (!isVehicleWalkable(riding, x, z, parked) || hitsPeople(riding, player, x, z, peopleAt)) { ride.speed = 0; return true; }
    player.x = x;
    player.z = z;
  }
  if (distance === targetDistance) { ride.speed = 0; return true; }
  return false;
}

/**
 * Car-style driving (the default; "classic" is driveVehicle above): `input` is { throttle, steer } (see vehicleDrive.js), the
 * heading is player.facing. Walls, water, parked vehicles and people block like in driveVehicle. `target` {x, z} is a tap
 * target the vehicle drives to by itself. Returns true when it was reached.
 */
export function driveVehicleCar(state, ride, input, dt, target = null, peopleAt = null) {
  const { player, riding, parked } = state;
  const vehicle = VEHICLES[riding];
  const limit = vehicle.offRoadSpeed && roadEdgeAt(player.x, player.z) >= 0 ? vehicle.offRoadSpeed : vehicle.speed;
  const pose = { x: player.x, z: player.z, heading: player.facing };
  let arrived = false;
  if (target) {
    input = inputToward(pose, target.x, target.z);
    arrived = input.arrived;
  }
  const blocked = (x, z, fx, fz, heading) => !isVehicleWalkable(riding, x, z, parked) ||
    hitsPeople(riding, { x: fx, z: fz, facing: heading }, x, z, peopleAt);
  stepDrive(riding, pose, ride, input, dt, PLAYER_SPEED * limit, blocked);
  player.x = pose.x; player.z = pose.z; player.facing = pose.heading;
  return arrived;
}
