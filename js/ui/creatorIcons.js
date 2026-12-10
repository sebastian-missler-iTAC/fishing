// Little SVG icons for the character creator's option buttons, drawn in the colours of the current look so a button shows
// what it would give you: a hair icon in your hair colour, a shirt in your top colour, a hat in your hat colour, and so on.
// The two body buttons carry the standard male and female signs.
import { uiSvg } from "./icons.js";
import { pick, SKINS, HAIR_COLORS, TOP_COLORS, BOTTOM_COLORS, HAT_COLORS } from "../game/look.js";

const edge = "#5b4030";
const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  const c = s => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * k)));
  return `#${[16, 8, 0].map(s => c(s).toString(16).padStart(2, "0")).join("")}`;
};

/** The official symbols: Mars (circle with an arrow up and to the right) in soft blue, Venus (circle over a cross) in soft coral. Drawn with round caps on a 24 grid so they stay crisp at 28 px. */
const SIGN_BLUE = "#4f86c6", SIGN_PINK = "#e0687f";
const SIGNS = {
  guy: uiSvg(`<g fill="none" stroke="${SIGN_BLUE}" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="14" r="5.600"/><path d="M14 10 20.500 3.500M15 3.500h5.500V9"/></g>`, "sign"),
  girl: uiSvg(`<g fill="none" stroke="${SIGN_PINK}" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.800" r="5.600"/><path d="M12 14.400V22M8.600 18.600h6.800"/></g>`, "sign"),
};

export const CREATOR_ICONS = {
  dice: uiSvg(`<rect x="4" y="4" width="16" height="16" rx="4" fill="#fff4d8" stroke="#775235"/><circle cx="9" cy="9" r="1.3" fill="#775235"/><circle cx="15" cy="9" r="1.3" fill="#775235"/><circle cx="12" cy="12" r="1.3" fill="#775235"/><circle cx="9" cy="15" r="1.3" fill="#775235"/><circle cx="15" cy="15" r="1.3" fill="#775235"/>`),
  left: uiSvg(`<path d="m14.500 5-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.200"/>`),
  right: uiSvg(`<path d="m9.500 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.200"/>`),
  mirror: uiSvg(`<ellipse cx="12" cy="11" rx="6" ry="8" fill="#cfe3e1" stroke="#775235" stroke-width="2"/><path d="M9 7.500c1-1 2-1.500 3.200-1.500" fill="none" stroke="#fff" stroke-width="1.400"/><path d="M12 19v3M8.500 22h7" stroke="#775235" stroke-width="1.600"/>`),
};

const SHORT_CAP = "M5.700 12.500C5 6.500 8.800 3.800 12 3.800s7 2.700 6.300 8.700C16.800 10 15 9.500 12 9.500S7.200 10 5.700 12.500Z";

