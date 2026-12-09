// The hero: one parametric builder for the girl and the guy (look = state.look, see game/look.js). Both bodies share the
// skeleton, stride, ride seat and attachment points of the villagers' "regular" frame (models/people.js), so every pose
// (walk, cast, bow, rifle, bike, truck, boat, carry) works for any look. A look only picks colours (shared materials by
// colour) and which few meshes get added: hair, face, top, bottoms, shoes. No hats, no pack, no bedroll.
import { THREE, finish, pivot, mesh, egg, cord, oval, accessory, boot, small, detail } from "./softKit.js";
import { markShared } from "../kit.js";
import { person, addRod, addHuntingProps, addRideLegs, canvasVest, spool } from "./people.js";
import { sanitizeLook, pick, SKINS, HAIR_COLORS, TOP_COLORS, BOTTOM_COLORS, SHOE_COLORS } from "../../game/look.js";

const hex = s => parseInt(s.slice(1), 16);
const lerp = (a, b, t) => a + (b - a) * t;
/** Mix two 0xRRGGBB colours. */
function mixColor(a, b, t) {
  const r = lerp(a >> 16 & 255, b >> 16 & 255, t), g = lerp(a >> 8 & 255, b >> 8 & 255, t), bl = lerp(a & 255, b & 255, t);
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
}
const darker = (c, t = 0.2) => mixColor(c, 0x241a14, t);
const lighter = (c, t = 0.3) => mixColor(c, 0xfff4e0, t);

// A head that tapers a little toward the chin (an egg instead of a ball). Original sphere normals stay, so it shades softly.
const headGeo = markShared((() => {
  const g = new THREE.SphereGeometry(1, 28, 18);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y < 0) {
      const k = 1 - 0.2 * Math.pow(-y, 1.5);
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * (k + 0.015));
    }
  }
  return g;
})());

const EYE = 0x3a2a22, MOUTH = 0x92504a, WHITE = 0xfffaf0;

/** Frame of the two bodies: the villagers' regular frame, the guy a little broader. Same legs and stride. */
const FRAME = { girl: "regular", guy: "guy" };

export function makeHero(rawLook) {
  const look = sanitizeLook(rawLook);
  const guy = look.hero === "guy";
  const skinSpec = pick(SKINS, look.skin);
  const skin = hex(skinSpec.color), blush = hex(skinSpec.blush);
  const hairC = hex(pick(HAIR_COLORS, look.hairColor).color);
  const topC = hex(pick(TOP_COLORS, look.topColor).color);
  const bottomC = hex(pick(BOTTOM_COLORS, look.bottomColor).color);
  const shoeC = hex(pick(SHOE_COLORS, look.shoes).color);
  const trimC = look.top === "vest" ? lighter(topC, 0.72) : darker(topC, 0.18);
  const extra = { ownHead: true, face: guy ? [0.252, 0.27, 0.228] : [0.25, 0.268, 0.226] };

  return person(FRAME[look.hero], [topC, trimC, skin, blush, bottomC], rig => {
    const mats = {
      top: finish(topC), topDark: finish(darker(topC, 0.18)), topLight: finish(lighter(topC, 0.4)), shirt: finish(lighter(topC, 0.72)),
      skin: finish(skin), skinDark: finish(darker(skin, 0.1)), blush: finish(blush),
      hair: finish(hairC), hairDark: finish(darker(hairC, 0.28)), hairLight: finish(lighter(hairC, 0.22)),
      bottom: finish(bottomC), bottomDark: finish(darker(bottomC, 0.2)),
      shoe: finish(shoeC), sole: finish(shoeC === 0xece6d8 || shoeC === hex(SHOE_COLORS[2].color) ? 0xb9ae98 : lighter(shoeC, 0.34)),
      belt: finish(0x5a3d2b), brass: finish(0xd0aa5c), wood: finish(0x9a6a47), cream: finish(0xf2e6c9),
    };
    buildHead(rig, look, mats);
    buildHair(rig, look, mats);
    buildTop(rig, look, mats);
    buildBottoms(rig, look, mats);
    buildShoes(rig, mats);
    buildHands(rig, look, mats);
    addRod(rig, mats.wood, -rig.shape.depth - 0.05, finish(0x514037));
    addHuntingProps(rig, false, mats.wood, finish(0x393631));
    addRideLegs(rig);
    // Ride legs: the shin follows the bottoms (skin below shorts and a skirt).
    const bare = look.bottom === "shorts" || look.bottom === "skirt";
    for (const knee of rig.knees) knee.children[0].material = bare ? mats.skin : mats.bottom;
    rig.plainCrate = true;
    // The Myth Hunter reward: a golden wristband (setHeroBand). Hidden until earned.
    rig.band = spool(rig.arms[1].fore, finish(0xf2c24a), 0.066, 0.07, 0.05, 0, -0.095, 0, 10);
    rig.band.scale.z = 0.95;
    rig.band.castShadow = false;
    rig.band.visible = false;
  }, extra);
}

