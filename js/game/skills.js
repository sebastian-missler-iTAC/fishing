// Leveling (XP -> level -> skill points) and the skill tree, on plain state. No DOM.
import {
  LEVEL_CAP, SKILL_BONUS_EVERY, SKILL_BONUS_LATE_FROM, LEVEL_XP, LOCATION_XP, KIND_XP, RARITY_XP, XP_FIRST_CATCH, XP_PERFECT_HOOK, RESPEC_FEE_PER_LEVEL, TIER_POINTS,
  SKILLS, SKILLS_BY_ID, SKILL_BRANCHES, kindOf,
} from "./content.js";

/** XP from `level` to the next one: the quadratic base, stretched above LEVEL_XP.stretchFrom (the long game: the cap lands around 28 h). */
export const xpToNext = level => {
  const base = LEVEL_XP.base + LEVEL_XP.perLevel * (level - 1) + LEVEL_XP.perLevelSq * (level - 1) ** 2;
  const ramp = Math.min(1, Math.max(0, (level - LEVEL_XP.stretchFrom) / LEVEL_XP.stretchSpan));
  return Math.round(base * (1 + LEVEL_XP.stretchMax * ramp));
};

/** Level progress for a total XP amount: { level, into, needed, maxed }. */
export function levelInfo(xp) {
  let level = 1, rest = Math.max(0, Math.floor(xp));
  while (level < LEVEL_CAP && rest >= xpToNext(level)) { rest -= xpToNext(level); level++; }
  const maxed = level >= LEVEL_CAP;
  return { level, into: maxed ? 0 : rest, needed: maxed ? 0 : xpToNext(level), maxed };
}
export const levelOf = xp => levelInfo(xp).level;

export const rankOf = (state, id) => state.skills[id] ?? 0;
/** One point per level gained, a bonus point on every SKILL_BONUS_EVERY-th level and a second point per level from SKILL_BONUS_LATE_FROM on. */
export const pointsAtLevel = level => Math.max(0, level - 1) + Math.floor(level / SKILL_BONUS_EVERY) + Math.max(0, level - SKILL_BONUS_LATE_FROM + 1);
export const pointsAllRanks = SKILLS.reduce((n, s) => n + s.max, 0);
export const pointsTotal = xp => pointsAtLevel(levelOf(xp));
const spentIn = (skills, branch) => SKILLS.reduce((n, s) => n + (!branch || s.branch === branch ? skills[s.id] ?? 0 : 0), 0);
export const pointsSpent = (state, branch) => spentIn(state.skills, branch);
export const pointsFree = state => pointsTotal(state.xp) - pointsSpent(state);
/** A branch can be learned: always, except the Hunter branch, which opens with the first weapon from Hugo. */
export const branchOpen = (state, branch) => !SKILL_BRANCHES.find(b => b.id === branch)?.needsWeapon || (state.weapons?.length ?? 0) > 0;
export const tierOpen = (state, branch, tier) => branchOpen(state, branch) && pointsSpent(state, branch) >= TIER_POINTS[tier];

export function canLearn(state, id) {
  const s = SKILLS_BY_ID[id];
  return !!s && pointsFree(state) > 0 && rankOf(state, id) < s.max && tierOpen(state, s.branch, s.tier);
}

export function learn(state, id) {
  if (!canLearn(state, id)) return false;
  state.skills[id] = rankOf(state, id) + 1;
  return true;
}

export const respecCost = state => RESPEC_FEE_PER_LEVEL * levelOf(state.xp);

/** Refund every skill point for a coin fee. */
export function respec(state) {
  const cost = respecCost(state);
  if (pointsSpent(state) === 0 || state.coins < cost) return false;
  state.coins -= cost;
  state.skills = {};
  return true;
}

/** Add XP; returns how many levels were gained. */
export function addXp(state, amount) {
  const before = levelOf(state.xp);
  state.xp = Math.max(0, Math.floor(state.xp + amount));
  return levelOf(state.xp) - before;
}

export const normalizedSize = (species, sizeCm) => Math.min(1, Math.max(0, (sizeCm - species.sizeCm[0]) / (species.sizeCm[1] - species.sizeCm[0])));
const twilight = bucket => bucket === "dawn" || bucket === "night";

