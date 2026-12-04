import * as THREE from "three";
import { Batch, G, Kit } from "../kit.js";

const { PI, sin, cos } = Math;
const TURN = 2 * PI;
const BIKE_RADIUS = 0.33;
const TRUCK_RADIUS = 0.43;
const AXLE = [0, 0, PI / 2];
const FORWARD = [PI / 2, 0, 0];
const UP = new THREE.Vector3(0, 1, 0);

function part(parent, name, position, object = new THREE.Group()) {
  object.name = name;
  object.position.set(...position);
  parent.add(object);
  return object;
}

function rod(kit, mat, radius, from, to, sides = 6) {
  const a = new THREE.Vector3(...from);
  const delta = new THREE.Vector3(...to).sub(a);
  const length = delta.length();
  const rotation = new THREE.Euler().setFromQuaternion(
    new THREE.Quaternion().setFromUnitVectors(UP, delta.normalize()),
  );
  kit.part(G.cyl(radius, radius, length, sides), mat, a.addScaledVector(delta, length / 2).toArray(),
    [rotation.x, rotation.y, rotation.z]);
}

function addParts(parent, draw) {
  const batch = new Batch();
  draw(new Kit(batch));
  parent.add(batch.build());
}

function bevelBox(w, h, d, r, segments = 1) {
  const x = w / 2 - r;
  const y = h / 2 - r;
  const shape = new THREE.Shape([[-x, -y], [x, -y], [x, y], [-x, y]]
    .map(([px, py]) => new THREE.Vector2(px, py)));
  return new THREE.ExtrudeGeometry(shape, {
    depth: d - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: segments,
  }).translate(0, 0, r - d / 2);
}

