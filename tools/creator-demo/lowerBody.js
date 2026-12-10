import { COLORS, group, loft, panel, stroke, tint } from './bodyMesh.js';

function shoe(add, node, d, style) {
  const { foot: w, length: l } = d;
  const boot = style === 'boots';
  const sneaker = style === 'sneakers';
  const color = boot ? COLORS.leather : sneaker ? COLORS.canvas : '#654947';
  const trim = sneaker ? COLORS.bone : '#b38356';
  const footprint = (x, y, z, width, depth, center) =>
    [x * width * (z > 0 ? 1 : .80), y, z * depth * (z > 0 ? 1.06 : .67) + center];
  loft(add, node, [[.058, w, l, .071], [.022, w * 1.05, l * 1.04, .074], [0, w * .98, l * 1.02, .074]],
    boot ? COLORS.sole : trim, 12, footprint);
  loft(add, node, [[boot ? .263 : .145, w * .71, .105], [.12, w * .87, l * .87, .057],
    [.072, w, l, .069], [.05, w * .97, l, .071]], color, 12, footprint);
  if (boot) {
    loft(add, node, [[.267, w * .75, .108], [.229, w * .76, .112]], tint(color, '#402a2a', .25), 10, footprint);
  }
  if (boot || sneaker) {
    for (const y of [0, 1, 2]) {
      const depth = l * (.49 + y * .135);
      stroke(add, node, [-w * .36, .141 - y * .011, depth],
        [w * .36, .136 - y * .011, depth + .009], .008, trim);
    }
  } else {
    stroke(add, node, [-w * .60, .134, l * .49], [w * .55, .134, l * .49], .018, trim);
  }
}

function trouser(add, upper, knee, look, d, shorts) {
  const width = d.leg * .98;
  const color = look.bottomColor;
  const seam = tint(color, '#423439', .22);
  const cuff = tint(color, COLORS.linen, .16);
  loft(add, upper, [[.066, width * .94, .195, -.01], [-.035, width * 1.04, .177, -.007],
    [-.181, width, .145, -.007], [-.32, width * .88, .127, .011],
    [shorts ? -.36 : -.486, width * .83, .118, .019]], color);
  if (shorts) {
    loft(add, upper, [[-.315, width * .918, .13, .011], [-.373, width * .87, .122, .018]], cuff);
  } else {
    loft(add, knee, [[.059, width * .82, .122, .005], [-.092, width * .83, .111, .003],
      [-.193, width * .79, .100], [-.367, width * .65, .092, -.009]], color);
    loft(add, knee, [[-.31, width * .71, .099, -.009], [-.386, width * .68, .096, -.011]], cuff);
  }
  panel(add, upper, [[-.02, -.03, .168], [.02, -.03, .168], [.054, -.114, .148], [.041, -.148, .141]], seam);
}

export function leg(add, look, d, side, mode = 'full') {
  const hip = group(side * d.leg, 1.235, -.014);
  const knee = group(0, -.438, .019);
  const foot = group(0, -.797, -.02);
  hip.add(knee);
  knee.add(foot);
  const shorts = look.bottom === 'shorts' && look.top !== 'overalls';
  const covered = look.top === 'overalls' || (look.top !== 'dress' && look.bottom !== 'skirt');
  const longTrousers = covered && !shorts;
  if (mode === 'bare' || (mode === 'full' && !longTrousers)) {
    const r = d.leg;
    loft(add, hip, [[.045, r * .89, .154], [-.065, r * .92, .152], [-.23, r * .76, .117, .01],
      [-.43, r * .62, .096, .022], [-.477, r * .58, .086, .022]], look.skin);
    loft(add, knee, [[.052, r * .61, .082, .004], [-.09, r * .65, .092, -.003],
      [-.225, r * .75, .101, -.024], [-.38, r * .62, .087, -.025],
      [-.59, r * .51, .069, -.018], [-.69, r * .49, .063, -.018]], look.skin);
  }
  if (mode === 'full' || mode === 'clothes') {
    if (covered) trouser(add, hip, knee, look, d, shorts);
  }
  if (mode === 'full' || mode === 'shoes') {
    const boot = look.shoes === 'boots';
    const sockColor = boot ? COLORS.linen : '#d9cbb4';
    const stripe = tint(sockColor, look.topColor, boot ? .43 : .65);
    const sockTop = longTrousers ? -.373 : boot ? -.448 : -.389;
    loft(add, knee, [[sockTop, d.leg * .66, .089, -.016], [sockTop - .047, d.leg * .64, .086, -.017],
      [-.635, d.leg * .59, .079, -.017], [-.698, d.leg * .55, .076, -.017]], sockColor);
    loft(add, knee, [[sockTop - .022, d.leg * .676, .092, -.016],
      [sockTop - .047, d.leg * .66, .09, -.017]], stripe);
    shoe(add, foot, d, look.shoes);
  }
  return { hip, knee, foot };
}

export function lowerGarment(add, look, d) {
  const node = group();
  const dress = look.top === 'dress';
  const skirt = dress || (look.top !== 'overalls' && look.bottom === 'skirt');
  if (!skirt) {
    loft(add, node, [[1.415, d.waist * 1.05, d.depth * .99], [1.345, d.hip, d.depth * 1.034, -.017],
      [1.243, d.hip, d.depth * 1.022, -.012], [1.178, d.hip * .84, d.depth * .91, -.012]], look.bottomColor, 12);
    return node;
  }
  const top = dress ? 1.638 : 1.46;
  const hem = dress ? .794 : .874;
  const width = d.hip + (dress ? .168 : .134);
  const color = dress ? look.topColor : look.bottomColor;
  const piping = dress ? look.bottomColor : tint(color, COLORS.linen, .23);
  const drape = (x, y, z, w, depth, center, row) => {
    const ripple = 1 + .095 * x * z * (row > 1 ? 1 : 0);
    return [x * w * ripple, y + (row > 1 ? x * .027 + z * z * .024 : 0), z * depth * ripple + center];
  };
  loft(add, node, [[top, d.waist + .023, d.depth * .87], [1.31, d.hip + .046, d.depth * 1.06],
    [1.125, width * .91, d.depth * 1.24, .008], [hem + .077, width * .98, d.depth * 1.42, .015],
    [hem, width, d.depth * 1.47, .013]], color, 14, drape);
  loft(add, node, [[top + .015, d.waist + .029, d.depth * .89], [top - .058, d.waist + .05, d.depth * .94]], piping, 14);
  const line = (x, y, z, w, depth, center) => drape(x, y, z, w, depth, center, 3);
  loft(add, node, [[hem + .048, width * .999, d.depth * 1.464, .015],
    [hem + .031, width * 1.007, d.depth * 1.48, .014]], piping, 14, line);
  return node;
}
