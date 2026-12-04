// Hugo's hunting tour: starts when the player buys a weapon from him (the bow, later the rifle) and walks them through
// a first hunt with the same HUD card and ground beacon as Wren's tour. Plain data + pure rules.
// state.huntTour is { weapon, done: [step ids] } while it runs and null otherwise.
// Hugo's lodge stands inside the Whispering Woods, so the tour starts right at the first animal.
// Steps form a chain: an event also completes every step before it (you can't sell an animal you never shot).
import { INTERACTIONS } from "./world.js";

export const HUNTER = { name: "Hugo" };

const HUNTER_SHOP = () => { const it = INTERACTIONS.find(i => i.type === "shop" && i.shop === "hunter"); return { x: it.x, z: it.z, area: "land" }; };

/**
 * Steps per weapon. target: a fixed point, or "animal" / "bundle" (the nearest one, filled in by the game).
 * tip: { desk, touch } or a string; woundTip replaces the tip while a hit animal is limping.
 */
export const HUNT_TOURS = {
  bow: [
    { id: "spot", icon: "paw", title: "Sneak up on an animal",
      tip: { desk: "Hold Shift to sneak. Walking animals hear you from far away, standing still is quietest.", touch: "Move slowly and stop often. Animals notice you by distance and noise." }, target: "animal" },
    { id: "shot", icon: "bow", title: "Aim and shoot",
      tip: { desk: "Point with the mouse. Hold the mouse button or Space: the circle shrinks while you stand still. Let go to shoot.", touch: "Hold the shoot button: the circle shrinks while you stand still. Let go to shoot." }, target: "animal" },
    { id: "down", icon: "target", title: "Bring an animal down",
      tip: "Aim at the chest for a clean shot. Trees and rocks stop arrows, and the wind pushes them a little.",
      woundTip: "It's wounded and limping. Follow it and shoot again before it gets away!", target: "animal" },
    { id: "pickup", icon: "bag", title: "Pick up your animal", tip: { desk: "Walk over the bundle or press E. It goes into your bag like a fish.", touch: "Walk over the bundle or tap the action button. It goes into your bag like a fish." }, target: "bundle" },
    { id: "sell", icon: "coin", title: "Sell it to Hugo", tip: "Hugo pays full price for animals. Mira and the kiosks pay 90%.", target: HUNTER_SHOP },
  ],
  rifle: [
    { id: "long", icon: "target", title: "Take a long shot", tip: "The rifle reaches more than twice as far as a bow. Line up an animal 20 or more steps away and shoot.", target: "animal" },
    { id: "down", icon: "target", title: "Bring an animal down", tip: "Every rifle shot is loud: animals nearby flee and the area stays quiet for a minute.", woundTip: "It's wounded. Shoot again before it gets away!", target: "animal" },
    { id: "pickup", icon: "bag", title: "Pick up your animal", tip: "Walk over the bundle or press E.", target: "bundle" },
  ],
};

export const stepsOf = state => HUNT_TOURS[state.huntTour?.weapon] ?? null;

export function startHuntTour(weapon) {
  return HUNT_TOURS[weapon] ? { weapon, done: [] } : null;
}

/** Saves: a known weapon the player owns, known step ids. Anything else means no tour (never throws). */
export function sanitizeHuntTour(data, weapons = []) {
  if (!data || typeof data !== "object" || !HUNT_TOURS[data.weapon] || !weapons.includes(data.weapon) || !Array.isArray(data.done)) return null;
  const ids = HUNT_TOURS[data.weapon].map(s => s.id);
  const done = ids.filter(id => data.done.includes(id));
  return done.length >= ids.length ? null : { weapon: data.weapon, done };
}

export function currentHuntStep(state) {
  const steps = stepsOf(state);
  return steps ? steps.find(s => !state.huntTour.done.includes(s.id)) ?? null : null;
}

/** Record an event: "step" when the objective moved on, "done" when the tour ended, false when nothing changed. */
export function completeHuntStep(state, id) {
  const steps = stepsOf(state);
  const index = steps ? steps.findIndex(s => s.id === id) : -1;
  if (index < 0 || state.huntTour.done.includes(id)) return false;
  const keep = new Set([...state.huntTour.done, ...steps.slice(0, index + 1).map(s => s.id)]);
  state.huntTour.done = steps.filter(s => keep.has(s.id)).map(s => s.id);
  if (!currentHuntStep(state)) { state.huntTour = null; return "done"; }
  return "step";
}

export function skipHuntTour(state) {
  if (!state.huntTour) return false;
  state.huntTour = null;
  return true;
}

/** Where the beacon points: the step's place, or the nearest animal / bundle the game passes in. */
export function huntTourTarget(state, { animal = null, bundle = null } = {}) {
  const step = currentHuntStep(state);
  if (!step || state.player.area !== "land") return null;
  if (step.target === "animal") return animal ? { x: animal.x, z: animal.z, area: "land" } : null;
  if (step.target === "bundle") return bundle ? { x: bundle.x, z: bundle.z, area: "land" } : null;
  return step.target();
}

export function huntStepTip(step, { touch = false, wounded = false } = {}) {
  const tip = wounded && step.woundTip ? step.woundTip : step.tip;
  return typeof tip === "string" ? tip : touch ? tip.touch : tip.desk;
}
