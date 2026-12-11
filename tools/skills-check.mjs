// Skill tree check: buying every rank must be possible exactly around the level cap, with no tier deadlock.
// Usage: node tools/skills-check.mjs [--report]
import { SKILLS, SKILL_BRANCHES, TIER_POINTS, LEVEL_CAP, SKILL_BONUS_EVERY } from "../js/game/content.js";
import { pointsAtLevel, sanitizeSkills, levelInfo } from "../js/game/skills.js";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

let fails = 0;
const check = (ok, msg) => { if (!ok) { fails++; console.log("FAIL", msg); } };
const report = process.argv.includes("--report");

const cost = {}; let total = 0;
for (const b of SKILL_BRANCHES) {
  cost[b.id] = SKILLS.filter(s => s.branch === b.id).reduce((n, s) => n + s.max, 0);
  total += cost[b.id];
}
const need = pointsAtLevel(LEVEL_CAP);
const firstFull = Array.from({ length: LEVEL_CAP }, (_, i) => i + 1).find(l => pointsAtLevel(l) >= total);
if (report) {
  for (const b of SKILL_BRANCHES) console.log(b.id.padEnd(11), "ranks", cost[b.id]);
  console.log("total cost", total, "| points at cap", need, "| spare", need - total, "| first level that affords all:", firstFull);
}

// 1. All ranks affordable at the cap with 0-2 spare, and not much before it.
check(need >= total, `cap gives ${need} points but all ranks cost ${total}`);
check(need - total <= 2, `surplus at cap is ${need - total} (> 2)`);
check(firstFull >= LEVEL_CAP - 2, `all ranks affordable already at level ${firstFull}`);

// 2. Tier gating: points held by the lower tiers of a branch must reach each tier's threshold (no deadlock).
for (const b of SKILL_BRANCHES) {
  const skills = SKILLS.filter(s => s.branch === b.id);
  let spent = 0;
  for (let t = 0; t <= 3; t++) {
    const inTier = skills.filter(s => s.tier === t);
    if (!inTier.length) continue;
    check(spent >= TIER_POINTS[t], `${b.id}: tier ${t} needs ${TIER_POINTS[t]} points but lower tiers only hold ${spent}`);
    spent += inTier.reduce((n, s) => n + s.max, 0);
  }
}

// 3. A fully bought tree survives sanitizeSkills at the cap and an over-spent one is reset.
const full = Object.fromEntries(SKILLS.map(s => [s.id, s.max]));
const xpAtCap = 1e9;
check(levelInfo(xpAtCap).level === LEVEL_CAP, "level cap not reached with huge xp");
check(Object.keys(sanitizeSkills(full, xpAtCap)).length === SKILLS.length, "full tree rejected by sanitizeSkills at the cap");
check(Object.keys(sanitizeSkills(full, 0)).length === 0, "over-spent save not reset");

// 4. Definitions sane, skill ids used in code exist.
const ids = new Set(SKILLS.map(s => s.id));
check(ids.size === SKILLS.length, "duplicate skill ids");
for (const s of SKILLS) check(SKILL_BRANCHES.some(b => b.id === s.branch) && s.max >= 1 && s.tier >= 0 && s.tier <= 3, `bad skill def ${s.id}`);
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : p.endsWith(".js") ? [p] : []; });
for (const f of walk("js")) {
  const src = readFileSync(f, "utf8");
  for (const m of src.matchAll(/(?:rankOf|skillRank)\(\s*[\w.]+\s*,\s*["']([a-z_]+)["']/g)) check(ids.has(m[1]), `${f}: unknown skill "${m[1]}"`);
}

console.log(fails ? `skills-check: ${fails} failure(s)` : `skills-check ok (cost ${total}, cap ${need}, level ${firstFull} affords all, bonus every ${SKILL_BONUS_EVERY})`);
process.exit(fails ? 1 : 0);
