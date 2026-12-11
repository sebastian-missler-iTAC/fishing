import {
  THREE, finish, faceted, pivot, mesh, egg, cord, sphere, oval, accessory, boot, small, detail,
} from "./softKit.js";
import { makeMallard, makeGreylagGoose } from "./game.js";

const MAMMAL = ["idle", "walk", "run", "graze", "alert", "sleep"];
const BEAR = [...MAMMAL, "wounded", "rear", "swipe"];
const BIRD = ["idle", "walk", "peck", "takeoff", "fly", "glide", "land"];
const WATER_BIRD = [...BIRD, "swim"];
const FLIGHT = ["idle", "takeoff", "fly", "glide", "land"];
const TWO_PI = Math.PI * 2;
const SMALL_WILDLIFE_SCALE = 1.4;
const rockFace = new THREE.IcosahedronGeometry(1, 0);
const pad = new THREE.CylinderGeometry(1, 1, 1, 6);
const taper = new THREE.CylinderGeometry(0.27, 1, 1, 6);
const roll = new THREE.CylinderGeometry(0.79, 1, 1, 7);
const ring = new THREE.RingGeometry(0.82, 1, 18);
const wingShape = new THREE.SphereGeometry(1, 6, 3);

function feature(parent, material, shape, center, size, angle = 0) {
  const part = egg(parent, material, shape, ...center, ...size);
  part.rotation.z = angle;
  return part;
}

function eye(parent, material, x, y, z, size) {
  const bead = egg(parent, material, detail, x, y, z, size * 0.9, size, size * 0.76);
  bead.castShadow = false;
}

function stand(group, states, update, scale = 1) {
  group.scale.setScalar(scale);
  group.userData.states = states;
  group.update = update;
  group.update(0, 0, states[0]);
  return group;
}

// hump = how much the shoulder rises (the original soft bear is 0.19, a black bear hardly has one, a brown bear a big one).
function bearBody(hump = 0.19) {
  const geometry = new THREE.SphereGeometry(1, 24, 8);
  const position = geometry.attributes.position;
  const normals = geometry.attributes.normal;
  const normal = new THREE.Vector3();
  // Preserve the rolling shoulder of the original bear with one smooth coat.
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const offset = (z - 0.39) / 0.55;
    const bulge = Math.exp(-offset * offset);
    const slope = -2 * offset * bulge / 0.55;
    const width = 1 + 0.08 * bulge * hump / 0.19;
    const height = 1 + hump * bulge;
    const lift = 0.13 * hump / 0.19;
    position.setXYZ(i, x * width, y * height + lift * bulge, z);
    normal.set(x / width, y / height,
      z - (x * x / width * 0.08 * hump / 0.19 + y / height * (y * hump + lift)) * slope).normalize();
    normals.setXYZ(i, normal.x, normal.y, normal.z);
  }
  return geometry;
}

const blackBearGeometry = bearBody(0.05), brownBearGeometry = bearBody(0.36);

function animateMammal(rig, t, state) {
  const { motion, body, head, legs, tail, ears, spec } = rig;
  const walking = ["walk", "run", "follow", "wounded"].includes(state);
  const running = state === "run";
  const asleep = state === "sleep" || state === "rest";
  const grazing = state === "graze";
  const alert = state === "alert";
  const sitting = state === "sit";
  const stretching = state === "stretch";
  const climbing = state === "climb";
  const swimming = state === "swim";
  const floating = state === "float";
  const beat = t * (running ? 1.65 : state === "wounded" ? 0.72 : 1) * (spec.pace || 1.65) * TWO_PI;
  const pulse = Math.sin(beat);
  const breath = Math.sin(t * 2.2);
  const stride = walking || climbing ? pulse : 0;
  const limping = state === "wounded";
  const rearing = state === "rear" || state === "swipe";
  const hip = spec.hip;
  const restHeight = asleep ? -hip * 0.48 : sitting ? -hip * 0.28 : 0;
  const gaitLift = Math.abs(stride) * hip * (running ? 0.17 : 0.074);
  motion.position.set(0, restHeight + gaitLift, 0);
  motion.rotation.set(0, 0, 0);
  body.position.set(0, breath * hip * 0.022, stretching ? hip * 0.14 : 0);
  body.rotation.set(sitting ? -0.37 : stretching ? 0.17 : 0.045 * stride, 0.043 * stride, 0.048 * stride);
  body.scale.set(1, stretching ? 0.91 : 1, stretching ? 1.12 : 1);
  const idle = state === "idle" || sitting;
  const glance = idle ? Math.sin(t * 0.9) * 0.15 : 0;
  head.rotation.set(grazing ? 0.65 + 0.1 * breath : limping ? 0.5 + 0.06 * breath : alert ? -0.24 : asleep ? 0.15 : 0.045 * breath - 0.038 * stride,
    alert ? 0.24 * breath : 0.078 * breath + glance, -0.05 * breath);
  head.position.y = spec.headAt[0] + (grazing ? -hip * 0.24 : alert ? hip * 0.09 : 0);
  for (const [ear, side, tilt] of ears) {
    const flick = idle ? Math.max(0, Math.sin(t * 1.4 + side * 0.61)) ** 14 * 0.16 : 0;
    ear.rotation.z = side * (tilt + (alert ? -0.12 : asleep ? 0.25 : 0.03 * breath + flick));
  }
  tail.rotation.set(asleep ? 0.15 : 0.05 * breath,
    (state === "wag" || spec.follow && walking ? 0.62 : asleep ? 0.045 : 0.18) * Math.sin(t * (state === "wag" ? 11 : 4)), 0);
  for (const { limb, paw, diagonal, near } of legs) {
    const swing = running && hip < 0.29 ? Math.sin(beat + near * 0.74 + diagonal * 0.20) : diagonal * stride;
    limb.rotation.x = asleep ? near * 0.98 : sitting ? Math.min(0, near) * -0.92 : stretching ? near * 0.43
      : swing * (running ? 0.65 : 0.31);
    const lift = Math.max(0, -swing) * hip * 0.23;
    limb.position.y = hip - (hip - spec.paw[1]) * (1 - Math.cos(limb.rotation.x)) + lift - gaitLift;
    paw.rotation.x = asleep ? 0 : -limb.rotation.x;
  }
  if (limping) { // a hurt animal: slow, heavy steps, one front paw barely touching the ground
    body.rotation.z += 0.07 * stride;
    for (const { limb, near, diagonal } of legs) if (near > 0 && diagonal > 0) limb.rotation.x *= 0.3;
  }
  if (rearing) { // up on the hind legs (a bear's warning and swipe); the hips stay over the hind paws
    const lean = -1.05, swipe = state === "swipe", beat = Math.sin(t * 11);
    motion.rotation.x = lean;
    motion.position.set(0, hip * 1.18, spec.barrel[3] * 0.9);
    body.rotation.set(0.06 * breath, 0, swipe ? 0.12 * beat : 0);
    head.rotation.x = 0.55 + 0.05 * breath;
    head.rotation.y = swipe ? 0.18 * beat : 0.12 * breath;
    for (const { limb, paw, near, diagonal } of legs) {
      const world = near < 0 ? 0 : swipe ? -0.7 - 0.8 * Math.max(0, diagonal > 0 ? beat : -beat) : -0.55 - 0.1 * breath; // hind legs vertical, forelegs reaching
      limb.rotation.x = world - lean;
      limb.position.y = hip;
      paw.rotation.x = -limb.rotation.x;
    }
  }
  if (climbing) {
    motion.rotation.x = -1.32;
    motion.position.y = hip * 1.3 + (1 - Math.cos(t * 1.42)) * hip * 2.7;
  }
  if (swimming || floating) {
    motion.position.y = -hip * (floating ? 0.5 : 0.64) + breath * hip * 0.05;
    motion.rotation.z = floating ? Math.PI - 0.12 * breath : 0.075 * breath;
    if (floating) motion.position.y += spec.barrel[0] * 1.57;
    for (const { limb, diagonal } of legs) limb.rotation.x = 0.9 * diagonal * Math.sin(t * 9);
    tail.rotation.y = Math.sin(t * 5.2) * 0.33;
  }
}

