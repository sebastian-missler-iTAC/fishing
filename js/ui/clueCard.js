// Clue rows for the collection board tooltip and the "clue learned" toast. Icons over text; unknown facts show "?" and a
// short hint where to learn them.
import { SHOP_BY_ID, WEATHER, MOON } from "../game/content.js";
import { KEEPER_CLUES, conditionsFor, factsFor, factText } from "../game/clues.js";
import { LETTERS } from "../game/letters.js";
import { VILLAGER_CLUES } from "../game/life.js";
import { ICONS } from "./icons.js";
import { baitIcon } from "./baitIcons.js";
import { fishSvg } from "./fishArt.js";
import { gameSvg } from "./gameArt.js";

const esc = text => String(text).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const small = (body, extra = "") => `<svg viewBox="0 0 24 24" class="ico clue-ico ${extra}" aria-hidden="true" focusable="false">${body}</svg>`;

// Time of day: a sun on the horizon (dawn, dusk), a full sun and a moon with a star.
const TIME_ICONS = {
  dawn: small(`<path d="M3 18h18M6.500 18a5.500 5.500 0 0 1 11 0M12 6.500v3M4.500 11l2 1.800M19.500 11l-2 1.800" fill="none" stroke="#e08a3c" stroke-width="1.900" stroke-linecap="round"/><path d="M3 21h18" stroke="#9fb9d6" stroke-width="1.600" stroke-linecap="round"/>`),
  day: small(`<circle cx="12" cy="12" r="4.200" fill="#f5c342" stroke="#c98a1c" stroke-width="1.400"/><path d="M12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M5.600 18.400l1.800-1.800M16.600 7.400l1.800-1.800" stroke="#c98a1c" stroke-width="1.800" stroke-linecap="round"/>`),
  dusk: small(`<path d="M3 18h18M6.500 18a5.500 5.500 0 0 1 11 0" fill="none" stroke="#b5527a" stroke-width="1.900" stroke-linecap="round"/><path d="M3 21h18" stroke="#7d6aa6" stroke-width="1.600" stroke-linecap="round"/><path d="M12 7v3M7.500 9.500l1.500 1.800M16.500 9.500 15 11.300" stroke="#b5527a" stroke-width="1.700" stroke-linecap="round"/>`),
  night: small(`<path d="M19 15.500A8 8 0 0 1 8.500 5a8 8 0 1 0 10.500 10.500Z" fill="#c9d3f2" stroke="#4a5a96" stroke-width="1.600" stroke-linejoin="round"/><path d="M17 3.500l.7 1.600 1.600.7-1.600.7-.7 1.600-.7-1.600-1.600-.7 1.600-.7Z" fill="#4a5a96"/>`),
};

// Moon phase: a dark disc with the lit part on top (phases follow MOON.names in content.js).
const MOON_LIT = {
  new: "", waxing: "M12 4A8 8 0 0 1 12 20A4 8 0 0 0 12 4Z", first: "M12 4A8 8 0 0 1 12 20Z",
  full: "M12 4A8 8 0 0 1 12 20A8 8 0 0 1 12 4Z", last: "M12 4A8 8 0 0 0 12 20Z", waning: "M12 4A8 8 0 0 0 12 20A4 8 0 0 1 12 4Z",
};
const MOON_ORDER = ["new", "waxing", "first", "full", "last", "waning"];
function moonIcon(phase) {
  const lit = MOON_LIT[MOON_ORDER[MOON[phase]]];
  return small(`<circle cx="12" cy="12" r="8" fill="#5a6aa5" stroke="#3d4a7c" stroke-width="1.400"/>${lit ? `<path d="${lit}" fill="#f4efc8"/>` : ""}`);
}

const WATER_ICON = { lake: "pond", forestLake: "pine", river: "river", forestRiver: "creek", mountainLake: "peak", sea: "wave", offshore: "boat", trench: "whale" };

