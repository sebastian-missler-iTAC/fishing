// Builds the static world of the open map: chunked terrain (js/render/terrainChunks.js), water (waterBodies.js) and
// every tree, rock, building, bridge and prop merged per 32 x 32 chunk. Chunks are built when the player gets near,
// cull individually, and only the nearby ones cast shadows. Pure view code: it reads MAP and terrain.js, never state.
import * as THREE from "three";
import { MAP } from "../game/map.js";
import { WORLD, INTERACTIONS } from "../game/world.js";
import { PLAZA_FLOWERBEDS, PLAZA_BENCHES, BEACH_UMBRELLAS } from "../game/decor.js";
import { heightAt, slopeAt, standHeight, waterAt, trees, rocks, decor, detailOk, roadEdgeAt, bridgeHeightAt, regionAt, woodlandAt, deckAt } from "../game/terrain.js";
import { G, Kit, Batch, ChunkedBatch, bakeMeshes } from "./kit.js";
import * as models from "./models.js";
import { bankStones, bracken, clover, fallenLeaves, sceneryProps } from "./models/scenery.js";
import { buildBuilding } from "./models/buildings.js";
import { pebbleStones } from "./models/sceneryShapes.js";
import { NXC, NZC, CHUNK, chunkOf, chunkBox, terrainChunk, groundHeight, shoreDistance, roadSamples, fieldsAt } from "./terrainChunks.js";
import { buildWater, SEA_Y } from "./waterBodies.js";
import { createCobbleTexture, createSignTexture } from "./textures.js";

export { SEA_Y };
const POND = MAP.water.find(w => w.id === "villagePond");
export const LAKE_Y = POND.surfaceY + 0.02; // the Village Pond (other lakes and rivers take their height from waterAt)

const LOAD_NOW = 38; // chunks this close are built before the frame is drawn
const LOAD_SOON = 78; // chunks this close are built one per frame
const UNLOAD = 190; // farther chunks are freed again (mobile memory)
const SHADOW_RANGE = 34; // fallback: only chunks this close to the player cast shadows (the scene passes a range that follows the view size)

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Lowest and highest ground under a building's footprint (plus a small margin). */
function groundUnder(b) {
  const c = Math.cos(b.ry ?? 0), s = Math.sin(b.ry ?? 0), nu = Math.max(2, Math.ceil(b.w / 1.5)), nv = Math.max(2, Math.ceil(b.d / 1.5));
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = (i / nu - 0.5) * (b.w + 1), v = (j / nv - 0.5) * (b.d + 1);
    const h = heightAt(b.x + u * c + v * s, b.z - u * s + v * c);
    if (h < lo) lo = h;
    if (h > hi) hi = h;
  }
  return { lo, hi };
}
const baseHeight = b => { const { lo, hi } = groundUnder(b); return hi - (hi - lo < 0.2 ? 0.06 : 0); };

/** A bridge whose deck follows bridgeHeightAt (ground at both ends, arched over the water). */
function bridgeModel(k, M, b) {
  const L = b.length, W = b.width, stone = b.id === "bridge_river", hAt = lz => bridgeHeightAt(b, lz);
  const n = Math.max(4, Math.round(L / 0.44)), pitch = L / n, tilt = lz => -Math.atan((hAt(lz + 0.25) - hAt(lz - 0.25)) / 0.5);
  k.push(b.x, 0, b.z, b.ry);
  for (let j = 0; j < n; j++) {
    const lz = -L / 2 + (j + 0.5) * pitch;
    k.part(G.box(W, 0.12, pitch * 0.95), stone ? (j % 2 ? M.stoneLight : M.stone) : (j % 3 ? M.plank : M.plankDark), [0, hAt(lz) - 0.07, lz], [tilt(lz), 0, 0]);
  }
  const segs = Math.max(3, Math.round(L / 1.5)), sl = L / segs;
  for (let j = 0; j < segs; j++) {
    const lz = -L / 2 + (j + 0.5) * sl, y = hAt(lz);
    if (stone) {
      k.part(G.box(W + 0.1, 0.9, sl * 1.04), M.stoneDark, [0, y - 0.58, lz], [tilt(lz), 0, 0]); // the arch body under the deck
      for (const side of [-1, 1]) {
        k.part(G.box(0.34, 0.78, sl * 1.04), j % 2 ? M.stone : M.stoneLight, [side * (W / 2 - 0.12), y + 0.34, lz], [tilt(lz), 0, 0]);
        k.part(G.box(0.46, 0.1, sl * 1.04), M.stoneLight, [side * (W / 2 - 0.12), y + 0.77, lz], [tilt(lz), 0, 0]);
      }
    } else for (const side of [-1, 1]) k.part(G.box(0.2, 0.24, sl * 1.04), M.woodDark, [side * (W / 2 - 0.15), y - 0.25, lz], [tilt(lz), 0, 0]);
  }
  if (!stone) {
    const posts = Math.max(2, Math.round(L / 2.2) + 1), z0 = -L / 2 + 0.2, step = (L - 0.4) / (posts - 1);
    for (const side of [-1, 1]) for (let j = 0; j < posts; j++) {
      const lz = z0 + j * step, x = side * (W / 2 + 0.03), y = hAt(lz);
      k.part(G.cyl(0.11, 0.13, 2.5, 7), M.woodDark, [x, y - 0.2, lz]);
      if (j < posts - 1) {
        const lz2 = lz + step, y1 = hAt(lz) + 0.95, y2 = hAt(lz2) + 0.95, len = Math.hypot(step, y2 - y1);
        k.part(G.cyl(0.025, 0.025, len, 4), M.rope, [x, (y1 + y2) / 2, (lz + lz2) / 2], [Math.PI / 2 - Math.atan2(y2 - y1, step), 0, 0]);
      }
    }
  }
  for (const end of [-1, 1]) k.part(G.box(W + 0.4, 0.7, 0.9), M.stone, [0, hAt(end * L / 2) - 0.5, end * (L / 2 - 0.1)]);
  k.pop();
}

/** The cobbled plaza: a 18 x 18 square that follows the ground. */
function plazaMesh() {
  const geo = new THREE.PlaneGeometry(18, 18, 18, 18).rotateX(-Math.PI / 2);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) { p.setY(i, heightAt(p.getX(i), p.getZ(i)) + 0.1); uv.setXY(i, uv.getX(i) * 3, 1 - uv.getY(i) * 3 + 2); }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: createCobbleTexture(), roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  mesh.receiveShadow = true;
  return mesh;
}

