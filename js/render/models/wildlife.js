// Procedural wildlife. World placement belongs to the caller. Animations use seconds and only pose children.
import * as THREE from "three";
import { G } from "../kit.js";

const TAU = Math.PI * 2;
const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));
const smooth = x => x * x * (3 - 2 * x);
const ease = (from, to, dt, rate = 9) => from + (to - from) * (1 - Math.exp(-rate * Math.max(0, dt)));
const materials = new Map();

function paint(color) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true }));
  return materials.get(color);
}

const eye = paint("#272427");
const cream = paint("#f3ddbd");

function part(parent, geometry, material, x, y, z, sx = 1, sy = 1, sz = 1) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

const oval = (parent, material, x, y, z, sx, sy, sz) => part(parent, G.sphere(1, 8, 5), material, x, y, z, sx, sy, sz);
const facet = (parent, material, x, y, z, sx, sy, sz) => part(parent, G.ico(1), material, x, y, z, sx, sy, sz);

function pivot(parent, x = 0, y = 0, z = 0) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

function rig(name) {
  const root = new THREE.Group();
  root.name = name;
  return { root, body: pivot(root) };
}

function rod(parent, material, a, b, base, tip = base, sides = 5) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const delta = end.clone().sub(start);
  const center = start.addScaledVector(delta, 0.5);
  const mesh = part(parent, G.cyl(tip, base, delta.length(), sides), material, center.x, center.y, center.z);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  return mesh;
}

function eyes(parent, x, y, z, radius) {
  for (const sign of [-1, 1]) facet(parent, eye, sign * x, y, z, radius, radius, radius * 0.8);
}

function legsFor(body, options) {
  const { x, hip, front, back, upper, lower, width, coat, stocking, foot } = options;
  return [-1, 1].flatMap(side => [front, back].map((z, index) => {
    const hipJoint = pivot(body, x * side, hip, z);
    const knee = pivot(hipJoint, 0, -upper, index ? -upper * 0.16 : 0);
    rod(hipJoint, coat, [0, 0.045, 0], [0, -upper, knee.position.z], width * 1.34, width * 0.85);
    rod(knee, stocking, [0, 0, 0], [0, -lower, index ? lower * 0.16 : 0], width * 0.82, width * 0.54);
    facet(knee, foot, 0, -lower, 0.042, width * 0.9, width * 0.64, width * 1.28);
    return { hip: hipJoint, knee, side, rear: index === 1 };
  }));
}

function stepLegs(legs, phase, stride, dt, bound = 0, crouch = 0) {
  for (const leg of legs) {
    const offset = (leg.side === 1 ? Math.PI * (1 - bound) : 0) + (leg.rear ? Math.PI : 0);
    const step = Math.sin(phase + offset);
    leg.hip.rotation.x = ease(leg.hip.rotation.x, step * stride + (leg.rear ? -crouch : 0), dt, 18);
    leg.knee.rotation.x = ease(leg.knee.rotation.x, Math.max(0, -step) * stride * 0.78 + (leg.rear ? crouch * 1.4 : 0), dt, 18);
  }
}

