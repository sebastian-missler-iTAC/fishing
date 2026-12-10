// New-game tutorial: Wren, the village guide, explains the journey and walks the player through a short map tour.
// Plain data + pure rules. state.tutorial is { done: [step ids] } while the tour runs and null otherwise
// (finished, skipped, or a save from before the tour existed).
import { INTERACTIONS } from "./world.js";
import { MAP } from "./map.js";
import { LAKE_ORDER, PERMITS, PERMIT_BY_ID, BOAT_PRICE, TRAWLER, FISH } from "./content.js";
import { activeOrders, canHandIn } from "./orders.js";
import { pointsFree } from "./skills.js";
import { bagCapacity } from "./economy.js";

export const GUIDE = { name: "Wren", outfit: "guide" };
/** Where Wren waits outside the tour, on the pond path south-west of the house (MAP poi "guide"): tips and a replay of the tour. */
export const GUIDE_HOME = { x: MAP.pois.find(p => p.id === "guide").x, z: MAP.pois.find(p => p.id === "guide").z, facing: 0.7 };

const spot = id => INTERACTIONS.find(it => it.id === id);
const at = (id, extra = {}) => { const it = spot(id); return { x: it.x, z: it.z, area: it.area, ...extra }; };
/** The Village Pond's shore where the tour points (a good place to cast from; free casting works anywhere on the bank). */
const POND_SHORE = { x: -31.4, z: 13.4, area: "land" };

/**
 * Tour steps in order. A step is done once its event happened (in any order, so nothing is ever repeated):
 * - guide: where Wren waits (on land); she walks there along the roads and paths (see guideRoute);
 * - target: what the guide marker points at ("guide" = Wren herself);
 * - tip: { desk, touch } wording, or a plain string for both.
 */
export const TUTORIAL_STEPS = [
  {
    id: "meet", icon: "chat", title: `Say hello to ${GUIDE.name}`,
    tip: { desk: "Walk over (WASD) and press E.", touch: "Walk over with the joystick and tap the action button." },
    guide: { x: -21.4, z: -8.6, facing: 0.2 }, target: "guide",
  },
  {
    id: "hotbar", icon: "bag", title: "Try your quick slots",
    tip: { desk: "The bar at the bottom holds your rod, bait and bag. Click a slot, or press 1, B (bait) or I (bag).", touch: "The bar at the bottom holds your rod, bait and bag. Tap a slot to try it." },
    guide: { x: -21.4, z: -8.6, facing: 0.2 }, target: "guide",
  },
  {
    id: "orders", icon: "pin", title: "Open the notice board",
    tip: { desk: `Nell posts village orders and rumours. Talk to her, or press O from anywhere. First order: ${LAKE_ORDER.count} pond fish.`, touch: `Nell posts village orders and rumours. Talk to her, or tap the orders button. First order: ${LAKE_ORDER.count} pond fish.` },
    tipClaimed: { desk: "Nell posts village orders and rumours. Talk to her, or press O from anywhere. Your welcome order is already done.", touch: "Nell posts village orders and rumours. Talk to her, or tap the orders button. Your welcome order is already done." },
    guide: { x: 1.9, z: 0.6, facing: -0.5 }, target: at("notices"),
  },
  {
    id: "lake", icon: "rod", title: "Catch a fish at the Village Pond",
    tip: { desk: "Walk to the pond bank, aim the mouse at the water, hold the mouse button (or Space) to cast and let go to throw!", touch: "Walk to the pond bank, face the water, hold the cast button and let go to throw!" },
    phaseTips: {
      cast: "Casting…",
      wait: { desk: "Wait for the bobber to dip. Only a real bite counts!", touch: "Wait for the bobber to dip. Only a real bite counts!" },
      bite: { desk: "Now! Press Space or click!", touch: "Now! Tap!" },
      fight: { desk: "Hold Space (or the mouse) to slide the zone right, let go to drift left. Keep the fish inside!", touch: "Press and hold to slide the zone right, let go to drift left. Keep the fish inside!" },
      lost: { desk: "It got away. No worries: hold the mouse button and cast again.", touch: "It got away. No worries: hold the cast button and cast again." },
    },
    guide: { x: -29.4, z: 12.0, facing: -1.2 }, target: POND_SHORE,
  },
  {
    id: "shop", icon: "coin", title: "Sell your catch to Mira",
    tip: "Open the shop and sell. Mira sells bags; rods, reels, lines and bait are at Hook & Reel.",
    guide: { x: 22.4, z: -9.2, facing: 0.6 }, target: at("shop"),
  },
  {
    id: "garage", icon: "bike", title: "Peek into Rosa's garage",
    tip: "Rosa sells bikes and trucks for covering ground faster. Just looking is free.",
    guide: { x: 39.2, z: -19.6, facing: 0.5 }, target: at("garage"),
  },
  {
    id: "permits", icon: "permit", title: "Visit the Permit Office",
    tip: `Agnes sells fishing permits for new waters. The Forest Lake permit costs ${PERMIT_BY_ID.forestLake.price} coins.`,
    guide: { x: -7.4, z: -17.2, facing: -1.9 }, target: at("permits"),
  },
  {
    id: "map", icon: "map", title: "Open your map",
    tip: { desk: "Press M (or the map button) to see the whole region, your permits and every shop.", touch: "Tap the map button to see the whole region, your permits and every shop." },
    guide: { x: -7.4, z: -17.2, facing: -1.9 }, target: "guide",
  },
  {
    id: "kiosk", icon: "coin", title: "Visit the Beach Kiosk",
    tip: "Kiosks out in the wild buy fish at 90% and sell the bait that suits the water. Follow the road south.",
    guide: { x: -21.6, z: 82.4, facing: 0.8 }, target: at("shop_beachKiosk"),
  },
  {
    id: "done", icon: "chat", title: `Talk to ${GUIDE.name}`,
    tip: "One last word before you go fishing.",
    guide: { x: -7.4, z: -17.2, facing: -1.9 }, target: "guide",
  },
];
export const STEP_IDS = TUTORIAL_STEPS.map(s => s.id);
const STEP_BY_ID = Object.fromEntries(TUTORIAL_STEPS.map(s => [s.id, s]));