// --- Head and face -----------------------------------------------------------------------------------------------------

function buildHead(rig, look, m) {
  const { head } = rig;
  const [w, h, d] = rig.shape.face;
  const guy = look.hero === "guy";
  mesh(head, m.skin, headGeo).scale.set(w, h, d);
  // Ears peek out from under the hair.
  for (const side of [-1, 1]) egg(head, m.skin, small, side * w * 0.97, -h * 0.05, -d * 0.02, 0.034, 0.055, 0.04);
  const faceZ = (x, y) => d * 0.985 * Math.sqrt(Math.max(0.05, 1 - (x / (w * 0.97)) ** 2 - (y / (h * 0.98)) ** 2));
  const eyeY = -h * 0.06, eyeX = w * 0.37;
  for (const side of [-1, 1]) {
    const x = side * eyeX;
    const z = faceZ(x, eyeY) - 0.014;
    const eye = egg(head, finish(EYE), small, x, eyeY, z, 0.036, 0.05, 0.022);
    eye.castShadow = false;
    const glint = egg(head, finish(WHITE), detail, x + side * -0.011, eyeY + 0.02, z + 0.018, 0.0105, 0.0125, 0.007);
    glint.castShadow = false;
    // Brows: short and soft, a little raised toward the middle for a friendly look.
    const browY = eyeY + h * 0.26;
    const brow = egg(head, m.hairDark, detail, x, browY, faceZ(x, browY) - 0.006, 0.05, 0.0125, 0.015);
    brow.rotation.z = side * -0.14;
    brow.castShadow = false;
    const cheek = egg(head, m.blush, detail, side * w * 0.6, -h * 0.3, faceZ(side * w * 0.6, -h * 0.3) - 0.004, 0.044, 0.026, 0.012);
    cheek.rotation.y = side * 0.5;
    cheek.castShadow = false;
  }
  const nose = egg(head, m.skinDark, detail, 0, -h * 0.23, faceZ(0, -h * 0.23) + 0.004, 0.026, 0.022, 0.026);
  nose.castShadow = false;
  const mouthY = -h * 0.45;
  cord(head, finish(MOUTH), [[-0.044, mouthY + 0.012, faceZ(-0.044, mouthY)], [0, mouthY - 0.008, faceZ(0, mouthY - 0.008) + 0.004], [0.044, mouthY + 0.012, faceZ(0.044, mouthY)]], 0.0072, 4).castShadow = false;
  void guy;
}

// --- Hair --------------------------------------------------------------------------------------------------------------
// Every style starts from a partial sphere that hugs the head like a skull cap. Tilting it back raises the hairline in
// front and lowers it at the nape; styles then add locks, tufts, curls, curtains and tails on top of that cap.

const D2R = Math.PI / 180;
const capGeos = new Map();
const rotX = (v, a) => new THREE.Vector3(v.x, v.y * Math.cos(a) - v.z * Math.sin(a), v.y * Math.sin(a) + v.z * Math.cos(a));
/** A cap over the head: the part of a sphere around a pole that leans back by `tilt`, out to `rim` degrees from the pole,
 * with every point pushed onto the head's own ellipsoid (so a tilted cap still hugs it everywhere). */
