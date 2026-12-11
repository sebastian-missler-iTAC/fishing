// Canonical v1 content data. Simulation code reads from here; never hard-code content elsewhere.

export const TIME_BUCKETS = ["dawn", "day", "dusk", "night"];
export const TIME_LABELS = { dawn: "Dawn", day: "Day", dusk: "Dusk", night: "Night" };
export const DAY_LENGTH_MS = 24 * 60 * 1000; // 6 real minutes per time of day; the bed at home skips ahead
export const BUCKET_LENGTH_MS = DAY_LENGTH_MS / TIME_BUCKETS.length;

export const LOCATIONS = ["lake", "forestLake", "river", "forestRiver", "mountainLake", "sea", "offshore", "trench", "mine"];
export const LOCATION_LABELS = {
  lake: "Village Pond", forestLake: "Forest Lake", river: "Mountain River", forestRiver: "Forest River",
  mountainLake: "Mountain Lake", sea: "Sea Shore", offshore: "Offshore", trench: "Deep Trench", mine: "Underground Lake",
};
// Spots that need more than getting there: the Deep Trench (reached on the Ironhull Trawler) tears weak tackle apart.
export const LOCATION_GATES = { trench: { gear: { rod: 3, reel: 3, line: 3 }, hint: "The trench tears weak tackle apart. You need at least a Master Rod, a Pro Reel and a Heavy Line." } };
// Every place fights harder than the one before: faster fish, slower progress, wilder bursts, faster tension, a
// narrower zone, a shorter hook window and more fake nibbles (pressing on a nibble spooks the fish). Out at sea,
// swells shove the zone aside now and then. Better gear and Angler skills are what make the later places doable.
// (Legends and myths keep their own boss tuning on top of fishSpeed and the hook window.)
export const LOCATION_FIGHT = {
  lake: { fishSpeed: 0.85, progressGain: 1.1, burstMult: 1, tensionGrowthMult: 1, zoneWidthMult: 1, hookMult: 1, nibbles: [0, 1] },
  forestLake: { fishSpeed: 0.93, progressGain: 1.075, burstMult: 1.025, tensionGrowthMult: 1.03, zoneWidthMult: 0.975, hookMult: 0.95, nibbles: [0, 1] },
  river: { fishSpeed: 1.0, progressGain: 1.05, burstMult: 1.05, tensionGrowthMult: 1.06, zoneWidthMult: 0.95, hookMult: 0.9, nibbles: [0, 2] },
  forestRiver: { fishSpeed: 1.5, progressGain: 0.86, burstMult: 1.2, tensionGrowthMult: 1.17, zoneWidthMult: 0.86, hookMult: 0.875, nibbles: [0, 2] },
  mountainLake: { fishSpeed: 2.4, progressGain: 0.95, burstMult: 1.4, tensionGrowthMult: 1.27, zoneWidthMult: 0.76, hookMult: 0.85, nibbles: [1, 2] },
  sea: { fishSpeed: 2.45, progressGain: 0.95, burstMult: 1.45, tensionGrowthMult: 1.32, zoneWidthMult: 0.74, hookMult: 0.82, nibbles: [1, 2], swell: { every: [6, 9], time: 0.7, push: 0.34 } },
  offshore: { fishSpeed: 2.6, progressGain: 0.92, burstMult: 1.5, tensionGrowthMult: 1.35, zoneWidthMult: 0.72, hookMult: 0.75, nibbles: [1, 3], swell: { every: [4, 7], time: 0.8, push: 0.38 } },
  trench: { fishSpeed: 2.5, progressGain: 0.88, burstMult: 1.46, tensionGrowthMult: 1.33, zoneWidthMult: 0.74, hookMult: 0.68, nibbles: [1, 3], swell: { every: [3, 5], time: 0.9, push: 0.4 }, mechMult: 1.25 },
  // The Underground Lake: still black water in a side cave, as hard as the Mountain Lake (a bonus water, not a stage).
  mine: { fishSpeed: 2.4, progressGain: 0.95, burstMult: 1.4, tensionGrowthMult: 1.27, zoneWidthMult: 0.76, hookMult: 0.85, nibbles: [1, 2] },
};
export const RIVER_SPOTS = {
  eddy: { oddWeightMult: 0.65, fight: { fishSpeed: 0.9, hookMult: 0.95, nibbles: [0, 1] } },
  bend: { oddWeightMult: 3.2, fight: { fishSpeed: 1.13, swell: { every: [4, 4], time: 0.9, push: 0.2, direction: 1 } } },
};
export const RUMOURS = { legendMisses: 10, otherMisses: 15, forecastDays: 120, wakeLeadMs: 45_000, dailyCount: 3 };
// A nibble: the bobber twitches but nothing is hooked. Pressing within `spookMs` of one scares the fish away.
export const NIBBLE = { ms: 260, spookMs: 450 };

export const STARTING_COINS = 0;
export const CHEAT_COINS = 10000; // press X three times quickly
// Catch streak: each fish landed in a row adds sell value to the fish caught during the streak.
export const STREAK = { perFish: 0.02, maxFish: 5 };
// Notice-board orders: new ones every in-game dawn; rewards beat the market price.
export const ORDERS = { perDay: 3, rewardMult: 0.6, xpBase: 10, xpPerCoin: 0.65 };
export const LAKE_ORDER = { id: "lake-welcome", count: 3, coins: 80, xp: 20 };
// Moon phase from the day counter: phase = day % cycle; full and new moons are what some mythics wait for.
export const MOON = { cycle: 6, full: 3, new: 0, names: ["New moon", "Waxing crescent", "First quarter", "Full moon", "Last quarter", "Waning crescent"] };
export const BOAT_PRICE = 45000;
// Survey the wreck and prove yourself offshore before financing the storm-proof hull.
export const TRAWLER = { name: "Ironhull Trawler", price: 150000, hunt: "legend_abyssal_king", speciesGoal: 6 };
export const HARPOON = { name: "Whaler's Harpoon", price: 420000 };
// Each giant sets its baseline hits, speed and width. Shared adjustments leave time to react to the ready cue.
export const HARPOON_GAME = {
  spare: 5, flight: 0.16, aimSpeed: 0.48, surface: [3.5, 4.7], dive: [0.8, 1.3], hitDive: 1,
  retarget: [0.9, 1.8], speedUp: 0.06, speedMult: 0.7, widthBonus: 0.065, throwGrace: 0.23, spareBonus: 0.02,
  sightingBonusMs: 300, perfectSightingBonusMs: 75,
  practice: { hits: 2, speed: 0.17, width: 0.28 },
};

// Fishing permits, bought at the Permit Office from Agnes: the Village Pond is free, every other open-world water asks
// for its permit, each one needing the previous. The offshore deck needs the boat (which needs the sea permit) and the
// Deep Trench the trawler. `icon` is the water's picture in the permit dialog.
export const PERMITS = [
  { id: "forestLake", name: "Forest Lake", price: 300, requires: null, icon: "pine" },
  { id: "river", name: "Mountain River", price: 1000, requires: "forestLake", icon: "river" },
  { id: "forestRiver", name: "Forest River", price: 6500, requires: "river", icon: "creek" },
  { id: "mountainLake", name: "Mountain Lake", price: 12000, requires: "forestRiver", icon: "peak" },
  { id: "sea", name: "Sea Shore", price: 14000, requires: "mountainLake", icon: "wave" },
];
// Shops. The id is also the point of interest (and bait `sold` id) on the map. stock: "fish" = buys your catch, "bags" + "refund" =
// bag upgrades and the skill refund, "gear" = rods/reels/lines, "bait" = the baits whose `sold` list names this shop (js/game/bait.js).
// sells: what the shop pays for fish: "full" price (village shops) or KIOSK_RATE (kiosks out in the wild).
export const KIOSK_RATE = 0.9;
export const SHOPS = [
  { id: "store", name: "Mira's General Store", npc: "shopkeeper", keeper: "Mira", building: "generalStore", sells: "full", stock: ["fish", "bags", "refund"] },
  { id: "tackle", name: "Hook & Reel", npc: "tackler", keeper: "Finn", building: "tackleShop", sells: "full", stock: ["gear", "bait"] },
  { id: "lodgeKiosk", name: "Forest Lodge", npc: "lodgeKeeper", keeper: "Birch", building: "lodge", sells: "kiosk", stock: ["fish", "bait"] },
  { id: "campKiosk", name: "River Camp", npc: "campKeeper", keeper: "Tomas", building: "riverCamp", sells: "kiosk", stock: ["fish", "bait"] },
  { id: "hutKiosk", name: "Mountain Hut", npc: "hutKeeper", keeper: "Ingrid", building: "mountainHut", sells: "kiosk", stock: ["fish", "bait"] },
  { id: "beachKiosk", name: "Beach Kiosk", npc: "beachKeeper", keeper: "Kai", building: "beachKiosk", sells: "kiosk", stock: ["fish", "bait"] },
  // Hugo buys game only (at full price) and sells the weapons. Every other shop buys game at KIOSK_RATE.
  { id: "hunter", name: "Hunter's Lodge", npc: "hunter", keeper: "Hugo", building: "hunterLodge", sells: "game", stock: ["game", "weapons"] },
];
export const SHOP_BY_ID = Object.fromEntries(SHOPS.map(s => [s.id, s]));
/** Share of the fish price a shop pays. */
export const shopRate = shop => (shop?.sells === "kiosk" ? KIOSK_RATE : 1);
/** Does this shop buy this bag item? Hugo only buys game; the fish shops buy fish and game. */
// A shop buys what its market tab trades: fish where it stocks "fish", game where it stocks "fish" or "game".
export const shopBuys = (shop, item) => !shop ? true
  : item.kind === "game" ? shop.stock.includes("fish") || shop.stock.includes("game") : shop.stock.includes("fish");
/** Share of an item's price a shop pays: game is Hugo's trade (full price), everyone else pays the kiosk rate for it.
 * 0 = the shop doesn't buy it (Hugo and fish). */
export const itemRate = (shop, item) => !shopBuys(shop, item) ? 0 : item.kind === "game" ? (shop?.sells === "game" ? 1 : KIOSK_RATE) : shopRate(shop);

export const PERMIT_BY_ID = Object.fromEntries(PERMITS.map(p => [p.id, p]));

// Village restoration projects (Nell's board, `O` > Projects; rules in js/game/projects.js). Each one is paid in coins (any
// amount, any time) plus a few catches handed in from the bag (any fish of a water, never a named species, never trophies).
// `need`: { permit?, level?, boat?, trawler? } unlocks it. `later`: shown but not fundable yet (its world effect is a later
// update; only the Island Bridge is left). `reqs`: { id, kind: "fish" (location) | "game" (ground) | "bigGame" (any ground) | "legend" (fish or game with
// Legendary rarity), count }. `stages`: completion fractions (coins and catches count half each) at which the next visible
// stage starts; stage 0 is untouched and the last one (stages.length + 1) is "done". `deck`: the walkable pier it builds (see pierRects in projects.js).
export const PROJECTS = [
  { id: "forestPier", name: "Forest Lake Pier", icon: "pier", coins: 6000, need: { permit: "forestLake" }, stages: [0.01, 0.5],
    blurb: "A long pier out into the Forest Lake, with a casting spot over deep water.",
    stageNames: ["Not started", "Stakes in the water", "Half the deck", "Finished"],
    reqs: [{ id: "forestLake", kind: "fish", location: "forestLake", count: 5 }],
    gives: ["A pier you can walk out on, over deep water", "Casting from its deck brings the pier-only Forest Lake fish"],
    // From the north shore (6 units south of the lake trail) in a gentle angle to the lake centre (-100.9, -84.8), ending in a square platform. y = lake surface 2.6 + 0.9.
    deck: { id: "lakePier", from: [-94, -104], to: [-99.5, -88.5], w: 2.6, y: 3.5, platform: { w: 5, d: 4 } } },
  { id: "oldMine", name: "Reopen the Old Mine", icon: "pickaxe", coins: 9000, need: { permit: "mountainLake", level: 10 }, stages: [0.34, 0.67],
    blurb: "Pull the boards off the mine door in the western mountains.",
    stageNames: ["Boarded up", "Boards loosened", "Scaffolding up", "Door open"],
    reqs: [{ id: "highland", kind: "game", ground: "highlands", count: 2 }, { id: "big", kind: "bigGame", count: 1 }],
    gives: ["The Old Mine opens: a cave with its own animals and an underground lake", "A second way in behind Skyfall Falls and two hidden finds underground", "Cave fish, a legendary carp and the Pale Queen to hunt"] },
  // The lighthouse stands on a skerry off the Sea Shore (LIGHTHOUSE in js/game/lighthouse.js). Five visible stages: a ruined stump,
  // scaffolding, the tower rising, the lamp room fitted (dark), relit. Finished, the water around it is lit at night (its own species).
  { id: "lighthouse", name: "Relight the Lighthouse", icon: "lighthouse", coins: 80000, need: { boat: true }, stages: [0.01, 0.4, 0.75],
    blurb: "Rebuild the old lighthouse on the skerry off the Sea Shore. Its lamp lights the water for night fishing.",
    stageNames: ["Ruined stump", "Scaffolding up", "Tower rising", "Lamp room fitted", "Relit"],
    reqs: [{ id: "sea", kind: "fish", location: "sea", count: 3 }, { id: "offshore", kind: "fish", location: "offshore", count: 1 }],
    // The causeway runs from the beach to the skerry (arch ramps like the Island Bridge, flat); the landing is the platform you walk on.
    // `ringOnly`: standing on it does not make every cast a site cast, only landing in the lit ring does (castSite in projects.js).
    deck: { id: "lhCauseway", kind: "arch", from: [37, 90.5], to: [37, 106], w: 2.4, y0: 0.55, y1: 1.6, rise: 0, spans: 4, ringOnly: true, doneOnly: true,
      landing: { x: 34, z: 108.2, w: 6.4, d: 6.8, y: 1.6 } },
    gives: ["A causeway to the lighthouse: walk out to the skerry and the keeper's door", "The keeper's log: a letter, clues and a night-fishing tip every day", "Cast into the lit ring at dusk and night for three lamp-fish"] },
  { id: "islandBridge", name: "The Island Bridge", icon: "bridgeArch", coins: 400000, need: { trawler: true }, stages: [0.01, 0.5],
    blurb: "A timber bridge from the east beach to Tern Isle, with island waters of its own and a shy shore bird.",
    stageNames: ["Open water", "Piers in the surf", "Deck being laid", "Open"],
    reqs: [{ id: "legend", kind: "legend", count: 1 }],
    // An arched deck of `spans` sloped ramps from the beach (y0 at `from`) to the islet (y1 at `to`), `rise` higher in the middle (see archRects in projects.js).
    deck: { id: "islandSpan", kind: "arch", from: [66, 90.6], to: [66, 116], w: 2.4, y0: 0.55, y1: 0.7, rise: 1.0, spans: 6 },
    gives: ["Walk to Tern Isle: a notice, a lookout bench and a hidden nest", "Island waters: three fish that bite only from the bridge or the isle", "The Crested Tern, a shy shore bird, nests there"] },
];
export const PROJECT_BY_ID = Object.fromEntries(PROJECTS.map(p => [p.id, p]));
export const FREE_WATER = "lake";

export const VEHICLES = {
  bike: { name: "Bike", price: 700, requires: "forestLake", speed: 1.6 },
  truck: { name: "Truck", price: 95000, requires: "sea", speed: 2.25, coolerSlots: 20 },
};

