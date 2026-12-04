import * as THREE from "three";

const palette = {
  honey: 0xd4a15b, linen: 0xe7d2a4, ocean: 0x578897, leather: 0xa36946,
  fern: 0x70834f, oat: 0xe6d9bb, peach: 0xeabc98, umber: 0xb77f60,
  rose: 0xc48171, clay: 0x9b5849, bark: 0x514037,
};

const sphere = new THREE.SphereGeometry(1, 18, 8);
const oval = new THREE.SphereGeometry(1, 14, 6);
const accessory = new THREE.SphereGeometry(1, 12, 6);
const boot = new THREE.SphereGeometry(1, 10, 5);
const small = new THREE.SphereGeometry(1, 8, 4);
const detail = new THREE.SphereGeometry(1, 5, 3);

function finish(color) {
  return new THREE.MeshStandardMaterial({ color: palette[color], roughness: 0.88 });
}

function pivot(parent, x = 0, y = 0, z = 0) {
  const part = new THREE.Group();
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

function mesh(parent, material, geometry, x = 0, y = 0, z = 0) {
  const part = new THREE.Mesh(geometry, material);
  part.position.set(x, y, z);
  part.castShadow = true;
  parent.add(part);
  return part;
}

function egg(parent, material, geometry, x, y, z, width, height, depth) {
  const part = mesh(parent, material, geometry, x, y, z);
  part.scale.set(width, height, depth);
  return part;
}

function cord(parent, material, points, radius, segments = 5) {
  const path = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  return mesh(parent, material, new THREE.TubeGeometry(path, segments, radius, 4));
}

function face(head, skin, blush, dark, width, height, depth, smileOffset = 0) {
  egg(head, skin, sphere, 0, 0, 0, width, height, depth);
  for (const side of [-1, 1]) {
    const eye = egg(head, dark, detail, side * width * 0.34, 0.025, depth * 0.94, 0.023, 0.028, 0.014);
    eye.castShadow = false;
    const cheek = egg(head, blush, detail, side * width * 0.56, -0.035, depth * 0.81, 0.041, 0.025, 0.012);
    cheek.rotation.y = side * 0.45;
    cheek.castShadow = false;
  }
  cord(head, dark, [[-0.032, -0.066, depth * 0.969 + smileOffset], [0, -0.076, depth * 0.978 + smileOffset], [0.032, -0.066, depth * 0.969 + smileOffset]], 0.007, 4).castShadow = false;
}

function figure(shape, colors) {
  const [main, trim, skin, blush, dark] = colors.map(finish);
  const root = new THREE.Group();
  const body = pivot(root);
  const torso = pivot(body, 0, shape.waist);
  const head = pivot(torso, 0, shape.neck, 0.025);
  const arms = [];
  const legs = [];
  egg(torso, main, oval, 0, shape.chest, 0, shape.width, shape.chestHeight, shape.depth);
  face(head, skin, blush, dark, ...shape.face);
  for (const side of [-1, 1]) {
    const arm = pivot(torso, side * shape.shoulder, shape.chest + 0.085);
    const fore = pivot(arm, 0, -shape.sleeve, 0);
    egg(arm, main, small, 0, -shape.sleeve * 0.45, 0, shape.armWidth, shape.sleeve * 0.72, shape.armWidth);
    egg(fore, skin, small, 0, -shape.sleeve * 0.39, 0.008, shape.armWidth * 0.8, shape.sleeve * 0.74, shape.armWidth * 0.78);
    arms.push({ arm, fore });

    const leg = pivot(root, side * shape.stance, shape.waist);
    egg(leg, dark, small, 0, -shape.shoeY * 0.52, 0, shape.armWidth * 1.15, shape.shoeY * 0.68, shape.armWidth * 1.08);
    const shoe = pivot(leg, 0, -shape.shoeY, 0.037);
    egg(shoe, dark, boot, 0, 0, 0, shape.armWidth * 1.24, shape.waist - shape.shoeY, 0.135);
    legs.push({ leg, shoe });
  }
  return { root, body, torso, head, arms, legs, main, trim, skin, blush, dark, shape };
}

// The open veil drapes behind the cheeks. Paired rows make a mesh of actual ribbons.
function veil(head, dark) {
  const positions = [];
  const indices = [];
  const strips = 8;
  function ribbon(top, bottom) {
    const start = positions.length / 3;
    positions.push(...top, ...bottom);
    const count = top.length / 3;
    for (let i = 0; i < count - 1; i++) {
      const a = start + i;
      indices.push(a, a + 1, a + count, a + 1, a + count + 1, a + count);
    }
  }
  function point(index, drop) {
    const angle = 0.72 + index / strips * (Math.PI * 2 - 1.44);
    const radius = 0.338 - drop * drop * 0.1;
    return [Math.sin(angle) * radius, 0.232 - drop * 0.51, Math.cos(angle) * radius];
  }
  for (const drop of [0.27, 0.53, 0.79, 0.99]) {
    ribbon(
      Array.from({ length: strips + 1 }, (_, i) => point(i, drop - 0.013)).flat(),
      Array.from({ length: strips + 1 }, (_, i) => point(i, drop + 0.013)).flat(),
    );
  }
  for (let i = 0; i <= strips; i++) {
    ribbon(
      [0, 0.33, 0.66, 1].flatMap(drop => point(i - 0.035, drop)),
      [0, 0.33, 0.66, 1].flatMap(drop => point(i + 0.035, drop)),
    );
  }
  dark.side = THREE.DoubleSide;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(positions.length / 3 * 2), 2));
  geometry.setIndex(indices);
  // A veil ribbon is thin enough to use the same radial normal on both sides.
  const normals = [];
  for (let i = 0; i < positions.length; i += 3) {
    const length = Math.hypot(positions[i], positions[i + 2]);
    normals.push(positions[i] / length, 0, positions[i + 2] / length);
  }
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  mesh(head, dark, geometry).castShadow = false;
}