function factIcon(c) {
  switch (c.key) {
    case "water": return ICONS[WATER_ICON[c.location]] ?? ICONS.wave;
    case "ground": return ICONS.paw;
    case "weapon": return ICONS[c.weapon] ?? ICONS.bow;
    case "spot": return c.spot === "pier" ? ICONS.pier : c.spot === "island" ? ICONS.bridgeArch : c.spot === "lighthouse" ? ICONS.lighthouse : ICONS.river;
    case "time": return c.times.length === 1 ? TIME_ICONS[c.times[0]] : c.times.map(t => TIME_ICONS[t]).join("");
    case "weather": return c.weather.map(w => ICONS[`wx_${w}`]).join("");
    case "moon": return moonIcon(c.phase);
    case "bait": return baitIcon(c.bait);
    case "gear": return c.gear.map(g => ICONS[g.slot] ?? "").join("");
    case "need": return c.items.map(i => ICONS[i.icon] ?? "").join("");
    default: return "";
  }
}


const UNKNOWN_LABEL = { ground: "Where?", weapon: "Which weapon?", water: "Where?", spot: "Which stretch?", time: "When?", weather: "Which weather?", moon: "Which moon?", bait: "Which bait?", gear: "What tackle?", need: "What else?" };

/** A short hint for where a fact can be learned: keepers and villagers first, then letters, then Nell's rumours. */
export function hintFor(fish, key) {
  const parts = [];
  const keeper = Object.entries(KEEPER_CLUES).find(([, lines]) => lines.some(l => l.speciesId === fish.id && l.facts.includes(key)));
  if (keeper) parts.push(`Ask around ${SHOP_BY_ID[keeper[0]].name}`);
  const villager = VILLAGER_CLUES.find(l => l.speciesId === fish.id && l.facts.includes(key));
  if (villager) parts.push(`Ask around ${villager.place}`);
  if (LETTERS.some(l => l.clues?.some(c => c.speciesId === fish.id && c.facts.includes(key)))) parts.push("Maybe a letter mentions it");
  const rumourSpecies = fish.legend || (!fish.bait && !fish.pier && !fish.hunt?.secret && (fish.legendary || fish.special || fish.weather || fish.giant));
  if (rumourSpecies && key !== "bait") parts.push("Check Nell's rumours");
  if (!parts.length) parts.push(fish.harpoon ? "Watch the giants at the bow" : fish.grounds ? "Hunt one to find out" : "Catch one to find out");
  return parts.slice(0, 2).join(" · ");
}

/** Icon rows for every condition of a species (known ones show their value). Returns "" for nothing to show. */
export function clueRowsHtml(state, fish) {
  const rows = factsFor(state, fish).map(c => {
    if (c.known) {
      return `<li class="clue-row known" data-fact="${c.key}">${factIcon(c)}<span class="clue-val">${esc(factText(c))}</span></li>`;
    }
    return `<li class="clue-row unknown" data-fact="${c.key}"><span class="clue-q" aria-hidden="true">?</span>
      <span class="clue-val"><b>${UNKNOWN_LABEL[c.key]}</b><small>${esc(hintFor(fish, c.key))}</small></span></li>`;
  });
  return `<ul class="clue-rows" aria-label="What it takes">${rows.join("")}</ul>`;
}

/** Small icon + value chips for the given learned fact keys of a species (Rumours tab). */
export function clueChipsHtml(speciesId, keys) {
  return conditionsFor(speciesId).filter(c => keys.includes(c.key))
    .map(c => `<span class="lead-chip" data-fact="${c.key}">${factIcon(c)}<span>${esc(factText(c))}</span></span>`).join("");
}

/** A toast with the creature's silhouette for a newly learned clue. */
export function clueToastNode(species, text, facts) {
  const node = document.createElement("div");
  node.className = "toast toast-clue";
  const art = (species.grounds ? gameSvg : fishSvg)(species, { silhouette: true, size: 54 });
  node.innerHTML = `<span class="toast-clue-art">${art}</span>
    <span class="toast-clue-text"><b>${ICONS.eye} Clue learned</b>${text ? `<span>${esc(text)}</span>` : ""}<small>${esc(facts)}</small></span>`;
  return node;
}
