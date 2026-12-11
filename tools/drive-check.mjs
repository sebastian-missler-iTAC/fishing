// Drive model check (js/game/vehicleDrive.js): straight acceleration, steady circle with a plausible radius, reverse, braking,
// stopping against a wall, sliding, no NaN, speed caps, determinism, and the real-world wrapper (driveVehicleCar).
// Usage: node tools/drive-check.mjs
import { DRIVE, REVERSE_SHARE, stepDrive, turnRadius } from "../js/game/vehicleDrive.js";
import { driveVehicleCar, defaultParking } from "../js/game/vehicles.js";
import { VEHICLES } from "../js/game/content.js";
import { PLAYER_SPEED } from "../js/game/world.js";
import { createState } from "../js/game/state.js";

let failures = 0;
const fail = (what, detail) => { failures++; console.log(`FAIL  ${what}${detail ? `: ${detail}` : ""}`); };
const ok = (cond, what, detail) => { if (!cond) fail(what, detail); };
const DT = 1 / 60;
const open = () => false;
const tops = { bike: PLAYER_SPEED * VEHICLES.bike.speed, truck: PLAYER_SPEED * VEHICLES.truck.speed };
const fresh = () => ({ pose: { x: 0, z: 0, heading: 0 }, ride: { speed: 0, steer: 0 } });
const finite = (...v) => v.every(Number.isFinite);

function run(id, seconds, input, blocked = open, s = fresh()) {
  const log = { maxSpeed: 0, minSpeed: 0, hits: 0, s };
  for (let t = 0; t < seconds; t += DT) {
    if (stepDrive(id, s.pose, s.ride, typeof input === "function" ? input(t) : input, DT, tops[id], blocked)) log.hits++;
    if (!finite(s.pose.x, s.pose.z, s.pose.heading, s.ride.speed, s.ride.steer)) { fail(`${id}: NaN`); return log; }
    log.maxSpeed = Math.max(log.maxSpeed, s.ride.speed);
    log.minSpeed = Math.min(log.minSpeed, s.ride.speed);
  }
  return log;
}

