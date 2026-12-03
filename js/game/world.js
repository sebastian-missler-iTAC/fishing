// World data + pure collision/interaction queries, built from the open-world blueprint (js/game/map.js).
// Terrain, water and the walk grid live in terrain.js. The three "rooms" (home interior, offshore deck, Deep Trench)
// are small separate areas far outside the map.
import { MAP } from "./map.js";
import { isLandWalkable, regionAt, surfaceAt as terrainSurface, setSolids } from "./terrain.js";

export const PLAYER_RADIUS = 0.45;
export const PLAYER_SPEED = 6.5; // world units per second

const poi = id => MAP.pois.find(p => p.id === id);
const building = id => MAP.buildings.find(b => b.id === id);
/** A point in a building's local frame (x along its width, z along its depth; +z is the door side) in world coordinates. */
const onBuilding = (b, lx, lz) => ({ x: b.x + lx * Math.cos(b.ry) + lz * Math.sin(b.ry), z: b.z - lx * Math.sin(b.ry) + lz * Math.cos(b.ry) });
const facingTo = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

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

  // Offshore fishing area: a small anchored boat deck out at sea.
  offshore: { minX: OFFSHORE.cx - 1.5, maxX: OFFSHORE.cx + 1.5, minZ: OFFSHORE.cz - 3.4, maxZ: OFFSHORE.cz + 3.4, cx: OFFSHORE.cx, cz: OFFSHORE.cz },
  boatMooring: { x: DOCK.x + 2.6, z: dockTip.z - 2.5 }, // beside the end of the sea dock
  // Deep Trench: the Ironhull Trawler's deck, far out in rough water. The wheelhouse at the stern is solid.
  trench: {
    minX: TRENCH.cx - 1.75, maxX: TRENCH.cx + 1.75, minZ: TRENCH.cz - 4.6, maxZ: TRENCH.cz + 5.2, cx: TRENCH.cx, cz: TRENCH.cz,
    cabin: { minX: TRENCH.cx - 1.1, maxX: TRENCH.cx + 1.1, minZ: TRENCH.cz - 4.6, maxZ: TRENCH.cz - 2.6 },
  },
  trawlerMooring: { x: pierTip.x, z: pierTip.z + 6 }, // straight out beyond the old pier's end
  harpoonRack: { x: poi("harpoonRack").x, z: poi("harpoonRack").z },
};

// Solid scenery that is not part of MAP (the walk grid in terrain.js bakes these in).
setSolids([NOTICEBOARD], LAMPS.map(([x, z]) => ({ x, z, r: 0.45 })));

// Interim fishing spots: stand on a real shore and cast at water. (Phase 2 replaces them with free casting.)
// Locked river and sea spots ask for the old REGIONS price (a stand-in for fishing permits).
const homeDoor = poi("homeDoor");
const mira = MAP.npcs.find(n => n.id === "shopkeeper"), nell = MAP.npcs.find(n => n.id === "courier"), olsen = poi("olsen");

