// Plain-data game state, plus (de)serialization with defensive validation for saves.
import { STARTING_COINS, DAY_LENGTH_MS, FISH_BY_ID, GEAR, GEAR_SLOTS, RARITIES, FISH, PERMITS, BAGS, STREAK, MILESTONES, VEHICLES, PROJECT_BY_ID, CELLAR, SKILLS_BY_ID } from "./content.js";

// Most slots Big Cooler and Cold Storage can add, so a save made with the skill keeps its items when it is loaded.
const COOLER_BONUS_MAX = SKILLS_BY_ID.cooler_master.max * SKILLS_BY_ID.cooler_master.per;
const CELLAR_BONUS_MAX = SKILLS_BY_ID.cellar_keeper.max * SKILLS_BY_ID.cellar_keeper.per;
import { sanitizeProjects, sanitizePlaces, missingConditions } from "./projects.js";
import { sanitizePins } from "./projectPins.js";
import { WORLD, isWalkable, TRAVEL } from "./world.js";
import { mineOpen } from "./mine.js";
import { sanitizeSkills } from "./skills.js";
import { sanitizeLakeOrder, sanitizeOrders } from "./orders.js";
import { milestoneDone } from "./collection.js";
import { emptyWardrobe, sanitizeWardrobe, checkUnlocks, enforceLook } from "./wardrobe.js";
import { sanitizeRumour } from "./rumours.js";
import { sanitizeTutorial } from "./tutorial.js";
import { sanitizeHuntTour } from "./huntTour.js";
import { MAP } from "./map.js";
import { sanitizeBait } from "./bait.js";
import { emptyCellar, MAX_CELLAR_TIER } from "./cellar.js";
import { defaultLook, migrateLook, sanitizeLook } from "./look.js";
import { defaultParking, isVehicleWalkable } from "./vehicles.js";
import { sanitizeLetters, sanitizeSecrets, SECRETS } from "./letters.js";
import { canFloat, freeSpotNear } from "./boat.js";
import { sanitizeFinds } from "./seaLife.js";
import { sanitizeClues } from "./clues.js";
import { sanitizeLeads, sanitizeLeadsSeen } from "./leads.js";
import { sanitizeTalk } from "./talk.js";
import { cleanGame, sanitizeHuntLog, sanitizeLegendSeen, sanitizeBundles, sanitizeTool, sanitizeWeapons, hunterOpen, DROP_LIMIT } from "./hunt.js";

// v2: construction-barrier unlocks + per-species best-catch records. v3: bag tier. v4: xp + skills; hook & tackle removed.
// v5: home interior (area "home"), trophy shelf, catch streak, day counter + notice-board orders. v6: weather seed.
// v7: claimed collection milestones. v8: Ironhull Trawler, harpoon and the Deep Trench as its own area.
// v9: the balance pass: a new skill tree (all points refunded), five gear tiers.
// v10: automatic discovery, size-first records, Nell's lake order, trawler survey and pinned rumour.
// v11: new-game tutorial progress (older saves never get the tour).
// v12: the open world (320 x 440 map, new coordinates, fishing permits instead of construction barriers). Older saves cannot be loaded: a New
// Game is required. They are kept untouched in storage and listed as "Old version" (see isCurrentSave).
// v13: rarity and sale records for hunted wildlife. Existing open-world saves still load.
export const SAVE_VERSION = 13;
export const TROPHY_SLOTS = 3;

