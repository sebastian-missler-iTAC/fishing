// The wardrobe: look options (game/look.js) that carry an `unlock` rule stay locked until the player earns them. Secrets, finished
// projects, collection rewards, level, letters, legends and the fish count all hand out outfit pieces. No DOM, no Three.js.
//
// state.wardrobe = { unlocked: ["hat:minerHat", ...], seen: [...] }: the option keys earned and the ones the player has looked at
// (the creator shows a small dot on an unlocked option until it is seen). Options without a rule are always free. Everything here
// derives from state that already exists, so old saves get what they have earned the first time they load.
import { FISH, MILESTONES, PROJECTS, PROJECT_BY_ID, kindOf } from "./content.js";
import { LOOK_ROWS, LOCKED_OPTIONS, defaultLook, optionKey, sanitizeLook } from "./look.js";
import { levelOf } from "./skills.js";

const OPTION_BY_KEY = new Map(LOCKED_OPTIONS.map(entry => [entry.key, entry]));
export const WARDROBE_KEYS = LOCKED_OPTIONS.map(entry => entry.key);
const ROW_BY_KEY = new Map(LOOK_ROWS.map(row => [row.key, row]));

export const emptyWardrobe = () => ({ unlocked: [], seen: [] });

/** Only known keys, in catalogue order, no duplicates. Never throws. */
function cleanKeys(raw) {
  const list = Array.isArray(raw) ? raw : [];
  return WARDROBE_KEYS.filter(key => list.includes(key));
}

export function sanitizeWardrobe(raw) {
  const unlocked = cleanKeys(raw?.unlocked);
  return { unlocked, seen: cleanKeys(raw?.seen).filter(key => unlocked.includes(key)) };
}

export const needsUnlock = (row, id) => OPTION_BY_KEY.has(optionKey(row, id));
export const wardrobeEntry = key => OPTION_BY_KEY.get(key) ?? null;
export const isUnlocked = (state, key) => !OPTION_BY_KEY.has(key) || !!state?.wardrobe?.unlocked?.includes(key);
export const isOptionUnlocked = (state, row, id) => isUnlocked(state, optionKey(row, id));
export const isNew = (state, key) => isUnlocked(state, key) && OPTION_BY_KEY.has(key) && !state?.wardrobe?.seen?.includes(key);

/** What the player has to do to earn an option (empty for a free one). */
export const unlockReason = key => OPTION_BY_KEY.get(key)?.option.unlock.hint ?? "";
export const unlockNote = key => OPTION_BY_KEY.get(key)?.option.note ?? "";
export const optionTitle = key => OPTION_BY_KEY.get(key)?.option.name ?? "";

/** Hand one option to the player. Returns false when it is unknown or already theirs. */
export function grant(state, key) {
  if (!OPTION_BY_KEY.has(key)) return false;
  state.wardrobe ??= emptyWardrobe();
  if (state.wardrobe.unlocked.includes(key)) return false;
  state.wardrobe.unlocked = WARDROBE_KEYS.filter(k => k === key || state.wardrobe.unlocked.includes(k));
  return true;
}

export function grantAll(state) {
  const added = [];
  for (const key of WARDROBE_KEYS) if (grant(state, key)) added.push(key);
  return added;
}

/** The player has looked at these options: the creator drops their "new" dot. */
export function markSeen(state, keys) {
  state.wardrobe ??= emptyWardrobe();
  const seen = new Set(state.wardrobe.seen);
  let changed = false;
  for (const key of keys) if (isUnlocked(state, key) && OPTION_BY_KEY.has(key) && !seen.has(key)) { seen.add(key); changed = true; }
  if (changed) state.wardrobe.seen = WARDROBE_KEYS.filter(key => seen.has(key));
  return changed;
}

export const newCount = state => WARDROBE_KEYS.filter(key => isNew(state, key)).length;

const legendsCaught = state => FISH.filter(f => ["legend", "mythic"].includes(kindOf(f)) && state.discovered?.includes(f.id)).length;
const openProjects = PROJECTS.filter(p => !p.later);

/** Has the player met one unlock rule? */
export function ruleMet(state, rule) {
  if (!rule) return true;
  if (rule.all) return rule.all.every(r => ruleMet(state, r));
  if (rule.secret) return !!state.secretsFound?.includes(rule.secret);
  if (rule.project) return !!state.projects?.[rule.project]?.done;
  if (rule.projects === "all") return openProjects.every(p => state.projects?.[p.id]?.done);
  if (rule.milestone) return !!state.milestonesClaimed?.includes(rule.milestone);
  if (rule.milestones === "all") return MILESTONES.every(m => state.milestonesClaimed?.includes(m.id));
  if (rule.level) return levelOf(state.xp ?? 0) >= rule.level;
  if (rule.fish) return (state.discovered?.length ?? 0) >= (rule.fish === "all" ? FISH.length : rule.fish);
  if (rule.letters) return (state.letters?.length ?? 0) >= rule.letters;
  if (rule.legends) return legendsCaught(state) >= rule.legends;
  return false;
}

/** Grant everything the state has earned. Returns the keys that are new, for a toast. */
export function checkUnlocks(state) {
  const fresh = [];
  for (const { key, option } of LOCKED_OPTIONS) {
    if (!isUnlocked(state, key) && ruleMet(state, option.unlock) && grant(state, key)) fresh.push(key);
  }
  return fresh;
}

/** Every locked option the look wears is swapped for its body's default. Returns a new look. */
export function enforceLook(raw, state) {
  const look = sanitizeLook(raw);
  const base = defaultLook(look.hero);
  for (const { key, row } of LOCKED_OPTIONS) {
    if (look[row] === key.slice(row.length + 1) && !isUnlocked(state, key)) look[row] = base[row];
  }
  return look;
}

/** The names of fresh keys for a toast ("Miner's hat"). */
export const toastText = keys => {
  if (!keys.length) return "";
  const names = keys.map(optionTitle);
  return keys.length === 1 ? `New outfit: ${names[0]} (try it at the mirror)` : `${keys.length} new outfits at the mirror`;
};

/** The wardrobe key a board reward hands out, or null: kind is "secret", "milestone" or "project" (the three the home board and projects show). */
export const keyForReward = (kind, id) => (id == null ? null : LOCKED_OPTIONS.find(e => e.option.unlock[kind] === id)?.key ?? null);

/**
 * What a restoration project gives, as short lines for the Projects tab and the finish message: its own `gives` (access, places, finds)
 * plus what derives from the data, so the list cannot drift: the fish tied to its site and the outfit pieces it unlocks.
 */
export function projectRewards(id) {
  const project = PROJECT_BY_ID[id];
  if (!project) return [];
  const lines = [...(project.gives ?? [])];
  const fish = FISH.filter(f => f.pier === id).map(f => f.name);
  if (fish.length) lines.push(`New fish: ${fish.join(", ")}`);
  const outfits = LOCKED_OPTIONS.filter(e => e.option.unlock.project === id).map(e => e.option.name);
  if (outfits.length) lines.push(`New outfit: ${outfits.join(", ")} (at the mirror)`);
  return lines;
}

export const rowOf = key => ROW_BY_KEY.get(OPTION_BY_KEY.get(key)?.row) ?? null;
