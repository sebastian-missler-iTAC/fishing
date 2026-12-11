import { THREE, finish, pivot, mesh, egg, cord, sphere, oval, boot, small, detail } from "./softKit.js";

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
  if (!shape.ownHead) face(head, skin, blush, dark, ...shape.face); // the heroes draw their own face (models/hero.js)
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

export function box(parent, material, width, height, depth, x = 0, y = 0, z = 0) {
  return mesh(parent, material, new THREE.BoxGeometry(width, height, depth), x, y, z);
}

export function spool(parent, material, top, bottom, height, x, y, z, sides = 8) {
  return mesh(parent, material, new THREE.CylinderGeometry(top, bottom, height, sides), x, y, z);
}

export function strap(parent, material, a, b, width, depth = 0.022) {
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
  if (!rig.plainCrate) box(rig.carry, rig.dark, rig.shape.shoulder * 1.72, 0.032, 0.205, 0, 0.091);
  rig.carry.visible = false;
}

const proportions = {
  girl: [0.47, 0.268, 0.29, 0.232, 0.162, 0.796, 0.245, 0.268, 0.222, 1.67], // the hero girl: narrow shoulders and slim limbs, same legs, stride and ride seat
  guy: [0.47, 0.287, 0.318, 0.318, 0.192, 0.832, 0.262, 0.274, 0.236, 1.67], // the hero guy: broad shoulders, a little taller, thicker limbs
};
export function propInHand(rig, side, pitch, elbow) {
  const { hand } = rig.arms[side];
  rig.shape.armPitch[side] = pitch;
  rig.shape.elbow[side] = elbow;
  const prop = pivot(hand, 0, -0.035, 0.032);
  (rig.handProps ??= []).push(prop);
  return prop;
}