export function makeDeer() {
  const { root, body } = rig("Deer");
  const coat = paint("#a9774d"), chest = paint("#d7a674"), stocking = paint("#8a5e3e"), hoof = paint("#4b3932");
  oval(body, coat, 0, 1.13, -0.04, 0.32, 0.33, 0.69);
  facet(body, chest, 0, 1.06, 0.34, 0.25, 0.31, 0.34);
  const tail = pivot(body, 0, 1.24, -0.62);
  facet(tail, cream, 0, 0.06, -0.12, 0.105, 0.13, 0.22);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const z = -0.45 + i * 0.17;
      facet(body, cream, side * (0.25 - Math.abs(z) * 0.105), 1.31 + (i % 2) * 0.045, z, 0.04, 0.035, 0.05);
    }
  }

  const neck = pivot(body, 0, 1.16, 0.46);
  rod(neck, coat, [0, -0.12, -0.1], [0, 0.61, 0.19], 0.235, 0.13, 7);
  const head = pivot(neck, 0, 0.62, 0.18);
  oval(head, coat, 0, 0.04, 0.12, 0.18, 0.18, 0.26);
  facet(head, chest, 0, -0.028, 0.32, 0.115, 0.096, 0.16);
  facet(head, hoof, 0, 0.004, 0.446, 0.076, 0.057, 0.055);
  eyes(head, 0.146, 0.082, 0.225, 0.04);

  const ears = [];
  for (const side of [-1, 1]) {
    const ear = pivot(head, side * 0.15, 0.17, 0.026);
    ear.rotation.z = -side * 0.73;
    facet(ear, coat, 0, 0.135, 0, 0.075, 0.18, 0.05);
    facet(ear, chest, 0, 0.135, 0.032, 0.043, 0.118, 0.026);
    ears.push(ear);
    const stem = [side * 0.12, 0.19, 0.075], middle = [side * 0.205, 0.41, 0.018], tine = [side * 0.23, 0.61, -0.1];
    rod(head, cream, stem, middle, 0.041, 0.032);
    rod(head, cream, middle, tine, 0.033, 0.013);
    rod(head, cream, middle, [side * 0.27, 0.59, 0.19], 0.024, 0.01);
    rod(head, cream, [side * 0.222, 0.52, -0.04], [side * 0.34, 0.64, -0.09], 0.02, 0.009);
  }
  const legs = legsFor(body, { x: 0.205, hip: 0.91, front: 0.38, back: -0.43, upper: 0.42, lower: 0.44, width: 0.069, coat, stocking, foot: hoof });
  let phase = 0;
  root.update = (dt, t, state = "idle") => {
    const fleeing = state === "flee" || state === "run";
    const walking = state === "walk";
    const graze = state === "idle" ? smooth((1 + Math.sin(t * 0.95)) / 2) : 0;
    phase += dt * (fleeing ? 11 : 4.8);
    stepLegs(legs, phase, fleeing ? 0.72 : walking ? 0.39 : 0, dt, fleeing ? 1 : 0);
    const bound = fleeing ? Math.max(0, Math.sin(phase)) : 0;
    body.position.y = ease(body.position.y, bound * 0.33 + (walking ? Math.abs(Math.sin(phase)) * 0.055 : 0), dt, 17);
    body.rotation.x = ease(body.rotation.x, fleeing ? Math.cos(phase) * 0.16 : 0, dt);
    neck.rotation.x = ease(neck.rotation.x, state === "idle" ? 0.18 + graze * 1.98 : fleeing ? 0.27 : 0.03, dt, 4);
    neck.scale.y = ease(neck.scale.y, 1 + graze * 0.22, dt, 4);
    head.rotation.x = ease(head.rotation.x, state === "idle" ? 0.14 + Math.sin(t * 7) * 0.055 : -neck.rotation.x * 0.55, dt, 8);
    tail.rotation.y = Math.sin(t * 5 + 0.6) * (fleeing ? 0.64 : 0.23);
    ears.forEach((ear, i) => { ear.rotation.x = Math.sin(t * 3.2 + i * 1.4) * 0.13; });
  };
  return root;
}

export function makeRabbit() {
  const { root, body } = rig("Rabbit");
  const coat = paint("#ab8366"), back = paint("#916b52"), rose = paint("#ce9a8b");
  oval(body, coat, 0, 0.31, -0.085, 0.3, 0.3, 0.41);
  facet(body, cream, 0, 0.34, -0.43, 0.13, 0.13, 0.13);
  facet(body, cream, 0, 0.29, 0.2, 0.19, 0.19, 0.16);
  const head = pivot(body, 0, 0.48, 0.24);
  oval(head, coat, 0, 0.03, 0.038, 0.225, 0.196, 0.215);
  for (const side of [-1, 1]) facet(head, cream, side * 0.06, -0.05, 0.2, 0.084, 0.069, 0.09);
  facet(head, rose, 0, -0.017, 0.268, 0.049, 0.035, 0.045);
  eyes(head, 0.17, 0.076, 0.157, 0.041);

  const ears = [-1, 1].map(side => {
    const ear = pivot(head, side * 0.098, 0.16, -0.012);
    ear.rotation.z = -side * 0.18;
    oval(ear, coat, 0, 0.159, 0, 0.077, 0.216, 0.052);
    facet(ear, rose, 0, 0.178, 0.04, 0.047, 0.142, 0.025);
    return ear;
  });
  const feet = [-1, 1].flatMap(side => [
    facet(body, coat, side * 0.15, 0.1, 0.22, 0.065, 0.105, 0.15),
    oval(body, back, side * 0.23, 0.11, -0.155, 0.115, 0.105, 0.22),
  ]);

  let phase = 0;
  root.update = (dt, t, state = "idle") => {
    const moving = state !== "idle";
    const fast = state === "run" || state === "flee";
    phase += dt * (fast ? 11 : 6);
    const lift = Math.max(0, Math.sin(phase));
    const jump = moving ? lift * (fast ? 0.47 : 0.25) : 0;
    body.position.y = ease(body.position.y, jump, dt, 19);
    body.rotation.x = ease(body.rotation.x, moving ? Math.cos(phase) * 0.25 : 0, dt, 13);
    head.rotation.x = Math.sin(t * 3) * 0.06 + jump * 0.22;
    ears.forEach((ear, i) => { ear.rotation.x = Math.sin(t * (moving ? 7 : 3.5) + i) * 0.08 + jump * 0.58; });
    feet.forEach((foot, i) => { foot.rotation.x = ease(foot.rotation.x, moving ? Math.cos(phase + i % 2) * 0.37 : 0, dt); });
  };
  return root;
}

