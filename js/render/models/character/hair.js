import * as THREE from 'three';
import { headLevels, headRing, matte, ringPoint } from './head.js';

const TAU = Math.PI * 2;

function coloredShell(parent, sections, color, shading) {
  const positions = [], indices = [], colors = [];
  const sides = sections[0].length;
  const base = new THREE.Color(color);
  const gold = new THREE.Color('#ffe2a5'), umber = new THREE.Color('#483029');
  const same = (a, b) => [0, 1, 2].every(i => positions[a * 3 + i] === positions[b * 3 + i]);
  function face(a, b, c) {
    if (!same(a, b) && !same(a, c) && !same(b, c)) indices.push(a, b, c);
  }
  for (const [row, section] of sections.entries()) {
    for (const [side, point] of section.entries()) {
      positions.push(...point);
      const value = shading(row, side);
      colors.push(...base.clone().lerp(value > 0 ? gold : umber, Math.abs(value)).toArray());
    }
    if (!row) continue;
    for (let side = 0; side < sides; side++) {
      const a = (row - 1) * sides + side;
      const b = (row - 1) * sides + (side + 1) % sides;
      face(a, b, b + sides);
      face(a, b + sides, a + sides);
    }
  }
  const last = positions.length / 3 - sides;
  for (let i = 1; i < sides - 1; i++) {
    indices.push(0, i + 1, i, last, last + i, last + i + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = matte('#ffffff');
  material.vertexColors = true;
  parent.add(new THREE.Mesh(geometry, material));
}

// The hairline is a curve around the skull. Extra width and length at the
// sides make the bob read as one mass even when it turns away from the face.
function scalp(group, look, { front, side, back, swell, uneven = 0 }) {
  const angles = Array.from({ length: 20 }, (_, i) => -i * TAU / 20);
  const hems = angles.map(angle => {
    const toward = Math.cos(angle);
    const hem = toward > 0 ? side + (front - side) * toward ** 2.8 : side - (back - side) * toward;
    return hem + Math.sin(angle * 4 + .6) * uneven;
  });
  // Match the skull's sections where the profile changes most. Roof facets
  // built only from evenly spaced bands can cut across the temple or crown.
  const breaks = headLevels(look.body);
  const hatted = look.hat !== 'none';
  const crown = hatted ? .618 : .641;
  const lowestHem = Math.min(...hems);
  const sections = [crown, ...breaks.filter(level => level > lowestHem), lowestHem].map(level =>
    angles.map((angle, i) => {
      const y = Math.max(level, hems[i]);
      const dims = headRing(look.body, Math.max(hems[i], y - (hatted ? .018 : .042)));
      const crownEase = THREE.MathUtils.smoothstep(y, .20, .52);
      const clearance = hatted ? THREE.MathUtils.lerp(swell, .026, crownEase) : swell;
      return ringPoint([dims[0] + clearance, dims[1] + clearance, dims[2] + clearance, dims[3]], y, angle);
    })
  );
  sections.push(angles.map((angle, i) => {
    const y = hems[i] + .019;
    const [w, f, b, center] = headRing(look.body, y);
    return ringPoint([w * .95, f * .94, b * .94, center], y, angle);
  }));
  const scalpIndex = group.children.length;
  coloredShell(group, sections, look.hairColor, (row, side) => Math.sin(side * .91 + row * .4) * .028 - .024);
  group.children[scalpIndex].userData.scalp = true;
}

// Swept sections are [x, y, z, width, thickness]. Each profile has a broad
// convex face and subtle longitudinal color variation, like a carved lock.
export function lock(group, color, profile, tone = 0, sides = 8, twist = 0) {
  const points = profile.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const sections = profile.map(([, , , width, thickness], row) => {
    const point = points[row];
    const axis = points[Math.min(points.length - 1, row + 1)].clone().sub(points[Math.max(0, row - 1)]).normalize();
    const reference = Math.abs(axis.z) > .97 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
    const across = reference.cross(axis).normalize();
    const out = axis.clone().cross(across);
    return Array.from({ length: sides }, (_, i) => {
      const angle = i * TAU / sides + twist * row;
      return point.clone().addScaledVector(across, Math.cos(angle) * width)
        .addScaledVector(out, Math.sin(angle) * thickness).toArray();
    });
  });
  coloredShell(group, sections, color, (_, side) => tone + Math.sin(side * TAU / sides) * .047);
}

const styles = {
  bob(group, look) {
    scalp(group, look, { front: .295, side: -.34, back: -.405, swell: .066, uneven: .042 });
    const color = look.hairColor;
    lock(group, color, [[.27,.53,.27,.11,.07],[.15,.455,.385,.185,.092],[-.07,.36,.46,.153,.083],[-.29,.243,.466,.103,.057],[-.457,.114,.366,.015,.025]], .08, 10);
    lock(group, color, [[-.31,.435,.317,.079,.065],[-.49,.22,.33,.109,.075],[-.54,-.061,.281,.11,.071],[-.527,-.296,.226,.103,.055],[-.449,-.439,.254,.015,.012]], .015);
    lock(group, color, [[.405,.392,.263,.083,.05],[.516,.19,.287,.096,.078],[.553,-.069,.245,.102,.069],[.516,-.303,.26,.092,.057],[.417,-.394,.287,.012,.014]], .055);
    // The enamel slide crosses the side lock near the temple.
    lock(group, '#c6d8b5', [[.472,.217,.359,.017,.013],[.505,.202,.367,.019,.016],[.538,.187,.36,.016,.013]], 0, 6);
  },
  quiff(group, look) {
    const c = look.hairColor;
    scalp(group, look, { front: .307, side: .092, back: -.155, swell: .067, uneven: .027 });
    lock(group, c, [[-.47,.337,.183,.095,.07],[-.29,.48,.352,.148,.104],[-.02,.593,.385,.177,.125],[.24,.666,.354,.152,.113],[.48,.615,.245,.092,.063],[.566,.507,.178,.018,.024]], .07, 10);
    lock(group, c, [[-.391,.268,.336,.034,.023],[-.275,.378,.418,.078,.057],[-.069,.446,.464,.104,.062],[.136,.477,.457,.089,.056],[.296,.431,.409,.023,.025]], .026, 8);
    lock(group, c, [[-.45,.425,.081,.087,.07],[-.238,.57,.181,.144,.123],[.074,.678,.183,.157,.114],[.325,.681,.138,.115,.076],[.504,.548,.073,.018,.019]], .024, 10);
    lock(group, c, [[-.438,.408,-.123,.081,.079],[-.236,.55,-.094,.136,.111],[.051,.647,-.095,.138,.10],[.312,.61,-.109,.115,.08],[.463,.427,-.154,.017,.024]], -.025);
  },
  braids(group, look) {
    scalp(group, look, { front: .345, side: -.143, back: -.291, swell: .047 });
    const c = look.hairColor;
    for (const side of [-1, 1]) {
      lock(group, c, [[side*.025,.521,.26,.086,.07],[side*.203,.455,.369,.126,.074],[side*.415,.28,.391,.113,.066],[side*.51,.056,.335,.079,.05],[side*.561,-.20,.232,.023,.02]], .045);
      const braid = [[.493,-.11,.202,.095,.079],[.566,-.279,.215,.106,.08],[.588,-.451,.283,.102,.08],[.561,-.605,.343,.088,.07],[.59,-.76,.36,.072,.062],[.554,-.843,.376,.052,.04]];
      lock(group, c, braid.map(([x, ...p]) => [side * x, ...p]), -.014, 10, .35 * side);
      for (const direction of [-1, 1]) {
        lock(group, c, braid.map(([x,y,z,w], i) => [
          side * (x + direction * w * .52 * Math.cos(i * 1.8)), y, z + w * .53, w * .43, w * .42,
        ]), direction === 1 ? .07 : .022, 5, .28);
      }
      lock(group, '#77927e', [[side*.56,-.793,.378,.058,.052],[side*.55,-.83,.384,.062,.051],[side*.544,-.852,.382,.052,.043]], .025);
      lock(group, c, [[side*.545,-.83,.38,.037,.034],[side*.552,-.908,.397,.057,.049],[side*.606,-.972,.414,.003,.004]], .042);
    }
  },
  bun(group, look) {
    scalp(group, look, { front: .385, side: -.11, back: -.185, swell: .048 });
    const c = look.hairColor;
    lock(group, c, [[-.455,.17,.343,.075,.05],[-.417,.344,.378,.105,.05],[-.267,.482,.321,.116,.068],[-.02,.565,.229,.101,.063],[.251,.571,.093,.03,.021]], .045);
    lock(group, c, [[.445,.1,.325,.061,.053],[.415,.27,.355,.101,.059],[.329,.413,.303,.105,.053],[.176,.532,.212,.12,.064],[-.017,.568,.091,.022,.03]], .045);
    lock(group, '#b96957', [[.10,.486,-.364,.152,.138],[.108,.541,-.392,.159,.148],[.106,.567,-.399,.143,.126]], .015);
    lock(group, c, [[.09,.522,-.39,.126,.12],[.095,.592,-.446,.235,.178],[.099,.735,-.495,.242,.185],[.089,.845,-.519,.161,.129],[.075,.888,-.526,.031,.023]], .034, 12, .21);
    lock(group, c, [[-.024,.835,-.63,.036,.03],[-.143,.758,-.554,.065,.044],[-.125,.659,-.451,.058,.041],[-.052,.598,-.35,.04,.031],[.098,.593,-.285,.009,.009]], .088);
  },
  crop(group, look) {
    scalp(group, look, { front: .355, side: .148, back: -.09, swell: .025, uneven: .025 });
    const c = look.hairColor;
    lock(group, c, [[-.44,.411,.224,.069,.055],[-.262,.518,.26,.11,.077],[-.035,.518,.317,.139,.073],[.221,.444,.353,.111,.066],[.385,.338,.331,.023,.027]], .065, 10);
    lock(group, c, [[-.458,.459,-.014,.06,.044],[-.24,.57,.055,.12,.075],[.054,.565,.114,.12,.074],[.295,.492,.201,.107,.068],[.465,.352,.185,.019,.016]], .033);
    lock(group, c, [[-.378,.412,-.19,.067,.06],[-.178,.55,-.179,.116,.074],[.092,.567,-.169,.119,.073],[.357,.457,-.169,.089,.057],[.474,.277,-.161,.015,.016]], .012);
  },
  curls(group, look) {
    scalp(group, look, { front: .28, side: -.223, back: -.278, swell: .093, uneven: .04 });
    const c = look.hairColor;
    lock(group, c, [[-.52,.11,.34,.009,.015],[-.546,.312,.369,.125,.095],[-.48,.475,.361,.134,.116],[-.315,.517,.352,.125,.108],[-.205,.458,.422,.103,.081],[-.245,.343,.481,.072,.057],[-.358,.286,.448,.008,.01]], .048, 10);
    lock(group, c, [[-.425,.398,.24,.052,.053],[-.389,.575,.277,.128,.091],[-.212,.681,.283,.133,.123],[-.019,.628,.326,.124,.114],[.071,.48,.418,.107,.081],[-.028,.356,.47,.073,.045],[-.151,.35,.47,.006,.008]], .065, 10);
    lock(group, c, [[-.105,.508,.095,.041,.045],[-.015,.679,.092,.138,.10],[.184,.7,.13,.166,.12],[.371,.574,.268,.124,.109],[.386,.406,.388,.092,.087],[.292,.294,.443,.008,.013]], .032, 10);
    lock(group, c, [[.225,.523,-.02,.057,.054],[.446,.56,-.014,.125,.101],[.559,.443,.092,.129,.11],[.599,.27,.225,.122,.094],[.541,.112,.324,.081,.066],[.483,.052,.335,.008,.011]], .052);
    lock(group, c, [[-.466,.48,-.205,.056,.046],[-.265,.633,-.285,.132,.099],[-.039,.637,-.321,.14,.12],[.224,.571,-.338,.109,.096],[.361,.404,-.421,.096,.055],[.296,.267,-.479,.014,.017]], -.005, 10);
  },
  shag(group, look) {
    scalp(group, look, { front: .269, side: -.27, back: -.46, swell: .059, uneven: .108 });
    const c = look.hairColor;
    lock(group, c, [[-.326,.527,.199,.073,.065],[-.166,.484,.378,.161,.105],[.058,.371,.449,.145,.081],[.251,.2,.434,.095,.074],[.294,.096,.362,.008,.015]], .061);
    lock(group, c, [[-.278,.452,.319,.117,.081],[-.39,.312,.399,.125,.079],[-.481,.153,.372,.099,.063],[-.443,.035,.337,.009,.011]], .025);
    for (const side of [-1, 1]) {
      lock(group, c, [[side*.41,.266,.171,.093,.057],[side*.531,.058,.195,.112,.076],[side*.564,-.167,.183,.11,.066],[side*.64,-.32,.132,.074,.061],[side*.714,-.361,.103,.009,.011]], .034);
      lock(group, c, [[side*.449,.119,-.237,.104,.071],[side*.542,-.106,-.268,.111,.082],[side*.538,-.34,-.277,.102,.087],[side*.609,-.507,-.268,.009,.012]], -.013);
    }
    lock(group, c, [[.022,.026,-.427,.126,.058],[.031,-.251,-.453,.191,.097],[.041,-.42,-.458,.155,.077],[.16,-.558,-.499,.021,.013]], -.005);
  },
  ponytail(group, look) {
    scalp(group, look, { front: .353, side: -.087, back: -.24, swell: .042 });
    const c = look.hairColor;
    lock(group, c, [[-.337,.496,.265,.123,.082],[-.225,.445,.357,.132,.085],[-.1,.337,.454,.118,.074],[-.014,.236,.461,.086,.06],[.004,.158,.413,.009,.014]], .048);
    lock(group, c, [[.252,.508,.249,.142,.08],[.377,.388,.354,.114,.081],[.465,.195,.365,.105,.061],[.51,.013,.312,.078,.054],[.476,-.181,.244,.009,.014]], .066);
    lock(group, '#be7056', [[.08,.385,-.438,.104,.105],[.094,.379,-.49,.125,.104],[.105,.368,-.541,.107,.09]], .018);
    lock(group, c, [[.096,.38,-.54,.088,.069],[.151,.369,-.653,.175,.121],[.219,.206,-.777,.204,.149],[.305,-.038,-.841,.182,.153],[.409,-.277,-.828,.159,.124],[.491,-.479,-.766,.109,.091],[.589,-.597,-.659,.049,.048],[.649,-.614,-.582,.008,.013]], .028, 12, .11);
    lock(group, c, [[.213,.281,-.607,.042,.034],[.284,.141,-.665,.09,.061],[.362,-.076,-.701,.081,.064],[.432,-.29,-.712,.067,.057],[.49,-.434,-.675,.008,.012]], .075);
  },
};

// The hat compresses the crown. Long ends are left loose below the
// brim, including the braids and the free end of the ponytail.
function tuckUnderHat(group) {
  group.traverse(object => {
    if (!object.isMesh || object.userData.scalp) return;
    const position = object.geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i);
      if (y < .15) continue;
      const t = THREE.MathUtils.smoothstep(y, .13, .45);
      position.setXYZ(i,
        position.getX(i) * (1 - .28 * t),
        y - .38 * Math.max(0, y - .22),
        position.getZ(i) * (1 - .37 * t));
    }
    // Omit faces enclosed by the crown. The bounds fit inside both hats.
    const inside = index => {
      const y = position.getY(index);
      const taper = THREE.MathUtils.smoothstep(y, .4, .67);
      const x = position.getX(index) / (.585 - .18 * taper);
      const z = (position.getZ(index) + .026) / (.462 - .127 * taper);
      return y > .29 && x ** 2 + z ** 2 < 1;
    };
    const source = object.geometry.index.array;
    const exposed = [];
    for (let i = 0; i < source.length; i += 3) {
      if (!(inside(source[i]) && inside(source[i + 1]) && inside(source[i + 2]))) {
        exposed.push(source[i], source[i + 1], source[i + 2]);
      }
    }
    object.geometry.setIndex(exposed);
    position.needsUpdate = true;
    object.geometry.computeVertexNormals();
  });
}

