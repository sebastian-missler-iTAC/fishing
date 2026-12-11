// Saved looks store catalogue IDs. Resolved model looks contain hex colours.

export const BODIES = [
  { id: "girl", name: "Girl" },
  { id: "guy", name: "Guy" },
];

function styles(girl, guy) {
  return [girl, guy].flatMap((options, i) => options.map(([id, name], index) => {
    const body = i ? "guy" : "girl";
    const other = i ? "girl" : "guy";
    const counterpart = (i ? girl : guy)[index]?.[0] ?? (i ? girl : guy)[0][0];
    return { id, name, bodies: [body], swap: { [other]: counterpart } };
  }));
}

// An option without `bodies` is offered to both bodies and keeps its id when the body is switched.
export const HAIR_STYLES = [
  ...styles([["bob", "Side-swept bob"], ["braids", "Twin braids"]], [["quiff", "Tide quiff"], ["shag", "Windblown shag"]]),
  { id: "bun", name: "High bun" }, { id: "ponytail", name: "Ponytail" },
  { id: "crop", name: "Close crop" }, { id: "curls", name: "Cloud curls" },
];

export const HAIR_COLORS = [
  { id: "blond", name: "Honey blond", color: "#e2b95f" },
  { id: "sandy", name: "Sandy blond", color: "#d3a365" },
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

export const FACES = styles(
  [["freckles", "Freckles"], ["sleepy", "Sleepy eyes"], ["rosy", "Rosy cheeks"], ["glasses", "Round glasses"]],
  [["smile", "Grin"], ["stubble", "Stubble"], ["moustache", "Moustache"], ["beard", "Beard"]]
);

export const TOP_STYLES = [
  { id: "sweater", name: "Knit sweater" }, { id: "hoodie", name: "Hoodie" },
  ...styles([["dress", "Sundress"], ["blouse", "Puff-sleeve blouse"]], [["jacket", "Work jacket"], ["tee", "Pocket tee"]]),
  { id: "overalls", name: "Overalls" },
];

export const TOP_COLORS = [
  { id: "clay", name: "Clay", color: "#bd6957" },
  { id: "glass", name: "Sea glass", color: "#668478" },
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
  ...styles([["skirt", "Skirt"], ["culottes", "Culottes"], ["longskirt", "Long skirt"]], [["trousers", "Cuffed trousers"], ["cargo", "Cargo trousers"]]),
  { id: "shorts", name: "Deck shorts" },
];

export const BOTTOM_COLORS = [
  { id: "glass", name: "Sea glass", color: "#668478" },
  { id: "marigold", name: "Marigold", color: "#e1ba76" },
  { id: "denim", name: "Denim", color: "#4d6a8f" },
  { id: "khaki", name: "Khaki", color: "#b99b69" },
  { id: "brown", name: "Brown", color: "#6d4b34" },
  { id: "charcoal", name: "Charcoal", color: "#3b3f47" },
  { id: "olive", name: "Olive", color: "#6c7a4a" },
  { id: "sand", name: "Sand", color: "#e0d2b2" },
  { id: "wine", name: "Wine", color: "#8a4256" },
  { id: "pine", name: "Pine", color: "#2f6a64" },
];

export const SHOE_STYLES = [
  ...styles(
    [["boots", "Lace-up boots"], ["loafers", "Loafers"]],
    [["sneakers", "Sneakers"], ["deckBoots", "Deck boots"]]
  ),
  { id: "goldBoots", name: "Golden boots", fixed: true, note: "They squeak a little on wet planks, and nobody minds.",
    unlock: { milestones: "all", hint: "Claim every collection reward at home" } },
];

export const SHOE_COLORS = [
  { id: "glass", name: "Sea glass", color: "#668478" },
  { id: "leather", name: "Leather", color: "#6a4630" },
  { id: "black", name: "Black", color: "#2f2a27" },
  { id: "white", name: "White", color: "#ece6d8" },
  { id: "red", name: "Red", color: "#b5483a" },
  { id: "navy", name: "Navy", color: "#34476b" },
];

// An option with an `unlock` rule is locked until the player earns it (game/wardrobe.js); an option without one is always free.
// Rules: { secret }, { project }, { milestone }, { milestones: "all" }, { level }, { fish: n | "all" }, { letters: n }, { legends: n }, { all: [rules] };
// `hint` is the line shown on a locked option (vague for secrets), `note` a flavour line shown once it is yours, `fixed` a colour that cannot be dyed.
const COVE = "Found somewhere in the cove";
const MINE = "Hidden somewhere in the Old Mine";
const secret = (id, hint = COVE) => ({ secret: id, hint });
const project = (id, name) => ({ project: id, hint: `Finish the ${name} project` });
const milestone = (id, name) => ({ milestone: id, hint: `Claim the ${name} reward at home` });

export const HATS = [
  { id: "none", name: "No hat" },
  { id: "beanie", name: "Beanie" }, { id: "flatcap", name: "Flat cap" }, { id: "bucket", name: "Bucket hat" }, { id: "sunhat", name: "Sun hat" },
  { id: "minerHat", name: "Miner's hat", unlock: secret("secret_miners_journal", MINE), note: "Still warm from the lantern on the ledge." },
  { id: "hardHat", name: "Foreman's hard hat", unlock: project("oldMine", "Old Mine"), note: "Knock twice before you open the old door." },
  { id: "ternCap", name: "Tern-feather cap", unlock: project("islandBridge", "Island Bridge"), note: "A crested tern left the feather. Maybe on purpose." },
  { id: "keeperCap", name: "Keeper's cap", unlock: project("lighthouse", "Lighthouse"), note: "Brass badge, salt-stiff brim, a lamp to mind." },
  { id: "captainCap", name: "Captain's cap", unlock: secret("secret_captains_wreck", "Out at sea, in the western bay"), note: "Brass bell, salt on the brim, forty years of weather." },
  { id: "rangerHat", name: "Ranger hat", unlock: milestone("hunter_woods", "Woods Stalker"), note: "Wide enough for rain, and for the woods' secrets." },
  { id: "beret", name: "Letter-writer's beret", unlock: { letters: 10, hint: "Find ten letters in bottles and ruins" }, note: "For anyone who answers every bottle." },
  { id: "bandana", name: "Deckhand bandana", unlock: { level: 10, hint: "Reach level 10" }, note: "Knotted tight. You are not a beginner anymore." },
  { id: "goldHat", name: "Golden angler's hat", fixed: true, unlock: { fish: "all", hint: "Discover every fish in the cove" }, note: "Every fish in the cove has met you. It shows." },
];

const none = { id: "none", name: "None" };
export const LAYERS = [
  none,
  { id: "anglerVest", name: "Angler's vest", unlock: project("forestPier", "Forest Lake Pier"), note: "Plenty of pockets for plenty of patience." },
  { id: "cookApron", name: "Galley apron", unlock: { fish: 25, hint: "Discover 25 fish" }, note: "Smells faintly of grilled trout." },
  { id: "huntVest", name: "Huntsman's vest", unlock: milestone("field_guide", "Field Guide"), note: "Hugo would approve." },
  { id: "goldVest", name: "Golden fishing vest", fixed: true,
    unlock: { all: [{ level: 35 }, { projects: "all" }], hint: "Reach the top level and restore every project" }, note: "The cove, restored. Even the pockets glitter." },
];
export const NECKS = [
  none,
  { id: "scarf", name: "Knit scarf", unlock: { fish: 50, hint: "Discover 50 fish" }, note: "Long enough for two foggy mornings." },
  { id: "furCollar", name: "Fur collar", unlock: milestone("legend_hunter", "Legend Hunter"), note: "Soft as the white stag's winter coat." },
  { id: "lurePendant", name: "Golden lure pendant", fixed: true, unlock: secret("secret_hollow_stump"), note: "It does not catch fish. It catches the eye." },
  { id: "bottleCharm", name: "Ship-in-a-bottle charm", unlock: secret("secret_treasure_dig"), note: "Smaller than the original, still stuck inside." },
  { id: "moonPendant", name: "Moon pebble pendant", unlock: secret("secret_stone_circle"), note: "Cool to the touch, even at noon." },
  { id: "compass", name: "Old compass", fixed: true, unlock: secret("secret_sunken_boat"), note: "The needle prefers the pier." },
  { id: "ternFeather", name: "Tern-feather pendant", unlock: secret("secret_tern_nest", "Found on the island you bridged"), note: "White, with a black tip. It fell, it was not taken." },
  { id: "nuggetPendant", name: "Prospector's nugget", fixed: true, unlock: secret("secret_prospector_cache", MINE), note: "Thumb-sized, heavy, a little proud." },
];
export const WRISTS = [
  none,
  { id: "trollBand", name: "Troll-toll bracelet", unlock: secret("secret_troll_nook"), note: "One biscuit crumb is still in the knot." },
  { id: "fossilCuff", name: "Fossil cuff", unlock: secret("secret_old_mine"), note: "A tiny fish, pressed in stone for you." },
  { id: "keeperCuff", name: "Keeper's brass cuff", unlock: secret("secret_keepers_log", "Found inside the lighthouse you relit"), note: "Polished by forty winters of oil and rope." },
  { id: "shellBand", name: "Tide-pool bracelet", unlock: secret("secret_tidepools"), note: "Every shell was a hermit's, once." },
  { id: "goldBangle", name: "Golden bangle", fixed: true, unlock: { legends: 1, hint: "Land a legend" }, note: "For the one that nearly got away." },
  { id: "goldWatch", name: "Golden watch", fixed: true, unlock: { level: 35, hint: "Reach the top level" }, note: "Always right at dawn, when the bite starts." },
];
export const BACKS = [
  none,
  { id: "satchel", name: "Angler's satchel", unlock: secret("secret_falls_cave"), note: "Made for a journal and two sandwiches." },
  { id: "cedarPack", name: "Cedar crate pack", unlock: secret("secret_smugglers_cove"), note: "Smells like the sea chest it came from." },
  { id: "glowLantern", name: "Glowcap lantern", unlock: secret("secret_fairy_ring"), note: "It hums when the fairies are near." },
  { id: "hollowSack", name: "Hollow-oak sack", unlock: secret("secret_owl_hollow"), note: "The owl still watches it from the oak." },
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
  { key: "shoes", label: "Shoes", list: SHOE_STYLES, tab: "clothes" },
  { key: "shoeColor", label: "Shoe colour", list: SHOE_COLORS, tab: "clothes" },
  { key: "hat", label: "Hat", list: HATS, tab: "hat" },
  { key: "hatColor", label: "Hat colour", list: HAT_COLORS, tab: "hat" },
  // Extras: rows that only appear in the creator once one of their options is unlocked.
  { key: "layer", label: "Layer", list: LAYERS, tab: "extras" },
  { key: "neck", label: "Neck", list: NECKS, tab: "extras" },
  { key: "wrist", label: "Wrist", list: WRISTS, tab: "extras" },
  { key: "back", label: "Back", list: BACKS, tab: "extras" },
];

export const LOOK_KEYS = LOOK_ROWS.map(r => r.key);

const DEFAULTS = {
  girl: { hero: "girl", skin: "fair", face: "freckles", hair: "bob", hairColor: "blond", top: "sweater",
    topColor: "clay", bottom: "skirt", bottomColor: "glass", shoes: "boots", shoeColor: "leather", hat: "none", hatColor: "cream",
    layer: "none", neck: "none", wrist: "none", back: "none" },
  guy: { hero: "guy", skin: "light", face: "smile", hair: "quiff", hairColor: "sandy", top: "jacket",
    topColor: "glass", bottom: "trousers", bottomColor: "marigold", shoes: "sneakers", shoeColor: "glass", hat: "none", hatColor: "brown",
    layer: "none", neck: "none", wrist: "none", back: "none" },
};

export const defaultLook = hero => ({ ...DEFAULTS[hero === "guy" ? "guy" : "girl"] });
export const optionsFor = (list, hero) => list.filter(option => !option.bodies || option.bodies.includes(hero));
export const optionName = option => option.name;
export const pick = (list, id) => list.find(option => option.id === id) ?? list[0];

export function fitLook(raw, hero) {
  const look = defaultLook(hero);
  for (const { key, list } of LOOK_ROWS) {
    if (key === "hero") continue;
    const option = list.find(entry => entry.id === raw?.[key]);
    if (option) look[key] = option.bodies && !option.bodies.includes(look.hero)
      ? option.swap?.[look.hero] ?? look[key] : option.id;
  }
  return look;
}

export function sanitizeLook(raw, fallbackHero = "girl") {
  const hero = raw?.hero === "guy" || raw?.hero === "girl" ? raw.hero : fallbackHero;
  return fitLook(raw, hero);
}

// Match the former catalogue to the nearest shape available on the saved body.
const OLD_STYLES = {
  girl: {
    hair: { short: "crop", side: "bob", pixie: "crop", tousled: "bob", curly: "curls", surfer: "ponytail",
      long: "ponytail", braid: "braids", pigtails: "braids" },
    face: { none: "rosy", stubble: "rosy", moustache: "rosy", beard: "rosy" },
    top: { tee: "blouse", crop: "blouse", cardigan: "sweater", henley: "blouse", flannel: "sweater",
      jacket: "sweater", vest: "blouse", smock: "blouse" },
    bottom: { trousers: "culottes", cargo: "culottes", overalls: "culottes" },
    hat: { straw: "sunhat", cap: "flatcap", souwester: "bucket" },
  },
  guy: {
    hair: { short: "crop", side: "quiff", tousled: "shag", curly: "curls", surfer: "shag",
      pixie: "crop", bob: "quiff", long: "shag", braid: "shag", pigtails: "ponytail" },
    face: { none: "smile", freckles: "smile", rosy: "smile", glasses: "smile" },
    top: { crop: "tee", blouse: "tee", cardigan: "jacket", dress: "tee", henley: "tee", flannel: "jacket",
      vest: "jacket", smock: "jacket" },
    bottom: { skirt: "shorts", longskirt: "trousers", overalls: "trousers" },
    hat: { straw: "sunhat", cap: "flatcap", souwester: "bucket" },
  },
};

export function migrateLook(raw, fallbackHero) {
  const hero = raw?.hero === "guy" || raw?.hero === "girl" ? raw.hero : defaultLook(fallbackHero).hero;
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? { ...raw, hero } : { hero };
  for (const [key, replacements] of Object.entries(OLD_STYLES[hero])) {
    if (typeof source[key] === "string" && Object.hasOwn(replacements, source[key])) source[key] = replacements[source[key]];
  }
  if (raw?.bottom === "overalls") source.top = "overalls"; // overalls are a top with a built-in bottom now
  if (SHOE_COLORS.some(option => option.id === source.shoes)) {
    source.shoeColor = source.shoes;
    source.shoes = hero === "girl" ? "boots" : "deckBoots";
  }
  return sanitizeLook(source, hero);
}

export const bottomIsBuiltIn = look => look.top === "dress" || look.top === "overalls";
export const skirtedLook = look => look.top === "dress" || (look.top !== "overalls" && ["skirt", "longskirt"].includes(look.bottom));

export function toModelLook(raw) {
  const { hero, ...look } = sanitizeLook(raw);
  for (const { key, list } of LOOK_ROWS) {
    if (list[0].color) look[key] = pick(list, look[key]).color;
  }
  return { body: hero, ...look };
}

/** A random look. `allowed(row, option)` says which options may be drawn: by default only the free ones (no `unlock` rule). */
export function randomLook(random = Math.random, hero = null, allowed = (row, option) => !option.unlock) {
  const body = hero ?? (random() < 0.5 ? "girl" : "guy");
  const look = { hero: body };
  for (const row of LOOK_ROWS) {
    const { key, list } = row;
    if (key === "hero") continue;
    const choices = optionsFor(list, body).filter(option => option.id === list[0].id || allowed(row, option));
    if ((key === "hat" && random() < 0.6) || (row.tab === "extras" && random() < 0.6)) { look[key] = list[0].id; continue; }
    look[key] = choices[Math.floor(random() * choices.length) % choices.length].id;
  }
  return look;
}

/** Every option of the catalogue that needs unlocking, as { key, row, option }; `key` is "row:id" (the id used in state.wardrobe). */
export const LOCKED_OPTIONS = LOOK_ROWS.flatMap(row => row.list.filter(o => o.unlock).map(option => ({ key: `${row.key}:${option.id}`, row: row.key, option })));
export const optionKey = (row, id) => `${row}:${id}`;

export const sameLook = (a, b) => LOOK_KEYS.every(k => a?.[k] === b?.[k]);

/** One string per distinct look, to tell when the rig has to be rebuilt. */
export const lookKey = look => LOOK_KEYS.map(k => look?.[k]).join("|");
