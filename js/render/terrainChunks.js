// Chunked terrain for the open world: 32 x 32 unit chunks, each its own mesh (frustum culling works per chunk), built
// on demand from heightAt(). Gameplay chunks (anything the player can walk on) use 1-unit cells; mountains and
// the sea floor use 2- or 4-unit cells, with the edge vertices of finer chunks snapped to the coarser neighbour so no
// cracks open. Biome, grass, sand, wet banks, rock and snow blend through interpolated surface fields.
// Roads, trails and paths are painted into the terrain as one continuous textured surface (see roadMask).
import * as THREE from "three";
import { MAP } from "../game/map.js";
import { heightAt, regionAt, waterAt, deckAt, isLandWalkable, slopeAt, islandU, roadEdgeAt } from "../game/terrain.js";
import { createPathTextures } from "./textures.js";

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

// --- Surface fields -----------------------------------------------------------------------------------
// Surface weights preserve the existing palette and topology while letting material transitions follow the field contour.
const C = hex => new THREE.Color(hex);
const PAL = {
  grass: C("#809e58"), grassLight: C("#99ad62"), grassDark: C("#638448"), dryGrass: C("#a59c60"), hardpack: C("#a58b60"),
  forest: C("#6c8c50"), forestLight: C("#839855"), forestDark: C("#597347"), dirt: C("#84754f"),
  alpine: C("#849667"), alpineLight: C("#9ba06d"), alpineDark: C("#6e8059"),
  sand: C("#dec296"), dune: C("#b9b77b"), gravel: C("#af9e82"), wet: C("#ac8e68"),
  rockA: C("#a9a396"), rockB: C("#918978"), rockWarm: C("#ab9479"), snow: C("#f0f3f1"),
};
const BIOMES = ["meadow", "village", "forest", "mountain", "beach", "sea", "river"];
const BIOME_ID = Object.fromEntries(BIOMES.map((b, i) => [b, i]));
const BC = 4; // biome grid cell
const BNX = (NXC * CHUNK) / BC, BNZ = (NZC * CHUNK) / BC;
let biomeGrid = null;

// Water bodies with bounding boxes for the signed shore distance.
const SHORE_BODIES = MAP.water.map(w => {
  if (w.poly) {
    const xs = w.poly.map(p => p[0]), zs = w.poly.map(p => p[1]);
    const edges = [];
    for (let i = 0, j = w.poly.length - 1; i < w.poly.length; j = i++) {
      const [ax, az] = w.poly[j], [bx, bz] = w.poly[i];
      if (w.kind === "sea" && ((ax === bx && Math.abs(ax) === B.maxX) || az === bz)) continue; // map border, not a coast
      edges.push([ax, az, bx, bz]);
    }
    return { w, edges, bbox: [Math.min(...xs) - 6, Math.min(...zs) - 6, Math.max(...xs) + 6, Math.max(...zs) + 6] };
  }
  const xs = w.path.map(p => p[0]), zs = w.path.map(p => p[1]), m = w.width / 2 + 6;
  return { w, bbox: [Math.min(...xs) - m, Math.min(...zs) - m, Math.max(...xs) + m, Math.max(...zs) + m] };
}).concat((MAP.streams ?? []).map(s => { // decorative streams get a river's gravel bank and wet edge (half width per point)
  const xs = s.path.map(p => p[0]), zs = s.path.map(p => p[1]), m = Math.max(...s.halfAt) + 6;
  return { w: { kind: "river", id: s.id, path: s.path }, halfAt: s.halfAt, bbox: [Math.min(...xs) - m, Math.min(...zs) - m, Math.max(...xs) + m, Math.max(...zs) + m] };
}));
function segDist(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 > 0 ? clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1) : 0;
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}
function inPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
const shore = { d: 99, kind: null, id: null };
/** Signed distance to the nearest waterline (negative in the water) and that water's kind; left in `shore`. */
export function shoreDistance(x, z) {
  shore.d = 99; shore.kind = null; shore.id = null;
  for (const s of SHORE_BODIES) {
    const [x0, z0, x1, z1] = s.bbox;
    if (x < x0 || x > x1 || z < z0 || z > z1) continue;
    let d;
    if (s.edges) {
      d = Infinity;
      for (const [ax, az, bx, bz] of s.edges) d = Math.min(d, segDist(x, z, ax, az, bx, bz));
      if (inPoly(x, z, s.w.poly)) d = -d;
    } else if (s.halfAt) {
      d = Infinity;
      for (let i = 0; i < s.w.path.length - 1; i++) {
        const [ax, az] = s.w.path[i], [bx, bz] = s.w.path[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
        const t = l2 > 0 ? clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1) : 0;
        d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t) - lerp(s.halfAt[i], s.halfAt[i + 1], t));
      }
    } else {
      d = Infinity;
      for (let i = 0; i < s.w.path.length - 1; i++) d = Math.min(d, segDist(x, z, ...s.w.path[i], ...s.w.path[i + 1]));
      d -= s.w.width / 2;
    }
    if (d < shore.d) { shore.d = d; shore.kind = s.w.kind; shore.id = s.w.id; }
  }
  return shore;
}

