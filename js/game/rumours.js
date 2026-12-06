import { BUCKET_LENGTH_MS, DAY_LENGTH_MS, FISH, GAME_LEGENDS, GEAR, HUNT_GROUNDS, HUNT_PERMIT_BY_REGION, HUNT_TUNING, LOCATION_LABELS, MOON, RUMOURS, TIME_BUCKETS, WEAPONS, WEATHER } from "./content.js";
import { huntChecks, inHuntWindow, missingGear, moonPhase } from "./fishing.js";
import { reachableLocations } from "./orders.js";
import { currentWeather, weatherAt } from "./weather.js";
import { foundSpecies, isGameSpecies } from "./clues.js";
import { mineOpen } from "./mine.js";
import { createRng } from "./rng.js";

// Bait-only, pier and secret species (the journal's carp) never get a rumour (a guaranteed encounter would skip the pier). Bait-only species cannot use the rumour guarantee until bait is playable. Game legends join once the player owns a
// weapon: a pinned one becomes the hunt's sought species (its guarantee counts animal groups, not casts).
const RUMOUR_SPECIES = [...FISH.filter(f => !f.bait && !f.pier && !f.hunt?.secret && (f.legendary || f.special || f.weather || f.giant)), ...GAME_LEGENDS];
const byId = new Map(RUMOUR_SPECIES.map(f => [f.id, f]));


const GROUND_PERMIT = Object.fromEntries(HUNT_GROUNDS.map(g => [g.id, HUNT_PERMIT_BY_REGION[g.region]]));
/** May the player hunt on at least one ground this game species lives on? (Hunting needs the area's fishing permit.) */
export const huntableGrounds = (state, species) => !!species.grounds?.length && species.grounds.some(g => state.permits?.includes(GROUND_PERMIT[g]) && (g !== "mine" || mineOpen(state)));

const availableAt = (state, species, locations = reachableLocations(state)) => isGameSpecies(species)
  ? state.weapons?.length > 0 && huntableGrounds(state, species)
  : locations.includes(species.location) && (!species.harpoon || state.harpoonOwned);

export function availableRumours(state) {
  const locations = reachableLocations(state);
  return RUMOUR_SPECIES.filter(species => availableAt(state, species, locations));
}

/**
 * "Talk of the day": a few not-yet-found rumours Nell has heard today. Deterministic for (save seed, day, what is on the
 * board), so it rotates with each new day and is stable within one. Pure display: pinning, forecasts and odds are unchanged.
 */
export function dailyRumours(state, count = RUMOURS.dailyCount) {
  const open = availableRumours(state).filter(f => !foundSpecies(state, f));
  const rng = createRng((state.rngSeed ^ Math.imul(state.day + 1, 0x85ebca6b)) >>> 0);
  const keyed = open.map(f => [rng.next(), f]).sort((a, b) => a[0] - b[0]);
  return keyed.slice(0, count).map(([, f]) => f);
}

export const rumourLimit = species => isGameSpecies(species) ? HUNT_TUNING.pityN : species.legendary ? RUMOURS.legendMisses : RUMOURS.otherMisses;

export function sanitizeRumour(raw) {
  const species = raw && byId.get(raw.speciesId);
  if (!species) return null;
  const misses = Number.isFinite(raw.misses) ? Math.max(0, Math.min(rumourLimit(species), Math.floor(raw.misses))) : 0;
  return { speciesId: species.id, misses };
}

export function pinnedSpecies(state) {
  const species = byId.get(state.rumour?.speciesId);
  return species && availableAt(state, species) && !foundSpecies(state, species) ? species : null;
}

export function pinRumour(state, id) {
  const species = byId.get(id);
  if (!species || !availableAt(state, species) || foundSpecies(state, species) || state.rumour?.speciesId === id) return false;
  state.rumour = { speciesId: id, misses: 0 };
  return true;
}

export function unpinRumour(state) {
  if (!state.rumour) return false;
  state.rumour = null;
  return true;
}

