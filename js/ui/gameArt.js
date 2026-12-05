// Inline side-profile illustrations sized to sit alongside fishSvg portraits.
import { ICONS } from "./icons.js";
import { SIL, shade } from "./fishArt.js";

const path = (d, fill, stroke = "none", width = 1.5) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const dot = (cx, cy, r, fill) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
const eye = (x, y, iris = "#e3bc76") => dot(x, y, 2.8, iris) + dot(x + 0.6, y, 1.65, "#2c2421") + dot(x + 1, y - 0.8, 0.55, "#fff5db");

function pheasant(body, wing, head, neck, tail, patch, crown = "") {
  return path("M53 51Q29 54 7 72Q34 68 56 60Z", tail, "#604436")
    + path("M48 54 26 65M44 58 34 64", "none", "#523a32", 1.2)
    + path("M67 64 64 72l-6 2m20-11-2 10 5 1", "none", "#674d37", 2)
    + path("M40 52Q49 40 73 43Q80 41 83 32Q84 24 95 25Q103 26 104 33Q101 41 95 42Q94 54 86 62Q72 73 54 66Q44 63 40 52Z", body, "#503a30")
    + path("M74 47Q80 42 83 32Q84 24 95 25Q107 27 103 36Q101 42 95 42L92 49Q86 46 81 46Z", head)
    + path("M92 46Q88 41 80 40L78 43Q85 43 90 49Z", neck)
    + path("M49 53Q59 45 77 48Q76 59 64 63Q54 62 49 53Z", wing)
    + path("M55 54Q64 53 73 50M58 58Q65 57 70 55", "none", "#fff1cb", 1.2)
    + path("M102 32 111 35 102 37Z", "#dab87c", "#705439")
    + path("M91 31Q96 28 101 32L99 37Q93 38 91 31Z", patch)
    + crown + eye(97, 32);
}

function goose(body, wing, neck, bill, tone) {
  return path("M28 52Q20 51 12 53L21 62Q30 69 48 69Q68 70 79 60Q86 53 85 43L84 29Q88 27 97 28L104 24Q101 15 91 16Q81 16 77 25Q73 35 75 44Q68 46 57 44Q39 41 28 52Z", body, tone)
    + path("M75 44Q73 35 77 25Q81 16 91 16Q101 15 104 24L97 28Q88 27 84 29L85 43Q86 53 79 60L71 62Q82 51 75 44Z", neck)
    + path("M26 53Q40 44 66 49Q61 63 44 64Q31 63 26 53Z", wing, tone)
    + path("M31 55Q44 56 60 51M34 59Q48 60 55 56", "none", "#fff0d6", 1.3)
    + path("m98 23 14 4-14 3Z", bill, tone)
    + eye(94, 22);
}

function grouse(body, wing, belly, spots, comb) {
  return path("M32 44 16 39Q13 43 25 55l-8 1 17 10Z", wing, "#554a3b")
    + path("M58 65 54 75h-7m24-12-1 12h7", "none", "#806653", 2)
    + path("M27 54Q38 40 58 40l12 1Q72 28 83 25Q95 24 102 33l-4 9Q99 54 88 64Q74 76 48 71Q34 68 27 54Z", body, "#534438")
    + path("M32 57Q59 65 89 53Q85 71 59 71Q40 71 32 57Z", belly)
    + path("M35 54Q50 44 71 46Q72 58 59 63Q43 65 35 54Z", wing, "#71604d")
    + path("m43 52 5 2 4-3m2 6 6 1 4-4m-22 3 4 2m13-9 5 1 3-3", "none", spots, 1.75)
    + path("m99 32 10 4-11 3Z", "#c4a070", "#675139")
    + path("M84 30q4-6 11-2l1 2q-7-2-12 1Z", comb)
    + eye(92, 33);
}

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