/** A head with a hair shape on it, for the hair row. */
function hairIcon(style, hairHex, skinHex) {
  const hair = `fill="${hairHex}" stroke="${shade(hairHex, 0.55)}"`;
  const head = `<circle cx="12" cy="13" r="6.2" fill="${skinHex}" stroke="${edge}"/>`;
  const eyes = `<circle cx="9.800" cy="13.500" r="0.8" fill="${edge}"/><circle cx="14.200" cy="13.500" r="0.8" fill="${edge}"/>`;
  const caps = {
    crop: `<path d="M6 12C5.600 7.800 8.600 6 12 6s6.400 1.800 6 6c-1.500-2-3.500-2.800-6-2.800S7.500 10 6 12Z" ${hair}/>`,
    short: `<path d="${SHORT_CAP}" ${hair}/>`,
    side: `<path d="M5.700 12.500C5 6.500 8.800 3.800 12 3.800c4 0 6.800 2.700 6.300 8.700-1.500-3.200-6.200-2-12.600 0Z" ${hair}/><path d="M9 6.500c2-.8 4-.4 5.500.8" fill="none" stroke="${shade(hairHex, 1.25)}" stroke-width="1.100"/>`,
    tousled: `<path d="M5.700 12.500 5.200 7.500 8 8.500 9 3.500l3 3.500 3-3.500 1 5 2.800-1-.5 5c-2-3-10-3-12.600 0Z" ${hair}/>`,
    curly: `<g ${hair}><circle cx="7.500" cy="9" r="2.600"/><circle cx="12" cy="6.500" r="2.800"/><circle cx="16.500" cy="9" r="2.600"/><circle cx="5.800" cy="13" r="2.200"/><circle cx="18.200" cy="13" r="2.200"/><circle cx="9.800" cy="8.200" r="2.200"/><circle cx="14.300" cy="8.200" r="2.200"/></g>`,
    surfer: `<path d="M4.800 19c1.200-1 1.200-2.400 0-3.500V11C4.800 6 8.400 3.800 12 3.800S19.200 6 19.200 11v4.500c-1.200 1.100-1.200 2.500 0 3.500-1.800.6-2.900-.4-3.400-1.600V11.400c-2-1.800-5.600-1.800-7.600 0V17.400C7.700 18.600 6.600 19.600 4.800 19Z" ${hair}/>`,
    pixie: `<path d="M5.700 12.500C5 6.500 8.800 3.800 12 3.800s7 2.700 6.300 8.700c-.6-1.400-1.700-2.100-3.200-2.500-1.800 1.300-5.700 1.200-9.400.1Z" ${hair}/><path d="M5.800 12 6 16l1.600-2.800ZM18.200 12 18 16l-1.600-2.800Z" ${hair}/>`,
    bob: `<path d="M5 19.500V11C5 6 8.500 3.800 12 3.800S19 6 19 11v8.500h-3.200V11c-2-1.800-5.600-1.800-7.600 0v8.500Z" ${hair}/>`,
    long: `<path d="M4.600 22V11C4.600 6 8.300 3.600 12 3.600s7.400 2.400 7.400 7.400v11h-3.600V11.400c-2-1.800-5.600-1.800-7.600 0V22Z" ${hair}/>`,
    braid: `<path d="${SHORT_CAP}" ${hair}/><g ${hair}><circle cx="19.600" cy="13.500" r="1.800"/><circle cx="19.800" cy="16.800" r="1.700"/><circle cx="19.600" cy="20" r="1.500"/></g>`,
    pigtails: `<path d="${SHORT_CAP}" ${hair}/><g ${hair}><ellipse cx="4.600" cy="16.500" rx="2.100" ry="3.600"/><ellipse cx="19.400" cy="16.500" rx="2.100" ry="3.600"/></g><g fill="#c9533f"><circle cx="5.200" cy="12.600" r="1.200"/><circle cx="18.800" cy="12.600" r="1.200"/></g>`,
    ponytail: `<path d="${SHORT_CAP}" ${hair}/><path d="M18.500 8c3 .5 4 4 2 8.500-1-1-1.500-3-1.200-5Z" ${hair}/>`,
    bun: `<path d="${SHORT_CAP}" ${hair}/><circle cx="12" cy="3.200" r="2.600" ${hair}/>`,
  };
  const behind = ["bob", "long", "surfer", "pigtails"].includes(style);
  const cap = caps[style] ?? caps.short;
  return uiSvg(`${behind ? cap : ""}${head}${eyes}${behind ? "" : cap}`);
}

const shirt = (body, fill, extra = "") => `<path d="${body}" fill="${fill}" stroke="${shade(fill, 0.55)}"/>${extra}`;
const LONG = "M8.500 4 3.500 15l3 1.500L8.500 11.500V20h7v-8.500l2 5 3-1.500L15.500 4C15 6 9 6 8.500 4Z";