function buildGrids() {
  biomeGrid = new Uint8Array(BNX * BNZ);
  for (let j = 0; j < BNZ; j++) for (let i = 0; i < BNX; i++) {
    const x = clamp(GX0 + i * BC + BC / 2, B.minX, B.maxX), z = clamp(GZ0 + j * BC + BC / 2, B.minZ, B.maxZ);
    biomeGrid[j * BNX + i] = BIOME_ID[regionAt(x, z).biome] ?? 0;
  }
}

/** Bilinear weight (0..1) of one biome between the centres of the 4-unit biome cells. */
function biomeWeight(x, z, id) {
  const fx = (x - GX0) / BC - 0.5, fz = (z - GZ0) / BC - 0.5;
  const i0 = clamp(Math.floor(fx), 0, BNX - 2), j0 = clamp(Math.floor(fz), 0, BNZ - 2), tx = clamp(fx - i0, 0, 1), tz = clamp(fz - j0, 0, 1);
  const g = (i, j) => (biomeGrid[j * BNX + i] === id ? 1 : 0);
  return lerp(lerp(g(i0, j0), g(i0 + 1, j0), tx), lerp(g(i0, j0 + 1), g(i0 + 1, j0 + 1), tx), tz);
}

/**
 * The surface fields at a ground point, written to `out` (12 floats):
 * [patch, forest, alpine, sand,  wet, rock, snow, wear, dirt, dune, gravel, faceTone]. Positive = that surface.
 */
