// New-game tutorial: Wren, the village guide, explains the journey and walks the player through a short map tour.
// Plain data + pure rules. state.tutorial is { done: [step ids] } while the tour runs and null otherwise
// (finished, skipped, or a save from before the tour existed).
import { INTERACTIONS } from "./world.js";
import { LAKE_ORDER, REGIONS, BOAT_PRICE, TRAWLER, FISH } from "./content.js";
import { activeOrders, canHandIn } from "./orders.js";
import { pointsFree } from "./skills.js";
import { bagCapacity } from "./economy.js";

export const GUIDE = { name: "Wren", outfit: "guide" };
/** Where Wren waits outside the tour, on the lake path west of the house: tips and a replay of the tour. */
export const GUIDE_HOME = { x: -12.2, z: -1.9, facing: 0.7 };

const spot = id => INTERACTIONS.find(it => it.id === id);
const at = (id, extra = {}) => { const it = spot(id); return { x: it.x, z: it.z, area: it.area, ...extra }; };

/**
 * Tour steps in order. A step is done once its event happened (in any order, so nothing is ever repeated):
 * - guide: where Wren waits (on land) and the waypoints she takes there from the village road;
 * - target: what the guide marker points at ("guide" = Wren herself);
 * - tip: { desk, touch } wording, or a plain string for both.
 */
export const TUTORIAL_STEPS = [
  {
    id: "meet", icon: "chat", title: `Say hello to ${GUIDE.name}`,
    tip: { desk: "Walk over (WASD or click the ground) and press E.", touch: "Walk over with the joystick and tap the action button." },
    guide: { x: 1.8, z: -6.3, facing: 0.2 }, target: "guide",
  },
  {
    id: "orders", icon: "pin", title: "Meet Nell at the notice board",
    tip: `Nell posts village orders. Her first one: ${LAKE_ORDER.count} lake fish.`,
    guide: { x: 2.6, z: -8.7, facing: -0.5 }, target: at("notices"),
  },
  {
    id: "home", icon: "house", title: "Step inside your house",
    tip: "Your home keeps your collection, trophies and bed.",
    guide: { x: -5.4, z: -5.5, facing: -0.6 }, target: at("enter_home"),
  },
  {
    id: "collection", icon: "board", title: "Look at the collection board",
    tip: "Every new species lands here. The bed lets you sleep until any time of day.",
    guide: { x: -5.4, z: -5.5, facing: -0.6 }, target: at("board"),
  },
  {
    id: "lake", icon: "rod", title: "Catch a fish at the lake",
    tip: { desk: "Walk onto the pier and press E to cast.", touch: "Walk onto the pier and tap the action button to cast." },
    phaseTips: {
      cast: "Casting…",
      wait: { desk: "Wait for the bobber to dip. Only a real bite counts!", touch: "Wait for the bobber to dip. Only a real bite counts!" },
      bite: { desk: "Now! Press Space or click!", touch: "Now! Tap!" },
      fight: { desk: "Hold Space (or the mouse) to slide the zone right, let go to drift left. Keep the fish inside!", touch: "Press and hold to slide the zone right, let go to drift left. Keep the fish inside!" },
      lost: { desk: "It got away. No worries: press E to cast again.", touch: "It got away. No worries: tap the action button to cast again." },
    },
    guide: { x: -14.3, z: 2.3, facing: -1.2, via: [[-10.5, -2.6]] }, target: at("spot_lake"),
  },
  {
    id: "shop", icon: "coin", title: "Sell your catch to Mira",
    tip: "Open the shop and sell. Coins buy better rods, reels, lines and bags.",
    guide: { x: 3.4, z: -4.9, facing: 0.6 }, target: at("shop"),
  },
  {
    id: "river", icon: "barrier", title: "Visit the river construction site",
    tip: `Pay the builders ${REGIONS.river.price} coins and the river opens.`,
    guide: { x: 7.3, z: -2.4, facing: -0.3 }, target: at("gate_river"),
  },
  {
    id: "done", icon: "chat", title: `Talk to ${GUIDE.name}`,
    tip: "One last word before you go fishing.",
    guide: { x: 7.3, z: -2.4, facing: -0.3 }, target: "guide",
  },
];
export const STEP_IDS = TUTORIAL_STEPS.map(s => s.id);
const STEP_BY_ID = Object.fromEntries(TUTORIAL_STEPS.map(s => [s.id, s]));

