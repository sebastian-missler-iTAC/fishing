// The running game's state and random stream. They are replaced as a whole when a game starts or the player returns to
// the title (js/main.js calls setRun), so modules import the live bindings instead of holding a stale reference.
import { createState } from "./state.js";
import { createRng } from "./rng.js";

export let state = createState();
export let rng = createRng(state.rngSeed);

export function setRun(nextState, nextRng) {
  state = nextState;
  rng = nextRng;
}
