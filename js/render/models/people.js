import { THREE, finish, pivot, mesh, egg, cord, sphere, oval, accessory, boot, small, detail } from "./softKit.js";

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
  const hat = pivot(head);
  const arms = [];
  const legs = [];
  const shoes = [];
  egg(torso, main, oval, 0, shape.chest, 0, shape.width, shape.chestHeight, shape.depth);
  face(head, skin, blush, dark, ...shape.face);
  for (const side of [-1, 1]) {
    const arm = pivot(torso, side * shape.shoulder, shape.chest + 0.085);
    const fore = pivot(arm, 0, -shape.sleeve, 0);
    const upperMesh = egg(arm, main, small, 0, -shape.sleeve * 0.45, 0, shape.armWidth, shape.sleeve * 0.72, shape.armWidth);
    const foreMesh = egg(fore, skin, small, 0, -shape.sleeve * 0.39, 0.008, shape.armWidth * 0.8, shape.sleeve * 0.74, shape.armWidth * 0.78);
    const hand = pivot(fore, 0, -shape.sleeve * 0.75, 0.022);
    arms.push({ arm, fore, hand, upperMesh, foreMesh });

    const leg = pivot(root, side * shape.stance, shape.waist);
    egg(leg, dark, small, 0, -shape.shoeY * 0.52, 0, shape.armWidth * 1.15, shape.shoeY * 0.68, shape.armWidth * 1.08);
    const shoe = pivot(leg, 0, -shape.shoeY, 0.037);
    egg(shoe, dark, boot, 0, 0, 0, shape.armWidth * 1.24, shape.waist - shape.shoeY, 0.135);
    legs.push(leg);
    shoes.push(shoe);
  }
  const handSocket = pivot(arms[1].hand);
  handSocket.rotation.x = 1.7;
  const backSocket = pivot(torso, 0.11, 0.15, -shape.depth - 0.1);
  backSocket.rotation.set(-0.15, 0, -0.46);
  const heldFish = pivot(arms[0].hand, 0, -0.045, 0.1);
  return {
    root, body, torso, head, hat, arms, legs, shoes, rod: null, tip: null,
    handSocket, backSocket, heldFish, materials: { shirt: main, shirtDark: main, band: trim, skin },
    main, trim, skin, blush, dark, shape,
  };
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
  }, ["honey", "linen", "peach", "rose", "veil"]);
  const { head, hat, trim, main, dark, arms } = rig;
  egg(hat, trim, oval, 0, 0.237, 0.014, 0.394, 0.037, 0.359);
  egg(hat, trim, oval, 0, 0.284, -0.008, 0.244, 0.148, 0.229);
  egg(hat, main, small, 0, 0.268, -0.006, 0.252, 0.043, 0.236);
  veil(hat, dark);

  const hive = pivot(arms[0].fore, -0.094, -0.113, 0.039);
  hive.rotation.set(1.12, 0, -0.18);
  mesh(hive, main, new THREE.BoxGeometry(0.255, 0.19, 0.22));
  mesh(hive, trim, new THREE.BoxGeometry(0.285, 0.044, 0.25), 0, 0.106);
  mesh(hive, dark, new THREE.BoxGeometry(0.264, 0.031, 0.228), 0, -0.087);
  mesh(hive, dark, new THREE.BoxGeometry(0.09, 0.021, 0.013), 0, -0.048, 0.113);
  animatePerson(rig, 0);
  rig.carry = hive;
  rig.carryAlways = true;
  return rig;
}

export function makeMailCarrier() {
  const rig = figure({
    waist: 0.58, shoeY: 0.485, chest: 0.214, chestHeight: 0.285, width: 0.229, depth: 0.158,
    shoulder: 0.204, stance: 0.098, sleeve: 0.187, armWidth: 0.075, neck: 0.69,
    face: [0.251, 0.276, 0.224], pace: 2.12, stride: 0.48, bounce: 0.039, lean: 0.106,
    armRest: [-0.28, 0.29], elbow: [-0.36, -0.72], swing: [0.95, 0.45],
  }, ["ocean", "leather", "peach", "rose", "bark"]);
  const { head, hat, trim, main, torso, dark } = rig;
  const cap = pivot(hat, 0, 0.18, 0);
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
    [0.207, 0.081, -0.088], [0.32, 0.063, 0.11]], 0.027, 5);
  addCarryBox(rig);
  animatePerson(rig, 0);
  return rig;
}

export function makeWoodcarver() {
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
    egg(head, trim, detail, side * 0.070, -0.099, 0.226, 0.088, 0.03, 0.052).rotation.z = side * -0.22;
  }
  const carving = pivot(arms[0].hand, 0, 0, 0.045);
  egg(carving, trim, detail, 0, 0.031, 0, 0.054, 0.087, 0.044);
  box(carving, trim, 0.065, 0.06, 0.055, 0.036, 0.102, 0.014).rotation.z = 0.25;
  const knife = pivot(arms[1].hand, 0, -0.032, 0.015);
  box(knife, dark, 0.038, 0.08, 0.037, 0, 0.016, 0);
  box(knife, trim, 0.021, 0.065, 0.036, 0, 0.082, 0).rotation.x = -0.32;
  addCarryBox(rig);
  animatePerson(rig, 0);
  return rig;
}


function box(parent, material, width, height, depth, x = 0, y = 0, z = 0) {
  return mesh(parent, material, new THREE.BoxGeometry(width, height, depth), x, y, z);
}

function spool(parent, material, top, bottom, height, x, y, z, sides = 8) {
  return mesh(parent, material, new THREE.CylinderGeometry(top, bottom, height, sides), x, y, z);
}

function strap(parent, material, a, b, width, depth = 0.022) {
  const start = new THREE.Vector3(...a);
  const end = new THREE.Vector3(...b);
  const direction = end.clone().sub(start);
  const center = start.addScaledVector(direction, 0.5);
  const part = box(parent, material, width, direction.length(), depth, center.x, center.y, center.z);
  part.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return part;
}

function addCarryBox(rig) {
  rig.carry = pivot(rig.torso, 0, rig.shape.chest - 0.1, rig.shape.depth + 0.218);
  box(rig.carry, rig.trim, rig.shape.shoulder * 1.67, 0.22, 0.19);
  box(rig.carry, rig.dark, rig.shape.shoulder * 1.72, 0.032, 0.205, 0, 0.091);
  rig.carry.visible = false;
}

const proportions = {
  regular: [0.47, 0.275, 0.302, 0.262, 0.177, 0.803, 0.25, 0.27, 0.223, 1.67],
  round: [0.385, 0.299, 0.33, 0.321, 0.223, 0.845, 0.266, 0.285, 0.239, 1.46],
  lanky: [0.61, 0.226, 0.29, 0.237, 0.161, 0.724, 0.244, 0.254, 0.214, 1.81],
  sturdy: [0.414, 0.275, 0.3, 0.326, 0.217, 0.785, 0.264, 0.274, 0.234, 1.44],
  elder: [0.408, 0.247, 0.3, 0.277, 0.204, 0.755, 0.268, 0.271, 0.235, 1.26],
  child: [0.28, 0.208, 0.229, 0.187, 0.141, 0.572, 0.221, 0.229, 0.201, 2.08],
};
const faceY = rig => rig.shape.face[1];
const faceZ = rig => rig.shape.face[2];