function topIcon(style, hex, skinHex) {
  const dark = shade(hex, 0.78), line = shade(hex, 0.55);
  switch (style) {
    case "tee":
      return uiSvg(shirt("M8.500 4 4 7l2 3.500 2-1V20h8V9.500l2 1L20 7l-4.500-3C15 6 9 6 8.500 4Z", hex, `<path d="M9.500 4.600c1.500 1.800 3.500 1.800 5 0" fill="${skinHex}" stroke="${line}"/>`));
    case "crop":
      return uiSvg(`<path d="M8.500 13h7v5h-7Z" fill="${skinHex}" stroke="${edge}"/>` + shirt("M8.500 4.500 4.500 7.500 6 11l2-.8V13h8v-2.800l2 .8L19.500 7.500l-4-3C15 6.500 9 6.500 8.500 4.500Z", hex, `<path d="M9.500 5.100c1.500 1.700 3.500 1.700 5 0" fill="${skinHex}" stroke="${line}"/>`));
    case "blouse":
      return uiSvg(shirt("M8.500 4 3.500 15l3 1.500L8.500 11.500V20h7v-8.500l2 5 3-1.500L15.500 4C15 6 9 6 8.500 4Z", hex, `<path d="M3.700 15.200l2.700 1.300M20.300 15.200l-2.700 1.300" stroke="#fff4e0" stroke-width="2.400"/><path d="M12 6.600l-2.200-1 .2 2.200Zm0 0 2.200-1-.2 2.200Z" fill="#c9533f" stroke="#8c3a2e" stroke-width="0.8"/>`));
    case "cardigan":
      return uiSvg(shirt(LONG, hex, `<path d="M10.500 5.500 11 20h2l.5-14.500" fill="#f4ead2" stroke="${line}"/><circle cx="14.700" cy="9" r="0.7" fill="${line}"/><circle cx="14.700" cy="12.500" r="0.7" fill="${line}"/><circle cx="14.700" cy="16" r="0.7" fill="${line}"/>`));
    case "dress":
      return uiSvg(shirt("M9.500 3.500 7.500 8 9 11.500 4.500 21h15L15 11.500 16.500 8l-2-4.500C14 5.500 10 5.500 9.500 3.500Z", hex, `<path d="M9 11.500c2 .8 4 .8 6 0" fill="none" stroke="${dark}" stroke-width="1.600"/><path d="M10 4.200c1 1.400 3 1.400 4 0" fill="${skinHex}" stroke="${line}"/>`));
    case "henley":
      return uiSvg(shirt(LONG, hex, `<path d="M12 5.800V12" stroke="#f4ead2" stroke-width="2.200"/><circle cx="12" cy="8" r="0.7" fill="${line}"/><circle cx="12" cy="10.200" r="0.7" fill="${line}"/><path d="M8.500 18.500h7M3.700 15.200l2.700 1.300" stroke="${dark}" stroke-width="2"/>`));
    case "flannel":
      return uiSvg(shirt(LONG, hex, `<path d="M8.500 9h7M8.500 14h7M10.500 5.500V20M13.500 5.500V20" fill="none" stroke="${dark}" stroke-width="1.100"/><path d="M12 6v14" stroke="#f4ead2" stroke-width="0.900"/>`));
    case "jacket":
      return uiSvg(shirt(LONG, hex, `<path d="M12 7v13" stroke="#d0aa5c" stroke-width="1.100"/><path d="M8.800 4.300 12 8.500 15.200 4.300 13.500 3.700 12 5l-1.500-1.300Z" fill="${dark}" stroke="${line}"/><rect x="8.800" y="12.500" width="2" height="2.200" rx="0.5" fill="${dark}"/><rect x="13.200" y="12.500" width="2" height="2.200" rx="0.5" fill="${dark}"/>`));
    case "sweater":
      return uiSvg(shirt(LONG, hex, `<path d="M8.500 18.500h7M3.700 15.200l2.700 1.300" stroke="${dark}" stroke-width="2"/>`));
    case "vest":
      return uiSvg(shirt(LONG, "#f4ead2", `<path d="M8.500 4.200 8 20h4l-.2-10L9.500 5.500Zm7 0L16 20h-4l.2-10 2.300-4.500Z" fill="${hex}" stroke="${line}"/>`));
    case "hoodie":
      return uiSvg(shirt("M8.500 5 3.500 15l3 1.500L8.500 11.500V20h7v-8.500l2 5 3-1.500L15.500 5Z", hex, `<path d="M8.800 5.200c.5 3 6 3 6.400 0 .3-2.200-.5-3.200-3.200-3.200S8.400 3 8.800 5.200Z" fill="${dark}" stroke="${line}"/><path d="M9 15.500h6l.8 3H8.200Z" fill="${dark}"/>`));
    default: // smock
      return uiSvg(shirt("M8.500 4 3.500 13.500l3 1.500L8 12.500 6.500 21h11L16 12.500l1.500 2.500 3-1.500L15.500 4C15 6 9 6 8.500 4Z", hex, `<path d="M7 13.500c3 1 7 1 10 0" fill="none" stroke="#f2e6c9" stroke-width="1.500"/><path d="M8.500 4.200c1.800 1.800 5.200 1.800 7 0" fill="${dark}" stroke="${line}"/>`));
  }
}

