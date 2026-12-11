// World data + pure collision/interaction queries, built from the open-world blueprint (js/game/map.js).
// Terrain, water and the walk grid live in terrain.js. The three "rooms" (home interior, offshore deck, Deep Trench)
// are small separate areas far outside the map.
import { LIGHTHOUSE } from "./lighthouse.js";
import { MAP } from "./map.js";
import { SECRET_SOLIDS } from "./letters.js";
import { MINE, MINE_BOUNDS, MINE_DOOR, DOOR as MINE_INSIDE_DOOR, ENTER as MINE_ENTER, FALLS_ARRIVE, FALLS_INSIDE, mineWalkable } from "./mine.js";
import { isLandWalkable, regionAt, surfaceAt as terrainSurface, setSolids, waterAt } from "./terrain.js";

export const PLAYER_RADIUS = 0.45;
export const PLAYER_SPEED = 6.5; // world units per second

const poi = id => MAP.pois.find(p => p.id === id);
const building = id => MAP.buildings.find(b => b.id === id);
/** A point in a building's local frame (x along its width, z along its depth; +z is the door side) in world coordinates. */
const onBuilding = (b, lx, lz) => ({ x: b.x + lx * Math.cos(b.ry) + lz * Math.sin(b.ry), z: b.z - lx * Math.sin(b.ry) + lz * Math.cos(b.ry) });

const NOTICEBOARD = { x: poi("board").x, z: poi("board").z, w: 4.6, d: 0.6 };
const LAMPS = [[-6.2, -6.2], [6.2, -6.2], [-6.2, 6.2], [6.2, 6.2]];

// Room centres: far outside the map (x -160..160), one thousand units apart.
const HOME = { cx: 3000, cz: 0 };
const OFFSHORE = { cx: 4000, cz: 160 };
const TRENCH = { cx: 5000, cz: 260 };

const DOCK = building("dock"), OLD_PIER = building("oldPier");
// The deck ends of the two piers (the sea dock where the boat is sold, the old pier with the wrecked trawler).
const dockTip = onBuilding(DOCK, 0, DOCK.d / 2);
const pierTip = onBuilding(OLD_PIER, 0, OLD_PIER.d / 2);

export const WORLD = {
  bounds: MAP.bounds,
  spawn: { x: MAP.spawn.x, z: MAP.spawn.z, facing: MAP.spawn.facing },
  buildings: MAP.buildings,
  noticeboard: NOTICEBOARD,
  lamps: LAMPS,
  // The Village Pond (centre + a radius that stays inside the water), for ducks and glints.
  pond: (() => {
    const w = MAP.water.find(b => b.id === "villagePond");
    const x = w.poly.reduce((s, p) => s + p[0], 0) / w.poly.length, z = w.poly.reduce((s, p) => s + p[1], 0) / w.poly.length;
    return { x, z, r: Math.min(...w.poly.map(p => Math.hypot(p[0] - x, p[1] - z))) };
  })(),

  // Inside the home: a room far from the map, reached through the front door.
  home: { minX: HOME.cx - 6, maxX: HOME.cx + 6, minZ: HOME.cz - 4.5, maxZ: HOME.cz + 4.5, cx: HOME.cx, cz: HOME.cz },
  // Furniture collision circles inside the home, relative to its centre: [x, z, radius].
  homeFurniture: [[-5.2, -0.4, 1.0], [4.3, 2.2, 1.2], [4.3, 3.4, 1.0], [-3.2, 2.2, 0.9], [-5.2, 3.6, 0.5], [5.3, -3.6, 0.5]],

  // Offshore fishing area: a small anchored boat deck out at sea (the open aft deck of the boat, models/boat.js BOAT_WALK; the cabin and foredeck are solid).
  offshore: { minX: OFFSHORE.cx - 1.5, maxX: OFFSHORE.cx + 1.5, minZ: OFFSHORE.cz - 3.4, maxZ: OFFSHORE.cz + 1.3, cx: OFFSHORE.cx, cz: OFFSHORE.cz },
  boatMooring: { x: DOCK.x + 2.6, z: dockTip.z - 2.5 }, // beside the end of the sea dock
  // Deep Trench: the Ironhull Trawler's deck, far out in rough water. The wheelhouse at the stern is solid.
  trench: {
    minX: TRENCH.cx - 1.75, maxX: TRENCH.cx + 1.75, minZ: TRENCH.cz - 4.6, maxZ: TRENCH.cz + 5.2, cx: TRENCH.cx, cz: TRENCH.cz,
    cabin: { minX: TRENCH.cx - 1.1, maxX: TRENCH.cx + 1.1, minZ: TRENCH.cz - 4.6, maxZ: TRENCH.cz - 2.6 },
  },
  // The Old Mine: a small cave far outside the map (js/game/mine.js has its layout); the door is the old mine secret in the mountains.
  mine: { ...MINE_BOUNDS, cx: MINE.cx, cz: MINE.cz },
  trawlerMooring: { x: pierTip.x, z: pierTip.z + 6 }, // straight out beyond the old pier's end
  harpoonRack: { x: poi("harpoonRack").x, z: poi("harpoonRack").z },
};

