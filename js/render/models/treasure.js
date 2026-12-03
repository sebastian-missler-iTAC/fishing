// Treasure models use local +Z as the front. Held items are centered; scenery sits at y = 0.
import * as THREE from "three";
import { G, GroupSink, Kit } from "../kit.js";

const { PI, cos, sin } = Math;
const ACROSS = [0, 0, PI / 2];
const FORWARD = [PI / 2, 0, 0];
const mat = (color, extra) => new THREE.MeshStandardMaterial({
  color, flatShading: true, roughness: 0.88, ...extra,
});
const M = {
  glass: mat("#7bb59c", { roughness: 0.34, transparent: true, opacity: 0.43, depthWrite: false }),
  glassEdge: mat("#43846e", { roughness: 0.42, transparent: true, opacity: 0.8, depthWrite: false }),
  reflection: new THREE.MeshBasicMaterial({ color: "#e1f4dd", transparent: true, opacity: 0.32, depthWrite: false }),
  cork: mat("#bd8b55"),
  parchment: mat("#f7e1a7"),
  paperEdge: mat("#bd8c57"),
  wax: mat("#a34739"),
  slate: mat("#666f66"),
  patina: mat("#54776c"),
  brass: mat("#b48b4e", { metalness: 0.24 }),
  brassLight: mat("#dfb976", { metalness: 0.18 }),
  wood: mat("#9a5c37"),
  woodLight: mat("#b47544"),
  woodDark: mat("#593b2d"),
  earth: mat("#9d7753", { vertexColors: true }),
  pebble: mat("#b4936a"),
};

function model(name) {
  const group = new THREE.Group();
  group.name = name;
  return group;
}

function kit(group, castShadow = true) {
  return new Kit(new GroupSink(group, { castShadow }));
}

const BOTTLE_GLASS = new THREE.LatheGeometry([
  [0, -0.37], [0.13, -0.37], [0.17, -0.33], [0.174, -0.27],
  [0.174, 0.045], [0.158, 0.10], [0.12, 0.144], [0.072, 0.188],
  [0.064, 0.22], [0.064, 0.274], [0.078, 0.281], [0.078, 0.31],
  [0.055, 0.31], [0.055, 0.27],
].map(([radius, y]) => new THREE.Vector2(radius, y)), 10);

/** Sea-green glass and a crooked, wax-bound scroll sized for the catch pose. */
export function makeBottle() {
  const bottle = model("Message bottle");
  const k = kit(bottle);
  k.part(G.cyl(0.066, 0.052, 0.112, 9), M.cork, [0, 0.335, 0]);
  k.push(-0.018, -0.11, 0.005, -0.08, 1, 0.16, -0.25);
  k.part(G.cyl(0.069, 0.072, 0.37, 10), M.parchment);
  k.part(G.torus(0.044, 0.014, 4, 10), M.paperEdge, [0, 0.186, 0], FORWARD);
  k.part(G.cyl(0.073, 0.073, 0.035, 10), M.paperEdge, [0, -0.027, 0]);
  k.part(G.cyl(0.035, 0.038, 0.018, 8), M.wax, [0, -0.028, 0.075], FORWARD);
  k.pop();

  const glass = kit(bottle, false);
  glass.part(BOTTLE_GLASS, M.glass);
  glass.part(G.cyl(0.172, 0.16, 0.037, 10), M.glassEdge, [0, -0.341, 0]);
  glass.part(G.torus(0.066, 0.011, 4, 10), M.glassEdge, [0, 0.298, 0], FORWARD);
  glass.part(G.box(0.017, 0.185, 0.006), M.reflection, [0.052, -0.095, 0.165]);
  glass.part(G.box(0.017, 0.032, 0.006), M.reflection, [0.052, 0.025, 0.165]);
  return bottle;
}

/** A weathered message case with a faceted slate sleeve and a bronze cap. */
export function makeAncientTablet() {
  const tablet = model("Ancient message tube");
  const k = kit(tablet);
  k.push(0, 0, 0, -0.12, 1, 0, 0.16);
  k.part(G.cyl(0.135, 0.148, 0.57, 8), M.slate, [0, 0, 0], ACROSS);
  k.part(G.cyl(0.141, 0.137, 0.155, 8), M.patina, [0.32, 0, 0], ACROSS);
  for (const x of [-0.28, 0.24, 0.382]) {
    k.part(G.cyl(0.152, 0.152, 0.035, 8), M.brass, [x, 0, 0], ACROSS);
  }
  k.part(G.cyl(0.105, 0.108, 0.032, 8), M.brass, [0.403, 0, 0], ACROSS);
  k.part(G.torus(0.051, 0.013, 5, 9), M.brassLight, [0.426, 0, 0], [0, PI / 2, 0]);
  for (const [x, angle] of [[-0.18, 0.55], [-0.105, -0.55], [-0.006, 0], [0.08, 0.55], [0.139, -0.55]]) {
    k.part(G.box(0.012, 0.069, 0.012), M.brassLight, [x, 0, 0.135], [0, 0, angle]);
  }
  k.pop();
  return tablet;
}

const LID_RAD = 0.3;
const LID = new THREE.CylinderGeometry(LID_RAD, LID_RAD, 0.89, 8, 1, false, 0, PI);
const LID_BAND = new THREE.CylinderGeometry(LID_RAD + 0.008, LID_RAD + 0.008, 0.052, 8, 1, true, 0, PI);