export function makeFox() {
  const { root, body } = rig("Fox");
  const coat = paint("#bd6239"), shaded = paint("#9d4c32"), sock = paint("#51413f"), earPink = paint("#d59a82");
  oval(body, coat, 0, 0.65, -0.1, 0.265, 0.272, 0.56);
  facet(body, cream, 0, 0.57, 0.26, 0.22, 0.29, 0.3);
  const tail = pivot(body, 0, 0.76, -0.53);
  const brush = oval(tail, coat, 0, 0.04, -0.38, 0.18, 0.195, 0.5);
  brush.rotation.x = -0.21;
  const tip = facet(tail, cream, 0, -0.044, -0.73, 0.128, 0.136, 0.235);
  tip.rotation.x = -0.31;

  const head = pivot(body, 0, 0.88, 0.37);
  oval(head, coat, 0, 0.024, 0.08, 0.252, 0.215, 0.246);
  const muzzle = facet(head, cream, 0, -0.073, 0.27, 0.168, 0.092, 0.235);
  muzzle.rotation.x = 0.12;
  facet(head, sock, 0, -0.035, 0.453, 0.069, 0.049, 0.04);
  eyes(head, 0.172, 0.075, 0.225, 0.041);
  const ears = [-1, 1].map(side => {
    const ear = pivot(head, side * 0.16, 0.155, -0.03);
    ear.rotation.z = -side * 0.29;
    part(ear, G.cone(0.113, 0.285, 4), shaded, 0, 0.102, 0, 1, 1, 0.72);
    const inset = facet(ear, earPink, 0, 0.084, 0.055, 0.058, 0.097, 0.028);
    inset.rotation.x = -0.21;
    return ear;
  });
  const legs = legsFor(body, { x: 0.166, hip: 0.5, front: 0.27, back: -0.45, upper: 0.235, lower: 0.226, width: 0.063, coat, stocking: sock, foot: sock });
  let phase = 0;
  root.update = (dt, t, state = "idle") => {
    const sitting = state === "idle";
    const running = state === "run" || state === "flee";
    phase += dt * (running ? 13 : 7.5);
    stepLegs(legs, phase, sitting ? 0 : running ? 0.73 : 0.48, dt, 0, sitting ? 0.69 : 0);
    body.position.y = ease(body.position.y, sitting ? -0.12 : Math.abs(Math.sin(phase)) * (running ? 0.18 : 0.045), dt);
    body.rotation.x = ease(body.rotation.x, sitting ? -0.32 : running ? Math.cos(phase) * 0.08 : 0, dt);
    head.rotation.x = ease(head.rotation.x, sitting ? 0.29 : 0.02, dt);
    head.rotation.y = Math.sin(t * 1.75) * (sitting ? 0.28 : 0.09);
    ears.forEach((ear, i) => { ear.rotation.x = Math.sin(t * 4 + i) * 0.12; });
    tail.rotation.y = ease(tail.rotation.y, sitting ? -0.83 + Math.sin(t * 2.3) * 0.17 : Math.sin(phase) * 0.18, dt);
    tail.rotation.x = ease(tail.rotation.x, sitting ? -0.48 : running ? 0.14 : -0.08, dt);
  };
  return root;
}

function paddle(parent, material, points) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points.flat(), 3));
  const indices = [];
  for (let i = 1; i < points.length - 1; i++) indices.push(0, i, i + 1);
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = part(parent, geometry, material, 0, 0, 0);
  mesh.castShadow = false;
  return mesh;
}

function birdWings(body, x, y, z, feathers, edges, span) {
  return [-1, 1].map(side => {
    const wing = pivot(body, side * x, y, z);
    const flight = facet(wing, feathers, side * span * 0.39, 0, 0, span * 0.43, 0.085, span * 0.245);
    flight.rotation.y = side * 0.24;
    for (let i = 0; i < 4; i++) {
      const pinion = facet(wing, edges, side * span * (0.67 + i * 0.08), 0.012, -span * (0.18 + i * 0.058), span * 0.32, 0.035, span * 0.068);
      pinion.rotation.y = side * (0.55 + i * 0.13);
    }
    return wing;
  });
}

