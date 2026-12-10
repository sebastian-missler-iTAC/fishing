import { uiSvg } from "./icons.js";
import { pick, SKINS, HAIR_COLORS, TOP_COLORS, BOTTOM_COLORS, SHOE_COLORS, HAT_COLORS } from "../game/look.js";

const edge = "#5b4030";
const shade = (hex, factor) => {
  const value = Number.parseInt(hex.slice(1), 16);
  const channel = shift => Math.min(255, Math.round(((value >> shift) & 255) * factor)).toString(16).padStart(2, "0");
  return `#${[16, 8, 0].map(channel).join("")}`;
};
const line = path => uiSvg(`<path d="${path}" fill="none" stroke="currentColor"/>`);

export const CREATOR_ICONS = {
  dice: uiSvg('<rect x="4" y="4" width="16" height="16" rx="4" fill="none" stroke="currentColor"/><path d="M8 8h.1m7.9 0h.1m-4.1 4h.1m-4.1 4h.1m7.9 0h.1" stroke="currentColor" stroke-width="2.1"/>'),
  left: line("m14.5 5-7 7 7 7"),
  right: line("m9.5 5 7 7-7 7"),
  spin: line("M19 11a7 7 0 1 1-3-5l3 2m0-5v5h-5"),
  download: line("M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4"),
  idle: line("M12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm-4 10v-2l2-2h4l2 2v2m-4-4v7m0-1-3 5m3-5 3 5"),
  walk: line("M13 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm-6 10 4-4 4 2 3 1m-7-3-1 6-4 5m4-5 5 1 3 4"),
  wave: line("M12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM6 5l1 5 3 2h4l3 5m-5-5v4m0-1-3 5m3-5 3 5"),
};

const SIGNS = {
  guy: uiSvg('<g fill="none" stroke="#386398" stroke-width="2.2"><circle cx="10" cy="14" r="5.6"/><path d="m14 10 6.5-6.5M15 3.5h5.5V9"/></g>'),
  girl: uiSvg('<g fill="none" stroke="#af4962" stroke-width="2.2"><circle cx="12" cy="8.8" r="5.6"/><path d="M12 14.4V22m-3.4-3.4h6.8"/></g>'),
};

export const bodyIcon = id => SIGNS[id];

const path = (d, color, stroke = shade(color, .55)) => `<path d="${d}" fill="${color}" stroke="${stroke}"/>`;
const detail = (d, color) => `<path d="${d}" fill="none" stroke="${color}"/>`;
const cap = "M5.5 13C4 7 7.5 3.5 12 3.5S20 7 18.5 13c-2-2.8-4.2-2-6.5-4.4-2 2.4-4.5 1.5-6.5 4.4Z";
const HAIR = {
  bob: "M5 19C2 8 6 3.3 12 3.3S22 8 19 19l-3.2-.3 1.6-7.9C13 11.6 9.5 9.3 9 8.3l-1 3.4.4 7Z",
  braids: cap + "M6 11l-2 3 1 2-1.6 2 .8 2.5L7 18l-.6-2 1.4-2.6Zm12 0 2 3-1 2 1.6 2-.8 2.5L17 18l.6-2-1.4-2.6Z",
  bun: cap + "M8.8 4.2C6 1 9.5.4 12 .4S18 1 15.2 4.2Z",
  ponytail: cap + "M16.5 6.7c4.6-.7 5.2 3 4.2 6.5s1.2 4.7 1.2 6.9c-4-.7-5-3.6-4.5-7.5Z",
  quiff: "M5 13C3.6 8.4 7 7.3 9 5l6.5-2.8-.6 2.6 4.4-.8c2.4 3.6 1.5 7-.6 9l-2.1-3.3c-3 1.6-5.3-.1-7.5-1.1Z",
  crop: "M5.5 13C4 8.6 7.5 5 12 5S20 8.6 18.5 13c-2.2-2.8-4.6-2.4-6.5-2.4s-4.3-.4-6.5 2.4Z",
  curls: "M5 14C2.5 14 2 11 4.3 9c-1.1-2.7.7-4.4 3-4.3 1.1-2.8 4-2.9 5.3-1.3 2.1-1.1 4.5-.3 5.3 1.8 3.3.8 4.2 3.5 2.8 5.3.9 2.2-1 4-2.5 3.4-1.6-3.3-4.4-1.3-6.4-4-1.8 2.5-5.7.3-6.8 4.1Z",
  shag: "m3.3 18.4 1.5-4.3L3 12l2.2-1.7L4 8.7l4.3-.6.7-3.2 3.2 1.1L15 3l1.5 3.1L21 7l-1.3 2.5 2 2-2.3 2.1 1.3 3.9-3.6-2.7-1-4.2-3.9 2.3-3.7-1.4-1.6 4.2Z",
};

