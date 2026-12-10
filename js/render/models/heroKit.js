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
const FACE_SHAPE = { girl: { taper: 0.24, flat: 0, jaw: 0 }, guy: { taper: 0.03, flat: 0.86, jaw: 0.13 } };
const headGeos = new Map();
export function headGeometry(hero, from = 0) {
  const key = `${hero}|${from}`;
  if (!headGeos.has(key)) {
    const { taper, flat, jaw } = FACE_SHAPE[hero];
    const g = from ? new THREE.SphereGeometry(1, 24, 9, 0, Math.PI * 2, from, Math.PI - from) : new THREE.SphereGeometry(1, 28, 18);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y < 0) {
        const k = 1 - taper * Math.pow(-y, 1.5);
        // The guy's jaw: wider than the cheeks right under the ears, so the lower face reads as a square block with corners.
        // Only below the nose and only sideways, so the eyes, nose and mouth keep their surface.
        const corner = jaw * Math.min(1, Math.max(0, (-y - 0.3) / 0.25)) * (1 - Math.min(1, Math.max(0, (-y - 0.55) / 0.35)));
        p.setX(i, p.getX(i) * (k + corner));
        p.setZ(i, p.getZ(i) * (k + 0.015));
        if (flat && y < -0.62) p.setY(i, -0.62 + (y + 0.62) * (1 - flat)); // a flat, square chin
      }
    }
    headGeos.set(key, markShared(g));
  }
  return headGeos.get(key);
}

// The torso. The girl keeps the soft egg (people.js); the guy gets a straighter, squarer block: a boxy profile with flat shoulders
// and straight sides that taper to the waist, and a rounded-square cross section. `torsoK` is the horizontal radius of that shape
// at u = (y - chest) / chestHeight (-1 waist .. 1 neck), 1 being the old egg's widest, so overlays (rings, hems, cords) can follow it.
const smooth01 = t => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
export function torsoK(hero, u) {
  const a = Math.min(1, Math.abs(u));
  if (hero !== "guy") return Math.sqrt(1 - a * a);
  const n = u > 0 ? 3.4 : 7; // flat, squared shoulders above the chest, straight sides down to the waist
  const profile = Math.pow(1 - a ** n, 1 / n);
  return profile * (1.06 - 0.26 * smooth01((0.3 - u) / 1.3));
}
/** A point of the unit egg pushed onto the guy's squared torso (the same shaping the torso geometry uses). */
export function squareTorso(x, y, z) {
  const r = Math.hypot(x, z);
  if (r < 1e-5) return [x, y, z];
  const th = Math.atan2(x, z), n = 3;
  const square = Math.pow(Math.abs(Math.sin(th)) ** n + Math.abs(Math.cos(th)) ** n, -1 / n); // 1 on the axes, up to 1.12 at the corners
  const k = torsoK("guy", y) * square / r;
  return [x * k, y, z * k];
}
let guyTorso = null;
/** The guy's torso geometry (unit-egg scale like `oval`), or null for the girl. */
export function torsoGeometry(hero) {
  if (hero !== "guy") return null;
  if (!guyTorso) {
    const g = new THREE.SphereGeometry(1, 22, 12);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [x, , z] = squareTorso(p.getX(i), p.getY(i), p.getZ(i));
      p.setX(i, x);
      p.setZ(i, z);
    }
    guyTorso = markShared(g);
  }
  return guyTorso;
}
