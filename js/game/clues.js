// Clues: the conditions that make a creature hard to find, and what the player has learned about them.
// Pure data and rules (no DOM). state.clues = { speciesId: [factKey, ...] }.
//
// A species has an ordered list of conditions ("facts") derived from its data. Ordinary water and time facts are free
// (always known); the rest start as "?" until the species is caught, a rumour is read or pinned, a letter is read or a
// villager or kiosk keeper gives the clue away.
import { FISH, FISH_BY_ID, GEAR, HARPOON, LOCATION_LABELS, MOON, SKILLS_BY_ID, TIME_LABELS, WEATHER } from "./content.js";
import { BAITS_BY_ID } from "./bait.js";

export const FACT_KEYS = ["water", "spot", "time", "weather", "moon", "bait", "gear", "need"];
/** What reading Nell's rumour list gives away for every species it lists, and what pinning a rumour adds. */
export const READ_FACTS = ["water", "time"];
export const PIN_FACTS = FACT_KEYS.filter(key => key !== "bait");

/** Creatures with a condition beyond "be there at the right time". */
export const isHard = f => !!(f.legendary || f.giant || f.weather || f.bait || f.gear || f.harpoon || f.hunt?.moon);

const windowWord = ([a, b]) => {
  if (a <= 0.01 && b >= 0.99) return "";
  const mid = (a + b) / 2;
  return mid < 0.34 ? "early" : mid > 0.66 ? "late" : "midway";
};

function build(f) {
  const h = f.hunt, legend = !!f.legendary, hard = isHard(f), out = [];
  out.push({ key: "water", free: !legend, location: f.location, label: LOCATION_LABELS[f.location] });
  if (f.location === "river" && f.special) out.push({ key: "spot", free: !hard, spot: "bend", label: "Fast Bend" });
  const times = h ? [h.bucket] : f.times;
  const when = h?.window ? windowWord(h.window) : "";
  out.push({
    key: "time", free: !legend, times, window: h?.window ?? null,
    label: times.map(t => TIME_LABELS[t]).join(" / ") + (when ? ` · ${when}` : ""),
  });
  const weather = f.weather ?? (h?.weather ? [h.weather] : null);
  if (weather) out.push({ key: "weather", free: false, weather });
  if (h?.moon) out.push({ key: "moon", free: false, phase: h.moon, label: MOON.names[MOON[h.moon]] });
  if (f.bait) out.push({ key: "bait", free: false, bait: f.bait, label: BAITS_BY_ID[f.bait]?.name ?? f.bait });
  const tiers = h?.gear ?? f.gear ?? {};
  const gear = Object.entries(tiers).map(([slot, tier]) => ({ slot, tier, name: GEAR[slot][tier].name }));
  if (f.harpoon) gear.push({ slot: "harpoon", tier: 0, name: HARPOON.name });
  if (gear.length) out.push({ key: "gear", free: false, gear, label: gear.map(g => g.name).join(", ") });
  const need = [];
  if (h?.complete) need.push({ icon: "fish", label: `Every ${LOCATION_LABELS[h.complete]} fish found` });
  if (h?.minSpecies) need.push({ icon: "board", label: `${h.minSpecies} species found` });
  if (h?.skill) need.push({ icon: SKILLS_BY_ID[h.skill].icon, label: `${SKILLS_BY_ID[h.skill].name} skill` });
  if (h?.giants) need.push({ icon: "harpoon", label: "Every giant found" });
  if (h?.level) need.push({ icon: "star", label: `Level ${h.level}` });
  if (need.length) out.push({ key: "need", free: false, items: need, label: need.map(n => n.label).join(", ") });
  return out;
}

const cache = new Map();
/** The ordered conditions of a species: [{ key, free, label, ...details }]. */
export function conditionsFor(fish) {
  const f = typeof fish === "string" ? FISH_BY_ID[fish] : fish;
  if (!f) return [];
  if (!cache.has(f.id)) cache.set(f.id, build(f));
  return cache.get(f.id);
}

const validKeys = id => (FISH_BY_ID[id] ? conditionsFor(id).map(c => c.key) : []);

/** Is this fact known? Free facts and everything about a caught species always are. */
export function isKnown(state, fish, condition) {
  return condition.free || state.discovered.includes(fish.id) || !!state.clues?.[fish.id]?.includes(condition.key);
}

/** The conditions of a species with a `known` flag, in order. */
export const factsFor = (state, fish) => conditionsFor(fish).map(c => ({ ...c, known: isKnown(state, fish, c) }));