export function addRod(rig, handlePaint = rig.trim, backZ = -rig.shape.depth - 0.041, linePaint = rig.dark) {
  const { backSocket } = rig;
  const dark = linePaint;
  backSocket.position.z = backZ;
  const rod = pivot(backSocket);
  const handle = spool(rod, handlePaint, 0.037, 0.04, 0.25, 0, 0.058, 0, 5);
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

export function addHuntingProps(rig, showBow, wood = rig.trim, metal = rig.dark) {
  rig.bow = makeBow(wood, metal);
  rig.rifle = makeRifle(wood, metal);
  rig.stowsBow = showBow;
  rig.backSocket.add(rig.bow);
  rig.handSocket.add(rig.rifle);
}

export function makeFigure(kind, colors, extra = null) {
  const [waist, chest, chestHeight, width, depth, neck, headWidth, headHeight, headDepth, pace] = proportions[kind];
  const sleeve = 0.171;
  const shape = {
    waist, chest, chestHeight, width, depth, neck, pace, sleeve,
    shoeY: waist - 0.092,
    shoulder: width * 0.91, stance: width * 0.45, armWidth: Math.min(width * 0.32, 0.095),
    face: [headWidth, headHeight, headDepth], stride: 0.385, bounce: 0.028, lean: 0.026,
    armRest: [-0.28, 0.28], armPitch: [0.02, 0.02], elbow: [-0.14, -0.18], swing: [0.92, 0.92],
    ...extra,
  };
  return figure(shape, colors);
}

export function person(kind, colors, style, extra = null) {
  const rig = makeFigure(kind, colors, extra);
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

function stretchArm({ upperMesh, foreMesh, fore, hand, stretch }, shape, scale) {
  const { sleeve, reachRatio = .75 } = shape;
  if (stretch) stretch(scale);
  else {
    upperMesh.position.y = -sleeve * 0.45 * scale;
    upperMesh.scale.y = sleeve * 0.72 * scale;
    foreMesh.position.y = -sleeve * 0.39 * scale;
    foreMesh.scale.y = sleeve * 0.74 * scale;
  }
  fore.position.y = -sleeve * scale;
  hand.position.y = -sleeve * reachRatio * scale;
}

// Solve two links toward a wrist target in torso space. The elbow guide picks the bend side.
function reach(rig, index, target, bendX, bendY, bendZ) {
  const part = rig.arms[index];
  const { arm, fore, hand } = part;
  const { sleeve, reachRatio = .75 } = rig.shape;
  aimDelta.copy(target).sub(arm.position);
  const reachDistance = aimDelta.length();
  const stretch = Math.max(1, reachDistance / (sleeve * (1 + reachRatio - .06)));
  stretchArm(part, rig.shape, stretch);
  hand.position.z = 0;
  const upper = sleeve * stretch;
  const lower = upper * reachRatio;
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

const previewSeat = new THREE.Vector3(0, 1.025, -0.27);

// Vehicle contacts are in the actor root's local coordinates, including model scale.
function ride(rig, t, vehicle) {
  const { root, shape, body, torso, head, legs, knees, shoes, arms } = rig;
  const pedal = t * TAU * 1.35;
  const { cos, sin, acos, atan2, hypot } = Math;
  const seat = vehicle?.seat ?? previewSeat;
  const isTruck = vehicle?.kind === "truck";
  const lengthScale = vehicle?.legScale ?? 1;
  body.position.set(seat.x, seat.y - shape.waist, seat.z);
  torso.rotation.set(isTruck ? 0.12 : 0.83, 0, vehicle ? 0 : 0.023 * sin(pedal));
  head.rotation.x = isTruck ? -0.1 : -0.76;
  for (let i = 0; i < 2; i++) {
    const side = i * 2 - 1;
    const leg = legs[i];
    const { arm } = arms[i];
    arm.position.z = isTruck ? 0.025 : 0.04;
    // The preview uses the existing bike, with grips at the end of its curved handlebar.
    if (vehicle) armTarget.copy(vehicle.grips[i]);
    else armTarget.set(side * 0.237, 1.154, 0.424);
    root.localToWorld(armTarget);
    torso.worldToLocal(armTarget);
    reach(rig, i, armTarget, side * 0.43, -1, -0.13);
    const foot = vehicle?.feet[i];
    const pedalY = foot?.y ?? 0.395 - side * 0.117 * sin(pedal);
    const pedalZ = foot?.z ?? -0.11 + side * 0.117 * cos(pedal);
    const rise = pedalY - seat.y + (rig.articulatedLegs ? 0.02 : vehicle ? shape.waist - shape.shoeY : 0.073);
    const forward = pedalZ - seat.z;
    const baseThigh = shape.thigh ?? 0.412, baseShin = shape.shin ?? 0.367;
    const fit = rig.articulatedLegs ? Math.max(.83, (hypot(rise, forward) + .014) / (baseThigh + baseShin)) : lengthScale;
    const thigh = baseThigh * fit;
    const shin = baseShin * fit;
    const distance = Math.min(thigh + shin - 0.003, Math.max(Math.abs(thigh - shin) + 0.003, hypot(rise, forward)));
    const triangle = (a, b, c) => acos(THREE.MathUtils.clamp((a * a + b * b - c * c) / (2 * a * b), -1, 1));
    const bend = Math.PI - triangle(thigh, shin, distance);
    leg.position.set(foot?.x ?? seat.x + side * 0.158, seat.y, seat.z);
    leg.rotation.x = atan2(-forward, -rise) - triangle(thigh, distance, shin);
    knees[i].position.y = -thigh;
    knees[i].rotation.x = bend;
    if (rig.articulatedLegs) rig.legArt[i].stretch(fit, fit);
    else {
      const shinMesh = knees[i].children[0];
      shinMesh.position.y = -shin * 0.48;
      shinMesh.scale.y = shin * 0.56;
    }
    knees[i].visible = true;
    knees[i].add(shoes[i]);
    shoes[i].position.set(0, -shin, 0.015);
    shoes[i].rotation.x = -leg.rotation.x - bend;
  }
}

const ANGLING = new Set(["charge", "cast", "wait", "bite", "reel", "catch", "harpoon"]);
const ACTIVITIES = new Set(["fish", "water", "paint", "nets", "watch", "hop", "hives", "carve"]);
const NO_POSE_OPTIONS = {};

function waterPose(rig, t, state, options) {
  const { torso, head, arms, legs, body } = rig;
  const [left, right] = arms;
  const { progress = 0, held = false, thrown = false } = options;
  // These are driven by the existing fishing clock, button hold, bite and flight flags.
  if (state === "charge" || state === "cast") {
    const charge = state === "charge";
    right.arm.rotation.set(charge ? -2.35 - progress * 0.53 : -2.71 + progress * 1.84, 0, 0.34);
    right.fore.rotation.x = -0.32;
    left.arm.rotation.set(-0.74, 0.12, -0.17);
    left.fore.rotation.x = -0.52;
    torso.rotation.x = charge ? 0.13 - progress * 0.12 : 0.15 - progress * 0.22;
    head.rotation.set(0.055, 0, 0);
    legs[0].rotation.x = charge ? 0.10 * progress : 0;
    legs[1].rotation.x = charge ? -0.125 * progress : 0;
    rig.handSocket.rotation.x = 1.59;
  } else if (state === "harpoon") {
    right.arm.rotation.set(thrown ? -1.36 : -2.89, 0, thrown ? 0.36 : 0.41);
    right.fore.rotation.x = thrown ? -0.23 : -0.85;
    left.arm.rotation.set(thrown ? -0.61 : -1.16, 0.14, -0.27);
    left.fore.rotation.x = thrown ? -0.5 : -0.43;
    torso.rotation.x = thrown ? 0.23 : -0.12;
    head.rotation.set(thrown ? 0.09 : 0.05, 0, 0);
    legs[0].rotation.x = thrown ? 0.34 : -0.27;
    legs[1].rotation.x = thrown ? -0.29 : 0.33;
  } else if (state === "catch") {
    left.arm.rotation.set(-2.87, 0, -0.22);
    right.arm.rotation.set(-2.52, 0, 0.35);
    right.fore.rotation.x = left.fore.rotation.x = -0.22;
    head.rotation.set(-0.19, 0, 0);
    const bounce = Math.abs(Math.sin(t * 7)) * 0.164;
    body.position.y += bounce;
    legs.forEach(leg => { leg.position.y += bounce; });
  } else {
    const reeling = state === "reel";
    const twitch = state === "bite" ? Math.sin(t * 45) * 0.08 : 0;
    right.arm.rotation.set((reeling ? -1.11 : -0.86) + twitch + (held ? Math.sin(t * 12) * 0.115 : 0), 0, 0.29);
    right.fore.rotation.x = reeling ? -0.56 : -0.45;
    left.arm.rotation.set(-0.98, 0.16, -0.15);
    left.fore.rotation.x = (reeling ? -1.02 : -0.94) + (held ? Math.sin(t * 16) * 0.45 : 0);
    torso.rotation.x = reeling ? -0.18 : 0.06;
    head.rotation.set(reeling ? 0.1 : 0.18, 0, 0);
    if (reeling) {
      legs[0].rotation.x = 0.23;
      legs[1].rotation.x = -0.31;
      if (held) body.position.y -= 0.02;
    }
  }
}

const activityPoses = {
  fish: t => ({ right: [-1.05 + Math.sin(t * 0.7) * 0.04, -0.5], left: [-0.90, -0.75], lean: 0.05 }),
  water: t => ({ left: [-0.80 + Math.sin(t * 0.6) * 0.18, -0.95], twist: Math.sin(t * 0.45) * 0.35 }),
  paint: t => ({ right: [-1.05 + Math.sin(t * 1.7) * 0.22, -0.55 + Math.sin(t * 2.3) * 0.2], look: Math.sin(t * 0.55) * 0.5 }),
  nets: t => ({ right: [-0.95, -1.10 + Math.sin(t * 3.1) * 0.28], left: [-0.95, -1.10 + Math.sin(t * 3.1 + 1.6) * 0.28], lean: 0.32 }),
  watch: t => ({ right: [-1.38, -1.60], left: [-1.38, -1.60], look: Math.sin(t * 0.38) * 0.85 }),
  hop: t => ({ right: [-0.5 + Math.sin(t * 4.5) * 0.5, -0.2], left: [-0.5 - Math.sin(t * 4.5) * 0.5, -0.2], hop: Math.abs(Math.sin(t * 4.5)) * 0.32 }),
  hives: t => ({ left: [-0.45, -1.05], right: [-0.68 + Math.sin(t * 1.8) * 0.14, -0.69], lean: 0.13 }),
  carve: t => ({ left: [-0.74, -1.0], right: [-0.9 + Math.sin(t * 2.7) * 0.13, -0.8], lean: 0.2 }),
};

function villagerActivity(rig, state, t, { weight = 1 } = NO_POSE_OPTIONS) {
  const { left, right, lean, twist, look, hop } = activityPoses[state](t);
  const { lerp } = THREE.MathUtils;
  for (const [i, pose] of [[0, left], [1, right]]) {
    if (!pose) continue;
    const { arm, fore } = rig.arms[i];
    arm.rotation.x = lerp(arm.rotation.x, pose[0], weight);
    fore.rotation.x = lerp(fore.rotation.x, pose[1], weight);
  }
  if (lean) rig.torso.rotation.x = lean * weight;
  if (twist) rig.torso.rotation.y += twist * weight;
  if (look) rig.head.rotation.y += look * weight;
  if (hop) {
    rig.body.position.y += hop * weight;
    rig.legs.forEach(leg => { leg.position.y += hop * weight; });
  }
}

/** Time is in seconds. Every pose resets its joint transforms before applying offsets. A style may hang a post-step on
 *  `rig.afterPose(rig, state)` (the hero's split skirt follows the legs when seated). */
export function animatePerson(rig, t, state = "idle", options = NO_POSE_OPTIONS) {
  poseFigure(rig, t, state, options);
  rig.afterPose?.(rig, state, t);
}

function poseFigure(rig, t, state, options) {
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
    stretchArm(arms[i], shape, 1);
    hand.position.z = shape.handZ ?? 0.022;
    const leg = legs[i];
    const shoe = shoes[i];
    const s = side * step;
    const pitch = s * stride;
    leg.rotation.set(pitch, 0, 0);
    leg.position.set(stanceFor(rig, i), shape.waist - shape.shoeY * (1 - Math.cos(pitch)) + Math.max(0, -s) * 0.087, shape.hipZ ?? 0);
    if (rig.articulatedLegs) {
      const bend = walking ? Math.max(0, -s) * 0.25 : 0;
      knees[i].position.y = -shape.thigh;
      knees[i].rotation.x = bend;
      shoe.position.set(0, -shape.shin, shape.footZ);
      shoe.rotation.x = -pitch * 0.76 - bend;
      rig.legArt[i].stretch(1, 1);
    } else {
      if (knees) {
        knees[i].visible = false;
        if (shoe.parent !== leg) leg.add(shoe);
      }
      shoe.position.set(0, -shape.shoeY, 0.037);
      shoe.rotation.x = -pitch * 0.76;
    }
    arm.rotation.set((shape.armPitch?.[i] ?? 0) - s * stride * shape.swing[i], 0, shape.armRest[i] + side * 0.025 * sway);
    fore.rotation.set(shape.elbow[i] - Math.max(0, s) * 0.17, 0, 0);
    hand.rotation.set(0, 0, 0);
  }

  const fishing = ANGLING.has(state);
  const activity = ACTIVITIES.has(state);
  const bowAim = state === "aim" && bow;
  const rifleAim = state === "aim-rifle" && rifle;
  rig.handSocket.rotation.x = 1.7;
  if (rod) {
    const holdRod = (fishing || (state === "fish" && (options.weight ?? 1) > 0.3)) && !options.stowRod;
    const socket = holdRod ? rig.handSocket : rig.backSocket;
    if (rod.parent !== socket) socket.add(rod);
    rod.visible = !bowAim && !rifleAim && !options.vehicle && (!rig.jobRod || holdRod);
  }
  if (bow) {
    const socket = bowAim ? arms[0].hand : rig.backSocket;
    if (bow.parent !== socket) socket.add(bow);
    bow.visible = Boolean(bowAim || (rig.stowsBow && !rifleAim));
    bow.position.set(0, bowAim ? 0 : 0.34, 0);
    bow.rotation.set(0, 0, 0);
    bow.scale.z = 1;
    bow.scale.x = bow.scale.y = bow.userData.long ? 1.22 : 1; // the longbow: the same bow, drawn taller
    if (!bowAim) setBowDraw(bow, 0);
  }
  if (rifle) rifle.visible = Boolean(rifleAim);
  if (rig.carry && !rig.carryAlways) rig.carry.visible = state === "carry";
  if (rig.cane) rig.cane.visible = !fishing && state !== "fish";
  if (rig.stool) rig.stool.visible = state === "sit";
  for (const prop of rig.handProps ?? []) prop.visible = state !== "carry" && !fishing && !bowAim && !rifleAim && !(prop === rig.cane && state === "fish");
  if (activity) {
    villagerActivity(rig, state, t, options);
    if (state === "fish") rig.handSocket.rotation.x = 2.8;
    return;
  }
  if (fishing && options.game) {
    waterPose(rig, t, state, options);
    return;
  }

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
        if (rig.articulatedLegs) knees[i].rotation.x = 0.67;
        arms[i].arm.rotation.x = -0.48;
        arms[i].fore.rotation.x = -0.33;
      }
      break;
    case "carry":
      torso.rotation.x = 0.063;
      for (const [i, { arm, fore }] of arms.entries()) {
        // Reach out and slightly in so both hands hold the crate's ends.
        arm.rotation.set(-1.2, 0, -(i * 2 - 1) * 0.1);
        fore.rotation.x = -0.1;
      }
      break;
    case "ride":
      if (knees) ride(rig, t, options.vehicle);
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
    case "sad":
      arms[0].arm.rotation.x = 0.15;
      arms[1].arm.rotation.x = -0.4;
      head.rotation.set(0.4, 0, 0);
      torso.rotation.x = 0.12;
      break;
    case "aim":
    case "aim-rifle":
      if (bowAim || rifleAim) aim(rig, t, Boolean(rifleAim));
      break;
    default:
      break;
  }
}