function mammal(spec, decorate) {
  const paint = spec.paints.map(faceted);
  const [coat, marking, dark] = paint;
  const group = new THREE.Group();
  const motion = pivot(group);
  const body = pivot(motion);
  const { hip, barrel, headAt, muzzle, ear, stance, wheelbase, paw } = spec;
  const torso = pivot(body, 0, barrel[0], 0);
  feature(torso, coat, spec.hull || boot, [0, 0, 0], barrel.slice(1));
  const head = pivot(body, 0, ...headAt);
  feature(head, coat, spec.skull || boot, [0, 0, 0], spec.face);
  const tail = pivot(body, 0, barrel[0] - barrel[2] * 0.12, -barrel[3] * 0.86);
  const ears = [];
  for (const side of [-1, 1]) {
    const pin = pivot(head, side * ear.x, ear.y, ear.z);
    const tilt = ear.tilt || 0;
    feature(pin, ear.marked ? marking : coat, ear.geometry || detail, [0, ear.rise || 0, 0], ear.size);
    ears.push([pin, side, tilt]);
    eye(head, dark, side * spec.eyes[0], ...spec.eyes.slice(1));
  }
  if (muzzle) {
    feature(head, marking, spec.muzzleGeometry || detail, [0, muzzle[0], muzzle[1]], muzzle.slice(2));
    if (spec.nose) feature(head, dark, detail, [0, spec.nose[0], spec.nose[1]], spec.nose.slice(2));
  }
  const legs = [];
  for (const near of [-1, 1]) {
    for (const side of [-1, 1]) {
      const limb = pivot(motion, side * stance, hip, near * wheelbase);
      feature(limb, spec.socks && !spec.pawTipsOnly ? marking : coat, spec.limbGeometry || detail,
        [0, -hip * 0.32, 0], [paw[0] * 0.86, hip * 0.63, paw[2] * 0.65]);
      const foot = pivot(limb, 0, -hip + paw[1], paw[2] * 0.25);
      feature(foot, spec.socks ? marking : coat, spec.limbGeometry || detail, [0, 0, 0], paw);
      legs.push({ limb, paw: foot, diagonal: side * near, near });
    }
  }
  const rig = { motion, body, torso, head, tail, ears, legs, spec, paint };
  decorate(rig);
  return stand(group, spec.states || MAMMAL, (_dt, t, state) => animateMammal(rig, t, state), spec.scale);
}

/**
 * Bears. The brown bear is bigger, with the high shoulder hump, a wide face, small ears and lighter tips along the
 * back; the black bear is near-black with a plain back, a straight tan muzzle and big round ears. The hunt scales them
 * (models/wild.js) and their hit ellipses are fitted to that.
 */
function bearModel(brown, paints = brown ? ["espresso", "biscuit", "bark"] : ["soot", "wheat", "charcoal"]) {
  return mammal({
    paints,
    hull: brown ? brownBearGeometry : blackBearGeometry, skull: sphere,
    barrel: [0.75, 0.39, 0.359, 0.67], headAt: brown ? [0.98, 0.5] : [0.94, 0.5], face: brown ? [0.34, 0.3, 0.31] : [0.31, 0.29, 0.321],
    ear: brown ? { x: 0.2, y: 0.235, z: -0.05, tilt: 0.21, size: [0.098, 0.105, 0.06], geometry: boot }
      : { x: 0.222, y: 0.245, z: -0.04, tilt: 0.16, size: [0.152, 0.152, 0.088], geometry: sphere },
    eyes: [0.123, 0.045, 0.296, 0.036], muzzle: brown ? [-0.1, 0.241, 0.185, 0.139, 0.15] : [-0.095, 0.251, 0.194, 0.139, 0.155],
    muzzleGeometry: accessory, nose: [-0.043, 0.398, 0.071, 0.048, 0.035], limbGeometry: small,
    hip: 0.55, stance: 0.232, wheelbase: 0.35, paw: [0.166, 0.113, 0.202], pace: 1.28, states: BEAR,
  }, ({ head, ears, tail, torso, paint: [coat, muzzle, dark] }) => {
    for (const [ear] of ears) feature(ear, muzzle, detail, [0, 0.007, 0.057], [0.073, 0.081, 0.024]);
    cord(head, dark, [[-0.041, -0.127, 0.396], [0, -0.141, 0.397], [0.043, -0.127, 0.396]], 0.007, 4).castShadow = false;
    feature(tail, coat, small, [0, 0.04, -0.092], [0.13, 0.116, 0.16]);
    if (!brown) return;
    // Lighter tips: a frosting over the hump and the shoulders.
    const tips = finish("wheat");
    feature(torso, tips, small, [0, 0.495, 0.25], [0.2, 0.075, 0.3]);
    feature(torso, tips, small, [0.19, 0.33, 0.2], [0.09, 0.15, 0.3]);
    feature(torso, tips, small, [-0.19, 0.33, 0.2], [0.09, 0.15, 0.3]);
  });
}

export const makeBlackBear = () => bearModel(false);
export const makeBrownBear = () => bearModel(true);
/** The Old Mine's cave bear: the brown bear's hump and wide face in the pale grey-brown coat of an animal that lives in the dark. */
export const makeCaveBear = () => bearModel(true, ["slate", "fog", "charcoal"]);
// Building blocks for the cave species in wild.js.
export { mammal, bird, feature, eye, MAMMAL, BIRD };

export function makeSquirrel() {
  return mammal({
    scale: SMALL_WILDLIFE_SCALE,
    paints: ["russet", "cream", "bark"], barrel: [0.19, 0.109, 0.113, 0.167],
    headAt: [0.26, 0.107], face: [0.094, 0.093, 0.088],
    ear: { x: 0.057, y: 0.069, z: -0.021, tilt: 0.29, size: [0.029, 0.049, 0.026] },
    eyes: [0.044, 0.014, 0.079, 0.018], muzzle: [-0.029, 0.076, 0.062, 0.038, 0.039],
    nose: [-0.016, 0.111, 0.018, 0.013, 0.012], hip: 0.151,
    stance: 0.067, wheelbase: 0.093, paw: [0.035, 0.037, 0.042], pace: 2.85, states: [...MAMMAL, "climb"],
  }, ({ tail, paint: [coat] }) => {
    feature(tail, coat, small, [0, 0.107, -0.082], [0.068, 0.175, 0.071]).rotation.x = -0.54;
    feature(tail, coat, small, [0, 0.239, -0.088], [0.061, 0.121, 0.065]).rotation.x = 0.53;
  });
}

export function makeHedgehog() {
  return mammal({
    scale: SMALL_WILDLIFE_SCALE,
    paints: ["biscuit", "espresso", "bark"], barrel: [0.137, 0.123, 0.103, 0.164],
    headAt: [0.122, 0.112], face: [0.079, 0.067, 0.09],
    ear: { x: 0.057, y: 0.044, z: 0, tilt: 0.35, size: [0.022, 0.026, 0.019] },
    eyes: [0.041, 0.014, 0.065, 0.015], nose: [-0.025, 0.095, 0.016, 0.012, 0.013],
    muzzle: [-0.021, 0.047, 0.053, 0.042, 0.063],
    hip: 0.081, stance: 0.065, wheelbase: 0.088, paw: [0.029, 0.023, 0.039], pace: 2.3,
  }, ({ body, paint: [, shell] }) => {
    feature(body, shell, boot, [0, 0.179, -0.02], [0.132, 0.112, 0.166]);
    for (const [x, y, z] of [[-0.076, 0.243, -0.074], [0.058, 0.248, -0.083], [0, 0.274, 0.03]]) {
      feature(body, shell, rockFace, [x, y, z], [0.044, 0.035, 0.05]);
    }
  });
}

