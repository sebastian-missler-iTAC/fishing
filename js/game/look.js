// The hero's look: a curated, palette-based set of options (no free colour picker). `state.look` holds one id per row;
// the 3D builder (render/models/hero.js) and the character creator (ui/creator.js) both read these tables.
// Plain data, no DOM or Three.js.

export const BODIES = [
  { id: "girl", name: "Girl" },
  { id: "guy", name: "Guy" },
];

export const HAIR_STYLES = [
  { id: "short", name: "Short" },
  { id: "side", name: "Side part" },
  { id: "tousled", name: "Tousled" },
  { id: "curly", name: "Curly" },
  { id: "bob", name: "Bob" },
  { id: "long", name: "Long" },
  { id: "ponytail", name: "Ponytail" },
  { id: "bun", name: "Bun" },
];

export const HAIR_COLORS = [
  { id: "blond", name: "Blond", color: "#e2b95f" },
  { id: "lightBrown", name: "Light brown", color: "#9c6b3e" },
  { id: "darkBrown", name: "Dark brown", color: "#58392a" },
  { id: "black", name: "Black", color: "#2b2522" },
  { id: "ginger", name: "Ginger", color: "#c5592b" },
  { id: "silver", name: "Silver", color: "#d9d6cf" },
  { id: "teal", name: "Teal", color: "#3e9c9a" },
  { id: "pink", name: "Pink", color: "#e58aa8" },
];

export const SKINS = [
  { id: "fair", name: "Fair", color: "#f2cfb0", blush: "#e8a08e" },
  { id: "light", name: "Light", color: "#e8b790", blush: "#d98a75" },
  { id: "tan", name: "Tan", color: "#c98f64", blush: "#b8664f" },
  { id: "brown", name: "Brown", color: "#9a6644", blush: "#8a4a3c" },
  { id: "deep", name: "Deep", color: "#6b4330", blush: "#7a3e34" },
];

export const TOP_STYLES = [
  { id: "tee", name: "T-shirt" },
  { id: "sweater", name: "Sweater" },
  { id: "vest", name: "Vest" },
  { id: "hoodie", name: "Hoodie" },
  { id: "smock", name: "Fisher's smock" },
];

export const TOP_COLORS = [
  { id: "sea", name: "Sea blue", color: "#4a82b5" },
  { id: "leaf", name: "Leaf green", color: "#6f9a5a" },
  { id: "sun", name: "Sunny yellow", color: "#e3b341" },
  { id: "tomato", name: "Tomato", color: "#c9533f" },
  { id: "coral", name: "Coral", color: "#e2835f" },
  { id: "plum", name: "Plum", color: "#8a5a86" },
  { id: "cream", name: "Cream", color: "#efe3c8" },
  { id: "slate", name: "Slate", color: "#4d5863" },
];

export const BOTTOM_STYLES = [
  { id: "trousers", name: "Trousers" },
  { id: "shorts", name: "Shorts" },
  { id: "skirt", name: "Skirt" },
  { id: "overalls", name: "Overalls" },
];

export const BOTTOM_COLORS = [
  { id: "denim", name: "Denim", color: "#4d6a8f" },
  { id: "khaki", name: "Khaki", color: "#b99b69" },
  { id: "brown", name: "Brown", color: "#6d4b34" },
  { id: "charcoal", name: "Charcoal", color: "#3b3f47" },
  { id: "olive", name: "Olive", color: "#6c7a4a" },
  { id: "sand", name: "Sand", color: "#e0d2b2" },
  { id: "wine", name: "Wine", color: "#8a4256" },
  { id: "pine", name: "Pine", color: "#2f6a64" },
];

export const SHOE_COLORS = [
  { id: "leather", name: "Leather", color: "#6a4630" },
  { id: "black", name: "Black", color: "#2f2a27" },
  { id: "white", name: "White", color: "#ece6d8" },
  { id: "red", name: "Red", color: "#b5483a" },
  { id: "navy", name: "Navy", color: "#34476b" },
];

/** The option rows of the creator, in display order. `key` is the field of the look; `list` its table. */
export const LOOK_ROWS = [
  { key: "hero", label: "Body", list: BODIES },
  { key: "hair", label: "Hair", list: HAIR_STYLES },
  { key: "hairColor", label: "Hair colour", list: HAIR_COLORS },
  { key: "skin", label: "Skin", list: SKINS },
  { key: "top", label: "Top", list: TOP_STYLES },
  { key: "topColor", label: "Top colour", list: TOP_COLORS },
  { key: "bottom", label: "Bottoms", list: BOTTOM_STYLES },
  { key: "bottomColor", label: "Bottoms colour", list: BOTTOM_COLORS },
  { key: "shoes", label: "Shoes", list: SHOE_COLORS },
];

export const LOOK_KEYS = LOOK_ROWS.map(r => r.key);

/** Normal girl and normal guy, both blond, in everyday clothes. */
const DEFAULTS = {
  girl: { hero: "girl", hair: "long", hairColor: "blond", skin: "light", top: "tee", topColor: "coral", bottom: "skirt", bottomColor: "denim", shoes: "leather" },
  guy: { hero: "guy", hair: "short", hairColor: "blond", skin: "light", top: "sweater", topColor: "sea", bottom: "trousers", bottomColor: "brown", shoes: "leather" },
};

export const defaultLook = hero => ({ ...DEFAULTS[hero === "guy" ? "guy" : "girl"] });

const valid = (list, id) => list.some(o => o.id === id);

/** A complete, valid look from anything: unknown or missing ids fall back to the default of the body (`fallbackHero` when the body is missing too). Never throws. */
export function sanitizeLook(raw, fallbackHero = "girl") {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const hero = src.hero === "guy" || src.hero === "girl" ? src.hero : fallbackHero === "guy" ? "guy" : "girl";
  const look = defaultLook(hero);
  for (const { key, list } of LOOK_ROWS) if (key !== "hero" && valid(list, src[key])) look[key] = src[key];
  return look;
}

/** Table lookup by id (the first entry when unknown), for the renderers. */
export const pick = (list, id) => list.find(o => o.id === id) ?? list[0];

/** A random look. `random` is any () => [0, 1) (Math.random in the UI). Keeps the body when `hero` is given. */
export function randomLook(random = Math.random, hero = null) {
  const choose = list => list[Math.floor(random() * list.length) % list.length].id;
  const look = {};
  for (const { key, list } of LOOK_ROWS) look[key] = key === "hero" && hero ? hero : choose(list);
  return look;
}

export const sameLook = (a, b) => LOOK_KEYS.every(k => a?.[k] === b?.[k]);

/** One string per distinct look, to tell when the rig has to be rebuilt. */
export const lookKey = look => LOOK_KEYS.map(k => look?.[k]).join("|");