// --- Hunting (js/game/hunting.js has the rules, js/game/hunt.js wires them to the world) ----------------------------
// Weapons: ranges and spreads are ground units, speed is u/s, noise is the radius animals hear a shot. Hugo sells them at
// the Hunter's Lodge, which opens with the Forest Lake permit. Arrows and bullets never run out.
export const WEAPONS = {
  bow: { id: "bow", name: "Hunting Bow", kind: "bow", price: 200, range: 12, falloff: 16, speed: 22, drift: 1, baseSpread: 2.2, minSpread: 0.35, aimTime: 1.1, noise: 6, loud: false, arc: 0.14, reload: 0.7 },
  // The longbow replaces the bow in hand (Q cycles rod -> best bow -> rifle): farther, tighter and a little quicker.
  longbow: { id: "longbow", name: "Longbow", kind: "bow", price: 3000, range: 15, falloff: 18, speed: 26, drift: 0.85, baseSpread: 2.0, minSpread: 0.28, aimTime: 1.0, noise: 6, loud: false, arc: 0.12, reload: 0.7 },
  rifle: { id: "rifle", name: "Hunting Rifle", kind: "rifle", price: 12000, level: 12, range: 25, falloff: 32, speed: 140, drift: 0.1, baseSpread: 1.6, minSpread: 0.2, aimTime: 0.8, noise: 40, loud: true, arc: 0, reload: 1.1 },
};
export const HUNTER_UNLOCK = "forestLake"; // permit that opens the Hunter's Lodge
// Agnes' permits also cover these land regions. The village is a no-shooting area.
export const HUNT_PERMIT_BY_REGION = {
  forestLake: "forestLake", woods: "forestLake", meadows: "forestLake",
  mountainRiver: "river", farBank: "river",
  westmoor: "forestRiver",
  mountainLake: "mountainLake", highlands: "mountainLake", peaks: "mountainLake",
  beach: "sea", ocean: "sea", ternIsle: "sea",
  mine: "mountainLake", // the Old Mine: opened by its restoration project, and it asks for the Mountain Lake permit like the slopes above it
};
// The encounter director: few animals at a time, spawned out of view, and a quiet spell after a loud shot.
// bigKillChance: a body hit on a "big" animal drops it with this chance (vital hits always do; "small" animals always drop).
// scentMult: a player upwind of an animal within alertRadius x this alerts it by scent (and spooks it if it stays).
// spawnView: the ground footprint of the screen in the camera's frame (axis = horizontal camera heading, half-extents along
// it and across it, with a margin; the camera is orthographic with offset (9, 26, 22), 1280x720 and 1440x900 both fit), so
// animals spawn just outside what is on screen instead of at a fixed far radius: spawnDist is only the floor, spawnReach the
// random extra beyond the screen edge (a ground's `tuning` may raise the floor). spawnAhead: the share of spawns placed
// within aheadArc radians of the way the player walks (the ones that come into view). recycleDist: calm unhurt animals farther
// behind the player than this make room for new ones near it. skittishRun: a skittish animal (the slopes) that notices you bolts across the slope, not straight away: for `time` s
// it runs `turn` rad off the line away from you at `speed` x its flee speed, so a walker sees it cross the view while the
// notice radius stays the same as everywhere (walk 1.25x, stand 1x, sneak 0.7x of alertRadius).
export const HUNT_TUNING = { groupBudget: 5, spawnDist: 17, spawnReach: [1, 9], spawnView: { axis: [0.379, 0.926], depth: 16.5, across: 20.5 }, recycleDist: 32, spawnAhead: 0.6, aheadArc: 1.1, spawnInterval: [6, 15], pityN: 4, despawnDist: 50, quietAfterLoud: 60, bigKillChance: 0.8, skittishRun: { time: 7, turn: 1.45, speed: 0.6 }, scentMult: 1.5, attackCooldown: 150 };
// Hunting grounds: map regions where big game lives. Small game also lives in the habitats below.
export const HUNT_GROUNDS = [
  { id: "woods", region: "woods", name: "Whispering Woods" },
  { id: "heath", region: "farBank", name: "Far Bank Heath" },
  { id: "marsh", region: "westmoor", name: "Westmoor Marsh" },
  // Open slopes and wary animals with big alert radii: within bow range they are long gone (rifle country). `tuning` overrides
  // the director here: the slopes stay sparse, so the rifle's pricey animals do not become easy money.
  { id: "highlands", region: "highlands", name: "Highland Slopes", tuning: { groupBudget: 4, spawnInterval: [11, 28], spawnDist: 17 } },
  // The Old Mine (js/game/mine.js): its own small world, always dark, bow country. No wind (scent spreads every way but only a
  // short way: scentOmni x alertRadius), sound carries (a loud shot reaches loudNoiseMult x its radius, scares everything and wakes the
  // bat roost) and animals only appear at the cave's spawn points, out of sight or at least spawnDist away. `region: "mine"` is the
  // virtual region of the cave (its permit is in HUNT_PERMIT_BY_REGION; the cave is only open after its project, see hunt.huntBlock).
  { id: "mine", region: "mine", name: "The Old Mine", tuning: { groupBudget: 4, spawnInterval: [5, 12], spawnDist: 11, scentOmni: 0.85, loudNoiseMult: 6, windless: true, hiddenFar: 17, spawnAhead: 0.5 } },
];
export const GROUND_NAMES = Object.fromEntries(HUNT_GROUNDS.map(g => [g.id, g.name]));
// Habitats: places outside the four grounds where small game lives (see habitatsAt in hunt.js). A species lists the ground
// ids it lives in (`grounds`, may be empty) and the habitat tags it lives at (`habitats`). Tags: trees = forest edges (any
// spot near a few trees), lake / river = on the water itself (a water id such as mountainLake works too), shore = land beside
// fresh water, coast = the beach by the sea, island = Tern Isle (the islet reached by the Island Bridge), mountain = the Mountain Lake plateau and the peaks.
export const HABITAT_NAMES = { trees: "Forest edges", lake: "Lakes", mountainLake: "Mountain Lake", river: "Rivers", shore: "Lake and river banks", coast: "Sea shore", island: "Tern Isle", mountain: "Mountain rocks", mountainBank: "Mountain River banks" };
/** Where a game species lives, as readable names (grounds first, then habitats). */
export const speciesPlaces = sp => [...sp.grounds.map(g => GROUND_NAMES[g]), ...(sp.habitats ?? []).map(h => HABITAT_NAMES[h])].filter(Boolean);
// Game species. body/vital are hit ellipses in the animal's frame (rx across, rz along the facing, cz forward offset) and
// match the models in js/render/models/game.js. bodyHits = body hits that drop it (the first ones only wound); a vital
// hit always drops it cleanly. value = coins for a clean kill at the average weight, xp = XP for picking it up.
// size: "small" (all birds, hare, squirrel, hedgehog, marmot) drops from any hit, cleanly; "big" (fox-sized and up, legends)
// drops from a body hit with HUNT_TUNING.bigKillChance, else it is wounded (bodyHits). swims: moves on water when it
// spawns on it (otter, beaver, ducks, geese). habitatMult scales its weight outside its grounds.
export const GAME_SPECIES = [
  { id: "hare", name: "Hare", kind: "mammal", size: "small", model: "hare", grounds: ["woods", "marsh"], value: 65, xp: 22, weightKg: [2.5, 5],
    weights: { dawn: 3, day: 3, dusk: 3, night: 1 }, walk: 1.4, flee: 8.5, alertRadius: 7, alertTime: 1.2, groupSize: [1, 1], bodyHits: 1, wander: 4,
    body: { rx: 0.25, rz: 0.44, cz: 0.04 }, vital: { rx: 0.11, rz: 0.12, cz: 0.2 }, height: 0.59 },
  { id: "pheasant", name: "Pheasant", kind: "bird", size: "small", model: "pheasant", grounds: ["woods", "heath"], value: 90, xp: 24, weightKg: [0.9, 1.6],
    weights: { dawn: 3, day: 2, dusk: 2, night: 0 }, walk: 1.0, flee: 9, alertRadius: 6, alertTime: 0.9, groupSize: [1, 2], bodyHits: 1, wander: 3,
    body: { rx: 0.24, rz: 0.34, cz: 0 }, vital: { rx: 0.1, rz: 0.11, cz: 0.15 }, height: 0.58 },
  { id: "woodcock", name: "Woodcock", kind: "bird", size: "small", model: "woodcock", grounds: ["marsh"], value: 60, xp: 28, weightKg: [0.25, 0.45],
    weights: { dawn: 2.5, day: 0.6, dusk: 2.5, night: 0.4 }, walk: 0.9, flee: 9.5, alertRadius: 5.5, alertTime: 0.8, groupSize: [1, 1], bodyHits: 1, wander: 3,
    body: { rx: 0.223, rz: 0.31, cz: 0.02 }, vital: { rx: 0.129, rz: 0.105, cz: 0.087 }, height: 0.53 },
  { id: "roe", name: "Roe Deer", kind: "mammal", size: "big", model: "roe-deer", grounds: ["woods"], value: 160, xp: 42, weightKg: [15, 30],
    weights: { dawn: 4, day: 1.5, dusk: 4, night: 1 }, walk: 1.5, flee: 8, alertRadius: 10, alertTime: 2.4, groupSize: [1, 3], bodyHits: 2, wander: 6,
    body: { rx: 0.38, rz: 0.8, cz: 0 }, vital: { rx: 0.17, rz: 0.18, cz: 0.42 }, height: 1.74 },
  { id: "boar", name: "Wild Boar", kind: "mammal", size: "big", model: "wild-boar", grounds: ["woods", "heath"], value: 220, xp: 50, weightKg: [50, 110],
    weights: { dawn: 1, day: 1, dusk: 2, night: 3 }, walk: 1.3, flee: 6.5, alertRadius: 8, alertTime: 3, groupSize: [1, 3], bodyHits: 3, wander: 5,
    body: { rx: 0.52, rz: 0.96, cz: -0.02 }, vital: { rx: 0.2, rz: 0.22, cz: 0.45 }, height: 1.35 },
  { id: "fox", name: "Red Fox", kind: "mammal", size: "big", model: "fox", grounds: ["heath"], value: 115, xp: 48, weightKg: [5, 9],
    weights: { dawn: 1.2, day: 0.4, dusk: 3, night: 3 }, walk: 1.6, flee: 9, alertRadius: 9, alertTime: 1.3, groupSize: [1, 1], bodyHits: 1, wander: 7, lookBack: true,
    body: { rx: 0.27, rz: 0.55, cz: 0 }, vital: { rx: 0.12, rz: 0.13, cz: 0.28 }, height: 0.88 },
  // Far Bank Heath
  { id: "stag", name: "Red Stag", kind: "mammal", size: "big", model: "red-stag", grounds: ["heath"], value: 270, xp: 95, weightKg: [90, 190],
    weights: { dawn: 3, day: 0.8, dusk: 3, night: 0.6 }, walk: 1.5, flee: 8.5, alertRadius: 12, alertTime: 2.2, groupSize: [1, 2], bodyHits: 3, wander: 7,
    body: { rx: 0.44, rz: 0.95, cz: 0 }, vital: { rx: 0.19, rz: 0.2, cz: 0.5 }, height: 2.3 },
  { id: "turkey", name: "Wild Turkey", kind: "bird", size: "small", model: "wild-turkey", grounds: ["heath"], value: 158, xp: 54, weightKg: [4, 10],
    weights: { dawn: 3, day: 2.5, dusk: 1.5, night: 0 }, walk: 1.1, flee: 7.5, alertRadius: 8, alertTime: 1.4, groupSize: [1, 3], bodyHits: 2, wander: 4,
    body: { rx: 0.3, rz: 0.42, cz: 0 }, vital: { rx: 0.13, rz: 0.13, cz: 0.18 }, height: 0.95 },
  // Westmoor Marsh
  { id: "mallard", name: "Mallard", kind: "bird", size: "small", model: "mallard", grounds: ["marsh"], habitats: ["lake"], habitatMult: 0.3, swims: true, value: 260, xp: 72, weightKg: [0.8, 1.5],
    weights: { dawn: 3, day: 2, dusk: 3, night: 0.3 }, walk: 0.9, flee: 9.5, alertRadius: 7, alertTime: 0.9, groupSize: [1, 3], bodyHits: 1, wander: 3,
    body: { rx: 0.2, rz: 0.3, cz: 0 }, vital: { rx: 0.09, rz: 0.1, cz: 0.12 }, height: 0.5 },
  { id: "goose", name: "Greylag Goose", kind: "bird", size: "small", model: "greylag-goose", grounds: ["marsh"], habitats: ["mountainLake"], habitatMult: 0.5, swims: true, value: 420, xp: 99, weightKg: [2.5, 4.5],
    weights: { dawn: 3, day: 1.5, dusk: 2.5, night: 0.3 }, walk: 1.0, flee: 9, alertRadius: 9, alertTime: 1.1, groupSize: [2, 3], bodyHits: 1, wander: 4,
    body: { rx: 0.26, rz: 0.42, cz: 0 }, vital: { rx: 0.11, rz: 0.12, cz: 0.17 }, height: 0.75 },
  { id: "grouse", name: "Grouse", kind: "bird", size: "small", model: "grouse", grounds: ["marsh"], value: 320, xp: 81, weightKg: [0.5, 0.9],
    weights: { dawn: 3, day: 2, dusk: 2, night: 0 }, walk: 0.9, flee: 9.5, alertRadius: 5.5, alertTime: 0.7, groupSize: [1, 2], bodyHits: 1, wander: 3,
    body: { rx: 0.29, rz: 0.29, cz: 0 }, vital: { rx: 0.1, rz: 0.1, cz: 0.12 }, height: 0.5 },
  // Highland Slopes: skittish (they bolt the moment they notice you, no alert stare) and they notice a sneaking hunter
  // beyond a longbow's reach (alert radius x 0.7 > 18): rifle country (they also bolt at the twang of a quiet bow inside their alert radius). A walker is noticed even earlier, but they run across the view.
  { id: "chamois", name: "Chamois", kind: "mammal", size: "big", model: "chamois", grounds: ["highlands"], value: 3600, xp: 275, weightKg: [25, 45],
    weights: { dawn: 3, day: 2, dusk: 2.5, night: 0.4 }, walk: 1.4, flee: 9, alertRadius: 26, skittish: true, alertTime: 0.9, groupSize: [1, 3], bodyHits: 2, wander: 6,
    body: { rx: 0.32, rz: 0.66, cz: 0 }, vital: { rx: 0.15, rz: 0.16, cz: 0.35 }, height: 1.5 },
  { id: "goat", name: "Mountain Goat", kind: "mammal", size: "big", model: "mountain-goat", grounds: ["highlands"], value: 3850, xp: 285, weightKg: [45, 110],
    weights: { dawn: 2, day: 3, dusk: 2, night: 0.4 }, walk: 1.2, flee: 7, alertRadius: 26, skittish: true, alertTime: 1.0, groupSize: [1, 2], bodyHits: 3, wander: 5,
    body: { rx: 0.4, rz: 0.75, cz: 0 }, vital: { rx: 0.18, rz: 0.19, cz: 0.4 }, height: 1.6 },
  { id: "ptarmigan", name: "Ptarmigan", kind: "bird", size: "small", model: "ptarmigan", grounds: ["highlands"], value: 1240, xp: 125, weightKg: [0.4, 0.7],
    weights: { dawn: 2.5, day: 2.5, dusk: 2, night: 0 }, walk: 0.9, flee: 9.5, alertRadius: 24, skittish: true, alertTime: 0.7, groupSize: [1, 3], bodyHits: 1, wander: 3,
    body: { rx: 0.29, rz: 0.29, cz: 0 }, vital: { rx: 0.09, rz: 0.1, cz: 0.1 }, height: 0.45 },
  // More slope variety on the models the mountain rocks already use. They are skittish like the rest (radius x 0.7 > a
  // longbow's reach), so only the rifle really gets them; their values sit below the big game so the mix keeps the rifle's pay.
  { id: "mountain_hare", name: "Mountain Hare", kind: "mammal", size: "small", model: "hare", grounds: ["highlands"], value: 1040, xp: 110, weightKg: [2.5, 4.5],
    weights: { dawn: 2.5, day: 2, dusk: 2.5, night: 0.5 }, walk: 1.4, flee: 9, alertRadius: 26, skittish: true, alertTime: 0.8, groupSize: [1, 2], bodyHits: 1, wander: 5,
    body: { rx: 0.25, rz: 0.44, cz: 0.04 }, vital: { rx: 0.11, rz: 0.12, cz: 0.2 }, height: 0.59 },
  { id: "hoary_marmot", name: "Hoary Marmot", kind: "mammal", size: "small", model: "marmot", grounds: ["highlands"], value: 1360, xp: 130, weightKg: [4, 7],
    weights: { dawn: 1.5, day: 3, dusk: 1.5, night: 0 }, walk: 1.1, flee: 7, alertRadius: 26, skittish: true, alertTime: 0.9, groupSize: [1, 2], bodyHits: 1, wander: 4,
    body: { rx: 0.19, rz: 0.38, cz: -0.02 }, vital: { rx: 0.1, rz: 0.11, cz: 0.19 }, height: 0.49 },
  { id: "crag_eagle", name: "Crag Eagle", kind: "bird", size: "small", model: "eagle", grounds: ["highlands"], value: 2350, xp: 190, weightKg: [4, 7],
    weights: { dawn: 0.8, day: 1.5, dusk: 0.8, night: 0 }, walk: 0.7, flee: 9.5, alertRadius: 28, skittish: true, alertTime: 0.8, groupSize: [1, 1], bodyHits: 1, wander: 3,
    body: { rx: 0.36, rz: 0.41, cz: -0.06 }, vital: { rx: 0.18, rz: 0.12, cz: 0.17 }, height: 0.68 },
  // Small game and wildlife (once ambient and unshootable): they live at forest edges, on lakes and rivers, on the banks, on
  // the beach and on the mountain rocks as well as in the grounds. Cheap on purpose: running around should show animals.
  { id: "squirrel", name: "Red Squirrel", kind: "mammal", size: "small", model: "squirrel", grounds: ["woods"], habitats: ["trees"], value: 20, xp: 8, weightKg: [0.3, 0.6],
    weights: { dawn: 3, day: 3, dusk: 2, night: 0 }, walk: 1.0, flee: 7, alertRadius: 5, alertTime: 0.6, groupSize: [1, 1], bodyHits: 1, wander: 3,
    body: { rx: 0.22, rz: 0.46, cz: -0.09 }, vital: { rx: 0.11, rz: 0.14, cz: 0.17 }, height: 0.95 },
  { id: "hedgehog", name: "Hedgehog", kind: "mammal", size: "small", model: "hedgehog", grounds: ["woods"], habitats: ["trees"], value: 15, xp: 7, weightKg: [0.6, 1.1],
    weights: { dawn: 1, day: 0.3, dusk: 3, night: 2 }, walk: 0.5, flee: 3, alertRadius: 3.5, alertTime: 0.8, groupSize: [1, 1], bodyHits: 1, wander: 2,
    body: { rx: 0.26, rz: 0.32, cz: 0.04 }, vital: { rx: 0.13, rz: 0.1, cz: 0.22 }, height: 0.55 },
  { id: "badger", name: "Badger", kind: "mammal", size: "big", model: "badger", grounds: ["woods"], habitats: ["trees"], value: 140, xp: 34, weightKg: [8, 14],
    weights: { dawn: 1.5, day: 0.2, dusk: 3, night: 3 }, walk: 1.1, flee: 6.5, alertRadius: 8, alertTime: 1.6, groupSize: [1, 2], bodyHits: 2, wander: 5,
    body: { rx: 0.27, rz: 0.54, cz: 0.04 }, vital: { rx: 0.14, rz: 0.16, cz: 0.33 }, height: 0.52 },
  { id: "woodpecker", name: "Woodpecker", kind: "bird", size: "small", model: "woodpecker", grounds: ["woods"], habitats: ["trees"], value: 22, xp: 9, weightKg: [0.1, 0.2],
    weights: { dawn: 1.5, day: 3, dusk: 0.5, night: 0 }, walk: 0.8, flee: 9, alertRadius: 5, alertTime: 0.5, groupSize: [1, 1], bodyHits: 1, wander: 2,
    body: { rx: 0.22, rz: 0.33, cz: -0.05 }, vital: { rx: 0.11, rz: 0.1, cz: 0.13 }, height: 0.55 },
  { id: "owl", name: "Tawny Owl", kind: "bird", size: "small", model: "owl", grounds: ["woods"], habitats: ["trees"], value: 50, xp: 20, weightKg: [0.4, 1.0],
    weights: { dawn: 1, day: 0.1, dusk: 1.5, night: 2.5 }, walk: 0.6, flee: 8, alertRadius: 7, alertTime: 1.4, groupSize: [1, 1], bodyHits: 1, wander: 2,
    body: { rx: 0.25, rz: 0.23, cz: -0.04 }, vital: { rx: 0.13, rz: 0.1, cz: 0.09 }, height: 0.64 },
  { id: "marmot", name: "Alpine Marmot", kind: "mammal", size: "small", model: "marmot", grounds: [], habitats: ["mountain"], value: 35, xp: 12, weightKg: [3, 5.5],
    weights: { dawn: 2, day: 3, dusk: 1.5, night: 0 }, walk: 1.1, flee: 5.5, alertRadius: 8, alertTime: 0.9, groupSize: [1, 2], bodyHits: 1, wander: 4,
    body: { rx: 0.19, rz: 0.38, cz: -0.02 }, vital: { rx: 0.1, rz: 0.11, cz: 0.19 }, height: 0.49 },
  { id: "eagle", name: "Golden Eagle", kind: "bird", size: "small", model: "eagle", grounds: [], habitats: ["mountain"], value: 260, xp: 60, weightKg: [3, 6],
    weights: { dawn: 1, day: 1.5, dusk: 0.8, night: 0 }, walk: 0.7, flee: 9, alertRadius: 14, alertTime: 1.0, groupSize: [1, 1], bodyHits: 1, wander: 3,
    body: { rx: 0.36, rz: 0.41, cz: -0.06 }, vital: { rx: 0.18, rz: 0.12, cz: 0.17 }, height: 0.68 },
  { id: "otter", name: "River Otter", kind: "mammal", size: "big", model: "otter", grounds: [], habitats: ["lake", "river"], swims: true, value: 100, xp: 36, weightKg: [5, 12],
    weights: { dawn: 2, day: 3, dusk: 2, night: 0.3 }, walk: 0.9, flee: 5, alertRadius: 9, alertTime: 1.2, groupSize: [1, 2], bodyHits: 2, wander: 5,
    body: { rx: 0.23, rz: 0.69, cz: -0.19 }, vital: { rx: 0.11, rz: 0.21, cz: 0.19 }, height: 0.52 },
  { id: "beaver", name: "Beaver", kind: "mammal", size: "big", model: "beaver", grounds: [], habitats: ["lake"], swims: true, value: 120, xp: 40, weightKg: [16, 30],
    weights: { dawn: 3, day: 1, dusk: 3, night: 0.3 }, walk: 0.7, flee: 4.5, alertRadius: 9, alertTime: 1.3, groupSize: [1, 2], bodyHits: 2, wander: 4,
    body: { rx: 0.26, rz: 0.54, cz: -0.14 }, vital: { rx: 0.13, rz: 0.16, cz: 0.16 }, height: 0.56 },
  { id: "heron", name: "Grey Heron", kind: "bird", size: "small", model: "heron", grounds: [], habitats: ["shore"], value: 130, xp: 38, weightKg: [1.4, 2.2],
    weights: { dawn: 3, day: 2, dusk: 2.5, night: 0.2 }, walk: 0.7, flee: 8, alertRadius: 10, alertTime: 1.2, groupSize: [1, 1], bodyHits: 1, wander: 3,
    body: { rx: 0.3, rz: 0.37, cz: 0.02 }, vital: { rx: 0.15, rz: 0.11, cz: 0.22 }, height: 0.83 },
  { id: "puffin", name: "Puffin", kind: "bird", size: "small", model: "puffin", grounds: [], habitats: ["coast"], value: 45, xp: 16, weightKg: [0.4, 0.6],
    weights: { dawn: 2, day: 3, dusk: 1, night: 0 }, walk: 0.8, flee: 8, alertRadius: 5, alertTime: 0.6, groupSize: [1, 2], bodyHits: 1, wander: 2,
    body: { rx: 0.24, rz: 0.26, cz: 0.01 }, vital: { rx: 0.12, rz: 0.1, cz: 0.15 }, height: 0.53 },
  { id: "seal", name: "Grey Seal", kind: "mammal", size: "big", model: "seal", grounds: [], habitats: ["coast"], value: 150, xp: 40, weightKg: [60, 120],
    weights: { dawn: 2, day: 2, dusk: 1, night: 0.2 }, walk: 0.8, flee: 3.5, alertRadius: 7, alertTime: 1.6, groupSize: [1, 2], bodyHits: 2, wander: 2,
    body: { rx: 0.5, rz: 0.69, cz: -0.1 }, vital: { rx: 0.25, rz: 0.21, cz: 0.28 }, height: 0.55 },
  // Tern Isle (the islet of the Island Bridge, habitat "island"): a rare shore bird that lives nowhere else. It spawns out of view
  // around the islet as the player walks the bridge (the `hotspots` hook of createHunt, see huntPlaces in hunt.js).
  { id: "crested_tern", name: "Crested Tern", kind: "bird", size: "small", model: "tern", grounds: [], habitats: ["island"], value: 900, xp: 85, weightKg: [0.2, 0.4],
    weights: { dawn: 1.6, day: 2, dusk: 1.2, night: 0 }, walk: 0.8, flee: 9.5, alertRadius: 9, alertTime: 0.8, groupSize: [1, 2], bodyHits: 1, wander: 3,
    body: { rx: 0.12, rz: 0.28, cz: 0.03 }, vital: { rx: 0.09, rz: 0.1, cz: 0.15 }, height: 0.6,
    flavor: "A black-capped diver in white, shy of everything but the island it was born on." },
  // Bears: rare, heavy and dangerous (the brown bear is skittish like the rest of the slopes: it bolts when it notices you from
  // beyond a longbow's reach, so it is rifle game too). `danger`: they do not flee from a hit or a surprise. After a short warning (`warn`
  // seconds, rearing up) they charge at `charge` u/s and maul the player if they reach `reach`; `surprise` = the distance
  // (x 0.7 for a sneaking hunter) at which an unaware bear charges instead of running. `bigKillChance` overrides the
  // tuning (a body hit rarely drops a bear, so a bow alone is risky); a vital hit always drops it. See hunting.js.
  { id: "black_bear", name: "Black Bear", kind: "mammal", size: "big", model: "black-bear", grounds: ["woods"], habitats: ["trees"], habitatMult: 0.3, value: 700, xp: 100, weightKg: [60, 200],
    weights: { dawn: 0.25, day: 0, dusk: 0.3, night: 0.3 }, walk: 1.2, flee: 7.5, alertRadius: 9, alertTime: 2.5, groupSize: [1, 1], bodyHits: 4, bigKillChance: 0.3, wander: 6, weapon: "longbow",
    danger: { charge: 8.8, warn: 0.9, surprise: 4.5, reach: 1.7, giveUp: 7 },
    body: { rx: 0.61, rz: 1.13, cz: 0.1 }, vital: { rx: 0.28, rz: 0.3, cz: 0.5 }, height: 1.75,
    flavor: "Shy and shaggy, but a hurt black bear does not run. It comes for you." },
  { id: "brown_bear", name: "Brown Bear", kind: "mammal", size: "big", model: "brown-bear", grounds: ["highlands"], habitats: ["mountainBank"], habitatMult: 0.6, value: 5500, xp: 320, weightKg: [150, 350],
    weights: { dawn: 0.5, day: 0, dusk: 0.5, night: 0 }, walk: 1.2, flee: 8, alertRadius: 26, skittish: true, alertTime: 2.5, groupSize: [1, 1], bodyHits: 5, bigKillChance: 0.22, wander: 6, weapon: "rifle",
    danger: { charge: 9.4, warn: 1, surprise: 5, reach: 1.9, giveUp: 7 },
    body: { rx: 0.78, rz: 1.32, cz: 0.2 }, vital: { rx: 0.32, rz: 0.34, cz: 0.62 }, height: 2.2,
    flavor: "The king of the slopes. Nothing else up here is this big, or this angry when hit." },
  // The Old Mine (js/game/mine.js): bow country. `zones` = the chambers a species lives in (gallery, den, lake, tunnel); `flier`
  // flutters through the air instead of walking; `sleeps` lies still until you come too close (then it charges like a bear);
  // `danger.stalk` makes a predator follow you silently and pounce when your back stays turned (hunting.js, stalk state).
  { id: "cave_bat", name: "Cave Bat", kind: "mammal", size: "small", flier: true, model: "cave-bat", grounds: ["mine"], zones: ["gallery"], value: 58, xp: 12, weightKg: [0.02, 0.05],
    weights: { dawn: 3, day: 3, dusk: 3, night: 3 }, walk: 2.2, flee: 7.5, alertRadius: 5.5, alertTime: 0.5, groupSize: [2, 4], bodyHits: 1, wander: 6,
    body: { rx: 0.28, rz: 0.26, cz: 0 }, vital: { rx: 0.14, rz: 0.13, cz: 0.06 }, height: 2,
    flavor: "Hangs by its feet in the dark and goes off like a thrown handful of rags." },
  { id: "cave_salamander", name: "Cave Salamander", kind: "mammal", size: "small", model: "cave-salamander", grounds: ["mine"], zones: ["lake"], value: 130, xp: 24, weightKg: [0.1, 0.3],
    weights: { dawn: 2, day: 2, dusk: 2, night: 2 }, walk: 0.5, flee: 2.6, alertRadius: 3.5, alertTime: 0.9, groupSize: [1, 2], bodyHits: 1, wander: 2.5,
    body: { rx: 0.17, rz: 0.4, cz: -0.02 }, vital: { rx: 0.1, rz: 0.12, cz: 0.2 }, height: 0.25,
    flavor: "Pale as a candle and about as quick to move. It likes the wet rocks at the lake." },
  { id: "mountain_lion", name: "Mountain Lion", kind: "mammal", size: "big", model: "mountain-lion", grounds: ["mine"], zones: ["gallery", "tunnel", "den", "lake"], value: 410, xp: 80, weightKg: [45, 90],
    weights: { dawn: 0.6, day: 0.6, dusk: 0.6, night: 0.6 }, walk: 1.5, flee: 9, alertRadius: 8, alertTime: 2, groupSize: [1, 1], bodyHits: 4, bigKillChance: 0.35, wander: 8, weapon: "bow",
    danger: { charge: 11, warn: 0.35, surprise: 3.2, reach: 1.7, giveUp: 5, stalk: { dist: 8.5, speed: 4.4, patience: 6, backCos: -0.15, beamCos: 0.9, beamRange: 13, light: 1.2, backoff: 3.5, rebuffs: 3, pounceDist: 10, maxTime: 70, lose: 26 } },
    body: { rx: 0.34, rz: 0.88, cz: 0 }, vital: { rx: 0.16, rz: 0.18, cz: 0.44 }, height: 1.2,
    flavor: "It never makes a sound. You only notice the two green coins that follow your light." },
  { id: "cave_bear", name: "Cave Bear", kind: "mammal", size: "big", model: "cave-bear", grounds: ["mine"], zones: ["den"], sleeps: true, value: 510, xp: 95, weightKg: [220, 420],
    weights: { dawn: 0.45, day: 0.45, dusk: 0.45, night: 0.45 }, walk: 1.1, flee: 7, alertRadius: 7, alertTime: 2.5, groupSize: [1, 1], bodyHits: 5, bigKillChance: 0.25, wander: 3, weapon: "longbow",
    danger: { charge: 9, warn: 1, surprise: 5.5, reach: 1.9, giveUp: 6 },
    body: { rx: 0.7, rz: 1.25, cz: 0.15 }, vital: { rx: 0.3, rz: 0.32, cz: 0.58 }, height: 2,
    flavor: "Sleeps through the winters, the summers and most visitors. Don't count yourself among the last." },
  // Legends: they only show up when their conditions are met (ground, time of day, weather), at most once per game day,
  // and they are warier than their kin. `weapon` is advice only (a clue fact), never a hard lock. Nell's rumour board
  // can pin one: its spawn is then guaranteed after HUNT_TUNING.pityN other groups that met the conditions.
  { id: "game_old_one_ear", name: "Old One-Ear", kind: "mammal", size: "big", model: "old-one-ear", legend: true, grounds: ["woods"], times: ["night"], value: 2000, xp: 320, weightKg: [150, 210],
    weights: { night: 0.5 }, walk: 1.2, flee: 7, alertRadius: 11, alertTime: 2.6, groupSize: [1, 1], bodyHits: 4, wander: 5,
    body: { rx: 0.65, rz: 1.18, cz: -0.03 }, vital: { rx: 0.21, rz: 0.23, cz: 0.54 }, height: 1.6,
    flavor: "The oldest boar of the woods. One ear folded, both eyes sharp." },
  { id: "game_white_stag", name: "White Stag", kind: "mammal", size: "big", model: "white-stag", legend: true, grounds: ["heath"], times: ["dawn"], weather: ["clear"], value: 5000, xp: 500, weightKg: [140, 210],
    weights: { dawn: 0.5 }, walk: 1.5, flee: 9, alertRadius: 15, alertTime: 2, groupSize: [1, 1], bodyHits: 3, wander: 7,
    body: { rx: 0.44, rz: 0.95, cz: 0 }, vital: { rx: 0.18, rz: 0.19, cz: 0.5 }, height: 2.3,
    flavor: "Pale as frost on the heather. Most people only ever see where it stood." },
  { id: "game_ghost_goose", name: "Ghost Goose", kind: "bird", size: "small", model: "ghost-goose", legend: true, grounds: ["marsh"], times: ["dawn", "dusk"], weather: ["fog"], value: 3200, xp: 420, weightKg: [4, 6],
    weights: { dawn: 0.5, dusk: 0.5 }, walk: 1.0, flee: 9.5, alertRadius: 12, alertTime: 1.2, groupSize: [1, 1], bodyHits: 1, wander: 4,
    body: { rx: 0.26, rz: 0.42, cz: 0 }, vital: { rx: 0.1, rz: 0.11, cz: 0.17 }, height: 0.75,
    flavor: "A grey goose that only comes with the fog, and leaves with it." },
  { id: "game_golden_pheasant", name: "Golden Pheasant", kind: "bird", size: "small", model: "golden-pheasant", legend: true, grounds: ["marsh"], spawnNear: "pool", times: ["dawn"], weather: ["rain"], value: 2600, xp: 380, weightKg: [1.2, 1.9],
    weights: { dawn: 0.5 }, walk: 1.0, flee: 9.5, alertRadius: 9, alertTime: 0.9, groupSize: [1, 1], bodyHits: 1, wander: 3,
    body: { rx: 0.24, rz: 0.34, cz: 0 }, vital: { rx: 0.09, rz: 0.1, cz: 0.15 }, height: 0.58,
    flavor: "Honey and copper feathers. It struts along the reeds when the rain keeps everyone else indoors." },
  { id: "game_pale_queen", name: "The Pale Queen", kind: "mammal", size: "big", model: "pale-queen", legend: true, grounds: ["mine"], zones: ["den", "gallery", "tunnel"], moon: "new", weapon: "bow", value: 20000, xp: 1100, weightKg: [55, 80],
    weights: { dawn: 0.5, day: 0.5, dusk: 0.5, night: 0.5 }, walk: 1.5, flee: 9.5, alertRadius: 10, alertTime: 2, groupSize: [1, 1], bodyHits: 4, bigKillChance: 0.3, wander: 8,
    danger: { charge: 12, warn: 0.3, surprise: 3.6, reach: 1.7, giveUp: 5, stalk: { dist: 9, speed: 4.8, patience: 5, backCos: -0.15, beamCos: 0.9, beamRange: 13, light: 1.5, backoff: 3, rebuffs: 4, pounceDist: 10.5, maxTime: 80, lose: 28 } },
    body: { rx: 0.36, rz: 0.92, cz: 0 }, vital: { rx: 0.16, rz: 0.18, cz: 0.46 }, height: 1.25,
    flavor: "White as a candle flame, and she knows the mine better than you ever will. Only on moonless nights." },
  { id: "game_silverhorn", name: "Silverhorn Ram", kind: "mammal", size: "big", model: "silverhorn-ram", legend: true, grounds: ["highlands"], times: ["day"], weapon: "rifle", value: 16000, xp: 1000, weightKg: [100, 150],
    weights: { day: 0.5 }, walk: 1.2, flee: 7.5, alertRadius: 30, skittish: true, alertTime: 2.4, groupSize: [1, 1], bodyHits: 3, wander: 5,
    body: { rx: 0.44, rz: 0.82, cz: 0 }, vital: { rx: 0.18, rz: 0.19, cz: 0.44 }, height: 1.75,
    flavor: "Curled horns like polished silver. It watches the whole slope at once." },
];
export const GAME_LEGENDS = GAME_SPECIES.filter(s => s.legend);
export const GAME_BY_ID = Object.fromEntries(GAME_SPECIES.map(s => [s.id, s]));
// A clean (vital) kill keeps the full value; a kill after body hits is worth less.
// Regular wildlife can roll any tier. Named legends always have Legendary rarity and their own base price.
export const GAME_RARITY_WEIGHTS = { common: 0.96, rare: 0.035, legendary: 0.005 };
export const GAME_QUALITY = { clean: { label: "Clean", mult: 1 }, good: { label: "Good", mult: 0.75 } };