export function makeBadger() {
  return mammal({
    paints: ["slate", "cream", "charcoal"], hull: oval, skull: accessory,
    barrel: [0.266, 0.197, 0.168, 0.339], headAt: [0.267, 0.255], face: [0.141, 0.116, 0.156],
    ear: { x: 0.1, y: 0.08, z: -0.064, tilt: 0.36, size: [0.046, 0.05, 0.028] },
    eyes: [0.076, 0.02, 0.125, 0.021], muzzle: [-0.026, 0.145, 0.094, 0.077, 0.111],
    muzzleGeometry: small, nose: [-0.025, 0.242, 0.034, 0.027, 0.025], socks: true,
    hip: 0.168, stance: 0.11, wheelbase: 0.197, paw: [0.05, 0.042, 0.071], pace: 1.51,
  }, ({ head, tail, paint: [coat, white, charcoal] }) => {
    feature(head, white, small, [0, 0.042, 0.08], [0.087, 0.076, 0.079]);
    for (const side of [-1, 1]) {
      feature(head, charcoal, small, [side * 0.082, 0.061, 0.078],
        [0.036, 0.076, 0.078], -side * 0.45).rotation.x = -0.38;
    }
    feature(tail, coat, small, [0, -0.023, -0.065], [0.056, 0.044, 0.105]).rotation.x = 0.35;
  });
}

export function makeMarmot() {
  return mammal({
    paints: ["chestnut", "biscuit", "bark"], barrel: [0.205, 0.137, 0.147, 0.191],
    headAt: [0.274, 0.145], face: [0.109, 0.102, 0.109],
    ear: { x: 0.071, y: 0.071, z: -0.048, tilt: 0.32, size: [0.028, 0.032, 0.031] },
    eyes: [0.051, 0.021, 0.093, 0.016], muzzle: [-0.031, 0.096, 0.071, 0.052, 0.058],
    nose: [-0.025, 0.145, 0.022, 0.017, 0.016],
    hip: 0.129, stance: 0.078, wheelbase: 0.107, paw: [0.041, 0.038, 0.045], pace: 1.7,
    states: [...MAMMAL, "sit"],
  }, ({ torso, tail, paint: [coat, bib] }) => {
    feature(torso, bib, detail, [0, 0.008, 0.126], [0.089, 0.115, 0.079]);
    feature(tail, coat, small, [0, -0.032, -0.084], [0.068, 0.053, 0.091]);
  });
}

export function makeOtter() {
  return mammal({
    paints: ["espresso", "biscuit", "bark"], hull: oval, skull: accessory,
    barrel: [0.219, 0.151, 0.119, 0.332], headAt: [0.284, 0.239], face: [0.122, 0.107, 0.127],
    ear: { x: 0.095, y: 0.074, z: -0.053, tilt: 0.26, size: [0.033, 0.036, 0.027] },
    eyes: [0.056, 0.018, 0.113, 0.02], muzzle: [-0.034, 0.111, 0.082, 0.066, 0.078],
    muzzleGeometry: small, nose: [-0.015, 0.179, 0.027, 0.022, 0.019],
    hip: 0.15, stance: 0.092, wheelbase: 0.192, paw: [0.051, 0.035, 0.059], pace: 2.2,
    states: [...MAMMAL, "swim", "float"],
  }, ({ torso, tail, paint: [coat, bib] }) => {
    feature(torso, bib, small, [0, -0.056, 0.057], [0.108, 0.076, 0.228]);
    feature(tail, coat, accessory, [0, -0.032, -0.187], [0.069, 0.05, 0.254]).rotation.x = -0.11;
  });
}

export function makeBeaver() {
  return mammal({
    paints: ["chestnut", "wheat", "bark"], hull: accessory,
    barrel: [0.253, 0.189, 0.158, 0.269], headAt: [0.329, 0.171], face: [0.133, 0.116, 0.139],
    ear: { x: 0.089, y: 0.09, z: -0.055, tilt: 0.31, size: [0.033, 0.043, 0.034] },
    eyes: [0.061, 0.02, 0.125, 0.022], muzzle: [-0.04, 0.117, 0.105, 0.063, 0.083],
    muzzleGeometry: small, nose: [-0.019, 0.181, 0.038, 0.025, 0.026],
    hip: 0.149, stance: 0.103, wheelbase: 0.149, paw: [0.053, 0.043, 0.063], pace: 1.51,
    states: [...MAMMAL, "swim"],
  }, ({ head, tail, paint: [, teeth, dark] }) => {
    for (const side of [-1, 1]) feature(head, teeth, pad, [side * 0.017, -0.085, 0.184], [0.017, 0.045, 0.018]);
    feature(tail, dark, boot, [0, -0.074, -0.16], [0.101, 0.035, 0.238]).rotation.x = -0.19;
  });
}

export function makeCat() {
  return mammal({
    paints: ["russet", "cream", "espresso"], hull: oval, skull: oval,
    barrel: [0.35, 0.132, 0.151, 0.259], headAt: [0.433, 0.195], face: [0.143, 0.13, 0.124],
    ear: { x: 0.089, y: 0.107, z: -0.021, rise: 0.031, tilt: -0.18, size: [0.047, 0.078, 0.044], geometry: taper },
    eyes: [0.06, 0.019, 0.113, 0.022], muzzle: [-0.043, 0.099, 0.085, 0.056, 0.052],
    muzzleGeometry: small, nose: [-0.029, 0.143, 0.023, 0.016, 0.013], socks: true, pawTipsOnly: true,
    hip: 0.249, stance: 0.085, wheelbase: 0.141, paw: [0.046, 0.052, 0.056], pace: 2.13,
    states: [...MAMMAL, "sit", "stretch"],
  }, ({ head, tail, torso, ears, paint: [coat, white, dark] }) => {
    for (const [pin] of ears) feature(pin, white, detail, [0, 0.034, 0.025], [0.025, 0.052, 0.02]);
    cord(tail, coat, [[0, 0, 0], [0, 0.09, -0.152], [0.075, 0.262, -0.219],
      [0.14, 0.319, -0.181], [0.177, 0.305, -0.113]], 0.035, 12, 6);
    feature(tail, coat, detail, [0.177, 0.305, -0.113], [0.034, 0.032, 0.038]);
    for (const side of [-1, 1]) {
      feature(head, dark, small, [side * 0.038, 0.084, 0.09], [0.012, 0.035, 0.012], -side * 0.21).rotation.x = -0.53;
      feature(torso, dark, small, [side * 0.10, 0.085, -0.08], [0.011, 0.042, 0.020], -side * 0.43);
    }
  });
}

export function makeDog() {
  return mammal({
    paints: ["biscuit", "cream", "espresso"], hull: oval, skull: oval,
    barrel: [0.406, 0.178, 0.187, 0.327], headAt: [0.479, 0.236], face: [0.155, 0.144, 0.146],
    ear: { x: 0.12, y: 0.071, z: -0.026, rise: -0.067, tilt: -0.24, size: [0.053, 0.106, 0.06], geometry: small },
    eyes: [0.065, 0.02, 0.127, 0.024], muzzle: [-0.051, 0.133, 0.097, 0.071, 0.095],
    muzzleGeometry: small, nose: [-0.036, 0.215, 0.046, 0.027, 0.029], socks: true,
    hip: 0.298, stance: 0.119, wheelbase: 0.188, paw: [0.055, 0.058, 0.072], pace: 2.07,
    states: [...MAMMAL, "sit", "follow", "wag"], follow: true,
  }, ({ head, tail, paint: [coat, cream, dark] }) => {
    feature(head, cream, detail, [0, 0.085, 0.101], [0.042, 0.048, 0.041]);
    cord(head, dark, [[-0.045, -0.091, 0.2], [0, -0.109, 0.211], [0.045, -0.091, 0.2]], 0.005, 3);
    feature(tail, coat, small, [0, 0.138, -0.091], [0.044, 0.156, 0.047]).rotation.x = -0.56;
  });
}