for (const id of ["bike", "truck"]) {
  const top = tops[id];
  // Straight: accelerates along the heading, never above the top speed, steer stays centred.
  let r = run(id, 8, { throttle: 1, steer: 0 });
  ok(Math.abs(r.s.ride.speed - top) < 0.05, `${id}: reaches top speed`, `${r.s.ride.speed} vs ${top}`);
  ok(r.maxSpeed <= top + 1e-6, `${id}: speed cap`);
  ok(Math.abs(r.s.pose.x) < 1e-6 && r.s.pose.z > 20, `${id}: straight along heading (+z at heading 0)`, JSON.stringify(r.s.pose));
  // Time to top speed.
  let t = 0; const s0 = fresh();
  while (s0.ride.speed < top * 0.95 && t < 20) { stepDrive(id, s0.pose, s0.ride, { throttle: 1, steer: 0 }, DT, top, open); t += DT; }
  console.log(`${id}: top ${top.toFixed(1)} u/s, 95% of top after ${t.toFixed(1)} s`);
  ok(t > 0.4 && t < 1.6, `${id}: 95% of the top speed in about a second`, t.toFixed(2));
  // Arcade feel: moves at once (>= 25% of the top after 0.2 s), 90% after 1.2 s.
  const quick = fresh(); run(id, 0.2, { throttle: 1, steer: 0 }, open, quick);
  const quick2 = fresh(); run(id, 1.2, { throttle: 1, steer: 0 }, open, quick2);
  const first = fresh(); stepDrive(id, first.pose, first.ride, { throttle: 1, steer: 0 }, DT, top, open);
  console.log(`${id}: speed after 1 frame ${(first.ride.speed / top * 100).toFixed(0)}%, 0.2 s ${(quick.ride.speed / top * 100).toFixed(0)}%, 1.2 s ${(quick2.ride.speed / top * 100).toFixed(0)}% of top`);
  ok(quick.ride.speed >= top * 0.25, `${id}: >= 25% of top after 0.2 s`);
  ok(quick2.ride.speed >= top * 0.9, `${id}: >= 90% of top after 1.2 s`);
  // Turn radius: tight, and nearly independent of speed (full lock). Bike about 2.2 u slow, truck about 3.5 u.
  const slowR = turnRadius(id, 0.5, top), fastR = turnRadius(id, top, top);
  console.log(`${id}: full-lock radius ${slowR.toFixed(1)} u slow, ${fastR.toFixed(1)} u at top`);
  ok(slowR < (id === "bike" ? 2.6 : 4) && fastR < slowR * 1.8, `${id}: tight, speed-independent radius`);
  // Wheels answer at once: full lock in about 0.12 s, back to centre quickly.
  const lock = fresh(); lock.ride.speed = top * 0.3; let tl = 0;
  while (Math.abs(lock.ride.steer) < 0.95 * (1 / (1 + DRIVE[id].speedSteer * 0.09)) && tl < 2) { stepDrive(id, lock.pose, lock.ride, { throttle: 1, steer: 1 }, DT, top, open); tl += DT; }
  ok(tl <= 0.2, `${id}: full lock within 0.2 s`, tl.toFixed(2));
  // Stop distance from top with S: under 0.55 s. Release of W coasts for 0.5-0.9 s.
  const stop = fresh(); run(id, 3, { throttle: 1, steer: 0 }, open, stop); let ts = 0; const z0 = stop.pose.z;
  while (stop.ride.speed > 0 && ts < 3) { stepDrive(id, stop.pose, stop.ride, { throttle: -1, steer: 0 }, DT, top, open); ts += DT; }
  console.log(`${id}: brake from top ${ts.toFixed(2)} s over ${(stop.pose.z - z0).toFixed(1)} u`);
  ok(ts <= 0.55, `${id}: stops from top in <= 0.55 s`, ts.toFixed(2));
  const gl = fresh(); run(id, 3, { throttle: 1, steer: 0 }, open, gl); let tg = 0;
  while (gl.ride.speed > 0 && tg < 5) { stepDrive(id, gl.pose, gl.ride, { throttle: 0, steer: 0 }, DT, top, open); tg += DT; }
  console.log(`${id}: coast to rest ${tg.toFixed(2)} s`);
  ok(tg >= 0.4 && tg <= 0.9, `${id}: coast 0.4-0.9 s`, tg.toFixed(2));
  // Pivot: W+A from a standstill (even blocked) turns at least 0.8 rad/s (truck) once the wheels are over.
  const pv = fresh(); run(id, 0.3, { throttle: 1, steer: 1 }, () => true, pv);
  ok(Math.abs(pv.pose.heading) > 0.8 * 0.2, `${id}: pivots at a standstill with the throttle held`, pv.pose.heading.toFixed(2));
  // Heading follows the vehicle, not the screen: after a half turn W goes the other way.
  // Steady circle at top speed (steer left = +): radius from the path, and it closes up.
  const circle = fresh();
  run(id, 3, { throttle: 1, steer: 0 }, open, circle); // get up to speed
  const c0 = { x: circle.pose.x, z: circle.pose.z };
  const h0 = circle.pose.heading;
  let turned = 0, prev = h0, minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (let i = 0; i < 60 * 6; i++) {
    stepDrive(id, circle.pose, circle.ride, { throttle: 1, steer: 1 }, DT, top, open);
    let d = circle.pose.heading - prev; d = Math.atan2(Math.sin(d), Math.cos(d)); turned += d; prev = circle.pose.heading;
    if (turned > 1.5) { minX = Math.min(minX, circle.pose.x); maxX = Math.max(maxX, circle.pose.x); minZ = Math.min(minZ, circle.pose.z); maxZ = Math.max(maxZ, circle.pose.z); }
  }
  const radius = Math.abs(top / ((turned) / 6)); // v / yaw rate
  const model = turnRadius(id, top, top);
  console.log(`${id}: left circle at top speed, radius ${radius.toFixed(1)} (model ${model.toFixed(1)}), yaw ${(turned / 6).toFixed(2)} rad/s; full-lock walking pace radius ${turnRadius(id, 2, top).toFixed(1)}`);
  ok(turned > 0, `${id}: steering left increases heading`);
  ok(Math.abs(radius - model) / model < 0.15, `${id}: circle radius matches model`, `${radius} vs ${model}`);
  ok(radius > 2 && radius < 20, `${id}: plausible top-speed radius`);
  void c0;
  // Right steer is the mirror image.
  const right = fresh();
  run(id, 0.8, { throttle: 1, steer: -1 }, open, right);
  ok(right.pose.heading < 0, `${id}: steering right decreases heading`);
  // No turning while standing still.
  const still = run(id, 2, { throttle: 0, steer: 1 });
  ok(still.s.pose.heading === 0 && still.s.ride.speed === 0, `${id}: no turning while standing`);
  // Steering returns to centre.
  const centre = fresh();
  run(id, 1, { throttle: 1, steer: 1 }, open, centre);
  run(id, 2, { throttle: 1, steer: 0 }, open, centre);
  ok(Math.abs(centre.ride.steer) < 1e-6, `${id}: wheels return to centre`);
  // Reverse: S brakes, then reverses, capped at the reverse share.
  const rev = fresh();
  run(id, 4, { throttle: 1, steer: 0 }, open, rev);
  const zBefore = rev.pose.z;
  let stoppedAt = null;
  for (let tt = 0; tt < 8; tt += DT) {
    stepDrive(id, rev.pose, rev.ride, { throttle: -1, steer: 0 }, DT, top, open);
    if (stoppedAt === null && rev.ride.speed <= 0) stoppedAt = tt;
  }
  ok(stoppedAt !== null && stoppedAt < 2.5, `${id}: brake stops in under 2.5 s`, String(stoppedAt));
  ok(Math.abs(rev.ride.speed + top * REVERSE_SHARE) < 0.05, `${id}: reverse capped at ${REVERSE_SHARE * 100}%`, String(rev.ride.speed));
  console.log(`${id}: brake ${stoppedAt?.toFixed(2)} s, reverse cap ${(-rev.ride.speed).toFixed(1)} u/s`);
  void zBefore;
  // Reverse turn flips the heading change sign.
  const rv = fresh(); rv.ride.speed = -2;
  run(id, 0.5, { throttle: -1, steer: 1 }, open, rv);
  ok(rv.pose.heading < 0, `${id}: heading sign flips in reverse`);
  // Coasting comes to rest.
  const coast = fresh(); run(id, 3, { throttle: 1, steer: 0 }, open, coast); run(id, 8, { throttle: 0, steer: 0 }, open, coast);
  ok(coast.ride.speed === 0, `${id}: coasts to a stop`);
  // Wall at z >= 12: stops, never enters, no stuck (reverse works).
  const wall = (x, z) => z > 12;
  const w = fresh();
  const hit = run(id, 6, { throttle: 1, steer: 0 }, wall, w);
  ok(w.pose.z <= 12 + 1e-6 && hit.hits > 0, `${id}: stops against a wall`, JSON.stringify(w.pose));
  ok(Math.abs(w.ride.speed) < 1, `${id}: speed drops at a wall`, String(w.ride.speed));
  const back = run(id, 3, { throttle: -1, steer: 0 }, wall, w);
  ok(w.pose.z < 11, `${id}: can reverse away from a wall`, String(w.pose.z));
  void back;
  // Oblique hit slides along the wall instead of sticking.
  const sl = fresh(); sl.pose.heading = 0.5; sl.pose.z = 5;
  run(id, 3, { throttle: 1, steer: 0 }, wall, sl);
  ok(sl.pose.z <= 12 + 1e-6 && sl.pose.x > 3, `${id}: slides along a wall`, JSON.stringify(sl.pose));
  // Bad input never produces NaN.
  const bad = fresh();
  run(id, 1, { throttle: NaN, steer: undefined }, open, bad);
  ok(finite(bad.pose.x, bad.ride.speed, bad.ride.steer), `${id}: NaN input is safe`);
  // Deterministic.
  const script = t => ({ throttle: Math.sin(t * 1.3), steer: Math.cos(t * 2.1) });
  const a = run(id, 20, script).s, b = run(id, 20, script).s;
  ok(JSON.stringify(a) === JSON.stringify(b), `${id}: deterministic`);
  // Random inputs stay finite and capped.
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const noise = run(id, 60, () => ({ throttle: rnd() * 2 - 1, steer: rnd() * 2 - 1 }));
  ok(noise.maxSpeed <= top + 1e-6 && noise.minSpeed >= -top * REVERSE_SHARE - 1e-6, `${id}: random input respects caps`);
}
ok(DRIVE.truck.wheelBase > DRIVE.bike.wheelBase, "truck is longer than the bike");

