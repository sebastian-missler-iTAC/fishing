// Treasure models use local +Z as the front. Held items are centered; scenery sits at y = 0.
import * as THREE from "three";
import { G, GroupSink, Kit, markShared } from "../kit.js";
import { rockChunks } from "./sceneryShapes.js";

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

const BOTTLE_GLASS = markShared(new THREE.LatheGeometry([
  [0, -0.37], [0.13, -0.37], [0.17, -0.33], [0.174, -0.27],
  [0.174, 0.045], [0.158, 0.10], [0.12, 0.144], [0.072, 0.188],
  [0.064, 0.22], [0.064, 0.274], [0.078, 0.281], [0.078, 0.31],
  [0.055, 0.31], [0.055, 0.27],
].map(([radius, y]) => new THREE.Vector2(radius, y)), 10));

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
const LID = markShared(new THREE.CylinderGeometry(LID_RAD, LID_RAD, 0.89, 8, 1, false, 0, PI));
const LID_BAND = markShared(new THREE.CylinderGeometry(LID_RAD + 0.008, LID_RAD + 0.008, 0.052, 8, 1, true, 0, PI));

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

const MOUND = markShared(moundGeometry());
const glintTextures = new Map();
function sparkleTexture(marker) {
  if (glintTextures.has(marker)) return glintTextures.get(marker);
  const size = 48;
  const pixels = new Uint8Array(size * size * 4);
  const taper = marker ? 3 : 5;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = Math.abs((x + 0.5) * 2 / size - 1);
      const v = Math.abs((y + 0.5) * 2 / size - 1);
      const cross = Math.max(1 - u - taper * v, 1 - v - taper * u, 0);
      const halo = Math.max(0, 1 - Math.hypot(u, v) * (marker ? 1.5 : 2));
      const offset = (y * size + x) * 4;
      pixels.set([255, 255, 255, Math.round(255 * Math.max(cross, (marker ? 0.42 : 0.24) * halo))], offset);
    }
  }
  const glintTexture = new THREE.DataTexture(pixels, size, size);
  glintTexture.magFilter = THREE.LinearFilter;
  glintTexture.minFilter = THREE.LinearFilter;
  glintTexture.needsUpdate = true;
  glintTextures.set(marker, glintTexture);
  return glintTexture;
}