export function makeSheep() {
  return mammal({
    paints: ["cream", "sage", "espresso"], hull: sphere, skull: accessory,
    barrel: [0.486, 0.242, 0.261, 0.381], headAt: [0.567, 0.305], face: [0.135, 0.153, 0.157],
    ear: { x: 0.121, y: 0.052, z: -0.014, tilt: -0.78, size: [0.038, 0.087, 0.051], geometry: small, marked: true },
    eyes: [0.063, -0.01, 0.13, 0.021], muzzle: [-0.043, 0.102, 0.084, 0.074, 0.089],
    muzzleGeometry: small, nose: [-0.048, 0.174, 0.034, 0.024, 0.022], socks: true,
    hip: 0.319, stance: 0.139, wheelbase: 0.213, paw: [0.054, 0.06, 0.067], pace: 1.43,
  }, ({ torso, tail, head, paint: [wool] }) => {
    for (const [x, y, z] of [[-0.139, 0.145, 0.018], [0.139, 0.147, 0.017], [0, 0.201, 0.137],
      [0, 0.203, -0.134], [-0.129, 0.082, -0.168], [0.128, 0.081, -0.162]]) {
      feature(torso, wool, small, [x, y, z], [0.135, 0.102, 0.139]);
    }
    feature(head, wool, small, [0, 0.121, 0.027], [0.121, 0.073, 0.129]);
    feature(tail, wool, small, [0, -0.021, -0.087], [0.066, 0.061, 0.119]);
  });
}

export function makeCow() {
  return mammal({
    paints: ["cream", "chestnut", "espresso"], hull: sphere, skull: oval,
    barrel: [0.683, 0.326, 0.312, 0.602], headAt: [0.738, 0.45], face: [0.209, 0.224, 0.205],
    ear: { x: 0.173, y: 0.117, z: -0.038, tilt: -0.99, size: [0.063, 0.115, 0.055], geometry: small, marked: true },
    eyes: [0.102, 0.03, 0.179, 0.033], muzzle: [-0.098, 0.177, 0.177, 0.111, 0.143],
    muzzleGeometry: boot, socks: true,
    hip: 0.486, stance: 0.202, wheelbase: 0.351, paw: [0.084, 0.073, 0.089], pace: 1.07,
    limbGeometry: small,
  }, ({ torso, head, tail, paint: [cream, spots, dark] }) => {
    for (const side of [-1, 1]) {
      feature(head, dark, detail, [side * 0.069, -0.076, 0.299], [0.025, 0.019, 0.015]);
      feature(head, cream, taper, [side * 0.12, 0.21, -0.064], [0.054, 0.135, 0.054], -side * 0.34);
      feature(torso, spots, small, [side * 0.251, 0.106, -side * 0.16], [0.078, 0.153, 0.19], side * 0.25);
    }
    cord(tail, spots, [[0, 0, 0], [0, -0.12, -0.12], [0.014, -0.265, -0.16], [0.059, -0.338, -0.147]], 0.024, 5);
    feature(tail, dark, detail, [0.06, -0.348, -0.143], [0.05, 0.08, 0.046], 0.36);
  });
}

function bird(spec, decorate) {
  let flight = spec.world === "gull" ? 1 : 0;
  const group = new THREE.Group();
  const body = pivot(group);
  const [coat, accents, dark] = spec.paints.map(faceted);
  const { breast, headAt, face, eyes, bill, shin, stance } = spec;
  feature(body, coat, spec.hull || boot, [0, breast[0], 0], breast.slice(1)).rotation.x = spec.tilt || 0;
  // Countershading: a pale underside and a darker saddle make the small silhouettes read from the game's high camera.
  const [bx, by, bz, bw] = [breast[0], breast[1], breast[2], breast[3]];
  if (spec.belly) feature(body, faceted(spec.belly), boot, [0, bx - bz * 0.36, bw * 0.06], [by * 0.97, bz * 0.74, bw * 0.95]).rotation.x = spec.tilt || 0;
  if (spec.mantle) feature(body, faceted(spec.mantle), boot, [0, bx + bz * 0.3, -bw * 0.1], [by * 0.99, bz * 0.72, bw * 0.97]).rotation.x = spec.tilt || 0;
  const head = pivot(body, 0, ...headAt);
  feature(head, spec.cap || coat, spec.skull || small, [0, 0, 0], face);
  const beak = feature(head, spec.billDark ? dark : accents, spec.needle ? taper : detail,
    [0, bill[0], bill[1]], bill.slice(2));
  if (spec.needle) beak.rotation.x = Math.PI / 2;
  for (const side of [-1, 1]) eye(head, dark, side * eyes[0], ...eyes.slice(1));
  if (spec.neck) {
    feature(body, coat, small, [0, spec.neck[0], spec.neck[1]],
      spec.neck.slice(2)).rotation.x = spec.neckTilt || 0;
  }
  const tail = pivot(body, 0, breast[0] - breast[2] * 0.39, -breast[3] * 0.84);
  const tailFeathers = feature(tail, spec.tailDark ? dark : coat, detail, [0, 0, -spec.tail[2] * 0.53], spec.tail);
  tailFeathers.rotation.x = spec.tailTilt || 0;

  const wings = [];
  const feet = [];
  for (const side of [-1, 1]) {
    const wing = pivot(body, side * breast[1] * 0.77, breast[0] + breast[2] * 0.16, 0);
    const [span, height, chord] = spec.wing;
    const feather = feature(wing, spec.wingDark ? dark : coat, wingShape, [side * span * 0.74, 0, -chord * 0.29], spec.wing);
    wings.push({ wing, feather, side });
    const leg = pivot(body, side * stance, shin, 0.013);
    feature(leg, accents, pad, [0, -shin * 0.5, 0], [spec.foot * 0.4, shin, spec.foot * 0.42]);
    feature(leg, accents, detail, [0, -shin + spec.foot * 0.32, spec.foot * 0.45], [spec.foot, spec.foot * 0.32, spec.foot * 1.65]);
    feet.push({ leg, side });
  }

  decorate?.({ head, body, tail, coat, accents, dark, wing: wings.map(part => part.wing) });
  return stand(group, spec.states || BIRD, (dt, t, state) => {
    const walk = state === "walk";
    const peck = state === "peck";
    const swim = state === "swim";
    const takeoff = state === "takeoff";
    const glide = state === "glide";
    const land = state === "land";
    const airborne = takeoff || state === "fly" || glide || land;
    const beat = t * (spec.pace || 1.85) * TWO_PI;
    const stride = walk ? Math.sin(beat) : 0;
    const dip = peck ? Math.pow(Math.max(Math.sin(beat * 0.86), 0), 2) : 0;
    const breath = Math.sin(t * 3);
    const ripple = swim ? Math.sin(beat * 0.7) : 0;
    const phase = ((t % 1) + 1) % 1;
    if (spec.world) flight += ((airborne ? 1 : 0) - flight) * (1 - Math.exp(-dt * 3.2));
    const step = spec.world ? flight : takeoff ? THREE.MathUtils.smoothstep(phase, 0.06, 0.85)
      : land ? 1 - THREE.MathUtils.smoothstep(phase, 0.11, 0.91) : airborne ? 1 : 0;
    const eagle = spec.world === "eagle";
    const circle = t * 0.83;
    const orbit = eagle ? 0.92 * step : 0;
    const lift = eagle ? 1.45 + Math.sin(circle * 1.69) * 0.18
      : spec.world === "heron" ? 0.95 + Math.sin(t * 8.6) * 0.075 : spec.world === "gull" ? 0 : (spec.air || 0.52);
    body.position.set(Math.sin(circle) * orbit, swim ? -shin * 0.92 + breath * shin * 0.1 : step * lift
      + Math.abs(stride) * shin * 0.1, Math.cos(circle) * orbit);
    const clinging = spec.cling && (peck || state === "perch");
    body.rotation.set((takeoff ? -0.3 : land ? 0.22 : 0) * step + dip * (clinging ? 0.1 : 0.28) - 0.038 * ripple
      + (clinging ? -0.34 : 0.019 * breath),
      eagle ? Math.atan2(Math.cos(circle), -Math.sin(circle)) * step : 0,
      eagle ? (-0.26 + Math.sin(t * 1.9) * 0.05) * step : glide ? Math.sin(t * 1.9) * 0.16 : 0.037 * stride);
    head.position.y = headAt[0] - dip * Math.max(0, headAt[0] - shin) * (clinging ? 0.04 : 0.62);
    head.position.z = headAt[1] + dip * (clinging ? breast[3] * 0.19 : breast[3] * 0.21);
    head.rotation.set(0.73 * dip + 0.07 * stride - 0.045 * ripple,
      swim ? 0.06 * breath : 0.16 * breath, swim ? -0.028 * ripple : 0);
    tail.rotation.set(-0.15 * step + 0.065 * breath, swim ? 0.16 * Math.sin(beat * 0.6) : 0, 0);
    for (const { wing, feather, side } of wings) {
      const open = eagle ? 0.06 + Math.sin(t * 6.5) * ((Math.sin(t * 0.85) + 1) / 2) ** 4 * 0.32
        : spec.world === "gull" ? Math.sin(t * 7) * 0.5
        : spec.world === "heron" ? Math.sin(t * 8.6) * 0.81
        : glide ? 0.68 : Math.sin(beat * (spec.flap || 1.7)) * 0.8;
      wing.rotation.set(step * 0.096 * side, side * 0.99 * (1 - step), side * (open * step - 0.17 * (1 - step)));
      feather.scale.x = spec.wing[0] * (0.53 + step * 0.47);
      feather.position.x = side * spec.wing[0] * (0.42 + step * 0.32);
    }
    for (const { leg, side } of feet) {
      leg.rotation.x = side * stride * 0.55 + step * 0.8;
      leg.position.y = shin + Math.max(0, -side * stride) * shin * 0.11;
    }
  }, spec.scale);
}

