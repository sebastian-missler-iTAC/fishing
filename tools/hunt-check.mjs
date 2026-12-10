// Hunting sanity check: node tools/hunt-check.mjs
// Prints hit rates per weapon/distance, then asserts the director budget and the pity guarantee.
import { createRng } from "../js/game/rng.js";
import { createHunt, WEAPONS, ANIMALS_DEMO, aimSpread, firstObstacle } from "../js/game/hunting.js";
import { fixedObstacles, dropBagItem, pickUpDropped, huntBlock, huntPlaces } from "../js/game/hunt.js";
import { regionAt, waterAt } from "../js/game/terrain.js";
import { HUNT_PERMIT_BY_REGION, FREE_WATER, GAME_LEGENDS } from "../js/game/content.js";
import { dailyRumours, availableRumours, pinRumour } from "../js/game/rumours.js";
import { createState, serialize, deserialize } from "../js/game/state.js";
import { GAME_BY_ID, FISH, HUNT_TUNING } from "../js/game/content.js";
import { animalZone } from "../js/game/hunting.js";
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

// A rifle round can keep going past a permitted aim point into a closed area.
for (const allowed of [false, true]) {
  const hunt = createHunt(createRng(42), { canHitAt: x => allowed || x < 8, tuning: { spawning: false } });
  const deer = hunt.spawn("roe", 10, 0, 1).members[0];
  deer.frozen = true;
  hunt.fire("rifle", { from: { x: 0, z: 0 }, target: { x: 6, z: 0 }, aimTime: 5 });
  while (hunt.projectiles.length) hunt.update(0.01);
  check(hunt.stats.hits === Number(allowed), `a rifle shot past the aim point ${allowed ? "can hit in an open area" : "cannot hit in a closed area"}`);
}

// The screen's ground footprint (orthographic camera, offset (9, 26, 22), view height 19): 12.85 u deep along the camera's
// heading and 16.9 u (1280x720) or 15.2 u (1440x900) wide; the group leader must spawn at least 4 u outside the larger one (members scatter up to 3 u around it).
const insideScreen = (dx, dz) => { const ax = 9 / Math.hypot(9, 22), az = 22 / Math.hypot(9, 22); return Math.abs(dx * ax + dz * az) < 12.85 + 1 && Math.abs(-dx * az + dz * ax) < 16.9 + 1; };
// Director: never more than the budget, over 30 simulated minutes of random wandering.
for (const budget of [1, 2, 3, 5]) {
  const r = createRng(100 + budget);
  const hunt = createHunt(r, { bounds: { minX: -60, maxX: 60, minZ: -60, maxZ: 60 }, bucket: "dusk", tuning: { ...HUNT_TUNING, groupBudget: budget } });
  const pl = { x: 0, z: 0, moving: true, sneak: false };
  let heading = 0, maxGroups = 0, spawned = 0, minSpawnDist = Infinity, onScreen = 0;
  for (let t = 0; t < 30 * 60; t += 0.1) {
    heading += r.range(-0.4, 0.4);
    pl.x = Math.max(-58, Math.min(58, pl.x + Math.cos(heading) * 6.5 * 0.1));
    pl.z = Math.max(-58, Math.min(58, pl.z + Math.sin(heading) * 6.5 * 0.1));
    hunt.update(0.1, { player: pl, wind: { dx: 1, dz: 0, speed: 1 } });
    for (const e of hunt.events) if (e.type === "spawn") { spawned++; minSpawnDist = Math.min(minSpawnDist, Math.hypot(e.x - pl.x, e.z - pl.z)); if (insideScreen(e.x - pl.x, e.z - pl.z)) onScreen++; }
    maxGroups = Math.max(maxGroups, hunt.activeGroups());
  }
  check(maxGroups <= budget, `director budget ${budget}: max ${maxGroups} groups, ${spawned} animals in 30 min, closest spawn ${minSpawnDist.toFixed(1)} u`);
  check(onScreen === 0 && minSpawnDist >= hunt.tuning.spawnDist - 3.5, `spawns stay off screen (1280x720 and 1440x900 footprints plus a margin; ${onScreen} inside)`);
}

