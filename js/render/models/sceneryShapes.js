// Shared low-poly silhouettes for the outdoor batches. The baked tint is stored
// on the source geometry, so highlights and bark/stone variation cost no draws.
import * as THREE from "three";
import { markShared } from "../kit.js";

function painted(geometry, shade, deform = vertex => vertex) {
  // Compute one paint tone per face to keep the surface readable at game distance.
  const geo = geometry.index ? geometry.toNonIndexed() : geometry;
  if (geo !== geometry) geometry.dispose();
  const position = geo.attributes.position;
  const colors = new Float32Array(position.count * 3);
  const point = new THREE.Vector3(), middle = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 3) {
    middle.set(0, 0, 0);
    for (let corner = 0; corner < 3; corner++) {
      const index = i + corner;
      point.fromBufferAttribute(position, index);
      middle.add(point);
      deform(point);
      position.setXYZ(index, point.x, point.y, point.z);
    }
    const tint = shade(middle.multiplyScalar(1 / 3), i / 3);
    for (let corner = 0; corner < 3; corner++) colors.set(tint, (i + corner) * 3);
  }
  geo.setAttribute("artTint", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return markShared(geo);
}

function leafPaint({ x, y, z }, i) {
  const warmth = Math.sin(i * 2.4 + z) * 0.045 + 0.065 * y;
  const value = 0.95 + 0.18 * y - 0.05 * x;
  return [value + warmth, value, value - warmth];
}

export const foliageCrowns = Array.from({ length: 4 }, (_, i) =>
  painted(new THREE.IcosahedronGeometry(1, 0), leafPaint, point => {
    const { x, y, z } = point;
    const lobe = Math.cos(Math.atan2(z, x) * 3 + i * 0.81);
    const flare = 1 + lobe * 0.16 + 0.13 * y;
    point.set(x * flare + y * (0.12 + i * 0.04), Math.min(y, 0.82) + lobe * 0.08, z * flare - y * 0.1);
  }),
);

export const firBough = painted(new THREE.CylinderGeometry(0.06, 1, 1, 7, 1, false), leafPaint, point => {
  const { x, y, z } = point;
  const angle = Math.atan2(z, x);
  const lobe = Math.cos(angle * 3 + 0.7);
  const r = 1 + lobe * 0.16;
  point.set(x * r - y * 0.16, y + (y < 0 && x * x + z * z > .2 ? lobe * 0.09 : 0), z * r);
});

export const fieldStones = Array.from({ length: 5 }, (_, i) =>
  painted(new THREE.DodecahedronGeometry(1), ({ x, y, z }, face) => {
    const patch = Math.sin(x * 3.2 + face * 0.31 + z * 3.8 + i);
    const value = 0.94 + Math.sin(face * 2.4 + i * 0.8) * 0.10 + y * 0.08;
    if (y > 0.06 && patch > -0.10) return [value * 0.76, value * 0.89, value * 0.59];
    if (y > 0 && patch < -0.76) return [value * 1.06, value * 1.08, value * 0.95];
    return [value, value, value * 0.96];
  }, point => {
    const { x, y, z } = point;
    const ripple = 1 + 0.14 * Math.sin(x * 4.2 + y * 2.6 - z * 3.4 + i * 2);
    point.set(x * ripple + y * (i - 2) * 0.08, Math.min(0.76 + i * 0.035, y) + z * 0.12, z * ripple);
  }),
);
