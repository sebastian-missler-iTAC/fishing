// Villagers that belong to a village-restoration site (js/game/projects.js): where they stand depends on how far the site is.
// Pure rules (no DOM, no Three.js). life.js applies the bucket before it plans a day, lifePlan.js reads actor.work / actor.workFacing.
import { PROJECT_BY_ID } from "./content.js";
import { pierRects, stageOf } from "./projects.js";

const SITE_OF = { edda: "forestPier" };

/** The pier's three looks for a villager: 0 = no deck yet (stakes at most), 1 = half the deck, 2 = finished. */
export function siteBucket(state, id = "forestPier") {
  const stage = stageOf(state, id), last = PROJECT_BY_ID[id].stages.length + 1;
  return stage >= last ? 2 : stage >= 2 ? 1 : 0;
}

/**
 * Where the angler of the Forest Lake Pier stands for each bucket: on the bank beside the broken pier looking at the water,
 * at the shore end of the finished half, or out on the finished platform. Derived from the deck itself.
 */
function pierSpot(bucket) {
  const deck = PROJECT_BY_ID.forestPier.deck, [x0, z0] = deck.from, [x1, z1] = deck.to;
  const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len, px = uz, pz = -ux; // along the pier, across it (east)
  const at = (t, side = 0) => ({ x: x0 + ux * t + px * side, z: z0 + uz * t + pz * side });
  const face = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
  if (bucket >= 2) { const p = at(len + 0.8); return { ...p, facing: face(p, at(len + 6)) }; }
  if (bucket === 1) { const p = at(6.2); return { ...p, facing: face(p, at(len)) }; }
  const p = at(3, 6.2);
  return { ...p, facing: face(p, at(9, 2)) }; // fishing from the bank, eyes on the water beside the stakes
}

/** The site spot of a villager for a bucket: { x, z, facing }, or null when the villager is not tied to a site. */
export function siteWork(id, bucket) {
  return SITE_OF[id] === "forestPier" ? pierSpot(bucket) : null;
}

/**
 * Ground a site villager keeps off while the site is unfinished: the footprint of the deck that is not built yet (the bank under
 * its first metres is still bank, but nobody stands where the planks will go). Returns a predicate on { x, z }, or null.
 */
export function siteKeepOut(id, bucket) {
  if (SITE_OF[id] !== "forestPier" || bucket >= 2) return null;
  const rects = pierRects(PROJECT_BY_ID.forestPier.deck).filter(r => bucket === 0 || r.id.endsWith("End"));
  return p => rects.some(r => {
    const dx = p.x - r.x, dz = p.z - r.z, c = Math.cos(r.ry), s = Math.sin(r.ry);
    return Math.abs(dx * c - dz * s) < r.w / 2 + 0.6 && Math.abs(dx * s + dz * c) < r.d / 2 + 0.6;
  });
}

/** The bucket a villager follows: the site's bucket for site villagers, otherwise 0. */
export const siteBucketOf = (state, id) => (SITE_OF[id] ? siteBucket(state, SITE_OF[id]) : 0);
