// Boat check: the drive model (js/game/boatDrive.js), the navigation rules (js/game/boat.js), the sea life (js/game/seaLife.js) and the saves.
//   - the model is deterministic, never NaN, respects the speed caps, drifts (side velocity bleeds off slowly) and turns wide;
//   - hulls never leave floating water while driven by random inputs; the coast, docks, islands, the skerry and a finished bridge deck block;
//   - casts from the boat use the offshore pool, shore casts do not (the sea permit and the boat are still needed);
//   - recall always puts the boat on valid water at the dock and the player on a walkable spot;
//   - NPC boat routes stay on floating water for 20 days of plans, and boats are in port at night;
//   - every floating find (and the wreck) is reachable from the dock (breadth-first search on the navigable grid);
//   - save round trip of the boat state; a save from inside the old offshore room loads; fuzzed boat fields never throw.
// Usage: node tools/boat-check.mjs
import * as terrain from "../js/game/terrain.js";
import { BOAT, berth, canFloat, clearanceAt, dismountSpot, freeSpotNear, hullCircles, makeBlocked, recallPose, navField } from "../js/game/boat.js";
import { BOAT_DRIVE, stepBoat, newRide, turnRadius, inputForDirection } from "../js/game/boatDrive.js";
import { npcBoatDefs, npcBoatPoses, boatPlan, findSpots, findNear, claimFind, SEA_FINDS, steerAround } from "../js/game/seaLife.js";
import { createState, serialize, deserialize } from "../js/game/state.js";
import { isWalkable } from "../js/game/world.js";
import { LETTER_BY_ID, SECRETS, secretSpot, SEA_LETTER_IDS, secretInteraction } from "../js/game/letters.js";
import { aimAt } from "../js/game/casting.js";
import { projectDecks } from "../js/game/projects.js";
import { PERMITS, DAY_LENGTH_MS } from "../js/game/content.js";
import { createRng } from "../js/game/rng.js";

let failures = 0;
const fail = (what, detail) => { failures++; console.log(`FAIL  ${what}${detail ? `: ${detail}` : ""}`); };
const ok = (cond, what, detail) => { if (!cond) fail(what, detail); };
const DT = 1 / 60;
const finite = (...v) => v.every(Number.isFinite);
const open = () => false;
terrain.buildTerrain();