// Relative chances per cell. A broad patch mask leaves openings between the clumps.
const DETAIL = {
  village: { tuft: 0.4, flower: 0.2, clover: 0.17, scree: 0.025 },
  meadow: { tuft: 0.43, flower: 0.16, clover: 0.13, scree: 0.025 },
  river: { tuft: 0.29, flower: 0.09, clover: 0.12, scree: 0.07 },
  forest: { tuft: 0.19, fern: 0.18, bracken: 0.08, mushroom: 0.035, flower: 0.07, scree: 0.045 },
  mountain: { tuft: 0.19, shrub: 0.08, scree: 0.13, flower: 0.07 },
  beach: { beachGrass: 0.25, shell: 0.07, scree: 0.035 },
};
const REGION_DETAIL = {
  farBank: { heather: 0.23, tuft: 0.28, flower: 0.09, clover: 0.07 },
  westmoor: { reedClump: 0.12, tuft: 0.37, flower: 0.09, clover: 0.08 },
  highlands: { tuft: 0.15, shrub: 0.08, scree: 0.13, flower: 0.04 },
};
const WOODLAND_DETAIL = {
  pine: { shrub: 0.08, fern: 0.12, scree: 0.09, mushroom: 0.055, tuft: 0.14 },
  birch: { fern: 0.25, bracken: 0.15, tuft: 0.08, mushroom: 0.06, flower: 0.04 },
  oldGrowth: { fern: 0.21, bracken: 0.14, mushroom: 0.09, moss: 0.17, tuft: 0.06 },
  spruce: { fern: 0.13, bracken: 0.08, mushroom: 0.08, moss: 0.26, tuft: 0.04 },
  blossom: { flower: 0.33, tuft: 0.1, clover: 0.16, shrub: 0.03 },
  windswept: { shrub: 0.08, tuft: 0.13, scree: 0.08, beachGrass: 0.17 },
};
const COVER = {
  tuft: (k, M, i) => models.grassTuft(k, M, 0, 0, i),
  flower: (k, M, i, biome) => models.flowerCluster(k, M, i, biome),
  clover, fern: models.fern, bracken, mushroom: models.mushrooms, shrub: models.shrub, heather: models.heather,
  reedClump: models.reeds, scree: (k, M, i) => models.pebbles(k, M, i, 2 + i % 3),
  beachGrass: models.beachGrass, shell: (k, M, i) => models.prop(k, M, "shell", i),
  moss: (k, M) => k.part(G.ico(1, 0), M.moss, [0, 0.03, 0], [0.2, 0, 0], [0.54, 0.13, 0.43]),
};
const DCELL = 1.5;
const castClear = (x, z) => MAP.castingClearings.some(([cx, cz, r]) => (x - cx) ** 2 + (z - cz) ** 2 < r ** 2);
// Plants stay off bare ground: the same surface fields the terrain shader paints with (sand, wet sand). Sand starts to show at about
// -0.3; beach grass may stand right at that dune edge, everything leafy keeps a margin.
const surfaceScratch = new Float32Array(12);
const bareness = (x, z, y) => { fieldsAt(x, z, y, 0, surfaceScratch); return Math.max(surfaceScratch[3], surfaceScratch[4]); };
const ON_SAND = new Set(["tuft", "flower", "clover", "fern", "bracken", "shrub", "heather", "beachGrass"]);
const broadPatch = (x, z) => 0.59 + 0.41 * (0.5 + 0.5 * Math.sin(x * 0.19 + z * 0.13) * Math.cos(z * 0.31 - x * 0.17));

function bankWater(x, z, kind) {
  const centre = waterAt(x, z);
  if (centre?.kind === kind) return centre;
  for (const [dx, dz] of [[1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1]]) {
    const neighbour = waterAt(x + dx, z + dz);
    if (neighbour?.kind === kind) return neighbour;
  }
  return null;
}

function chunkDetail(key, k, batch, M, oaks) {
  const { x0, z0 } = chunkBox(key), rng = mulberry(0x5eed + key * 7919);
  const put = (draw, x, z, y, ry, scale, i, biome) => {
    batch.ground = y;
    k.push(x, y, z, ry, scale);
    draw(k, M, i, biome);
    k.pop();
  };
  // Choose one centre in each cell. Clip the last cells instead of placing points in the next chunk.
  for (let gz = 0; gz < CHUNK; gz += DCELL) for (let gx = 0; gx < CHUNK; gx += DCELL) {
    const x = x0 + gx + rng() * Math.min(DCELL, CHUNK - gx);
    const z = z0 + gz + rng() * Math.min(DCELL, CHUNK - gz);
    const roll = rng(), ry = rng() * Math.PI * 2, sc = 0.8 + rng() * 0.52, i = (rng() * 1000) | 0;
    if (x < MAP.bounds.minX + 1 || x > MAP.bounds.maxX - 1 || z < MAP.bounds.minZ + 1 || z > MAP.bounds.maxZ - 1) continue;
    const { d, kind } = shoreDistance(x, z);
    const patch = broadPatch(x, z);
    const y = groundHeight(x, z);
    const fresh = kind === "pond" || kind === "lake" || kind === "river";
    if (fresh && d > -7 && d < 1.3) {
      // The plant belt stays away from piers, bridges, roads and the open casting approaches.
      if (roadEdgeAt(x, z) < 1.3 || deckAt(x, z, -1.6) || castClear(x, z)) continue;
      const w = d < 0 ? waterAt(x, z) : bankWater(x, z, kind);
      const calm = kind !== "river" || w?.zone === "eddy" || (w?.id === "forestRiver" && w.t > 0.35);
      if (w && calm && d > -0.8 && d < 0.5 && roll < 0.58 * patch) {
        put(models.reeds, x, z, Math.max(y, w.surfaceY - 0.2), ry, sc, i);
      } else if (w && calm && d < (kind === "river" ? -0.9 : -1.8) && d > (kind === "river" ? -1.8 : -6) && roll < 0.18 * patch) {
        put(models.lilyPad, x, z, w.surfaceY + 0.015, ry, sc, i);
      } else if (d > 0 && roll < 0.46 * patch && detailOk(x, z, { water: 0, slope: 0.88 })) {
        put(calm ? models.pebbles : bankStones, x, z, y, ry, sc, i);
      }
      continue;
    }
    if (d < 0) continue;
    if (kind === "sea" && d < 4.2) {
      if (roll < 0.29 * patch && detailOk(x, z, { road: 0.8, water: 0, slope: 0.6 })) {
        const draw = i % 8 === 0 && d > 1 ? models.driftwood : i % 3 ? COVER.shell : bareness(x, z, y) < -0.1 ? models.beachGrass : COVER.shell;
        put(draw, x, z, y, ry, sc * 0.84, i);
      }
      continue;
    }
    const region = regionAt(x, z), woods = woodlandAt(x, z);
    const odds = WOODLAND_DETAIL[woods?.id] ?? REGION_DETAIL[region.id] ?? DETAIL[region.biome];
    if (!odds || !detailOk(x, z, { road: 0.65, water: 0.55, slope: 0.75 })) continue;
    if (roll < 0.22 && oaks.some(([tx, tz]) => (x - tx) ** 2 + (z - tz) ** 2 < 5.3)) {
      put(fallenLeaves, x, z, y, ry, sc, i);
      continue;
    }
    let type, acc = 0;
    for (const [t, p] of Object.entries(odds)) {
      acc += p * (woods ? 1 : patch);
      if (roll < acc) { type = t; break; }
    }
    if (!type) continue;
    if (ON_SAND.has(type) && bareness(x, z, y) > (type === "beachGrass" ? -0.1 : -0.3)) continue;
    put(COVER[type], x, z, y, ry, sc, i, region.biome);
    // A few adjacent flowers read as a patch from the game's camera.
    if (type === "flower" && i % 3 === 0) {
      const fx = x + Math.cos(ry) * 0.65, fz = z + Math.sin(ry) * 0.65;
      if (detailOk(fx, fz, { road: 0.65 })) put(COVER.flower, fx, fz, groundHeight(fx, fz), -ry, sc * 0.8, i + 1, region.biome);
    }
  }
}

