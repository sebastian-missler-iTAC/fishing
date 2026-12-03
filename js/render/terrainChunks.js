// Chunked terrain for the open world: 32 x 32 unit chunks, each its own mesh (frustum culling works per chunk), built
// on demand from heightAt(). Gameplay chunks (anything the player can walk on) use 1-unit cells; mountains and
// the sea floor use 2- or 4-unit cells, with the edge vertices of finer chunks snapped to the coarser neighbour so no
// cracks open. Vertex colours carry the look: biome, rolling patches, sand shores, wet banks, steep rock with
// strata, snow caps. Roads, trails and paths are thin ribbons just above the ground (see roadChunk).
import * as THREE from "three";
import { MAP } from "../game/map.js";
import { heightAt, regionAt, waterAt, deckAt, isLandWalkable, slopeAt } from "../game/terrain.js";

export const CHUNK = 32;
export const GX0 = -192, GZ0 = -332; // one chunk of margin around MAP.bounds so the world never ends in a void
export const NXC = 12, NZC = 16;
const B = MAP.bounds;

export const chunkKey = (cx, cz) => cz * NXC + cx;
export const chunkOf = (x, z) => {
  const cx = Math.min(NXC - 1, Math.max(0, Math.floor((x - GX0) / CHUNK))), cz = Math.min(NZC - 1, Math.max(0, Math.floor((z - GZ0) / CHUNK)));
  return chunkKey(cx, cz);
};
export const chunkCoords = key => [key % NXC, Math.floor(key / NXC)];
export function chunkBox(key) {
  const [cx, cz] = chunkCoords(key);
  return { x0: GX0 + cx * CHUNK, z0: GZ0 + cz * CHUNK, x1: GX0 + (cx + 1) * CHUNK, z1: GZ0 + (cz + 1) * CHUNK };
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
function hash2(ix, iz) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Smooth value noise in 0..1. */
function vn(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), tx = x - ix, tz = z - iz;
  const u = tx * tx * (3 - 2 * tx), v = tz * tz * (3 - 2 * tz);
  return lerp(lerp(hash2(ix, iz), hash2(ix + 1, iz), u), lerp(hash2(ix, iz + 1), hash2(ix + 1, iz + 1), u), v);
}

// --- Level of detail --------------------------------------------------------------------------------------
const steps = new Map();
/** Cell size of a chunk: 1 where anyone can walk, 2 on mountains, 4 on the sea floor and outside the map. */
export function stepOf(cx, cz) {
  if (cx < 0 || cz < 0 || cx >= NXC || cz >= NZC) return 4;
  const key = chunkKey(cx, cz);
  if (steps.has(key)) return steps.get(key);
  const { x0, z0 } = chunkBox(key);
  let step;
  if (x0 + CHUNK <= B.minX || x0 >= B.maxX || z0 + CHUNK <= B.minZ || z0 >= B.maxZ) step = 4;
  else {
    let walkable = false;
    for (let j = 0; j < CHUNK && !walkable; j += 2) for (let i = 0; i < CHUNK; i += 2) if (isLandWalkable(x0 + i + 1, z0 + j + 1)) { walkable = true; break; }
    step = walkable ? 1 : z0 >= 98 ? 4 : 2;
  }
  steps.set(key, step);
  return step;
}

// --- Colours ----------------------------------------------------------------------------------------------
const C = hex => new THREE.Color(hex);
const PAL = {
  meadow: C("#8fb96a"), village: C("#9abd6c"), forest: C("#628b4e"), mountain: C("#82a56a"), beach: C("#ead6a5"), sea: C("#cfba8a"), river: C("#8fb96a"),
  dirt: C("#7e6b47"), dry: C("#b6b96d"), dune: C("#a9bf7a"), wet: C("#bfab7c"), shore: C("#dccb9d"), bed: C("#a39270"), seaFloor: C("#c4b183"), mud: C("#8d8059"),
  rockA: C("#9d9388"), rockB: C("#7e756a"), rockWarm: C("#a8957c"), snow: C("#f2f6f9"), wetRock: C("#6f6b65"),
};
const BIOMES = ["meadow", "village", "forest", "mountain", "beach", "sea", "river"];
const BIOME_ID = Object.fromEntries(BIOMES.map((b, i) => [b, i]));
const BC = 4; // biome grid cell
const BNX = (NXC * CHUNK) / BC, BNZ = (NZC * CHUNK) / BC;
let biomeGrid = null, waterFlag = null;