export function makeOwl() {
  return bird({
    paints: ["chestnut", "biscuit", "espresso"], belly: "cream", mantle: "umber", hull: accessory, skull: boot,
    breast: [0.26, 0.141, 0.179, 0.113], headAt: [0.41, 0.042], face: [0.138, 0.112, 0.103],
    eyes: [0.062, 0.012, 0.112, 0.025], bill: [-0.038, 0.101, 0.031, 0.035, 0.04],
    tail: [0.091, 0.034, 0.116], wing: [0.206, 0.035, 0.121], shin: 0.104, stance: 0.05, foot: 0.021,
    pace: 1.33, flap: 1.1, tailTilt: 0.35, states: [...BIRD, "perch"],
  }, ({ head, body, coat, accents }) => {
    for (const side of [-1, 1]) {
      feature(head, accents, detail, [side * 0.055, 0.007, 0.087], [0.066, 0.066, 0.027]);
      feature(head, coat, detail, [side * 0.084, 0.087, -0.016], [0.047, 0.063, 0.04], -side * 0.32);
    }
    feature(body, accents, detail, [0, 0.256, 0.097], [0.108, 0.126, 0.035]);
  });
}

export function makeWoodpecker() {
  return bird({
    paints: ["charcoal", "berry", "cream"], belly: "cream", breast: [0.211, 0.079, 0.114, 0.142], tilt: -0.52,
    headAt: [0.309, 0.079], face: [0.07, 0.069, 0.075], eyes: [0.039, 0.017, 0.064, 0.014],
    bill: [-0.003, 0.101, 0.013, 0.091, 0.012], needle: true, billDark: true, wingDark: true,
    tail: [0.051, 0.031, 0.138], tailTilt: -0.44, wing: [0.149, 0.024, 0.078], shin: 0.087, stance: 0.038,
    foot: 0.018, pace: 2.15, cling: true, states: [...BIRD, "perch"],
  }, ({ head, accents, dark }) => {
    feature(head, accents, detail, [0, 0.058, -0.026], [0.064, 0.041, 0.061], 0.16);
    for (const side of [-1, 1]) feature(head, dark, detail, [side * 0.058, -0.018, 0.043],
      [0.028, 0.038, 0.044], side * 0.2);
  });
}

export function makeHeron({ inWorld = false } = {}) {
  return bird({
    world: inWorld ? "heron" : undefined,
    paints: ["fog", "honey", "charcoal"], mantle: "slate", belly: "snow", hull: boot, breast: [0.329, 0.105, 0.091, 0.183],
    headAt: [0.526, 0.088], face: [0.061, 0.066, 0.075], eyes: [0.032, 0.009, 0.068, 0.014],
    bill: [-0.009, 0.127, 0.021, 0.155, 0.02], needle: true,
    neck: [0.418, 0.099, 0.053, 0.138, 0.049], neckTilt: -0.1,
    tail: [0.069, 0.043, 0.093], wing: [0.276, 0.031, 0.105], wingDark: true, shin: 0.255, stance: 0.027,
    foot: 0.019, pace: 1.23, flap: 1.28, states: WATER_BIRD, air: 0.62,
  }, ({ head, coat, dark }) => {
    feature(head, dark, detail, [0, 0.033, -0.067], [0.03, 0.023, 0.079]).rotation.x = -0.43;
    feature(head, coat, detail, [0, -0.03, -0.014], [0.054, 0.067, 0.05]);
  });
}

export function makeEagle({ inWorld = false } = {}) {
  return bird({
    world: inWorld ? "eagle" : undefined,
    paints: ["espresso", "honey", "espresso"], cap: faceted("cream"), hull: boot, breast: [0.265, 0.112, 0.099, 0.172],
    headAt: [0.353, 0.119], face: [0.077, 0.075, 0.082], eyes: [0.035, 0.008, 0.07, 0.015],
    bill: [-0.024, 0.074, 0.035, 0.036, 0.051], tail: [0.086, 0.044, 0.128], wing: [0.32, 0.034, 0.113],
    shin: 0.123, stance: 0.052, foot: 0.028, pace: 1.53, flap: 1.18, wingDark: true, air: 0.91,
  }, ({ head, tail, accents, wing, coat }) => {
    feature(head, accents, detail, [0, -0.047, 0.099], [0.019, 0.032, 0.024], 0.09);
    feature(tail, faceted("cream"), detail, [0, -0.009, -0.091], [0.089, 0.034, 0.094]);
    wing.forEach((tip, index) => {
      const side = index ? 1 : -1;
      feature(tip, coat, detail, [side * 0.175, 0.012, -0.104], [0.1, 0.026, 0.037]);
    });
  });
}

export function makeGull({ inWorld = false } = {}) {
  return bird({
    world: inWorld ? "gull" : undefined,
    paints: ["snow", "honey", "slate"], mantle: "fog", breast: [0.189, 0.083, 0.079, 0.15],
    headAt: [0.251, 0.113], face: [0.058, 0.064, 0.061], eyes: [0.034, 0.009, 0.052, 0.012],
    bill: [-0.015, 0.08, 0.025, 0.021, 0.055], tail: [0.058, 0.027, 0.095],
    wing: [0.215, 0.024, 0.081], wingDark: true, shin: 0.095, stance: 0.036, foot: 0.018,
    pace: 1.9, flap: 1.31, states: WATER_BIRD,
  }, ({ wing, coat }) => {
    wing.forEach((tip, i) => feature(tip, coat, detail, [(i ? 1 : -1) * 0.107, 0.012, 0], [0.122, 0.022, 0.071]));
  });
}

export function makeChicken() {
  return bird({
    scale: SMALL_WILDLIFE_SCALE,
    paints: ["cream", "berry", "espresso"], mantle: "wheat", hull: accessory, breast: [0.192, 0.097, 0.106, 0.126],
    headAt: [0.309, 0.089], face: [0.057, 0.072, 0.056], eyes: [0.032, 0.012, 0.049, 0.012],
    bill: [-0.012, 0.068, 0.022, 0.019, 0.03], tail: [0.068, 0.054, 0.099], tailTilt: 0.64,
    wing: [0.102, 0.028, 0.072], shin: 0.104, stance: 0.039, foot: 0.021,
    pace: 2.35, air: 0.22, flap: 2.16,
  }, ({ head, tail, coat, accents }) => {
    for (const z of [-0.025, 0, 0.025]) feature(head, accents, detail, [0, 0.071, z], [0.018, 0.039, 0.022]);
    feature(head, accents, detail, [0, -0.054, 0.061], [0.018, 0.035, 0.023]);
    feature(tail, coat, detail, [0, 0.052, -0.064], [0.075, 0.053, 0.086]).rotation.x = 0.63;
  });
}

