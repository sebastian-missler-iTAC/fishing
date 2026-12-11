// Sanity check for villager and keeper talk: deterministic lines, no empty pools, hints released over days.
// Run: node tools/talk-check.mjs
import { createState, deserialize, serialize } from "../js/game/state.js";
import { KEEPER_CLUES, learnClues, unknownKeys } from "../js/game/clues.js";
import { makeCast } from "../js/game/life.js";
import { SMALL_TALK, hintGap, poolFor, talkTags, talkTurn } from "../js/game/talk.js";
import { SHOPS } from "../js/game/content.js";
import { TUTORIAL_STEPS, STEP_IDS, stepTip, startTutorial, introPending, completeIntro, gateReason, leashed, GATED_TYPES, LEASH_RADIUS, STORY_CARDS, introLines, gateLines, BEATS, INTRO_CHOICES, completeStep, currentStep, replayTutorial, sanitizeTutorial } from "../js/game/tutorial.js";
import { INTERACTIONS, WORLD } from "../js/game/world.js";
import { weatherNews } from "../js/game/weather.js";

let bad = 0;
const fail = msg => { bad++; if (bad <= 40) console.error("FAIL", msg); };
const WEATHERS = ["clear", "rain", "fog", "storm"];
const BUCKETS = ["dawn", "day", "dusk", "night"];
const DAYS = 14; // every clue must be reachable by talking once a day for this long
const SEEDS = [1, 12345, 987654321];

// Every speaker: villagers from the cast, keepers by shop id.
const speakers = new Map();
for (const actor of makeCast(1)) speakers.set(actor.id, { roleLines: actor.role.lines, kid: !!actor.role.kid, clues: actor.role.clues ?? [] });
for (const shop of SHOPS) speakers.set(shop.id, { roleLines: {}, kid: false, clues: KEEPER_CLUES[shop.id] ?? [] });
for (const id of Object.keys(SMALL_TALK)) if (!speakers.has(id)) fail(`SMALL_TALK has no speaker ${id}`);

const fresh = seed => { const s = createState(seed); s.day = 1; return s; };

for (const [id, speaker] of speakers) {
  // 1. Pools: never empty for any weather and time of day, and no empty line.
  const pool = poolFor(id, speaker.roleLines, speaker.kid);
  if (!pool.length) fail(`${id}: empty pool`);
  for (const l of pool) if (!l.text.trim()) fail(`${id}: empty line`);
  for (const w of WEATHERS) for (const b of BUCKETS) {
    const s = fresh(1); s.timeMs = BUCKETS.indexOf(b) * 6 * 60 * 1000 + 1;
    const tags = talkTags(s, w);
    if (!tags.has(b)) fail(`${id}: time tag ${b} missing`);
    if (!pool.some(l => l.tags.every(t => tags.has(t)))) fail(`${id}: no line for ${w}/${b}`);
  }

  for (const seed of SEEDS) {
    // 2. Determinism: the same save state gives the same conversation, also after a save and reload.
    const a = fresh(seed), b = fresh(seed);
    const ra = talkTurn(a, id, "clear", speaker), rb = talkTurn(b, id, "clear", speaker);
    if (ra.line !== rb.line) fail(`${id}: not deterministic (seed ${seed})`);
    const reloaded = deserialize(JSON.parse(JSON.stringify(serialize(a, null))));
    const same = (x, y) => x && y && ["days", "given", "count", "lastHint", "lastLine"].every(k => JSON.stringify(x[k]) === JSON.stringify(y[k]));
    if (!same(reloaded.villagerTalk[id], a.villagerTalk[id])) fail(`${id}: talk memory lost in save/reload`);

    // 3. The first conversation hands out at most the first still-unknown clue, never two.
    const first = fresh(seed);
    const turn = talkTurn(first, id, "rain", speaker);
    const said = speaker.clues.filter(c => turn.line.includes(c.text));
    if (said.length > 1) fail(`${id}: ${said.length} hints at the first talk`);
    if (speaker.clues.length && turn.clue !== speaker.clues[0]) fail(`${id}: first talk gave ${turn.clue?.speciesId ?? "nothing"} instead of the first clue`);
    if (turn.clue && !turn.line.includes(turn.clue.text)) fail(`${id}: clue text missing from the line`);
    // Talking again the same day never gives another hint, and never repeats the last line twice in a row.
    let last = turn.text;
    for (let i = 0; i < 12; i++) {
      const again = talkTurn(first, id, i % 2 ? "fog" : "clear", speaker);
      if (again.clue) fail(`${id}: second hint on the same day`);
      if (again.text && again.text === last && pool.length > 4) fail(`${id}: repeated "${last}" back to back`);
      last = again.text;
    }

    // 4. Talking once a day teaches every clue within DAYS days, with no more than one hint per day.
    const s = fresh(seed);
    const given = [];
    for (let day = 1; day <= DAYS; day++) {
      s.day = day;
      const t = talkTurn(s, id, WEATHERS[day % 4], speaker);
      if (t.clue) { given.push(day); learnClues(s, t.clue.speciesId, t.clue.facts); }
    }
    for (const c of speaker.clues) if (unknownKeys(s, c.speciesId, c.facts).length) fail(`${id}: ${c.speciesId} not reachable in ${DAYS} days (seed ${seed})`);
    if (given.length !== speaker.clues.length) fail(`${id}: ${given.length} hints for ${speaker.clues.length} clues`);
    for (let i = 1; i < given.length; i++) if (given[i] - given[i - 1] > 2 || given[i] - given[i - 1] < 1) fail(`${id}: hint gap ${given[i] - given[i - 1]}`);
    for (let n = 0; n < speaker.clues.length; n++) if (hintGap(s, id, n) < 1 || hintGap(s, id, n) > 2) fail(`${id}: bad hint gap`);
  }
}