export function makeHeron() {
  const { root, body } = rig("Heron");
  const slate = paint("#7b9294"), wing = paint("#5d737d"), primaries = paint("#3d5462");
  const plume = paint("#ede2d1"), legsColor = paint("#93725c"), gold = paint("#d2a048");
  oval(body, slate, 0, 0.94, -0.02, 0.245, 0.275, 0.405);
  const tail = facet(body, wing, 0, 0.92, -0.37, 0.15, 0.072, 0.29);
  tail.rotation.x = -0.16;

  const neck = pivot(body, 0, 0.92, 0.14);
  rod(neck, plume, [0, -0.1, 0.025], [0, 0.23, 0.17], 0.139, 0.11, 6);
  rod(neck, plume, [0, 0.21, 0.172], [0, 0.48, 0.033], 0.112, 0.077, 6);
  const crown = pivot(neck, 0, 0.49, 0.032);
  rod(crown, plume, [0, -0.065, 0], [0, 0.208, 0.087], 0.079, 0.083, 6);
  oval(crown, plume, 0, 0.226, 0.111, 0.129, 0.114, 0.18);
  facet(crown, primaries, 0, 0.29, -0.054, 0.108, 0.058, 0.24);
  rod(crown, gold, [0, 0.205, 0.24], [0, 0.176, 0.66], 0.069, 0.002, 4);
  eyes(crown, 0.105, 0.246, 0.2, 0.032);
  const wings = birdWings(body, 0.14, 1, 0.055, wing, primaries, 0.86);
  const legs = [-1, 1].map(side => {
    const leg = pivot(body, 0.101 * side, 0.8, -0.03), knee = pivot(leg, 0, -0.4, -0.044);
    rod(leg, legsColor, [0, 0.06, 0], [0, -0.4, -0.044], 0.033, 0.028);
    rod(knee, legsColor, [0, 0, 0], [0, -0.356, 0.075], 0.028, 0.023);
    for (const spread of [-1, 0, 1]) rod(knee, legsColor, [0, -0.351, 0.073], [spread * 0.068, -0.375, 0.218], 0.017, 0.01, 4);
    return { leg, knee };
  });

  let phase = 0;
  let flight = 0;
  root.update = (dt, t, state = "idle") => {
    const flying = state === "fly" || state === "flee";
    const wading = state === "walk";
    flight = ease(flight, flying ? 1 : 0, dt, 3.2);
    phase += dt * (flying ? 8.6 : 3.2);
    body.position.y = flight * (0.95 + Math.sin(phase) * 0.075) + (wading ? Math.abs(Math.sin(phase)) * 0.025 : 0);
    body.rotation.x = 0.13 * flight;
    neck.rotation.x = ease(neck.rotation.x, flying ? 0.65 : wading ? 0.17 + Math.cos(phase) * 0.11 : Math.sin(t * 0.7) * 0.095, dt);
    crown.rotation.x = ease(crown.rotation.x, flying ? -0.75 : -neck.rotation.x * 0.74, dt);
    crown.rotation.y = Math.sin(t * 0.86) * (1 - flight) * 0.22;
    wings.forEach((pivot, i) => {
      const side = i ? 1 : -1;
      pivot.rotation.z = side * ((flight - 1) * 0.61 + Math.sin(phase) * flight * 0.81);
      pivot.rotation.y = side * (1 - flight) * 1.10;
    });
    legs.forEach(({ leg, knee }, i) => {
      const wade = wading ? Math.sin(phase + Math.PI * i) : 0;
      leg.rotation.x = ease(leg.rotation.x, flying ? 1.25 : wade * 0.36, dt);
      knee.rotation.x = ease(knee.rotation.x, flying ? 0.15 : Math.max(0, -wade) * 0.53, dt);
    });
  };
  return root;
}

export function makeMarmot() {
  const { root, body } = rig("Marmot");
  const coat = paint("#aa8053"), back = paint("#775e49"), light = paint("#d9ad7d"), paw = paint("#624b40");
  const torso = pivot(body, 0, 0.38, -0.17);
  oval(torso, coat, 0, 0.02, 0.145, 0.31, 0.31, 0.40);
  oval(torso, light, 0, -0.13, 0.224, 0.246, 0.206, 0.279);
  facet(body, back, 0, 0.23, -0.43, 0.13, 0.13, 0.28);
  const head = pivot(torso, 0, 0.17, 0.46);
  oval(head, coat, 0, 0, 0.04, 0.248, 0.196, 0.24);
  for (const side of [-1, 1]) {
    facet(head, back, side * 0.197, 0.121, -0.05, 0.085, 0.097, 0.052);
    facet(head, light, side * 0.066, -0.047, 0.227, 0.103, 0.081, 0.095);
  }
  facet(head, paw, 0, 0.005, 0.308, 0.061, 0.038, 0.037);
  eyes(head, 0.178, 0.062, 0.171, 0.038);
  const mouth = facet(head, paw, 0, -0.089, 0.283, 0.04, 0.032, 0.021);
  const arms = [-1, 1].map(side => {
    const arm = pivot(torso, side * 0.204, -0.125, 0.29);
    rod(arm, back, [0, 0, 0], [0, -0.17, 0.1], 0.079, 0.057);
    facet(arm, paw, 0, -0.197, 0.126, 0.078, 0.05, 0.08);
    return arm;
  });
  const feet = [-1, 1].map(side => facet(body, paw, side * 0.185, 0.066, -0.203, 0.108, 0.074, 0.157));

  let phase = 0;
  root.update = (dt, t, state = "idle") => {
    const standing = state === "idle";
    const whistle = standing ? smooth(clamp((Math.sin(t * 1.15 - 0.2) + 0.56) * 0.89)) : 0;
    phase += dt * (state === "walk" ? 6.5 : 12.5);
    torso.rotation.x = ease(torso.rotation.x, -whistle * 1.29, dt, 4.8);
    torso.position.y = ease(torso.position.y, 0.38 + whistle * 0.075, dt);
    head.rotation.x = ease(head.rotation.x, whistle * (0.8 + Math.sin(t * 8) * 0.075), dt);
    head.rotation.y = Math.sin(t * 3) * whistle * 0.17;
    mouth.scale.y = 0.014 + whistle * (0.028 + Math.sin(t * 11) * 0.009);
    body.position.y = ease(body.position.y, standing ? 0 : Math.max(0, Math.sin(phase)) * 0.13, dt, 14);
    body.rotation.x = ease(body.rotation.x, standing ? 0 : Math.cos(phase) * 0.12, dt);
    arms.forEach((arm, i) => { arm.rotation.x = ease(arm.rotation.x, standing ? whistle * 0.65 : Math.sin(phase + i * Math.PI) * 0.52, dt); });
    feet.forEach((foot, i) => { foot.position.z = ease(foot.position.z, -0.203 + (standing ? 0 : Math.sin(phase + i * Math.PI) * 0.14), dt); });
  };
  return root;
}

