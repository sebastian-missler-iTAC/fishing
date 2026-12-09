// The home cellar: cold storage under the house. Pure rules on plain state, no DOM.
//
// state.cellar = { tier: 0 | 1 | 2, items: [bag-shaped entries] }
//   tier   0 = hatch nailed shut, 1 / 2 = CELLAR tiers (price and slots in content.js)
//   items  fish and animals deposited from the bag; same shape as bag and cooler items
// Items in the cellar are safe and count for restoration hand-ins (projects.js), but they can never be sold from here:
// withdraw them to the bag first, so selling stays a conscious act. Nothing is auto-sold. Deposits and withdrawals never
// release or drop anything: they fail when the target is full.
import { CELLAR, FISH_BY_ID, GAME_BY_ID, LOCATION_LABELS, GROUND_NAMES } from "./content.js";
import { bagFull } from "./economy.js";
import { skillEffects } from "./skills.js";

export const MAX_CELLAR_TIER = CELLAR.length - 1;
export const emptyCellar = () => ({ tier: 0, items: [] });

export const cellarTier = state => state.cellar?.tier ?? 0;
export const cellarOwned = state => cellarTier(state) > 0;
export const cellarCapacity = state => cellarOwned(state) ? CELLAR[cellarTier(state)].slots + skillEffects(state).cellarBonus : 0; // Cold Storage adds slots
export const cellarFull = state => state.cellar.items.length >= cellarCapacity(state);

/** The next tier's definition ({ tier, name, price, slots }) or null when the cellar is fully built. */
export const nextCellarTier = state => CELLAR[cellarTier(state) + 1] ?? null;

/** Buy the next tier (the first one digs the cellar). Returns true on success. */
export function buyCellar(state) {
  const next = nextCellarTier(state);
  if (!next || state.coins < next.price) return false;
  state.coins -= next.price;
  state.cellar.tier = next.tier;
  return true;
}

/** Move one bag item into the cellar. Fails when there is no cellar, it is full, or the item is not in the bag. */
export function deposit(state, uid) {
  if (!cellarOwned(state) || cellarFull(state)) return false;
  const i = state.inventory.findIndex(f => f.uid === uid);
  if (i < 0) return false;
  state.cellar.items.push(...state.inventory.splice(i, 1));
  return true;
}

/** Move one cellar item into the bag. Fails when the bag is full. */
export function withdraw(state, uid) {
  const i = state.cellar.items.findIndex(f => f.uid === uid);
  if (i < 0 || bagFull(state)) return false;
  state.inventory.push(...state.cellar.items.splice(i, 1));
  return true;
}

/** A group key for "move everything from one water / ground": fish by water, animals by their first ground. */
export function groupOf(item) {
  if (item.kind === "game") return `game:${GAME_BY_ID[item.speciesId]?.grounds?.[0] ?? "wild"}`;
  return `fish:${FISH_BY_ID[item.speciesId]?.location ?? "none"}`;
}

/** The label of a group key, e.g. "Forest Lake" or "Animals of the Woods". */
export function groupLabel(key) {
  const [kind, id] = key.split(":");
  return kind === "game" ? `Animals of ${GROUND_NAMES[id] ?? "the wild"}` : LOCATION_LABELS[id] ?? "Fish";
}

/** Move every item of a group (or all of them when `group` is null) in one direction as far as there is room.
 * Returns how many moved. */
export function moveGroup(state, group, toCellar) {
  const from = toCellar ? state.inventory : state.cellar.items;
  let moved = 0;
  for (const item of [...from]) {
    if (group && groupOf(item) !== group) continue;
    if (!(toCellar ? deposit(state, item.uid) : withdraw(state, item.uid))) break;
    moved++;
  }
  return moved;
}
