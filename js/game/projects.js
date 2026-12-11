// Village restoration projects: pay coins in parts, hand in catches from the cellar, the truck cooler or the bag, watch the stages go up. Pure rules on plain
// state, no DOM. Data: PROJECTS in content.js.
//
// state.projects = { [id]: { paid, handed, stage, done } }
//   paid   coins put in so far (0..price)
//   handed requirement ids, one entry per handed item (["highland", "highland", "big"]); a requirement is met when its id
//          appears `count` times. Handed items are consumed, so no uids are kept.
//   stage  visible stage, 0..stages.length + 1 (the last one is "done")
//   done   true once all coins are paid and every requirement is met; the world effects key off this
// A project without an entry has not been touched. pay and handIn return { events } (or null when refused); events are
// { type: "pay" | "handIn" | "stage" | "done", id, ... } for the UI and the audio.
import { PROJECTS, PROJECT_BY_ID, FISH_BY_ID, GAME_BY_ID, PERMIT_BY_ID } from "./content.js";
import { levelOf } from "./skills.js";
import { deckAt, islandAt } from "./terrain.js";
import { inLitRing, onLandingArea } from "./lighthouse.js";

const entryOf = (state, id) => state.projects?.[id] ?? { paid: 0, handed: [], stage: 0, done: false };

export const projectDone = (state, id) => state.projects?.[id]?.done === true;

/** The count handed in for one requirement. */
export const handedOf = (state, id, reqId) => entryOf(state, id).handed.filter(h => h === reqId).length;

/** The conditions still missing before a project can be funded: [{ icon, label }] (empty = open). */
export function missingConditions(state, project) {
  const need = project.need ?? {}, out = [];
  if (need.permit && !state.permits.includes(need.permit)) out.push({ icon: "permit", label: `${PERMIT_BY_ID[need.permit].name} permit` });
  if (need.level && levelOf(state.xp) < need.level) out.push({ icon: "star", label: `Level ${need.level}` });
  if (need.boat && !state.boatOwned) out.push({ icon: "boat", label: "Captain Olsen's boat" });
  if (need.trawler && !state.trawlerOwned) out.push({ icon: "trawler", label: "The Ironhull Trawler" });
  return out;
}

/** "done" | "later" (shown, not fundable yet) | "locked" (a condition is missing) | "open". */
export function projectStatus(state, id) {
  const project = PROJECT_BY_ID[id];
  if (!project) return "locked";
  if (projectDone(state, id)) return "done";
  if (project.later) return "later";
  return missingConditions(state, project).length ? "locked" : "open";
}

export const available = (state, id) => projectStatus(state, id) === "open";

const totalCatches = project => project.reqs.reduce((n, r) => n + r.count, 0);

/** Overall progress, 0..1: coins and catches count half each. */
export function completion(state, id) {
  const project = PROJECT_BY_ID[id], e = entryOf(state, id);
  const coins = Math.min(1, e.paid / project.coins);
  const catches = Math.min(1, e.handed.length / totalCatches(project));
  return (coins + catches) / 2;
}

/** The visible stage for the current progress (done is the last one). */
export function stageOf(state, id) {
  const project = PROJECT_BY_ID[id];
  if (projectDone(state, id)) return project.stages.length + 1;
  const f = completion(state, id);
  return project.stages.filter(at => f >= at).length;
}

/** Everything the UI shows for one project. */
export function progressOf(state, id) {
  const project = PROJECT_BY_ID[id], e = entryOf(state, id);
  return {
    project, status: projectStatus(state, id), missing: missingConditions(state, project),
    paid: e.paid, remaining: project.coins - e.paid, fraction: completion(state, id), stage: stageOf(state, id),
    reqs: project.reqs.map(r => ({ ...r, have: handedOf(state, id, r.id) })),
  };
}