const stoneAt = n => ((Math.floor(n) % 5) + 5) % 5;

/** Little stones along both edges of the village paths and roads (sparser along trails), like the old village. */
function queueEdging(queue, M) {
  const shadowless = { shadow: false };
  const rng = mulberry(0xed9e);
  for (const road of MAP.roads) {
    const half = road.width / 2;
    for (const c of roadSamples(road, 0.9)) {
      const village = regionAt(c.x, c.z).biome === "village";
      const odds = road.kind === "path" ? 0.75 : village ? 0.55 : road.kind === "trail" ? 0.2 : 0.08;
      for (const side of [-1, 1]) {
        const roll = rng(), jitter = (rng() - 0.5) * 0.25, ry = rng() * 3, big = rng() < 0.5;
        if (roll > odds) continue;
        const x = c.x + c.nx * side * (half + 0.12 + jitter * 0.4), z = c.z + c.nz * side * (half + 0.12 + jitter * 0.4);
        if ((Math.abs(x) < 9.8 && Math.abs(z) < 9.8) || waterAt(x, z) || deckAt(x, z, -0.6) || roadEdgeAt(x, z) < 0.04) continue; // edging only along the outer edge of the merged network
        queue.place(x, z, (k, batch) => {
          const y = heightAt(x, z) + 0.02;
          batch.ground = y;
          const stone = pebbleStones[stoneAt(ry * 1.7 + x)];
          k.part(stone, big ? M.stone : M.stoneLight, [x, y - 0.03, z], [0, ry, 0], big ? [0.2, 0.14, 0.15] : [0.15, 0.1, 0.12]);
          if (big && ry > 1.6) k.part(pebbleStones[stoneAt(ry * 3 + 2)], M.stoneDark, [x + 0.19, y - 0.03, z + 0.1], [0, ry * 2, 0], [0.09, 0.07, 0.08]);
        }, shadowless);
      }
      // A few loose pebbles on the village paths.
      if (road.kind === "path" && rng() < 0.3) {
        const o = (rng() - 0.5) * road.width * 0.7, x = c.x + c.nx * o, z = c.z + c.nz * o;
        if (!waterAt(x, z) && !deckAt(x, z)) queue.place(x, z, (k, batch) => { const y = heightAt(x, z) + 0.1; batch.ground = y; k.part(pebbleStones[stoneAt(x * 7 + z * 3)], M.pathEdge, [x, y - 0.06, z], [0, x, 0], [0.07, 0.05, 0.06]); }, shadowless);
      }
    }
  }
}

/** Queue the plaza furniture, beach props, solid decoration (bushes, logs, stumps, signposts) and the ground detail. */
function queueDecor(queue, M) {
  const put = (x, z, ry, scale, fn, yOffset = 0, shadow = true) => queue.place(x, z, (k, batch) => {
    const y = groundHeight(x, z) + yOffset;
    batch.ground = y;
    k.push(x, y, z, ry, scale);
    fn(k);
    k.pop();
  }, { shadow });
  // Plaza: flowerbeds in the corners and benches facing the notice board.
  PLAZA_FLOWERBEDS.forEach(([x, z, ry], i) => put(x, z, ry, 1, k => models.prop(k, M, "flowerbed", i), 0.1));
  PLAZA_BENCHES.slice(0, 2).forEach(([x, z, ry], i) => put(x, z, ry, 1, k => models.prop(k, M, "bench", i), 0.1));
  PLAZA_BENCHES.slice(2).forEach(([x, z, ry]) => put(x, z, ry, 1, k => models.prop(k, M, "bench", 1))); // by the pond
  // The beach: umbrellas and towels by the kiosk.
  BEACH_UMBRELLAS.forEach(([x, z], i) => put(x, z, i * 1.3, 1, k => models.prop(k, M, "umbrella", i)));
  [[-32, 86.2, 0.2], [-21.5, 85.6, -0.3]].forEach(([x, z, ry], i) => put(x, z, ry, 1, k => models.prop(k, M, "towel", i)));
  MAP.roadside.forEach(([type, x, z, s, ry], i) => put(x, z, ry, s, k => {
    if (type === "haybale") models.haybale(k, M);
    else if (type === "lamp") models.lampPost(k, M);
    else if (sceneryProps[type]) sceneryProps[type](k, M, i);
    else models.prop(k, M, type, i);
  }, Math.abs(x) < 9 && Math.abs(z) < 9 ? 0.1 : -0.055, type === "fishingHut" || type === "marketStall"));
  for (const [id, kind, x, dy, z] of MAP.facadeDecor) {
    const b = MAP.buildings.find(b => b.id === id);
    queue.place(b.x, b.z, (k, batch) => {
      const y = baseHeight(b);
      batch.ground = y;
      k.push(b.x, y, b.z, b.ry);
      k.push(x, dy, z);
      if (sceneryProps[kind]) sceneryProps[kind](k, M);
      else models.prop(k, M, kind, 0);
      k.pop();
      k.pop();
    }, { shadow: false });
  }
  const board = WORLD.noticeboard;
  queue.place(board.x, board.z, (k, batch) => {
    batch.ground = heightAt(board.x, board.z);
    k.push(board.x, batch.ground, board.z);
    models.boardPapers(k, M);
    k.pop();
  }, { shadow: false });
  // Solid decoration shared with the walk grid (terrain.js decor()).
  decor().forEach(([type, x, z, s, ry], i) => {
    if (type === "bush") put(x, z, ry, s, k => models.bush(k, M, 1, i));
    else if (type === "log") put(x, z, ry, s, k => models.prop(k, M, "log", i), -0.05);
    else if (type === "stump") put(x, z, ry, s, k => models.prop(k, M, "stump", i), -0.03);
    else if (type === "driftwood") put(x, z, ry, s, k => models.driftwood(k, M, i), -0.04);
    else if (type === "signpost") put(x, z, ry, 1, k => models.prop(k, M, "signpost", i));
    else if (type === "haybale") put(x, z, ry, s, k => models.haybale(k, M), -0.08);
    else if (type === "hide") put(x, z, ry, 1, k => models.hide(k, M), -0.05);
    else if (type === "pool") {
      // The water sits level at the rim's highest point; the muddy rim reaches down into the ground on the low side.
      const r = 1.9 * s, h0 = groundHeight(x, z);
      let top = h0;
      for (let a = 0; a < 8; a++) top = Math.max(top, groundHeight(x + Math.cos(a * 0.785) * r, z + Math.sin(a * 0.785) * r));
      put(x, z, ry, 1, k => models.bogPool(k, M, r, i), top - h0 + 0.02);
    }
  });
  queueEdging(queue, M);
  const oaks = trees().filter(t => t[3] === "oak" || t[3] === "oldOak");
  // Ground detail is scattered when a chunk is built (one closure per chunk).
  for (let key = 0; key < NXC * NZC; key++) {
    const { x0, z0 } = chunkBox(key);
    if (x0 + CHUNK <= MAP.bounds.minX || x0 >= MAP.bounds.maxX || z0 + CHUNK <= MAP.bounds.minZ || z0 >= MAP.bounds.maxZ) continue;
    const nearbyOaks = oaks.filter(([x, z]) => x >= x0 - 3 && x <= x0 + CHUNK + 3 && z >= z0 - 3 && z <= z0 + CHUNK + 3);
    queue.place(x0 + CHUNK / 2, z0 + CHUNK / 2, (k, batch) => chunkDetail(key, k, batch, M, nearbyOaks), { shadow: false });
  }
}