/** The journey Wren explains in her greeting (all numbers come from the game content). */
export const JOURNEY = [
  { icon: "pond", label: "Village Pond", coins: 0 },
  ...PERMITS.map(p => ({ icon: p.icon, label: p.name, coins: p.price })),
  { icon: "boat", label: "Boat", coins: BOAT_PRICE },
  { icon: "trawler", label: "Deep Trench", coins: TRAWLER.price },
];
export const SPECIES_COUNT = FISH.length;

export function startTutorial() { return { done: [] }; }

/** Saves: keep only known step ids, in tour order. Anything malformed means no tour (never throws). */
export function sanitizeTutorial(data) {
  if (!data || typeof data !== "object" || !Array.isArray(data.done)) return null;
  const done = STEP_IDS.filter(id => data.done.includes(id));
  return done.length >= STEP_IDS.length ? null : { done };
}

/** The first step not yet done, or null when no tour runs. */
export function currentStep(state) {
  if (!state.tutorial) return null;
  return TUTORIAL_STEPS.find(s => !state.tutorial.done.includes(s.id)) ?? null;
}

/**
 * Mark a step's event as done. Returns "step" when the current objective moved on, "done" when the tour ended,
 * true for an event recorded ahead of time, and false when nothing changed. The final talk ends the tour.
 */
export function completeStep(state, id) {
  if (!state.tutorial || !STEP_BY_ID[id] || state.tutorial.done.includes(id)) return false;
  if (id === "done" && currentStep(state)?.id !== "done") return false; // the goodbye only once everything else is done
  const before = currentStep(state);
  state.tutorial.done = STEP_IDS.filter(s => s === id || state.tutorial.done.includes(s));
  if (!currentStep(state)) { state.tutorial = null; return "done"; }
  return currentStep(state) !== before ? "step" : true;
}

export function skipTutorial(state) {
  if (!state.tutorial) return false;
  state.tutorial = null;
  return true;
}

/** Where Wren stands: at the current step's stop, otherwise at her own spot. */
export function guideSpot(state) {
  return currentStep(state)?.guide ?? GUIDE_HOME;
}

/** Start the tour again from Wren's spot (her greeting counts as the first step). */
export function replayTutorial(state) {
  state.tutorial = { done: state.permits.includes("forestLake") ? ["meet", "permits"] : ["meet"] };
}

