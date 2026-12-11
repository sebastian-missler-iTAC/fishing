// Drawn-pose separation: villagers never stand or walk through each other. The scheduled poses (lifePlan.js) stay a pure function
// of (day, time); this layer only nudges what is DRAWN, softly and continuously, never teleporting anybody.
// A body's nudge is a function of where the neighbours' scheduled-and-followed poses are, smoothed over time.
import { isLandWalkable } from "./terrain.js";

export const PERSON_GAP = 0.9; // closer than this and two walkers ease apart
export const RIDER_GAP = 0.55; // a rider counts as a bigger circle (radius 0.55)
export const SEP_MAX = 1.1; // the most any body is nudged from its followed pose
export const SEP_RATE = 1.6; // fastest change of a nudge (units per second): well below the walking pace

const radiusOf = item => (item.rider ? RIDER_GAP : PERSON_GAP / 2);

/**
 * items: [{ x, z, facing, rider, sep: { x, z } }] with (x, z) the followed pose without any nudge. `fixed` are immovable
 * circles [{ x, z, r }] (keepers, the player). Updates item.sep and returns it; the drawn pose is (x + sep.x, z + sep.z).
 */
export function separate(items, fixed, dt) {
  const n = items.length;
  for (let i = 0; i < n; i++) {
    const a = items[i];
    let tx = 0, tz = 0;
    const ra = radiusOf(a);
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const b = items[j];
      const want = ra + radiusOf(b);
      const dx = a.x - b.x, dz = a.z - b.z;
      if (Math.abs(dx) >= want || Math.abs(dz) >= want) continue;
      const d = Math.hypot(dx, dz);
      if (d >= want) continue;
      // Exactly on top of each other: the one with the lower index goes left of its heading, the other right.
      let nx, nz;
      if (d < 1e-3) { const s = i < j ? 1 : -1; nx = Math.cos(a.facing) * s; nz = -Math.sin(a.facing) * s; } else { nx = dx / d; nz = dz / d; }
      // A pair that walks into each other steps aside to the right of its own heading as well (the lanes' own side).
      const push = (want - d) * 0.5;
      tx += nx * push;
      tz += nz * push;
    }
    for (const f of fixed) {
      const dx = a.x - f.x, dz = a.z - f.z;
      const want = ra + f.r;
      if (Math.abs(dx) >= want || Math.abs(dz) >= want) continue;
      const d = Math.hypot(dx, dz);
      if (d >= want) continue;
      const nx = d < 1e-3 ? Math.cos(a.facing) : dx / d, nz = d < 1e-3 ? -Math.sin(a.facing) : dz / d;
      tx += nx * (want - d);
      tz += nz * (want - d);
    }
    const len = Math.hypot(tx, tz);
    if (len > SEP_MAX) { tx *= SEP_MAX / len; tz *= SEP_MAX / len; }
    // Ease the nudge toward its target at a bounded rate, so it never shows as a jerk.
    const sep = a.sep;
    const ex = tx - sep.x, ez = tz - sep.z, el = Math.hypot(ex, ez), step = SEP_RATE * dt;
    if (el > step) { sep.x += ex * step / el; sep.z += ez * step / el; } else { sep.x = tx; sep.z = tz; }
    // Never nudge onto water, a wall or a tree: slide along the edge instead (turn the nudge aside), else shrink it.
    if ((sep.x || sep.z) && !isLandWalkable(a.x + sep.x, a.z + sep.z)) {
      let fixed = false;
      for (const k of [1, 0.6]) {
        for (const turn of [0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) {
          const c = Math.cos(turn), s = Math.sin(turn), nx = (sep.x * c - sep.z * s) * k, nz = (sep.x * s + sep.z * c) * k;
          if (isLandWalkable(a.x + nx, a.z + nz)) { sep.x = nx; sep.z = nz; fixed = true; break; }
        }
        if (fixed) break;
      }
      if (!fixed) { sep.x *= 0.5; sep.z *= 0.5; if (!isLandWalkable(a.x + sep.x, a.z + sep.z)) { sep.x = 0; sep.z = 0; } }
    }
  }
  return items;
}
