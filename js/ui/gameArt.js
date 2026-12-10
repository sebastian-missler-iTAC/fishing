// Inline side-profile illustrations sized to sit alongside fishSvg portraits.
import { ICONS } from "./icons.js";
import { SIL, shade } from "./fishArt.js";

const path = (d, fill, stroke = "none", width = 1.5) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const dot = (cx, cy, r, fill) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
const eye = (x, y, iris = "#e3bc76") => dot(x, y, 2.8, iris) + dot(x + 0.6, y, 1.65, "#2c2421") + dot(x + 1, y - 0.8, 0.55, "#fff5db");

// --- Fish-portrait style animals: layered shapes, gradient coat, clipped fur, lively eye -------------
// Each builder returns the inner SVG for a 120 x 86 viewBox and takes `silhouette` (solid shapes only,
// the gameSvg filter turns them into the grey silhouette). Gradient ids are unique per call.
let gameUid = 0;
const f1 = n => Math.round(n * 10) / 10;
const seg = (pts, w, color) => pts.slice(1).map(([x, y], i) => `<path d="M${pts[i][0]} ${pts[i][1]}L${x} ${y}" stroke="${color}" stroke-width="${Array.isArray(w) ? w[i] : w}" fill="none"/>`).join("");
function lerpY(pts, x) {
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); }
  return pts[pts.length - 1][1];
}
function fishEye(x, y, r, back, iris) {
  return `<circle cx="${x}" cy="${y}" r="${f1(r + 1)}" fill="${shade(back, -0.25)}" opacity="0.6"/>`
    + `<circle cx="${x}" cy="${y}" r="${r}" fill="${iris}"/>`
    + `<circle cx="${f1(x + r * 0.12)}" cy="${y}" r="${f1(r * 0.62)}" fill="#1d1a18"/>`
    + `<circle cx="${f1(x + r * 0.4)}" cy="${f1(y - r * 0.38)}" r="${f1(r * 0.27)}" fill="#fff"/>`
    + `<circle cx="${f1(x - r * 0.15)}" cy="${f1(y + r * 0.3)}" r="${f1(r * 0.13)}" fill="#fff" opacity="0.8"/>`;
}
// Short slanted fur strokes inside a bounding box, deterministic so the picture never changes.
function furStrokes([x0, y0, x1, y1], count, color, len, opacity, slant = 1) {
  let h = 2166136261, d = "";
  const rnd = () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
  for (let i = 0; i < count; i++) {
    const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0), l = len * (0.6 + rnd() * 0.7);
    d += `M${f1(x)} ${f1(y)}l${f1(l * slant)} ${f1(-l)}`;
  }
  return `<path d="${d}" stroke="${color}" stroke-width="0.9" fill="none" opacity="${opacity}"/>`;
}

// Wild boar; `legend` turns it into Old One-Ear (greyer coat, charcoal crest, torn ear, scar, glow).
function boarPortrait(sil, legend = false) {
  const id = `g${++gameUid}`;
  const back = legend ? "#3f3835" : "#4a3b35", mid = legend ? "#625955" : "#6c584b", belly = legend ? "#978c84" : "#a58f7a", dark = legend ? "#222020" : "#352a27";
  const outline = shade(back, -0.4);
  const body = "M12 47C11 40 20 36 31 35C41 33 49 28 57 25C64 22 71 24 77 28C83 31 90 36 98 41L107 45C111 46 113 50 111 55C110 58 106 59 103 59C98 61 93 63 88 64C84 69 76 69 71 67C60 68 44 67 31 64C20 62 13 55 12 47Z";
  const backline = [[12, 44], [20, 38], [31, 35], [40, 32], [49, 28], [57, 25], [64, 22], [71, 24], [77, 28], [86, 33]];
  // Bristles of uneven height and spacing, leaning back towards the tail.
  const heights = [5.5, 8.5, 4.5, 10, 6, 3.5, 9, 11, 5, 7.5, 4, 9.5, 6.5, 8], steps = [3.1, 2.4, 3.9, 2.7, 3.4, 2.2, 3.7, 2.9, 3.5, 2.5, 4, 2.8, 3.2, 2.6];
  let crest = `M15 ${f1(lerpY(backline, 15) + 5)}`;
  for (let x = 15, i = 0; x < 83; i++) {
    const dx = steps[i % steps.length], tipX = x + dx * 0.3, endX = x + dx;
    crest += `L${f1(tipX)} ${f1(lerpY(backline, tipX) - heights[i % heights.length])}L${f1(endX)} ${f1(lerpY(backline, endX) - 0.6 - (i % 3) * 0.5)}`;
    x = endX;
  }
  crest += `L86 38L40 42Z`;
  const fill = sil ? "#888" : `url(#${id}b)`;
  const hoof = (x, y) => `<path d="M${x - 2.6} ${y - 1}h5.2l0.4 3.2h-6Z" fill="${dark}"/>`;
  const farC = shade(back, -0.2);
  const legs = seg([[34, 61], [36, 77]], 3.4, farC) + hoof(36, 77.5)
    + seg([[77, 62], [79, 77]], 3.6, farC) + hoof(79, 77.5)
    + seg([[24, 56], [21, 69], [22, 77]], [4.2, 3.2], mid) + hoof(22, 77.5)
    + seg([[67, 63], [68, 77]], 4.2, mid) + hoof(68, 77.5);
  const tail = `<path d="M12 44C6 43 4 49 5 54" stroke="${back}" stroke-width="1.8" fill="none"/>`
    + `<path d="M2.6 53Q5 50.5 7.4 53Q7.6 58 5 61Q2.4 58 2.6 53Z" fill="${dark}" stroke="${outline}" stroke-width="0.6"/>`;
  const defs = sil ? "" : `<defs>
    <linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${back}"/><stop offset="0.45" stop-color="${mid}"/><stop offset="0.72" stop-color="${mid}"/><stop offset="1" stop-color="${belly}"/></linearGradient>
    <clipPath id="${id}c"><path d="${body}"/></clipPath></defs>`;
  const marks = sil ? "" : `<g clip-path="url(#${id}c)">
    <ellipse cx="68" cy="44" rx="11" ry="15" fill="${back}" opacity="0.3"/>
    ${furStrokes([14, 30, 98, 62], 50, shade(back, -0.25), 2.6, 0.32)}
    ${furStrokes([14, 40, 98, 66], 30, "#c9b29b", 2.4, 0.2)}
    ${legend ? furStrokes([84, 42, 108, 58], 16, "#d9d2c8", 2.4, 0.5) : ""}
    <ellipse cx="97" cy="54" rx="8" ry="6" fill="#bfa78f" opacity="0.4"/>
    <ellipse cx="52" cy="29" rx="34" ry="3.6" fill="#fff" opacity="0.13"/></g>`;
  const face = sil ? "" : `<ellipse cx="110.2" cy="52" rx="3" ry="5.4" fill="#33282a" stroke="${outline}" stroke-width="0.5"/>
    <ellipse cx="111" cy="49.6" rx="1" ry="1.5" fill="#6a5a58" opacity="0.8"/>
    <path d="M108 58Q101 61 94 59" stroke="${outline}" stroke-width="0.9" fill="none"/>
    ${legend ? `<path d="M96 40.5Q100 46 98 52.5" stroke="#cfa8a2" stroke-width="1" fill="none"/><path d="M95.4 43.4l3 0.6M96.4 47l3 0M97 50.2l2.6-0.6" stroke="#cfa8a2" stroke-width="0.6" fill="none"/>` : ""}
    ${fishEye(92, 44, 2.3, back, legend ? "#d98a4a" : "#d9a85a")}`;
  const tusk = `<path d="M99 58C104 60.5 108 57 107.2 50.5C105.4 54.5 102.5 55.8 99 55.6Z" fill="${sil ? "#888" : "#f2e5c4"}" stroke="${sil ? "none" : "#7c6a55"}" stroke-width="0.6"/>`;
  const earD = legend ? "M79.5 34Q78.5 26 81 22L83.5 26.5L85.5 21L87.2 27.5L90 36Z" : "M79.5 34Q79.5 24 83.5 20.5Q88 25 90 36Z";
  const ear = `<path d="${earD}" fill="${sil ? "#888" : shade(mid, -0.1)}" stroke="${outline}" stroke-width="0.9"/>`
    + (sil ? "" : legend ? `<path d="M81.6 31Q81.4 27 83 25.4L84.6 29L86 26.5L87 33Z" fill="#a47c6a" opacity="0.7"/><path d="M85.5 21L87.2 27.5L84 26Z" fill="${shade(mid, 0.18)}"/>`
      : `<path d="M82.5 32Q83 26.5 84 24.5Q86.5 27.5 87.5 34Z" fill="#a47c6a" opacity="0.75"/>`);
  const glow = legend ? mamGlow(id, sil, "#ffe9c4", "#e3c97d", [[17, 20, 2.6], [112, 66, 2.2], [8, 58, 1.7], [60, 8, 1.8]]) : "";
  return `${glow}${mamShadow(id, sil, 58, 78.4, 46)}${defs}<g stroke-linejoin="round" stroke-linecap="round">${tail}${legs}
    <path d="${crest}" fill="${sil ? "#888" : dark}" stroke="${outline}" stroke-width="0.8"/>
    <path d="${body}" fill="${fill}" stroke="${outline}" stroke-width="1.1"/>${marks}${ear}${face}${tusk}</g>`;
}