// Free casting: hold to charge, release to cast. The distance goes from `min` to `max[rod tier]`. A cast that lands far
// from the shore (up to `depthFull` units out) raises the rare weights a little, by up to `depthRare`.
export const CAST = {
  min: 3, max: [8, 10, 12, 14, 16], chargeMs: 1100, tapCharge: 0.08,
  depthFull: 6, depthRare: 0.15,
};

// Fish bag tiers: how many sellable fish you can carry.
export const BAGS = [
  { id: "bag_pouch", name: "Canvas Pouch", price: 0, slots: 8 },
  { id: "bag_basket", name: "Fishing Basket", price: 900, slots: 14 },
  { id: "bag_creel", name: "Big Creel", price: 15000, slots: 20 },
];

// Home cellar (cold storage under the house): tier 0 = no cellar yet. Cheap on purpose, well below a rod tier and the bags;
// items inside are safe, count for restoration hand-ins and are never sold from there (js/game/cellar.js).
export const CELLAR = [
  { tier: 0, name: "Cellar hatch", price: 0, slots: 0 },
  { tier: 1, name: "Cold Cellar", price: 400, slots: 24 },
  { tier: 2, name: "Deep Cellar", price: 1500, slots: 48 },
];

// Weather: rolled per time-of-day slot (deterministic per save, see weather.js). It shifts the fishing odds
// and brings out weather-only species (FISH entries with a `weather` list).
export const WEATHER_TYPES = ["clear", "rain", "fog", "storm"];
export const WEATHER = {
  clear: { label: "Clear", rareWeightMult: 1, biteWaitMult: 1, burstMult: 1, hint: "" },
  rain: { label: "Rain", rareWeightMult: 1.1, biteWaitMult: 0.8, burstMult: 1, hint: "Fish bite faster in the rain" },
  fog: { label: "Fog", rareWeightMult: 1.25, biteWaitMult: 1, burstMult: 1, hint: "Rare fish rise in the fog" },
  storm: { label: "Storm", rareWeightMult: 1.4, biteWaitMult: 0.9, burstMult: 1.15, hint: "Wild fights, but rare fish are about" },
};
// Chance weights per time of day; `stay` = chance the previous slot's weather carries on. A new game's first dawn is clear.
export const WEATHER_WEIGHTS = {
  dawn: { clear: 66, rain: 6, fog: 28, storm: 0 },
  day: { clear: 82, rain: 10, fog: 4, storm: 4 },
  dusk: { clear: 75, rain: 12, fog: 7, storm: 6 },
  night: { clear: 72, rain: 12, fog: 10, storm: 6 },
};
export const WEATHER_STAY = 0.25;



/** @typedef {"calm"|"darting"|"zigzag"|"heavy"|"frenzy"} Behavior */

