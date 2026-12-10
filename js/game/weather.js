// Weather per time-of-day slot (day * 4 + bucket), derived from the save's weather seed: deterministic, so it
// never needs saving and a forecast is just the next slot. Pure rules; the renderer and audio only read the id.
import { TIME_BUCKETS, BUCKET_LENGTH_MS, WEATHER_TYPES, WEATHER_WEIGHTS, WEATHER_STAY, FISH } from "./content.js";

function hash01(seed, slot, salt) {
  let h = (seed ^ Math.imul(slot + 1, 0x9e3779b1) ^ Math.imul(salt, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function roll(seed, slot) {
  const w = WEATHER_WEIGHTS[TIME_BUCKETS[slot % 4]];
  let r = hash01(seed, slot, 1) * WEATHER_TYPES.reduce((sum, id) => sum + w[id], 0);
  for (const id of WEATHER_TYPES) if ((r -= w[id]) < 0) return id;
  return "clear";
}

/** Weather of a slot; the first dawn of a game is always clear. Fronts linger: a slot may keep the last one's. */
export function weatherAt(seed, slot) {
  if (slot <= 0) return "clear";
  const prev = slot === 1 ? "clear" : roll(seed, slot - 1);
  const keep = hash01(seed, slot, 2) < WEATHER_STAY && WEATHER_WEIGHTS[TIME_BUCKETS[slot % 4]][prev] > 0;
  return keep ? prev : roll(seed, slot);
}

export const slotOf = state => state.day * TIME_BUCKETS.length + Math.floor(state.timeMs / BUCKET_LENGTH_MS);
export const currentWeather = state => weatherAt(state.weatherSeed, slotOf(state));
export const nextWeather = state => weatherAt(state.weatherSeed, slotOf(state) + 1);

/** Shared prevailing direction for arrow drift, the wind arrow and cosmetic effects. */
export const windAngle = (day, timeMs) => day * 2.4 + Math.floor(timeMs / BUCKET_LENGTH_MS) * 1.1;

const NEWS = {
  clear: { text: "The skies clear up." },
  rain: { text: "Rain is falling, and fish bite faster", lead: ", with", tail: " about!", generic: "." },
  fog: { text: "Fog rolls in, and rare fish rise", lead: ", with", tail: " too.", generic: "." },
  storm: { text: "A storm! Wild fights and rare fish", lead: ". Watch for", tail: " in these waters.", generic: "." },
};

/**
 * The toast for a new weather. `locations` are the waters the player can fish where they stand: only weather-only species of
 * those waters are named (at most two), otherwise the tip stays generic (e.g. the Deep Trench has none).
 */
export function weatherNews(wx, locations) {
  const n = NEWS[wx];
  if (!n) return "";
  if (!n.lead) return n.text;
  const names = FISH.filter(f => f.weather?.includes(wx) && locations.includes(f.location)).slice(0, 2).map(f => f.name.toLowerCase());
  if (!names.length) return n.text + n.generic;
  return `${n.text}${n.lead} ${names.join(" and ")}${n.tail}`;
}
