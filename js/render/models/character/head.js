import * as THREE from 'three';

const TAU = Math.PI * 2;
const SIDES = 20;

// Height, half-width, front depth, back depth, center. The girl's chin
// tapers under full cheeks, while the guy's broad jaw rises to a flatter crown.
const PROFILES = {
  girl: [
    [-.56, .10, .09, .11, .012], [-.51, .29, .24, .20, .018],
    [-.40, .42, .335, .29, .015], [-.24, .52, .395, .36, 0],
    [-.06, .565, .426, .412, 0], [.12, .557, .42, .431, -.009],
    [.31, .495, .36, .399, -.022], [.46, .39, .28, .322, -.041],
    [.55, .235, .168, .225, -.04], [.577, .025, .02, .02, -.04],
  ],
  guy: [
    [-.555, .24, .12, .13, .02], [-.515, .395, .25, .23, .008],
    [-.435, .495, .32, .316, 0], [-.28, .54, .38, .376, -.002],
    [-.09, .56, .412, .404, -.008], [.10, .566, .42, .417, -.013],
    [.29, .538, .379, .408, -.019], [.44, .47, .31, .347, -.026],
    [.54, .315, .213, .241, -.035], [.573, .035, .028, .028, -.041],
  ],
};

export const matte = color => new THREE.MeshStandardMaterial({ color, roughness: .88, flatShading: true });
export const tint = (color, other, mix) => new THREE.Color(color).lerp(new THREE.Color(other), mix);

export const headLevels = body => PROFILES[body].map(([y]) => y).reverse();

export function headRing(body, y) {
  const profile = PROFILES[body];
  const high = profile.findIndex(row => row[0] >= y);
  if (high < 0) return profile.at(-1).slice(1);
  if (!high) return profile[0].slice(1);
  const a = profile[high - 1], b = profile[high];
  const t = (y - a[0]) / (b[0] - a[0]);
  return a.slice(1).map((value, i) => THREE.MathUtils.lerp(value, b[i + 1], t));
}

export function ringPoint([width, front, back, center], y, angle) {
  const sin = Math.sin(angle), cos = Math.cos(angle);
  const plane = .84;
  return [
    Math.sign(sin) * Math.abs(sin) ** plane * width,
    y,
    center + Math.sign(cos) * Math.abs(cos) ** plane * (cos >= 0 ? front : back),
  ];
}

export function faceZ(body, x, y) {
  const ring = headRing(body, y);
  const angle = Math.asin(Math.min(.999, Math.abs(x) / ring[0]) ** (1 / .84));
  const step = TAU / SIDES;
  const start = Math.floor(angle / step) * step;
  const [ax, , az] = ringPoint(ring, y, start);
  const [bx, , bz] = ringPoint(ring, y, start + step);
  return THREE.MathUtils.lerp(az, bz, (Math.abs(x) - ax) / (bx - ax)) + .005;
}

function skull(body, skin, rosy) {
  const positions = [], indices = [], colors = [];
  const complexion = new THREE.Color(skin);
  const cheek = tint(skin, '#cb5360', rosy ? .68 : .24);
  for (const [y, ...ring] of PROFILES[body]) {
    for (let side = 0; side < SIDES; side++) {
      const point = ringPoint(ring, y, side * TAU / SIDES);
      positions.push(...point);
      const [x, , z] = point;
      const weight = z > .18 ? Math.exp(-(((Math.abs(x) - .36) / .16) ** 2 + ((y + .18) / .16) ** 2)) : 0;
      colors.push(...complexion.clone().lerp(cheek, weight).toArray());
    }
  }
  const last = positions.length / 3 - SIDES;
  for (let side = 0; side < SIDES; side++) {
    const next = (side + 1) % SIDES;
    indices.push(0, next, side, last, last + side, last + next);
    for (let row = 0; row < last; row += SIDES) {
      indices.push(row + side, row + next, row + next + SIDES, row + side, row + next + SIDES, row + side + SIDES);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = matte('#ffffff');
  material.vertexColors = true;
  return new THREE.Mesh(geometry, material);
}

function ellipsoid(parent, material, position, size, sides = 10, rings = 6) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, sides, rings), material);
  mesh.position.set(...position);
  mesh.scale.set(...size);
  parent.add(mesh);
  return mesh;
}

