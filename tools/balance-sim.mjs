// Balance check: a human-like bot plays the real catch minigame (js/game/fishing.js) and reports win rates
// per location, gear tier and rarity. Usage: node tools/balance-sim.mjs [fights per cell]
import { pathToFileURL } from "node:url";
import { FISH, GEAR, LOCATIONS } from "../js/game/content.js";
import { createState } from "../js/game/state.js";
import * as fishing from "../js/game/fishing.js";
import { createRng } from "../js/game/rng.js";

const N = Number(process.argv[2] ?? 300);
const DT = 1000 / 60;

/** One fight from the hook on. The bot sees the fish REACT ms late, aims with some noise and minds the tension. */
function playFight(state, location, speciesId, rarity, rng, skill = 1) {
  const stats = fishing.getStats(state, "day", "clear");
  const sp = FISH.find(f => f.id === speciesId);
  const session = { phase: "bite", t: 0, mode: "rod", location, bucket: "day", perfectMs: stats.perfectMs, hookQuality: null,
    encounter: { speciesId, rarity, sizeCm: sp.sizeCm[0], value: 1 } };
  session.t = rng.range(120, 450); // a human hooks in ~120-450 ms: sometimes perfect
  fishing.pressAction(session, rng, stats);
  const history = [];
  const REACT = 220 / skill, JITTER = 0.03 / skill;
  let held = false, t = 0;
  while (session.phase === "fight" && t < 180) {
    const f = session.fight;
    history.push({ fish: f.inkLeft > 0 ? null : f.fishPos });
    const seen = history[Math.max(0, history.length - 1 - Math.round(REACT / DT))].fish ?? f.zonePos;
    const aim = seen + (rng.next() - 0.5) * JITTER * 2;
    const tf = f.tension / f.tensionLimit;
    const danger = f.jolt === "charge" || f.jolt === "zap" || (f.pulseLeft > 0 && f.inside && rng.next() < 0.5);
    // Hold to rise toward the fish, release to fall; ease off near the tension limit.
    held = !danger && tf < 0.8 && (aim > f.zonePos + 0.01 || (held && aim > f.zonePos - 0.01));
    if (tf > 0.92) held = false;
    fishing.updateFishing(session, DT, { reelHeld: held }, rng, stats);
    if (session.fight && !Number.isFinite(session.fight.progress + session.fight.tension)) throw new Error(`NaN in the fight (${location}, ${speciesId})`);
    t += DT / 1000;
  }
  return { won: session.outcome === "caught", broke: session.outcome === "broke", time: t };
}

export function winRate(state, location, { rarity = null, n = N, skill = 1, special = false, pier = false } = {}) {
  const rng = createRng(12345);
  const pool = FISH.filter(f => f.location === location && !f.legendary && !f.giant && !f.weather && !f.bait && !!f.pier === pier && (pier || !!f.special === special));
  let wins = 0, time = 0, broke = 0;
  for (let i = 0; i < n; i++) {
    const sp = pool[i % pool.length];
    const r = rarity ?? fishing.rollRarity(rng, location);
    const res = playFight(state, location, sp.id, special && r === "legendary" ? "rare" : r, rng, skill);
    wins += res.won; time += res.time; broke += res.broke;
  }
  return { win: wins / n, time: time / n, broke: broke / n };
}

// Reference tackle for the open-world comparison. New waters will get actual access rules with the map.
export const REFERENCE_TIER = { lake: 0, forestLake: 0, river: 0, forestRiver: 1, mountainLake: 1, mine: 1, sea: 1, offshore: 2, trench: 3 };
export const gearAt = t => ({ rod: Math.min(t, GEAR.rod.length - 1), reel: Math.min(t, GEAR.reel.length - 1), line: Math.min(t, GEAR.line.length - 1) });
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const tiers = GEAR.rod.length;
  console.log(`win% (avg fight s) — rows: location, columns: gear tier 0..${tiers - 1} (all slots)`);
  for (const loc of LOCATIONS) {
    const row = [];
    for (let t = 0; t < tiers; t++) {
      const s = createState(1); s.gear = gearAt(t);
      const r = winRate(s, loc);
      row.push(`${(r.win * 100).toFixed(0).padStart(3)}% ${(r.broke * 100).toFixed(0).padStart(2)}b (${r.time.toFixed(0)}s)`);
    }
    console.log(loc.padEnd(13), row.join("  "));
  }
  console.log("\nodd catches (rare), one tier above the reference tackle:");
  for (const loc of LOCATIONS.filter(l => l !== "mine")) { // the mine lake has no odd catches
    const state = createState(1);
    state.gear = gearAt(REFERENCE_TIER[loc] + 1);
    const result = winRate(state, loc, { special: true, rarity: "rare" });
    console.log(loc.padEnd(13), `${(result.win * 100).toFixed(0)}% (${result.time.toFixed(1)}s)`);
  }

  console.log("\nForest Lake pier fish (all three species, any rarity), reference tackle / one tier above:");
  for (const t of [REFERENCE_TIER.forestLake, REFERENCE_TIER.forestLake + 1]) {
    const state = createState(1); state.gear = gearAt(t);
    const r = winRate(state, "forestLake", { pier: true });
    console.log(`T${t}`.padEnd(13), `${(r.win * 100).toFixed(0)}% (${r.time.toFixed(1)}s)`);
  }

  console.log("\nLighthouse fish (lit water at the Sea Shore, all three species, any rarity), reference tackle / one tier above:");
  for (const t of [REFERENCE_TIER.sea, REFERENCE_TIER.sea + 1]) {
    const state = createState(1); state.gear = gearAt(t);
    const r = winRate(state, "sea", { pier: true });
    console.log(`T${t}`.padEnd(13), `${(r.win * 100).toFixed(0)}% (${r.time.toFixed(1)}s)`);
  }

  console.log("\nwith Angler skills (Steady Hands 2, Iron Grip 1, Strong Arm 2), reference tier / one tier above:");
  for (const loc of LOCATIONS) {
    const tier = REFERENCE_TIER[loc];
    const out = [tier, tier + 1].map(t => {
      const s = createState(1); s.gear = gearAt(t); s.skills = { steady_hands: 2, iron_grip: 1, strong_arm: 2 };
      const r = winRate(s, loc); return `T${t} ${(r.win * 100).toFixed(0)}% (${r.time.toFixed(0)}s)`;
    });
    console.log(loc.padEnd(13), out.join("  "));
  }
}
