// Boat driving: the car model of vehicleDrive.js (W throttle, S brake and reverse, A/D steer, heading-based) with water in it:
// a quick but soft start, water drag, a short glide and a hull that slides a little (the sideways part of the velocity bleeds off).
// Pure: no DOM, no Three.js, no world. The caller supplies a `blocked` test (js/game/boat.js wires the sea in).
//
// ride = { speed (signed, along the heading), side (sideways, + = to the boat's right), steer (-1..1, the rudder), vx, vz (world velocity) }.
// pose = { x, z, heading } (heading 0 = bow toward +z, like the player's facing).
// Tuning: BOAT_DRIVE below, numbers explained in docs/boat.md. Turn radius R = wheelBase / tan(rudder angle); the rudder bites less at speed.

export const BOAT_DRIVE = {
  top: 9,            // u/s, full throttle on flat water (the bike does 10.4, the truck 14.6)
  reverseShare: 0.4, // reverse cap as a share of the top speed
  kick: 0.3,         // the boat jumps to this share of the top speed the moment the throttle goes down (arcade start)
  accel: 5.4,        // u/s^2 after the kick; shrinks by `taper` at the top speed (90% of the top after about 1.6 s)
  taper: 0.6,
  coast: 2.5,        // u/s^2 of constant water drag with the throttle off ...
  drag: 1.1,         // ... plus this per u/s of speed (a short glide of about 1.5 s)
  brake: 14,         // u/s^2 when the throttle is pressed against the motion (stops from the top in about 0.65 s)
  grip: 1.8,         // 1/s: how fast the sideways velocity bleeds off (a car is ~infinite; low = more drift)
  wheelBase: 2.6,    // rudder arm: turn radius at low speed is wheelBase / tan(maxAngle) = 4.2 u
  maxAngle: 0.55,
  speedSteer: 0.3,   // the rudder angle shrinks by 1 / (1 + speedSteer * (speed / top)^2): turn radius at top speed about 5.8 u
  steerRate: 7,      // rudder swing 1/s (full over in ~0.15 s)
  centreRate: 10,    // rudder return when the keys are released
  yawLag: 8,         // 1/s: the bow follows the rudder with a little delay
  propWash: 1.6,     // turning needs flow over the rudder: at least this much "speed" while the throttle is held
};

const SUBSTEP = 0.4;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const approach = (v, target, delta) => v < target ? Math.min(target, v + delta) : Math.max(target, v - delta);
const finite = (v, fallback = 0) => Number.isFinite(v) ? v : fallback;
const clamp1 = v => Math.max(-1, Math.min(1, finite(v)));

export const newRide = () => ({ speed: 0, side: 0, steer: 0, vx: 0, vz: 0, yaw: 0 });

/** Rudder angle (rad) for a steer value at a speed. */
export function rudderAngle(steer, speed, top = BOAT_DRIVE.top) {
  const k = Math.min(1, Math.abs(speed) / Math.max(0.1, top));
  return steer * BOAT_DRIVE.maxAngle / (1 + BOAT_DRIVE.speedSteer * k * k);
}

/** Turn radius (world units) with the rudder fully over at a speed. */
export function turnRadius(speed, top = BOAT_DRIVE.top) {
  return BOAT_DRIVE.wheelBase / Math.tan(Math.abs(rudderAngle(1, speed, top)));
}

/**
 * Advance the velocity and the rudder for one frame (no movement). `input` is { throttle (-1..1, + = forward), steer (-1..1, + = to the
 * driver's left, the heading grows), anchor?: true } (anchored: the boat holds, used while a line is out).
 */
export function updateRide(pose, ride, input, dt, top = BOAT_DRIVE.top) {
  const p = BOAT_DRIVE;
  const t = clamp1(input.throttle), s = clamp1(input.steer);
  if (!Number.isFinite(ride.vx)) ride.vx = 0;
  if (!Number.isFinite(ride.vz)) ride.vz = 0;
  const sin = Math.sin(pose.heading), cos = Math.cos(pose.heading);
  let vf = ride.vx * sin + ride.vz * cos;          // along the bow
  let vs = ride.vx * cos - ride.vz * sin;          // to the right of the bow
  if (input.anchor) {
    vf = approach(vf, 0, (6 + 2 * Math.abs(vf)) * dt);
    vs = approach(vs, 0, (6 + 2 * Math.abs(vs)) * dt);
  } else {
    const target = t >= 0 ? top * t : top * p.reverseShare * t;
    if (t === 0) vf = approach(vf, 0, (p.coast + p.drag * Math.abs(vf)) * dt);
    else if (vf * target < 0) vf = approach(vf, 0, p.brake * dt);
    else if (Math.abs(target) > Math.abs(vf)) {
      // The kick: from (almost) rest jump to a share of the top speed, then accelerate with a taper.
      const from = Math.max(Math.abs(vf), Math.min(Math.abs(target), top * p.kick));
      vf = approach(Math.sign(target) * from, target, p.accel * (1 - p.taper * Math.min(1, from / top)) * dt);
    }
    else vf = approach(vf, target, (p.coast + p.drag * Math.abs(vf)) * dt * 1.4);
    vs = approach(vs, 0, Math.abs(vs) * (1 - Math.exp(-p.grip * dt)) + 0.02 * dt);
  }
  const cap = vf < 0 ? top * p.reverseShare : top;
  if (Math.abs(vf) > cap) vf = approach(vf, Math.sign(vf) * cap, p.brake * dt);
  // The rudder follows the keys smoothly and centres when released.
  ride.steer = approach(finite(ride.steer), input.anchor ? 0 : s, (s === 0 ? p.centreRate : p.steerRate) * dt);
  // Yaw: car-like (speed * tan(angle) / wheelBase), with prop wash so a boat at rest still answers the rudder when the throttle is held.
  const flow = Math.max(Math.abs(vf), t !== 0 && !input.anchor ? p.propWash : 0) * (vf < 0 || (vf === 0 && t < 0) ? -1 : 1);
  const yawTarget = input.anchor ? 0 : flow * Math.tan(rudderAngle(ride.steer, vf, top)) / p.wheelBase;
  ride.yaw = approach(finite(ride.yaw), yawTarget, Math.max(1, Math.abs(yawTarget - ride.yaw)) * p.yawLag * dt);
  ride.vx = vf * sin + vs * cos;
  ride.vz = vf * cos - vs * sin;
  ride.speed = vf;
  ride.side = vs;
  return ride;
}