export function createState(seed = (Date.now() ^ 0x5eed) >>> 0) {
  return {
    coins: STARTING_COINS,
    // Owned tier index per gear slot (tiers are sequential); equipped = highest owned.
    gear: { rod: 0, reel: 0, line: 0 },
    bag: 0, // tier index into BAGS (capacity of sellable fish)
    xp: 0, // total XP; level and skill points derive from it
    skills: {}, // { skillId: rank }
    boatOwned: false,
    trawlerSurveyed: false,
    trawlerOwned: false, // Ironhull Trawler: sails to the Deep Trench
    harpoonOwned: false, // harpoon for giants at the trawler's bow
    permits: [], // location ids of the fishing permits bought at the Permit Office (the Village Pond is always free)
    vehicles: { bike: false, truck: false },
    parked: { bike: null, truck: null },
    riding: null, // "bike", "truck", "boat" or null
    boat: null, // the owned boat's pose { x, z, heading } in the real sea (parked or ridden); null = lying at the dock berth (js/game/boat.js)
    seaFinds: [], // ids of the floating finds already taken at sea (js/game/seaLife.js)
    cooler: [], // truck cargo, same fish data as inventory
    cellar: emptyCellar(), // home cold storage: { tier: 0..2, items } (js/game/cellar.js); hand-ins may use it, selling may not
    bait: { equipped: "worm", stock: {} }, // consumable bait: worms are unlimited, the rest is bought in packs (js/game/bait.js)
    discovered: [], // species ids
    // Longest specimen per species, with rarity breaking size ties.
    records: {},
    inventory: [], // fish [{ uid, speciesId, rarity, sizeCm, value }] and game [{ uid, kind: "game", speciesId, quality, weightKg, value }]
    streak: 0, // fish landed in a row (catch streak)
    trophies: Array(TROPHY_SLOTS).fill(null), // fish on the home trophy shelf (not in the bag, not sellable)
    nextFishUid: 1,
    player: { x: WORLD.spawn.x, z: WORLD.spawn.z, facing: WORLD.spawn.facing, area: "land" },
    hero: "girl", // the body of the look: "girl" or "guy" (always equal to look.hero)
    look: defaultLook("girl"), // the character creator's choices (game/look.js), chosen at New Game and changeable at the mirror
    wardrobe: emptyWardrobe(), // outfit pieces earned from secrets, projects, milestones ...: { unlocked: ["hat:minerHat"], seen } (game/wardrobe.js)
    timeMs: 20 * 1000, // start early in Dawn
    day: 0, // in-game days passed (orders refresh at dawn)
    ordersSeenDay: 0, // last day the notice-board orders were opened (a newer day marks Nell)
    orders: null, // { day, list } — generated on demand by orders.ensureOrders
    lakeOrder: { progress: 0, done: false },
    rumour: null,
    milestonesClaimed: [], // milestone ids whose reward was claimed at the collection board
    letters: [], // ids of the bottle and ancient letters found (js/game/letters.js)
    secretsFound: [], // ids of the secret spots already searched
    clues: {}, // { speciesId: [fact keys] } learned about hard-to-find creatures (js/game/clues.js)
    leads: [], // [{ n, speciesId | secretId, keys, src, kind, day }] who told you what, for the Rumours tab (js/game/leads.js)
    leadsSeen: 0, // highest lead n seen in the Rumours tab
    villagerTalk: {}, // { speakerId: { days, count, given, lastHint, lastLine } } what villagers and keepers said (js/game/talk.js)
    weapons: [], // hunting weapons bought from Hugo (js/game/hunt.js)
    tool: "rod", // in hand: "rod" or a weapon id (Q switches)
    bundles: [], // downed animals waiting to be picked up: [{ id, x, z, speciesId, quality, left }], left = seconds of play (hunt.js BUNDLE_S)
    dropped: [], // bag items a bear knocked out of the player's hands: [{ id, x, z, item }], picked up from the ground (hunt.js dropBagItem)
    huntLog: {}, // per-species hunt totals, rarity counts and heaviest documented specimen
    legendSeen: {}, // { legendId: game day } a game legend shows up at most once a day
    placesSeen: [], // project places the player has walked onto ("lighthouse", "ternIsle"): their welcome message shows once (js/game/projects.js PLACES)
    huntTour: null, // { weapon, done: [step ids] } while Hugo's hunting tour runs (js/game/huntTour.js)
    waypoint: null, // { x, z } map pin that drives the ground arrow and beacon, or null
    projects: {}, // village restoration projects: { [id]: { paid, handed: [requirement ids], stage, done } } (js/game/projects.js)
    projectPins: [], // pinned project goals, "projectId:coins" | "projectId:reqId" (js/game/projectPins.js)
    tutorial: null, // { done: [step ids] } while Wren's new-game tour runs (see tutorial.js); a New Game starts it
    rngSeed: seed >>> 0,
    weatherSeed: Math.imul(seed ^ 0x3c6ef372, 0x2545f491) >>> 0, // fixed per save: weather is derived from it
  };
}