function bottomIcon(style, hex) {
  const dark = shade(hex, 0.55);
  switch (style) {
    case "trousers": return uiSvg(shirt("M7 4h10l1.500 17h-4.800L12 10.500 10.300 21H5.500Z", hex, `<path d="M7 6.500h10" stroke="${dark}"/>`));
    case "cargo": return uiSvg(shirt("M7 4h10l1.500 17h-4.800L12 10.500 10.300 21H5.500Z", hex, `<path d="M7 6.500h10" stroke="${dark}"/><rect x="5.800" y="11" width="3.200" height="3.600" rx="0.6" fill="${hex}" stroke="${dark}"/><rect x="15" y="11" width="3.200" height="3.600" rx="0.6" fill="${hex}" stroke="${dark}"/>`));
    case "shorts": return uiSvg(shirt("M7 5h10l1.600 10H13l-1-4.500L11 15H5.400Z", hex, `<path d="M7 7h10" stroke="${dark}"/>`));
    case "skirt": return uiSvg(shirt("M8.500 5h7L20.500 18.500H3.500Z", hex, `<path d="M8.500 7h7" stroke="${dark}"/>`));
    case "longskirt": return uiSvg(shirt("M8.500 4h7L21 21H3Z", hex, `<path d="M8.500 6h7M10 6l-2.500 15M14 6l2.500 15" fill="none" stroke="${dark}" stroke-width="1"/>`));
    default: return uiSvg(shirt("M7.500 10h9l1.500 11h-4.600L12 14.500 10.600 21H6Z", hex, `<path d="M8.500 10V4.500M15.500 10V4.500" stroke="${dark}" stroke-width="1.600"/><rect x="8.500" y="7" width="7" height="4" rx="1" fill="${hex}" stroke="${dark}"/>`));
  }
}

/** A plain face with the chosen extra on it. */
function faceIcon(id, skinHex, hairHex) {
  const hairDark = shade(hairHex, 0.6);
  const base = `<circle cx="12" cy="12" r="8.200" fill="${skinHex}" stroke="${edge}"/>`;
  const eyes = `<circle cx="9" cy="10.500" r="0.9" fill="${edge}"/><circle cx="15" cy="10.500" r="0.9" fill="${edge}"/>`;
  const mouth = `<path d="M10 15.500q2 1.400 4 0" fill="none" stroke="${edge}" stroke-width="1.100"/>`;
  const extra = {
    none: "",
    freckles: `<g fill="#9a5a38"><circle cx="8.300" cy="13" r="0.55"/><circle cx="9.800" cy="13.600" r="0.55"/><circle cx="7.600" cy="14.100" r="0.55"/><circle cx="15.700" cy="13" r="0.55"/><circle cx="14.200" cy="13.600" r="0.55"/><circle cx="16.400" cy="14.100" r="0.55"/></g>`,
    rosy: `<ellipse cx="7.200" cy="13.600" rx="2" ry="1.300" fill="#e8708a" opacity="0.7"/><ellipse cx="16.800" cy="13.600" rx="2" ry="1.300" fill="#e8708a" opacity="0.7"/>`,
    glasses: `<g fill="none" stroke="#4a3426" stroke-width="1.100"><circle cx="9" cy="10.500" r="2.800"/><circle cx="15" cy="10.500" r="2.800"/><path d="M11.800 10.300h.4M3.900 9.800 6.200 10.200M20.100 9.800l-2.300.4"/></g>`,
    stubble: `<path d="M4.200 13.500c1 5.500 4.500 7 7.800 7s6.800-1.500 7.800-7c-2 1.600-4 2-7.800 2s-5.800-.4-7.800-2Z" fill="${hairHex}" opacity="0.5"/>`,
    moustache: `<path d="M12 13.200c-1.500-1.300-3.600-1.200-4.400.200 1.300.9 3.100.5 4.400-.2Zm0 0c1.500-1.300 3.600-1.200 4.400.2-1.300.9-3.100.5-4.400-.2Z" fill="${hairHex}" stroke="${hairDark}" stroke-width="0.8"/>`,
    beard: `<path d="M3.800 12c.6 2 .3 5 2.400 7.300 1.400 1.500 3.200 2.200 5.800 2.200s4.400-.7 5.800-2.200c2.100-2.300 1.800-5.300 2.400-7.300-.6 2.100-2.300 3.200-4 3.200-.9-1.500-2.900-2-4.200-2s-3.300.5-4.200 2c-1.700 0-3.400-1.100-4-3.200Z" fill="${hairHex}" stroke="${hairDark}"/>`,
  };
  const noMouth = id === "beard" || id === "moustache";
  return uiSvg(`${base}${eyes}${id === "beard" ? "" : mouth}${extra[id] ?? ""}${noMouth && id === "beard" ? `<path d="M10 15.800q2 1 4 0" fill="none" stroke="${edge}" stroke-width="1"/>` : ""}`);
}