export function makeBeekeeper() {
  const rig = figure({
    waist: 0.36, shoeY: 0.27, chest: 0.31, chestHeight: 0.34, width: 0.34, depth: 0.233,
    shoulder: 0.292, stance: 0.134, sleeve: 0.161, armWidth: 0.091, neck: 0.83,
    face: [0.283, 0.285, 0.246], pace: 1.58, stride: 0.32, bounce: 0.026, lean: 0.035,
    armRest: [-0.32, 0.25], elbow: [-1.12, -0.16], swing: [0.08, 0.67],
  }, ["honey", "linen", "peach", "rose", "bark"]);
  const { head, trim, main, dark, arms } = rig;
  egg(head, trim, oval, 0, 0.237, 0.014, 0.394, 0.037, 0.359);
  egg(head, trim, oval, 0, 0.284, -0.008, 0.244, 0.148, 0.229);
  egg(head, main, small, 0, 0.268, -0.006, 0.252, 0.043, 0.236);
  veil(head, dark);

  const hive = pivot(arms[0].fore, -0.094, -0.113, 0.039);
  hive.rotation.set(1.12, 0, -0.18);
  mesh(hive, main, new THREE.BoxGeometry(0.255, 0.19, 0.22));
  mesh(hive, trim, new THREE.BoxGeometry(0.285, 0.044, 0.25), 0, 0.106);
  mesh(hive, dark, new THREE.BoxGeometry(0.264, 0.031, 0.228), 0, -0.087);
  mesh(hive, dark, new THREE.BoxGeometry(0.09, 0.021, 0.013), 0, -0.048, 0.113);
  animateConcept(rig, 0, "idle");
  return rig;
}

export function makeMailCarrier() {
  const rig = figure({
    waist: 0.58, shoeY: 0.485, chest: 0.214, chestHeight: 0.285, width: 0.229, depth: 0.158,
    shoulder: 0.204, stance: 0.098, sleeve: 0.187, armWidth: 0.075, neck: 0.69,
    face: [0.251, 0.276, 0.224], pace: 2.12, stride: 0.48, bounce: 0.039, lean: 0.106,
    armRest: [-0.28, 0.29], elbow: [-0.36, -0.72], swing: [0.95, 0.45],
  }, ["ocean", "leather", "peach", "rose", "bark"]);
  const { head, trim, main, torso, dark } = rig;
  const cap = pivot(head, 0, 0.18, 0);
  cap.rotation.z = -0.11;
  egg(cap, main, accessory, 0, 0.063, -0.035, 0.268, 0.195, 0.226);
  egg(cap, main, small, 0, -0.012, 0.163, 0.19, 0.037, 0.168).rotation.x = 0.16;
  egg(cap, trim, detail, 0, 0.075, 0.185, 0.043, 0.048, 0.018);
  egg(head, dark, small, -0.199, 0.102, -0.097, 0.073, 0.106, 0.117);

  const bag = pivot(torso, 0.218, 0.065, 0.118);
  bag.rotation.z = 0.16;
  egg(bag, trim, accessory, 0, 0, 0, 0.238, 0.18, 0.129);
  egg(bag, trim, small, 0, 0.064, 0.046, 0.242, 0.103, 0.111);
  egg(bag, dark, detail, 0, 0.024, 0.147, 0.024, 0.028, 0.013);
  cord(torso, trim, [[-0.156, 0.4, -0.08], [-0.155, 0.427, 0.045], [-0.103, 0.342, 0.14],
    [0.028, 0.199, 0.17], [0.17, 0.103, 0.142], [0.32, 0.063, 0.11]], 0.029, 7);
  cord(torso, trim, [[-0.156, 0.4, -0.08], [-0.082, 0.324, -0.159], [0.057, 0.196, -0.167],
    [0.207, 0.081, -0.088], [0.32, 0.063, 0.11]], 0.027, 6);
  animateConcept(rig, 0, "idle");
  return rig;
}