export function makeMountainGoat() {
  const { root, body } = rig("Mountain goat");
  const coat = paint("#e3d8bd"), shade = paint("#c5b39a"), horn = paint("#504c4b"), hoof = paint("#57504a");
  oval(body, coat, 0, 0.79, -0.07, 0.307, 0.335, 0.58);
  const withers = facet(body, cream, 0, 0.97, 0.2, 0.31, 0.275, 0.33);
  withers.rotation.x = 0.38;
  const tail = pivot(body, 0, 1.0, -0.58);
  const tuft = facet(tail, coat, 0, 0.065, -0.105, 0.091, 0.1, 0.2);
  tuft.rotation.x = 0.44;
  const neck = pivot(body, 0, 0.94, 0.31);
  rod(neck, coat, [0, -0.1, -0.1], [0, 0.39, 0.21], 0.245, 0.163, 6);
  const head = pivot(neck, 0, 0.43, 0.21);
  oval(head, coat, 0, 0.023, 0.072, 0.187, 0.174, 0.248);
  facet(head, shade, 0, -0.057, 0.294, 0.126, 0.085, 0.08);
  const beard = facet(head, cream, 0, -0.204, 0.177, 0.105, 0.215, 0.105);
  eyes(head, 0.148, 0.058, 0.192, 0.036);
  for (const side of [-1, 1]) {
    const ear = facet(head, shade, side * 0.185, 0.121, -0.013, 0.145, 0.06, 0.074);
    ear.rotation.z = side * -0.25;
    rod(head, horn, [side * 0.111, 0.129, 0.017], [side * 0.131, 0.347, -0.053], 0.053, 0.035);
    rod(head, horn, [side * 0.131, 0.347, -0.053], [side * 0.14, 0.45, -0.14], 0.036, 0.008);
  }
  const legs = legsFor(body, { x: 0.192, hip: 0.64, front: 0.32, back: -0.4, upper: 0.31, lower: 0.28, width: 0.08, coat, stocking: shade, foot: hoof });
  let phase = 0;
  root.update = (dt, t, state = "idle") => {
    const moving = state !== "idle";
    const running = state === "run" || state === "flee";
    phase += dt * (running ? 12.5 : 5.3);
    stepLegs(legs, phase, running ? 0.67 : moving ? 0.43 : 0, dt, running ? 0.42 : 0);
    body.position.y = ease(body.position.y, moving ? Math.max(0, Math.sin(phase * 2)) * (running ? 0.18 : 0.05) : 0, dt, 15);
    body.rotation.x = ease(body.rotation.x, moving ? Math.cos(phase) * 0.08 : 0, dt);
    neck.rotation.x = ease(neck.rotation.x, moving ? 0.13 : 0.19 + Math.sin(t * 1.05) * 0.17, dt, 5);
    head.rotation.y = Math.sin(t * 1.75) * (moving ? 0.095 : 0.32);
    beard.rotation.x = Math.sin(t * 6.5) * 0.12 + neck.rotation.x * 0.1;
    tail.rotation.y = Math.sin(t * 4.0) * 0.3;
  };
  return root;
}

export function makeEagle() {
  const { root, body } = rig("Eagle");
  const chocolate = paint("#71533e"), wing = paint("#99704b"), tip = paint("#493d3a");
  const bill = paint("#d6a64f"), nape = paint("#f3e7d0");
  oval(body, chocolate, 0, 0.52, 0, 0.26, 0.265, 0.54);
  facet(body, nape, 0, 0.48, -0.45, 0.235, 0.076, 0.344);
  const neck = pivot(body, 0, 0.63, 0.32);
  oval(neck, nape, 0, 0.082, 0.04, 0.21, 0.191, 0.236);
  const beak = facet(neck, bill, 0, 0.001, 0.28, 0.101, 0.115, 0.142);
  beak.rotation.x = 0.35;
  eyes(neck, 0.158, 0.099, 0.192, 0.04);
  const wings = birdWings(body, 0.165, 0.6, 0.115, wing, tip, 1.25);
  const feet = [-1, 1].map(side => {
    const leg = pivot(body, side * 0.132, 0.36, 0.085);
    rod(leg, bill, [0, 0, 0], [0, -0.255, 0.023], 0.047, 0.033);
    for (const toe of [-1, 0, 1]) rod(leg, bill, [0, -0.239, 0.022], [toe * 0.066, -0.3, 0.16], 0.027, 0.015, 4);
    return leg;
  });

  let circle = 0, flight = 0;
  root.update = (dt, t, state = "idle") => {
    flight = ease(flight, state === "fly" || state === "flee" ? 1 : 0, dt, 2.7);
    circle += dt * 0.83;
    const orbit = 0.92 * flight;
    body.position.set(Math.sin(circle) * orbit, flight * (1.45 + Math.sin(circle * 1.69) * 0.18), Math.cos(circle) * orbit);
    const turn = Math.atan2(Math.cos(circle), -Math.sin(circle));
    const yaw = turn - body.rotation.y;
    body.rotation.y += ease(0, Math.atan2(Math.sin(yaw), Math.cos(yaw)), dt, 5) * flight;
    body.rotation.z = -flight * 0.26 + Math.sin(t * 1.9) * 0.05 * flight;
    body.rotation.x = flight * (0.025 + Math.cos(circle * 1.69) * 0.09);
    neck.rotation.y = Math.sin(t * 1.15) * (0.33 - flight * 0.17);
    feet.forEach(leg => { leg.rotation.x = flight * 1.1; });
    wings.forEach((pivot, i) => {
      const side = i ? 1 : -1;
      const flap = Math.sin(t * 6.5) * Math.pow((Math.sin(t * 0.85) + 1) / 2, 4) * 0.32;
      pivot.rotation.z = side * ((flight - 1) * 0.34 + (0.06 + flap) * flight);
      pivot.rotation.y = side * (1 - flight) * 1.22;
    });
  };
  return root;
}

