// Sanity check for letters, secrets and clues: every clue source names a real species and facts that species has.
// Run: node tools/clues-check.mjs
import { FISH_BY_ID, GAME_LEGENDS, HUNT_GROUNDS, LOCATIONS } from "../js/game/content.js";
import { LETTERS, SECRETS, pickLetter } from "../js/game/letters.js";
import { conditionsFor, factText, KEEPER_CLUES, speciesById } from "../js/game/clues.js";
import { VILLAGER_CLUES } from "../js/game/life.js";
import { MAP } from "../js/game/map.js";
import { MINE, MINE_SPOTS, FALLS_DOOR, FALLS_INSIDE, mineWalkable, mineZoneAt, minePlaces, mineSpawnPoints, mineSafeAt } from "../js/game/mine.js";
import { TRAVEL, isWalkable } from "../js/game/world.js";
import { createRng } from "../js/game/rng.js";
import { PROJECTS, PROJECT_BY_ID } from "../js/game/content.js";
import { projectDecks, castSite, pierStand, placeAt, PLACES, sanitizePlaces } from "../js/game/projects.js";
import { projectRewards } from "../js/game/wardrobe.js";
import { setExtraDecks, islandAt } from "../js/game/terrain.js";
import { createState } from "../js/game/state.js";
import { LIGHTHOUSE, keeperTip, atDoor } from "../js/game/lighthouse.js";
import { secretStatus } from "../js/game/letters.js";

