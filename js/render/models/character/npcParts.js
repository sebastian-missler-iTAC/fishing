// Clothes, hats and accessories of the village cast, in the creator's own units (the body art is about 2.5 units tall and is
// scaled by 0.455 inside the rig) and built from the same helpers as the creator's wardrobe: lofted shells, beads and strokes.
// Everything is added to the torso or head art group of a rig made by makeHero (hero.js), so it follows the body when the
// build reshapes it and is batched with it.
import * as THREE from 'three';
import { bead, group, loft, stroke, tint, meshes } from './bodyMesh.js';
import { dimensions } from './body.js';
import { faceZ, headRing, ringPoint } from './head.js';
import { hatRings, lock } from './hair.js';

const TAU = Math.PI * 2;
const lerp = THREE.MathUtils.lerp;

// The creator's torso, as rows of [y, half-width, half-depth, forward shift] (see body.js).
function torsoRows(d) {
  const collarY = d.shoulderY + .117;
  return [
    [1.20, d.hip * 1.02, d.depth * 1.06, -.012], [1.33, d.hip * .94, d.depth * .99, -.016],
    [1.46, d.waist * 1.04, d.depth * .87, .016], [1.62, d.waist, d.depth * .83, .006],
    [1.84, d.shoulder * .95, d.depth, .017], [d.shoulderY, d.shoulder + .018, d.depth * .92, -.012],
    [collarY, d.shoulder * .80, d.depth * .78, -.018], [collarY + .056, d.neck + .026, .127, 0],
  ];
}

/** Half-width, half-depth and forward shift of the dressed torso at height y. */
export function torsoAt(d, y) {
  const rows = torsoRows(d);
  if (y <= rows[0][0]) return rows[0].slice(1);
  for (let i = 1; i < rows.length; i++) {
    if (y <= rows[i][0]) {
      const t = (y - rows[i - 1][0]) / (rows[i][0] - rows[i - 1][0]);
      return [1, 2, 3].map(k => lerp(rows[i - 1][k], rows[i][k], t));
    }
  }
  return rows.at(-1).slice(1);
}

