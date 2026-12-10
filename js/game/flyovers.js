// Ambient fly-overs: rare decorative events that cross the screen (a flock of birds, a balloon, fireflies ...). Pure rules, no DOM:
// which events fit a moment (time of day, weather, area, place) and when the next one is due. The drawing is js/render/flyovers.js.
// They never touch gameplay. Nothing happens in the Old Mine, at home, in the trench or while the player is busy (the renderer pauses).

export const MAX_ACTIVE = 2; // at most two events on screen at once
export const GAP_MIN = 40, GAP_MAX = 120; // seconds of play between events
export const FIRST_GAP = [18, 45]; // the first event of a session comes sooner
export const RETRY_GAP = 8; // nothing fits right now: look again soon, without spending the long gap
export const SURPRISE_CHANCE = 1 / 6;

const ALL = ["dawn", "day", "dusk", "night"];
const LIGHT = ["dawn", "day", "dusk"];
const CALM = ["clear"]; // calm weather only
const GREEN = ["meadow", "forest", "village", "river"]; // biomes with grass and trees
const FRESH = ["pond", "lake", "river"]; // water kinds of inland water

/**
 * The events. `layer` is the depth (far / mid / near: slower, smaller and fainter further away), `dur` the seconds an event stays
 * on screen. A missing `biomes` / `water` means anywhere; `water` is the kind of water near the player (see `waterNear`).
 */
export const FLYOVERS = [
  // Day and light
  { id: "birdFlock", layer: "far", buckets: ["dawn", "day"], weather: ["clear", "fog"], weight: 3, dur: [26, 36] },
  { id: "birdGlide", layer: "near", buckets: ["dawn", "day"], weather: CALM, weight: 2, dur: [5, 7] },
  { id: "balloon", layer: "far", buckets: ["day"], weather: CALM, biomes: GREEN.concat("mountain", "beach"), weight: 1.2, dur: [60, 80] },
  { id: "cloudShadow", layer: "far", buckets: ["day"], weather: CALM, weight: 2, dur: [40, 56] },
  { id: "seeds", layer: "mid", buckets: ["dawn", "day"], weather: CALM, biomes: GREEN, weight: 2, dur: [16, 22] },
  { id: "butterflies", layer: "near", buckets: ["day"], weather: CALM, biomes: GREEN, weight: 2, dur: [12, 16] },
  { id: "dragonflies", layer: "near", buckets: ["day"], weather: CALM, water: FRESH, weight: 3, dur: [9, 12] },
  // Dawn and dusk
  { id: "geese", layer: "mid", buckets: ["dawn", "dusk"], weather: CALM, weight: 3, dur: [20, 28] },
  { id: "swallows", layer: "mid", buckets: ["dawn", "dusk"], weather: CALM, weight: 2, dur: [8, 11] },
  { id: "bats", layer: "mid", buckets: ["dusk"], weather: CALM, weight: 3, dur: [9, 13] },
  { id: "lightShafts", layer: "far", buckets: ["dawn", "dusk"], weather: ["clear", "fog"], weight: 2, dur: [30, 42] },
  // Night
  { id: "fireflies", layer: "near", buckets: ["night"], weather: CALM, biomes: GREEN.concat("mountain"), weight: 4, dur: [20, 28] },
  { id: "shootingStar", layer: "far", buckets: ["night"], weather: CALM, weight: 1, dur: [1.4, 1.8] },
  { id: "owl", layer: "near", buckets: ["night"], weather: ["clear", "fog"], biomes: ["forest", "meadow", "village", "mountain"], weight: 2, dur: [8, 11] },
  // Weather
  { id: "fogWisps", layer: "mid", buckets: ALL, weather: ["fog"], weight: 4, dur: [30, 44] },
  { id: "windLeaves", layer: "mid", buckets: LIGHT, weather: ["rain", "storm"], biomes: GREEN.concat("mountain"), weight: 4, dur: [6, 9] },
  { id: "gulls", layer: "mid", buckets: LIGHT, weather: ["clear", "rain", "storm"], biomes: ["beach", "sea"], weight: 4, dur: [10, 14] },
  // Place
  { id: "sailboat", layer: "far", buckets: LIGHT, weather: ["clear", "fog"], biomes: ["beach", "sea"], weight: 3, dur: [70, 90] },
  { id: "fallingLeaves", layer: "mid", buckets: LIGHT, weather: ["clear", "fog"], biomes: ["forest"], weight: 4, dur: [18, 26] },
  { id: "eagle", layer: "far", buckets: ["day"], weather: CALM, biomes: ["mountain"], weight: 4, dur: [34, 46] },
  { id: "ducks", layer: "mid", buckets: ["dawn", "day"], weather: CALM, water: FRESH, weight: 4, dur: [12, 16] },
  // Rare surprises (about one event in six)
  { id: "scatterFlock", layer: "mid", rare: true, buckets: LIGHT, weather: CALM, weight: 1, dur: [8, 10] },
  { id: "lantern", layer: "mid", rare: true, buckets: ["dusk", "night"], weather: CALM, weight: 1, dur: [22, 30] },
  { id: "kite", layer: "mid", rare: true, buckets: ["day"], weather: CALM, biomes: ["meadow", "village", "beach", "mountain"], weight: 1, dur: [18, 24] },
  { id: "flyingFish", layer: "near", rare: true, buckets: ["day", "dusk"], weather: CALM, water: ["lake", "sea", "river"], weight: 1, dur: [2.4, 3] },
];
export const FLYOVER_BY_ID = new Map(FLYOVERS.map(f => [f.id, f]));