function cap(rig, capStyle = "round", paint = rig.trim) {
  const { hat, dark, main, shape } = rig;
  const [radius, height, depth] = shape.face;
  const base = pivot(hat, 0, height * 0.72, 0);
  const styles = {
    round: [1.035, 0.52, 1.065, 0.67, 0.27, 0.0, false],
    visor: [1.04, 0.48, 1.07, 0.74, 0.28, 0.015, false],
    captain: [1.10, 0.46, 1.08, 0.78, 0.29, 0.041, false],
    helmet: [1.11, 0.58, 1.12, 0.78, 0.29, 0.0, false],
    bucket: [0.92, 0.57, 0.95, 1.29, 1.21, 0.023, true],
    sun: [0.88, 0.48, 0.96, 1.48, 1.43, 0.022, true],
    felt: [0.92, 0.56, 1.0, 1.23, 1.21, 0.017, true],
    ranger: [0.94, 0.66, 0.98, 1.3, 1.27, 0.027, true],
    hard: [1.01, 0.59, 1.03, 1.18, 1.13, 0.017, true],
  };
  const [w, h, d, brimX, brimZ, band, full] = styles[capStyle];
  egg(base, paint, accessory, 0, h * 0.097, -0.024, radius * w, height * h, depth * d);
  egg(base, capStyle === "captain" ? dark : paint, full ? boot : small, 0, -0.01,
    full ? 0.012 : depth * 0.78, radius * brimX, 0.035, depth * brimZ);
  if (band) {
    egg(base, capStyle === "captain" || capStyle === "felt" ? dark : main, small, 0, band, -0.008,
      radius * (w + 0.045), 0.031, depth * (d + 0.036));
  }
  if (capStyle === "ranger" || capStyle === "helmet" || capStyle === "captain") {
    egg(base, main, detail, 0, 0.072, depth * 0.98, 0.044, 0.036, 0.02);
  }
  return base;
}

function knit(rig, pom = false) {
  const { hat, trim, main, shape } = rig;
  const [width, height, depth] = shape.face;
  egg(hat, trim, oval, 0, height * 0.64, -0.049, width * 1.078, height * 0.77, depth * 1.11);
  egg(hat, main, small, 0, height * 0.63, -0.015, width * 1.093, 0.047, depth * 1.1);
  if (pom) egg(hat, trim, small, 0, height * 1.43, -0.06, 0.083, 0.079, 0.076);
}

function beret(rig, bandana = false) {
  const { hat, trim, dark, shape } = rig;
  const [width, height, depth] = shape.face;
  const capTop = pivot(hat, -0.04, height * 0.77, -0.027);
  capTop.rotation.z = 0.22;
  egg(capTop, trim, oval, 0, 0, 0, width * 1.09, height * (bandana ? 0.56 : 0.48), depth * 1.02);
  if (bandana) {
    egg(capTop, trim, small, 0.17, -0.05, -0.15, 0.06, 0.049, 0.066);
    for (const side of [-1, 1]) {
      egg(capTop, trim, detail, 0.17 + side * 0.064, -0.103, -0.176, 0.035, 0.09, 0.031).rotation.z = side * 0.48;
    }
  } else {
    egg(capTop, dark, detail, -0.06, 0.128, -0.01, 0.024, 0.04, 0.027);
  }
}

function hair(rig, cut) {
  const { head, dark, trim, shape } = rig;
  const [width, height, depth] = shape.face;
  const color = cut === "silver" ? trim : dark;
  egg(head, color, accessory, 0, height * 0.37, -depth * 0.42, width * 0.99, height * 0.76, depth * 0.83);
  if (cut === "bun") {
    egg(head, color, small, 0, height * 0.57, -depth * 1.02, 0.12, 0.13, 0.11);
  }
  if (cut === "swoop") {
    egg(head, color, small, -width * 0.37, height * 0.74, depth * 0.34, width * 0.69, height * 0.27, depth * 0.52).rotation.z = 0.31;
  }
}

function beard(rig) {
  const { head, trim, shape } = rig;
  const [width, height, depth] = shape.face;
  egg(head, trim, accessory, 0, -height * 0.68, depth * 0.64, width * 0.78, height * 0.54, depth * 0.69);
  for (const side of [-1, 1]) {
    egg(head, trim, detail, side * width * 0.29, -height * 0.335, depth * 0.97, width * 0.36, 0.031, 0.033).rotation.z = -side * 0.24;
  }
}

function apron(rig, bibOnly = false) {
  const { torso, trim, dark, shape } = rig;
  const { width, depth, chest, chestHeight } = shape;
  const panel = egg(torso, trim, boot, 0, chest - 0.059, depth * 0.8, width * 0.77, chestHeight * 0.88, depth * 0.4);
  panel.rotation.x = bibOnly ? -0.06 : 0.055;
  const pocket = egg(torso, dark, small, width * 0.29, chest - 0.112, depth * 1.14, width * 0.32, 0.062, 0.026);
  pocket.rotation.z = -0.09;
  for (const side of [-1, 1]) {
    const x = side * width * 0.45;
    strap(torso, trim, [x, chest + 0.044, depth], [x * 0.8, chest + chestHeight * 0.87, depth * 0.58], 0.034);
  }
}

function vest(rig, pockets = true) {
  const { torso, trim, dark, shape } = rig;
  const { width, depth, chest, chestHeight } = shape;
  for (const side of [-1, 1]) {
    egg(torso, trim, small, side * width * 0.52, chest + 0.02, depth * 0.725,
      width * 0.52, chestHeight * 0.86, depth * 0.56).rotation.z = -side * 0.08;
    if (pockets) {
      egg(torso, dark, detail, side * width * 0.58, chest - 0.055, depth * 1.2,
        width * 0.28, 0.045, 0.021);
    }
  }
}

function canvasVest(rig) {
  const { torso, trim, dark, shape } = rig;
  // Open from neck to hem. The curved sides join under both sleeves and across the back.
  const rings = 4;
  const segments = 12;
  const neckline = [1.32, 0.72, 0.56, 0.46, 0.43];
  const geometry = new THREE.SphereGeometry(1, segments, rings, 0, TAU, Math.PI / 6, Math.PI * 2 / 3);
  const position = geometry.getAttribute("position");
  const normals = geometry.getAttribute("normal");
  for (let ring = 0; ring <= rings; ring++) {
    const theta = Math.PI / 6 + (ring / rings) * Math.PI * 2 / 3;
    const radial = Math.sin(theta);
    for (let i = 0; i <= segments; i++) {
      const phi = Math.PI * 0.5 + neckline[ring] * 0.5 + (i / segments) * (TAU - neckline[ring]);
      const normal = [-Math.cos(phi) * radial, Math.cos(theta), Math.sin(phi) * radial];
      const index = ring * (segments + 1) + i;
      position.setXYZ(index, ...normal);
      normals.setXYZ(index, ...normal);
    }
  }
  mesh(torso, trim, geometry, 0, shape.chest, 0).scale.set(shape.width * 1.078, shape.chestHeight * 1.046, shape.depth * 1.1);
  egg(torso, dark, detail, shape.width * 0.55, shape.chest - 0.065, shape.depth * 0.93, 0.064, 0.041, 0.021);
}