/** Up to four tips that fit where the player is right now, most pressing first. */
export function tipsFor(state) {
  const tips = [];
  const add = (when, icon, text) => { if (when) tips.push({ icon, text }); };
  const price = n => n.toLocaleString("en");
  add(state.inventory.length >= bagCapacity(state), "bag", "Your bag is full. Sell to Mira (or any kiosk), or buy a bigger bag from Mira.");
  add(activeOrders(state).some(o => canHandIn(state, o)), "pin", "An order is complete. Claim your reward from Nell.");
  add(pointsFree(state) > 0, "sprout", "You have unspent skill points. Open your skills.");
  const next = PERMITS.find(p => !state.permits.includes(p.id));
  add(!state.permits.includes("forestLake"), "permit", state.lakeOrder.done
    ? `Save ${price(PERMIT_BY_ID.forestLake.price)} coins for the Forest Lake permit at the Permit Office.`
    : `Catch ${LAKE_ORDER.count} pond fish for Nell, then save ${price(PERMIT_BY_ID.forestLake.price)} coins for the Forest Lake permit.`);
  add(state.permits.includes("forestLake") && !!next, "permit", next ? `Next permit: ${next.name} for ${price(next.price)} coins at the Permit Office.` : "");
  add(true, "rod", "Aim with the mouse, hold the mouse button (or Space) to charge a cast and let go to throw. A longer hold throws further, and long casts into deep water can bring rarer fish.");
  add(state.permits.includes("sea") && !state.boatOwned, "boat", `Captain Olsen sells a boat at the dock for ${price(BOAT_PRICE)} coins.`);
  add(state.boatOwned && !state.trawlerOwned, "trawler", "The old pier has a wreck. Fix it up to reach the Deep Trench.");
  add(true, "rod", "Finn at Hook & Reel sells rods, reels, lines and bait. Press B to switch bait; kiosks sell it too.");
  add(true, "pin", "Every matching catch counts toward your orders, so sell fish whenever you like.");
  add(true, "fish", "Fish change with the time of day and the weather. Check the notice board rumours.");
  add(true, "house", "Sleep in your bed to skip to the time of day you need.");
  return tips.slice(0, 4);
}

// --- Wren's routes: shortest path along the roads, trails and paths of the map ---------------------------------
const SNAP = 1.6; // a line whose vertex is this close to another line is joined to it
let graph = null;
const keyOf = (x, z) => `${Math.round(x * 100)},${Math.round(z * 100)}`;

function nearestOnSegment(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], len2 = dx * dx + dz * dz;
  const t = len2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / len2)) : 0;
  const px = a[0] + dx * t, pz = a[1] + dz * t;
  return { t, px, pz, d: Math.hypot(x - px, z - pz) };
}

function buildGraph() {
  const lines = MAP.roads.map(r => r.points);
  const inserts = lines.map(() => []); // points where another line's vertex meets a segment
  const links = []; // vertex -> point on another line
  lines.forEach((a, ai) => a.forEach(v => lines.forEach((b, bi) => {
    if (ai === bi) return;
    for (let i = 0; i < b.length - 1; i++) {
      const n = nearestOnSegment(v[0], v[1], b[i], b[i + 1]);
      if (n.d > SNAP) continue;
      if (n.t < 0.02) links.push([v, b[i]]);
      else if (n.t > 0.98) links.push([v, b[i + 1]]);
      else { inserts[bi].push({ i, t: n.t, p: [n.px, n.pz] }); links.push([v, [n.px, n.pz]]); }
    }
  })));
  const nodes = new Map(); // key -> { id, x, z, edges: [[id, cost]] }
  const node = ([x, z]) => {
    const k = keyOf(x, z);
    if (!nodes.has(k)) nodes.set(k, { id: nodes.size, x, z, edges: [] });
    return nodes.get(k);
  };
  const link = (a, b) => {
    if (a === b) return;
    const cost = Math.hypot(a.x - b.x, a.z - b.z);
    a.edges.push([b, cost]);
    b.edges.push([a, cost]);
  };
  const segments = []; // the lines with their inserted points, as consecutive node pairs
  lines.forEach((pts, li) => {
    const pathNodes = [];
    pts.forEach((p, i) => {
      pathNodes.push(node(p));
      for (const ins of inserts[li].filter(e => e.i === i).sort((x, y) => x.t - y.t)) pathNodes.push(node(ins.p));
    });
    for (let i = 0; i < pathNodes.length - 1; i++) { link(pathNodes[i], pathNodes[i + 1]); segments.push([pathNodes[i], pathNodes[i + 1]]); }
  });
  for (const [a, b] of links) link(node(a), node(b));
  return { segments };
}

