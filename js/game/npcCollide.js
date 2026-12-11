// Solid people: every villager, cyclist and Wren is a collider the player (on foot, on the bike or in the truck) cannot enter.
// Walkers are circles, riders a short capsule along their heading. The player is the one who stops: nobody is ever pushed.
// Pure rules on plain coordinates (no DOM, no Three.js); tools/life-check.mjs tests them against moving shapes.

export const PERSON_RADIUS = 0.45;
export const RIDER_RADIUS = 0.5;
export const RIDER_LENGTH = 1.4; // bike capsule: the segment length along the heading, centred on the rider

/** A collider for a drawn pose { x, z, facing, vehicle }: { x, z, r, ax, az, bx, bz } (a segment a-b with radius r; a circle has a = b). */
export function shapeOf(pose) {
  if (pose.vehicle) {
    const half = RIDER_LENGTH / 2, sx = Math.sin(pose.facing ?? 0) * half, sz = Math.cos(pose.facing ?? 0) * half;
    return { x: pose.x, z: pose.z, r: RIDER_RADIUS, ax: pose.x - sx, az: pose.z - sz, bx: pose.x + sx, bz: pose.z + sz };
  }
  return { x: pose.x, z: pose.z, r: PERSON_RADIUS, ax: pose.x, az: pose.z, bx: pose.x, bz: pose.z };
}

/** Distance from a point to a shape's centre segment. */
export function segmentDistance(shape, x, z) {
  const dx = shape.bx - shape.ax, dz = shape.bz - shape.az, len2 = dx * dx + dz * dz;
  const u = len2 > 1e-9 ? Math.max(0, Math.min(1, ((x - shape.ax) * dx + (z - shape.az) * dz) / len2)) : 0;
  return Math.hypot(x - (shape.ax + dx * u), z - (shape.az + dz * u));
}

/** How deep a circle of radius r at (x, z) sits in the shape (> 0 = overlapping). */
export const penetration = (shape, x, z, r) => shape.r + r - segmentDistance(shape, x, z);

/**
 * Would the circle (x, z, r) end up inside any shape? A step that does not sink deeper than where it started is allowed, so a
 * player who is already touching someone (they walked up to him) can always step away and slide along them.
 */
export function blockedByShapes(shapes, x, z, r, fromX = x, fromZ = z) {
  for (const shape of shapes) {
    if (Math.abs(shape.x - x) > 3.5 || Math.abs(shape.z - z) > 3.5) continue;
    const deeper = penetration(shape, x, z, r);
    if (deeper > 0 && deeper >= penetration(shape, fromX, fromZ, r) - 1e-6) return true;
  }
  return false;
}

/** The shift that moves a shape out of a circle (the player): { x, z } added to the shape's position, zero when clear. */
export function shiftOutOfCircle(shape, cx, cz, r) {
  const depth = penetration(shape, cx, cz, r);
  if (depth <= 0) return { x: 0, z: 0 };
  const dx = shape.bx - shape.ax, dz = shape.bz - shape.az, len2 = dx * dx + dz * dz;
  const u = len2 > 1e-9 ? Math.max(0, Math.min(1, ((cx - shape.ax) * dx + (cz - shape.az) * dz) / len2)) : 0;
  const px = shape.ax + dx * u, pz = shape.az + dz * u; // the closest point of the shape's centre segment to the circle
  const d = Math.hypot(cx - px, cz - pz);
  const angle = shape.x * 12.9 + shape.z * 78.2; // exactly concentric: any fixed direction
  const nx = d > 1e-5 ? (px - cx) / d : Math.cos(angle), nz = d > 1e-5 ? (pz - cz) / d : Math.sin(angle);
  return { x: nx * depth, z: nz * depth };
}

/** Push a circle out of every shape it overlaps (a last resort for a body that ended up inside). */
export function pushOut(shapes, p, r) {
  for (const shape of shapes) {
    const depth = penetration(shape, p.x, p.z, r);
    if (depth <= 0) continue;
    const dx = shape.bx - shape.ax, dz = shape.bz - shape.az, len2 = dx * dx + dz * dz;
    const u = len2 > 1e-9 ? Math.max(0, Math.min(1, ((p.x - shape.ax) * dx + (p.z - shape.az) * dz) / len2)) : 0;
    const cx = shape.ax + dx * u, cz = shape.az + dz * u;
    const d = Math.hypot(p.x - cx, p.z - cz) || 1e-6;
    const nx = d > 1e-5 ? (p.x - cx) / d : 1, nz = d > 1e-5 ? (p.z - cz) / d : 0;
    p.x += nx * depth;
    p.z += nz * depth;
  }
  return p;
}