export function makePuffin() {
  return bird({
    paints: ["charcoal", "russet", "cream"], belly: "snow", hull: accessory, skull: boot, breast: [0.188, 0.102, 0.123, 0.116], tilt: -0.26,
    headAt: [0.299, 0.059], face: [0.088, 0.091, 0.081], eyes: [0.038, 0.021, 0.076, 0.016],
    bill: [-0.016, 0.101, 0.039, 0.049, 0.059], tail: [0.061, 0.026, 0.079],
    wing: [0.127, 0.032, 0.083], shin: 0.078, stance: 0.042, foot: 0.026, pace: 2.31,
    flap: 2.14, states: WATER_BIRD,
  }, ({ head, body, dark, coat }) => {
    for (const side of [-1, 1]) {
      feature(head, dark, detail, [side * 0.05, 0.011, 0.062], [0.046, 0.055, 0.032]);
      eye(head, coat, side * 0.041, 0.025, 0.091, 0.016);
    }
    feature(body, dark, small, [0, 0.179, 0.081], [0.078, 0.091, 0.052]);
  });
}

// The Crested Tern of Tern Isle: white with a shaggy black cap, a slim orange dagger bill, grey wing tips and two long tail streamers.
export function makeTern() {
  return bird({
    paints: ["snow", "russet", "slate"], mantle: "fog", hull: boot, skull: boot, breast: [0.17, 0.072, 0.07, 0.155], tilt: -0.12,
    headAt: [0.262, 0.118], face: [0.05, 0.054, 0.058], eyes: [0.03, 0.014, 0.046, 0.012],
    bill: [-0.012, 0.118, 0.017, 0.125, 0.017], needle: true,
    tail: [0.05, 0.02, 0.13], wing: [0.27, 0.02, 0.085], shin: 0.07, stance: 0.026, foot: 0.016,
    pace: 2.0, flap: 1.55, states: WATER_BIRD,
  }, ({ head, tail, wing, dark }) => {
    const cap = faceted("soot");
    feature(head, cap, small, [0, 0.024, -0.012], [0.054, 0.04, 0.062]);
    feature(head, cap, detail, [0, 0.026, -0.066], [0.022, 0.018, 0.05]).rotation.x = -0.3; // the shaggy crest
    for (const side of [-1, 1]) {
      feature(tail, faceted("snow"), detail, [side * 0.026, 0, -0.14], [0.013, 0.012, 0.12], side * 0.16); // forked streamers
    }
    wing.forEach((tip, i) => feature(tip, dark, detail, [(i ? 1 : -1) * 0.2, 0.01, -0.01], [0.09, 0.016, 0.07]));
  });
}

function waterFlock(factory, spacing, count) {
  const group = new THREE.Group();
  const birds = Array.from({ length: count }, (_, i) => {
    const bird = factory({ protected: true });
    bird.position.set((i - (count - 1) / 2) * spacing, 0, Math.sin(i * 2.3) * spacing * 0.7);
    bird.rotation.y = Math.sin(i * 4.7) * 0.36;
    group.add(bird);
    return bird;
  });
  return stand(group, WATER_BIRD, (dt, t, state) => {
    birds.forEach((bird, i) => bird.update(dt, t + i * 0.135, state));
  });
}

export const makePondDucks = () => makeMallard({ protected: true });
export const makeGoosePair = () => waterFlock(makeGreylagGoose, 0.45, 2);

export function makeFrog() {
  const group = new THREE.Group();
  const body = pivot(group);
  const [green, pale, dark] = ["fern", "linen", "bark"].map(finish);
  feature(body, green, boot, [0, 0.095, 0], [0.12, 0.083, 0.146]);
  feature(body, pale, small, [0, 0.075, 0.079], [0.09, 0.05, 0.098]);
  const head = pivot(body, 0, 0.137, 0.067);
  feature(head, green, small, [0, 0, 0], [0.104, 0.058, 0.097]);
  const legs = [];
  for (const side of [-1, 1]) {
    feature(head, green, detail, [side * 0.063, 0.044, 0.038], [0.042, 0.039, 0.043]);
    eye(head, dark, side * 0.064, 0.052, 0.069, 0.016);
    const thigh = pivot(body, side * 0.083, 0.066, -0.07);
    feature(thigh, green, small, [side * 0.026, 0.005, -0.019], [0.06, 0.055, 0.083]);
    feature(thigh, green, detail, [side * 0.038, -0.044, 0.018], [0.038, 0.022, 0.06]);
    feature(body, green, detail, [side * 0.067, 0.026, 0.071], [0.025, 0.025, 0.055]);
    legs.push(thigh);
  }
  cord(head, dark, [[-0.032, -0.019, 0.092], [0, -0.024, 0.1], [0.032, -0.019, 0.092]], 0.003, 3);
  return stand(group, [...MAMMAL, "swim", "hop"], (_dt, t, state) => {
    const moving = ["walk", "run", "hop"].includes(state);
    const swim = state === "swim";
    const sleep = state === "sleep";
    const cycle = ((t * (state === "run" ? 2.8 : 1.65)) % 1 + 1) % 1;
    const jump = moving ? Math.sin(Math.PI * cycle) ** 2 : 0;
    body.position.y = swim ? -0.058 + Math.sin(t * 3) * 0.006 : jump * 0.16 - (sleep ? 0.016 : 0);
    body.rotation.x = swim ? -0.12 : -0.13 * jump;
    body.scale.y = 1 - (sleep ? 0.14 : 0) + 0.12 * jump + 0.05 * Math.sin(t * 3.8);
    head.rotation.x = state === "graze" ? 0.23 : state === "alert" ? -0.17 : 0;
    legs.forEach((leg, i) => { leg.rotation.x = swim ? Math.sin(t * 17 + i * Math.PI) * 0.52 : jump * 0.58; });
  }, SMALL_WILDLIFE_SCALE);
}

function insectWing(parent, material, side, fore, span, chord) {
  const outline = [[0, 0], [0.31, 0.71], [0.76, 1], [1, 0.51], [0.77, -0.26], [0.34, -0.48]];
  const position = [side * span * 0.45, chord * 0.085, fore * chord * 0.12];
  for (const [x, z] of outline) position.push(side * span * x, 0, fore * chord * z);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(position.filter((_, i) => i % 3 !== 1), 2));
  const indices = [];
  for (let i = 0; i < outline.length; i++) {
    const a = i + 1;
    const b = (i + 1) % outline.length + 1;
    // Both sides use the same material and remain visible when the wings fold.
    indices.push(0, a, b, 0, b, a);
  }
  geometry.setIndex(indices);
  const normals = position.map((_, i) => i % 3 === 1 ? 1 : 0);
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return mesh(parent, material, geometry);
}

function insect(color, dragonfly, inWorld) {
  const group = new THREE.Group();
  const flight = pivot(group);
  const dark = finish(dragonfly ? "ocean" : "bark");
  const accent = finish(color);
  const tip = finish(dragonfly ? "spruce" : "cream");
  feature(flight, dark, detail, [0, 0, 0.013], [0.014, 0.014, dragonfly ? 0.066 : 0.032]);
  feature(flight, tip, detail, [0, 0.003, dragonfly ? 0.064 : 0.032], [0.016, 0.015, 0.014]);
  const wings = [-1, 1].map(side => {
    const wing = pivot(flight, side * 0.008, 0.003, 0);
    insectWing(wing, accent, side, 1, dragonfly ? 0.126 : 0.085, dragonfly ? 0.026 : 0.062);
    insectWing(wing, dragonfly ? accent : tip, side, -1, dragonfly ? 0.103 : 0.066, dragonfly ? 0.031 : 0.049);
    return wing;
  });
  return stand(group, FLIGHT, (_dt, t, state) => {
    const phase = ((t % 1) + 1) % 1;
    const rest = state === "idle";
    const glide = state === "glide";
    const height = rest ? 0.15 : state === "takeoff" ? 0.15 + phase * 0.63
      : state === "land" ? 0.78 - phase * 0.63 : 0.78;
    if (inWorld && dragonfly) {
      const course = t * 1.6;
      flight.position.set(Math.sin(course * 1.7) * 0.58, 0.44 + Math.sin(course * 2.8) * 0.145, Math.sin(course * 0.87) * 0.43);
      flight.rotation.set(0, Math.sin(course * 1.32) * 0.83, Math.cos(course * 1.6) * 0.19);
    } else if (inWorld) {
      flight.position.y = 0; // the plaza path sets the butterfly's full height
    } else {
      flight.position.y = height + (rest ? 0.018 : 0.06) * Math.sin(t * 6.3);
      flight.rotation.set(0.09 * Math.cos(t * 7), 0.38 * Math.sin(t * 4.3), 0.16 * Math.sin(t * 6));
    }
    wings.forEach((wing, i) => {
      const speed = inWorld ? (dragonfly ? 73 : 22) : (dragonfly ? 78 : 32);
      const flap = glide ? 0.19 : Math.sin(t * speed) * (rest ? 0.32 : inWorld ? 1.1 : 0.89);
      wing.rotation.z = (i ? 1 : -1) * (flap + (rest && !dragonfly ? 0.64 : 0));
    });
  });
}

