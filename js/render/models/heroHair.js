// Hair and hats of the hero (look.hair, look.hat). Every hair style starts from a partial sphere that hugs the head like a skull
// cap; styles then add locks, tufts, curls, curtains and tails. With a hat on, the styles that stand up from the crown (short,
// tousled, curly, bun, ...) shrink to the cap plus sideburns and a nape lock under the hat, and the long ones keep falling
// below it. Hats are a few shared-material meshes on the head (a cut dome, a brim, a band), so they cost a handful of draws.
import { THREE, finish, pivot, mesh, egg, cord, small, accessory, detail, oval } from "./softKit.js";
import { markShared } from "../kit.js";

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

/** Styles whose hair stands up or sits on the crown: under a hat they reduce to the cap, sideburns and a nape lock. */
const CROWN_STYLES = new Set(["short", "side", "tousled", "curly", "bun", "crop", "pixie"]);
const NO_BANGS = new Set(["short", "side", "tousled", "curly", "crop"]);

export function buildHair(rig, look, m) {
  const { head } = rig;
  const [w, h, d] = rig.shape.face;
  const style = look.hair;
  const hatted = look.hat !== "none";
  const R = style === "crop" ? 1.045 : 1.075; // the cap sits slightly outside the skull
  const bangs = !NO_BANGS.has(style);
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
  const tie = (parent, x, y, z, r = 0.05) => { const t = egg(parent, m.accent, small, x, y, z, r, r * 0.9, r); t.castShadow = false; return t; };

  if (hatted && CROWN_STYLES.has(style)) {
    // Under a hat: the cap, sideburns past the ears and a lock at the nape (a bun stays as a low knot).
    for (const side of [-1, 1]) egg(head, m.hair, small, side * w * 0.9, h * 0.02, -d * 0.12, 0.05, h * 0.42, d * 0.5);
    egg(head, m.hair, small, 0, -h * 0.1, -d * 0.82, w * 0.8, h * 0.4, d * 0.2);
    if (style === "bun") egg(head, m.hair, small, 0, -h * 0.2, -d * 1.0, 0.1, 0.09, 0.09);
    return;
  }

  switch (style) {
    case "crop": {
      fringe({ len: 0.05, count: 5, spread: 30, wide: 0.04 });
      break;
    }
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
      const ring = (th, count, r, off = 0) => { for (let i = 0; i < count; i++) { const p = at(th, off + i * 360 / count, 1.03); egg(head, i % 3 ? m.hair : m.hairDark, small, p.x, p.y, p.z, r, r * 0.95, r); } };
      ring(8, 1, 0.075); ring(24, 6, 0.072, 10); ring(40, 9, 0.07, 0); ring(56, 12, 0.068, 14); ring(72, 14, 0.066, 0); ring(88, 16, 0.064, 8);
      ring(102, 12, 0.06, 20);
      break;
    }
    case "surfer": {
      // Wavy, mid-length, pushed back from the face: tufts on top, curtains to the jaw and a flipped-out nape.
      if (!hatted) [[20, 20, 0.5], [30, -40, 0.7], [34, 60, 0.7], [58, 150, 0.6], [58, -150, 0.6]].forEach(([th, ph, lean], i) => tuft(i % 2 ? m.hair : m.hairLight, th, ph, 0.1, 0.062, lean, (i % 2 ? 1 : -1) * 0.4));
      for (const side of [-1, 1]) {
        egg(head, m.hair, small, side * w * 0.92, -h * 0.22, -d * 0.1, 0.075, h * 0.62, d * 0.62);
        egg(head, m.hairDark, small, side * w * 0.9, -h * 0.74, -d * 0.1, 0.07, 0.055, d * 0.52).rotation.z = side * -0.35;
      }
      egg(head, m.hair, accessory, 0, -h * 0.3, -d * 0.58, w * 0.98, h * 0.78, d * 0.46);
      egg(head, m.hairDark, small, 0, -h * 0.86, -d * 0.74, w * 0.82, 0.06, d * 0.4);
      if (!hatted) fringe({ len: 0.12, count: 7, spread: 44, sweep: 0.5 });
      break;
    }
    case "pixie": {
      // Short and cropped with a long, side-swept fringe, soft tufts on top and sideburns past the ears.
      tuft(m.hair, 30, 40, 0.07, 0.08, 0.8, 0.3);
      tuft(m.hairLight, 36, -20, 0.07, 0.07, 0.8, -0.3);
      fringe({ len: 0.14, count: 8, spread: 46, sweep: 0.7, wide: 0.052 });
      for (const side of [-1, 1]) egg(head, m.hair, small, side * w * 0.9, -h * 0.06, -d * 0.1, 0.05, h * 0.5, d * 0.54);
      egg(head, m.hair, small, 0, -h * 0.28, -d * 0.74, w * 0.8, h * 0.36, d * 0.24);
      break;
    }
    case "bob": {
      for (const side of [-1, 1]) {
        egg(head, m.hair, small, side * w * 0.9, -h * 0.28, -d * 0.1, 0.1, h * 0.82, d * 0.74);
        egg(head, m.hair, small, side * w * 0.8, -h * 0.82, -d * 0.1, 0.09, 0.06, d * 0.64);
      }
      egg(head, m.hair, accessory, 0, -h * 0.28, -d * 0.55, w * 1.0, h * 0.84, d * 0.5);
      if (!hatted) fringe({ len: 0.15, count: 9, spread: 50, drop: 2 });
      break;
    }
    case "long": {
      egg(head, m.hair, accessory, 0, -h * 0.62, -d * 0.5, w * 1.0, h * 1.12, d * 0.64);
      egg(head, m.hair, small, 0, -h * 1.45, -d * 0.58, w * 0.84, h * 0.62, d * 0.44);
      for (const side of [-1, 1]) {
        egg(head, m.hair, small, side * w * 0.92, -h * 0.34, -d * 0.1, 0.09, h * 0.76, d * 0.74);
        egg(head, m.hair, small, side * w * 0.86, -h * 1.1, -d * 0.2, 0.085, h * 0.58, d * 0.5).rotation.z = side * -0.06;
      }
      if (!hatted) fringe({ len: 0.15, count: 9, spread: 50, drop: 2, sweep: 0.15 });
      break;
    }
    case "braid": {
      // Hair gathered into one plait that lies over the back, a side-swept fringe and the fullness kept close to the head.
      if (!hatted) fringe({ len: 0.14, count: 8, spread: 46, sweep: 0.55 });
      for (const side of [-1, 1]) egg(head, m.hair, small, side * w * 0.9, -h * 0.12, -d * 0.12, 0.07, h * 0.6, d * 0.62);
      egg(head, m.hair, accessory, 0, -h * 0.22, -d * 0.62, w * 0.92, h * 0.7, d * 0.4);
      const plait = pivot(head, 0, -h * 0.5, -d * 0.98);
      plait.rotation.x = 0.16;
      for (let i = 0; i < 7; i++) {
        const k = i / 6;
        egg(plait, i % 2 ? m.hairDark : m.hair, small, (i % 2 ? 1 : -1) * 0.012, -0.04 - i * 0.07, -0.012 * i, 0.062 - k * 0.022, 0.052, 0.058 - k * 0.016);
      }
      tie(plait, 0, -0.04 - 7 * 0.07, -0.08, 0.04);
      break;
    }
    case "pigtails": {
      if (!hatted) fringe({ len: 0.13, count: 8, spread: 46, sweep: 0.2 });
      egg(head, m.hair, accessory, 0, -h * 0.2, -d * 0.6, w * 0.92, h * 0.62, d * 0.38);
      for (const side of [-1, 1]) {
        egg(head, m.hair, small, side * w * 0.9, -h * 0.02, -d * 0.1, 0.06, h * 0.5, d * 0.6);
        const tail = pivot(head, side * w * 0.9, h * 0.1, -d * 0.4);
        tail.rotation.z = side * 0.4;
        tie(tail, 0, 0, 0, 0.048);
        egg(tail, m.hair, small, 0, -0.08, 0, 0.075, 0.1, 0.07);
        egg(tail, m.hair, small, 0, -0.19, 0, 0.07, 0.12, 0.065);
        egg(tail, m.hairDark, small, 0, -0.29, 0, 0.045, 0.08, 0.045);
      }
      break;
    }
    case "ponytail": {
      if (!hatted) fringe({ len: 0.13, count: 8, spread: 46, sweep: 0.5 });
      tie(head, 0, h * 0.42, -d * 1.0);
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
      egg(head, m.accent, small, 0, h * 0.97, -d * 0.3, 0.115, 0.022, 0.11).castShadow = false;
      break;
    }
    default:
      break;
  }
}