/** Does a stored item fit a requirement? Hand-ins draw from the cellar, the truck cooler and the bag; trophies are never touched. */
export function itemFits(req, item) {
  if (!item) return false;
  if (req.kind === "fish") return item.kind !== "game" && FISH_BY_ID[item.speciesId]?.location === req.location;
  if (req.kind === "game") return item.kind === "game" && !!GAME_BY_ID[item.speciesId]?.grounds?.includes(req.ground);
  if (req.kind === "bigGame") return item.kind === "game" && GAME_BY_ID[item.speciesId]?.size === "big";
  if (req.kind === "legend") return item.rarity === "legendary";
  return false;
}

/**
 * Where hand-ins may take items from, in the order auto-fill uses: the cellar first (always, once dug), then the truck cooler
 * (only with `{ cooler: true }`: the caller says the truck is parked near), then the bag.
 */
export const SOURCES = ["cellar", "cooler", "bag"];
const listOf = (state, source) => (source === "cellar" ? state.cellar?.items : source === "cooler" ? (state.vehicles.truck ? state.cooler : null) : state.inventory) ?? [];
const allowed = (source, { cooler = false } = {}) => source !== "cooler" || cooler;

/** Items that would fit a requirement as { item, source } in SOURCES order, cheapest first within a source. */
export function candidates(state, req, opts = {}) {
  return SOURCES.filter(src => allowed(src, opts)).flatMap(source =>
    listOf(state, source).filter(item => itemFits(req, item)).sort((a, b) => a.value - b.value).map(item => ({ item, source })));
}

/** How many matching items sit in the truck cooler (shown as a hint when the truck is not near). */
export const coolerMatches = (state, req) => listOf(state, "cooler").filter(item => itemFits(req, item)).length;

function settle(state, id, events) {
  const project = PROJECT_BY_ID[id], e = state.projects[id];
  const before = e.stage;
  const complete = e.paid >= project.coins && project.reqs.every(r => handedOf(state, id, r.id) >= r.count);
  if (complete) e.done = true;
  e.stage = stageOf(state, id);
  if (e.stage > before) events.push({ type: "stage", id, stage: e.stage, name: project.stageNames?.[e.stage] });
  if (complete) events.push({ type: "done", id });
}

const touch = (state, id) => (state.projects[id] ??= { paid: 0, handed: [], stage: 0, done: false });

/** Pay coins into a project: any amount, clamped to what is left and to what you carry. Returns { paid, events } or null. */
export function pay(state, id, amount) {
  const project = PROJECT_BY_ID[id];
  if (!project || !available(state, id)) return null;
  const sum = Math.min(Math.floor(Number(amount)), project.coins - entryOf(state, id).paid, state.coins);
  if (!(sum >= 1)) return null;
  touch(state, id).paid += sum;
  state.coins -= sum;
  const events = [{ type: "pay", id, amount: sum }];
  settle(state, id, events);
  return { paid: sum, events };
}

/** Find an item by uid in the allowed sources: { source, list, at } or null. */
function locate(state, uid, opts) {
  for (const source of SOURCES) {
    if (!allowed(source, opts)) continue;
    const list = listOf(state, source), at = list.findIndex(item => item.uid === uid);
    if (at >= 0) return { source, list, at };
  }
  return null;
}

/** Hand one item in for one requirement. It leaves the cellar, cooler (when `opts.cooler`) or bag it was in. Returns
 * { item, source, events } or null. */
export function handIn(state, id, reqId, uid, opts = {}) {
  const project = PROJECT_BY_ID[id];
  const req = project?.reqs.find(r => r.id === reqId);
  if (!req || !available(state, id) || handedOf(state, id, reqId) >= req.count) return null;
  const found = locate(state, uid, opts);
  if (!found || !itemFits(req, found.list[found.at])) return null;
  const [item] = found.list.splice(found.at, 1);
  touch(state, id).handed.push(reqId);
  const events = [{ type: "handIn", id, reqId, speciesId: item.speciesId, source: found.source }];
  settle(state, id, events);
  return { item, source: found.source, events };
}