export function serialize(state, rng) {
  return {
    version: SAVE_VERSION,
    savedAt: Date.now(),
    coins: state.coins,
    gear: { ...state.gear },
    bag: state.bag,
    xp: state.xp,
    skills: { ...state.skills },
    boatOwned: state.boatOwned,
    trawlerSurveyed: state.trawlerSurveyed,
    trawlerOwned: state.trawlerOwned,
    harpoonOwned: state.harpoonOwned,
    permits: [...state.permits],
    vehicles: { ...state.vehicles },
    parked: {
      bike: state.parked.bike ? { ...state.parked.bike } : null,
      truck: state.parked.truck ? { ...state.parked.truck } : null,
    },
    riding: state.riding,
    boat: state.boat ? { x: state.boat.x, z: state.boat.z, heading: state.boat.heading } : null,
    seaFinds: [...state.seaFinds],
    cooler: state.cooler.map(f => ({ ...f })),
    cellar: { tier: state.cellar.tier, items: state.cellar.items.map(f => ({ ...f })) },
    bait: { equipped: state.bait.equipped, stock: { ...state.bait.stock } },
    discovered: [...state.discovered],
    records: structuredClone(state.records),
    inventory: state.inventory.map(f => ({ ...f })),
    trophies: state.trophies.map(f => (f ? { ...f } : null)),
    streak: state.streak,
    nextFishUid: state.nextFishUid,
    player: { ...state.player },
    timeMs: Math.floor(state.timeMs),
    day: state.day,
    orders: state.orders ? structuredClone(state.orders) : null,
    ordersSeenDay: state.ordersSeenDay,
    lakeOrder: { ...state.lakeOrder },
    rumour: state.rumour ? { ...state.rumour } : null,
    weatherSeed: state.weatherSeed,
    milestonesClaimed: [...state.milestonesClaimed],
    tutorial: state.tutorial ? { ...state.tutorial, done: [...state.tutorial.done] } : null, // `intro: false` while Wren's welcome talk is owed
    projects: Object.fromEntries(Object.entries(state.projects).map(([id, e]) => [id, { paid: e.paid, handed: [...e.handed], stage: e.stage, done: e.done }])),
    projectPins: [...(state.projectPins ?? [])],
    letters: [...state.letters],
    secretsFound: [...state.secretsFound],
    clues: Object.fromEntries(Object.entries(state.clues).map(([id, keys]) => [id, [...keys]])),
    leads: sanitizeLeads(state.leads),
    leadsSeen: state.leadsSeen,
    villagerTalk: sanitizeTalk(state.villagerTalk, state.day),
    weapons: [...state.weapons],
    tool: state.tool,
    hero: sanitizeLook(state.look, state.hero).hero,
    look: sanitizeLook(state.look, state.hero),
    wardrobe: { unlocked: [...state.wardrobe.unlocked], seen: [...state.wardrobe.seen] },
    bundles: state.bundles.map(b => ({ x: b.x, z: b.z, speciesId: b.speciesId, quality: b.quality, left: b.left })),
    dropped: state.dropped.map(d => ({ x: d.x, z: d.z, item: { ...d.item } })),
    huntLog: structuredClone(state.huntLog),
    legendSeen: { ...state.legendSeen },
    placesSeen: [...state.placesSeen],
    huntTour: state.huntTour ? { weapon: state.huntTour.weapon, done: [...state.huntTour.done] } : null,
    waypoint: state.waypoint ? { x: state.waypoint.x, z: state.waypoint.z } : null,
    rngSeed: rng ? rng.seed : state.rngSeed,
  };
}

const num = (v, fallback) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);

/** Can this save be played? Saves from before the open world (version < 12) cannot: they need a New Game. */
export const isCurrentSave = data => !!data && typeof data === "object" && num(data.version, 1) >= 12;

