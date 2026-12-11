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
  // Walking on it (the finished project only, see PROJECTS.lighthouse.deck): the tower is a solid circle (the model's tower stands at
  // (-1.4, -0.8) from the skerry centre, js/render/models/lighthouse.js TOWER), the keeper's door faces +z (the camera side) and its
  // three steps end about 3.6 units south of the tower's centre; E works from `door`.
  tower: { x: 32.6, z: 107.2, r: 2.9 },
  door: { x: 32.6, z: 110.9, reach: 1.9 },
  deckY: 1.6,  // the platform's walking height in the world (sea surface -0.5 + top)
};

const dist = (x, z) => Math.hypot(x - LIGHTHOUSE.x, z - LIGHTHOUSE.z);

/** Is this point on the skerry (rock, so a cast cannot land there)? */
export const onSkerry = (x, z) => dist(x, z) < LIGHTHOUSE.rockR;

/** Is this point in the lit water around the lighthouse (whether or not the lighthouse is finished)? */
export const inLitRing = (x, z) => {
  const d = dist(x, z);
  return d >= LIGHTHOUSE.rockR && d <= LIGHTHOUSE.litR;
};

/** Is the player on the finished lighthouse's landing (the skerry's platform) or its causeway? Used for first-visit messages. */
export const onLandingArea = (x, z) => Math.abs(x - LIGHTHOUSE.x) <= 4 && Math.abs(z - (LIGHTHOUSE.z + 0.2)) <= 4;

/** Is the player at the keeper's door (the steps below it)? */
export const atDoor = (x, z) => Math.hypot(x - LIGHTHOUSE.door.x, z - LIGHTHOUSE.door.z) <= LIGHTHOUSE.door.reach;

// What the keeper's log says on the days after the first reading: one night-fishing tip a day, picked from the game day (so a reload
// shows the same line) and the moon. Tags: "full" / "new" (the moon today), "rain" / "storm" (the weather), plain lines always fit.
const TIPS = [
  "Cast into the lit ring, not past it. The three lamp-fish never leave the beam's water.",
  "Lantern-eye Pollock follow the beam round at dusk and early night. Cast, wait for the light to pass over, then reel.",
  "Moonsilver Squid rise only in the dead of night. They turn silver in the beam and think better of it, so be quick.",
  "The Beacon Eel is strong. Bring a heavy line, a patient hand, and keep the rod low.",
  "A fish that bites in the ring is a ring fish. The lamp does not care how far you threw, only where it landed.",
  "Dusk is the easy hour for the pollock. Full dark is for the squid and the eel.",
  "full|A full moon doubles the light on the water. The squid come up thick on nights like this.",
  "new|No moon tonight, so my lamp is the only light for miles. Every fish in the bay knows it.",
  "rain|Rain makes the beam look solid. The fish like it. So do I.",
  "storm|Not tonight. Come back when the sea has stopped shouting.",
  "A lantern in the dark and a full line in the water. That is all a keeper has ever asked of a night.",
  "The skerry gulls log every catch before I do. They are not good at spelling.",
];

/** The keeper's tip for today: { text }. `weather` is the weather id ("clear", "rain", "storm", "fog"), `moon` the phase number (0 new .. 3 full). */
export function keeperTip(day, weather, moon) {
  const tags = new Set([weather === "rain" || weather === "storm" ? weather : "", moon === 3 ? "full" : moon === 0 ? "new" : ""].filter(Boolean));
  const lines = TIPS.filter(t => !t.includes("|") || tags.has(t.split("|")[0])).map(t => (t.includes("|") ? t.split("|")[1] : t));
  const special = TIPS.filter(t => t.includes("|") && tags.has(t.split("|")[0])).map(t => t.split("|")[1]);
  const text = special.length && day % 2 === 0 ? special[day % special.length] : lines[day % lines.length];
  return { text };
}