function scarf(rig) {
  const { torso, trim, shape } = rig;
  egg(torso, trim, small, 0, shape.neck - faceY(rig) * 0.84, 0.034, shape.width * 0.77, 0.061, shape.depth);
  egg(torso, trim, small, 0.091, shape.neck - faceY(rig) - 0.14, shape.depth * 0.88,
    0.05, 0.16, 0.035).rotation.z = 0.26;
}

function bag(rig, backpack = false) {
  const { torso, trim, dark, shape } = rig;
  const size = shape.width;
  const z = shape.depth + 0.074;
  const object = pivot(torso, backpack ? 0 : size * 0.76, shape.chest - 0.076, backpack ? -z : z * 0.62);
  object.rotation.z = backpack ? 0 : 0.18;
  egg(object, trim, accessory, 0, 0, 0, size * 0.77, 0.189, 0.113);
  egg(object, trim, small, 0, 0.081, backpack ? -0.059 : 0.05, size * 0.74, 0.089, 0.079);
  egg(object, dark, detail, 0, 0.065, backpack ? -0.133 : 0.123, 0.025, 0.035, 0.013);
  const a = shape.chest;
  if (backpack) {
    for (const side of [-1, 1]) {
      const x = side * size * 0.57;
      cord(torso, trim, [[x, a + 0.052, z * 0.77], [x, a + 0.22, z * 0.4], [x, a + 0.23, -z * 0.35],
        [x, a + 0.06, -z * 0.8]], 0.028, 3);
    }
  } else {
    cord(torso, trim, [[-size * 0.59, a + 0.16, -z * 0.36], [-size * 0.56, a + 0.178, z * 0.31],
      [-size * 0.23, a + 0.07, z * 0.67], [size * 0.28, a - 0.02, z * 0.78], [size * 0.93, a - 0.08, z * 0.55]], 0.024, 6);
  }
  return object;
}

function propInHand(rig, side, pitch, elbow) {
  const { hand } = rig.arms[side];
  rig.shape.armPitch[side] = pitch;
  rig.shape.elbow[side] = elbow;
  const prop = pivot(hand, 0, -0.035, 0.032);
  (rig.handProps ??= []).push(prop);
  return prop;
}

function addRod(rig) {
  const { dark, trim, backSocket } = rig;
  backSocket.position.z = -rig.shape.depth - 0.041;
  const rod = pivot(backSocket);
  const handle = spool(rod, trim, 0.037, 0.04, 0.25, 0, 0.058, 0, 5);
  handle.castShadow = false;
  cord(rod, dark, [[0, 0.16, 0], [0, 0.71, 0], [0, 1.22, 0.047], [0, 1.44, 0.107]], 0.013, 5);
  spool(rod, dark, 0.046, 0.049, 0.036, 0.049, 0.109, 0, 5).rotation.z = Math.PI / 2;
  const tip = pivot(rod, 0, 1.44, 0.107);
  rig.rod = rod;
  rig.tip = tip;
}

/** Fixed scale wooden prop intended for the character hand socket. */
export function makeBow(wood = finish("linen"), string = finish("bark")) {
  const root = new THREE.Group();
  cord(root, wood, [[0, -0.43, -0.02], [0, -0.3, 0.12], [0, -0.11, 0.163], [0, 0.11, 0.163],
    [0, 0.31, 0.12], [0, 0.43, -0.02]], 0.024, 5);
  const line = pivot(root);
  strap(line, string, [0, -0.43, -0.02], [0, 0, -0.02], 0.008, 0.008);
  strap(line, string, [0, 0, -0.02], [0, 0.43, -0.02], 0.008, 0.008);
  root.userData.string = line;
  return root;
}

/** Rounded, stylized stock and barrel for the shoulder pose. */
export function makeRifle(wood = finish("linen"), metal = finish("bark")) {
  const root = new THREE.Group();
  egg(root, wood, detail, 0, -0.023, -0.155, 0.059, 0.072, 0.234);
  box(root, wood, 0.075, 0.047, 0.23, 0, 0.01, 0.15);
  spool(root, metal, 0.021, 0.025, 0.445, 0, 0.05, 0.222, 6).rotation.x = Math.PI / 2;
  return root;
}

function addHuntingProps(rig, showBow) {
  rig.bow = makeBow(rig.trim, rig.dark);
  rig.rifle = makeRifle(rig.trim, rig.dark);
  rig.stowsBow = showBow;
  rig.backSocket.add(rig.bow);
  rig.handSocket.add(rig.rifle);
}

function makeFigure(kind, colors) {
  const [waist, chest, chestHeight, width, depth, neck, headWidth, headHeight, headDepth, pace] = proportions[kind];
  const sleeve = kind === "child" ? 0.131 : 0.171;
  const shape = {
    waist, chest, chestHeight, width, depth, neck, pace, sleeve,
    shoeY: waist - (kind === "child" ? 0.073 : 0.092),
    shoulder: width * 0.91, stance: width * 0.45, armWidth: kind === "child" ? 0.065 : Math.min(width * 0.32, 0.095),
    face: [headWidth, headHeight, headDepth], stride: kind === "elder" ? 0.27 : 0.385, bounce: kind === "elder" ? 0.019 : 0.028, lean: kind === "elder" ? 0.084 : 0.026,
    armRest: [-0.28, 0.28], armPitch: [0.02, 0.02], elbow: [-0.14, -0.18], swing: [0.92, 0.92],
  };
  return figure(shape, colors);
}

function logoButton(rig, height, side = 1) {
  egg(rig.torso, rig.trim, detail, side * rig.shape.width * 0.51, height, rig.shape.depth * 0.93, 0.038, 0.038, 0.02);
}

function letter(rig, held = false) {
  const part = held ? propInHand(rig, 0, -0.02, -1.02) : pivot(rig.torso, 0.16, rig.shape.chest - 0.025, rig.shape.depth + 0.07);
  part.rotation.z = -0.2;
  box(part, rig.trim, 0.17, 0.133, 0.028);
  egg(part, rig.blush, detail, 0, -0.02, 0.019, 0.023, 0.025, 0.011);
}