// art: illustration parameters for portraits (colors, body shape, markings, mouth/fin extras)
// Optional bait requires an exact bait id: worm (free default), cricket, minnow, glowbait, shrimp or squidstrip.
// Casts provide no bait until that system is live, so bait-specific fish stay out of current catch tables.
export const FISH = [
  { id: "lake_bluegill", name: "Bluegill", location: "lake", times: ["dawn", "day", "dusk"], baseValue: 6, sizeCm: [12, 24], behavior: "calm", assetId: "fish_bluegill", flavor: "Blue cheeks, orange tummy, always first to the bait.", art: { color: "#4f7fa6", back: "#2f5878", belly: "#f0b04a", fin: "#3d6688", shape: "deep", pattern: "bars", patternColor: "#2b4f6e", ear: "#1f2f45", len: 0.62, h: 0.44 } },
  { id: "lake_largemouth_bass", name: "Largemouth Bass", location: "lake", times: ["dawn", "day", "dusk", "night"], baseValue: 9, sizeCm: [28, 48], behavior: "darting", assetId: "fish_largemouth_bass", flavor: "Its mouth is bigger than its manners.", art: { color: "#7c9650", back: "#4e6630", belly: "#ece5bd", fin: "#6f8446", shape: "bass", pattern: "band", patternColor: "#3e4f26", mouth: "big", len: 0.82, h: 0.34 } },
  { id: "lake_catfish", name: "Catfish", location: "lake", times: ["dawn", "dusk", "night"], baseValue: 12, sizeCm: [35, 70], behavior: "heavy", assetId: "fish_catfish", flavor: "Whiskers for every occasion.", art: { color: "#6e655b", back: "#4a433c", belly: "#d8cbb3", fin: "#57504a", shape: "catfish", pattern: "mottle", patternColor: "#4f4740", mouth: "barbels", len: 0.92, h: 0.26 } },
  { id: "lake_northern_pike", name: "Northern Pike", location: "mountainLake", times: ["dawn", "day"], baseValue: 84, sizeCm: [45, 85], behavior: "zigzag", assetId: "fish_northern_pike", flavor: "Lurks in the reeds, grinning.", art: { color: "#7f9656", back: "#4d6334", belly: "#efe8c4", fin: "#b56a3a", shape: "pike", pattern: "lightspots", patternColor: "#e7e2b0", mouth: "duck", len: 1, h: 0.2 } },
  { id: "lake_golden_carp", name: "Golden Carp", location: "forestRiver", times: ["dawn", "dusk", "night"], baseValue: 64, sizeCm: [25, 60], behavior: "frenzy", assetId: "fish_golden_carp", flavor: "Shines like a coin someone wished upon.", art: { color: "#e6a92c", back: "#c9781c", belly: "#fbe29a", fin: "#e8893a", shape: "carp", pattern: "scales", patternColor: "#b8661a", mouth: "barbels", shine: true, len: 0.78, h: 0.38 } },

  { id: "lake_zander", name: "Zander", location: "mountainLake", times: ["dusk", "night"], baseValue: 80, sizeCm: [40, 80], behavior: "darting", assetId: "fish_zander", flavor: "Glassy eyes made for moonlit hunting.", art: { color: "#9aa58a", back: "#56664f", belly: "#eeeadb", fin: "#7d8a70", shape: "bass", pattern: "bars", patternColor: "#4a5642", spiny: true, iris: "#eef0d4", len: 0.9, h: 0.26 } },
  { id: "lake_pumpkinseed", name: "Pumpkinseed", location: "forestLake", times: ["dawn", "day", "dusk"], baseValue: 17, sizeCm: [10, 20], behavior: "calm", assetId: "fish_pumpkinseed", flavor: "Painted like a sunset in a pond.", art: { color: "#c9a24a", back: "#6a8a5a", belly: "#f08a3a", fin: "#8a9a5a", shape: "deep", pattern: "waves", patternColor: "#3fa3b8", ear: "#d8403a", len: 0.58, h: 0.46 } },

  // Odd catches (special creatures): rarer in the fish table (weight), some need a minimum gear tier to show up at all.
  { id: "lake_crayfish", name: "Crayfish", location: "forestRiver", times: ["dawn", "night"], baseValue: 200, sizeCm: [8, 15], behavior: "darting", special: true, weight: 0.09, assetId: "odd_crayfish", flavor: "Snips at the bait, then backs off politely.", art: { color: "#b8583e", back: "#7a3322", belly: "#eaa27a", fin: "#c86a48", limb: "#a84c34", shape: "lobster", pattern: "none", patternColor: "#7a3322" } },
  { id: "lake_snapping_turtle", name: "Snapping Turtle", location: "forestLake", times: ["dusk", "night"], baseValue: 120, sizeCm: [25, 45], behavior: "heavy", special: true, weight: 0.07, gear: { line: 1 }, assetId: "odd_snapping_turtle", flavor: "Grumpy looking, secretly a softie.", art: { color: "#6a7440", back: "#3e4626", belly: "#d8c890", fin: "#8a8a5a", shape: "turtle", pattern: "mottle", patternColor: "#3a4222", ridges: true, iris: "#e0b040" } },
  { id: "lake_rudd", name: "Rudd", location: "lake", times: ["dawn", "day", "dusk", "night"], baseValue: 10, sizeCm: [12, 28], behavior: "calm", assetId: "fish_rudd", flavor: "Turns its rudder-red fins toward the morning sun.", art: { color: "#b0a94f", back: "#706d39", belly: "#f2db8d", fin: "#d65f46", shape: "deep", pattern: "scales", patternColor: "#8f7534", len: 0.7, h: 0.47 } },
  { id: "lake_bitterling", name: "Bitterling", location: "forestRiver", times: ["day", "dusk"], baseValue: 38, sizeCm: [5, 11], behavior: "darting", assetId: "fish_bitterling", flavor: "Tiny enough to hide behind a lily stem.", art: { color: "#b98eb5", back: "#514772", belly: "#f6d9cd", fin: "#e995a0", shape: "deep", pattern: "band", patternColor: "#6654b7", len: 0.55, h: 0.5 } },
  { id: "lake_stickleback", name: "Stickleback", location: "lake", times: ["day", "dusk", "night"], baseValue: 9, sizeCm: [4, 10], behavior: "zigzag", assetId: "fish_stickleback", flavor: "Three little spines and a very big opinion.", art: { color: "#869357", back: "#4f6039", belly: "#f6ecc7", fin: "#dc795a", shape: "slim", pattern: "vbars", patternColor: "#435837", len: 0.66, h: 0.25 } },
  { id: "lake_pond_snail", name: "Ramshorn Snail", location: "lake", times: ["dawn", "day", "night"], baseValue: 52, sizeCm: [2, 5], behavior: "calm", special: true, weight: 0.09, assetId: "odd_pond_snail", flavor: "Carries a whole spiral staircase on its back.", art: { portrait: "ramshorn", color: "#af7e61", back: "#75483e", belly: "#f0cdb0", fin: "#d8a481", shape: "turtle", pattern: "none", patternColor: "#f0c399" } },
  { id: "lake_rain_dace", name: "Rain Dace", location: "lake", times: ["dawn", "dusk"], weather: ["rain"], baseValue: 15, sizeCm: [12, 26], behavior: "darting", assetId: "fish_rain_dace", flavor: "Each silver fleck looks like a raindrop on a window.", art: { color: "#78a6af", back: "#375970", belly: "#d8f3ed", fin: "#97c2a8", shape: "slim", pattern: "lightspots", patternColor: "#e2eee2", len: 0.82, h: 0.2 } },

  // Forest Lake
  { id: "forest_lake_brook_trout", name: "Brook Trout", location: "forestLake", times: ["dawn", "day", "dusk", "night"], baseValue: 26, sizeCm: [22, 48], behavior: "zigzag", assetId: "fish_lake_brook_trout", flavor: "Its orange fins flicker under the cedar roots.", art: { color: "#63754e", back: "#3b5549", belly: "#eeab73", fin: "#da8666", shape: "trout", pattern: "lightspots", patternColor: "#f8dc7d", len: 0.85, h: 0.3 } },
  { id: "forest_lake_copper_dace", name: "Copper Dace", location: "forestLake", times: ["dawn", "day"], baseValue: 18, sizeCm: [9, 20], behavior: "darting", assetId: "fish_lake_copper_dace", flavor: "Flashes like a copper penny tossed into the shallows.", art: { color: "#b77b54", back: "#6a453f", belly: "#f6d8a0", fin: "#df9d63", shape: "slim", pattern: "band", patternColor: "#99543c", len: 0.75, h: 0.22 } },
  { id: "forest_lake_chub", name: "Lake Chub", location: "forestLake", times: ["day", "dusk", "night"], baseValue: 20, sizeCm: [11, 25], behavior: "calm", assetId: "fish_lake_chub", flavor: "Circles the same sunken branch every evening.", art: { color: "#73928a", back: "#405955", belly: "#efedc8", fin: "#c4a367", shape: "bass", pattern: "scales", patternColor: "#496658", len: 0.66, h: 0.34 } },
  { id: "forest_lake_white_sucker", name: "White Sucker", location: "forestLake", times: ["dawn", "dusk", "night"], baseValue: 22, sizeCm: [22, 54], behavior: "heavy", assetId: "fish_lake_white_sucker", flavor: "Tidies the gravel one tiny pebble at a time.", art: { color: "#a4917e", back: "#594f48", belly: "#ede0bc", fin: "#b49273", shape: "carp", pattern: "vbars", patternColor: "#735e51", len: 0.83, h: 0.29 } },
  { id: "forest_lake_cisco", name: "Cisco", location: "forestLake", times: ["dawn", "day", "night"], baseValue: 21, sizeCm: [18, 38], behavior: "darting", assetId: "fish_lake_cisco", flavor: "A little silver arrow that always travels with friends.", art: { color: "#a3bacc", back: "#435777", belly: "#e8eaf0", fin: "#7f9db6", shape: "slim", pattern: "none", patternColor: "#546e91", len: 0.87, h: 0.23 } },
  { id: "forest_lake_mudpuppy", name: "Mudpuppy", location: "forestLake", times: ["dusk", "night"], baseValue: 100, sizeCm: [19, 37], behavior: "calm", special: true, weight: 0.07, assetId: "odd_lake_mudpuppy", flavor: "Wears feathery gills like the ends of a winter scarf.", art: { portrait: "mudpuppy", color: "#896f6c", back: "#50454e", belly: "#e1bda3", fin: "#b97c83", shape: "eel", pattern: "dots", patternColor: "#493c47" } },
  { id: "forest_lake_mist_smelt", name: "Mist Smelt", location: "forestLake", times: ["dawn", "day"], weather: ["fog"], baseValue: 34, sizeCm: [13, 25], behavior: "darting", assetId: "fish_lake_mist_smelt", flavor: "Pale as a breath on cold glass.", art: { color: "#a8b8ba", back: "#68798a", belly: "#f4f8e9", fin: "#b2c6c7", shape: "slim", pattern: "glow", patternColor: "#f5f4dd", len: 0.84, h: 0.18 } },
  // Pier fish (`pier`: project id, any project site; see castSite in projects.js): only in the fish table while the player casts from the finished Forest Lake Pier (see pierStand in projects.js).
  { id: "forest_lake_sturgeon", name: "Lake Sturgeon", location: "forestLake", times: ["dusk", "night"], pier: "forestPier", baseValue: 58, sizeCm: [100, 180], behavior: "heavy", assetId: "fish_lake_sturgeon", flavor: "An old armoured giant that glides under the planks without a ripple.", art: { color: "#6f6f58", back: "#3c4236", belly: "#dad2b2", fin: "#585c4a", shape: "sturgeon", pattern: "scutes", patternColor: "#cdc4a0", mouth: "barbels", len: 1, h: 0.22 } },
  { id: "forest_lake_muskellunge", name: "Muskellunge", location: "forestLake", times: ["dawn", "day"], pier: "forestPier", baseValue: 50, sizeCm: [70, 130], behavior: "frenzy", assetId: "fish_lake_muskellunge", flavor: "A long shadow by the pilings, patient as the pier itself.", art: { color: "#8d9b62", back: "#4a5a36", belly: "#ece4bc", fin: "#a8864a", shape: "pike", pattern: "vbars", patternColor: "#4e5b34", mouth: "duck", len: 1, h: 0.22 } },
  { id: "forest_lake_freshwater_jelly", name: "Freshwater Jellyfish", location: "forestLake", times: ["day", "dusk"], pier: "forestPier", baseValue: 190, sizeCm: [3, 6], behavior: "sting", special: true, weight: 0.07, assetId: "odd_freshwater_jelly", flavor: "A glass button of a bell, drifting through the lantern light.", art: { color: "#cfe6e2", back: "#9cc7c8", belly: "#eefaf6", fin: "#bde0d4", shape: "jelly", pattern: "rings", patternColor: "#7fb7a8" } },
  // Island fish (`pier: "islandBridge"`): they bite only while the player casts from Tern Isle or the finished Island Bridge (pierStand in projects.js).
  { id: "sea_bluefin_trevally", name: "Bluefin Trevally", location: "sea", times: ["dawn", "day"], pier: "islandBridge", baseValue: 170, sizeCm: [45, 110], behavior: "frenzy", assetId: "fish_bluefin_trevally", flavor: "An electric-blue hunter that bursts through the shallows around the bridge piers.", art: { color: "#86adc6", back: "#2c5f8e", belly: "#e8eff0", fin: "#e3bb4c", shape: "deep", pattern: "dots", patternColor: "#4cb8ea", len: 0.86, h: 0.5 } },
  { id: "sea_rainbow_parrotfish", name: "Rainbow Parrotfish", location: "sea", times: ["day", "dusk"], pier: "islandBridge", baseValue: 135, sizeCm: [30, 70], behavior: "darting", assetId: "fish_rainbow_parrotfish", flavor: "Crunches coral all day and leaves the island's white sand behind.", art: { color: "#5db8a8", back: "#2b7f8d", belly: "#f3bccb", fin: "#e8719c", shape: "bass", pattern: "scales", patternColor: "#2a6f7c", mouth: "duck", len: 0.78, h: 0.45 } },
  { id: "sea_lionfish", name: "Lionfish", location: "sea", times: ["dusk", "night", "dawn"], pier: "islandBridge", baseValue: 480, sizeCm: [18, 38], behavior: "sting", special: true, weight: 0.07, assetId: "odd_lionfish", flavor: "Wears a mane of venomous spines and drifts under the lantern light like it owns the place.", art: { color: "#c25a42", back: "#7c2e26", belly: "#f4dcc6", fin: "#e9a46c", shape: "deep", pattern: "vbars", patternColor: "#f5e5d4", len: 0.7, h: 0.5 } },
  // Lit-water fish (`pier: "lighthouse"`, the id of the project): only in the Sea Shore table at dusk and night while the cast lands in the finished lighthouse's lit water (litWater in js/game/lighthouse.js).
  { id: "lighthouse_lantern_pollock", name: "Lantern-eye Pollock", location: "sea", times: ["dusk", "night"], pier: "lighthouse", baseValue: 118, sizeCm: [35, 80], behavior: "zigzag", assetId: "fish_lantern_pollock", flavor: "Follows the sweeping beam round and round, eyes lit like two tiny lamps.", art: { color: "#8f9fae", back: "#3c4f66", belly: "#eef0e6", fin: "#667a90", shape: "bass", pattern: "glow", patternColor: "#ffe9a4", iris: "#fff2b8", eyeR: 8.5, len: 0.9, h: 0.3 } },
  { id: "lighthouse_moonsilver_squid", name: "Moonsilver Squid", location: "sea", times: ["night"], pier: "lighthouse", baseValue: 430, sizeCm: [25, 55], behavior: "ink", special: true, weight: 0.07, assetId: "odd_moonsilver_squid", flavor: "Rises into the beam and turns to quicksilver, then thinks better of it.", art: { color: "#c4d2e2", back: "#7c93b2", belly: "#f4f6fc", fin: "#a9bad2", shape: "squid", pattern: "spots", patternColor: "#fff5c8" } },
  { id: "lighthouse_beacon_eel", name: "Beacon Eel", location: "sea", times: ["dusk", "night"], pier: "lighthouse", baseValue: 470, sizeCm: [70, 160], behavior: "frenzy", special: true, weight: 0.05, gear: { line: 1 }, assetId: "odd_beacon_eel", flavor: "Lights a row of little lamps along its flank, in time with the tower.", art: { color: "#3f5a6e", back: "#22364a", belly: "#aebfc8", fin: "#35506a", shape: "eel", pattern: "glow", patternColor: "#ffd884", thick: 10, eyeR: 3.6 } },
  { id: "legend_cedar_crown", name: "Cedar Crown", location: "forestLake", times: ["dawn"], baseValue: 800, sizeCm: [62, 98], behavior: "boss", legendary: true, assetId: "fish_cedar_crown", flavor: "A fan of cedar fronds sways above its eyes.",
    hunt: { bucket: "dawn", window: [0.1, 0.46], gear: { rod: 1 }, chance: 0.25, clue: "Watch Forest Lake early at dawn with a Fiberglass Rod. Look for a crown the colour of autumn leaves." },
    art: { color: "#b99352", back: "#546749", belly: "#f4dea0", fin: "#c86f44", shape: "carp", pattern: "crystal", patternColor: "#e8d898", len: 0.92, h: 0.47, shine: true } },

  { id: "river_trout", name: "Trout", location: "river", times: ["dawn", "day", "dusk"], baseValue: 28, sizeCm: [25, 55], behavior: "darting", assetId: "fish_trout", flavor: "Speckled like a freshly baked loaf.", art: { color: "#8d9d6b", back: "#5c6e46", belly: "#f2e0c8", fin: "#8c8a62", shape: "trout", pattern: "spots", patternColor: "#3a3a2a", stripe: "#e0848a", len: 0.84, h: 0.28 } },
  { id: "river_salmon", name: "Salmon", location: "forestRiver", times: ["dawn", "dusk"], baseValue: 62, sizeCm: [40, 80], behavior: "zigzag", assetId: "fish_salmon", flavor: "Swims home against every current.", art: { color: "#b8bfc4", back: "#5c7188", belly: "#f4eee6", fin: "#7a8898", shape: "salmon", pattern: "spots", patternColor: "#34404e", stripe: "#e9a78e", len: 0.9, h: 0.3 } },
  { id: "river_perch", name: "Perch", location: "river", times: ["dawn", "day", "dusk"], baseValue: 26, sizeCm: [18, 35], behavior: "calm", assetId: "fish_perch", flavor: "Stripy, spiky and very sure of itself.", art: { color: "#b9ab4a", back: "#7b7a2e", belly: "#f2e8b0", fin: "#e0703e", shape: "deep", pattern: "bars", patternColor: "#4a4a1c", spiny: true, len: 0.66, h: 0.37 } },
  { id: "river_carp", name: "Carp", location: "river", times: ["dawn", "day", "dusk", "night"], baseValue: 33, sizeCm: [35, 75], behavior: "heavy", assetId: "fish_carp", flavor: "Grows old and wise in the slow bends.", art: { color: "#9a8250", back: "#6c5832", belly: "#e2cf9c", fin: "#8c6c40", shape: "carp", pattern: "scales", patternColor: "#6a522c", mouth: "barbels", len: 0.82, h: 0.38 } },
  { id: "river_sturgeon", name: "Sturgeon", location: "river", times: ["dusk", "night"], baseValue: 60, sizeCm: [60, 120], behavior: "heavy", assetId: "fish_sturgeon", flavor: "Wears armour older than the village.", art: { color: "#6a747c", back: "#434b52", belly: "#d6d3c8", fin: "#565f66", shape: "sturgeon", pattern: "scutes", patternColor: "#e8e4d6", mouth: "barbels", len: 1, h: 0.22 } },

  { id: "river_barbel", name: "Barbel", location: "forestRiver", times: ["day", "night"], baseValue: 52, sizeCm: [35, 70], behavior: "heavy", assetId: "fish_barbel", flavor: "Snuffles the gravel for snacks with four whiskers.", art: { color: "#b0925e", back: "#6a5432", belly: "#efe0c0", fin: "#cc7a46", shape: "trout", pattern: "mottle", patternColor: "#7a6038", mouth: "barbels", len: 0.86, h: 0.26 } },
  { id: "river_char", name: "Arctic Char", location: "mountainLake", times: ["dawn", "day", "dusk"], baseValue: 70, sizeCm: [25, 50], behavior: "zigzag", assetId: "fish_char", flavor: "Blushes bright red in cold water.", art: { color: "#86a088", back: "#46584a", belly: "#ec6038", fin: "#e0583a", shape: "salmon", pattern: "lightspots", patternColor: "#f6d2a8", len: 0.84, h: 0.28 } },

  { id: "river_eel", name: "River Eel", location: "river", times: ["dusk", "night"], baseValue: 164, sizeCm: [50, 110], behavior: "zigzag", special: true, weight: 0.16, assetId: "odd_river_eel", flavor: "Slides through your fingers like a wet ribbon.", art: { color: "#6e6a3c", back: "#3a3a22", belly: "#d8c890", fin: "#5a5a32", shape: "eel", pattern: "none", patternColor: "#3a3a22" } },
  { id: "river_electric_eel", name: "Electric Eel", location: "river", times: ["night"], baseValue: 270, sizeCm: [90, 200], behavior: "jolt", special: true, weight: 0.12, gear: { line: 1 }, assetId: "odd_electric_eel", flavor: "Hums like a kettle about to boil.", art: { color: "#4e5c5c", back: "#2a3438", belly: "#e8a040", fin: "#3e4c4c", shape: "eel", pattern: "zap", patternColor: "#ffe45a", thick: 11 } },
  { id: "river_sculpin", name: "Mottled Sculpin", location: "mountainLake", times: ["day", "dusk", "night"], baseValue: 52, sizeCm: [7, 19], behavior: "calm", assetId: "fish_sculpin", flavor: "Has wide fins for settling into its favourite nook.", art: { color: "#8d8264", back: "#52463b", belly: "#d4be8d", fin: "#aa9568", shape: "bass", pattern: "mottle", patternColor: "#504636", len: 0.66, h: 0.37 } },
  { id: "river_dace", name: "Longnose Dace", location: "river", times: ["dawn", "day", "night"], baseValue: 30, sizeCm: [8, 19], behavior: "darting", assetId: "fish_dace", flavor: "Peeks its long nose past every stone in the riffle.", art: { color: "#b79e75", back: "#655f49", belly: "#ead8ab", fin: "#d1976e", shape: "slim", pattern: "band", patternColor: "#67513b", len: 0.84, h: 0.24 } },
  { id: "river_mountain_whitefish", name: "Mountain Whitefish", location: "mountainLake", times: ["dusk", "night"], baseValue: 62, sizeCm: [24, 53], behavior: "heavy", assetId: "fish_mountain_whitefish", flavor: "Looks like a polished pebble with fins.", art: { color: "#a0b0b3", back: "#4d636d", belly: "#e5e6db", fin: "#829d9b", shape: "salmon", pattern: "scales", patternColor: "#697a79", len: 0.81, h: 0.32 } },
  { id: "river_stonefly", name: "Stonefly Nymph", location: "river", times: ["dawn", "day", "night"], baseValue: 163, sizeCm: [2, 6], behavior: "darting", special: true, weight: 0.055, assetId: "odd_stonefly", flavor: "Practises climbing sticks before it earns its wings.", art: { portrait: "stonefly", color: "#907243", back: "#4d4634", belly: "#dfc892", fin: "#a39059", shape: "lobster", pattern: "bands", patternColor: "#564936" } },
  { id: "river_burbot", name: "Burbot", location: "river", times: ["night"], bait: "minnow", baseValue: 55, sizeCm: [38, 81], behavior: "heavy", assetId: "fish_burbot", flavor: "Emerges after dark with one little whisker leading the way.", art: { portrait: "burbot", color: "#9f8957", back: "#544b37", belly: "#ebd7a3", fin: "#82754d", shape: "eel", pattern: "mottle", patternColor: "#574c3c" } },

  // Forest River
  { id: "forest_river_grayling", name: "Silverfin Grayling", location: "forestRiver", times: ["dawn", "day"], baseValue: 48, sizeCm: [25, 54], behavior: "darting", assetId: "fish_river_grayling", flavor: "Opens a silver sail between the shadows of the alder trees.", art: { color: "#9d98b6", back: "#4f4e76", belly: "#dcdcea", fin: "#779bad", shape: "salmon", pattern: "lightspots", patternColor: "#d1d7ed", len: 0.82, h: 0.32, sail: true } },
  { id: "forest_river_cutthroat", name: "Cutthroat Trout", location: "forestRiver", times: ["dawn", "dusk"], baseValue: 54, sizeCm: [26, 54], behavior: "zigzag", assetId: "fish_river_cutthroat", flavor: "Its two orange throat marks look like a bow tie.", art: { color: "#c0a266", back: "#526850", belly: "#efc59b", fin: "#d58e62", shape: "salmon", pattern: "dots", patternColor: "#514d49", len: 0.88, h: 0.33 } },
  { id: "forest_river_minnow", name: "Blacknose Minnow", location: "forestRiver", times: ["dawn", "day"], baseValue: 36, sizeCm: [6, 12], behavior: "darting", assetId: "fish_river_minnow", flavor: "A dark stripe runs from its little nose right to its tail.", art: { color: "#9da98f", back: "#485045", belly: "#f1eac9", fin: "#b5aa72", shape: "slim", pattern: "band", patternColor: "#2c3539", len: 0.63, h: 0.19 } },
  { id: "forest_river_darter", name: "Rainbow Darter", location: "forestRiver", times: ["day", "dusk", "night"], baseValue: 44, sizeCm: [5, 13], behavior: "zigzag", assetId: "fish_river_darter", flavor: "Fits a whole rainbow under one flat stone.", art: { color: "#d39561", back: "#435759", belly: "#f3bb7a", fin: "#8bb1af", shape: "bass", pattern: "vbars", patternColor: "#4b8599", len: 0.63, h: 0.3 } },
  { id: "forest_river_pike", name: "Chain Pickerel", location: "forestRiver", times: ["dusk", "night"], baseValue: 54, sizeCm: [37, 70], behavior: "frenzy", assetId: "fish_river_pike", flavor: "Its linked markings look like a bracelet in the weeds.", art: { color: "#869652", back: "#465636", belly: "#e6df9e", fin: "#a9a858", shape: "pike", pattern: "lightspots", patternColor: "#e6d598", len: 0.96, h: 0.21 } },
  { id: "forest_river_mussel", name: "Pearl Mussel", location: "forestRiver", times: ["day", "dusk", "night"], baseValue: 236, sizeCm: [5, 13], behavior: "heavy", special: true, weight: 0.065, assetId: "odd_river_mussel", flavor: "Keeps a shy gleam tucked inside its shell.", art: { portrait: "pearlMussel", color: "#7c8281", back: "#494956", belly: "#eadbcf", fin: "#88868f", shape: "turtle", pattern: "none", patternColor: "#e2ceba" } },
  { id: "forest_river_rain_chub", name: "Rain Chub", location: "forestRiver", times: ["day", "dusk"], weather: ["rain"], baseValue: 62, sizeCm: [17, 35], behavior: "calm", assetId: "fish_river_rain_chub", flavor: "Comes to the surface to watch the raindrops race.", art: { color: "#678b7d", back: "#385e58", belly: "#d9e8c1", fin: "#91af85", shape: "bass", pattern: "lightspots", patternColor: "#c9e9c2", len: 0.72, h: 0.39 } },
  { id: "legend_willow_warden", name: "Willow Warden", location: "forestRiver", times: ["dusk"], baseValue: 1250, sizeCm: [74, 128], behavior: "boss", legendary: true, assetId: "fish_willow_warden", flavor: "Its fins flow like willow leaves in a slow current.",
    hunt: { bucket: "dusk", window: [0.5, 0.85], gear: { reel: 2 }, chance: 0.23, clue: "In the second half of dusk at Forest River bring a Quick Reel. The long leaves that swim upstream belong to the Warden." },
    art: { color: "#96b081", back: "#3e6154", belly: "#eddfae", fin: "#73a88a", shape: "pike", pattern: "stars", patternColor: "#f3e2a2", len: 0.98, h: 0.25, shine: true } },

  // Mountain Lake
  { id: "mountain_lake_char", name: "Lake Char", location: "mountainLake", times: ["dusk", "night"], baseValue: 65, sizeCm: [40, 90], behavior: "heavy", assetId: "fish_lake_char", flavor: "Spots as pale as the stones on a high mountain path.", art: { color: "#616958", back: "#343b42", belly: "#d7c5a5", fin: "#b87050", shape: "trout", pattern: "lightspots", patternColor: "#f1dca7", len: 0.92, h: 0.35 } },
  { id: "mountain_lake_kokanee", name: "Kokanee", location: "mountainLake", times: ["day", "dusk"], baseValue: 68, sizeCm: [26, 56], behavior: "zigzag", assetId: "fish_lake_kokanee", flavor: "Wears a sunset coat and a green cap all year.", art: { color: "#cb665b", back: "#6f5054", belly: "#f2ae89", fin: "#a55751", shape: "salmon", pattern: "none", patternColor: "#4b7569", len: 0.84, h: 0.41 } },
  { id: "mountain_lake_golden_trout", name: "Golden Trout", location: "mountainLake", times: ["dawn", "day"], baseValue: 73, sizeCm: [20, 42], behavior: "darting", assetId: "fish_lake_golden_trout", flavor: "Looks like a ribbon of sunlight over the stones.", art: { color: "#d5a849", back: "#757649", belly: "#f7d686", fin: "#d98a53", shape: "trout", pattern: "band", patternColor: "#924f47", len: 0.79, h: 0.32 } },
  { id: "mountain_lake_pygmy_whitefish", name: "Pygmy Whitefish", location: "mountainLake", times: ["dawn", "night"], baseValue: 58, sizeCm: [9, 22], behavior: "calm", assetId: "fish_lake_pygmy_whitefish", flavor: "Small enough to turn around between two pebbles.", art: { color: "#91a7b2", back: "#516774", belly: "#e9e8e1", fin: "#b7b7a5", shape: "slim", pattern: "none", patternColor: "#cbd7d1", len: 0.76, h: 0.25 } },
  { id: "mountain_lake_minnow", name: "Alpine Minnow", location: "mountainLake", times: ["dawn", "day", "night"], baseValue: 60, sizeCm: [6, 15], behavior: "darting", assetId: "fish_lake_minnow", flavor: "The first fish to leave its hiding place after a cold night.", art: { color: "#729a96", back: "#416466", belly: "#f1e1b5", fin: "#d89d59", shape: "slim", pattern: "vbars", patternColor: "#e2cf86", len: 0.63, h: 0.26 } },
  { id: "mountain_lake_fairy_shrimp", name: "Fairy Shrimp", location: "mountainLake", times: ["dawn", "dusk"], baseValue: 305, sizeCm: [2, 7], behavior: "darting", special: true, weight: 0.055, assetId: "odd_lake_fairy_shrimp", flavor: "Rows upside down with more paddles than it needs.", art: { portrait: "fairyShrimp", color: "#d39f9d", back: "#875870", belly: "#f3ddc2", fin: "#dda7ae", shape: "lobster", pattern: "lightspots", patternColor: "#faf2d4" } },
  { id: "mountain_lake_cloud_char", name: "Cloud Char", location: "mountainLake", times: ["dawn", "dusk"], weather: ["fog"], baseValue: 88, sizeCm: [30, 53], behavior: "calm", assetId: "fish_lake_cloud_char", flavor: "White patches drift along its back like low clouds.", art: { color: "#a6babf", back: "#657d8a", belly: "#f4eeeb", fin: "#bdaed0", shape: "salmon", pattern: "mottle", patternColor: "#e8eaf6", len: 0.87, h: 0.35 } },
  // The Underground Lake (the Old Mine, location "mine"): two pale cave fish. The dark never changes, so they bite round the clock.
  { id: "mine_blind_cavefish", name: "Blind Cavefish", location: "mine", times: ["dawn", "day", "dusk", "night"], baseValue: 68, sizeCm: [6, 14], behavior: "calm", assetId: "fish_blind_cavefish", flavor: "Has no use for eyes and does well without them.", art: { color: "#e8d9d0", back: "#c9aaa2", belly: "#fbf1e8", fin: "#e8c9c2", shape: "slim", pattern: "none", patternColor: "#d8b8b0", len: 0.7, h: 0.28 } },
  { id: "mine_pale_eel", name: "Pale Eel", location: "mine", times: ["dusk", "night"], baseValue: 150, sizeCm: [45, 95], behavior: "zigzag", assetId: "fish_pale_eel", flavor: "Colourless, slow and quietly everywhere in the black water.", art: { color: "#dcd7cc", back: "#9fa4a8", belly: "#f4f1e8", fin: "#c9c8c0", shape: "eel", pattern: "none", patternColor: "#b4b2aa", len: 1, h: 0.2 } },
  // The secret legend of the lake: it only bites once the miner's journal was found (`hunt.secret` = the secret id in letters.js), at night under a full moon.
  { id: "legend_ghost_carp", name: "Blind Ghost Carp", location: "mine", times: ["night"], baseValue: 1300, sizeCm: [55, 90], behavior: "ink", legendary: true, assetId: "fish_ghost_carp", flavor: "Pale as a candle stub and blind as the rock. It hides in its own silt.",
    hunt: { bucket: "night", window: [0.4, 1], gear: {}, moon: "full", secret: "secret_miners_journal", chance: 0.3, clue: "Down in the black water a pale carp rises, but only for someone who has read the old shift book." },
    art: { color: "#e9e1da", back: "#c7b4b6", belly: "#fdf7f0", fin: "#e6cfd2", shape: "carp", pattern: "mottle", patternColor: "#d4bfc4", mouth: "barbels", blind: true, shine: true, len: 0.82, h: 0.38 } },
  { id: "legend_bell_of_the_tarn", name: "Bell of the Tarn", location: "mountainLake", times: ["night"], baseValue: 1450, sizeCm: [77, 128], behavior: "boss", legendary: true, assetId: "fish_bell_of_the_tarn", flavor: "The ice-blue lake rings softly when its fins meet the surface.",
    hunt: { bucket: "night", window: [0.18, 0.5], gear: { line: 2 }, chance: 0.22, clue: "Early on a Mountain Lake night listen for a bell over the water. A Braided Line can reach it." },
    art: { color: "#9b90be", back: "#514a77", belly: "#f5ddb1", fin: "#cead74", shape: "deep", pattern: "moon", patternColor: "#fff0b8", len: 0.83, h: 0.55, shine: true } },

  { id: "sea_sardine", name: "Sardine", location: "sea", times: ["dawn", "day"], baseValue: 32, sizeCm: [10, 22], behavior: "darting", assetId: "fish_sardine", flavor: "Small, shiny and never alone.", art: { color: "#8fb2c8", back: "#3d6a8c", belly: "#f1f5f6", fin: "#9ab4c4", shape: "slim", pattern: "dots", patternColor: "#26435a", len: 0.72, h: 0.22 } },
  { id: "sea_mackerel", name: "Mackerel", location: "sea", times: ["dawn", "dusk"], baseValue: 56, sizeCm: [25, 45], behavior: "zigzag", assetId: "fish_mackerel", flavor: "Wears the waves on its back.", art: { color: "#8fc0bc", back: "#2f6f78", belly: "#eef4f1", fin: "#5c8e8a", shape: "tuna", pattern: "waves", patternColor: "#153f48", finlets: true, len: 0.84, h: 0.25 } },
  { id: "sea_flounder", name: "Flounder", location: "sea", times: ["day", "dusk"], baseValue: 68, sizeCm: [25, 55], behavior: "calm", assetId: "fish_flounder", flavor: "Both eyes on one side, all the better to see you.", art: { color: "#a18a68", back: "#7e6a4c", belly: "#d9c8a4", fin: "#8e7654", shape: "flat", pattern: "orangespots", patternColor: "#df7a3c", len: 0.72, h: 0.52 } },
  { id: "sea_sea_bass", name: "Sea Bass", location: "sea", times: ["dusk", "night"], baseValue: 92, sizeCm: [35, 70], behavior: "heavy", assetId: "fish_sea_bass", flavor: "The silver knight of the jetty.", art: { color: "#9aa8b0", back: "#56656e", belly: "#eef0ec", fin: "#6c7a82", shape: "bass", pattern: "lateral", patternColor: "#3e4a52", spiny: true, len: 0.86, h: 0.32 } },
  { id: "sea_red_mullet", name: "Red Mullet", location: "sea", times: ["night", "dawn"], baseValue: 104, sizeCm: [20, 40], behavior: "darting", assetId: "fish_red_mullet", flavor: "Tastes the sand with its whiskers.", art: { color: "#e07a62", back: "#b8483c", belly: "#f7d6b8", fin: "#e59a6a", shape: "mullet", pattern: "stripe2", patternColor: "#f2c85a", mouth: "barbels", len: 0.74, h: 0.3 } },

  { id: "sea_herring", name: "Herring", location: "sea", times: ["dawn", "day", "night"], baseValue: 30, sizeCm: [18, 30], behavior: "darting", assetId: "fish_herring", flavor: "Travels in gossiping crowds of thousands.", art: { color: "#b8c8d8", back: "#3a5a8a", belly: "#f4f6f8", fin: "#8aa0b8", shape: "slim", pattern: "none", patternColor: "#3a5a8a", len: 0.7, h: 0.22 } },
  { id: "sea_cod", name: "Cod", location: "offshore", times: ["dawn", "dusk", "night"], baseValue: 150, sizeCm: [40, 90], behavior: "heavy", assetId: "fish_cod", flavor: "A single chin whisker, worn with pride.", art: { color: "#b0a270", back: "#6a6040", belly: "#efe8d4", fin: "#8a7e56", shape: "carp", pattern: "mottle", patternColor: "#6a5a3a", mouth: "chin", len: 0.86, h: 0.32 } },
  { id: "sea_pufferfish", name: "Pufferfish", location: "sea", times: ["day"], baseValue: 120, sizeCm: [15, 30], behavior: "calm", assetId: "fish_pufferfish", flavor: "Puffs up when flattered.", art: { color: "#dcc474", back: "#8a7a3a", belly: "#f8f0d8", fin: "#c8a452", shape: "puffer", pattern: "spots", patternColor: "#5a4a22", spikes: true, len: 0.6, h: 0.5 } },

  { id: "sea_moon_jelly", name: "Moon Jelly", location: "sea", times: ["night", "dawn"], baseValue: 310, sizeCm: [15, 40], behavior: "sting", special: true, weight: 0.091, assetId: "odd_moon_jelly", flavor: "Floats past like a lost lampshade.", art: { color: "#d8e4f4", back: "#a8bce0", belly: "#f4f8ff", fin: "#cbbbe8", shape: "jelly", pattern: "rings", patternColor: "#e89ac0" } },
  { id: "sea_squid", name: "Common Squid", location: "sea", times: ["dusk", "night"], baseValue: 390, sizeCm: [30, 60], behavior: "ink", special: true, weight: 0.078, assetId: "odd_squid", flavor: "Leaves a polite puff of ink as a goodbye.", art: { color: "#ec9a8a", back: "#c0605a", belly: "#fbe0d8", fin: "#e0806a", shape: "squid", pattern: "spots", patternColor: "#b04a44" } },
  { id: "sea_shore_crab", name: "Shore Crab", location: "sea", times: ["day", "dusk"], baseValue: 260, sizeCm: [8, 18], behavior: "heavy", special: true, weight: 0.104, assetId: "odd_shore_crab", flavor: "Waves one claw hello, the other goodbye.", art: { color: "#d8743c", back: "#a04a24", belly: "#f0c890", fin: "#e0824a", limb: "#c86434", shape: "crab", pattern: "spots", patternColor: "#a04a24" } },
  { id: "sea_spotted_ray", name: "Spotted Ray", location: "sea", times: ["day", "dusk"], baseValue: 420, sizeCm: [40, 90], behavior: "calm", special: true, weight: 0.078, assetId: "odd_spotted_ray", flavor: "Glides like a kite that forgot the wind.", art: { color: "#c0a878", back: "#7a6a48", belly: "#f0e8d8", fin: "#9a8660", shape: "ray", pattern: "spots", patternColor: "#4a3e28" } },
  { id: "sea_moray", name: "Moray Eel", location: "sea", times: ["dusk", "night"], baseValue: 450, sizeCm: [60, 150], behavior: "darting", special: true, weight: 0.065, gear: { line: 1 }, assetId: "odd_moray", flavor: "Lives in a rock and always looks surprised.", art: { color: "#8c9c3e", back: "#5a6a2a", belly: "#d8d890", fin: "#7a8a36", shape: "eel", pattern: "mottle", patternColor: "#34401a", mouth: "moray", thick: 11.5, eyeR: 3.8 } },
  { id: "sea_mimic_octopus", name: "Mimic Octopus", location: "sea", times: ["day", "dusk"], baseValue: 600, sizeCm: [30, 60], behavior: "tentacle", special: true, weight: 0.052, gear: { rod: 1 }, assetId: "odd_mimic_octopus", flavor: "Pretends to be a rock, a fish and, once, a boot.", art: { color: "#d8a878", back: "#8a5a38", belly: "#f4dcc0", fin: "#c89060", limb: "#c89264", shape: "octopus", pattern: "bands", patternColor: "#5a3a24" } },
  { id: "sea_wrasse", name: "Painted Wrasse", location: "sea", times: ["day", "dusk"], baseValue: 92, sizeCm: [20, 46], behavior: "darting", assetId: "fish_wrasse", flavor: "Turquoise brushstrokes curl along its cheeks.", art: { color: "#b77d87", back: "#3a6e70", belly: "#eed5a6", fin: "#70aaa2", shape: "bass", pattern: "band", patternColor: "#bee3b8", len: 0.74, h: 0.35 } },
  { id: "sea_mullet", name: "Grey Mullet", location: "sea", times: ["dawn", "day", "night"], baseValue: 72, sizeCm: [28, 59], behavior: "calm", assetId: "fish_mullet", flavor: "Puts on a silver show just where the waves go quiet.", art: { color: "#9cabae", back: "#556974", belly: "#e9e6d9", fin: "#879898", shape: "mullet", pattern: "scales", patternColor: "#566c78", len: 0.84, h: 0.29 } },
  { id: "sea_sole", name: "Sole", location: "sea", times: ["dusk", "night"], baseValue: 94, sizeCm: [22, 46], behavior: "calm", assetId: "fish_sole", flavor: "Lies on the sand like a slipper left by the tide.", art: { portrait: "sole", color: "#a78863", back: "#6d5142", belly: "#ebcf9f", fin: "#be9f70", shape: "flat", pattern: "dots", patternColor: "#6a5943", len: 0.79, h: 0.4 } },
  { id: "sea_seahorse", name: "Seahorse", location: "sea", times: ["day", "dusk"], baseValue: 340, sizeCm: [8, 16], behavior: "calm", special: true, weight: 0.055, assetId: "odd_seahorse", flavor: "Curls its tail around sea grass when the current picks up.", art: { portrait: "seahorse", color: "#d29c62", back: "#955b49", belly: "#f4dca6", fin: "#d7aa72", shape: "eel", pattern: "bands", patternColor: "#f0c993" } },
  { id: "sea_sand_smelt", name: "Sand Smelt", location: "sea", times: ["dawn"], baseValue: 70, sizeCm: [9, 17], behavior: "darting", assetId: "fish_sand_smelt", flavor: "A thin silver line that vanishes when the sun comes up.", art: { color: "#abb6a2", back: "#607d83", belly: "#ecead2", fin: "#99b9b1", shape: "slim", pattern: "band", patternColor: "#eaf7ea", len: 0.77, h: 0.16 } },

  { id: "offshore_tuna", name: "Tuna", location: "offshore", times: ["dawn", "day"], baseValue: 144, sizeCm: [70, 140], behavior: "heavy", assetId: "fish_tuna", flavor: "Built like a torpedo, sails like a dream.", art: { color: "#8ea4bc", back: "#1f3a62", belly: "#e8ecf0", fin: "#e8c23a", shape: "tuna", pattern: "none", patternColor: "#1f3a62", finlets: true, len: 0.9, h: 0.4 } },
  { id: "offshore_swordfish", name: "Swordfish", location: "offshore", times: ["night"], baseValue: 250, sizeCm: [100, 220], behavior: "frenzy", assetId: "fish_swordfish", flavor: "Brings its own sword to every fight.", art: { color: "#6f86a0", back: "#34465e", belly: "#d6dde4", fin: "#3e5068", shape: "billfish", pattern: "none", patternColor: "#34465e", mouth: "sword", len: 1, h: 0.26 } },
  { id: "offshore_marlin", name: "Marlin", location: "offshore", times: ["dawn", "day", "dusk"], baseValue: 290, sizeCm: [120, 250], behavior: "zigzag", assetId: "fish_marlin", flavor: "Raises its sail and races the boat.", art: { color: "#5d8cbc", back: "#1d4a7e", belly: "#e2eaf2", fin: "#2d5f9a", shape: "billfish", pattern: "vbars", patternColor: "#a9d0f0", mouth: "spear", sail: true, len: 1, h: 0.3 } },
  { id: "offshore_mahi_mahi", name: "Mahi-Mahi", location: "offshore", times: ["dawn", "day", "dusk"], baseValue: 184, sizeCm: [60, 120], behavior: "darting", assetId: "fish_mahi_mahi", flavor: "All the colours of a tropical sunset.", art: { color: "#5aa86a", back: "#2e7a8a", belly: "#f0d84a", fin: "#3a8a9a", shape: "mahi", pattern: "dots", patternColor: "#2e6a8a", len: 0.92, h: 0.34 } },
  { id: "offshore_blue_shark", name: "Blue Shark", location: "offshore", times: ["dusk", "night"], baseValue: 220, sizeCm: [90, 190], behavior: "frenzy", assetId: "fish_blue_shark", flavor: "Sleek, blue and a little shy.", art: { color: "#5f86ba", back: "#35599a", belly: "#eef2f6", fin: "#43669e", shape: "shark", pattern: "none", patternColor: "#35599a", mouth: "shark", len: 1, h: 0.26 } },

  { id: "offshore_barracuda", name: "Barracuda", location: "offshore", times: ["dawn", "day", "dusk"], baseValue: 156, sizeCm: [60, 150], behavior: "darting", assetId: "fish_barracuda", flavor: "All teeth and good intentions.", art: { color: "#b8c4cc", back: "#4a5a6a", belly: "#f0f4f4", fin: "#6a7a8a", shape: "pike", pattern: "vbars", patternColor: "#3a4a5a", mouth: "fangs", len: 1, h: 0.2 } },
  { id: "offshore_flying_fish", name: "Flying Fish", location: "offshore", times: ["day"], baseValue: 116, sizeCm: [20, 40], behavior: "zigzag", assetId: "fish_flying_fish", flavor: "Has seen the boat from above.", art: { color: "#8ab4d8", back: "#2a5a8a", belly: "#f0f4f8", fin: "#a8c8e8", shape: "slim", pattern: "none", patternColor: "#2a5a8a", wings: true, len: 0.74, h: 0.22 } },

  { id: "offshore_sea_turtle", name: "Sea Turtle", location: "offshore", times: ["day", "dusk"], baseValue: 470, sizeCm: [60, 120], behavior: "calm", special: true, weight: 0.078, gear: { line: 1 }, assetId: "odd_sea_turtle", flavor: "Old, wise and in no rush to be caught.", art: { color: "#7a8a4a", back: "#4a5a2a", belly: "#e8e0b0", fin: "#9ab080", shape: "turtle", pattern: "plates", patternColor: "#e0d8a0" } },
  { id: "offshore_manta_ray", name: "Manta Ray", location: "offshore", times: ["dawn", "day"], baseValue: 570, sizeCm: [200, 450], behavior: "calm", special: true, weight: 0.065, gear: { rod: 2 }, assetId: "odd_manta_ray", flavor: "Somersaults for fun at sunrise.", art: { color: "#3e4e68", back: "#222c40", belly: "#f4f4f0", fin: "#3a4a64", shape: "ray", manta: true, pattern: "patches", patternColor: "#eef0f2" } },
  { id: "offshore_lions_mane", name: "Lion's Mane Jelly", location: "offshore", times: ["dusk", "night"], baseValue: 520, sizeCm: [50, 200], behavior: "sting", special: true, weight: 0.065, assetId: "odd_lions_mane", flavor: "Wears a magnificent mane of ribbons.", art: { color: "#eca446", back: "#c0602a", belly: "#fbd890", fin: "#f0b060", shape: "jelly", mane: true, pattern: "none", patternColor: "#c0602a" } },
  { id: "offshore_hammerhead", name: "Hammerhead Shark", location: "offshore", times: ["dusk", "night"], baseValue: 680, sizeCm: [150, 350], behavior: "frenzy", special: true, weight: 0.052, gear: { line: 2 }, assetId: "odd_hammerhead", flavor: "Sees both sides of every story.", art: { color: "#8c9caa", back: "#56687a", belly: "#f0f2f4", fin: "#66788a", shape: "shark", pattern: "none", patternColor: "#56687a", mouth: "shark", hammer: true, len: 1, h: 0.26 } },
  { id: "offshore_whale_shark", name: "Whale Shark", location: "offshore", times: ["day"], baseValue: 990, sizeCm: [400, 900], behavior: "heavy", special: true, weight: 0.039, gear: { rod: 2, reel: 2 }, assetId: "odd_whale_shark", flavor: "The gentlest giant, dotted like a starry night.", art: { color: "#4e6e8e", back: "#2a4a6a", belly: "#eef2f4", fin: "#3e5e7e", shape: "whaleshark", pattern: "lightspots", patternColor: "#eef4f8", mouth: "wide", len: 1, h: 0.3 } },
  { id: "offshore_bonito", name: "Bonito", location: "offshore", times: ["dawn", "day"], baseValue: 175, sizeCm: [42, 83], behavior: "darting", assetId: "fish_bonito", flavor: "Dashes past the boat in tidy diagonal stripes.", art: { color: "#899fb1", back: "#36536c", belly: "#e4e8e4", fin: "#597a93", shape: "tuna", pattern: "vbars", patternColor: "#3a627b", len: 0.87, h: 0.29 } },
  { id: "offshore_pomfret", name: "Silver Pomfret", location: "offshore", times: ["dawn", "day", "dusk", "night"], baseValue: 191, sizeCm: [33, 70], behavior: "calm", assetId: "fish_pomfret", flavor: "A little silver kite sailing below the surface.", art: { color: "#adb5bb", back: "#5c6e7c", belly: "#edf1e9", fin: "#718698", shape: "deep", pattern: "none", patternColor: "#e7eaff", len: 0.66, h: 0.53 } },
  { id: "offshore_wahoo", name: "Wahoo", location: "offshore", times: ["dusk", "night"], baseValue: 241, sizeCm: [85, 170], behavior: "frenzy", assetId: "fish_wahoo", flavor: "The stripes are still there when the fish is standing still.", art: { color: "#5b84a3", back: "#27486d", belly: "#dfebed", fin: "#526b9a", shape: "pike", pattern: "vbars", patternColor: "#b4def6", len: 0.99, h: 0.22 } },
  { id: "offshore_paper_nautilus", name: "Paper Nautilus", location: "offshore", times: ["dawn", "night"], baseValue: 910, sizeCm: [15, 34], behavior: "tentacle", special: true, weight: 0.043, assetId: "odd_paper_nautilus", flavor: "Folds itself away in a shell as delicate as paper.", art: { portrait: "paperNautilus", color: "#bb927f", back: "#695162", belly: "#eee6ca", fin: "#d5b198", shape: "octopus", pattern: "lightspots", patternColor: "#eddac8" } },
  { id: "offshore_oilfish", name: "Oilfish", location: "trench", times: ["night"], bait: "squidstrip", baseValue: 460, sizeCm: [70, 145], behavior: "heavy", assetId: "fish_oilfish", flavor: "Slides through the dark with the sheen of an ink bottle.", art: { color: "#817674", back: "#423d4d", belly: "#cdc1a8", fin: "#635967", shape: "pike", pattern: "scales", patternColor: "#ad9178", len: 0.95, h: 0.28 } },

  { id: "trench_lanternfish", name: "Lanternfish", location: "trench", times: ["dawn", "day", "dusk", "night"], baseValue: 158, sizeCm: [5, 15], behavior: "darting", assetId: "fish_lanternfish", flavor: "Carries its own night-lights.", art: { color: "#5a6a8e", back: "#2a3450", belly: "#aab6d2", fin: "#4a5878", shape: "slim", pattern: "glow", patternColor: "#8ff0ff", iris: "#bfe8f0", len: 0.66, h: 0.24 } },
  { id: "trench_viperfish", name: "Viperfish", location: "trench", times: ["dawn", "day", "night"], baseValue: 290, sizeCm: [20, 35], behavior: "frenzy", assetId: "fish_viperfish", flavor: "Its fangs are too big for its mouth, which it finds embarrassing.", art: { color: "#3e4e62", back: "#1a2430", belly: "#7a8aa0", fin: "#2e3c4e", shape: "slim", pattern: "glow", patternColor: "#7ad8ff", mouth: "fangs", len: 0.8, h: 0.2 } },
  { id: "trench_anglerfish", name: "Anglerfish", location: "trench", times: ["dawn", "dusk", "night"], baseValue: 450, sizeCm: [20, 60], behavior: "heavy", assetId: "fish_anglerfish", flavor: "Always brings a lamp to the party.", art: { color: "#7a6a58", back: "#3e3228", belly: "#b0a290", fin: "#54463a", shape: "angler", pattern: "mottle", patternColor: "#4a3c30", mouth: "angler", patternGlow: "#ffe38a", len: 0.7, h: 0.46 } },
  { id: "trench_coelacanth", name: "Coelacanth", location: "trench", times: ["dawn", "day", "dusk"], baseValue: 580, sizeCm: [100, 200], behavior: "heavy", assetId: "fish_coelacanth", flavor: "Older than the dinosaurs and not in a hurry.", art: { color: "#40628f", back: "#1e3456", belly: "#7090b8", fin: "#2e5080", shape: "bass", pattern: "lightspots", patternColor: "#e8eef8", len: 0.92, h: 0.32 } },

  { id: "trench_firefly_squid", name: "Firefly Squid", location: "trench", times: ["dusk", "night"], baseValue: 550, sizeCm: [5, 10], behavior: "ink", special: true, weight: 0.104, assetId: "odd_firefly_squid", flavor: "Sparkles like a pocketful of stars.", art: { color: "#4262aa", back: "#2a3a78", belly: "#8aa0e0", fin: "#3a52a0", shape: "squid", pattern: "glow", patternColor: "#6ae4ff" } },
  { id: "trench_lantern_shark", name: "Lantern Shark", location: "trench", times: ["dawn", "night"], baseValue: 610, sizeCm: [20, 45], behavior: "darting", special: true, weight: 0.091, assetId: "odd_lantern_shark", flavor: "The smallest shark, glowing to fit in.", art: { color: "#40404e", back: "#22222e", belly: "#5a6a8a", fin: "#34343f", shape: "shark", pattern: "glow", patternColor: "#7ae0ff", mouth: "shark", iris: "#9ae8f0", len: 0.8, h: 0.24 } },
  { id: "trench_starlight_jelly", name: "Starlight Jelly", location: "trench", times: ["night"], baseValue: 740, sizeCm: [20, 50], behavior: "sting", special: true, weight: 0.078, assetId: "odd_starlight_jelly", flavor: "Blinks in slow constellations.", art: { color: "#6e5ebc", back: "#3a2e7a", belly: "#b8a8f0", fin: "#8a7ad8", shape: "jelly", pattern: "stars", patternColor: "#fff4a0" } },
  { id: "trench_lumen_eel", name: "Lumen Eel", location: "trench", times: ["night"], baseValue: 920, sizeCm: [60, 130], behavior: "jolt", special: true, weight: 0.065, assetId: "odd_lumen_eel", flavor: "Nobody knows where it plugs itself in.", art: { color: "#2e5060", back: "#14283a", belly: "#4a8aa0", fin: "#24485a", shape: "eel", pattern: "lateral", patternColor: "#9affe0", iris: "#bff8ea" } },
  { id: "trench_starfin_shark", name: "Starfin Shark", location: "trench", times: ["dusk", "night"], baseValue: 1380, sizeCm: [180, 320], behavior: "frenzy", special: true, weight: 0.039, gear: { reel: 4 }, assetId: "odd_starfin_shark", flavor: "Its fins leave a trail of sparkles through the dark.", art: { color: "#2e3e70", back: "#182450", belly: "#c8d4f0", fin: "#5a6ac0", shape: "shark", pattern: "stars", patternColor: "#fff0a0", mouth: "shark", shine: true, len: 1, h: 0.27 } },
  { id: "trench_giant_squid", name: "Giant Squid", location: "trench", times: ["night"], baseValue: 1530, sizeCm: [400, 1200], behavior: "tentacle", special: true, weight: 0.033, gear: { rod: 4, line: 4 }, assetId: "odd_giant_squid", flavor: "Has the biggest eyes in the ocean, all the better to see you.", art: { color: "#cc5e4c", back: "#8a3228", belly: "#f0b0a0", fin: "#b04a3c", shape: "squid", pattern: "spots", patternColor: "#8a3228", eyeR: 9 } },

  { id: "trench_grenadier", name: "Grenadier", location: "trench", times: ["dawn", "night"], baseValue: 301, sizeCm: [45, 110], behavior: "heavy", assetId: "fish_grenadier", flavor: "Its tail tapers away like the end of a long ribbon.", art: { portrait: "grenadier", color: "#9e8299", back: "#534762", belly: "#cfc3c8", fin: "#967796", shape: "eel", pattern: "dots", patternColor: "#e7c6de" } },
  { id: "trench_cusk_eel", name: "Cusk Eel", location: "trench", times: ["dawn", "day", "dusk"], baseValue: 358, sizeCm: [42, 90], behavior: "zigzag", assetId: "fish_cusk_eel", flavor: "Its two little chin fins feel the way along the bottom.", art: { portrait: "cuskEel", color: "#aa947d", back: "#594b56", belly: "#e6ceb1", fin: "#b5998f", shape: "eel", pattern: "bands", patternColor: "#654d63" } },
  { id: "trench_tripodfish", name: "Tripod Fish", location: "trench", times: ["dawn", "day", "dusk", "night"], baseValue: 386, sizeCm: [21, 44], behavior: "calm", assetId: "fish_tripodfish", flavor: "Props itself up on three fins to watch dinner float past.", art: { color: "#87798e", back: "#4d405b", belly: "#d5c3c3", fin: "#807493", shape: "slim", pattern: "none", patternColor: "#c0aacf", len: 0.87, h: 0.21 } },
  { id: "trench_dumbo", name: "Dumbo Octopus", location: "trench", times: ["day", "dusk"], baseValue: 1730, sizeCm: [17, 37], behavior: "calm", special: true, weight: 0.043, assetId: "odd_dumbo", flavor: "Flaps two soft ear-like fins and drifts away.", art: { portrait: "dumbo", color: "#b98fae", back: "#775777", belly: "#f0cbd9", fin: "#dfafc1", shape: "octopus", pattern: "lightspots", patternColor: "#fee0db" } },
  { id: "trench_barreleye", name: "Barreleye", location: "trench", times: ["night"], bait: "glowbait", baseValue: 510, sizeCm: [13, 24], behavior: "darting", assetId: "fish_barreleye", flavor: "Looks up through the clear dome over its head.", art: { color: "#76938c", back: "#3c6075", belly: "#b9d9ce", fin: "#618aa4", shape: "bass", pattern: "glow", patternColor: "#b9f68f", len: 0.64, h: 0.34 } },

  // Giants: only at the trawler's bow with the harpoon. A harpoon round (see HARPOON_GAME) comes before the reel fight.
  { id: "trench_narwhal", name: "Narwhal", location: "trench", times: ["dawn", "night"], baseValue: 1380, sizeCm: [400, 550], behavior: "darting", giant: true, weight: 1, harpoon: { hits: 2, speed: 0.34, width: 0.13 }, assetId: "giant_narwhal", flavor: "The unicorn of the sea, and it knows it.", art: { color: "#a8b4bc", back: "#5e6c78", belly: "#eef0ee", fin: "#6e7c88", shape: "whale", pattern: "mottle", patternColor: "#4a5864", tusk: true, len: 0.8 } },
  { id: "trench_orca", name: "Orca", location: "trench", times: ["day", "dusk", "night"], baseValue: 1720, sizeCm: [550, 900], behavior: "frenzy", giant: true, weight: 0.8, harpoon: { hits: 3, speed: 0.38, width: 0.13 }, assetId: "giant_orca", flavor: "Travels with family and always says hello.", art: { color: "#24262c", back: "#15161a", belly: "#f4f4f0", fin: "#1e2026", shape: "whale", pattern: "none", patternColor: "#f4f4f0", orca: true, dorsal: "tall", len: 0.82 } },
  { id: "trench_humpback", name: "Humpback Whale", location: "trench", times: ["dawn", "day", "dusk"], baseValue: 2000, sizeCm: [1200, 1600], behavior: "heavy", giant: true, weight: 0.7, harpoon: { hits: 3, speed: 0.3, width: 0.16 }, assetId: "giant_humpback", flavor: "Sings long songs about the ones that got away.", art: { color: "#4e5a6e", back: "#2e3848", belly: "#e6e8ea", fin: "#3e4a5e", shape: "whale", pattern: "spots", patternColor: "#dfe4ea", grooves: true, flippers: true, len: 1 } },
  { id: "trench_sperm_whale", name: "Sperm Whale", location: "trench", times: ["dusk", "night"], baseValue: 2380, sizeCm: [1100, 1800], behavior: "heavy", giant: true, weight: 0.5, harpoon: { hits: 3, speed: 0.36, width: 0.14 }, assetId: "giant_sperm_whale", flavor: "Dives deeper than anyone, just to think.", art: { color: "#5e5a5c", back: "#3a3638", belly: "#8a8486", fin: "#4a4648", shape: "whale", pattern: "mottle", patternColor: "#7a7476", boxHead: true, len: 1 } },

  // Weather-only species: they join their location's table only while the listed weather lasts.
  { id: "lake_tench", name: "Tench", location: "forestLake", times: ["dawn", "day", "dusk"], weather: ["rain"], baseValue: 31, sizeCm: [25, 55], behavior: "heavy", assetId: "fish_tench", flavor: "Wears velvet and never hurries — and loves a rainy day.", art: { color: "#71893c", back: "#3f5524", belly: "#dcc86c", fin: "#4b5f2b", shape: "carp", pattern: "scales", patternColor: "#3b4b21", mouth: "barbels", len: 0.8, h: 0.34 } },
  { id: "river_grayling", name: "Grayling", location: "river", times: ["dawn", "day", "dusk"], weather: ["fog"], baseValue: 52, sizeCm: [25, 50], behavior: "darting", assetId: "fish_grayling", flavor: "Carries a flag on its back like a tiny sailboat.", art: { color: "#a0a8b4", back: "#4e5a6c", belly: "#ecebe4", fin: "#8e5f94", shape: "trout", pattern: "spots", patternColor: "#2e3440", sail: true, len: 0.84, h: 0.28 } },
  { id: "sea_garfish", name: "Garfish", location: "sea", times: ["day", "dusk", "night"], weather: ["storm"], baseValue: 130, sizeCm: [50, 90], behavior: "zigzag", assetId: "fish_garfish", flavor: "A green-boned needle that rides the storm waves.", art: { color: "#74b2a0", back: "#2e6a78", belly: "#eef2e8", fin: "#4a8a8a", shape: "pike", pattern: "lateral", patternColor: "#1e4a58", mouth: "duck", len: 1, h: 0.16 } },
  { id: "offshore_moonfish", name: "Moonfish", location: "offshore", times: ["dawn", "day", "dusk"], weather: ["fog"], baseValue: 330, sizeCm: [80, 150], behavior: "heavy", assetId: "fish_moonfish", flavor: "Round as the moon, warm-blooded and proud of it.", art: { color: "#dc6470", back: "#8a3052", belly: "#f2b4a8", fin: "#e84a3a", shape: "deep", pattern: "lightspots", patternColor: "#f6ecdc", len: 0.8, h: 0.5 } },
  { id: "offshore_great_white", name: "Great White", location: "offshore", times: ["day", "dusk", "night"], weather: ["storm"], baseValue: 400, sizeCm: [250, 450], behavior: "frenzy", assetId: "fish_great_white", flavor: "A big softie with a big smile, out only when the storm rolls in.", art: { color: "#8c98a4", back: "#4e5a66", belly: "#f2f2ee", fin: "#5a6672", shape: "shark", pattern: "none", patternColor: "#4e5a66", mouth: "grin", len: 1, h: 0.3 } },
  // Legendary hunts never appear in the normal fish tables; they can only bite
  // in their precise time window (bucket + share of that bucket) at their spot, with the listed minimum gear tiers.
  // Their baseValue is the final price basis (no rarity multiplier).
  { id: "legend_old_whiskers", name: "Old Whiskers", location: "lake", times: ["night"], baseValue: 700, sizeCm: [110, 160], behavior: "boss", legendary: true, assetId: "fish_old_whiskers", flavor: "The grandfather of every catfish in the lake.",
    hunt: { bucket: "night", window: [0.5, 1], gear: { rod: 2, line: 2 }, chance: 0.25, clue: "Late in the night, when the lamps burn low, something ancient stirs under the lake pier." },
    art: { color: "#4a5a3e", back: "#2a3522", belly: "#cdbb8e", fin: "#34422c", shape: "catfish", pattern: "mottle", patternColor: "#7a8a52", mouth: "barbels", shine: true, len: 1, h: 0.3 } },
  { id: "legend_silver_ghost", name: "Silver Ghost", location: "river", times: ["dawn"], baseValue: 900, sizeCm: [80, 120], behavior: "boss", legendary: true, assetId: "fish_silver_ghost", flavor: "Seen by many, landed by none.",
    hunt: { bucket: "dawn", window: [0, 0.5], gear: { reel: 2, line: 1 }, chance: 0.25, clue: "In the first mist of dawn, a pale shape races upstream. Only a quick reel keeps up with it." },
    art: { color: "#e2eaf0", back: "#9fb2c6", belly: "#ffffff", fin: "#c6d4e0", shape: "salmon", pattern: "spots", patternColor: "#8aa0b8", stripe: "#c8e4ff", shine: true, len: 0.95, h: 0.3 } },
  { id: "legend_coral_queen", name: "Coral Queen", location: "sea", times: ["dusk"], baseValue: 1600, sizeCm: [55, 85], behavior: "boss", legendary: true, assetId: "fish_coral_queen", flavor: "The reef bows as she passes.",
    hunt: { bucket: "dusk", window: [0.25, 0.75], gear: { rod: 2, line: 2 }, chance: 0.25, clue: "When the sunset paints the jetty, the queen of the reef rises for a look." },
    art: { color: "#ff7d7a", back: "#d8405a", belly: "#ffdcc4", fin: "#ffb040", shape: "deep", pattern: "stripe2", patternColor: "#ffe08a", spiny: true, shine: true, len: 0.72, h: 0.46 } },
  { id: "legend_abyssal_king", name: "Abyssal King", location: "offshore", times: ["night"], baseValue: 5000, sizeCm: [260, 420], behavior: "boss", legendary: true, assetId: "fish_abyssal_king", flavor: "The deep's own crown, sword and sail.",
    hunt: { bucket: "night", window: [0, 0.5], gear: { rod: 3, reel: 3, line: 3 }, chance: 0.25, clue: "Far offshore, early in the night, the deep answers only to a master's rod, reel and line." },
    art: { color: "#4a3d86", back: "#1e1848", belly: "#9a8ae0", fin: "#7a5cff", shape: "billfish", pattern: "vbars", patternColor: "#bba6ff", mouth: "sword", sail: true, shine: true, len: 1, h: 0.3 } },

  // Mythics: legendary hunts with extra conditions on top of the time window and gear — the moon (full / new, from the
  // day counter), a completed location, a number of species found, a learned skill or a player level.
  { id: "myth_crystal_koi", name: "Crystal Koi", location: "lake", times: ["dawn"], baseValue: 1200, sizeCm: [40, 70], behavior: "boss", legendary: true, mythic: true, assetId: "myth_crystal_koi", flavor: "Some say it is made of frozen dawn light.",
    hunt: { bucket: "dawn", window: [0, 0.4], gear: {}, complete: "lake", chance: 0.2, clue: "Find every fish the lake has to offer, and at first light a koi of glass may come to see who you are." },
    art: { color: "#d8f0f4", back: "#9ad0e0", belly: "#ffffff", fin: "#f4c0dc", shape: "carp", pattern: "crystal", patternColor: "#ffffff", iris: "#f08ac0", shine: true, len: 0.8, h: 0.38 } },
  { id: "myth_two_headed_trout", name: "Two-Headed Trout", location: "river", times: ["day"], baseValue: 1500, sizeCm: [35, 60], behavior: "boss", legendary: true, mythic: true, assetId: "myth_two_headed_trout", flavor: "Argues with itself about which way to swim.",
    hunt: { bucket: "day", window: [0.4, 0.6], gear: { rod: 1 }, complete: "river", chance: 0.2, clue: "At high noon, when every river fish knows your name, a trout turns up that can't make up its minds." },
    art: { color: "#9aae78", back: "#5c6e46", belly: "#f4e4cc", fin: "#9a9068", shape: "trout", pattern: "spots", patternColor: "#3a3a2a", stripe: "#f08a9a", twoHead: true, shine: true, len: 0.84, h: 0.3 } },
  { id: "myth_moonglow", name: "Moonglow Fish", location: "sea", times: ["night"], baseValue: 3000, sizeCm: [30, 55], behavior: "boss", legendary: true, mythic: true, assetId: "myth_moonglow", flavor: "Only rises when the full moon lays a path on the water.",
    hunt: { bucket: "night", window: [0.2, 0.8], gear: { line: 2 }, moon: "full", chance: 0.25, clue: "Under a full moon, from the shore, something glows back at the sky." },
    art: { color: "#e8eef8", back: "#a8b8d8", belly: "#fffbe8", fin: "#d4dcf0", shape: "deep", pattern: "moon", patternColor: "#ffe48a", iris: "#8ab0ff", shine: true, len: 0.66, h: 0.44 } },
  { id: "myth_island_turtle", name: "Island Turtle", location: "sea", times: ["day"], baseValue: 4000, sizeCm: [150, 260], behavior: "boss", legendary: true, mythic: true, assetId: "myth_island_turtle", flavor: "A tiny island with a palm tree, and a turtle underneath.",
    hunt: { bucket: "day", window: [0.3, 0.7], gear: { rod: 2 }, minSpecies: 30, chance: 0.2, clue: "Old sailors say one of the little islands swims. It only visits anglers who have seen thirty kinds of creature." },
    art: { color: "#8a9a5a", back: "#566a3a", belly: "#efe2b0", fin: "#a8b880", shape: "turtle", pattern: "plates", patternColor: "#e8d8a0", island: true, shine: true } },
  { id: "myth_ghost_ship_fish", name: "Ghost-Ship Fish", location: "offshore", times: ["night"], baseValue: 5000, sizeCm: [90, 160], behavior: "boss", legendary: true, mythic: true, assetId: "myth_ghost_ship_fish", flavor: "On moonless nights, you can hear it creak.",
    hunt: { bucket: "night", window: [0.5, 1], gear: { reel: 2 }, moon: "new", chance: 0.25, clue: "Late on a moonless night, far offshore, a sail that isn't a sail cuts through the dark." },
    art: { color: "#b0d4cc", back: "#5a8a84", belly: "#eaf4f0", fin: "#dce8e0", shape: "salmon", pattern: "planks", patternColor: "#4a6a64", sail: true, iris: "#bff0e0", shine: true, len: 0.9, h: 0.3 } },
  { id: "myth_sea_serpent", name: "Sea Serpent", location: "offshore", times: ["dusk"], baseValue: 7000, sizeCm: [400, 700], behavior: "boss", legendary: true, mythic: true, assetId: "myth_sea_serpent", flavor: "Friendly, enormous and extremely ticklish.",
    hunt: { bucket: "dusk", window: [0.5, 1], gear: { reel: 3 }, complete: "offshore", chance: 0.2, clue: "Once you know every fish of the open sea, watch the waves at late dusk: some of them have a face." },
    art: { color: "#3e9070", back: "#1e5a44", belly: "#ece4a4", fin: "#ec7c4a", shape: "serpent", pattern: "spots", patternColor: "#1e5a44", iris: "#ffd04a", shine: true } },
  { id: "myth_aurora_eel", name: "Aurora Eel", location: "trench", times: ["dawn"], baseValue: 9000, sizeCm: [80, 140], behavior: "jolt", legendary: true, mythic: true, assetId: "myth_aurora_eel", flavor: "Brings the northern lights down to the deep.",
    hunt: { bucket: "dawn", window: [0, 0.35], gear: {}, skill: "twilight_angler", chance: 0.25, clue: "Twilight anglers tell of dawn in the trench, when the deep lights up green and violet." },
    art: { color: "#4ac8a0", back: "#1e6a7a", belly: "#b8f0e0", fin: "#8a6ae0", shape: "eel", pattern: "glow", patternColor: "#eaffff", aurora: ["#5ae0a0", "#2ab0c0", "#5a70e0", "#a060e0"], iris: "#eaffff", shine: true, thick: 12 } },
  { id: "myth_kraken", name: "Kraken", location: "trench", times: ["night"], baseValue: 16000, sizeCm: [800, 1500], behavior: "kraken", legendary: true, mythic: true, harpoon: { hits: 3, speed: 0.4, width: 0.15 }, assetId: "myth_kraken", flavor: "Old as the sea, curious as a kitten and very, very big.",
    hunt: { bucket: "night", window: [0.4, 1], gear: { rod: 4, reel: 4, line: 4 }, complete: "trench", level: 12, chance: 0.15, clue: "The trench keeps its oldest secret for a seasoned angler who knows all its fish and carries the finest rod, reel and line." },
    art: { color: "#9a4478", back: "#4a1a4a", belly: "#f0b0c8", fin: "#c05a8a", limb: "#8a3a6c", shape: "kraken", pattern: "spots", patternColor: "#5a1a50", crown: "#e8dcc0", eyeR: 7, iris: "#ffd04a", shine: true } },
  // The most legendary find: only on a stormy night at the trench, for a seasoned harpooneer who has met every giant.
  { id: "myth_moby_dick", name: "Moby Dick", location: "trench", times: ["night"], baseValue: 25000, sizeCm: [1800, 2600], behavior: "boss", legendary: true, mythic: true, harpoon: { hits: 4, speed: 0.4, width: 0.15 }, assetId: "myth_moby_dick", flavor: "The great white whale. Sailors tell tales of it; it tells tales of them.",
    hunt: { bucket: "night", window: [0, 1], gear: { rod: 4, reel: 4, line: 4 }, weather: "storm", giants: true, level: 15, chance: 0.2, clue: "On a stormy night at the trench, a white whale rises for the harpooneer who has met every giant of the deep." },
    art: { color: "#eeece4", back: "#c8c4b8", belly: "#fbfaf4", fin: "#d8d4c8", shape: "whale", pattern: "scars", patternColor: "#a8a296", boxHead: true, iris: "#6a8ab0", shine: true, len: 1 } },
];