export function makeSongbirdFlock() {
  const { root, body } = rig("Songbird flock");
  const count = 8;
  const branch = paint("#80634b");
  const leaves = paint("#8d9f63");
  for (const side of [-1, 1]) {
    const x = side * 0.94;
    rod(body, branch, [x - 0.17, 0.07, 0], [x, 0.49, 0.015], 0.095, 0.053);
    rod(body, branch, [x, 0.42, -0.84], [x, 0.62, 0.78], 0.065, 0.044);
    rod(body, branch, [x, 0.53, 0.14], [x + side * 0.33, 0.68, 0.37], 0.039, 0.017);
    for (let i = 0; i < 3; i++) {
      const petal = facet(body, leaves, x + side * (0.25 + i * 0.052), 0.64 + i * 0.052, 0.31 + i * 0.08, 0.15, 0.061, 0.13);
      petal.rotation.y = side * i * 0.33;
    }
  }

  const white = paint("#ffffff");
  const variants = ["#a97751", "#bea56f", "#667f84", "#99726e"];
  const heads = ["#edc79b", "#dfc88f", "#a9b5b1", "#e7b5a2"];
  const bodies = new THREE.InstancedMesh(G.ico(1), white, count);
  const crowns = new THREE.InstancedMesh(G.ico(1), white, count);
  const tails = new THREE.InstancedMesh(G.cone(1, 1, 4), white, count);
  const wings = new THREE.InstancedMesh(G.ico(1), white, count * 2);
  const instancers = [bodies, crowns, tails, wings];
  for (const mesh of instancers) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    body.add(mesh);
  }

  const birds = Array.from({ length: count }, (_, i) => {
    const variant = i % variants.length;
    const feather = new THREE.Color(variants[variant]);
    bodies.setColorAt(i, feather);
    crowns.setColorAt(i, new THREE.Color(heads[variant]));
    tails.setColorAt(i, feather);
    wings.setColorAt(2 * i, feather);
    wings.setColorAt(2 * i + 1, feather);
    return { side: i < count / 2 ? -1 : 1, wait: i * 0.19, travel: 1, z: (i % 4 - 1.5) * 0.365 };
  });

  const base = new THREE.Object3D();
  const limb = new THREE.Object3D();
  function instance(mesh, index, x, y, z, rx, ry, rz, sx, sy, sz) {
    limb.position.set(x, y, z);
    limb.rotation.set(rx, ry, rz);
    limb.scale.set(sx, sy, sz);
    limb.updateMatrix();
    limb.matrix.premultiply(base.matrix);
    mesh.setMatrixAt(index, limb.matrix);
  }

  root.update = (dt, t, state = "idle") => {
    const flying = state === "fly" || state === "flee";
    for (let i = 0; i < count; i++) {
      const bird = birds[i];
      if (bird.travel < 1) {
        bird.travel = Math.min(1, bird.travel + dt / (1.24 + i * 0.045));
        if (bird.travel === 1) {
          bird.side *= -1;
          bird.wait = 0.82 + i * 0.11;
        }
      } else if (flying) {
        bird.wait -= dt;
        if (bird.wait <= 0) bird.travel = 0;
      }
      const inFlight = bird.travel < 1;
      const progress = inFlight ? smooth(bird.travel) : 0;
      const lift = inFlight ? Math.sin(Math.PI * bird.travel) : 0;
      base.position.set(bird.side * 0.94 * (1 - 2 * progress), 0.62 + bird.z * 0.125 + lift * (0.58 + i % 3 * 0.12), bird.z + lift * Math.sin(i * 1.93) * 0.13);
      const yaw = -bird.side * (inFlight ? 1.57 : 0.42) + (inFlight ? 0 : Math.sin(t * 3 + i) * 0.28);
      base.rotation.set(inFlight ? Math.cos(bird.travel * Math.PI) * -0.27 : 0, yaw, lift * 0.09);
      base.updateMatrix();
      instance(bodies, i, 0, 0, -0.02, 0, 0, 0, 0.101, 0.125, 0.159);
      instance(crowns, i, 0, 0.093 + Math.sin(t * 5 + i) * 0.008, 0.079, 0, 0, 0, 0.084, 0.082, 0.087);
      instance(tails, i, 0, 0.014, -0.17, -1.26, 0, 0, 0.077, 0.13, 0.048);
      for (let j = 0; j < 2; j++) {
        const side = j ? 1 : -1;
        const flap = inFlight ? Math.sin(t * 34 + i * 1.48) * 0.87 : -0.93;
        instance(wings, 2 * i + j, side * (0.068 + 0.099 * Math.cos(flap)), 0.025 + 0.101 * Math.sin(flap), -0.018,
          0, side * 0.31, side * flap, 0.126, 0.026, 0.068);
      }
    }
    for (const mesh of instancers) mesh.instanceMatrix.needsUpdate = true;
  };
  root.update(0, 0);
  return root;
}