export const makeDragonfly = ({ inWorld = false } = {}) => insect("fog", true, inWorld);
export const makeButterfly = (color = "honey", { inWorld = false } = {}) => insect(color, false, inWorld);
export const makeBlueButterfly = () => makeButterfly("ocean");
export const makeRoseButterfly = () => makeButterfly("rose");

export function makeSongbirdFlock({ inWorld = false, perches = inWorld } = {}) {
  const group = new THREE.Group();
  const [coat, cream, dark] = ["sage", "cream", "charcoal"].map(finish);
  const count = inWorld ? 8 : 5;
  if (perches) {
    for (const side of [-1, 1]) {
      const x = side * 0.94;
      cord(group, dark, [[x - 0.17, 0.07, 0], [x, 0.26, 0.015], [x, 0.49, 0.015]], 0.055, 4);
      cord(group, dark, [[x, 0.42, -0.84], [x, 0.52, 0], [x, 0.62, 0.78]], 0.048, 5);
      feature(group, coat, small, [x + side * 0.20, 0.59, 0.35], [0.19, 0.055, 0.14]);
    }
  }
  const birds = Array.from({ length: count }, (_, i) => {
    const bird = pivot(group);
    feature(bird, coat, detail, [0, 0, 0], [0.046, 0.04, 0.071]);
    feature(bird, coat, detail, [0, 0.031, 0.055], [0.037, 0.037, 0.036]);
    feature(bird, cream, detail, [0, 0.02, 0.089], [0.012, 0.01, 0.029]);
    const wings = [-1, 1].map(side => {
      const wing = pivot(bird, side * 0.023, 0.008, 0);
      feature(wing, dark, rockFace, [side * 0.049, 0, -0.019], [0.063, 0.011, 0.042], -side * 0.14);
      return wing;
    });
    return { bird, wings, i, side: i < count / 2 ? -1 : 1, wait: i * 0.19, travel: 1 };
  });
  return stand(group, BIRD, (dt, t, state) => {
    const phase = ((t % 1) + 1) % 1;
    const moving = state !== "idle" && state !== "walk" && state !== "peck";
    const height = state === "land" ? 1 - phase : state === "takeoff" ? phase : moving ? 1 : 0.078;
    for (const data of birds) {
      const { bird, wings, i } = data;
      if (inWorld) {
        if (data.travel < 1) {
          data.travel = Math.min(1, data.travel + dt / (1.24 + i * 0.045));
          if (data.travel === 1) {
            data.side *= -1;
            data.wait = 0.82 + i * 0.11;
          }
        } else if (moving) {
          data.wait -= dt;
          if (data.wait <= 0) data.travel = 0;
        }
        const { side, travel } = data;
        const flying = travel < 1;
        const progress = flying ? THREE.MathUtils.smoothstep(travel, 0, 1) : 0;
        const lift = flying ? Math.sin(Math.PI * travel) : 0;
        const z = (i % 4 - 1.5) * 0.365;
        bird.position.set(side * 0.94 * (1 - 2 * progress), (perches ? 0.62 + z * 0.125 : 0.06 + z * 0.02) + lift * (0.58 + i % 3 * 0.12),
          z + lift * Math.sin(i * 1.93) * 0.13);
        bird.rotation.set(flying ? -0.27 * Math.cos(travel * Math.PI) : 0,
          -side * (flying ? 1.57 : 0.42) + (flying ? 0 : Math.sin(t * 3 + i) * 0.28), lift * 0.09);
        wings.forEach((wing, j) => { wing.rotation.z = (j ? 1 : -1) * (flying ? Math.sin(t * 34 + i * 1.48) * 0.87 : 0.93); });
        continue;
      }
      const beat = t * 11 + i * 0.82;
      const front = (i % 3) * 0.181 - Math.floor(i / 3) * 0.22;
      bird.position.set((i - 2) * 0.24 + 0.024 * Math.sin(beat / 3), height + 0.043 * Math.sin(beat / 2), front);
      bird.rotation.set(state === "peck" ? 0.45 * Math.max(0, Math.sin(beat)) : 0.07 * Math.cos(beat), 0.27 * Math.sin(i * 3), 0.09 * Math.sin(beat / 2));
      wings.forEach((wing, j) => { wing.rotation.z = (j ? 1 : -1) * (
        state === "glide" ? 0.11 : moving ? Math.sin(beat * 2.4) * 0.81 : 0.78);
      });
    }
  }, SMALL_WILDLIFE_SCALE);
}

export function makeCrab() {
  const group = new THREE.Group();
  const body = pivot(group);
  const [shell, inner, dark] = ["clay", "biscuit", "bark"].map(finish);
  feature(body, shell, boot, [0, 0.097, 0], [0.123, 0.061, 0.084]);
  feature(body, inner, detail, [0, 0.069, 0.052], [0.093, 0.043, 0.049]);
  const legs = [];
  const claws = [];
  for (const side of [-1, 1]) {
    for (const z of [-0.059, -0.014, 0.033]) {
      const hip = pivot(body, side * 0.111, 0.09, z);
      feature(hip, shell, detail, [side * 0.034, -0.014, 0], [0.054, 0.015, 0.014], -side * 0.38);
      feature(hip, shell, detail, [side * 0.065, -0.06, 0.006], [0.016, 0.043, 0.012], side * 0.24);
      legs.push({ hip, side, z });
    }
    const claw = pivot(body, side * 0.092, 0.099, 0.049);
    feature(claw, shell, small, [side * 0.065, 0.016, 0.055], [0.067, 0.036, 0.047], side * 0.71);
    for (const digit of [-1, 1]) feature(claw, shell, detail, [side * (0.095 + 0.029 * digit), 0.034, 0.09],
      [0.016, 0.022, 0.039], digit * 0.37);
    feature(body, shell, detail, [side * 0.042, 0.141, 0.06], [0.012, 0.036, 0.012]);
    eye(body, dark, side * 0.043, 0.169, 0.067, 0.017);
    claws.push({ claw, side });
  }
  return stand(group, MAMMAL, (_dt, t, state) => {
    const moving = state === "walk" || state === "run";
    const phase = t * (state === "run" ? 28 : 17);
    body.position.set(moving ? 0.039 * Math.sin(phase * 0.49) : 0, moving ? 0.012 * Math.abs(Math.sin(phase)) : 0, 0);
    body.rotation.z = moving ? 0.087 * Math.sin(phase) : 0;
    for (const { hip, side, z } of legs) {
      hip.rotation.z = moving ? side * Math.sin(phase + z * 48) * 0.26 : 0;
      hip.rotation.y = z * 2.6;
    }
    for (const { claw, side } of claws) claw.rotation.z = side * (
      state === "alert" ? 0.42 : state === "graze" ? -0.22 : 0.09 * Math.sin(t * 3));
    body.scale.y = state === "sleep" ? 0.81 : 1;
  }, SMALL_WILDLIFE_SCALE);
}

