// Reusable cutscene helper: scripts the cutscene view (js/ui/cutscene.js) and owns the scripted camera. While a cutscene is active the
// dialog is open (the game's input is locked by that), the HUD is hidden (body.cine) and `camera(dt)` returns the camera for
// renderer.render({ cine }) instead of the follow camera. Scripts are plain async functions:
//   await cutscene.start({ bars: "full" });  await cutscene.cutTo(() => cutscene.place(shot));  await cutscene.story(cards);
//   const id = await cutscene.say({ name, outfit, lines, choices });  await cutscene.end();
// Wired up by js/main.js; used by the intro and the tour beats in js/app/tours.js.
import { state } from "../game/runtime.js";
import { standHeight } from "../game/terrain.js";

const ZERO = { x: 0, z: 0, y: 0, lift: 0, slide: 0, yaw: 0 };
const smooth = t => t * t * (3 - 2 * t);

export function createCutscene({ view, reduced = matchMedia("(prefers-reduced-motion: reduce)").matches }) {
  let active = false;
  let skipped = false;
  const cam = { ...ZERO, zoom: 1 };
  let move = null; // { from, to, t, ms, ease }

  /** The follow camera's own view of the player, as a shot point. */
  const playerPoint = () => ({ ...ZERO, x: state.player.x, z: state.player.z });
  const pointOf = p => ({ ...ZERO, ...p });

  /** Cut: put the camera on `shot` (a point, or a { from, to, ms, zoom } shot: starts at `from` and drifts to `to`). */
  function place(shot) {
    move = null;
    const s = shot.from ? shot : { from: shot, zoom: shot.zoom };
    Object.assign(cam, pointOf(s.from), { zoom: s.zoom ?? 1 });
    if (s.to && !reduced) move = { from: pointOf(s.from), to: pointOf(s.to), t: 0, ms: s.ms ?? 10000, ease: false };
  }
  /** Glide the camera from where it is to `point` (same zoom). */
  function glide(point, ms = 900) {
    if (reduced) { Object.assign(cam, pointOf(point)); move = null; return; }
    move = { from: { x: cam.x, z: cam.z, y: cam.y, lift: cam.lift, slide: cam.slide, yaw: cam.yaw }, to: pointOf(point), t: 0, ms, ease: true };
  }

  /** Per frame: the camera for the renderer, or null when no cutscene runs. */
  function camera(dt) {
    if (!active) return null;
    if (move) {
      move.t = Math.min(1, move.t + (dt * 1000) / move.ms);
      const k = move.ease ? smooth(move.t) : move.t;
      for (const key of Object.keys(ZERO)) cam[key] = move.from[key] + (move.to[key] - move.from[key]) * k;
      if (move.t >= 1) move = null;
    }
    cam.y = Math.max(cam.y, standHeight(cam.x, cam.z));
    return cam;
  }

  async function start({ bars = "thin", black = false } = {}) {
    if (active) return;
    active = true;
    skipped = false;
    document.body.classList.add("cine");
    place(playerPoint());
    view.open();
    if (black) view.dipNow(true);
    view.setBars("none");
    await view.wait(30);
    view.setBars(bars);
  }

  function end() {
    if (!active) return;
    view.close();
    view.hideSay();
    active = false;
    move = null;
    document.body.classList.remove("cine");
  }

  /** Dip to black, run `change` (move the camera, change the bars), come back. */
  async function cutTo(change) {
    await view.dip(true);
    change();
    await view.wait(100);
    await view.dip(false);
  }

  /** The story cards: each one a camera shot and a typed card. Resolves true when played to the end, false when skipped. */
  async function story(cards) {
    view.setBars("full");
    for (const card of cards) {
      place(card.shot);
      view.hideSay();
      const shown = view.card(card.text, { skippable: true });
      await view.dip(false);
      const r = await shown;
      if (r === "skip") { skipped = true; break; }
      await view.dip(true);
      view.clearCard();
    }
    if (skipped) { await view.dip(true); view.clearCard(); }
    return !skipped;
  }

  return {
    active: () => active,
    skipped: () => skipped,
    camera, place, glide, start, end, cutTo, story, playerPoint,
    say: opts => view.say(opts),
    hideSay: () => view.hideSay(),
    bars: mode => view.setBars(mode),
    wait: ms => view.wait(ms),
  };
}