function paddleTool(rig, type) {
  const { trim, dark } = rig;
  const tool = propInHand(rig, 1, -0.02, -0.75);
  tool.rotation.set(-0.15, 0, -0.21);
  const height = type === "cane" ? 0.59 : type === "axe" ? 0.35 : 0.19;
  spool(tool, dark, 0.024, 0.026, height, 0, -height * 0.38, 0, 6);
  if (type === "cane") {
    cord(tool, dark, [[0, 0, 0], [0, 0.075, 0], [0, 0.108, 0.035], [0, 0.061, 0.087]], 0.024, 4);
  } else if (type === "axe") {
    box(tool, trim, 0.182, 0.126, 0.053, 0.045, 0.031, 0);
  } else {
    spool(tool, trim, 0.062, 0.062, 0.028, 0, 0.066, 0, 6).rotation.x = Math.PI / 2;
    box(tool, dark, 0.07, 0.05, 0.034, 0, 0.112, 0);
  }
  return tool;
}

export function makePlayer(variant = 0) {
  return person("regular", variant ? ["ocean", "biscuit", "espresso", "rose", "bark"] : ["ocean", "linen", "peach", "rose", "bark"], rig => {
    cap(rig);
    canvasVest(rig);
    addRod(rig);
    addHuntingProps(rig, false);
    for (const shoe of rig.shoes) shoe.children[0].geometry = small;
    addRideLegs(rig);
  });
}

export function makeMira() {
  return person("round", ["fern", "linen", "umber", "rose", "bark"], rig => {
    hair(rig, "bun");
    apron(rig);
  });
}

export function makeNell() {
  return person("lanky", ["berry", "linen", "umber", "rose", "bark"], rig => {
    hair(rig, "swoop");
    bag(rig);
    letter(rig);
  });
}

export function makeCaptainOlsen() {
  return person("sturdy", ["indigo", "oat", "peach", "clay", "bark"], rig => {
    cap(rig, "captain");
    beard(rig);
    vest(rig, false);
  });
}

export function makeWren() {
  return person("regular", ["sage", "honey", "peach", "rose", "bark"], rig => {
    hair(rig, "swoop");
    scarf(rig);
    const map = propInHand(rig, 0, 0, -0.84);
    spool(map, rig.trim, 0.045, 0.043, 0.282, 0, -0.008, 0.025, 7).rotation.z = 1.12;
    spool(map, rig.dark, 0.049, 0.049, 0.036, 0, -0.008, 0.025, 7).rotation.z = 1.12;
  });
}

export function makeAgnes() {
  return person("elder", ["berry", "linen", "umber", "rose", "bark"], rig => {
    hair(rig, "silver");
    const z = faceZ(rig) * 0.995;
    for (const side of [-1, 1]) {
      const frame = new THREE.TorusGeometry(0.062, 0.011, 4, 8);
      mesh(rig.head, rig.dark, frame, side * 0.08, 0.025, z);
      egg(rig.torso, rig.trim, detail, side * 0.09, rig.shape.chest + 0.022, rig.shape.depth * 0.98, 0.038, 0.063, 0.034);
    }
    box(rig.head, rig.dark, 0.054, 0.013, 0.012, 0, 0.044, z + 0.007);
    const board = propInHand(rig, 0, -0.2, -0.75);
    box(board, rig.dark, 0.176, 0.21, 0.025);
    box(board, rig.trim, 0.14, 0.168, 0.018, 0, -0.009, 0.017);
    const stamp = propInHand(rig, 1, 0, -0.57);
    spool(stamp, rig.dark, 0.019, 0.03, 0.08, 0, 0, 0, 5);
    spool(stamp, rig.trim, 0.044, 0.045, 0.028, 0, -0.043, 0, 5);
  });
}

export function makeFinn() {
  return person("lanky", ["fern", "linen", "umber", "clay", "bark"], rig => {
    cap(rig, "bucket");
    vest(rig);
    const { torso, shape } = rig;
    for (const side of [-1, 1]) {
      egg(torso, rig.blush, detail, side * shape.width * 0.58, shape.chest + 0.074, shape.depth * 1.19,
        0.022, 0.047, 0.022).rotation.z = -side * 0.38;
    }
  });
}

export function makeRosa() {
  return person("sturdy", ["ocean", "clay", "espresso", "rose", "bark"], rig => {
    beret(rig, true);
    apron(rig, true);
    paddleTool(rig, "wrench");
  });
}

export function makeBirch() {
  return person("sturdy", ["rust", "linen", "umber", "rose", "bark"], rig => {
    knit(rig);
    const { torso, shape } = rig;
    for (const side of [-1, 1]) {
      for (const h of [-0.08, 0.09]) {
        box(torso, rig.dark, 0.1, 0.068, 0.038, side * 0.108, shape.chest + h, shape.depth * 0.9);
      }
    }
    strap(torso, rig.trim, [0, shape.chest + 0.2, shape.depth * 0.81], [0, shape.chest - 0.15, shape.depth], 0.029);
  });
}

export function makeTomas() {
  return person("lanky", ["slate", "sage", "espresso", "rose", "bark"], rig => {
    cap(rig, "visor");
    apron(rig, true);
    for (const leg of rig.legs) {
      const y = -rig.shape.shoeY * 0.68;
      egg(leg, rig.trim, small, 0, y, 0, 0.1, 0.2, 0.098);
    }
  });
}

export function makeIngrid() {
  return person("round", ["berry", "oat", "peach", "clay", "bark"], rig => {
    knit(rig, true);
    for (const side of [-1, 1]) {
      const braid = pivot(rig.head, side * 0.184, -0.022, -0.03);
      braid.rotation.x = -0.25;
      for (const j of [0, 1, 2]) {
        egg(braid, rig.dark, detail, side * (0.012 + j * 0.012), -j * 0.085, 0.031 + j * 0.035, 0.051, 0.065, 0.051);
      }
      egg(braid, rig.trim, detail, side * 0.05, -0.231, 0.12, 0.051, 0.019, 0.043);
    }
    egg(rig.torso, rig.trim, detail, 0, rig.shape.chest, rig.shape.depth, 0.063, 0.063, 0.026).rotation.z = 0.785;
  });
}

export function makeKai() {
  return person("regular", ["ocean", "linen", "espresso", "rose", "bark"], rig => {
    cap(rig, "sun");
    const { shape, torso } = rig;
    cord(torso, rig.trim, [[-0.123, shape.chest + 0.255, 0.092], [-0.12, shape.chest + 0.135, 0.18],
      [0, shape.chest + 0.068, 0.204], [0.12, shape.chest + 0.135, 0.18], [0.123, shape.chest + 0.255, 0.092]], 0.023, 5);
    for (const side of [-1, 0, 1]) {
      egg(torso, rig.blush, detail, side * 0.103, shape.chest + 0.066 + Math.abs(side) * 0.06, 0.207, 0.049, 0.043, 0.029);
    }
    for (const leg of rig.legs) egg(leg, rig.skin, small, 0, -shape.shoeY * 0.66, 0.012, 0.078, 0.103, 0.08);
  });
}