export function rumourChecks(state, species, weather = currentWeather(state)) {
  if (isGameSpecies(species)) {
    // The weapon is advice (a long shot is easier with it), never a lock: `advice` keeps it out of the forecast blocks.
    const checks = [];
    if (species.weapon) checks.push({ icon: species.weapon, label: `${WEAPONS[species.weapon].name} advised`, ok: state.weapons.includes(species.weapon), advice: true });
    if (species.weather) checks.push({ icon: "wx_" + species.weather[0], label: species.weather.map(id => WEATHER[id].label).join(" or "), ok: species.weather.includes(weather) });
    if (species.moon) checks.push({ icon: "moon", label: MOON.names[MOON[species.moon]], ok: moonPhase(state.day) === MOON[species.moon] });
    return checks;
  }
  const checks = species.hunt ? huntChecks(state, species, weather) : [];
  if (!species.hunt) {
    for (const [slot, tier] of Object.entries(species.gear ?? {})) {
      checks.push({ icon: slot, label: GEAR[slot][tier].name, ok: state.gear[slot] >= tier });
    }
    if (species.harpoon) checks.push({ icon: "harpoon", label: "Harpoon", ok: !!state.harpoonOwned });
    if (species.weather) checks.push({
      icon: "wx_" + species.weather[0],
      label: species.weather.map(id => WEATHER[id].label).join(" or "),
      ok: species.weather.includes(weather),
    });
  }
  if (!reachableLocations(state).includes(species.location)) {
    const gear = species.location === "trench" && state.trawlerOwned ? missingGear(state, species.location) : [];
    if (gear.length) {
      for (const { slot, item } of gear) {
        if (!checks.some(c => c.label === item.name)) checks.push({ icon: slot, label: item.name, ok: false });
      }
    } else checks.unshift({ icon: "rod", label: "Reach " + LOCATION_LABELS[species.location], ok: false });
  }
  return checks;
}

function permanentBlocks(state, species) {
  return rumourChecks(state, species).filter(c => !c.ok && !c.advice && c.icon !== "moon" && !c.icon.startsWith("wx_"));
}

function matchingWeather(species, weather) {
  return species.hunt?.weather ? species.hunt.weather === weather : !species.weather || species.weather.includes(weather);
}

/** The next reachable span of world time when the pinned creature can bite. */
export function rumourForecast(state, species = pinnedSpecies(state), weather = currentWeather(state)) {
  if (!species) return null;
  const blocked = permanentBlocks(state, species);
  if (blocked.length) return { blocked };
  const phase = species.hunt?.moon ?? species.moon;
  const times = species.hunt ? [species.hunt.bucket] : species.times ?? TIME_BUCKETS;
  const [start, end] = species.hunt?.window ?? [0, 1];
  for (let day = state.day; day <= state.day + RUMOURS.forecastDays; day++) {
    if (phase && moonPhase(day) !== MOON[phase]) continue;
    for (const [index, bucket] of TIME_BUCKETS.entries()) {
      if (!times.includes(bucket)) continue;
      const slotStart = index * BUCKET_LENGTH_MS;
      const from = slotStart + start * BUCKET_LENGTH_MS;
      const through = slotStart + end * BUCKET_LENGTH_MS;
      if (day === state.day && through <= state.timeMs) continue;
      const currentSlot = day === state.day && state.timeMs >= slotStart && state.timeMs < slotStart + BUCKET_LENGTH_MS;
      const wx = currentSlot ? weather : weatherAt(state.weatherSeed, day * TIME_BUCKETS.length + index);
      if (!matchingWeather(species, wx)) continue;
      return { day, bucket, from, start, end, weather: wx, open: currentSlot && state.timeMs >= from };
    }
  }
  return {};
}

/** Leave time to walk from home while keeping the forecast period and its weather. */
export function rumourSleepMs(state) {
  const forecast = rumourForecast(state);
  if (!forecast?.bucket || forecast.open) return 0;
  const slotStart = TIME_BUCKETS.indexOf(forecast.bucket) * BUCKET_LENGTH_MS;
  const wakeAt = Math.max(slotStart, forecast.from - RUMOURS.wakeLeadMs);
  return Math.max(0, (forecast.day - state.day) * DAY_LENGTH_MS + wakeAt - state.timeMs);
}

/** Use conditions at cast time, just as the regular fish table does. */
export function rumourAt(state, location, bucket, progress, weather, mode = "rod") {
  const species = pinnedSpecies(state);
  if (!species || species.location !== location || !!species.harpoon !== (mode === "harpoon")) return null;
  if (species.hunt ? !inHuntWindow(species, bucket, progress) : !species.times.includes(bucket)) return null;
  return rumourChecks(state, species, weather).every(c => c.ok) ? species : null;
}

/** Count completed eligible casts at the bite cue so reeling in early cannot advance the guarantee. */
export function recordRumourBite(state, targetId, encounterSpeciesId) {
  const species = pinnedSpecies(state);
  if (!species || targetId !== species.id) return false;
  const misses = encounterSpeciesId === species.id ? 0 : Math.min(rumourLimit(species), state.rumour.misses + 1);
  if (misses === state.rumour.misses) return false;
  state.rumour.misses = misses;
  return true;
}