export const FISH_BY_ID = Object.fromEntries(FISH.map(f => [f.id, f]));
export const LEGENDARIES = FISH.filter(f => f.legendary);

// Collection kinds: regular fish, odd catches (special creatures), giants (harpoon), legendary hunts and mythics.
export const KINDS = ["fish", "odd", "giant", "legend", "mythic"];
export const KIND_LABELS = { fish: "Fish", odd: "Odd catches", giant: "Giants", legend: "Legends", mythic: "Myths" };
export const kindOf = f => (f.mythic ? "mythic" : f.legendary ? "legend" : f.giant ? "giant" : f.special ? "odd" : "fish");
/** Species in collection order: by location, then kind. */
/** Regular fish for Keeper milestones, orders and hunt requirements. Skips bait-only fish until bait is playable and pier fish (an optional bonus behind a project). */
export const regularAt = loc => FISH.filter(f => f.location === loc && kindOf(f) === "fish" && !f.bait && !f.pier);
// Collection milestones: purely cosmetic rewards (no gameplay bonus), claimed at the collection board once reached.
const KEEPER_NAMES = {
  lake: "Village Pond Keeper", forestLake: "Forest Lake Keeper", river: "Mountain River Keeper", forestRiver: "Forest River Keeper",
  mountainLake: "Mountain Lake Keeper", sea: "Shore Keeper", offshore: "Offshore Keeper", trench: "Trench Keeper", mine: "Cave Keeper",
};
const GROUND_TITLES = { woods: "Woods Stalker", heath: "Heath Ranger", marsh: "Marsh Fowler", highlands: "Highland Hunter", mine: "Cave Delver" };
const GROUND_PENNANTS = { woods: "#6f7f3a", heath: "#9a6a8e", marsh: "#5f8a86", highlands: "#8a7a62", mine: "#55606e" };
const PENNANT_COLORS = {
  lake: "#5f8f4e", forestLake: "#ae6b43", river: "#4f86c6", forestRiver: "#3f8772",
  mountainLake: "#9b82b2", sea: "#e0a13a", offshore: "#3f6e8c", trench: "#5a4a9a", mine: "#4d6a78",
};
export const MILESTONES = [
  ...LOCATIONS.map(loc => ({ id: `keeper_${loc}`, name: KEEPER_NAMES[loc], icon: "fish", need: { regular: loc }, reward: `${LOCATION_LABELS[loc]} pennant at home`, pennant: PENNANT_COLORS[loc] })),
  { id: "harpooneer", name: "Harpooneer", icon: "harpoon", need: { kinds: ["giant"] }, reward: "A carved whale over the fireplace", carvedWhale: true },
  { id: "curiosity", name: "Curiosity Cabinet", icon: "gem", need: { kinds: ["odd"] }, reward: "A golden bobber", goldenBobber: true },
  { id: "myth_hunter", name: "Myth Hunter", icon: "moon", need: { kinds: ["legend", "mythic"] }, reward: "A golden wristband", goldenBand: true },
  { id: "master", name: "Master of the Cove", icon: "trophy", need: { all: true }, reward: "A golden fish weathervane on your roof", weathervane: true },
  // Game: progress comes from state.huntLog (every species of a hunting ground picked up at least once).
  ...HUNT_GROUNDS.map(g => ({ id: `hunter_${g.id}`, name: GROUND_TITLES[g.id], icon: "paw", need: { game: g.id }, reward: `${g.name} pennant at home`, pennant: GROUND_PENNANTS[g.id] })),
  { id: "field_guide", name: "Field Guide", icon: "bow", need: { game: "all" }, reward: "A set of antlers on your wall at home", antlers: true },
  { id: "legend_hunter", name: "Legend Hunter", icon: "star", need: { game: "legends" }, reward: "A white stag crest over the fireplace", legendCrest: true },
];
export const COLLECTION = [...FISH].sort((a, b) => LOCATIONS.indexOf(a.location) - LOCATIONS.indexOf(b.location) || KINDS.indexOf(kindOf(a)) - KINDS.indexOf(kindOf(b)));

