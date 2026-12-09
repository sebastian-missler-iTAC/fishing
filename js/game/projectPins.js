// Pinned project goals: the player pins up to MAX_PINS goals of the open restoration projects (the coins, or one requirement
// such as "fish from Sea Shore") and gets a HUD tracker plus markers on the map. Pure rules on plain state, no DOM.
// state.projectPins = ["projectId:coins" | "projectId:reqId", ...]. A pin drops by itself once its goal is met (or its project
// stops being open). Up to three at once: the HUD tracker lives in the status panel's corner, three rows are about as many as
// it holds without crowding the screen, and a player rarely works on more than a pier and a mine at once.
import { PROJECT_BY_ID, LOCATION_LABELS, GROUND_NAMES, HUNT_GROUNDS } from "./content.js";
import { MAP } from "./map.js";
import { LIGHTHOUSE } from "./lighthouse.js";
import { MINE_DOOR } from "./mine.js";
import { projectStatus, handedOf, itemFits } from "./projects.js";

export const MAX_PINS = 3;
export const pinKey = (projectId, goalId) => `${projectId}:${goalId}`;

/** What one requirement asks for, as { icon, text } (shared by the Projects tab and the tracker). */
export function reqText(req) {
  if (req.kind === "fish") return { icon: "fish", text: `Fish from ${LOCATION_LABELS[req.location]}` };
  if (req.kind === "game") return { icon: "paw", text: `Animals from ${GROUND_NAMES[req.ground]}` };
  if (req.kind === "bigGame") return { icon: "paw", text: "A big animal, any ground" };
  return { icon: "star", text: "A legendary fish or animal" };
}

/** One pin as a goal: { key, projectId, project, req, icon, text, have, need } or null when it is unknown, met or not open. */
export function goalOf(state, key) {
  const [projectId, goalId] = String(key).split(":");
  const project = Object.hasOwn(PROJECT_BY_ID, projectId) ? PROJECT_BY_ID[projectId] : null; // never "constructor" and friends
  if (!project || projectStatus(state, projectId) !== "open") return null;
  if (goalId === "coins") {
    const have = Math.min(project.coins, state.projects?.[projectId]?.paid ?? 0);
    return have >= project.coins ? null : { key, projectId, project, req: null, icon: "coin", text: `Coins for ${project.name}`, have, need: project.coins };
  }
  const req = project.reqs.find(r => r.id === goalId);
  if (!req) return null;
  const have = handedOf(state, projectId, req.id);
  return have >= req.count ? null : { key, projectId, project, req, ...reqText(req), have, need: req.count };
}

/** The live pinned goals, in pin order. */
export const pinnedGoals = state => (state.projectPins ?? []).map(key => goalOf(state, key)).filter(Boolean);
export const isPinned = (state, key) => (state.projectPins ?? []).includes(key);

/** Keeps only pins that are still real, open goals (no duplicates, at most MAX_PINS). Returns true when something dropped. */
export function prunePins(state) {
  const before = (state.projectPins ?? []).length;
  state.projectPins = [...new Set(state.projectPins ?? [])].filter(key => goalOf(state, key)).slice(0, MAX_PINS);
  return state.projectPins.length !== before;
}

/** A saved pin list made valid for a loaded state (call after state.projects is set). Never throws. */
export function sanitizePins(raw, state) {
  const out = [];
  if (Array.isArray(raw)) for (const key of raw) if (typeof key === "string" && !out.includes(key) && goalOf(state, key) && out.length < MAX_PINS) out.push(key);
  return out;
}

/** Pin or unpin a goal: "pinned", "unpinned", "full" (already MAX_PINS) or null (not a pinnable goal). */
export function togglePin(state, key) {
  state.projectPins ??= [];
  if (state.projectPins.includes(key)) { state.projectPins = state.projectPins.filter(k => k !== key); return "unpinned"; }
  if (!goalOf(state, key)) return null;
  if (state.projectPins.length >= MAX_PINS) return "full";
  state.projectPins.push(key);
  return "pinned";
}

/** Matching catches per storage for a requirement: { cellar, cooler, bag } (the cooler only counts with a truck). */
export function stockFor(state, req) {
  const count = list => (list ?? []).filter(item => itemFits(req, item)).length;
  return { cellar: count(state.cellar?.items), cooler: state.vehicles?.truck ? count(state.cooler) : 0, bag: count(state.inventory) };
}

// --- Map spots ---------------------------------------------------------------------------------------------------------------
// Where a goal can be worked on: the water of a fish requirement (its polygon or river path from MAP.water), the region of a
// hunting ground, a fixed point for waters off the atlas, plus the project's own site. Static data, built once per key.
const poi = id => { const p = MAP.pois.find(q => q.id === id); return p ? [p.x, p.z] : null; };
const SITES = {
  forestPier: p => p.deck.to, islandBridge: p => [(p.deck.from[0] + p.deck.to[0]) / 2, (p.deck.from[1] + p.deck.to[1]) / 2],
  lighthouse: () => [LIGHTHOUSE.x, LIGHTHOUSE.z], oldMine: () => [MINE_DOOR.x, MINE_DOOR.z],
};
const spotCache = new Map();

/** { areas: [{ poly } | { path, width }], point: [x, z] | null (where the flag stands), site: [x, z] | null, label } for a pin key. */
export function spotsOf(key) {
  if (spotCache.has(key)) return spotCache.get(key);
  const [projectId, goalId] = key.split(":");
  const project = PROJECT_BY_ID[projectId], req = project?.reqs.find(r => r.id === goalId);
  const out = { key, label: req ? reqText(req).text : `Coins for ${project?.name}`, areas: [], point: null, site: project ? SITES[projectId]?.(project) ?? null : null };
  if (req?.kind === "fish") {
    for (const w of MAP.water.filter(w => w.location === req.location)) out.areas.push(w.path ? { path: w.path, width: w.width } : { poly: w.poly });
    // Waters beyond the atlas (offshore, the trench, the cave lake) are reached from a landmark.
    if (!out.areas.length) out.point = req.location === "mine" ? [MINE_DOOR.x, MINE_DOOR.z] : poi(req.location === "trench" ? "trawler" : "docks");
  } else if (req?.kind === "game") {
    const ground = HUNT_GROUNDS.find(g => g.id === req.ground), region = MAP.regions.find(r => r.id === ground?.region);
    if (region) out.areas.push({ poly: region.poly }); else if (req.ground === "mine") out.point = [MINE_DOOR.x, MINE_DOOR.z];
  }
  // The flag: an area's middle (the vertex average of a lake, the midpoint of a river), else the landmark point.
  const first = out.areas[0];
  if (first && !out.point) out.point = first.path ? first.path[Math.round((first.path.length - 1) / 2)] : first.poly.reduce(([x, z], [px, pz]) => [x + px / first.poly.length, z + pz / first.poly.length], [0, 0]);
  spotCache.set(key, out);
  return out;
}

/** Map spots of every live pin. */
export const pinSpots = state => pinnedGoals(state).map(g => spotsOf(g.key));