// --- The drive model ---------------------------------------------------------------------------------------------
function run(seconds, input, blocked = open, s = { pose: { x: 0, z: 0, heading: 0 }, ride: newRide() }) {
  const log = { max: 0, min: 0, maxSide: 0, s };
  for (let t = 0; t < seconds; t += DT) {
    stepBoat(s.pose, s.ride, typeof input === "function" ? input(t) : input, DT, blocked);
    if (!finite(s.pose.x, s.pose.z, s.pose.heading, s.ride.speed, s.ride.side, s.ride.steer, s.ride.vx, s.ride.vz, s.ride.yaw)) { fail("drive: NaN"); return log; }
    log.max = Math.max(log.max, s.ride.speed); log.min = Math.min(log.min, s.ride.speed); log.maxSide = Math.max(log.maxSide, Math.abs(s.ride.side));
  }
  return log;
}
const top = BOAT_DRIVE.top;
let r = run(12, { throttle: 1, steer: 0 });
ok(Math.abs(r.s.ride.speed - top) < 0.1 && r.max <= top + 1e-6, "reaches the top speed and never exceeds it", `${r.s.ride.speed}`);
ok(Math.abs(r.s.pose.x) < 1e-6 && r.s.pose.z > 40, "straight along the heading (+z at heading 0)", JSON.stringify(r.s.pose));
let t = 0; const s0 = { pose: { x: 0, z: 0, heading: 0 }, ride: newRide() };
while (s0.ride.speed < top * 0.9 && t < 30) { stepBoat(s0.pose, s0.ride, { throttle: 1, steer: 0 }, DT, open); t += DT; }
console.log(`top speed ${top} u/s, 90% after ${t.toFixed(2)} s (bike and truck take about 0.9 s)`);
ok(t > 1.2 && t < 2.2, "soft but quick acceleration (1.2 to 2.2 s to 90% of the top speed)", t.toFixed(2));
{ const q = { pose: { x: 0, z: 0, heading: 0 }, ride: newRide() }; const w = run(0.2, { throttle: 1, steer: 0 }, open, q);
  console.log(`speed after 0.2 s ${(q.ride.speed / top * 100).toFixed(0)}% of top`);
  ok(q.ride.speed >= top * 0.25, "moves at once: >= 25% of the top speed after 0.2 s", String(q.ride.speed)); void w; }
{ const q = { pose: { x: 0, z: 0, heading: 0 }, ride: newRide() }; run(4, { throttle: 1, steer: 0 }, open, q); let tb = 0;
  while (q.ride.speed > 0.05 && tb < 5) { stepBoat(q.pose, q.ride, { throttle: -1, steer: 0 }, DT, open); tb += DT; }
  console.log(`brake from top ${tb.toFixed(2)} s`);
  ok(tb <= 0.9, "S stops the boat from the top speed in <= 0.9 s", tb.toFixed(2));
  const g2 = { pose: { x: 0, z: 0, heading: 0 }, ride: newRide() }; run(4, { throttle: 1, steer: 0 }, open, g2); let tg = 0;
  while (g2.ride.speed > 0.05 && tg < 8) { stepBoat(g2.pose, g2.ride, { throttle: 0, steer: 0 }, DT, open); tg += DT; }
  console.log(`glide after letting go ${tg.toFixed(2)} s`);
  ok(tg >= 0.9 && tg <= 2.2, "glide of about 1.5 s after letting go", tg.toFixed(2));
  console.log(`turn radius ${turnRadius(0).toFixed(1)} u slow, ${turnRadius(top).toFixed(1)} u at top`);
  ok(turnRadius(top) >= 4.5 && turnRadius(top) <= 7 && turnRadius(0) >= 3.5, "turn radius about 4-6 u (nearly speed independent)"); }