const STRAW = "#e3c57c";

function hatIcon(id, hex) {
  const line = shade(hex, 0.55);
  switch (id) {
    case "none":
      return uiSvg(`<circle cx="12" cy="12" r="7.600" fill="none" stroke="#a08868" stroke-width="2"/><path d="M6.600 17.400 17.400 6.600" stroke="#a08868" stroke-width="2"/>`);
    case "straw":
      return uiSvg(`<ellipse cx="12" cy="15" rx="10" ry="3.200" fill="${STRAW}" stroke="${shade(STRAW, 0.6)}"/><path d="M6.500 14.500C6.500 7 17.500 7 17.500 14.500c-3 1.200-8 1.200-11 0Z" fill="${STRAW}" stroke="${shade(STRAW, 0.6)}"/><path d="M6.600 12.800c3.400 1.200 7.400 1.200 10.800 0" fill="none" stroke="${hex}" stroke-width="2"/>`);
    case "cap":
      return uiSvg(`<path d="M4 15c0-5 3.500-8 8-8s8 3 8 8c-3-1-6-1-8-.2C10 14 7 14 4 15Z" fill="${hex}" stroke="${line}"/><path d="M12.500 14.800c3-1 6.500-1 9.500.6-.6 1.300-1.600 1.800-3 1.700-2.500-.4-4.500-.8-6.500-2.300Z" fill="${shade(hex, 0.8)}" stroke="${line}"/><circle cx="12" cy="7.300" r="1" fill="${line}"/>`);
    case "beanie":
      return uiSvg(`<path d="M5.500 15C5.500 8 8 5.600 12 5.600S18.500 8 18.500 15Z" fill="${hex}" stroke="${line}"/><rect x="4.800" y="14" width="14.400" height="4.400" rx="1.800" fill="${shade(hex, 1.2)}" stroke="${line}"/><circle cx="12" cy="4.600" r="2" fill="${shade(hex, 1.2)}" stroke="${line}"/>`);
    case "bucket":
      return uiSvg(`<path d="M7 14 7.800 6.500h8.400L17 14Z" fill="${hex}" stroke="${line}"/><path d="M2.800 17.500c1.500-2.200 3.200-3.500 4.200-3.500h10c1 0 2.700 1.300 4.200 3.500-5 2.200-13.400 2.200-18.400 0Z" fill="${shade(hex, 1.12)}" stroke="${line}"/>`);
    default: // souwester
      return uiSvg(`<path d="M5.500 14C5.500 7 8.500 5.500 12 5.500s6.500 1.500 6.500 8.500c.6 2 1.800 4.200 2.800 6-3-1-5-1.800-9.300-1.800S6.200 19 3.200 20c1-1.800 2.200-4 2.300-6Z" fill="${hex}" stroke="${line}"/><path d="M5.600 13.500c4 1.400 8.800 1.400 12.800 0" fill="none" stroke="${shade(hex, 0.8)}" stroke-width="1.400"/>`);
  }
}

export const TAB_ICONS = {
  body: uiSvg(`<circle cx="12" cy="8" r="4.200" fill="#f0c9a4" stroke="${edge}"/><path d="M4.500 21c0-4.800 3.400-7.200 7.500-7.200s7.500 2.400 7.500 7.200Z" fill="#9fc3d8" stroke="${edge}"/>`),
  hair: hairIcon("short", "#b9823f", "#f0c9a4"),
  clothes: topIcon("tee", "#6f9a5a", "#f0c9a4"),
  hat: hatIcon("straw", "#c9533f"),
};

/** The inner HTML of an option button of an icon row; null for rows that show a swatch instead. */
export function styleIcon(key, id, look) {
  const skin = pick(SKINS, look.skin).color;
  if (key === "hair") return hairIcon(id, pick(HAIR_COLORS, look.hairColor).color, skin);
  if (key === "top") return topIcon(id, pick(TOP_COLORS, look.topColor).color, skin);
  if (key === "bottom") return bottomIcon(id, pick(BOTTOM_COLORS, look.bottomColor).color);
  if (key === "face") return faceIcon(id, skin, pick(HAIR_COLORS, look.hairColor).color);
  if (key === "hat") return hatIcon(id, pick(HAT_COLORS, look.hatColor).color);
  return null;
}

/** The sign of a body. */
export const bodyIcon = id => SIGNS[id === "guy" ? "guy" : "girl"];