function hairIcon(id, hair, skin) {
  return uiSvg(`<circle cx="12" cy="13" r="6.2" fill="${skin}" stroke="${edge}"/>
    <path d="M9.8 13.5h.1m4.2 0h.1" stroke="${edge}" stroke-width="1.7"/>${path(HAIR[id], hair)}`);
}

const longSleeve = "M8.5 4 3.5 15 6.5 16.5l2-5V20h7v-8.5l2 5 3-1.5-5-11c-.5 2-6.5 2-7 0Z";
const shortSleeve = "M8.5 4 4 7l2 3.5 2-1V20h8V9.5l2 1L20 7l-4.5-3c-.5 2-6.5 2-7 0Z";
function topIcon(id, color) {
  const dark = shade(color, .65);
  const cream = "#f4ead2";
  const designs = {
    sweater: path(longSleeve, color) + detail("M8.8 10.5q3.2 1.1 6.4 0m-6.4 2q3.2 1.1 6.4 0M9 18.4h6", shade(color, .85)),
    hoodie: path(longSleeve, color) + path("M8.4 4.4c1.2 3.2 6 3.2 7.2 0l1 1.3c-1.5 4.3-7.5 4.3-9.2 0Z", shade(color, .8)) + detail("M10.6 8.2v3m2.8-3v3M9 14.6h6l.6 3.4H8.4Z", shade(color, .6)),
    blouse: path("M8.5 4 4 6l-1 5 3.2 1.2L8 9.8 7 20h10l-1-10.2 1.8 2.4L21 11l-1-5-4.5-2c-.5 2-6.5 2-7 0Z", color)
      + path("M8.7 6.1 12 9.5 15.3 6l-2.2-.4L12 7l-1.1-1.4Z", cream),
    dress: path("M9.2 3.5 7.5 8 9 11.5 4.5 21h15L15 11.5 16.5 8l-1.7-4.5c-.8 2-4.8 2-5.6 0Z", color)
      + detail("M9 11.5q3 1 6 0M8 18.3l1.7-4.8m6.3 4.8-1.7-4.8", dark),
    tee: path(shortSleeve, color) + path("M13 9.7h2v2.8l-1 .6-1-.6Z", shade(color, 1.22)),
    jacket: path(longSleeve, color) + path("m9 4.7 3 4.3 3-4.3-1.4-.8L12 6l-1.6-2.1Z", shade(color, .82))
      + detail("M12 9v9m-3-3.8h1.1m3.8 0H15", cream),
    overalls: path(shortSleeve, color) + path("M8.6 4.8h1.6v3.7h3.6V4.8h1.6l.3 8.2H8.3Zm-.5 8.4h7.8l1.4 7.6h-3.8L12 16l-1.5 4.8H6.7Z", dark),
  };
  return uiSvg(designs[id]);
}

function bottomIcon(id, color) {
  const dark = shade(color, .6);
  const designs = {
    skirt: path("M8.5 5h7L20.5 19h-17Z", color) + detail("M8.5 7h7", dark),
    longskirt: path("M8.5 4h7L20.7 21H3.3Z", color) + detail("M8.5 6h7M10 7.2 7.7 19m6.3-11.8L16.3 19", dark),
    culottes: path("M7 5h10l3 13.5h-6.6L12 14l-1.4 4.5H4Z", color) + detail("M7 7h10m-5 2v4", dark),
    trousers: path("M7 4h10l1.5 17h-4.8L12 10.5 10.3 21H5.5Z", color) + detail("M7 6.5h10", dark),
    shorts: path("M7 5h10l1.6 10H13l-1-4.5L11 15H5.4Z", color) + detail("M7 7h10", dark),
    cargo: path("M7 4h10l2 17h-5.3L12 10.5 10.3 21H5Z", color)
      + path("M5.7 11h3.2v3.7H5.5Zm9.4 0h3.2l.2 3.7h-3.4Z", shade(color, .88)),
  };
  return uiSvg(designs[id]);
}

