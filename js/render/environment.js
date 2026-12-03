// Builds the static world. PLACEHOLDER (open-world phase 1a): a simple terrain mesh from heightAt, flat water, road
// ribbons, the building placeholders and the shared tree/rock scatter. The rendering phase replaces all of this.
import * as THREE from "three";
import { MAP } from "../game/map.js";
import { WORLD, INTERACTIONS } from "../game/world.js";
import { heightAt, regionAt, standHeight, waterAt, deckAt, trees, rocks, bridgeDeckY, PIER_DECK_Y } from "../game/terrain.js";
import { G, Kit, Batch } from "./kit.js";
import * as models from "./models.js";

const OCEAN = MAP.water.find(w => w.kind === "sea");
const POND = MAP.water.find(w => w.id === "villagePond");
export const SEA_Y = OCEAN.surfaceY;
export const LAKE_Y = POND.surfaceY + 0.02; // the Village Pond (other lakes and rivers take their height from waterAt)

function waterMesh(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.receiveShadow = true;
  return m;
}

const COLORS = {
  grass: new THREE.Color("#8fb56a"), grassDark: new THREE.Color("#7aa35c"), sand: new THREE.Color("#e8d3a2"), wet: new THREE.Color("#b9a578"),
  stone: new THREE.Color("#a9a59b"), snow: new THREE.Color("#eef2f5"),
};
const hashColor = (ix, iz) => (Math.imul(ix, 73856093) ^ Math.imul(iz, 19349663)) >>> 0;

/** One 1-unit terrain mesh from heightAt, coloured by biome, slope and height. */
function terrainMesh() {
  const B = MAP.bounds, nx = B.maxX - B.minX + 1, nz = B.maxZ - B.minZ + 1;
  const pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3);
  const biomeGrid = new Map(); // 4-unit blocks of regionAt, so colouring stays cheap
  const biome = (x, z) => {
    const key = (Math.floor(x / 4) + 100) * 1000 + Math.floor(z / 4) + 100;
    if (!biomeGrid.has(key)) biomeGrid.set(key, regionAt(Math.floor(x / 4) * 4 + 2, Math.floor(z / 4) * 4 + 2).biome);
    return biomeGrid.get(key);
  };
  const c = new THREE.Color();
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const x = B.minX + ix, z = B.minZ + iz, y = heightAt(x, z), i = (iz * nx + ix) * 3;
    pos[i] = x; pos[i + 1] = y; pos[i + 2] = z;
    const slope = Math.hypot(heightAt(x + 1, z) - y, heightAt(x, z + 1) - y);
    const b = biome(x, z);
    c.copy(hashColor(ix >> 1, iz >> 1) % 3 === 0 ? COLORS.grassDark : COLORS.grass);
    if (b === "beach" || b === "sea") c.copy(COLORS.sand);
    if (y < SEA_Y + 0.1 && z > 60) c.copy(COLORS.wet);
    if (b === "mountain" && y > 8) c.copy(COLORS.stone);
    if (slope > 0.8) c.copy(COLORS.stone);
    if (y > 26) c.copy(COLORS.snow);
    col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b;
  }
  const index = new Uint32Array((nx - 1) * (nz - 1) * 6);
  let k = 0;
  for (let iz = 0; iz < nz - 1; iz++) for (let ix = 0; ix < nx - 1; ix++) {
    const a = iz * nx + ix, b = a + 1, d = a + nx, e = d + 1;
    index.set([a, d, b, b, d, e], k); k += 6;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }));
  mesh.receiveShadow = true;
  return mesh;
}