/** The journey Wren explains in her greeting (all numbers come from the game content). */
export const JOURNEY = [
  { icon: "fish", label: "Lake", coins: 0 },
  { icon: "barrier", label: "River", coins: REGIONS.river.price },
  { icon: "barrier", label: "Sea", coins: REGIONS.sea.price },
  { icon: "boat", label: "Boat", coins: BOAT_PRICE },
  { icon: "trawler", label: "Trench", coins: TRAWLER.price },
];
export const SPECIES_COUNT = FISH.length;

export function startTutorial() { return { done: [] }; }

/** Saves: keep only known step ids, in tour order. Anything malformed means no tour (never throws). */
export function sanitizeTutorial(data) {
  if (!data || typeof data !== "object" || !Array.isArray(data.done)) return null;
  const done = STEP_IDS.filter(id => data.done.includes(id));
  return done.length >= STEP_IDS.length ? null : { done };
}

export const tutorialActive = state => !!state.tutorial;

/** The first step not yet done, or null when no tour runs. */
export function currentStep(state) {
  if (!state.tutorial) return null;
  return TUTORIAL_STEPS.find(s => !state.tutorial.done.includes(s.id)) ?? null;
}

export function stepNumber(state) {
  const step = currentStep(state);
  return step ? STEP_IDS.indexOf(step.id) + 1 : 0;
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

const GATE = spot("gate_river");
/** Steps the player completes just by being somewhere (checked every frame). Returns the step id or null. */
export function observeTutorial(state) {
  if (!state.tutorial) return null;
  const p = state.player, done = state.tutorial.done;
  if (!done.includes("home") && p.area === "home") return "home";
  if (!done.includes("river") && p.area === "land" && Math.hypot(p.x - GATE.x, p.z - GATE.z) < GATE.r + 0.6) return "river";
  return null;
}

/** Where Wren stands: at the current step's stop, otherwise at her own spot. */
export function guideSpot(state) {
  return currentStep(state)?.guide ?? GUIDE_HOME;
}

/** Start the tour again from Wren's spot (her greeting counts as the first step). */
export function replayTutorial(state) {
  state.tutorial = { done: state.unlocked.includes("river") ? ["meet", "river"] : ["meet"] };
}

/** Up to four tips that fit where the player is right now, most pressing first. */
export function tipsFor(state) {
  const tips = [];
  const add = (when, icon, text) => { if (when) tips.push({ icon, text }); };
  const price = n => n.toLocaleString("en");
  add(state.inventory.length >= bagCapacity(state), "bag", "Your bag is full. Sell to Mira, or buy a bigger bag there.");
  add(activeOrders(state).some(o => canHandIn(state, o)), "pin", "An order is complete. Claim your reward from Nell.");
  add(pointsFree(state) > 0, "sprout", "You have unspent skill points. Open your skills.");
  add(!state.unlocked.includes("river"), "barrier", state.lakeOrder.done
    ? `Save ${price(REGIONS.river.price)} coins and pay the builders to open the river.`
    : `Catch ${LAKE_ORDER.count} lake fish for Nell, then save ${price(REGIONS.river.price)} coins for the river.`);
  add(state.unlocked.includes("river") && !state.unlocked.includes("sea"), "barrier", `Save ${price(REGIONS.sea.price)} coins to open the way to the sea.`);
  add(state.unlocked.includes("sea") && !state.boatOwned, "boat", `Captain Olsen sells a boat at the dock for ${price(BOAT_PRICE)} coins.`);
  add(state.boatOwned && !state.trawlerOwned, "trawler", "The old pier has a wreck. Fix it up to reach the Deep Trench.");
  add(true, "pin", "Every matching catch counts toward your orders, so sell fish whenever you like.");
  add(true, "fish", "Fish change with the time of day and the weather. Check the notice board rumours.");
  add(true, "house", "Sleep in your bed to skip to the time of day you need.");
  return tips.slice(0, 4);
}

/** Waypoints Wren walks from one stand to another: down to the village road, along it, then up to the stand. */
export function guideRoute(from, to) {
  if (from.x === to.x && from.z === to.z) return [];
  const road = s => [Math.max(-10.5, Math.min(8.5, s.x)), -4];
  return [...[...(from.via ?? [])].reverse(), road(from), road(to), ...(to.via ?? []), [to.x, to.z]];
}

const EXITS = { home: spot("exit_home"), offshore: spot("return"), trench: spot("return_trench") };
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
export function stepTip(step, { touch = false, phase = null, lost = false } = {}) {
  let tip = step.tip;
  if (step.phaseTips) {
    if (phase && step.phaseTips[phase]) tip = step.phaseTips[phase];
    else if (!phase && lost) tip = step.phaseTips.lost;
  }
  return typeof tip === "string" ? tip : touch ? tip.touch : tip.desk;
}