/** A wooden coffer with a brass clasp and a rear hinge. Call open(angle) in radians. */
export function makeChest() {
  const chest = model("Treasure chest");
  const k = kit(chest);
  k.part(G.box(0.92, 0.105, 0.62), M.woodDark, [0, 0.054, 0]);
  for (const z of [-0.277, 0.277]) {
    for (const [i, y] of [0.156, 0.26, 0.364].entries()) {
      k.part(G.box(0.9, 0.1, 0.065), i === 1 ? M.woodLight : M.wood, [0, y, z]);
    }
  }
  for (const x of [-0.416, 0.416]) {
    k.part(G.box(0.068, 0.321, 0.514), M.wood, [x, 0.252, 0]);
  }
  for (const x of [-0.316, 0.316]) {
    for (const z of [-0.313, 0.313]) k.part(G.box(0.052, 0.354, 0.024), M.brass, [x, 0.228, z]);
  }
  k.part(G.box(0.119, 0.103, 0.045), M.brass, [0, 0.376, 0.322]);
  k.part(G.box(0.023, 0.043, 0.01), M.woodDark, [0, 0.376, 0.349]);
  for (const [x, y, z, tilt] of [[-0.19, 0.13, 0.08, 0.19], [-0.12, 0.14, 0.025, 0.08], [0.08, 0.125, -0.02, -0.21]]) {
    k.part(G.cyl(0.057, 0.057, 0.017, 10), M.brassLight, [x, y, z], [0, 0, tilt]);
  }

  const lid = model("Hinged lid");
  lid.position.set(0, 0.427, -0.3);
  const l = kit(lid);
  l.part(LID, M.woodLight, [0, 0, 0.3], ACROSS, [0.64, 1, 1]);
  l.part(G.box(0.897, 0.032, 0.6), M.woodDark, [0, -0.008, 0.3]);
  for (const x of [-0.316, 0.316]) {
    l.part(LID_BAND, M.brass, [x, 0, 0.3], ACROSS, [0.64, 1, 1]);
  }
  l.part(G.box(0.079, 0.078, 0.034), M.brassLight, [0, 0.025, 0.604]);
  chest.add(lid);
  chest.open = (lidAngle = 0) => {
    lid.rotation.x = -THREE.MathUtils.clamp(lidAngle, 0, PI * 0.65);
  };
  return chest;
}

function moundGeometry() {
  const positions = [];
  const colors = [];
  const center = [-0.1, 0.199, 0.01];
  const inner = [];
  const edge = [];
  const sides = 11;
  for (let i = 0; i < sides; i++) {
    const angle = 2 * PI * i / sides;
    const irregularity = 1 + sin(i * 2.4) * 0.12;
    inner.push([cos(angle) * 0.29, 0.12 + sin(i * 2) * 0.024, sin(angle) * 0.24]);
    edge.push([cos(angle) * 0.61 * irregularity, 0.006, sin(angle) * 0.44 * irregularity]);
  }
  function facet(a, b, c, shade) {
    positions.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) colors.push(shade, shade, shade);
  }
  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    facet(center, inner[next], inner[i], 0.96 + sin(i * 2) * 0.065);
    facet(inner[i], edge[next], edge[i], 0.83 + sin(i * 3.2) * 0.08);
    facet(inner[i], inner[next], edge[next], 0.91 + sin(i * 2.7) * 0.075);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

const MOUND = moundGeometry();
let glintTexture;
function sparkleTexture() {
  if (glintTexture) return glintTexture;
  const size = 48;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = Math.abs((x + 0.5) * 2 / size - 1);
      const v = Math.abs((y + 0.5) * 2 / size - 1);
      const cross = Math.max(1 - u - 5 * v, 1 - v - 5 * u, 0);
      const halo = Math.max(0, 1 - Math.hypot(u, v) * 2);
      const offset = (y * size + x) * 4;
      pixels.set([255, 255, 255, Math.round(255 * Math.max(cross, 0.24 * halo))], offset);
    }
  }
  glintTexture = new THREE.DataTexture(pixels, size, size);
  glintTexture.magFilter = THREE.LinearFilter;
  glintTexture.minFilter = THREE.LinearFilter;
  glintTexture.needsUpdate = true;
  return glintTexture;
}

/** A small, depth-tested glint. Call pulse(elapsedSeconds) from the render loop. */
export function makeSparkle() {
  const sparkle = model("Secret glint");
  const specs = [[0, 0, 0.25, 0], [-0.108, 0.065, 0.105, 0.8], [0.108, -0.05, 0.08, 1.5]];
  const points = specs.map(([x, y]) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      color: "#ffe6a4", map: sparkleTexture(), transparent: true, depthWrite: false,
      toneMapped: false,
    }));
    sprite.position.set(x, y, 0);
    sparkle.add(sprite);
    return sprite;
  });
  sparkle.pulse = (seconds = 0) => {
    for (const [i, sprite] of points.entries()) {
      const [, , size, phase] = specs[i];
      const glow = (0.5 + 0.5 * cos(seconds * 2.65 + phase)) ** 2;
      sprite.material.opacity = 0.16 + 0.44 * glow;
      sprite.scale.set(size * (0.74 + 0.26 * glow), size * (0.74 + 0.26 * glow), 1);
    }
  };
  sparkle.pulse();
  return sparkle;
}

/** A low earth mound with a small glint tucked just above its crown. */
export function makeDigMound() {
  const mound = model("Dig mound");
  const k = kit(mound);
  k.part(MOUND, M.earth);
  for (const [x, y, z, scale] of [[-0.32, 0.075, 0.12, 0.06], [0.15, 0.15, 0.05, 0.037], [0.23, 0.064, -0.16, 0.05]]) {
    k.part(G.ico(1), M.pebble, [x, y, z], [0.2, x * 7, 0.1], [scale, scale * 0.43, scale * 0.8]);
  }
  const glint = makeSparkle();
  glint.position.set(-0.09, 0.236, 0.083);
  glint.scale.setScalar(0.62);
  mound.add(glint);
  mound.pulse = glint.pulse;
  return mound;
}