/** Flat ribbons over every road, trail and path (broken where a bridge deck or water takes over). */
function roadMesh(M) {
  const pos = [], index = [];
  for (const road of MAP.roads) {
    const half = road.width / 2;
    let prev = null;
    for (let i = 0; i < road.points.length - 1; i++) {
      const [ax, az] = road.points[i], [bx, bz] = road.points[i + 1], len = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.ceil(len / 1.5)), nxv = -(bz - az) / len, nzv = (bx - ax) / len;
      for (let j = (i === 0 ? 0 : 1); j <= n; j++) {
        const x = ax + ((bx - ax) * j) / n, z = az + ((bz - az) * j) / n;
        if (deckAt(x, z) || waterAt(x, z)) { prev = null; continue; }
        const l = [x + nxv * half, z + nzv * half], r = [x - nxv * half, z - nzv * half];
        const v = pos.length / 3;
        pos.push(l[0], heightAt(...l) + 0.07, l[1], r[0], heightAt(...r) + 0.07, r[1]);
        if (prev !== null) index.push(prev, prev + 1, v, prev + 1, v + 1, v);
        prev = v;
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, M.path);
  mesh.receiveShadow = true;
  return mesh;
}

/** Flat water: polygons as shapes, rivers as ribbons following their falling surface. */
function addWater(root, M) {
  const river = new THREE.MeshStandardMaterial({ color: "#62afbc", roughness: 0.25, metalness: 0.05, transparent: true, opacity: 0.92, side: THREE.DoubleSide });
  for (const w of MAP.water) {
    if (w.poly) {
      if (w.kind === "sea") {
        root.add(waterMesh(new THREE.PlaneGeometry(330, 60, 165, 30), M.sea, 0, SEA_Y, 112)); // the open sea off the beach (z 82..142)
        continue;
      }
      const shape = new THREE.Shape(w.poly.map(([x, z]) => new THREE.Vector2(x, -z)));
      root.add(waterMesh(new THREE.ShapeGeometry(shape), M.lake, 0, w.surfaceY + 0.02, 0));
      continue;
    }
    const pos = [], index = [], half = w.width / 2 + 0.3, pts = w.path;
    pts.forEach(([x, z], i) => {
      const [px, pz] = pts[Math.max(0, i - 1)], [qx, qz] = pts[Math.min(pts.length - 1, i + 1)];
      const len = Math.hypot(qx - px, qz - pz), nxv = -(qz - pz) / len, nzv = (qx - px) / len, y = w.surfaceAt[i] + 0.02;
      pos.push(x + nxv * half, y, z + nzv * half, x - nxv * half, y, z - nzv * half);
      if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, river);
    mesh.receiveShadow = true;
    root.add(mesh);
  }
}

const WALLS = { home: "#e9dcc3", cottage: "#f0e3cf", hut: "#d9c3a0", lodge: "#d9bd94", kiosk: "#efe2c8" };

export function buildEnvironment(M) {
  const root = new THREE.Group();
  const batch = new Batch();
  const k = new Kit(batch);

  root.add(terrainMesh());
  root.add(roadMesh(M));
  addWater(root, M);
  // The open sea around the offshore boat (a separate room far from the map) and a far sea that follows the player.
  const off = WORLD.offshore;
  root.add(waterMesh(new THREE.PlaneGeometry(220, 160, 110, 80), M.sea, off.cx, SEA_Y, off.cz));
  const farSea = waterMesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshStandardMaterial({ color: "#4a9ab4", roughness: 0.4 }), 0, SEA_Y - 0.9, 200);
  root.add(farSea);

  // --- Structures ----------------------------------------------------------------------------
  for (const b of MAP.buildings) {
    if (b.kind === "pier") {
      k.push(b.x, PIER_DECK_Y - 0.19, b.z, b.ry);
      const rect = { minX: -b.w / 2, maxX: b.w / 2, minZ: -b.d / 2, maxZ: b.d / 2 };
      if (b.broken) models.brokenPier(k, M, rect); else models.walkway(k, M, rect, true);
      k.pop();
      continue;
    }
    const half = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => heightAt(b.x + (sx * b.w) / 2, b.z + (sz * b.d) / 2));
    k.push(b.x, Math.max(...half), b.z, b.ry);
    models.building(k, M, { id: b.kind === "home" ? "home" : "shop", x: 0, z: 0, w: b.w, d: b.d, h: 3, wall: WALLS[b.kind] ?? "#efe2c8" });
    k.pop();
  }
  for (const b of MAP.bridges) {
    k.push(b.x, bridgeDeckY(b) - 0.19, b.z, b.ry);
    models.walkway(k, M, { minX: -b.width / 2, maxX: b.width / 2, minZ: -b.length / 2, maxZ: b.length / 2 }, true);
    k.pop();
  }
  models.wallboardFrame(k, M, WORLD.noticeboard);
  for (const [x, z] of WORLD.lamps) { k.push(x, heightAt(x, z), z); models.lampPost(k, M); k.pop(); }

  // --- Vegetation: the one deterministic scatter that the walk grid also uses ------------------------
  trees().forEach(([x, z, s, kind], i) => { k.push(x, heightAt(x, z), z, i * 1.7); models.tree(k, M, kind, s); k.pop(); });
  rocks().forEach(([x, z, s], i) => { k.push(x, heightAt(x, z), z); models.rock(k, M, s, i); k.pop(); });
  root.add(batch.build({ noShadow: [M.path] }));

  // Fishing-spot / dock markers
  // (Spots on the boats ride with their deck: scene.js adds those.)
  const markers = INTERACTIONS.filter(i => ["fish", "dock", "trawler", "harpoon", "return", "exit"].includes(i.type) && ["land", "home"].includes(i.area)).map(it => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.75, 24).rotateX(-Math.PI / 2), M.spot);
    m.position.set(it.x, it.area === "land" ? standHeight(it.x, it.z) + 0.12 : 0.22, it.z);
    root.add(m);
    return m;
  });

  const home = MAP.buildings.find(b => b.id === "home");
  return {
    root, farSea, markers, buoys: [],
    chimney: new THREE.Vector3(home.x - home.w / 4, 0.4 + 3 + 2.3, home.z - 0.7), // smoke rises from the home's chimney
    vane: new THREE.Vector3(home.x + 2, 5.9, home.z),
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