// An open-ended fender strip in the YZ plane. Width runs along the axle.
function fender(radius, width, start, end, segments) {
  const positions = [];
  for (let i = 0; i <= segments; i++) {
    const angle = THREE.MathUtils.lerp(start, end, i / segments);
    for (const x of [-width / 2, width / 2]) {
      positions.push(x, radius * sin(angle), radius * cos(angle));
    }
  }
  const indices = [];
  for (let i = 0; i < segments * 2; i += 2) {
    indices.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
    indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  // Separate the two sides so their computed normals do not cancel.
  const strip = geometry.toNonIndexed();
  geometry.dispose();
  strip.computeVertexNormals();
  return strip;
}

function bikeWheel(parent, name, M, position) {
  const wheel = part(parent, name, position);
  addParts(wheel, k => {
    k.part(G.torus(0.302, 0.028, 5, 16), M.tyre, [0, 0, 0], [0, PI / 2, 0]);
    k.part(G.torus(0.274, 0.015, 4, 16), M.cream, [0, 0, 0], [0, PI / 2, 0]);
    k.part(G.cyl(0.048, 0.048, 0.13, 8), M.metal, [0, 0, 0], AXLE);
    for (let i = 0; i < 8; i++) {
      const angle = i * TURN / 8;
      rod(k, M.steelLight, 0.0065, [0, 0, 0], [0, sin(angle) * 0.272, cos(angle) * 0.272], 4);
    }
    k.part(G.box(0.023, 0.032, 0.056), M.orange, [0, -0.216, 0]);
  });
  return wheel;
}

/**
 * +Z forward, +Y up, origin at ground level. The seat marks the rider's hips.
 * Animation pivots and seat are also accessible through userData.
 */
export function makeBike(M) {
  const bike = new THREE.Group();
  bike.name = "bike";
  const z = 0.57;
  const axleY = BIKE_RADIUS;
  const crank = [0, 0.38, -0.11];
  const seatTube = [0, 0.89, -0.27];
  const headTube = [0, 0.84, 0.52];
  const mudguard = fender(0.347, 0.082, 0.18 * PI, 0.90 * PI, 8);
  addParts(bike, k => {
    rod(k, M.terracotta, 0.038, crank, seatTube);
    rod(k, M.terracotta, 0.042, crank, [0, 0.43, 0.08]);
    rod(k, M.terracotta, 0.042, [0, 0.43, 0.08], [0, 0.60, 0.38]);
    rod(k, M.terracotta, 0.042, [0, 0.60, 0.38], headTube);
    rod(k, M.steelLight, 0.020, seatTube, [0, 0.98, -0.27]);
    k.part(bevelBox(0.20, 0.062, 0.27, 0.026), M.woodDark, [0, 0.989, -0.27]);
    k.part(G.cyl(0.053, 0.051, 0.12), M.terracotta, headTube, [-0.12, 0, 0]);
    for (const x of [-0.063, 0.063]) {
      rod(k, M.terracotta, 0.019, [x, axleY, -z], crank);
      rod(k, M.terracotta, 0.019, [x, axleY, -z], seatTube);
    }
    rod(k, M.black, 0.008, [0.087, 0.455, crank[2]], [0.087, axleY + 0.032, -z], 4);
    rod(k, M.black, 0.008, [0.087, 0.305, crank[2]], [0.087, axleY - 0.032, -z], 4);
    k.part(mudguard, M.cream, [0, axleY, -z]);
    k.part(G.box(0.055, 0.04, 0.025), M.red, [0, 0.51, -0.868], [-0.38, 0, 0]);
  });

  const wheelRear = bikeWheel(bike, "wheelRear", M, [0, axleY, -z]);
  const handlebar = part(bike, "handlebar", [0, 0.86, 0.52]);
  const frontAxle = [0, axleY - handlebar.position.y, z - handlebar.position.z];
  const wheelFront = bikeWheel(handlebar, "wheelFront", M, frontAxle);
  addParts(handlebar, k => {
    for (const x of [-0.067, 0.067]) {
      rod(k, M.terracotta, 0.023, [x, frontAxle[1], frontAxle[2]], [x, -0.11, 0.004]);
      rod(k, M.terracotta, 0.023, [x, -0.11, 0.004], [0, -0.06, 0]);
    }
    k.part(mudguard, M.cream, frontAxle, [0, PI, 0]);
    rod(k, M.steelLight, 0.019, [0, 0, 0], [0, 0.25, 0.008]);
    for (const side of [-1, 1]) {
      rod(k, M.steelLight, 0.017, [0, 0.25, 0.008], [side * 0.16, 0.26, 0]);
      rod(k, M.steelLight, 0.017, [side * 0.16, 0.26, 0], [side * 0.23, 0.29, -0.088]);
      rod(k, M.woodDark, 0.023, [side * 0.21, 0.28, -0.068], [side * 0.255, 0.30, -0.12]);
      rod(k, M.metal, 0.01, [side * 0.09, -0.09, 0.13], [side * 0.05, 0.04, 0.025], 4);
    }
    k.part(G.cyl(0.024, 0.025, 0.025, 8), M.metal, [0.134, 0.267, -0.004]);
    k.part(G.sphere(0.028, 8, 4), M.yellow, [0.134, 0.285, -0.004], [0, 0, 0], [1, 0.65, 1]);
    k.part(G.box(0.34, 0.038, 0.24), M.woodDark, [0, -0.014, 0.22]);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const y = 0.019 + i * 0.043;
        const wood = i === 1 ? M.plankDark : M.woodLight;
        k.part(G.box(0.022, 0.035, 0.245), wood, [side * 0.164, y, 0.22]);
        k.part(G.box(0.34, 0.035, 0.021), wood, [0, y, 0.22 + side * 0.12]);
      }
      for (const corner of [-1, 1]) {
        k.part(G.box(0.035, 0.15, 0.035), M.wood, [side * 0.166, 0.053, 0.22 + corner * 0.116]);
      }
    }
  });

  const pedals = part(bike, "pedals", crank);
  addParts(pedals, k => {
    k.part(G.cyl(0.076, 0.076, 0.026, 10), M.metal, [0.085, 0, 0], AXLE);
    k.part(G.box(0.026, 0.032, 0.065), M.black, [0.101, 0, 0]);
    for (const side of [-1, 1]) {
      rod(k, M.steelLight, 0.014, [0, 0, 0], [side * 0.12, 0, 0]);
      rod(k, M.steelLight, 0.014, [side * 0.12, 0, 0], [side * 0.12, 0, side * 0.117]);
      k.part(G.box(0.085, 0.025, 0.055), M.woodDark, [side * 0.158, 0, side * 0.117]);
    }
  });
  const seat = part(bike, "seat", [0, 1.025, -0.27], new THREE.Object3D());
  const headlight = part(handlebar, "headlight", [0, 0.172, 0.36]);
  const lens = M.lampGlass.clone();
  lens.emissiveIntensity = 0;
  addParts(headlight, k => {
    k.part(G.cyl(0.071, 0.066, 0.075, 10), M.metal, [0, 0, -0.038], FORWARD);
    k.part(G.sphere(0.058, 10, 5), lens, [0, 0, 0.004], [0, 0, 0], [1, 1, 0.42]);
  });
  const beamSockets = [part(headlight, "beamSocket", [0, 0, 0.029])];
  bike.userData = { wheelFront, wheelRear, handlebar, pedals, seat, lens, beamSockets };
  return bike;
}

