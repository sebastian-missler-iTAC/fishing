// Open-world blueprint for Driftwood Cove (Phase 0): pure, hand-authored layout data. No imports, no DOM, no Three.js.
// Design notes, travel times and open questions: docs/open-world.md. Preview: tools/map.html.
//
// Conventions
// - World units. +x = east, +z = south (toward the camera). North (-z) is the top of the map.
// - Polygons are listed clockwise as seen on the map with north up: top-left -> top-right -> bottom-right -> bottom-left.
// - Buildings: x/z is the centre, w is the size along x, d along z (before rotation), ry is the yaw in radians.
// - Bridges: x/z is the centre; `length` runs along the road, ry = Math.atan2(dx, dz) of the road direction.
// - Rivers: `surfaceAt[i]` is the water height at `path[i]` (interpolate between points; it only ever falls).
//   `surfaceY` / `surfaceYEnd` repeat the first and last value for code that wants a single number.
// - River zones: `from`/`to` are fractions of the path length (0 = source, 1 = mouth).
// - Forest `density` is roughly trees per 100 square units; scatter must skip water, roads, buildings and pads' cores.
// - Location ids: lake = Village Pond, river = Mountain River, sea = Ocean (kept from the old map);
//   forestLake, forestRiver and mountainLake are new.

export const MAP = {
  // Full world incl. the sea margin in the south: 320 x 440.
  bounds: { minX: -160, maxX: 160, minZ: -300, maxZ: 140 },

  // Deep sea south of the atlas (z > bounds.maxZ): only boats go there. terrain.js waterAt reports it as the same "sea" water, the
  // seabed is the clamped last row (js/game/boat.js builds the navigation field, docs/boat.md). The map art does not cover it.
  openSea: { minX: -160, maxX: 160, maxZ: 330 },

  // In front of the player's house door, looking south toward the plaza and the camera.
  spawn: { x: -24, z: -10, facing: 0 },

  terrain: {
    // Base height by z (north rises). Linear interpolation between entries.
    profile: [
      [-300, 34], [-275, 24], [-250, 18], [-225, 12], [-200, 9], [-170, 6], [-130, 4], [-90, 3],
      [-60, 1.5], [-40, 0.5], [60, 0], [78, 0.4], [92, 0], [100, -2], [140, -4],
    ],
    // Flattened areas: ellipse (rx, rz) at height h, blending back to the base over `blend` units outside the ellipse.
    // Applied after peaks, so a pad wins over bumps.
    pads: [
      { id: "village", x: 0, z: 0, rx: 68, rz: 56, h: 0, blend: 20 },
      { id: "beach", x: -10, z: 84, rx: 150, rz: 12, h: 0.4, blend: 8 },
      { id: "forestLake", x: -100, z: -85, rx: 36, rz: 28, h: 3, blend: 14 },
      { id: "riverCamp", x: 136, z: -28, rx: 12, rz: 10, h: 0.5, blend: 8 },
      { id: "plateau", x: 48, z: -246, rx: 50, rz: 28, h: 14, blend: 24 }, // Mountain Lake plateau, cliff edge on the east
      // Foot of the waterfall: listed after the plateau so it cuts the cliff (8-unit drop) into the plateau's east edge.
      { id: "fallsGorge", x: 100, z: -200, rx: 16, rz: 22, h: 5.5, blend: 8 },
    ],
    // Bumps: smooth hill of height h within radius r. Big ones are the unwalkable mountain backdrop;
    // small ones roll the forest (1-6). Trails stay on gentle slopes between them.
    peaks: [
      // Northern backdrop ridge
      { x: -140, z: -285, r: 38, h: 40 }, { x: -95, z: -292, r: 34, h: 36 }, { x: -50, z: -288, r: 30, h: 32 },
      { x: -5, z: -296, r: 30, h: 34 }, { x: 50, z: -302, r: 26, h: 30 }, { x: 98, z: -295, r: 32, h: 36 },
      { x: 142, z: -280, r: 34, h: 38 },
      // Crags right behind the northern trails, so the ridge shows at the top of the screen from the lake shore
      { x: -40, z: -282, r: 18, h: 36 }, { x: 10, z: -286, r: 17, h: 40 }, { x: 56, z: -291, r: 18, h: 46 },
      { x: 94, z: -283, r: 15, h: 38 }, { x: -92, z: -276, r: 18, h: 30 },
      // Western and eastern shoulders
      { x: -70, z: -248, r: 24, h: 22 }, { x: -130, z: -232, r: 30, h: 26 }, { x: -150, z: -180, r: 24, h: 18 },
      { x: 148, z: -222, r: 26, h: 24 }, { x: 152, z: -160, r: 20, h: 14 },
      // Rolling forest hills
      { x: -40, z: -70, r: 18, h: 4 }, { x: -146, z: -142, r: 20, h: 6 }, { x: 60, z: -82, r: 20, h: 4 },
      { x: -64, z: -152, r: 16, h: 3 }, { x: 52, z: -178, r: 18, h: 5 },
      // Windmill knoll, east-bank hills
      { x: -48, z: -40, r: 12, h: 3 }, { x: 156, z: -4, r: 14, h: 4 },
    ],
  },

  // Small islets in the sea (terrain.js raises them out of the sea floor; waterAt treats their dry land as land). `r` is the mean
  // waterline radius (the outline wobbles a little, see islandR in terrain.js), `top` the height of the flat crown, `grass` the
  // share of the radius that is green (the rest is sand). `props`: standing scenery [kind, x, z, scale, yaw, collision radius]
  // drawn by js/render/models/islandBridge.js. The Island Bridge project (PROJECTS.islandBridge) reaches Tern Isle from the beach.
  islands: [
    { id: "ternIsle", name: "Tern Isle", x: 66, z: 124, r: 10.5, top: 1.7, grass: 0.62,
      props: [
        ["cairn", 67.4, 123.2, 1, 0.4, 0.9], ["hut", 61.6, 121.4, 1, 0.55, 2.4],
        ["palm", 70.8, 121.2, 1.1, 0.3, 0.45], ["palm", 60.4, 126.8, 1.0, 2.1, 0.45], ["palm", 69.4, 127.8, 0.95, 1.2, 0.45], ["palm", 64.2, 129.6, 0.8, 4.0, 0.4],
        ["windPine", 72.4, 124.6, 0.9, 0.8, 0.45],
        ["boulder", 59.4, 130.0, 1.2, 0.3, 1.2], ["boulder", 73.0, 128.6, 0.8, 1.0, 0.9], ["boulder", 66.4, 134.0, 1.0, 0.0, 1.0],
        ["driftwood", 63.0, 131.4, 1, 0.9, 0], ["driftwood", 71.0, 130.6, 0.8, 2.4, 0],
        ["sign", 64.2, 117.6, 1, 0.0, 0.35], ["bench", 70.4, 124.0, 1, 0.0, 0.8], // the notice by the bridge landing, the lookout bench
      ],
      // What E reaches on the island (js/app/interactions.js): [x, z] where the player stands, `r` the reach. The hut is for show: shut for the season.
      spots: { sign: { x: 64.2, z: 118.8, r: 1.5 }, hut: { x: 62.0, z: 124.4, r: 1.7 }, bench: { x: 70.4, z: 125.7, r: 1.5 } } },
  ],

  water: [
    // Village Pond (old "lake"): free to fish, ~15 across.
    { id: "villagePond", location: "lake", kind: "pond", surfaceY: -0.3,
      poly: [[-43, 13], [-34, 12], [-30, 17], [-31, 24], [-37, 28], [-44, 26], [-46, 19]] },
    // Forest Lake (west): ~44 x 32, lodge on the east shore.
    { id: "forestLake", location: "forestLake", kind: "lake", surfaceY: 2.6,
      poly: [[-122, -94], [-106, -101], [-88, -99], [-79, -89], [-80, -76], [-93, -69], [-111, -70], [-123, -79]] },
    // Mountain Lake on the plateau: ~45 x 32 body, a narrow neck east to the lip of the waterfall at x 92.
    { id: "mountainLake", location: "mountainLake", kind: "lake", surfaceY: 13.6,
      poly: [[34, -260], [48, -265], [64, -263], [76, -256], [84, -248], [92, -242], [92, -238], [80, -240],
        [68, -234], [52, -233], [38, -237], [31, -248]] },
    // Mountain River (old "river"): from the plunge pool below the falls south to the sea, ~8 wide.
    { id: "mountainRiver", location: "river", kind: "river", surfaceY: 5.2, surfaceYEnd: -0.5, width: 8,
      surfaceAt: [5.2, 4.8, 4.6, 4.4, 3.7, 2.8, 2.2, 0.9, -0.1, -0.2, -0.3, -0.4, -0.45, -0.5, -0.5, -0.5],
      path: [[100, -226], [104, -205], [98, -182], [106, -160], [114, -138], [110, -112], [104, -88], [112, -62],
        [118, -40], [116, -20], [110, 4], [114, 28], [122, 50], [118, 72], [124, 92], [128, 118]],
      zones: [
        { id: "falls", from: 0, to: 0.05 }, // plunge pool, spray and rainbows
        { id: "bend", from: 0.1, to: 0.27 }, // rapids in the gorge: current pushes the catch zone
        { id: "eddy", from: 0.47, to: 0.6 }, // calm pools around the camp and bridge: easier fights
      ] },
    // Forest River: a meandering creek from the spring in the north-west woods, joins the Mountain River at (110, -112).
    { id: "forestRiver", location: "forestRiver", kind: "river", surfaceY: 7.1, surfaceYEnd: 2.8, width: 4.5,
      surfaceAt: [7.1, 5.3, 4.7, 4.1, 3.8, 3.4, 3.3, 3.1, 3.0, 2.9, 2.8], // ends at the river's height at the join
      path: [[-40, -188], [-30, -170], [-12, -158], [4, -146], [12, -140], [28, -132], [48, -128], [66, -120],
        [84, -117], [100, -114], [110, -112]] },
    // Ocean (old "sea"): the whole southern margin.
    { id: "ocean", location: "sea", kind: "sea", surfaceY: -0.5,
      poly: [[-160, 96], [-130, 93], [-100, 97], [-70, 94], [-40, 97], [-10, 95], [20, 97], [50, 95], [80, 97],
        [110, 96], [130, 94], [160, 92], [160, 140], [-160, 140]] },
  ],

  // Decorative streams (no fishing, no `waterAt`): the terrain gets a shallow channel and the view draws one continuous
  // ribbon. `surfaceAt` and `halfAt` (half width) are per path point; the last point sits on the lip of a fall.
  streams: [
    // Mountain Lake's outflow: from the lake's neck (x 92) across the plateau to the lip of the Skyfall Falls.
    { id: "skyfallOutflow", depth: 0.5, path: [[90.6, -240.6], [95, -237.7], [98, -235.3], [99.6, -233.4], [100, -231.5]],
      surfaceAt: [13.62, 13.6, 13.57, 13.52, 13.45], halfAt: [1.1, 1.25, 1.5, 1.9, 2.2] },
  ],

  roads: [
    // --- Truck roads (~5 wide) ---
    // Ring around the plaza (18 x 18, notice board in the middle); the four main roads start on it.
    { id: "road_plaza", kind: "road", width: 5, points: [[-9, -9], [9, -9], [9, 9], [-9, 9], [-9, -9]] },
    // Plaza -> north through the forest, a bridge over the creek, switchbacks up to the mountain hut.
    { id: "road_mountain", kind: "road", width: 5, points: [[0, -9], [2, -35], [6, -55], [-8, -80], [10, -102], [6, -122],
      [12.1, -134.4], [15.9, -143.6], [20, -156], [0, -168], [24, -180], [-2, -192], [28, -203], [6, -212], [24, -222]] },
    // Plaza -> west past the windmill knoll to the Forest Lake lodge.
    { id: "road_forest", kind: "road", width: 5, points: [[-9, 0], [-30, -6], [-50, -14], [-64, -30], [-70, -50],
      [-66, -66], [-60, -82]] },
    // Plaza -> east past the garage, over the river bridge to the river camp.
    { id: "road_east", kind: "road", width: 5, points: [[9, 0], [36, -8], [62, -12], [88, -18], [100, -20], [116, -20],
      [126, -20], [136, -22]] },
    // Plaza -> south, winding down through the dunes to the beach.
    { id: "road_south", kind: "road", width: 5, points: [[0, 9], [6, 30], [-6, 48], [10, 60], [-8, 70], [-2, 80]] },
    // Coast road along the beach, old pier in the west to the river mouth in the east.
    { id: "road_coast", kind: "road", width: 5, points: [[-96, 80], [-60, 76], [-30, 79], [-2, 80], [30, 77], [60, 79],
      [90, 76], [106, 74]] },

    // --- Trails (~2.5) ---
    { id: "trail_forestlake_loop", kind: "trail", width: 2.5, points: [[-60, -82], [-57, -94], [-64, -106], [-80, -110], [-95, -110], [-118, -106],
      [-134, -88], [-128, -64], [-108, -60], [-84, -62], [-66, -70], [-60, -82]] },
    // Long scenic woods trail: forest lake -> stone circle -> spring -> mountain road.
    { id: "trail_woods", kind: "trail", width: 2.5, points: [[-118, -106], [-126, -134], [-112, -162], [-82, -176],
      [-58, -184], [-36, -194]] },
    { id: "trail_spring", kind: "trail", width: 2.5, points: [[0, -168], [-20, -180], [-36, -194], [-50, -206], [-55, -216]] },
    // Along the south bank of the creek from the mountain road to the Mountain River.
    { id: "trail_creek", kind: "trail", width: 2.5, points: [[9.9, -130], [30, -124], [50, -120], [68, -112], [86, -109], [98, -106]] },
    // West bank of the river: bridge -> creek mouth -> gorge -> foot of the falls.
    { id: "trail_river_north", kind: "trail", width: 2.5, points: [[104, -20], [106, -40], [100, -62], [94, -88], [98, -106],
      [97, -122], [100, -138], [94, -160], [88, -182], [92, -205], [92, -218]] },
    // West bank south of the bridge to the river mouth and the coast road.
    { id: "trail_river_south", kind: "trail", width: 2.5, points: [[104, -20], [102, 0], [104, 28], [110, 50], [106, 74]] },
    // East bank: camp -> tide pools.
    { id: "trail_east_bank", kind: "trail", width: 2.5, points: [[136, -22], [140, 10], [146, 50], [150, 84]] },
    // Mountain Lake: hut -> west and north shore -> top of the falls; and the short south shore.
    { id: "trail_mtnlake_north", kind: "trail", width: 2.5, points: [[24, -222], [20, -240], [28, -262], [44, -272],
      [64, -270], [80, -262], [88, -252]] },
    { id: "trail_mtnlake_south", kind: "trail", width: 2.5, points: [[24, -222], [50, -226], [72, -228], [86, -232]] },
    // Beach west to the hidden cove.
    { id: "trail_cove", kind: "trail", width: 2.5, points: [[-96, 80], [-120, 84], [-146, 85]] },

    // --- Village paths (~1.8) ---
    // Neighborhood lanes meet the main roads. Short door paths branch off these shared spines.
    { id: "lane_hearth", kind: "path", courtyard: true, width: 2.05, points: [[-25, -4.5], [-28.8, -9.0], [-29.6, -17.0], [-29.6, -21.6], [-22.0, -21.6], [-21.0, -34.8], [-21.0, -37.0]] },
    { id: "lane_north", kind: "path", courtyard: true, width: 2.1, points: [[1.7, -29.8], [5.4, -28.7], [5.4, -16.3], [8.4, -12.1], [16.4, -11.9]] },
    { id: "lane_market", kind: "path", courtyard: true, width: 2.15, points: [[9.0, 7.6], [16.0, 7.4], [28.2, 7.4], [32.0, 4.9], [34.3, -4.5]] },
    { id: "lane_market_south", kind: "path", courtyard: true, width: 2.1, points: [[9.0, 9.0], [8.7, 14.0], [8.7, 23.3], [10.2, 25.0]] },
    { id: "lane_baker", kind: "path", courtyard: true, width: 2.15, points: [[-12.4, 13.4], [-17.2, 15.2], [-23.7, 17.1], [-27.4, 14.3], [-29.4, 11.6]] },
    { id: "lane_store_yard", kind: "path", courtyard: true, width: 2.2, points: [[20.0, -12.5], [25.2, -12.8], [30.1, -14.1], [36.4, -12.2], [37.6, -8.6]] },
    { id: "lane_tackle_yard", kind: "path", courtyard: true, width: 2.25, points: [[22.4, 25.0], [22.2, 21.3], [22.1, 17.35]] },
    { id: "path_home", kind: "path", width: 1.8, points: [[-9, -4], [-18, -8], [-24, -10.3], [-24, -12.7]] },
    { id: "path_townhall", kind: "path", width: 1.8, points: [[1, -18], [-7.8, -18.6], [-10, -19.3], [-10, -21.0]] },
    { id: "path_store", kind: "path", width: 1.8, points: [[14, -2], [20, -9], [20, -13.1]] },
    { id: "path_tackle", kind: "path", width: 1.8, points: [[22, 7.4], [22, 10.65]] },
    { id: "path_bakery", kind: "path", width: 1.8, points: [[-9, 9], [-12.4, 13.4], [-15.8, 13.1], [-16, 11.25]] },
    { id: "path_pond", kind: "path", width: 1.8, points: [[-20, -3], [-26, 4], [-30, 10]] },
    { id: "path_inn", kind: "path", width: 1.8, points: [[1.4, 37.0], [-4.3, 39.2], [-10.0, 40.1], [-10.0, 34.35]] },
    { id: "path_west", kind: "path", width: 1.8, points: [[-30, -6], [-44, 4], [-58, 8]] },
    { id: "path_north_west", kind: "path", width: 1.8, points: [[2, -36], [-14, -36], [-32, -38]] },
    { id: "path_windmill", kind: "path", width: 1.8, points: [[-58, -23], [-52.6, -29], [-48.4, -33.0], [-46.75, -36.45]] },
    { id: "path_c2", kind: "path", width: 1.8, points: [[-50, -14], [-45.3, -18.6], [-41.1, -21.4]] },
    { id: "path_c4", kind: "path", width: 1.8, points: [[3, -44], [11.4, -41.7], [16.4, -41.6], [17.45, -43.3]] },
    { id: "path_east_homes", kind: "path", width: 1.8, points: [[4.5, 25], [24, 25], [35.7, 25], [41.0, 22.65]] },
    { id: "path_c6", kind: "path", width: 1.8, points: [[24, 25], [30.5, 34.3], [32, 38.25]] },
    { id: "path_c7", kind: "path", width: 1.8, points: [[1, 40], [-10.0, 40.1], [-24, 42], [-30, 42.25]] },
    { id: "path_c9", kind: "path", width: 1.8, points: [[-6, 48], [6.8, 48.5], [12.4, 47.15], [15.0, 47.75], [15.0, 49.22]] },
    { id: "path_c10", kind: "path", width: 1.8, points: [[58, -10], [58, 3.2]] },
    { id: "path_dock", kind: "path", width: 1.8, points: [[-2, 80], [-2, 93]] },
    { id: "path_old_pier", kind: "path", width: 1.8, points: [[-70, 77], [-70, 92]] },
    { id: "path_boathouse", kind: "path", width: 1.8, points: [[13.4, 78.6], [14, 81.8], [14, 84.7]] },
    { id: "path_island_bridge", kind: "path", width: 1.8, points: [[66, 78], [66, 91]] }, // from the coast road to the foot of the Island Bridge
  ],

  bridges: [
    { id: "bridge_river", x: 116, z: -20, length: 16, width: 5, ry: 1.57 }, // stone arch, road to the river camp
    { id: "bridge_creek", x: 14, z: -139, length: 10, width: 5, ry: 2.75 }, // timber bridge on the mountain road
    { id: "bridge_creek_mouth", x: 97, z: -114, length: 8, width: 2.5, ry: 0 }, // footbridge where the creek joins
  ],

  buildings: [
    // --- Village ---
    { id: "home", kind: "home", x: -24, z: -16, w: 8, d: 6, ry: 0, label: "Your house" },
    { id: "permitOffice", kind: "permitOffice", x: -10, z: -26, w: 14, d: 9, ry: 0, label: "Permit Office" },
    { id: "generalStore", kind: "generalStore", x: 20, z: -17, w: 9, d: 7, ry: 0, label: "Mira's General Store" },
    { id: "tackleShop", kind: "tackleShop", x: 22, z: 14, w: 8, d: 6, ry: Math.PI, label: "Hook & Reel" },
    { id: "garage", kind: "garage", x: 44, z: -22, w: 12, d: 9, ry: 0, label: "Garage" },
    { id: "inn", kind: "inn", x: -10, z: 30, w: 12, d: 8, ry: 0, label: "The Driftwood Inn" },
    { id: "bakery", kind: "bakery", x: -16, z: 8, w: 7, d: 6, ry: 0, label: "Bakery" },
    { id: "windmill", kind: "windmill", x: -48, z: -40, w: 7, d: 7, ry: 0.4, label: "Windmill" },
    { id: "cottage1", kind: "cottage", x: -32, z: -44, w: 6, d: 5, ry: 0, label: "Cottage" },
    { id: "cottage2", kind: "cottage", x: -42, z: -24, w: 6, d: 5, ry: 0.3, label: "Cottage" },
    { id: "cottage3", kind: "cottage", x: -16, z: -44, w: 6, d: 5, ry: 0, label: "Cottage" },
    { id: "cottage4", kind: "cottage", x: 18, z: -46, w: 6, d: 5, ry: -0.2, label: "Cottage" },
    { id: "cottage5", kind: "cottage", x: 42, z: 20, w: 6, d: 5, ry: -0.4, label: "Cottage" },
    { id: "cottage6", kind: "cottage", x: 32, z: 41, w: 6, d: 5, ry: Math.PI, label: "Cottage" },
    { id: "cottage7", kind: "cottage", x: -30, z: 45, w: 6, d: 5, ry: Math.PI, label: "Cottage" },
    { id: "cottage8", kind: "cottage", x: -60, z: 12, w: 6, d: 5, ry: 0.5, label: "Cottage" },
    { id: "cottage9", kind: "cottage", x: 15, z: 52, w: 6, d: 5, ry: Math.PI, label: "Cottage" },
    { id: "cottage10", kind: "cottage", x: 58, z: 6, w: 6, d: 5, ry: Math.PI, label: "Cottage" },
    // Village infill. Small footprints, varied setbacks and doors toward a connected lane.
    { id: "hearthLane1", kind: "cottage", x: -15.4, z: -15.1, w: 4.65, d: 4.35, ry: 0, label: "Hearth Lane cottage" },
    { id: "hearthLane2", kind: "cottage", x: -25.4, z: -26.0, w: 5.85, d: 4.9, ry: 0, label: "Hearth Lane cottage" },
    { id: "northLane1", kind: "cottage", x: 10.1, z: -17.25, w: 5.4, d: 5, ry: -Math.PI / 2, label: "North Lane house" },
    { id: "northLane2", kind: "cottage", x: 10.1, z: -26.4, w: 5.9, d: 4.9, ry: -Math.PI / 2, label: "North Lane house" },
    { id: "marketLane1", kind: "cottage", x: 17.8, z: 3.35, w: 5.1, d: 4.25, ry: 0, label: "Market Lane house" },
    { id: "marketLane2", kind: "cottage", x: 26.65, z: 3.35, w: 5.5, d: 4.55, ry: 0, label: "Market Lane house" },
    { id: "marketLane3", kind: "cottage", x: 12.7, z: 14.55, w: 4.55, d: 4.6, ry: -Math.PI / 2, label: "Market Lane house" },
    { id: "marketLane4", kind: "cottage", x: 12.7, z: 22.20, w: 4.4, d: 4.1, ry: -Math.PI / 2, label: "Market Lane house" },
    { id: "bakerLane1", kind: "cottage", x: -17.2, z: 21.4, w: 4.8, d: 4.55, ry: Math.PI, label: "Baker Lane cottage" },
    { id: "bakerLane2", kind: "cottage", x: -24.35, z: 12.6, w: 4.6, d: 4.25, ry: 0, label: "Baker Lane cottage" },
    { id: "storeYard1", kind: "cottage", x: 30.0, z: -17.8, w: 5.25, d: 4.8, ry: 0, label: "Store Yard cottage" },
    // --- Kiosks around the map ---
    { id: "lodge", kind: "lodge", x: -68, z: -90, w: 9, d: 7, ry: -1.57, label: "Forest Lodge" },
    { id: "hunterLodge", kind: "hunterLodge", x: 10, z: -84, w: 9, d: 7, ry: -1.57, label: "Hunter's Lodge" }, // by the mountain road
    { id: "riverCamp", kind: "kiosk", x: 140, z: -30, w: 6, d: 5, ry: 0, label: "River Camp" },
    { id: "mountainHut", kind: "hut", x: 30, z: -216, w: 7, d: 5, ry: 0, label: "Mountain Hut" },
    { id: "beachKiosk", kind: "kiosk", x: -28, z: 88, w: 5, d: 4, ry: Math.PI, label: "Beach Kiosk" },
    // --- Beach ---
    { id: "boathouse", kind: "boathouse", x: 14, z: 88, w: 8, d: 6, ry: Math.PI, label: "Olsen's Boathouse" },
    { id: "dock", kind: "pier", x: -2, z: 103, w: 3, d: 20, ry: 0, label: "Docks" }, // over water on purpose
    { id: "oldPier", kind: "pier", x: -70, z: 102, w: 3, d: 18, ry: 0.05, label: "Old storm pier", broken: true },
  ],

  pois: [
    // --- Village ---
    { id: "board", kind: "board", x: 0, z: -2, label: "Nell's notice board" },
    { id: "guide", kind: "guide", x: -27, z: 6, label: "Wren" },
    { id: "homeDoor", kind: "door", x: -24, z: -12.5, label: "Your house" },
    { id: "permits", kind: "permit", x: -10, z: -20.5, label: "Permit Office" },
    { id: "store", kind: "shop", x: 20, z: -12.5, label: "Mira's General Store" },
    { id: "tackle", kind: "shop", x: 25.2, z: 20.3, label: "Hook & Reel" },
    { id: "garageShop", kind: "shop", x: 44, z: -17, label: "Garage" },
    { id: "garagePark", kind: "vehiclePark", x: 52, z: -13, label: "Garage yard" },
    { id: "pondShore", kind: "fishing", x: -30, z: 12, label: "Village Pond" },
    // --- Kiosks ---
    { id: "lodgeKiosk", kind: "kiosk", x: -61.2, z: -85.3, label: "Forest Lodge" },
    { id: "lodgePark", kind: "vehiclePark", x: -56, z: -78, label: "Lodge parking" },
    { id: "campKiosk", kind: "kiosk", x: 140, z: -26, label: "River Camp" },
    { id: "campPark", kind: "vehiclePark", x: 132, z: -16, label: "Camp parking" },
    { id: "hutKiosk", kind: "kiosk", x: 30, z: -219, label: "Mountain Hut" },
    { id: "hutPark", kind: "vehiclePark", x: 20, z: -218, label: "Hut parking" },
    { id: "beachKioskCounter", kind: "kiosk", x: -28, z: 85.5, label: "Beach Kiosk" },
    { id: "hunter", kind: "shop", x: 4, z: -84, label: "Hunter's Lodge" },
    // --- Beach & docks ---
    { id: "docks", kind: "dock", x: -2, z: 95, label: "Docks (sail offshore)" },
    { id: "olsen", kind: "olsen", x: 6, z: 86, label: "Captain Olsen" },
    { id: "docksPark", kind: "vehiclePark", x: -12, z: 82, label: "Beach parking" },
    { id: "trawler", kind: "trawler", x: -70, z: 110, label: "Ironhull Trawler (old pier)" },
    { id: "harpoonRack", kind: "harpoonRack", x: -74, z: 90, label: "Harpoon rack" },
    // --- Landmarks ---
    { id: "waterfall", kind: "waterfall", x: 96, z: -233, label: "Skyfall Falls" },
    { id: "spring", kind: "landmark", x: -42, z: -192, label: "Creek spring" },
    { id: "riverMouth", kind: "landmark", x: 112, z: 80, label: "River mouth" },
    // --- Viewpoints ---
    { id: "view_eagle_bend", kind: "viewpoint", x: -6, z: -194, label: "Eagle Bend lookout" },
    { id: "view_falls_top", kind: "viewpoint", x: 88, z: -252, label: "Top of the falls" },
    { id: "view_falls_foot", kind: "viewpoint", x: 92, z: -222, label: "Spray Rock" },
    { id: "view_lake_ridge", kind: "viewpoint", x: -134, z: -88, label: "Lake ridge" },
    { id: "view_dunes", kind: "viewpoint", x: 60, z: 70, label: "Dune top" },
    // --- Wildlife spots ---
    { id: "wild_deer", kind: "wildlife", x: -14, z: -100, label: "Deer clearing" },
    { id: "wild_heron", kind: "wildlife", x: 100, z: -60, label: "Heron shallows" },
    { id: "wild_marmots", kind: "wildlife", x: 66, z: -222, label: "Marmot rocks" },
    { id: "wild_foxes", kind: "wildlife", x: 144, z: 30, label: "Fox dens" },
    // --- Secret spots (deliberately a few steps off the trail) ---
    { id: "secret_falls_cave", kind: "secret", x: 100, z: -234, label: "Cave behind the falls" },
    { id: "secret_hollow_stump", kind: "secret", x: -96, z: -164, label: "Hollow stump" },
    { id: "secret_troll_nook", kind: "secret", x: 16, z: -136, label: "Under the creek bridge" },
    { id: "secret_treasure_dig", kind: "secret", x: -44, z: 68, label: "X marks the dunes" },
    { id: "secret_smugglers_cove", kind: "secret", x: -150, z: 86, label: "Smugglers' cove" },
    { id: "secret_stone_circle", kind: "secret", x: -124, z: -158, label: "Mossy stone circle" },
    { id: "secret_old_mine", kind: "secret", x: -55, z: -222, label: "Old mine entrance" },
    { id: "secret_sunken_boat", kind: "secret", x: -130, z: -98, label: "Sunken rowboat" },
    { id: "secret_tidepools", kind: "secret", x: 152, z: 88, label: "Hermit's tide pools" },
    { id: "secret_fairy_ring", kind: "secret", x: -76, z: -18, label: "Fairy ring" },
    { id: "secret_owl_hollow", kind: "secret", x: 36, z: -178, label: "Owl hollow" },
    { id: "secret_tern_nest", kind: "secret", x: 62.8, z: 127.4, label: "Tern nest" },
    { id: "secret_captains_wreck", kind: "secret", x: -128, z: 128, label: "Captain's wreck" }, // far out in the western bay, found by boat
  ],

  npcs: [
    // Existing characters
    { id: "shopkeeper", name: "Mira", role: "General store: buys fish, sells bags", home: [20, -17], work: [20, -11] },
    { id: "courier", name: "Nell", role: "Notice board: orders and rumours", home: [42, 20], work: [-2, -1] },
    { id: "boatseller", name: "Captain Olsen", role: "Sells the boat, sails offshore", home: [14, 88], work: [6, 86] },
    { id: "guide", name: "Wren", role: "Village guide and tour", home: [-60, 12], work: [-27, 6] },
    // Shops and services
    { id: "clerk", name: "Agnes", role: "Permit clerk at the Permit Office", home: [-16, -44], work: [-10, -19] },
    { id: "tackler", name: "Finn", role: "Hook & Reel: rods, reels, lines, bait", home: [32, 41], work: [25.2, 18.3] },
    { id: "mechanic", name: "Rosa", role: "Garage: bike and truck", home: [58, 6], work: [46, -16] },
    // Kiosk keepers
    { id: "lodgeKeeper", name: "Birch", role: "Forest Lodge kiosk", home: [-66, -90], work: [-62.6, -86.7] },
    { id: "campKeeper", name: "Tomas", role: "River Camp kiosk", home: [140, -30], work: [140, -26] },
    { id: "hutKeeper", name: "Ingrid", role: "Mountain Hut kiosk", home: [30, -216], work: [30, -212.3] },
    // Work spots sit on the camera side (south or east) of their building, so the building never hides the keeper.
    { id: "beachKeeper", name: "Kai", role: "Beach Kiosk", home: [15, 52], work: [-24.4, 85.5] },
    { id: "hunter", name: "Hugo", role: "Hunter's Lodge: bows, animals", home: [10, -84], work: [5.4, -78.6] },
    // Villagers
    { id: "baker", name: "Pip", role: "Baker", home: [-16, 8], work: [-16, 12.2] },
    { id: "innkeeper", name: "Martha", role: "Innkeeper", home: [-10, 30], work: [-10, 35.46] },
    { id: "miller", name: "Otto", role: "Miller at the windmill", home: [-42, -24], work: [-50, -35] },
    { id: "oldAbe", name: "Grandpa Abe", role: "Retired fisherman, tall tales at the pond", home: [-30, 45], work: [-31, 12] },
    { id: "juniper", name: "Juniper", role: "Gardener, tends the plaza flowerbeds", home: [-32, -44], work: [6, 6] },
    { id: "toby", name: "Toby", role: "Kid who hunts frogs and secrets", home: [-30, 45], work: [-40, 30] },
    { id: "elsie", name: "Elsie", role: "Painter at the dune top", home: [18, -46], work: [60, 70] },
    { id: "rowan", name: "Rowan", role: "Birdwatcher on the forest trails", home: [-42, -24], work: [-14, -100] },
    { id: "gus", name: "Gus", role: "Old sailor mending nets at the old pier", home: [15, 52], work: [-66, 80] },
    { id: "hazel", name: "Hazel", role: "Forest ranger", home: [-68, -90], work: [-118, -106] },
    { id: "maribel", name: "Maribel", role: "Beekeeper", home: [-32, -44], work: [-37, -36] },
    { id: "lark", name: "Lark", role: "Mail carrier", home: [18, -46], work: [14, -43],
      route: [[-14, -37], [-32, -38], [-24, -10], [-19, 3], [-9, 24], [24, 25], [32, 35], [37, 24]] },
    { id: "silas", name: "Silas", role: "Woodcarver", home: [-60, 12], work: [-62, -24] },
    { id: "kit", name: "Kit", role: "Flies a kite", home: [-30, 45], work: [-44, 34],
      route: [[-43, 36], [-45, 37], [-47, 35]] },
    { id: "fern", name: "Fern", role: "Plays catch", home: [32, 41], work: [28, 29],
      route: [[30, 29], [31, 31], [28, 31]] },
    // Visitors keep local daylight routes and leave at nightfall.
    { id: "iva", name: "Iva", role: "Forest Lake hiker", work: [-128, -64],
      route: [[-116, -61.6], [-108, -60], [-99, -61]] },
    { id: "oren", name: "Oren", role: "Mountain hiker", work: [8, -210],
      route: [[6, -212], [12, -215.3], [18, -218.7], [22.5, -221.2]] },
    { id: "edda", name: "Edda", role: "Forest Lake angler", work: [-94, -103] },
    { id: "perry", name: "Perry", role: "Mountain Lake angler", work: [29, -249] },
    { id: "ash", name: "Ash", role: "Whispering Woods forester", work: [-16, -80],
      route: [[-15, -83], [-12, -84], [-8, -82], [-5, -84]] },
    { id: "tess", name: "Tess", role: "Village cyclist", work: [-9, -7.2],
      route: [[-9, 7.2], [-7.2, 9], [7.2, 9], [9, 7.2], [9, -7.2], [7.2, -9], [-7.2, -9]] },
  ],

  // First match wins (checked in this order), so smaller/special regions come first. Overlaps are fine.
  regions: [
    // The islet and its shallows (before the ocean so it wins): hunting habitat of the Crested Tern, covered by the Sea Shore permit.
    { id: "ternIsle", name: "Tern Isle", biome: "beach",
      poly: [[79.2, 124.0], [78.6, 128.1], [76.7, 131.8], [73.8, 134.7], [70.1, 136.6], [66.0, 137.2], [61.9, 136.6], [58.2, 134.7], [55.3, 131.8], [53.4, 128.1], [52.8, 124.0], [53.4, 119.9], [55.3, 116.2], [58.2, 113.3], [61.9, 111.4], [66.0, 110.8], [70.1, 111.4], [73.8, 113.3], [76.7, 116.2], [78.6, 119.9]] },
    { id: "ocean", name: "Driftwood Sea", biome: "sea",
      poly: [[-160, 96], [-130, 93], [-100, 97], [-70, 94], [-40, 97], [-10, 95], [20, 97], [50, 95], [80, 97],
        [110, 96], [130, 94], [160, 92], [160, 140], [-160, 140]] },
    { id: "mountainRiver", name: "Mountain River", biome: "river",
      poly: [
        [88, -236], [106, -242], [120, -234], [118, -190], [128, -150], [126, -112], [132, -40],
        [128, 0], [132, 34], [138, 70], [140, 98], [98, 98], [102, 60], [94, 20],
        [94, -60], [86, -96], [94, -160], [84, -190], [84, -220],
      ] },
    { id: "mountainLake", name: "Mountain Lake", biome: "mountain",
      poly: [
        [-8, -258], [4, -274], [28, -282], [58, -282], [84, -274], [98, -262], [100, -240],
        [96, -222], [82, -212], [56, -208], [38, -206], [16, -208], [2, -216], [-8, -232],
        [-12, -246],
      ] },
    { id: "forestLake", name: "Forest Lake", biome: "forest",
      poly: [
        [-140, -112], [-118, -120], [-92, -118], [-70, -112], [-54, -100], [-48, -82], [-52, -64],
        [-70, -52], [-98, -50], [-126, -54], [-146, -66], [-152, -88],
      ] },
    { id: "village", name: "Driftwood Village", biome: "village",
      poly: [
        [-70, -48], [-48, -56], [-20, -54], [8, -58], [34, -56], [58, -50], [72, -34],
        [78, -10], [76, 16], [70, 40], [56, 58], [30, 66], [0, 64], [-30, 66],
        [-56, 58], [-72, 36], [-78, 10], [-74, -20],
      ] },
    { id: "beach", name: "Driftwood Beach", biome: "beach",
      poly: [
        [-160, 60], [-128, 66], [-98, 61], [-70, 56], [-30, 60], [10, 57], [40, 56],
        [70, 60], [98, 66], [128, 60], [160, 64], [160, 100], [80, 100], [-10, 100],
        [-90, 100], [-160, 100],
      ] },
    // Hunting ground: the walkable western slopes of the peaks (alpine pines, boulders, long open sightlines).
    { id: "highlands", name: "Highland Slopes", biome: "mountain",
      poly: [
        [-160, -300], [-12, -300], [-12, -232], [-8, -202], [-28, -210], [-54, -220], [-80, -212],
        [-106, -206], [-128, -202], [-144, -180], [-160, -164],
      ] },
    { id: "peaks", name: "Northern Peaks", biome: "mountain",
      poly: [
        [-160, -300], [160, -300], [160, -148], [140, -154], [124, -180], [108, -200], [90, -208],
        [66, -206], [40, -202], [16, -203], [-6, -202], [-28, -210], [-54, -220], [-80, -212],
        [-106, -206], [-128, -202], [-144, -180], [-160, -164],
      ] },
    { id: "woods", name: "Whispering Woods", biome: "forest",
      poly: [
        [-160, -214], [-100, -218], [-40, -222], [10, -216], [60, -218], [102, -214], [104, -170],
        [100, -130], [104, -90], [100, -62], [78, -52], [50, -58], [20, -52], [-10, -56],
        [-40, -50], [-72, -46], [-100, -52], [-130, -48], [-160, -54],
      ] },
    { id: "farBank", name: "Far Bank Heath", biome: "meadow", // hunting ground: heather, birch clumps, hay bales, a hide
      poly: [
        [120, -206], [140, -210], [160, -204], [160, 62], [146, 66], [134, 60], [128, 34],
        [124, 0], [120, -40], [118, -84], [116, -120], [114, -160],
      ] },
    // Hunting ground: the wet meadows west of the village (reed beds, bog pools, a duck hide).
    { id: "westmoor", name: "Westmoor Marsh", biome: "meadow",
      poly: [
        [-160, -50], [-130, -50], [-100, -52], [-74, -46], [-74, -20], [-78, 10], [-72, 36],
        [-80, 56], [-100, 60], [-128, 64], [-160, 58],
      ] },
    { id: "meadows", name: "Cove Meadows", biome: "meadow", poly: [[-160, -300], [160, -300], [160, 140], [-160, 140]] }, // fallback
  ],

  // Organic outlines: each polygon hugs roads, trails and water with a clear margin and leaves glades around POIs.
  // Woods crossed by a road, creek or trail are split into one polygon per side.
  forests: [
    { id: "woods_west", density: 2.4, kinds: ["pine", "oak", "birch"],
      poly: [
      [-160, -182], [-159, -204], [-135, -212], [-120, -201], [-99, -202], [-109, -193],
      [-103, -181], [-92, -185], [-95, -203], [-85, -210], [-74, -211], [-60, -199],
      [-61, -188], [-132, -163], [-126, -145], [-143, -127], [-128, -123], [-124, -107],
      [-137, -99], [-160, -102],
      ] },
    { id: "woods_lakeside", density: 3.05, kinds: ["pine", "oak", "birch", "spruce"],
      poly: [
      [-120, -135], [-117, -141], [-113, -142], [-108, -133], [-102, -133], [-98, -137],
      [-98, -143], [-102, -147], [-112, -145], [-113, -149], [-107, -159], [-102, -159],
      [-99, -156], [-91, -157], [-88, -161], [-88, -168], [-84, -170], [-63, -176],
      [-53, -165], [-56, -150], [-62, -139], [-63, -112], [-76, -115], [-100, -115],
      [-114, -112],
      ] },
    { id: "woods_west_south", density: 2.4, kinds: ["pine", "oak", "birch"],
      poly: [
      [-160, -101], [-154, -98], [-137, -98], [-137, -94], [-141, -91], [-141, -85],
      [-138, -83], [-133, -61], [-117, -57], [-117, -54], [-127, -54], [-133, -57],
      [-143, -50], [-151, -50], [-157, -53], [-157, -60], [-160, -64],
      ] },
    { id: "woods_central", density: 2, kinds: ["oak", "birch", "pine"],
      poly: [
      [-59, -176], [-44, -183], [-32, -163], [5, -138], [0, -126], [0, -99],
      [-4, -98], [-11, -110], [-24, -103], [-21, -92], [-10, -90], [-14, -79],
      [-22, -79], [-27, -86], [-38, -81], [-33, -70], [-12, -75], [-6, -58],
      [-38, -56], [-47, -64], [-58, -63], [-50, -80], [-54, -83], [-52, -97],
      [-56, -105], [-51, -122], [-59, -144], [-53, -165],
      ] },
    { id: "woods_creek_north", density: 2.6, kinds: ["oak", "birch", "pine", "spruce"],
      poly: [
      [16, -169], [44, -175], [41, -185], [18, -190], [33, -198], [34, -206],
      [63, -193], [84, -198], [81, -153], [88, -123], [49, -134], [49, -142],
      [58, -147], [53, -158], [42, -153], [45, -135], [23, -141], [26, -159],
      ] },
    { id: "woods_creek_south", density: 2.65, kinds: ["oak", "birch", "pine", "spruce"],
      poly: [
      [1, -81], [16, -99], [13, -122], [65, -108], [64, -99], [54, -93],
      [59, -82], [69, -85], [71, -106], [86, -104], [79, -90], [79, -60],
      [60, -64], [49, -57], [19, -56], [9, -62],
      ] },
    { id: "mountain_pines_west", density: 0.8, kinds: ["pine"],
      poly: [
      [-160, -253], [-159, -263], [-140, -270], [-99, -261], [-53, -266], [-16, -258],
      [-3, -264], [9, -233], [-15, -206], [-44, -207], [-52, -229], [-62, -225],
      [-58, -208], [-154, -207],
      ] },
    { id: "mountain_pines_east", density: 0.8, kinds: ["pine"],
      poly: [
      [106, -240], [110, -264], [125, -263], [132, -269], [141, -269], [145, -264],
      [160, -262], [159, -209], [146, -200], [136, -199], [128, -211], [120, -212],
      [117, -224], [108, -231],
      ] },
    { id: "plateau_pines", density: 0.6, kinds: ["pine"],
      poly: [
      [-4, -267], [10, -277], [27, -272], [27, -267], [23, -265], [15, -243],
      [16, -231], [11, -227], [6, -227], [9, -233], [9, -244], [2, -254],
      [2, -262], [-3, -263],
      ] },
    { id: "birch_copse", density: 1.5, kinds: ["birch"],
      poly: [
      [-95, -26], [-92, -32], [-92, -42], [-82, -48], [-76, -48], [-70, -25],
      [-81, -25], [-84, -21], [-84, -15], [-79, -10], [-67, -13], [-67, -5],
      [-84, -6], [-95, -19],
      ] },
    // Birch clumps on Far Bank Heath: small dense islands with open heather between them (cover for stalking).
    ...[[148, -154, 9], [138, -116, 7], [152, -70, 9], [144, -30, 7], [150, 8, 8], [146, 44, 6]].map(([x, z, r], i) => ({
      id: `heath_birches_${i}`, density: 5, kinds: ["birch", "birch", "oak"],
      poly: Array.from({ length: 7 }, (_, j) => [x + Math.cos(j * 0.9) * r * (1 + (j % 2) * 0.35), z + Math.sin(j * 0.9) * r * (1.2 - (j % 3) * 0.15)]),
    })),
    // Willow-like birch and oak stands at the marsh edges.
    ...[[-142, -32, 8], [-118, 24, 7], [-150, 44, 6], [-98, 46, 5]].map(([x, z, r], i) => ({
      id: `marsh_trees_${i}`, density: 3.5, kinds: ["birch", "oak"],
      poly: Array.from({ length: 7 }, (_, j) => [x + Math.cos(j * 0.9) * r * (1 + (j % 2) * 0.3), z + Math.sin(j * 0.9) * r]),
    })),
    { id: "far_bank_grove", density: 0.8, kinds: ["oak", "pine"],
      poly: [
      [131, -134], [137, -146], [134, -199], [153, -204], [160, -201], [160, 42],
      [156, 46], [150, 45], [142, -12], [148, -35], [133, -37], [135, -70],
      [143, -90], [135, -102],
      ] },
    { id: "coastal_pines", density: 1.15, kinds: ["pine", "windPine"],
      poly: [
      [-160, 51], [-156, 44], [-159, 30], [-137, 22], [-129, 24], [-119, 35],
      [-89, 36], [-87, 40], [-97, 64], [-108, 75], [-116, 77], [-131, 65],
      [-148, 64], [-160, 68],
      ] },
    { id: "village_orchard", density: 0.5, kinds: ["fruit", "blossom"],
      poly: [
      [26, -48], [30, -56], [50, -57], [53, -52], [66, -50], [68, -44],
      [65, -41], [66, -37], [59, -35], [55, -31], [46, -31], [37, -33],
      [26, -40],
      ] },
  ],

  // Dense pockets sit off the main walking and hunting lanes. A patch's glade is open at ground level.
  // Trees can take on the local mix and a few are added inside each stand.
  woodlandPatches: [
    { id: "pine", kinds: ["alpine", "alpine", "alpine", "snag", "sapling"], extra: 32,
      stands: [[-1, -216, 11, 12], [30, -203, 10, 7]], glade: [2, -223, 4], exclude: ["woods", "highlands"] },
    { id: "birch", kinds: ["birch", "birch", "birch", "maple", "sapling"], extra: 14,
      stands: [[-108, -119, 14, 8], [-127, -119, 6, 9]], glade: [-110, -114, 3.8] },
    { id: "oldGrowth", kinds: ["oldOak", "oak", "oak", "snag", "maple"], extra: 14,
      stands: [[48, -114, 15, 8], [53, -140, 11, 9]], glade: [43, -115, 4.5] },
    // Dark spruce forest in the far west: tall narrow trees, dead snags and a mossy needle floor.
    { id: "spruce", kinds: ["spruce", "spruce", "spruce", "spruce", "snag", "sapling"], extra: 40,
      stands: [[-150, -130, 8, 14], [-118, -198, 20, 5], [-78, -196, 12, 5]], glade: [-98, -196, 3.5] },
    // The village orchard in flower: cherry blossoms between the apple trees, petals on the grass.
    { id: "blossom", kinds: ["blossom", "blossom", "blossom", "fruit", "sapling"], extra: 16,
      stands: [[44, -47, 14, 6.5]], glade: [50, -43, 3.2] },
    // Windswept shore pines behind the western dunes: bent trees, driftwood-grey snags, sea grass.
    { id: "windswept", kinds: ["windPine", "windPine", "windPine", "pine", "snag"], extra: 18,
      stands: [[-124, 64, 14, 5.5], [-100, 58, 8, 6]], glade: [-134, 66, 3] },
  ],

  // Specimen trees on dry banks or verges, away from trail and dock approaches.
  landmarkTrees: [
    [-47.7, 27, 1.05, "willow"], [-87, -67, 0.9, "willow"], [9, -148, 0.95, "willow"],
    [125, 73, 1.15, "willow"], [-50, -55, 1.05, "maple"], [-42, -51, 0.9, "maple"],
    [37, -40, 0.86, "fruit"], [42, -43, 1, "fruit"], [50, -39, 0.88, "fruit"],
    // A poplar avenue along the east road out of the village.
    [27.91, 0.45, 1, "poplar"], [24.61, -10.67, 1, "poplar"], [33.66, -1.26, 1, "poplar"], [30.36, -12.38, 1, "poplar"],
    [38.7, -2.55, 1, "poplar"], [44.63, -3.46, 1, "poplar"], [50.56, -4.37, 1, "poplar"],
    [56.49, -5.28, 1, "poplar"], [62.42, -6.2, 1, "poplar"], [60.66, -17.66, 1, "poplar"],
    [68.7, -7.59, 1, "poplar"], [66.09, -18.9, 1, "poplar"], [74.54, -8.94, 1, "poplar"],
  ],

  // Boulders frame the turn below Mountain Hut.
  landmarkRocks: [[33, -211, 1.65], [37, -208, 1.37]],

  // Open approaches and casting lanes left clear by the bankside scatter: [x, z, radius].
  castingClearings: [[-31, 15, 5], [-80, -86, 6], [-111, -71, 4], [105, -89, 5],
    [111, -57, 4], [50, -128, 4], [60, -235, 5]],

  // Named groups of roadside props, shown in the map preview.
  sceneryScenes: [
    { x: -65.8, z: -22.6, label: "Woodcutter's clearing" },
    { x: 54, z: -39.5, label: "Orchard hives" },
    { x: 77.6, z: -5.5, label: "Scarecrow field" },
    { x: -103, z: -67, label: "Forest Lake fishing hut" },
    { x: 107, z: -15.6, label: "Stone bridge shrine" },
  ],

  // Small decorations attached to a building or tucked against the wall: [building, kind, local x, y, z].
  facadeDecor: [
    ["home", "pot", 3.2, 0.06, 3.45],
    ["generalStore", "crate", 3.68, 0.08, 3.9],
    ["generalStore", "barrel", -4.18, 0.04, 3.96],
    ["tackleShop", "barrel", -3.48, 0.04, 3.42],
    ["inn", "pot", -4.88, 0.07, 4.5],
    ["inn", "pot", 4.88, 0.07, 4.5],
    ["inn", "woodpile", 5.85, 0.05, -2.25],
    ["cottage3", "windowBox", -1.78, 1.12, 2.63],
    ["cottage6", "windowBox", 1.78, 1.12, 2.63],
  ],

  // Roadside furniture is shared with the walk grid: [kind, x, z, scale, yaw, width, depth].
  roadside: [
    // Market and homesteads. Entries remain separated from roads, counters and doors.
    ["marketStall", -3.35, 4.9, 0.82, 0.12, 2.5, 1.55],
    ["marketStall", 3.45, 4.9, 0.82, -0.08, 2.5, 1.55],
    ["marketStall", 16.0, -10.8, 0.79, 0.21, 2.5, 1.55],
    ["marketStall", 31.6, -12.4, 0.83, -0.12, 2.5, 1.55],
    ["flowerbed", 10.5, 13.0, 0.72, Math.PI / 2, 2.25, 0.86],
    ["bench", -13.3, 18.3, 0.90, -0.32, 1.7, 0.58],
    ["laundry", -29.8, -16.9, 1, -1.55, 3.4, 0.42],
    ["laundry", -20.6, -45.4, 0.94, -1.5, 3.4, 0.42],
    ["garden", -33.7, -16.3, 0.95, 0.2, 3.3, 2.5],
    ["garden", -10.4, -46.6, 0.95, 0.12, 3.3, 2.5],
    ["bench", -4.9, 93.3, 1, Math.PI, 1.7, 0.58],
    ["lamp", 6, -24, 1, Math.PI, 0.56, 0.56],
    ["lamp", -15.6, 2.45, 1, Math.PI / 2, 0.56, 0.56],
    ["lamp", 26, -0.65, 1, -Math.PI / 2, 0.56, 0.56],
    ["lamp", -1.3, 22, 1, Math.PI / 2, 0.56, 0.56],
    ["lamp", -6.8, 84.9, 1, Math.PI / 2, 0.56, 0.56],
    // Roadside destinations, with all taller scenery sharing the usual collision footprints.
    ["choppingBlock", -67.1, -21.2, 1, 0.32, 1.35, 1.05],
    ["cutStump", -63.4, -20.9, 0.86, 0.42, 0.86, 0.86],
    ["cutStump", -67.9, -23.15, 0.73, 1.3, 0.86, 0.86],
    ["beehive", 52.5, -39, 1, 0.02, 0.86, 0.78],
    ["beehive", 54, -39.5, 1, 0.11, 0.86, 0.78],
    ["beehive", 55.6, -40, 0.9, 0.17, 0.86, 0.78],
    ["field", 77.6, -5.5, 1, 0.23, 5.1, 2.9],
    ["fishingHut", -104.8, -66.4, 1, -0.21, 3.35, 2.3],
    ["netRack", -101.4, -66.8, 1, 2.8, 2.6, 0.7],
    ["bridgeShrine", 107, -15.6, 0.88, -0.18, 1.25, 0.94],
    ["splitFence", 78.1, -3.45, 0.95, 0.23, 3.2, 0.14],
    ["ruins", -78.3, -59.4, 0.82, -0.54, 2.65, 1.15],
    ["picnic", -73, -61.7, 1, -0.24, 2.1, 1.55],
    ["haybale", -18, 68, 1, 0.23, 1.2, 1.25],
    ["well", -22.2, 53.1, 0.9, -0.2, 2.2, 2.2],
    ["cart", 24.9, -152.9, 0.94, -0.74, 1.35, 2.45],
    ["milestone", 32, -119.5, 0.9, 0.12, 0.62, 0.34],

    ["beehive", -39.5, -36, 1, 0.35, 0.86, 0.78],
    ["beehive", -40.6, -37.4, 0.92, -0.14, 0.86, 0.78],
    ["beehive", -41.5, -35.6, 1.06, 0.46, 0.86, 0.78],
    ["carvingBench", -64, -24, 1, Math.PI / 2, 1.9, 0.85],
    ["woodpile", -65.8, -23.2, 0.85, 1.45, 1.8, 0.82],
    ["cart", -52, -48, 1, -0.4, 1.35, 2.45],
    ["haybale", -49.4, -48.6, 1, 0.5, 1.2, 1.25],
    ["haybale", -48.2, -50.2, 0.82, -0.7, 1.2, 1.25],
    ["splitFence", 46, -33, 1, -0.18, 3.2, 0.14],
    ["splitFence", 49.3, -32.4, 1, -0.18, 3.2, 0.14],
    ["scarecrow", 50, -43, 1, 0.35, 0.28, 0.28],
    ["picnic", -110, -113.8, 1, 0.36, 2.1, 1.55],
    ["bench", -138, -88, 1, Math.PI / 2, 1.7, 0.55],
    ["campfire", 43, -115, 1, 0.8, 1.15, 1.15],
    ["mossLog", 45.4, -113.7, 1, -0.6, 2.45, 0.64],
    ["signpost", 57, -116, 1, -0.9, 0.18, 0.18],
    ["mossLog", -114, -118.5, 0.9, 0.4, 2.45, 0.64],
    ["mossLog", 2, -221, 1, -1.02, 2.45, 0.64],
    ["ruins", -52, -201, 1, 0.46, 2.65, 1.15],
    ["bench", -9, -197, 1, -0.52, 1.7, 0.55],
    ["bench", 87, -211, 1, Math.PI / 2, 1.7, 0.55],
    // Village outskirts: a fenced lane and a well on the south road, a farm yard east of the village, markers and picnic spots.
    ["splitFence", 8.63, 34.35, 1, -2.16, 3.2, 0.14],
    ["splitFence", 6.8, 37.09, 1, -2.16, 3.2, 0.14],
    ["splitFence", 4.97, 39.84, 1, -2.16, 3.2, 0.14],
    ["splitFence", 3.14, 42.59, 1, -2.16, 3.2, 0.14],
    ["well", 6.2, 44.4, 1, 0.12, 2.2, 2.2],
    ["picnic", 36.8, 2.7, 1, 0.29, 2.1, 1.55],
    ["milestone", 52.19, -6.95, 1, -2.99, 0.62, 0.34],
    ["splitFence", 80.07, -11.66, 1, 0.23, 3.2, 0.14],
    ["splitFence", 83.29, -12.4, 1, 0.23, 3.2, 0.14],
    ["splitFence", 86.51, -13.14, 1, 0.23, 3.2, 0.14],
    ["splitFence", 89.18, -13.7, 1, 0.1, 3.2, 0.14],
    ["splitFence", 92.47, -14.02, 1, 0.1, 3.2, 0.14],
    ["haystack", 82.83, -8.6, 1, 0.23, 1.9, 1.9],
    ["haystack", 87.04, -8.13, 0.9, 0.23, 1.9, 1.9],
    ["haystack", 91.71, -9.53, 1.1, 0.1, 1.9, 1.9],

    ["cart", 73.93, -20.5, 1, 1.73, 1.35, 2.45],
    ["milestone", 107.11, -16.39, 1, -3.04, 0.62, 0.34],
    ["ruins", 101.14, -25.85, 1, 0.1, 2.65, 1.15],
    // Beach road: a marker, a cart, a picnic by the dunes, an old wall and a lookout on the dune top.
    ["milestone", -7.68, 51.12, 1, 2.5, 0.62, 0.34],
    ["well", 12.2, 67.8, 1, -0.1, 2.2, 2.2],
    ["picnic", 7.21, 68.41, 1, -2.63, 2.1, 1.55],
    ["ruins", 22.89, 71.14, 1, 0.09, 2.65, 1.15],
    ["lookout", 58, 67, 1.5, 0, 2.4, 1.2],
    ["milestone", -71.54, 73.76, 1, 0.11, 0.62, 0.34],
    ["cart", -46.79, 82.35, 1, 0.1, 1.35, 2.45],
    ["picnic", -37.68, 71.7, 1, -0.1, 2.1, 1.55],
  ],
};

