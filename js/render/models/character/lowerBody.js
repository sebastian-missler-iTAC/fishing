import { skirtedLook } from '../../../game/look.js';
import { COLORS, GOLD, GOLD_LIGHT, group, loft, panel, stroke, tint } from './bodyMesh.js';

function shoe(add, node, d, style, dye) {
  const { foot: w, length: l } = d;
  const deckBoot = style === 'deckBoots';
  const gold = style === 'goldBoots';
  const boot = style === 'boots' || deckBoot || gold;
  const sneaker = style === 'sneakers';
  const color = gold ? GOLD : dye ?? (deckBoot ? '#647067' : boot ? COLORS.leather : sneaker ? COLORS.canvas : '#654947');
  const trim = gold ? GOLD_LIGHT : sneaker ? COLORS.bone : tint(color, COLORS.bone, .34);
  const shaft = deckBoot ? .416 : .263;
  const footprint = (x, y, z, width, depth, center) =>
    [x * width * (z > 0 ? 1 : .80), y, z * depth * (z > 0 ? 1.06 : .67) + center];
  loft(add, node, [[.058, w, l, .071], [.022, w * 1.05, l * 1.04, .074], [0, w * .98, l * 1.02, .074]],
    boot ? COLORS.sole : trim, 12, footprint);
  const ankle = deckBoot ? [[shaft, w * .89, .125, -.009], [.24, w * .78, .121, -.004]]
    : [[boot ? shaft : .145, w * .71, .105]];
  loft(add, node, [...ankle, [.12, w * .87, l * .87, .057],
    [.072, w, l, .069], [.05, w * .97, l, .071]], color, 12, footprint);
  if (deckBoot) {
    loft(add, node, [[shaft + .005, w * .91, .128, -.009],
      [shaft - .043, w * .902, .13, -.009]], trim, 12, footprint);
    loft(add, node, [[.088, w * .96, l * .96, .066], [.052, w * 1.01, l * 1.02, .071]], trim, 12, footprint);
  } else if (boot) {
    loft(add, node, [[.267, w * .75, .108], [.229, w * .76, .112]], tint(color, '#402a2a', .25), 10, footprint);
  }
  if (deckBoot) return;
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

function trouser(add, upper, knee, look, d, style, side) {
  const shorts = style === 'shorts';
  const culottes = style === 'culottes';
  const cargo = style === 'cargo';
  const width = d.leg * (culottes ? 1.10 : cargo ? 1.05 : .98);
  const color = look.bottomColor;
  const seam = tint(color, '#423439', .22);
  const cuff = tint(color, COLORS.linen, .16);
  loft(add, upper, [[.14, width * .88, .192, -.005], [-.015, width * .99, .183, -.007],
    [-.181, width, .148, -.007], [-.31, width * (culottes ? 1.037 : .91), .13, .011],
    [shorts ? -.36 : -.53, width * (culottes ? 1.09 : .85), culottes ? .144 : .122, .019]], color);
  if (shorts) {
    loft(add, upper, [[-.315, width * .918, .13, .011], [-.373, width * .87, .122, .018]], cuff);
  } else if (culottes) {
    loft(add, knee, [[.106, width * 1.00, .141, .006], [-.08, width * 1.10, .145, .003],
      [-.189, width * 1.155, .146, -.006]], color);
    loft(add, knee, [[-.159, width * 1.16, .151, -.003],
      [-.201, width * 1.17, .151, -.006]], cuff);
  } else {
    loft(add, knee, [[.117, width * .87, .128, .005], [-.085, width * .87, .117, .003],
      [-.195, width * .82, .105], [-.373, width * (cargo ? .75 : .68), .093, -.009]], color);
    if (look.shoes !== 'deckBoots') {
      loft(add, knee, [[-.314, width * (cargo ? .79 : .73), .105, -.009],
        [-.391, width * (cargo ? .77 : .71), .099, -.011]], cuff);
    }
  }
  if (cargo) {
    const pocket = group(side * width * .67, 0, .068);
    upper.add(pocket);
    loft(add, pocket, [[-.106, .054, .063], [-.128, .063, .065], [-.264, .053, .059], [-.284, .032, .046]],
      tint(color, COLORS.bone, .11), 8);
    loft(add, pocket, [[-.101, .053, .068], [-.141, .066, .068]], seam, 8);
  }
  panel(add, upper, [[-.02, -.03, .168], [.02, -.03, .168], [.054, -.114, .148], [.041, -.148, .141]], seam);
}

export function leg(add, look, d, side, mode = 'full') {
  const hip = group(side * d.leg, 1.235, -.014);
  const knee = group(0, -.438, .019);
  const foot = group(0, -.797, -.02);
  hip.add(knee);
  knee.add(foot);
  const skirt = skirtedLook(look);
  const style = look.top === 'overalls' ? 'trousers' : look.bottom;
  const longTrousers = !skirt && style !== 'shorts' && style !== 'culottes';
  if (mode === 'bare' || (mode === 'full' && !longTrousers)) {
    const r = d.leg;
    loft(add, hip, [[.045, r * .89, .154], [-.065, r * .92, .152], [-.23, r * .76, .117, .01],
      [-.43, r * .62, .096, .022], [-.477, r * .58, .086, .022]], look.skin);
    loft(add, knee, [[.052, r * .61, .082, .004], [-.09, r * .65, .092, -.003],
      [-.225, r * .75, .101, -.024], [-.38, r * .62, .087, -.025],
      [-.59, r * .51, .069, -.018], [-.69, r * .49, .063, -.018]], look.skin);
  }
  let rideSkirt;
  if (mode === 'full' || mode === 'clothes') {
    if (!skirt) trouser(add, hip, knee, look, d, style, side);
    else if (mode === 'full') {
      const color = look.top === 'dress' ? look.topColor : look.bottomColor;
      rideSkirt = group();
      loft(add, rideSkirt, [[.117, d.leg * 1.12, .176], [-.057, d.leg * 1.20, .176],
        [-.25, d.leg * 1.22, .16, .012], [-.37, d.leg * 1.225, .144, .021]], color, 12);
      loft(add, rideSkirt, [[-.335, d.leg * 1.23, .153, .017],
        [-.374, d.leg * 1.237, .149, .021]], tint(color, COLORS.linen, .23), 12);
      rideSkirt.visible = false;
      hip.add(rideSkirt);
    }
  }
  if (mode === 'full' || mode === 'shoes') {
    const boot = look.shoes === 'boots' || look.shoes === 'deckBoots' || look.shoes === 'goldBoots';
    const sockColor = boot ? COLORS.linen : '#d9cbb4';
    const stripe = tint(sockColor, look.topColor, boot ? .43 : .65);
    const sockTop = longTrousers ? -.37 : boot ? -.448 : -.389;
    loft(add, knee, [[sockTop, d.leg * .66, .089, -.016], [sockTop - .047, d.leg * .64, .086, -.017],
      [-.635, d.leg * .59, .079, -.017], [-.698, d.leg * .55, .076, -.017]], sockColor);
    loft(add, knee, [[sockTop - .022, d.leg * .676, .092, -.016],
      [sockTop - .047, d.leg * .66, .09, -.017]], stripe);
    shoe(add, foot, d, look.shoes, look.shoeColor);
  }
  return { hip, knee, foot, rideSkirt };
}

export function lowerGarment(add, look, d) {
  const node = group();
  const dress = look.top === 'dress';
  if (!skirtedLook(look)) {
    loft(add, node, [[1.44, d.waist * 1.055, d.depth], [1.345, d.hip * 1.025, d.depth * 1.055, -.017],
      [1.246, d.hip * 1.005, d.depth * 1.04, -.012], [1.155, d.hip * .85, d.depth * .94, -.012]], look.bottomColor, 12);
    return { lower: node };
  }
  const skirtShell = group();
  node.add(skirtShell);
  const top = dress ? 1.638 : 1.46;
  const longer = !dress && look.bottom === 'longskirt';
  const hem = dress ? .78 : longer ? .58 : .866;
  const width = d.hip + (longer ? .167 : dress ? .156 : .134);
  const color = dress ? look.topColor : look.bottomColor;
  const piping = dress ? look.bottomColor : tint(color, COLORS.linen, .23);
  const drape = (x, y, z, w, depth, center, row) => {
    const ripple = 1 + .095 * x * z * (row > 1 ? 1 : 0);
    return [x * w * ripple, y + (row > 1 ? x * .027 + z * z * .024 : 0), z * depth * ripple + center];
  };
  loft(add, node, [[top, d.waist + .026, d.depth * .90], [1.302, d.hip + .043, d.depth * 1.10, .005],
    [1.215, d.hip + .04, d.depth * 1.11, .006]], color, 14);
  loft(add, skirtShell, [[1.307, d.hip + .044, d.depth * 1.10, .005],
    [1.125, width * .91, d.depth * 1.27, .008], [hem + .077, width * .98, d.depth * (longer ? 1.68 : 1.49), .015],
    [hem, width, d.depth * (longer ? 1.73 : 1.56), .013]], color, 14, drape);
  loft(add, node, [[top + .015, d.waist + .029, d.depth * .89], [top - .058, d.waist + .05, d.depth * .94]], piping, 14);
  const line = (x, y, z, w, depth, center) => drape(x, y, z, w, depth, center, 3);
  const depth = d.depth * (longer ? 1.73 : 1.56);
  loft(add, skirtShell, [[hem + .048, width * .999, depth, .015],
    [hem + .031, width * 1.007, depth * 1.011, .014]], piping, 14, line);
  return { lower: node, skirtShell };
}