/** Aggregated skill effects. bucket (time of day) matters for Twilight Angler. */
export function skillEffects(state, bucket) {
  const r = id => rankOf(state, id);
  const tw = r("twilight_angler") > 0 && twilight(bucket);
  return {
    zoneWidthBonus: r("steady_hands") * 0.01,
    tensionGrowthMult: 1 - r("iron_grip") * 0.07,
    tensionRecoveryMult: 1 + r("iron_grip") * 0.07,
    hookWindowBonusMs: r("quick_reflexes") * 150,
    perfectBonusMs: r("quick_reflexes") * 60,
    progressMult: 1 + r("strong_arm") * 0.05,
    secondWind: r("second_wind") > 0,
    fishFinder: r("fish_finder") > 0,
    biteWaitMult: 1 - r("patience") * 0.2,
    rareWeightMult: 1 + r("keen_eye") * 0.15 + (tw ? 0.3 : 0),
    xpMult: tw ? 1.3 : 1,
    huntChanceMult: r("legend_seeker") ? 2 : 1,
    sellBonus: r("haggler") * 0.12,
    bagBonus: r("extra_pockets") * 3,
    fishCourier: r("fish_courier") > 0,
    orderMult: 1 + r("good_neighbour") * 0.25,
    trophyHunter: r("trophy_hunter") > 0,
    aimSpeed: 1 + r("steady_aim") * 0.2, // multiplies how fast the aiming circle tightens
    noticeMult: 1 - r("light_step") * 0.12,
    vitalMult: 1 + r("clean_shot") * 0.15,
    gameBonus: r("game_dealer") * 0.15,
    reloadMult: 1 - r("quick_nock") * 0.12,
    scentMult: 1 - r("wind_reader") * 0.2,
    lampMult: r("lamp_bearer") ? 0.5 : 1, // multiplies how much the flashlight raises the alert radius
    bigKillBonus: r("deadeye") * 0.1,
    patienceMult: 1 + r("cave_calm") * 0.4,
    harpoonSpare: r("harpoon_hand"),
    streakMult: 1 + r("hot_streak") * 0.5,
    baitSaveChance: r("bait_saver") * 0.12,
    coolerBonus: r("cooler_master") * 5,
    cellarBonus: r("cellar_keeper") * 6,
  };
}

/**
 * XP for one catch (before skill multipliers when mult is omitted): the place's XP, times rarity, kind
 * (odd catches, giants, legends, myths) and up to +50% for size. Legends count as Common: their kind pays.
 */
export function catchXp(species, rarity, sizeCm, { first = false, perfect = false, mult = 1 } = {}) {
  const kind = kindOf(species);
  const rarityXp = species.legendary ? 1 : RARITY_XP[rarity];
  const base = Math.round(LOCATION_XP[species.location] * KIND_XP[kind] * rarityXp * (1 + normalizedSize(species, sizeCm) * 0.5));
  return Math.round((base + (first ? XP_FIRST_CATCH : 0) + (perfect ? XP_PERFECT_HOOK : 0)) * mult);
}

/** Clean saved skills: known ids (a removed skill is dropped, and since points derive from XP its points are refunded), integer ranks clamped to max; reset all if points or tier rules are broken. */
export function sanitizeSkills(raw, xp) {
  const skills = {};
  if (!raw || typeof raw !== "object") return skills;
  for (const s of SKILLS) {
    const v = raw[s.id];
    if (typeof v === "number" && Number.isFinite(v) && v >= 1) skills[s.id] = Math.min(s.max, Math.floor(v));
  }
  if (spentIn(skills) > pointsTotal(xp)) return {};
  // A skill's tier must be open from the points spent in lower tiers of its branch.
  for (const s of SKILLS) {
    if (!skills[s.id] || s.tier === 0) continue;
    const below = SKILLS.reduce((n, o) => n + (o.branch === s.branch && o.tier < s.tier ? skills[o.id] ?? 0 : 0), 0);
    if (below < TIER_POINTS[s.tier]) return {};
  }
  return skills;
}

export const branchOf = id => SKILL_BRANCHES.find(b => b.id === id);
