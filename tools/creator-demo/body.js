import * as THREE from 'three';
import { COLORS, bead, group, loft, meshes, tint } from './bodyMesh.js';
import { leg, lowerGarment } from './lowerBody.js';

const SIDES = [-1, 1];

function dimensions(body) {
  return body === 'girl'
    ? { shoulder: .32, waist: .249, hip: .335, leg: .153, arm: .104, hand: .098, foot: .126, length: .238,
        shoulderY: 1.99, neck: .115, depth: .206 }
    : { shoulder: .434, waist: .32, hip: .315, leg: .158, arm: .122, hand: .109, foot: .137, length: .263,
        shoulderY: 2.035, neck: .146, depth: .228 };
}

// Project cloth details onto the tailored shell so they follow its folds.
function clothSurface(mesh) {
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, 0, -1));
  return (x, y, lift = .008) => {
    ray.ray.origin.set(x, y, 2);
    const hit = ray.intersectObject(mesh, false)[0];
    return [x, y, (hit?.point.z ?? .10) + lift];
  };
}

function applique(add, parent, surface, outline, color) {
  const vertices = [];
  const steps = 4;
  for (let i = 1; i < outline.length - 1; i++) {
    const [a, b, c] = [outline[0], outline[i], outline[i + 1]];
    const point = (column, row) => {
      const u = column / steps;
      const v = row / steps;
      return surface(a[0] + (b[0] - a[0]) * u + (c[0] - a[0]) * v,
        a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v);
    };
    for (let row = 0; row < steps; row++) {
      for (let column = 0; column < steps - row; column++) {
        vertices.push(...point(column, row), ...point(column + 1, row), ...point(column, row + 1));
        if (column + row < steps - 1) {
          vertices.push(...point(column + 1, row), ...point(column + 1, row + 1), ...point(column, row + 1));
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  add(parent, geometry, color, true);
}

function torso(add, look, d, bare = false) {
  const node = group();
  const { top } = look;
  const collarY = d.shoulderY + .117;
  const base = [
    [collarY + .056, d.neck + .026, .127], [collarY, d.shoulder * .80, d.depth * .78, -.018],
    [d.shoulderY, d.shoulder + .018, d.depth * .92, -.012], [1.84, d.shoulder * .95, d.depth, .017],
    [1.62, d.waist, d.depth * .83, .006], [1.46, d.waist * 1.04, d.depth * .87, .016],
    [1.33, d.hip * .94, d.depth * .99, -.016],
  ];
  if (bare) {
    loft(add, node, base, look.skin, 12);
    return node;
  }

  const knit = top === 'sweater';
  const roomy = knit || top === 'jacket';
  const fabric = look.topColor;
  const shadow = tint(fabric, '#5c3533', .26);
  const light = tint(fabric, COLORS.bone, .28);
  const thickness = roomy ? .037 : .020;
  const shell = base.map(([y, x, z, offset]) => [y, x + thickness, z + thickness, offset]);
  // The shirt rests on the hips. A dress ends at its fitted waist.
  const fit = clothSurface(loft(add, node, top === 'dress' ? shell.slice(0, -2) : shell, fabric, 12));
  const patch = (points, color) => applique(add, node, fit, points, color);
  const neckline = d.neck + .014;
  patch([
    [-neckline, collarY + .048], [neckline, collarY + .048],
    [neckline, collarY + .010], [neckline * .67, collarY - .028],
    [0, collarY - .043], [-neckline * .67, collarY - .028], [-neckline, collarY + .010],
  ], knit ? shadow : COLORS.linen);

  if (top === 'tee') {
    const x = d.shoulder * .45;
    patch([[x - .058, 1.86], [x + .057, 1.86], [x + .048, 1.75], [x + .008, 1.73], [x - .044, 1.75]], light);
    patch([[x - .053, 1.857], [x + .053, 1.857], [x + .052, 1.841], [x - .052, 1.841]], shadow);
  }
  if (knit) {
    loft(add, node, [[1.45, d.hip * .88 + .03, d.depth * .91 + .038, .008],
      [1.37, d.hip * .98 + .03, d.depth + .038, -.008], [1.325, d.hip * .93 + .03, d.depth + .031, -.013]], shadow, 12);
    for (const side of SIDES) {
      for (const y of [1.92, 1.882]) {
        const x = d.shoulder * .70 * side;
        patch([[x, y], [0, y - .019], [0, y - .035], [x, y - .016]], light);
      }
    }
  }
  if (top === 'jacket') {
    patch([[-.12, collarY + .03], [.143, collarY + .03], [.055, 1.86], [-.063, 1.86]], COLORS.linen);
    patch([[-.063, 1.86], [.055, 1.86], [.015, 1.365], [-.034, 1.365]], COLORS.linen);
    for (const side of SIDES) {
      patch([[side * .134, collarY + .033], [side * .225, collarY - .048],
        [side * .142, 1.961], [side * .065, 1.855]], shadow);
      const x = side * d.waist * .63;
      patch([[x - .052, 1.55], [x + .052, 1.55], [x + .047, 1.514], [x - .047, 1.514]], shadow);
    }
    for (const y of [1.80, 1.67, 1.54]) {
      bead(add, node, ...fit(.074, y, .016), .024, .023, .013, COLORS.brass);
    }
  }
  if (top === 'dress' || top === 'overalls') {
    const dress = top === 'dress';
    const strap = dress ? light : look.bottomColor;
    for (const side of SIDES) {
      const x = d.shoulder * .55 * side;
      patch([[x - .034, collarY - .019], [x + .034, collarY - .019],
        [x + .037, 1.818], [x - .037, 1.818]], strap);
    }
    if (!dress) {
      const bib = d.shoulder * .57;
      patch([[-bib, 1.84], [0, 1.856], [bib, 1.84], [bib * 1.29, 1.342], [-bib * 1.29, 1.342]], look.bottomColor);
      applique(add, node, (x, y) => fit(x, y, .018), [[-.085, 1.749], [.085, 1.749],
        [.073, 1.646], [0, 1.618], [-.073, 1.646]], tint(look.bottomColor, COLORS.bone, .18));
      for (const side of SIDES) {
        bead(add, node, ...fit(bib * side * .93, 1.818, .02), .031, .031, .015, COLORS.brass);
      }
    }
  }
  return node;
}

function sleeve(add, parent, elbow, look, d, side) {
  const { top } = look;
  const long = top === 'sweater' || top === 'jacket';
  const color = look.topColor;
  const trim = tint(color, '#5c3533', .22);
  const width = d.arm + (long ? .032 : .025);
  const puff = top === 'dress' ? .027 : 0;
  loft(add, parent, [
    [.065, width * .58, width * .68], [-.04, width + puff, width * .97],
    [-.16, width * .98 + puff, width * .93], [-.25, width * .88, width * .85],
    [long ? -.416 : -.266, width * .83, width * .84, .008],
  ], color);
  if (long) {
    loft(add, elbow, [[.072, width * .80, width * .82], [-.05, width * .88, width * .84, .02],
      [-.17, width * .83, width * .77, .035], [-.32, width * .67, width * .66, .045]], color);
    const cuff = loft(add, elbow, [[-.275, width * .71, width * .69, .045], [-.337, width * .69, width * .67, .047]], trim);
    cuff.rotation.y = side * .11;
  } else {
    loft(add, parent, [[-.239, width * .90, width * .87], [-.278, width * .86, width * .84, .009]], trim);
  }
}

function arm(add, look, d, side, mode = 'full') {
  const shoulder = group(side * (d.shoulder + .008), d.shoulderY - .034, 0);
  shoulder.rotation.z = side * (look.body === 'girl' ? .16 : .10);
  const elbow = group(0, -.361, .005);
  elbow.rotation.z = side * .07;
  shoulder.add(elbow);
  const longSleeves = look.top === 'sweater' || look.top === 'jacket';
  if (mode !== 'clothes') {
    const { arm: a, hand: h } = d;
    if (mode === 'bare' || !longSleeves) {
      loft(add, shoulder, [[.064, a * .62, a * .75], [-.055, a, a * .94],
        [-.2, a * .89, a * .83, -.009], [-.355, a * .75, a * .76], [-.40, a * .62, a * .60, .013]], look.skin);
      loft(add, elbow, [[.049, a * .69, a * .68], [-.05, a * .81, a * .76, .007],
        [-.16, a * .73, a * .70, .023], [-.32, a * .55, a * .57, .042]], look.skin);
    }
    const palm = loft(add, elbow, [[-.291, h * .65, h * .55, .047], [-.36, h, h * .72, .055],
      [-.434, h * .94, h * .72, .06], [-.470, h * .74, h * .56, .066], [-.481, h * .51, h * .43, .071]], look.skin);
    palm.rotation.y = side * .18;
    const thumb = bead(add, elbow, -side * h * .77, -.374, .097, h * .46, .062, h * .46, look.skin);
    thumb.rotation.z = -side * .31;
  }
  if (mode !== 'bare') sleeve(add, shoulder, elbow, look, d, side);
  return { shoulder, elbow };
}

export function buildBody(look) {
  const add = meshes();
  const d = dimensions(look.body);
  const chest = torso(add, look, d);
  chest.add(lowerGarment(add, look, d));
  const neck = group();
  loft(add, neck, [[2.425, d.neck * .82, .112], [2.251, d.neck * .91, .104, -.017],
    [2.116, d.neck * 1.17, .124, -.021]], look.skin);
  const arms = SIDES.map(side => arm(add, look, d, side));
  const legs = SIDES.map(side => leg(add, look, d, side));

  function sheet() {
    const add = meshes();
    const forearms = group();
    const shins = group();
    const footwear = group();
    const top = torso(add, look, d);
    const bottom = lowerGarment(add, look, d);
    for (const side of SIDES) {
      forearms.add(arm(add, look, d, side, 'bare').shoulder);
      shins.add(leg(add, look, d, side, 'bare').hip);
      footwear.add(leg(add, look, d, side, 'shoes').hip);
      top.add(arm(add, look, d, side, 'clothes').shoulder);
      bottom.add(leg(add, look, d, side, 'clothes').hip);
    }
    return { torso: torso(add, look, d, true), arms: forearms, legs: shins, shoes: footwear, top, bottom };
  }

  return { torso: chest, neck, arms: arms.map(part => part.shoulder), elbows: arms.map(part => part.elbow),
    legs: legs.map(part => part.hip), knees: legs.map(part => part.knee), feet: legs.map(part => part.foot), sheet };
}