// Real world: drive the bike out of the garage yard, with a real wall (water/colliders) somewhere ahead.
for (const id of ["bike", "truck"]) {
  const state = createState(1);
  state.vehicles[id] = true;
  state.parked[id] = defaultParking(state, id);
  state.riding = id;
  Object.assign(state.player, state.parked[id], { area: "land" });
  state.parked[id] = null;
  const ride = { speed: 0, steer: 0 };
  let hits = 0, x0 = state.player.x, z0 = state.player.z;
  for (let i = 0; i < 60 * 40; i++) {
    driveVehicleCar(state, ride, { throttle: 1, steer: i % 400 < 60 ? 1 : 0 }, DT);
    if (!finite(state.player.x, state.player.z, state.player.facing, ride.speed)) { fail(`${id}: world NaN`); break; }
    if (ride.speed === 0 && i > 120) hits++;
  }
  console.log(`${id}: world drive moved ${Math.hypot(state.player.x - x0, state.player.z - z0).toFixed(1)} u, ${hits} stopped frames, speed ${ride.speed.toFixed(1)}`);
  ok(Math.hypot(state.player.x - x0, state.player.z - z0) > 5, `${id}: moves in the real world`);
}

console.log(failures ? `\n${failures} failure(s)` : "\ndrive-check OK");
process.exit(failures ? 1 : 0);