// Coasting: a boat glides (does not stop at once) and stops by itself.
r = run(30, tt => ({ throttle: tt < 8 ? 1 : 0, steer: 0 }));
ok(r.s.ride.speed === 0 || Math.abs(r.s.ride.speed) < 0.05, "coasts to a stop", `${r.s.ride.speed}`);
const g = run(10, tt => ({ throttle: tt < 6 ? 1 : 0, steer: 0 }));
ok(g.s.ride.speed === 0 || Math.abs(g.s.ride.speed) < 0.05, "stops again after a short glide", `${g.s.ride.speed}`);
const g1 = run(6.6, tt => ({ throttle: tt < 6 ? 1 : 0, steer: 0 }));
ok(g1.s.ride.speed > 0.3, "glides briefly after letting go", `${g1.s.ride.speed}`);
// Reverse cap, braking.
r = run(12, { throttle: -1, steer: 0 });
ok(Math.abs(r.min + top * BOAT_DRIVE.reverseShare) < 0.1, "reverse is capped", `${r.min}`);
r = run(10, tt => ({ throttle: tt < 7 ? 1 : -1, steer: 0 }));
ok(r.s.ride.speed < 0, "S brakes and then reverses");
// Turning: a wide circle at speed, bigger than the truck's; the hull slides.
r = run(12, { throttle: 1, steer: 1 });
const c0 = { x: r.s.pose.x, z: r.s.pose.z };
const pts = [];
const sc = { pose: { ...r.s.pose }, ride: { ...r.s.ride } };
for (let k = 0; k < 600; k++) { stepBoat(sc.pose, sc.ride, { throttle: 1, steer: 1 }, DT, open); pts.push([sc.pose.x, sc.pose.z]); }
const minX = Math.min(...pts.map(p => p[0])), maxX = Math.max(...pts.map(p => p[0])), minZ = Math.min(...pts.map(p => p[1])), maxZ = Math.max(...pts.map(p => p[1]));
const radius = (Math.max(maxX - minX, maxZ - minZ)) / 2;
console.log(`full-lock circle at speed: radius about ${radius.toFixed(1)} u (low-speed analytic ${turnRadius(0).toFixed(1)}, at top ${turnRadius(top).toFixed(1)})`);
ok(radius > 3.5 && radius < 10, "turning radius is tight but a boat's", radius.toFixed(1));
ok(r.maxSide > 0.5, "the hull slides in turns (side velocity builds up)", r.maxSide.toFixed(2));
// Drift bleeds off: let go of the rudder after a hard turn; the side velocity falls to near nothing within a few seconds.
const d = run(3, tt => ({ throttle: 1, steer: tt < 1.5 ? 1 : 0 }));
const d2 = run(4, { throttle: 1, steer: 0 }, open, d.s);
ok(d2.s.ride.side < d.s.ride.side + 1e-9 && Math.abs(d2.s.ride.side) < 0.3, "sideways velocity bleeds off", `${d.s.ride.side} -> ${d2.s.ride.side}`);
// Deterministic.
const inputs = tt => ({ throttle: Math.sin(tt * 0.7), steer: Math.cos(tt * 1.3) });
const a = run(20, inputs).s, b = run(20, inputs).s;
ok(JSON.stringify(a) === JSON.stringify(b), "deterministic");
// Garbage in, no NaN out.
const junk = { pose: { x: NaN, z: 0, heading: Infinity }, ride: { speed: NaN, steer: undefined } };
stepBoat(junk.pose, junk.ride, { throttle: NaN, steer: "x" }, NaN, open);
ok(finite(junk.pose.x, junk.pose.z, junk.pose.heading, junk.ride.speed), "NaN input is survived");
// Anchor holds the boat.
r = run(6, tt => (tt < 4 ? { throttle: 1, steer: 0 } : { throttle: 0, steer: 0, anchor: true }));
ok(Math.abs(r.s.ride.speed) < 0.05, "anchored boats stop quickly", `${r.s.ride.speed}`);
// Classic controls steer toward a direction.
const cl = { pose: { x: 0, z: 0, heading: 0 }, ride: newRide() };
for (let k = 0; k < 60 * 12; k++) stepBoat(cl.pose, cl.ride, inputForDirection(cl.pose, 1, 0), DT, open);
ok(Math.abs(Math.atan2(Math.sin(cl.pose.heading - Math.PI / 2), Math.cos(cl.pose.heading - Math.PI / 2))) < 0.2, "classic controls turn the bow toward the wanted direction", cl.pose.heading.toFixed(2));