export function makeHugo() {
  return person("sturdy", ["fern", "biscuit", "umber", "rose", "bark"], rig => {
    const felt = cap(rig, "felt", rig.main);
    // Tuck the feather outside the brim so it stays visible at the game angle.
    egg(felt, rig.trim, small, -0.21, 0.14, -0.077, 0.047, 0.169, 0.025).rotation.z = -0.4;
    for (const side of [-1, 1]) {
      egg(rig.torso, rig.trim, detail, side * 0.102, rig.shape.chest + 0.074, rig.shape.depth * 0.973, 0.044, 0.064, 0.024);
    }
    addHuntingProps(rig, true);
  });
}

export function makePip() {
  return person("round", ["honey", "linen", "peach", "rose", "bark"], rig => {
    const hat = pivot(rig.hat, 0, faceY(rig) * 0.74, -0.015);
    egg(hat, rig.trim, boot, 0, 0.064, 0, 0.219, 0.144, 0.203);
    egg(hat, rig.trim, small, -0.087, 0.11, 0, 0.13, 0.102, 0.143);
    egg(hat, rig.trim, small, 0.09, 0.113, 0, 0.132, 0.1, 0.145);
    apron(rig);
    const loaf = propInHand(rig, 0, -0.08, -0.98);
    egg(loaf, rig.main, boot, 0, 0, 0.05, 0.147, 0.078, 0.097);
    for (const s of [-1, 0, 1]) box(loaf, rig.trim, 0.008, 0.014, 0.058, s * 0.055, 0.067, 0.05).rotation.y = -0.31;
  });
}

export function makeMartha() {
  return person("sturdy", ["berry", "linen", "espresso", "rose", "bark"], rig => {
    hair(rig, "bun");
    apron(rig);
    const tray = propInHand(rig, 0, -0.2, -0.95);
    spool(tray, rig.dark, 0.17, 0.157, 0.026, 0, 0, 0, 9);
    spool(tray, rig.trim, 0.055, 0.042, 0.082, -0.067, 0.05, 0.015, 6);
    spool(tray, rig.trim, 0.052, 0.046, 0.075, 0.051, 0.047, -0.048, 6);
  });
}

export function makeOtto() {
  return person("sturdy", ["sage", "linen", "umber", "rose", "bark"], rig => {
    cap(rig, "visor");
    const sack = pivot(rig.torso, -0.26, rig.shape.chest + 0.048, 0.094);
    sack.rotation.z = -0.25;
    egg(sack, rig.trim, boot, 0, 0, 0, 0.155, 0.211, 0.141);
    egg(sack, rig.trim, small, 0, 0.171, 0, 0.079, 0.059, 0.079);
    egg(sack, rig.dark, detail, 0, 0.151, 0, 0.083, 0.025, 0.088);
    rig.shape.armPitch[0] = -0.11;
    rig.shape.elbow[0] = -1.13;
  });
}

export function makeGrandpaAbe() {
  return person("elder", ["slate", "oat", "peach", "clay", "bark"], rig => {
    hair(rig, "silver");
    beard(rig);
    rig.cane = paddleTool(rig, "cane");
    addRod(rig);
  });
}

export function makeJuniper() {
  return person("regular", ["sage", "honey", "umber", "rose", "bark"], rig => {
    cap(rig, "sun");
    const can = propInHand(rig, 0, 0.04, -0.54);
    egg(can, rig.main, boot, 0, -0.031, 0.035, 0.124, 0.105, 0.091);
    cord(can, rig.main, [[0.08, -0.056, 0.047], [0.169, -0.003, 0.059], [0.219, 0.056, 0.061]], 0.029, 4);
    egg(can, rig.trim, detail, 0.233, 0.061, 0.062, 0.033, 0.044, 0.04).rotation.z = -0.39;
    cord(can, rig.dark, [[-0.08, -0.074, 0.034], [-0.161, -0.006, 0.04], [-0.078, 0.068, 0.038]], 0.011, 4);
  });
}

export function makeToby() {
  return person("child", ["fern", "mint", "peach", "rose", "bark"], rig => {
    hair(rig, "swoop");
    const jar = propInHand(rig, 0, -0.15, -1);
    // An open wire outline lets the frog read through the jar with opaque shared paints.
    for (const y of [-0.036, 0.103]) spool(jar, rig.trim, 0.082, 0.082, 0.025, 0, y, 0, 7);
    for (const side of [-1, 1]) box(jar, rig.trim, 0.013, 0.136, 0.014, side * 0.077, 0.034, 0.02);
    egg(jar, rig.main, small, 0, 0.019, 0.021, 0.069, 0.048, 0.066);
    for (const side of [-1, 1]) egg(jar, rig.main, detail, side * 0.036, 0.052, 0.056, 0.027, 0.029, 0.021);
  });
}

export function makeElsie() {
  return person("regular", ["indigo", "berry", "espresso", "rose", "bark"], rig => {
    beret(rig);
    const palette = propInHand(rig, 0, -0.17, -0.89);
    egg(palette, rig.trim, small, 0, 0, 0, 0.134, 0.076, 0.023);
    for (const [x, y, color] of [[-0.076, 0.025, rig.main], [-0.024, 0.039, rig.skin], [0.036, 0.04, rig.blush]]) {
      egg(palette, color, detail, x, y, 0.022, 0.022, 0.02, 0.011);
    }
    const brush = propInHand(rig, 1, 0, -0.49);
    spool(brush, rig.dark, 0.013, 0.017, 0.212, 0, 0, 0, 5);
    egg(brush, rig.blush, detail, 0, 0.112, 0, 0.025, 0.037, 0.023);
  });
}

export function makeRowan() {
  return person("lanky", ["slate", "sage", "umber", "rose", "bark"], rig => {
    cap(rig, "bucket");
    const optics = propInHand(rig, 1, -0.13, -0.85);
    for (const side of [-1, 1]) {
      spool(optics, rig.dark, 0.045, 0.036, 0.133, side * 0.047, 0, 0.031, 7).rotation.x = Math.PI / 2;
      spool(optics, rig.trim, 0.032, 0.033, 0.013, side * 0.047, 0, 0.105, 7).rotation.x = Math.PI / 2;
    }
    box(optics, rig.dark, 0.06, 0.043, 0.061, 0, 0, 0.016);
  });
}

export function makeGus() {
  return person("elder", ["ocean", "linen", "umber", "clay", "bark"], rig => {
    knit(rig);
    beard(rig);
    const net = propInHand(rig, 1, -0.09, -0.7);
    spool(net, rig.dark, 0.023, 0.02, 0.33, 0, -0.009, -0.009, 6);
    mesh(net, rig.trim, new THREE.TorusGeometry(0.118, 0.014, 4, 8), 0, 0.229, 0);
    for (const angle of [-0.72, 0.72]) {
      const strand = box(net, rig.trim, 0.011, 0.199, 0.011, 0, 0.229, 0);
      strand.rotation.z = angle;
    }
  });
}

