// Shared low-poly silhouettes for the outdoor batches. The baked tint is stored
// on the source geometry, so highlights and bark/stone variation cost no draws.
import * as THREE from "three";
import { markShared } from "../kit.js";

export function painted(geometry, shade, deform = vertex => vertex) {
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

// --- Stones: chunky faceted rocks with moss on the sunny tops and lichen specks, like the demo's boulders -------------------
const fract = v => v - Math.floor(v);
const hash3 = (x, y, z) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);

/** Tint multipliers for a stone face: mostly neutral, mossy greens on the up-facing side, ochre lichen and dark undersides. */
function stoneTint({ x, y, z }, face, seed, moss = 1) {
  const value = 0.93 + (hash3(face, seed, 3.7) - 0.5) * 0.2 + y * 0.07;
  const patch = Math.sin(x * 3.4 + z * 4.1 + seed * 1.7 + face * 0.19);
  if (y > 0.18 && patch > 0.12 - 0.5 * moss) return [value * 0.74, value * 0.9, value * 0.58];
  if (y > 0.02 && hash3(face, seed, 9.1) > 0.84) return [value * 1.1, value * 1.05, value * 0.8]; // ochre lichen
  if (y < -0.1) return [value * 0.8, value * 0.79, value * 0.76];
  return [value, value * 0.995, value * 0.95];
}

/** Big boulders (radius ~1, standing on y = 0): a faceted ico blob with a flat base and a few ridges. */
export const boulders = Array.from({ length: 6 }, (_, i) =>
  painted(new THREE.IcosahedronGeometry(1, 1), (point, face) => stoneTint(point, face, i, 1), point => {
    const { x, y, z } = point;
    const n = hash3(Math.round(x * 40), Math.round(y * 40), Math.round(z * 40) + i);
    const ridge = 1 + 0.2 * Math.sin(x * 3.1 + i * 1.3) * Math.cos(z * 2.7 + i) + 0.1 * Math.sin(y * 5 + x * 2 + i * 2) + (n - 0.5) * 0.14;
    const stretch = 1 + (i % 3) * 0.1;
    point.set(x * ridge * stretch, Math.max(y * ridge * 0.78, -0.12) + 0.12, z * ridge / stretch);
  }));

/** Small stones and pebbles (radius ~1, flat): dodecahedra squashed and chipped. */
export const pebbleStones = Array.from({ length: 5 }, (_, i) =>
  painted(new THREE.DodecahedronGeometry(1), (point, face) => stoneTint(point, face, i + 11, i % 2 ? 0.5 : 1.2), point => {
    const { x, y, z } = point;
    const n = 1 + (hash3(Math.round(x * 30), Math.round(y * 30), Math.round(z * 30) + i) - 0.5) * 0.3;
    point.set(x * n * (1 + i * 0.06), Math.max(y * 0.55 * n, -0.2) + 0.16, z * n * (1.1 - i * 0.04));
  }));

/** A timber box with a slightly irregular hand-cut look: jittered corners, a lighter top, per-face tone, shared by size and seed. */
const timberCache = new Map();
export function timber(w, h, d, seed = 0) {
  const key = `${w}|${h}|${d}|${seed % 3}`;
  let geo = timberCache.get(key);
  if (!geo) {
    const s = Math.min(w, h, d), jitter = Math.min(0.03, s * 0.12);
    geo = painted(new THREE.BoxGeometry(w, h, d), (point, face) => {
      const side = Math.floor(face / 2), tone = 0.95 + (hash3(side, seed % 3, w * 7 + h * 3 + d) - 0.5) * 0.14;
      if (side === 2) return [tone * 1.1, tone * 1.1, tone * 1.07]; // top: sun-bleached
      if (side === 3) return [tone * 0.72, tone * 0.7, tone * 0.68];
      return [tone, tone * 0.985, tone * 0.96];
    }, point => {
      const sx = Math.sign(point.x), sy = Math.sign(point.y), sz = Math.sign(point.z);
      const j = hash3(sx * 3 + seed % 3, sy * 5 + Math.round(w * 10), sz * 7 + Math.round(h * 10));
      point.x += (j - 0.5) * jitter * 2; point.z += (hash3(j, sx, sz) - 0.5) * jitter * 2;
      point.y += sy * (j - 0.5) * jitter;
    });
    timberCache.set(key, geo);
  }
  return geo;
}

/** Centred rock chunks (radius ~1) for cliffs, skerries and cairns: the boulder deformation without the flat base. `mossy` gets green tops. */
function chunkSet(moss, offset) {
  return Array.from({ length: 6 }, (_, i) =>
    painted(new THREE.IcosahedronGeometry(1, 1), (point, face) => stoneTint(point, face, i + offset, moss), point => {
      const { x, y, z } = point;
      const n = hash3(Math.round(x * 40), Math.round(y * 40), Math.round(z * 40) + i + offset);
      const ridge = 1 + 0.2 * Math.sin(x * 3.1 + i * 1.3) * Math.cos(z * 2.7 + i) + 0.1 * Math.sin(y * 5 + x * 2 + i * 2) + (n - 0.5) * 0.14;
      point.set(x * ridge, y * ridge, z * ridge);
    }));
}
export const rockChunks = chunkSet(1, 20);
export const bareChunks = chunkSet(-3, 30);