function capGeometry(rim, tilt, w, h, d, grow) {
  const key = [rim, tilt, w, h, d, grow].join();
  if (!capGeos.has(key)) {
    const g = new THREE.SphereGeometry(1, 30, 16, 0, Math.PI * 2, 0, rim * D2R);
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const u = rotX(new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)), -tilt * D2R);
      p.setXYZ(i, u.x * w * grow, u.y * h * grow, u.z * d * grow);
      const nv = new THREE.Vector3(u.x / w, u.y / h, u.z / d).normalize();
      n.setXYZ(i, nv.x, nv.y, nv.z);
    }
    capGeos.set(key, markShared(g));
  }
  return capGeos.get(key);
}
const UP = new THREE.Vector3(0, 1, 0), tmpQ = new THREE.Quaternion();

function buildHair(rig, look, m) {
  const { head } = rig;
  const [w, h, d] = rig.shape.face;
  const R = 1.075; // the cap sits slightly outside the skull
  const style = look.hair;
  const bangs = !["short", "side", "tousled", "curly"].includes(style);
  const front = style === "curly" ? 60 : bangs ? 64 : 56, back = style === "curly" ? 108 : 114;
  const rim = (front + back) / 2, tilt = (back - front) / 2;
  mesh(head, m.hair, capGeometry(rim, tilt, w, h, d, R));
  // A point on the cap (theta from its leaning pole, phi around it; phi 0 is the front), the way along the meridian and outward.
  const dirOf = (theta, phi) => rotX(new THREE.Vector3(Math.sin(theta * D2R) * Math.sin(phi * D2R), Math.cos(theta * D2R), Math.sin(theta * D2R) * Math.cos(phi * D2R)), -tilt * D2R);
  const at = (theta, phi, grow = 1) => { const u = dirOf(theta, phi); return new THREE.Vector3(u.x * w, u.y * h, u.z * d).multiplyScalar(R * grow); };
  const meridian = (theta, phi) => {
    const t = rotX(new THREE.Vector3(Math.cos(theta * D2R) * Math.sin(phi * D2R), -Math.sin(theta * D2R), Math.cos(theta * D2R) * Math.cos(phi * D2R)), -tilt * D2R);
    return new THREE.Vector3(t.x * w, t.y * h, t.z * d).normalize();
  };
  const outward = (theta, phi) => { const u = dirOf(theta, phi); return new THREE.Vector3(u.x / w, u.y / h, u.z / d).normalize(); };
  /** A soft lock lying along the cap: long axis follows `dir` (a unit vector), centred on the surface point. */
  const lock = (mat, theta, phi, dir, len, wide, thick, grow = 1.0, parent = head) => {
    const part = egg(parent, mat, small, 0, 0, 0, wide, len * 0.5, thick);
    part.position.copy(at(theta, phi, grow));
    part.quaternion.copy(tmpQ.setFromUnitVectors(UP, dir));
    return part;
  };
  /** A tuft standing off the cap, leaning by `lean` toward the along-meridian direction. */
  const tuft = (mat, theta, phi, len, wide, lean = 0.5, spin = 0) => {
    const out = outward(theta, phi), along = meridian(theta, phi);
    const side = new THREE.Vector3().crossVectors(out, along);
    const dir = out.clone().addScaledVector(along, lean).addScaledVector(side, spin).normalize();
    const part = egg(head, mat, small, 0, 0, 0, wide, len * 0.5, wide * 0.92);
    part.position.copy(at(theta, phi, 1.0)).addScaledVector(dir, len * 0.3);
    part.quaternion.copy(tmpQ.setFromUnitVectors(UP, dir));
    return part;
  };
  // Soft locks that fall over the forehead from the hairline, optionally swept to one side.
  const fringe = ({ len = 0.1, wide = 0.046, spread = 44, count = 8, sweep = 0, drop = 0 } = {}) => {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const phi = (t - 0.5) * 2 * spread;
      const th = rim - 12 + drop + Math.abs(phi) * 0.05;
      const dir = meridian(th, phi).addScaledVector(new THREE.Vector3(-1, 0, 0), sweep * (1.15 - t)).normalize();
      lock(i % 3 === 1 ? m.hairLight : m.hair, th, phi, dir, len * 1.12 * (0.9 + (i % 2) * 0.25), wide, 0.042, 1.03);
    }
  };

  switch (style) {
    case "short": {
      fringe({ len: 0.1, count: 6, spread: 40, sweep: 0.15 });
      break;
    }
    case "side": {
      // A swept quiff and a side fringe falling toward one cheek.
      tuft(m.hair, 24, -30, 0.14, 0.13, 0.9, 0.3);
      tuft(m.hairLight, 20, -18, 0.12, 0.085, 0.9, 0.35);
      fringe({ len: 0.14, count: 7, spread: 44, sweep: 0.9, wide: 0.058 });
      break;
    }
    case "tousled": {
      const spikes = [[18, 10, 0.5], [18, 130, 0.4], [18, 250, 0.5], [38, -35, 0.8], [38, 40, 0.8], [40, 110, 0.7], [42, -110, 0.7], [62, 180, 0.6], [60, -20, 0.9], [60, 60, 0.9], [60, -70, 0.7]];
      spikes.forEach(([th, ph, lean], i) => tuft(i % 3 ? m.hair : m.hairLight, th, ph, 0.1 + (i % 4) * 0.012, 0.062, lean, (i % 2 ? 1 : -1) * 0.5));
      fringe({ len: 0.11, count: 6, spread: 40, sweep: 0.3, drop: -2 });
      break;
    }
    case "curly": {
      // A cloud of curls: rings of balls hugging the head.
      const ring = (th, count, r, off = 0) => { for (let i = 0; i < count; i++) { const p = at(th, off + i * 360 / count, 1.03); const ball = egg(head, i % 3 ? m.hair : m.hairDark, small, p.x, p.y, p.z, r, r * 0.95, r); void ball; } };
      ring(8, 1, 0.075); ring(24, 6, 0.072, 10); ring(40, 9, 0.07, 0); ring(56, 12, 0.068, 14); ring(72, 14, 0.066, 0); ring(88, 16, 0.064, 8);
      ring(102, 12, 0.06, 20);
      break;
    }
    case "bob": {
      for (const side of [-1, 1]) {
        egg(head, m.hair, small, side * w * 0.9, -h * 0.28, -d * 0.1, 0.1, h * 0.82, d * 0.74);
        egg(head, m.hair, small, side * w * 0.8, -h * 0.82, -d * 0.1, 0.09, 0.06, d * 0.64);
      }
      egg(head, m.hair, accessory, 0, -h * 0.28, -d * 0.55, w * 1.0, h * 0.84, d * 0.5);
      fringe({ len: 0.15, count: 9, spread: 50, drop: 2 });
      break;
    }
    case "long": {
      egg(head, m.hair, accessory, 0, -h * 0.62, -d * 0.5, w * 1.0, h * 1.12, d * 0.64);
      egg(head, m.hair, small, 0, -h * 1.45, -d * 0.58, w * 0.84, h * 0.62, d * 0.44);
      for (const side of [-1, 1]) {
        egg(head, m.hair, small, side * w * 0.92, -h * 0.34, -d * 0.1, 0.09, h * 0.76, d * 0.74);
        egg(head, m.hair, small, side * w * 0.86, -h * 1.1, -d * 0.2, 0.085, h * 0.58, d * 0.5).rotation.z = side * -0.06;
      }
      fringe({ len: 0.15, count: 9, spread: 50, drop: 2, sweep: 0.15 });
      break;
    }
    case "ponytail": {
      fringe({ len: 0.13, count: 8, spread: 46, sweep: 0.5 });
      const tie = egg(head, finish(0xc9533f), small, 0, h * 0.42, -d * 1.0, 0.052, 0.048, 0.048);
      tie.castShadow = false;
      const tail = pivot(head, 0, h * 0.42, -d * 1.04);
      tail.rotation.x = 0.4;
      egg(tail, m.hair, small, 0, -0.06, -0.04, 0.085, 0.13, 0.08);
      egg(tail, m.hair, small, 0, -0.19, -0.05, 0.08, 0.14, 0.075);
      egg(tail, m.hairDark, small, 0, -0.32, -0.04, 0.05, 0.1, 0.05);
      break;
    }
    case "bun": {
      fringe({ len: 0.13, count: 8, spread: 46, sweep: 0.5 });
      egg(head, m.hair, small, 0, h * 1.07, -d * 0.3, 0.125, 0.11, 0.12);
      egg(head, m.hairLight, detail, 0.025, h * 1.13, -d * 0.22, 0.05, 0.036, 0.05);
      egg(head, finish(0xc9533f), small, 0, h * 0.97, -d * 0.3, 0.115, 0.022, 0.11).castShadow = false;
      break;
    }
    default:
      break;
  }
}