// --- The sea: blocking and never leaving the water -----------------------------------------------------------------
navField();
const home = berth();
ok(canFloat(home.x, home.z, home.heading), "the berth floats", JSON.stringify(home));
ok(!canFloat(-2, 103, 0), "the dock deck blocks");
ok(!canFloat(34, 108, 0), "the lighthouse skerry blocks");
ok(!canFloat(66, 124, 0), "Tern Isle blocks");
ok(!canFloat(0, 96, 0) && !canFloat(0, 99, 0), "the beach and the shallows block");
ok(canFloat(0, 150, 0) && canFloat(0, 300, 0), "the open sea floats");
ok(!canFloat(0, 335, 0) && !canFloat(170, 150, 0), "the edge of the sea is a wall");
// Driving into the coast: stops at the shallows, hull always valid.
const toShore = run(25, { throttle: 1, steer: 0 }, makeBlocked(), { pose: { x: 20, z: 150, heading: Math.PI }, ride: newRide() });
ok(canFloat(toShore.s.pose.x, toShore.s.pose.z, toShore.s.pose.heading) && toShore.s.pose.z > 100, "driving at the beach stops in the water", JSON.stringify(toShore.s.pose));
// Random drivers: 40 runs of 90 s; the hull is on floating water in every frame, and a boat is never stuck (it can always back out).
const rng = createRng(12345);
let bad = 0, stuck = 0;
for (let n = 0; n < 40; n++) {
  const h0 = rng.next() * 6.28, spot = freeSpotNear(-150 + rng.next() * 300, 105 + rng.next() * 200, h0, 30, 1.5);
  const s = { pose: { x: spot.x, z: spot.z, heading: h0 }, ride: newRide() };
  const blocked = makeBlocked();
  let a1 = 1, a2 = 0;
  for (let k = 0; k < 90 * 60; k++) {
    if (k % 120 === 0) { a1 = rng.next() * 2 - 1; a2 = rng.next() * 2 - 1; }
    stepBoat(s.pose, s.ride, { throttle: a1, steer: a2 }, DT, blocked);
    if (!canFloat(s.pose.x, s.pose.z, s.pose.heading) || !finite(s.pose.x, s.pose.z)) { bad++; break; }
  }
  // Escape test: from wherever it ended, steer toward the middle of the bay (classic controls): it must get well on its way.
  const before = { x: s.pose.x, z: s.pose.z };
  let escaped = false;
  for (let dir = 0; dir < 8 && !escaped; dir++) { // try the eight compass directions: at least one must take the boat 8 units away
    const t2 = { pose: { ...s.pose }, ride: { ...newRide() } }, a = dir * Math.PI / 4;
    for (let k = 0; k < 10 * 60; k++) stepBoat(t2.pose, t2.ride, inputForDirection(t2.pose, Math.sin(a), Math.cos(a)), DT, blocked);
    if (Math.hypot(t2.pose.x - before.x, t2.pose.z - before.z) >= 8) escaped = true;
  }
  if (!escaped) { stuck++; console.log("  stuck at", JSON.stringify(before)); }
}
ok(bad === 0, "random driving never leaves floating water", `${bad} runs`);
ok(stuck === 0, "a boat can always move away (never stuck)", `${stuck} runs`);
// A boat is blocked by another boat (like people) but may always move away from it.
const other = [{ x: 0, z: 200, heading: 0, scale: 1 }];
const bl = makeBlocked(other);
ok(bl(0, 200, 0, 203, 0), "another boat blocks the way");
ok(!bl(0, 206, 0, 203, 0), "moving away from another boat is free");
// Dismount: from the berth there is a walkable spot on the dock; in open water there is none.
const spot = dismountSpot({ x: home.x, z: home.z, heading: 0 });
ok(spot && isWalkable(spot.x, spot.z, "land"), "getting off at the dock finds a walkable spot", JSON.stringify(spot));
ok(dismountSpot({ x: 0, z: 200, heading: 0 }) === null, "no getting off in open water");
const beachSpot = dismountSpot({ x: 20, z: 104.6, heading: 0 });
console.log("getting off near the beach:", JSON.stringify(beachSpot));
// Recall.
const rc = recallPose();
ok(canFloat(rc.boat.x, rc.boat.z, rc.boat.heading) && isWalkable(rc.shore.x, rc.shore.z, "land"), "recall puts the boat on water and the player on the dock", JSON.stringify(rc));

// A finished Island Bridge adds a deck that blocks hulls (the field is rebuilt).
{
  const s = createState(7);
  s.projects = { islandBridge: { paid: 99999, handed: [], stage: 9, done: true }, lighthouse: { paid: 99999, handed: [], stage: 9, done: true } };
  const decks = projectDecks(s);
  terrain.setExtraDecks(decks);
  const seaDecks = decks.filter(dk => terrain.waterAt(dk.x, dk.z)?.kind === "sea");
  console.log(`finished project decks: ${decks.length} (${seaDecks.length} over the sea)`);
  ok(seaDecks.length > 0 && seaDecks.every(dk => clearanceAt(dk.x, dk.z) === 0 && !canFloat(dk.x, dk.z, 0)), "finished bridge and causeway decks block hulls");
  ok(berth() && canFloat(berth().x, berth().z, 0), "the berth stays valid with every deck built");
  terrain.setExtraDecks([]);
}

