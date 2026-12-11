// Wardrobe check: the unlock table of the outfit pieces (js/game/look.js `unlock` rules, js/game/wardrobe.js).
//   - every rule points at something that exists (secret, project, milestone, level, counts) and has a hint and a flavour line;
//   - no duplicate keys or names; no two pieces share a secret, project or milestone;
//   - every secret and every restoration project hands out a piece;
//   - every piece is reachable: a fully finished game owns the whole wardrobe, a new game owns nothing;
//   - every piece has a model builder and an icon (a source check: the builders need Three.js, which Node does not load).
// Usage: node tools/wardrobe-check.mjs
import { readFileSync } from "node:fs";
import * as C from "../js/game/content.js";
import { SECRETS, LETTERS } from "../js/game/letters.js";
import { LOOK_ROWS, LOCKED_OPTIONS, optionsFor } from "../js/game/look.js";
import { createState } from "../js/game/state.js";
import { keyForReward, checkUnlocks, grant, isUnlocked, ruleMet, enforceLook, WARDROBE_KEYS } from "../js/game/wardrobe.js";
import { xpToNext } from "../js/game/skills.js";

let failures = 0;
const fail = (what, detail = "") => { failures++; console.log(`FAIL  ${what}${detail ? `: ${detail}` : ""}`); };
const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

// --- The table ---------------------------------------------------------------------------------------------------
const keys = LOCKED_OPTIONS.map(e => e.key);
if (new Set(keys).size !== keys.length) fail("duplicate wardrobe keys");
if (keys.length < 20 || keys.length > 35) fail("the wardrobe should hold about 20-35 new pieces", String(keys.length));
const names = LOCKED_OPTIONS.map(e => e.option.name.toLowerCase());
if (new Set(names).size !== names.length) fail("duplicate piece names");
for (const row of LOOK_ROWS) {
  const ids = row.list.map(o => o.id);
  if (new Set(ids).size !== ids.length) fail("duplicate option ids in a row", row.key);
  if (row.tab === "extras" && row.list[0].id !== "none") fail("an extras row must start with none", row.key);
}

const used = { secret: new Map(), project: new Map(), milestone: new Map() };
const needsOf = rule => (rule.all ? rule.all.flatMap(needsOf) : [rule]);
const maxMilestoneLevel = C.LEVEL_CAP;
const legendFish = C.FISH.filter(f => ["legend", "mythic"].includes(C.kindOf(f))).length;
for (const { key, option } of LOCKED_OPTIONS) {
  const rule = option.unlock;
  if (!option.unlock.hint || option.unlock.hint.length < 8) fail("a locked piece needs a hint", key);
  if (!option.note || option.note.length < 12) fail("a piece needs a flavour line", key);
  if (/[\u{1F300}-\u{1FAFF}]/u.test(`${option.name}${option.note}${rule.hint}`)) fail("no emojis", key);
  for (const r of needsOf(rule)) {
    if (r.secret) {
      if (!SECRETS.some(x => x.id === r.secret)) fail("unknown secret", `${key} ${r.secret}`);
      used.secret.set(r.secret, [...(used.secret.get(r.secret) ?? []), key]);
    } else if (r.project) {
      if (!C.PROJECT_BY_ID[r.project] || C.PROJECT_BY_ID[r.project].later) fail("unknown or later project", `${key} ${r.project}`);
      used.project.set(r.project, [...(used.project.get(r.project) ?? []), key]);
    } else if (r.milestone) {
      if (!C.MILESTONES.some(m => m.id === r.milestone)) fail("unknown milestone", `${key} ${r.milestone}`);
      used.milestone.set(r.milestone, [...(used.milestone.get(r.milestone) ?? []), key]);
    } else if (r.level) {
      if (!(r.level >= 2 && r.level <= maxMilestoneLevel)) fail("level out of range", `${key} ${r.level}`);
    } else if (r.fish) {
      if (r.fish !== "all" && !(r.fish >= 1 && r.fish <= C.FISH.length)) fail("fish count out of range", `${key} ${r.fish}`);
    } else if (r.letters) {
      if (!(r.letters >= 1 && r.letters <= LETTERS.length)) fail("letter count out of range", `${key} ${r.letters}`);
    } else if (r.legends) {
      if (!(r.legends >= 1 && r.legends <= legendFish)) fail("legend count out of range", `${key} ${r.legends}`);
    } else if (!(r.projects === "all" || r.milestones === "all")) fail("a rule nobody can evaluate", `${key} ${JSON.stringify(r)}`);
  }
}
for (const [kind, map] of Object.entries(used)) for (const [id, list] of map) if (list.length > 1) fail(`two pieces share one ${kind}`, `${id}: ${list.join(", ")}`);
for (const secret of SECRETS) if (!used.secret.has(secret.id)) fail("a secret hands out no piece", secret.id);
for (const project of C.PROJECTS.filter(p => !p.later)) if (!used.project.has(project.id)) fail("a restoration project hands out no piece", project.id);