export function makeHazel() {
  return person("lanky", ["fern", "sage", "espresso", "rose", "bark"], rig => {
    cap(rig, "ranger");
    scarf(rig);
    logoButton(rig, rig.shape.chest + 0.084);
  });
}

export function makeHiker(variant = 0) {
  return person("regular", variant ? ["berry", "oat", "umber", "rose", "bark"] : ["fern", "linen", "peach", "rose", "bark"], rig => {
    cap(rig, "visor");
    bag(rig, true);
    for (const side of [0, 1]) {
      const pole = propInHand(rig, side, -0.035, -0.52);
      pole.rotation.x = 0.32;
      spool(pole, rig.dark, 0.018, 0.018, 0.56, 0, -0.243, 0, 5);
      box(pole, rig.trim, 0.038, 0.075, 0.032, 0, 0.032, 0);
    }
  });
}

export function makeAngler(variant = 0) {
  return person("regular", variant ? ["rust", "oat", "umber", "rose", "bark"] : ["ocean", "sage", "peach", "rose", "bark"], rig => {
    cap(rig, "bucket");
    vest(rig, false);
    addRod(rig);
    const stool = pivot(rig.root, 0, 0, -0.055);
    spool(stool, rig.trim, 0.19, 0.17, 0.052, 0, 0.306, 0, 8);
    for (const [x, z] of [[-0.127, 0.074], [0.127, 0.074], [0, -0.126]]) {
      strap(stool, rig.dark, [x, 0.3, z], [x * 1.35, 0, z * 1.35], 0.042, 0.04);
    }
    rig.stool = stool;
  });
}

function addRideLegs(rig) {
  rig.knees = rig.legs.map(leg => {
    const knee = pivot(leg, 0, -0.412, 0);
    egg(knee, rig.dark, small, 0, -0.177, 0, rig.shape.armWidth * 0.89, 0.206, rig.shape.armWidth * 0.84);
    knee.visible = false;
    return knee;
  });
}

export function makeCyclist(variant = 0) {
  return person("regular", variant ? ["sage", "berry", "umber", "rose", "bark"] : ["ocean", "linen", "peach", "rose", "bark"], rig => {
    cap(rig, "helmet");
    addRideLegs(rig);
  });
}

export function makeKid(variant = 0) {
  return person("child", variant ? ["indigo", "honey", "espresso", "rose", "bark"] : ["berry", "oat", "peach", "rose", "bark"], rig => {
    hair(rig, variant ? "bun" : "swoop");
    const hand = propInHand(rig, 0, -0.04, -0.72);
    if (variant) {
      egg(hand, rig.trim, boot, 0, -0.028, 0.07, 0.099, 0.099, 0.099);
      egg(hand, rig.main, small, 0, -0.029, 0.137, 0.069, 0.076, 0.035);
    } else {
      cord(hand, rig.dark, [[0, 0, 0], [0.1, 0.09, 0.028], [0.22, 0.266, -0.092]], 0.006, 5);
      const kite = box(hand, rig.trim, 0.17, 0.17, 0.015, 0.238, 0.293, -0.086);
      kite.rotation.z = 0.78;
      box(hand, rig.main, 0.017, 0.201, 0.016, 0.238, 0.293, -0.069);
    }
  });
}

export function makeForester(variant = 0) {
  return person("sturdy", variant ? ["slate", "sage", "umber", "rose", "bark"] : ["fern", "honey", "peach", "clay", "bark"], rig => {
    cap(rig, "hard");
    vest(rig);
    const axe = paddleTool(rig, "axe");
    axe.parent.remove(axe);
    rig.backSocket.add(axe);
    rig.handProps = [];
    axe.position.set(0.06, 0.34, -0.015);
    axe.rotation.set(0.22, 0.13, -0.37);
    rig.shape.armPitch[1] = -0.012;
    rig.shape.elbow[1] = -0.15;
  });
}

function person(kind, colors, style) {
  const rig = makeFigure(kind, colors);
  style(rig);
  addCarryBox(rig);
  animatePerson(rig, 0);
  return rig;
}

const TAU = Math.PI * 2;
const stanceFor = (rig, i) => (i === 0 ? -1 : 1) * rig.shape.stance;
const limbPhase = (time, duration) => ((time % duration) + duration) % duration / duration;
const smooth = value => {
  const t = THREE.MathUtils.clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
};

function holdCast(rig, t) {
  // Start close to the waist, wind up, sweep past the shoulder, then settle.
  const phase = limbPhase(t, 2.4);
  const wind = smooth(phase / 0.38) * (1 - smooth((phase - 0.38) / 0.19));
  const throwForward = smooth((phase - 0.38) / 0.19) * (1 - smooth((phase - 0.68) / 0.32));
  const { arm, fore } = rig.arms[1];
  arm.rotation.set(-0.4 + wind * 1.01 - throwForward * 1.07, 0.25, 0.42);
  fore.rotation.x = -0.68 - wind * 1.12 + throwForward * 0.46;
  rig.handSocket.rotation.x = 1.62 - wind * 0.62 + throwForward * 0.57;
  rig.torso.rotation.set(0.05 - wind * 0.12 + throwForward * 0.12, wind * 0.42 - throwForward * 0.37, 0.028);
  rig.head.rotation.set(-0.06, -rig.torso.rotation.y * 0.67, -0.028);
  rig.arms[0].arm.rotation.x = -0.24 - throwForward * 0.34;
  rig.arms[0].fore.rotation.x = -0.83;
}

function setBowDraw(bow, draw) {
  const arms = bow.userData.string.children;
  const z = -0.02 - draw * 0.27;
  for (const [i, y] of [[0, -0.43], [1, 0.43]]) {
    const strand = arms[i];
    strand.position.set(0, y * 0.5, (z - 0.02) * 0.5);
    strand.rotation.x = Math.atan2(-0.02 - z, y);
    strand.scale.y = Math.hypot(y, -0.02 - z) / 0.43;
  }
}

const negativeY = new THREE.Vector3(0, -1, 0);
const armTarget = new THREE.Vector3();
const aimDelta = new THREE.Vector3();
const elbowGuide = new THREE.Vector3();
const upperDirection = new THREE.Vector3();
const lowerDirection = new THREE.Vector3();
const weaponPoint = new THREE.Vector3();
const weaponRotation = new THREE.Quaternion();
const inverseRotation = new THREE.Quaternion();

function stretchArm({ upperMesh, foreMesh, fore, hand }, sleeve, scale) {
  upperMesh.position.y = -sleeve * 0.45 * scale;
  upperMesh.scale.y = sleeve * 0.72 * scale;
  fore.position.y = -sleeve * scale;
  foreMesh.position.y = -sleeve * 0.39 * scale;
  foreMesh.scale.y = sleeve * 0.74 * scale;
  hand.position.y = -sleeve * 0.75 * scale;
}