/** A depth-tested glint. Call pulse(elapsedSeconds) from the render loop. */
export function makeSparkle({ marker = false } = {}) {
  const sparkle = model("Secret glint");
  const specs = [[0, 0, 0.25, 0], [-0.108, 0.065, 0.105, 0.8], [0.108, -0.05, 0.08, 1.5]];
  const points = specs.map(([x, y]) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      color: marker ? "#fff3c9" : "#ffe6a4", map: sparkleTexture(marker), transparent: true, depthWrite: false,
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
      sprite.material.opacity = marker ? 0.66 + 0.32 * glow : 0.16 + 0.44 * glow;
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

// --- Hiding places on the map and the keepsakes they give -------------------------------------------------------------
const P = { ...M,
  stone: mat("#8b8e86"), stoneDark: mat("#626760"), moss: mat("#6d8f4b"), bark: mat("#6d4a33"), barkDark: mat("#3b2a21"),
  hole: mat("#1d1612"), clay: mat("#b8714a"), gold: mat("#e6b84a", { metalness: 0.35, roughness: 0.4 }), water: mat("#6fb3c9", { roughness: 0.25 }),
  star: mat("#e48a58"), capRed: mat("#c9533f"), capPale: mat("#efe2c4"), leaf: mat("#5d8a45"), plank: mat("#8c6a47"), blue: mat("#5b86b8"),
  white: mat("#f1ead8"),
  hat: mat("#d8a73a"), hatDark: mat("#8a6420"), crate: mat("#7d5a3a"), tin: mat("#6e7d84", { metalness: 0.2 }),
  amber: new THREE.MeshStandardMaterial({ color: "#ffd98a", emissive: "#ffb347", emissiveIntensity: 1.6, flatShading: true, roughness: 0.5 }),
  nugget: new THREE.MeshStandardMaterial({ color: "#f0c040", emissive: "#a8741a", emissiveIntensity: 0.6, flatShading: true, roughness: 0.35, metalness: 0.4 }),
  glow: new THREE.MeshStandardMaterial({ color: "#8ee4c8", emissive: "#4fd1b0", emissiveIntensity: 1.1, flatShading: true, roughness: 0.6 }),
  lantern: new THREE.MeshStandardMaterial({ color: "#f4e3a0", emissive: "#ffcf66", emissiveIntensity: 0.9, flatShading: true, transparent: true, opacity: 0.8 }),
};
const rock = (k, x, z, s, material = P.stone, y = 0) => k.part(rockChunks[Math.abs(Math.floor(x * 5 + z * 3)) % 6], material, [x, y + s * 0.36, z], [0.2, x * 5 + z * 3, 0.1], [s, s * 0.7, s * 0.85]);

/** A small scene for each hiding place type (see SECRETS in js/game/letters.js). The sparkle is added by the caller. */
export function makeSecretProp(type) {
  const prop = model(`Secret ${type}`);
  const k = kit(prop);
  switch (type) {
    case "stump":
      k.part(G.cyl(0.46, 0.56, 0.62, 9), P.bark, [0, 0.31, 0]);
      k.part(G.cyl(0.32, 0.32, 0.05, 9), P.hole, [0, 0.62, 0]);
      for (let i = 0; i < 5; i++) k.part(G.box(0.18, 0.14, 0.5), P.barkDark, [Math.cos(i * 1.26) * 0.5, 0.06, Math.sin(i * 1.26) * 0.5], [0, -i * 1.26, 0]);
      for (const [x, z] of [[0.7, 0.3], [-0.6, 0.55], [0.35, -0.7]]) k.part(G.sphere(0.07, 6, 5), P.clay, [x, 0.07, z]);
      break;
    case "bridge":
      k.part(G.cyl(0.15, 0.13, 0.28, 8), P.clay, [0, 0.14, 0]);
      k.part(G.cyl(0.165, 0.165, 0.04, 8), P.plank, [0, 0.3, 0]);
      for (const [x, z] of [[0.28, 0.1], [-0.25, 0.22]]) k.part(G.cyl(0.07, 0.07, 0.015, 8), P.gold, [x, 0.01, z]);
      rock(k, 0.5, -0.3, 0.3); rock(k, -0.5, -0.2, 0.24);
      break;
    case "dig": {
      const mound = makeDigMound();
      mound.remove(mound.getObjectByName("Secret glint"));
      prop.add(mound);
      break;
    }
    case "wreck":
      k.push(0, 0.1, 0, 0.35, 1, 0.12, 0.14);
      k.part(G.box(1.9, 0.14, 0.9), P.plank, [0, 0, 0]);
      for (const z of [-0.45, 0.45]) k.part(G.box(1.9, 0.34, 0.08), P.wood, [0, 0.17, z], [0, 0, 0.1 * Math.sign(z)]);
      for (const x of [-0.5, 0.2, 0.7]) k.part(G.box(0.08, 0.3, 0.9), P.woodDark, [x, 0.15, 0]);
      k.pop();
      k.part(G.cyl(0.03, 0.03, 1.5, 5), P.woodLight, [0.5, 0.3, 0.65], [0.2, 0, 1.2]);
      rock(k, -1.1, 0.5, 0.3); rock(k, 1.2, -0.6, 0.26);
      break;
    case "seawreck": // the Gull: a sunken fishing boat, only its mast, a bell and a tilted piece of hull show above the sea
      k.part(G.cyl(0.08, 0.11, 3.4, 6), P.woodLight, [0.2, 1.5, 0], [0, 0, 0.1]);
      k.part(G.cyl(0.04, 0.04, 1.6, 5), P.woodDark, [0.2, 2.6, 0], [0, 0, Math.PI / 2 - 0.15]);
      k.part(G.cyl(0.13, 0.19, 0.2, 7), P.gold, [-0.4, 2.35, 0]);
      k.part(G.box(0.7, 0.4, 0.02), P.woodLight, [0.9, 3.0, 0.02], [0, 0, 0.1]);
      k.part(G.box(2.6, 0.26, 1.0), P.plank, [-0.2, 0.05, 0.1], [0.1, 0, -0.2]);
      for (const z of [-0.5, 0.65]) k.part(G.box(2.6, 0.5, 0.08), P.wood, [-0.2, 0.25, z], [0.1, 0, -0.2]);
      rock(k, -1.7, 0.4, 0.22);
      break;
    case "rock":
      for (let i = 0; i < 5; i++) {
        const a = i * 1.257, h = 1.1 + (i % 3) * 0.35;
        k.part(G.box(0.46, h, 0.3), P.stone, [Math.cos(a) * 1.15, h / 2 - 0.04, Math.sin(a) * 1.15], [0.05 * i - 0.1, -a, 0.06 - 0.03 * i]);
        k.part(G.box(0.4, 0.07, 0.24), P.moss, [Math.cos(a) * 1.15, h - 0.02, Math.sin(a) * 1.15], [0, -a, 0]);
      }
      k.part(G.cyl(0.42, 0.5, 0.2, 8), P.stoneDark, [0, 0.1, 0]);
      k.part(G.cyl(0.25, 0.25, 0.03, 12), P.white, [0, 0.21, 0]);
      break;
    case "mine":
      for (const x of [-0.8, 0.8]) k.part(G.box(0.22, 1.7, 0.24), P.woodDark, [x, 0.85, 0]);
      k.part(G.box(2.0, 0.24, 0.26), P.woodDark, [0, 1.75, 0]);
      for (const [x, a] of [[-0.4, 0.45], [0.2, -0.4], [0.55, 0.3]]) k.part(G.box(0.18, 1.5, 0.07), P.plank, [x, 0.8, 0.14], [0, 0, a]);
      k.part(G.box(1.5, 1.5, 0.1), P.hole, [0, 0.8, -0.05]);
      rock(k, -1.3, 0.2, 0.5); rock(k, 1.25, 0.3, 0.42, P.stoneDark); rock(k, 0.2, 0.7, 0.2);
      break;
    case "tidepool":
      for (const [x, z, r] of [[-0.4, 0, 0.62], [0.55, 0.3, 0.46]]) k.part(G.cyl(r, r, 0.04, 10), P.water, [x, 0.04, z]);
      rock(k, -0.9, -0.5, 0.42); rock(k, 0.3, -0.5, 0.34); rock(k, 1.1, 0.2, 0.3); rock(k, -0.2, 0.7, 0.26);
      for (const [x, z] of [[-0.3, 0.1], [0.5, 0.3]]) {
        for (let a = 0; a < 5; a++) k.part(G.cone(0.05, 0.22, 4), P.star, [x + Math.cos(a * 1.257) * 0.1, 0.07, z + Math.sin(a * 1.257) * 0.1], [PI / 2, 0, a * 1.257 + PI / 2]);
      }
      break;
    case "nest": // a ring of driftwood in the sand with three speckled eggs
      for (let i = 0; i < 9; i++) {
        const a = i * (2 * PI / 9);
        k.part(G.box(0.46, 0.09, 0.1), i % 2 ? P.woodLight : P.woodDark, [Math.cos(a) * 0.5, 0.06, Math.sin(a) * 0.5], [0, -a + PI / 2, 0.1 * (i % 3 - 1)]);
      }
      k.part(G.cyl(0.4, 0.42, 0.06, 10), P.parchment, [0, 0.05, 0]);
      for (const [x, z] of [[-0.12, 0.06], [0.12, 0.08], [0, -0.12]]) k.part(G.sphere(0.085, 7, 5), P.white, [x, 0.12, z], [0, 0, 0], [1, 1.25, 1]);
      break;
    case "mushroom":
      for (let i = 0; i < 8; i++) {
        const a = i * (2 * PI / 8), r = 0.95, s = 0.7 + (i % 3) * 0.2;
        k.part(G.cyl(0.04 * s, 0.05 * s, 0.22 * s, 6), P.capPale, [Math.cos(a) * r, 0.11 * s, Math.sin(a) * r]);
        k.part(G.sphere(0.12 * s, 7, 5), i % 2 ? P.capRed : P.glow, [Math.cos(a) * r, 0.25 * s, Math.sin(a) * r], [0, 0, 0], [1, 0.6, 1]);
      }
      break;
    case "tree":
      k.part(G.cyl(0.46, 0.62, 2.5, 8), P.bark, [0, 1.25, 0]);
      k.part(G.box(0.34, 0.5, 0.2), P.hole, [0, 0.9, 0.42]);
      for (let i = 0; i < 4; i++) k.part(G.box(0.2, 0.18, 0.8), P.barkDark, [Math.cos(i * 1.6) * 0.6, 0.08, Math.sin(i * 1.6) * 0.6], [0, -i * 1.6, 0]);
      k.part(G.ico(1.3, 0), P.leaf, [0, 3.0, 0], [0, 0.3, 0], [1.1, 0.85, 1.1]);
      break;
    case "cache": // the prospector's cache: rotten crates, a tin box, a pickaxe against the rock and a stub of lantern
      k.part(G.box(0.62, 0.42, 0.5), P.crate, [-0.3, 0.21, -0.05], [0, 0.2, 0]);
      k.part(G.box(0.5, 0.36, 0.46), P.woodDark, [0.42, 0.18, -0.15], [0, -0.3, 0]);
      k.part(G.box(0.46, 0.3, 0.4), P.crate, [-0.18, 0.57, -0.02], [0, 0.5, 0]);
      for (const [x, z, a] of [[-0.3, 0.2, 0.2], [0.42, 0.08, -0.3]]) k.part(G.box(0.6, 0.05, 0.05), P.woodLight, [x, 0.14, z], [0, a, 0]);
      k.part(G.box(0.34, 0.2, 0.24), P.tin, [0.12, 0.1, 0.36], [0, 0.35, 0]);
      k.part(G.box(0.36, 0.05, 0.26), P.slate, [0.12, 0.215, 0.36], [0, 0.35, 0]);
      k.part(G.cyl(0.035, 0.035, 1.25, 6), P.woodLight, [-0.78, 0.62, 0.15], [0.12, 0, -0.28]);
      k.part(G.box(0.46, 0.07, 0.07), P.tin, [-0.93, 1.2, 0.15], [0, 0, -0.28]);
      k.part(G.cyl(0.05, 0.06, 0.1, 6), P.brass, [0.78, 0.05, 0.1]);
      k.part(G.cyl(0.07, 0.07, 0.14, 6), P.amber, [0.78, 0.17, 0.1]);
      rock(k, 1.0, -0.3, 0.32, P.stoneDark); rock(k, -1.1, -0.4, 0.28);
      break;
    case "journal": // a ledge over the black water: an open shift book, a miner's hat with a lamp and a lantern on a post
      k.part(G.box(1.5, 0.18, 1.0), P.stone, [0, 0.09, 0], [0, 0.1, 0]);
      k.part(G.box(1.3, 0.08, 0.8), P.stoneDark, [0, 0.04, 0.05], [0, 0.1, 0]);
      k.part(G.box(0.62, 0.05, 0.46), P.woodDark, [-0.1, 0.205, 0.05], [0, 0.15, 0]);
      for (const side of [-1, 1]) k.part(G.box(0.29, 0.04, 0.4), P.parchment, [-0.1 + side * 0.15, 0.25, 0.05], [0, 0.15, side * 0.07]);
      k.part(G.box(0.4, 0.012, 0.02), P.woodDark, [-0.24, 0.285, 0.0], [0, 0.15, 0]);
      k.part(G.sphere(0.2, 8, 6), P.hat, [0.5, 0.3, 0.12], [0, 0, 0], [1, 0.7, 1]);
      k.part(G.cyl(0.25, 0.26, 0.03, 10), P.hatDark, [0.5, 0.2, 0.12]);
      k.part(G.sphere(0.06, 6, 5), P.amber, [0.5, 0.3, 0.33]);
      k.part(G.cyl(0.04, 0.05, 0.9, 6), P.woodDark, [-0.62, 0.65, -0.28]);
      k.part(G.box(0.2, 0.22, 0.2), P.amber, [-0.62, 1.2, -0.28]);
      k.part(G.cone(0.17, 0.12, 4), P.brass, [-0.62, 1.37, -0.28], [0, PI / 4, 0]);
      k.part(G.torus(0.05, 0.008, 4, 8), P.brassLight, [-0.62, 1.47, -0.28], [PI / 2, 0, 0]);
      rock(k, 0.95, -0.35, 0.3); rock(k, -1.0, 0.35, 0.26, P.stoneDark);
      break;
    case "waterfall":
      rock(k, -0.9, -0.2, 0.7, P.stoneDark); rock(k, 0.95, -0.1, 0.62); rock(k, 0, -0.9, 0.9, P.stoneDark);
      k.part(G.box(0.8, 0.07, 0.4), P.stone, [0.2, 0.6, -0.6]);
      k.part(G.cyl(0.1, 0.12, 0.17, 8), P.brass, [0.2, 0.72, -0.6]);
      break;
    default:
      rock(k, 0, 0, 0.5);
  }
  return prop;
}

/** Small things on the house shelf from the secrets (origin on the shelf, about 0.3 units wide). */
export function makeKeepsake(id) {
  const item = model(`Keepsake ${id}`);
  const k = kit(item);
  switch (id) {
    case "golden_lure":
      k.part(G.sphere(0.1, 8, 6), P.gold, [0, 0.12, 0], [0, 0, 0], [1.9, 0.8, 0.7]);
      k.part(G.cone(0.09, 0.14, 4), P.gold, [-0.24, 0.12, 0], [0, 0, PI / 2], [1, 1, 0.4]);
      k.part(G.torus(0.04, 0.01, 4, 8), P.brassLight, [0.2, 0.04, 0]);
      break;
    case "ship_in_bottle": {
      const b = makeBottle();
      b.rotation.z = PI / 2;
      b.scale.setScalar(0.62);
      b.position.set(0, 0.12, 0);
      item.add(b);
      k.part(G.box(0.07, 0.07, 0.07), P.blue, [0, 0.1, 0]);
      break;
    }
    case "cedar_crate": {
      const c = makeChest();
      c.scale.setScalar(0.3);
      item.add(c);
      break;
    }
    case "moon_pebble":
      k.part(G.cyl(0.13, 0.15, 0.04, 8), P.woodDark, [0, 0.02, 0]);
      k.part(G.ico(0.11, 0), P.white, [0, 0.13, 0], [0.3, 0.5, 0], [1, 0.75, 0.9]);
      break;
    case "fossil_fish":
      k.part(G.box(0.34, 0.05, 0.24), P.stone, [0, 0.025, 0], [0, 0.2, 0]);
      k.part(G.sphere(0.05, 6, 5), P.stoneDark, [0.02, 0.06, 0], [0, 0.2, 0], [2, 0.4, 0.9]);
      k.part(G.cone(0.04, 0.08, 4), P.stoneDark, [-0.1, 0.06, 0.02], [0, 0.2, PI / 2], [1, 1, 0.3]);
      break;
    case "old_compass":
      k.part(G.cyl(0.14, 0.15, 0.05, 12), P.brass, [0, 0.03, 0]);
      k.part(G.cyl(0.115, 0.115, 0.02, 12), P.parchment, [0, 0.06, 0]);
      k.part(G.box(0.02, 0.012, 0.19), P.wax, [0, 0.075, 0], [0, 0.6, 0]);
      k.part(G.torus(0.05, 0.012, 4, 8), P.brassLight, [0, 0.07, -0.17], [PI / 2, 0, 0]);
      break;
    case "glowcap_lantern":
      k.part(G.cyl(0.09, 0.1, 0.03, 6), P.brass, [0, 0.015, 0]);
      k.part(G.box(0.12, 0.17, 0.12), P.lantern, [0, 0.115, 0]);
      for (const [x, z] of [[-0.065, -0.065], [0.065, -0.065], [-0.065, 0.065], [0.065, 0.065]]) k.part(G.box(0.014, 0.18, 0.014), P.brass, [x, 0.115, z]);
      k.part(G.sphere(0.08, 7, 5), P.glow, [0, 0.24, 0], [0, 0, 0], [1, 0.6, 1]);
      k.part(G.torus(0.05, 0.008, 4, 8), P.brassLight, [0, 0.31, 0], [PI / 2, 0, 0]);
      break;
    case "gold_nugget":
      k.part(G.cyl(0.13, 0.15, 0.03, 8), P.woodDark, [0, 0.015, 0]);
      k.part(G.ico(0.11, 0), P.nugget, [0, 0.11, 0], [0.4, 0.6, 0.1], [1.15, 0.8, 0.9]);
      k.part(G.ico(0.06, 0), P.nugget, [0.11, 0.07, 0.04], [0.2, 0.1, 0.3]);
      break;
    case "miners_hat":
      k.part(G.sphere(0.12, 8, 6), P.hat, [0, 0.12, 0], [0, 0, 0], [1, 0.75, 1]);
      k.part(G.cyl(0.155, 0.165, 0.025, 10), P.hatDark, [0, 0.05, 0]);
      k.part(G.sphere(0.04, 6, 5), P.amber, [0, 0.13, 0.12]);
      break;
    default:
      k.part(G.ico(0.1, 0), P.stone, [0, 0.08, 0]);
  }
  return item;
}

/** A closed old shift book that rises out of the journal ledge while it opens. */
export function makeJournal() {
  const book = model("Miner's journal");
  const k = kit(book);
  k.part(G.box(0.34, 0.07, 0.46), P.woodDark, [0, 0, 0]);
  k.part(G.box(0.3, 0.05, 0.42), P.parchment, [0.01, 0.005, 0], [0, 0, 0]);
  k.part(G.box(0.05, 0.075, 0.46), P.wax, [-0.16, 0, 0]);
  k.part(G.box(0.2, 0.012, 0.03), P.brassLight, [0.02, 0.04, 0.05]);
  return book;
}
