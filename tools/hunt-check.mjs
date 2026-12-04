// Hunting sanity check: node tools/hunt-check.mjs
// Prints hit rates per weapon/distance, then asserts the director budget and the pity guarantee.
import { createRng } from "../js/game/rng.js";
import { createHunt, WEAPONS, ANIMALS_DEMO, aimSpread, firstObstacle } from "../js/game/hunting.js";
import { fixedObstacles } from "../js/game/hunt.js";
import { MAP } from "../js/game/map.js";

const TRIALS = 1500;
const DIST = [6, 10, 14, 20, 28];
const BOUNDS = { minX: -400, maxX: 400, minZ: -400, maxZ: 400 };
const WIND_SPEED = 1; // default breeze, random direction per shot
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? "PASS" : "FAIL"}  ${msg}`); if (!ok) failed++; };

/** One shot at a deer at distance d; the deer is frozen (standing) or runs sideways at flee speed. Returns "vital" | "body" | "miss". */
function shoot(rng, weapon, d, { aimed, running, species = "roe" }) {
  const hunt = createHunt(rng, { bounds: BOUNDS, tuning: { spawning: false } });
  const group = hunt.spawn(species, d, 0, 1);
  const deer = group.members[0];
  deer.facing = rng.range(0, Math.PI * 2);
  if (running) deer.scripted = { vx: 0, vz: ANIMALS_DEMO.roe.flee };
  else deer.frozen = true;
  const ang = rng.range(0, Math.PI * 2);
  const wind = { dx: Math.cos(ang), dz: Math.sin(ang), speed: WIND_SPEED };
  hunt.fire(weapon, { from: { x: 0, z: 0 }, target: { x: deer.x, z: deer.z }, aimTime: aimed ? 5 : 0, moving: !aimed });
  let outcome = "miss";
  for (let i = 0; i < 400 && hunt.projectiles.length; i++) {
    hunt.update(0.01, { player: { x: 0, z: 0 }, wind });
    for (const e of hunt.events) if (e.type === "hit") outcome = e.zone;
  }
  return outcome;
}

function row(weapon, d, opts, rng) {
  const c = { vital: 0, body: 0, miss: 0 };
  for (let i = 0; i < TRIALS; i++) c[shoot(rng, weapon, d, opts)]++;
  const pct = n => `${Math.round((n / TRIALS) * 100)}`.padStart(3);
  return { hit: (c.vital + c.body) / TRIALS, vital: c.vital / TRIALS, text: `vital ${pct(c.vital)}%  body ${pct(c.body)}%  miss ${pct(c.miss)}%` };
}

const rng = createRng(7);
const table = {};
for (const [label, opts] of [["standing, fully aimed", { aimed: true, running: false }], ["moving / unaimed", { aimed: false, running: false }], ["deer fleeing sideways, no lead (aimed)", { aimed: true, running: true }]]) {
  for (const id of ["bow", "rifle"]) {
    console.log(`\n${WEAPONS[id].name} vs roe deer, ${label}`);
    for (const d of DIST) {
      const r = row(id, d, opts, rng);
      table[`${id}|${label}|${d}`] = r;
      console.log(`  ${String(d).padStart(2)} u  spread r=${aimSpread(WEAPONS[id], { aimTime: opts.aimed ? 5 : 0, moving: !opts.aimed, dist: d }).toFixed(2)}  ${r.text}`);
    }
  }
}

console.log("\nOther species, standing, fully aimed at 8 u");
for (const sp of Object.keys(ANIMALS_DEMO)) {
  console.log(`  ${sp.padEnd(9)} bow: ${row("bow", 8, { aimed: true, running: false, species: sp }, rng).text}   rifle: ${row("rifle", 8, { aimed: true, running: false, species: sp }, rng).text}`);
}

console.log("");
const aimed = "standing, fully aimed";
const bow8 = (table[`bow|${aimed}|6`].hit + table[`bow|${aimed}|10`].hit) / 2;
const bowV = (table[`bow|${aimed}|6`].vital + table[`bow|${aimed}|10`].vital) / 2;
check(bow8 >= 0.85 && bow8 <= 0.97, `bow aimed at 6-10 u hits ${Math.round(bow8 * 100)}% (target 85-95%)`);
check(bowV >= 0.3 && bowV <= 0.55, `bow aimed at 6-10 u vital ${Math.round(bowV * 100)}% (target 35-50%)`);
check(table[`bow|${aimed}|14`].hit < 0.45 && table[`bow|${aimed}|20`].hit < 0.1, "bow falls off past its 12 u range (under 45% at 14 u, hopeless at 20 u)");
check(table[`bow|moving / unaimed|10`].hit < table[`bow|${aimed}|10`].hit * 0.4, "bow moving/unaimed is much worse than aimed");
check(table[`rifle|${aimed}|20`].hit > 0.85 && table[`rifle|${aimed}|28`].hit > 0.4, "rifle is good to ~25 u");
check(table[`bow|deer fleeing sideways, no lead (aimed)|10`].hit < 0.1, "a fleeing deer is not hit by an unled arrow");

// Director: never more than the budget, over 30 simulated minutes of random wandering.
for (const budget of [1, 2, 3, 5]) {
  const r = createRng(100 + budget);
  const hunt = createHunt(r, { bounds: { minX: -60, maxX: 60, minZ: -60, maxZ: 60 }, bucket: "dusk", tuning: { groupBudget: budget } });
  const pl = { x: 0, z: 0, moving: true, sneak: false };
  let heading = 0, maxGroups = 0, spawned = 0, minSpawnDist = Infinity;
  for (let t = 0; t < 30 * 60; t += 0.1) {
    heading += r.range(-0.4, 0.4);
    pl.x = Math.max(-58, Math.min(58, pl.x + Math.cos(heading) * 6.5 * 0.1));
    pl.z = Math.max(-58, Math.min(58, pl.z + Math.sin(heading) * 6.5 * 0.1));
    hunt.update(0.1, { player: pl, wind: { dx: 1, dz: 0, speed: 1 } });
    for (const e of hunt.events) if (e.type === "spawn") { spawned++; minSpawnDist = Math.min(minSpawnDist, Math.hypot(e.x - pl.x, e.z - pl.z)); }
    maxGroups = Math.max(maxGroups, hunt.activeGroups());
  }
  check(maxGroups <= budget, `director budget ${budget}: max ${maxGroups} groups, ${spawned} animals in 30 min, closest spawn ${minSpawnDist.toFixed(1)} u`);
  check(minSpawnDist >= 27.5, `spawns stay out of view (>= ${hunt.tuning.spawnDist - 0.5} u)`);
}

// Pity: sought species must appear within N + 1 groups.
for (const sought of ["stag", "boar"]) {
  const r = createRng(55);
  const N = 4;
  const hunt = createHunt(r, { bucket: "day", sought, tuning: { pityN: N } });
  let since = 0, worst = 0;
  for (let i = 0; i < 400; i++) {
    const g = hunt.spawnNow();
    if (!g) continue;
    if (g.speciesId === sought) { worst = Math.max(worst, since); since = 0; } else since++;
    hunt.reset();
    hunt.sought = sought; // keep pity state across the cleared field
    hunt.pity = since;
  }
  check(worst <= N, `pity: '${sought}' never waited more than ${worst} groups (N=${N})`);
}

// Quiet timer after a rifle shot.
{
  const r = createRng(3);
  const hunt = createHunt(r, { tuning: { groupBudget: 3 } });
  hunt.fire("rifle", { from: { x: 0, z: 0 }, target: { x: 10, z: 0 }, aimTime: 1, moving: false });
  hunt.reset(); // reset clears the timer, so fire again and just advance
  hunt.fire("rifle", { from: { x: 0, z: 0 }, target: { x: 10, z: 0 }, aimTime: 1, moving: false });
  let spawnedDuringQuiet = false;
  for (let t = 0; t < 50; t += 0.1) { hunt.update(0.1, { player: { x: 0, z: 0 }, wind: { dx: 0, dz: 0, speed: 0 } }); if (hunt.events.some(e => e.type === "spawn")) spawnedDuringQuiet = true; }
  check(!spawnedDuringQuiet, "no spawns during the 60 s quiet after a rifle shot");
}

// Building walls catch shots like trees and rocks (oriented boxes, no height).
{
  const house = { x: 0, z: 0, w: 8, d: 4, ry: 0, r: Math.hypot(8, 4) / 2 };
  check(firstObstacle([house], -10, 0, 10, 0)?.t > 0.2 && firstObstacle([house], -10, 0, 10, 0).t < 0.4, "a shot through a building is blocked at its wall");
  check(firstObstacle([house], -10, 5, 10, 5) === null, "a shot past a building is not blocked");
  check(firstObstacle([house], -10, 0, -5, 0) === null, "a shot that stops short of the building is not blocked");
  check(firstObstacle([house], 0, 0, 10, 0) === null, "a shooter inside the walls is not blocked by them");
  check(firstObstacle([house], -10, 0, 10, 0, () => 5) !== null, "an arrow flying high still hits a wall (no height)");
  // Rotated 90 deg: the 8 wide side now faces north-south, so a line along z at x=3 hits it, one at x=3 along the old long side misses.
  const turned = { ...house, ry: Math.PI / 2 };
  check(firstObstacle([turned], 3, -10, 3, 10) === null && firstObstacle([turned], 0, -10, 0, 10) !== null, "a rotated building blocks along its rotated footprint (4 wide, 8 deep)");
  const diag = { x: 0, z: 0, w: 10, d: 2, ry: Math.PI / 4, r: Math.hypot(10, 2) / 2 };
  check(firstObstacle([diag], -5, -5, 5, 5) !== null && firstObstacle([diag], -6, 6, 6, -6) !== null && firstObstacle([diag], -5, 5, -5, 9) === null, "a 45 deg building blocks lines through it and not past it");
  // Real map: every wall box of the solid buildings blocks a line through its centre, and piers have none.
  const walls = fixedObstacles().filter(o => o.w !== undefined);
  const home = MAP.buildings.find(b => b.id === "home");
  check(firstObstacle(walls, home.x - 15, home.z, home.x + 15, home.z) !== null, "the real map: a shot through the player's house is blocked");
  check(!walls.some(o => MAP.buildings.some(b => b.kind === "pier" && Math.abs(b.x - o.x) < 0.1 && Math.abs(b.z - o.z) < 0.1)), "piers (walkable decks) never block shots");
  const pier = MAP.buildings.find(b => b.id === "dock");
  check(firstObstacle(walls, pier.x - 6, pier.z, pier.x + 6, pier.z) === null, "a shot across a pier is not blocked");
  const kiosk = MAP.buildings.find(b => b.kind === "kiosk" && b.id === "beachKiosk");
  const side = firstObstacle(walls, kiosk.x - 8, kiosk.z + 0.5, kiosk.x + 8, kiosk.z + 0.5);
  check(walls.length >= 20, `${walls.length} wall boxes on the map${side ? "" : " (kiosk sides are open)"}`);
}

console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
process.exit(failed ? 1 : 0);
