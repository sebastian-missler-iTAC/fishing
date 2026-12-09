// Difficulty check with a competent-but-imperfect human model (slower and sloppier than balance-sim's bot).
// Plays hook, nibbles and the catch fight with the real rules (js/game/fishing.js) and reports success per
// location x gear x fight behaviour. Usage: node tools/fight-sim.mjs [fights per cell, default 400] [--behaviors] [--legends]
//   default       : fight win rate per location for top gear (no skills), top gear + Angler skills, and the
//                   stage-appropriate tier (the progression order, REFERENCE_TIER), each without and with skills
//   --behaviors   : the same at top gear without skills, split per behaviour (ink, jolt, kraken, boss ...)
//   --legends     : legends / myths / giants (fight only, giants without the harpoon round)
import { pathToFileURL } from "node:url";
import { FISH, FISH_BY_ID, GEAR, LOCATIONS } from "../js/game/content.js";
import { createState } from "../js/game/state.js";
import * as fishing from "../js/game/fishing.js";
import { createRng } from "../js/game/rng.js";
import { gearAt } from "./balance-sim.mjs";

const DT = 1000 / 60;
// The human: reaction 250-400 ms (per fight), tracking noise, and now and then a short lapse of attention.
// Every fight draws its own form of the day (reaction, tracking noise, lapse rate), so one cast can go much better or
// worse than the average, as with real players (a single fixed bot would make win rates a cliff).
export const HUMAN = { react: [220, 480], jitter: [0.02, 0.085], lapseChance: [0.1, 0.6], lapseMs: 380, nibbleStrike: 0.04, hookReact: [200, 460] };
export const TOP_TIER = GEAR.rod.length - 1;
export const SKILLS = { steady_hands: 3, iron_grip: 3, quick_reflexes: 2, strong_arm: 3 }; // the whole Angler branch

/** Stage-appropriate gear per location: the tier the progression sim has bought by the time the player settles in
 *  (the tier-2 set follows the sea permit within minutes; the trench gate asks for tier 3). */
export const STAGE_TIER = { lake: 0, forestLake: 0, river: 0, forestRiver: 1, mountainLake: 1, sea: 2, offshore: 2, trench: 3 };
export const stageTier = loc => STAGE_TIER[loc];

export function makeState(tier, skills = null) {
  const s = createState(1); s.gear = gearAt(tier); if (skills) s.skills = { ...skills }; return s;
}

/** One cast from the bite: nibbles, hook reaction, then the fight. Returns { hooked, won, broke, time }. */
export function playCast(state, location, speciesId, rarity, rng, human = HUMAN) {
  const stats = fishing.getStats(state, "day", "clear");
  const sp = FISH_BY_ID[speciesId];
  const harpoon = sp.harpoon; if (harpoon) delete sp.harpoon; // giants: the fight only
  try {
    const session = fishing.startCast(rng, location, "day", stats);
    session.encounter = { speciesId, rarity, sizeCm: sp.sizeCm[0], value: 1 };
    // Nibbles: a competent player rarely strikes at one (spooks the fish).
    for (let i = 0; i < session.nibbles.length; i++) if (rng.next() < human.nibbleStrike) return { hooked: false, won: false, broke: false, time: 0 };
    session.phase = "bite"; session.t = 0;
    const hookT = rng.range(...human.hookReact);
    if (hookT > session.hookWindowMs) return { hooked: false, won: false, broke: false, time: 0 };
    session.t = hookT;
    fishing.pressAction(session, rng, stats);
    return { hooked: true, ...fight(session, rng, stats, human) };
  } finally { if (harpoon) sp.harpoon = harpoon; }
}