/** Fill a requirement from storage in SOURCES order (cellar, cooler, bag), cheapest first, until it is met or nothing fits.
 * Returns { items: [{ item, source }], events } or null when nothing was handed in. */
export function autoHandIn(state, id, reqId, opts = {}) {
  const project = PROJECT_BY_ID[id], req = project?.reqs.find(r => r.id === reqId);
  if (!req) return null;
  const items = [], events = [];
  while (handedOf(state, id, reqId) < req.count) {
    const next = candidates(state, req, opts)[0];
    if (!next) break;
    const res = handIn(state, id, reqId, next.item.uid, opts);
    if (!res) break;
    items.push({ item: res.item, source: res.source });
    events.push(...res.events);
  }
  return items.length ? { items, events } : null;
}

/**
 * The rectangles of a pier deck: { id, x, z, w, d, ry, y } (centre, size, yaw like the map's piers, deck height). `deck` runs from
 * `from` (shore) to `to`; `fraction` builds only the shore part of it, and `platform` adds the square at the end.
 */
export function pierRects(deck, { fraction = 1, platform = true } = {}) {
  const [x0, z0] = deck.from, [x1, z1] = deck.to, dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), ry = Math.atan2(dx, dz);
  const ux = dx / len, uz = dz / len, d = len * fraction;
  const rects = [{ id: deck.id, x: x0 + ux * d / 2, z: z0 + uz * d / 2, w: deck.w, d, ry, y: deck.y }];
  if (platform && deck.platform && fraction >= 1) {
    const c = deck.platform.d / 2 - 0.3; // overlaps the pier a little
    rects.push({ id: deck.id + "End", x: x1 + ux * c, z: z1 + uz * c, w: deck.platform.w, d: deck.platform.d, ry, y: deck.y });
  }
  return rects;
}

/** Height of an arched deck at `s` units from its `from` end: a slope from y0 to y1 with `rise` extra in the middle. */
export function archHeightAt(deck, s) {
  const len = Math.hypot(deck.to[0] - deck.from[0], deck.to[1] - deck.from[1]), t = Math.min(1, Math.max(0, s / len));
  return deck.y0 + (deck.y1 - deck.y0) * t + deck.rise * 4 * t * (1 - t);
}

/**
 * The walkable ramps of an arched bridge deck: { id, x, z, w, d, ry, y0, y1 } (a sloped deck, see terrain.js), one per span,
 * `${deck.id}${i}`. Neighbouring spans overlap a little so there is no gap to fall through. `fraction` builds only the shore part.
 */
export function archRects(deck, { fraction = 1 } = {}) {
  const [x0, z0] = deck.from, [x1, z1] = deck.to, dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), ry = Math.atan2(dx, dz);
  const ux = dx / len, uz = dz / len, n = deck.spans, rects = [];
  for (let i = 0; i < n; i++) {
    if ((i + 1) / n > fraction + 1e-6) break;
    const a = (i / n) * len - (i > 0 ? 0.3 : 0), b = ((i + 1) / n) * len + (i < n - 1 ? 0.3 : 0), mid = (a + b) / 2;
    rects.push({ id: `${deck.id}${i}`, x: x0 + ux * mid, z: z0 + uz * mid, w: deck.w, d: b - a, ry, y0: archHeightAt(deck, a), y1: archHeightAt(deck, b) });
  }
  return rects;
}

/**
 * The finished project whose deck or islet the player stands on, or null: the id that `pier` species carry (species.pier). Only on
 * land, on foot, on the real deck or its end platform (a project's islet counts too), and only once the project is done (the
 * half-built deck does not count).
 */
export function pierStand(state) {
  const p = state.player;
  if (p.area !== "land" || state.riding) return null;
  const deck = deckAt(p.x, p.z);
  if (!deck) return islandAt(p.x, p.z) && projectDone(state, "islandBridge") ? "islandBridge" : null; // Tern Isle itself
  const project = PROJECTS.find(pr => pr.deck && !pr.deck.ringOnly && deck.id.startsWith(pr.deck.id)); // a ringOnly deck (the lighthouse causeway) is just a way to walk
  return project && projectDone(state, project.id) ? project.id : null;
}