export const RARITIES = ["common", "rare", "legendary"];
export const RARITY_LABELS = { common: "Common", rare: "Rare", legendary: "Legendary" };
export const RARITY_MULTIPLIER = { common: 1.0, rare: 2.5, legendary: 6.0 };
export const RARITY_RANK = { common: 0, rare: 1, legendary: 2 };

// Percent weights per access type.
export const RARITY_WEIGHTS = {
  lake: { common: 88, rare: 11, legendary: 1 },
  forestLake: { common: 87, rare: 12, legendary: 1 },
  river: { common: 86, rare: 12, legendary: 2 },
  forestRiver: { common: 85, rare: 13, legendary: 2 },
  mountainLake: { common: 84, rare: 13, legendary: 3 },
  sea: { common: 83, rare: 14, legendary: 3 },
  offshore: { common: 78, rare: 18, legendary: 4 },
  trench: { common: 74, rare: 21, legendary: 5 },
  mine: { common: 84, rare: 13, legendary: 3 },
};

// Rarer fish fight longer and burst harder (not just faster everywhere).
export const RARITY_FIGHT = {
  common: { progressGain: 1.0, burstStrength: 1.0, burstEvery: 1.0 },
  rare: { progressGain: 0.82, burstStrength: 1.25, burstEvery: 0.8 },
  legendary: { progressGain: 0.66, burstStrength: 1.5, burstEvery: 0.65 },
};