// --- Top ---------------------------------------------------------------------------------------------------------------

function buildTop(rig, look, m) {
  const { torso, arms, shape } = rig;
  const { width: W, chest: C, chestHeight: H, depth: D, armWidth: aw, sleeve: s } = shape;
  const tee = look.top === "tee", vest = look.top === "vest", hoodie = look.top === "hoodie", smock = look.top === "smock", sweater = look.top === "sweater";
  const sleeveMat = vest ? m.shirt : m.top;
  const cuffMat = vest ? m.shirt : m.topDark;
  // The base chest egg is the top; the vest wears a shirt underneath.
  if (vest) rig.torso.children.find(c => c.isMesh).material = m.shirt;
  for (const [i, part] of arms.entries()) {
    part.upperMesh.material = tee ? m.skin : sleeveMat;
    part.foreMesh.material = tee || smock ? m.skin : sleeveMat;
    const side = i === 0 ? -1 : 1;
    if (tee) {
      const cap = egg(part.arm, m.top, small, 0, -s * 0.22, 0, aw * 1.13, s * 0.44, aw * 1.13);
      cap.userData.at = 0.22; cap.userData.len = 0.44;
      part.sleeveCap = cap;
      egg(part.arm, m.topDark, small, 0, -s * 0.5, 0, aw * 1.1, 0.014, aw * 1.1); // the hem of the sleeve
      part.sleeveCap.userData.hem = true;
    } else if (smock) {
      const cap = egg(part.arm, m.top, small, 0, -s * 0.5, 0, aw * 1.22, s * 0.72, aw * 1.2); // wide, rolled-up sleeve
      cap.userData.at = 0.5; cap.userData.len = 0.72;
      part.sleeveCap = cap;
      egg(part.fore, m.topDark, small, 0, -s * 0.06, 0, aw * 1.16, 0.026, aw * 1.14);
    } else {
      // A cuff at the wrist.
      egg(part.fore, cuffMat, small, 0, -s * 0.62, 0.012, aw * 0.9, 0.034, aw * 0.88);
    }
    void side;
  }
  const front = (y, k = 0.96) => D * Math.sqrt(Math.max(0.1, 1 - ((y - C) / H) ** 2)) * k;
  // Collar and neckline at the top of the chest.
  const neckY = C + H * 0.8;
  if (tee) {
    egg(torso, m.topDark, small, 0, neckY, 0.012, W * 0.5, 0.04, D * 0.62).castShadow = false;
    egg(torso, m.skin, small, 0, neckY + 0.02, 0.026, W * 0.3, 0.045, D * 0.38).castShadow = false;
  } else if (sweater) {
    egg(torso, m.topDark, small, 0, neckY + 0.005, 0.014, W * 0.54, 0.055, D * 0.66);
    egg(torso, m.skin, small, 0, neckY + 0.04, 0.03, W * 0.28, 0.04, D * 0.34).castShadow = false;
    // A ribbed hem.
    egg(torso, m.topDark, oval, 0, C - H * 0.8, 0, W * 0.74, 0.04, D * 0.74);
  } else if (vest) {
    canvasVest(rig, m.top, m.topDark);
    egg(torso, m.shirt, small, 0, neckY + 0.005, 0.014, W * 0.52, 0.048, D * 0.64);
    egg(torso, m.skin, small, 0, neckY + 0.04, 0.03, W * 0.28, 0.04, D * 0.34).castShadow = false;
    for (const y of [C + H * 0.35, C - H * 0.1, C - H * 0.5]) egg(torso, m.brass, detail, 0, y, front(y) + 0.004, 0.02, 0.02, 0.012);
  } else if (hoodie) {
    egg(torso, m.topDark, small, 0, neckY + 0.0, 0.0, W * 0.6, 0.07, D * 0.74); // hood opening
    egg(torso, m.top, small, 0, neckY - 0.015, -D * 0.5, W * 0.62, 0.115, D * 0.55); // hood lying on the back
    egg(torso, m.skin, small, 0, neckY + 0.045, 0.03, W * 0.28, 0.035, D * 0.3).castShadow = false;
    egg(torso, m.topDark, oval, 0, C - H * 0.8, 0, W * 0.74, 0.04, D * 0.74);
    const pocket = egg(torso, m.topDark, small, 0, C - H * 0.4, front(C - H * 0.4) + 0.004, W * 0.62, 0.075, 0.034);
    pocket.rotation.x = -0.1;
    for (const x of [-0.045, 0.045]) cord(torso, m.cream, [[x, neckY - 0.03, front(neckY - 0.03) + 0.02], [x * 1.2, C + H * 0.35, front(C + H * 0.35) + 0.018], [x * 1.1, C + H * 0.18, front(C + H * 0.18) + 0.016]], 0.0075, 4).castShadow = false;
  } else if (smock) {
    egg(torso, m.topDark, small, 0, neckY + 0.01, 0.01, W * 0.52, 0.06, D * 0.66); // upright collar
    egg(torso, m.skin, small, 0, neckY + 0.045, 0.03, W * 0.28, 0.04, D * 0.3).castShadow = false;
    egg(torso, m.top, oval, 0, C - H * 0.74, 0, W * 1.07, 0.1, D * 1.12); // long loose hem
    for (const side of [-1, 1]) {
      const pocket = egg(torso, m.topDark, small, side * W * 0.5, C - H * 0.5, front(C - H * 0.5, 1.1), 0.075, 0.055, 0.02);
      pocket.rotation.z = side * -0.12;
    }
    cord(torso, m.cream, [[-W * 0.7, C - H * 0.38, front(C - H * 0.38) * 0.6], [-W * 0.35, C - H * 0.34, front(C - H * 0.34) * 1.02], [W * 0.35, C - H * 0.34, front(C - H * 0.34) * 1.02], [W * 0.7, C - H * 0.38, front(C - H * 0.38) * 0.6]], 0.011, 8).castShadow = false;
  }
}