// Sources are varied: secrets, projects, milestones, levels, discoveries, letters and legends all feed the wardrobe.
const kinds = new Set(LOCKED_OPTIONS.flatMap(e => needsOf(e.option.unlock).map(r => Object.keys(r).find(k => k !== "hint"))));
for (const kind of ["secret", "project", "milestone", "level", "fish", "letters", "legends"]) if (!kinds.has(kind)) fail("no piece is earned by", kind);

// The home board and the projects tag their rewards with the piece they hand out (keyForReward): both directions must agree.
for (const { key, option } of LOCKED_OPTIONS) {
  const r = option.unlock;
  for (const kind of ["secret", "milestone", "project"]) if (r[kind] && keyForReward(kind, r[kind]) !== key) fail("keyForReward disagrees with the rule", `${kind} ${r[kind]} -> ${keyForReward(kind, r[kind])}, want ${key}`);
}
for (const secret of SECRETS) if (!keyForReward("secret", secret.id)) fail("a keepsake on the board has no wearable tag", secret.id);
if (keyForReward("secret", "nope") !== null || keyForReward("milestone", undefined) !== null) fail("keyForReward must return null for unknown rewards");

// --- Reachability ------------------------------------------------------------------------------------------------
const fresh = createState(1);
if (checkUnlocks(fresh).length) fail("a new game must own nothing", JSON.stringify(fresh.wardrobe));
for (const { key } of LOCKED_OPTIONS) if (isUnlocked(fresh, key)) fail("a piece is free that should be locked", key);

const done = createState(2);
done.xp = Array.from({ length: C.LEVEL_CAP - 1 }, (_, i) => xpToNext(i + 1)).reduce((a, b) => a + b, 0);
done.discovered = C.FISH.map(f => f.id);
done.secretsFound = SECRETS.map(s => s.id);
done.letters = LETTERS.map(l => l.id);
done.milestonesClaimed = C.MILESTONES.map(m => m.id);
done.projects = Object.fromEntries(C.PROJECTS.filter(p => !p.later).map(p => [p.id, { paid: p.coins, handed: [], stage: 9, done: true }]));
const got = checkUnlocks(done);
for (const key of keys) if (!got.includes(key) || !isUnlocked(done, key)) fail("a piece cannot be earned even by a finished game", key);
if (checkUnlocks(done).length) fail("unlocks must be granted once");
// Each rule on its own is satisfiable by exactly what it names (and not by an empty game).
for (const { key, option } of LOCKED_OPTIONS) {
  if (ruleMet(fresh, option.unlock)) fail("a rule is met by a new game", key);
  if (!ruleMet(done, option.unlock)) fail("a rule is not met by a finished game", key);
}
// The top pieces are hard to get: the gold ones are never earned by a quarter-finished game.
const early = createState(3);
early.xp = 5000; early.discovered = C.FISH.slice(0, 20).map(f => f.id); early.secretsFound = SECRETS.slice(0, 3).map(s => s.id);
checkUnlocks(early);
for (const key of ["hat:goldHat", "layer:goldVest", "wrist:goldWatch", "shoes:goldBoots"]) if (isUnlocked(early, key)) fail("a gold piece came too easily", key);
// A piece worn without owning it is taken off; owned ones stay and every option of the catalogue stays valid.
const wearing = { hero: "girl", hat: "goldHat", layer: "goldVest", neck: "compass", wrist: "goldWatch", back: "glowLantern", shoes: "goldBoots" };
const taken = enforceLook(wearing, fresh);
for (const key of ["hat", "layer", "neck", "wrist", "back", "shoes"]) if (/gold|compass|Lantern/.test(taken[key])) fail("enforceLook left a locked piece on", `${key}=${taken[key]}`);
const keepFrom = createState(4);
for (const key of ["hat:goldHat", "neck:compass"]) grant(keepFrom, key);
const kept = enforceLook(wearing, keepFrom);
if (kept.hat !== "goldHat" || kept.neck !== "compass" || kept.wrist === "goldWatch") fail("enforceLook must keep what is owned", JSON.stringify(kept));
for (const hero of ["girl", "guy"]) for (const row of LOOK_ROWS) if (!optionsFor(row.list, hero).length) fail("a row has no option for a body", `${hero} ${row.key}`);

// --- Models and icons exist --------------------------------------------------------------------------------------
const models = read("../js/render/models/character/wardrobe.js") + read("../js/render/models/character/lowerBody.js");
const icons = read("../js/ui/creatorIcons.js");
for (const { key, row, option } of LOCKED_OPTIONS) {
  if (!new RegExp(`\\b${option.id}\\b`).test(models)) fail("no model builder for", key);
  if (!new RegExp(`\\b${option.id}\\b`).test(icons)) fail("no icon for", key);
}

if (failures) { console.log(`\n${failures} problem(s).`); process.exit(1); }
console.log(`Wardrobe OK: ${keys.length} pieces (${[...kinds].join(", ")}), ${WARDROBE_KEYS.length} keys, all reachable.`);