/**
 * The finished project site a cast belongs to, or null: the id that site species carry (species.pier). The pier you stand on, or the
 * lit water around the finished lighthouse (a landing point in the ring on the Sea Shore; the species' own `times` make it a night thing).
 */
export function castSite(state, x, z, location) {
  const stand = pierStand(state);
  if (stand) return stand;
  return location === "sea" && projectDone(state, "lighthouse") && inLitRing(x, z) ? "lighthouse" : null;
}

/**
 * Places a finished project opens up: stepping onto one for the first time shows its welcome message once (state.placesSeen).
 * `toast` says what is there to do, so the payoff of the project is never a guess.
 */
export const PLACES = {
  lighthouse: { project: "lighthouse", toast: "The keeper's skerry. Open the log at the door on the steps (E), and cast into the lit ring at dusk and night." },
  ternIsle: { project: "islandBridge", toast: "Tern Isle. Read the notice, sit on the bench, peek at the nest, and cast off the island: its waters hold fish the beach never sees." },
};

/** The place the player stands in (a PLACES id) or null: on land, on foot, and only once its project is finished. */
export function placeAt(state) {
  const p = state.player;
  if (p.area !== "land" || state.riding) return null;
  if (projectDone(state, "lighthouse") && onLandingArea(p.x, p.z)) return "lighthouse";
  if (projectDone(state, "islandBridge") && islandAt(p.x, p.z)) return "ternIsle";
  return null;
}

/** A saved placesSeen made valid: known ids only, no duplicates. Never throws. */
export const sanitizePlaces = raw => (Array.isArray(raw) ? Object.keys(PLACES).filter(id => raw.includes(id)) : []);

/** Walkable decks that finished projects add to the world: [{ id, x, z, w, d, ry, y }] (see setExtraDecks in terrain.js). */
// They follow what js/render/projects.js draws: the half-built stage (2) already has half a deck you can stand on.
// `doneOnly` decks (the lighthouse causeway) appear when the project is finished; `landing` is one flat extra rectangle (the skerry's platform).
export const projectDecks = state => PROJECTS.filter(p => p.deck).flatMap(p => {
  const stage = stageOf(state, p.id), rects = p.deck.kind === "arch" ? archRects : pierRects;
  if (stage >= p.stages.length + 1) {
    const l = p.deck.landing;
    return [...rects(p.deck), ...(l ? [{ id: `${p.deck.id}Landing`, x: l.x, z: l.z, w: l.w, d: l.d, ry: 0, y: l.y }] : [])];
  }
  return stage >= 2 && !p.deck.doneOnly ? rects(p.deck, { fraction: 0.5 }) : [];
});

// Requirement ids renamed after a first draft (the pier's was "lake"): older saves keep their hand-ins.
const LEGACY_REQ = { forestPier: { lake: "forestLake" } };

/** A saved projects object made valid: known projects only, clamped numbers, handed ids that match a requirement and never
 * exceed its count; done only when the numbers really complete it. Never throws. */
export function sanitizeProjects(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const project of PROJECTS) {
    const r = raw[project.id];
    if (!r || typeof r !== "object") continue;
    const paid = Number.isFinite(r.paid) ? Math.min(project.coins, Math.max(0, Math.floor(r.paid))) : 0;
    const handed = [];
    if (Array.isArray(r.handed)) {
      for (const raw of r.handed) {
        const h = LEGACY_REQ[project.id]?.[raw] ?? raw;
        const req = project.reqs.find(q => q.id === h);
        if (req && handed.filter(x => x === h).length < req.count) handed.push(h);
      }
    }
    const done = r.done === true && paid >= project.coins && project.reqs.every(q => handed.filter(x => x === q.id).length >= q.count);
    out[project.id] = { paid, handed, stage: 0, done };
    out[project.id].stage = stageOf({ projects: out }, project.id);
  }
  return out;
}