function truckWheel(parent, name, position, side, M, tire) {
  const wheel = part(parent, name, position);
  addParts(wheel, k => {
    k.part(tire, M.tyre, [0, 0, 0], AXLE);
    k.part(G.cyl(0.28, 0.278, 0.025, 14), M.cream, [side * 0.124, 0, 0], AXLE);
    k.part(G.cyl(0.16, 0.165, 0.037, 10), M.roofRed, [side * 0.143, 0, 0], AXLE);
    k.part(G.cyl(0.077, 0.077, 0.048, 8), M.steelLight, [side * 0.16, 0, 0], AXLE);
    k.part(G.box(0.017, 0.021, 0.043), M.steelDark, [side * 0.144, -0.23, 0]);
  });
  return wheel;
}

function pane(points) {
  const glass = new THREE.BufferGeometry();
  glass.setAttribute("position", new THREE.Float32BufferAttribute([...points[0], ...points[1], ...points[2],
    ...points[0], ...points[2], ...points[3]], 3));
  glass.computeVertexNormals();
  return glass;
}

/**
 * Same axes and origin as the bike. userData exposes wheels, steering, the driver hip anchor
 * (seat), horizontal fishSlots, and the headlight lens and beam sockets.
 */
export function makeTruck(M) {
  const truck = new THREE.Group();
  truck.name = "truck";
  const bodyPaint = M.roofGreen;
  const darkPaint = M.roofGreenDark;
  const glass = M.window.clone();
  glass.color.set("#88a8ac");
  glass.transparent = true;
  glass.opacity = 0.20;
  glass.depthWrite = false;
  glass.side = THREE.DoubleSide;
  const wheelArch = fender(0.50, 0.36, -0.03, PI + 0.03, 10);
  const archTrim = fender(0.502, 0.045, -0.03, PI + 0.03, 10);
  const axleX = 0.92;
  const frontZ = 1.38;
  const rearZ = -1.42;
  const fishSlots = [];
  addParts(truck, k => {
    // The chassis sits inside the wheels. Fenders leave space for the front wheels to turn.
    k.part(bevelBox(1.48, 0.32, 4.12, 0.09), M.steelDark, [0, 0.47, 0]);
    k.part(bevelBox(1.49, 0.64, 1.39, 0.15, 2), bodyPaint, [0, 0.91, 1.37]);
    k.part(bevelBox(0.66, 0.19, 1.32, 0.07), bodyPaint, [0, 1.185, 1.38]);
    k.part(bevelBox(1.76, 0.78, 1.22, 0.12), bodyPaint, [0, 0.94, 0.09]);
    k.part(bevelBox(1.61, 0.23, 1.08, 0.10, 2), M.cream, [0, 2.05, 0.03]);
    k.part(bevelBox(1.30, 0.19, 0.34, 0.07), M.woodDark, [0, 0.995, 0.20]);
    k.part(bevelBox(1.30, 0.43, 0.17, 0.059), M.wood, [0, 1.22, -0.045], [-0.13, 0, 0]);
    k.part(G.box(1.34, 0.12, 0.18), darkPaint, [0, 1.26, 0.62]);

    for (const side of [-1, 1]) {
      const outside = side * 0.87;
      const backLow = [side * 0.80, 1.28, -0.51];
      const backHigh = [side * 0.71, 1.98, -0.44];
      const frontHigh = [side * 0.71, 1.98, 0.40];
      const frontLow = [side * 0.80, 1.28, 0.68];
      rod(k, bodyPaint, 0.065, backLow, backHigh, 5);
      rod(k, bodyPaint, 0.052, frontLow, frontHigh, 5);
      rod(k, M.cream, 0.029, frontLow, backLow, 4);
      const inset = ([x, y, z]) => [x - side * 0.027, y, z];
      k.part(pane([backLow, frontLow, frontHigh, backHigh].map(inset)), glass);
      k.part(G.box(0.028, 0.05, 0.17), M.steelLight, [outside, 1.14, -0.30]);
      k.part(bevelBox(0.30, 0.11, 0.80, 0.035), M.steelDark, [side * 0.91, 0.40, 0.03]);
      for (const axleZ of [frontZ, rearZ]) {
        k.part(wheelArch, bodyPaint, [side * 0.893, TRUCK_RADIUS, axleZ]);
        k.part(archTrim, M.cream, [side * 1.057, TRUCK_RADIUS, axleZ]);
      }

      // Painted pickup box with bright wood cap rails and amber corners.
      k.part(bevelBox(0.18, 0.43, 1.72, 0.05), bodyPaint, [side * 0.848, 1.03, -1.355]);
      k.part(G.box(0.19, 0.050, 1.64), M.woodLight, [side * 0.851, 1.265, -1.35]);
      k.part(G.box(0.025, 0.045, 1.59), M.cream, [side * 0.944, 1.14, -1.37]);
      k.part(G.box(0.10, 0.13, 0.042), M.red, [side * 0.75, 1.09, -2.191]);
      k.part(G.box(0.11, 0.052, 0.046), M.orange, [side * 0.75, 1.003, -2.193]);
    }

    k.part(pane([[-0.78, 1.30, 0.655], [0.78, 1.30, 0.655],
      [0.69, 1.982, 0.385], [-0.69, 1.982, 0.385]]), glass);
    k.part(pane([[0.76, 1.31, -0.487], [-0.76, 1.31, -0.487],
      [-0.69, 1.982, -0.424], [0.69, 1.982, -0.424]]), glass);
    rod(k, M.cream, 0.018, [0, 1.29, 0.675], [0, 1.98, 0.408], 4);

    k.part(bevelBox(1.65, 0.16, 1.75, 0.055), M.plankDark, [0, 0.805, -1.32]);
    k.part(bevelBox(1.63, 0.32, 0.11, 0.043), darkPaint, [0, 1.045, -2.15]);
    k.part(G.box(0.75, 0.11, 0.028), M.woodLight, [0, 1.09, -2.216]);
    k.part(G.box(0.17, 0.04, 0.043), M.steelLight, [0, 1.175, -2.22]);
    k.part(bevelBox(1.76, 0.14, 0.14, 0.05), M.steelLight, [0, 0.60, -2.17]);

    // Two shallow ice trays, each holding two columns of five fish.
    for (const x of [-0.401, 0.401]) {
      const z = -1.31;
      k.part(G.box(0.765, 0.048, 1.51), M.wood, [x, 0.906, z]);
      k.part(G.box(0.721, 0.022, 1.44), M.boatHull, [x, 0.937, z]);
      for (const side of [-1, 1]) {
        k.part(G.box(0.036, 0.14, 1.51), M.woodLight, [x + side * 0.365, 0.985, z]);
        k.part(G.box(0.73, 0.137, 0.037), M.woodLight, [x, 0.985, z + side * 0.742]);
      }
      k.part(G.box(0.25, 0.045, 0.016), M.woodDark, [x, 1.002, z - 0.764]);
      for (let row = 0; row < 5; row++) {
        for (const side of [-1, 1]) {
          const number = fishSlots.length + 1;
          const slot = part(truck, `fishSlot${number}`, [x + side * 0.18, 0.978, z - 0.57 + row * 0.285],
            new THREE.Object3D());
          slot.rotation.y = side > 0 ? PI : 0;
          fishSlots.push(slot);
        }
      }
    }

    // Round lamps and a smiling two-tone grille give the truck its face.
    k.part(bevelBox(0.96, 0.36, 0.095, 0.038), M.cream, [0, 0.86, 2.055]);
    const grille = new THREE.Shape();
    grille.moveTo(-0.385, 0.092);
    grille.lineTo(0.385, 0.092);
    grille.quadraticCurveTo(0.36, -0.094, 0, -0.094);
    grille.quadraticCurveTo(-0.36, -0.094, -0.385, 0.092);
    k.part(new THREE.ShapeGeometry(grille, 4), M.steelDark, [0, 0.862, 2.11]);
    for (const x of [-0.27, -0.18, -0.09, 0, 0.09, 0.18, 0.27]) {
      const height = 0.143 - 0.56 * x * x;
      k.part(G.box(0.028, height, 0.016), M.steelLight, [x, 0.928 - height / 2, 2.12]);
    }
    k.part(bevelBox(1.75, 0.15, 0.19, 0.06), M.steelLight, [0, 0.60, 2.15]);
    k.part(G.box(0.30, 0.090, 0.022), M.cream, [0, 0.63, 2.253]);
    k.part(G.box(0.12, 0.035, 0.046), M.yellow, [0, 1.18, 2.041]);
    for (const x of [-0.64, 0.64]) {
      k.part(G.cyl(0.187, 0.177, 0.13, 12), M.cream, [x, 0.99, 2.065], FORWARD);
      k.part(G.cyl(0.043, 0.043, 0.035, 8), M.orange, [x * 1.12, 0.74, 2.114], FORWARD);
    }
    rod(k, M.steelDark, 0.044, [-0.40, 1.15, 0.59], [-0.40, 1.43, 0.48], 6);
  });

  const headlights = part(truck, "headlights", [0, 0, 0]);
  const lens = M.lampGlass.clone();
  lens.emissiveIntensity = 0;
  const beamSockets = [-0.64, 0.64].map(x => part(headlights, "beamSocket", [x, 0.99, 2.181]));
  addParts(headlights, k => {
    for (const socket of beamSockets) {
      k.part(G.sphere(0.151, 10, 5), lens, [socket.position.x, 0.99, 2.127], [0, 0, 0], [1, 1, 0.35]);
    }
  });

  const steering = part(truck, "steering", [-0.40, 1.43, 0.47]);
  addParts(steering, k => {
    k.part(G.torus(0.134, 0.022, 5, 12), M.black);
    k.part(G.box(0.231, 0.026, 0.022), M.steelLight);
    k.part(G.cyl(0.043, 0.043, 0.032, 8), M.woodDark, [0, 0, 0], FORWARD);
  });

  const wheels = part(truck, "wheels", [0, 0, 0]);
  const tire = new THREE.LatheGeometry([
    [0, -0.12], [0.36, -0.12], [TRUCK_RADIUS, -0.073], [TRUCK_RADIUS, 0.073], [0.36, 0.12], [0, 0.12],
  ].map(([radius, width]) => new THREE.Vector2(radius, width)), 12);
  const frontPivots = [];
  const rollers = [];
  for (const side of [-1, 1]) {
    const label = side < 0 ? "Left" : "Right";
    const pivot = part(wheels, `steer${label}`, [side * axleX, TRUCK_RADIUS, frontZ]);
    frontPivots.push(pivot);
    rollers.push(truckWheel(pivot, `wheelFront${label}`, [0, 0, 0], side, M, tire));
    rollers.push(truckWheel(wheels, `wheelRear${label}`, [side * axleX, TRUCK_RADIUS, rearZ], side, M, tire));
  }
  const seat = part(truck, "seat", [-0.40, 1.08, 0.25], new THREE.Object3D());
  truck.userData = { wheels: rollers, frontPivots, steering, seat, lens, beamSockets, fishSlots };
  return truck;
}

/** speed is signed world units per second, steer is in [-1, 1], and dt is in seconds. */
export function animateVehicle(group, { speed = 0, steer = 0, dt = 0 } = {}) {
  const vehicle = group.userData;
  const yaw = THREE.MathUtils.clamp(steer, -1, 1);
  const distance = speed * dt;
  if (vehicle.pedals) {
    vehicle.handlebar.rotation.y = yaw * 0.53;
    vehicle.wheelFront.rotation.x = (vehicle.wheelFront.rotation.x + distance / BIKE_RADIUS) % TURN;
    vehicle.wheelRear.rotation.x = (vehicle.wheelRear.rotation.x + distance / BIKE_RADIUS) % TURN;
    vehicle.pedals.rotation.x = (vehicle.pedals.rotation.x + distance / (BIKE_RADIUS * 2.1)) % TURN;
  } else if (vehicle.wheels) {
    for (const pivot of vehicle.frontPivots) pivot.rotation.y = yaw * 0.51;
    for (const wheel of vehicle.wheels) wheel.rotation.x = (wheel.rotation.x + distance / TRUCK_RADIUS) % TURN;
    vehicle.steering.rotation.z = -yaw * 1.25;
  }
}