// How each building's moving part moves: windmill sails turn, the permit office flag flutters on its pole,
// the inn sign rocks on its bracket. Each pivot's local Z runs along the sail hub or the sign bracket.
const TAU = Math.PI * 2;
const DYNAMIC_MOTION = { windmill: "spin", permitOffice: "flutter", inn: "rock" };
const motionAxis = { flutter: new THREE.Vector3(0, 1, 0), rock: new THREE.Vector3(0, 0, 1) };
const motionTurn = new THREE.Quaternion();

function animateDynamic(object, dt, elapsed, wind) {
  const { motion, rest, phase } = object.userData;
  if (motion === "spin") { object.rotateZ(dt * 0.45 * wind); return; }
  const t = elapsed + phase, gust = Math.min(1.6, 0.5 + 0.5 * wind);
  const angle = motion === "flutter"
    ? gust * (0.22 * Math.sin(t * 2.3) + 0.08 * Math.sin(t * 5.7))
    : gust * 0.07 * Math.sin(t * 1.6);
  object.quaternion.copy(rest).multiply(motionTurn.setFromAxisAngle(motionAxis[motion], angle));
}

/**
 * The static world. Returns { root, farSea, offshoreSea, markers, buoys, chimney, vane, update(frame), info() }.
 * `update({ p, area, dt, elapsed, daylight, wind })` streams chunks around the player, toggles shadows and spins the windmill.
 */