function buildGrids() {
  biomeGrid = new Uint8Array(BNX * BNZ);
  for (let j = 0; j < BNZ; j++) for (let i = 0; i < BNX; i++) {
    const x = clamp(GX0 + i * BC + BC / 2, B.minX, B.maxX), z = clamp(GZ0 + j * BC + BC / 2, B.minZ, B.maxZ);
    biomeGrid[j * BNX + i] = BIOME_ID[regionAt(x, z).biome] ?? 0;
  }
  // Cells that may be near water (bounding boxes of ponds, lakes, rivers and the sea, plus a margin).
  waterFlag = new Uint8Array(BNX * BNZ);
  const mark = (x0, z0, x1, z1) => {
    for (let j = clamp(Math.floor((z0 - GZ0) / BC), 0, BNZ - 1); j <= clamp(Math.floor((z1 - GZ0) / BC), 0, BNZ - 1); j++)
      for (let i = clamp(Math.floor((x0 - GX0) / BC), 0, BNX - 1); i <= clamp(Math.floor((x1 - GX0) / BC), 0, BNX - 1); i++) waterFlag[j * BNX + i] = 1;
  };
  for (const w of MAP.water) {
    if (w.poly) {
      const xs = w.poly.map(p => p[0]), zs = w.poly.map(p => p[1]);
      mark(Math.min(...xs) - 5, Math.min(...zs) - 5, Math.max(...xs) + 5, Math.max(...zs) + 5);
    } else for (let i = 0; i < w.path.length - 1; i++) {
      const [ax, az] = w.path[i], [bx, bz] = w.path[i + 1], m = w.width / 2 + 5;
      mark(Math.min(ax, bx) - m, Math.min(az, bz) - m, Math.max(ax, bx) + m, Math.max(az, bz) + m);
    }
  }
}

const tmp = new THREE.Color(), tmp2 = new THREE.Color();
const mixTo = (out, c, t) => { if (t > 0) out.lerp(c, Math.min(1, t)); };

/** Biome base colour: bilinear between the centres of the 4-unit biome cells, so biomes melt into each other. */
function biomeBlend(x, z, out) {
  const fx = (x - GX0) / BC - 0.5, fz = (z - GZ0) / BC - 0.5;
  const i0 = clamp(Math.floor(fx), 0, BNX - 2), j0 = clamp(Math.floor(fz), 0, BNZ - 2), tx = clamp(fx - i0, 0, 1), tz = clamp(fz - j0, 0, 1);
  out.setRGB(0, 0, 0);
  const add = (i, j, w) => { if (w > 0) { const c = PAL[BIOMES[biomeGrid[j * BNX + i]]]; out.r += c.r * w; out.g += c.g * w; out.b += c.b * w; } };
  add(i0, j0, (1 - tx) * (1 - tz)); add(i0 + 1, j0, tx * (1 - tz)); add(i0, j0 + 1, (1 - tx) * tz); add(i0 + 1, j0 + 1, tx * tz);
  return biomeGrid[(clamp(Math.round(fz), 0, BNZ - 1)) * BNX + clamp(Math.round(fx), 0, BNX - 1)];
}

const DIRS = [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]];
function nearWater(x, z) {
  for (const r of [1.3, 2.6, 3.9]) for (const [dx, dz] of DIRS) {
    const w = waterAt(x + dx * r, z + dz * r);
    if (w) return { d: r, surf: w.surfaceY, kind: w.kind };
  }
  return null;
}

