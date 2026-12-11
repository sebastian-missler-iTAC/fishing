// Free casting: where a cast lands and what that means. Pure rules on plain data (terrain.js answers "is there water").
// A cast starts from the player's feet, in the facing direction, `distance` units out (see CAST in content.js).
import { CAST, LOCATION_LABELS } from "./content.js";
import { waterAt, standHeight, deckAt, heightAt } from "./terrain.js";
import { onDeck } from "./world.js";
import { mineWaterAt } from "./mine.js";
import { hasPermit } from "./economy.js";
import { castSite } from "./projects.js";
import { onSkerry } from "./lighthouse.js";

const SHORE_DIRS = 8;
const SEA_BED_MARGIN = 0.12; // the sea bed must lie at least this far below the surface for a cast to count as water

/** Longest cast with the current rod. */
export const maxCast = state => CAST.max[Math.min(state.gear.rod, CAST.max.length - 1)];

/** Cast distance for a charge (0..1). */
export const castDistance = (state, charge) => CAST.min + (maxCast(state) - CAST.min) * Math.min(1, Math.max(0, charge));

/** The water at a point as the casting rules see it: { location, y, zone? } or null. Off the boat's deck is open water. */
function waterFor(x, z, area) {
  if (area === "offshore" || area === "trench") return onDeck(x, z, area) ? null : { location: area, y: 0 };
  if (area === "mine") { const m = mineWaterAt(x, z); return m ? { location: "mine", y: m.y } : null; } // the cave's still lake
  if (deckAt(x, z)) return null; // a pier or bridge deck is something to stand on
  if (onSkerry(x, z)) return null; // the lighthouse skerry is rock
  const w = waterAt(x, z);
  if (w?.kind === "sea" && heightAt(x, z) > w.surfaceY - SEA_BED_MARGIN) return null; // wet sand at the waterline is still beach
  return w ? { location: w.location, y: w.surfaceY, zone: w.zone, id: w.id } : null;
}

/** 0..1: how far a landing point is from the nearest shore (sampled on a few rays), full at CAST.depthFull units. */
export function depthAt(x, z, area) {
  let nearest = CAST.depthFull;
  for (let i = 0; i < SHORE_DIRS; i++) {
    const a = (i / SHORE_DIRS) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
    for (let r = 1; r < nearest; r += 1.5) {
      if (!waterFor(x + dx * r, z + dz * r, area)) { nearest = r; break; }
    }
  }
  return nearest / CAST.depthFull;
}

/**
 * Where a cast with this charge would land: { kind, x, z, y, distance, facing, ox, oz, area, location?, zone?, depth?, name? }.
 * kind "water" (may fish, `pier` = project id of the finished project site: the pier under the player's feet or the lighthouse's lit water), "locked" (water that needs a permit, `name` says which) or "land".
 */
export function aimAt(state, facing, charge) {
  const p = state.player, distance = castDistance(state, charge);
  const x = p.x + Math.sin(facing) * distance, z = p.z + Math.cos(facing) * distance;
  const aim = { kind: "land", x, z, y: p.area === "land" ? standHeight(x, z) : 0, distance, facing, ox: p.x, oz: p.z, area: p.area };
  const w = waterFor(x, z, p.area);
  if (!w) return aim;
  // From the boat every cast in the sea is an offshore cast (the deeper pool), wherever it lands; from land and docks it is the shore sea.
  const location = state.riding === "boat" && w.location === "sea" ? "offshore" : w.location;
  Object.assign(aim, { y: w.y, location, zone: w.zone, name: LOCATION_LABELS[location] });
  if (!hasPermit(state, location)) return { ...aim, kind: "locked" };
  return { ...aim, kind: "water", depth: depthAt(x, z, p.area), pier: castSite(state, x, z, w.location) }; // pier: the finished site this cast belongs to (its fish bite)
}
