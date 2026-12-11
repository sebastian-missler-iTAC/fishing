// Footstep recipes: pure data, no Web Audio. `stepVoices(surface, ...)` returns the voices of one footstep as plain objects
// ({ kind: "tone" | "noise", ... } with the same options as tone() / noise() in audio.js); js/audio/sfx.js plays them and
// tools/sfx-check.mjs renders the very same list offline (a small DSP reimplementation) to measure level, spectrum and timing.
//
// Character of a step: a soft low-mid thump (a sine, 80-250 Hz, with a short downward glide) plus a short texture band
// (mostly below 1.5 kHz, never a bright burst). Every voice fades in over 4+ ms (no clicks) and out exponentially.
// Per surface there are 3 variants (a different thump pitch, texture band and decay); a step never repeats the previous
// variant, the feet alternate (pan and a hair of pitch), and pitch (+-8%) and gain (+-10%) jitter on top.
// Levels: `peak` values are bus-input peaks; at the default sliders the bus, master and limiter stage multiply them by about 1.5
// (see tools/sfx-check.mjs), so the loudest recipe peaks near -26 dBFS at the speakers.

const LENGTH = 1.5; // the decays in the recipes are the body of a step; this stretches them so a step lasts 60-140 ms

// One recipe is a list of voices; `f` scales frequencies (variant pitch), `n` the noise bands, `d` the decays, `g` the gain.
const T = (freq, peak, decay, o = {}) => ({ kind: "tone", type: "sine", freq, glide: freq * 0.72, peak, attack: 0.004, decay, ...o });
const N = (type, freq, peak, decay, o = {}) => ({ kind: "noise", type, freq, q: 0.6, peak, attack: 0.008, decay, buffer: "white", ...o });

/** Per-surface voices at variant 0 scale; the variants below tweak them. */
const RECIPES = {
  // Soft swish (high-cut) over a low thud.
  grass: [T(125, 0.017, 0.075), N("lowpass", 1200, 0.014, 0.08, { attack: 0.014 })],
  // Dull thud, a pinch of grit.
  path: [T(150, 0.019, 0.08), N("bandpass", 1000, 0.008, 0.04, { q: 0.8, attack: 0.006 })],
  // Muffled crunch: a long soft low-passed rustle in two small pulses.
  sand: [T(105, 0.013, 0.07), N("lowpass", 750, 0.030, 0.085, { attack: 0.018 }), N("lowpass", 600, 0.017, 0.05, { attack: 0.014, at: 0.035 })],
  // Short tick plus body, a bit brighter but still low-passed.
  stone: [T(165, 0.017, 0.07), T(250, 0.007, 0.045), N("bandpass", 1300, 0.010, 0.03, { q: 1.1, attack: 0.005 })],
  // Hollow knock with a resonant body around 200 Hz.
  wood: [T(205, 0.022, 0.085, { glide: 165 }), T(410, 0.005, 0.05, { glide: 350 }), N("bandpass", 650, 0.010, 0.055, { q: 2.2, attack: 0.007 })],
  // A house floor: the same knock, duller and quieter.
  floor: [T(170, 0.016, 0.075, { glide: 140 }), T(340, 0.003, 0.045, { glide: 290 }), N("bandpass", 560, 0.007, 0.05, { q: 1.6, attack: 0.008 })],
  // Gentle splash while wading.
  water: [T(100, 0.012, 0.07), N("lowpass", 850, 0.019, 0.10, { attack: 0.02, sweep: 420 }), N("bandpass", 520, 0.011, 0.075, { q: 0.9, attack: 0.02, at: 0.02 })],
  // The mine: a stone tick with one soft, dark echo.
  cave: [T(150, 0.014, 0.065), N("bandpass", 1200, 0.009, 0.03, { q: 1.1, attack: 0.005 }),
    T(150, 0.005, 0.06, { at: 0.075, glide: 115 }), N("lowpass", 800, 0.004, 0.05, { attack: 0.01, at: 0.075 })],
};
// Three variants per surface: pitch (f), noise band (n), decay (d) and gain (g) multipliers.
const VARIANTS = [
  { f: 1.0, n: 1.0, d: 1.0, g: 1.0 },
  { f: 0.87, n: 0.8, d: 1.2, g: 1.05 },
  { f: 1.13, n: 1.2, d: 0.85, g: 0.95 },
];
export const STEP_SURFACES = Object.keys(RECIPES);
export const STEP_VARIANTS = VARIANTS.length;

/**
 * Voices of one footstep. `opts`: variant (0-2), foot (-1 left, +1 right), level (master footsteps scale),
 * speed (1 = walking pace, hunting sneak is about 0.55), sneak (quieter, softer), rand (() => 0..1 for the jitter).
 */
export function stepVoices(surface, { variant = 0, foot = 1, level = 1, speed = 1, sneak = false, rand = Math.random } = {}) {
  const recipe = RECIPES[surface] ?? RECIPES.grass, v = VARIANTS[variant % VARIANTS.length];
  const jitter = (a, b) => a + rand() * (b - a);
  const pitch = v.f * jitter(0.92, 1.08) * (1 + 0.025 * foot) * (sneak ? 0.95 : 1);
  const noiseBand = v.n * jitter(0.92, 1.08) * (sneak ? 0.85 : 1);
  const gain = level * v.g * jitter(0.9, 1.1) * (0.72 + 0.28 * Math.min(1.3, Math.max(0.3, speed))) * (sneak ? 0.5 : 1);
  const pan = 0.1 * foot;
  return recipe.map(r => {
    const { at = 0, ...o } = r;
    if (o.kind === "tone") return { ...o, t: at, freq: o.freq * pitch, glide: o.glide * pitch, peak: o.peak * gain, decay: o.decay * v.d * LENGTH, pan };
    return { ...o, t: at, freq: o.freq * noiseBand, sweep: o.sweep ? o.sweep * noiseBand : null, peak: o.peak * gain * (sneak ? 0.75 : 1), decay: o.decay * v.d * LENGTH, pan };
  });
}

/** Keeps the foot and the last variant of a walker: `next(surface, opts)` returns { voices, variant, foot } for the next step. */
export function createStepper(rand = Math.random) {
  let foot = -1, last = -1;
  return {
    next(surface, opts = {}) {
      foot = -foot;
      let variant;
      if (last < 0) variant = Math.floor(rand() * VARIANTS.length);
      else { variant = Math.floor(rand() * (VARIANTS.length - 1)); if (variant >= last) variant++; } // never the previous variant
      last = variant;
      return { voices: stepVoices(surface, { ...opts, variant, foot, rand }), variant, foot };
    },
  };
}
