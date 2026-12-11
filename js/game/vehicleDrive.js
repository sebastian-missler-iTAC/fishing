// Car-style driving for the bike and truck: W/S throttle and brake along the vehicle's heading, A/D steer the wheels. Pure
// (no DOM, no Three.js, no world): the caller supplies the top speed and a `blocked` test, js/game/vehicles.js wires the
// real world in. The heading is state.player.facing, so saves already persist it.
// Arcade feel: the vehicle moves the moment a throttle key goes down (`kick`: an instant jump to a share of the top speed), reaches
// 90% of the top in about a second, brakes hard, coasts only briefly, and the wheels answer at once (full lock in ~0.12 s).
// Tuning: DRIVE below (speeds in u/s and u/s^2). Turn radius R = wheelBase / tan(wheel angle); the wheel angle shrinks only a
// little with speed (speedSteer), so the radius is nearly the same at any speed: bike 2.2 u slow / 3.4 u at top, truck 3.5 / 5.6 u.
// `pivot` is the least turn rate (rad/s) while the throttle is held and the wheels are turned, so even a blocked vehicle at a
// standstill swings when you tap W+A.

export const DRIVE = {
  bike: { kick: 0.3, accel: 11, taper: 0.55, brake: 28, coast: 16, wheelBase: 1.0, maxAngle: 0.43, speedSteer: 0.5, steerRate: 8.5, centreRate: 14, pivot: 1.2 },
  truck: { kick: 0.3, accel: 15, taper: 0.55, brake: 38, coast: 22, wheelBase: 2.2, maxAngle: 0.56, speedSteer: 0.5, steerRate: 8.5, centreRate: 14, pivot: 0.9 },
};
export const REVERSE_SHARE = 0.4; // reverse cap as a share of the top speed
const SUBSTEP = 0.3; // world units per collision substep, so a fast truck never skips a blocked grid cell

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const approach = (v, target, delta) => v < target ? Math.min(target, v + delta) : Math.max(target, v - delta);

/** Wheel angle (rad) for a normalized steer value at a speed. */
export function wheelAngle(id, steer, speed, top) {
  const p = DRIVE[id];
  const k = Math.min(1, Math.abs(speed) / Math.max(0.1, top));
  return steer * p.maxAngle / (1 + p.speedSteer * k * k);
}

/** Turn radius (world units) at a speed with the wheels fully turned. */
export function turnRadius(id, speed, top) {
  return DRIVE[id].wheelBase / Math.tan(Math.abs(wheelAngle(id, 1, speed, top)));
}

/**
 * Advance speed and steer for one frame (no movement). `ride` is { speed (signed), steer (-1..1, also drives the visual
 * front wheel) }; `input` is { throttle (-1..1, + = forward), steer (-1..1, + = toward the driver's left, heading grows) }.
 */
export function updateSpeed(id, ride, input, dt, top) {
  const p = DRIVE[id];
  const t = Math.max(-1, Math.min(1, Number.isFinite(input.throttle) ? input.throttle : 0));
  const s = Math.max(-1, Math.min(1, Number.isFinite(input.steer) ? input.steer : 0));
  const v = Number.isFinite(ride.speed) ? ride.speed : 0;
  const target = t >= 0 ? top * t : top * REVERSE_SHARE * t;
  if (t === 0) ride.speed = approach(v, 0, p.coast * dt);
  else if (v * target < 0) ride.speed = approach(v, 0, p.brake * dt); // pressing the other way brakes first
  else if (Math.abs(target) > Math.abs(v)) {
    // The kick: from (almost) rest the vehicle jumps straight to a share of the top speed, then accelerates with a taper.
    const from = Math.abs(v) < Math.abs(target) ? Math.max(Math.abs(v), Math.min(Math.abs(target), top * p.kick)) : Math.abs(v);
    const a = p.accel * (1 - p.taper * Math.min(1, from / top)) * dt;
    ride.speed = approach(Math.sign(target) * from, target, a);
  } else ride.speed = approach(v, target, p.coast * dt * 1.5);
  const cap = ride.speed < 0 ? top * REVERSE_SHARE : top;
  if (Math.abs(ride.speed) > cap) ride.speed = approach(ride.speed, Math.sign(ride.speed) * cap, p.brake * dt);
  if (Math.abs(ride.speed) < 0.03 && t === 0) ride.speed = 0;
  // The wheels follow the keys smoothly and return to centre when released.
  const wanted = s / (1 + p.speedSteer * Math.min(1, Math.abs(ride.speed) / top) ** 2);
  const rate = s === 0 ? p.centreRate : p.steerRate;
  ride.steer = approach(Number.isFinite(ride.steer) ? ride.steer : 0, wanted, rate * dt);
  return ride.speed;
}