let bad = 0;
const fail = msg => { bad++; console.error("FAIL", msg); };
const check = (source, { speciesId, facts }) => {
  const f = speciesById(speciesId);
  if (!f) return fail(`${source}: unknown species ${speciesId}`);
  const keys = conditionsFor(f).map(c => c.key);
  for (const fact of facts) if (!keys.includes(fact)) fail(`${source}: ${speciesId} has no "${fact}" fact (has ${keys.join(", ")})`);
  if (!facts.length || facts.length > 3) fail(`${source}: ${facts.length} facts`);
};
const GROUND_IDS = HUNT_GROUNDS.map(g => g.id);
for (const l of LETTERS) {
  if (l.kind === "note") {
    // Sighting notes: a hunting ground, clues only about game animals (any ground: villagers gossip).
    if (!GROUND_IDS.includes(l.ground)) fail(`note ${l.id}: bad ground`);
    for (const c of l.clues ?? []) { check(`note ${l.id}`, c); if (!speciesById(c.speciesId)?.grounds) fail(`note ${l.id}: not a game animal`); }
    continue;
  }
  if (!LOCATIONS.includes(l.location)) fail(`letter ${l.id}: bad location`);
  for (const c of l.clues ?? []) { check(`letter ${l.id}`, c); if (FISH_BY_ID[c.speciesId]?.location !== l.location) fail(`letter ${l.id}: species is in another water`); }
  if (l.treasure && !MAP.pois.some(p => p.id === l.treasure.secretId)) fail(`letter ${l.id}: bad treasure`);
}
const words = text => ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
for (const [shop, lines] of Object.entries(KEEPER_CLUES)) {
  for (const clue of lines) {
    const source = `keeper ${shop}`;
    check(source, clue);
    const dialogue = words(clue.text);
    for (const fact of conditionsFor(clue.speciesId).filter(f => clue.facts.includes(f.key))) {
      // Check each element independently so a gear or time clue cannot omit part of its fact.
      const phrases = factText(fact).replace(/ advised$/, "").split(/, | \/ | \u00b7 | or /);
      for (const phrase of phrases) {
        if (!dialogue.includes(words(phrase))) fail(`${source}: ${clue.speciesId} ${fact.key} clue is missing "${phrase}"`);
      }
    }
  }
}
for (const c of VILLAGER_CLUES) check(`villager ${c.villager}`, c);
for (const s of SECRETS) {
  if (s.area === "mine") { if (!MINE_SPOTS[s.id] || !mineWalkable(MINE_SPOTS[s.id].x, MINE_SPOTS[s.id].z + 1.4) || mineZoneAt(MINE_SPOTS[s.id].x, MINE_SPOTS[s.id].z) === "entrance") fail(`secret ${s.id}: mine spot missing or not reachable floor`); }
  else if (s.project) { if (!PROJECT_BY_ID[s.project]) fail(`secret ${s.id}: unknown project`); } // a project's own place has no spot on the map (its door is an interaction)
  else if (!MAP.pois.some(p => p.id === s.id && p.kind === "secret")) fail(`secret ${s.id}: no poi`);
}
// A secret legend (hunt.secret) names a real secret and a letter of it teaches how to catch it.
for (const f of Object.values(FISH_BY_ID).filter(f => f.hunt?.secret)) {
  const secret = SECRETS.find(s => s.id === f.hunt.secret);
  if (!secret?.reward.letterId) fail(`secret legend ${f.id}: its secret gives no letter`);
  else if (!LETTERS.find(l => l.id === secret.reward.letterId)?.clues?.some(c => c.speciesId === f.id)) fail(`secret legend ${f.id}: the journal letter does not teach it`);
}
// Every water with a roll must be able to hand out at least one letter, and letters never repeat.
const found = [];
for (const loc of LOCATIONS) {
  const rng = createRng(1);
  for (let i = 0; i < 40; i++) { const l = pickLetter(rng, loc, found); if (l) found.push(l.id); }
}
if (new Set(found).size !== found.length) fail("pickLetter repeated a letter");
console.log(`${LETTERS.length} letters (${found.length} fishable), ${SECRETS.length} secrets, ${VILLAGER_CLUES.length} villager clues, ${Object.values(KEEPER_CLUES).flat().length} keeper clues`);
// Which hard species have no clue source at all? (informational)
const sources = new Set([...LETTERS.flatMap(l => (l.clues ?? []).map(c => c.speciesId)), ...VILLAGER_CLUES.map(c => c.speciesId), ...Object.values(KEEPER_CLUES).flat().map(c => c.speciesId)]);
const hard = [...Object.values(FISH_BY_ID)].filter(f => f.legendary || f.mythic);
console.log("legends/myths without a villager, keeper or letter clue:", hard.filter(f => !sources.has(f.id)).map(f => f.name).join(", ") || "none");
// Every game legend needs a sighting note and at least one more source, and every fact of it must be learnable.
for (const g of GAME_LEGENDS) {
  if (!LETTERS.some(l => l.kind === "note" && l.clues?.some(c => c.speciesId === g.id))) fail(`game legend ${g.id}: no sighting note`);
  const taught = new Set([...LETTERS.flatMap(l => l.clues ?? []), ...VILLAGER_CLUES, ...Object.values(KEEPER_CLUES).flat()]
    .filter(c => c.speciesId === g.id).flatMap(c => c.facts));
  for (const c of conditionsFor(g)) if (!taught.has(c.key)) fail(`game legend ${g.id}: nobody teaches "${c.key}"`);
}
// The Old Mine's floor: every treasure, the Seep Chamber behind the falls and its rear exit are reachable on foot from the entrance
// (flood fill over mineWalkable), both ends of the falls door stand on walkable ground, and the chamber stays animal-free and safe.
{
  const STEP = 0.4, key = (i, j) => i * 100000 + j, seen = new Set(), queue = [[Math.round(TRAVEL.toMine.x / STEP), Math.round(TRAVEL.toMine.z / STEP)]];
  if (!mineWalkable(TRAVEL.toMine.x, TRAVEL.toMine.z)) fail("mine entrance arrival is not walkable");
  seen.add(key(...queue[0]));
  while (queue.length) {
    const [i, j] = queue.pop();
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj;
      if (seen.has(key(a, b)) || !mineWalkable(a * STEP, b * STEP)) continue;
      seen.add(key(a, b));
      queue.push([a, b]);
    }
  }
  const reach = (x, z) => [0, 0.4, -0.4].some(dx => [0, 0.4, -0.4].some(dz => seen.has(key(Math.round((x + dx) / STEP), Math.round((z + dz) / STEP)))));
  for (const [id, sp] of Object.entries(MINE_SPOTS)) if (!reach(sp.x, sp.z + 1.4)) fail(`mine spot ${id} cannot be reached from the entrance`);
  const exit = { x: MINE.cx + FALLS_INSIDE.x, z: MINE.cz + FALLS_INSIDE.z }, arrive = TRAVEL.toFalls;
  if (!reach(exit.x, exit.z + 0.9)) fail("the falls exit inside the mine cannot be reached from the entrance");
  if (!reach(arrive.x, arrive.z)) fail("the falls arrival inside the mine cannot be reached from the entrance");
  if (!mineWalkable(arrive.x, arrive.z) || mineZoneAt(arrive.x, arrive.z) !== "falls") fail("the falls arrival is not on the Seep Chamber floor");
  const inside = Math.hypot(arrive.x - exit.x, arrive.z - exit.z);
  if (inside <= FALLS_INSIDE.reach) fail("arriving through the falls would immediately offer the exit again");
  if (inside > 4) fail("the falls arrival is too far from the exit");
  if (!mineSafeAt(arrive.x, arrive.z)) fail("the Seep Chamber must be safe from predators");
  const places = minePlaces();
  for (const sp of mineSpawnPoints()) if (sp.zone === "falls" || mineZoneAt(sp.x, sp.z) === "falls") fail("an animal spawn point lies in the Seep Chamber");
  if (places.placeAt(arrive.x, arrive.z) || places.landOk(arrive.x, arrive.z)) fail("animals must not be placed in or walk into the Seep Chamber");
  if (!isWalkable(FALLS_DOOR.x, FALLS_DOOR.z, "land")) fail("the falls door stands on blocked ground");
  const out = TRAVEL.fromFalls;
  if (!isWalkable(out.x, out.z, "land")) fail("the spot outside the falls door is blocked");
  const d = Math.hypot(out.x - FALLS_DOOR.x, out.z - FALLS_DOOR.z);
  if (d <= FALLS_DOOR.reach) fail("leaving through the falls would immediately offer the way in again");
  if (d > 3) fail("the falls exit lands too far from the door");
  console.log(`mine floor: ${seen.size} cells reachable, falls door ok`);
}
// Project payoffs: every project tells the player what it gives, and the two places (lighthouse, Tern Isle) can be walked to.
{
  for (const p of PROJECTS) if (!p.later && projectRewards(p.id).length < 2) fail(`project ${p.id}: fewer than two reward lines`);
  const done = createState(7);
  for (const p of PROJECTS) done.projects[p.id] = { paid: p.coins, handed: p.reqs.flatMap(r => Array(r.count).fill(r.id)), stage: 0, done: true };
  setExtraDecks(projectDecks(done));
  const STEP = 0.5, key = (x, z) => `${Math.round(x / STEP)},${Math.round(z / STEP)}`;
  const flood = (sx, sz) => {
    const seen = new Set([key(sx, sz)]), queue = [[sx, sz]];
    while (queue.length) {
      const [x, z] = queue.shift();
      for (const [dx, dz] of [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]]) {
        const nx = x + dx, nz = z + dz;
        if (seen.has(key(nx, nz)) || nx < 0 || nx > 120 || nz < 70 || nz > 140 || !isWalkable(nx, nz, "land")) continue;
        seen.add(key(nx, nz));
        queue.push([nx, nz]);
      }
    }
    return (x, z) => seen.has(key(x, z));
  };
  const reach = flood(36, 86); // the east end of the Sea Shore beach
  const door = LIGHTHOUSE.door;
  if (!isWalkable(door.x, door.z, "land") || !reach(door.x, door.z)) fail("the finished lighthouse's door cannot be walked to from the beach");
  const isle = MAP.islands.find(i => i.id === "ternIsle");
  const bridgeStart = flood(PROJECT_BY_ID.islandBridge.deck.from[0], PROJECT_BY_ID.islandBridge.deck.from[1] - 3);
  for (const [name, s] of Object.entries(isle.spots)) if (!bridgeStart(s.x, s.z)) fail(`Tern Isle ${name} cannot be walked to over the bridge`);
  const nest = MAP.pois.find(p => p.id === "secret_tern_nest");
  if (!nest || !islandAt(nest.x, nest.z)) fail("the tern nest is not on Tern Isle");
  else if (![[-1.6, 0], [1.6, 0], [0, 1.6], [0, -1.6]].some(([dx, dz]) => bridgeStart(nest.x + dx, nest.z + dz))) fail("the tern nest cannot be reached over the bridge");
  // The lit ring casts belong to the lighthouse site, and standing on its landing alone does not (only the ring does).
  const lit = { x: LIGHTHOUSE.x + LIGHTHOUSE.rockR + 3, z: LIGHTHOUSE.z };
  done.player.area = "land"; done.player.x = LIGHTHOUSE.x + 3; done.player.z = LIGHTHOUSE.z + 3;
  if (pierStand(done) === "lighthouse") fail("standing on the lighthouse landing must not make every cast a site cast");
  if (castSite(done, lit.x, lit.z, "sea") !== "lighthouse") fail("a cast into the lit ring from the landing does not belong to the lighthouse");
  if (castSite(done, LIGHTHOUSE.x, LIGHTHOUSE.z + 40, "sea") === "lighthouse") fail("a cast outside the lit ring belongs to the lighthouse");
  // The keeper's log is open once the project is done and not before.
  const log = SECRETS.find(s => s.id === "secret_keepers_log");
  if (secretStatus(log, done) !== "open" || secretStatus(log, createState(7)) === "open") fail("the keeper's log must open exactly when the lighthouse is finished");
  if (!atDoor(door.x, door.z) || atDoor(door.x + 10, door.z)) fail("atDoor is wrong");
  const tips = new Set();
  for (let day = 0; day < 40; day++) for (const w of ["clear", "rain", "storm"]) for (const moon of [0, 3, 1]) { const t = keeperTip(day, w, moon).text; if (!t) fail("empty keeper tip"); tips.add(t); }
  if (tips.size < 8) fail(`only ${tips.size} different keeper tips`);
  if (keeperTip(5, "clear", 1).text !== keeperTip(5, "clear", 1).text) fail("keeper tip is not deterministic");
  done.player.x = LIGHTHOUSE.x + 3; done.player.z = LIGHTHOUSE.z + 3;
  if (placeAt(done) !== "lighthouse" || !PLACES.lighthouse.toast) fail("the lighthouse place is not detected");
  done.player.x = isle.x; done.player.z = isle.z;
  if (placeAt(done) !== "ternIsle") fail("Tern Isle is not detected as a place");
  if (sanitizePlaces(["ternIsle", "bogus", "ternIsle"]).join() !== "ternIsle" || sanitizePlaces(5).length) fail("sanitizePlaces is wrong");
  setExtraDecks([]);
  console.log(`project payoffs ok: ${PROJECTS.filter(p => !p.later).map(p => `${p.id} ${projectRewards(p.id).length}`).join(", ")} reward lines; lighthouse door and Tern Isle reachable on foot`);
}
console.log(`${GAME_LEGENDS.length} game legends, ${LETTERS.filter(l => l.kind === "note").length} sighting notes`);
process.exit(bad ? 1 : 0);
