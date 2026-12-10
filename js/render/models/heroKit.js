// Small shared helpers of the hero builder (hero.js, heroHair.js, heroClothes.js): colour maths and the shared head shapes.
import { THREE } from "./softKit.js";
import { markShared } from "../kit.js";

export const hex = s => parseInt(s.slice(1), 16);
const lerp = (a, b, t) => a + (b - a) * t;
/** Mix two 0xRRGGBB colours. */
export function mixColor(a, b, t) {
  const r = lerp(a >> 16 & 255, b >> 16 & 255, t), g = lerp(a >> 8 & 255, b >> 8 & 255, t), bl = lerp(a & 255, b & 255, t);
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
}
export const darker = (c, t = 0.2) => mixColor(c, 0x241a14, t);
export const lighter = (c, t = 0.3) => mixColor(c, 0xfff4e0, t);

// The head: an egg that tapers toward the chin. The girl's chin is soft and round, the guy's jaw wide and squared off (less
// taper, a flatter chin). Original sphere normals stay, so it shades softly. `from` > 0 builds only a lower shell (stubble, beard)
// from that polar angle down, with exactly the same deformation.
const FACE_SHAPE = { girl: { taper: 0.24, flat: 0 }, guy: { taper: 0.07, flat: 0.55 } };
const headGeos = new Map();
export function headGeometry(hero, from = 0) {
  const key = `${hero}|${from}`;
  if (!headGeos.has(key)) {
    const { taper, flat } = FACE_SHAPE[hero];
    const g = from ? new THREE.SphereGeometry(1, 24, 9, 0, Math.PI * 2, from, Math.PI - from) : new THREE.SphereGeometry(1, 28, 18);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y < 0) {
        const k = 1 - taper * Math.pow(-y, 1.5);
        p.setX(i, p.getX(i) * k);
        p.setZ(i, p.getZ(i) * (k + 0.015));
        if (flat && y < -0.68) p.setY(i, -0.68 + (y + 0.68) * (1 - flat)); // a flat, square chin
      }
    }
    headGeos.set(key, markShared(g));
  }
  return headGeos.get(key);
}