export function buildEnvironment(M) {
  const root = new THREE.Group();
  const world = new THREE.Group();
  root.add(world);
  const water = buildWater(M);
  world.add(water.root);

  // --- Queue everything that stands in the world, per chunk -----------------------------------------
  const queue = new ChunkedBatch(chunkOf);
  trees().forEach(([x, z, s, kind], i) => queue.place(x, z, (k, batch) => {
    const y = groundHeight(x, z) - 0.05 - 0.23 * s * slopeAt(x, z);
    batch.ground = y;
    k.push(x, y, z, i * 1.7);
    if (kind === "alpine") models.alpinePine(k, M, s); else models.tree(k, M, kind, s);
    k.pop();
  }));
  rocks().forEach(([x, z, s], i) => queue.place(x, z, (k, batch) => {
    const y = groundHeight(x, z) - 0.1;
    batch.ground = y;
    k.push(x, y, z);
    models.rock(k, M, s, i);
    k.pop();
  }));
  for (const b of MAP.buildings) queue.place(b.x, b.z, (k, batch, ctx) => {
    if (b.kind === "pier") { buildBuilding(k, M, b); return; }
    const { lo, hi } = groundUnder(b), y = baseHeight(b);
    batch.ground = y;
    if (hi - lo >= 0.2) { // a stone foundation where the ground slopes away
      k.push(b.x, 0, b.z, b.ry ?? 0);
      const bottom = lo - 0.7, top = y + 0.06;
      k.part(G.box(b.w + 0.5, 1, b.d + 0.5), M.stone, [0, (bottom + top) / 2, 0], [0, 0, 0], [1, top - bottom, 1]);
      k.pop();
    }
    k.push(0, y, 0);
    const built = buildBuilding(k, M, b);
    k.pop();
    if (built.dynamic) {
      const object = bakeMeshes(built.dynamic, new Set());
      object.userData.motion = DYNAMIC_MOTION[b.kind] ?? "spin";
      object.userData.rest = object.quaternion.clone();
      object.userData.phase = (b.x * 0.37 + b.z * 0.21) % TAU;
      ctx.dynamic.push(object);
    }
  });
  for (const b of MAP.bridges) queue.place(b.x, b.z, k => bridgeModel(k, M, b));
  for (const [x, z] of WORLD.lamps) queue.place(x, z, (k, batch) => { const y = heightAt(x, z); batch.ground = y; k.push(x, y, z); models.lampPost(k, M); k.pop(); });
  queue.place(WORLD.noticeboard.x, WORLD.noticeboard.z, (k, batch) => { const y = heightAt(WORLD.noticeboard.x, WORLD.noticeboard.z); batch.ground = y; k.push(0, y, 0); models.wallboardFrame(k, M, WORLD.noticeboard); k.pop(); });
  queue.place(0, 0, (k, batch, ctx) => ctx.group.add(plazaMesh()));
  queueDecor(queue, M);

  // --- Chunk streaming ----------------------------------------------------------------------------------
  const chunks = new Map(); // key -> { group, merged, dynamic, box, built }
  const dynamics = []; // { object, chunk } windmill sails and the like
  const boxDistance = (box, x, z) => Math.hypot(Math.max(box.x0 - x, 0, x - box.x1), Math.max(box.z0 - z, 0, z - box.z1));
  for (let key = 0; key < NXC * NZC; key++) chunks.set(key, { key, group: null, merged: null, dynamic: [], box: chunkBox(key), built: false, dist: 0, shadows: null });

  function buildChunk(c) {
    const group = new THREE.Group();
    group.add(terrainChunk(c.key)); // roads and trails are painted into the terrain itself
    let scenery = null;
    if (queue.has(c.key)) {
      scenery = queue.build(c.key, batch => new Kit(batch), { noShadow: [M.grassLight, M.window, M.lampGlass] }); // tufts, ferns, marram, window panes and lamp glass never cast (the wall or lamp behind them does)
      for (const m of scenery.merged.children) m.castShadow = false; // the shadow toggle turns it on near the player
      group.add(scenery.group);
      for (const object of scenery.dynamic) { group.add(object); dynamics.push({ object, chunk: c }); }
    }
    c.group = group; c.merged = scenery?.merged ?? null; c.built = true; c.shadows = false;
    world.add(group);
  }
  function freeChunk(c) {
    world.remove(c.group);
    c.group.traverse(o => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      if (o.userData.own) { o.userData.own.material.dispose(); o.userData.own.mask.dispose(); } // per-chunk road mask
    });
    for (let i = dynamics.length - 1; i >= 0; i--) if (dynamics[i].chunk === c) dynamics.splice(i, 1);
    c.group = c.merged = null; c.built = false;
  }
  let shadowClock = 1e9;

  // --- Fishing-spot markers ------------------------------------------------------------------------
  // (Spots on the boats ride with their deck: scene.js adds those.)
  const markers = INTERACTIONS.filter(i => ["fish", "dock", "trawler", "harpoon", "return", "exit"].includes(i.type) && ["land", "home"].includes(i.area)).map(it => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.75, 24).rotateX(-Math.PI / 2), M.spot);
    m.position.set(it.x, it.area === "land" ? standHeight(it.x, it.z) + 0.12 : 0.22, it.z);
    if (it.area === "land") world.add(m); else root.add(m);
    return m;
  });

  // The deep sea south of the atlas (z > 140, where the boats sail): one big plane of the same swell as the shore sea, drawn only near it.
  const OPEN_SEA = { x: 0, z: 140 + 125, w: 420, d: 250 };
  const offshoreSea = new THREE.Mesh(new THREE.PlaneGeometry(OPEN_SEA.w, OPEN_SEA.d, 168, 100), M.sea);
  offshoreSea.rotation.x = -Math.PI / 2;
  offshoreSea.position.set(OPEN_SEA.x, SEA_Y, OPEN_SEA.z);
  offshoreSea.receiveShadow = true;

  const home = MAP.buildings.find(b => b.id === "home"), homeY = baseHeight(home);
  const frameInfo = { built: 0, visible: 0 };

  function update({ p, area, dt, elapsed, daylight, wind = 1, shadowRange = SHADOW_RANGE }) {
    const overworld = area === "land";
    root.visible = overworld;
    offshoreSea.visible = overworld && p.z > 70;
    if (!overworld) return;
    shadowClock += dt;
    const refreshShadows = shadowClock > 0.5;
    if (refreshShadows) shadowClock = 0;
    let loadedThisFrame = 0, builtNow = 0;
    for (const c of chunks.values()) {
      c.dist = boxDistance(c.box, p.x, p.z);
      if (!c.built && c.dist < LOAD_NOW) { buildChunk(c); builtNow++; }
    }
    if (!builtNow) for (const c of chunks.values()) if (!c.built && c.dist < LOAD_SOON && !loadedThisFrame++) buildChunk(c);
    let visible = 0;
    for (const c of chunks.values()) {
      if (!c.built) continue;
      if (c.dist > UNLOAD) { freeChunk(c); continue; }
      c.group.visible = c.dist < LOAD_SOON + 16;
      if (c.group.visible) visible++;
      if (c.merged && (refreshShadows || c.shadows === false)) {
        const near = c.dist < shadowRange;
        if (near !== c.shadows) { c.shadows = near; for (const m of c.merged.children) m.castShadow = near && !m.userData.noShadow; }
      }
    }
    frameInfo.visible = visible;
    water.update(elapsed, daylight, p);
    for (const { object } of dynamics) animateDynamic(object, dt, elapsed, wind);
  }

  return {
    root, offshoreSea, farSea: water.farSea, markers, buoys: [],
    chimney: new THREE.Vector3(home.x - 2.56, homeY + 6.55, home.z - 1.02), // smoke rises from the home's chimney
    vane: new THREE.Vector3(home.x, homeY + 6.1, home.z),
    update,
    /** Chunk stats for tests. */
    info: () => ({ built: [...chunks.values()].filter(c => c.built).length, visible: frameInfo.visible }),
    chunks,
  };
}

/**
 * The home interior: a cosy room far from the map. The camera looks in from the south-east, so the
 * north (back) and west walls are full height and the east/front walls are low sills.
 */