// --- Bottoms -----------------------------------------------------------------------------------------------------------

function buildBottoms(rig, look, m) {
  const { legs, torso, body, shape } = rig;
  const { width: W, chest: C, chestHeight: H, depth: D, armWidth: aw, waist, shoeY } = shape;
  const bare = look.bottom === "shorts" || look.bottom === "skirt";
  for (const leg of legs) {
    const limb = leg.children[0];
    limb.material = bare ? m.skin : m.bottom;
    limb.scale.x *= 1.12; limb.scale.z *= 1.1;
    if (look.bottom === "shorts") {
      egg(leg, m.bottom, small, 0, -shoeY * 0.2, 0, aw * 1.4, shoeY * 0.34, aw * 1.35);
      egg(leg, m.bottomDark, small, 0, -shoeY * 0.5, 0, aw * 1.32, 0.02, aw * 1.26);
      egg(leg, m.cream, small, 0, -shoeY * 0.9, 0, aw * 1.16, 0.045, aw * 1.1); // socks
    } else if (look.bottom === "trousers" || look.bottom === "overalls") {
      egg(leg, m.bottomDark, small, 0, -shoeY * 1.05, 0, aw * 1.3, 0.03, aw * 1.24); // cuff
    }
  }
  if (look.bottom === "trousers") {
    const belt = egg(torso, m.belt, small, 0, C - H * 0.84, 0, W * 0.56, 0.03, D * 0.6);
    belt.castShadow = false;
    egg(torso, m.brass, detail, 0, C - H * 0.84, D * 0.6, 0.026, 0.024, 0.01).castShadow = false;
  } else if (look.bottom === "overalls") {
    const bibY = C - H * 0.22;
    const bib = egg(torso, m.bottom, boot, 0, bibY, D * 0.79, W * 0.62, H * 0.5, D * 0.42);
    bib.rotation.x = -0.04;
    egg(torso, m.bottomDark, small, 0, bibY - H * 0.22, D * 1.1, W * 0.34, 0.052, 0.014); // chest pocket
    for (const side of [-1, 1]) {
      cord(torso, m.bottom, [[side * W * 0.42, bibY + H * 0.34, D * 1.0], [side * W * 0.48, C + H * 0.62, D * 0.62], [side * W * 0.55, C + H * 0.8, D * 0.1], [side * W * 0.6, C + H * 0.78, -D * 0.6]], 0.026, 6);
      egg(torso, m.brass, detail, side * W * 0.42, bibY + H * 0.3, D * 1.02, 0.026, 0.026, 0.012);
    }
    egg(torso, m.bottom, oval, 0, C - H * 0.84, 0, W * 0.72, 0.1, D * 0.74);
  } else if (look.bottom === "skirt") {
    // A flared A-line skirt hanging from the waist, on the body (not the swinging legs).
    const skirt = pivot(body, 0, waist + 0.09, 0);
    const geo = new THREE.CylinderGeometry(0.175, 0.29, 0.3, 18, 1, false);
    mesh(skirt, m.bottom, geo, 0, -0.15, 0);
    const hem = new THREE.CylinderGeometry(0.293, 0.299, 0.04, 18, 1, false);
    mesh(skirt, m.bottomDark, hem, 0, -0.28, 0);
    egg(skirt, m.belt, small, 0, 0.0, 0, 0.18, 0.026, 0.165).castShadow = false;
    rig.skirt = skirt;
  }
}