export function makeFrog() {
  const { root, body } = rig("Frog");
  const olive = paint("#779451"), green = paint("#8da553"), dark = paint("#57734c"), belly = paint("#d2cf8b");
  oval(body, olive, 0, 0.181, -0.08, 0.226, 0.168, 0.275);
  oval(body, green, 0, 0.192, 0.107, 0.241, 0.141, 0.164);
  const throat = oval(body, belly, 0, 0.129, 0.212, 0.151, 0.095, 0.103);
  for (const side of [-1, 1]) {
    facet(body, green, side * 0.15, 0.278, 0.124, 0.099, 0.107, 0.09);
    facet(body, cream, side * 0.151, 0.294, 0.169, 0.062, 0.066, 0.062);
    facet(body, eye, side * 0.146, 0.294, 0.221, 0.035, 0.039, 0.035);
    facet(body, dark, side * 0.12, 0.289, -0.12, 0.043, 0.017, 0.047);
    facet(body, dark, side * 0.053, 0.329, -0.073, 0.042, 0.021, 0.051);
  }

  const limbs = [-1, 1].map(side => {
    const leg = pivot(body, side * 0.153, 0.156, -0.119);
    const calf = pivot(leg, side * 0.12, -0.02, -0.07);
    rod(leg, olive, [0, 0, 0], [side * 0.121, -0.013, -0.071], 0.094, 0.069);
    rod(calf, dark, [0, 0, 0], [side * -0.032, -0.102, 0.142], 0.064, 0.041);
    facet(calf, green, side * -0.028, -0.112, 0.16, 0.099, 0.032, 0.079);
    const arm = pivot(body, side * 0.151, 0.163, 0.124);
    rod(arm, olive, [0, 0, 0], [side * 0.046, -0.129, 0.057], 0.052, 0.033);
    facet(arm, green, side * 0.046, -0.13, 0.089, 0.077, 0.029, 0.062);
    return { leg, calf, arm };
  });
  let phase = 0;
  root.update = (dt, t, state = "idle") => {
    const hopping = state === "walk" || state === "run" || state === "flee";
    phase += dt * (state === "run" || state === "flee" ? 9.5 : 6.6);
    const hop = hopping ? Math.max(0, Math.sin(phase)) : 0;
    body.position.y = ease(body.position.y, hop * 0.39, dt, 18);
    body.rotation.x = ease(body.rotation.x, hopping ? Math.cos(phase) * -0.24 : 0, dt, 14);
    throat.scale.set(0.151, 0.095 + (1 + Math.sin(t * 4)) * 0.016 * (1 - hop), 0.103 + (1 + Math.sin(t * 4)) * 0.022 * (1 - hop));
    for (const { leg, calf, arm } of limbs) {
      leg.rotation.x = ease(leg.rotation.x, hop * 0.82, dt);
      calf.rotation.x = ease(calf.rotation.x, -hop * 1.02, dt);
      arm.rotation.x = ease(arm.rotation.x, hop * -0.66, dt);
    }
  };
  return root;
}

const membrane = new THREE.MeshStandardMaterial({
  color: "#b1d5cc", roughness: 0.4, flatShading: true, transparent: true, opacity: 0.75,
  side: THREE.DoubleSide, depthWrite: false,
});