/** Waypoints Wren walks from one stand to another: onto the nearest road, along the network, then off to the stand. */
export function guideRoute(from, to) {
  if (from.x === to.x && from.z === to.z) return [];
  graph ??= buildGraph();
  const snap = p => {
    let best = null;
    for (const [a, b] of graph.segments) {
      const n = nearestOnSegment(p.x, p.z, [a.x, a.z], [b.x, b.z]);
      if (!best || n.d < best.d) best = { ...n, a, b };
    }
    return best;
  };
  const s = snap(from), e = snap(to);
  const goal = [to.x, to.z];
  if (!s || !e || Math.hypot(from.x - to.x, from.z - to.z) < 6) return [goal];
  // Dijkstra from the start's projection (virtual node linked to both ends of its segment) to the end's projection.
  const dist = new Map(), prev = new Map(), open = new Set();
  const START = { x: s.px, z: s.pz, id: "start" }, END = { x: e.px, z: e.pz, id: "end" };
  const edgesOf = n => {
    if (n === START) return [[s.a, Math.hypot(s.a.x - s.px, s.a.z - s.pz)], [s.b, Math.hypot(s.b.x - s.px, s.b.z - s.pz)]];
    const out = [...n.edges];
    if (n === e.a) out.push([END, Math.hypot(e.a.x - e.px, e.a.z - e.pz)]);
    if (n === e.b) out.push([END, Math.hypot(e.b.x - e.px, e.b.z - e.pz)]);
    return out;
  };
  dist.set(START, 0); open.add(START);
  if (s.a === e.a && s.b === e.b) { dist.set(END, Math.hypot(s.px - e.px, s.pz - e.pz)); prev.set(END, START); } // same segment
  while (open.size) {
    let cur = null;
    for (const n of open) if (cur === null || dist.get(n) < dist.get(cur)) cur = n;
    open.delete(cur);
    if (cur === END) break;
    for (const [next, cost] of edgesOf(cur)) {
      const d = dist.get(cur) + cost;
      if (d < (dist.get(next) ?? Infinity)) { dist.set(next, d); prev.set(next, cur); open.add(next); }
    }
  }
  if (!prev.has(END)) return [goal];
  const path = [];
  for (let n = END; n; n = prev.get(n)) path.unshift([n.x, n.z]);
  return [...path, goal];
}

const EXITS = { home: spot("exit_home"), offshore: spot("return"), trench: spot("return_trench"), mine: spot("exit_mine") };
const ENTRANCES = { home: spot("enter_home") };
/**
 * The point the guide marker shows in the player's current area: the step's target, or the door / boat that leads
 * towards it. Null when there is nothing to point at.
 */
export function guideTarget(state) {
  const step = currentStep(state);
  if (!step) return null;
  const goal = step.target === "guide" ? { ...step.guide, area: "land", guide: true } : step.target;
  const area = state.player.area;
  if (goal.area === area) return goal;
  if (area !== "land") return { x: EXITS[area].x, z: EXITS[area].z, area, door: true };
  const door = ENTRANCES[goal.area];
  return door ? { x: door.x, z: door.z, area, door: true } : null;
}

/** "Talk to Wren" when the player stands next to her (on land). */
export function guideInteraction(state) {
  const g = guideSpot(state);
  const p = state.player;
  if (p.area !== "land" || Math.hypot(p.x - g.x, p.z - g.z) > 1.9) return null;
  return { id: "guide", type: "guide", area: "land", x: g.x, z: g.z, r: 1.9, label: `Talk to ${GUIDE.name}` };
}

/** Objective tip for the current step; the lake step follows the fishing session's phase. */
export function stepTip(step, { touch = false, phase = null, lost = false, orderClaimed = false } = {}) {
  let tip = orderClaimed && step.tipClaimed ? step.tipClaimed : step.tip;
  if (step.phaseTips) {
    if (phase && step.phaseTips[phase]) tip = step.phaseTips[phase];
    else if (!phase && lost) tip = step.phaseTips.lost;
  }
  return typeof tip === "string" ? tip : touch ? tip.touch : tip.desk;
}