/** Build a valid state from possibly missing/corrupt/older save data. Never throws. */
export function deserialize(data) {
  const s = createState();
  if (!isCurrentSave(data)) return s; // never migrated: the old world's coordinates mean nothing here
  s.coins = Math.max(0, Math.floor(num(data.coins, s.coins)));
  if (data.gear && typeof data.gear === "object") {
    for (const slot of GEAR_SLOTS) {
      const tier = num(data.gear[slot], 0);
      // Out-of-range tiers are treated as corrupt and reset, never promoted to better gear.
      s.gear[slot] = Number.isInteger(tier) && tier >= 0 && tier < GEAR[slot].length ? tier : 0;
    }
  }
  const bag = num(data.bag, 0);
  s.bag = Number.isInteger(bag) && bag >= 0 && bag < BAGS.length ? bag : 0;
  s.boatOwned = data.boatOwned === true;
  s.trawlerOwned = s.boatOwned && data.trawlerOwned === true;
  s.trawlerSurveyed = s.boatOwned && (s.trawlerOwned || data.trawlerSurveyed === true);
  s.harpoonOwned = s.trawlerOwned && data.harpoonOwned === true;
  if (Array.isArray(data.discovered)) {
    const order = FISH.map(f => f.id);
    s.discovered = order.filter(id => data.discovered.includes(id));
  }
  if (Array.isArray(data.permits)) {
    // Only known permits, in order, and only while the chain holds (a permit needs the previous one).
    for (const permit of PERMITS) {
      if (!data.permits.includes(permit.id) || (permit.requires && !s.permits.includes(permit.requires))) break;
      s.permits.push(permit.id);
    }
  }
  // The boat is sold only to holders of the sea permit; a save claiming otherwise is corrupt.
  if (!s.permits.includes("sea")) s.boatOwned = s.trawlerSurveyed = s.trawlerOwned = s.harpoonOwned = false;
  for (const id of Object.keys(VEHICLES)) s.vehicles[id] = data.vehicles?.[id] === true;
  if (data.records && typeof data.records === "object") {
    for (const id of Object.keys(data.records)) {
      const r = data.records[id];
      if (!Object.hasOwn(FISH_BY_ID, id)) continue;
      if (!r || !RARITIES.includes(r.rarity)) continue;
      s.records[id] = {
        rarity: r.rarity,
        sizeCm: cleanSize(id, r.sizeCm),
        value: Math.max(1, Math.round(num(r.value, 1))),
        uid: Number.isInteger(r.uid) ? r.uid : null,
        sold: r.sold === true,
        ...(Number.isFinite(r.soldFor) && r.sold === true ? { soldFor: Math.max(1, Math.round(r.soldFor)) } : {}),
        released: r.released === true,
      };
    }
  }
  const legacyHunting = data.version < 13;
  const seen = new Set(); // item uids: a uid kept twice would sell or show the same catch twice
  if (Array.isArray(data.inventory)) s.inventory = data.inventory.map(item => cleanItem(item, legacyHunting)).filter(f => f && !seen.has(f.uid) && seen.add(f.uid));
  if (Array.isArray(data.trophies)) {
    s.trophies = s.trophies.map((_, i) => {
      const f = cleanFish(data.trophies[i]);
      if (!f || seen.has(f.uid)) return null;
      seen.add(f.uid);
      return f;
    });
  }
  if (s.vehicles.truck && Array.isArray(data.cooler)) {
    for (const item of data.cooler) {
      const fish = cleanItem(item, legacyHunting);
      if (!fish || seen.has(fish.uid)) continue;
      s.cooler.push(fish);
      seen.add(fish.uid);
      if (s.cooler.length === VEHICLES.truck.coolerSlots + COOLER_BONUS_MAX) break;
    }
  }
  // The cellar (added to v13 later): a known tier, items validated like the bag's, capped at the tier's slots. Older saves have none.
  if (data.cellar && typeof data.cellar === "object") {
    const tier = Number.isInteger(data.cellar.tier) ? Math.min(MAX_CELLAR_TIER, Math.max(0, data.cellar.tier)) : 0;
    s.cellar.tier = tier;
    if (tier > 0 && Array.isArray(data.cellar.items)) {
      for (const item of data.cellar.items) {
        if (s.cellar.items.length >= CELLAR[tier].slots + CELLAR_BONUS_MAX) break;
        const fish = cleanItem(item, legacyHunting);
        if (!fish || seen.has(fish.uid)) continue;
        s.cellar.items.push(fish);
        seen.add(fish.uid);
      }
    }
  }
  if (Array.isArray(data.dropped)) { // older v12 saves lack it
    for (const d of data.dropped.slice(0, DROP_LIMIT)) {
      const item = cleanItem(d?.item, legacyHunting);
      if (!item || seen.has(item.uid) || !Number.isFinite(d.x) || !Number.isFinite(d.z)) continue;
      seen.add(item.uid);
      s.dropped.push({ id: `drop${item.uid}`, x: d.x, z: d.z, item });
    }
  }
  s.bait = sanitizeBait(data.bait);
  s.streak = Math.max(0, Math.floor(num(data.streak, 0)));
  s.nextFishUid = Math.max(1, Math.floor(num(data.nextFishUid, 1)));
  for (const uid of seen) s.nextFishUid = Math.max(s.nextFishUid, uid + 1);
  const p = data.player;
  if (p && typeof p === "object") {
    const area = p.area === "trench" && s.trawlerOwned ? "trench" : p.area === "home" ? "home" : p.area === "mine" && (mineOpen(s) || mineOpen(data)) ? "mine" : "land"; // open from the loaded state or the raw save (the projects field is another module's)
    const x = num(p.x, s.player.x);
    const z = num(p.z, s.player.z);
    if (p.area === "offshore") s.player = { x: TRAVEL.toShore.x, z: TRAVEL.toShore.z, facing: Math.PI, area: "land" }; // the old offshore room is gone: back on the dock, the boat at its berth
    else if (isWalkable(x, z, area) && (area !== "trench" || s.permits.includes("sea"))) s.player = { x, z, facing: num(p.facing, Math.PI), area };
    else if (p.area === "mine") s.player = { x: TRAVEL.fromMine.x, z: TRAVEL.fromMine.z, facing: 0, area: "land" }; // a closed mine (or a bad spot): back out at its door
  }
  restoreVehicles(s, data);
  restoreBoat(s, data);
  s.seaFinds = sanitizeFinds(data.seaFinds);
  s.xp = Math.max(0, Math.floor(num(data.xp, 0)));
  s.skills = sanitizeSkills(data.skills, s.xp);
  s.timeMs = ((num(data.timeMs, s.timeMs) % DAY_LENGTH_MS) + DAY_LENGTH_MS) % DAY_LENGTH_MS;
  s.rngSeed = Math.floor(num(data.rngSeed, s.rngSeed)) >>> 0;
  s.day = Math.max(0, Math.floor(num(data.day, 0)));
  s.orders = sanitizeOrders(data.orders, s.day);
  // Older v12 saves lack it: treat today's orders as seen so a loaded game does not flash a marker.
  s.ordersSeenDay = Number.isInteger(data.ordersSeenDay) ? Math.max(0, Math.min(s.day, data.ordersSeenDay)) : s.day;
  s.lakeOrder = sanitizeLakeOrder(data.lakeOrder, s.discovered, s.permits.includes("forestLake"));
  s.rumour = sanitizeRumour(data.rumour);
  if (s.rumour && s.discovered.includes(s.rumour.speciesId)) s.rumour = null;
  s.weatherSeed = Math.floor(num(data.weatherSeed, Math.imul(s.rngSeed ^ 0x3c6ef372, 0x2545f491))) >>> 0; // pre-v6: derive once
  // Only known milestones that this save has actually reached (older saves start with nothing claimed).
  s.tutorial = sanitizeTutorial(data.tutorial);
  // Projects (older v13 saves lack them): an entry only stays while the project could really be funded (permit chain and level hold).
  s.projects = sanitizeProjects(data.projects);
  for (const id of Object.keys(s.projects)) if (PROJECT_BY_ID[id].later || missingConditions(s, PROJECT_BY_ID[id]).length) delete s.projects[id];
  s.projectPins = sanitizePins(data.projectPins, s); // goals of open projects only; met goals drop
  // The area check above trusted the raw save; if the mine project did not survive validation, step back out at its door.
  if (s.player.area === "mine" && !mineOpen(s)) s.player = { x: TRAVEL.fromMine.x, z: TRAVEL.fromMine.z, facing: 0, area: "land" };
  s.waypoint = sanitizeWaypoint(data.waypoint);
  // Phase 8 fields: older v12 saves simply lack them. A found secret that handed out a letter keeps that letter.
  s.secretsFound = sanitizeSecrets(data.secretsFound);
  s.letters = sanitizeLetters([...(Array.isArray(data.letters) ? data.letters : []), ...SECRETS.filter(x => s.secretsFound.includes(x.id) && x.reward.letterId).map(x => x.reward.letterId)]);
  s.clues = sanitizeClues(data.clues);
  s.leads = sanitizeLeads(data.leads); // older saves lack it: their clues show as legacy leads (allLeads)
  s.leadsSeen = sanitizeLeadsSeen(data.leadsSeen, s.leads);
  s.villagerTalk = sanitizeTalk(data.villagerTalk, s.day); // older v12/v13 saves lack it
  s.look = migrateLook(data.look, data.hero); // old catalogue ids map to the nearest new ones; new ids pass through unchanged (no version bump)
  s.hero = s.look.hero;
  // Hunting fields: older v12 saves simply lack them.
  s.weapons = hunterOpen(s) ? sanitizeWeapons(data.weapons) : []; // Hugo only sells to Forest Lake permit holders
  s.tool = sanitizeTool(data.tool, s.weapons);
  s.huntLog = sanitizeHuntLog(data.huntLog, legacyHunting);
  s.bundles = sanitizeBundles(data.bundles);
  s.legendSeen = sanitizeLegendSeen(data.legendSeen);
  s.placesSeen = sanitizePlaces(data.placesSeen);
  s.huntTour = sanitizeHuntTour(data.huntTour, s.weapons);
  // After discovered and huntLog: a claim only stays if its milestone is still reached (game milestones read huntLog).
  if (Array.isArray(data.milestonesClaimed)) s.milestonesClaimed = MILESTONES.filter(m => data.milestonesClaimed.includes(m.id) && milestoneDone(s, m)).map(m => m.id);
  // Outfit unlocks derive from the state above, so an older save gets what it has earned (`wardrobe.retro` counts them for one toast; it is not saved).
  s.wardrobe = sanitizeWardrobe(data.wardrobe);
  const retro = checkUnlocks(s);
  Object.defineProperty(s.wardrobe, "retro", { value: retro.length, writable: true, enumerable: false });
  s.look = enforceLook(s.look, s); // a look wearing a piece that is still locked (an edited save) falls back to the default
  s.hero = s.look.hero;
  return s;
}

