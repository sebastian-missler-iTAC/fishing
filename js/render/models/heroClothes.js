// Tops and bottoms of the hero (look.top, look.bottom), built on the body's frame (people.js `proportions`). Some cuts belong to
// one body: the girl has a cropped top, blouse, cardigan, sundress, a skirt and a long skirt, the guy a henley, flannel shirt, work
// jacket, vest and work trousers; sweater, hoodie, smock, T-shirt, trousers, shorts and overalls are shared. The girl also gets
// hips (an egg in the colour of her bottoms) so she has a waist, the guy a straight torso and rounded shoulders.
import { THREE, pivot, mesh, egg, cord, oval, boot, small, detail } from "./softKit.js";
import { canvasVest } from "./people.js";

const SHORT_SLEEVES = new Set(["tee", "crop", "dress"]);

/** A thin ring around the torso at height y (follows the chest egg's width there). */
function ring(rig, mat, y, thick = 0.014, grow = 1.02) {
  const { width: W, chest: C, chestHeight: H, depth: D } = rig.shape;
  const k = Math.sqrt(Math.max(0.05, 1 - ((y - C) / H) ** 2)) * grow;
  const part = egg(rig.torso, mat, oval, 0, y, 0, W * k, thick, D * k);
  part.castShadow = false;
  return part;
}

/** A thin strip lying on the chest egg from y0 to y1 at sideways offset x (a placket, a stripe), following its curve. */
function surfaceCord(rig, mat, x, y0, y1, radius) {
  const { width: W, chest: C, chestHeight: H, depth: D } = rig.shape;
  const points = [];
  for (let i = 0; i <= 5; i++) {
    const y = y0 + (y1 - y0) * i / 5;
    points.push([x, y, D * Math.sqrt(Math.max(0.04, 1 - ((y - C) / H) ** 2 - (x / W) ** 2)) + 0.006]);
  }
  const part = cord(rig.torso, mat, points, radius, 6, 3);
  part.castShadow = false;
  return part;
}