export function fieldsAt(x, z, y, slope, out, o = 0) {
  if (!biomeGrid) buildGrids();
  const n = vn(x * 0.075, z * 0.075) * 0.7 + vn(x * 0.21 + 7, z * 0.21 - 3) * 0.3; // patches (3 tones)
  const wob = vn(x * 0.3 + 31, z * 0.3 + 17) - 0.5; // wobbles the edges between surfaces
  const n3 = vn(x * 0.16 - 41, z * 0.16 + 9);
  const forestW = biomeWeight(x, z, BIOME_ID.forest), alpineW = biomeWeight(x, z, BIOME_ID.mountain), beachW = biomeWeight(x, z, BIOME_ID.beach);
  shoreDistance(x, z);
  const d = shore.d, k = shore.kind;
  // Sand: the beach, and a sandy ring round the village pond and the forest lake. Rivers and the mountain lake get
  // a pebbly gravel bank instead.
  let sand = beachW - 0.5 + wob * 0.5;
  let gravel = -1, wet = -1;
  if (k === "pond") { sand = Math.max(sand, 1.23 + (n3 - 0.5) * 1.15 + wob * 0.57 - d); wet = 0.42 + wob * 0.23 - d; }
  else if (k === "lake" && shore.id === "mountainLake") { gravel = 1.5 + wob * 0.8 - d; wet = 0.4 - d; }
  else if (k === "lake") { sand = Math.max(sand, 1.64 + (n3 - 0.5) * 1.12 + wob * 0.7 - d); wet = 0.48 + wob * 0.34 - d; }
  else if (k === "river") { gravel = 1.1 + wob * 0.9 - d; wet = 0.35 - d; }
  else if (k === "sea") { sand = Math.max(sand, 6 - d); wet = 2.4 + wob * 0.8 - d; }
  // An islet in the sea: green crown, a wobbling sand ring, wet sand at the tide line (the open sea is sand all over, so it is overridden here).
  for (const isl of MAP.islands ?? []) {
    if (Math.abs(x - isl.x) > isl.r * 1.4 || Math.abs(z - isl.z) > isl.r * 1.4) continue;
    const u = islandU(isl, x, z);
    if (u < 1.2) { sand = (u - isl.grass) * isl.r + wob * 1.6; wet = 0.3 - (y + 0.5) + wob * 0.2; }
    break;
  }
  // Rock: steep faces (cliffs, the gorge, the peaks), the high summits, and rocky outcrops on the alpine ground.
  let rock = (y > 1 || y < -0.2 ? slope : slope * 0.6) - 0.64 - wob * 0.1;
  rock = Math.max(rock, (y - 31 - wob * 8) / 3);
  if (alpineW > 0.5) rock = Math.max(rock, (n3 - 0.73) * 3 * (alpineW - 0.5) * 2);
  let snow = Math.min(y - 38 - wob * 10 - n3 * 4, 1.5 - slope);
  // Lingering snow patches on the high ground behind the Mountain Lake and along the northern ridge.
  if (alpineW > 0.5 && z < -258) snow = Math.max(snow, Math.min(y - 17.5 - wob * 5, (n3 - 0.45) * 4, (2.6 - slope) * 3));
  // Patchy exposed soil in clearings and along road shoulders. This is render-only and also thins the blade cover.
  const village = biomeWeight(x, z, BIOME_ID.village);
  const clearing = n3 * 0.65 + n * 0.35;
  const shoulder = 1 - smooth(0.35, 2.45, roadEdgeAt(x, z));
  const wear = (clearing - 0.75 + village * 0.075 + shoulder * 0.13) * 2.2;
  const dirt = forestW > 0.5 ? vn(x * 0.42 - 5, z * 0.42 + 11) - 0.84 : -1;
  const dune = Math.min(vn(x * 0.17 + 3, z * 0.26 - 1) - 0.66, (71 - z) / 3, d - 6);
  out[o] = n; out[o + 1] = forestW - 0.5 + wob * 0.45; out[o + 2] = alpineW - 0.5 + wob * 0.45; out[o + 3] = sand;
  out[o + 4] = wet; out[o + 5] = rock; out[o + 6] = snow; out[o + 7] = wear;
  out[o + 8] = dirt; out[o + 9] = dune; out[o + 10] = gravel; out[o + 11] = vn(x * 0.37 + 91, z * 0.37 - 77); // rock facet tone: neighbouring faces share it in clusters
  return out;
}

// Road mask: one small texture per chunk with roads (R = on a road/trail/path, G = village gravel, B = wheel ruts),
// covering the chunk plus a one-unit margin so it is continuous across chunk borders. The terrain shader paints the
// textured path surface where R is set, in world-space UVs, so junctions and crossings have no seams at all.
const MASK_MARGIN = 1, MASK_SIZE = CHUNK + MASK_MARGIN * 2, MASK_PPU = 8;
let pathTextures = null;
let surfaceGrain = null;
let emptyMask = null;