function restoreVehicles(state, data) {
  const { player, vehicles, parked } = state;
  const ridden = Object.keys(VEHICLES).find(id => id === data.riding && vehicles[id]);
  // Restore the other vehicle first so malformed poses can't leave vehicles sharing a position.
  for (const id of Object.keys(VEHICLES)) {
    if (!vehicles[id] || id === ridden) continue;
    parked[id] = cleanParking(id, data.parked?.[id], parked) ?? defaultParking(state, id);
  }
  if (!ridden) return;
  if (player.area === "land" && player.x === data.player?.x && player.z === data.player?.z &&
      isVehicleWalkable(ridden, player.x, player.z, parked)) {
    state.riding = ridden;
  } else {
    parked[ridden] = cleanParking(ridden, data.parked?.[ridden], parked) ?? defaultParking(state, ridden);
  }
}

/** The boat's pose (only for an owner, only on floating water) and, if the save was sailing it, the player aboard. Never throws. */
function restoreBoat(s, data) {
  s.boat = null;
  if (!s.boatOwned) return;
  const b = data.boat;
  if (b && typeof b === "object" && Number.isFinite(b.x) && Number.isFinite(b.z)) {
    const heading = num(b.heading, 0);
    const spot = canFloat(b.x, b.z, heading) ? { x: b.x, z: b.z } : freeSpotNear(b.x, b.z, heading, 12);
    if (spot) s.boat = { x: spot.x, z: spot.z, heading };
  }
  if (data.riding === "boat" && s.boat) {
    s.riding = "boat";
    s.player = { x: s.boat.x, z: s.boat.z, facing: num(data.player?.facing, s.boat.heading), area: "land" };
  }
}

