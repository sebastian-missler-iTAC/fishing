// Builds the static world of the open map: chunked terrain (js/render/terrainChunks.js), water (waterBodies.js) and
// every tree, rock, building, bridge and prop merged per 32 x 32 chunk. Chunks are built when the player gets near,
// cull individually, and only the nearby ones cast shadows. Pure view code: it reads MAP and terrain.js, never state.
import * as THREE from "three";
import { MAP } from "../game/map.js";
import { WORLD, INTERACTIONS } from "../game/world.js";
import { heightAt, standHeight, waterAt, trees, rocks, roadEdgeAt, bridgeHeightAt, regionAt, slopeAt } from "../game/terrain.js";
import { G, Kit, Batch, ChunkedBatch, bakeMeshes } from "./kit.js";
import * as models from "./models.js";
import { buildBuilding } from "./models/buildings.js";
import { NXC, NZC, chunkOf, chunkBox, terrainChunk, roadChunk } from "./terrainChunks.js";
import { buildWater, SEA_Y } from "./waterBodies.js";
import { createCobbleTexture } from "./textures.js";

export { SEA_Y };
const POND = MAP.water.find(w => w.id === "villagePond");
export const LAKE_Y = POND.surfaceY + 0.02; // the Village Pond (other lakes and rivers take their height from waterAt)

const LOAD_NOW = 38; // chunks this close are built before the frame is drawn
const LOAD_SOON = 78; // chunks this close are built one per frame
const UNLOAD = 190; // farther chunks are freed again (mobile memory)
const SHADOW_RANGE = 34; // only chunks this close to the player cast shadows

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

