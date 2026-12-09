// Little SVG icons for the character creator's option buttons, drawn in the colours of the current look so a button shows
// what it would give you: a hair icon in your hair colour, a shirt in your top colour, and so on.
import { uiSvg } from "./icons.js";
import { pick, SKINS, HAIR_COLORS, TOP_COLORS, BOTTOM_COLORS } from "../game/look.js";

const edge = "#5b4030";
const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  const c = s => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * k)));
  return `#${[16, 8, 0].map(s => c(s).toString(16).padStart(2, "0")).join("")}`;
};

export const CREATOR_ICONS = {
  dice: uiSvg(`<rect x="4" y="4" width="16" height="16" rx="4" fill="#fff4d8" stroke="#775235"/><circle cx="9" cy="9" r="1.3" fill="#775235"/><circle cx="15" cy="9" r="1.3" fill="#775235"/><circle cx="12" cy="12" r="1.3" fill="#775235"/><circle cx="9" cy="15" r="1.3" fill="#775235"/><circle cx="15" cy="15" r="1.3" fill="#775235"/>`),
  left: uiSvg(`<path d="m14.500 5-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.200"/>`),
  right: uiSvg(`<path d="m9.500 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.200"/>`),
  mirror: uiSvg(`<ellipse cx="12" cy="11" rx="6" ry="8" fill="#cfe3e1" stroke="#775235" stroke-width="2"/><path d="M9 7.500c1-1 2-1.500 3.200-1.500" fill="none" stroke="#fff" stroke-width="1.400"/><path d="M12 19v3M8.500 22h7" stroke="#775235" stroke-width="1.600"/>`),
};

/** A head with a hair shape on it, for the hair row (and the two bodies). */
function hairIcon(style, hairHex, skinHex) {
  const hair = `fill="${hairHex}" stroke="${shade(hairHex, 0.55)}"`;
  const head = `<circle cx="12" cy="13" r="6.2" fill="${skinHex}" stroke="${edge}"/>`;
  const eyes = `<circle cx="9.800" cy="13.500" r="0.8" fill="${edge}"/><circle cx="14.200" cy="13.500" r="0.8" fill="${edge}"/>`;
  const caps = {
    short: `<path d="M5.700 12.500C5 6.500 8.800 3.800 12 3.800s7 2.700 6.300 8.700C16.800 10 15 9.500 12 9.500S7.200 10 5.700 12.500Z" ${hair}/>`,
    side: `<path d="M5.700 12.500C5 6.500 8.800 3.800 12 3.800c4 0 6.800 2.700 6.300 8.700-1.500-3.200-6.200-2-12.600 0Z" ${hair}/><path d="M9 6.500c2-.8 4-.4 5.500.8" fill="none" stroke="${shade(hairHex, 1.25)}" stroke-width="1.100"/>`,
    tousled: `<path d="M5.700 12.500 5.200 7.500 8 8.500 9 3.500l3 3.500 3-3.500 1 5 2.800-1-.5 5c-2-3-10-3-12.600 0Z" ${hair}/>`,
    curly: `<g ${hair}><circle cx="7.500" cy="9" r="2.600"/><circle cx="12" cy="6.500" r="2.800"/><circle cx="16.500" cy="9" r="2.600"/><circle cx="5.800" cy="13" r="2.200"/><circle cx="18.200" cy="13" r="2.200"/><circle cx="9.800" cy="8.200" r="2.200"/><circle cx="14.300" cy="8.200" r="2.200"/></g>`,
    bob: `<path d="M5 19.500V11C5 6 8.500 3.800 12 3.800S19 6 19 11v8.500h-3.200V11c-2-1.800-5.600-1.800-7.600 0v8.500Z" ${hair}/>`,
    long: `<path d="M4.600 22V11C4.600 6 8.300 3.600 12 3.600s7.400 2.400 7.400 7.400v11h-3.600V11.400c-2-1.800-5.600-1.800-7.600 0V22Z" ${hair}/>`,
    ponytail: `<path d="M5.700 12.500C5 6.500 8.800 3.800 12 3.800s7 2.700 6.300 8.700C16.800 10 15 9.500 12 9.500S7.200 10 5.700 12.500Z" ${hair}/><path d="M18.500 8c3 .5 4 4 2 8.500-1-1-1.500-3-1.200-5Z" ${hair}/>`,
    bun: `<path d="M5.700 12.500C5 6.500 8.800 3.800 12 3.800s7 2.700 6.300 8.700C16.800 10 15 9.500 12 9.500S7.200 10 5.700 12.500Z" ${hair}/><circle cx="12" cy="3.200" r="2.600" ${hair}/>`,
  };
  const behind = style === "bob" || style === "long" ? caps[style] : "";
  const over = style === "bob" || style === "long" ? "" : caps[style];
  return uiSvg(`${behind}${head}${eyes}${over}`);
}