function stroke(parent, material, points, width) {
  const path = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  parent.add(new THREE.Mesh(new THREE.TubeGeometry(path, points.length * 2, width, 5), material));
}

function surfacePatch(parent, material, points, indices) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  parent.add(new THREE.Mesh(geometry, material));
}

export function buildHead(look) {
  const head = new THREE.Group();
  const { body, face, skin, hairColor } = look;
  const girl = body === 'girl';
  const atFace = (x, y, depth = 0) => [x, y, faceZ(body, x, y) + depth];
  const skinTone = matte(skin);
  const lip = matte(tint(skin, '#742d35', .67));
  const brow = matte(tint(hairColor, '#4b2d26', .66));
  const espresso = matte('#38251f');
  const whites = new THREE.MeshBasicMaterial({ color: '#fff1d2' });
  const freckles = matte(tint(skin, '#753629', .66));
  const lids = [], eyes = [];
  head.add(skull(body, skin, face === 'rosy'));

  const frames = face === 'glasses' ? matte('#5a433d') : null;

  for (const side of [-1, 1]) {
    const ear = ellipsoid(head, skinTone, [side * .546, -.12, .0], [girl ? .126 : .112, girl ? .158 : .136, .09], 9, 6);
    ear.rotation.z = side * -.31;
    const inset = ellipsoid(head, matte(tint(skin, '#b75955', .39)), [side * .589, -.13, .066], [.048, .074, .024], 8, 4);
    inset.rotation.z = side * -.32;

    const x = side * (girl ? .205 : .211), y = girl ? -.065 : -.075;
    const eye = new THREE.Group();
    eye.position.set(...atFace(x, y, .008));
    eye.rotation.y = side * .24;
    eye.rotation.z = side * (girl ? .08 : -.047);
    const eyeHeight = face === 'sleepy' ? .054 : girl ? .086 : .059;
    ellipsoid(eye, espresso, [0, 0, 0], [girl ? .061 : .074, eyeHeight, .021], 12, 6);
    ellipsoid(eye, whites, [-.017, eyeHeight * .34, .019], [.015, .017, .004], 7, 4);
    ellipsoid(eye, whites, [.018, -eyeHeight * .34, .019], [.006, .006, .003], 6, 3);
    const lid = new THREE.Group();
    const wink = face === 'sleepy' ? .020 : .011;
    stroke(lid, espresso, [[-.058, wink, .008], [0, -.006, .021], [.061, wink, .008]], .009);
    lid.position.copy(eye.position);
    lid.rotation.copy(eye.rotation);
    lids.push(lid);
    eyes.push(eye);
    head.add(eye, lid);

    const browY = girl ? .092 : .079;
    stroke(head, brow, [
      atFace(x - side * .065, browY, .013),
      atFace(x, browY + (girl ? .032 : .024), .014),
      atFace(x + side * .073, browY + (girl ? .008 : .019), .014),
    ], girl ? .010 : .015);

    if (face === 'freckles') {
      const specks = [[.249, -.171, .013], [.314, -.146, .013], [.368, -.166, .010], [.34, -.202, .009], [.408, -.19, .008]];
      for (const [dx, dy, size] of specks) {
        const spot = new THREE.Mesh(new THREE.CircleGeometry(size, 6), freckles);
        spot.position.set(...atFace(side * dx, dy + side * .011, .008));
        spot.rotation.y = side * .39;
        spot.scale.y = .82;
        head.add(spot);
      }
    }
    if (frames) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(.117, .011, 5, 16), frames);
      rim.position.set(...atFace(x, y, .064));
      rim.scale.y = .88;
      rim.rotation.y = side * .23;
      head.add(rim);
      stroke(head, frames, [[x + side * .105, y + .021, rim.position.z - .021],
        [side * .445, y + .027, .296], [side * .565, y + .021, .055]], .01);
    }
  }

  if (frames) {
    stroke(head, frames, [[-.10, -.058, .458], [0, -.034, .48], [.10, -.058, .458]], .011);
  }
  const noseY = girl ? -.165 : -.162;
  const noseWidth = girl ? .055 : .072;
  const nose = [atFace(-noseWidth, noseY - .045), atFace(0, noseY + .074),
    atFace(noseWidth, noseY - .045), atFace(0, noseY - .066), atFace(0, noseY - .025, girl ? .066 : .093)];
  surfacePatch(head, matte(tint(skin, '#ca7062', .27)), nose, [0, 4, 1, 1, 4, 2, 2, 4, 3, 3, 4, 0]);

  if (face === 'beard' || face === 'stubble') {
    const full = face === 'beard';
    const points = [];
    for (const [width, y, dip] of [[.368, full ? -.277 : -.363, .11], [.372, full ? -.316 : -.385, .086],
      [.308, -.412, .056], [.182, -.483, .035], [.08, -.524, .009]]) {
      for (let column = 0; column <= 12; column++) {
        const t = (column - 6) / 6;
        points.push(atFace(t * width, y + dip * t ** 2, full ? .023 : .010));
      }
    }
    const indices = [];
    for (let row = 0; row < 4; row++) {
      for (let column = 0; column < 12; column++) {
        const a = row * 13 + column, b = a + 13;
        indices.push(a, b, b + 1, a, b + 1, a + 1);
      }
    }
    const pigment = tint(hairColor, '#432b26', .51);
    surfacePatch(head, matte(full ? pigment : tint(skin, pigment, .40)), points, indices);
    const flecks = matte(tint(full ? pigment : skin, '#432b26', .58));
    for (const [x, y] of [[-.27, -.397], [-.186, -.427], [-.073, -.449], [.035, -.464], [.114, -.44], [.223, -.418], [.295, -.375]]) {
      const fleck = new THREE.Mesh(new THREE.CircleGeometry(full ? .011 : .009, 5), flecks);
      fleck.position.set(...atFace(x, y, full ? .037 : .021));
      fleck.scale.y = .62;
      fleck.rotation.y = x * 1.1;
      head.add(fleck);
    }
  }
  if (face === 'moustache') {
    const bristle = matte(tint(hairColor, '#432b26', .57));
    const outline = [[-.177, -.269], [-.107, -.247], [-.044, -.253], [0, -.27], [.044, -.253],
      [.107, -.247], [.177, -.269], [.115, -.298], [.050, -.304], [0, -.284], [-.050, -.304], [-.115, -.298]];
    const points = [...outline.map(([x, y]) => atFace(x, y, .019)), atFace(0, -.277, .057)];
    surfacePatch(head, bristle, points, outline.flatMap((_, i) => [12, (i + 1) % outline.length, i]));
  }

  const mouthY = face === 'beard' ? -.352 : -.315;
  const corners = face === 'smile' ? .09 : girl ? .071 : .080;
  stroke(head, lip, [
    atFace(-corners, mouthY + .018, .021),
    atFace(-corners * .45, mouthY - .006, .023),
    atFace(corners * .35, mouthY - .007, .023),
    atFace(corners, mouthY + (face === 'sleepy' ? .012 : .033), .021),
  ], face === 'smile' ? .014 : .011);
  if (face === 'smile') {
    stroke(head, whites, [atFace(-.032, mouthY + .004, .035), atFace(.026, mouthY + .006, .035)], .005);
  }

  function blink(amount) {
    for (let i = 0; i < eyes.length; i++) {
      eyes[i].scale.y = Math.max(.05, 1 - amount);
      eyes[i].visible = amount < .84;
      lids[i].visible = amount >= .84;
    }
  }
  blink(0);
  return { head, blink };
}