// Solve two links toward a wrist target in torso space. The elbow guide picks the bend side.
function reach(rig, index, target, bendX, bendY, bendZ) {
  const part = rig.arms[index];
  const { arm, fore, hand } = part;
  const sleeve = rig.shape.sleeve;
  aimDelta.copy(target).sub(arm.position);
  const reachDistance = aimDelta.length();
  const stretch = Math.max(1, reachDistance / (sleeve * 1.69));
  stretchArm(part, sleeve, stretch);
  hand.position.z = 0;
  const upper = sleeve * stretch;
  const lower = upper * 0.75;
  const distance = Math.min(upper + lower - 0.001, Math.max(Math.abs(upper - lower) + 0.001, reachDistance));
  aimDelta.normalize();
  elbowGuide.set(bendX, bendY, bendZ);
  elbowGuide.addScaledVector(aimDelta, -elbowGuide.dot(aimDelta)).normalize();
  const along = (upper * upper - lower * lower + distance * distance) / (2 * distance);
  upperDirection.copy(aimDelta).multiplyScalar(along).addScaledVector(elbowGuide, Math.sqrt(upper * upper - along * along));
  lowerDirection.copy(aimDelta).multiplyScalar(distance).sub(upperDirection);
  arm.quaternion.setFromUnitVectors(negativeY, upperDirection.normalize());
  lowerDirection.applyQuaternion(inverseRotation.copy(arm.quaternion).invert()).normalize();
  fore.quaternion.setFromUnitVectors(negativeY, lowerDirection);
}

function placeHeldProp(rig, prop, x, y, z, yaw) {
  weaponPoint.set(x, y, z);
  rig.torso.localToWorld(weaponPoint);
  prop.position.copy(prop.parent.worldToLocal(weaponPoint));
  rig.torso.getWorldQuaternion(weaponRotation);
  prop.parent.getWorldQuaternion(inverseRotation).invert();
  prop.quaternion.copy(inverseRotation.multiply(weaponRotation));
  prop.rotateY(yaw);
}

function aim(rig, t, rifle) {
  const { shape, arms, torso, head } = rig;
  const sway = Math.sin(t * 3.2) * 0.013;
  if (rifle) {
    torso.rotation.y = -0.19;
    head.rotation.set(0.06, 0.17, -0.1 + sway);
    const x = shape.shoulder * 0.63;
    const y = shape.chest + 0.14;
    const z = 0.258;
    arms[0].arm.position.x *= 0.6;
    arms[0].arm.position.z = 0.067;
    reach(rig, 0, armTarget.set(x - 0.021, y - 0.008, z + 0.123), -0.32, -1, 0);
    reach(rig, 1, armTarget.set(x + 0.014, y - 0.031, z - 0.035), 0.53, -1, 0);
    placeHeldProp(rig, rig.rifle, x, y, z, 0);
  } else {
    const draw = 0.73 + Math.sin(t * 2.0) * 0.17;
    const x = -0.12;
    const y = shape.chest + 0.255;
    const z = 0.33;
    const yaw = -0.35;
    const tip = 0.163 * 0.75;
    const string = (-0.02 - draw * 0.27) * 0.75;
    torso.rotation.y = -0.29;
    head.rotation.set(-0.035, 0.25, sway);
    arms[0].arm.position.z = 0.078;
    arms[1].arm.position.x *= 0.65;
    arms[1].arm.position.z = 0.048;
    reach(rig, 0, armTarget.set(x + tip * Math.sin(yaw), y, z + tip * Math.cos(yaw)), -0.35, -1, 0);
    reach(rig, 1, armTarget.set(x + string * Math.sin(yaw), y, z + string * Math.cos(yaw)), 0.76, -0.5, 0.93);
    rig.bow.scale.z = 0.75;
    placeHeldProp(rig, rig.bow, x, y, z, yaw);
    setBowDraw(rig.bow, draw);
  }
}

function ride(rig, t) {
  const { root, shape, body, torso, head, legs, knees, shoes, arms } = rig;
  const pedal = t * TAU * 1.35;
  const { cos, sin, acos, atan2, hypot } = Math;
  body.position.set(0, 1.025 - shape.waist, -0.27);
  torso.rotation.set(0.83, 0, 0.023 * sin(pedal));
  head.rotation.x = -0.76;
  for (let i = 0; i < 2; i++) {
    const side = i * 2 - 1;
    const leg = legs[i];
    const { arm } = arms[i];
    arm.position.z = 0.04;
    // The preview uses the existing bike, with grips at the end of its curved handlebar.
    armTarget.set(side * 0.237, 1.154, 0.424);
    root.localToWorld(armTarget);
    torso.worldToLocal(armTarget);
    reach(rig, i, armTarget, side * 0.43, -1, -0.13);
    const pedalY = 0.395 - side * 0.117 * sin(pedal);
    const pedalZ = -0.11 + side * 0.117 * cos(pedal);
    const rise = pedalY - 1.025 + 0.073;
    const forward = pedalZ + 0.27;
    const distance = Math.min(0.776, hypot(rise, forward));
    const thigh = 0.412;
    const shin = 0.367;
    const triangle = (a, b, c) => acos(THREE.MathUtils.clamp((a * a + b * b - c * c) / (2 * a * b), -1, 1));
    const bend = Math.PI - triangle(thigh, shin, distance);
    leg.position.set(side * 0.158, 1.025, -0.27);
    leg.rotation.x = atan2(-forward, -rise) - triangle(thigh, distance, shin);
    knees[i].rotation.x = bend;
    knees[i].visible = true;
    knees[i].add(shoes[i]);
    shoes[i].position.set(0, -shin, 0.015);
    shoes[i].rotation.x = -leg.rotation.x - bend;
  }
}

