// The live scene behind the title screen: while the title shows, the real renderer draws one of a few beautiful spots (the finished
// Forest Lake Pier, the village plaza at golden hour, the relit lighthouse at dusk) with a slow drifting camera. The painted still
// (assets/art/title.webp, the `.title-screen` ::before) is the instant first paint and the fallback: it only fades away (CSS, 0.8 s)
// once a live frame was drawn, and comes back for good if drawing fails. Everything here acts on the throwaway state the title menu
// holds (`setGameState()` with no data), so nothing is saved; a started game replaces it. Wired up by js/main.js.
import { state } from "../game/runtime.js";
import { advanceTime, dayFraction } from "../game/time.js";
import { PROJECT_BY_ID, DAY_LENGTH_MS } from "../game/content.js";

const STILL = { paid: 0, handed: [], stage: 0, done: true };
const DRIFT_S = 70;        // seconds for one slow sway of the camera
const YAW = 0.085;         // radians of orbit to each side (about 5 degrees)
const SLIDE = 2.4;         // world units of sideways drift to each side
const TIME_SPEED = 1;      // game clock speed while the title shows: real time, so the villagers' feet match their ground speed
const LAST_LIGHT = 0.745;  // the villagers' clock starts over here (it never stops: a stopped clock froze their poses while their walk
                           // animation kept going, so they walked in place). The light does not follow this clock: it stays at the spot's
                           // hour with a slow breath (`lightMs`), so the only thing that restarts is the people, behind the painted still
const LIGHT_SWAY = 0.012;  // fraction of a day the light breathes to each side (the same period as the camera, so it loops seamlessly)
const VEIL_S = 1.0;        // the painted still covers the world this long (its fade is 0.8 s) while the villagers' clock restarts
const VISIT_KEY = "driftwood-cove-title-visit";

// Each spot: the hour (`f`, fraction of the day), the view height relative to the game's (`zoom`), where the camera looks (`focus`) and
// how far that is moved sideways (`shift`, world units along the screen's right axis, so the subject sits left of the centred title
// card) and along the ground's up axis (`lift`), and where the hero stands.
function pierSpot() {
  const { deck } = PROJECT_BY_ID.forestPier, [x0, z0] = deck.from, [x1, z1] = deck.to;
  const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len;
  const at = t => ({ x: x0 + ux * t, z: z0 + uz * t });
  const me = at(len - 5.2), focus = at(len - 1.5);
  return { id: "pier", f: 0.59, zoom: 1.5, shift: 14, lift: 1, player: { ...me, facing: Math.atan2(ux, uz) }, focus: { ...focus, y: deck.y } };
}

const SPOTS = [
  pierSpot(),
  { id: "village", f: 0.6, zoom: 1.45, shift: -13, lift: 0, player: { x: 4.5, z: -3.5, facing: 0.5 }, focus: { x: 0, z: 1, y: 0.6 } },
  { id: "lighthouse", f: 0.68, zoom: 1.7, shift: 14, lift: -4, player: { x: 30, z: 88, facing: 0.35 }, focus: { x: 34, z: 104, y: 0.4 } },
];

export function createTitleScene({ game, renderer, syncProjects }) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const screen = document.getElementById("title-screen");
  const query = new URLSearchParams(location.search);
  const wanted = query.get("titlespot"); // tests: pin a spot
  let spot = SPOTS[0], visit = 0, failed = query.has("nolive"), shown = false;
  const camera = { x: 0, y: 0, z: 0, yaw: 0, slide: 0, lift: 0, lightMs: 0 }; // reused every frame
  let veil = 0; // seconds the painted still still covers the world while the clock restarts (0 = the live world shows)

  // A different spot on each visit (the counter lives in the browser; without storage it is random).
  try { visit = (Number(localStorage.getItem(VISIT_KEY)) || 0) + 1; localStorage.setItem(VISIT_KEY, String(visit)); } catch { visit = Math.floor(Math.random() * 1000); }

  /** Whether the live scene is what is drawn: on the title (not while a game starts behind the slideshow), tab visible, WebGL fine. */
  const live = () => game.menu && !game.starting && !failed && !document.hidden;

  /** Put the (throwaway) title state on the spot: the finished projects, the hero, a pretty hour. */
  function prepare() {
    if (failed) return;
    spot = SPOTS.find(s => s.id === wanted) ?? SPOTS[visit % SPOTS.length];
    state.projects = { forestPier: { ...STILL }, lighthouse: { ...STILL } };
    Object.assign(state.player, spot.player, { area: "land" });
    state.timeMs = Math.floor(spot.f * DAY_LENGTH_MS);
    veil = 0;
    syncProjects();
  }

  /** Once per drawn title frame: the slow clock, the wide view and the drifting camera for `renderer.render({ title })`. */
  function frame(dt, elapsed) {
    if (veil > 0) { // the still covers the world: restart the villagers' clock unseen, then let the live world fade back in
      veil -= dt;
      if (veil <= 0) { state.timeMs = Math.floor(spot.f * DAY_LENGTH_MS); shown = false; }
    } else {
      advanceTime(state, dt * 1000 * TIME_SPEED);
      if (dayFraction(state.timeMs) >= LAST_LIGHT) { veil = VEIL_S; screen?.classList.remove("live"); shown = true; } // `drawn()` brings the live world back
    }
    renderer.setTitleView(spot.zoom);
    const phase = reduced ? 0 : Math.sin((elapsed / DRIFT_S) * Math.PI * 2);
    camera.lightMs = Math.floor((spot.f + phase * LIGHT_SWAY) * DAY_LENGTH_MS);
    camera.x = spot.focus.x; camera.y = spot.focus.y; camera.z = spot.focus.z;
    camera.yaw = phase * YAW; camera.slide = spot.shift + phase * SLIDE; camera.lift = spot.lift;
    return camera;
  }

  /** Not on the live title (a game is starting or running): the game's own view size and pixel ratio. */
  const leave = () => renderer.setTitleView(1);

  /** The first live frame was drawn: the painted still fades out (it keeps fading in and out with the class, never twice at once). */
  function drawn() {
    if (shown || failed) return;
    shown = true;
    screen?.classList.add("live");
  }

  /** Drawing failed: the painted still stays for good. */
  function fail(err) {
    console.warn("Live title scene disabled:", err);
    failed = true;
    shown = false;
    screen?.classList.remove("live");
    renderer.setTitleView(1);
  }

  return { live, prepare, frame, leave, drawn, fail };
}
