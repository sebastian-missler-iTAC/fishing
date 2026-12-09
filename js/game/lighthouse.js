// The lighthouse on its skerry off the Sea Shore (the "Relight the Lighthouse" project, PROJECTS.lighthouse in content.js). Pure data
// and queries, no DOM and no Three.js: js/render/projects.js draws it, casting.js asks `onSkerry` and `litWater`.
//
//   skerry   the rocky islet the tower stands on: a cast that lands on it is a cast on rock, not on water
//   lit      the water around the finished lighthouse that its lamp lights: a ring from the skerry's edge to `litR`. Casting into it at
//            dusk and night adds the three lighthouse species (species.pier === "lighthouse"; the time comes from species.times).
// Coordinates are world units on the Sea Shore (the sea starts at z ~96; the sea dock is at x -2, the boathouse at x 14).
export const LIGHTHOUSE = {
  x: 34, z: 108,
  rockR: 6.2,  // the skerry's radius at the waterline (the model's rocks stay inside it)
  litR: 15,    // lit water: landing points up to this far from the tower
  top: 2.1,    // height of the skerry's platform above the sea surface
};

const dist = (x, z) => Math.hypot(x - LIGHTHOUSE.x, z - LIGHTHOUSE.z);

/** Is this point on the skerry (rock, so a cast cannot land there)? */
export const onSkerry = (x, z) => dist(x, z) < LIGHTHOUSE.rockR;

/** Is this point in the lit water around the lighthouse (whether or not the lighthouse is finished)? */
export const inLitRing = (x, z) => {
  const d = dist(x, z);
  return d >= LIGHTHOUSE.rockR && d <= LIGHTHOUSE.litR;
};