function boarPortrait(sil) {
  const id = `g${++gameUid}`;
  const back = "#4a3b35", mid = "#6c584b", belly = "#a58f7a", dark = "#352a27";
  const outline = shade(back, -0.4);
  const body = "M12 47C11 40 20 36 31 35C41 33 49 28 57 25C64 22 71 24 77 28C83 31 90 36 98 41L107 45C111 46 113 50 111 55C110 58 106 59 103 59C98 61 93 63 88 64C84 69 76 69 71 67C60 68 44 67 31 64C20 62 13 55 12 47Z";
  const backline = [[12, 44], [20, 38], [31, 35], [40, 32], [49, 28], [57, 25], [64, 22], [71, 24], [77, 28], [86, 33]];
  let crest = `M15 ${f1(lerpY(backline, 15) + 5)}`;
  for (let x = 15; x < 84; x += 3.6) crest += `L${f1(x + 1.8)} ${f1(lerpY(backline, x + 1.8) - 6.5 - 1.5 * Math.sin(x * 1.9))}L${f1(x + 3.6)} ${f1(lerpY(backline, x + 3.6) - 0.5)}`;
  crest += `L86 38L40 42Z`;
  const fill = sil ? "#888" : `url(#${id}b)`;
  const leg = (pts, w, c) => seg(pts, w, c);
  const hoof = (x, y) => `<path d="M${x - 2.6} ${y - 1}h5.2l0.4 3.2h-6Z" fill="${dark}"/>`;
  const legs = (sil ? "" : "")
    + leg([[34, 61], [36, 74]], 3.4, shade(back, -0.2)) + hoof(36, 74.5)
    + leg([[77, 62], [79, 74]], 3.6, shade(back, -0.2)) + hoof(79, 74.5)
    + leg([[24, 56], [21, 67], [22, 74]], [4.2, 3.2], mid) + hoof(22, 74.5)
    + leg([[67, 63], [68, 74]], 4.2, mid) + hoof(68, 74.5);
  const tail = `<path d="M12 44C6 43 4 49 5 54" stroke="${back}" stroke-width="1.8" fill="none"/>`
    + `<path d="M2.6 53Q5 50.5 7.4 53Q7.6 58 5 61Q2.4 58 2.6 53Z" fill="${dark}" stroke="${outline}" stroke-width="0.6"/>`;
  const defs = sil ? "" : `<defs>
    <linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${back}"/><stop offset="0.45" stop-color="${mid}"/><stop offset="0.72" stop-color="${mid}"/><stop offset="1" stop-color="${belly}"/></linearGradient>
    <clipPath id="${id}c"><path d="${body}"/></clipPath></defs>`;
  const marks = sil ? "" : `<g clip-path="url(#${id}c)">
    <ellipse cx="68" cy="44" rx="11" ry="15" fill="${back}" opacity="0.3"/>
    ${furStrokes([14, 30, 98, 62], 50, shade(back, -0.25), 2.6, 0.32)}
    ${furStrokes([14, 40, 98, 66], 30, "#c9b29b", 2.4, 0.2)}
    <ellipse cx="97" cy="54" rx="8" ry="6" fill="#bfa78f" opacity="0.4"/>
    <ellipse cx="52" cy="29" rx="34" ry="3.6" fill="#fff" opacity="0.13"/></g>`;
  const face = sil ? "" : `<ellipse cx="110.2" cy="52" rx="3" ry="5.4" fill="#33282a" stroke="${outline}" stroke-width="0.5"/>
    <ellipse cx="111" cy="49.6" rx="1" ry="1.5" fill="#6a5a58" opacity="0.8"/>
    <path d="M108 58Q101 61 94 59" stroke="${outline}" stroke-width="0.9" fill="none"/>
    ${fishEye(92, 44, 2.3, back, "#d9a85a")}`;
  const tusk = `<path d="M99 58C104 60.5 108 57 107.2 50.5C105.4 54.5 102.5 55.8 99 55.6Z" fill="${sil ? "#888" : "#f2e5c4"}" stroke="${sil ? "none" : "#7c6a55"}" stroke-width="0.6"/>`;
  const ear = `<path d="M79.5 34Q79.5 24 83.5 20.5Q88 25 90 36Z" fill="${sil ? "#888" : shade(mid, -0.1)}" stroke="${outline}" stroke-width="0.9"/>`
    + (sil ? "" : `<path d="M82.5 32Q83 26.5 84 24.5Q86.5 27.5 87.5 34Z" fill="#a47c6a" opacity="0.75"/>`);
  return `${defs}<g stroke-linejoin="round" stroke-linecap="round">${tail}${legs}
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
  return `${glow}${defs}<g transform="translate(4 5) scale(0.93)" stroke-linejoin="round" stroke-linecap="round">${tail}${legs}${antlers}
    <path d="${body}" fill="${fill}" stroke="${outline}" stroke-width="1.1"/>${marks}${ear}${face}</g>`;
}

const birdArt = {
  pheasant: pheasant("#aa6841", "#765035", "#38675b", "#f0e2c7", "#947352", "#b7423a"),
  game_golden_pheasant: pheasant("#b84434", "#df892f", "#edb73f", "#cf742e", "#876744", "#efbd58",
    path("M86 29Q87 19 96 20L105 27 98 27Q94 24 86 29Z", "#f1c44d")),
  goose: goose("#9b917e", "#706d66", "#b0a694", "#d59758", "#5b5248"),
  game_ghost_goose: goose("#c9d1c9", "#8d9fa1", "#e7e8d8", "#a9a69b", "#52636c"),
  grouse: grouse("#8d634b", "#674633", "#ad8465", "#cda280", "#bb4b46"),
  ptarmigan: grouse("#e6dfce", "#c5b8a5", "#f1e8d7", "#876c52", "#bf5448"),
  mallard: path("M16 49 32 54Q51 44 69 49Q75 43 76 33Q76 25 88 24Q99 24 100 34L95 39Q94 48 91 52Q84 67 62 69Q33 74 16 49Z", "#afaaa0", "#50483b")
    + path("M69 49Q75 43 76 33Q76 25 88 24Q99 24 100 34L95 39 92 49 80 55Z", "#426e55")
    + path("M82 42l13 0-1 4-14 1Z", "#f3ead0")
    + path("M70 48Q78 47 81 43L91 47Q93 53 84 60L69 63Z", "#82464a")
    + path("M29 56Q48 48 70 52Q66 62 50 65Q37 65 29 56Z", "#696862")
    + path("M41 57 60 54 55 60 42 61Z", "#526b95", "#ecdfc8", 1.3)
    + path("M96 32 112 34Q111 39 94 38Z", "#ddae4e", "#746038")
    + eye(91, 31),
  woodcock: path("M56 64 54 73h-6m19-8-1 8h6", "none", "#886d51", 2)
    + path("M16 55Q33 39 50 44Q65 43 69 34Q75 27 88 32Q95 37 92 43Q92 57 81 64Q61 74 40 68Z", "#a78360", "#5a4639")
    + path("M31 55Q49 45 66 48Q65 57 57 63Q40 65 31 55Z", "#725742")
    + path("m38 54 7 3 5-6m-2 8 8 1 5-5m13-19 8-2 6 3", "none", "#e3c592", 2)
    + path("m88 40 26 4-25 1Z", "#b08e6e", "#584638")
    + eye(85, 37),
  turkey: path("M48 62Q28 64 13 53Q4 44 10 35Q14 31 19 36Q15 25 22 22Q29 20 33 30Q33 17 41 16Q48 16 49 29Q54 20 61 24Q69 30 63 47Z", "#6e5446", "#483c35")
    + path("M42 54 16 42M44 51 24 29M47 48 41 23M51 47 57 30", "none", "#bc8c5c", 2.5)
    + path("M66 64 63 75h-7m20-11-1 11h7", "none", "#866046", 2)
    + path("M33 53Q45 40 69 44Q76 43 81 39L86 29Q91 24 98 29Q100 36 95 40Q94 52 86 61Q71 74 53 69Q40 67 33 53Z", "#5f4840", "#47352f")
    + path("M40 55Q49 47 70 49Q68 60 60 64Q45 64 40 55Z", "#86604a")
    + path("M49 56 65 52M50 60l9-2", "none", "#b9956d", 1.5)
    + path("M86 29Q92 24 98 29L99 34 94 40 94 49Q91 58 86 51L85 41Z", "#ab635b")
    + path("m98 32 11 3-11 4Z", "#ccaa74", "#745539")
    + eye(94, 31),
  woodpecker: path("M41 61 20 76 52 67Z", "#373737", "#3c3530")
    + path("M31 58Q37 45 57 43Q64 40 67 31Q70 21 86 22Q97 22 101 32L95 39Q88 40 84 49Q78 64 61 68Q39 73 31 58Z", "#393e3d", "#39342f")
    + path("M70 32Q78 25 90 27L96 32Q87 35 81 42L71 41Z", "#e4d8c4")
    + path("M71 30Q74 23 83 22L82 26 75 30Z", "#a64b40")
    + path("M44 56Q59 45 73 46Q63 57 51 60Z", "#e4d8c4")
    + path("M40 64Q51 62 63 65Q58 72 45 69Z", "#bc5548")
    + path("m98 31 17 2-17 4Z", "#a9a7a3", "#4d4a47")
    + eye(92, 31),
  owl: path("M39 59 31 73 55 67Z", "#825e46", "#503f35")
    + path("M43 69h10m16-2 8 1", "none", "#947454", 2)
    + path("M34 57Q33 46 48 39Q46 25 61 18Q73 11 87 18Q101 23 101 38Q100 51 89 54Q83 68 62 71Q39 72 34 57Z", "#8b644e", "#523e35")
    + path("M40 58Q49 43 70 47Q68 58 60 65Q49 67 40 58Z", "#60473b")
    + path("M72 22Q86 17 96 28Q104 40 91 48Q80 55 69 43Q61 34 72 22Z", "#bc9774", "#694d3e")
    + path("m45 55 6 4m3-8 4 3m-9 7 4 2m30-13 3 5-4 4", "none", "#e4c09a", 1.8)
    + path("m96 34 8 0-7 7Z", "#c09b68", "#74553e")
    + eye(90, 32),
  eagle: path("M38 52 17 59 21 67 46 64Z", "#5e4639", "#41332e")
    + path("M67 63 67 73l-9 1m19-13 1 10 7 1", "none", "#c89b56", 2.5)
    + path("M30 56Q40 41 60 42Q72 42 76 35Q82 26 94 29Q104 31 105 38L98 44Q95 59 78 66Q45 76 30 56Z", "#754f38", "#48342d")
    + path("M67 45 73 39Q80 27 94 29Q102 31 104 37L97 43Q83 42 79 51l-4-3-7 2Z", "#b38757")
    + path("M35 57Q46 43 77 45Q69 58 53 63Q42 63 35 57Z", "#503c36")
    + path("M43 55Q57 54 70 48M47 60l14-5", "none", "#a37955", 1.6)
    + path("M101 35q15 1 12 9l-5 4-2-6-7-1Z", "#d5a755", "#6b4c37")
    + eye(95, 35),
  heron: path("M49 58 44 77l-8 2m25-21-5 20 9 2", "none", "#94744e", 2.4)
    + path("M17 56Q32 42 55 43Q64 44 71 40Q74 35 70 29Q66 23 71 18Q79 11 92 15Q98 16 99 22L90 27Q80 25 81 28Q91 38 84 48Q78 58 65 62Q42 66 24 63Z", "#8e9ba3", "#515b68")
    + path("M72 20Q78 11 92 15L99 21 90 27Q80 25 81 28Q91 38 84 48L78 54 69 55Q82 40 75 33Q68 26 72 20Z", "#d1d1cb")
    + path("M72 19 64 22Q80 16 93 17L97 20Q84 17 72 22Z", "#424b55")
    + path("M26 56Q41 44 69 47Q58 57 47 61Q33 61 26 56Z", "#626f80")
    + path("m95 20 22 2-22 4Z", "#cfa66a", "#846641")
    + eye(91, 21),
  puffin: path("M55 64 50 74h-7m18-9 3 9 9 1", "none", "#c57642", 2.7)
    + path("M34 66Q33 55 46 43Q50 39 51 29Q55 17 68 17Q85 16 91 29L90 43Q98 58 82 68Q68 77 49 72Z", "#383b40", "#313235")
    + path("M66 23Q82 19 89 30L86 39Q80 40 77 47Q89 52 86 62Q77 73 61 70Q51 67 52 57Q60 48 62 41Q55 33 66 23Z", "#e9e2d4")
    + path("M40 62Q39 53 54 47Q63 51 57 60Q52 65 40 67Z", "#50585e", "#393e44")
    + path("M86 27Q98 25 105 36Q101 44 86 42Z", "#cb6848", "#75473a")
    + path("M91 28 94 41M97 30l4 10", "none", "#e4aa59", 2.5)
    + eye(80, 31, "#bf7772"),
};

function deer(coat, flank, horn, antlers) {
  return path("M34 59 28 76 22 78h12l8-18m27-2 2 17 8 3h7l-8-4-1-18", "none", flank, 3.2)
    + path("M17 49 23 43Q33 41 55 42Q68 45 76 31Q79 25 89 26l6 5 13 3-3 7-14 3Q84 47 81 57Q77 64 59 62l-16-2Q26 65 21 55Z", coat, "#644b39")
    + path("M32 54Q46 58 64 52Q74 49 81 38Q86 39 90 43Q83 50 80 57Q75 65 52 62Z", flank)
    + path("M28 52Q20 51 18 47l-3 6 6 5 5-2Z", "#e7d4b2")
    + path("M82 34Q75 30 72 24Q82 22 88 30Z", coat, "#644b39")
    + path(antlers, "none", horn, 2.4)
    + path("M102 34l6 0-3 5-4-2Z", "#534136") + eye(96, 33);
}

function boar(coat, mane, wornEar) {
  return path("M36 58 33 73h12m29-14 1 14h11", "none", "#543e33", 4)
    + path("M18 45Q27 30 50 31l5-4 9 2 6-4 8 6 7 0 4 8 8 7 13 5 1 9-14 3-14-2Q75 69 55 66L30 64Q14 61 18 45Z", coat, "#483831")
    + path("M24 43Q44 24 72 32l14 7-7 11Q57 38 24 43Z", mane)
    + path(wornEar ? "M81 39l-2-9 10 5 1 7Z" : "M79 40l-1-13 13 10-2 8Z", "#9d765e", "#553d31")
    + path("M96 60Q102 58 105 53Q105 61 101 64Z", "#eee1ba", "#78624a")
    + path("M106 52l5-1 1 8-7 0Z", "#ac8373", "#5a4339")
    + path("M19 48Q9 48 10 42Q10 37 15 39", "none", "#634c3d", 2)
    + eye(94, 45);
}

function goat(coat, flank, horn, horns, stripe) {
  return path("M32 60 31 73h-6m17-12 1 13h7m23-15-1 15h-6m15-16 4 14h6", "none", flank, 3)
    + path("M16 45 21 39l7 5Q42 35 64 41Q74 43 79 32Q84 25 93 28l10 4 6 6-7 7-10 2Q88 57 77 63Q60 69 43 63Q22 64 18 55Z", coat, "#63534a")
    + path("M28 54Q44 56 60 47Q78 43 82 37L89 44Q84 52 80 58Q67 70 42 63Z", flank)
    + path("M88 31Q81 26 75 29l8 7Z", coat, "#63534a")
    + path(horns, "none", horn, 3.8)
    + path(stripe, "#4e423a")
    + eye(98, 34);
}

const mammalArt = {
  hare: path("M24 54Q18 47 14 52Q12 58 23 60Z", "#dfc19d", "#8a694d")
    + path("M19 57Q19 43 36 40Q54 33 68 43Q72 31 82 33Q77 19 77 10Q79 3 84 10L89 32Q89 16 95 8Q101 5 100 13L96 34Q104 38 105 45Q104 54 91 56Q84 63 77 64l9 5q2 5-11 5H34q-13-3-15-17Z", "#ac7950", "#6a4937")
    + path("M81 12 86 31 83 32 79 16Q78 11 81 12ZM97 13l-6 19 3 0 5-18Z", "#d9a296")
    + path("M45 51Q56 43 66 53Q70 58 60 63L49 65l13 3q2 3-4 5H31Q25 70 32 63Z", "#bd9062", "#976943")
    + path("M81 53Q92 48 105 46Q103 54 92 56l-7 6-7-2Z", "#e6c6a0")
    + path("M99 48l6-3-1 4Z", "#645045") + eye(96, 42),
  roe: deer("#b0875c", "#e1c59b", "#7c604b", "M87 31q2-9 0-15m1 8 6-4m-5 8-5-4"),
  stag: deer("#996044", "#754f40", "#6a4e3b", "M89 30Q83 19 84 7m0 9-8-4m8 10 7-8m3 15Q98 18 96 6m1 11 8-6m-7 11 8-2"),
  game_white_stag: stagPortrait,
  boar: boarPortrait,
  game_old_one_ear: boar("#665650", "#8d7e71", true),
  fox: path("M52 56Q26 52 8 61Q7 67 22 69Q41 75 58 61Z", "#a96139", "#664837")
    + path("M9 61l16-5 2 5-8 7Q8 67 9 61Z", "#e9c9a1")
    + path("M34 57Q28 43 48 43Q67 38 77 42L80 26 91 35 96 25 101 43 107 49 115 52 108 57 96 58 84 64 75 65 75 73 83 74 82 77 70 77 65 64 50 65 44 73 47 77 35 77 38 69Z", "#b77545", "#664837")
    + path("M84 55Q94 51 105 53l10-1-7 5-12 1-12 6-11 1 2-7Z", "#edcea2")
    + path("M36 72 44 71 47 77H35ZM67 70l8-1v4l8 1-1 3H70Z", "#5e4639")
    + path("M110 51l5 1-6 3Z", "#493932") + eye(101, 48),
  chamois: goat("#a68668", "#d1ba98", "#59473b", "M92 29Q87 13 94 13l3 4m3 12q-2-13 2-13l3 4", "M89 38 103 33 107 36 95 44 87 46Z"),
  goat: goat("#dfd9c7", "#a69f8e", "#5f554a", "M92 29Q87 24 86 12m14 17q-3-8-3-17", "M91 46l6-2-2 11-7 3Z"),
  game_silverhorn: goat("#929b9b", "#c5cac0", "#cfccbd", "M98 31Q101 19 88 17Q76 15 75 26Q74 35 82 38Q89 41 92 34", "M92 43l9-1-4 5-7 4Z"),
  squirrel: path("M53 58Q27 65 21 50Q17 41 23 30Q30 19 41 21Q54 23 56 32Q57 40 48 44Q39 47 36 41Q33 35 42 31Q28 33 30 45Q34 52 53 51Z", "#a46544", "#654537")
    + path("M44 58Q48 48 59 48Q56 36 65 29l4-8 5 8 7-7 1 9Q93 34 94 42Q93 49 81 51l-5 6 11 7q3 7-8 9H54Q45 74 44 66Z", "#bc7750", "#745242")
    + path("M70 45Q80 47 84 49l-8 8 10 7q0 5-9 7l-12-2Q73 61 70 45Z", "#e4bd91")
    + path("M74 52l20 9-1 4-23-9Z", "#aa6846", "#745242") + eye(86, 39),
  hedgehog: path("M20 53l-6-7 9 1-1-11 11 5 3-12 9 7 5-11 8 8 8-6 5 11 10-5 3 9Q91 42 95 49l14 10-4 6-16 2-8 4H34Q21 68 20 53Z", "#7e654d", "#5a4739")
    + path("M65 61Q76 46 86 44L95 49 109 59 105 65 89 67 81 71H45Z", "#c6a27d")
    + path("m28 48 8 8m2-18 7 10m4-12 8 11m6-10 5 11m-34 7 9 6m3-10 10 5", "none", "#b69b76", 2)
    + path("m104 57 6 2-3 4-4-2Z", "#554138") + eye(94, 54),
  badger: path("M34 62 32 73h12m32-13-1 13h13", "none", "#4c4945", 4)
    + path("M16 53Q23 39 45 39Q65 33 83 42l10-1 11 9 10 7-6 6-18 1Q79 69 56 68l-25-3Z", "#777775", "#4e4944")
    + path("M80 43Q91 37 98 44l9 9 7 4-6 6-20 1-10-10Z", "#e2dacf")
    + path("M83 43Q92 42 97 48l13 9-5 4-12-6-11-7Z", "#48464a")
    + path("M28 46Q49 35 69 41", "none", "#a3998a", 3)
    + eye(99, 51),
  marmot: path("M25 61Q16 66 8 60l3-4 19-1Z", "#8b684e", "#6d533f")
    + path("M23 59Q27 43 49 41l12 1Q64 31 76 28l7 2q10 0 16 6l10 7-6 8-13 4q-3 10-16 13l-4 6H49l-4-6Q27 69 23 59Z", "#a68258", "#694f39")
    + path("M45 64Q54 55 65 53Q73 47 82 48l8 7Q87 65 74 68l-4 6H49Z", "#c6a878")
    + path("M96 43l13 0-6 8-12-1Z", "#d6b486") + eye(98, 40),
  otter: path("M8 62Q20 60 33 50Q52 42 73 48Q79 38 90 39Q96 39 101 44l12 5-5 8-17 2q-15 10-37 10L25 68 8 66Z", "#86644e", "#584438")
    + path("M53 61Q66 55 79 55L94 48l17 1-3 8-17 2q-15 10-37 10l-19-2Z", "#c3a484")
    + path("M42 62 31 72l13 1 8-7m27-5-5 10 9 1 7-10", "#765842", "#5d4538")
    + path("M106 48l7 1-3 4-5-2Z", "#4a3a31")
    + eye(100, 46),
  beaver: path("M35 55Q15 53 9 64Q13 75 39 64Z", "#5f4b40", "#4d3e35")
    + path("m14 63 9 5m-4-9 10 5m-8 4 9-9", "none", "#887061", 1.4)
    + path("M26 56Q30 39 51 38Q67 31 79 40Q87 34 96 39Q103 43 102 49l9 5-3 7-16 1-7 6H43Q29 68 26 56Z", "#946b49", "#634737")
    + path("M44 59Q60 53 86 56l15-7 10 5-3 7-16 1-7 6H43Z", "#b38c63")
    + path("M103 60h5v6h-6Z", "#efe2c7", "#78604b") + eye(96, 46),
  seal: path("M10 55 14 45 26 54Q40 52 51 47Q67 44 78 46Q82 34 93 32Q105 31 109 40l5 5-6 8-13 5Q88 69 65 71Q43 73 22 62L11 65 5 63Z", "#899395", "#535e62")
    + path("M33 59Q57 62 78 52l22-8 14 1-6 8-13 5Q88 69 65 71Q43 73 22 62Z", "#b7bab0")
    + path("M72 58Q76 65 66 76l-7 0 3-12Z", "#737d7e", "#586366")
    + dot(48, 54, 2.4, "#687779") + dot(61, 50, 1.6, "#687779") + dot(73, 52, 2.2, "#687779")
    + path("m105 48 11-1m-10 3 11 1", "none", "#576062", 1.4) + eye(103, 40),
};


// Highland variants share the portrait of the animal whose model they use.
const ART_ALIAS = { mountain_hare: "hare", hoary_marmot: "marmot", crag_eagle: "eagle" };

let silhouetteId = 0;

export function gameSvg(species, { silhouette = false, size = 96 } = {}) {
  const id = ART_ALIAS[species.id] ?? species.id;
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
