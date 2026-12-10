// The hero's look: a curated, palette-based set of options (no free colour picker). `state.look` holds one id per row;
// the 3D builder (render/models/hero.js) and the character creator (ui/creator.js) both read these tables.
// Plain data, no DOM or Three.js.
//
// An option carries `bodies` when it belongs to one body only (no `bodies` = unisex), `names` for a body-specific label and
// `swap` for what it turns into when the player switches to the other body.

export const BODIES = [
  { id: "girl", name: "Girl" },
  { id: "guy", name: "Guy" },
];

const G = ["girl"], B = ["guy"];

export const HAIR_STYLES = [
  { id: "crop", name: "Crop", bodies: B, swap: { girl: "pixie" } },
  { id: "short", name: "Short" },
  { id: "side", name: "Side part", bodies: B, swap: { girl: "bob" } },
  { id: "tousled", name: "Tousled" },
  { id: "curly", name: "Curly" },
  { id: "surfer", name: "Wavy mid-length", bodies: B, swap: { girl: "long" } },
  { id: "pixie", name: "Pixie", bodies: G, swap: { guy: "crop" } },
  { id: "bob", name: "Bob", bodies: G, swap: { guy: "side" } },
  { id: "long", name: "Long", bodies: G, swap: { guy: "surfer" } },
  { id: "braid", name: "Braid", bodies: G, swap: { guy: "ponytail" } },
  { id: "pigtails", name: "Pigtails", bodies: G, swap: { guy: "ponytail" } },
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

export const FACES = [
  { id: "none", name: "Plain" },
  { id: "freckles", name: "Freckles" },
  { id: "rosy", name: "Rosy cheeks", bodies: G, swap: { guy: "none" } },
  { id: "glasses", name: "Round glasses" },
  { id: "stubble", name: "Stubble", bodies: B, swap: { girl: "none" } },
  { id: "moustache", name: "Moustache", bodies: B, swap: { girl: "none" } },
  { id: "beard", name: "Beard", bodies: B, swap: { girl: "none" } },
];

export const TOP_STYLES = [
  { id: "tee", name: "T-shirt" },
  { id: "crop", name: "Cropped top", bodies: G, swap: { guy: "tee" } },
  { id: "blouse", name: "Blouse", bodies: G, swap: { guy: "henley" } },
  { id: "cardigan", name: "Cardigan", bodies: G, swap: { guy: "flannel" } },
  { id: "dress", name: "Sundress", bodies: G, swap: { guy: "tee" } },
  { id: "henley", name: "Henley", bodies: B, swap: { girl: "blouse" } },
  { id: "flannel", name: "Flannel shirt", bodies: B, swap: { girl: "cardigan" } },
  { id: "jacket", name: "Work jacket", bodies: B, swap: { girl: "cardigan" } },
  { id: "vest", name: "Vest", bodies: B, swap: { girl: "tee" } },
  { id: "sweater", name: "Sweater" },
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
  { id: "cargo", name: "Work trousers", bodies: B, swap: { girl: "trousers" } },
  { id: "shorts", name: "Shorts" },
  { id: "skirt", name: "Skirt", bodies: G, swap: { guy: "trousers" } },
  { id: "longskirt", name: "Long skirt", bodies: G, swap: { guy: "trousers" } },
  { id: "overalls", name: "Overalls", names: { girl: "Dungarees" } },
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

export const HATS = [
  { id: "none", name: "No hat" },
  { id: "straw", name: "Straw sun hat" },
  { id: "cap", name: "Flat cap" },
  { id: "beanie", name: "Beanie" },
  { id: "bucket", name: "Bucket hat" },
  { id: "souwester", name: "Sou'wester" },
];

export const HAT_COLORS = [
  { id: "cream", name: "Cream", color: "#efe3c8" },
  { id: "sea", name: "Sea blue", color: "#4a82b5" },
  { id: "leaf", name: "Leaf green", color: "#6f9a5a" },
  { id: "sun", name: "Sunny yellow", color: "#e3b341" },
  { id: "tomato", name: "Tomato", color: "#c9533f" },
  { id: "plum", name: "Plum", color: "#8a5a86" },
  { id: "brown", name: "Brown", color: "#7a5640" },
  { id: "slate", name: "Slate", color: "#4d5863" },
];

/** The option rows of the creator, in display order. `key` is the field of the look, `list` its table, `tab` the creator section. */
export const LOOK_ROWS = [
  { key: "hero", label: "Body", list: BODIES, tab: "body" },
  { key: "skin", label: "Skin", list: SKINS, tab: "body" },
  { key: "face", label: "Face", list: FACES, tab: "body" },
  { key: "hair", label: "Hair", list: HAIR_STYLES, tab: "hair" },
  { key: "hairColor", label: "Hair colour", list: HAIR_COLORS, tab: "hair" },
  { key: "top", label: "Top", list: TOP_STYLES, tab: "clothes" },
  { key: "topColor", label: "Top colour", list: TOP_COLORS, tab: "clothes" },
  { key: "bottom", label: "Bottom", list: BOTTOM_STYLES, tab: "clothes" },
  { key: "bottomColor", label: "Bottom colour", list: BOTTOM_COLORS, tab: "clothes" },
  { key: "shoes", label: "Shoes", list: SHOE_COLORS, tab: "clothes" },
  { key: "hat", label: "Hat", list: HATS, tab: "hat" },
  { key: "hatColor", label: "Hat colour", list: HAT_COLORS, tab: "hat" },
];

export const LOOK_KEYS = LOOK_ROWS.map(r => r.key);

/** Normal girl and normal guy, both blond, in everyday clothes, no hat. */
const DEFAULTS = {
  girl: { hero: "girl", hair: "long", hairColor: "blond", skin: "light", face: "none", top: "blouse", topColor: "coral", bottom: "skirt", bottomColor: "denim", shoes: "leather", hat: "none", hatColor: "cream" },
  guy: { hero: "guy", hair: "short", hairColor: "blond", skin: "light", face: "none", top: "sweater", topColor: "sea", bottom: "trousers", bottomColor: "brown", shoes: "leather", hat: "none", hatColor: "brown" },
};

export const defaultLook = hero => ({ ...DEFAULTS[hero === "guy" ? "guy" : "girl"] });

const valid = (list, id) => list.some(o => o.id === id);

/** A complete, valid look from anything: unknown or missing ids fall back to the default of the body (`fallbackHero` when the body is missing too). Every known id is kept, so an old save keeps its look. Never throws. */
export function sanitizeLook(raw, fallbackHero = "girl") {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const hero = src.hero === "guy" || src.hero === "girl" ? src.hero : fallbackHero === "guy" ? "guy" : "girl";
  const look = defaultLook(hero);
  for (const { key, list } of LOOK_ROWS) if (key !== "hero" && valid(list, src[key])) look[key] = src[key];
  return look;
}

/** The options of a table that the creator offers a body: the unisex ones and that body's own. */
export const optionsFor = (list, hero) => list.filter(o => !o.bodies || o.bodies.includes(hero));
export const optionName = (option, hero) => option.names?.[hero] ?? option.name;

/** The look turned into one of `hero`: ids that only fit the other body become their `swap` (or the body's default); colours stay. */
export function fitLook(look, hero) {
  const out = { ...sanitizeLook(look, hero), hero };
  const base = defaultLook(hero);
  for (const { key, list } of LOOK_ROWS) {
    if (key === "hero") continue;
    const option = list.find(o => o.id === out[key]);
    if (option?.bodies && !option.bodies.includes(hero)) out[key] = option.swap?.[hero] ?? base[key];
  }
  return out;
}

/** Table lookup by id (the first entry when unknown), for the renderers. */
export const pick = (list, id) => list.find(o => o.id === id) ?? list[0];

/** A random look that fits its body (`hero` when given, else a random one). `random` is any () => [0, 1) (Math.random in the UI). Hats and face extras are often left out. */
export function randomLook(random = Math.random, hero = null) {
  const body = hero ?? (random() < 0.5 ? "girl" : "guy");
  const choose = list => list[Math.floor(random() * list.length) % list.length].id;
  const look = { hero: body };
  for (const { key, list } of LOOK_ROWS) {
    if (key === "hero") continue;
    if ((key === "hat" || key === "face") && random() < (key === "hat" ? 0.6 : 0.5)) { look[key] = "none"; continue; }
    look[key] = choose(optionsFor(list, body));
  }
  return look;
}

export const sameLook = (a, b) => LOOK_KEYS.every(k => a?.[k] === b?.[k]);

/** One string per distinct look, to tell when the rig has to be rebuilt. */
export const lookKey = look => LOOK_KEYS.map(k => look?.[k]).join("|");