export function buildTop(rig, look, m) {
  const { torso, arms, shape } = rig;
  const { width: W, chest: C, chestHeight: H, depth: D, armWidth: aw, sleeve: s } = shape;
  const style = look.top;
  const guy = look.hero === "guy";
  const base = torso.children.find(c => c.isMesh);
  const short = SHORT_SLEEVES.has(style), smock = style === "smock", vest = style === "vest", blouse = style === "blouse";
  const sleeveMat = vest ? m.shirt : m.top;
  const cuffMat = vest ? m.shirt : m.topDark;
  // The base chest egg is the top; the vest wears a shirt underneath, the cardigan a lighter top, a cropped top shows skin.
  if (vest) base.material = m.shirt;
  if (style === "cardigan") base.material = m.shirt;
  if (style === "crop") base.material = m.skin;
  for (const part of arms) {
    part.upperMesh.material = short ? m.skin : sleeveMat;
    part.foreMesh.material = short || smock ? m.skin : sleeveMat;
    if (short && style !== "dress") {
      const cap = egg(part.arm, m.top, small, 0, -s * 0.22, 0, aw * 1.13, s * 0.44, aw * 1.13);
      cap.userData.at = 0.22; cap.userData.len = 0.44;
      part.sleeveCap = cap;
      egg(part.arm, m.topDark, small, 0, -s * 0.5, 0, aw * 1.1, 0.014, aw * 1.1); // the hem of the sleeve
      part.sleeveCap.userData.hem = true;
    } else if (style === "dress") {
      const cap = egg(part.arm, m.top, small, 0, -s * 0.13, 0, aw * 1.4, s * 0.4, aw * 1.36); // a little puff sleeve
      cap.userData.at = 0.18; cap.userData.len = 0.3;
      part.sleeveCap = cap;
    } else if (smock) {
      const cap = egg(part.arm, m.top, small, 0, -s * 0.5, 0, aw * 1.22, s * 0.72, aw * 1.2); // wide, rolled-up sleeve
      cap.userData.at = 0.5; cap.userData.len = 0.72;
      part.sleeveCap = cap;
      egg(part.fore, m.topDark, small, 0, -s * 0.06, 0, aw * 1.16, 0.026, aw * 1.14);
    } else if (blouse) {
      egg(part.fore, m.top, small, 0, -s * 0.3, 0, aw * 1.3, s * 0.52, aw * 1.26); // full, billowy sleeve
      egg(part.fore, m.shirt, small, 0, -s * 0.62, 0.012, aw * 0.98, 0.036, aw * 0.95); // cuff
    } else {
      egg(part.fore, cuffMat, small, 0, -s * 0.62, 0.012, aw * 0.9, 0.034, aw * 0.88); // a cuff at the wrist
    }
    if (guy) egg(part.arm, short ? m.top : sleeveMat, small, 0, -0.012, 0, aw * 1.28, aw * 1.2, aw * 1.24); // a rounded shoulder
  }
  const front = (y, k = 0.96) => D * Math.sqrt(Math.max(0.1, 1 - ((y - C) / H) ** 2)) * k;
  const neckY = C + H * 0.8;
  const neck = (width = 0.28, lift = 0.04, rim = null) => {
    if (rim) egg(torso, rim, small, 0, neckY + 0.005, 0.014, W * 0.54, 0.055, D * 0.66);
    egg(torso, m.skin, small, 0, neckY + lift, 0.03, W * width, 0.04, D * width * 1.2).castShadow = false;
  };
  const buttons = (x, n, y0, y1, mat = m.cream) => {
    for (let i = 0; i < n; i++) { const y = y0 + (y1 - y0) * i / Math.max(1, n - 1); egg(torso, mat, detail, x, y, front(y) + 0.004, 0.0185, 0.0185, 0.012).castShadow = false; }
  };
  switch (style) {
    case "tee":
      egg(torso, m.topDark, small, 0, neckY, 0.012, W * 0.5, 0.04, D * 0.62).castShadow = false;
      egg(torso, m.skin, small, 0, neckY + 0.02, 0.026, W * 0.3, 0.045, D * 0.38).castShadow = false;
      break;
    case "crop": {
      // A short bodice over the chest with bare midriff below.
      const bodice = egg(torso, m.top, oval, 0, C + H * 0.3, 0, W * 0.985, H * 0.76, D * 0.985);
      void bodice;
      egg(torso, m.topDark, oval, 0, C - H * 0.43, 0, W * 0.8, 0.016, D * 0.76).castShadow = false; // the hem
      egg(torso, m.topDark, small, 0, neckY, 0.012, W * 0.5, 0.04, D * 0.62).castShadow = false;
      egg(torso, m.skin, small, 0, neckY + 0.02, 0.026, W * 0.34, 0.05, D * 0.4).castShadow = false;
      break;
    }
    case "blouse": {
      neck(0.3, 0.045, m.top);
      // A peter-pan collar and a small bow.
      for (const side of [-1, 1]) {
        const flap = egg(torso, m.shirt, small, side * W * 0.27, neckY - 0.01, front(neckY - 0.01, 0.99), W * 0.3, 0.036, 0.03);
        flap.rotation.z = side * -0.5;
      }
      egg(torso, m.accent, small, 0, neckY - 0.05, front(neckY - 0.05) + 0.006, 0.02, 0.02, 0.016).castShadow = false;
      for (const side of [-1, 1]) {
        const wing = egg(torso, m.accent, small, side * 0.03, neckY - 0.06, front(neckY - 0.06) + 0.002, 0.034, 0.018, 0.012);
        wing.rotation.z = side * 0.4;
      }
      buttons(0, 3, C + H * 0.3, C - H * 0.3);
      egg(torso, m.top, oval, 0, C - H * 0.8, 0, W * 0.98, 0.07, D * 0.98); // a soft flare at the hem
      break;
    }
    case "cardigan": {
      // Two open fronts over a lighter top, with a ribbed edge and buttons.
      neck(0.3, 0.045, m.shirt);
      for (const side of [-1, 1]) {
        egg(torso, m.top, oval, side * W * 0.5, C, 0, W * 0.64, H * 1.0, D * 1.045);
        surfaceCord(rig, m.topDark, side * W * 0.11, C + H * 0.75, C - H * 0.8, 0.007);
      }
      buttons(W * 0.1, 4, C + H * 0.5, C - H * 0.5, m.brass);
      egg(torso, m.topDark, oval, 0, C - H * 0.86, 0, W * 0.84, 0.035, D * 0.86);
      break;
    }
    case "dress": {
      egg(torso, m.skin, small, 0, neckY + 0.02, 0.03, W * 0.36, 0.055, D * 0.44).castShadow = false; // a scoop neck
      egg(torso, m.topDark, small, 0, neckY - 0.004, 0.01, W * 0.5, 0.032, D * 0.6).castShadow = false;
      ring(rig, m.bottom, C - H * 0.5, 0.034, 1.03); // a sash at the waist
      egg(torso, m.bottom, small, W * 0.2, C - H * 0.5, front(C - H * 0.5, 1.0) + 0.012, 0.03, 0.03, 0.016).castShadow = false;
      break;
    }
    case "sweater":
      egg(torso, m.topDark, small, 0, neckY + 0.005, 0.014, W * 0.54, 0.055, D * 0.66);
      egg(torso, m.skin, small, 0, neckY + 0.04, 0.03, W * 0.28, 0.04, D * 0.34).castShadow = false;
      egg(torso, m.topDark, oval, 0, C - H * 0.8, 0, W * 0.74, 0.04, D * 0.74); // a ribbed hem
      break;
    case "henley": {
      egg(torso, m.topDark, small, 0, neckY + 0.005, 0.014, W * 0.52, 0.05, D * 0.64);
      egg(torso, m.skin, small, 0, neckY + 0.04, 0.03, W * 0.24, 0.036, D * 0.3).castShadow = false;
      surfaceCord(rig, m.shirt, 0, C + H * 0.72, C + H * 0.26, 0.011); // the placket
      buttons(0, 3, C + H * 0.62, C + H * 0.36, m.cream);
      egg(torso, m.topDark, oval, 0, C - H * 0.82, 0, W * 0.8, 0.03, D * 0.8);
      break;
    }
    case "flannel": {
      neck(0.28, 0.04, m.topDark);
      for (const side of [-1, 1]) {
        const flap = egg(torso, m.topDark, small, side * W * 0.2, neckY - 0.02, front(neckY - 0.02, 0.99), W * 0.22, 0.04, 0.026);
        flap.rotation.z = side * -0.7;
      }
      // Plaid: a few bands round the chest and two stripes down the front.
      for (const y of [C + H * 0.5, C + H * 0.05, C - H * 0.4]) ring(rig, m.topDark, y, 0.017);
      for (const x of [-W * 0.55, W * 0.55]) surfaceCord(rig, m.topDark, x, C + H * 0.6, C - H * 0.8, 0.007);
      surfaceCord(rig, m.shirt, 0, C + H * 0.7, C - H * 0.8, 0.007); // the placket
      buttons(0, 4, C + H * 0.55, C - H * 0.5, m.cream);
      const pocket = egg(torso, m.topDark, small, W * 0.45, C + H * 0.15, front(C + H * 0.15, 0.995) + 0.004, 0.05, 0.05, 0.014);
      pocket.rotation.y = 0.35;
      for (const part of arms) egg(part.arm, m.topDark, small, 0, -s * 0.4, 0, aw * 1.04, 0.014, aw * 1.02);
      break;
    }
    case "jacket": {
      // A work jacket: collar, zip, pockets, a shirt showing in the V and a ribbed waistband.
      surfaceCord(rig, m.shirt, 0, C + H * 0.8, C + H * 0.05, 0.022);
      egg(torso, m.skin, small, 0, neckY + 0.045, 0.03, W * 0.24, 0.036, D * 0.3).castShadow = false;
      for (const side of [-1, 1]) {
        const flap = egg(torso, m.topDark, small, side * W * 0.22, neckY - 0.005, front(neckY - 0.005, 0.99) + 0.004, W * 0.24, 0.05, 0.03);
        flap.rotation.z = side * -0.8;
      }
      egg(torso, m.topDark, small, 0, neckY + 0.012, -D * 0.1, W * 0.52, 0.05, D * 0.7); // the collar band behind the neck
      cord(torso, m.brass, [[0, C + H * 0.2, front(C + H * 0.2) + 0.012], [0, C - H * 0.4, front(C - H * 0.4) + 0.012], [0, C - H * 0.8, front(C - H * 0.8) + 0.008]], 0.0065, 3, 3).castShadow = false;
      for (const side of [-1, 1]) {
        const pocket = egg(torso, m.topDark, small, side * W * 0.48, C + H * 0.02, front(C + H * 0.02, 1.0) + 0.002, 0.056, 0.05, 0.018);
        pocket.rotation.y = side * 0.45;
      }
      egg(torso, m.topDark, oval, 0, C - H * 0.8, 0, W * 0.9, 0.05, D * 0.9);
      break;
    }
    case "vest":
      canvasVest(rig, m.top, m.topDark);
      egg(torso, m.shirt, small, 0, neckY + 0.005, 0.014, W * 0.52, 0.048, D * 0.64);
      egg(torso, m.skin, small, 0, neckY + 0.04, 0.03, W * 0.28, 0.04, D * 0.34).castShadow = false;
      for (const y of [C + H * 0.35, C - H * 0.1, C - H * 0.5]) egg(torso, m.brass, detail, 0, y, front(y) + 0.004, 0.02, 0.02, 0.012);
      break;
    case "hoodie": {
      egg(torso, m.topDark, small, 0, neckY + 0.0, 0.0, W * 0.6, 0.07, D * 0.74); // hood opening
      egg(torso, m.top, small, 0, neckY - 0.015, -D * 0.5, W * 0.62, 0.115, D * 0.55); // hood lying on the back
      egg(torso, m.skin, small, 0, neckY + 0.045, 0.03, W * 0.28, 0.035, D * 0.3).castShadow = false;
      egg(torso, m.topDark, oval, 0, C - H * 0.8, 0, W * 0.74, 0.04, D * 0.74);
      const pocket = egg(torso, m.topDark, small, 0, C - H * 0.4, front(C - H * 0.4) + 0.004, W * 0.62, 0.075, 0.034);
      pocket.rotation.x = -0.1;
      for (const x of [-0.045, 0.045]) cord(torso, m.cream, [[x, neckY - 0.03, front(neckY - 0.03) + 0.02], [x * 1.2, C + H * 0.35, front(C + H * 0.35) + 0.018], [x * 1.1, C + H * 0.18, front(C + H * 0.18) + 0.016]], 0.0075, 4).castShadow = false;
      break;
    }
    case "smock": {
      egg(torso, m.topDark, small, 0, neckY + 0.01, 0.01, W * 0.52, 0.06, D * 0.66); // upright collar
      egg(torso, m.skin, small, 0, neckY + 0.045, 0.03, W * 0.28, 0.04, D * 0.3).castShadow = false;
      egg(torso, m.top, oval, 0, C - H * 0.74, 0, W * 1.07, 0.1, D * 1.12); // long loose hem
      for (const side of [-1, 1]) {
        const pocket = egg(torso, m.topDark, small, side * W * 0.5, C - H * 0.5, front(C - H * 0.5, 1.1), 0.075, 0.055, 0.02);
        pocket.rotation.z = side * -0.12;
      }
      cord(torso, m.cream, [[-W * 0.7, C - H * 0.38, front(C - H * 0.38) * 0.6], [-W * 0.35, C - H * 0.34, front(C - H * 0.34) * 1.02], [W * 0.35, C - H * 0.34, front(C - H * 0.34) * 1.02], [W * 0.7, C - H * 0.38, front(C - H * 0.38) * 0.6]], 0.011, 8).castShadow = false;
      break;
    }
    default:
      break;
  }
  // The neck: thin for the girl, thick for the guy.
  egg(torso, m.skin, small, 0, C + H * 0.93, 0.012, guy ? 0.066 : 0.043, 0.07, guy ? 0.06 : 0.04).castShadow = false;
}

