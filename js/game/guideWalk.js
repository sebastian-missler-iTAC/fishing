// Wren's walk during the new-game tour. Plain rules (no DOM, no Three.js): she follows a road route with rounded corners at a
// natural pace, speeds up a little when the player is waiting, and only hurries when nobody can see her. render/scene.js drives
// one walker and draws it; tools/life-check.mjs drives the same walker through the whole tour.
import { hopRoute, roadWalk, routeAt } from "./lifeRoutes.js";

export const GUIDE_SPEED = 2.1; // a purposeful walk (villagers walk 1.2-1.6; the player walks 6.5, so she is never a blur)
export const GUIDE_HURRY = 2.8; // when the player has got to the next stop first: a brisk walk, never a run (well under the player walk speed + 0.3)
export const GUIDE_UNSEEN_SPEED = 8; // beyond FAR from the player (well off screen) she catches up quickly
export const GUIDE_FAR = 60; // beyond this she is far outside the picture (the camera sees about 30 units)
export const GUIDE_VISIBLE = 35;
const ACCEL = 2.4, BRAKE = 2.4, TURN = 6, SETTLE_TURN = 3;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function createGuideWalker() {
  const w = { x: 0, z: 0, facing: 0, speed: 0, route: null, s: 0 };
  const at = {};

  w.place = (x, z, facing) => { Object.assign(w, { x, z, facing, speed: 0, route: null, s: 0 }); };

  /** Walk on from where she is to a stand (a stand she already walks to keeps its route). */
  w.retarget = to => {
    const from = { x: w.x, z: w.z };
    let route = Math.hypot(to.x - from.x, to.z - from.z) < 0.06 ? null : roadWalk(from, { x: to.x, z: to.z });
    if (route && (!route.legs.length || Math.hypot(route.end.x - to.x, route.end.z - to.z) > 0.4)) route = hopRoute(from, { x: to.x, z: to.z });
    w.route = route && route.legs.length ? route : null;
    w.s = 0;
  };

  /**
   * Advance by dt seconds. `playerDist` is how far the player is (Infinity when away from the land), `leading` whether she is
   * ahead of the player. Returns true while she walks.
   */
  w.step = (dt, playerDist, leading, stand) => {
    dt = clamp(dt, 0, 0.1);
    const route = w.route;
    if (!route) {
      w.speed = 0;
      if (stand && dt) w.facing += clamp(Math.atan2(Math.sin(stand.facing - w.facing), Math.cos(stand.facing - w.facing)), -SETTLE_TURN * dt, SETTLE_TURN * dt);
      return false;
    }
    const remaining = route.length - w.s;
    const want = playerDist > GUIDE_FAR ? GUIDE_UNSEEN_SPEED : leading ? GUIDE_SPEED : GUIDE_HURRY;
    // Brake into the stand: the speed that still stops in time at the deceleration BRAKE.
    const cap = Math.max(0.3, Math.sqrt(2 * BRAKE * Math.max(0, remaining)));
    const target = Math.min(want, cap);
    w.speed += clamp(target - w.speed, -BRAKE * 4 * dt, ACCEL * dt * (want > GUIDE_HURRY ? 4 : 1));
    // Corners: she turns at a bounded rate and slows a little while the body is still coming round.
    routeAt(route, Math.min(route.length, w.s + 0.6), at);
    const err = Math.atan2(Math.sin(at.facing - w.facing), Math.cos(at.facing - w.facing));
    w.facing += clamp(err, -TURN * dt, TURN * dt);
    const slow = Math.abs(err) > 0.9 ? 0.5 : 1;
    w.s = Math.min(route.length, w.s + w.speed * slow * dt);
    routeAt(route, w.s, at);
    w.x = at.x;
    w.z = at.z;
    if (route.length - w.s < 0.02) { w.route = null; w.speed = 0; return false; }
    return true;
  };
  return w;
}