const compactPaint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
const heroPaint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true, side: THREE.DoubleSide });
const localMatrix = new THREE.Matrix4(), localInverse = new THREE.Matrix4();
const localNormal = new THREE.Matrix3(), vertex = new THREE.Vector3();

function buildPersonMesh(rig, stationary, shadowlessParts = null) {
  const { root, shoes, knees, rod, heldFish, carry, stool, bow, rifle, band, handProps } = rig;
  const oldRideLegs = knees && !rig.articulatedLegs;
  const movingParts = new Set([rod, heldFish, rig.carryAlways ? null : carry, stool, bow, rifle, band,
    ...(handProps ?? []), ...(oldRideLegs ? [...knees, ...shoes] : []), ...(rig.unbatched ?? [])]);
  const sources = [];
  const bones = [];
  const bindInverses = [];
  const points = [], normals = [], colors = [], indices = [], boneIds = [], weights = [];
  root.updateMatrixWorld(true);
  localInverse.copy(root.matrixWorld).invert();
  function visit(o) {
    if (o !== root && (!o.visible || (!stationary && movingParts.has(o)))) return;
    if (!o.isMesh) {
      for (const child of o.children) visit(child);
      return;
    }
    const { geometry, material } = o;
    const P = geometry.attributes.position, N = geometry.attributes.normal;
    const index = geometry.index;
    const own = material.vertexColors ? geometry.attributes.color : null; // painted meshes (hero hair and hats) keep their shading
    const start = points.length / 3;
    const boneId = bones.length;
    localMatrix.multiplyMatrices(localInverse, o.matrixWorld);
    localNormal.getNormalMatrix(localMatrix);
    if (!stationary) {
      const bone = new THREE.Bone();
      bone.matrixWorld.copy(localMatrix);
      bones.push(bone);
      bindInverses.push(localMatrix.clone().invert());
      sources.push(o);
    }
    for (let i = 0; i < P.count; i++) {
      vertex.fromBufferAttribute(P, i).applyMatrix4(localMatrix);
      points.push(vertex.x, vertex.y, vertex.z);
      vertex.fromBufferAttribute(N, i).applyMatrix3(localNormal).normalize();
      normals.push(vertex.x, vertex.y, vertex.z);
      if (own) colors.push(own.getX(i) * material.color.r, own.getY(i) * material.color.g, own.getZ(i) * material.color.b);
      else colors.push(material.color.r, material.color.g, material.color.b);
      if (!stationary) {
        boneIds.push(boneId, 0, 0, 0);
        weights.push(1, 0, 0, 0);
      }
    }
    for (let i = 0; i < (index?.count ?? P.count); i++) indices.push(start + (index ? index.getX(i) : i));
  }
  if (shadowlessParts) {
    for (const part of shadowlessParts) visit(part);
  } else {
    visit(root);
  }
  const buffer = new THREE.BufferGeometry();
  buffer.setIndex(indices);
  buffer.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  buffer.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  buffer.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  if (stationary) {
    buffer.computeBoundingSphere();
    const model = new THREE.Mesh(buffer, compactPaint);
    model.name = "Distant villager";
    model.castShadow = true;
    model.scale.copy(root.scale);
    model.visible = false;
    return model;
  }
  buffer.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(boneIds, 4));
  buffer.setAttribute("skinWeight", new THREE.Float32BufferAttribute(weights, 4));
  const skin = new THREE.SkinnedMesh(buffer, rig.articulatedLegs ? heroPaint : compactPaint);
  skin.name = rig.articulatedLegs ? "Player skin" : "Villager skin";
  skin.bindMode = THREE.DetachedBindMode;
  skin.bind(new THREE.Skeleton(bones, bindInverses), new THREE.Matrix4());
  skin.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.89, 0), 1.33);
  skin.castShadow = !shadowlessParts;
  for (const source of sources) source.visible = false;
  root.add(skin);
  if (rig.skinDriver) {
    rig.skinDriver.sources.push(...sources);
    rig.skinDriver.bones.push(...bones);
  } else {
    rig.skinDriver = { sources, bones };
  }
  return skin;
}

/** One color-baked geometry for the distant idle pose, preserving the original soft normals. */
export function freezePerson(rig) {
  return buildPersonMesh(rig, true);
}

/** Keep the actual pose hierarchy and dynamic sockets. Draw the animated body in one skin batch. */
export function batchPerson(rig) {
  buildPersonMesh(rig, false);
  return rig;
}

/** Batch the cyclist's visible shins and shoes after posing them on the pedals. */
export function batchCyclistLegs(rig) {
  if (rig.articulatedLegs) return; // the creator's legs are part of the body batch already
  const parts = rig.knees.flatMap(knee => knee.children.filter(child => child.isMesh));
  for (const shoe of rig.shoes) parts.push(...shoe.children);
  buildPersonMesh(rig, false, parts);
}

export function syncPerson(rig) {
  const { root, skinDriver } = rig;
  if (!skinDriver) return;
  root.updateMatrixWorld(true);
  localInverse.copy(root.matrixWorld).invert();
  const { sources, bones } = skinDriver;
  for (let i = 0; i < bones.length; i++) bones[i].matrixWorld.multiplyMatrices(localInverse, sources[i].matrixWorld);
}