export function buildHome(M) {
  const root = new THREE.Group();
  const batch = new Batch();
  const k = new Kit(batch);
  const h = WORLD.home, W = h.maxX - h.minX, D = h.maxZ - h.minZ, WH = 3.2;
  const std = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, flatShading: true });
  const wallpaper = std("#e3c9a0"), wainscot = std("#647b65"), rugA = std("#53736c"), rugB = std("#d7ad77");
  const quilt = std("#76918a"), quiltB = std("#ecddbf"), brass = std("#cfab63"), felt = std("#294744");
  const clay = std("#ab6c53"), pottery = std("#7e9892"), linen = std("#e4cda2");
  const fire = new THREE.MeshStandardMaterial({ color: "#ffb347", emissive: "#ff7a1a", emissiveIntensity: 1.6, roughness: 1 });
  k.push(h.cx, 0, h.cz);
  // Dark void around the room so the outside world never shows.
  k.part(G.box(90, 0.2, 90), std("#2a1d14"), [0, -0.2, 0]);
  // Plank floor
  for (let row = 0; row < 12; row++) {
    const z = -D / 2 + (row + 0.5) * D / 12;
    const seam = ((row * 7) % 9 - 4) * 0.31;
    const edges = [-W / 2, seam - W * 0.25, seam + W * 0.20, W / 2];
    for (let j = 0; j < edges.length - 1; j++) {
      const left = edges[j], right = edges[j + 1];
      k.part(G.box(right - left - 0.022, 0.12, D / 12 - 0.024), (row + j * 2) % 5 > 1 ? M.plank : M.plankDark,
        [(left + right) / 2, 0, z]);
    }
  }
  // Back (north) and west walls: wallpaper over wood panelling, beams on top
  k.part(G.box(W + 0.4, WH, 0.3), wallpaper, [0, WH / 2, -D / 2 - 0.15]);
  k.part(G.box(0.3, WH, D + 0.3), wallpaper, [-W / 2 - 0.15, WH / 2, 0]);
  k.part(G.box(W + 0.4, 0.9, 0.34), wainscot, [0, 0.45, -D / 2 - 0.13]);
  k.part(G.box(0.34, 0.9, D + 0.3), wainscot, [-W / 2 - 0.13, 0.45, 0]);
  k.part(G.box(W + 0.5, 0.22, 0.4), M.woodDark, [0, WH, -D / 2 - 0.1]);
  k.part(G.box(0.4, 0.22, D + 0.4), M.woodDark, [-W / 2 - 0.1, WH, 0]);
  for (const x of [-W / 2 + 0.1, 0.45, W / 2]) k.part(G.box(0.22, WH, 0.22), M.woodDark, [x, WH / 2, -D / 2 + 0.02]);
  k.part(G.box(W + 0.35, 0.12, 0.4), M.wood, [0, 0.92, -D / 2 - 0.11]);
  k.part(G.box(0.4, 0.12, D + 0.28), M.wood, [-W / 2 - 0.11, 0.92, 0]);
  for (let x = -W / 2 + 0.35; x < W / 2; x += 0.58) {
    k.part(G.box(0.055, 0.78, 0.045), M.woodDark, [x, 0.43, -D / 2 + 0.057]);
  }
  for (let z = -D / 2 + 0.28; z < D / 2; z += 0.58) {
    k.part(G.box(0.045, 0.78, 0.05), M.woodDark, [-W / 2 + 0.061, 0.43, z]);
  }
  // Two shelves fit between the framed collections, above the room's walkable aisle.
  k.push(0.08, 0, -D / 2 + 0.05);
  for (const y of [1.32, 2.12]) {
    k.part(G.box(0.85, 0.075, 0.24), M.wood, [0, y, 0.13]);
    for (const x of [-0.29, 0.29]) k.part(G.box(0.065, 0.19, 0.12), M.woodDark, [x, y - 0.125, 0.075]);
  }
  for (let i = 0; i < 5; i++) {
    const height = 0.17 + (i % 3) * 0.035;
    k.part(G.box(0.084, height, 0.15), [felt, clay, linen][i % 3],
      [-0.27 + i * 0.116, 1.36 + height / 2, 0.15], [0, 0, i === 4 ? -0.19 : 0]);
  }
  for (const [x, width, height, material] of [[-0.18, 0.097, 0.21, pottery], [0.17, 0.12, 0.165, clay]]) {
    k.part(G.cyl(width * 0.74, width, height, 7), material, [x, 2.16 + height / 2, 0.16]);
    k.part(G.cyl(width * 0.77, width * 0.77, 0.034, 7), linen, [x, 2.17 + height, 0.16]);
  }
  k.pop();
  // Low east and front walls (sills), with the door gap in front
  k.part(G.box(0.3, 0.55, D + 0.3), wainscot, [W / 2 + 0.15, 0.27, 0]);
  for (const s of [-1, 1]) k.part(G.box(W / 2 - 0.9, 0.55, 0.3), wainscot, [s * (W / 4 + 0.45), 0.27, D / 2 + 0.15]);
  for (const s of [-1, 1]) k.part(G.box(0.2, 2.3, 0.3), M.woodDark, [s * 0.9, 1.15, D / 2 + 0.15]);
  k.part(G.box(1.6, 0.05, 0.9), M.stoneLight, [0, 0.07, D / 2 - 0.35]); // door mat stone
  k.part(G.box(1.2, 0.03, 0.7), std("#8c6c40"), [0, 0.1, D / 2 - 0.4]);
  // West wall window
  k.push(-W / 2 + 0.02, 1.8, 2.6, Math.PI / 2);
  k.part(G.box(1.5, 1.2, 0.1), M.white, [0, 0, 0]);
  k.part(G.box(1.3, 1.0, 0.06), M.window, [0, 0, 0.05]);
  k.part(G.box(0.06, 1.0, 0.08), M.white, [0, 0, 0.08]);
  k.part(G.box(1.3, 0.06, 0.08), M.white, [0, 0, 0.08]);
  k.part(G.box(1.65, 0.1, 0.23), M.woodLight, [0, -0.62, 0.08]);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) k.part(G.box(0.079, 0.68 + (i % 3) * 0.04, 0.105), i % 2 ? quiltB : linen,
      [side * (0.50 + i * 0.071), 0.18, 0.15 + i % 2 * 0.018], [0, 0, side * 0.06]);
    k.part(G.box(0.35, 0.03, 0.13), rugB, [side * 0.64, -0.055, 0.20]);
  }
  k.part(G.box(1.81, 0.062, 0.12), M.woodLight, [0, 0.67, 0.14]);
  k.pop();
  // The wall mirror between the window and the fireplace: an oval in a wooden frame with a little brass hook. Interact to change your look.
  const glass = new THREE.MeshStandardMaterial({ color: "#cfe6e4", roughness: 0.18, metalness: 0.35, emissive: "#9cc4c6", emissiveIntensity: 0.28 });
  k.push(-W / 2 + 0.02, 1.55, 1.22, Math.PI / 2);
  k.part(G.cyl(0.52, 0.52, 0.1, 20), M.woodDark, [0, 0, 0.05], [Math.PI / 2, 0, 0], [0.8, 1, 1.32]);
  k.part(G.cyl(0.45, 0.45, 0.1, 20), glass, [0, 0, 0.085], [Math.PI / 2, 0, 0], [0.8, 1, 1.32]);
  k.part(G.box(0.16, 0.12, 0.1), brass, [0, 0.74, 0.07]);
  k.part(G.box(0.34, 0.06, 0.16), M.wood, [0, -0.78, 0.1]); // a little shelf with a comb
  k.part(G.box(0.2, 0.025, 0.05), brass, [0.03, -0.735, 0.1]);
  k.pop();
  // Fireplace on the west wall
  k.push(-W / 2 + 0.55, 0, -0.4);
  k.part(G.box(1.0, 1.5, 2.2), M.stoneDark, [0, 0.75, 0]);
  for (const z of [-0.88, 0.88]) {
    for (let course = 0; course < 4; course++) {
      k.part(G.box(0.13, 0.32, 0.36), course % 3 ? M.stone : M.stoneLight, [0.47, 0.23 + course * 0.34, z],
        [0, 0.035 * (course % 2 ? 1 : -1), 0]);
    }
  }
  k.part(G.box(0.15, 0.23, 1.43), M.stoneLight, [0.48, 1.10, 0]);
  k.part(G.box(0.7, 3.0, 1.2), M.stoneDark, [-0.2, 1.5, 0]);
  k.part(G.box(1.2, 0.16, 2.4), M.woodDark, [0.05, 1.55, 0]);
  k.part(G.box(0.2, 0.8, 1.3), std("#2a1f18"), [0.42, 0.55, 0]);
  for (let i = 0; i < 3; i++) k.part(G.cyl(0.09, 0.09, 0.9, 6), M.trunk, [0.45, 0.25 + i * 0.08, -0.25 + i * 0.25], [Math.PI / 2, 0.5 * i, 0]);
  k.part(G.cone(0.28, 0.55, 5), fire, [0.48, 0.55, 0]);
  k.part(G.cone(0.18, 0.4, 5), fire, [0.5, 0.5, 0.25]);
  k.part(G.box(0.2, 0.25, 0.2), M.red, [0.1, 1.76, -0.7]); // mantel jar
  k.part(G.box(0.14, 0.4, 0.14), M.lampGlass, [0.1, 1.83, 0.7]); // candle
  k.pop();
  // Woven runner leaves a clear aisle between the door and display wall.
  k.part(G.box(3.55, 0.035, 5.45), rugA, [0.2, 0.08, 0.32]);
  for (const x of [-1.4, 1.8]) k.part(G.box(0.06, 0.01, 5.22), rugB, [x, 0.1, 0.32]);
  for (const z of [-2.26, 2.9]) {
    k.part(G.box(3.24, 0.01, 0.07), rugB, [0.2, 0.1, z]);
    for (let i = 0; i < 17; i++) k.part(G.box(0.045, 0.017, 0.2), rugB, [-1.36 + i * 0.195, 0.079, z + Math.sign(z) * 0.17]);
  }
  for (const z of [-1.1, 0.32, 1.74]) {
    k.part(G.box(0.74, 0.012, 0.74), rugB, [0.2, 0.10, z], [0, Math.PI / 4, 0]);
    k.part(G.box(0.47, 0.014, 0.47), rugA, [0.2, 0.11, z], [0, Math.PI / 4, 0]);
    for (const side of [-1, 1]) {
      k.part(G.box(0.26, 0.011, 0.12), quilt, [0.2 + side * 0.47, 0.102, z], [0, side * Math.PI / 4, 0]);
      k.part(G.box(0.12, 0.011, 0.12), linen, [0.2 + side * 0.69, 0.103, z], [0, Math.PI / 4, 0]);
    }
  }
  k.push(-3.2, 0, 2.2);
  k.part(G.cyl(0.75, 0.75, 0.1, 12), M.woodLight, [0, 0.85, 0]);
  k.part(G.cyl(0.1, 0.16, 0.8, 8), M.woodDark, [0, 0.42, 0]);
  k.part(G.cyl(0.14, 0.18, 0.2, 8), M.terracotta, [0.15, 1.0, 0]);
  k.part(G.ico(0.18, 0), M.leafStill, [0.15, 1.2, 0]);
  k.part(G.cyl(0.11, 0.086, 0.13, 8), pottery, [-0.22, 0.965, 0.19]);
  k.part(G.torus(0.058, 0.018, 4, 9), pottery, [-0.103, 0.972, 0.19]);
  k.part(G.cyl(0.084, 0.084, 0.008, 8), M.woodDark, [-0.22, 1.027, 0.19]);
  k.part(G.box(0.32, 0.043, 0.23), clay, [0.19, 0.929, 0.3], [0, 0.19, 0]);
  k.part(G.box(0.29, 0.025, 0.19), linen, [0.19, 0.95, 0.3], [0, 0.19, 0]);
  for (const [x, z] of [[1.0, 0.1], [-0.9, 0.3]]) { k.part(G.cyl(0.28, 0.24, 0.08, 10), M.wood, [x, 0.5, z]); k.part(G.cyl(0.05, 0.05, 0.46, 5), M.woodDark, [x, 0.23, z]); }
  k.pop();
  k.push(4.3, 0, 2.8);
  k.part(G.box(1.9, 0.5, 2.8), M.wood, [0, 0.3, 0]);
  k.part(G.box(1.8, 0.2, 2.7), quiltB, [0, 0.62, 0]);
  k.part(G.box(1.85, 0.12, 1.8), quilt, [0, 0.74, 0.45]);
  for (let row = 0; row < 5; row++) for (let col = 0; col < 5; col++) {
    const material = [quiltB, quilt, pottery, linen, clay][(row * 2 + col * 3 + 1) % 5];
    k.part(G.box(0.336, 0.018, 0.328), material, [-0.7 + col * 0.35, 0.802, -0.23 + row * 0.345]);
  }
  k.part(G.box(1.84, 0.11, 0.055), pottery, [0, 0.759, 1.33]);
  k.part(G.box(1.1, 0.2, 0.55), M.white, [0, 0.78, -1.0]);
  k.part(G.box(2.0, 1.1, 0.14), M.woodDark, [0, 0.6, -1.45]);
  k.pop();
  for (const [x, z] of [[-5.2, 3.6], [5.3, -3.6]]) {
    k.part(G.cyl(0.3, 0.24, 0.5, 8), M.terracotta, [x, 0.3, z]);
    for (let i = 0; i < 5; i++) k.part(G.ico(0.28, 0), M.leafStill, [x + Math.cos(i * 1.3) * 0.18, 0.75 + i * 0.1, z + Math.sin(i * 1.3) * 0.18]);
  }
  // Framed field guide and the three felt-backed fish mounts.
  k.part(G.box(4.8, 2.7, 0.14), M.woodDark, [-2.6, 1.95, -D / 2 + 0.06]);
  k.part(G.box(4.64, 2.56, 0.065), brass, [-2.6, 1.95, -D / 2 + 0.112]);
  k.part(G.box(4.6, 1.72, 0.13), M.woodDark, [3.2, 1.93, -D / 2 + 0.065]);
  k.part(G.box(4.42, 1.54, 0.1), felt, [3.2, 1.93, -D / 2 + 0.13]);
  k.part(G.box(4.72, 0.11, 0.29), M.wood, [3.2, 1.1, -D / 2 + 0.14]);
  for (const x of [1.8, 3.2, 4.6]) {
    k.part(G.cyl(0.62, 0.62, 0.08, 12), M.wood, [x, 2.04, -D / 2 + 0.195], [Math.PI / 2, 0, 0], [1.02, 1, 0.7]);
    k.part(G.box(0.46, 0.13, 0.035), brass, [x, 1.44, -D / 2 + 0.2]);
  }

  // Open cabinet on the west wall, with cubbies for the nine keepsakes (4 on the upper shelf, 5 on the ledge).
  k.push(-W / 2 + 0.06, 0, -2.95, Math.PI / 2);
  k.part(G.box(2.84, 1.64, 0.12), M.woodDark, [0, 1.78, 0]);
  k.part(G.box(2.7, 1.48, 0.08), felt, [0, 1.78, 0.08]);
  // The lower ledge projects forward so both rows can be seen from above.
  k.part(G.box(2.86, 0.12, 0.96), M.wood, [0, 1.02, 0.49]);
  k.part(G.box(2.86, 0.1, 0.52), M.wood, [0, 1.65, 0.28]);
  k.part(G.box(2.86, 0.08, 0.14), brass, [0, 2.58, 0.05]);
  for (const x of [-1.38, 1.38]) k.part(G.box(0.1, 1.56, 0.17), M.wood, [x, 1.8, 0.09]);
  k.pop();
  k.pop();
  root.add(batch.build({ noShadow: [M.plank, M.plankDark], bake: true }));

  // The cellar hatch in the floor east of the runner: nailed shut under crossed boards until the cellar is dug, then open with a
  // propped lid, a ladder and a warm glow from below. Two small static batches (a few merged meshes), toggled by setCellar.
  const iron = std("#3b3633"), pit = std("#120c08");
  const glow = new THREE.MeshStandardMaterial({ color: "#7a4a1c", emissive: "#ffa040", emissiveIntensity: 0.85, roughness: 1 });
  const glowCore = new THREE.MeshStandardMaterial({ color: "#a86a28", emissive: "#ffc060", emissiveIntensity: 1.1, roughness: 1 });
  const hatchBatch = build => {
    const hb = new Batch(), hk = new Kit(hb);
    hk.push(h.cx + 3.3, 0.06, h.cz - 0.4);
    build(hk);
    hk.pop();
    return hb.build({ castShadow: false });
  };
  const hatchClosed = hatchBatch(hk => {
    hk.part(G.box(1.46, 0.05, 1.46), M.woodDark, [0, 0.02, 0]); // frame
    for (const [i, x] of [-0.42, 0, 0.42].entries()) hk.part(G.box(0.4, 0.06, 1.28), i % 2 ? M.woodLight : M.wood, [x, 0.06, 0]);
    for (const z of [-0.36, 0.36]) hk.part(G.box(1.28, 0.025, 0.1), iron, [0, 0.1, z]);
    hk.part(G.cyl(0.08, 0.08, 0.03, 8), iron, [0, 0.1, 0.62]); // ring plate
    hk.part(G.torus(0.14, 0.025, 5, 14), brass, [0, 0.13, 0.62], [Math.PI / 2 - 0.25, 0, 0]);
    for (const sign of [-1, 1]) { // two boards nailed crosswise
      hk.push(0, 0.13, -0.08, sign * 0.62);
      hk.part(G.box(2.05, 0.05, 0.22), sign > 0 ? M.woodDark : M.trunk, [0, 0, 0]);
      for (const x of [-0.82, -0.3, 0.3, 0.82]) hk.part(G.cyl(0.034, 0.034, 0.03, 6), brass, [x, 0.04, 0]);
      hk.pop();
    }
  });
  const hatchOpen = hatchBatch(hk => {
    hk.part(G.box(1.46, 0.05, 1.46), M.woodDark, [0, 0.02, 0]); // frame
    hk.part(G.box(1.12, 0.06, 1.12), pit, [0, 0.05, 0]);
    hk.part(G.box(0.96, 0.02, 0.96), glow, [0, 0.085, 0]);
    hk.part(G.box(0.6, 0.02, 0.6), glowCore, [0, 0.1, 0]);
    for (const x of [-0.24, 0.24]) hk.part(G.box(0.07, 1.0, 0.07), M.wood, [x, 0.38, 0.42], [0.1, 0, 0]); // ladder rails reaching out of the hole
    for (const y of [0.12, 0.34, 0.56]) hk.part(G.box(0.5, 0.05, 0.05), M.woodLight, [0, y, 0.42 - y * 0.1]);
    hk.push(0, 0.1, -0.66, 0, 1, -1.78); // the lid, hinged at the back and leaning open
    for (const [i, x] of [-0.42, 0, 0.42].entries()) hk.part(G.box(0.4, 0.06, 1.28), i % 2 ? M.woodLight : M.wood, [x, 0.03, 0.64]);
    for (const z of [0.3, 0.98]) hk.part(G.box(1.28, 0.025, 0.1), iron, [0, 0.075, z]);
    hk.part(G.torus(0.14, 0.025, 5, 14), brass, [0, 0.1, 0.64], [Math.PI / 2 - 0.25, 0, 0]);
    hk.pop();
    hk.part(G.box(0.34, 0.025, 0.1), iron, [-0.4, 0.07, -0.68]); // hinges
    hk.part(G.box(0.34, 0.025, 0.1), iron, [0.4, 0.07, -0.68]);
  });
  root.add(hatchClosed, hatchOpen);

  function label(text, x, y, z, turn = 0) {
    const map = createSignTexture([[text, 70]], { width: 640, height: 128, bg: "#35534d", fg: "#fff1d2", border: "#a7814e" });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 0.47), new THREE.MeshStandardMaterial({ map, transparent: true }));
    sign.position.set(h.cx + x, y, h.cz + z);
    sign.rotation.y = turn;
    root.add(sign);
  }
  label("Mounted catches", 3.2, 0.87, -4.25);
  label("Keepsakes", -5.86, 2.45, -2.95, Math.PI / 2);
  label("Hunting records", -4.87, 1.54, -0.4, Math.PI / 2);

  const fireLight = new THREE.PointLight("#ffa050", 8, 9, 1.4);
  fireLight.position.set(h.cx - W / 2 + 1.3, 1.1, h.cz - 0.4);
  root.add(fireLight);
  return {
    root, fireLight, fire, hatchClosed, hatchOpen,
    boardPos: new THREE.Vector3(h.cx - 2.6, 1.95, h.minZ + 0.153),
    trophySlots: [0, 1, 2].map(i => new THREE.Vector3(h.cx + 1.8 + i * 1.4, 2.04, h.minZ + 0.32)),
  };
}