/** Three periodic pigment scales packed into one shared, mipmapped material tile. */
function makeSurfaceGrain() {
  const size = 128, data = new Uint8Array(size * size * 4);
  const sample = (x, z, period, seed) => {
    x *= period / size; z *= period / size;
    const ix = Math.floor(x), iz = Math.floor(z);
    const corner = (dx, dz) => hash2((ix + dx) % period + seed, (iz + dz) % period - seed);
    const tx = smooth(0, 1, x - ix), tz = smooth(0, 1, z - iz);
    return lerp(lerp(corner(0, 0), corner(1, 0), tx), lerp(corner(0, 1), corner(1, 1), tx), tz);
  };
  for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) {
    const i = (z * size + x) * 4;
    data[i] = Math.round(255 * sample(x, z, 5, 57));
    data[i + 1] = Math.round(255 * sample(x, z, 16, 11));
    data[i + 2] = Math.round(255 * sample(x, z, 41, 101));
    data[i + 3] = 255;
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function makeTerrainMaterial(mask, key) {
  if (!pathTextures) pathTextures = createPathTextures();
  if (!surfaceGrain) surfaceGrain = makeSurfaceGrain();
  if (!emptyMask) { emptyMask = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); emptyMask.needsUpdate = true; }
  const m = new THREE.MeshStandardMaterial({ color: "#ffffff", flatShading: true, roughness: 0.92 });
  m.customProgramCacheKey = () => "world-terrain-pigment-v2";
  const origin = key === undefined ? new THREE.Vector2(0, 0) : (() => { const { x0, z0 } = chunkBox(key); return new THREE.Vector2(x0 - MASK_MARGIN, z0 - MASK_MARGIN); })();
  m.onBeforeCompile = shader => {
    for (const [k, c] of Object.entries(PAL)) shader.uniforms[`c_${k}`] = { value: c };
    shader.uniforms.uMask = { value: mask ?? emptyMask };
    shader.uniforms.uMaskOrigin = { value: origin };
    shader.uniforms.uDirt = { value: pathTextures.dirt };
    shader.uniforms.uGravel = { value: pathTextures.gravel };
    shader.uniforms.uSurfaceGrain = { value: surfaceGrain };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 aFA;\nattribute vec4 aFB;\nattribute vec4 aFC;\nvarying vec4 vFA;\nvarying vec4 vFB;\nvarying vec4 vFC;\nvarying vec2 vXZ;\nvarying float vGroundHeight;\nflat varying float vTone;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFA = aFA; vFB = aFB; vFC = aFC; vTone = aFC.w; vXZ = position.xz; vGroundHeight = position.y;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        ${Object.keys(PAL).map(k => `uniform vec3 c_${k};`).join("\n")}
        uniform sampler2D uMask;
        uniform sampler2D uDirt;
        uniform sampler2D uGravel;
        uniform sampler2D uSurfaceGrain;
        uniform vec2 uMaskOrigin;
        varying vec4 vFA;
        varying vec4 vFB;
        varying vec4 vFC;
        varying vec2 vXZ;
        varying float vGroundHeight;
        flat varying float vTone;
        float cover(float field, float softness) {
          float w = max(softness, fwidth(field) * 0.75);
          return smoothstep(-w, w, field);
        }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 grain = texture2D(uSurfaceGrain, vXZ / 10.2).rgb - 0.5;
        float pn = vFA.x + grain.r * 0.16 + grain.g * 0.04;
        float pale = 1.0 - smoothstep(0.22, 0.53, pn);
        float shade = smoothstep(0.49, 0.81, pn);
        vec3 g = mix(mix(c_grass, c_grassLight, pale), c_grassDark, shade);
        float sunny = smoothstep(0.54, 0.81, grain.r + 0.42 + pale * 0.08);
        g = mix(g, c_dryGrass, sunny * 0.42);
        vec3 fo = mix(mix(c_forest, c_forestLight, pale), c_forestDark, shade);
        g = mix(g, mix(fo, c_dirt, cover(vFC.x + grain.r * 0.12, 0.11)), cover(vFA.y, 0.18));
        vec3 al = mix(mix(c_alpine, c_alpineLight, pale), c_alpineDark, shade);
        g = mix(g, al, cover(vFA.z, 0.19));
        float worn = cover(vFB.w + grain.r * 0.17 + grain.g * 0.06, 0.14);
        g = mix(g, c_hardpack * (1.0 + grain.g * 0.19 + grain.b * 0.25), worn * 0.83);
        float sand = cover(vFA.w + grain.r * 0.19, 0.24);
        float wet = cover(vFB.x + grain.r * 0.18, 0.23);
        float dune = cover(vFC.y, 0.23);
        // Attenuate ripples where the grain is below pixel size.
        float rippleA = dot(vXZ, vec2(7.5, 3.1)) + grain.r * 5.1 + grain.g * 1.8;
        float rippleB = dot(vXZ, vec2(3.9, 7.6)) - grain.r * 3.7 + grain.g * 1.4;
        float windA = smoothstep(0.0, 0.34, grain.r + 0.11) * (1.0 - smoothstep(0.6, 2.6, fwidth(rippleA)));
        float windB = smoothstep(0.06, 0.30, -grain.r) * (1.0 - smoothstep(0.6, 2.6, fwidth(rippleB)));
        vec3 drySand = mix(c_sand, c_dune, dune) * (1.0 + sin(rippleA) * windA * 0.09 + sin(rippleB) * windB * 0.055);
        g = mix(g, drySand, sand);
        g = mix(g, c_gravel * (1.0 + grain.b * 0.36), cover(vFC.z, 0.31));
        g = mix(g, c_wet, wet);
        vec3 rk = mix(mix(c_rockA, c_rockB, smoothstep(0.31, 0.62, vTone)), c_rockWarm, smoothstep(0.62, 0.85, vTone));
        float bedding = sin(vGroundHeight * 6.0 + dot(vXZ, vec2(0.3, -0.21)) + grain.r * 2.6);
        g = mix(g, rk * (1.0 + bedding * 0.060 + grain.g * 0.18), cover(vFB.y, 0.12));
        g = mix(g, c_snow, cover(vFB.z, 0.34));
        g *= 1.0 + grain.r * 0.094 + grain.g * 0.19 + grain.b * 0.14;
        // Use the antialiased road mask after the surface blend, with mild wear inside the existing boundary.
        vec3 mk = texture2D(uMask, (vXZ - uMaskOrigin) / ${MASK_SIZE.toFixed(1)}).rgb;
        float onPath = cover(mk.r - 0.53 + grain.g * 0.13, 0.38);
        if (onPath > 0.0) {
          vec2 puv = vXZ / 7.0;
          vec3 pc = mix(texture2D(uDirt, puv).rgb, texture2D(uGravel, puv * 1.13 + 0.37).rgb, smoothstep(0.35, 0.65, mk.g));
          pc *= 1.0 - 0.09 * smoothstep(0.25, 0.85, mk.b);
          pc *= 1.0 + grain.r * 0.16 + grain.b * 0.10;
          pc = mix(pc, pc * vec3(1.07, 1.06, 0.99), sand);
          g = mix(g, pc, onPath);
        }
        diffuseColor.rgb = g;`);
  };
  return m;
}
const terrainMaterial = makeTerrainMaterial(null);
export { terrainMaterial };

// --- Terrain chunks ---------------------------------------------------------------------------------------
/** Ground height with a little rocky displacement on cliffs and mountain faces (never where anyone can stand). */
export function groundHeight(x, z) {
  const y = heightAt(x, z);
  if (y < 3) return y;
  const s = slopeAt(x, z), amp = 1.7 * smooth(0.62, 1.3, s);
  let h = y;
  if (amp >= 0.02) h += (vn(x * 0.5 + 3, z * 0.5 - 9) * 0.65 + vn(x * 1.4, z * 1.4 + 4) * 0.35 - 0.5) * 2 * amp;
  // The northern backdrop: lift and sharpen the high ground into ridged summits (render only, far above any trail).
  const lift = smooth(29, 46, y) * smooth(-236, -258, z);
  if (lift > 0) {
    const r = 1 - Math.abs(vn(x * 0.055 + 11, z * 0.07 - 3) * 2 - 1), r2 = 1 - Math.abs(vn(x * 0.13 - 7, z * 0.13 + 5) * 2 - 1);
    h += lift * (r * r * 18 + r2 * 5 + (y - 29) * 0.55);
  }
  return h;
}

/** One terrain chunk mesh (receives shadows). */
export function terrainChunk(key) {
  if (!biomeGrid) buildGrids();
  const [cx, cz] = chunkCoords(key), { x0, z0 } = chunkBox(key);
  const step = stepOf(cx, cz), n = CHUNK / step + 1;
  const sides = { W: stepOf(cx - 1, cz), E: stepOf(cx + 1, cz), N: stepOf(cx, cz - 1), S: stepOf(cx, cz + 1) };
  const pos = new Float32Array(n * n * 3), fa = new Float32Array(n * n * 4), fb = new Float32Array(n * n * 4), fc = new Float32Array(n * n * 4), f = new Float32Array(12);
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
    // Slope averaged over a few units, so rock edges follow the landform instead of zig-zagging cell by cell.
    const sl = (slopeAt(x, z) * 2 + slopeAt(x + 1.5, z) + slopeAt(x - 1.5, z) + slopeAt(x, z + 1.5) + slopeAt(x, z - 1.5)) / 6;
    fieldsAt(x, z, y, sl, f);
    const q = (j * n + i) * 4;
    fa.set(f.subarray(0, 4), q); fb.set(f.subarray(4, 8), q); fc.set(f.subarray(8, 12), q);
  }
  const index = new Uint16Array((n - 1) * (n - 1) * 6);
  let k = 0;
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = a + 1, d = a + n, e = d + 1;
    index[k++] = a; index[k++] = d; index[k++] = b; index[k++] = b; index[k++] = d; index[k++] = e;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aFA", new THREE.BufferAttribute(fa, 4));
  geo.setAttribute("aFB", new THREE.BufferAttribute(fb, 4));
  geo.setAttribute("aFC", new THREE.BufferAttribute(fc, 4));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  const mask = roadMask(key);
  const mesh = new THREE.Mesh(geo, mask ? makeTerrainMaterial(mask, key) : terrainMaterial);
  if (mask) mesh.userData.own = { material: mesh.material, mask };
  mesh.receiveShadow = true;
  return mesh;
}

// --- Roads, trails and paths --------------------------------------------------------------------------------
// The whole network is rasterised into the per-chunk mask above (round caps and joins, no per-road colours or
// centre stripes), so crossings and junctions are one seamless surface. Bridge approaches end flush with the deck.
let roadRuns = null;

/** A road's centreline resampled every ~1.2 units with mitred normals: [{ x, z, nx, nz, s }]. */
export function roadSamples(road, spacing = 1.2) {
  const pts = road.points, out = [];
  let s = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], len = Math.hypot(bx - ax, bz - az), count = Math.max(1, Math.ceil(len / spacing));
    const dir = [(bx - ax) / len, (bz - az) / len];
    for (let j = i === 0 ? 0 : 1; j <= count; j++) {
      let nx = -dir[1], nz = dir[0], scale = 1;
      const joint = j === count && i < pts.length - 2 ? 1 : j === 0 && i > 0 ? -1 : 0;
      if (joint === 1) { // mitre with the next segment
        const [cx, cz] = pts[i + 2], l2 = Math.hypot(cx - bx, cz - bz), n2x = -(cz - bz) / l2, n2z = (cx - bx) / l2;
        const mx = nx + n2x, mz = nz + n2z, ml = Math.hypot(mx, mz) || 1;
        scale = Math.min(1.8, 1 / Math.max(0.3, (mx / ml) * nx + (mz / ml) * nz));
        nx = mx / ml; nz = mz / ml;
      }
      if (road.points[0][0] === pts[pts.length - 1][0] && road.points[0][1] === pts[pts.length - 1][1] && (i === 0 && j === 0 || i === pts.length - 2 && j === count)) {
        // closed loop: mitre the start/end with each other
        const [px, pz] = pts[pts.length - 2], [qx, qz] = pts[1], [ox, oz] = pts[0];
        const l1 = Math.hypot(ox - px, oz - pz), l2 = Math.hypot(qx - ox, qz - oz);
        const mx = -(oz - pz) / l1 - (qz - oz) / l2, mz = (ox - px) / l1 + (qx - ox) / l2, ml = Math.hypot(mx, mz) || 1;
        const n1x = -(oz - pz) / l1, n1z = (ox - px) / l1;
        scale = Math.min(1.8, 1 / Math.max(0.3, (mx / ml) * n1x + (mz / ml) * n1z));
        nx = mx / ml; nz = mz / ml;
      }
      out.push({ x: ax + (bx - ax) * (j / count), z: az + (bz - az) * (j / count), nx: nx * scale, nz: nz * scale, s: s + len * (j / count) });
    }
    s += len;
  }
  return out;
}

function buildRoadRuns() {
  roadRuns = [];
  // Tuck the paint under the boards so an eroded texture edge cannot leave a grass seam.
  const onBridge = ({ x, z }) => deckAt(x, z, 0.35)?.kind === "bridge";
  const stamp = p => ({ ...p, village: regionAt(p.x, p.z).biome === "village" });
  // Refine a bridge cut between centreline samples so a flat cap reaches the deck.
  const bridgeEdge = (outside, inside) => {
    let a = 0, b = 1;
    for (let i = 0; i < 8; i++) {
      const t = (a + b) / 2;
      if (onBridge({ x: outside.x + (inside.x - outside.x) * t, z: outside.z + (inside.z - outside.z) * t })) b = t;
      else a = t;
    }
    return stamp({ ...outside, x: outside.x + (inside.x - outside.x) * b, z: outside.z + (inside.z - outside.z) * b });
  };
  for (const road of MAP.roads) {
    let pts = [];
    let lastBridge = null;
    let flatStart = false;
    const flush = (flatEnd = false) => {
      if (pts.length) {
        const r = { kind: road.kind, width: road.width, pts, flatStart, flatEnd, x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
        for (const p of pts) { r.x0 = Math.min(r.x0, p.x); r.x1 = Math.max(r.x1, p.x); r.z0 = Math.min(r.z0, p.z); r.z1 = Math.max(r.z1, p.z); }
        roadRuns.push(r);
      }
      pts = [];
      flatStart = false;
    };
    for (const c of roadSamples(road)) {
      if (onBridge(c)) {
        if (pts.length) pts.push(bridgeEdge(pts.at(-1), c));
        flush(true);
        lastBridge = c;
        continue;
      }
      const deck = deckAt(c.x, c.z);
      if (deck?.kind === "pier" || !deck && waterAt(c.x, c.z)) {
        flush();
      } else {
        if (lastBridge) {
          pts.push(bridgeEdge(c, lastBridge));
          flatStart = true;
        }
        pts.push(stamp(c));
      }
      lastBridge = null;
    }
    flush();
  }
}

/** The road mask texture of a chunk (null when no road touches it). */
function roadMask(key) {
  if (!roadRuns) buildRoadRuns();
  const { x0, z0 } = chunkBox(key), lo = -MASK_MARGIN, hi = CHUNK + MASK_MARGIN;
  const runs = roadRuns.filter(r => {
    const m = r.width / 2 + 5;
    return r.x1 + m > x0 + lo && r.x0 - m < x0 + hi && r.z1 + m > z0 + lo && r.z0 - m < z0 + hi;
  });
  if (!runs.length) return null;
  const px = MASK_SIZE * MASK_PPU, canvas = document.createElement("canvas");
  canvas.width = canvas.height = px;
  const g = canvas.getContext("2d");
  g.fillStyle = "#000"; g.fillRect(0, 0, px, px);
  g.setTransform(MASK_PPU, 0, 0, MASK_PPU, (MASK_MARGIN - x0) * MASK_PPU, (MASK_MARGIN - z0) * MASK_PPU);
  g.globalCompositeOperation = "lighter";
  g.lineCap = g.lineJoin = "round";
  const trace = (pts, off = 0) => {
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo : g.moveTo).call(g, p.x + p.nx * off, p.z + p.nz * off));
    if (pts.length === 1) g.lineTo(pts[0].x + 0.001 + pts[0].nx * off, pts[0].z + pts[0].nz * off);
  };
  // R: coverage. Trails are a little narrower than roads and paths narrower still, but the same surface.
  g.strokeStyle = g.fillStyle = "#f00";
  for (const r of runs) {
    g.lineWidth = r.width;
    g.lineCap = r.flatStart || r.flatEnd ? "butt" : "round";
    trace(r.pts);
    g.stroke();
    if (r.flatStart === r.flatEnd) continue;
    const end = r.flatStart ? r.pts.at(-1) : r.pts[0];
    g.beginPath();
    g.arc(end.x, end.z, r.width / 2, 0, 2 * Math.PI);
    g.fill();
  }
  // G: village gravel, a soft falloff so the surface changes gradually.
  g.lineCap = "round";
  for (const r of runs) {
    let part = [];
    const flush = () => {
      if (part.length) for (let k = 0; k < 4; k++) { g.strokeStyle = "rgba(0,255,0,0.3)"; g.lineWidth = r.width + k * 1.6; trace(part); g.stroke(); }
      part = [];
    };
    for (const p of r.pts) { if (p.village) part.push(p); else flush(); }
    flush();
  }
  // B: faint wheel ruts along the roads.
  g.strokeStyle = "rgba(0,0,255,0.6)";
  g.lineWidth = 0.38;
  g.lineCap = "butt";
  for (const r of runs) if (r.kind === "road" && r.pts.length > 2) for (const side of [-0.95, 0.95]) { trace(r.pts, side); g.stroke(); }
  const t = new THREE.CanvasTexture(canvas);
  t.flipY = false;
  t.generateMipmaps = false;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