// Behavior archetypes for the catch minigame fish lane (lane units are 0..1 per second).
export const BEHAVIORS = {
  calm: { speed: 0.22, retarget: [1.4, 2.4], jump: 0.25, burstSpeed: 0.45, burstTime: [0.8, 1.2], normalTime: [3.0, 4.5], tensionSpike: 1.0 },
  darting: { speed: 0.2, retarget: [0.9, 1.6], jump: 0.45, burstSpeed: 1.1, burstTime: [0.35, 0.6], normalTime: [1.6, 2.6], tensionSpike: 1.15 },
  zigzag: { speed: 0.4, retarget: [0.35, 0.6], jump: 0.3, burstSpeed: 0.7, burstTime: [0.8, 1.2], normalTime: [2.2, 3.2], tensionSpike: 1.1 },
  heavy: { speed: 0.16, retarget: [1.4, 2.2], jump: 0.25, burstSpeed: 0.4, burstTime: [1.0, 1.6], normalTime: [2.4, 3.4], tensionSpike: 2.1 },
  frenzy: { speed: 0.18, retarget: [1.2, 2.0], jump: 0.3, burstSpeed: 1.0, burstTime: [1.2, 1.8], normalTime: [2.2, 3.0], tensionSpike: 1.4 },
  boss: { speed: 0.26, retarget: [0.6, 1.2], jump: 0.4, burstSpeed: 0.95, burstTime: [1.0, 1.6], normalTime: [1.8, 2.6], tensionSpike: 1.5 },
  // Special creatures: movement like the others plus one extra rule (mech), tuned in MECHANICS.
  ink: { speed: 0.24, retarget: [0.8, 1.4], jump: 0.4, burstSpeed: 1.0, burstTime: [0.6, 1.0], normalTime: [2.0, 3.0], tensionSpike: 1.2, mech: "ink" },
  sting: { speed: 0.12, retarget: [1.6, 2.6], jump: 0.22, burstSpeed: 0.32, burstTime: [0.8, 1.2], normalTime: [3.0, 4.0], tensionSpike: 1.0, mech: "sting" },
  tentacle: { speed: 0.18, retarget: [1.0, 1.8], jump: 0.3, burstSpeed: 0.6, burstTime: [1.0, 1.4], normalTime: [2.2, 3.2], tensionSpike: 1.5, mech: "tentacle" },
  jolt: { speed: 0.22, retarget: [0.7, 1.3], jump: 0.35, burstSpeed: 0.8, burstTime: [0.6, 1.0], normalTime: [2.0, 3.0], tensionSpike: 1.2, mech: "jolt" },
  kraken: { speed: 0.24, retarget: [0.7, 1.3], jump: 0.4, burstSpeed: 0.9, burstTime: [1.0, 1.5], normalTime: [1.8, 2.6], tensionSpike: 1.6, mech: "kraken" },
};