// --- Bottoms -----------------------------------------------------------------------------------------------------------

/** A skirt hanging from the waist on the body (not on the swinging legs): a cone `length` long, flaring to `hemR`. */
function skirt(rig, mat, hemMat, length, hemR, waistR = 0.175) {
  const { body, shape } = rig;
  const node = pivot(body, 0, shape.waist + 0.09, 0);
  mesh(node, mat, new THREE.CylinderGeometry(waistR, hemR, length, 18, 1, false), 0, -length / 2, 0);
  mesh(node, hemMat, new THREE.CylinderGeometry(hemR * 0.998, hemR * 1.01, 0.04, 18, 1, false), 0, -length + 0.02, 0);
  rig.skirt = node;
  return node;
}

export function buildBottoms(rig, look, m) {
  const { legs, torso, shape } = rig;
  const { width: W, chest: C, chestHeight: H, depth: D, armWidth: aw, shoeY } = shape;
  const girl = look.hero === "girl";
  const dress = look.top === "dress";
  const style = dress ? "dress" : look.bottom;
  const bare = dress || ["shorts", "skirt", "longskirt"].includes(style);
  for (const leg of legs) {
    const limb = leg.children[0];
    limb.material = bare ? m.skin : m.bottom;
    limb.scale.x *= 1.12; limb.scale.z *= 1.1;
    if (style === "shorts") {
      egg(leg, m.bottom, small, 0, -shoeY * 0.2, 0, aw * 1.4, shoeY * 0.34, aw * 1.35);
      egg(leg, m.bottomDark, small, 0, -shoeY * 0.5, 0, aw * 1.32, 0.02, aw * 1.26);
      egg(leg, m.cream, small, 0, -shoeY * 0.9, 0, aw * 1.16, 0.045, aw * 1.1); // socks
    } else if (style === "trousers" || style === "overalls" || style === "cargo") {
      egg(leg, m.bottomDark, small, 0, -shoeY * 1.05, 0, aw * 1.3, 0.03, aw * 1.24); // cuff
    }
    if (style === "cargo") {
      const side = leg.position.x < 0 ? -1 : 1;
      const pocket = egg(leg, m.bottomDark, small, side * aw * 1.15, -shoeY * 0.28, 0.012, 0.03, 0.065, 0.07); // a thigh pocket
      pocket.rotation.z = side * -0.06;
      egg(leg, m.bottomDark, small, 0, -shoeY * 0.62, aw * 0.9, aw * 0.9, 0.045, 0.03); // a knee patch
    }
  }
  // The girl's hips: a soft egg in the colour of her trousers, so the waist reads under the top.
  if (girl && ["trousers", "shorts", "overalls"].includes(style)) egg(torso, m.bottom, oval, 0, C - H * 0.9, 0, W * 1.17, 0.085, D * 1.14);
  if (style === "trousers" || style === "cargo") {
    egg(torso, m.belt, small, 0, C - H * 0.84, 0, W * 0.56, 0.03, D * 0.6).castShadow = false;
    if (!girl) egg(torso, m.brass, detail, 0, C - H * 0.84, D * 0.6, 0.026, 0.018, 0.012).castShadow = false; // a buckle
  } else if (style === "overalls") {
    const bibY = C - H * 0.22;
    const bib = egg(torso, m.bottom, boot, 0, bibY, D * 0.79, W * 0.62, H * 0.5, D * 0.42);
    bib.rotation.x = -0.04;
    egg(torso, m.bottomDark, small, 0, bibY - H * 0.22, D * 1.1, W * 0.34, 0.052, 0.014); // chest pocket
    for (const side of [-1, 1]) {
      cord(torso, m.bottom, [[side * W * 0.42, bibY + H * 0.34, D * 1.0], [side * W * 0.48, C + H * 0.62, D * 0.62], [side * W * 0.55, C + H * 0.8, D * 0.1], [side * W * 0.6, C + H * 0.78, -D * 0.6]], 0.026, 6);
      egg(torso, m.brass, detail, side * W * 0.42, bibY + H * 0.3, D * 1.02, 0.026, 0.026, 0.012);
    }
    egg(torso, m.bottom, oval, 0, C - H * 0.84, 0, W * 0.72, 0.1, D * 0.74);
  } else if (style === "skirt") {
    const node = skirt(rig, m.bottom, m.bottomDark, 0.3, 0.29);
    egg(node, m.belt, small, 0, 0.0, 0, 0.18, 0.026, 0.165).castShadow = false;
  } else if (style === "longskirt") {
    const node = skirt(rig, m.bottom, m.bottomDark, 0.44, 0.34);
    egg(node, m.belt, small, 0, 0.0, 0, 0.18, 0.026, 0.165).castShadow = false;
  } else if (style === "dress") {
    skirt(rig, m.top, m.topDark, 0.4, 0.325, 0.18);
  }
}