// Solid scenery that is not part of MAP (the walk grid in terrain.js bakes these in; the secret props come from letters.js).
// The lighthouse tower is solid too: its skerry is only walkable once the project's causeway and landing exist (projectDecks).
setSolids([NOTICEBOARD], [...LAMPS.map(([x, z]) => ({ x, z, r: 0.45 })), ...SECRET_SOLIDS, LIGHTHOUSE.tower]);

// Fishing is free casting now (js/game/casting.js); the only spot left is the harpoon at the trawler's bow.
const homeDoor = poi("homeDoor");
const mira = MAP.npcs.find(n => n.id === "shopkeeper"), nell = MAP.npcs.find(n => n.id === "courier"), olsen = poi("olsen");
const agnes = MAP.npcs.find(n => n.id === "clerk");
const rosa = MAP.npcs.find(n => n.id === "mechanic"), garage = poi("garageShop");

// The MAP work point places each keeper. Facing points toward the walk-up interaction.
const KEEPERS = [
  { npc: "tackler", outfit: "finn", shop: "tackle", facing: 0, label: "Talk to Finn (fishing gear)" },
  { npc: "lodgeKeeper", outfit: "birch", shop: "lodgeKiosk", facing: Math.PI / 4, label: "Talk to Birch (Forest Lodge kiosk)" },
  { npc: "campKeeper", outfit: "tomas", shop: "campKiosk", facing: 0, label: "Talk to Tomas (River Camp kiosk)" },
  { npc: "hutKeeper", outfit: "ingrid", shop: "hutKiosk", facing: 0, label: "Talk to Ingrid (Mountain Hut kiosk)" },
  { npc: "beachKeeper", outfit: "kai", shop: "beachKiosk", facing: Math.PI, label: "Talk to Kai (Beach Kiosk)" },
  { npc: "hunter", outfit: "hugo", shop: "hunter", facing: -Math.PI / 2, label: "Talk to Hugo (Hunter's Lodge)" },
].map(k => {
  const n = MAP.npcs.find(m => m.id === k.npc);
  return { ...k, name: n.name, x: n.work[0], z: n.work[1] };
});