// Extra minigame rules:
// ink — every burst starts with an ink cloud that hides the fish marker (the zone still glows when it's inside);
// sting — the jelly glows now and then; while it glows, having it inside the zone adds tension even when not reeling;
// tentacle — every burst starts with a tentacle dragging the zone away from the creature;
// jolt — the eel stops and charges (crackle), then zaps: reeling during the zap adds a chunk of tension;
// kraken — round 1 tentacles, round 2 ink, round 3 both (rounds split by the boss rage thresholds).
export const MECHANICS = {
  ink: { time: 1.2 },
  sting: { every: [2.4, 3.6], glow: 1.2, tension: 34 },
  tentacle: { time: 1.1, pull: 0.32 },
  jolt: { every: [3.0, 4.5], charge: 0.9, zap: 0.35, tension: 0.3 },
  kraken: [["tentacle"], ["ink"], ["tentacle", "ink"]],
};

// Legendary boss fights: slower progress (about twice as long) and an enraged burst at each third of the way.
// Odd catches fight a little longer than regular fish, and their rarity roll (and the giants') tops out at Rare.
export const SPECIAL_MAX_RARITY = "rare";
export const SPECIAL_FIGHT = { progressGain: 0.8 };
export const BOSS_FIGHT = { startProgress: 0.15, progressGain: 0.6, rageAt: [0.33, 0.66], rageTime: 2.6, rageSpeed: 1.35, rageTension: 1.3, placeSpeedShare: 0.6 };

export const EXHAUSTED = { speedMult: 0.55, progressGainMult: 1.2, tensionGrowthMult: 0.8, time: [1.6, 2.4] };

// Hook window at the lake; later places shorten it (LOCATION_FIGHT.hookMult). The first perfectMs of it is a perfect hook.
export const HOOK = { windowMs: 700, perfectMs: 200, perfectProgressBonus: 0.10, perfectTensionReduction: 0.10 };
export const BITE_WAIT_MS = [2000, 5000];

export const MINIGAME = {
  startProgress: 0.3,
  startTensionFrac: 0.2, // of tension limit
  progressGain: 0.26, // per second while fish inside zone
  progressLoss: 0.1, // per second while outside
  tensionGrowth: 38, // per second while holding
  tensionRecovery: 30, // per second while released
  zoneRise: 0.5, // target lane units/s while holding
  zoneFall: 0.4, // target lane units/s while released
  zoneEase: 14, // exponential easing rate toward target
};

// Gear tiers. Index 0 is free starting gear.
export const GEAR = {
  rod: [
    { id: "rod_starter", name: "Starter Rod", price: 0, zoneWidth: 0.14 },
    { id: "rod_fiberglass", name: "Fiberglass Rod", price: 160, zoneWidth: 0.2 },
    { id: "rod_carbon", name: "Carbon Rod", price: 1800, zoneWidth: 0.228 },
    { id: "rod_master", name: "Master Rod", price: 24000, zoneWidth: 0.236 },
    { id: "rod_leviathan", name: "Leviathan Rod", price: 170000, zoneWidth: 0.24 },
  ],
  reel: [
    { id: "reel_starter", name: "Starter Reel", price: 0, speed: 1.0, recovery: 1.0 },
    { id: "reel_smooth", name: "Smooth Reel", price: 145, speed: 1.36, recovery: 1.26 },
    { id: "reel_quick", name: "Quick Reel", price: 1600, speed: 1.5, recovery: 1.39 },
    { id: "reel_pro", name: "Pro Reel", price: 22000, speed: 1.54, recovery: 1.43 },
    { id: "reel_abyss", name: "Abyss Reel", price: 160000, speed: 1.56, recovery: 1.45 },
  ],
  line: [
    { id: "line_starter", name: "Starter Line", price: 0, tensionLimit: 100 },
    { id: "line_strong", name: "Strong Line", price: 145, tensionLimit: 140 },
    { id: "line_braided", name: "Braided Line", price: 1600, tensionLimit: 160 },
    { id: "line_heavy", name: "Heavy Line", price: 22000, tensionLimit: 167 },
    { id: "line_titan", name: "Titan Line", price: 160000, tensionLimit: 170 },
  ],
};

export const GEAR_SLOTS = ["rod", "reel", "line"];
export const GEAR_LABELS = { rod: "Rod", reel: "Reel", line: "Line" };

// Leveling: XP from catches, orders and first finds. XP needed from level L to L+1 grows with the level
// (see skills.xpToNext), so levels come quickly at the lake and slow down to one every hour or so at the end.
// One skill point per level gained plus a bonus point on every fifth level (SKILL_BONUS_EVERY), so the bigger tree (four
// branches) is not out of reach: 23 points at level 20 and 54 at the cap, which buys every rank (a bonus point every fifth level, two points per level from level 23).
// Levels 1-12 follow the quadratic base curve (the first hours are as quick as ever); above level 12 every step is stretched
// by up to +33% (full at level 32), so the cap of 35 lands around 28 hours of play (docs/balance.md). XP per catch depends on the place, not the price.
export const LEVEL_CAP = 35;
export const SKILL_BONUS_EVERY = 5;
// Late bonus: from this level on every level also gives a second point, so the cap (35) affords every rank of every branch (54, skills-check).
export const SKILL_BONUS_LATE_FROM = 23;
export const LEVEL_XP = { base: 150, perLevel: 80, perLevelSq: 6, stretchFrom: 12, stretchSpan: 20, stretchMax: 0.33 };
export const LOCATION_XP = { lake: 5, forestLake: 6, river: 8, forestRiver: 10, mountainLake: 12, sea: 14, offshore: 19, trench: 26, mine: 12 };
export const RARITY_XP = { common: 1, rare: 2.5, legendary: 6 };
// Extra XP factor for odd catches, giants, legends and myths (on top of their place's XP).
export const KIND_XP = { fish: 1, odd: 3, giant: 5, legend: 12, mythic: 20 };
export const XP_FIRST_CATCH = 40;
export const XP_PERFECT_HOOK = 3;
export const RESPEC_FEE_PER_LEVEL = 150;

// Skill tree: 4 branches x up to 4 tiers (the fourth, a capstone row, only exists in branches that have one). A tier opens once enough points are spent in its branch.
export const TIER_POINTS = [0, 3, 6, 10];
export const SKILL_BRANCHES = [
  { id: "angler", name: "Angler", icon: "rod", color: "#b8683a", about: "The fight" },
  { id: "naturalist", name: "Naturalist", icon: "leaf", color: "#5f8f4e", about: "Finding fish" },
  { id: "merchant", name: "Merchant", icon: "coin", color: "#c9962a", about: "Money" },
  // Opens once the player owns a weapon from Hugo (skills.branchOpen). About as wide as the others: hunting is a career of its own.
  { id: "hunter", name: "Hunter", icon: "bow", color: "#7a5a3a", about: "The hunt", needsWeapon: true },
];

// per: effect value per rank; text(rank) describes the total effect at that rank. skills.skillEffects applies them.
export const SKILLS = [
  { id: "steady_hands", branch: "angler", tier: 0, name: "Steady Hands", icon: "width", max: 3, per: 0.01, text: r => `+${+(r * 1).toFixed(1)}% catch zone width` },
  { id: "iron_grip", branch: "angler", tier: 0, name: "Iron Grip", icon: "tension", max: 3, per: 0.07, text: r => `−${r * 7}% tension build-up, +${r * 7}% tension recovery` },
  { id: "quick_reflexes", branch: "angler", tier: 1, name: "Quick Reflexes", icon: "timer", max: 2, per: 150, text: r => `+${r * 150} ms to hook a bite (+${r * 60} ms for a perfect hook)` },
  { id: "strong_arm", branch: "angler", tier: 1, name: "Strong Arm", icon: "speed", max: 3, per: 0.05, text: r => `+${r * 5}% reeling progress` },
  { id: "second_wind", branch: "angler", tier: 2, name: "Second Wind", icon: "recovery", max: 1, per: 1, text: r => (r ? "Once per fight, a snapping line drops to 50% tension instead" : "No second chance when the line would snap") },
  { id: "harpoon_hand", branch: "angler", tier: 2, name: "Harpoon Hand", icon: "harpoon", max: 2, per: 1, text: r => `+${r} spare harpoon${r === 1 ? "" : "s"} for every giant at the trawler's bow` },
  { id: "hot_streak", branch: "angler", tier: 3, name: "Hot Streak", icon: "flame", max: 2, per: 0.5, text: r => `Catch streaks add ${100 + r * 50}% of their usual value bonus (up to +${Math.round(STREAK.maxFish * STREAK.perFish * (1 + r * 0.5) * 100)}%)` },

  { id: "fish_finder", branch: "naturalist", tier: 0, name: "Fish Finder", icon: "eye", max: 1, per: 1, text: r => (r ? "See which fish can bite at a spot right now" : "Fishing spots keep their secrets") },
  { id: "patience", branch: "naturalist", tier: 0, name: "Patience", icon: "wait", max: 2, per: 0.2, text: r => `−${r * 20}% time waiting for a bite` },
  { id: "keen_eye", branch: "naturalist", tier: 1, name: "Keen Eye", icon: "gem", max: 3, per: 0.15, text: r => `+${r * 15}% chance of rare & legendary fish` },
  { id: "twilight_angler", branch: "naturalist", tier: 1, name: "Twilight Angler", icon: "moon", max: 1, per: 1, text: r => (r ? "At Dawn and Night: +30% rare chance and +30% XP" : "Dawn and Night are like any other time") },
  { id: "bait_saver", branch: "naturalist", tier: 1, name: "Thrifty Angler", icon: "bobber", max: 3, per: 0.12, text: r => `${r * 12}% of bites do not use up your bait` },
  { id: "legend_seeker", branch: "naturalist", tier: 2, name: "Legend Seeker", icon: "star", max: 1, per: 1, text: r => (r ? "Legends and myths bite twice as often in their hunt window" : "Legends keep to themselves") },

  { id: "haggler", branch: "merchant", tier: 0, name: "Haggler", icon: "coin", max: 3, per: 0.12, text: r => `+${r * 12}% sell price` },
  { id: "extra_pockets", branch: "merchant", tier: 0, name: "Extra Pockets", icon: "bag", max: 2, per: 3, text: r => `+${r * 3} bag slots` },
  { id: "cooler_master", branch: "merchant", tier: 1, name: "Big Cooler", icon: "truck", max: 2, per: 5, text: r => `+${r * 5} truck cooler slots` },
  { id: "fish_courier", branch: "merchant", tier: 1, name: "Fish Courier", icon: "crate", max: 1, per: 1, text: r => (r ? "Sell fish from your bag anywhere" : "Fish are sold at the shop only") },
  { id: "good_neighbour", branch: "merchant", tier: 1, name: "Good Neighbour", icon: "gift", max: 2, per: 0.25, text: r => `Village orders pay +${r * 25}% coins and XP` },
  { id: "cellar_keeper", branch: "merchant", tier: 2, name: "Cold Storage", icon: "cellar", max: 2, per: 6, text: r => `+${r * 6} cellar slots (once you have dug one)` },
  { id: "steady_aim", branch: "hunter", tier: 0, name: "Steady Aim", icon: "target", max: 2, per: 0.2, text: r => `The aiming circle tightens ${r * 20}% faster` },
  { id: "light_step", branch: "hunter", tier: 0, name: "Light Step", icon: "paw", max: 2, per: 0.12, text: r => `Animals notice you ${r * 12}% later` },
  { id: "clean_shot", branch: "hunter", tier: 1, name: "Clean Shot", icon: "bow", max: 2, per: 0.15, text: r => `+${r * 15}% vital zone (clean kills)` },
  { id: "quick_nock", branch: "hunter", tier: 1, name: "Quick Nock", icon: "longbow", max: 2, per: 0.12, text: r => `Reload ${r * 12}% faster` },
  { id: "wind_reader", branch: "hunter", tier: 1, name: "Wind Reader", icon: "feather", max: 2, per: 0.2, text: r => `Your scent carries ${r * 20}% less far` },
  { id: "lamp_bearer", branch: "hunter", tier: 2, name: "Shaded Lantern", icon: "flashlight", max: 1, per: 0.5, text: r => (r ? "The flashlight alerts animals half as much" : "The flashlight alerts animals sooner") },
  { id: "game_dealer", branch: "hunter", tier: 2, name: "Animal Trader", icon: "coin", max: 1, per: 0.15, text: r => (r ? "Animals sell for +15%" : "Animals sell at their plain price") },
  { id: "deadeye", branch: "hunter", tier: 3, name: "Deadeye", icon: "rifle", max: 1, per: 0.1, text: r => (r ? "A body hit on a big animal drops it 10 points more often" : "Body hits on big animals may only wound") },
  { id: "cave_calm", branch: "hunter", tier: 3, name: "Cave Calm", icon: "pickaxe", max: 1, per: 0.4, text: r => (r ? "Stalking cats wait 40% longer before they pounce" : "Stalking cats pounce on a turned back") },
  { id: "trophy_hunter", branch: "merchant", tier: 2, name: "Trophy Hunter", icon: "trophy", max: 1, per: 1, text: r => (r ? "Rare fish sell for +35%, legendary fish for +75%" : "Every fish sells at its plain price") },
];
export const SKILLS_BY_ID = Object.fromEntries(SKILLS.map(s => [s.id, s]));
