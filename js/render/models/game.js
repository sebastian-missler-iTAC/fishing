import { ANIMALS_DEMO } from "../../game/hunting.js";
import { GAME_BY_ID } from "../../game/content.js";
import { THREE, finish, faceted, pivot, mesh, egg, sphere, oval, accessory, boot, small, detail } from "./softKit.js";

export const MAMMAL_STATES = ["idle", "walk", "run", "graze", "alert", "sleep", "rest"];
export const BIRD_STATES = ["idle", "walk", "peck", "takeoff", "fly", "glide", "land"];
export const WATER_BIRD_STATES = [...BIRD_STATES, "swim"];

const HUNT_MAMMAL_STATES = [...MAMMAL_STATES, "wounded", "down"];
const HUNT_BIRD_STATES = [...BIRD_STATES, "down"];
const HUNT_WATER_STATES = [...WATER_BIRD_STATES, "down"];
const TAU = Math.PI * 2;
const SIDES = [-1, 1];
const pointedEar = new THREE.LatheGeometry([
  [0.71, -0.68], [1, -0.37], [0.82, 0.18], [0.50, 0.64], [0.17, 0.99], [0, 1.07],
].map(coords => new THREE.Vector2(...coords)), 8);

// Coordinates are local to the root and +Z is the direction of travel.
function hitZones(root, body, vital, height) {
  root.userData.hit = {
    body: { rx: body[0], rz: body[1], cz: body[2] },
    vital: { rx: vital[0], rz: vital[1], cz: vital[2] },
    height,
  };
}

function dot(parent, paint, x, y, z, width) {
  const eye = egg(parent, paint, detail, x, y, z, width, width * 1.22, width * 0.62);
  eye.castShadow = false;
  return eye;
}