// --- Hats --------------------------------------------------------------------------------------------------------------

const domeGeos = new Map(), torusGeo = markShared(new THREE.TorusGeometry(1, 0.1, 5, 22));
/** The upper part of a unit sphere down to height `cut` (-1..1), for a hat crown. */
function dome(cut) {
  const key = cut.toFixed(3);
  if (!domeGeos.has(key)) domeGeos.set(key, markShared(new THREE.SphereGeometry(1, 22, 12, 0, Math.PI * 2, 0, Math.acos(Math.max(-1, Math.min(1, cut))))));
  return domeGeos.get(key);
}
const frustumGeos = new Map();
function frustum(top, bottom, height, open = false) {
  const key = [top, bottom, height, open].join();
  if (!frustumGeos.has(key)) frustumGeos.set(key, markShared(new THREE.CylinderGeometry(top, bottom, height, 20, 1, open)));
  return frustumGeos.get(key);
}

/** A ring (hat band, beanie cuff) of ellipse radii rx, rz around the head at height y; `tube` is its thickness. */
function band(head, mat, y, rx, rz, tube) {
  const ring = mesh(head, mat, torusGeo, 0, y, 0);
  ring.scale.set(rx, rz, tube / 0.1);
  ring.rotation.x = Math.PI / 2;
  ring.castShadow = false;
  return ring;
}

