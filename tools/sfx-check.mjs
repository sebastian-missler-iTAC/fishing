// Footstep check (js/audio/steps.js, js/audio/sfx.js): renders every step variant of every surface offline (tools/sfx-render.mjs plays
// the same voice lists the game gives to Web Audio) and asserts level, duration, spectrum, attack, DC and variety, then prints a table.
//   - peak <= PEAK_LIMIT_DB at the speakers with the default sliders (bus gain, master, limiter stage from js/audio/audio.js);
//   - no NaN, no DC, a fade-in of >= 2 ms (no click), 60-140 ms long (the cave echo up to 200), no bright 2-5 kHz burst;
//   - the variants of a surface differ, a step never repeats the last variant, the feet alternate, pitch and gain jitter stay inside +-8% / +-10%;
//   - sneaking is quieter than walking, slower is not louder, the master FOOTSTEP_LEVEL scales the peak;
//   - steps are no louder than the interface ticks (0.04).
// Usage: node tools/sfx-check.mjs
import { readFileSync } from "node:fs";
import { createStepper, stepVoices, STEP_SURFACES, STEP_VARIANTS } from "../js/audio/steps.js";
import { FOOTSTEP_LEVEL } from "../js/audio/sfx.js";
import { renderVoices, measure, seeded } from "./sfx-render.mjs";

let failures = 0;
const fail = (what, detail) => { failures++; console.log(`FAIL  ${what}${detail ? `: ${detail}` : ""}`); };
const ok = (cond, what, detail) => { if (!cond) fail(what, detail); };