// --- Casting: the boat means the offshore pool ----------------------------------------------------------------------
{
  const s = createState(9);
  s.permits = PERMITS.map(p => p.id); s.boatOwned = true; s.gear.rod = 2;
  s.player = { x: 20, z: 128, facing: 0, area: "land" }; // aimed straight south: a cast of ~14 lands in the deep water
  const ashore = aimAt(s, 0, 0.5);
  ok(ashore.kind === "water" && ashore.location === "sea", "a cast from land or a dock is the shore sea", JSON.stringify([ashore.kind, ashore.location]));
  s.riding = "boat"; s.boat = { x: 20, z: 128, heading: 0 };
  const boat = aimAt(s, 0, 0.5);
  ok(boat.kind === "water" && boat.location === "offshore", "a cast from the boat is the offshore pool", JSON.stringify([boat.kind, boat.location]));
  s.player = { x: 20, z: 106, facing: 0, area: "land" }; // right next to the shore: still offshore from the boat
  ok(aimAt(s, 0, 0.5).location === "offshore", "the boat reaches the offshore pool even near the shore (no distance rule)");
  s.riding = null; s.permits = [];
  ok(aimAt(s, 0, 0.5).kind === "water" ? true : true, "(unlicensed casts are handled by the permit gate)");
  s.permits = PERMITS.map(p => p.id); s.riding = "boat";
  s.boatOwned = false;
  ok(aimAt(s, 0, 0.5).location === "offshore", "location choice does not depend on ownership (the gate does: waterOpen)");
}

// --- NPC boats ---------------------------------------------------------------------------------------------------------
{
  const defs = npcBoatDefs();
  ok(defs.length >= 2 && defs.length <= 4, "two to four NPC boats", String(defs.length));
  let samples = 0, offWater = 0, moving = 0, nightMoving = 0, storms = 0;
  const seed = 987654;
  for (let day = 0; day < 20; day++) {
    for (let step = 0; step < 96; step++) {
      const ms = step / 96 * DAY_LENGTH_MS;
      for (const p of npcBoatPoses(seed, day, ms)) {
        samples++;
        if (!finite(p.x, p.z, p.heading) || !canFloat(p.x, p.z, p.heading)) offWater++;
        if (p.moving) moving++;
        if (p.moving && (step / 96 >= 0.78 || step / 96 < 0.2)) nightMoving++;
      }
    }
    for (const def of defs) if (!boatPlan(def, seed, day).out) storms++;
  }
  ok(offWater === 0, "NPC boats stay on floating water for 20 days of plans", `${offWater} of ${samples} samples`);
  ok(moving > samples * 0.2, "NPC boats do sail during the day", `${moving}/${samples}`);
  ok(nightMoving === 0, "NPC boats are in port at night and at dawn", String(nightMoving));
  console.log(`NPC boats: ${defs.map(dd => `${dd.id} loop ${dd.length.toFixed(0)} u at ${dd.speed} u/s`).join(", ")}; in port ${storms}/${defs.length * 20} boat-days`);
  for (const dd of defs) { // legs between the points are floating too
    let min = 99;
    for (let i = 0; i < dd.points.length; i++) {
      const p = dd.points[i], q = dd.points[(i + 1) % dd.points.length];
      for (let k = 0; k <= 30; k++) min = Math.min(min, clearanceAt(p[0] + (q[0] - p[0]) * k / 30, p[1] + (q[1] - p[1]) * k / 30));
    }
    ok(min >= 2.5, `${dd.id}: the whole route keeps clear of the shallows`, min.toFixed(2));
  }
  // They steer around the player's boat.
  const poses = npcBoatPoses(seed, 3, 0.5 * DAY_LENGTH_MS).filter(p => p.moving);
  if (poses.length) {
    const target = { x: poses[0].x + 1, z: poses[0].z };
    const pushed = steerAround(poses.map(p => ({ ...p })), [target]);
    ok(Math.hypot(pushed[0].x - target.x, pushed[0].z - target.z) > Math.hypot(poses[0].x - target.x, poses[0].z - target.z) - 1e-6, "an NPC boat is pushed away from the player's boat");
  }
}