/** Queue the flowers, reeds, bushes, benches and beach props. Deterministic. */
function queueDecor(queue, M) {
  const rng = mulberry(0xf10e5);
  const put = (x, z, ry, scale, fn, yOffset = 0, sinks = 0) => queue.place(x, z, (k, batch) => {
    const y = Math.max(heightAt(x, z), sinks) + yOffset;
    batch.ground = y;
    k.push(x, y, z, ry, scale);
    fn(k);
    k.pop();
  });
  const freeSpot = (x, z, margin = 2) => !waterAt(x, z) && roadEdgeAt(x, z) > 1.2 && slopeAt(x, z) < 0.35
    && !waterAt(x + 1.2, z) && !waterAt(x - 1.2, z) && !waterAt(x, z + 1.2) && !waterAt(x, z - 1.2)
    && !MAP.buildings.some(b => Math.hypot(x - b.x, z - b.z) < Math.hypot(b.w, b.d) / 2 + margin);
  // Plaza: flowerbeds in the corners and benches facing the notice board.
  [[-3.6, -7.4, 0], [3.6, -7.4, 0], [-3.6, 7.4, Math.PI], [3.6, 7.4, Math.PI]].forEach(([x, z, ry], i) => put(x, z, ry, 1, k => models.prop(k, M, "flowerbed", i), 0.1));
  [[-7.6, 2.5, Math.PI / 2], [7.6, -2.5, -Math.PI / 2]].forEach(([x, z, ry], i) => put(x, z, ry, 1, k => models.prop(k, M, "bench", i), 0.1));
  put(-27.8, 15.4, Math.PI * 0.85, 1, k => models.prop(k, M, "bench", 1)); // by the pond
  // Reeds around the ponds and lakes, lily pads on the open water.
  for (const w of MAP.water.filter(w => w.poly && w.kind !== "sea")) {
    const cx = w.poly.reduce((s, p) => s + p[0], 0) / w.poly.length, cz = w.poly.reduce((s, p) => s + p[1], 0) / w.poly.length;
    w.poly.forEach(([x, z], i) => {
      if (i % 2) return;
      const d = Math.hypot(x - cx, z - cz) || 1, rx = x + ((x - cx) / d) * 0.5, rz = z + ((z - cz) / d) * 0.5;
      put(rx, rz, i, 1, k => models.reeds(k, M, i), 0, w.surfaceY - 0.18);
    });
    const pads = w.kind === "pond" ? 5 : w.kind === "lake" ? 6 : 0;
    for (let i = 0; i < pads; i++) {
      const a = i * 2.4, r = 0.35 + (i % 3) * 0.1, x = cx + Math.cos(a) * r * 8, z = cz + Math.sin(a) * r * 6;
      if (waterAt(x, z)?.id !== w.id) continue;
      queue.place(x, z, k => { k.push(x, w.surfaceY - 0.03, z); models.lilyPad(k, M, i); k.pop(); });
    }
  }
  // Wildflowers and tufts of grass in the meadows and the village; bushes at the edge of the woods.
  const flowers = [M.pink, M.petalYellow, M.lilac, M.petalWhite, M.red];
  for (let n = 0, made = 0; n < 4000 && made < 130; n++) {
    const x = -110 + rng() * 270, z = -60 + rng() * 160, biome = regionAt(x, z).biome;
    if ((biome !== "village" && biome !== "meadow") || !freeSpot(x, z, 2.5)) continue;
    made++;
    put(x, z, 0, 1, k => { for (let j = 0; j < 5; j++) models.flower(k, M, Math.cos(j * 1.9) * 0.45, Math.sin(j * 1.9) * 0.45, flowers[(made + j) % 5], 0.3 + (j % 3) * 0.06); });
  }
  for (let n = 0, made = 0; n < 6000 && made < 320; n++) {
    const x = -150 + rng() * 300, z = -240 + rng() * 330, biome = regionAt(x, z).biome;
    if (!["village", "meadow", "forest", "beach"].includes(biome) || (biome === "beach" && rng() < 0.6) || !freeSpot(x, z, 1.5)) continue;
    made++;
    put(x, z, 0, 1, k => models.grassTuft(k, M, 0, 0, made));
  }
  trees().forEach(([x, z, s, kind], i) => {
    if (i % 12 !== 0 || kind === "pine") return;
    const bx = x + Math.cos(i) * 1.7, bz = z + Math.sin(i) * 1.7;
    if (freeSpot(bx, bz, 1)) put(bx, bz, i, 0.9 + (i % 3) * 0.12, k => models.bush(k, M, 1, i));
  });
  // The beach: umbrellas by the kiosk, driftwood logs and shells on the sand.
  [[-33, 84.4], [-23.5, 83.6], [-19, 86.2]].forEach(([x, z], i) => put(x, z, i * 1.3, 1, k => models.prop(k, M, "umbrella", i)));
  for (let n = 0, made = 0; n < 800 && made < 14; n++) {
    const x = -150 + rng() * 300, z = 66 + rng() * 22;
    if (regionAt(x, z).biome !== "beach" || !freeSpot(x, z, 3) || heightAt(x, z) < 0.2) continue;
    made++;
    put(x, z, rng() * 6, 0.8 + rng() * 0.4, k => models.prop(k, M, made % 3 ? "log" : "shell", made));
  }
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
    const y = heightAt(x, z) - 0.05;
    batch.ground = y;
    k.push(x, y, z, i * 1.7);
    models.tree(k, M, kind, s);
    k.pop();
  }));
  rocks().forEach(([x, z, s], i) => queue.place(x, z, (k, batch) => {
    const y = heightAt(x, z) - 0.1;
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
    if (built.dynamic) ctx.dynamic.push(bakeMeshes(built.dynamic, new Set(), { see: true }));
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
    const ground = terrainChunk(c.key), roads = roadChunk(c.key);
    group.add(ground);
    if (roads) group.add(roads);
    let scenery = null;
    if (queue.has(c.key)) {
      scenery = queue.build(c.key, batch => new Kit(batch));
      for (const m of scenery.merged.children) m.castShadow = false; // the shadow toggle turns it on near the player
      group.add(scenery.group);
      for (const object of scenery.dynamic) { group.add(object); dynamics.push({ object, chunk: c }); }
    }
    c.group = group; c.merged = scenery?.merged ?? null; c.built = true; c.shadows = false;
    world.add(group);
  }
  function freeChunk(c) {
    world.remove(c.group);
    c.group.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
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

  // The open sea of the offshore room (far outside the map) lives apart from the overworld so rooms can hide it.
  const off = WORLD.offshore;
  const offshoreSea = new THREE.Mesh(new THREE.PlaneGeometry(220, 160, 110, 80), M.sea);
  offshoreSea.rotation.x = -Math.PI / 2;
  offshoreSea.position.set(off.cx, SEA_Y, off.cz);
  offshoreSea.receiveShadow = true;

  const home = MAP.buildings.find(b => b.id === "home"), homeY = baseHeight(home);
  const frameInfo = { built: 0, visible: 0 };

  function update({ p, area, dt, elapsed, daylight, wind = 1 }) {
    const overworld = area === "land";
    root.visible = overworld;
    offshoreSea.visible = area === "offshore";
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
        const near = c.dist < SHADOW_RANGE;
        if (near !== c.shadows) { c.shadows = near; for (const m of c.merged.children) m.castShadow = near; }
      }
    }
    frameInfo.visible = visible;
    water.update(elapsed, daylight, p);
    for (const d of dynamics) d.object.rotateZ(dt * 0.45 * wind); // windmill sails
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
  const wallpaper = std("#e9d4b0"), wainscot = std("#b98a58"), rugA = std("#b8564a"), rugB = std("#e8c070"), quilt = std("#6f9fc4"), quiltB = std("#f2e6cc");
  const fire = new THREE.MeshStandardMaterial({ color: "#ffb347", emissive: "#ff7a1a", emissiveIntensity: 1.6, roughness: 1 });
  k.push(h.cx, 0, h.cz);
  // Dark void around the room so the outside world never shows.
  k.part(G.box(90, 0.2, 90), std("#2a1d14"), [0, -0.2, 0]);
  // Plank floor
  for (let i = 0; i < 12; i++) k.part(G.box(W, 0.12, D / 12 - 0.03), i % 2 ? M.plank : M.plankDark, [0, 0.0, -D / 2 + (i + 0.5) * (D / 12)]);
  // Back (north) and west walls: wallpaper over wood panelling, beams on top
  k.part(G.box(W + 0.4, WH, 0.3), wallpaper, [0, WH / 2, -D / 2 - 0.15]);
  k.part(G.box(0.3, WH, D + 0.3), wallpaper, [-W / 2 - 0.15, WH / 2, 0]);
  k.part(G.box(W + 0.4, 0.9, 0.34), wainscot, [0, 0.45, -D / 2 - 0.13]);
  k.part(G.box(0.34, 0.9, D + 0.3), wainscot, [-W / 2 - 0.13, 0.45, 0]);
  k.part(G.box(W + 0.5, 0.22, 0.4), M.woodDark, [0, WH, -D / 2 - 0.1]);
  k.part(G.box(0.4, 0.22, D + 0.4), M.woodDark, [-W / 2 - 0.1, WH, 0]);
  for (const x of [-W / 2 + 0.1, 0.45, W / 2]) k.part(G.box(0.22, WH, 0.22), M.woodDark, [x, WH / 2, -D / 2 + 0.02]);
  // Low east and front walls (sills), with the door gap in front
  k.part(G.box(0.3, 0.55, D + 0.3), wainscot, [W / 2 + 0.15, 0.27, 0]);
  for (const s of [-1, 1]) k.part(G.box(W / 2 - 0.9, 0.55, 0.3), wainscot, [s * (W / 4 + 0.45), 0.27, D / 2 + 0.15]);
  for (const s of [-1, 1]) k.part(G.box(0.2, 2.3, 0.3), M.woodDark, [s * 0.9, 1.15, D / 2 + 0.15]);
  k.part(G.box(1.6, 0.05, 0.9), M.stoneLight, [0, 0.07, D / 2 - 0.35]); // door mat stone
  k.part(G.box(1.2, 0.03, 0.7), std("#8c6c40"), [0, 0.1, D / 2 - 0.4]);
  // West wall window (warm daylight) and a cushioned bench under it
  k.push(-W / 2 + 0.02, 1.8, 2.6, Math.PI / 2);
  k.part(G.box(1.5, 1.2, 0.1), M.white, [0, 0, 0]);
  k.part(G.box(1.3, 1.0, 0.06), M.window, [0, 0, 0.05]);
  k.part(G.box(0.06, 1.0, 0.08), M.white, [0, 0, 0.08]);
  k.pop();
  // Fireplace on the west wall
  k.push(-W / 2 + 0.55, 0, -0.4);
  k.part(G.box(1.0, 1.5, 2.2), M.stone, [0, 0.75, 0]);
  k.part(G.box(0.7, 3.0, 1.2), M.stoneDark, [-0.2, 1.5, 0]);
  k.part(G.box(1.2, 0.16, 2.4), M.woodDark, [0.05, 1.55, 0]);
  k.part(G.box(0.2, 0.8, 1.3), std("#2a1f18"), [0.42, 0.55, 0]);
  for (let i = 0; i < 3; i++) k.part(G.cyl(0.09, 0.09, 0.9, 6), M.trunk, [0.45, 0.25 + i * 0.08, -0.25 + i * 0.25], [Math.PI / 2, 0.5 * i, 0]);
  k.part(G.cone(0.28, 0.55, 5), fire, [0.48, 0.55, 0]);
  k.part(G.cone(0.18, 0.4, 5), fire, [0.5, 0.5, 0.25]);
  k.part(G.box(0.2, 0.25, 0.2), M.red, [0.1, 1.76, -0.7]); // mantel jar
  k.part(G.box(0.14, 0.4, 0.14), M.lampGlass, [0.1, 1.83, 0.7]); // candle
  k.pop();
  // Round rug, table with stools, bed, plants, lamp
  k.part(G.cyl(2.3, 2.3, 0.04, 20), rugA, [0.2, 0.08, 0.3]);
  k.part(G.cyl(1.7, 1.7, 0.05, 20), rugB, [0.2, 0.09, 0.3]);
  k.part(G.cyl(1.1, 1.1, 0.06, 20), rugA, [0.2, 0.1, 0.3]);
  k.push(-3.2, 0, 2.2);
  k.part(G.cyl(0.75, 0.75, 0.1, 12), M.woodLight, [0, 0.85, 0]);
  k.part(G.cyl(0.1, 0.16, 0.8, 8), M.woodDark, [0, 0.42, 0]);
  k.part(G.cyl(0.14, 0.18, 0.2, 8), M.terracotta, [0.15, 1.0, 0]);
  k.part(G.ico(0.18, 0), M.leafStill, [0.15, 1.2, 0]);
  for (const [x, z] of [[1.0, 0.1], [-0.9, 0.3]]) { k.part(G.cyl(0.28, 0.24, 0.08, 10), M.wood, [x, 0.5, z]); k.part(G.cyl(0.05, 0.05, 0.46, 5), M.woodDark, [x, 0.23, z]); }
  k.pop();
  k.push(4.3, 0, 2.8);
  k.part(G.box(1.9, 0.5, 2.8), M.wood, [0, 0.3, 0]);
  k.part(G.box(1.8, 0.2, 2.7), quiltB, [0, 0.62, 0]);
  k.part(G.box(1.85, 0.12, 1.8), quilt, [0, 0.74, 0.45]);
  k.part(G.box(1.1, 0.2, 0.55), M.white, [0, 0.78, -1.0]);
  k.part(G.box(2.0, 1.1, 0.14), M.woodDark, [0, 0.6, -1.45]);
  k.pop();
  for (const [x, z] of [[-5.2, 3.6], [5.3, -3.6]]) {
    k.part(G.cyl(0.3, 0.24, 0.5, 8), M.terracotta, [x, 0.3, z]);
    for (let i = 0; i < 5; i++) k.part(G.ico(0.28, 0), M.leafStill, [x + Math.cos(i * 1.3) * 0.18, 0.75 + i * 0.1, z + Math.sin(i * 1.3) * 0.18]);
  }
  // Collection board frame and trophy shelf on the back wall
  k.part(G.box(4.8, 2.7, 0.14), M.woodDark, [-2.6, 1.95, -D / 2 + 0.06]);
  k.part(G.box(4.2, 0.12, 0.5), M.woodDark, [3.2, 1.2, -D / 2 + 0.25]);
  for (const x of [1.4, 5.0]) k.part(G.box(0.1, 0.4, 0.4), M.woodDark, [x, 1.0, -D / 2 + 0.2]);
  for (let i = 0; i < 3; i++) k.part(G.cyl(0.62, 0.62, 0.08, 12), M.wood, [1.8 + i * 1.4, 2.1, -D / 2 + 0.06], [Math.PI / 2, 0, 0], [1.1, 1, 0.85]);
  k.part(G.box(4.3, 0.34, 0.06), std("#e2b34a"), [3.2, 2.95, -D / 2 + 0.05]); // brass plate
  k.pop();
  root.add(batch.build({ noShadow: [M.plank, M.plankDark] }));

  const fireLight = new THREE.PointLight("#ffa050", 8, 9, 1.4);
  fireLight.position.set(h.cx - W / 2 + 1.3, 1.1, h.cz - 0.4);
  root.add(fireLight);
  return {
    root, fireLight, fire,
    boardPos: new THREE.Vector3(h.cx - 2.6, 1.95, h.minZ + 0.15),
    trophySlots: [0, 1, 2].map(i => new THREE.Vector3(h.cx + 1.8 + i * 1.4, 2.1, h.minZ + 0.3)),
  };
}
