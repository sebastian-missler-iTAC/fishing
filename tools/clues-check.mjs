// Sanity check for letters, secrets and clues: every clue source names a real species and facts that species has.
// Run: node tools/clues-check.mjs
import { FISH_BY_ID, LOCATIONS } from "../js/game/content.js";
import { LETTERS, SECRETS, pickLetter } from "../js/game/letters.js";
import { conditionsFor, KEEPER_CLUES } from "../js/game/clues.js";
import { VILLAGER_CLUES } from "../js/game/life.js";
import { MAP } from "../js/game/map.js";
import { createRng } from "../js/game/rng.js";

let bad = 0;
const fail = msg => { bad++; console.error("FAIL", msg); };
const check = (source, { speciesId, facts }) => {
  const f = FISH_BY_ID[speciesId];
  if (!f) return fail(`${source}: unknown species ${speciesId}`);
  const keys = conditionsFor(f).map(c => c.key);
  for (const fact of facts) if (!keys.includes(fact)) fail(`${source}: ${speciesId} has no "${fact}" fact (has ${keys.join(", ")})`);
  if (!facts.length || facts.length > 3) fail(`${source}: ${facts.length} facts`);
};
for (const l of LETTERS) {
  if (!LOCATIONS.includes(l.location)) fail(`letter ${l.id}: bad location`);
  for (const c of l.clues ?? []) { check(`letter ${l.id}`, c); if (FISH_BY_ID[c.speciesId]?.location !== l.location) fail(`letter ${l.id}: species is in another water`); }
  if (l.treasure && !MAP.pois.some(p => p.id === l.treasure.secretId)) fail(`letter ${l.id}: bad treasure`);
}
for (const [shop, lines] of Object.entries(KEEPER_CLUES)) lines.forEach(c => check(`keeper ${shop}`, c));
for (const c of VILLAGER_CLUES) check(`villager ${c.villager}`, c);
for (const s of SECRETS) if (!MAP.pois.some(p => p.id === s.id && p.kind === "secret")) fail(`secret ${s.id}: no poi`);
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
process.exit(bad ? 1 : 0);