// Door links start just outside the rendered wall. The other points are on the
// yard, a neighboring footpath or a main road. Rear entrances share service
// walks where the buildings face opposite sides of the same block.
const ENTRANCE_PATHS = [
  ["home", "back", 0.9, [[-23.1, -20.5], [-23.1, -21.6]]],
  ["permitOffice", "back", 3.4, [[-6.6, -32.4], [-6.4, -36]]],
  ["generalStore", "back", -1.6, [[18.4, -22.05], [16.65, -22.2], [14.05, -22.2]]],
  ["tackleShop", "back", 2, [[20, 18.2], [22.15, 19.8]]],
  ["garage", "front", 0, [[44, -15.75], [44.8, -12.1], [45.05, -9.4]]],
  ["garage", "back", -3.8, [[40.2, -28], [37.15, -28], [36.1, -25.3], [35.9, -17.5], [36.4, -12.2]]],
  ["inn", "back", 1.6, [[-8.4, 24.7], [-8.7, 21.3], [-11.2, 16.25], [-12.4, 13.4]]],
  ["bakery", "back", -1.5, [[-17.5, 2.85], [-16.8, 0.05], [-16.0, -2.0]]],
  ["windmill", "back", 0, [[-50.1, -44.95], [-53.8, -44.9], [-55.5, -40.05], [-54.8, -34.5], [-52.6, -29]]],
  ["cottage1", "front", 0, [[-32, -40], [-32, -38]]],
  ["cottage2", "back", 1.4, [[-42.1, -28.35], [-46.0, -30.4], [-48.4, -33.0]]],
  ["cottage3", "front", 0, [[-16, -39.65], [-16, -36.25]]],
  ["cottage3", "back", 1.4, [[-14.1, -47.7], [-12.85, -47.75], [-12.35, -46.15], [-12.35, -44.65], [-8.4, -36.0]]],
  ["cottage5", "back", 1.4, [[44.85, 16.9], [44.85, 13.25], [40.3, 10.8], [35.8, 9.0], [32.0, 4.9]]],
  ["cottage6", "back", -1.4, [[33.4, 44.6], [36.25, 44.25], [36.25, 42.25], [35.75, 38.25], [32, 38.25]]],
  ["cottage7", "back", -1.4, [[-28.6, 48.5], [-23.75, 47.75], [-24, 42]]],
  ["cottage8", "front", 0, [[-58.38, 14.96], [-55.75, 13.25], [-55.75, 11.75], [-56.49, 7.57]]],
  ["cottage9", "back", -1.4, [[16.4, 56.0], [12.8, 56.5], [10, 60]]],
  ["cottage10", "back", 1.4, [[56.6, 9.2], [54.25, 8.75], [54.25, 3.25], [55.25, 2.75], [58, 2.7]]],
  ["hearthLane1", "front", 0, [[-15.4, -11.85], [-16.1, -9.65], [-17.2, -7.65]]],
  ["hearthLane1", "back", -1.4, [[-16.8, -18.65], [-15.5, -19.3], [-10, -19.3]]],
  ["hearthLane2", "front", 0, [[-25.4, -21.6]]],
  ["hearthLane2", "back", 1.4, [[-24, -30.0], [-23.5, -32.8], [-21, -35.2]]],
  ["northLane1", "front", 0, [[5.4, -17.25]]],
  ["northLane1", "back", 1.4, [[13.9, -15.85], [14.8, -14.05], [15.0, -11.9]]],
  ["northLane2", "front", 0, [[5.4, -26.4]]],
  ["northLane2", "back", -1.4, [[13.65, -27.8], [14.05, -25.0], [14.05, -22.2], [14.05, -16.0]]],
  ["marketLane1", "front", 0, [[17.8, 7.4]]],
  ["marketLane1", "back", -1.4, [[16.4, -0.5], [16.0, -2.1]]],
  ["marketLane2", "front", 0, [[26.65, 7.4]]],
  ["marketLane2", "back", 1.4, [[28.05, -0.55], [31.3, -1.55], [33.7, -2.4]]],
  ["marketLane3", "front", 0, [[8.7, 14.55]]],
  ["marketLane4", "front", 0, [[8.7, 22.20]]],
  ["marketLane4", "back", -1.4, [[15.8, 20.8], [16.35, 22.5], [16.35, 25]]],
  ["bakerLane1", "front", 0, [[-17.2, 15.2]]],
  ["bakerLane1", "back", -1.4, [[-15.8, 25.15], [-14.45, 25.8], [-14.45, 20.8], [-14.45, 16.0], [-17.2, 15.2]]],
  ["bakerLane2", "front", 0, [[-24.35, 16.6]]],
  ["bakerLane2", "back", -1.4, [[-25.75, 9.2], [-27.1, 6.3]]],
  ["storeYard1", "front", 0, [[30.1, -14.1]]],
  ["lodge", "front", 0, [[-73.4, -90], [-73.6, -87.1], [-72.8, -82.8], [-68.5, -80.8], [-60, -82]]],
  ["lodge", "back", -2.6, [[-62.9, -92.6], [-58.2, -96.06]]],
  ["hunterLodge", "front", 0, [[4.5, -84], [1.25, -84.4], [-4.72, -84.15]]],
  ["hunterLodge", "back", -2.6, [[14.2, -86.6], [13.75, -90.25], [5.75, -96.81]]],
  ["riverCamp", "front", 0, [[140, -26], [138.5, -24.2], [136, -22]]],
  ["mountainHut", "front", 0, [[30, -212.1], [27.4, -210.0], [22.5, -209.6], [18.83, -206.75]]],
  ["beachKiosk", "front", 0, [[-28, 84.7], [-27.63, 79.08]]],
  ["boathouse", "back", -2.2, [[16.2, 92.15], [12.8, 92.65], [8.6, 91.25], [8.6, 87.6], [9.25, 84.25], [13.95, 82.4]]],
];
const buildingsById = new Map(MAP.buildings.map(b => [b.id, b]));
for (const [id, side, localX, points] of ENTRANCE_PATHS) {
  const b = buildingsById.get(id);
  const localZ = (b.d / 2 + 0.2) * (side === "back" ? -1 : 1);
  const cos = Math.cos(b.ry), sin = Math.sin(b.ry);
  const atDoor = [b.x + localX * cos + localZ * sin, b.z - localX * sin + localZ * cos];
  MAP.roads.push({ id: `entrance_${id}_${side}`, kind: "path", courtyard: true, width: id === "garage" && side === "front" ? 2.4 : 1.55,
    points: [atDoor, ...points] });
}
// Ponds and lakes are authored as coarse polygons; round them off (Chaikin corner cutting, 3 passes) so the shore
// reads as a soft curve. Every consumer (terrain carving, waterAt, the water meshes, the map screen) sees the
// smoothed outline. Edge midpoints stay put, so the shores only pull in at the authored corners.
function chaikin(poly, passes) {
  let pts = poly;
  for (let p = 0; p < passes; p++) {
    const next = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
      next.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25], [ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75]);
    }
    pts = next;
  }
  return pts.map(([x, z]) => [Math.round(x * 100) / 100, Math.round(z * 100) / 100]);
}
for (const w of MAP.water) if (w.kind === "pond" || w.kind === "lake") w.poly = chaikin(w.poly, 3);