export const INTERACTIONS = [
  { id: "spot_lake", type: "fish", location: "lake", area: "land", x: -31.4, z: 13.4, r: 1.6, facing: facingTo(-31.4, 13.4, WORLD.pond.x, WORLD.pond.z), label: "Fish in the lake" },
  { id: "spot_river", type: "fish", location: "river", variant: "eddy", area: "land", x: 122.6, z: -27, r: 1.6, facing: -Math.PI / 2, label: "Calm Eddy · gentler fights" },
  { id: "spot_river_bend", type: "fish", location: "river", variant: "bend", area: "land", x: 95.2, z: -170, r: 1.6, facing: Math.PI / 2, label: "Fast Bend · better odds for odd catches" },
  { id: "spot_sea", type: "fish", location: "sea", area: "land", x: DOCK.x + 0.7, z: DOCK.z - 2, r: 1.6, facing: Math.PI / 2, label: "Fish from the dock" },
  { id: "spot_offshore", type: "fish", location: "offshore", area: "offshore", x: OFFSHORE.cx, z: OFFSHORE.cz + 2.8, r: 1.4, facing: 0, label: "Fish offshore" },
  { id: "spot_trench", type: "fish", location: "trench", area: "trench", x: TRENCH.cx + 1.3, z: TRENCH.cz - 0.6, r: 1.3, facing: Math.PI / 2, label: "Fish the Deep Trench" },
  { id: "spot_harpoon", type: "fish", location: "trench", mode: "harpoon", area: "trench", x: TRENCH.cx, z: TRENCH.cz + 4.4, r: 1.3, facing: 0, label: "Harpoon at the bow" },
  { id: "shop", type: "shop", area: "land", x: mira.work[0], z: mira.work[1] + 2, r: 2.1, label: "Talk to Mira (shop)" },
  { id: "notices", type: "quests", area: "land", x: NOTICEBOARD.x - 0.8, z: NOTICEBOARD.z + 1.8, r: 1.9, label: "Talk to Nell (orders)" },
  { id: "enter_home", type: "enter", area: "land", x: homeDoor.x, z: homeDoor.z + 0.1, r: 1.2, label: "Go inside" },
  { id: "exit_home", type: "exit", area: "home", x: HOME.cx, z: HOME.cz + 3.9, r: 1.3, label: "Go outside" },
  { id: "board", type: "board", area: "home", x: HOME.cx - 2.6, z: HOME.cz - 3.2, r: 1.9, label: "View the collection" },
  { id: "trophies", type: "trophies", area: "home", x: HOME.cx + 3.2, z: HOME.cz - 3.2, r: 1.9, label: "Trophy shelf" },
  { id: "bed", type: "bed", area: "home", x: HOME.cx + 2.7, z: HOME.cz + 2.6, r: 1.3, label: "Go to bed" },
  { id: "dock", type: "dock", area: "land", x: dockTip.x, z: dockTip.z - 2.6, r: 1.7, label: "Sail offshore" },
  { id: "trawler", type: "trawler", area: "land", x: pierTip.x, z: pierTip.z - 1, r: 1.1, label: "Sail to the Deep Trench" },
  { id: "harpoon_rack", type: "harpoon", area: "land", x: WORLD.harpoonRack.x, z: WORLD.harpoonRack.z, r: 1.05, label: "Harpoon rack" },
  { id: "return", type: "return", area: "offshore", x: OFFSHORE.cx, z: OFFSHORE.cz - 2.8, r: 1.4, label: "Sail back to shore" },
  { id: "return_trench", type: "return", area: "trench", x: TRENCH.cx - 1.2, z: TRENCH.cz - 1.8, r: 1.1, label: "Sail back to shore" },
];

// Villagers. Positions are also collision circles (NPC_RADIUS).
export const NPCS = [
  { id: "shopkeeper", name: "Mira", outfit: "shopkeeper", x: mira.work[0], z: mira.work[1], facing: 0 },
  { id: "boatseller", name: "Captain Olsen", outfit: "sailor", x: olsen.x, z: olsen.z, facing: Math.PI + 0.4 },
  { id: "courier", name: "Nell", outfit: "courier", x: nell.work[0], z: nell.work[1], facing: 0.4 },
];
const NPC_RADIUS = 0.4;

// Positions used when travelling by boat or through a door.
export const TRAVEL = {
  toOffshore: { x: OFFSHORE.cx, z: OFFSHORE.cz - 1.5, area: "offshore" },
  toTrench: { x: TRENCH.cx, z: TRENCH.cz + 0.5, area: "trench", facing: 0 },
  fromTrench: { x: pierTip.x, z: pierTip.z - 2.3, area: "land" }, // back to the old pier
  toShore: { x: dockTip.x, z: dockTip.z - 4.2, area: "land" },
  toHome: { x: HOME.cx, z: HOME.cz + 3.2, area: "home", facing: Math.PI },
  fromHome: { x: homeDoor.x, z: homeDoor.z + 1.2, area: "land", facing: 0 },
};

// Where the cast bobber lands relative to a fishing spot (world units).
export const CAST_DISTANCE = 3.4;

function inRect(x, z, r, pad = 0) {
  return x >= r.minX + pad && x <= r.maxX - pad && z >= r.minZ + pad && z <= r.maxZ - pad;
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
  return regionAt(player.x, player.z).name;
}

/** Biome under the player on land ("village", "forest", "sea"...), or the room name; drives the ambience. */
export function biomeAt(player) {
  return player.area === "land" ? regionAt(player.x, player.z).biome : player.area;
}

/** Ground surface under a point (drives footstep sounds). */
export function surfaceAt(x, z, area) {
  return area === "land" ? terrainSurface(x, z) : "wood";
}