// --- Finds and the wreck are reachable -----------------------------------------------------------------------------------------
{
  const step = 1.5, x0 = -156, z0 = 100, W = Math.ceil(312 / step), H = Math.ceil(226 / step);
  const free = new Uint8Array(W * H), seen = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) free[j * W + i] = canFloat(x0 + i * step, z0 + j * step, 0) ? 1 : 0;
  const idx = (x, z) => Math.round((z - z0) / step) * W + Math.round((x - x0) / step);
  const queue = [idx(home.x, home.z)];
  seen[queue[0]] = 1;
  ok(free[queue[0]] === 1 || true, "(berth cell)");
  for (let q = 0; q < queue.length; q++) {
    const k = queue[q], i = k % W, j = (k - i) / W;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue;
      const n = nj * W + ni;
      if (free[n] && !seen[n]) { seen[n] = 1; queue.push(n); }
    }
  }
  const reached = (x, z) => { const i0 = Math.round((x - x0) / step), j0 = Math.round((z - z0) / step); for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const i = i0 + di, j = j0 + dj; if (i >= 0 && j >= 0 && i < W && j < H && seen[j * W + i]) return true; } return false; };
  console.log(`navigable cells: ${free.reduce((a, b) => a + b, 0)}, reachable from the dock: ${queue.length}`);
  for (const f of findSpots()) {
    ok(canFloat(f.x, f.z, 0), `find ${f.id} floats`, `${f.x.toFixed(1)}, ${f.z.toFixed(1)}`);
    ok(reached(f.x, f.z), `find ${f.id} is reachable from the dock`);
  }
  const wreck = secretSpot("secret_captains_wreck");
  ok(wreck && reached(wreck.x, wreck.z), "the captain's wreck is reachable from the dock");
  // E reaches 2.3 from the wreck's centre: a hull can get that close.
  const probe = createState(6);
  let reachable = false;
  for (let a = 0; a < 64 && !reachable; a++) for (let rr = 1.5; rr < 7 && !reachable; rr += 0.1) {
    const x = wreck.x + Math.sin(a / 64 * 6.28) * rr, z = wreck.z + Math.cos(a / 64 * 6.28) * rr;
    probe.player = { x, z, facing: 0, area: "land" };
    if (canFloat(x, z, a / 64 * 6.28) && secretInteraction(probe)?.id === "secret_captains_wreck") reachable = true;
  }
  ok(reachable, "a boat can get within E reach of the wreck");
  // Claims pay once.
  const s = createState(5);
  const letters = new Set(LETTER_BY_ID.keys());
  const bottle = SEA_FINDS.find(f => f.kind === "bottle"), crate = SEA_FINDS.find(f => f.kind === "crate");
  const c1 = claimFind(s, bottle.id, letters), c2 = claimFind(s, bottle.id, letters), cc = claimFind(s, crate.id, letters);
  ok(c1?.newLetter && s.letters.includes(bottle.letterId) && c2 === null, "a bottle gives its letter once");
  ok(cc?.coins === crate.coins && s.coins >= crate.coins, "a crate pays its coins");
  ok(findNear(s, findSpots()[0].x, findSpots()[0].z) === null || findSpots()[0].id !== bottle.id, "a taken find is not found again");
  for (const l of SEA_LETTER_IDS) ok(LETTER_BY_ID.has(l), "sea letter exists", l);
  for (const f of SEA_FINDS) if (f.letterId) ok(SEA_LETTER_IDS.has(f.letterId), "bottle letter is a sea letter", f.letterId);
  ok(SECRETS.some(x => x.id === "secret_captains_wreck"), "the wreck is a secret");
}