/** Which of these fact keys are still unknown for the species (keys it does not have are ignored). */
export function unknownKeys(state, speciesId, keys) {
  const f = FISH_BY_ID[speciesId];
  if (!f) return [];
  return conditionsFor(f).filter(c => keys.includes(c.key) && !isKnown(state, f, c)).map(c => c.key);
}

/** Learn facts about a species. Returns the keys that were new (empty when nothing changed). */
export function learnClues(state, speciesId, keys) {
  const fresh = unknownKeys(state, speciesId, keys);
  if (!fresh.length) return fresh;
  const known = new Set([...(state.clues[speciesId] ?? []), ...fresh]);
  state.clues[speciesId] = FACT_KEYS.filter(key => known.has(key));
  return fresh;
}

/** Clues from reading Nell's rumour list (pin = false) or pinning one (pin = true). Returns species that learned something. */
export function learnFromRumour(state, species, pin) {
  const learned = [];
  for (const f of species) if (learnClues(state, f.id, pin ? PIN_FACTS : READ_FACTS).length) learned.push(f);
  return learned;
}

/** Defensive loader for saves: known species only, known fact keys only, in canonical order, no empty lists. */
export function sanitizeClues(raw) {
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const id of Object.keys(raw)) {
    if (!Object.hasOwn(FISH_BY_ID, id) || !Array.isArray(raw[id])) continue;
    const allowed = validKeys(id);
    const keys = FACT_KEYS.filter(key => allowed.includes(key) && raw[id].includes(key));
    if (keys.length) out[id] = keys;
  }
  return out;
}

/** The value of a fact as plain text (a place, a time, a weather, a bait, a tackle list...). */
export function factText(condition) {
  if (condition.key === "weather") return condition.weather.map(w => WEATHER[w].label).join(" or ");
  return condition.label ?? "";
}

/** "Night · late, Quick Reel" for the facts a clue taught (used in the clue toast and the keeper's chip). */
export function describeFacts(speciesId, keys) {
  return conditionsFor(speciesId).filter(c => keys.includes(c.key)).map(factText).join(" · ");
}

/** The kind of creature, for a toast that must not give its name away. */
export const kindWord = f => (f.mythic ? "a myth" : f.legendary ? "a legend" : f.giant ? "a giant" : f.special ? "an odd catch" : "a fish");

// Kiosk keepers give their local gossip when you walk up to the counter: the first line that still teaches something.
// speaker = the shop id (see SHOPS in content.js).
export const KEEPER_CLUES = {
  lodgeKiosk: [
    { speciesId: "legend_cedar_crown", facts: ["time", "gear"], text: "Cedar Crown rises early, right at first light, but not for a Starter Rod. Bring at least a Fiberglass." },
  ],
  campKiosk: [
    { speciesId: "legend_silver_ghost", facts: ["time", "gear"], text: "In the first mist of dawn a pale shape races upstream. Only a Quick Reel keeps up with it." },
    { speciesId: "river_burbot", facts: ["bait"], text: "Burbot after dark? Nothing but a minnow on the hook will tempt one." },
    { speciesId: "river_electric_eel", facts: ["gear", "spot"], text: "The humming eel likes the white water at the Fast Bend, and it eats thin line for supper. Bring a Strong Line." },
    { speciesId: "myth_two_headed_trout", facts: ["time", "need"], text: "At high noon, once you know every river fish by name, a trout shows up that cannot make up its minds." },
  ],
  hutKiosk: [
    { speciesId: "legend_bell_of_the_tarn", facts: ["time", "gear"], text: "Listen early on a Mountain Lake night. If a bell rings over the water, you want a Braided Line." },
    { speciesId: "mountain_lake_cloud_char", facts: ["weather"], text: "Cloud Char only rises when fog sits on the lake. Clear days, they stay home." },
  ],
  beachKiosk: [
    { speciesId: "legend_coral_queen", facts: ["time", "gear"], text: "When the sunset paints the old pier, the queen of the reef rises. Carbon Rod and Braided Line, I'd say." },
    { speciesId: "myth_moonglow", facts: ["moon", "time"], text: "Full moon, deep night, and something glows back at the sky. Don't ask me how I know." },
    { speciesId: "offshore_oilfish", facts: ["bait"], text: "The offshore oilfish only goes for a strip of squid. Nothing else is oily enough for it." },
    { speciesId: "sea_mimic_octopus", facts: ["gear"], text: "That octopus pretends to be a rock and plays tug of war. A Fiberglass Rod or better." },
  ],
};

/** The next keeper line that teaches something new, or null. */
export function keeperClue(state, shopId) {
  return (KEEPER_CLUES[shopId] ?? []).find(c => unknownKeys(state, c.speciesId, c.facts).length) ?? null;
}