// 5. A save with broken talk data loads cleanly.
for (const junk of [null, 5, [], { x: 5 }, { oldAbe: { days: "no", count: -3, given: [1, {}], lastHint: 1e9, lastLine: NaN } }, { "bad key!": { days: [1] } }]) {
  const data = JSON.parse(JSON.stringify(serialize(fresh(1), null)));
  data.villagerTalk = junk;
  try { const s = deserialize(data); if (typeof s.villagerTalk !== "object" || Array.isArray(s.villagerTalk)) fail("broken talk data not dropped"); } catch (err) { fail(`broken talk data threw: ${err.message}`); }
}

// 6. Wren: the tour text knows when Nell's welcome order is already claimed; weather tips name only species of the water you are in.
{
  const orders = TUTORIAL_STEPS.find(s => s.id === "orders");
  if (stepTip(orders, { orderClaimed: true }).includes("pond fish") || !stepTip(orders, {}).includes("pond fish")) fail("orders tip ignores a claimed welcome order");
  const stormTrench = weatherNews("storm", ["trench"]);
  if (/garfish|great white/i.test(stormTrench)) fail(`trench storm tip names sea species: ${stormTrench}`);
  if (!/garfish/i.test(weatherNews("storm", ["sea"]))) fail("sea storm tip lost its species");
  if (/garfish|great white|tench|grayling|moonfish/i.test(weatherNews("storm", ["mine"]) + weatherNews("rain", ["trench"]) + weatherNews("fog", ["trench"]))) fail("generic weather tips name species");
}