// A shell over part of the circumference of a body ring: angle 0 is the front, positive turns towards +x.
function arcShell(add, parent, sections, color, from, to, columns = 10) {
  const positions = [], indices = [];
  sections.forEach(([y, width, depth, center = 0], row) => {
    for (let i = 0; i <= columns; i++) {
      const angle = lerp(from, to, i / columns);
      positions.push(Math.sin(angle) * width, y, Math.cos(angle) * depth + center);
      if (row && i) {
        const a = (row - 1) * (columns + 1) + i - 1, b = a + 1, c = row * (columns + 1) + i - 1, e = c + 1;
        indices.push(a, c, e, a, e, b);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return add(parent, geometry, color, true);
}

const rowsAt = (d, ys, off, flare = 0) => ys.map((y, i) => {
  const [w, z, c] = torsoAt(d, y);
  const open = flare * Math.max(0, i - ys.length + 3);
  return [y, w + off + open, z + off + open * .8, c];
});

function apron(add, node, d, color, bibOnly, grow = 0) {
  const dark = tint(color, '#3b2a22', .22);
  const bib = rowsAt(d, bibOnly ? [1.93, 1.83, 1.72, 1.6, 1.5] : [1.92, 1.82, 1.7, 1.6], .062 + grow);
  arcShell(add, node, bib, color, -.78, .78, 8);
  if (bibOnly) {
    arcShell(add, node, rowsAt(d, [1.5, 1.4, 1.3, 1.2, 1.12], .066 + grow, .02), color, -.98, .98, 10);
  } else {
    arcShell(add, node, rowsAt(d, [1.6, 1.5, 1.4, 1.3, 1.2, 1.1], .066 + grow, .035), color, -1.05, 1.05, 12);
  }
  const [w, z, c] = torsoAt(d, 1.4);
  bead(add, node, w * .46, 1.34, z + c + .1, .105, .07, .03, dark).rotation.z = -.1;
  for (const side of [-1, 1]) {
    const x = side * w * .47;
    const top = torsoAt(d, 1.92);
    stroke(add, node, [x, 1.92, top[1] + top[2] + .04], [side * d.shoulder * .56, d.shoulderY + .035, .03], .02, dark);
    stroke(add, node, [side * d.shoulder * .56, d.shoulderY + .035, .03], [side * d.shoulder * .58, 1.8, -d.depth * .85], .02, dark);
  }
}

function vest(add, node, d, color, pockets = true, grow = 0) {
  const dark = tint(color, '#2f2a27', .3);
  const ys = [2.08, 1.99, 1.86, 1.7, 1.55, 1.42, 1.34];
  const rows = ys.map(y => {
    const [w, z, c] = torsoAt(d, y);
    const inset = y > 1.9 ? .86 : 1;
    return [y, w * inset + .052 + grow, z + .052 + grow, c];
  });
  arcShell(add, node, rows, color, .34, TAU - .34, 16);
  for (const side of [-1, 1]) {
    for (const [dy, size] of [[1.5, .085], [1.66, .06]]) {
      if (!pockets && size < .08) continue;
      const [w, z, c] = torsoAt(d, dy);
      const flap = bead(add, node, side * w * .62, dy, z + c + .078 + grow, size * 1.15, size * .62, .027, dark);
      flap.rotation.y = side * .7;
    }
  }
}

function scarf(add, node, d, color) {
  const n = d.neck;
  const knit = tint(color, '#ffffff', .12);
  loft(add, node, [[2.275, n * 1.5, n * 1.4, -.012], [2.2, n * 1.85, n * 1.75, 0],
    [2.125, n * 2.05, n * 1.95, 0], [2.06, n * 1.98, n * 1.88, 0]], color, 14);
  loft(add, node, [[2.22, n * 1.9, n * 1.8, .002], [2.19, n * 1.93, n * 1.83, .002]], knit, 14);
  const front = torsoAt(d, 1.95)[1] + .05;
  const tail = group(n * 1.1, 1.99, front + .03);
  node.add(tail);
  tail.rotation.set(-.12, 0, .1);
  loft(add, tail, [[.03, .042, .035], [-.06, .055, .033], [-.2, .05, .03], [-.31, .054, .03]], color, 8);
  loft(add, tail, [[-.28, .056, .032], [-.33, .052, .03]], knit, 8);
}

function satchel(add, node, d, color) {
  const strap = tint(color, '#3b2a22', .25);
  const side = 1;
  const hipW = torsoAt(d, 1.4)[0];
  const sag = (t, back) => {
    const y = lerp(2.03, 1.42, t);
    const [w, z, c] = torsoAt(d, y);
    const x = lerp(-d.shoulder * .6, hipW + .02, t);
    return [x, y, back ? -z + c - .035 : z + c + .035];
  };
  const front = Array.from({ length: 6 }, (_, i) => sag(i / 5, false));
  const back = Array.from({ length: 6 }, (_, i) => sag(i / 5, true));
  for (let i = 0; i < 5; i++) {
    stroke(add, node, front[i], front[i + 1], .024, strap);
    stroke(add, node, back[i], back[i + 1], .022, strap);
  }
  const top = [-d.shoulder * .6, 2.03];
  stroke(add, node, front[0], [top[0], top[1] + .02, 0], .024, strap);
  stroke(add, node, back[0], [top[0], top[1] + .02, 0], .024, strap);
  const pack = group(side * (hipW + .08), 1.42, .075);
  node.add(pack);
  pack.rotation.z = -.12;
  bead(add, pack, 0, 0, 0, .075, .13, .17, color);
  bead(add, pack, 0, .075, 0, .082, .06, .18, tint(color, '#3b2a22', .14));
  bead(add, pack, .066, .02, .005, .014, .028, .03, '#d9a14d');
}

function backpack(add, node, d, color) {
  const dark = tint(color, '#2f2a27', .3);
  const z = torsoAt(d, 1.8)[1] + .02;
  const pack = group(0, 1.74, -z - .15);
  node.add(pack);
  bead(add, pack, 0, 0, 0, .26, .37, .16, color);
  bead(add, pack, 0, .3, -.02, .23, .12, .16, tint(color, '#f7e3c1', .16));
  bead(add, pack, 0, -.15, -.12, .19, .15, .07, dark);
  bead(add, pack, 0, .12, -.15, .04, .055, .025, '#d9a14d');
  for (const side of [-1, 1]) {
    const x = side * d.shoulder * .52;
    const [w, front, c] = torsoAt(d, 1.74);
    stroke(add, node, [x, 1.98, -z * .6], [x * 1.04, 2.07, .02], .025, dark);
    stroke(add, node, [x * 1.04, 2.07, .02], [x * 1.0, 1.9, front + .05], .025, dark);
    stroke(add, node, [x, 1.98, -z * .6], [x * .96, 1.6, -z - .05], .025, dark);
    stroke(add, node, [x, 1.95, front * .6], [x * 1.1, 1.62, front * .55], .024, dark);
  }
  stroke(add, node, [-d.shoulder * .5, 1.7, torsoAt(d, 1.7)[1] + .045], [d.shoulder * .5, 1.7, torsoAt(d, 1.7)[1] + .045], .016, dark);
}

function necklace(add, node, d, color) {
  const light = tint(color, '#f7e3c1', .45);
  for (let i = 0; i <= 8; i++) {
    const t = (i - 4) / 4;
    const y = 2.07 - .15 * (1 - t * t) - .018;
    const [w, z, c] = torsoAt(d, y);
    const x = t * Math.min(w * .6, d.neck * 1.75);
    bead(add, node, x, y, z + c + .022, .028, .03, .02, i % 2 ? light : color);
  }
}

function sack(add, node, d, color) {
  const dark = tint(color, '#3b2a22', .3);
  const pouch = group(-d.shoulder * 1.08, 1.7, -.17);
  node.add(pouch);
  pouch.rotation.set(.12, 0, -.18);
  bead(add, pouch, 0, 0, 0, .2, .27, .17, color);
  bead(add, pouch, 0, .26, 0, .08, .075, .08, dark);
  bead(add, pouch, 0, .205, 0, .115, .026, .115, dark);
  stroke(add, node, [-d.shoulder * .6, 2.04, .0], [-d.shoulder * 1.08, 1.97, -.1], .028, dark);
}

function glasses(add, head, look, frame = '#5a433d') {
  const body = look.body;
  for (const side of [-1, 1]) {
    const x = side * (body === 'girl' ? .205 : .211), y = body === 'girl' ? -.065 : -.075;
    const z = faceZ(body, x, y) + .072;
    const rim = add(head, new THREE.TorusGeometry(.117, .011, 5, 16), frame);
    rim.position.set(x, y, z);
    rim.scale.y = .88;
    rim.rotation.y = side * .23;
    stroke(add, head, [x + side * .105, y + .021, z - .021], [side * .445, y + .027, .296], .01, frame);
    stroke(add, head, [side * .445, y + .027, .296], [side * .565, y + .021, .055], .01, frame);
  }
  stroke(add, head, [-.1, -.058, faceZ(body, 0, -.058) + .06], [0, -.034, faceZ(body, 0, -.034) + .07], .011, frame);
  stroke(add, head, [0, -.034, faceZ(body, 0, -.034) + .07], [.1, -.058, faceZ(body, 0, -.058) + .06], .011, frame);
}

// The open beekeeper's veil: ribbons that drape behind the cheeks from the hat brim to the chin.
function veil(add, head, look, color) {
  const strips = 8, k = 2.25;
  const point = (index, drop) => {
    const angle = .72 + index / strips * (TAU - 1.44);
    const radius = (.338 - drop * drop * .1) * k;
    return [Math.sin(angle) * radius, (.232 - drop * .51) * k + .05, Math.cos(angle) * radius - .02];
  };
  const positions = [], indices = [];
  function ribbon(top, bottom) {
    const start = positions.length / 3, count = top.length / 3;
    positions.push(...top, ...bottom);
    for (let i = 0; i < count - 1; i++) {
      const a = start + i;
      indices.push(a, a + 1, a + count, a + 1, a + count + 1, a + count);
    }
  }
  for (const drop of [.27, .53, .79, .99]) {
    ribbon(Array.from({ length: strips + 1 }, (_, i) => point(i, drop - .013)).flat(),
      Array.from({ length: strips + 1 }, (_, i) => point(i, drop + .013)).flat());
  }
  for (let i = 0; i <= strips; i++) {
    ribbon([0, .33, .66, 1].flatMap(drop => point(i - .035, drop)), [0, .33, .66, 1].flatMap(drop => point(i + .035, drop)));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  add(head, geometry, color, true);
}

function feather(add, hat, look, color) {
  const quill = bead(add, hat, -.5, .56, -.12, .05, .3, .026, color);
  quill.rotation.z = .55;
  bead(add, hat, -.58, .72, -.12, .036, .15, .02, tint(color, '#f7e3c1', .4)).rotation.z = .62;
}

export const EXTRAS = { apron: (a, n, d, c, g) => apron(a, n, d, c, false, g), bibApron: (a, n, d, c, g) => apron(a, n, d, c, true, g),
  vest, scarf, satchel, backpack, necklace, sack };
export const HEAD_EXTRAS = { glasses, veil, feather };

// --- Hats the creator does not offer, built like its own (hair.js hatRings): rows of [y, half-width, half-depth, shift]. ---
const flatVisor = [[.286, .432, .283, .331], [.306, .485, .31, .305], [.339, .503, .29, .26]];
const HATS = {
  toque(group, color) {
    hatRings(group, [[.30, .60, .48, -.01], [.36, .64, .52, -.01], [.52, .60, .48, -.02], [.74, .70, .58, -.03],
      [.98, .76, .62, -.03], [1.16, .66, .54, -.03], [1.24, .36, .3, -.03], [1.255, .02, .02, -.03]], color, true);
    hatRings(group, [[.27, .62, .50, -.01], [.29, .655, .535, -.01], [.42, .645, .525, -.01], [.44, .625, .505, -.01]],
      tint(color, '#584d42', .22));
  },
  beret(group, color) {
    const inner = new THREE.Group();
    hatRings(inner, [[.30, .60, .47, -.02], [.37, .72, .58, -.02], [.48, .81, .67, -.02], [.60, .79, .65, -.02],
      [.70, .62, .5, -.03], [.745, .3, .25, -.04], [.75, .02, .02, -.04]], color);
    hatRings(inner, [[.27, .61, .49, -.02], [.30, .63, .51, -.02], [.38, .64, .52, -.02]], tint(color, '#2f2a27', .35));
    bead(meshesFor(group), inner, 0, .765, -.04, .032, .05, .032, tint(color, '#2f2a27', .35));
    inner.rotation.z = -.2;
    inner.position.set(.08, 0, 0);
    group.add(inner);
  },
  captain(group, color) {
    hatRings(group, [[.31, .64, .52, 0], [.40, .69, .56, .01], [.52, .72, .58, .015], [.62, .67, .53, 0],
      [.655, .5, .4, -.02], [.66, .03, .03, -.03]], color);
    hatRings(group, [[.31, .655, .535, 0], [.355, .675, .55, .005], [.42, .695, .565, .01]], '#2d3646');
    hatRings(group, flatVisor.map(([y, w, d, z]) => [y - .01, w * 1.04, d * 1.05, z + .02]), '#2d3646');
    bead(meshesFor(group), group, 0, .4, .575, .08, .065, .02, '#d9a14d');
  },
  helmet(group, color) {
    hatRings(group, [[.28, .64, .51, 0], [.40, .68, .55, 0], [.58, .66, .54, -.01], [.74, .55, .45, -.02],
      [.86, .38, .33, -.03], [.93, .18, .17, -.03], [.955, .02, .02, -.03]], color);
    hatRings(group, [[.27, .645, .52, 0], [.30, .66, .54, 0], [.34, .67, .545, 0]], tint(color, '#2f2a27', .35));
    hatRings(group, [[.31, .40, .2, .46], [.33, .46, .24, .47], [.36, .45, .22, .45]], tint(color, '#2f2a27', .2));
    // Three vent ribs run over the shell, front to back (an ellipsoid of W .68, D .55, H .555 around y .40).
    for (const f of [-.36, 0, .36]) {
      const s = Math.sqrt(1 - f * f);
      lock(group, tint(color, '#f7e3c1', .6), Array.from({ length: 7 }, (_, k) => {
        const a = .35 + (Math.PI - .7) * k / 6;
        return [f * .7, .40 + .57 * s * Math.sin(a), .56 * s * Math.cos(a), .03, .02];
      }), 0, 5);
    }
  },
  hardhat(group, color) {
    hatRings(group, [[.27, .80, .66, .03], [.30, .82, .68, .04], [.34, .68, .55, -.01], [.52, .63, .51, -.02],
      [.70, .51, .42, -.04], [.80, .30, .26, -.05], [.83, .02, .02, -.05]], color);
    lock(group, tint(color, '#2f2a27', .22), [[0, .64, .42, .075, .04], [0, .85, -.03, .085, .05], [0, .66, -.46, .075, .04]], 0, 6);
  },
  ranger(group, color) {
    hatRings(group, [[.24, .94, .78, -.01], [.27, .98, .8, -.01], [.33, .64, .52, -.005], [.50, .60, .48, -.01],
      [.70, .55, .45, -.02], [.79, .4, .33, -.03], [.81, .02, .02, -.03]], color);
    hatRings(group, [[.31, .655, .535, -.005], [.36, .665, .545, -.005], [.45, .645, .525, -.01], [.47, .635, .515, -.01]],
      tint(color, '#2f2a27', .45));
  },
  bandana(group, color) {
    hatRings(group, [[.34, .60, .47, -.02], [.45, .615, .49, -.02], [.62, .53, .43, -.03], [.70, .3, .25, -.04],
      [.72, .02, .02, -.04]], color);
    const dark = tint(color, '#2f2a27', .3);
    hatRings(group, [[.32, .605, .475, -.02], [.36, .615, .49, -.02]], dark);
    const add = meshesFor(group);
    bead(add, group, .1, .55, -.5, .1, .075, .07, color);
    for (const side of [-1, 1]) bead(add, group, .1 + side * .08, .43, -.55, .045, .13, .03, color).rotation.z = side * .4;
  },
};

// Every hat group shares one material factory, so equal colours share a material.
const meshesFor = group => group.userData.factory ?? (group.userData.factory = meshes());

export function buildNpcHat(kind, color) {
  const group = new THREE.Group();
  group.userData.factory = meshes();
  HATS[kind]?.(group, color);
  return group;
}

export { headRing, ringPoint };