export const INTERACTIONS = [
  { id: "spot_harpoon", type: "fish", location: "trench", mode: "harpoon", area: "trench", x: TRENCH.cx, z: TRENCH.cz + 4.4, r: 1.3, facing: 0, label: "Harpoon at the bow" },
  { id: "shop", type: "shop", shop: "store", area: "land", x: mira.work[0], z: mira.work[1] + 2, r: 2.1, label: "Talk to Mira (sell fish)" },
  ...KEEPERS.map(k => ({ id: `shop_${k.shop}`, type: "shop", shop: k.shop, area: "land", x: k.x + Math.sin(k.facing) * 2, z: k.z + Math.cos(k.facing) * 2, r: 2.1, label: k.label })),
  { id: "garage", type: "garage", area: "land", x: garage.x, z: garage.z, r: 2.8, label: "Garage" },
  { id: "permits", type: "permits", area: "land", x: agnes.work[0], z: agnes.work[1] + 2, r: 2.1, label: "Talk to Agnes (fishing permits)" },
  { id: "notices", type: "quests", area: "land", x: NOTICEBOARD.x - 0.8, z: NOTICEBOARD.z + 1.8, r: 1.9, label: "Talk to Nell (orders)" },
  { id: "enter_home", type: "enter", area: "land", x: homeDoor.x, z: homeDoor.z + 0.1, r: 1.2, label: "Go inside" },
  { id: "exit_home", type: "exit", area: "home", x: HOME.cx, z: HOME.cz + 3.9, r: 1.3, label: "Go outside" },
  { id: "board", type: "board", area: "home", x: HOME.cx - 2.6, z: HOME.cz - 3.2, r: 1.9, label: "Browse the home gallery" },
  { id: "trophies", type: "trophies", area: "home", x: HOME.cx + 3.2, z: HOME.cz - 3.2, r: 1.9, label: "Inspect mounted catches" },
  { id: "keepsake_cabinet", type: "board", section: "keepsakes", area: "home", x: HOME.cx - 4.65, z: HOME.cz - 2.85, r: 1.4, label: "Inspect the keepsake cabinet" },
  { id: "hunting_mantel", type: "board", section: "game", area: "home", x: HOME.cx - 3.95, z: HOME.cz - 0.4, r: 1.35, label: "Inspect hunting records" },
  { id: "cellar", type: "cellar", area: "home", x: HOME.cx + 3.3, z: HOME.cz - 0.4, r: 1.15, label: "Open the cellar" },
  { id: "mirror", type: "mirror", area: "home", x: HOME.cx - 4.9, z: HOME.cz + 1.25, r: 1.15, label: "Look in the mirror" },
  { id: "bed", type: "bed", area: "home", x: HOME.cx + 2.7, z: HOME.cz + 2.6, r: 1.3, label: "Go to bed" },
  { id: "dock", type: "dock", area: "land", x: dockTip.x, z: dockTip.z - 2.6, r: 1.7, label: "Sail offshore" },
  { id: "trawler", type: "trawler", area: "land", x: pierTip.x, z: pierTip.z - 1, r: 1.1, label: "Sail to the Deep Trench" },
  { id: "harpoon_rack", type: "harpoon", area: "land", x: WORLD.harpoonRack.x, z: WORLD.harpoonRack.z, r: 1.05, label: "Harpoon rack" },
  { id: "return_trench", type: "return", area: "trench", x: TRENCH.cx - 1.2, z: TRENCH.cz - 1.8, r: 1.1, label: "Sail back to shore" },
  { id: "exit_mine", type: "exitMine", area: "mine", x: MINE.cx + MINE_INSIDE_DOOR.x, z: MINE.cz + MINE_INSIDE_DOOR.z - 1.1, r: 1.5, label: "Leave the mine" },
  { id: "exit_falls", type: "exitFalls", area: "mine", x: MINE.cx + FALLS_INSIDE.x, z: MINE.cz + FALLS_INSIDE.z, r: FALLS_INSIDE.reach, label: "Climb out behind the falls" },
];

// Villagers. Positions are also collision circles (NPC_RADIUS).
export const NPCS = [
  { id: "shopkeeper", name: "Mira", outfit: "shopkeeper", x: mira.work[0], z: mira.work[1], facing: 0 },
  { id: "boatseller", name: "Captain Olsen", outfit: "sailor", x: olsen.x, z: olsen.z, facing: Math.PI + 0.4 },
  { id: "mechanic", name: "Rosa", outfit: "rosa", x: rosa.work[0], z: rosa.work[1], facing: 0 },
  { id: "clerk", name: "Agnes", outfit: "agnes", x: agnes.work[0], z: agnes.work[1], facing: 0 },
  { id: "courier", name: "Nell", outfit: "courier", x: nell.work[0], z: nell.work[1], facing: 0.4 },
  ...KEEPERS.map(k => ({ id: k.npc, name: k.name, outfit: k.outfit, x: k.x, z: k.z, facing: k.facing })),
];
export const NPC_RADIUS = 0.4;