// --- Shoes and hands ---------------------------------------------------------------------------------------------------

function buildShoes(rig, m) {
  for (const shoe of rig.shoes) {
    const upper = shoe.children[0];
    upper.geometry = small;
    upper.material = m.shoe;
    upper.scale.set(rig.shape.armWidth * 1.3, 0.082, 0.158);
    upper.position.z += 0.014;
    egg(shoe, m.sole, small, 0, -0.04, 0.01, rig.shape.armWidth * 1.36, 0.028, 0.148).castShadow = false;
    egg(shoe, m.shoe, small, 0, 0.012, -0.045, rig.shape.armWidth * 1.14, 0.06, 0.07); // ankle
  }
}

function buildHands(rig, look, m) {
  for (const { hand } of rig.arms) {
    egg(hand, m.skin, small, 0, -0.02, 0.004, 0.056, 0.06, 0.05);
  }
}

// --- Public ------------------------------------------------------------------------------------------------------------

/** The hero as it walks through the world: scaled like the old player, rod reach preserved. Casting distance lives in game/casting.js. */
export function makeWorldPlayer(look) {
  const rig = makeHero(look);
  rig.worldScale = 1.515;
  rig.root.scale.setScalar(rig.worldScale);
  rig.rod.scale.y = 2.75 / (1.44 * rig.worldScale);
  return rig;
}

/** Show or hide the golden wristband (the Myth Hunter milestone reward). */
export function setHeroBand(rig, golden) {
  if (rig.band) rig.band.visible = !!golden;
}