// Kills: small animals drop from any hit (cleanly), big ones from a body hit with HUNT_TUNING.bigKillChance, a vital hit always drops cleanly.
{
  const killRng = createRng(21);
  const tally = species => {
    const out = { body: 0, bodyDown: 0, bodyClean: 0, vital: 0, vitalClean: 0 };
    for (let i = 0; i < 3000; i++) {
      const hunt = createHunt(killRng, { bounds: BOUNDS, tuning: { spawning: false }, species: GAME_BY_ID });
      const a = hunt.spawn(species, 6, 0, 1).members[0];
      a.frozen = true; a.facing = killRng.range(0, Math.PI * 2);
      const zone = i % 2 ? "vital" : "body"; // aim at the chest or at the middle of the body
      const t = animalZone(a, zone === "vital" ? "vital" : "body");
      hunt.fire("rifle", { from: { x: 0, z: 0 }, target: { x: t.x, z: t.z }, aimTime: 5, moving: false });
      let hitZone = null, down = null;
      for (let k = 0; k < 200 && (hunt.projectiles.length || !hitZone); k++) {
        hunt.update(0.01, { player: { x: 0, z: 0 }, wind: { dx: 0, dz: 0, speed: 0 } });
        for (const e of hunt.events) { if (e.type === "hit") hitZone = e.zone; if (e.type === "down") down = e.quality; }
        if (!hunt.projectiles.length) break;
      }
      for (const e of hunt.events) { if (e.type === "hit") hitZone = hitZone ?? e.zone; if (e.type === "down") down = e.quality; }
      if (hitZone === "body") { out.body++; if (down) out.bodyDown++; if (down === "clean") out.bodyClean++; }
      if (hitZone === "vital") { out.vital++; if (down === "clean") out.vitalClean++; }
    }
    return out;
  };
  for (const id of ["hare", "squirrel", "mallard", "turkey", "woodcock"]) {
    const r = tally(id);
    check(r.body > 100 && r.bodyDown === r.body && r.bodyClean === r.body, `small ${id}: ${r.bodyDown}/${r.body} body hits drop it, ${r.bodyClean} cleanly`);
  }
  for (const id of ["roe", "boar", "fox", "stag", "badger", "otter"]) {
    const r = tally(id), share = r.bodyDown / r.body, want = GAME_BY_ID[id].bodyHits === 1 ? 1 : 0.8; // one-hit species drop on any hit
    check(r.body > 100 && Math.abs(share - want) < 0.04 && r.vital > 100 && r.vitalClean === r.vital, `big ${id}: ${(share * 100).toFixed(0)}% of ${r.body} body hits drop it (want ~${want * 100}%), ${r.vitalClean}/${r.vital} vital hits clean`);
  }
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

// Scent: a player upwind of a grazing animal within 1.5 x its alert radius gets it spooked by scent; downwind is safe.
{
  const run = (px) => {
    const hunt = createHunt(createRng(9), { bounds: BOUNDS, tuning: { spawning: false } });
    const a = hunt.spawn("roe", 0, 0, 1).members[0];
    a.state = "graze"; a.timer = 99;
    let cause = null;
    for (let t = 0; t < 8; t += 0.1) {
      hunt.update(0.1, { player: { x: px, z: 0, sneak: true }, wind: { dx: 1, dz: 0, speed: 1 } }); // wind blows toward +x
      for (const e of hunt.events) if (e.type === "flee") cause = e.cause;
    }
    return cause;
  };
  // roe: alert radius 10, sneak noise radius 7, scent radius 15. At 12 u only the scent can reach it.
  check(run(-12) === "scent", "upwind at 12 u (beyond the noise radius): the roe flees with cause 'scent'");
  check(run(12) === null, "downwind at 12 u: the roe never notices");
  check(run(-4) === "noise", "at 4 u it hears you (cause 'noise')");
}
// A downed animal on the water drifts to the nearest shore and the bundle appears there.
{
  const water = (x, z) => x < 0; // water for x < 0, shore at x = 0
  const hunt = createHunt(createRng(4), { bounds: BOUNDS, tuning: { spawning: false }, species: GAME_BY_ID, swimOk: water, wetAt: water, shoreOf: () => ({ x: 1, z: 0 }), isWalkable: (x) => x >= 0 });
  const otter = hunt.spawn("otter", -6, 0, 1, true).members[0];
  otter.frozen = false; otter.state = "graze"; otter.timer = 99;
  hunt.fire("rifle", { from: { x: -16, z: 0 }, target: { x: otter.x, z: otter.z }, aimTime: 5, moving: false });
  let down = null;
  for (let t = 0; t < 30 && !down; t += 0.05) {
    hunt.update(0.05, { player: { x: -16, z: 0 }, wind: { dx: 0, dz: 0, speed: 0 } });
    for (const e of hunt.events) if (e.type === "despawn" && e.reason === "down") down = e;
  }
  check(down && Math.abs(down.x - 1) < 0.1, `an otter shot on the water drifts to the shore (bundle at x ${down ? down.x.toFixed(1) : "none"})`);
}

// Every species has a model on the render side (models/game.js GAME or models/wild.js WILD): read from the sources, as
// those modules need Three.js. A missing one would break the hunt view.
{
  const { readFileSync } = await import("node:fs");
  const src = f => readFileSync(new URL(`../js/render/models/${f}`, import.meta.url), "utf8");
  const models = new Set([...src("game.js").matchAll(/\{ id: "([a-z-]+)", name:/g), ...src("wild.js").matchAll(/\{ id: "([a-z-]+)", scale:/g)].map(m => m[1]));
  const { GAME_SPECIES } = await import("../js/game/content.js");
  const missing = GAME_SPECIES.filter(sp => !models.has(sp.model)).map(sp => `${sp.id} (${sp.model})`);
  check(!missing.length, `every one of ${GAME_SPECIES.length} species has a render model${missing.length ? ": missing " + missing.join(", ") : ""}`);
}

// Bears: a wounded bear charges instead of fleeing, mauls a player it reaches exactly once, then retreats and leaves; a
// vital rifle hit during the charge drops it; no charge on a safe player or inside the cooldown; a surprised bear charges too.
{
  const woundable = { ...GAME_BY_ID, black_bear: { ...GAME_BY_ID.black_bear, bigKillChance: 0 }, brown_bear: { ...GAME_BY_ID.brown_bear, bigKillChance: 0 } };
  const WIND = { dx: 0, dz: 0, speed: 0 };
  const make = (seed, speciesId = "black_bear", at = { x: 0, z: 10 }) => {
    const hunt = createHunt(createRng(seed), { bounds: BOUNDS, tuning: { spawning: false }, species: woundable });
    const bear = hunt.spawn(speciesId, at.x, at.z, 1).members[0];
    bear.facing = Math.PI / 2; bear.state = "graze"; bear.timer = 99; bear.frozen = true; // broadside: a line along z misses the chest
    return { hunt, bear };
  };
  const names = hunt => hunt.events.map(e => (e.type === "despawn" ? `despawn:${e.reason}` : e.type));
  const shoot = (hunt, player, target, types = []) => { // fire and let the shot land; returns the event names seen
    hunt.fire("rifle", { from: player, target, aimTime: 5, moving: false });
    while (hunt.projectiles.length) { hunt.update(0.01, { player, wind: WIND }); types.push(...names(hunt)); }
    return types;
  };
  const wound = (hunt, player) => shoot(hunt, player, { x: player.x, z: 10 }); // a body shot behind the chest
  const run = (hunt, player, seconds, types = []) => {
    for (let t = 0; t < seconds; t += 0.05) { hunt.update(0.05, { player, wind: WIND }); types.push(...names(hunt)); }
    return types;
  };
  for (const id of ["black_bear", "brown_bear"]) {
    const { hunt, bear } = make(5, id), me = { x: -0.4, z: 0, sneak: true };
    const types = wound(hunt, me);
    bear.frozen = false;
    run(hunt, me, 25, types);
    check(types.filter(t => t === "charge").length === 1 && !types.includes("flee"), `a wounded ${id} charges instead of fleeing`);
    check(types.filter(t => t === "maul").length === 1 && hunt.attacks === 1, `${id}: the player it reaches is mauled exactly once`);
    check(types.indexOf("charge") < types.indexOf("maul") && types.at(-1) === "despawn:left" && !hunt.animals.length, `${id}: after the maul it retreats and leaves`);
  }
  {
    // No second charge inside the cooldown: the wounded bear just limps off like other game.
    const { hunt, bear } = make(6), me = { x: -0.4, z: 0, sneak: true };
    hunt.attackCooldown = 100;
    const types = wound(hunt, me);
    bear.frozen = false;
    run(hunt, me, 1, types);
    check(bear.state === "wounded" && !types.includes("charge"), "a wounded bear inside the attack cooldown flees as wounded game does");
  }
  {
    const { hunt, bear } = make(7), me = { x: -0.4, z: 0, sneak: true, safe: true };
    const types = wound(hunt, me);
    bear.frozen = false;
    run(hunt, me, 1, types);
    check(bear.state === "wounded" && !types.includes("charge"), "no charge on a safe player (boat, vehicle, house, village): the bear flees");
  }
  {
    // A vital rifle hit during the charge drops it cleanly and nobody is mauled. The bear is held in mid-charge for the shot.
    const { hunt, bear } = make(8), me = { x: 0, z: 0, sneak: false };
    bear.facing = Math.PI; bear.x = 0; bear.z = 8; bear.state = "charge"; bear.chargeT = 0.2; bear.hits = 1;
    const v = animalZone(bear, "vital");
    hunt.fire("rifle", { from: me, target: { x: v.x, z: v.z }, aimTime: 5, moving: false });
    while (hunt.projectiles.length) hunt.update(0.01, { player: me, wind: WIND });
    const types = run(hunt, me, 4);
    check(bear.state === "down" && bear.quality === "clean" && !types.includes("maul"), "a vital rifle hit on a charging bear drops it cleanly, with no maul");
  }
  {
    // A body hit on a charging bear is a normal hit: it keeps charging (no flee).
    const { hunt, bear } = make(9), me = { x: -0.4, z: 0, sneak: false };
    bear.x = 0; bear.z = 8; bear.state = "charge"; bear.chargeT = 0.2; bear.hits = 1; // broadside again: the shot lands behind the chest
    shoot(hunt, me, { x: me.x, z: 8 });
    check(bear.hits === 2 && ["charge", "maul"].includes(bear.state), "a body hit on a charging bear is a normal hit and does not stop the charge");
  }
  {
    // A bear surprised at 3 u charges on its own; one noticed at 20 u does not.
    const near = make(10, "brown_bear", { x: 0, z: 3 }), far = make(11, "brown_bear", { x: 0, z: 20 });
    for (const m of [near, far]) m.bear.frozen = false;
    const nearTypes = run(near.hunt, { x: 0, z: 0 }, 3), farTypes = run(far.hunt, { x: 0, z: 0 }, 3);
    check(nearTypes.includes("charge") && !farTypes.includes("charge"), "a bear surprised very close charges; a distant one does not");
  }
  {
    // The maul takes exactly one random bag item (never coins or trophies) and it can be picked up again, same uid.
    const state = createState(3);
    state.inventory = [{ uid: 1, speciesId: FISH[0].id, rarity: "common", sizeCm: FISH[0].sizeCm[0] + 1, value: 40 }, { uid: 2, kind: "game", speciesId: "roe", quality: "clean", weightKg: 20, rarity: "common", value: 150 }, { uid: 3, speciesId: FISH[0].id, rarity: "rare", sizeCm: FISH[0].sizeCm[0] + 2, value: 90 }];
    state.trophies[0] = { uid: 9, speciesId: FISH[0].id, rarity: "rare", sizeCm: FISH[0].sizeCm[0] + 2, value: 90 };
    const coins = state.coins, rng = createRng(12);
    const drop = dropBagItem(state, rng, 5, 5, 0, 1);
    check(drop && state.inventory.length === 2 && state.dropped.length === 1 && state.dropped[0] === drop && drop.z === 5 - 1.6, "the maul drops exactly one bag item behind the player");
    check(state.coins === coins && state.trophies[0]?.uid === 9, "the maul never touches coins or the trophy shelf");
    const back = pickUpDropped(state, drop, 8);
    check(back === drop.item && state.inventory.length === 3 && !state.dropped.length && new Set(state.inventory.map(i => i.uid)).size === 3, "the dropped item can be picked up again (same item, bag back to 3)");
    const empty = createState(4);
    check(dropBagItem(empty, rng, 0, 0) === null && !empty.dropped.length, "an empty bag drops nothing");
    const full = createState(5); full.inventory = [{ uid: 1, speciesId: FISH[0].id, rarity: "common", sizeCm: FISH[0].sizeCm[0] + 1, value: 40 }];
    const d2 = dropBagItem(full, rng, 0, 0);
    check(pickUpDropped(full, d2, 0) === null && full.dropped.length === 1, "a full bag leaves the dropped item on the ground");
    check(deserialize(serialize(full, null)).dropped.length === 1, "a dropped item survives save and reload");
  }
  {
    // Bears notice a flashlight beam from farther away, like other animals (alert radius 9: the beam reaches 14).
    const seen = flash => {
      const { hunt, bear } = make(13, "black_bear", { x: 0, z: 12 });
      bear.frozen = false;
      return run(hunt, { x: 0, z: 0, sneak: false, moving: false, flashlight: flash, facing: 0 }, 1).length >= 0 && bear.state !== "graze";
    };
    check(!seen(false) && seen(true), "a black bear 12 u away notices a flashlight beam but not a plain, still hunter");
  }
  // Rare: a bear's weight is a small share of everything that lives in its ground.
  const share = (ground, bucket, id) => {
    const table = Object.values(GAME_BY_ID).filter(sp => sp.grounds.includes(ground) && !sp.legend);
    return GAME_BY_ID[id].weights[bucket] / table.reduce((n, sp) => n + (sp.weights[bucket] ?? 0), 0);
  };
  const pct = x => `${(x * 100).toFixed(1)}%`;
  check(share("woods", "night", "black_bear") < 0.06 && share("highlands", "dawn", "brown_bear") < 0.08,
    `bears are rare (black bear ${pct(share("woods", "night", "black_bear"))} of night spawns in the woods, brown bear ${pct(share("highlands", "dawn", "brown_bear"))} at dawn on the slopes)`);
}


// Permits: every region is covered, and huntBlock tells why a point is closed.
{
  check(MAP.regions.every(r => r.id === "village" || HUNT_PERMIT_BY_REGION[r.id]), "every map region is in HUNT_PERMIT_BY_REGION (or is the village)");
  const find = pred => { // first grid point that satisfies pred
    for (let x = MAP.bounds.minX; x <= MAP.bounds.maxX; x += 2) for (let z = MAP.bounds.minZ; z <= MAP.bounds.maxZ; z += 2) if (pred(x, z)) return { x, z };
    return null;
  };
  const dry = id => find((x, z) => regionAt(x, z).id === id && !waterAt(x, z));
  const stateWith = (...permits) => { const s = createState(7); s.permits = permits; return s; };
  const none = stateWith(), lake = stateWith("forestLake"), all = stateWith("forestLake", "river", "forestRiver", "mountainLake", "sea");
  const woods = dry("woods"), meadows = dry("meadows"), far = dry("farBank"), village = dry("village");
  const at = (s, p) => huntBlock(s, p.x, p.z);
  check(woods && meadows && far && village, "sample points found in woods, meadows, farBank and the village");
  check(at(none, woods) === "forestLake" && at(none, far) === "river", "without permits the woods and the heath are closed (missing permit named)");
  check(at(lake, woods) === null && at(lake, meadows) === null && at(lake, far) === "river", "forestLake only: woods and meadows open, farBank closed");
  check(at(all, village) === "closed" && at(none, village) === "closed", "the village is closed with or without permits");
  const pond = find((x, z) => waterAt(x, z)?.location === FREE_WATER);
  check(pond && at(all, pond) === "closed" && at(none, pond) === "closed", "the free pond lies in the village: the village rule wins, never a permit id");
  const riverWater = find((x, z) => waterAt(x, z)?.location === "river" && regionAt(x, z).id === "mountainRiver");
  check(riverWater && at(lake, riverWater) === "river" && at(stateWith("river"), riverWater) === null, "river water needs that river's permit");
  const creek = find((x, z) => waterAt(x, z)?.location === "forestRiver" && regionAt(x, z).id !== "village");
  check(creek && at(stateWith("forestLake", "river"), creek) === "forestRiver" && at(stateWith("forestRiver"), creek) === null, "a creek needs the Forest River permit, whatever region it crosses");

  // The director only spawns where the player may hunt, and a permit takes effect immediately.
  const rnd = i => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
  const state = stateWith("forestLake");
  const places = huntPlaces(() => true, (x, z) => !huntBlock(state, x, z));
  const hunt = createHunt(createRng(77), { bounds: MAP.bounds, isWalkable: places.landOk, placeAt: places.placeAt, swimOk: places.swimOk, wetAt: places.wetAt, shoreOf: places.shoreOf, species: GAME_BY_ID, bucket: "dusk", canHitAt: (x, z) => !huntBlock(state, x, z) });
  const pl = { x: woods.x, z: woods.z, moving: false, sneak: false };
  let spawned = 0, bad = 0, badPlaced = 0;
  for (let t = 0; t < 1800; t += 0.1) {
    hunt.update(0.1, { player: pl, wind: { dx: 1, dz: 0, speed: 1 } });
    for (const e of hunt.events) if (e.type === "spawn") { spawned++; if (huntBlock(state, e.x, e.z)) bad++; }
  }
  for (let i = 0; i < 4000; i++) { const x = rnd(i) * 320 - 160, z = rnd(i + 9999) * 440 - 300; if (places.placeAt(x, z) && huntBlock(state, x, z)) badPlaced++; }
  check(spawned > 5 && bad === 0, `forestLake only: ${spawned} animals spawned in 30 min, none in a closed spot (${bad})`);
  check(badPlaced === 0, "placeAt never offers a closed point");
  const heathOpen = () => [...Array(4000)].some((_, i) => { const x = rnd(i) * 320 - 160, z = rnd(i + 9999) * 440 - 300; return regionAt(x, z).id === "farBank" && places.placeAt(x, z); });
  check(!heathOpen(), "without the river permit the heath offers no spawn spot");
  state.permits.push("river");
  check(heathOpen(), "buying the river permit opens the heath for spawning at once");

  // A closed animal does not stop an arrow: it flies on to a permitted animal behind it.
  {
    const h = createHunt(createRng(5), { canHitAt: x => x > 9, tuning: { spawning: false } });
    const front = h.spawn("roe", 6, 0, 1).members[0], back = h.spawn("roe", 11, 0, 1).members[0];
    front.frozen = back.frozen = true;
    h.fire("rifle", { from: { x: 0, z: 0 }, target: { x: 11, z: 0 }, aimTime: 5 });
    while (h.projectiles.length) h.update(0.01);
    check(h.stats.hits === 1 && !h.stats.blocked && !front.hits && back.hits === 1, "a shot passes a closed animal, hits the open one behind it and is not counted as blocked");
  }
  // A bear in a closed area never charges.
  for (const open of [false, true]) {
    const h = createHunt(createRng(8), { canHitAt: () => open, species: GAME_BY_ID, tuning: { spawning: false } });
    const bear = h.spawn("black_bear", 0, 3, 1).members[0];
    let charged = false;
    for (let i = 0; i < 30; i++) {
      h.update(0.1, { player: { x: 0, z: 0, moving: true, sneak: false }, wind: { dx: 1, dz: 0, speed: 1 } });
      charged ||= h.events.some(e => e.type === "charge") || ["warn", "charge", "maul"].includes(bear.state);
    }
    check(open ? charged : !charged, `a bear 3 u away ${open ? "charges in an open area" : "does not charge out of a closed area"}`);
  }

  // Legend rumours need a ground the player may hunt.
  {
    const s = stateWith(); s.weapons = ["bow"];
    check(!availableRumours(s).some(f => f.legend), "no permits: no game legend rumours");
    s.permits = ["forestLake"];
    const ids = availableRumours(s).filter(f => f.legend).map(f => f.id);
    check(ids.join() === "game_old_one_ear", `forestLake only: just the woods legend can be a rumour (${ids})`);
    check(pinRumour(s, "game_white_stag") === false && pinRumour(s, "game_old_one_ear") === true, "a legend of a closed ground cannot be pinned");
    s.permits = ["forestLake", "river", "forestRiver", "mountainLake"];
    s.projects = { oldMine: { done: true } }; // the Pale Queen's ground, the Old Mine, needs its project
    check(GAME_LEGENDS.every(f => availableRumours(s).includes(f)), "with the permits every game legend is a rumour");
    const t = stateWith(); t.weapons = ["bow"];
    check(dailyRumours(t).length > 0 && dailyRumours(t).every(f => !f.legend), "without permits the daily rumours fall back to fish");
  }
}

// Animal movement: the same walkability as the player, steering around obstacles, never leaving the map, stuck handling.
{
  const still = { wind: { dx: 0, dz: 0, speed: 0 } };
  const sim = (hunt, player, secs, dt = 0.05, each = null) => {
    for (let t = 0; t < secs; t += dt) { hunt.update(dt, { player, ...still }); each?.(t); }
  };
  // A notice-and-flee produces a flee event with the cause, species and place the scare tip needs.
  {
    const hunt = createHunt(createRng(21), { bounds: BOUNDS, tuning: { spawning: false } });
    const a = hunt.spawn("roe", 0, 0, 1).members[0]; a.state = "graze"; a.timer = 99;
    let flee = null;
    sim(hunt, { x: 3, z: 0, moving: true }, 8, 0.1, () => { for (const e of hunt.events) if (e.type === "flee" && !flee) flee = e; });
    check(flee && flee.cause === "noise" && flee.speciesId === "roe" && Number.isFinite(flee.x), `a roe that hears a walking player flees with a tip event (cause ${flee?.cause})`);
    const hunt2 = createHunt(createRng(22), { bounds: BOUNDS, tuning: { spawning: false } });
    const b = hunt2.spawn("roe", 0, 0, 1).members[0]; b.state = "graze"; b.timer = 99;
    let light = null;
    sim(hunt2, { x: 14, z: 0, moving: true, flashlight: true, facing: -Math.PI / 2 }, 8, 0.1, () => { for (const e of hunt2.events) if (e.type === "flee" && !light) light = e; });
    check(light && light.cause === "light", `a roe 14 u away that sees the flashlight flees with cause 'light' (${light?.cause})`);
  }
  // Fleeing straight into a wall: it slides along it and stays on walkable ground.
  {
    const walk = (x, z) => x < 5 && Math.abs(z) < 80;
    const hunt = createHunt(createRng(23), { bounds: BOUNDS, isWalkable: walk, tuning: { spawning: false } });
    const a = hunt.spawn("roe", 3, 0, 1).members[0]; a.state = "graze"; a.timer = 99;
    let bad = 0;
    sim(hunt, { x: 0, z: 0, moving: true }, 6, 0.05, () => { if (!walk(a.x, a.z)) bad++; });
    check(bad === 0 && Math.abs(a.z) > 3, `a roe fleeing into a wall slides along it (never inside it, moved ${a.z.toFixed(1)} along it)`);
  }
  // A tree line with a gap: a fleeing animal never ends inside a blocked cell.
  {
    const trees = [];
    for (let i = -40; i <= 40; i += 3) trees.push([6, i]);
    const walk = (x, z) => !trees.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 1.2);
    const hunt = createHunt(createRng(24), { bounds: BOUNDS, isWalkable: walk, tuning: { spawning: false } });
    let bad = 0;
    for (let k = 0; k < 6; k++) { const a = hunt.spawn("roe", 3, k * 6 - 15, 1).members[0]; a.state = "graze"; a.timer = 99; }
    sim(hunt, { x: 0, z: 0, moving: true }, 10, 0.05, () => { for (const a of hunt.animals) if (!walk(a.x, a.z)) bad++; });
    check(bad === 0, "animals fleeing toward a tree line never stand inside a trunk");
  }
  // Over a long sim animals never leave the map bounds, flying birds included.
  {
    const b = { minX: -30, maxX: 30, minZ: -30, maxZ: 30 };
    const hunt = createHunt(createRng(25), { bounds: b, tuning: { spawnInterval: [0.5, 1], groupBudget: 12, spawnDist: 10 }, species: GAME_BY_ID, isWalkable: (x, z) => !(x > 10 && x < 14 && z > -20 && z < 10) });
    let out = 0, spooked = 0;
    for (let t = 0; t < 600; t += 0.1) {
      const px = 22 * Math.sin(t / 7), pz = 20 * Math.cos(t / 9);
      hunt.update(0.1, { player: { x: px, z: pz, moving: true, sneak: false }, wind: { dx: 1, dz: 0.4, speed: 1 } });
      spooked += hunt.events.filter(e => e.type === "flee").length;
      for (const a of hunt.animals) if (a.x < b.minX || a.x > b.maxX || a.z < b.minZ || a.z > b.maxZ) out++;
    }
    check(out === 0 && spooked > 5, `animals never left the map bounds over 10 min (${spooked} flights, ${out} out of bounds)`);
  }
  // A stuck animal re-routes, then gives up: grazes when the player is near, despawns when far.
  {
    const pocket = (x, z) => Math.abs(x) < 1 && Math.abs(z) < 1;
    const near = createHunt(createRng(26), { bounds: BOUNDS, isWalkable: pocket, tuning: { spawning: false } });
    const a = near.spawn("roe", 0, 0, 1).members[0]; a.state = "graze"; a.timer = 99;
    let detoured = false, calmed = false;
    sim(near, { x: 4, z: 0, moving: true }, 10, 0.05, () => { detoured ||= !!a.detour; calmed ||= a.state === "graze" && a.fleeT > 0; });
    check(detoured && calmed && pocket(a.x, a.z), "a roe boxed in re-routes and then stops fleeing");
    const far = createHunt(createRng(27), { bounds: BOUNDS, isWalkable: pocket, tuning: { spawning: false } });
    const f = far.spawn("roe", 0, 0, 1).members[0]; f.state = "wounded"; f.hits = 1; f.threat.x = 40; f.threat.z = 0; f.chase = true;
    let reason = null;
    sim(far, { x: 40, z: 0 }, 10, 0.05, () => { for (const e of far.events) if (e.type === "despawn") reason = e.reason; });
    check(reason === "stuck", `a boxed-in wounded animal far from the player despawns (${reason})`);
    const hurt = createHunt(createRng(28), { bounds: BOUNDS, isWalkable: pocket, tuning: { spawning: false } });
    const w = hurt.spawn("roe", 0, 0, 1).members[0]; w.state = "wounded"; w.hits = 1; w.limp = true; w.threat.x = 6; w.chase = true;
    sim(hurt, { x: 6, z: 0 }, 10, 0.05);
    check(hurt.animals.includes(w) && w.atBay, "a wounded animal boxed in near the player stands at bay instead of despawning");
  }
}

// The Old Mine's stalkers (mountain lion, Pale Queen): they follow instead of fleeing; the flashlight drives them off; a turned
// back starts a pounce clock that ends in the normal charge and maul; never on a safe player; one attacker at a time.
{
  const WIND0 = { dx: 0, dz: 0, speed: 0 };
  const ROOM = { minX: -60, maxX: 60, minZ: -60, maxZ: 60 };
  const setup = (seed, id = "mountain_lion") => {
    const hunt = createHunt(createRng(seed), { bounds: ROOM, tuning: { spawning: false, windless: true, scentOmni: 0.85 }, species: GAME_BY_ID });
    const cat = hunt.spawn(id, 0, 6, 1).members[0];
    cat.state = "graze"; cat.timer = 99;
    return { hunt, cat };
  };
  const names = hunt => hunt.events.map(e => (e.type === "despawn" ? `despawn:${e.reason}` : e.type));
  const run = (hunt, player, seconds, types = [], face = null) => {
    for (let t = 0; t < seconds; t += 0.05) {
      if (face) player.facing = face(hunt);
      hunt.update(0.05, { player, wind: WIND0 }); types.push(...names(hunt));
    }
    return types;
  };
  const towards = (hunt, cat) => () => Math.atan2(cat.x - 0, cat.z - 0);

  { // it notices you: no flee, no warning, it starts stalking
    const { hunt, cat } = setup(3);
    const me = { x: 0, z: 0, facing: 0, flashlight: false, safe: false };
    const types = run(hunt, me, 4, [], () => 0);
    check(types.includes("stalk") && !types.includes("flee") && ["stalk", "warn", "charge"].includes(cat.state), `a lion that notices you stalks (${cat.state})`);
  }
  { // facing it with the flashlight: it hesitates, backs off and finally leaves; nobody is mauled
    const { hunt, cat } = setup(4);
    const me = { x: 0, z: 0, facing: 0, flashlight: true, safe: false };
    const types = run(hunt, me, 80, [], towards(hunt, cat));
    check(!types.includes("maul") && !types.includes("charge") && types.includes("stalkRebuff"), "facing the lion with the flashlight rebuffs it (no pounce)");
    check(types.includes("despawn:left") || !hunt.animals.includes(cat), `a lion held at bay by the light gives up in the end (${cat.state})`);
  }
  { // back turned: the clock runs and it pounces (charge then maul), once
    const { hunt, cat } = setup(5);
    const me = { x: 0, z: 0, facing: 0, flashlight: false, safe: false };
    run(hunt, me, 3, [], () => 0); // it starts to stalk
    cat.state = "stalk"; cat.stalk ??= { t: 0, backT: 0, litT: 0, back: 0, rebuffs: 0, tell: 3, side: 1, warned: false };
    cat.x = 0; cat.z = -6; // directly behind a player who looks away along +z
    const types = run(hunt, me, 20, [], () => 0);
    check(types.includes("stalkTell") && types.includes("charge") && types.filter(t => t === "maul").length === 1, `a lion behind a player who never turns pounces and mauls once (${types.filter((t, i) => types.indexOf(t) === i).join(",")})`);
  }
  { // facing it without light winds the clock back: no pounce in a minute
    const { hunt, cat } = setup(6);
    const me = { x: 0, z: 0, facing: 0, flashlight: false, safe: false };
    run(hunt, me, 3, [], () => 0);
    const types = run(hunt, me, 40, [], towards(hunt, cat));
    check(!types.includes("maul") && !types.includes("charge"), "a player who keeps facing the lion is never pounced");
  }
  { // a safe player (the entrance, riding) is never attacked and the lion stops stalking
    const { hunt, cat } = setup(7);
    const me = { x: 0, z: 0, facing: 0, flashlight: false, safe: false };
    run(hunt, me, 3, [], () => 0);
    cat.x = 0; cat.z = -6;
    me.safe = true;
    const types = run(hunt, me, 20, [], () => 0);
    check(!types.includes("maul") && !types.includes("charge") && cat.state !== "stalk", "a safe player is never attacked by a stalker");
  }
  { // two stalkers behind you: they never charge together
    const { hunt, cat } = setup(8, "game_pale_queen");
    const other = hunt.spawn("mountain_lion", 2, -7, 1).members[0];
    const me = { x: 0, z: 0, facing: 0, flashlight: false, safe: false };
    let both = false;
    for (let t = 0; t < 30; t += 0.05) {
      for (const a of [cat, other]) if (a.state !== "stalk" && a.state !== "warn" && a.state !== "charge" && a.state !== "maul" && a.state !== "retreat") { a.state = "stalk"; a.stalk = { t: 0, backT: 0, litT: 0, back: 0, rebuffs: 0, tell: 3, side: 1, warned: false }; }
      cat.x = 0; if (cat.state === "stalk") cat.z = -6;
      other.x = 2; if (other.state === "stalk") other.z = -7;
      hunt.update(0.05, { player: me, wind: WIND0 });
      const att = [cat, other].filter(a => ["warn", "charge", "maul"].includes(a.state)).length;
      if (att > 1) both = true;
    }
    check(!both, "two stalkers never attack at the same time");
  }
}

// Fleeing and vehicles: animals run directly away from a threat, and a fast vehicle kills what it touches.
{
  const WIND = { dx: 0, dz: 0, speed: 0 };
  const mk = (seed, opts = {}) => createHunt(createRng(seed), { bounds: BOUNDS, tuning: { spawning: false }, ...opts });
  let bad = 0, runs = 0;
  for (let i = 0; i < 120; i++) {
    const rng = createRng(500 + i);
    const hunt = mk(900 + i);
    const a = hunt.spawn(["hare", "roe", "boar", "fox", "stag"][i % 5], 0, 0, 1).members[0];
    const truck = i % 2 === 1;
    const me = { x: rng.range(-3, 3), z: -3 + rng.range(-1, 1), facing: 0, safe: true, moving: true, vehicle: truck ? "truck" : null, speed: truck ? 1 : 0 }; // too slow to hit
    const t = { x: me.x, z: me.z };
    for (let k = 0; k < 400 && a.state !== "flee"; k++) hunt.update(0.02, { player: me, wind: WIND });
    if (a.state !== "flee") continue;
    runs++;
    const sx = a.x, sz = a.z;
    for (let k = 0; k < 20; k++) hunt.update(0.05, { player: me, wind: WIND });
    const mvx = a.x - sx, mvz = a.z - sz;
    if (mvx * (sx - t.x) + mvz * (sz - t.z) <= 0 || Math.hypot(mvx, mvz) < 0.05) bad++;
  }
  check(runs >= 100 && bad === 0, "fleeing animals run away from the threat (" + runs + " setups, " + bad + " toward or across)");

  let crossBad = 0, crossRuns = 0;
  for (let i = 0; i < 40; i++) {
    const hunt = mk(1300 + i, { species: { roe: { ...ANIMALS_DEMO.roe, skittish: true } } });
    const a = hunt.spawn("roe", 0, 0, 1).members[0];
    const me = { x: 0, z: -4, facing: 0, safe: true, vehicle: "bike", speed: 1, moving: true };
    for (let k = 0; k < 100 && a.state !== "flee"; k++) hunt.update(0.02, { player: me, wind: WIND });
    if (a.state !== "flee") continue;
    crossRuns++;
    const sx = a.x, sz = a.z;
    for (let k = 0; k < 20; k++) hunt.update(0.05, { player: me, wind: WIND });
    const dx = a.x - sx, dz = a.z - sz;
    if (dz / (Math.hypot(dx, dz) || 1) < 0.7) crossBad++;
  }
  check(crossRuns >= 30 && crossBad === 0, "skittish animals run straight away from a vehicle (" + crossRuns + " setups)");

  const drive = (id, vehicle, speed, { canHit = () => true, seed = 3, species } = {}) => {
    const hunt = mk(seed, { canHitAt: canHit, ...(species ? { species } : {}) });
    const a = hunt.spawn(id, 0, 6, 1).members[0];
    a.frozen = true; a.facing = 1.2;
    const events = [];
    let z = 0;
    for (let k = 0; k < 120; k++) {
      z += speed * 0.016;
      hunt.update(0.016, { player: { x: 0, z, facing: 0, safe: true, vehicle, speed, moving: true }, wind: WIND });
      events.push(...hunt.events);
    }
    return { a, events };
  };
  let r = drive("hare", "truck", 14);
  check(r.a.state === "down" && r.events.some(e => e.type === "down" && e.by === "vehicle" && e.quality === "good"), "a truck at speed kills a small animal (good quality, by vehicle)");
  check(drive("hare", "bike", 10).a.state === "down", "a bike at speed kills a small animal");
  check(drive("hare", "bike", 6.5).a.state !== "down", "a bike at walking pace does not kill");
  check(drive("hare", "truck", 14, { canHit: () => false }).a.state !== "down", "a vehicle kills nothing in a closed spot (canHitAt)");
  const st = createState();
  const vil = MAP.pois?.village ?? { x: 0, z: 0 };
  check(!!huntBlock(st, vil.x, vil.z), "huntBlock closes the village (the vehicle check uses canHitAt = huntBlock)");
  let kills = 0, wounds = 0;
  for (let q = 0; q < 60; q++) { r = drive("roe", "truck", 14, { seed: 2000 + q }); if (r.a.state === "down") kills++; else if (r.a.hits > 0) wounds++; }
  check(kills > 30 && kills + wounds >= 55, "the truck kills or wounds big animals (" + kills + " kills, " + wounds + " wounded of 60)");
  r = drive("black_bear", "truck", 14, { species: GAME_BY_ID });
  check(r.a.state !== "down" && r.a.hits > 0, "a bear is knocked by the truck but never killed");
}

// Never vanish in view: a chased or wounded animal keeps running until it is off screen (+ margin), then it may go.
{
  const WIND = { dx: 0, dz: 0, speed: 0 };
  const VIEW = HUNT_TUNING.spawnView;
  const inRect = (a, p, m) => { const dx = a.x - p.x, dz = a.z - p.z; return Math.hypot(dx, dz) < 10 || (Math.abs(dx * VIEW.axis[0] + dz * VIEW.axis[1]) <= VIEW.depth + m && Math.abs(-dx * VIEW.axis[1] + dz * VIEW.axis[0]) <= VIEW.across + m); };
  const mk = (seed, opts = {}) => createHunt(createRng(seed), { bounds: BOUNDS, tuning: { spawning: false, spawnView: VIEW, recycleDist: 32 }, ...opts });
  // Run a scenario; the animal may only despawn while it is outside the view footprint (margin 5).
  const chase = (species, huntOpts, { startZ, wounded = false, speed = 0, vehicle = null, secs = 90, hold = false } = {}) => {
    const hunt = mk(7, huntOpts);
    const a = hunt.spawn(species, 0, startZ, 1).members[0];
    a.facing = 0;
    const p = { x: 0, z: 0 }; let popped = null, lastPos = { x: a.x, z: a.z };
    if (wounded) { a.hits = 1; a.state = "wounded"; a.limp = true; }
    else a.state = "flee";
    a.threat = { x: p.x, z: p.z }; a.fleeT = 0; a.chase = true; a.fleeJit = 0; a.flying = a.sp.kind === "bird";
    for (let t = 0; t < secs / 0.05; t++) {
      if (!hold) p.z += speed * 0.05;
      lastPos = { x: a.x, z: a.z };
      hunt.update(0.05, { player: { x: p.x, z: p.z, facing: 0, vehicle, speed, moving: speed > 0 }, wind: WIND });
      if (hunt.events.some(e => e.type === "despawn" && e.id === a.id && e.reason !== "down")) { popped = { x: lastPos.x, z: lastPos.z, p: { ...p } }; break; }
    }
    return { a, popped, p, hunt };
  };
  const vanishedInView = r => r.popped && inRect({ x: r.popped.x, z: r.popped.z }, r.popped.p, 5);
  // 1. chased animals at 45-60 units from the player on foot
  let bad = 0;
  for (const dz of [45, 52, 60]) for (const id of ["hare", "roe", "stag", "boar", "fox", "pheasant"]) { if (vanishedInView(chase(id, {}, { startZ: dz, secs: 60 }))) bad++; }
  check(bad === 0, "chased animals at 45-60 units never vanish inside the view footprint");
  // 2. a wounded animal escapes only after leaving the screen
  bad = 0; let gone = 0, n = 0;
  for (const id of ["roe", "stag", "boar", "fox", "hare"]) for (const dz of [4, 8, 14]) {
    const r = chase(id, {}, { startZ: dz, wounded: true, secs: 120, hold: true }); n++;
    if (vanishedInView(r)) bad++;
    if (r.popped) gone++;
  }
  check(bad === 0 && gone >= n - 2, `a wounded animal escapes only out of view (${bad} in view, ${gone}/${n} got away)`);
  // 3. chased by a truck
  bad = 0;
  for (const id of ["roe", "stag", "hare", "boar"]) { if (vanishedInView(chase(id, {}, { startZ: 18, speed: 13, vehicle: "truck", secs: 40 }))) bad++; }
  check(bad === 0, "chased from a truck: no animal vanishes in view");
  // 4. a bird flushed in view flies on until it is off screen (it used to vanish after 2.8 s)
  {
    const r = chase("pheasant", {}, { startZ: 6, secs: 3.2, speed: 8 });
    check(!r.popped && r.a.flyT > 2.8 && inRect(r.a, r.p, 0), "a flushed bird in view is not removed after 2.8 s of flight (player pursuing)");
    const r2 = chase("pheasant", {}, { startZ: 6, secs: 30, hold: true });
    check(!!r2.popped && !vanishedInView(r2), "...and leaves once it is off screen");
  }
  // 5. at the world edge
  {
    const small = { bounds: { minX: -30, maxX: 30, minZ: -30, maxZ: 30 } };
    bad = 0;
    for (const id of ["roe", "hare", "stag", "pheasant"]) { if (vanishedInView(chase(id, small, { startZ: 20, secs: 60, hold: true }))) bad++; }
    check(bad === 0, "animals pinned at the world edge are never removed while in view");
  }
  // 6. a retreating bear leaves only out of view
  {
    const r = chase("black_bear", { species: GAME_BY_ID }, { startZ: 12, secs: 40, hold: true });
    check(!vanishedInView(r), "a bear in flight is not removed in view");
  }
}

console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
process.exit(failed ? 1 : 0);