function stagPortrait(sil) {
  const id = `g${++gameUid}`;
  const back = "#b4c2cd", mid = "#e7e9e5", belly = "#fffaf0", shadowC = "#9fb1bf";
  const outline = shade(back, -0.4), antlerD = "#8b7552", antlerL = "#d9c8a0";
  const body = "M17 49C17 42 27 40 39 41C51 43 61 41 68 38C72 33 75 27 81 22C84 19 89 18 93 20C98 22 103 26 108 29C110 31 109 34 106 34C101 34 97 32 93 32C90 36 87 42 84 49C82 54 79 59 71 60C60 63 40 62 30 61C21 60 17 55 17 49Z";
  const fill = sil ? "#888" : `url(#${id}b)`;
  const hoof = (x, y, c) => `<path d="M${x - 1.8} ${y - 1}h3.6l0.4 2.6h-4.4Z" fill="${c}"/>`;
  const farC = shade(back, -0.12), nearC = shade(mid, -0.08);
  const legs = seg([[34, 58], [37, 69], [34, 81]], [4.6, 2.6], farC) + hoof(34, 81.4, "#6e7782")
    + seg([[79, 56], [82, 69], [81, 81]], [4.2, 2.4], farC) + hoof(81, 81.4, "#6e7782")
    + seg([[26, 54], [30, 66], [25.5, 73], [26, 81]], [6.6, 3.8, 2.6], nearC) + hoof(26, 81.4, "#59626e")
    + seg([[72, 56], [75, 69], [74, 81]], [5, 2.8], nearC) + hoof(74, 81.4, "#59626e");
  const antler = (paths, w, c) => paths.map(d => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none"/>`).join("");
  const near = ["M90 19C86 14 83 10 84.5 3", "M89 16.5Q93 14.5 97.5 9", "M86.8 12.2Q90.5 9.5 92 4.5", "M85 7.5Q81.5 5.5 79 3", "M84.5 3L81.5 1M84.5 3L88 1.2"];
  const far = ["M94 20C92.5 14 91.5 9 94 3.5", "M93 15.5Q97 13.5 101 9.5", "M92.2 10.5Q96 7.5 98 3.5", "M94 3.5L91.5 1.6"];
  const antlers = antler(far, 2.9, antlerD) + antler(far, 1.5, shade(antlerL, -0.1))
    + antler(near, 3.6, antlerD) + antler(near, 2.1, antlerL);
  const glow = sil ? "" : `<defs><radialGradient id="${id}g" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff4cf" stop-opacity="0.7"/><stop offset="1" stop-color="#fff4cf" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="62" cy="46" rx="58" ry="40" fill="url(#${id}g)"/>
    ${[[17, 20, 2.6], [112, 50, 2.2], [8, 52, 1.7], [66, 8, 1.8]].map(([x, y, r]) => `<path d="M${x} ${y - r * 1.8}L${f1(x + r * 0.4)} ${f1(y - r * 0.4)}L${f1(x + r * 1.8)} ${y}L${f1(x + r * 0.4)} ${f1(y + r * 0.4)}L${x} ${f1(y + r * 1.8)}L${f1(x - r * 0.4)} ${f1(y + r * 0.4)}L${f1(x - r * 1.8)} ${y}L${f1(x - r * 0.4)} ${f1(y - r * 0.4)}Z" fill="#fff8dc" stroke="#e3c97d" stroke-width="0.5" opacity="0.9"/>`).join("")}`;
  const defs = sil ? "" : `<defs>
    <linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${back}"/><stop offset="0.42" stop-color="${mid}"/><stop offset="0.74" stop-color="${mid}"/><stop offset="1" stop-color="${belly}"/></linearGradient>
    <clipPath id="${id}c"><path d="${body}"/></clipPath></defs>`;
  const marks = sil ? "" : `<g clip-path="url(#${id}c)">
    <ellipse cx="66" cy="48" rx="10" ry="13" fill="${shadowC}" opacity="0.3"/>
    <ellipse cx="29" cy="50" rx="12" ry="11" fill="${shadowC}" opacity="0.26"/>
    <path d="M70 37Q78 32 83 24Q85 30 79 38Z" fill="${shadowC}" opacity="0.4"/>
    ${furStrokes([18, 38, 100, 60], 34, shade(back, -0.12), 2.4, 0.26)}
    ${furStrokes([30, 36, 90, 58], 18, "#fff", 2.4, 0.6)}
    <path d="M84 36Q82 44 78 50L72 52Q78 44 80 34Z" fill="#fff" opacity="0.7"/>
    <ellipse cx="52" cy="41" rx="30" ry="2.6" fill="#fff" opacity="0.5"/></g>`;
  const tail = `<path d="M18 45Q10 41 11 48Q12 53 18 53Z" fill="${sil ? "#888" : belly}" stroke="${outline}" stroke-width="0.9"/>`;
  const ear = `<path d="M86 22Q79 14 73 15.5Q75.5 22 85 26Z" fill="${sil ? "#888" : mid}" stroke="${outline}" stroke-width="0.9"/>`
    + (sil ? "" : `<path d="M83.5 22Q79 17.5 76 18Q78 21.5 84 24Z" fill="#e8bfb8" opacity="0.85"/>`);
  const face = sil ? "" : `<ellipse cx="108.4" cy="30.2" rx="2.3" ry="1.9" fill="#5d6570" stroke="${outline}" stroke-width="0.4"/>
    <path d="M107 33.2Q102 33.4 98 31.4" stroke="${outline}" stroke-width="0.8" fill="none"/>
    ${fishEye(97.4, 25.6, 2.1, back, "#c79a52")}`;
  return `${glow}${mamShadow(id, sil, 58, 80.2, 40)}${defs}<g transform="translate(4 5) scale(0.93)" stroke-linejoin="round" stroke-linecap="round">${tail}${legs}${antlers}
    <path d="${body}" fill="${fill}" stroke="${outline}" stroke-width="1.1"/>${marks}${ear}${face}</g>`;
}

// --- Bird portraits (fish-portrait style): gradient plumage, clipped feather scales, shaded wing, two legs, soft shadow ---
// birdPortrait() draws the layers; each species below only supplies shapes and colours. `sil` leaves out glow, sparkles,
// shadow and texture so the gameSvg filter turns the solid shapes into a clean grey silhouette.
const birdFoot = (pts, c) => {
  const [x, y] = pts[pts.length - 1];
  return `<path d="M${x} ${y}l6 .8M${x} ${y}l5-1.6M${x} ${y}l-3.4 1.4" stroke="${c}" stroke-width="1.5" fill="none"/>`;
};
const birdLegs = (near, far, c, w = 2.8, foot = birdFoot) =>
  seg(far, w - 0.5, shade(c, -0.3)) + foot(far, shade(c, -0.3)) + seg(near, w, c) + foot(near, c);
// Rows of small scallops, like fish scales: the dark row plus an offset light row gives a soft relief.
function birdScales([x0, y0, x1, y1], color, opacity, dx = 4.6, dy = 3.6) {
  let d = "";
  for (let y = y0, r = 0; y < y1; y += dy, r++) {
    for (let x = x0 + (r % 2) * dx / 2; x < x1; x += dx) d += `M${f1(x)} ${f1(y)}q${f1(dx / 2)} ${f1(dy * 0.8)} ${f1(dx)} 0`;
  }
  return `<path d="${d}" stroke="${color}" stroke-width="0.7" fill="none" opacity="${opacity}"/>`;
}
const birdSparkles = (list, fill = "#fff8dc", stroke = "#e3c97d") => list.map(([x, y, r]) =>
  `<path d="M${x} ${y - r * 1.8}L${f1(x + r * 0.4)} ${f1(y - r * 0.4)}L${f1(x + r * 1.8)} ${y}L${f1(x + r * 0.4)} ${f1(y + r * 0.4)}L${x} ${f1(y + r * 1.8)}L${f1(x - r * 0.4)} ${f1(y + r * 0.4)}L${f1(x - r * 1.8)} ${y}L${f1(x - r * 0.4)} ${f1(y - r * 0.4)}Z" fill="${fill}" stroke="${stroke}" stroke-width="0.5" opacity="0.9"/>`).join("");
function birdShadow(kind, cx, y, rx) {
  if (kind === "water") {
    return `<ellipse cx="${cx}" cy="${y}" rx="${rx}" ry="${f1(rx * 0.14)}" fill="#4f7388" opacity="0.28"/>`
      + `<ellipse cx="${cx}" cy="${y}" rx="${f1(rx * 0.62)}" ry="${f1(rx * 0.08)}" fill="#2f5368" opacity="0.3"/>`
      + `<ellipse cx="${cx}" cy="${y}" rx="${f1(rx * 0.82)}" ry="${f1(rx * 0.11)}" fill="none" stroke="#e4f4f6" stroke-width="0.8" opacity="0.65"/>`
      + `<ellipse cx="${cx}" cy="${y}" rx="${f1(rx * 1.02)}" ry="${f1(rx * 0.16)}" fill="none" stroke="#e4f4f6" stroke-width="0.6" opacity="0.4"/>`;
  }
  return `<ellipse cx="${cx}" cy="${y}" rx="${rx}" ry="${f1(rx * 0.13)}" fill="#2a1d14" opacity="0.15"/>`
    + `<ellipse cx="${cx}" cy="${y}" rx="${f1(rx * 0.64)}" ry="${f1(rx * 0.085)}" fill="#2a1d14" opacity="0.22"/>`;
}

function birdPortrait(sil, o) {
  const id = `g${++gameUid}`;
  const [back, mid, belly] = o.tones;
  const outline = shade(back, -0.4);
  const w = o.wing;
  const grad = o.horizontal ? 'x1="0" y1="0" x2="1" y2="0"' : 'x1="0" y1="0" x2="0" y2="1"';
  const defs = sil ? "" : `<defs>
    <linearGradient id="${id}b" ${grad}><stop offset="0" stop-color="${back}"/><stop offset="0.45" stop-color="${mid}"/><stop offset="0.75" stop-color="${mid}"/><stop offset="1" stop-color="${belly}"/></linearGradient>
    <linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(w.c, -0.3)}"/><stop offset="0.6" stop-color="${w.c}"/><stop offset="1" stop-color="${shade(w.c, 0.18)}"/></linearGradient>
    <clipPath id="${id}c"><path d="${o.body}"/></clipPath><clipPath id="${id}k"><path d="${w.d}"/></clipPath></defs>`;
  const glow = sil || !o.glow ? "" : `<defs><radialGradient id="${id}g" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${o.glow}" stop-opacity="0.7"/><stop offset="1" stop-color="${o.glow}" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="60" cy="43" rx="58" ry="41" fill="url(#${id}g)"/>${o.mist ?? ""}`;
  const shadow = sil ? "" : birdShadow(...o.shadow);
  const [x0, y0, x1, y1] = o.box;
  const marks = sil ? "" : `<g clip-path="url(#${id}c)">${o.marks ?? ""}
    ${birdScales(o.box, shade(back, -0.3), 0.3)}${birdScales([x0 + 1, y0 + 1, x1, y1], "#fff", 0.14)}
    ${o.sheen ? `<ellipse cx="${o.sheen[0]}" cy="${o.sheen[1]}" rx="${o.sheen[2]}" ry="${o.sheen[3]}" fill="#fff" opacity="0.14"/>` : ""}</g>`;
  const wingFill = sil ? "#888" : `url(#${id}w)`;
  const wing = `<path d="${w.d}" fill="${wingFill}" stroke="${outline}" stroke-width="1"/>` + (sil ? "" : `<g clip-path="url(#${id}k)">
    ${birdScales(w.box, shade(w.c, -0.35), 0.4, 5, 4)}${w.lines ? `<path d="${w.lines}" stroke="${shade(w.c, 0.4)}" stroke-width="1.1" fill="none" opacity="0.7"/>` : ""}</g>`);
  return `${defs}${glow}${shadow}<g stroke-linejoin="round" stroke-linecap="round">${o.behind ?? ""}${o.legs ?? ""}
    <path d="${o.body}" fill="${sil ? "#888" : `url(#${id}b)`}"/>${marks}<path d="${o.body}" fill="none" stroke="${outline}" stroke-width="1.1"/>${wing}${o.front ?? ""}</g>`
    + (sil || !o.sparkles ? "" : birdSparkles(o.sparkles, o.glow ? "#fff" : "#fff8dc", o.glow ?? "#e3c97d"));
}

function birdPheasant(sil, c) {
  const outline = shade(c.tail, -0.5);
  let bars = "";
  for (const t of [0.18, 0.3, 0.42, 0.54, 0.66, 0.78, 0.9]) {
    const x = 48 - 46 * t, y = 52 + 24 * t, hw = 5.6 * (1 - t) + 0.8;
    bars += `M${f1(x - hw * 0.46)} ${f1(y - hw * 0.89)}L${f1(x + hw * 0.46)} ${f1(y + hw * 0.89)}`;
  }
  const behind = `<path d="M46 48C34 56 22 66 12 80C26 76 40 68 54 58Z" fill="${shade(c.tail, -0.25)}" stroke="${outline}" stroke-width="0.9"/>`
    + `<path d="M44 46C30 50 14 60 2 76C16 75 34 69 52 58Z" fill="${c.tail}" stroke="${outline}" stroke-width="0.9"/>`
    + (sil ? "" : `<path d="${bars}" stroke="${shade(c.tail, -0.5)}" stroke-width="1.5" fill="none" opacity="0.8"/>
      <path d="M46 52L5 74" stroke="${shade(c.tail, 0.35)}" stroke-width="0.8" fill="none" opacity="0.7"/>`);
  const cape = c.legend ? `<path d="M80 34C70 36 66 48 74 58C84 56 92 48 94 42Z" fill="${c.collar}"/>
      <path d="M78 38Q74 46 78 54M83 40Q80 48 84 54M88 41Q86 47 88 51" stroke="#8a3d22" stroke-width="0.9" fill="none" opacity="0.7"/>` : "";
  const marks = `<path d="M79 37C80 29 83 25 88 24C95 23 100 27 100 34C100 38 96 41 92 42C86 43 81 41 79 37Z" fill="${c.head}"/>
    <ellipse cx="89" cy="26.4" rx="7" ry="2.2" fill="#fff" opacity="0.24"/>${cape}`
    + (c.legend ? "" : `<path d="M83 40C86 44 90 44.5 94 41L93.4 44.4C89 47.6 85 46.4 83 42Z" fill="${c.collar}"/>`)
    + `<path d="M91 28C95 26 99.5 28 99.5 32C97.6 34.4 94 35.4 91.4 34C89.4 32.4 89.4 30 91 28Z" fill="${c.wattle}"/>`;
  const crest = c.crest ? `<path d="M98 25C94 13 82 11 72 19C79 18 85 20 88 27Z" fill="${c.crest}" stroke="${shade(c.crest, -0.45)}" stroke-width="0.9"/>
      <path d="M95 22Q86 15 77 19M92 24Q84 20 79 22" stroke="#fff" stroke-width="0.8" fill="none" opacity="0.6"/>` : "";
  const front = `<path d="M98.6 30.8L107.4 34L98.6 36.8Z" fill="#e4cc92" stroke="#6e5a3a" stroke-width="0.7"/>${crest}${fishEye(94.4, 30, 1.9, c.head, "#e8c35a")}`;
  return birdPortrait(sil, {
    tones: [shade(c.body, -0.32), c.body, shade(c.body, 0.28)],
    body: "M38 50C40 42 52 38 64 39C72 40 77 40 80 36C81 30 83 26 88 25C94 24 99 27 99 33C99 37 96 40 93 42C94 50 91 58 83 63C74 68 58 68 49 63C42 59 37 55 38 50Z",
    box: [38, 38, 100, 66], sheen: [62, 41, 20, 2.4], behind, marks, front,
    legs: birdLegs([[63, 65], [62, 78]], [[72, 64], [74, 78]], "#b79a68"),
    wing: { d: "M50 47C58 42 72 43 80 47C78 58 68 64 57 63C51 60 48 53 50 47Z", c: c.wing, box: [48, 44, 82, 66], lines: "M56 50Q66 49 77 50M55 55Q65 56 74 55M57 59Q63 60 69 59" },
    shadow: ["ground", 50, 79.5, 44], glow: c.legend ? "#ffe9a3" : null, sparkles: c.legend ? [[14, 22, 2.4], [112, 52, 2], [8, 50, 1.6], [70, 8, 1.8]] : null,
  });
}

function birdGoose(sil, c) {
  const mist = c.mist ? `<ellipse cx="50" cy="72" rx="40" ry="8" fill="#f2fbff" opacity="0.5"/><ellipse cx="82" cy="78" rx="28" ry="5" fill="#f2fbff" opacity="0.45"/><ellipse cx="22" cy="66" rx="14" ry="4" fill="#f2fbff" opacity="0.4"/>` : "";
  const behind = `<path d="M24 46C16 46 8 49 5 53C10 56 18 58 26 57Z" fill="${shade(c.body, -0.15)}" stroke="${shade(c.body, -0.5)}" stroke-width="0.9"/>`;
  const marks = `<path d="M75 22C76 14 82 11 89 12C96 13 99 18 98 23C97 27 92 28 88 28C82 28 77 27 75 22Z" fill="${shade(c.neck, -0.08)}"/>
    <path d="M75.6 27C76.6 34 77.6 42 78.6 50M80.6 28C81.6 34 82.6 42 83.2 50" stroke="${shade(c.neck, -0.28)}" stroke-width="0.9" fill="none" opacity="0.7"/>
    <ellipse cx="82" cy="38" rx="3" ry="14" fill="#fff" opacity="0.14"/>`;
  const front = `<path d="M96.5 17L111 22.4L97.5 26.6Z" fill="${c.bill}" stroke="${shade(c.bill, -0.5)}" stroke-width="0.8"/>`
    + `<path d="M97 21.8L109.6 22.6" stroke="${shade(c.bill, -0.45)}" stroke-width="0.7" fill="none"/>${fishEye(90, 16.6, 1.9, c.body, c.iris ?? "#d0903f")}`;
  return birdPortrait(sil, {
    tones: [shade(c.body, -0.3), c.body, shade(c.body, 0.3)],
    body: "M20 50C23 43 34 40 48 42C58 43 64 43 69 40C72 35 73 29 74 24C75 16 81 11 89 12C96 13 99 18 98 23C97 27 92 28 88 28C87 36 86 46 82 54C76 64 60 68 46 67C32 65 20 60 20 50Z",
    box: [20, 12, 99, 68], sheen: [50, 44, 22, 2.4], behind, marks, front,
    legs: birdLegs([[53, 66], [52, 78]], [[64, 65], [66, 78]], c.leg ?? "#d68a4a"),
    wing: { d: "M25 50C37 45 56 46 71 50C65 60 49 64 37 61C30 58 25 55 25 50Z", c: c.wing, box: [24, 44, 72, 64], lines: "M32 53Q48 51 66 52M34 57Q46 57 58 57" },
    shadow: ["ground", 50, 79.5, 38], glow: c.mist ? "#d8f1ff" : null, mist,
    sparkles: c.mist ? [[12, 24, 2.4], [112, 44, 2], [6, 56, 1.6], [64, 6, 1.8]] : null,
  });
}

function birdGrouse(sil, c) {
  const behind = `<path d="M30 44L10 38L13 46L10 54L30 58Z" fill="${shade(c.wing, -0.25)}" stroke="${shade(c.wing, -0.55)}" stroke-width="0.9"/>`
    + (sil ? "" : `<path d="M28 46L14 42M28 50L13 49M28 54L13 52" stroke="${shade(c.wing, 0.3)}" stroke-width="0.8" opacity="0.6"/>`);
  const fluff = c.feathered ? `<ellipse cx="57" cy="72.6" rx="4.2" ry="6" fill="${c.belly}" stroke="${shade(c.belly, -0.45)}" stroke-width="0.8"/><ellipse cx="69.6" cy="72" rx="4" ry="5.6" fill="${shade(c.belly, -0.1)}" stroke="${shade(c.belly, -0.45)}" stroke-width="0.8"/>` : "";
  const marks = `<ellipse cx="64" cy="62" rx="22" ry="8" fill="${c.belly}" opacity="0.7"/>`
    + birdScales([30, 44, 62, 66], c.spots, 0.45, 5.6, 4.2);
  const front = `<path d="M81 27.6C82 22 91 21 94.6 27.4C90 25 85.4 25.4 81 29Z" fill="${c.comb}" stroke="${shade(c.comb, -0.5)}" stroke-width="0.7"/>`
    + `<path d="M93.4 31.4L100 33.6L93.6 36Z" fill="${c.bill ?? "#8d7a62"}" stroke="${shade(c.bill ?? "#8d7a62", -0.5)}" stroke-width="0.6"/>${fishEye(88, 29.8, 2, c.body, "#d89a3a")}`;
  return birdPortrait(sil, {
    tones: [shade(c.body, -0.3), c.body, shade(c.body, 0.3)],
    body: "M26 52C27 42 38 38 52 39C60 40 66 38 70 33C73 27 80 24 86 25C92 26 95 31 94 36C93 42 90 44 90 50C89 60 80 67 66 69C50 71 36 68 30 62C27 59 26 56 26 52Z",
    box: [26, 24, 96, 70], sheen: [58, 41, 20, 2.4], behind, marks, front,
    legs: birdLegs([[58, 67], [57, 77]], [[68, 66], [70, 77]], c.leg ?? "#8a6a55") + fluff,
    wing: { d: "M35 50C44 43 62 43 72 48C70 58 62 64 50 63C41 61 35 56 35 50Z", c: c.wing, box: [34, 42, 74, 64], lines: "M42 51Q56 48 69 51M44 56Q55 55 64 57" },
    shadow: ["ground", 52, 79.5, 36],
  });
}

function birdWoodcock(sil) {
  const behind = `<path d="M30 50C22 50 14 56 10 66C20 67 30 65 36 58Z" fill="#7e5d3d" stroke="#4a3626" stroke-width="0.9"/>`
    + (sil ? "" : `<path d="M12 64Q22 64 31 60" stroke="#e0c590" stroke-width="1.6" fill="none"/>`);
  const marks = `<ellipse cx="66" cy="60" rx="20" ry="7" fill="#e2cca0" opacity="0.7"/>
    <path d="M72 30L75 36M77 28L80 35M82 29L84 35" stroke="#3f2f25" stroke-width="2.2" fill="none"/>
    <path d="M80 41L91 38" stroke="#3f2f25" stroke-width="1.6" fill="none"/>
    ${birdScales([30, 44, 80, 66], "#3f2f25", 0.45, 5.2, 4)}`;
  const front = `<path d="M89.5 35L117 41.4L89.5 40.8Z" fill="#cdb08c" stroke="#5a4636" stroke-width="0.8"/><path d="M109 40.4L117 41.4L109 41.2Z" fill="#6b5240"/>`
    + fishEye(82.6, 33.6, 2.9, "#8d6a45", "#5a3d2c");
  return birdPortrait(sil, {
    tones: ["#6f5036", "#a47f55", "#dbc296"],
    body: "M24 56C26 46 38 40 52 41C60 42 66 40 69 35C72 29 79 27 85 29C90 31 92 36 90 41C89 49 85 58 76 64C66 70 48 69 38 66C30 63 23 61 24 56Z",
    box: [22, 28, 92, 70], sheen: [56, 43, 20, 2.2], behind, marks, front,
    legs: birdLegs([[54, 66], [53, 77]], [[64, 65], [66, 77]], "#c79a82"),
    wing: { d: "M33 54C42 46 58 46 70 50C68 59 62 64 52 64C42 63 35 59 33 54Z", c: "#6f533c", box: [32, 45, 72, 65], lines: "M40 52Q54 49 66 52M42 57Q54 56 63 57" },
    shadow: ["ground", 52, 79, 34],
  });
}

function birdTurkey(sil) {
  let outer = "", inner = "", tips = "";
  for (let i = 0; i < 9; i++) {
    const a = (165 - i * 14) * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
    const at = r => `${f1(46 + r * cos)} ${f1(54 - r * sin)}`;
    outer += `<path d="M46 54L${at(38)}" stroke="#3b2d26" stroke-width="9.6" fill="none"/>`;
    inner += `<path d="M46 54L${at(38)}" stroke="#5b4636" stroke-width="8" fill="none"/>`;
    tips += `<path d="M${at(31)}L${at(38)}" stroke="#c9a066" stroke-width="7.8" fill="none"/>`
      + (sil ? "" : `<path d="M${at(14)}L${at(33)}" stroke="#a37a4e" stroke-width="0.9" fill="none" opacity="0.8"/>`);
  }
  const behind = outer + inner + tips;
  const marks = `<path d="M80 36C80 28 86 24 92 25C98 26 100 31 98 36C95 40 88 42 83 41Z" fill="#8aa0b3"/>
    <path d="M86 37C92 39 95 43 92 48C89 49 86 45 85 41Z" fill="#c0443c"/><path d="M95 35c3 1 3.4 5 0 6.4" stroke="#c0443c" stroke-width="2" fill="none"/>
    <ellipse cx="90" cy="26.6" rx="6" ry="2" fill="#fff" opacity="0.22"/>
    <path d="M87 52C89 56 89.4 60 87.6 64" stroke="#2a211d" stroke-width="2" fill="none"/>`;
  const front = `<path d="M98.4 30L106 33.2L98.4 35.4Z" fill="#d1b27c" stroke="#745539" stroke-width="0.7"/>${fishEye(92.4, 30.4, 1.9, "#8aa0b3", "#c4903a")}`;
  return birdPortrait(sil, {
    tones: ["#3c2e26", "#7b5a3d", "#b58f5c"],
    body: "M32 58C33 47 46 42 60 43C68 44 74 45 78 42C79 36 81 31 85 28C88 25 94 25 97 29C99 33 97 38 93 40C94 48 90 58 82 64C72 70 54 70 44 66C36 63 31 61 32 58Z",
    box: [30, 24, 100, 72], sheen: [58, 46, 18, 2.4], behind, marks, front,
    legs: birdLegs([[62, 67], [60, 78]], [[72, 66], [74, 78]], "#b88a76", 3.2),
    wing: { d: "M40 55C48 47 66 47 74 52C72 62 64 67 52 66C45 64 40 60 40 55Z", c: "#6a4a38", box: [38, 46, 76, 68], lines: "M46 56Q58 53 70 56M48 61Q58 60 66 61" },
    shadow: ["ground", 56, 79.5, 40],
  });
}

function birdMallard(sil) {
  const marks = `<path d="M70 46C72 40 78 38 82 40L94 44C93 52 88 60 76 64C72 58 70 52 70 46Z" fill="#7f4a45"/>
    <path d="M76 34C76 25 82 21 88 21C95 21 99 26 98 32C96 36 90 38 84 38Z" fill="#2f7a56"/>
    <ellipse cx="88" cy="24" rx="7" ry="2" fill="#fff" opacity="0.28"/>
    <path d="M77.4 38.4C84 41.6 91 40.6 96.6 36.4L96.4 40C90 44 83 44.4 77 41.4Z" fill="#f4efe2"/>`;
  const wid = `g${++gameUid}`;
  const water = sil ? "" : `<defs><linearGradient id="${wid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7fb2c4" stop-opacity="0"/><stop offset="0.12" stop-color="#7fb2c4" stop-opacity="0.6"/><stop offset="0.88" stop-color="#7fb2c4" stop-opacity="0.6"/><stop offset="1" stop-color="#7fb2c4" stop-opacity="0"/></linearGradient></defs>
    <path d="M4 57Q18 55 32 57T58 57T84 57T116 57A56 15 0 0 1 4 57Z" fill="url(#${wid})"/>
    <path d="M14 56.4Q26 54.6 38 56.6T62 56.6T86 56.6T106 56" stroke="#eaf8fa" stroke-width="1.1" fill="none" opacity="0.8"/>
    <path d="M20 63Q38 61.6 56 63M44 68Q64 66.6 86 68" stroke="#e4f4f6" stroke-width="0.8" fill="none" opacity="0.55"/>`;
  const front = `<path d="M97 27.4C103 27.4 109 30.4 110 33.6C109 36 104 36.8 98 36Z" fill="#d8b24a" stroke="#746038" stroke-width="0.8"/><path d="M98 32.4L108 33" stroke="#746038" stroke-width="0.6" fill="none"/>`
    + fishEye(90.4, 27.6, 1.9, "#2f7a56", "#c9953a")
    + `<path d="M47 55.4L62 52.8L58.6 57.4L48 58.4Z" fill="#4a6ea6" stroke="#f1e6cf" stroke-width="1.2"/>` + water;
  return birdPortrait(sil, {
    tones: ["#837f75", "#b6b1a5", "#e6e0d2"],
    body: "M13 52C19 49 28 51 36 54C48 55 62 52 70 47C74 44 76 38 76 33C76 25 82 21 88 21C95 21 99 26 98 32C97 37 95 41 94 44C93 52 88 60 76 64C60 68 36 66 22 60C16 57 12 54 13 52Z",
    box: [12, 20, 100, 66], sheen: [50, 53, 20, 2], marks, front,
    behind: `<path d="M16 51C11 47 12 42 15 40" stroke="#26262a" stroke-width="2.4" fill="none"/>`,
    wing: { d: "M29 53C42 48 60 47 72 50C66 58 52 62 40 60C34 58 29 56 29 53Z", c: "#7d7b74", box: [28, 46, 74, 62], lines: "M36 55Q52 52 68 53" },
    shadow: ["water", 54, 77, 44],
  });
}

function birdWoodpecker(sil) {
  const branch = sil ? "" : `<path d="M33 76Q62 75 86 69L97 63L99 65L93 70L105 69L106 73Q76 76 35 81Z" fill="#8a6a4a" stroke="#4a3626" stroke-width="1"/>
    <path d="M38 77Q70 75 103 70" stroke="#d3b283" stroke-width="0.9" fill="none" opacity="0.7"/>`;
  const behind = branch + `<path d="M36 51C28 57 18 64 9 74C22 73 38 68 49 58Z" fill="#2c3032" stroke="#161819" stroke-width="0.9"/>`;
  const marks = `<path d="M71 29C74 25 86 25 92 31C89 37 78 39 71 35Z" fill="#e8dfcf"/>
    <path d="M76 37C83 37 87 38 89 41C86 51 77 61 66 64C56 67 46 64 40 60C53 56 68 46 76 37Z" fill="#e8dfcf"/>
    <path d="M32 51C39 52 46 57 52 63C42 64 33 60 30 55Z" fill="#c4574a"/>
    <path d="M68 28C72 21 80 20 85 24L81 27C77 25 73 27 70 31Z" fill="#c4352c"/>
    <path d="M73 33Q78 38 88 35" stroke="#25282a" stroke-width="1.7" fill="none"/>`;
  const wingMarks = sil ? "" : `<path d="M39 48C46 39 60 36 69 38C64 45 52 48 39 48Z" fill="#e8dfcf"/>`
    + [[33, 54], [40, 54], [46, 52], [36, 58], [43, 57], [50, 55]].map(([x, y]) => dot(x, y, 1.1, "#f2ead9")).join("");
  const front = wingMarks + `<path d="M91 28.4L111 30.2L91 34Z" fill="#a9a7a3" stroke="#4d4a47" stroke-width="0.8"/>`
    + (sil ? "" : fishEye(86.4, 28.8, 2.1, "#e8dfcf", "#b2402f"));
  const legs = birdLegs([[59, 60], [59, 74]], [[70, 57], [73, 72]], "#595550", 2.4);
  return birdPortrait(sil, {
    tones: ["#232628", "#3c4244", "#d9d0bf"],
    body: "M29 52C38 40 55 36 65 34C68 26 75 21 83 22C91 22 95 27 93 33C92 37 89 40 88 45C84 57 73 64 62 65C49 66 37 62 31 58C28 56 28 54 29 52Z",
    box: [28, 21, 94, 66], sheen: [56, 38, 13, 2], behind, marks, front, legs,
    wing: { d: "M34 47C42 38 60 34 69 37C75 39 75 44 72 49C63 56 43 62 27 62C27 56 29 51 34 47Z", c: "#272b2d", box: [27, 35, 75, 63], lines: "M34 51Q50 48 65 41M32 56Q50 54 65 48" },
    shadow: ["ground", 60, 82, 47],
  });
}

function birdOwl(sil) {
  const behind = `<path d="M26 74.4L102 74.4" stroke="#4a3626" stroke-width="7" fill="none"/><path d="M26 74.4L102 74.4" stroke="${sil ? "#888" : "#8a6a48"}" stroke-width="5.4" fill="none"/>`
    + (sil ? "" : `<path d="M30 73L98 73" stroke="#bd9a6c" stroke-width="1" opacity="0.6"/><path d="M100 74L108 68" stroke="#6a5038" stroke-width="2.4" fill="none"/>`)
    + `<path d="M42 66L36 78L54 74Z" fill="#6a4a37" stroke="#3d2b22" stroke-width="0.9"/>`
    + `<path d="M52 24L49 8L61 15Z" fill="#6a4a37" stroke="#3d2b22" stroke-width="0.9"/><path d="M71 12L77 5L81 17Z" fill="#6a4a37" stroke="#3d2b22" stroke-width="0.9"/>`;
  const marks = `<ellipse cx="75" cy="26" rx="12.4" ry="12" fill="#d9b58e"/><ellipse cx="75" cy="26" rx="12.4" ry="12" fill="none" stroke="#7a573f" stroke-width="1.2"/>
    <path d="M52 22L51 12L58 16Z M73 14L77 9L79 16Z" fill="#c9a077" opacity="0.6"/>
    <path d="M70 46C72 54 70 62 66 68M78 46C80 54 78 62 74 68M62 46C64 54 62 62 58 68" stroke="#4e3628" stroke-width="1.4" fill="none" opacity="0.5"/>
    <path d="M66 36Q76 41 86 34" stroke="#7a573f" stroke-width="1" fill="none" opacity="0.8"/>`;
  const front = `<path d="M85 29L92.4 33.6L85.6 36.6Z" fill="#c9a45e" stroke="#74553e" stroke-width="0.8"/>`
    + `<path d="M74 21Q80 18 86 22" stroke="#5a4030" stroke-width="1.6" fill="none"/>${fishEye(79.4, 26.4, 4.2, "#d9b58e", "#e8a824")}`;
  const claw = (x, y, c) => `<path d="M${x - 3} ${y}l-1.6 3M${x} ${y}l0 3.4M${x + 3} ${y}l1.6 3" stroke="${c}" stroke-width="1.5" fill="none"/>`;
  const legs = `<ellipse cx="55" cy="71" rx="4.2" ry="4" fill="#cfae83" stroke="#74553e" stroke-width="0.8"/>${claw(55, 73, "#4a3d33")}`
    + `<ellipse cx="68" cy="71" rx="4.4" ry="4" fill="#d8b98c" stroke="#74553e" stroke-width="0.8"/>${claw(68, 73, "#4a3d33")}`;
  return birdPortrait(sil, {
    tones: ["#4e3526", "#8a6249", "#d3b992"],
    body: "M36 62C34 48 40 38 48 34C46 26 50 16 60 12C70 8 82 12 86 22C88 30 86 36 82 40C86 50 84 62 76 68C66 74 44 72 36 62Z",
    box: [32, 8, 90, 74], sheen: [56, 22, 3, 12], behind, marks, front, legs,
    wing: { d: "M40 44C48 38 58 44 62 54C62 64 54 70 46 68C40 62 38 52 40 44Z", c: "#5f4535", box: [38, 40, 64, 70], lines: "M44 50Q52 50 58 56M43 58Q50 58 56 64" },
    shadow: ["ground", 66, 82, 40],
  });
}

function birdEagle(sil, crag = false) {
  const tones = crag ? ["#414344", "#757676", "#a9a9a0"] : ["#3c2a1f", "#6f4c34", "#a47c4c"];
  const nape = crag ? "#e5e2d5" : "#d9a647";
  const neckShade = crag ? "#908b81" : "#8d6a22";
  const breast = crag ? "#c3c4bd" : "#c19a63";
  const behind = `<path d="M26 79L108 79" stroke="#3d2b22" stroke-width="6.6" fill="none"/><path d="M26 79L108 79" stroke="${sil ? "#888" : "#7a5c3e"}" stroke-width="5" fill="none"/>`
    + (sil ? "" : `<path d="M30 77.6L100 77.6" stroke="#b09068" stroke-width="1" opacity="0.6"/>`)
    + `<path d="M52 58L33 78L45 83L68 68Z" fill="${crag ? "#565b5e" : "#4d392e"}" stroke="${shade(tones[0], -0.3)}" stroke-width="0.9"/>`
    + (sil ? "" : `<path d="M44 66L39 76M50 63L45 79M57 62L52 80" stroke="${neckShade}" stroke-width="0.9" opacity="0.6"/>`);
  const marks = `<path d="M70 16C76 10 88 13 93 20L92 25C88 25 84 27 82 33C77 35 71 32 67 27Z" fill="${nape}"/>
    <path d="M72 18Q80 14 90 18M74 24Q82 22 88 24" stroke="${neckShade}" stroke-width="0.8" fill="none" opacity="0.6"/>
    <ellipse cx="84" cy="48" rx="6" ry="14" fill="${breast}" opacity="0.5"/>`;
  const front = `<path d="M91.6 19.4C100 19.4 105 24.6 103 31.6C101 28.4 98 27.4 93 27.6Z" fill="#e0b84a" stroke="#6b4c37" stroke-width="0.9"/>`
    + `<path d="M80 17.4Q86 15.6 92 19" stroke="#3d2b22" stroke-width="1.8" fill="none"/>${fishEye(85, 21.4, 2.2, nape, "#e8b436")}`;
  const talon = (x, y, c) => `<path d="M${x} ${y}l6 .6M${x} ${y}l5-1.8M${x} ${y}l-3.4 1.2" stroke="${c}" stroke-width="2" fill="none"/>`;
  const legs = seg([[78, 66], [80, 76]], 3.4, "#a67f2c") + talon(80, 76.4, "#a67f2c") + seg([[70, 68], [70, 76]], 3.8, "#d6a63c") + talon(70, 76.6, "#d6a63c");
  return birdPortrait(sil, {
    tones,
    body: "M78 14C84 12 91 15 92 21C92 26 90 29 88 31C88 40 86 52 80 62C76 69 66 72 58 70L46 70C44 60 48 46 56 34C62 24 68 17 78 14Z",
    box: [44, 10, 94, 72], sheen: [66, 30, 3, 16], behind, marks, front, legs,
    wing: { d: "M48 44C56 33 70 31 78 40C80 52 74 64 66 68L46 82L42 76L48 56C46 52 46 48 48 44Z", c: crag ? "#52595d" : "#4f372b", box: [40, 30, 82, 84], lines: "M52 46Q64 40 76 46M52 54Q64 49 77 55M52 62Q63 58 74 64" },
    shadow: ["ground", 68, 83, 40],
  });
}

function birdHeron(sil) {
  const neck = "M66 44C60 32 74 30 78 23C81 18 86 14.4 91 13.4";
  const behind = `<path d="${neck}" stroke="#4a5563" stroke-width="8.4" fill="none"/><path d="${neck}" stroke="${sil ? "#888" : "#d9dad3"}" stroke-width="6.4" fill="none"/>`
    + (sil ? "" : `<path d="M64.6 40C62 33 70 31 76 25" stroke="#9aa4ab" stroke-width="1.6" fill="none" opacity="0.7"/><path d="M69 36C68 32 76 30 80 25" stroke="#fff" stroke-width="1.2" fill="none" opacity="0.6"/>`)
    + `<path d="M16 46L3 54L20 54Z" fill="#7f8e9a" stroke="#4a5563" stroke-width="0.9"/>`
    + `<path d="M66 54C69 60 68 66 64 70M72 51C75 57 73 63 70 67" stroke="${sil ? "#888" : "#eef0ec"}" stroke-width="2.4" fill="none"/>`;
  const marks = `<path d="M64 46C66 52 64 58 60 62" stroke="#fff" stroke-width="1.6" fill="none" opacity="0.5"/>`;
  const front = `<path d="M96 13L118 17.6L96 17.6Z" fill="#d8a850" stroke="#846641" stroke-width="0.9"/><path d="M97 15.4L116 17.4" stroke="#846641" stroke-width="0.6" fill="none"/>`
    + `<ellipse cx="91.4" cy="14" rx="6.4" ry="3.6" fill="${sil ? "#888" : "#ecece6"}" stroke="#4a5563" stroke-width="0.9"/>`
    + `<path d="M90 11C83 8 76 9 68 15C76 12.4 83 12.6 90.4 14Z" fill="#232a33"/><path d="M85 12.6Q89 10.6 94 11.6" stroke="#232a33" stroke-width="1.6" fill="none"/>${fishEye(93.4, 13, 1.7, "#ecece6", "#e8c23a")}`;
  const legs = seg([[58, 59], [57, 70], [56, 80]], 2, "#9a7d4a") + birdFoot([[56, 80]], "#9a7d4a")
    + seg([[50, 60], [49.4, 70], [50, 80]], 2.4, "#c4a45e") + birdFoot([[50, 80]], "#c4a45e");
  return birdPortrait(sil, {
    tones: ["#5f6f7d", "#8f9ea9", "#d3d8d6"],
    body: "M14 48C20 40 34 36 50 36C58 36 64 38 68 42C74 46 74 54 66 58C54 62 34 62 22 58C16 55 12 52 14 48Z",
    box: [12, 34, 76, 64], sheen: [42, 39, 20, 2], behind, marks, front, legs,
    wing: { d: "M22 47C34 41 54 41 68 46C60 54 44 57 32 55C26 53 21 50 22 47Z", c: "#5a6a7c", box: [20, 40, 70, 58], lines: "M30 49Q48 46 64 48M32 53Q46 52 58 52" },
    shadow: ["water", 56, 81.4, 30],
  });
}

function birdPuffin(sil) {
  const web = (pts, c) => { const [x, y] = pts[pts.length - 1]; return `<path d="M${x} ${y}L${x - 6} ${y + 1.6}L${x - 2} ${y + 3.4}L${x + 5} ${y + 2.4}Z" fill="${c}" stroke="${shade(c, -0.4)}" stroke-width="0.6"/>`; };
  const bill = "M84 20C96 17.4 106 23 109 32C100 38 90 38 84 34Z";
  const defs = sil ? "" : `<defs><clipPath id="g${++gameUid}k"><path d="${bill}"/></clipPath></defs>`;
  const bid = `g${gameUid}k`;
  const marks = `<path d="M63 38C74 35 86 39 88 50C88 60 82 68 72 70C62 68 58 56 63 38Z" fill="#f1ebdd"/>
    <ellipse cx="76" cy="26" rx="11" ry="9" fill="#f1ebdd"/><path d="M67 28C69 35 78 36 85 32" stroke="#a8abab" stroke-width="2.4" fill="none" opacity="0.7"/>
    <path d="M69 20C72 15 80 15 84 20L80 23C76 21 72 22 69 24Z" fill="#2e3136"/><path d="M70 22l5 1-3 3Z" fill="#8a9296"/>`;
  const front = `<path d="${bill}" fill="${sil ? "#888" : "#d8502c"}" stroke="#6a3a30" stroke-width="0.9"/>`
    + (sil ? "" : `<g clip-path="url(#${bid})"><path d="M84 16H91L93 40H84Z" fill="#b8c4c4"/><path d="M91 16H96L98 40H93Z" fill="#e8b23c"/><path d="M96 16H110V40H98Z" fill="#d8502c"/>
      <path d="M85 21Q96 20 106 27" stroke="#fff" stroke-width="0.9" fill="none" opacity="0.5"/></g>
      <path d="M91 22L94 37M97 24L99.6 36" stroke="#5a3a30" stroke-width="0.7" fill="none" opacity="0.7"/>`)
    + `<ellipse cx="80" cy="25" rx="3" ry="2.4" fill="#d8502c" opacity="0.85"/>${fishEye(80, 25, 1.7, "#f1ebdd", "#3a2a26")}`;
  const legs = seg([[60, 70], [58, 78]], 2.8, "#e0742c") + web([[58, 78]], "#e0742c") + seg([[70, 70], [72, 78]], 2.4, "#bd5f24") + web([[72, 78]], "#bd5f24");
  return defs + birdPortrait(sil, {
    tones: ["#2a2d32", "#42464c", "#5a5f65"],
    body: "M38 60C36 46 42 32 52 24C56 14 66 10 76 12C86 14 90 22 88 30C92 40 90 56 84 64C76 72 52 72 38 60Z",
    box: [34, 10, 92, 72], sheen: [58, 20, 3, 12], marks, front, legs,
    behind: `<path d="M38 56L28 66L44 66Z" fill="#2a2d32" stroke="#16181b" stroke-width="0.9"/>`,
    wing: { d: "M42 40C50 36 58 44 60 56C58 66 52 68 46 64C40 58 40 48 42 40Z", c: "#464b52", box: [38, 34, 62, 70], lines: "M46 46Q52 50 55 58" },
    shadow: ["ground", 64, 79.5, 28],
  });
}

// The Crested Tern of Tern Isle: white, a shaggy black cap, a slim orange bill, grey wings with dark tips and a forked tail.
function birdTern(sil) {
  const white = sil ? "#888" : "#f4f5f1", ink = "#4d5a63";
  const behind = `<path d="M28 52L3 58L14 62L32 57Z" fill="${white}" stroke="${ink}" stroke-width="0.9"/><path d="M26 54L6 70L16 69L33 59Z" fill="${white}" stroke="${ink}" stroke-width="0.9"/>`;
  const front = `<path d="M30 50L9 53L24 57Z" fill="${sil ? "#888" : "#56626b"}" stroke="#2b343a" stroke-width="0.8"/>`
    + `<path d="M82 21C88 17 98 19 100 26C95 25 90 26.4 86 30C84 28 82 24.5 82 21Z" fill="#1b1e22"/><path d="M83 22L70 28L83 28.6Z" fill="#1b1e22"/>`
    + `<path d="M98 29L123 33L98 35.4Z" fill="${sil ? "#888" : "#e8982a"}" stroke="#8a561c" stroke-width="0.9"/><path d="M99 31.2L120 33" stroke="#fff" stroke-width="0.6" fill="none" opacity="0.5"/>`
    + fishEye(92.4, 28.4, 1.8, "#f8f8f4", "#1b1b1b");
  const legs = seg([[62, 62], [61, 72], [60, 80]], 2, "#d88a26") + birdFoot([[60, 80]], "#d88a26") + seg([[54, 62], [54, 72], [55, 80]], 2.2, "#bd7420") + birdFoot([[55, 80]], "#bd7420");
  return birdPortrait(sil, {
    tones: ["#b6c0c4", "#eaeded", "#fbfbf8"],
    body: "M22 54C30 44 46 40 60 39C68 38 74 34 79 28C82 23 90 21 96 25C100 28 100 34 96 38C94 44 90 52 82 58C70 64 50 64 36 60C28 58 20 57 22 54Z",
    box: [20, 20, 102, 66], sheen: [58, 42, 16, 2], behind, front, legs,
    wing: { d: "M30 50C42 42 62 42 76 48C70 56 54 60 40 58C32 57 28 53 30 50Z", c: "#a5b2b9", box: [28, 42, 78, 60], lines: "M36 52Q54 47 72 50M38 56Q52 53 64 55" },
    shadow: ["ground", 60, 80.8, 26],
  });
}

const birdArt = {
  pheasant: sil => birdPheasant(sil, { body: "#aa6841", wing: "#765035", head: "#38675b", wattle: "#b7423a", collar: "#f0e2c7", tail: "#947352" }),
  game_golden_pheasant: sil => birdPheasant(sil, { body: "#b84434", wing: "#df892f", head: "#edb73f", wattle: "#efbd58", collar: "#cf742e", tail: "#876744", crest: "#f1c44d", legend: true }),
  goose: sil => birdGoose(sil, { body: "#9b917e", wing: "#706d66", neck: "#b0a694", bill: "#d59758" }),
  game_ghost_goose: sil => birdGoose(sil, { body: "#c9d1c9", wing: "#8d9fa1", neck: "#e7e8d8", bill: "#a9a69b", leg: "#aab4b0", iris: "#9ad9e6", mist: true }),
  grouse: sil => birdGrouse(sil, { body: "#8d634b", wing: "#674633", belly: "#ad8465", spots: "#3c2a21", comb: "#bb3a35" }),
  ptarmigan: sil => birdGrouse(sil, { body: "#e6dfce", wing: "#b9ad9a", belly: "#f6efe0", spots: "#7a6650", comb: "#c0443c", bill: "#2c2926", leg: "#cfc4b0", feathered: true }),
  mallard: birdMallard,
  woodcock: birdWoodcock,
  turkey: birdTurkey,
  woodpecker: birdWoodpecker,
  owl: birdOwl,
  eagle: birdEagle,
  crag_eagle: sil => birdEagle(sil, true),
  heron: birdHeron,
  puffin: birdPuffin,
  crested_tern: birdTern,
};
// --- end bird portraits ---

// --- Mammals: shared builder (mam prefix) ---------------------------------------------------------
// mamDraw assembles one animal: soft ground shadow, optional legend glow, legs in two tones (far dark,
// near light) for perspective, a vertical coat gradient, clipped fur and the outlined body. Detail layers come
// in as callbacks that get { sil, P, E }: P = plain shape, E = outlined shape; in silhouette mode every
// shape turns solid and the callbacks skip fine detail.
const mamP = (sil, d, fill, stroke = "none", w = 1) => path(d, sil ? "#888" : fill, sil ? "none" : stroke, w);
const mamShadow = (id, sil, cx, cy, rx, ry = 3.4) => sil ? "" : `<defs><radialGradient id="${id}s"><stop offset="0" stop-color="#2a1d14" stop-opacity="0.45"/><stop offset="0.6" stop-color="#2a1d14" stop-opacity="0.2"/><stop offset="1" stop-color="#2a1d14" stop-opacity="0"/></radialGradient></defs><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#${id}s)"/>`;
const mamSpark = (x, y, r, edge) => `<path d="M${x} ${f1(y - r * 1.8)}L${f1(x + r * 0.4)} ${f1(y - r * 0.4)}L${f1(x + r * 1.8)} ${y}L${f1(x + r * 0.4)} ${f1(y + r * 0.4)}L${x} ${f1(y + r * 1.8)}L${f1(x - r * 0.4)} ${f1(y + r * 0.4)}L${f1(x - r * 1.8)} ${y}L${f1(x - r * 0.4)} ${f1(y - r * 0.4)}Z" fill="#fff8dc" stroke="${edge}" stroke-width="0.5" opacity="0.9"/>`;
const mamGlow = (id, sil, color, edge, sparks) => sil ? "" : `<defs><radialGradient id="${id}g"><stop offset="0" stop-color="${color}" stop-opacity="0.7"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="62" cy="46" rx="58" ry="40" fill="url(#${id}g)"/>${sparks.map(([x, y, r]) => mamSpark(x, y, r, edge)).join("")}`;
// Small woolly curls (arcs) inside a bounding box, deterministic like furStrokes.
function mamCurls([x0, y0, x1, y1], count, color, r, opacity) {
  let h = 805306457, d = "";
  const rnd = () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
  for (let i = 0; i < count; i++) {
    const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0), s = r * (0.7 + rnd() * 0.6);
    d += `M${f1(x)} ${f1(y)}q${f1(s * 0.5)} ${f1(-s)} ${f1(s)} 0`;
  }
  return `<path d="${d}" stroke="${color}" stroke-width="0.9" fill="none" opacity="${opacity}"/>`;
}

function mamDraw(sil, o) {
  const id = `g${++gameUid}`;
  const { back, mid, belly } = o;
  const outline = shade(back, -0.4);
  const [gy0, gy1] = o.gy ?? [20, 70];
  const fill = sil ? "#888" : `url(#${id}b)`;
  const farC = o.legFar ?? shade(back, -0.12), nearC = o.legNear ?? shade(mid, -0.06), hoofC = o.hoof ?? shade(back, -0.45);
  const ctx = { sil, fill, outline, P: (d, f, s, w) => mamP(sil, d, f, s, w), E: (d, f, w = 0.9) => mamP(sil, d, f, outline, w) };
  const legs = (o.legs ?? []).map(([pts, w, near, foot = "hoof"]) => {
    const [x, y] = pts[pts.length - 1], lw = Array.isArray(w) ? w[w.length - 1] : w, hw = f1(lw * 0.62);
    const tip = foot === "hoof" ? `<path d="M${f1(x - hw)} ${f1(y - 1)}h${f1(hw * 2)}l0.4 2.6h${f1(-hw * 2 - 0.8)}Z" fill="${hoofC}"/>`
      : foot === "paw" ? `<ellipse cx="${f1(x + hw * 0.5)}" cy="${f1(y - 0.3)}" rx="${f1(hw * 1.5)}" ry="${f1(Math.max(1.4, hw * 0.8))}" fill="${near ? nearC : farC}" stroke="${outline}" stroke-width="0.6"/>` : "";
    return seg(pts, w, near ? nearC : farC) + tip;
  }).join("");
  const clip = [o.body, ...(o.clip ?? [])].map(d => `<path d="${d}"/>`).join("");
  const defs = sil ? "" : `<defs>
    <linearGradient id="${id}b" gradientUnits="userSpaceOnUse" x1="0" y1="${gy0}" x2="0" y2="${gy1}"><stop offset="0" stop-color="${back}"/><stop offset="0.45" stop-color="${mid}"/><stop offset="0.72" stop-color="${mid}"/><stop offset="1" stop-color="${belly}"/></linearGradient>
    <clipPath id="${id}c">${clip}</clipPath></defs>`;
  const shadeC = shade(back, -0.2);
  const marks = sil ? "" : `<g clip-path="url(#${id}c)">
    ${(o.shades ?? []).map(([cx, cy, rx, ry, op = 0.28]) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${shadeC}" opacity="${op}"/>`).join("")}
    ${typeof o.marks === "function" ? o.marks(id) : o.marks ?? ""}${(o.fur ?? []).map(a => furStrokes(...a)).join("")}
    ${(o.hl ?? []).map(([cx, cy, rx, ry, op = 0.14]) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#fff" opacity="${op}"/>`).join("")}</g>`;
  const glow = o.glow ? mamGlow(id, sil, o.glow.color, o.glow.edge ?? "#e3c97d", o.glow.sparks) : "";
  const [scx, scy, srx] = o.ground;
  return `${glow}${mamShadow(id, sil, scx, scy, srx)}${defs}<g${o.tf ? ` transform="${o.tf}"` : ""} stroke-linejoin="round" stroke-linecap="round">${o.behind?.(ctx) ?? ""}${legs}${o.between?.(ctx) ?? ""}
    <path d="${o.body}" fill="${fill}" stroke="${outline}" stroke-width="1.1"/>${marks}${o.front?.(ctx) ?? ""}</g>`;
}

const mamAntlers = (paths, w, c) => paths.map(d => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none"/>`).join("");

function hareArt(sil, mountain = false) {
  const [back, mid, belly] = mountain ? ["#8a898b", "#cbc9c4", "#f7f3e8"] : ["#80583a", "#b88a5a", "#ecdcc0"];
  return mamDraw(sil, {
    back, mid, belly, gy: [32, 68], ground: [52, 80, 44], tf: "translate(-4 -0.5) scale(1.07)",
    body: "M19 58C16 49 26 40 40 37C52 34 62 36 68 40C72 35 78 32 85 32C92 31 99 35 101 40C103 43 102 46 99 48C95 50 92 52 88 54C86 60 82 65 74 67C62 69 42 69 31 67C23 65 20 62 19 58Z",
    legs: [[[[46, 62], [50, 72], [64, 74.6]], [6, 3.2], false, "paw"], [[[80, 61], [82, 74.5]], 3, false, "paw"],
      [[[34, 60], [37, 72], [53, 74.8]], [8.4, 3.8], true, "paw"], [[[73, 63], [73.6, 75]], 3.4, true, "paw"]],
    between: ({ sil, E, P }) => E("M87 33C87 23 90 13 95 7C99 7 99 14 97 21C95 27 94 31 94 36Z", shade(back, -0.12))
      + E("M79 35C72 25 70 13 74 6C78 4 83 12 87 22C89 28 90 32 90 37Z", mid)
      + E("M11 54C11 50 15 48 18 50L21 58C16 59 11 58 11 54Z", "#f5eedf")
      + (sil ? "" : P("M71.5 12C72 9 73 7 74.4 5.8C77 5 78.5 7 80 10C77 9.5 74 10.5 71.5 12Z", "#2d2420") + P("M92 11C93 9 94.5 7.6 96 7C99 7 99.2 10 98.6 13C96 11.5 94 11.5 92 11Z", "#2d2420")),
    shades: [[44, 56, 12, 12, 0.26], [76, 52, 8, 10, 0.2]],
    marks: `<path d="M26 56C28 46 42 44 48 52C52 60 46 68 36 68C28 66 25 62 26 56Z" fill="${mid}" opacity="0.5" stroke="${shade(back, -0.3)}" stroke-width="0.7"/>
      <ellipse cx="92" cy="38.4" rx="5" ry="3.6" fill="${shade(belly, 0.18)}" opacity="0.5"/><ellipse cx="97" cy="45" rx="6" ry="4" fill="${shade(belly, 0.23)}" opacity="0.6"/>`,
    fur: [[[22, 38, 100, 64], 40, shade(back, -0.2), 2.4, 0.32], [[22, 50, 90, 66], 22, "#f4e6cc", 2.2, 0.3]],
    hl: [[52, 38, 26, 2.4, 0.16]],
    front: ({ sil, P }) => sil ? "" : P("M99 43Q102 42.4 102 44.6Q101 46.6 98.6 46Z", "#c9867f", shade(back, -0.4), 0.5)
      + `<path d="M99 47Q95 48 92 46.5" stroke="${shade(back, -0.4)}" stroke-width="0.8" fill="none"/><path d="M100 44L109 41.4M100 45.8L110 46.4" stroke="#f6efe0" stroke-width="0.6" fill="none" opacity="0.8"/>`
      + `<path d="M78.6 31C74.6 24 73.5 15 75 10C78 14 81.5 20 84 28Z" fill="#d9a296" opacity="0.8"/>`
      + fishEye(92, 38.2, 2.3, back, "#c78a3c"),
  });
}

function roeArt(sil) {
  const back = "#8e5d3b", mid = "#c28f5f", belly = "#f1ddbb", dark = "#6f5a45", light = "#cdbb98";
  const far = ["M94 26C93 21 93 15 94.5 9", "M94.5 9L92.5 6M94.5 9L97.5 7", "M93.8 18L97 14.5"];
  const near = ["M90 25C88.5 20 87.5 14 88.5 8", "M88.5 8L86 5M88.5 8L91.5 5.5", "M89 17L92.5 13.5"];
  return mamDraw(sil, {
    back, mid, belly, gy: [24, 62], ground: [61.6, 80.2, 38], tf: "translate(10 10) scale(0.86)",
    body: "M18 50C18 43 27 40 38 41C50 43 60 41 67 39C71 34 74 29 79 26C82 24 87 23 91 25C96 27 100 29 104 32C106 34 105 37 102 37C98 37 95 36 92 36C90 40 87 44 85 49C83 56 80 62 72 63C60 65 40 65 30 63C22 62 18 56 18 50Z",
    legs: [[[[35, 57], [37.5, 69], [35.5, 81]], [4, 2.2], false], [[[79, 55], [81.5, 68], [80.5, 81]], [3.6, 2], false],
      [[[27, 53], [30.5, 65], [26.5, 73], [27, 81]], [5.6, 3.2, 2.2], true], [[[72, 55], [74.5, 68], [73.5, 81]], [4.4, 2.4], true]],
    between: () => mamAntlers(far, 2.5, dark) + mamAntlers(far, 1.2, shade(light, -0.1)),
    shades: [[64, 50, 10, 12, 0.28], [30, 50, 10, 10, 0.24]],
    marks: id => `<defs><radialGradient id="${id}rump" cx="0.24" cy="0.59" r="0.68"><stop offset="0" stop-color="#fff3e0" stop-opacity="0.92"/><stop offset="0.53" stop-color="#fff3e0" stop-opacity="0.72"/><stop offset="1" stop-color="#fff3e0" stop-opacity="0"/></radialGradient></defs>
      <path d="M13 44C20 39 27 43 31 49C33 55 27 61 19 62L13 58Z" fill="url(#${id}rump)"/>
      <path d="M92 37Q90 42 88 47L84 47Q88 42 89 37Z" fill="#fff" opacity="0.55"/><ellipse cx="102.5" cy="35" rx="4.4" ry="2.4" fill="#f3ead7" opacity="0.85"/>`,
    fur: [[[19, 38, 100, 58], 34, shade(back, -0.12), 2.4, 0.26], [[30, 38, 88, 56], 14, "#fff", 2.4, 0.5]],
    hl: [[52, 41.4, 28, 2.4, 0.4]],
    front: ({ sil, P, E }) => mamAntlers(near, 2.8, dark) + mamAntlers(near, 1.5, light)
      + E("M86 27Q79 18 72 19.5Q74 27 85 31Z", mid) + (sil ? "" : `<path d="M83.5 27Q79 21.5 76 22Q78 25.5 84 29Z" fill="#e8bfb8" opacity="0.85"/>`
        + `<ellipse cx="105" cy="33.6" rx="2.1" ry="1.7" fill="#2a2320"/><path d="M103.6 36.2Q99 36.4 95 34.6" stroke="${shade(back, -0.4)}" stroke-width="0.8" fill="none"/>`
        + fishEye(94.6, 28.8, 2.1, back, "#6b4526")),
  });
}

function redStagArt(sil) {
  const back = "#5e3425", mid = "#a2603c", belly = "#dcb98c", dark = "#6a4e3b", light = "#d9c8a0";
  const nearBeam = ["M89 22C88 15 79 11 72 7C65 3 62 -2 62 -8"];
  const nearTines = ["M87 17Q96 17 100 9", "M79 11Q80 4 77 -1", "M71 6Q65 7 59 3Q55 0 54 -4", "M65 0Q69 -4 68 -9"];
  const farBeam = ["M92 22C93 15 91 11 87 7C82 3 81 -2 83 -7"];
  const farTines = ["M92 17Q100 15 103 10", "M90 12Q94 7 93 1", "M85 5Q79 4 75 -3"];
  const antlerSvg = (beam, tines, dk, lt, k) => mamAntlers(beam, 3.4 * k, dk) + mamAntlers(tines, 2.5 * k, dk)
    + mamAntlers(beam, 1.8 * k, lt) + mamAntlers(tines, 1.2 * k, lt);
  return mamDraw(sil, {
    back, mid, belly, gy: [22, 66], ground: [58, 80, 40], tf: "translate(7 12) scale(0.85)",
    body: "M14 53C13 43 22 38 36 38C48 39 58 37 66 34C70 29 74 25 80 22C84 20 90 20 94 22C99 24 104 29 108 33C110 36 108 39 105 39C101 39 98 37 94 37C92 42 90 48 88 54C86 61 82 66 74 67C62 69 42 69 30 67C20 66 14 60 14 53Z",
    legs: [[[[34, 62], [37, 71], [34.5, 79.5]], [5.4, 3], false], [[[80, 60], [83, 70], [82, 79.5]], [5, 2.8], false],
      [[[25, 57], [29, 68], [24.5, 74], [25, 79.5]], [7.4, 4.2, 3], true], [[[72, 60], [75, 70], [74, 79.5]], [6, 3.2], true]],
    between: () => antlerSvg(farBeam, farTines, shade(dark, -0.15), shade(light, -0.2), 0.85),
    shades: [[66, 50, 11, 13, 0.28], [28, 52, 12, 11, 0.24]],
    marks: id => `<defs><linearGradient id="${id}neck" x1="0" y1="0" x2="0.8" y2="0.8"><stop offset="0" stop-color="#573322" stop-opacity="0"/><stop offset="0.65" stop-color="#573322" stop-opacity="0.75"/><stop offset="1" stop-color="#573322" stop-opacity="0.9"/></linearGradient></defs>
      <path d="M92 33C89 37 83 39 80 46C77 52 76 60 70 67C83 68 88 60 90 53L96 37Z" fill="url(#${id}neck)"/>
      <path d="M14 47C18 43 24 44 25 50C25 56 20 60 15 59Z" fill="#ead2a4" opacity="0.95"/><ellipse cx="106" cy="35.6" rx="5" ry="3" fill="#cdb08a" opacity="0.8"/>`,
    fur: [[[16, 38, 100, 62], 40, shade(back, -0.15), 2.6, 0.26], [[26, 44, 86, 62], 18, "#f1d6aa", 2.4, 0.25]],
    hl: [[52, 38.6, 30, 2.6, 0.2]],
    front: ({ sil, P, E }) => antlerSvg(nearBeam, nearTines, dark, light, 1)
      + E("M86 24Q78 15 71 17Q73 24 85 28Z", mid)
      + (sil ? "" : P("M83.5 24.7Q78.6 19.6 75.6 19.4Q77.4 23.8 84 26.4Z", "#c58975")
        + `<ellipse cx="108.4" cy="34.2" rx="2.4" ry="2" fill="#2b211d"/><path d="M106.6 37.4Q101 37.8 97 35.6" stroke="${shade(back, -0.4)}" stroke-width="0.9" fill="none"/>`
        + fishEye(98.6, 27.4, 2.2, back, "#8a5a2c")),
  });
}

function foxArt(sil) {
  const back = "#b4572b", mid = "#d98343", belly = "#f6ead2", ink = "#2b2220";
  return mamDraw(sil, {
    back, mid, belly, gy: [32, 62], ground: [53, 77.4, 44], tf: "translate(3 0)", legFar: ink, legNear: "#3e302b", hoof: ink,
    body: "M32 50C32 42 40 38.5 50 38.5C58 38 66 37 74 37C78 36 81 36 83 37C84 33 88 31 93 31L96 32C100 33 104 36 109 40C112 42 113 44 111 45.5C107 46.5 102 47 98 48C95 52 91 54 87 53C86 57 82 59 77 59C66 61 50 61 41 59C35 58 32 55 32 50Z",
    legs: [[[[44, 58], [46, 68], [44, 77]], [4, 2.4], false, "paw"], [[[80, 56], [82, 67], [81, 77]], [3.4, 2.2], false, "paw"],
      [[[36, 56], [40, 65], [35, 70], [36, 77]], [6, 3.4, 2.4], true, "paw"], [[[73, 57], [75, 67], [74, 77]], [3.8, 2.4], true, "paw"]],
    clip: ["M29 44C20 40 9 44 4 53C0 62 4 70 12 72C18 73 24 69 29 62C33 57 33 50 29 44Z"],
    behind: ({ sil, E, P }) => E("M29 44C20 40 9 44 4 53C0 62 4 70 12 72C18 73 24 69 29 62C33 57 33 50 29 44Z", "#c4692f", 1.1)
      + E("M96 31L101.5 22L103 35Z", "#2d2320"),
    between: ({ E }) => E("M2.2 60C3 66 7 71.5 12 72.4C16 73 17 71 18 68C13 68 9 65 7 59C5 57 3 57 2.2 60Z", "#f8efdc", 0.8),
    shades: [[40, 50, 10, 9, 0.25], [76, 46, 7, 9, 0.2]],
    marks: `${furStrokes([6, 46, 30, 66], 26, "#8a3f1c", 3, 0.4)}${furStrokes([8, 48, 28, 64], 14, "#f0b070", 3, 0.4)}
      <path d="M95 48C101 46 106 46 111 45.5C108 49 103 52.5 98 52.5C95 53 92 54 88 53.5C92 52 95 50 96 48Z" fill="#f7ead2"/>`,
    fur: [[[30, 38, 90, 56], 30, shade(back, -0.2), 2.4, 0.3], [[40, 46, 84, 58], 14, "#fff1d6", 2.4, 0.3]],
    hl: [[58, 38.6, 24, 2.2, 0.18]],
    front: ({ sil, P, E }) => E("M88 33L89 21L97 31Z", back) + (sil ? "" : P("M89 21L88.6 26.5L92 25Z", "#2d2320") + P("M90.6 31L90.8 25L95 30Z", "#f1d2a6")
      + `<ellipse cx="111.6" cy="43.8" rx="1.8" ry="1.5" fill="#231b19"/><path d="M110 46.6Q104 48 98 49.4" stroke="#6a4430" stroke-width="0.8" fill="none"/>`
      + `<path d="M95.4 36.4Q99 35.4 102.6 37.8" stroke="${ink}" stroke-width="1.3" fill="none"/>` + fishEye(98.6, 38.4, 2.1, back, "#d9a03c")),
  });
}

function chamoisArt(sil) {
  const back = "#6b4a33", mid = "#b38c5d", belly = "#ead9b5", horn = "#2c2521";
  return mamDraw(sil, {
    back, mid, belly, gy: [30, 62], ground: [58, 78.4, 42], hoof: "#2f2723",
    body: "M22 50C21 42 29 38 40 38C52 38 62 36 70 36C74 33 79 31 85 31C88 30 91 30 93 31C97 31 101 34 105 38C107 40 106 43 103 43.5C100 44 97 44 95 45C94 49 92 53 90 56C88 60 84 61 78 61C64 63 44 63 34 61C26 60 22 56 22 50Z",
    legs: [[[[36, 60], [38, 69], [36.5, 78]], [3.6, 2.2], false], [[[82, 58], [84, 68], [83, 78]], [3.4, 2], false],
      [[[27, 55], [31, 66], [27, 72], [28, 78]], [5.4, 3, 2.2], true], [[[74, 58], [76, 68], [75, 78]], [4, 2.4], true]],
    between: ({ E }) => `<path d="M100 33C101.5 27 101 22 99.5 18C98.4 15.6 95.6 15 94 16.6" stroke="${shade(horn, 0.1)}" stroke-width="1.8" fill="none"/>`
      + `<path d="M96 31C96.5 25 95.5 19.5 93.5 15.5C92.2 13 89.2 12.3 87.6 14.3" stroke="${horn}" stroke-width="2.3" fill="none"/>`
      + E("M22 47C19 46 17.6 47.5 18 50C20 50.4 21.6 50 22.4 49Z", "#3b2c22", 0.7),
    shades: [[64, 48, 10, 11, 0.26], [32, 50, 11, 10, 0.24]],
    marks: `<path d="M26 46C30 41 38 40.2 46 40C56 39.8 66 38.6 72 38" stroke="#3f2e22" stroke-width="3" fill="none" opacity="0.6"/>
      <path d="M93 31.4C97 31.4 100 33 102 35.4L97.5 33.6L93 33.4Z" fill="#efe1c0"/>
      <path d="M94 38C98 38.6 102 41 104.6 43L100 44L95 45Z" fill="#efe1c0"/><path d="M94 34C98 34 102 36.5 106 40" stroke="#33271f" stroke-width="3.2" fill="none"/>`,
    fur: [[[23, 40, 92, 58], 40, shade(back, -0.2), 2.6, 0.3], [[30, 46, 86, 60], 18, "#f4e6c6", 2.4, 0.3]],
    hl: [[56, 39, 26, 2.2, 0.16]],
    front: ({ sil, P, E }) => E("M91 33L84 28.5L88.5 36Z", mid) + (sil ? "" : P("M89.6 32.4L86 30.4L88.6 34.6Z", "#e0b9ae", "none", 1)
      + `<ellipse cx="105.6" cy="40.4" rx="1.6" ry="1.3" fill="#231c18"/><path d="M103.6 43.4Q100 43.8 97.4 43" stroke="${shade(back, -0.4)}" stroke-width="0.8" fill="none"/>` + fishEye(97, 35.4, 1.9, back, "#a1712f")),
  });
}

function goatArt(sil) {
  let fringe = "M24 54L25 60";
  [7, 4.5, 8, 5.5, 7.5, 4, 8.5, 5, 7, 4.5, 6].forEach((dp, i) => { const x = 25 + i * 6; fringe += `Q${x + 3} ${61 + dp} ${x + 6} 60`; });
  fringe += "L90 56L40 50Z";
  const back = "#cfc9b6", mid = "#f1ede0", belly = "#fffdf4", horn = "#2c2521";
  return mamDraw(sil, {
    back, mid, belly, gy: [30, 64], ground: [58, 79.4, 42], legFar: "#c9c3b0", legNear: "#e8e3d4", hoof: "#2f2723",
    body: "M21 50C19 40 29 35 42 35C54 35 62 33 70 33C73 30 79 28 85 29C89 28 93 28 96 29C101 30 105 34 105 38C105 42 101 44 97 44.5C96 50 93 56 89 59C80 63 62 63 46 63C34 63 23 59 21 50Z",
    legs: [[[[37, 60], [38, 70], [36.6, 79]], [4, 3], false], [[[83, 58], [85, 69], [84, 79]], [4, 3], false],
      [[[28, 55], [31, 67], [28, 73], [29, 79]], [6, 4, 3], true], [[[75, 58], [77, 68], [76, 79]], [5, 3.2], true]],
    between: ({ E }) => `<path d="M100 30C101 25 99 22.5 96 22" stroke="${horn}" stroke-width="2.6" fill="none"/><path d="M96 29C96 24 93.5 21.5 90 21.5" stroke="${shade(horn, 0.1)}" stroke-width="3.2" fill="none"/>`
      + E(fringe, mid, 0.9),
    shades: [[64, 48, 12, 11, 0.3], [32, 50, 12, 10, 0.28]],
    marks: "",
    fur: [[[22, 36, 98, 62], 34, "#b3ad9a", 3, 0.34], [[24, 44, 92, 64], 24, "#ffffff", 3.2, 0.7]],
    hl: [[56, 35.6, 28, 2.4, 0.4]],
    front: ({ sil, P, E }) => E("M101 43C103 44.5 104.6 47.4 103 53C101 51 99 48 97.6 45.4Z", "#fbf8ee", 0.8)
      + E("M92 31L84.5 28L88 34.5Z", mid) + (sil ? "" : `<path d="M101 46L102 51M99.6 46L100 50" stroke="#b9b3a0" stroke-width="0.6" fill="none"/>`
        + `<ellipse cx="104.4" cy="38.8" rx="1.6" ry="1.3" fill="#4a3d36"/><path d="M102.6 42Q99.4 42.6 96.6 41.6" stroke="${shade(back, -0.4)}" stroke-width="0.8" fill="none"/>` + fishEye(98.4, 33.6, 2, back, "#c58a35")),
  });
}

function squirrelArt(sil) {
  const back = "#8d4f2e", mid = "#c07a45", belly = "#f4e4c8", tail = "M42 61C24 66 10 54 12 38C14 22 28 12 42 15C54 18 58 28 52 36C49 40 44 40 42 36C40 32 43 28 46 29C44 24 37 23 33 29C28 36 31 49 43 52Z";
  return mamDraw(sil, {
    back, mid, belly, gy: [34, 68], ground: [58, 80.6, 46], tf: "translate(-2 0) scale(1.12)",
    body: "M38 58C36 48 42 41 52 39C60 37 68 39 73 43C76 38 82 35 89 36C96 37 100 42 100 47C100 51 98 54 94 55C91 56 89 58 87 61C84 66 76 67 68 67C56 67 46 66 42 63C39 62 38 60 38 58Z",
    legs: [[[[64, 63], [66, 70], [75, 71.2]], [5, 3], false, "paw"], [[[90, 58], [92, 65], [94.4, 70.6]], [3.6, 2.2], false, "paw"],
      [[[56, 62], [58, 69], [68, 71.2]], [8, 3.4], true, "paw"], [[[84, 60], [86, 66], [88.4, 71]], [4, 2.6], true, "paw"]],
    clip: [tail],
    behind: ({ E }) => E(tail, "#b8683a", 1.1),
    between: ({ E }) => E("M91 36C91 30 93 25 95.6 22C96.5 27 96 31 95 37Z", shade(mid, -0.15), 0.8),
    shades: [[58, 56, 14, 10, 0.22]],
    marks: `${furStrokes([12, 14, 56, 60], 40, "#6e3a1f", 3, 0.38)}${furStrokes([12, 14, 56, 60], 30, "#f2c68d", 3.2, 0.5)}
      <ellipse cx="92" cy="44" rx="4.6" ry="3.4" fill="#f4e4c8" opacity="0.5"/><ellipse cx="98" cy="50" rx="4" ry="3" fill="#f4e4c8" opacity="0.7"/>`,
    fur: [[[42, 38, 98, 66], 26, shade(back, -0.2), 2.2, 0.3]],
    hl: [[58, 40, 14, 2, 0.16]],
    front: ({ sil, P, E }) => E("M83 38C81 31 81 26 83 22L90 35Z", mid) + (sil ? "" : P("M83 22C82 19 81.6 17 82 14.6C83.6 16.4 85.4 19 86 24Z", "#7a3f20", shade(back, -0.4), 0.5)
      + P("M84.4 34L83.6 26.6L88 33.6Z", "#e8bfa4", "none", 1)
      + `<ellipse cx="100.4" cy="47.6" rx="1.4" ry="1.1" fill="#2a201b"/><path d="M99 50.6Q95 51.6 92.4 50" stroke="${shade(back, -0.4)}" stroke-width="0.7" fill="none"/>`
      + `<path d="M92 42.4Q95.4 40 99 43" stroke="#f6e8cf" stroke-width="0.9" fill="none"/>` + fishEye(95.4, 43.8, 2.2, back, "#5a3a26")),
  });
}

function hedgehogArt(sil) {
  const back = "#4d3a2c", mid = "#7c6048", belly = "#a58865";
  let spines = "";
  for (let i = 0, a = Math.PI; a < 6.15; i++, a += 0.1) {
    const r = i % 2 ? 1 : 1.14 + (i % 3) * 0.02, k = i % 2 ? 0 : 1;
    spines += `L${f1(56 + 37 * r * Math.cos(a + 0.03 * k))} ${f1(62 + 34 * r * Math.sin(a))}`;
  }
  const body = `M19 62${spines}L90 62L56 66Z`;
  return mamDraw(sil, {
    back, mid, belly, gy: [28, 66], ground: [61, 80.4, 48], tf: "translate(-5 1) scale(1.07)", legFar: "#9a7d5a", legNear: "#b89870", hoof: "#6b543f",
    body,
    legs: [[[[58, 66], [59, 73]], 3.4, false, "paw"], [[[92, 66], [94.6, 72.4]], 3.2, false, "paw"],
      [[[44, 66], [43, 73.6]], 4, true, "paw"], [[[84, 67], [86, 73.6]], 3.8, true, "paw"]],
    shades: [[60, 56, 22, 12, 0.3]],
    marks: "",
    fur: [[[22, 30, 90, 62], 90, "#d9c49c", 5, 0.5], [[22, 30, 90, 62], 70, "#2c2018", 4.6, 0.5], [[26, 34, 80, 56], 30, "#f3e2bd", 4, 0.3]],
    hl: [[52, 36, 22, 3, 0.1]],
    front: ({ sil, P, E }) => E("M72 66C74 56 82 50 92 50C99 50 105 54 111 59C113 61 112 63 109 64C105 65 101 66 97 67C92 71 82 71 76 70Z", "#d3b288", 1)
      + (sil ? "" : `<path d="M80 54C86 50 94 50 100 53C94 52 86 53 80 58Z" fill="#fff" opacity="0.25"/>` + P("M84 52.6C84 49.6 87 48.6 89 50.4C89.6 52 88.6 54 86.4 54Z", "#c4a37a", shade(back, -0.4), 0.6)
        + `<ellipse cx="111.4" cy="59.6" rx="2.2" ry="1.8" fill="#1f1815"/><ellipse cx="110.8" cy="58.8" rx="0.7" ry="0.5" fill="#6a5a52"/><path d="M107.6 64Q103 65 99 63.6" stroke="${shade(back, -0.4)}" stroke-width="0.8" fill="none"/>`
        + fishEye(99.4, 55.6, 2, "#d3b288", "#2d2420")),
  });
}

function badgerArt(sil) {
  const back = "#8c8b87", mid = "#b3b2ac", belly = "#3b3938", ink = "#2a2828";
  return mamDraw(sil, {
    back, mid, belly, gy: [38, 68], ground: [58, 79.6, 50], tf: "translate(0 5)", legFar: "#2b2929", legNear: "#3d3b3a", hoof: ink,
    body: "M16 55C16 47 24 43 36 42C50 40 66 39 78 41C83 42 87 44 91 44.5C96 46 101 49 106 52C109 53.5 110 56 108 57.5C105 59 100 59 96 59C91 63 84 65 76 65C60 67 40 67 28 65C20 63 16 60 16 55Z",
    legs: [[[[34, 64], [35, 74]], 5.2, false, "paw"], [[[80, 62], [82, 74]], 5, false, "paw"],
      [[[24, 60], [22.5, 74]], 6.6, true, "paw"], [[[72, 64], [72.5, 74]], 6, true, "paw"]],
    between: ({ E }) => E("M16 52C10 51 7 54 8 58C11 60 15 59 17 58Z", "#8a8884", 0.8),
    shades: [[40, 50, 12, 8, 0.22]],
    marks: `<path d="M80 40C88 38 96 42 102 48L110 54L110 62L88 62Z" fill="#f1ece1"/><path d="M86 40.4C95 40 102 46 109.4 53.4L109.4 57L104 55C98 51.4 92 49.4 85 48Z" fill="${ink}"/>`,
    fur: [[[18, 41, 80, 62], 44, "#e6e3da", 2.8, 0.4], [[18, 41, 80, 58], 22, "#454340", 2.6, 0.3]],
    hl: [[50, 42, 28, 2.2, 0.2]],
    front: ({ sil, P, E }) => E("M85 41C84 37 87 35 90 37C90.6 39 90 41 88.6 42Z", "#3a3837", 0.8)
      + (sil ? "" : `<path d="M85 40C85.6 37 88 36 89.6 37.6" stroke="#f1ece1" stroke-width="1.2" fill="none"/>`
        + `<ellipse cx="109.2" cy="53.4" rx="2.4" ry="1.9" fill="#171515"/><path d="M107 57.4Q102 58.6 97 57.4" stroke="#6a665e" stroke-width="0.8" fill="none"/>` + fishEye(96.4, 48.4, 1.9, back, "#b08a50")),
  });
}

// Bears: black = near-black coat, straight face, tan muzzle, big round ears and a plain back; brown = bigger, with the high
// shoulder hump, a dished face, small ears and lighter tips in the coat.
function bearArt(sil, brown = false, cave = false) {
  const back = cave ? "#3d3733" : brown ? "#3b2417" : "#1f1a18", mid = cave ? "#807669" : brown ? "#70492a" : "#372d2a", belly = cave ? "#b2a591" : brown ? "#9b7249" : "#54453d";
  const muzzle = cave ? "#cdbb9a" : brown ? "#b88d5c" : "#bd9a6c", ink = brown ? "#1c120c" : "#100d0c";
  const body = brown
    ? "M9 56C8 44 17 36 29 32C40 29 50 24 58 17C63 12 71 12 76 17C80 21 84 25 90 26C95 26 99 28 102 31C104 33 105 35 108 36C111 37 113 40 112 44C112 47 109 49 106 49.5C103 50 100 51 97 52C95 58 90 63 85 64C81 67 75 68 69 68C54 69 36 69 23 67C14 65 9 62 9 56Z"
    : "M13 55C12 45 20 38 31 35C42 32 54 31 66 31C72 29 78 27 84 27C90 26 96 28 100 32C103 35 106 39 110 43C113 45 113 48 110 50C107 51 104 51 100 52C97 58 91 62 86 63C82 66 77 67 71 67C57 68 40 68 28 66C19 64 13 61 13 55Z";
  const legs = brown
    ? [[[[35, 64], [36, 77]], 8.6, false, "paw"], [[[82, 63], [84, 77]], 8.2, false, "paw"], [[[23, 61], [21, 77]], 10.6, true, "paw"], [[[74, 65], [75, 77]], 9.6, true, "paw"]]
    : [[[[36, 63], [37, 77]], 8, false, "paw"], [[[80, 62], [82, 77]], 7.6, false, "paw"], [[[25, 60], [23, 77]], 9.8, true, "paw"], [[[73, 64], [74, 77]], 8.8, true, "paw"]];
  const earFar = brown ? [86, 25, 3.3] : [82, 26.5, 4.8], earNear = brown ? [95, 24.4, 3.7] : [91, 25.4, 5.4];
  const ear = ([x, y, r], c) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${f1(r * 1.04)}" fill="${sil ? "#888" : c}" stroke="${sil ? "none" : shade(back, -0.4)}" stroke-width="0.9"/>`;
  return mamDraw(sil, {
    back, mid, belly, gy: brown ? [14, 69] : [28, 68], ground: [60, 78.4, brown ? 54 : 50], legFar: shade(back, -0.2), legNear: shade(mid, -0.04), hoof: ink,
    body, legs,
    between: () => ear(earFar, shade(mid, -0.12)),
    shades: brown ? [[66, 52, 12, 14, 0.3], [28, 52, 12, 11, 0.26]] : [[62, 50, 12, 11, 0.3], [28, 52, 10, 10, 0.26]],
    marks: (brown ? `<ellipse cx="62" cy="20" rx="14" ry="6" fill="${cave ? "#d9d2c4" : "#e0b274"}" opacity="0.12"/>` : "")
      + (cave ? `<path d="M52 30l9 16M56 29l9 17M60 28l8 15M30 46l8 10M34 45l8 10" stroke="#d8ccb6" stroke-width="0.9" fill="none" opacity="0.55"/>` : "")
      + `<path d="${brown ? "M97 41C102 39 107 40 110 41C113 42 113 46 111 48C108 50 104 50.5 100 51.5C97 52 95 48 97 41Z" : "M98 40C103 38 108 40 111 43C114 45.5 113 49 110 50.4C106 51.4 102 51.4 98 51Z"}" fill="${muzzle}" opacity="0.92"/>`,
    fur: brown
      ? [[[10, 34, 98, 66], 44, shade(back, -0.2), 2.8, 0.34], [[40, 14, 84, 40], 34, cave ? "#cfc6b4" : "#d6aa6c", 2.8, 0.55], [[10, 32, 70, 50], 20, cave ? "#a89c88" : "#c79458", 2.6, 0.4]]
      : [[[14, 32, 100, 66], 40, "#050404", 2.8, 0.38], [[24, 31, 80, 50], 20, "#7b6a60", 2.4, 0.3]],
    hl: brown ? [[62, 17.6, 14, 2, 0.12]] : [[52, 32.4, 28, 2.4, 0.2]],
    front: ({ sil, P, E }) => ear(earNear, shade(mid, -0.04))
      + (sil ? "" : `<ellipse cx="${earNear[0] + 0.3}" cy="${f1(earNear[1] + 0.6)}" rx="${f1(earNear[2] * 0.55)}" ry="${f1(earNear[2] * 0.6)}" fill="${brown ? "#a7805a" : "#6a5348"}" opacity="0.85"/>`
        + `<ellipse cx="${brown ? 111.4 : 112.4}" cy="${brown ? 40.8 : 44.2}" rx="2.5" ry="2.1" fill="${ink}"/><ellipse cx="${brown ? 110.8 : 111.8}" cy="${brown ? 40 : 43.4}" rx="0.8" ry="0.6" fill="#6a5a52" opacity="0.8"/>`
        + `<path d="${brown ? "M108.4 47.6Q103 49.8 97.6 49" : "M109.6 49.6Q104 51 98 50"}" stroke="${shade(back, -0.4)}" stroke-width="0.9" fill="none"/>`
        + (brown ? `<path d="M83 77.6l1.2-3.4M85.6 77.8l.4-3.6M88 77l-.6-3.2" stroke="#e8d8bc" stroke-width="0.9" fill="none"/>` : "")
        + fishEye(brown ? 98 : 96.5, brown ? 33.4 : 36.4, brown ? 1.9 : 2, back, cave ? "#b8a05c" : brown ? "#9a6a2c" : "#8a5a2c")),
  });
}

function marmotArt(sil, hoary = false) {
  const [back, mid, belly] = hoary ? ["#575458", "#8c8885", "#e5ded2"] : ["#7c5e3f", "#b8955d", "#e2cb9b"];
  const muzzle = hoary ? "#eae6df" : "#e8d8b4";
  return mamDraw(sil, {
    back, mid, belly, gy: [27, 73], ground: [56, 80, 46],
    body: "M25 63C24 53 31 44 43 40C51 37 60 38 66 33C69 28 72 22 79 21C85 19 92 22 95 27C99 29 104 31 106 35C107 39 103 42 98 43L90 43C85 46 84 54 80 61C75 70 66 75 54 76C38 77 27 73 25 63Z",
    legs: [[[[52, 64], [56, 76], [67, 77]], [6, 3.8], false, "paw"], [[[78, 50], [85, 59], [95, 57]], [4.5, 3], false, "paw"],
      [[[45, 64], [49, 74], [60, 79]], [7, 4], true, "paw"]],
    between: ({ E }) => E("M30 61C24 64 18 70 8 71C3 72 5 77 11 78C22 79 31 74 37 69Z", shade(back, -0.08)),
    shades: [[43, 61, 14, 11, 0.24]],
    marks: `<path d="M79 40C83 36 87 36 93 39L90 48C88 58 79 67 72 69C74 60 72 48 79 40Z" fill="${muzzle}" opacity="0.64"/>
      <path d="M91 32C96 29 103 32 106 35C107 39 103 43 98 43C92 43 88 38 91 32Z" fill="${muzzle}" opacity="0.88"/>
      <path d="M34 65C31 58 39 51 46 52C55 53 57 62 52 70" fill="none" stroke="${back}" stroke-width="1" opacity="0.62"/>`,
    fur: [[[26, 27, 104, 75], 62, shade(back, -0.2), 2.8, 0.32], [[29, 34, 99, 73], 42, shade(belly, 0.28), 2.6, 0.4]],
    hl: [[46, 42, 14, 2.8, 0.16]],
    front: ({ sil, P, E }) => E("M74 29C69 28 70 21 74 21C79 20 81 25 78 29Z", shade(back, -0.14), 0.8)
      + E("M73 50C76 50 79 53 82 56L91 55C96 54 98 58 94 61L82 64C77 64 72 59 70 56", shade(mid, -0.12), 0.8)
      + (sil ? "" : P("M101 41l2.5 -1l0.2 3.1l-2.4 0.8Z", "#f4ecd8", shade(back, -0.4), 0.45)
        + `<ellipse cx="104.5" cy="34.8" rx="2.1" ry="1.6" fill="#2a201b"/><path d="M104 39.5Q100 43 94 41M92 57l2 1.7M89 58.2l2 1.9" stroke="${shade(back, -0.4)}" stroke-width="0.8" fill="none"/>`
        + fishEye(90.5, 28.9, 2.2, back, "#8e6847")),
  });
}

function otterArt(sil) {
  const back = "#4e3626", mid = "#76543b", belly = "#cdb08c", tail = "M32 52C22 54 12 60 3 68C2 70 4 72 7 71C18 68 30 65 40 62Z";
  return mamDraw(sil, {
    back, mid, belly, gy: [38, 64], ground: [56, 79.4, 54], tf: "translate(0 9)", hoof: "#33261d",
    body: "M28 57C28 49 36 45 48 44C60 43 72 42 80 41C84 39 90 38 95 39C99 40 103 43 107 46C110 48 110 51 107 52.5C103 54 99 54 95 55C92 60 84 62 76 62C60 64 44 63 36 61C31 60 28 59 28 57Z",
    legs: [[[[46, 61], [47, 68.6]], 4.6, false, "paw"], [[[84, 60], [86, 68.6]], 4.4, false, "paw"],
      [[[36, 59], [34, 68.6]], 5.6, true, "paw"], [[[76, 61], [77.6, 69]], 5, true, "paw"]],
    clip: [tail],
    behind: ({ E }) => E(tail, "#6b4a35", 1.1),
    between: ({ E }) => E("M91 40C91 37.4 94 36.8 95.6 38.6C96.2 40 95 41.4 93 41.6Z", "#4a3426", 0.7),
    shades: [[44, 54, 12, 7, 0.22]],
    marks: `<ellipse cx="103" cy="50.5" rx="6" ry="3.6" fill="#d9c4a2" opacity="0.8"/>${furStrokes([2, 55, 40, 70], 14, "#33261b", 2.6, 0.35)}`,
    fur: [[[30, 44, 100, 62], 40, shade(back, -0.2), 2.8, 0.34], [[40, 46, 90, 60], 14, "#caa57a", 2.6, 0.3]],
    hl: [[60, 44, 34, 2, 0.26], [24, 56, 10, 2, 0.18]],
    front: ({ sil, P }) => sil ? "" : `<ellipse cx="108.4" cy="47" rx="2.4" ry="1.8" fill="#171210"/><path d="M104 49L111 47.6M104 50.4L112 51.4" stroke="#f2eadc" stroke-width="0.6" fill="none"/>`
      + `<path d="M106 53Q101 54.4 96 54" stroke="${shade(back, -0.4)}" stroke-width="0.8" fill="none"/>` + fishEye(100, 43.6, 2, back, "#3b2b21"),
  });
}

function beaverArt(sil) {
  const back = "#5e3f2b", mid = "#8f6340", belly = "#c49e6e", tail = "M27 56C16 55 6 60 5 67C5 73 11 75 20 73C27 71 31 67 33 62Z";
  const scales = (() => { let d = ""; for (let i = -2; i < 8; i++) d += `M${6 + i * 5} 52L${24 + i * 5} 76M${24 + i * 5} 52L${6 + i * 5} 76`; return d; })();
  return mamDraw(sil, {
    back, mid, belly, gy: [34, 70], ground: [57, 79.8, 52], tf: "translate(-2 -1) scale(1.08)", hoof: "#4a392e",
    body: "M26 58C24 46 34 38 49 37C61 36 71 35 79 38C85 35 93 36 99 40C103 43 104 47 102 50C100 53 99 54 97 55C95 62 89 66 81 67C65 69 45 69 35 66C28 64 26 62 26 58Z",
    legs: [[[[50, 66], [52, 73], [62, 74.4]], [6, 3], false, "paw"], [[[88, 62], [90, 72]], 3.8, false, "paw"],
      [[[38, 64], [39, 73], [49, 74.6]], [8, 3.6], true, "paw"], [[[80, 64], [81.5, 73.5]], 4.6, true, "paw"]],
    clip: [tail],
    behind: ({ E }) => E(tail, "#4c3a30", 1.1),
    between: ({ E }) => E("M86 38.4C86 35 90 34.4 92 37C92.6 39 91 40.4 88.6 40.4Z", "#3c2a20", 0.7),
    shades: [[50, 56, 14, 10, 0.24]],
    marks: `<path d="${scales}" stroke="#8d7260" stroke-width="0.8" fill="none" opacity="0.7"/><ellipse cx="101" cy="50" rx="5" ry="4" fill="#cfa77a" opacity="0.8"/>`,
    fur: [[[28, 38, 98, 66], 44, shade(back, -0.2), 2.6, 0.3], [[40, 46, 94, 66], 20, "#d7b080", 2.4, 0.3]],
    hl: [[58, 38, 26, 2.4, 0.16]],
    front: ({ sil, P, E }) => E("M97.8 50.6h3.2v5h-3.2Z", "#eab257", 0.7)
      + (sil ? "" : `<path d="M99.4 50.8v4.8" stroke="#8a5e2b" stroke-width="0.5"/><ellipse cx="104" cy="46.4" rx="2.4" ry="1.8" fill="#1e1612"/>`
        + `<path d="M96 54.2Q93 55 90 53.8" stroke="${shade(back, -0.4)}" stroke-width="0.8" fill="none"/><path d="M104 49.4L111 47.4M104 50.8L111.4 51.4" stroke="#f2eadc" stroke-width="0.6" fill="none"/>` + fishEye(96, 44, 2, back, "#4a3326")),
  });
}

function sealArt(sil) {
  const back = "#667378", mid = "#a2adaf", belly = "#dcdbd0";
  const spots = [[34, 60, 2.6], [44, 57, 2], [53, 61, 2.8], [60, 53, 1.8], [68, 50, 2.2], [75, 46, 1.6], [48, 65, 2.2], [38, 65, 1.6], [28, 62, 1.5], [64, 63, 2.4], [82, 40, 1.4], [78, 52, 1.6], [58, 67, 1.6]];
  return mamDraw(sil, {
    back, mid, belly, gy: [28, 70], ground: [58, 72, 54], tf: "",
    body: "M12 62C16 57 27 54 40 52C54 50 63 47 70 43C74 36 80 30 89 29C97 28 104 32 107 38C108.5 41 108 44 106 45.6C108 47.4 107.6 50 104 51C99 52.4 93 55 86 59C76 65 60 69 44 69C31 69 20 67 12 62Z",
    behind: ({ E }) => E("M13 60C7 56 3 51 2 46C7 48 12 51 15 55Z", "#59666b", 0.9) + E("M13 64C7 66 3 70 2 75C7 73 13 71 17 67Z", "#59666b", 0.9),
    between: ({ E }) => E("M78 60C83 64 84 69 81 73C77 73.5 74 70 74 65Z", shade(back, -0.1), 0.9),
    shades: [[46, 62, 16, 7, 0.22]],
    marks: spots.map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r * 1.2}" ry="${r}" fill="#4f5b60" opacity="0.5"/>`).join(""),
    fur: [[[16, 44, 100, 66], 40, "#4b575c", 2.4, 0.22]],
    hl: [[60, 49, 30, 2.4, 0.3], [88, 33, 10, 2, 0.25]],
    front: ({ sil, P, E }) => E("M66 56C71 61 72 67 68 73C64 74 60 70 60 64Z", mid, 0.9)
      + (sil ? "" : `<ellipse cx="108.2" cy="43.4" rx="2.2" ry="1.8" fill="#171414"/><path d="M104 46L113 44.5M104 47.4L114 48" stroke="#eef0e6" stroke-width="0.7" fill="none"/>`
        + `<path d="M105 48Q101 49.4 97 48" stroke="${shade(back, -0.4)}" stroke-width="0.8" fill="none"/>` + fishEye(100, 36, 2.8, back, "#2a2220")),
  });
}

function silverhornArt(sil) {
  const back = "#7e8a8d", mid = "#c0c8c4", belly = "#f1f2e8";
  const horn = "M93 29C85 19 71 21 69.6 32C68.8 40 77 45 84 41C87 39 87.4 35 84.6 34";
  const ridges = "M88 22.4l-1.4 4.4M80 20.4l-0.6 4.6M73.4 24l2.8 3.4M70.6 33l4.2-0.6M74 40.6l2.6-3M80 42.6l0.4-3.8";
  return mamDraw(sil, {
    back, mid, belly, gy: [30, 64], ground: [58, 79.4, 44], legFar: "#98a3a5", legNear: "#cdd4d0", hoof: "#2f2c2a",
    glow: { color: "#e6f4ff", edge: "#a9c8de", sparks: [[16, 22, 2.6], [112, 62, 2.2], [8, 54, 1.7], [66, 7, 1.9]] },
    body: "M21 52C19 42 29 36 43 36C55 36 63 34 71 33C75 30 81 29 87 30C91 29 95 30 98 32C103 34 105 39 103 43C102 46 99 47 96 47.5C95 53 91 58 86 60C78 64 60 64 44 63C33 62 23 59 21 52Z",
    legs: [[[[38, 61], [40, 70], [38.5, 79]], [5, 3.4], false], [[[82, 59], [84, 69], [83, 79]], [4.6, 3.2], false],
      [[[29, 56], [32, 67], [29, 73], [30, 79]], [7, 4.4, 3.2], true], [[[74, 59], [76, 69], [75, 79]], [5.6, 3.6], true]],
    between: () => `<g transform="translate(3 1.4)"><path d="${horn}" stroke="#7d898d" stroke-width="5.4" fill="none"/><path d="${horn}" stroke="#aab5b8" stroke-width="3.8" fill="none"/></g>`,
    shades: [[64, 50, 12, 11, 0.3], [32, 52, 12, 10, 0.26]],
    marks: `<ellipse cx="100" cy="42" rx="5" ry="4" fill="#f4f6ee" opacity="0.55"/>`,
    fur: [[[22, 37, 98, 60], 24, shade(back, -0.2), 2.4, 0.26]],
    hl: [[56, 36.6, 28, 2.4, 0.4]],
    front: ({ sil, P, E }) => `<path d="${horn}" stroke="${shade(back, -0.5)}" stroke-width="6.6" fill="none"/><path d="${horn}" stroke="#d6dde0" stroke-width="5" fill="none"/>`
      + (sil ? "" : `<path d="${horn}" stroke="#fff" stroke-width="1.5" fill="none" opacity="0.8" transform="translate(-0.6 -0.9)"/><path d="${ridges}" stroke="#8d9aa0" stroke-width="1" fill="none"/>`)
      + E("M90 36L83 39L88.4 42Z", mid)
      + (sil ? "" : mamCurls([24, 38, 92, 60], 30, "#8f9b9e", 3.4, 0.6) + `<ellipse cx="103.4" cy="41.4" rx="1.8" ry="1.4" fill="#2a2320"/><path d="M101.6 45Q98 45.4 95.4 44.4" stroke="${shade(back, -0.4)}" stroke-width="0.8" fill="none"/>` + fishEye(97.6, 37.4, 2, back, "#d3a850")),
  });
}

// --- The Old Mine: cave bat, cave salamander, mountain lion, the Pale Queen ---------------------------
// Cave bat: wings spread, seen from the front; fingers of the wing in a darker tone.
function caveBatArt(sil) {
  const memb = "#54404f", bone = "#2f2330", fur = "#6c5560";
  const wing = `<path d="M54 40C46 30 30 24 8 30C14 34 15 38 12 45C18 42 23 44 25 50C31 46 36 48 41 55C45 51 50 51 55 53Z" fill="${sil ? "#888" : memb}" stroke="${sil ? "none" : bone}" stroke-width="1"/>`
    + (sil ? "" : `<path d="M54 40L8 30M54 41L12 45M54 42L25 50M54 44L41 55" stroke="${bone}" stroke-width="1.1" fill="none"/><path d="M30 33C24 36 20 40 16 40M34 41C30 44 28 46 28 48" stroke="#7d6376" stroke-width="0.7" fill="none" opacity="0.7"/>`);
  const P = (d, f, st = "none", w = 0.9) => mamP(sil, d, f, st, w);
  return (sil ? "" : `<ellipse cx="60" cy="74" rx="22" ry="3.4" fill="#2a1d14" opacity="0.2"/>`)
    + `<g stroke-linejoin="round" stroke-linecap="round">${wing}<g transform="translate(120 0) scale(-1 1)">${wing}</g>`
    + P("M52 29L49 15L58 23Z", fur, bone) + P("M68 29L71 15L62 23Z", fur, bone)
    + (sil ? "" : P("M52.4 26.6L50.8 19L56 23.2Z", "#c99aa4") + P("M67.6 26.6L69.2 19L64 23.2Z", "#c99aa4"))
    + P("M60 24C53 24 50 30 51 35C52 40 56 42 60 42C64 42 68 40 69 35C70 30 67 24 60 24Z", fur, bone, 1)
    + P("M60 40C52 42 50 52 53 61C55 67 58 70 60 70C62 70 65 67 67 61C70 52 68 42 60 40Z", shade(fur, -0.1), bone, 1)
    + (sil ? "" : P("M56 46C56 54 58 62 60 66C62 62 64 54 64 46C62 48 58 48 56 46Z", "#a58a93")
      + P("M56.4 33.4C57.4 32.6 58.8 33 59.4 34.4L57.4 35.4Z", "#2a1c25") + P("M63.6 33.4C62.6 32.6 61.2 33 60.6 34.4L62.6 35.4Z", "#2a1c25")
      + dot(57.6, 33.6, 1.6, "#e08a58") + dot(62.4, 33.6, 1.6, "#e08a58") + dot(57.8, 33.7, 0.8, "#1d1418") + dot(62.2, 33.7, 0.8, "#1d1418") + dot(58.2, 33.1, 0.35, "#fff") + dot(62.6, 33.1, 0.35, "#fff")
      + P("M58.4 38.2Q60 37 61.6 38.2L60 40Z", "#3a2630") + `<path d="M58 40.6l0.6 2.2l1 -1.8l1 1.8l0.6 -2.2" stroke="#f4ecdc" stroke-width="0.7" fill="none"/>`
      + P("M52 61L48 70L54 66Z", "#2f2330") + P("M68 61L72 70L66 66Z", "#2f2330")) + `</g>`;
}

// Cave salamander: a pale, translucent body on a wet stone, red gill frills behind the head.
function caveSalamanderArt(sil) {
  const back = "#cdb6b0", mid = "#efdcd2", belly = "#faf0e4";
  return mamDraw(sil, {
    back, mid, belly, gy: [48, 74], ground: [56, 76.5, 50], legFar: shade(back, -0.1), legNear: shade(mid, -0.08), hoof: back,
    behind: ({ sil, E }) => E("M10 76C12 69 26 66 44 67C62 66 82 67 98 71C104 73 104 77 98 78L16 78C10 78 8 77 10 76Z", "#8f918d", 1),
    body: "M5 68C8 62 16 61 25 62C33 56 46 52 60 52C72 51 82 52 90 53C96 52 102 54 105 58C108 61 108 65 104 67C100 69 94 69 88 69C79 72 62 72 50 70C40 72 28 74 18 73C10 73 4 72 5 68Z",
    legs: [[[[84, 67], [92, 72], [99, 73.6]], [5, 3.2], false, "paw"], [[[40, 69], [34, 74], [28, 75.2]], [5.4, 3.4], false, "paw"],
      [[[90, 68], [96, 72.6], [103, 74]], [5.6, 3.4], true, "paw"], [[[48, 70], [44, 75], [38, 76]], [5.8, 3.6], true, "paw"]],
    shades: [[60, 58, 30, 6, 0.3]],
    marks: `<path d="M10 66C24 66 40 62 58 61C76 60 90 60 102 62" stroke="#e7c0be" stroke-width="3" fill="none" opacity="0.55"/><ellipse cx="44" cy="60" rx="9" ry="2.4" fill="#e9bcbc" opacity="0.5"/><ellipse cx="72" cy="59" rx="8" ry="2.2" fill="#e9bcbc" opacity="0.45"/>`,
    fur: [[[8, 54, 104, 70], 20, shade(back, -0.2), 1.6, 0.25]],
    hl: [[60, 53, 30, 1.6, 0.4]],
    front: ({ sil, P, E }) => `<g stroke="${sil ? "#888" : "#c6454c"}" stroke-width="2" fill="none" stroke-linecap="round"><path d="M88 54C84 48 81 44 77 42M90 55C88 48 87 43 85 39M92 55C92 49 94 44 97 41"/></g>`
      + `<g fill="${sil ? "#888" : "#e46a6a"}">${[[77, 42], [85, 39], [97, 41]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4"/>`).join("")}</g>`
      + (sil ? "" : `<path d="M106 60Q102 63 96 62.4" stroke="${shade(back, -0.4)}" stroke-width="0.8" fill="none"/><circle cx="106.4" cy="57.4" r="0.7" fill="#7a5a5a"/>`
      + fishEye(98.4, 56.4, 2, back, "#3a2d33")),
  });
}

// Mountain lion; `queen` turns it into the Pale Queen (white coat, slate points, icy glow and eyes).
function lionArt(sil, queen = false) {
  const back = queen ? "#cfcfc8" : "#a0733f", mid = queen ? "#efede4" : "#d2a468", belly = queen ? "#fffdf6" : "#f1dcb4";
  const tip = queen ? "#5d6674" : "#3a2a20";
  const body = "M25 46C24 40 31 36 41 36C51 37 61 38 71 37C77 35 83 34 88 35C91.8 29.5 98 27 104.3 27C110.5 27 115.5 31.8 116.8 36.3C118 39.5 116.8 43.3 114.3 45.8C110.5 48.3 105.5 49.5 100.5 49.5C95 53 90 58 85 59C72 61 52 61 40 60C32 59 26 54 25 46Z";
  // The head is drawn 25% larger around the neck (HEAD) so it reads at portrait size.
  const HEAD = "translate(88 42) scale(1.25) translate(-88 -42)";
  const tail = "M27 46C14 48 7 56 9 66C10 72 16 74 20 69";
  return mamDraw(sil, {
    back, mid, belly, gy: [30, 62], ground: [56, 77.6, 48], legFar: shade(back, -0.14), legNear: shade(mid, -0.06), hoof: shade(back, -0.4),
    glow: queen ? { color: "#e6f4ff", edge: "#b4d4ec", sparks: [[16, 20, 2.6], [112, 64, 2.2], [8, 52, 1.7], [64, 8, 1.9]] } : undefined,
    behind: () => `<path d="${tail}" stroke="${sil ? "#888" : shade(back, -0.45)}" stroke-width="7.4" fill="none"/><path d="${tail}" stroke="${sil ? "#888" : mid}" stroke-width="5.4" fill="none"/>`
      + (sil ? "" : `<path d="M10.4 68C12 72 16 73.6 20 69" stroke="${tip}" stroke-width="5.4" fill="none"/>`),
    body,
    legs: [[[[79, 56], [82, 67], [80, 77]], [6.4, 4.4], false, "paw"], [[[88, 55], [91, 66], [90, 77]], [6.8, 4.6], true, "paw"],
      [[[40, 54], [43, 66], [41, 77]], [6.6, 4.4], false, "paw"], [[[35, 54], [40, 65], [34, 70], [35, 77]], [10, 6, 4.6], true, "paw"]],
    between: ({ E }) => `<g transform="${HEAD}">${E("M92 33L91 24L98 30Z", shade(back, -0.1), 0.8)}</g>`,
    shades: [[60, 54, 14, 7, 0.3], [34, 50, 9, 9, 0.2]],
    marks: `<path transform="${HEAD}" d="M96 41C100 39 106 40 111 42C110 46 105 49 99 49C96 49 94 46 96 41Z" fill="${belly}" opacity="0.95"/><path d="M70 50C76 56 82 58 86 58C88 52 84 48 78 46Z" fill="${belly}" opacity="0.7"/>`,
    fur: [[[26, 36, 100, 58], 34, shade(back, -0.2), 2.4, 0.3], [[40, 46, 88, 60], 14, belly, 2.2, 0.3]],
    hl: [[56, 36.6, 24, 2, 0.2]],
    front: ({ sil, P, E }) => `<g transform="${HEAD}">` + E("M98 31L99.4 22.6L104.6 30.4Z", back, 0.8)
      + (sil ? "" : P("M99.4 25.4L100.2 29.2L102.8 29Z", tip) + P("M98.6 31.6L99 26.4L103 30Z", queen ? "#e8cfd0" : "#e6b98e", "none")
        + `<path d="M104 45l7-1.6M103.4 47l8 0.6" stroke="#fff" stroke-width="0.5" opacity="0.7"/>`
        + `<path d="M110.6 38.4Q113 38.6 112.8 40.6Q111 42 109.4 40.4Z" fill="${queen ? "#d89aa2" : "#7a4a3a"}"/>`
        + `<path d="M109 43.4Q104 46.4 99 45.4" stroke="${shade(back, -0.4)}" stroke-width="0.9" fill="none"/>`
        + `<path d="M96.6 36.2Q100 34.4 104 36.6" stroke="${tip}" stroke-width="1.5" fill="none"/>`
        + `<path d="M103.4 37.4l-1 6M106.6 37.6l0.4 4" stroke="${tip}" stroke-width="0.8" fill="none" opacity="0.5"/>`
        + fishEye(101, 38.6, 2.2, back, queen ? "#a8e0f4" : "#8fc15a")) + "</g>",
  });
}