// The output gain at the default sliders, read from audio.js so the check follows the mapping: p^2 * VOLUME_RANGE * BUS_TRIM,
// then the master (0.9) and the limiter stage's make-up compensation (0.77).
const src = readFileSync(new URL("../js/audio/audio.js", import.meta.url), "utf8");
const num = (re, what) => { const m = src.match(re); if (!m) throw new Error(`audio.js: ${what} not found`); return Number(m[1]); };
const RANGE = num(/const VOLUME_RANGE = ([\d.]+)/, "VOLUME_RANGE");
const TRIM = num(/const BUS_TRIM = \{[^}]*sfx: ([\d.]+)/, "BUS_TRIM.sfx");
const DEFAULT = num(/const DEFAULT_PREFS = \{[^}]*sfx: ([\d.]+)/, "DEFAULT_PREFS.sfx");
const MASTER = num(/const master = gain\(([\d.]+)/, "master gain"), LIMITER_OUT = num(/const limiterOut = gain\(([\d.]+)/, "limiter output gain");
const GAIN = DEFAULT * DEFAULT * RANGE * TRIM * MASTER * LIMITER_OUT;
const PEAK_LIMIT_DB = -24, CAVE = "cave";
console.log(`default sfx slider ${DEFAULT} -> chain gain ${GAIN.toFixed(2)} (${(20 * Math.log10(GAIN)).toFixed(1)} dB); FOOTSTEP_LEVEL ${FOOTSTEP_LEVEL}`);

const fixedRand = () => { const r = seeded(99); return r; };
const render = (surface, o = {}) => renderVoices(stepVoices(surface, { level: FOOTSTEP_LEVEL, rand: fixedRand(), ...o }), 0.5, seeded(7));
const pad = (s, n) => String(s).padEnd(n);
console.log(`\n${pad("surface", 8)} ${pad("var", 4)} ${pad("peak dBFS", 10)} ${pad("rms dBFS", 9)} ${pad("centroid Hz", 12)} ${pad("2-5k share", 11)} ${pad("ms", 5)} attack ms`);

const worst = { peak: -999 };
for (const surface of STEP_SURFACES) {
  const waves = [];
  for (let variant = 0; variant < STEP_VARIANTS; variant++) {
    const w = render(surface, { variant, foot: variant % 2 ? 1 : -1 });
    waves.push(w);
    const m = measure(w, GAIN);
    console.log(`${pad(surface, 8)} ${pad(variant, 4)} ${pad(m.peakDb.toFixed(1), 10)} ${pad(m.rmsDb.toFixed(1), 9)} ${pad(m.centroid.toFixed(0), 12)} ${pad((m.highShare * 100).toFixed(1) + "%", 11)} ${pad(m.durationMs, 5)} ${m.attackMs.toFixed(1)}`);
    const tag = `${surface}#${variant}`;
    ok(m.finite, `${tag}: no NaN`);
    ok(m.peakDb <= PEAK_LIMIT_DB, `${tag}: peak <= ${PEAK_LIMIT_DB} dBFS`, m.peakDb.toFixed(1));
    ok(m.peakDb >= -45, `${tag}: still audible (peak >= -45 dBFS)`, m.peakDb.toFixed(1));
    worst.peak = Math.max(worst.peak, m.peakDb);
    ok(m.dcRatio < 0.02, `${tag}: no DC offset`, m.dcRatio.toFixed(3));
    ok(m.durationMs >= 60 && m.durationMs <= (surface === CAVE ? 200 : 140), `${tag}: duration 60-140 ms`, `${m.durationMs} ms`);
    ok(m.highShare < 0.03, `${tag}: no bright 2-5 kHz burst`, `${(m.highShare * 100).toFixed(1)}%`);
    ok(m.centroid > 90 && m.centroid < 1100, `${tag}: soft low-mid centroid (90-1100 Hz)`, `${m.centroid.toFixed(0)} Hz`);
    ok(m.lowShare > 0.5, `${tag}: a thump below 600 Hz carries the body`, `${(m.lowShare * 100).toFixed(0)}%`);
    ok(m.attackMs >= 2 && m.earlyRatio < 0.25 && m.firstSample < 0.02, `${tag}: soft fade-in (>= 2 ms, no click)`, `attack ${m.attackMs.toFixed(1)} ms, first 2 ms ${(m.earlyRatio * 100).toFixed(0)}% of peak`);
  }
  // Variants really differ (same noise seed, so only the recipe changes).
  for (let a = 0; a < waves.length; a++) for (let b = a + 1; b < waves.length; b++) {
    let d = 0, e = 0; for (let i = 0; i < waves[a].L.length; i++) { d += (waves[a].L[i] - waves[b].L[i]) ** 2; e += waves[a].L[i] ** 2; }
    ok(Math.sqrt(d / Math.max(e, 1e-12)) > 0.3, `${surface}: variants ${a} and ${b} differ`, (Math.sqrt(d / e)).toFixed(2));
  }
}

// Levels by walker state: sneaking and slow walking are quieter, the master scale works.
const peakOfStep = o => measure(render("grass", o), GAIN).peakDb;
const walk = peakOfStep({}), sneak = peakOfStep({ sneak: true, speed: 0.55 }), slow = peakOfStep({ speed: 0.5 });
console.log(`\ngrass peak: walk ${walk.toFixed(1)} dBFS, slow ${slow.toFixed(1)}, hunting sneak ${sneak.toFixed(1)}`);
ok(sneak < walk - 4, "sneaking is at least 4 dB quieter", `${sneak.toFixed(1)} vs ${walk.toFixed(1)}`);
ok(slow < walk, "a slower pace is not louder");
const half = measure(render("grass", { level: FOOTSTEP_LEVEL * 0.5 }), GAIN).peakDb;
ok(Math.abs((walk - half) - 6.02) < 1.2, "the footsteps master level scales the peak", `${(walk - half).toFixed(2)} dB`);

// Stepper: no repeated variant, alternating feet, jitter bounds.
const st = createStepper(seeded(5)); let prev = -1, foot = 0, repeats = 0, feetOk = true;
const seen = new Set();
for (let i = 0; i < 400; i++) { const s = st.next("stone"); if (s.variant === prev) repeats++; if (foot && s.foot === foot) feetOk = false; prev = s.variant; foot = s.foot; seen.add(s.variant); }
ok(repeats === 0, "never the same variant twice in a row", String(repeats));
ok(feetOk, "left and right feet alternate");
ok(seen.size === STEP_VARIANTS, "every variant is used");
const jr = seeded(3); let fmin = 9, fmax = 0, gmin = 9, gmax = 0;
for (let i = 0; i < 400; i++) { const v = stepVoices("stone", { variant: 0, foot: 1, rand: jr, level: 1 })[0]; fmin = Math.min(fmin, v.freq / 165); fmax = Math.max(fmax, v.freq / 165); gmin = Math.min(gmin, v.peak / 0.017); gmax = Math.max(gmax, v.peak / 0.017); }
console.log(`pitch jitter ${fmin.toFixed(3)}..${fmax.toFixed(3)} (foot +2.5%), gain jitter ${gmin.toFixed(3)}..${gmax.toFixed(3)} of the nominal`);
ok(fmin >= 0.92 * 1.025 - 1e-6 && fmax <= 1.08 * 1.025 + 1e-6 && fmax / fmin > 1.1, "pitch jitter is +-8% (spread > 10%)");
ok(gmin >= 0.9 * (0.72 + 0.28) - 1e-6 && gmax <= 1.1 + 1e-6 && gmax / gmin > 1.15, "gain jitter is +-10%");

// Steps are background texture: below the ordinary effects (hover 0.03, ui 0.04, click 0.12 bus-input peaks, see audio.js).
const QUIETEST_EFFECT = 0.04;
let maxRaw = 0; for (const s of STEP_SURFACES) for (let v = 0; v < STEP_VARIANTS; v++) maxRaw = Math.max(maxRaw, measure(render(s, { variant: v }), 1).peakRaw);
console.log(`loudest step before the bus ${maxRaw.toFixed(4)} (hover 0.03, ui 0.04); at the speakers ${worst.peak.toFixed(1)} dBFS`);
ok(maxRaw <= QUIETEST_EFFECT, "steps are no louder than the interface ticks (0.04)", maxRaw.toFixed(4));

console.log(failures ? `\n${failures} failure(s)` : "\nsfx-check OK");
process.exit(failures ? 1 : 0);