const NO_EVENTS = new Set(["home", "mine", "trench"]);

/** Does the event fit the moment? `ctx` = { bucket, weather, area, biome, water } (water: kind of water near the player or null). */
export function fits(def, ctx) {
  if (NO_EVENTS.has(ctx.area)) return false;
  if (!def.buckets.includes(ctx.bucket) || !def.weather.includes(ctx.weather)) return false;
  // On the boat the player is out on the sea: the sea events fit, a place event of the land does not.
  const biome = ctx.area === "offshore" ? "sea" : ctx.biome;
  if (def.biomes && !def.biomes.includes(biome)) return false;
  if (def.water && !def.water.includes(ctx.water)) return false;
  return true;
}

/** Every event that fits the moment. */
export function allowedFlyovers(ctx) {
  return FLYOVERS.filter(def => fits(def, ctx));
}

/** Picks one event by weight: a rare surprise with `SURPRISE_CHANCE`, else an ordinary one. `rnd` is a 0..1 source. Null if none fits. */
export function pickFlyover(ctx, rnd = Math.random) {
  const list = allowedFlyovers(ctx);
  const rare = list.filter(d => d.rare), plain = list.filter(d => !d.rare);
  const from = rare.length && (rnd() < SURPRISE_CHANCE || !plain.length) ? rare : plain.length ? plain : rare;
  if (!from.length) return null;
  let r = rnd() * from.reduce((s, d) => s + d.weight, 0);
  for (const d of from) if ((r -= d.weight) < 0) return d;
  return from[from.length - 1];
}

export const nextGap = (rnd = Math.random) => GAP_MIN + rnd() * (GAP_MAX - GAP_MIN);
export const firstGap = (rnd = Math.random) => FIRST_GAP[0] + rnd() * (FIRST_GAP[1] - FIRST_GAP[0]);
export const durationOf = (def, rnd = Math.random) => def.dur[0] + rnd() * (def.dur[1] - def.dur[0]);

/**
 * The timer: `tick(dtSeconds, ctx, active)` counts down while the game is unpaused and returns the event to start (or null).
 * Never more than `MAX_ACTIVE` at once, and a moment where nothing fits only costs `RETRY_GAP`.
 */
export function createScheduler(rnd = Math.random) {
  let wait = firstGap(rnd);
  return {
    get wait() { return wait; },
    tick(dt, ctx, active) {
      wait -= dt;
      if (wait > 0) return null;
      if (active >= MAX_ACTIVE) { wait = RETRY_GAP; return null; }
      const def = pickFlyover(ctx, rnd);
      wait = def ? nextGap(rnd) : RETRY_GAP;
      return def;
    },
  };
}