/** Vertex colour at a point of the ground. */
export function colorAt(x, z, y, slope, out) {
  if (!biomeGrid) buildGrids();
  const id = biomeBlend(x, z, out);
  const n1 = vn(x * 0.16, z * 0.16), n2 = vn(x * 0.8 + 17, z * 0.8 + 5);
  out.multiplyScalar(0.92 + (n1 - 0.5) * 0.2 + (n2 - 0.5) * 0.09);
  const bi = BIOMES[id];
  if (bi === "forest") mixTo(out, PAL.dirt, smooth(0.55, 0.85, n2) * 0.32 + smooth(0.62, 0.9, n1) * 0.18);
  else if (bi === "meadow" || bi === "village" || bi === "river") mixTo(out, PAL.dry, smooth(0.62, 0.9, n1) * 0.5);
  else if (bi === "beach") {
    mixTo(out, PAL.dune, smooth(0.85, 1.7, y + (n1 - 0.5) * 1.3) * 0.75);
    mixTo(out, PAL.wet, 1 - smooth(-0.5, 0.3, y));
  }
  // Steep ground and the high mountains turn to banded rock; the tops carry snow.
  let rock = smooth(0.42, 0.9, slope);
  if (bi === "mountain") rock = Math.max(rock, smooth(13, 22, y + (n1 - 0.5) * 5) * 0.9);
  if (y > 18) rock = Math.max(rock, smooth(18, 27, y) * 0.85);
  if (rock > 0) {
    const strata = 0.5 + 0.5 * Math.sin(y * 1.65 + n1 * 6 + n2 * 1.5);
    tmp2.copy(PAL.rockA).lerp(PAL.rockB, strata * 0.85).lerp(PAL.rockWarm, smooth(0.55, 0.85, n2) * 0.55);
    mixTo(out, tmp2, rock);
  }
  const snow = smooth(25, 31, y + (n1 - 0.5) * 7) * (1 - smooth(1.0, 1.7, slope) * 0.6);
  mixTo(out, PAL.snow, snow);
  // Water: beds, sandy shores, wet rock at the foot of the falls.
  const cell = clamp(Math.floor((z - GZ0) / BC), 0, BNZ - 1) * BNX + clamp(Math.floor((x - GX0) / BC), 0, BNX - 1);
  if (waterFlag[cell]) {
    const w = waterAt(x, z);
    if (w) { mixTo(out, w.kind === "sea" ? PAL.seaFloor : w.kind === "river" ? PAL.mud : PAL.bed, 0.9); return out; }
    const nw = nearWater(x, z);
    if (nw && y < nw.surf + 1.6) {
      if (slope > 0.55) mixTo(out, PAL.wetRock, 0.55 * (1 - smooth(0.8, 3.9, nw.d)));
      else mixTo(out, nw.kind === "river" ? PAL.mud : PAL.shore, (1 - smooth(0.9, 4.0, nw.d)) * (nw.kind === "sea" ? 0.3 : 0.85));
    }
  }
  return out;
}

// --- Terrain chunks ---------------------------------------------------------------------------------------
/** Ground height with a little rocky displacement on cliffs and mountain faces (never where anyone can stand). */
function groundHeight(x, z) {
  const y = heightAt(x, z);
  if (y < 3) return y;
  const s = slopeAt(x, z), amp = 1.7 * smooth(0.62, 1.3, s);
  if (amp < 0.02) return y;
  const n = vn(x * 0.5 + 3, z * 0.5 - 9) * 0.65 + vn(x * 1.4, z * 1.4 + 4) * 0.35 - 0.5;
  return y + n * 2 * amp;
}

const terrainMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.96 });
export { terrainMaterial };