// 7. Wren's welcome: the story, the talk and the gate until it happened (pure rules in tutorial.js).
{
  const words = t => t.trim().split(/\s+/).length;
  if (STORY_CARDS.length < 3 || STORY_CARDS.length > 4) fail(`the story should have 3-4 cards, has ${STORY_CARDS.length}`);
  STORY_CARDS.forEach((c, i) => { const n = words(c.text); if (n < 25 || n > 35) fail(`story card ${i + 1} has ${n} words (25-35)`); if (!c.shot?.from || !c.shot?.to) fail(`story card ${i + 1} has no camera shot`); });
  const lines = introLines();
  if (lines.some(l => words(l.text) > 32 || l.text.length > 190)) fail("a welcome line is too long for one screen");
  if (INTRO_CHOICES.map(c => c.id).join() !== "tour,later") fail("the welcome offers tour / later");
  for (const r of ["home", "shop", "far"]) if (!gateLines(r).length) fail(`no gate line for ${r}`);
  for (const [id, b] of Object.entries(BEATS)) if (!b.lines(false).length || !b.lines(true).length || !b.shot?.from) fail(`beat ${id} is incomplete`);
  if (Object.keys(BEATS).length > 3) fail("at most three cutscene beats");
  const types = new Set(INTERACTIONS.map(i => i.type));
  for (const t of GATED_TYPES) if (!types.has(t) && !["enterMine", "enterFalls"].includes(t)) fail(`gated interaction type ${t} does not exist`);

  const fresh = () => ({ tutorial: startTutorial(), player: { x: WORLD.spawn.x, z: WORLD.spawn.z, area: "land" }, permits: [], lakeOrder: { done: false } });
  const s = fresh();
  if (!introPending(s)) fail("a New Game owes the welcome talk");
  for (const t of GATED_TYPES) if (!gateReason(s, { type: t })) fail(`${t} is not gated before the welcome`);
  if (gateReason(s, { type: "enter" }) !== "home" || gateReason(s, { type: "shop" }) !== "shop") fail("gate reasons are home for the door, shop otherwise");
  for (const t of ["fish", "villager", "guide", "secret", "bundle", "exit"]) if (gateReason(s, { type: t })) fail(`${t} must stay free before the welcome`);
  if (leashed(s)) fail("the spawn is inside the leash");
  s.player.x += LEASH_RADIUS + 1;
  if (!leashed(s)) fail("walking past the leash must call Wren");
  s.player.area = "home";
  if (leashed(s)) fail("indoors is never leashed");
  s.player.area = "land";
  if (!completeIntro(s) || introPending(s)) fail("completeIntro must lift the gate");
  if (completeIntro(s)) fail("completeIntro twice must be a no-op");
  for (const t of GATED_TYPES) if (gateReason(s, { type: t })) fail(`${t} still gated after the welcome`);
  if (leashed({ ...s, player: { x: 999, z: 999, area: "land" } })) fail("no leash after the welcome");
  // Never for saves without the flag, and never when no tour runs.
  for (const t of [null, { done: [] }, { done: ["meet"] }]) if (introPending({ tutorial: t })) fail("only a fresh New Game owes the welcome");
  if (JSON.stringify(sanitizeTutorial({ done: [], intro: false })) !== JSON.stringify({ done: [], intro: false })) fail("sanitize keeps the pending welcome");
  if (introPending({ tutorial: sanitizeTutorial({ done: ["meet"], intro: false }) })) fail("sanitize drops a stale welcome flag");
  // The tour steps themselves: every id is known, in order, and events still complete in any order.
  if (STEP_IDS.length !== 10 || STEP_IDS[0] !== "meet" || STEP_IDS.at(-1) !== "done") fail("the tour keeps its 10 steps from meet to done");
  const run = { ...fresh(), tutorial: { done: [] } };
  for (const id of [...STEP_IDS].slice(0, -1).reverse()) completeStep(run, id);
  if (currentStep(run)?.id !== "done") fail("steps must complete in any order");
  if (completeStep(run, "done") !== "done" || run.tutorial !== null) fail("the goodbye ends the tour");
  const again = { ...fresh(), tutorial: null }; replayTutorial(again);
  if (introPending(again) || !again.tutorial.done.includes("meet")) fail("a replay never gates and starts after the meeting");
}

const lines = [...speakers.keys()].map(id => poolFor(id, speakers.get(id).roleLines, speakers.get(id).kid).length);
console.log(`${speakers.size} speakers, ${Math.min(...lines)}-${Math.max(...lines)} lines each, ${[...speakers.values()].reduce((n, s) => n + s.clues.length, 0)} paced clues`);
process.exit(bad ? 1 : 0);