export function makeSeal() {
  const group = new THREE.Group();
  const motion = pivot(group);
  const [coat, bib, dark] = ["slate", "fog", "charcoal"].map(finish);
  feature(motion, coat, sphere, [0, 0.19, -0.062], [0.18, 0.17, 0.376]);
  const head = pivot(motion, 0, 0.257, 0.254);
  feature(head, coat, accessory, [0, 0, 0], [0.123, 0.113, 0.139]);
  feature(head, bib, small, [0, -0.041, 0.108], [0.089, 0.053, 0.063]);
  feature(head, dark, detail, [0, -0.024, 0.165], [0.034, 0.025, 0.014]);
  const tail = pivot(motion, 0, 0.113, -0.352);
  const fins = [];
  for (const side of [-1, 1]) {
    eye(head, dark, side * 0.058, 0.018, 0.119, 0.024);
    feature(tail, coat, small, [side * 0.048, -0.016, -0.101], [0.057, 0.034, 0.125], side * 0.11).rotation.y = -side * 0.31;
    const fin = pivot(motion, side * 0.129, 0.136, 0.081);
    feature(fin, coat, small, [side * 0.094, -0.045, -0.026], [0.116, 0.042, 0.067], side * -0.33);
    fins.push({ fin, side });
  }
  return stand(group, [...MAMMAL, "swim", "flop"], (_dt, t, state) => {
    const swimming = state === "swim";
    const flopping = state === "flop" || state === "run" || state === "walk";
    const breath = Math.sin(t * 3.5);
    const wave = Math.sin(t * 10);
    motion.position.y = swimming ? -0.085 + breath * 0.022 : flopping ? Math.abs(wave) * 0.05 : 0;
    motion.rotation.set(flopping ? wave * 0.14 : 0, 0, swimming ? 0.24 * breath : 0);
    head.rotation.x = ({ alert: -0.43, graze: 0.29, sleep: 0.22 })[state] ?? -0.08 * breath;
    tail.rotation.x = (swimming || flopping ? -0.29 * wave : 0.091 * breath) - 0.03;
    fins.forEach(({ fin, side }) => { fin.rotation.z = side * (
      swimming ? 0.68 * Math.sin(t * 8.6 + side * 0.61) : flopping ? wave * 0.19 : 0);
    });
  });
}

export function makeFishJumpSplash() {
  const group = new THREE.Group();
  const water = finish("ocean");
  const foam = finish("fog");
  const ripple = mesh(group, foam, ring, 0, 0.006);
  ripple.rotation.x = -Math.PI / 2;
  ripple.castShadow = false;
  const fish = pivot(group);
  feature(fish, water, small, [0, 0, 0], [0.032, 0.045, 0.127]);
  feature(fish, foam, detail, [0, 0.032, -0.015], [0.017, 0.032, 0.05]);
  feature(fish, water, detail, [0, 0.005, -0.139], [0.015, 0.057, 0.053]);
  eye(fish, foam, 0.028, 0.01, 0.089, 0.009);
  const droplets = Array.from({ length: 7 }, (_, i) => {
    const drop = feature(group, foam, detail, [0, 0, 0], [0.014, 0.018, 0.014]);
    drop.castShadow = false;
    return { drop, angle: i * TWO_PI / 7 };
  });
  let age = null;
  const airTime = 0.68, rippleTime = 0.64;
  stand(group, ["idle", "jump", "splash"], (dt, t, state) => {
    if (age !== null) age += dt;
    const burst = age !== null;
    const sample = !burst && state === "idle";
    const jump = burst || state === "jump";
    const elapsed = age ?? (((t % 1) + 1) % 1) * (airTime + rippleTime);
    const landing = !jump || elapsed >= airTime;
    const arc = Math.min(1, elapsed / airTime);
    const rippleAge = landing && jump ? elapsed - airTime : elapsed;
    const splashAge = landing ? rippleAge / 0.46 : -1;

    fish.visible = sample || jump && !landing;
    fish.position.set(0, sample ? 0.035 : 3.8 * arc * (1 - arc), sample ? 0 : -0.52 + arc * 1.05);
    fish.rotation.x = sample ? 0 : -Math.atan2(3.8 * (1 - 2 * arc), 1.05);
    ripple.visible = sample || rippleAge < rippleTime;
    ripple.position.z = sample ? 0 : landing ? 0.53 : -0.52;
    const progress = Math.min(1, rippleAge / rippleTime);
    ripple.scale.setScalar(sample ? 0.19
      : 0.035 + (1 - (1 - progress) ** 1.5) * (landing ? 0.7 : 0.45));
    for (const [i, { drop, angle }] of droplets.entries()) {
      drop.visible = !sample && splashAge >= 0 && splashAge < 1;
      if (!drop.visible) continue;
      const distance = splashAge * (0.36 + i % 3 * 0.09);
      drop.position.set(Math.cos(angle) * distance, 1.8 * splashAge * (1 - splashAge),
        0.53 + Math.sin(angle) * distance * 0.74);
      drop.rotation.z = Math.cos(angle) * splashAge;
    }
    group.done = burst && age >= airTime + rippleTime;
  });
  group.reset = () => {
    age = 0;
    group.update(0, 0, "jump");
  };
  return group;
}

export const AMBIENT = [
  { name: "Black bear", make: makeBlackBear, states: BEAR, budget: 1500 },
  { name: "Brown bear", make: makeBrownBear, states: BEAR, budget: 1500 },
  { name: "Squirrel", make: makeSquirrel, states: [...MAMMAL, "climb"], budget: 600 },
  { name: "Hedgehog", make: makeHedgehog, states: MAMMAL, budget: 600 },
  { name: "Badger", make: makeBadger, states: MAMMAL, budget: 1000 },
  { name: "Owl", make: makeOwl, states: [...BIRD, "perch"], budget: 600 },
  { name: "Woodpecker", make: makeWoodpecker, states: [...BIRD, "perch"], budget: 600 },
  { name: "Marmot", make: makeMarmot, states: [...MAMMAL, "sit"], budget: 600 },
  { name: "Heron", make: makeHeron, states: WATER_BIRD, budget: 600 },
  { name: "Otter", make: makeOtter, states: [...MAMMAL, "swim", "float"], budget: 1000 },
  { name: "Beaver", make: makeBeaver, states: [...MAMMAL, "swim"], budget: 1000 },
  { name: "Frog", make: makeFrog, states: [...MAMMAL, "swim", "hop"], budget: 600 },
  { name: "Dragonfly", make: makeDragonfly, states: FLIGHT, budget: 150 },
  { name: "Fish jump splash", make: makeFishJumpSplash, states: ["idle", "jump", "splash"], budget: 600 },
  { name: "Songbird flock", make: makeSongbirdFlock, states: BIRD, budget: 600 },
  { name: "Honey butterfly", make: makeButterfly, states: FLIGHT, budget: 150 },
  { name: "Blue butterfly", make: makeBlueButterfly, states: FLIGHT, budget: 150 },
  { name: "Rose butterfly", make: makeRoseButterfly, states: FLIGHT, budget: 150 },
  { name: "Eagle", make: makeEagle, states: BIRD, budget: 600 },
  { name: "Gull", make: makeGull, states: WATER_BIRD, budget: 600 },
  { name: "Cat", make: makeCat, states: [...MAMMAL, "sit", "stretch"], budget: 1000 },
  { name: "Dog", make: makeDog, states: [...MAMMAL, "sit", "follow", "wag"], budget: 1000 },
  { name: "Chicken", make: makeChicken, states: BIRD, budget: 600 },
  { name: "Sheep", make: makeSheep, states: MAMMAL, budget: 1500 },
  { name: "Cow", make: makeCow, states: MAMMAL, budget: 1500 },
  { name: "Pond mallard", make: makePondDucks, states: WATER_BIRD, budget: 600 },
  { name: "Goose pair", make: makeGoosePair, states: WATER_BIRD, budget: 1200 },
  { name: "Crab", make: makeCrab, states: MAMMAL, budget: 600 },
  { name: "Seal", make: makeSeal, states: [...MAMMAL, "swim", "flop"], budget: 1000 },
  { name: "Puffin", make: makePuffin, states: WATER_BIRD, budget: 600 },
  { name: "Crested tern", make: makeTern, states: WATER_BIRD, budget: 700 },
];
