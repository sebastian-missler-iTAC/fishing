import * as THREE from "three";
import { markShared } from "../kit.js";
import { painted } from "./sceneryShapes.js";

export { THREE };

export const palette = {
  honey: 0xd1a464, linen: 0xe5d2ab, ocean: 0x5c8482, leather: 0xa8714f,
  fern: 0x758650, oat: 0xe6d9bb, peach: 0xeabc98, umber: 0xb77f60,
  rose: 0xc48171, clay: 0x9b5849, bark: 0x514037,
  chestnut: 0x9a6a47, biscuit: 0xd4ac7f, russet: 0xc47144, cream: 0xf0ddbe,
  veil: 0x514037, slate: 0x62747d, indigo: 0x5d657e, espresso: 0x754e3c,
  sage: 0x9ca477, berry: 0x996c80, rust: 0xb35e44, mint: 0xa2ba9a,
  fog: 0xb5c4c0, wheat: 0xb79165, spruce: 0x4e6a58, charcoal: 0x393631, snow: 0xf2eee3, soot: 0x2b2724,
};

export const sphere = markShared(new THREE.SphereGeometry(1, 18, 8));
export const oval = markShared(new THREE.SphereGeometry(1, 14, 6));
export const accessory = markShared(new THREE.SphereGeometry(1, 12, 6));
export const boot = markShared(new THREE.SphereGeometry(1, 10, 5));
export const small = markShared(new THREE.SphereGeometry(1, 8, 4));
export const detail = markShared(new THREE.SphereGeometry(1, 5, 3));

const finishes = new Map();

/** A shared material by palette name, or by 0xRRGGBB number (the hero's own colours). */
export function finish(name) {
  const color = typeof name === "number" ? name : palette[name];
  if (color === undefined) throw new RangeError(`Unknown character material: ${name}`);
  const side = name === "veil" ? THREE.DoubleSide : THREE.FrontSide;
  const key = color * 4 + side;
  if (!finishes.has(key)) {
    finishes.set(key, new THREE.MeshStandardMaterial({ color, side, roughness: 0.95 }));
  }
  return finishes.get(key);
}

const facetedFinishes = new Map();

/**
 * A flat-shaded palette finish for the wildlife: its meshes use the faceted icosphere shapes below (see `mesh`) and bake into
 * vertex colours, so birds read like the painted low-poly trees and rocks instead of smooth blobs.
 */
export function faceted(name) {
  const color = typeof name === "number" ? name : palette[name];
  if (color === undefined) throw new RangeError(`Unknown wildlife material: ${name}`);
  if (!facetedFinishes.has(color)) facetedFinishes.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true }));
  return facetedFinishes.get(color);
}

function coatTint({ x, y, z }, i) {
  const tone = 0.96 + y * 0.11 + Math.sin(i * 2.4 + z) * 0.027;
  const warmth = (x + z) * 0.022 + Math.max(0, y) * 0.022;
  return [tone + warmth, tone, tone - warmth * 0.7];
}
const ico1 = painted(new THREE.IcosahedronGeometry(1, 1), coatTint);
const ico0 = painted(new THREE.IcosahedronGeometry(1, 0), coatTint);
const facetOf = new Map([[sphere, ico1], [oval, ico1], [accessory, ico1], [boot, ico1], [small, ico1], [detail, ico0]]);

export function pivot(parent, x = 0, y = 0, z = 0) {
  const part = new THREE.Group();
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

export function mesh(parent, material, geometry, x = 0, y = 0, z = 0) {
  const part = new THREE.Mesh(material.flatShading ? facetOf.get(geometry) ?? geometry : geometry, material);
  part.position.set(x, y, z);
  part.castShadow = true;
  parent.add(part);
  return part;
}

export function egg(parent, material, geometry, x, y, z, width, height, depth) {
  const part = mesh(parent, material, geometry, x, y, z);
  part.scale.set(width, height, depth);
  return part;
}

export function cord(parent, material, points, radius, segments = 5, radialSegments = 4) {
  const path = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  return mesh(parent, material, new THREE.TubeGeometry(path, segments, radius, radialSegments));
}