function faceIcon(id, skin, hair) {
  const base = `<circle cx="12" cy="12" r="8" fill="${skin}" stroke="${edge}"/>`;
  const eyes = detail(id === "sleepy" ? "M7.8 11.1q1.2.8 2.4 0m3.6 0q1.2.8 2.4 0" : "M9 10.6h.25m5.5 0H15", edge);
  const cheek = shade(skin, .8);
  const beard = shade(hair, .78);
  const features = {
    freckles: `<path d="M7.1 13.3h.1m1.3.7h.1m1.3-.9h.1m4 0h.1m1.3.9h.1m1.3-.7h.1" stroke="${cheek}" stroke-width="1.3"/>`,
    rosy: `<path d="M6.7 13h2.5m5.6 0h2.5" stroke="#bd605f" stroke-opacity=".65" stroke-width="2"/>`,
    glasses: `<g stroke="${edge}" fill="none"><circle cx="9" cy="10.6" r="2.4"/><circle cx="15" cy="10.6" r="2.4"/><path d="M11.4 10.5h1.2"/></g>`,
    beard: path("M5.2 13.3c2.1 1.7 4.3 1.8 6.8 1.8s4.7-.1 6.8-1.8c0 3-2.9 5.8-6.8 5.8S5.2 16.3 5.2 13.3Z", beard),
    stubble: `<path d="M7 16h.1m1.4 1.1h.1m1.4.6h.1m1.9.4h.1m2-.4h.1m1.4-.6h.1m1.4-1.1h.1" stroke="${beard}" stroke-width="1.2"/>`,
    moustache: path("M12 13.6c-1.4-1-3-.8-3.7.5 1.1.4 2.7.4 3.7-.2 1 .6 2.6.6 3.7.2-.7-1.3-2.3-1.5-3.7-.5Z", beard),
  };
  const mouth = id === "smile" ? path("M9.8 15h4.4c-.5 1.8-3.9 1.8-4.4 0Z", "#fff5db", edge)
    : detail(id === "sleepy" ? "M10.8 15.3h2.4" : "M10.3 15.4q1.7 1.2 3.4 0", edge);
  return uiSvg(base + eyes + (features[id] ?? "") + mouth);
}

function shoeIcon(id, color) {
  const trim = shade(color, .72);
  const designs = {
    boots: "M5 4h9v9l6 2 1 5H4Z",
    loafers: "M3 14c2-3 5-1 7-3s4-1 5 1l4 2c3 2 2 4 2 5H3Z",
    sneakers: "M3 11h5l3-4 3 5 5 2 2 3v3H3Z",
    deckBoots: "M6 3h8v9l5.5 2.4 1.5 4.8v1H4.4l-.2-3.8 1.2-4.3Z",
  };
  const decor = {
    boots: "M7 8h5m-5 3h5m-7 6h15",
    loafers: "M3.3 17h17m-11.3-4h5",
    sneakers: "M3.3 17h17m-12-5 2 1m.4.3 1.2.7",
    deckBoots: "M6 6h8m-8.4 3h8.4m-9.2 8h15.2",
  };
  return uiSvg(path(designs[id], color) + detail(decor[id], id === "sneakers" ? "#f4ead2" : trim));
}

function hatIcon(id, color) {
  const lineColor = shade(color, .69);
  const designs = {
    none: detail("M18.5 12a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0ZM7.4 16.6l9.2-9.2", edge),
    bucket: path("m7.5 13 1-6.5h7l1 6.5 3.5 4q-8 2.3-16 0Z", color) + detail("M7.5 13q4.5 1.1 9 0", lineColor),
    sunhat: path("M2.5 16.5Q6 10.8 12 12t9.5 4.5q-9.5 5.2-19 0Z", color)
      + path("M7.7 14q.3-7.3 4.3-7.3t4.3 7.3q-4.3 2.1-8.6 0Z", color) + detail("M7.8 13q4.2 1.4 8.4 0", lineColor),
    beanie: path("M5.5 15Q5.5 5.6 12 5.6t6.5 9.4ZM4.8 15h14.4v4H4.8Z", color)
      + detail("M8 13.5q0-4.4 2-6.7m5.8 6.7q0-4.4-2-6.7", lineColor),
    flatcap: path("M4 14.7Q5 7.1 12 7.1c4.8 0 6.7 3.3 6.8 7.3-5-.8-10 2.2-14.8.3Z", color)
      + path("M12 14.9q6.6-2.1 9 1.7-4.4 2.1-9-1.7Z", shade(color, .9)),
  };
  return uiSvg(designs[id]);
}

export function styleIcon(key, id, look) {
  if (key === "hair") return hairIcon(id, pick(HAIR_COLORS, look.hairColor).color, pick(SKINS, look.skin).color);
  if (key === "face") return faceIcon(id, pick(SKINS, look.skin).color, pick(HAIR_COLORS, look.hairColor).color);
  if (key === "top") return topIcon(id, pick(TOP_COLORS, look.topColor).color);
  if (key === "bottom") return bottomIcon(id, pick(BOTTOM_COLORS, look.bottomColor).color);
  if (key === "shoes") return shoeIcon(id, pick(SHOE_COLORS, look.shoeColor).color);
  if (key === "hat") return hatIcon(id, pick(HAT_COLORS, look.hatColor).color);
  return "";
}
