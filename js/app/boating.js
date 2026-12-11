// The boat in the real sea, glue between the pure rules (js/game/boat.js, boatDrive.js, seaLife.js) and the frame loop of js/main.js:
// boarding and getting off, driving, holding still while a line is out, the recall, the NPC boats and the floating finds.
import { state } from "../game/runtime.js";
import { PLAYER_RADIUS } from "../game/world.js";
import { BOAT, berth, dismountSpot, makeBlocked, recallPose, limitPressure } from "../game/boat.js";
import { newRide, stepBoat, inputForDirection, inputToward, BOAT_DRIVE } from "../game/boatDrive.js";
import { npcBoatPoses, steerAround, findNear, claimFind, findSpots, FIND_LABELS } from "../game/seaLife.js";
import { LETTER_BY_ID } from "../game/letters.js";

const FAR = 130; // NPC boats and finds further than this from the player are not drawn or tested

export function createBoating({ game, ui, audio, progressChanged, afterChange, readLetter, flashlightButton, life }) {
  let recallAsk = -Infinity, limitToast = -Infinity;

  /** The boat's pose now: the saved one, or the dock berth when it never left. Always a copy. */
  const poseOf = () => (state.boat ? { x: state.boat.x, z: state.boat.z, heading: state.boat.heading } : { ...berth() });
  const aboard = () => state.riding === "boat";

  /** NPC boats this frame (poses with `scale`), pushed around the player's boat; cached per frame by the caller. */
  function npcBoats() {
    const poses = npcBoatPoses(state.weatherSeed, state.day, state.timeMs);
    const mine = state.boatOwned ? poseOf() : null;
    return mine ? steerAround(poses, [mine]) : poses;
  }
  const blockedFor = () => makeBlocked(game.seaBoats ?? []);

  /** Is the parked boat within reach of the player's feet? (Boarding from a dock, a pier or the beach.) */
  function nearBoat() {
    const p = state.player;
    if (!state.boatOwned || state.riding || p.area !== "land") return false;
    const b = poseOf();
    return Math.hypot(p.x - b.x, p.z - b.z) <= BOAT.boardReach;
  }

  function board() {
    if (!state.boatOwned) return;
    const b = poseOf(), p = state.player;
    state.boat = b;
    Object.assign(p, { x: b.x, z: b.z, facing: b.heading });
    state.riding = "boat";
    game.ride = newRide();
    game.moveTarget = null;
    game.charge = null;
    game.flashlight = false;
    flashlightButton.setAttribute("aria-pressed", "false");
    audio.play("boat");
    ui.toast(document.body.classList.contains("touch") ? "Joystick: up drives, down brakes, left and right steer" : "W drives, S brakes and reverses, A and D steer · E gets off at a dock or the shore · R sends the boat home");
    progressChanged();
  }

  /** Get off at a dock, a pier or the shore: onto a walkable spot beside the hull. Never into the water. */
  function dismount() {
    if (!aboard()) return false;
    if (Math.abs(game.ride.speed) > 2.2 || Math.abs(game.ride.side) > 1.5) { ui.toast("Slow down first"); return false; }
    const b = poseOf();
    const spot = dismountSpot(b, (x, z, fx, fz, r) => life.blocked(x, z, fx, fz, r));
    if (!spot) { ui.toast("Pull up to a dock or the shore to get off (R sends the boat home)"); audio.play("denied"); return false; }
    state.boat = b;
    Object.assign(state.player, { x: spot.x, z: spot.z, facing: Math.atan2(b.x - spot.x, b.z - spot.z) });
    state.riding = null;
    game.ride = newRide();
    game.moveTarget = null;
    audio.play("mount");
    progressChanged();
    return true;
  }

  /** The boat goes back to its dock berth; if you are aboard you are put on the dock. Fade like the other trips. */
  function recall({ confirmed = false } = {}) {
    if (!state.boatOwned || game.travelling) return;
    if (game.session) { ui.toast("Reel in first"); return; }
    if (aboard() && !confirmed) {
      const now = performance.now();
      if (now - recallAsk > 2500) { recallAsk = now; ui.toast("Press R again to send the boat home and walk back from the dock"); return; }
    }
    game.travelling = true;
    game.charge = null;
    audio.play("boat");
    ui.fade(true);
    setTimeout(() => {
      const home = recallPose();
      state.boat = null; // null = lying at the berth
      if (aboard()) {
        state.riding = null;
        Object.assign(state.player, home.shore);
      }
      game.ride = newRide();
      game.moveTarget = null;
      ui.toast("The boat is back at the dock.");
      progressChanged();
      setTimeout(() => { ui.fade(false); game.travelling = false; }, 250);
    }, 500);
  }

  /** E at the end of the sea dock: board when the boat lies near, otherwise call it over. */
  function dockAction() {
    if (nearBoat()) board();
    else recall({ confirmed: true });
  }

  /** One frame of driving. `mx`, `mz` is the wanted world direction (classic controls). */
  function drive(actions, dt, mx, mz) {
    const pose = poseOf(), ride = game.ride;
    let input;
    if (game.moveTarget) {
      input = inputToward(pose, game.moveTarget.x, game.moveTarget.z);
      if (input.arrived) game.moveTarget = null;
    } else if (audio.prefs.vehicleSteer === "classic") input = inputForDirection(pose, mx, mz);
    else input = { throttle: actions.move.y, steer: -actions.move.x };
    const hit = stepBoat(pose, ride, input, dt, blockedFor());
    commit(pose);
    if (hit > 1.5) { audio.play("vehiclehit"); game.shake = Math.max(game.shake ?? 0, 0.3); }
    const edge = limitPressure(pose.x, pose.z);
    if (edge > 0.9 && performance.now() - limitToast > 9000) { limitToast = performance.now(); ui.toast("Rough water ahead. Turn back."); }
  }

  /** A line is out (or a fish is on it): the boat holds still, the anchor is down. */
  function hold(dt) {
    const pose = poseOf();
    stepBoat(pose, game.ride, { throttle: 0, steer: 0, anchor: true }, dt, blockedFor());
    commit(pose);
  }

  function commit(pose) {
    state.boat = { x: pose.x, z: pose.z, heading: pose.heading };
    const p = state.player;
    p.x = pose.x; p.z = pose.z;
    if (!game.charge && !game.session) p.facing = pose.heading;
  }

  /** The floating finds: a boat that touches one takes it (bottles bring a letter, crates and driftwood some coins). */
  function pickFinds() {
    const p = state.player, find = findNear(state, p.x, p.z);
    if (!find) return;
    const result = claimFind(state, find.id, new Set(LETTER_BY_ID.keys()));
    if (!result) return;
    audio.play(result.coins ? "coin" : "discover");
    ui.toast(`You fish out ${FIND_LABELS[find.kind]}${result.coins ? `: +${result.coins} coins` : ""}`);
    if (result.newLetter) setTimeout(() => { if (!game.menu && !ui.anyDialogOpen()) readLetter(LETTER_BY_ID.get(result.letterId), { fresh: true }); }, 1100);
    progressChanged();
    afterChange();
  }

  /** The view data for the renderer (the boat, the other boats, the finds), or null when no boat is drawn. */
  function view() {
    const p = state.player;
    const visible = (x, z) => Math.hypot(x - p.x, z - p.z) < FAR;
    return {
      owned: !!state.boatOwned,
      boat: state.boatOwned ? { ...poseOf(), aboard: aboard() } : null,
      npc: (game.seaBoats ?? []).filter(b => visible(b.x, b.z)),
      finds: p.z > 90 ? findSpots().filter(f => !state.seaFinds.includes(f.id) && visible(f.x, f.z)) : [],
      ride: game.ride,
    };
  }

  /** Per frame (before the logic): refresh the other boats. */
  function update(dt, active) {
    game.seaBoats = npcBoats();
    if (aboard() && active && !game.travelling) pickFinds();
  }

  return { board, dismount, recall, dockAction, nearBoat, drive, hold, update, view, aboard, poseOf, topSpeed: BOAT_DRIVE.top, PLAYER_RADIUS };
}