/** One terrain chunk mesh (receives shadows). */
export function terrainChunk(key) {
  if (!biomeGrid) buildGrids();
  const [cx, cz] = chunkCoords(key), { x0, z0 } = chunkBox(key);
  const step = stepOf(cx, cz), n = CHUNK / step + 1;
  const sides = { W: stepOf(cx - 1, cz), E: stepOf(cx + 1, cz), N: stepOf(cx, cz - 1), S: stepOf(cx, cz + 1) };
  const pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3), c = new THREE.Color();
  // Along an edge shared with a coarser chunk, odd vertices sit on the straight line between the coarse ones.
  const snapped = (x, z, i, j) => {
    const edgeStep = i === 0 ? sides.W : i === n - 1 ? sides.E : 0, edgeStepZ = j === 0 ? sides.N : j === n - 1 ? sides.S : 0;
    if (edgeStep > step) { const zc = Math.floor((z - GZ0) / edgeStep) * edgeStep + GZ0; if (z !== zc) return lerp(groundHeight(x, zc), groundHeight(x, zc + edgeStep), (z - zc) / edgeStep); }
    if (edgeStepZ > step) { const xc = Math.floor((x - GX0) / edgeStepZ) * edgeStepZ + GX0; if (x !== xc) return lerp(groundHeight(xc, z), groundHeight(xc + edgeStepZ, z), (x - xc) / edgeStepZ); }
    return groundHeight(x, z);
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = x0 + i * step, z = z0 + j * step, y = snapped(x, z, i, j), o = (j * n + i) * 3;
    pos[o] = x; pos[o + 1] = y; pos[o + 2] = z;
    colorAt(x, z, y, y > 1 || y < 0 ? slopeAt(x, z) : 0.1, c);
    col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
  }
  const index = new Uint16Array((n - 1) * (n - 1) * 6);
  let k = 0;
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = a + 1, d = a + n, e = d + 1;
    index[k++] = a; index[k++] = d; index[k++] = b; index[k++] = b; index[k++] = d; index[k++] = e;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, terrainMaterial);
  mesh.receiveShadow = true;
  return mesh;
}

// --- Roads, trails and paths --------------------------------------------------------------------------------
const ROAD_COLOR = { road: C("#b89a68"), trail: C("#cdb386"), path: C("#d6bd8e") };
const ROAD_LIFT = { road: 0.07, trail: 0.09, path: 0.11 };
const roadMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
let roadQuads = null; // chunk key -> { pos: [], col: [] } (non-indexed triangles)

function buildRoadQuads() {
  roadQuads = new Map();
  const c = new THREE.Color();
  MAP.roads.forEach((road, ri) => {
    const half = road.width / 2, lift = ROAD_LIFT[road.kind] + ri * 0.0004, base = ROAD_COLOR[road.kind];
    const offs = [-(half + 0.55), -half * 0.8, 0, half * 0.8, half + 0.55], isEdge = [true, false, false, false, true];
    let prev = null;
    const section = (x, z, nx, nz) => {
      const out = [];
      offs.forEach((o, idx) => {
        const px = x + nx * o, pz = z + nz * o, y = heightAt(px, pz);
        if (isEdge[idx]) colorAt(px, pz, y, 0.1, c); else c.copy(base).multiplyScalar(0.96 + vn(px * 0.7, pz * 0.7) * 0.08);
        out.push([px, y + lift, pz, c.r, c.g, c.b]);
      });
      return out;
    };
    for (let i = 0; i < road.points.length - 1; i++) {
      const [ax, az] = road.points[i], [bx, bz] = road.points[i + 1], len = Math.hypot(bx - ax, bz - az);
      const nxv = -(bz - az) / len, nzv = (bx - ax) / len, count = Math.max(1, Math.ceil(len / 1.6));
      for (let j = i === 0 ? 0 : 1; j <= count; j++) {
        const x = ax + ((bx - ax) * j) / count, z = az + ((bz - az) * j) / count;
        if (deckAt(x, z, -0.3) || waterAt(x, z)) { prev = null; continue; }
        const cur = section(x, z, nxv, nzv);
        if (prev) {
          const key = chunkOf((prev[2][0] + cur[2][0]) / 2, (prev[2][2] + cur[2][2]) / 2);
          let bucket = roadQuads.get(key);
          if (!bucket) roadQuads.set(key, (bucket = []));
          for (let q = 0; q < 4; q++) {
            const a = prev[q], b = prev[q + 1], d = cur[q], e = cur[q + 1];
            for (const v of [a, b, d, b, e, d]) bucket.push(...v);
          }
        }
        prev = cur;
      }
    }
  });
}

/** The road, trail and path ribbons inside a chunk (null when there are none). */
export function roadChunk(key) {
  if (!roadQuads) buildRoadQuads();
  const verts = roadQuads.get(key);
  if (!verts) return null;
  const n = verts.length / 6, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos.set(verts.slice(i * 6, i * 6 + 3), i * 3); col.set(verts.slice(i * 6 + 3, i * 6 + 6), i * 3); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, roadMaterial);
  mesh.receiveShadow = true;
  return mesh;
}