// Positions used when travelling by boat or through a door.
export const TRAVEL = {
  toTrench: { x: TRENCH.cx, z: TRENCH.cz + 0.5, area: "trench", facing: 0 },
  fromTrench: { x: pierTip.x, z: pierTip.z - 2.3, area: "land" }, // back to the old pier
  toShore: { x: dockTip.x, z: dockTip.z - 4.2, area: "land" },
  toHome: { x: HOME.cx, z: HOME.cz + 3.2, area: "home", facing: Math.PI },
  fromHome: { x: homeDoor.x, z: homeDoor.z + 1.2, area: "land", facing: 0 },
  toMine: { x: MINE.cx + MINE_ENTER.x, z: MINE.cz + MINE_ENTER.z, area: "mine", facing: MINE_ENTER.facing },
  fromMine: { x: MINE_DOOR.x, z: MINE_DOOR.z + 1.5, area: "land", facing: 0 }, // just outside the old mine's door
  toFalls: { x: MINE.cx + FALLS_INSIDE.enterX, z: MINE.cz + FALLS_INSIDE.enterZ, area: "mine", facing: FALLS_INSIDE.facing }, // from the opening behind Skyfall Falls into the Seep Chamber
  fromFalls: { x: FALLS_ARRIVE.x, z: FALLS_ARRIVE.z, area: "land", facing: FALLS_ARRIVE.facing }, // out of the Seep Chamber onto the falls' lip
};

function inRect(x, z, r, pad = 0) {
  return x >= r.minX + pad && x <= r.maxX - pad && z >= r.minZ + pad && z <= r.maxZ - pad;
}

/** Is this point on the boat's deck (the offshore boat or the trawler)? Everything else around it is open water. */
export function onDeck(x, z, area) {
  return (area === "offshore" || area === "trench") && inRect(x, z, WORLD[area]);
}

/**
 * Can the player stand here? Rooms use their rectangles; on land the walk grid (water, steep ground, buildings, trunks,
 * rocks, lamps, the notice board) plus the villagers as circles. Extra arguments are ignored (old call sites).
 */
export function isWalkable(x, z, area) {
  const pr = PLAYER_RADIUS;
  if (area === "offshore") return inRect(x, z, WORLD.offshore, pr * 0.8);
  if (area === "trench") {
    const c = WORLD.trench.cabin;
    return inRect(x, z, WORLD.trench, pr * 0.8) && !(x > c.minX - pr && x < c.maxX + pr && z < c.maxZ + pr);
  }
  if (area === "mine") return mineWalkable(x, z);
  if (area === "home") {
    const h = WORLD.home;
    return inRect(x, z, h, pr * 0.8) && !WORLD.homeFurniture.some(([fx, fz, r]) => Math.hypot(x - h.cx - fx, z - h.cz - fz) < r + pr * 0.6);
  }
  if (!isLandWalkable(x, z)) return false;
  for (const n of NPCS) {
    if (Math.abs(x - n.x) > 3 || Math.abs(z - n.z) > 3) continue;
    if (Math.hypot(x - n.x, z - n.z) < NPC_RADIUS + pr) return false;
  }
  return true;
}

export function nearestInteraction(player) {
  let best = null;
  let bestD = Infinity;
  for (const it of INTERACTIONS) {
    if (it.area !== player.area) continue;
    const d = Math.hypot(player.x - it.x, player.z - it.z);
    if (d <= it.r && d < bestD) { best = it; bestD = d; }
  }
  return best;
}

/** Area label for the HUD based on position (the region name on land). */
export function regionName(player) {
  if (player.area === "offshore") return "Offshore";
  if (player.area === "trench") return "Deep Trench";
  if (player.area === "home") return "Home";
  if (player.area === "mine") return "The Old Mine";
  return regionAt(player.x, player.z).name;
}

/** Biome under the player on land ("village", "forest", "sea"...), or the room name; drives the ambience. */
export function biomeAt(player) {
  return player.area === "land" ? regionAt(player.x, player.z).biome : player.area;
}

/** Ground surface under a point (drives footstep sounds). */
export function surfaceAt(x, z, area) {
  return area === "land" ? terrainSurface(x, z) : area === "mine" ? "stone" : "wood";
}

/** The sound of a footstep at a point: surfaceAt plus wading in shallow water, the mine's cave and the house floor. */
export function stepSurfaceAt(x, z, area) {
  if (area === "mine") return "cave";
  if (area === "home") return "floor";
  const surface = surfaceAt(x, z, area);
  return area === "land" && surface !== "wood" && waterAt(x, z) ? "water" : surface;
}