export function makeDragonfly() {
  const { root, body } = rig("Dragonfly");
  const jade = paint("#599a88"), blue = paint("#527a83"), yellow = paint("#b9b66d");
  oval(body, jade, 0, 0.13, 0.04, 0.081, 0.08, 0.12);
  for (let i = 0; i < 5; i++) {
    const width = 0.055 - i * 0.007;
    facet(body, i % 2 ? yellow : jade, 0, 0.13 + i * 0.003, -0.079 - i * 0.067, width, width, 0.059);
  }
  facet(body, jade, 0, 0.134, 0.15, 0.093, 0.071, 0.074);
  for (const side of [-1, 1]) {
    facet(body, blue, side * 0.061, 0.149, 0.177, 0.062, 0.06, 0.06);
    for (let i = 0; i < 3; i++) {
      const z = i * 0.053 - 0.024;
      rod(body, blue, [side * 0.029, 0.1, z], [side * (0.095 + i * 0.014), 0.022, z + 0.08], 0.014, 0.009, 4);
    }
  }
  const wings = [-1, 1].flatMap(side => [false, true].map(hind => {
    const wing = pivot(body, side * 0.034, 0.156, hind ? -0.018 : 0.063);
    const w = hind ? 0.365 : 0.432, z = hind ? -0.103 : 0.036;
    paddle(wing, membrane, [[0, 0, 0], [side * w * 0.63, 0.006, z + 0.07], [side * w, 0.003, z + 0.012],
      [side * w * 0.99, -0.004, z - 0.043], [side * w * 0.67, -0.006, z - 0.084]]);
    rod(wing, jade, [0, 0.006, 0], [side * w * 0.92, 0.009, z + 0.008], 0.009, 0.003, 4);
    return { wing, side, hind };
  }));

  let flight = 0, course = 0;
  root.update = (dt, t, state = "idle") => {
    flight = ease(flight, state === "fly" || state === "flee" ? 1 : 0, dt, 6);
    course += dt * 1.6;
    body.position.set(Math.sin(course * 1.7) * flight * 0.58, flight * (0.44 + Math.sin(course * 2.8) * 0.145), Math.sin(course * 0.87) * flight * 0.43);
    body.rotation.y = flight * Math.sin(course * 1.32) * 0.83;
    body.rotation.z = flight * Math.cos(course * 1.6) * 0.19;
    for (const { wing, side, hind } of wings) {
      wing.rotation.z = side * (0.15 * (1 - flight) + Math.sin(t * 73 + (hind ? 1.65 : 0)) * flight * 1.1);
      wing.rotation.y = side * 0.2 * (1 - flight);
    }
  };
  return root;
}

export function makeFishJumpSplash() {
  const { root, body: fish } = rig("Fish jump splash");
  const scales = paint("#7bada0"), fins = paint("#537b82"), silver = paint("#e6d9ac");
  oval(fish, scales, 0, 0, 0, 0.083, 0.128, 0.265);
  facet(fish, silver, 0, -0.052, 0.078, 0.074, 0.074, 0.172);
  const tail = pivot(fish, 0, 0, -0.207);
  const fluke = part(tail, G.cone(0.12, 0.18, 3), fins, 0, 0, -0.085, 0.38, 1, 1);
  fluke.rotation.x = Math.PI * 0.5;
  const dorsal = part(fish, G.cone(0.085, 0.12, 3), fins, 0, 0.12, -0.035, 0.55, 1, 1);
  dorsal.rotation.x = -0.26;
  eyes(fish, 0.071, 0.04, 0.132, 0.028);

  const ripples = [0, 1].map(i => {
    const material = new THREE.MeshBasicMaterial({ color: "#daeee3", transparent: true, depthWrite: false, opacity: 0 });
    const ring = part(root, new THREE.RingGeometry(i ? 0.9 : 0.84, 1, 22).rotateX(-Math.PI / 2), material, 0, 0.012, i ? 0.53 : -0.52);
    ring.castShadow = false;
    return ring;
  });
  const drops = Array.from({ length: 7 }, () => {
    const drop = facet(root, paint("#b9ded5"), 0, 0, 0, 0.043, 0.07, 0.043);
    drop.castShadow = false;
    return drop;
  });

  let elapsed;
  root.reset = () => {
    elapsed = 0;
    root.done = false;
    fish.visible = false;
    ripples.forEach(ring => { ring.visible = false; });
    drops.forEach(drop => { drop.visible = false; });
  };
  root.reset();
  root.update = dt => {
    if (root.done) return;
    elapsed += dt;
    const airTime = 0.68;
    const arc = clamp(elapsed / airTime);
    fish.visible = arc < 1;
    fish.position.set(0, 3.8 * arc * (1 - arc), -0.52 + arc * 1.05);
    fish.rotation.x = -Math.atan2(3.8 * (1 - 2 * arc), 1.05);
    tail.rotation.y = Math.sin(elapsed * 55) * 0.33;

    ripples.forEach((ring, i) => {
      const age = elapsed - (i ? airTime : 0);
      const progress = clamp(age / 0.64);
      const radius = 0.035 + (1 - Math.pow(1 - progress, 1.5)) * (i ? 0.7 : 0.45);
      ring.visible = age >= 0 && progress < 1;
      ring.scale.set(radius, 1, radius);
      ring.material.opacity = (1 - progress) * (i ? 0.86 : 0.51);
    });

    const splashAge = (elapsed - airTime) / 0.46;
    drops.forEach((drop, i) => {
      const angle = i * TAU / drops.length;
      const distance = splashAge * (0.36 + i % 3 * 0.09);
      drop.visible = splashAge >= 0 && splashAge < 1;
      drop.position.set(Math.cos(angle) * distance, Math.max(0, 1.8 * splashAge * (1 - splashAge)), 0.53 + Math.sin(angle) * distance * 0.74);
      drop.rotation.z = Math.cos(angle) * splashAge;
    });
    if (elapsed >= airTime + 0.64) root.done = true;
  };
  return root;
}
