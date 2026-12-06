// Sanity check for letters, secrets and clues: every clue source names a real species and facts that species has.
// Run: node tools/clues-check.mjs
import { FISH_BY_ID, GAME_LEGENDS, HUNT_GROUNDS, LOCATIONS } from "../js/game/content.js";
import { LETTERS, SECRETS, pickLetter } from "../js/game/letters.js";
import { conditionsFor, factText, KEEPER_CLUES, speciesById } from "../js/game/clues.js";
import { VILLAGER_CLUES } from "../js/game/life.js";
import { MAP } from "../js/game/map.js";
import { MINE_SPOTS, mineWalkable, mineZoneAt } from "../js/game/mine.js";
import { createRng } from "../js/game/rng.js";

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
console.log(`${GAME_LEGENDS.length} game legends, ${LETTERS.filter(l => l.kind === "note").length} sighting notes`);
process.exit(bad ? 1 : 0);