/** Time is in seconds. Every pose resets its joint transforms before applying offsets. */
export function animatePerson(rig, t, state = "idle") {
  const { shape, body, torso, head, arms, legs, shoes, rod, knees, bow, rifle } = rig;
  const walking = state === "walk" || state === "run";
  const running = state === "run";
  const cycle = t * TAU * shape.pace * (running ? 1.47 : 1);
  const step = walking ? Math.sin(cycle) : 0;
  const stride = shape.stride * (running ? 1.55 : 1);
  const sway = walking ? Math.cos(cycle) : Math.sin(t * 2.1);
  body.position.set(0, walking ? shape.bounce * (0.25 - Math.cos(cycle * 2) * (running ? 1.37 : 0.75)) : 0.008 * sway, 0);
  torso.rotation.set(shape.lean + (walking ? (running ? 0.21 : 0.055) : 0), 0.13 * step, 0.04 * sway);
  head.rotation.set(-shape.lean * 0.58 + 0.032 * sway, -0.09 * step, -0.053 * sway);

  for (let i = 0; i < 2; i++) {
    const side = i * 2 - 1;
    const { arm, fore, hand } = arms[i];
    arm.position.set(side * shape.shoulder, shape.chest + 0.085, 0);
    stretchArm(arms[i], shape.sleeve, 1);
    hand.position.z = 0.022;
    const leg = legs[i];
    const shoe = shoes[i];
    const s = side * step;
    const pitch = s * stride;
    leg.rotation.set(pitch, 0, 0);
    leg.position.set(stanceFor(rig, i), shape.waist - shape.shoeY * (1 - Math.cos(pitch)) + Math.max(0, -s) * 0.087, 0);
    if (knees) {
      knees[i].visible = false;
      if (shoe.parent !== leg) leg.add(shoe);
    }
    shoe.position.set(0, -shape.shoeY, 0.037);
    shoe.rotation.x = -pitch * 0.76;
    arm.rotation.set((shape.armPitch?.[i] ?? 0) - s * stride * shape.swing[i], 0, shape.armRest[i] + side * 0.025 * sway);
    fore.rotation.set(shape.elbow[i] - Math.max(0, s) * 0.17, 0, 0);
    hand.rotation.set(0, 0, 0);
  }

  const fishing = state === "cast" || state === "reel";
  const bowAim = state === "aim" && bow;
  const rifleAim = state === "aim-rifle" && rifle;
  rig.handSocket.rotation.x = 1.7;
  if (rod) {
    const socket = fishing ? rig.handSocket : rig.backSocket;
    if (rod.parent !== socket) socket.add(rod);
    rod.visible = !bowAim && !rifleAim;
  }
  if (bow) {
    const socket = bowAim ? arms[0].hand : rig.backSocket;
    if (bow.parent !== socket) socket.add(bow);
    bow.visible = Boolean(bowAim || (rig.stowsBow && !rifleAim));
    bow.position.set(0, bowAim ? 0 : 0.34, 0);
    bow.rotation.set(0, 0, 0);
    bow.scale.z = 1;
    if (!bowAim) setBowDraw(bow, 0);
  }
  if (rifle) rifle.visible = Boolean(rifleAim);
  if (rig.carry && !rig.carryAlways) rig.carry.visible = state === "carry";
  if (rig.cane) rig.cane.visible = !fishing;
  if (rig.stool) rig.stool.visible = state === "sit";
  for (const prop of rig.handProps ?? []) prop.visible = state !== "carry" && !fishing && !bowAim && !rifleAim;

  switch (state) {
    case "talk":
      head.rotation.y += 0.16 * Math.sin(t * 2.7);
      head.rotation.x += 0.09 * Math.sin(t * 5.2);
      arms[0].fore.rotation.x -= 0.35 + 0.23 * Math.sin(t * 5);
      arms[1].arm.rotation.z += 0.11 * Math.sin(t * 3.8);
      break;
    case "wave":
      arms[1].arm.rotation.set(-1.53, 0.05, 0.68);
      arms[1].fore.rotation.set(-1.03, 0, 0.59 * Math.sin(t * 12));
      head.rotation.z -= 0.13;
      break;
    case "sit":
      body.position.y += (rig.stool ? 0.33 : 0.19) - shape.waist;
      torso.rotation.x = 0.16;
      for (const [i, leg] of legs.entries()) {
        leg.position.y += body.position.y;
        leg.rotation.x = -1.18 + i * 0.18;
        shoes[i].rotation.x = 0.49;
        arms[i].arm.rotation.x = -0.48;
        arms[i].fore.rotation.x = -0.33;
      }
      break;
    case "carry":
      torso.rotation.x = 0.063;
      for (const { arm, fore } of arms) {
        arm.rotation.x = -0.58;
        fore.rotation.x = -0.89;
      }
      break;
    case "ride":
      if (knees) ride(rig, t);
      break;
    case "cast":
      if (rod) holdCast(rig, t);
      break;
    case "reel":
      if (rod) {
        arms[1].arm.rotation.set(-0.77, -0.04, 0.31);
        arms[1].fore.rotation.x = -0.83 + Math.sin(t * 14) * 0.089;
        arms[0].arm.rotation.set(-0.67, 0.32, -0.21);
        arms[0].fore.rotation.x = -0.88 + Math.cos(t * 14) * 0.24;
        rig.handSocket.rotation.x = 2.21;
      }
      break;
    case "aim":
    case "aim-rifle":
      if (bowAim || rifleAim) aim(rig, t, Boolean(rifleAim));
      break;
    default:
      break;
  }
}

const HUMAN = ["idle", "walk", "run", "talk", "sit", "wave", "carry"];
const FISHING = [...HUMAN, "cast", "reel"];
const HUNTING = [...HUMAN, "aim", "aim-rifle"];
const RIDING = [...HUMAN, "ride"];

function entry(id, name, make, states = HUMAN) {
  return { id, name, make, states };
}

export const PEOPLE = [
  entry("player", "Player", () => makePlayer(), [...FISHING, "aim", "aim-rifle", "ride"]),
  entry("player-alt", "Player · biscuit vest", () => makePlayer(1), [...FISHING, "aim", "aim-rifle", "ride"]),
  entry("mira", "Mira", makeMira),
  entry("nell", "Nell", makeNell),
  entry("captain-olsen", "Captain Olsen", makeCaptainOlsen),
  entry("wren", "Wren", makeWren),
  entry("agnes", "Agnes", makeAgnes),
  entry("finn", "Finn", makeFinn),
  entry("rosa", "Rosa", makeRosa),
  entry("birch", "Birch", makeBirch),
  entry("tomas", "Tomas", makeTomas),
  entry("ingrid", "Ingrid", makeIngrid),
  entry("kai", "Kai", makeKai),
  entry("hugo", "Hugo", makeHugo, HUNTING),
  entry("pip", "Pip", makePip),
  entry("martha", "Martha", makeMartha),
  entry("otto", "Otto", makeOtto),
  entry("grandpa-abe", "Grandpa Abe", makeGrandpaAbe, FISHING),
  entry("juniper", "Juniper", makeJuniper),
  entry("toby", "Toby", makeToby),
  entry("elsie", "Elsie", makeElsie),
  entry("rowan", "Rowan", makeRowan),
  entry("gus", "Gus", makeGus),
  entry("hazel", "Hazel", makeHazel),
  entry("maribel", "Maribel", makeBeekeeper),
  entry("lark", "Lark", makeMailCarrier),
  entry("silas", "Silas", makeWoodcarver),
  entry("hiker", "Hiker", () => makeHiker()),
  entry("hiker-alt", "Hiker · berry", () => makeHiker(1)),
  entry("angler", "Angler", () => makeAngler(), FISHING),
  entry("angler-alt", "Angler · russet", () => makeAngler(1), FISHING),
  entry("cyclist", "Cyclist", () => makeCyclist(), RIDING),
  entry("cyclist-alt", "Cyclist · sage", () => makeCyclist(1), RIDING),
  entry("kid", "Kid · kite", () => makeKid()),
  entry("kid-alt", "Kid · ball", () => makeKid(1)),
  entry("forester", "Forester", () => makeForester()),
  entry("forester-alt", "Forester · slate", () => makeForester(1)),
];