const shirt = (body, fill, extra = "") => `<path d="${body}" fill="${fill}" stroke="${shade(fill, 0.55)}"/>${extra}`;

function topIcon(style, hex, skinHex) {
  const dark = shade(hex, 0.78);
  switch (style) {
    case "tee":
      return uiSvg(shirt("M8.500 4 4 7l2 3.500 2-1V20h8V9.500l2 1L20 7l-4.500-3C15 6 9 6 8.500 4Z", hex, `<path d="M9.500 4.600c1.500 1.800 3.500 1.800 5 0" fill="${skinHex}" stroke="${shade(hex, 0.55)}"/>`));
    case "sweater":
      return uiSvg(shirt("M8.500 4 3.500 15l3 1.500L8.500 11.500V20h7v-8.500l2 5 3-1.500L15.500 4C15 6 9 6 8.500 4Z", hex, `<path d="M8.500 18.500h7M3.700 15.200l2.700 1.300" stroke="${dark}" stroke-width="2"/>`));
    case "vest":
      return uiSvg(shirt("M8.500 4 3.500 15l3 1.500L8.500 11.500V20h7v-8.500l2 5 3-1.500L15.500 4C15 6 9 6 8.500 4Z", "#f4ead2", `<path d="M8.500 4.200 8 20h4l-.2-10L9.500 5.500Zm7 0L16 20h-4l.2-10 2.300-4.500Z" fill="${hex}" stroke="${shade(hex, 0.55)}"/>`));
    case "hoodie":
      return uiSvg(shirt("M8.500 5 3.500 15l3 1.500L8.500 11.500V20h7v-8.500l2 5 3-1.500L15.500 5Z", hex, `<path d="M8.800 5.200c.5 3 6 3 6.400 0 .3-2.200-.5-3.200-3.200-3.200S8.400 3 8.800 5.200Z" fill="${dark}" stroke="${shade(hex, 0.55)}"/><path d="M9 15.500h6l.8 3H8.200Z" fill="${dark}"/>`));
    default: // smock
      return uiSvg(shirt("M8.500 4 3.500 13.500l3 1.500L8 12.500 6.500 21h11L16 12.500l1.500 2.500 3-1.500L15.500 4C15 6 9 6 8.500 4Z", hex, `<path d="M7 13.500c3 1 7 1 10 0" fill="none" stroke="#f2e6c9" stroke-width="1.500"/><path d="M8.500 4.200c1.800 1.800 5.200 1.800 7 0" fill="${dark}" stroke="${shade(hex, 0.55)}"/>`));
  }
}

function bottomIcon(style, hex) {
  const dark = shade(hex, 0.55);
  switch (style) {
    case "trousers": return uiSvg(shirt("M7 4h10l1.500 17h-4.800L12 10.500 10.300 21H5.500Z", hex, `<path d="M7 6.500h10" stroke="${dark}"/>`));
    case "shorts": return uiSvg(shirt("M7 5h10l1.600 10H13l-1-4.500L11 15H5.400Z", hex, `<path d="M7 7h10" stroke="${dark}"/>`));
    case "skirt": return uiSvg(shirt("M8.500 5h7L20.500 18.500H3.500Z", hex, `<path d="M8.500 7h7" stroke="${dark}"/>`));
    default: return uiSvg(shirt("M7.500 10h9l1.500 11h-4.600L12 14.500 10.600 21H6Z", hex, `<path d="M8.500 10V4.500M15.500 10V4.500" stroke="${dark}" stroke-width="1.600"/><rect x="8.500" y="7" width="7" height="4" rx="1" fill="${hex}" stroke="${dark}"/>`));
  }
}

/** The inner HTML of an option button of a style row; null for rows that show a swatch or a word instead. */
export function styleIcon(key, id, look) {
  const skin = pick(SKINS, look.skin).color;
  if (key === "hair") return hairIcon(id, pick(HAIR_COLORS, look.hairColor).color, skin);
  if (key === "top") return topIcon(id, pick(TOP_COLORS, look.topColor).color, skin);
  if (key === "bottom") return bottomIcon(id, pick(BOTTOM_COLORS, look.bottomColor).color);
  return null;
}

/** Icons of the two bodies. */
export function bodyIcon(id, look) {
  return hairIcon(id === "guy" ? "short" : "long", pick(HAIR_COLORS, look.hairColor).color, pick(SKINS, look.skin).color);
}