const HAT_TILT = { straw: -0.2, cap: -0.3, beanie: -0.26, bucket: -0.2, souwester: -0.14 };

export function buildHat(rig, look, m) {
  if (look.hat === "none") return;
  // Every hat is worn pushed back a little on a pivot of its own: from the high game camera the crown and brim would
  // otherwise cover the eyes (check any change with tools/hero-lab.html, view "zoom").
  const head = pivot(rig.head);
  head.rotation.x = HAT_TILT[look.hat] ?? -0.16;
  const [w, h, d] = rig.shape.face;
  const rimY = h * 0.3; // every hat sits on the forehead, above the brows
  /** A crown: the upper part of a sphere centred at `cy`, half-height `sy`, cut off at the rim height. */
  const crown = (mat, cy, sy, sx = 1.16, sz = 1.18) => {
    const part = mesh(head, mat, dome((rimY - cy) / sy), 0, cy, 0);
    part.scale.set(w * sx, sy, d * sz);
    return part;
  };
  switch (look.hat) {
    case "straw": {
      crown(m.straw, h * 0.1, h * 1.1);
      const brim = egg(head, m.straw, oval, 0, rimY, -d * 0.1, w * 1.8, 0.02, d * 1.46); // short in front, so the camera still sees the face
      brim.rotation.x = -0.12;
      band(head, m.hat, rimY + h * 0.07, w * 1.15, d * 1.18, 0.018);
      const bow = egg(head, m.hat, small, 0, rimY + h * 0.08, -d * 1.17, 0.04, 0.03, 0.025);
      bow.castShadow = false;
      break;
    }
    case "cap": {
      crown(m.hat, h * 0.45, h * 0.7, 1.2, 1.22);
      band(head, m.hatDark, rimY + h * 0.02, w * 1.13, d * 1.15, 0.012);
      const visor = egg(head, m.hatDark, small, 0, rimY + h * 0.02, d * 1.03, w * 0.74, 0.016, d * 0.35);
      visor.rotation.x = 0.1;
      egg(head, m.hatDark, detail, 0, h * 1.14, 0, 0.022, 0.014, 0.022).castShadow = false;
      break;
    }
    case "beanie": {
      mesh(head, m.hat, dome((h * 0.24) / (h * 1.18)), 0, 0, 0).scale.set(w * 1.1, h * 1.18, d * 1.13);
      band(head, m.hatLight, h * 0.27, w * 1.06, d * 1.09, 0.03);
      egg(head, m.hatLight, small, 0, h * 1.2, 0, 0.05, 0.045, 0.05);
      break;
    }
    case "bucket": {
      const body = mesh(head, m.hat, frustum(0.9, 1, 1), 0, rimY + h * 0.36, 0);
      body.scale.set(w * 1.16, h * 0.72, d * 1.2);
      const brim = mesh(head, m.hat, frustum(1, 1.5, 0.06, true), 0, rimY - 0.004, -d * 0.1);
      brim.rotation.x = -0.12;
      brim.scale.set(w * 1.15, 1, d * 1.05);
      band(head, m.hatDark, rimY + h * 0.1, w * 1.14, d * 1.18, 0.016);
      break;
    }
    case "souwester": {
      crown(m.hat, h * 0.1, h * 1.05, 1.14, 1.16);
      const front = egg(head, m.hat, oval, 0, rimY + 0.004, d * 0.92, w * 1.3, 0.016, d * 0.4);
      front.rotation.x = 0.1;
      const flap = egg(head, m.hat, oval, 0, rimY - h * 0.42, -d * 1.05, w * 1.2, h * 0.62, d * 0.3);
      flap.rotation.x = -0.34;
      band(head, m.hatDark, rimY + h * 0.06, w * 1.13, d * 1.15, 0.014);
      for (const side of [-1, 1]) cord(head, m.hatDark, [[side * w * 1.0, rimY - h * 0.1, 0], [side * w * 0.86, -h * 0.5, d * 0.28], [side * w * 0.3, -h * 1.0, d * 0.6]], 0.0045, 4, 3).castShadow = false;
      break;
    }
    default:
      break;
  }
}