export function makeRanger() {
  const rig = figure({
    waist: 0.402, shoeY: 0.303, chest: 0.294, chestHeight: 0.306, width: 0.307, depth: 0.204,
    shoulder: 0.288, stance: 0.15, sleeve: 0.165, armWidth: 0.093, neck: 0.804,
    face: [0.268, 0.277, 0.229, 0.008], pace: 1.31, stride: 0.29, bounce: 0.017, lean: 0.069,
    armRest: [-0.23, 0.13], elbow: [-0.22, -0.56], swing: [0.7, 0.14],
  }, ["fern", "oat", "umber", "clay", "bark"]);
  const { head, trim, dark, torso, arms } = rig;
  egg(torso, trim, small, 0, 0.411, 0.127, 0.132, 0.179, 0.091);
  for (const side of [-1, 1]) {
    egg(head, trim, small, side * 0.196, 0.092, -0.098, 0.081, 0.137, 0.143);
    egg(head, trim, detail, side * 0.088, 0.079, 0.217, 0.044, 0.014, 0.013).rotation.z = side * 0.17;
  }
  egg(head, trim, boot, 0, 0.113, -0.107, 0.251, 0.191, 0.153);
  egg(head, trim, accessory, 0, -0.19, 0.136, 0.205, 0.149, 0.145);
  for (const side of [-1, 1]) {
    egg(head, trim, small, side * 0.070, -0.099, 0.226, 0.088, 0.03, 0.052).rotation.z = side * -0.22;
  }
  const stick = pivot(arms[1].fore, 0.018, -0.07, 0.035);
  cord(stick, dark, [[0.033, -0.53, 0.035], [0.01, -0.25, 0.017], [0, 0.01, 0],
    [0.008, 0.117, 0.013], [0.007, 0.129, 0.078]], 0.03, 6);
  rig.stick = stick;
  animateConcept(rig, 0, "idle");
  return rig;
}

/** Pose a rig in place. Gameplay can translate/turn root independently. t is in seconds. */
export function animateConcept(rig, t, state = "idle") {
  const { shape, body, torso, head, arms, legs, stick } = rig;
  const walking = state === "walk";
  const cycle = t * Math.PI * 2 * shape.pace;
  const stride = walking ? Math.sin(cycle) : 0;
  const sway = walking ? Math.cos(cycle) : Math.sin(t * 2.1);
  body.position.y = walking ? shape.bounce * (0.25 - Math.cos(cycle * 2) * 0.75) : 0.008 * sway;
  torso.rotation.set(shape.lean + (walking ? 0.055 : 0), 0.13 * stride, 0.04 * sway);
  head.rotation.set(-shape.lean * 0.58 + 0.032 * sway, -0.09 * stride, -0.053 * sway);
  for (let i = 0; i < 2; i++) {
    const side = i * 2 - 1;
    const { leg, shoe } = legs[i];
    const { arm, fore } = arms[i];
    const step = side * stride;
    leg.rotation.x = step * shape.stride;
    leg.position.y = shape.waist - shape.shoeY * (1 - Math.cos(leg.rotation.x)) + Math.max(0, -step) * 0.087;
    shoe.rotation.x = -leg.rotation.x * 0.76;
    arm.rotation.set(-step * shape.stride * shape.swing[i], 0, shape.armRest[i] + side * 0.025 * sway);
    fore.rotation.x = shape.elbow[i] - Math.max(0, step) * 0.17;
  }
  if (stick) {
    stick.rotation.set(-torso.rotation.x - arms[1].arm.rotation.x - arms[1].fore.rotation.x, 0, -0.22);
  }
}