/**
 * One frame of driving. `pose` { x, z, heading } is changed in place. `blocked(x, z, fromX, fromZ, heading)` says whether the hull may not
 * stand at (x, z) with that heading. A blocked move slides along the free axis (scraping speed off), a blocked turn is cancelled.
 * Returns the hit strength this frame (0 = nothing, else the speed that was lost).
 */
export function stepBoat(pose, ride, input, dt, blocked, top = BOAT_DRIVE.top) {
  dt = Math.min(0.1, Math.max(0, finite(dt)));
  if (![pose.x, pose.z, pose.heading].every(Number.isFinite)) { pose.x = finite(pose.x); pose.z = finite(pose.z); pose.heading = finite(pose.heading); }
  const before = Math.hypot(finite(ride.vx), finite(ride.vz));
  // The bow swings with the yaw rate; a turn into the shore is cancelled (and the swing killed).
  updateRide(pose, ride, input, dt, top);
  let hit = 0;
  if (ride.yaw) {
    const next = wrap(pose.heading + ride.yaw * dt);
    if (blocked(pose.x, pose.z, pose.x, pose.z, next) && !blocked(pose.x, pose.z, pose.x, pose.z, pose.heading)) { ride.yaw = 0; hit = Math.max(hit, 0.5); }
    else pose.heading = next;
  }
  const dx = ride.vx * dt, dz = ride.vz * dt;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / SUBSTEP));
  for (let i = 0; i < steps; i++) {
    const ox = pose.x, oz = pose.z, sx = dx / steps, sz = dz / steps;
    if (!sx && !sz) break;
    if (!blocked(ox + sx, oz + sz, ox, oz, pose.heading)) { pose.x = ox + sx; pose.z = oz + sz; continue; }
    // Slide along the free axis (the larger part of the motion first), scraping the speed off.
    const tries = Math.abs(sx) >= Math.abs(sz) ? [[sx, 0], [0, sz]] : [[0, sz], [sx, 0]];
    const slide = tries.find(([ax, az]) => (ax || az) && !blocked(ox + ax, oz + az, ox, oz, pose.heading));
    if (slide) {
      pose.x = ox + slide[0]; pose.z = oz + slide[1];
      if (!slide[0]) ride.vx *= Math.exp(-6 * dt); else ride.vz *= Math.exp(-6 * dt);
      ride.vx *= Math.exp(-2 * dt); ride.vz *= Math.exp(-2 * dt);
    } else { ride.vx *= -0.12; ride.vz *= -0.12; ride.yaw *= 0.3; }
    hit = Math.max(hit, 1);
    break;
  }
  if (hit) {
    // Re-split the velocity on the (new) heading for the HUD and the sound.
    const sin = Math.sin(pose.heading), cos = Math.cos(pose.heading);
    ride.speed = ride.vx * sin + ride.vz * cos;
    ride.side = ride.vx * cos - ride.vz * sin;
    hit = Math.max(0, before - Math.hypot(ride.vx, ride.vz));
  }
  if (Math.abs(ride.speed) < 0.03 && Math.abs(ride.side) < 0.03 && !input.throttle) { ride.vx = ride.vz = ride.speed = ride.side = 0; }
  return hit;
}

/** Classic controls: a wanted direction (mx, mz, world) becomes throttle and steer for the same hull. Returns an input for stepBoat. */
export function inputForDirection(pose, mx, mz) {
  const len = Math.hypot(mx, mz);
  if (len < 0.01) return { throttle: 0, steer: 0 };
  const delta = wrap(Math.atan2(mx, mz) - pose.heading); // + = the wanted direction is to the driver's left
  const align = Math.cos(delta);
  return { throttle: align > -0.1 ? Math.min(1, len) * Math.max(0.3, align) : 0.25, steer: Math.max(-1, Math.min(1, delta * 2)) };
}

/** A tap target as an autopilot: steer toward it and ease off near it. */
export function inputToward(pose, tx, tz) {
  const dx = tx - pose.x, dz = tz - pose.z, d = Math.hypot(dx, dz);
  if (d < 1.2) return { throttle: 0, steer: 0, arrived: true };
  const delta = wrap(Math.atan2(dx, dz) - pose.heading);
  const align = Math.cos(delta);
  return { throttle: align > -0.2 ? Math.min(1, d / 10) * Math.max(0.35, align) : 0.3, steer: Math.max(-1, Math.min(1, delta * 2)), arrived: false };
}