/**
 * One frame of driving. `pose` { x, z, heading } is changed in place. `blocked(x, z, fromX, fromZ, heading)` says whether
 * the body may not stand at (x, z). A blocked step slides along the free axis (scraping speed off) or stops the vehicle
 * with a tiny bounce. Returns true when the vehicle hit something this frame.
 */
export function stepDrive(id, pose, ride, input, dt, top, blocked) {
  const p = DRIVE[id];
  updateSpeed(id, ride, input, dt, top);
  const dir = Math.sign(Number.isFinite(input.throttle) ? input.throttle : 0);
  if (ride.speed === 0 && !dir) return false;
  // Heading rate is speed * tan(angle) / wheelBase; reversing flips the sign by itself. Only moving vehicles turn.
  let yaw = ride.speed * Math.tan(ride.steer * p.maxAngle) / p.wheelBase;
  // Pivot: with the throttle held and the wheels turned, even a crawling or blocked vehicle swings (the sign flips in reverse).
  if (dir && Math.abs(ride.steer) > 0.05 && Math.abs(yaw) < p.pivot * Math.abs(ride.steer)) yaw = Math.sign(ride.steer) * dir * p.pivot * Math.abs(ride.steer);
  pose.heading = wrap(pose.heading + yaw * dt);
  const distance = ride.speed * dt;
  const steps = Math.max(1, Math.ceil(Math.abs(distance) / SUBSTEP));
  const dx = Math.sin(pose.heading) * distance / steps, dz = Math.cos(pose.heading) * distance / steps;
  let hit = false;
  for (let i = 0; i < steps; i++) {
    const ox = pose.x, oz = pose.z, h = pose.heading;
    if (!blocked(ox + dx, oz + dz, ox, oz, h)) { pose.x = ox + dx; pose.z = oz + dz; continue; }
    hit = true;
    const tries = Math.abs(dx) >= Math.abs(dz) ? [[dx, 0], [0, dz]] : [[0, dz], [dx, 0]];
    const slide = tries.find(([sx, sz]) => (sx || sz) && !blocked(ox + sx, oz + sz, ox, oz, h));
    if (!slide) { ride.speed = -Math.sign(ride.speed) * Math.min(0.6, Math.abs(ride.speed) * 0.08); break; }
    pose.x = ox + slide[0];
    pose.z = oz + slide[1];
    ride.speed *= Math.exp(-5 * dt);
  }
  if (Math.abs(ride.speed) < 0.05) ride.speed = 0;
  return hit;
}

/** A tap target as an autopilot: steer toward it and ease off near it. Returns an input for stepDrive. */
export function inputToward(pose, tx, tz) {
  const dx = tx - pose.x, dz = tz - pose.z, d = Math.hypot(dx, dz);
  if (d < 0.3) return { throttle: 0, steer: 0, arrived: true };
  const delta = wrap(Math.atan2(dx, dz) - pose.heading); // + = the target is on the driver's left
  const align = Math.cos(delta);
  return { throttle: align > -0.2 ? Math.min(1, d / 4) * Math.max(0.35, align) : -0.6, steer: Math.max(-1, Math.min(1, delta * 2)), arrived: false };
}