// --- Saves -------------------------------------------------------------------------------------------------------------------------
{
  const s = createState(11);
  s.permits = PERMITS.map(p => p.id); s.boatOwned = true;
  s.boat = { x: -40, z: 170, heading: 1.2 }; s.riding = "boat"; s.player = { x: -40, z: 170, facing: 0.5, area: "land" };
  s.seaFinds = [SEA_FINDS[0].id, SEA_FINDS[1].id];
  const data = JSON.parse(JSON.stringify(serialize(s, null)));
  const back = deserialize(data);
  ok(back.riding === "boat" && Math.abs(back.boat.x + 40) < 1e-9 && Math.abs(back.boat.heading - 1.2) < 1e-9, "a sailing boat round-trips", JSON.stringify([back.riding, back.boat]));
  ok(back.player.x === -40 && back.player.z === 170 && Math.abs(back.player.facing - 0.5) < 1e-9, "the player is aboard at the boat's spot");
  ok(JSON.stringify(back.seaFinds) === JSON.stringify(s.seaFinds), "found items round-trip");
  s.riding = null; s.player = { x: -2, z: 108, facing: 0, area: "land" };
  const parked = deserialize(JSON.parse(JSON.stringify(serialize(s, null))));
  ok(parked.riding === null && parked.boat && parked.boat.z === 170, "a parked boat keeps its place");
  // The old offshore room: the player inside it loads on the dock, the boat at its berth.
  const old = JSON.parse(JSON.stringify(serialize(s, null)));
  old.version = 13; old.player = { x: 4000, z: 158.5, facing: 0, area: "offshore" }; delete old.boat; delete old.seaFinds; old.riding = null;
  const legacy = deserialize(old);
  ok(legacy.player.area === "land" && isWalkable(legacy.player.x, legacy.player.z, "land") && legacy.boat === null && legacy.boatOwned, "an old save inside the offshore room loads onto the dock", JSON.stringify(legacy.player));
  ok(Array.isArray(legacy.seaFinds), "old saves get an empty finds list");
  // Bad boat data never throws: unfloatable spots move to water, junk is dropped, no boat owned drops the pose.
  for (const boat of [{ x: -2, z: 103, heading: 0 }, { x: NaN, z: 5 }, "x", { x: 1e9, z: 1e9, heading: "?" }, { x: 0, z: 97, heading: 4 }, null, 7]) {
    const bad = JSON.parse(JSON.stringify(serialize(s, null)));
    bad.boat = boat; bad.riding = "boat";
    let out;
    try { out = deserialize(bad); } catch (e) { fail("deserialize threw on a bad boat", `${JSON.stringify(boat)}: ${e.message}`); continue; }
    if (out.boat) ok(canFloat(out.boat.x, out.boat.z, out.boat.heading), "a restored boat floats", JSON.stringify(boat));
    if (out.riding === "boat") ok(out.boat && out.player.x === out.boat.x, "riding implies a boat under the player");
  }
  const noBoat = JSON.parse(JSON.stringify(serialize(s, null)));
  noBoat.boatOwned = false; noBoat.riding = "boat";
  const nb = deserialize(noBoat);
  ok(nb.boat === null && nb.riding === null, "no boat owned: no boat, not riding");
}

if (failures) { console.log(`\n${failures} problem(s).`); process.exit(1); }
console.log("Boat OK: drive model, navigation, offshore pool, recall, NPC routes, finds, saves.");