const mammalArt = {
  hare: hareArt,
  mountain_hare: sil => hareArt(sil, true),
  roe: roeArt,
  stag: redStagArt,
  game_white_stag: stagPortrait,
  boar: s => boarPortrait(s),
  game_old_one_ear: s => boarPortrait(s, true),
  fox: foxArt,
  chamois: chamoisArt,
  goat: goatArt,
  game_silverhorn: silverhornArt,
  squirrel: squirrelArt,
  hedgehog: hedgehogArt,
  badger: badgerArt,
  black_bear: s => bearArt(s),
  brown_bear: s => bearArt(s, true),
  cave_bear: s => bearArt(s, true, true),
  cave_bat: caveBatArt,
  cave_salamander: caveSalamanderArt,
  mountain_lion: s => lionArt(s),
  game_pale_queen: s => lionArt(s, true),
  marmot: marmotArt,
  hoary_marmot: sil => marmotArt(sil, true),
  otter: otterArt,
  beaver: beaverArt,
  seal: sealArt,
};

let silhouetteId = 0;

export function gameSvg(species, { silhouette = false, size = 96 } = {}) {
  const id = species.id;
  const entry = birdArt[id] ?? mammalArt[id];
  const art = typeof entry === "function" ? entry(silhouette) : entry;
  const icon = ICONS[species.kind === "bird" ? "feather" : "paw"];
  if (!art && !silhouette) return icon.replace("<svg ", `<svg width="${size}" height="${size}" `);
  const viewBox = art ? "0 0 120 86" : "0 0 24 24";
  const height = art ? Math.round(size * 86 / 120) : size;
  const open = `<svg${art ? "" : ' class="ico" stroke-width="1.5"'} viewBox="${viewBox}" width="${size}" height="${height}" aria-hidden="true" focusable="false" stroke-linecap="round" stroke-linejoin="round">`;
  if (!silhouette) return `${open}${art}</svg>`;

  // Color and outline the combined shapes so the linework disappears inside the silhouette.
  const filter = `game-sil-${++silhouetteId}`;
  return `${open}<defs><filter id="${filter}" color-interpolation-filters="sRGB">
    <feMorphology in="SourceAlpha" operator="dilate" radius="${art ? 0.8 : 0.25}" result="outline"/>
    <feFlood flood-color="${SIL.stroke}"/>
    <feComposite in2="outline" operator="in" result="stroke"/>
    <feFlood flood-color="${SIL.fill}"/>
    <feComposite in2="SourceAlpha" operator="in"/>
    <feComposite in2="stroke" operator="over"/>
  </filter></defs><g filter="url(#${filter})">${art ?? icon.replace(/^<svg[^>]*>|<\/svg>$/g, "")}</g></svg>`;
}