function fight(session, rng, stats, human) {
  const REACT = rng.range(...human.react), JITTER = rng.range(...human.jitter), LAPSE = rng.range(...human.lapseChance);
  const history = [];
  let held = false, t = 0, lapse = 0, nextLapseCheck = 4;
  while (session.phase === "fight" && t < 240) {
    const f = session.fight;
    history.push({ fish: f.inkLeft > 0 ? null : f.fishPos });
    if (t >= nextLapseCheck) { nextLapseCheck += 4; if (rng.next() < LAPSE) lapse = human.lapseMs; }
    if (lapse > 0) lapse -= DT; // attention lapse: keeps the last input, tracks nothing
    else {
      const seen = history[Math.max(0, history.length - 1 - Math.round(REACT / DT))].fish ?? f.zonePos;
      const aim = seen + (rng.next() - 0.5) * JITTER * 2;
      const tf = f.tension / f.tensionLimit;
      const danger = f.jolt === "charge" || f.jolt === "zap" || (f.pulseLeft > 0 && f.inside && rng.next() < 0.5);
      held = !danger && tf < 0.8 && (aim > f.zonePos + 0.01 || (held && aim > f.zonePos - 0.01));
      if (tf > 0.92) held = false;
    }
    fishing.updateFishing(session, DT, { reelHeld: held }, rng, stats);
    t += DT / 1000;
  }
  return { won: session.outcome === "caught", broke: session.outcome === "broke", time: t };
}

const ordinary = f => !f.legendary && !f.giant && !f.weather && !f.bait && !f.pier;

/** Fight win / full-cast rate over `pool` (rarity rolled per the location's weights). */
export function rate(state, location, pool, n, seed = 777) {
  const rng = createRng(seed);
  let hooked = 0, won = 0, broke = 0, time = 0;
  for (let i = 0; i < n; i++) {
    const sp = pool[i % pool.length];
    const rarity = sp.legendary ? "legendary" : fishing.rollRarity(rng, location);
    const r = playCast(state, location, sp.id, rarity, rng);
    hooked += r.hooked; won += r.won; broke += r.broke; time += r.time;
  }
  return { fight: hooked ? won / hooked : 0, cast: won / n, hook: hooked / n, broke: broke / n, time: hooked ? time / hooked : 0 };
}
const pct = v => `${(v * 100).toFixed(0)}%`.padStart(4);

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const N = Number(process.argv.find((a, i) => i > 1 && /^\d+$/.test(a)) ?? 400);
  const locs = LOCATIONS.filter(l => l !== "mine");
  if (process.argv.includes("--behaviors")) {
    console.log(`fight win % at top gear (T${TOP_TIER}), no skills, per behaviour (n=${N} per cell)`);
    for (const loc of locs) {
      const by = {};
      for (const f of FISH.filter(f => f.location === loc && ordinary(f))) (by[f.behavior] ??= []).push(f);
      const cells = Object.entries(by).map(([b, pool]) => `${b} ${pct(rate(makeState(TOP_TIER), loc, pool, N).fight)}`);
      console.log(loc.padEnd(13), cells.join("  "));
    }
  } else if (process.argv.includes("--legends")) {
    console.log(`legends, myths and giants (fight only), top gear no skills / the gear the hunt asks for (n=${N})`);
    for (const loc of locs) {
      const pool = FISH.filter(f => f.location === loc && (f.legendary || f.giant));
      if (!pool.length) continue;
      const a = rate(makeState(TOP_TIER), loc, pool, N);
      // Minimum gear: per species, the tiers its hunt asks for (giants: the trench gate).
      let w = 0, tm = 0;
      for (const sp of pool) {
        const st = makeState(0); for (const [slot, tier] of Object.entries(sp.hunt?.gear ?? { rod: 3, reel: 3, line: 3 })) st.gear[slot] = tier;
        const r = rate(st, loc, [sp], Math.ceil(N / pool.length)); w += r.fight; tm += r.time;
      }
      console.log(loc.padEnd(13), `top ${pct(a.fight)} (${a.time.toFixed(0)}s)   min gear ${pct(w / pool.length)} (${(tm / pool.length).toFixed(0)}s)  [${pool.length} species]`);
    }
  } else {
    console.log(`ordinary fish, human model (react ${HUMAN.react.join("-")} ms): fight win% [full cast incl. hook and nibbles] avg fight s (n=${N})`);
    console.log("location       top, no skills          top + skills            stage, no skills        stage + skills");
    for (const loc of locs) {
      const pool = FISH.filter(f => f.location === loc && ordinary(f));
      const st = stageTier(loc);
      const cells = [[TOP_TIER, null], [TOP_TIER, SKILLS], [st, null], [st, SKILLS]].map(([t, s]) => {
        const r = rate(makeState(t, s), loc, pool, N);
        return `${pct(r.fight)} [${pct(r.cast)}] ${r.time.toFixed(0).padStart(2)}s`.padEnd(24);
      });
      console.log(loc.padEnd(14), cells.join(" "), ` (stage T${st})`);
    }
  }
}
