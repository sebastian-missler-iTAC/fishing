// Tiny bait silhouettes for the end of the line, built from the same matte kit as the scenery.
import * as THREE from "three";
import { G, GroupSink, Kit } from "../kit.js";

const mat = (color, extra) => new THREE.MeshStandardMaterial({
  color, roughness: 0.88, flatShading: true, ...extra,
});
const M = {
  worm: mat("#bd6957"),
  wormBand: mat("#e39c82"),
  cricket: mat("#657247"),
  cricketWing: mat("#94a368"),
  cricketLimb: mat("#554932"),
  minnow: mat("#7babb5"),
  minnowFin: mat("#537f8c"),
  minnowBelly: mat("#d3dfcb"),
  eye: mat("#322e2b"),
  glow: mat("#def39e", { emissive: "#a7ed69", emissiveIntensity: 1.15 }),
  glowCap: mat("#849359"),
  shrimp: mat("#e69279"),
  shrimpShell: mat("#ce765f"),
  strip: mat("#f7d8cb"),
  stripSkin: mat("#a97691"),
};
const BALL = G.sphere(1, 8, 6);
const ACROSS = [0, 0, Math.PI / 2];

function tube(points, radius, lengthSegments = 8) {
  const path = new THREE.CatmullRomCurve3(points.map(([x, y, z = 0]) => new THREE.Vector3(x, y, z)));
  return new THREE.TubeGeometry(path, lengthSegments, radius, 5);
}

function plate(points, depth) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
}

const WORM = tube([
  [0, -0.02], [0.026, -0.079, 0.012], [0.005, -0.137], [-0.054, -0.171, -0.009],
  [-0.072, -0.21], [-0.045, -0.257, 0.012], [0.015, -0.251, 0.016], [0.047, -0.213, 0.01],
], 0.022, 13);
const WORM_BAND = tube([[0.016, -0.121, 0.004], [0.005, -0.137], [-0.01, -0.149, -0.003]], 0.024, 3);

const CRICKET_LEGS = [-1, 1].map(side => tube([
  [0.009, -0.132, side * 0.024], [0.095, -0.165, side * 0.036], [0.073, -0.25, side * 0.045],
], 0.009, 4));
const CRICKET_FEELERS = [-1, 1].map(side => tube([
  [-0.056, -0.081, side * 0.015], [-0.097, -0.055, side * 0.021], [-0.128, -0.066, side * 0.033],
], 0.005, 4));

const MINNOW_TAIL = plate([[-0.077, -0.176], [-0.143, -0.232], [-0.13, -0.179], [-0.152, -0.137]], 0.014);
const MINNOW_DORSAL = plate([[0.003, -0.106], [-0.04, -0.067], [-0.057, -0.123]], 0.012);

const SHRIMP_TAIL = plate([
  [0.012, -0.211], [-0.022, -0.282], [-0.063, -0.282], [-0.051, -0.25], [-0.085, -0.24], [-0.058, -0.212],
], 0.026);
const SHRIMP_FEELERS = [-1, 1].map(side => tube([
  [-0.028, -0.047, side * 0.017], [-0.08, -0.009, side * 0.026], [-0.123, -0.027, side * 0.034],
], 0.006, 5));

const STRIP = plate([
  [0, -0.006], [0.063, -0.03], [0.081, -0.093], [0.057, -0.152], [0.035, -0.212],
  [0.059, -0.258], [0.106, -0.265], [0.08, -0.304], [0.026, -0.294], [-0.018, -0.257],
  [-0.03, -0.205], [-0.005, -0.138], [0.008, -0.092], [-0.015, -0.057], [-0.048, -0.044],
], 0.026);

const BAIT_BUILDERS = {
  worm(k) {
    k.part(WORM, M.worm);
    k.part(WORM_BAND, M.wormBand);
    k.part(BALL, M.worm, [0.047, -0.213, 0.01], undefined, [0.022, 0.022, 0.022]);
  },
  cricket(k) {
    k.push(0.043, 0.051);
    k.part(BALL, M.cricket, [0.029, -0.121, 0], [0, 0, -0.4], [0.085, 0.043, 0.037]);
    k.part(BALL, M.cricketWing, [0.057, -0.108, 0.008], [0, 0, -0.4], [0.062, 0.031, 0.035]);
    k.part(BALL, M.cricket, [-0.043, -0.086, 0], undefined, [0.039, 0.039, 0.036]);
    for (const z of [-0.03, 0.03]) {
      k.part(G.ico(0.012), M.eye, [-0.06, -0.08, z]);
    }
    for (const limb of [...CRICKET_LEGS, ...CRICKET_FEELERS]) {
      k.part(limb, M.cricketLimb);
    }
    k.pop();
  },
  minnow(k) {
    k.push(-0.034, 0.08);
    k.part(BALL, M.minnow, [0.008, -0.128, 0], [0, 0, 0.43], [0.121, 0.048, 0.036]);
    k.part(BALL, M.minnowBelly, [0.028, -0.145, 0], [0, 0, 0.43], [0.091, 0.032, 0.031]);
    k.part(MINNOW_TAIL, M.minnowFin);
    k.part(MINNOW_DORSAL, M.minnowFin);
    for (const z of [-0.027, 0.027]) {
      k.part(G.ico(0.01), M.eye, [0.084, -0.095, z]);
    }
    k.pop();
  },
  glowbait(k) {
    k.part(G.ico(1), M.glow, [0, -0.108, 0], [0.2, -0.18, 0.18], [0.061, 0.093, 0.052]);
    k.part(G.cyl(0.025, 0.035, 0.043, 6), M.glowCap, [0, -0.026, 0]);
  },
  shrimp(k) {
    k.part(BALL, M.shrimp, [0, -0.059, 0], ACROSS, [0.047, 0.055, 0.039]);
    for (const [x, y, size, angle] of [[0.055, -0.094, 0.046, -0.45], [0.077, -0.141, 0.039, -1.35], [0.062, -0.184, 0.034, 0.95], [0.025, -0.213, 0.028, 0.4]]) {
      k.part(BALL, M.shrimp, [x, y, 0], [0, 0, angle], [size, size * 0.8, size * 0.75]);
      k.part(BALL, M.shrimpShell, [x, y - 0.007, 0], [0, 0, angle], [size * 0.85, size * 0.78, size * 0.78]);
    }
    k.part(SHRIMP_TAIL, M.shrimpShell);
    for (const z of [-0.032, 0.032]) {
      k.part(G.ico(0.012), M.eye, [-0.024, -0.052, z]);
    }
    for (const feeler of SHRIMP_FEELERS) {
      k.part(feeler, M.shrimpShell);
    }
  },
  squidstrip(k) {
    k.part(STRIP, [M.strip, M.stripSkin], [0, 0, 0], [0.14, 0.22, 0]);
  },
};

/** The line attaches at the model origin. Bait hangs down along -Y with +Z facing front. */
export function makeBait(id) {
  const kind = Object.hasOwn(BAIT_BUILDERS, id) ? id : "worm";
  const group = new THREE.Group();
  group.name = `Bait: ${kind}`;
  BAIT_BUILDERS[kind](new Kit(new GroupSink(group, { castShadow: false })));
  return group;
}