/** A tapered neck with both ends tucked inside the existing body and head. */
function neckMesh(xRadius, depth, y, z) {
  const count = 10;
  const rings = 6;
  const coordinates = [];
  const uv = [];
  const faces = [];
  const angle = Math.atan2(z, y);
  for (let ring = 0; ring < rings; ring++) {
    const f = ring / (rings - 1);
    const bend = Math.sin(Math.PI * f) * 0.046;
    const r = 1 - f * 0.42;
    for (let side = 0; side < count; side++) {
      const phase = TAU * side / count;
      const sagittal = Math.sin(phase) * depth * r;
      coordinates.push(Math.cos(phase) * xRadius * r,
        y * f - Math.sin(angle) * sagittal, z * f + Math.cos(angle) * sagittal - bend);
      uv.push(side / count, f);
      if (ring === rings - 1) continue;
      const a = ring * count + side;
      const b = ring * count + (side + 1) % count;
      faces.push(a, a + count, b, b, a + count, b + count);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(coordinates, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}
export function makeMammal(spec) {
  const {
    base, accent, dark = "bark", body: shape, height, face, neck, ears: earSize,
    leg, tail: tailSize, pace = 1.5, hop = 0, build, compact = false, heavy = false,
    neutral = 0, scale = 1, snout = false, trunk, muzzle = true, earInner = true,
  } = spec;
  const [rx, ry, rz] = shape;
  const [hx, hy, hz, headY, headZ] = face;
  const [stance, axle, hip, ankle, pawHeight] = leg;
  const [erx, ery, erz, taper] = earSize;
  const coat = faceted(base);
  const light = faceted(accent);
  const ink = finish(dark);

  const root = new THREE.Group();
  const posture = pivot(root);
  if (Array.isArray(scale)) posture.scale.set(...scale);
  else posture.scale.setScalar(scale);
  const body = pivot(posture);
  const torso = pivot(body, 0, height, 0);
  const [neckWidth, neckDepth, neckY, neckZ] = neck ?? [0, 0, headY, headZ];
  const neckJoint = pivot(body, 0, neckY, neckZ);
  const head = pivot(neckJoint, 0, headY - neckY, headZ - neckZ);
  const tail = pivot(torso, 0, ry * 0.2, -rz * 0.86);
  const parts = compact ? detail : small;
  if (trunk) trunk(torso, { coat, light, ink });
  else egg(torso, coat, compact ? boot : heavy ? sphere : oval, 0, 0, 0, rx, ry, rz);
  if (neck) mesh(neckJoint, coat, neckMesh(neckWidth, neckDepth, headY - neckY, headZ - neckZ));
  if (tailSize) {
    const [tx, ty, tz, tilt] = tailSize;
    egg(tail, light, parts, 0, ty * 0.36, -tz * 0.58, tx, ty, tz).rotation.x = tilt ?? 0;
  }
  egg(head, coat, heavy ? accessory : boot, 0, 0, 0, hx, hy, hz);

  const ears = [];
  const eyes = [];
  for (const side of SIDES) {
    const ear = pivot(head, side * hx * 0.65, hy * 0.62, -hz * 0.21);
    egg(ear, coat, taper ? pointedEar : parts, 0, ery * 0.55, 0, erx, ery, erz);
    if (earInner) egg(ear, taper ? ink : light, detail, 0, ery * 0.60, erz * 0.82, erx * 0.58, ery * 0.7, erz * 0.25);
    ears.push(ear);
    eyes.push(dot(head, ink, side * hx * 0.61, hy * 0.14, hz * 0.77, hx * 0.11));
  }
  if (!muzzle) { /* the spec builds its own face */ } else if (snout) {
    egg(head, coat, small, 0, -hy * 0.19, hz * 0.85, hx * 0.57, hy * 0.49, hz * 0.81);
    egg(head, light, small, 0, -hy * 0.34, hz * 1.27, hx * 0.48, hy * 0.34, hz * 0.43);
    egg(head, ink, detail, 0, -hy * 0.14, hz * 1.64, hx * 0.24, hy * 0.18, hz * 0.17).castShadow = false;
  } else {
    egg(head, light, parts, 0, -hy * 0.33, hz * 0.70, hx * 0.64, hy * 0.49, hz * 0.53);
    egg(head, ink, detail, 0, -hy * 0.18, hz * 1.18, hx * 0.25, hy * 0.18, hz * 0.13).castShadow = false;
  }

  const legs = [];
  for (const end of SIDES) {
    for (const side of SIDES) {
      const knee = pivot(posture, side * stance, hip, end * axle);
      const paw = pivot(knee, 0, -hip + pawHeight, ankle * 0.33);
      const rear = end === -1;
      const length = hip * (rear ? 0.61 : 0.57);
      egg(knee, coat, parts, 0, -hip * 0.36, 0, ankle * (rear ? 1.17 : 1), length, ankle * (rear ? 1.31 : 1));
      egg(paw, ink, heavy ? small : detail, 0, 0, 0, ankle, pawHeight, ankle * 1.36);
      legs.push({ knee, paw, side, end });
    }
  }

  build?.call(spec, { body, torso, head, tail, ears, coat, light, ink });
  let downLift = rx;
  root.update = (_dt, t, state = "idle") => {
    const moving = state === "walk" || state === "run" || state === "wounded";
    const running = state === "run";
    const limping = state === "wounded";
    const resting = state === "sleep" || state === "rest";
    const down = state === "down";
    const alert = state === "alert";
    const grazing = state === "graze";
    const beat = t * TAU * pace * (running ? 1.66 : limping ? 0.72 : 1);
    const stride = moving ? Math.sin(beat) : 0;
    const breath = down ? 0 : Math.sin(t * (resting ? 1.5 : 2.45));
    posture.position.y = down ? downLift : resting ? -hip * 0.30 * posture.scale.y : 0;
    posture.rotation.set(0, 0, down ? Math.PI / 2 : 0);
    if (down) posture.position.x = height * posture.scale.y;
    else posture.position.x = 0;
    body.position.y = moving
      ? -height * 0.029 * Math.cos(beat * 2) + (running ? hop * Math.abs(stride) : 0)
      : height * 0.018 * breath;
    if (grazing && neck) body.position.y -= height * 0.043;
    torso.scale.y = 1 + (resting ? 0.023 : 0.012) * breath;
    torso.rotation.z = moving ? stride * (limping ? 0.11 : 0.042) : 0;
    torso.rotation.x = moving ? Math.cos(beat * 2) * (running ? 0.076 : 0.035) : 0;
    neckJoint.rotation.x = neck ? (grazing ? 1.64 + breath * 0.07 : alert ? -0.16 : resting ? 0.45 : 0.05 * stride) : 0;
    head.position.y = headY - neckY + (!neck && grazing ? -hy * 0.72 : !neck && alert ? hy * 0.18 : 0);
    head.position.z = headZ - neckZ + (!neck && grazing ? hy * 0.22 : 0);
    head.rotation.set(
      neutral + (grazing ? (neck ? -0.84 : 0.62) + 0.09 * breath : alert ? -0.21 : resting ? 0.21 : 0.075 * breath - 0.12 * stride),
      alert ? Math.sin(t * 3.2) * 0.22 : grazing ? 0 : breath * 0.072,
      limping ? 0.10 : 0,
    );
    tail.rotation.set(moving ? 0.13 * Math.cos(beat) : 0.035 * breath,
      down ? 0.52 : Math.sin(moving ? beat - 0.65 : t * 2.45) * (resting ? 0.04 : 0.20), 0);
    const blink = !moving && !down && Math.sin(t * 1.35) > 0.992;
    eyes.forEach(eye => { eye.scale.y = hx * 0.11 * (down || state === "sleep" || blink ? 0.36 : 1.22); });
    ears.forEach((ear, i) => {
      const side = i * 2 - 1;
      const twitch = !moving && !resting && !down ? Math.max(0, Math.sin(t * 1.4 + side * 0.63)) ** 16 * 0.12 : 0;
      ear.rotation.set(alert ? -0.16 : (resting || down ? 0.45 : grazing ? -0.22 : 0.024 * breath),
        0, -side * (alert ? 0.14 : resting || down ? 0.42 : 0.27 + 0.08 * breath + twitch));
    });
    for (const { knee, paw, side, end } of legs) {
      const foot = hop && running ? Math.sin(beat + (end === 1 ? 0 : 1.7)) : stride * side * end;
      const favor = limping && end === 1 && side === -1;
      const swing = foot * (running ? 0.57 : favor ? 0.15 : 0.30);
      knee.rotation.x = down ? -end * 0.55 : resting ? end * 1.02 : moving ? swing : 0;
      knee.rotation.z = down ? side * 0.28 : 0;
      knee.position.y = hip - (resting || down ? 0 : (hip - pawHeight) * (1 - Math.cos(knee.rotation.x)))
        + (moving ? Math.max(0, -foot) * hip * (favor ? 0.08 : 0.25) + Number(favor) * hip * 0.09 : 0);
      paw.rotation.x = -knee.rotation.x * (resting ? 0.7 : 1);
    }
  };
  root.update(0, 0, "down");
  downLift -= new THREE.Box3().setFromObject(root, true).min.y;
  root.update(0, 0);
  return root;
}

function demoScale(shape, species) {
  const x = species.body.rx / shape[0];
  const z = species.body.rz / shape[2];
  return [x, Math.sqrt(x * z), z];
}

function setDemoHit(root, species, height) {
  root.userData.hit = { body: { ...species.body }, vital: { ...species.vital }, height };
}

function huntMammal(spec, options, demoId, boost = 1) {
  const species = ANIMALS_DEMO[demoId];
  const scale = species ? demoScale(spec.body, species) : (spec.scale ?? 1) * boost;
  const root = makeMammal({ ...spec, scale });
  if (options?.protected) return root;
  const [body, vital, height] = spec.hit;
  if (species) setDemoHit(root, species, height * scale[1] / (spec.scale ?? 1));
  else hitZones(root, body.map(n => n * boost), vital.map(n => n * boost), height * boost);
  return root;
}

const hare = {
  base: "wheat", accent: "cream", body: [0.092, 0.105, 0.205], height: 0.161,
  face: [0.074, 0.083, 0.08, 0.242, 0.144], ears: [0.023, 0.079, 0.016],
  leg: [0.065, 0.106, 0.14, 0.032, 0.026], tail: [0.049, 0.047, 0.051],
  compact: true, hop: 0.13, pace: 2.25, hit: [[0.10, 0.191, 0], [0.052, 0.072, 0.07], 0.25],
};
export const makeHare = options => huntMammal(hare, options, "hare");

function foxBrush() {
  const profile = [[0.041, 0], [0.079, 0.10], [0.104, 0.21], [0.11, 0.31],
    [0.086, 0.41], [0.046, 0.48], [0, 0.516]];
  const geometry = new THREE.LatheGeometry(profile.map(point => new THREE.Vector2(...point)), 12);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const distance = position.getY(i);
    position.setXYZ(i, position.getX(i) + distance * 0.61,
      position.getZ(i) + 0.174 * Math.sin(distance * 3.30), -distance * 0.93);
  }
  geometry.computeVertexNormals();
  const normals = geometry.attributes.normal;
  const normal = new THREE.Vector3();
  const other = new THREE.Vector3();
  for (let i = 0; i < profile.length; i++) {
    const end = position.count - profile.length + i;
    normal.fromBufferAttribute(normals, i).add(other.fromBufferAttribute(normals, end)).normalize();
    normals.setXYZ(i, normal.x, normal.y, normal.z);
    normals.setXYZ(end, normal.x, normal.y, normal.z);
  }
  const coat = [];
  const tip = [];
  const facesPerStrip = (profile.length - 1) * 6;
  geometry.index.array.forEach((value, i) => {
    const paletteSlice = i % facesPerStrip < 4 * 6 ? coat : tip;
    paletteSlice.push(value);
  });
  const tipGeometry = geometry.clone();
  geometry.setIndex(coat);
  tipGeometry.setIndex(tip);
  return [geometry, tipGeometry];
}

const fox = {
  base: "russet", accent: "cream", body: [0.13, 0.132, 0.246], height: 0.282,
  face: [0.134, 0.124, 0.139, 0.393, 0.201], ears: [0.044, 0.062, 0.023, true],
  leg: [0.078, 0.159, 0.226, 0.046, 0.037], pace: 1.93, hop: 0.065,
  scale: 0.83, hit: [[0.108, 0.198, 0], [0.061, 0.072, 0.094], 0.34],
  build({ head, tail, light, coat }) {
    for (const side of SIDES) {
      egg(head, light, detail, side * 0.086, -0.054, 0.064, 0.061, 0.042, 0.060).rotation.z = side * 0.20;
    }
    const [brush, tip] = foxBrush();
    mesh(tail, coat, brush);
    mesh(tail, light, tip);
  },
};
export const makeFox = options => huntMammal(fox, options, "fox");

function branch(head, paint, points, radius) {
  const path = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  const segments = points.length + 1;
  const geometry = new THREE.TubeGeometry(path, segments, radius, 4);
  const position = geometry.attributes.position;
  const point = new THREE.Vector3();
  const vertex = new THREE.Vector3();
  for (let ring = 0; ring <= segments; ring++) {
    const phase = ring / segments;
    path.getPointAt(phase, point);
    const taper = 1 - 0.91 * phase ** 1.65;
    for (let column = 0; column <= 4; column++) {
      const index = 5 * ring + column;
      vertex.fromBufferAttribute(position, index).lerp(point, 1 - taper);
      position.setXYZ(index, vertex.x, vertex.y, vertex.z);
    }
  }
  mesh(head, paint, geometry);
}

function antlers({ head, light }, broad) {
  for (const side of SIDES) {
    const x = value => value * side;
    const spread = broad ? 1 : 0.60;
    const path = [[x(0.103), 0.11, -0.066], [x(0.181), 0.28, -0.143],
      [x(0.27 * spread + 0.06), 0.45, -0.215], [x(0.33 * spread + 0.06), 0.55, -0.287]];
    branch(head, light, path, broad ? 0.028 : 0.018);
    branch(head, light, [path[1], [x(0.192), 0.458, -0.052]], 0.014);
    if (broad) {
      branch(head, light, [path[2], [x(0.298), 0.58, -0.132]], 0.017);
      branch(head, light, [path[1], [x(0.285), 0.37, -0.247], [x(0.309), 0.45, -0.248]], 0.013);
    }
  }
}

const deer = {
  base: "wheat", accent: "cream", body: [0.279, 0.344, 0.588], height: 1.02,
  face: [0.155, 0.176, 0.211, 1.46, 0.582], neck: [0.191, 0.219, 0.944, 0.294],
  ears: [0.056, 0.102, 0.035], leg: [0.169, 0.334, 0.859, 0.066, 0.092],
  tail: [0.07, 0.101, 0.074, -0.23], pace: 1.65, hop: 0.19,
  hit: [[0.275, 0.58, 0], [0.164, 0.21, 0.222], 1.28],
  build(parts) {
    antlers(parts, false);
    egg(parts.torso, parts.light, detail, 0, 0.01, -0.514, 0.185, 0.213, 0.09);
  },
};

const stag = {
  ...deer, base: "chestnut", body: [0.344, 0.408, 0.692], height: 1.15,
  face: [0.193, 0.225, 0.239, 1.58, 0.654], neck: [0.263, 0.283, 1.079, 0.326],
  ears: [0.057, 0.103, 0.041], leg: [0.214, 0.41, 0.948, 0.086, 0.087],
  tail: [0.077, 0.111, 0.071], heavy: true, snout: true,
  hit: [[0.34, 0.672, 0], [0.209, 0.263, 0.26], 1.5],
  mane: "bark",
  build(parts) {
    antlers(parts, true);
    // Shaggy neck mane: the dark ruff on the shoulders is what makes a stag read as a stag from above.
    const mane = finish(this.mane);
    egg(parts.body, mane, small, 0, 1.22, 0.56, 0.25, 0.35, 0.27);
  },
};

export const makeRoeDeer = options => huntMammal(deer, options, "roe");
export const makeRedStag = options => huntMammal(stag, options, "stag");
export const makeWhiteStag = options => huntMammal({ ...stag, base: "snow", accent: "fog", dark: "slate", mane: "fog" }, options, "stag");

/** A row of upright bristles (one mesh): each point is [y, z, height, half-width], tips swept back. */
function bristles(parent, paint, points) {
  const positions = [];
  for (const [y, z, h, w] of points) {
    const base = [[-w, y, z + w], [w, y, z + w], [w, y, z - w], [-w, y, z - w]];
    const tip = [0, y + h, z - w * 2.2];
    for (let i = 0; i < 4; i++) positions.push(...base[i], ...base[(i + 1) % 4], ...tip);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  mesh(parent, paint, geometry);
}

/**
 * Wild boar. The silhouette that separates it from a bear: a deep, heavy front with a high shoulder hump and a bristle
 * crest, a slim low rump, short thin legs, a long wedge head ending in a flat dark snout disc, small upright pointed
 * ears, tusks and a thin straight tail with a tuft. `k` scales the design (Old One-Ear is a bigger boar).
 */
function boarSpec(k, extra) {
  const K = n => n * k;
  return {
    base: "espresso", accent: "cream", dark: "charcoal", body: [K(0.369), K(0.391), K(0.642)], height: K(0.58),
    face: [K(0.17), K(0.18), K(0.24), K(0.60), K(0.66)], ears: [K(0.075), K(0.15), K(0.05), true],
    leg: [K(0.2), K(0.44), K(0.30), K(0.062), K(0.07)], pace: 1.44, neutral: 0.06, muzzle: false, earInner: false,
    hit: [[0.35, 0.61, 0], [0.219, 0.228, 0.214], 0.99],
    trunk(torso, { coat, ink }) {
      egg(torso, coat, oval, 0, K(-0.05), K(-0.27), K(0.30), K(0.28), K(0.42)); // slim, low rump
      egg(torso, coat, sphere, 0, K(0.02), K(0.19), K(0.369), K(0.35), K(0.43)); // deep heavy chest
      egg(torso, coat, oval, 0, K(0.2), K(0.12), K(0.27), K(0.2), K(0.36)); // shoulder hump
      bristles(torso, ink, [[0.17, 0.52, 0.07, 0.04], [0.31, 0.40, 0.095, 0.045], [0.38, 0.29, 0.11, 0.05],
        [0.40, 0.17, 0.115, 0.05], [0.38, 0.05, 0.10, 0.045], [0.32, -0.07, 0.09, 0.045], [0.25, -0.2, 0.075, 0.04],
        [0.19, -0.33, 0.06, 0.036], [0.13, -0.46, 0.05, 0.034]].map(point => point.map((n, i) => K(i > 1 ? n * 0.85 : n))));
    },
    build({ head, tail, coat, light, ink, ears }) {
      egg(head, coat, small, 0, K(-0.04), K(0.27), K(0.105), K(0.10), K(0.22)); // long wedge muzzle
      egg(head, ink, small, 0, K(-0.04), K(0.485), K(0.1), K(0.09), K(0.038)).castShadow = false; // flat snout disc
      for (const side of SIDES) {
        branch(head, light, [[side * K(0.08), K(-0.09), K(0.35)], [side * K(0.125), K(-0.07), K(0.45)],
          [side * K(0.122), K(0.04), K(0.495)]], K(0.026)); // tusks
      }
      branch(tail, coat, [[0, 0, 0], [0, K(-0.06), K(-0.07)], [0, K(-0.15), K(-0.1)]], K(0.013));
      egg(tail, ink, detail, 0, K(-0.19), K(-0.105), K(0.03), K(0.06), K(0.03));
      extra?.({ ears });
    },
  };
}
const boar = boarSpec(1);
export const makeWildBoar = options => huntMammal(boar, options, "boar");

const oldBoar = {
  ...boarSpec(1.19, ({ ears }) => {
    // A shortened, folded ear establishes the silhouette without a visible injury.
    ears[0].scale.set(0.91, 0.34, 1.44);
  }),
  base: "bark", accent: "wheat", dark: "charcoal",
  hit: [[0.407, 0.734, 0], [0.246, 0.257, 0.294], 1.2],
};
export const makeOldOneEar = options => huntMammal(oldBoar, options, null, 1.42);

function hooks({ head, ink }, size) {
  for (const side of SIDES) {
    branch(head, ink, [[side * size * 0.43, 0.102, -0.065], [side * size * 0.54, size * 0.94, -0.13],
      [side * size * 0.61, size * 1.37, -0.21], [side * size * 0.66, size * 1.32, -0.29]], size * 0.11);
  }
}

const chamois = {
  base: "leather", accent: "oat", body: [0.219, 0.271, 0.475], height: 0.786,
  face: [0.139, 0.151, 0.178, 1.108, 0.438], neck: [0.15, 0.165, 0.74, 0.225],
  ears: [0.049, 0.082, 0.035], leg: [0.14, 0.282, 0.641, 0.054, 0.075],
  tail: [0.046, 0.071, 0.066], pace: 1.77, hop: 0.112,
  hit: [[0.218, 0.452, 0], [0.131, 0.165, 0.175], 1.03],
  build(parts) {
    hooks(parts, 0.228);
    for (const side of SIDES) {
      egg(parts.head, parts.ink, detail, side * 0.090, 0.034, 0.136, 0.024, 0.091, 0.048).rotation.z = side * -0.36;
    }
  },
};
export const makeChamois = options => huntMammal(chamois, options, null, 1.28);

const goat = {
  ...chamois, base: "oat", accent: "snow", body: [0.285, 0.315, 0.515], height: 0.792,
  face: [0.163, 0.186, 0.196, 1.117, 0.465], neck: [0.181, 0.186, 0.74, 0.245],
  leg: [0.179, 0.294, 0.641, 0.069, 0.077],
  hit: [[0.278, 0.491, 0], [0.175, 0.181, 0.185], 1.06],
  build(parts) {
    hooks(parts, 0.285);
    egg(parts.head, parts.light, small, 0, -0.191, 0.114, 0.07, 0.137, 0.078);
  },
};
export const makeMountainGoat = options => huntMammal(goat, options, null, 1.28);

const ram = {
  ...goat, base: "fog", accent: "slate", body: [0.325, 0.349, 0.585], height: 0.837, heavy: true,
  hit: [[0.312, 0.562, 0], [0.185, 0.22, 0.212], 1.12],
  build(parts) {
    for (const side of SIDES) {
      branch(parts.head, parts.light, [[side * 0.10, 0.12, -0.068], [side * 0.222, 0.205, -0.165],
        [side * 0.294, 0.112, -0.245], [side * 0.278, -0.037, -0.235],
        [side * 0.206, -0.131, -0.107], [side * 0.197, -0.098, 0.008]], 0.053);
    }
  },
};
export const makeSilverhornRam = options => huntMammal(ram, options, null, 1.28);

export function makeBird(spec) {
  const {
    base, accent, dark = "bark", body: shape, height, head: headShape, neck: neckShape,
    tail: tailShape, bill: billShape, wings: wingShape, pace = 1.8, water = false,
    scale = [1, 1, 1], raiseInFlight = true,
    crest, build, smoothHead = false, roundedWings = false, headPaint = "accent", billPaint = "dark", wingPaint = "dark", toePaint = "dark",
  } = spec;
  const [rx, ry, rz] = shape;
  const [hx, hy, hz] = headShape;
  const [bx, by, bz] = billShape ?? [hx * 0.63, hy * 0.29, hz * 0.60];
  const [wx, wy, wz] = wingShape ?? [rx * 0.85, ry * 0.24, rz * 0.82];
  const paints = { base: faceted(base), accent: faceted(accent), dark: faceted(dark) };
  const root = new THREE.Group();
  const posture = pivot(root);
  posture.scale.set(...scale);
  const abdomen = pivot(posture, 0, height, 0);
  const neck = pivot(abdomen, 0, ry * 0.24, rz * 0.49);
  const [nx, ny, nz, rise, forward] = neckShape ?? [hx * 0.74, hy * 0.74, hz * 0.62, ry * 0.61, rz * 0.1];
  egg(abdomen, paints.base, boot, 0, 0, 0, rx, ry, rz);
  const neckL = egg(neck, paints[headPaint], small, 0, rise * 0.36, forward * 0.36, nx, ny, nz);
  neckL.rotation.x = Math.atan2(forward, rise);
  const head = pivot(neck, 0, rise, forward);

  egg(head, paints[headPaint], smoothHead ? boot : small, 0, 0, 0, hx, hy, hz);
  egg(head, paints[billPaint], detail, 0, -hy * 0.11, hz + bz * 0.62, bx, by, bz);
  for (const side of SIDES) {
    dot(head, paints.dark, side * hx * 0.80, hy * 0.17, hz * 0.31, hx * 0.145);
  }
  if (crest) {
    const [ex, ey, ez] = crest;
    egg(head, paints.accent, detail, 0, hy * 0.84 + ey * 0.25, -ez * 0.32, ex, ey, ez).rotation.x = -0.36;
  }

  const tail = pivot(abdomen, 0, ry * 0.22, -rz * 0.8);
  if (tailShape) {
    const [tx, ty, tz, tilt] = tailShape;
    egg(tail, paints[wingPaint], small, 0, 0, -tz * 0.61, tx, ty, tz).rotation.x = tilt ?? 0;
  }
  const wings = [];
  const feet = [];
  for (const side of SIDES) {
    const wing = pivot(abdomen, side * rx * 0.80, ry * 0.23, -rz * 0.04);
    const wingLeaf = egg(wing, paints[wingPaint], roundedWings ? boot : small, side * wx * 0.68, 0, -wz * 0.23, wx, wy, wz);
    wings.push({ wing, wingLeaf });
    const foot = pivot(posture, side * rx * 0.44, height - ry * 0.56, rz * 0.09);
    egg(foot, paints[toePaint], detail, 0, -(height - ry * 0.64) * 0.61, 0,
      hx * 0.17, (height - ry * 0.58) * 0.59, hx * 0.19);
    egg(foot, paints[toePaint], detail, 0, -(height - ry * 0.56) + hy * 0.14, hz * 0.30,
      hx * (water ? 0.51 : 0.35), hy * 0.18, hz * (water ? 0.61 : 0.53));
    feet.push(foot);
  }
  build?.({ abdomen, head, neck, wings: wings.map(part => part.wing), tail, ...paints });
  let downLift = rx;

  root.update = (_dt, t, state = "idle") => {
    const down = state === "down";
    const swimming = state === "swim";
    const lifting = state === "takeoff";
    const landing = state === "land";
    const flapping = lifting || state === "fly" || landing;
    const gliding = state === "glide";
    const airborne = flapping || gliding;
    const groundedWalk = state === "walk";
    const pecking = state === "peck";
    const breath = down ? 0 : Math.sin(t * 3);
    const flap = Math.sin(t * TAU * pace * 1.55);
    const step = Math.sin(t * TAU * pace);
    const progress = THREE.MathUtils.smoothstep(t, 0, 1.3);
    const peck = pecking ? Math.max(0, Math.sin(t * TAU * 1.6)) ** 1.8 : 0;
    const lift = lifting ? progress * 0.44 : landing ? (1 - progress) * 0.44 : airborne ? 0.44 + 0.029 * flap : 0;
    posture.position.set(
      down ? height * scale[1] : 0,
      down ? downLift : swimming ? (-height * 0.58 + 0.013 * breath) * scale[1]
        : raiseInFlight ? lift * scale[1] : 0,
      0,
    );
    posture.rotation.set(lifting ? -0.19 * (1 - progress) : landing ? 0.21 * (1 - progress) : 0, 0,
      down ? Math.PI / 2 : 0);
    abdomen.position.y = height + (groundedWalk ? 0.035 * ry * Math.abs(step) : 0.015 * ry * breath);
    abdomen.rotation.set(0.43 * peck - (swimming ? 0.06 : 0), 0, 0);
    neck.rotation.set(peck * (water ? 0.51 : 0.84) + (airborne ? 0.24 : 0), 0, 0);
    head.rotation.set(0.29 * peck + 0.053 * breath, !airborne && !pecking ? breath * 0.12 : 0, 0);
    tail.rotation.x = airborne ? -0.13 + flap * 0.052 : breath * 0.073;
    for (let i = 0; i < wings.length; i++) {
      const side = i * 2 - 1;
      const { wing, wingLeaf } = wings[i];
      wingLeaf.scale.x = wx * (airborne ? 1 : 0.57);
      wingLeaf.position.x = side * wx * (airborne ? 0.76 : 0.33);
      wing.rotation.set(0, side * (airborne ? 0.1 : 0.30),
        side * (flapping ? 0.1 + 0.87 * flap : gliding ? 0.07 + 0.08 * breath : -1.43));
      feet[i].rotation.set(airborne ? 1.21 - (landing ? progress * 1.14 : 0) : groundedWalk ? side * step * 0.62 : 0, 0, 0);
      feet[i].visible = !swimming;
    }
  };
  root.update(0, 0, "down");
  downLift -= new THREE.Box3().setFromObject(root, true).min.y;
  root.update(0, 0);
  return root;
}

/**
 * demoId: a shared demo species whose ellipses the model takes over. legendId: a demo species to size the model by.
 * fitId: a game species (content.js) to size the model by, so the bird fills its hit ellipse (geese, turkey).
 */
function huntBird(spec, options, demoId, legendId, fitId) {
  const [rx, ry, rz] = spec.body;
  const species = ANIMALS_DEMO[demoId];
  const minimum = Math.max(1, 0.3 / rz);
  const target = species ?? ANIMALS_DEMO[legendId] ?? GAME_BY_ID[fitId];
  const scale = target ? demoScale(spec.body, target) : [minimum, minimum, minimum];
  const root = makeBird({ ...spec, scale, raiseInFlight: options?.raiseInFlight ?? true });
  if (options?.protected) return root;
  const height = (spec.height + ry * 0.83) * scale[1];
  if (species) setDemoHit(root, species, height);
  else hitZones(root, [rx * scale[0], rz * scale[2], 0],
    [rx * 0.58 * scale[0], rz * 0.35 * scale[2], rz * 0.29 * scale[2]], height);
  return root;
}

const pheasant = {
  base: "russet", accent: "spruce", dark: "bark", body: [0.087, 0.095, 0.156], height: 0.158,
  head: [0.049, 0.055, 0.05], neck: [0.042, 0.081, 0.046, 0.146, 0.002],
  tail: [0.040, 0.021, 0.158, 0.27], wings: [0.107, 0.019, 0.128], bill: [0.020, 0.014, 0.033],
  pace: 2.12, smoothHead: true,
  build({ abdomen, head, base, dark }) {
    for (const side of SIDES) {
      egg(head, base, detail, side * 0.043, 0.012, 0.015, 0.013, 0.019, 0.026);
      egg(abdomen, dark, detail, side * 0.072, 0.043, -0.051, 0.016, 0.019, 0.067).rotation.x = -0.15;
    }
  },
};
export const makePheasant = options => huntBird(pheasant, options, "pheasant");

const turkey = {
  base: "chestnut", accent: "clay", dark: "bark", body: [0.139, 0.131, 0.184], height: 0.185,
  head: [0.043, 0.052, 0.047], neck: [0.037, 0.093, 0.045, 0.169, 0.005],
  wings: [0.111, 0.036, 0.141], bill: [0.024, 0.017, 0.031], pace: 1.44,
  build({ tail, head, accent, dark }) {
    for (let i = -3; i <= 3; i++) {
      const angle = i * 0.26;
      egg(tail, dark, detail, Math.sin(angle) * 0.132, Math.cos(angle) * 0.172, -0.04,
        0.055, 0.135, 0.033).rotation.z = -angle;
    }
    egg(head, accent, detail, 0.028, -0.039, 0.058, 0.017, 0.046, 0.016);
  },
};
export const makeWildTurkey = options => huntBird(turkey, options, null, null, "turkey");

const mallard = {
  base: "fog", accent: "spruce", dark: "wheat", body: [0.102, 0.090, 0.169], height: 0.121,
  head: [0.060, 0.063, 0.064], neck: [0.047, 0.067, 0.048, 0.111, 0.020],
  tail: [0.055, 0.026, 0.08, 0.34], wings: [0.116, 0.023, 0.141],
  bill: [0.042, 0.018, 0.067], water: true, pace: 1.65, smoothHead: true, roundedWings: true,
  build({ neck, base }) {
    egg(neck, base, detail, 0, 0.051, 0.010, 0.051, 0.015, 0.054);
  },
};
export const makeMallard = options => huntBird(mallard, options);

const goose = {
  base: "slate", accent: "fog", dark: "umber", body: [0.139, 0.116, 0.242], height: 0.174,
  head: [0.054, 0.059, 0.066], neck: [0.047, 0.169, 0.049, 0.294, 0.071],
  wings: [0.151, 0.028, 0.191], tail: [0.071, 0.029, 0.101, 0.17], bill: [0.035, 0.023, 0.053],
  wingPaint: "accent", water: true, pace: 1.38, smoothHead: true, roundedWings: true,
};
export const makeGreylagGoose = options => huntBird(goose, options, null, null, "goose");

const grouse = {
  base: "wheat", accent: "chestnut", dark: "charcoal", body: [0.125, 0.105, 0.119], height: 0.125,
  head: [0.053, 0.052, 0.050], tail: [0.079, 0.031, 0.075, 0.45], wings: [0.104, 0.025, 0.093],
  crest: [0.027, 0.028, 0.053], pace: 1.96,
  build({ abdomen, accent }) {
    for (const side of SIDES) {
      for (let i = 0; i < 2; i++) {
        egg(abdomen, accent, detail, side * (0.070 + i * 0.016), 0.088 - i * 0.025, -0.03 - i * 0.046,
          0.021, 0.017, 0.031);
      }
    }
  },
};
export const makeGrouse = options => huntBird(grouse, options);
export const makePtarmigan = options => huntBird({
  ...grouse, base: "snow", accent: "snow", dark: "slate", crest: null,
  wingPaint: "base", headPaint: "base",
  build({ head, dark }) {
    egg(head, dark, detail, 0, -0.017, 0.042, 0.027, 0.015, 0.019);
  },
}, options);

const woodcock = {
  base: "leather", accent: "wheat", dark: "espresso", smoothHead: true, body: [0.092, 0.088, 0.124], height: 0.146,
  head: [0.066, 0.059, 0.068], bill: [0.014, 0.013, 0.089],
  wings: [0.093, 0.018, 0.102], tail: [0.043, 0.022, 0.053, 0.18], pace: 1.42,
  build({ head, dark }) {
    for (const side of SIDES) {
      egg(head, dark, detail, side * 0.051, 0.026, -0.019, 0.018, 0.017, 0.036).rotation.z = -side * 0.38;
    }
  },
};
export const makeWoodcock = options => huntBird(woodcock, options);

export const makeGoldenPheasant = options => huntBird({
  ...pheasant, base: "honey", accent: "russet", dark: "espresso", crest: [0.034, 0.035, 0.065],
  headPaint: "base", wingPaint: "accent", build: null,
}, options, null, "pheasant");

export const makeGhostGoose = options => huntBird({
  ...goose, base: "fog", accent: "snow", dark: "slate",
}, options, null, null, "game_ghost_goose");

function bundle(clothName, tieName) {
  const root = new THREE.Group();
  const cloth = finish(clothName);
  const thread = finish(tieName);
  egg(root, cloth, boot, 0, 0.084, 0, 0.166, 0.088, 0.125);
  egg(root, cloth, small, 0, 0.174, 0, 0.063, 0.033, 0.053);
  const bow = pivot(root, 0, 0.153, 0);
  const ring = new THREE.TorusGeometry(0.050, 0.009, 4, 10).rotateX(Math.PI / 2);
  mesh(bow, thread, ring);
  for (const side of SIDES) {
    egg(bow, thread, detail, side * 0.035, 0.026, 0, 0.034, 0.012, 0.023).rotation.z = side * 0.44;
  }
  return root;
}
export const makeFurBundle = () => bundle("wheat", "bark");
export const makeFeatherBundle = () => bundle("cream", "slate");

export function makeArrow() {
  const root = new THREE.Group();
  const wood = finish("wheat");
  const feather = finish("russet");
  const head = finish("slate");
  mesh(root, wood, new THREE.CylinderGeometry(0.013, 0.013, 0.554, 6), 0, 0.055).rotation.x = Math.PI / 2;
  egg(root, head, detail, 0, 0.055, 0.283, 0.019, 0.017, 0.057);
  const back = pivot(root, 0, 0.055, -0.196);
  for (let i = 0; i < 3; i++) {
    const rib = pivot(back);
    rib.rotation.z = i * TAU / 3;
    egg(rib, feather, detail, 0, 0.023, 0, 0.009, 0.034, 0.069).rotation.x = 0.23;
  }
  return root;
}

export const GAME = [
  { id: "hare", name: "Hare", make: makeHare, states: HUNT_MAMMAL_STATES, budget: 600 },
  { id: "fox", name: "Red fox", make: makeFox, states: HUNT_MAMMAL_STATES, budget: 1000 },
  { id: "roe-deer", name: "Roe deer", make: makeRoeDeer, states: HUNT_MAMMAL_STATES, budget: 1500 },
  { id: "red-stag", name: "Red stag", make: makeRedStag, states: HUNT_MAMMAL_STATES, budget: 1500 },
  { id: "wild-boar", name: "Wild boar", make: makeWildBoar, states: HUNT_MAMMAL_STATES, budget: 1500 },
  { id: "chamois", name: "Chamois", make: makeChamois, states: HUNT_MAMMAL_STATES, budget: 1500 },
  { id: "mountain-goat", name: "Mountain goat", make: makeMountainGoat, states: HUNT_MAMMAL_STATES, budget: 1500 },
  { id: "pheasant", name: "Pheasant", make: makePheasant, states: HUNT_BIRD_STATES, budget: 600 },
  { id: "wild-turkey", name: "Wild turkey", make: makeWildTurkey, states: HUNT_BIRD_STATES, budget: 600 },
  { id: "mallard", name: "Mallard", make: makeMallard, states: HUNT_WATER_STATES, budget: 600 },
  { id: "greylag-goose", name: "Greylag goose", make: makeGreylagGoose, states: HUNT_WATER_STATES, budget: 600 },
  { id: "grouse", name: "Grouse", make: makeGrouse, states: HUNT_BIRD_STATES, budget: 600 },
  { id: "ptarmigan", name: "Ptarmigan", make: makePtarmigan, states: HUNT_BIRD_STATES, budget: 600 },
  { id: "woodcock", name: "Woodcock", make: makeWoodcock, states: HUNT_BIRD_STATES, budget: 600 },
  { id: "white-stag", name: "White Stag", make: makeWhiteStag, states: HUNT_MAMMAL_STATES, budget: 1500 },
  { id: "old-one-ear", name: "Old One-Ear", make: makeOldOneEar, states: HUNT_MAMMAL_STATES, budget: 1500 },
  { id: "silverhorn-ram", name: "Silverhorn Ram", make: makeSilverhornRam, states: HUNT_MAMMAL_STATES, budget: 1500 },
  { id: "golden-pheasant", name: "Golden Pheasant", make: makeGoldenPheasant, states: HUNT_BIRD_STATES, budget: 600 },
  { id: "ghost-goose", name: "Ghost Goose", make: makeGhostGoose, states: HUNT_WATER_STATES, budget: 600 },
  { id: "fur-bundle", name: "Fur bundle", make: makeFurBundle, states: [], budget: 600 },
  { id: "feather-bundle", name: "Feather bundle", make: makeFeatherBundle, states: [], budget: 600 },
  { id: "arrow", name: "Arrow", make: makeArrow, states: [], budget: 150 },
];