export function buildHair(look, showUnderHat = true) {
  const group = new THREE.Group();
  styles[look.hair](group, showUnderHat ? look : { ...look, hat: 'none' });
  if (showUnderHat && look.hat !== 'none') tuckUnderHat(group);
  return group;
}

export function hatRings(group, rings, color, ribs = false) {
  const sides = ribs ? 28 : 24;
  const sections = rings.map(([y, w, d, z], row) => Array.from({ length: sides }, (_, i) => {
    const angle = i * TAU / sides;
    const pleat = ribs && i % 2 ? .016 : 0;
    return [
      Math.sin(angle) * (w - pleat),
      y + (row === 0 && !ribs ? .025 * Math.sin(angle * 3) : 0),
      z + Math.cos(angle) * (d - pleat),
    ];
  }));
  coloredShell(group, sections, color, (_, side) => ribs && side % 2 ? -.075 : .018 * Math.sin(side * .68));
}

export function buildHat(look) {
  const group = new THREE.Group();
  if (look.hat === 'none') return group;
  const color = look.hatColor ?? '#b6a36e';
  const trim = new THREE.Color(color).lerp(new THREE.Color('#584d42'), .28);
  if (look.hat === 'beanie') {
    hatRings(group, [[.306,.625,.495,-.007],[.456,.603,.468,-.025],[.585,.549,.431,-.035],
      [.744,.396,.338,-.056],[.799,.221,.208,-.078],[.822,.023,.026,-.09]], color, true);
    hatRings(group, [[.268,.632,.505,.002],[.294,.651,.521,0],[.419,.631,.502,0],[.433,.612,.486,0]], trim, true);
    lock(group, '#e6bb80', [[.30,.329,.453,.023,.011],[.36,.333,.434,.024,.016],[.424,.336,.401,.022,.013]], 0, 6);
  } else if (look.hat === 'flatcap') {
    hatRings(group, [[.329,.632,.487,.025],[.422,.643,.540,.048],[.534,.584,.532,.035],
      [.625,.472,.421,-.005],[.655,.26,.281,-.042],[.669,.024,.024,-.07]], color);
    hatRings(group, [[.286,.432,.283,.331],[.306,.485,.31,.305],[.339,.503,.29,.26]], trim);
    hatRings(group, [[.319,.626,.483,.012],[.342,.640,.491,.024],[.369,.636,.499,.024]], trim);
  } else if (look.hat === 'sunhat') {
    hatRings(group, [[.233,.934,.754,-.019],[.265,.954,.774,-.019],[.335,.641,.517,-.008],
      [.433,.570,.449,-.013],[.589,.496,.410,-.038],[.701,.350,.304,-.057],[.726,.031,.035,-.058]], color);
    hatRings(group, [[.339,.646,.515,-.01],[.399,.607,.478,-.015],[.418,.588,.459,-.017]], trim);
    lock(group, '#b5785f', [[.596,.365,-.061,.012,.02],[.602,.401,-.081,.037,.034],[.589,.435,-.13,.027,.018]], 0, 7);
  } else if (look.hat === 'bucket') {
    hatRings(group, [[.245,.783,.637,-.013],[.279,.795,.649,-.014],[.407,.636,.494,-.012],
      [.652,.527,.421,-.035],[.745,.390,.331,-.048],[.750,.027,.026,-.048]], color);
    hatRings(group, [[.407,.653,.511,-.012],[.465,.640,.500,-.016],[.473,.634,.494,-.017]], trim);
  }
  return group;
}