function cleanParking(id, pose, parked) {
  if (!pose || !isVehicleWalkable(id, pose.x, pose.z, parked)) return null;
  return { x: pose.x, z: pose.z, facing: num(pose.facing, 0) };
}

function sanitizeWaypoint(w) {
  const { minX, maxX, minZ, maxZ } = MAP.bounds;
  const ok = w && typeof w === "object" && Number.isFinite(w.x) && Number.isFinite(w.z) &&
    w.x >= minX && w.x <= maxX && w.z >= minZ && w.z <= maxZ;
  return ok ? { x: w.x, z: w.z } : null;
}

/** A saved bag or cooler item: a fish, or a game animal (kind "game"). */
const cleanItem = (item, legacyHunting) => (item?.kind === "game" ? cleanGame(item, legacyHunting) : cleanFish(item));

/** A saved size inside its species' range (catches are always rolled inside it); junk becomes the smallest size. */
function cleanSize(speciesId, size) {
  const [lo, hi] = FISH_BY_ID[speciesId].sizeCm;
  return Math.min(hi, Math.max(lo, num(size, lo)));
}

function cleanFish(f) {
  if (!f || typeof f !== "object" || !Object.hasOwn(FISH_BY_ID, f.speciesId) || !RARITIES.includes(f.rarity) || !Number.isInteger(f.uid) || f.uid < 1) return null;
  return {
    uid: f.uid,
    speciesId: f.speciesId,
    rarity: f.rarity,
    sizeCm: cleanSize(f.speciesId, f.sizeCm),
    value: Math.max(1, Math.round(num(f.value, 1))),
    ...(num(f.streakBonus, 0) > 0 ? { streakBonus: Math.min(STREAK.maxFish * STREAK.perFish * 2, num(f.streakBonus, 0)) } : {}),
  };
}
