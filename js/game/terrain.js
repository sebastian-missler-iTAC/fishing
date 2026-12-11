// Terrain, water, regions, scatter and the walk grid of the open world: pure functions over MAP (js/game/map.js).
// No DOM, no Three.js. Everything is built lazily on first use (buildTerrain() forces it and returns timings).
//
// Coordinates: +x east, +z south. Heights are world units (sea level is about -0.5).
// - heightAt / slopeAt / normalAt: O(1) bilinear lookups in a 1-unit height grid.
// - waterAt: which water body is at a point (pond, lakes, rivers with zone + fraction along the path, ocean).
// - regionAt / surfaceAt: region polygon (first match wins) and the footstep surface.
// - trees() / rocks(): the one deterministic scatter used by both collision and rendering.
// - isLandWalkable: a 0.5-unit walk grid (water, steep slopes, buildings, trunks, rocks, lamps, the notice board).
// - deckAt / standHeight: piers and bridges are walkable decks above the water (bridge decks arch from bank to bank).
import { MAP } from "./map.js";
import { decorSolids } from "./decor.js";
import { inMineArea, MINE_FLOOR_Y } from "./mine.js";

const B = MAP.bounds;
const X0 = B.minX, Z0 = B.minZ;
const SX = B.maxX - B.minX, SZ = B.maxZ - B.minZ; // 320 x 440
const NX = SX + 1, NZ = SZ + 1; // 1-unit height-grid vertices
export const CELL = 0.5; // walk-grid cell size
const WX = SX / CELL, WZ = SZ / CELL;

export const PIER_DECK_Y = 0.55; // piers sit about a unit above the sea
const STEEP = 0.75; // rise / run above which ground is not walkable
const WADE = 0.3; // water deeper than this blocks walking
const BLOCK = { water: 1, steep: 2, building: 4, tree: 8, rock: 16, prop: 32, edge: 64 };

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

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
const hashString = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; };
function hash2(ix, iz, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Value noise over a precomputed lattice (cell = `scale` units), so the per-vertex cost is a few array reads. */
function noiseLattice(scale, seed) {
  const w = Math.ceil(SX / scale) + 2, h = Math.ceil(SZ / scale) + 2, data = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) data[j * w + i] = hash2(i, j, seed);
  return { scale, w, sample(x, z) {
    const fx = (x - X0) / scale, fz = (z - Z0) / scale, ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz;
    const u = tx * tx * (3 - 2 * tx), v = tz * tz * (3 - 2 * tz), i = iz * w + ix;
    return lerp(lerp(data[i], data[i + 1], u), lerp(data[i + w], data[i + w + 1], u), v);
  } };
}

// --- Islets (MAP.islands) -----------------------------------------------------------------------------
/** The waterline radius of an islet in the direction `a` (radians): a gently lobed circle, so the shore is not a perfect disc. */
export const islandR = (isl, a) => isl.r * (1 + 0.1 * Math.sin(2 * a + isl.x) + 0.06 * Math.sin(3 * a + 1.3) + 0.04 * Math.sin(5 * a + isl.z));
/** Distance from an islet's centre in units of its own waterline radius there: below 1 is inside the shoreline. */
export function islandU(isl, x, z) { const dx = x - isl.x, dz = z - isl.z; return Math.hypot(dx, dz) / islandR(isl, Math.atan2(dz, dx)); }
/** The islet whose shoreline contains the point (dry land and the wading ring), or null. */
export function islandAt(x, z) {
  for (const isl of MAP.islands ?? []) if (Math.abs(x - isl.x) < isl.r * 1.3 && Math.abs(z - isl.z) < isl.r * 1.3 && islandU(isl, x, z) < 1) return isl;
  return null;
}
/** The shoreline of an islet as a closed polygon [[x, z], ...] (for foam and maps). */
export const islandOutline = (isl, n = 36) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, r = islandR(isl, a); return [isl.x + Math.cos(a) * r, isl.z + Math.sin(a) * r]; });

export function pointInPolygon(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const pi = poly[i], pj = poly[j], zi = pi[1], zj = pj[1];
    if ((zi > z) !== (zj > z) && x < ((pj[0] - pi[0]) * (z - zi)) / (zj - zi) + pi[0]) inside = !inside;
  }
  return inside;
}

/** Distance from (x, z) to segment a-b; the parameter of the nearest point (0..1) is left in `seg.t` (no allocation). */
const seg = { t: 0 };
function nearestOnSegment(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz;
  const t = len2 > 0 ? clamp(((x - ax) * dx + (z - az) * dz) / len2, 0, 1) : 0;
  seg.t = t;
  const ex = x - (ax + dx * t), ez = z - (az + dz * t);
  return Math.sqrt(ex * ex + ez * ez);
}

function makePath(points) {
  const cum = [0];
  for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  return { points, cum, total: cum[cum.length - 1] };
}

// --- Water bodies (static data prepared once) ---------------------------------------------------------
const WATER = MAP.water.map(w => {
  const body = { ...w, bbox: null, path: null };
  if (w.poly) {
    const xs = w.poly.map(p => p[0]), zs = w.poly.map(p => p[1]);
    body.bbox = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
  } else {
    body.path = makePath(w.path);
    body.half = w.width / 2;
  }
  return body;
});
// Rivers and lakes win over the ocean where they overlap (the river mouth).
const WATER_ORDER = [...WATER].sort((a, b) => (a.kind === "sea") - (b.kind === "sea"));

/** Water surface height along a river path at arc length s. */
function riverSurface(river, i, t) {
  const a = river.surfaceAt[i], b = river.surfaceAt[Math.min(i + 1, river.surfaceAt.length - 1)];
  return lerp(a, b, t);
}

// Coarse spatial index for waterAt: 8-unit cells holding the water bodies that may cover them.
const WI = 8, WIX = Math.ceil(SX / WI), WIZ = Math.ceil(SZ / WI);
const waterIndex = Array.from({ length: WIX * WIZ }, () => []);
function indexWater() {
  const add = (body, x0, z0, x1, z1) => {
    for (let cz = clamp(Math.floor((z0 - Z0) / WI), 0, WIZ - 1); cz <= clamp(Math.floor((z1 - Z0) / WI), 0, WIZ - 1); cz++)
      for (let cx = clamp(Math.floor((x0 - X0) / WI), 0, WIX - 1); cx <= clamp(Math.floor((x1 - X0) / WI), 0, WIX - 1); cx++) {
        const cell = waterIndex[cz * WIX + cx];
        if (!cell.includes(body)) cell.push(body);
      }
  };
  for (const body of WATER_ORDER) {
    if (body.bbox) add(body, ...body.bbox);
    else for (let i = 0; i < body.path.points.length - 1; i++) {
      const [ax, az] = body.path.points[i], [bx, bz] = body.path.points[i + 1];
      add(body, Math.min(ax, bx) - body.half, Math.min(az, bz) - body.half, Math.max(ax, bx) + body.half, Math.max(az, bz) + body.half);
    }
  }
  for (const cell of waterIndex) cell.sort((a, b) => WATER_ORDER.indexOf(a) - WATER_ORDER.indexOf(b));
}
indexWater();

function riverHit(river, x, z) {
  const pts = river.path.points;
  let best = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = nearestOnSegment(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (!best || d < best.d) best = { d, t: seg.t, i };
  }
  return best;
}

/** Is this point dry land of an islet (above the sea surface)? Cheap for everything far from the islets. */
function dryIslet(x, z, surfaceY) {
  for (const isl of MAP.islands ?? []) if (Math.abs(x - isl.x) < isl.r * 1.3 && Math.abs(z - isl.z) < isl.r * 1.3) return heightAt(x, z) > surfaceY;
  return false;
}

const OPEN_SEA = MAP.openSea;
const OPEN_SEA_WATER = { id: "ocean", location: "sea", kind: "sea", surfaceY: MAP.water.find(w => w.kind === "sea").surfaceY };

/**
 * The water at a point: { id, location, kind, surfaceY, zone?, t? } or null. Rivers report `t` (0 = source, 1 = mouth)
 * and the `zone` id from the river's zone fractions. Water starts at the polygon edge / half the river width.
 */
export function waterAt(x, z) {
  const cx = Math.floor((x - X0) / WI), cz = Math.floor((z - Z0) / WI);
  if (cz >= WIZ && x >= OPEN_SEA.minX && x <= OPEN_SEA.maxX && z <= OPEN_SEA.maxZ) return OPEN_SEA_WATER; // the deep sea south of the atlas
  if (cx < 0 || cz < 0 || cx >= WIX || cz >= WIZ) return null;
  for (const body of waterIndex[cz * WIX + cx]) {
    if (body.poly) {
      const [x0, z0, x1, z1] = body.bbox;
      if (x < x0 || x > x1 || z < z0 || z > z1 || !pointInPolygon(x, z, body.poly)) continue;
      if (body.kind === "sea" && dryIslet(x, z, body.surfaceY)) continue; // the sea does not cover an islet's dry land
      return { id: body.id, location: body.location, kind: body.kind, surfaceY: body.surfaceY };
    }
    const hit = riverHit(body, x, z);
    if (!hit || hit.d > body.half) continue;
    const s = body.path.cum[hit.i] + hit.t * (body.path.cum[hit.i + 1] - body.path.cum[hit.i]);
    const t = s / body.path.total;
    const zone = body.zones?.find(zn => t >= zn.from && t <= zn.to)?.id;
    return { id: body.id, location: body.location, kind: body.kind, surfaceY: riverSurface(body, hit.i, hit.t), t, ...(zone ? { zone } : {}) };
  }
  return null;
}

// --- Height grid ---------------------------------------------------------------------------------------
let grid = null; // Float32Array NX*NZ
let roadEdge = null; // Float32Array: distance to the nearest road edge (negative on the road)
let steep = null; // Uint8Array SX*SZ per 1x1 cell
let walk = null; // Uint8Array WX*WZ of BLOCK flags
let treeList = null, rockList = null;
let timings = null;

const profileAt = z => {
  const p = MAP.terrain.profile;
  if (z <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) if (z <= p[i][0]) return lerp(p[i - 1][1], p[i][1], (z - p[i - 1][0]) / (p[i][0] - p[i - 1][0]));
  return p[p.length - 1][1];
};

function bilinear(g, x, z) {
  const fx = clamp(x - X0, 0, SX), fz = clamp(z - Z0, 0, SZ);
  const ix = Math.min(Math.floor(fx), SX - 1), iz = Math.min(Math.floor(fz), SZ - 1), tx = fx - ix, tz = fz - iz;
  const i = iz * NX + ix;
  return lerp(lerp(g[i], g[i + 1], tx), lerp(g[i + NX], g[i + NX + 1], tx), tz);
}

const ROAD_STYLE = { road: { blend: 4, smooth: 8 }, trail: { blend: 3, smooth: 5 }, path: { blend: 1.6, smooth: 2 } };

/** Flatten the terrain toward a smoothed centreline height along every road, trail and path. */
function applyRoads() {
  const scrD = new Float32Array(NX * NZ).fill(Infinity), scrS = new Float32Array(NX * NZ);
  for (const road of MAP.roads) {
    const { blend, smooth: radius } = ROAD_STYLE[road.kind];
    const path = makePath(road.points), half = road.width / 2, ext = half + blend;
    // Centreline heights every unit, smoothed twice with a box filter so the road is gently graded.
    const n = Math.ceil(path.total) + 1;
    let c = new Float32Array(n);
    const posAt = s => {
      let i = 1;
      while (i < path.cum.length - 1 && path.cum[i] < s) i++;
      const t = (s - path.cum[i - 1]) / ((path.cum[i] - path.cum[i - 1]) || 1);
      return [lerp(path.points[i - 1][0], path.points[i][0], t), lerp(path.points[i - 1][1], path.points[i][1], t)];
    };
    for (let k = 0; k < n; k++) { const [px, pz] = posAt(Math.min(k, path.total)); c[k] = bilinear(grid, px, pz); }
    for (let pass = 0; pass < 2; pass++) {
      const out = new Float32Array(n);
      for (let k = 0; k < n; k++) {
        let sum = 0, cnt = 0;
        for (let j = Math.max(0, k - radius); j <= Math.min(n - 1, k + radius); j++) { sum += c[j]; cnt++; }
        out[k] = sum / cnt;
      }
      c = out;
    }
    const centre = s => { const f = clamp(s, 0, n - 1), k = Math.min(Math.floor(f), n - 2); return lerp(c[k], c[k + 1] ?? c[k], f - k); };
    const touched = [];
    for (let i = 0; i < path.points.length - 1; i++) {
      const [ax, az] = path.points[i], [bx, bz] = path.points[i + 1], segLen = path.cum[i + 1] - path.cum[i];
      const ix0 = Math.max(0, Math.floor(Math.min(ax, bx) - ext - X0)), ix1 = Math.min(SX, Math.ceil(Math.max(ax, bx) + ext - X0));
      const iz0 = Math.max(0, Math.floor(Math.min(az, bz) - ext - Z0)), iz1 = Math.min(SZ, Math.ceil(Math.max(az, bz) + ext - Z0));
      for (let iz = iz0; iz <= iz1; iz++) for (let ix = ix0; ix <= ix1; ix++) {
        const d = nearestOnSegment(X0 + ix, Z0 + iz, ax, az, bx, bz);
        const idx = iz * NX + ix;
        if (d < scrD[idx]) {
          if (scrD[idx] === Infinity) touched.push(idx);
          scrD[idx] = d;
          scrS[idx] = path.cum[i] + seg.t * segLen;
        }
      }
    }
    for (const idx of touched) {
      const d = scrD[idx], w = 1 - smooth(half, ext, d);
      if (w > 0) grid[idx] = lerp(grid[idx], centre(scrS[idx]), w);
      if (d - half < roadEdge[idx]) roadEdge[idx] = d - half;
      scrD[idx] = Infinity;
    }
  }
}

/** Signed distance (positive inside) to a polygon's edges, ignoring edges that run along the map border. */
function polygonEdges(poly, skipBorder) {
  const edges = [];
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j], [bx, bz] = poly[i];
    if (skipBorder && ((ax === bx && Math.abs(ax) === B.maxX) || (az === bz && az === B.maxZ))) continue;
    edges.push(ax, az, bx, bz);
  }
  return Float64Array.from(edges);
}
function polygonDistance(x, z, poly, edges) {
  let dmin = Infinity;
  for (let k = 0; k < edges.length; k += 4) {
    const d = nearestOnSegment(x, z, edges[k], edges[k + 1], edges[k + 2], edges[k + 3]);
    if (d < dmin) dmin = d;
  }
  return pointInPolygon(x, z, poly) ? dmin : -dmin;
}

const SHORE = {
  pond: { shore: 3, depth: 1.5, bank: 3 },
  lake: { shore: 5, depth: 1.6, bank: 4 },
  sea: { shore: 14, depth: 1.5, bank: 6 },
};

/** Carve ponds, lakes and the sea floor: sloped shores that meet the surface at the polygon edge. */
function carvePolygon(w) {
  const style = SHORE[w.kind], [bx0, bz0, bx1, bz1] = w.bbox, pad = style.bank + 1, edges = polygonEdges(w.poly, w.kind === "sea");
  const ix0 = Math.max(0, Math.floor(bx0 - pad - X0)), ix1 = Math.min(SX, Math.ceil(bx1 + pad - X0));
  const iz0 = Math.max(0, Math.floor(bz0 - pad - Z0)), iz1 = Math.min(SZ, Math.ceil(bz1 + pad - Z0));
  for (let iz = iz0; iz <= iz1; iz++) for (let ix = ix0; ix <= ix1; ix++) {
    const x = X0 + ix, z = Z0 + iz, idx = iz * NX + ix;
    const di = polygonDistance(x, z, w.poly, edges);
    if (di >= 0) {
      const depth = style.depth + (w.kind === "sea" ? 5 * smooth(10, 60, di) : 0);
      grid[idx] = lerp(w.surfaceY - 0.1, w.surfaceY - depth, smooth(0, style.shore, di));
    } else if (-di < style.bank) {
      const nat = Math.max(grid[idx], w.surfaceY - 0.05);
      grid[idx] = lerp(w.surfaceY - 0.1, nat, smooth(0, style.bank, -di));
    }
  }
}

/** Carve a river bed ~1.2 below its (falling) surface, with banks that never sit below the water. */
function carveRiver(w) {
  const path = w.path, half = w.half, reach = half + 5.5;
  const dist = new Float32Array(NX * NZ).fill(Infinity), surf = new Float32Array(NX * NZ);
  const touched = [];
  for (let i = 0; i < path.points.length - 1; i++) {
    const [ax, az] = path.points[i], [bx, bz] = path.points[i + 1];
    const ix0 = Math.max(0, Math.floor(Math.min(ax, bx) - reach - X0)), ix1 = Math.min(SX, Math.ceil(Math.max(ax, bx) + reach - X0));
    const iz0 = Math.max(0, Math.floor(Math.min(az, bz) - reach - Z0)), iz1 = Math.min(SZ, Math.ceil(Math.max(az, bz) + reach - Z0));
    for (let iz = iz0; iz <= iz1; iz++) for (let ix = ix0; ix <= ix1; ix++) {
      const d = nearestOnSegment(X0 + ix, Z0 + iz, ax, az, bx, bz), idx = iz * NX + ix;
      if (d < dist[idx]) {
        if (dist[idx] === Infinity) touched.push(idx);
        dist[idx] = d;
        surf[idx] = riverSurface(w, i, seg.t);
      }
    }
  }
  for (const idx of touched) {
    const d = dist[idx], s = surf[idx], nat = grid[idx];
    if (d > reach) continue;
    const bankTop = Math.max(nat, s + 0.3), flat = half - 1.4;
    let h;
    if (d <= flat) h = s - 1.2;
    else if (d <= half) h = lerp(s - 1.2, s - 0.1, smooth(flat, half, d));
    else if (d <= half + 2.5) h = lerp(s - 0.1, bankTop, smooth(half, half + 2.5, d));
    else h = lerp(bankTop, nat, smooth(half + 2.5, reach, d));
    grid[idx] = h;
  }
}

/**
 * Carve a decorative stream (MAP.streams): a shallow bed whose banks meet the surface exactly at `halfAt`, so the view's
 * ribbon has no gaps. It never digs into lake polygons or raises cells that already fall away (the cliff at the lip).
 */
function carveStream(s) {
  const pts = s.path, lakes = WATER.filter(w => w.poly), reach = Math.max(...s.halfAt) + 2.2;
  const best = new Map();
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const ix0 = Math.max(0, Math.floor(Math.min(ax, bx) - reach - X0)), ix1 = Math.min(SX, Math.ceil(Math.max(ax, bx) + reach - X0));
    const iz0 = Math.max(0, Math.floor(Math.min(az, bz) - reach - Z0)), iz1 = Math.min(SZ, Math.ceil(Math.max(az, bz) + reach - Z0));
    for (let iz = iz0; iz <= iz1; iz++) for (let ix = ix0; ix <= ix1; ix++) {
      const d = nearestOnSegment(X0 + ix, Z0 + iz, ax, az, bx, bz), idx = iz * NX + ix, cur = best.get(idx);
      if (!cur || d < cur.d) best.set(idx, { d, surf: lerp(s.surfaceAt[i], s.surfaceAt[i + 1], seg.t), half: lerp(s.halfAt[i], s.halfAt[i + 1], seg.t) });
    }
  }
  for (const [idx, { d, surf, half }] of best) {
    const x = X0 + (idx % NX), z = Z0 + Math.floor(idx / NX), nat = grid[idx];
    if (d > half + 2.2 || lakes.some(w => pointInPolygon(x, z, w.poly))) continue;
    const floor = surf - s.depth;
    let h;
    if (d <= half - 0.4) h = Math.min(nat, floor);
    else if (d <= half) h = Math.min(nat, lerp(floor, surf - 0.05, smooth(half - 0.4, half, d)));
    else if (nat < surf - 0.6) continue;
    else h = lerp(surf - 0.05, Math.max(nat, surf + 0.12), smooth(half, half + 2.2, d));
    grid[idx] = h;
  }
}

/** Raise an islet out of the sea floor: a flat crown, a soft rolling slope to the waterline and a shelf that fades into the sea bed. */
function raiseIsland(isl, noise) {
  const sea = MAP.water.find(w => w.kind === "sea").surfaceY, reach = isl.r * 1.4 + 2;
  for (let iz = Math.max(0, Math.floor(isl.z - reach - Z0)); iz <= Math.min(SZ, Math.ceil(isl.z + reach - Z0)); iz++) {
    for (let ix = Math.max(0, Math.floor(isl.x - reach - X0)); ix <= Math.min(SX, Math.ceil(isl.x + reach - X0)); ix++) {
      const x = X0 + ix, z = Z0 + iz, u = islandU(isl, x, z), idx = iz * NX + ix;
      if (u >= 1.9) continue;
      const bump = (noise.sample(x, z) - 0.5) * 0.5 * smooth(1, 0.55, u); // a little roll on the slopes
      const h = u < 1 ? lerp(sea, isl.top, smooth(1, 0.28, u)) + bump : lerp(sea, grid[idx], smooth(1, 1.9, u));
      if (h > grid[idx]) grid[idx] = h;
    }
  }
}

function buildHeights() {
  grid = new Float32Array(NX * NZ);
  roadEdge = new Float32Array(NX * NZ).fill(999);
  const { peaks, pads } = MAP.terrain;
  const noiseA = noiseLattice(7, 11), noiseB = noiseLattice(2.7, 29);
  const profile = new Float32Array(NZ);
  for (let iz = 0; iz < NZ; iz++) profile[iz] = profileAt(Z0 + iz);
  for (let iz = 0; iz < NZ; iz++) {
    const z = Z0 + iz;
    // Only the peaks and pads that reach this row.
    const rowPeaks = peaks.filter(p => Math.abs(z - p.z) < p.r);
    const rowPads = pads.filter(p => Math.abs(z - p.z) <= p.rz + p.blend);
    const fade = 1 - smooth(86, 96, z);
    for (let ix = 0; ix < NX; ix++) {
      const x = X0 + ix;
      let h = profile[iz];
      for (const p of rowPeaks) {
        const dx = x - p.x, dz = z - p.z, d2 = dx * dx + dz * dz;
        if (d2 < p.r * p.r) { const t = 1 - Math.sqrt(d2) / p.r; h += p.h * t * t * (3 - 2 * t); }
      }
      let padW = 0;
      for (const p of rowPads) {
        const dx = x - p.x, dz = z - p.z;
        if (dx > p.rx + p.blend || dx < -p.rx - p.blend) continue;
        const e = Math.sqrt((dx * dx) / (p.rx * p.rx) + (dz * dz) / (p.rz * p.rz));
        const w = e <= 1 ? 1 : 1 - smooth(0, p.blend, Math.sqrt(dx * dx + dz * dz) * (1 - 1 / e));
        if (w > 0) { h += (p.h - h) * w; if (w > padW) padW = w; }
      }
      // A little rolling noise off the pads (and away from the sea).
      if (padW < 1 && fade > 0) {
        const n = (noiseA.sample(x, z) * 0.7 + noiseB.sample(x, z) * 0.3 - 0.5) * 1.2;
        h += n * (1 - padW) * fade;
      }
      grid[iz * NX + ix] = h;
    }
  }
  applyRoads();
  for (const w of WATER) if (w.poly) carvePolygon(w);
  for (const w of WATER) if (w.path) carveRiver(w);
  for (const s of MAP.streams ?? []) carveStream(s);
  for (const isl of MAP.islands ?? []) raiseIsland(isl, noiseB);
  // Steepness per 1x1 cell.
  steep = new Uint8Array(SX * SZ);
  for (let iz = 0; iz < SZ; iz++) for (let ix = 0; ix < SX; ix++) {
    const i = iz * NX + ix, h00 = grid[i], h10 = grid[i + 1], h01 = grid[i + NX], h11 = grid[i + NX + 1];
    const gx = (h10 + h11 - h00 - h01) / 2, gz = (h01 + h11 - h00 - h10) / 2;
    steep[iz * SX + ix] = gx * gx + gz * gz > STEEP * STEEP ? 1 : 0;
  }
}

function ensureHeights() { if (!grid) buildHeights(); }

export function heightAt(x, z) { if (inMineArea(x, z)) return MINE_FLOOR_Y; ensureHeights(); return bilinear(grid, x, z); } // the Old Mine is a flat room far outside the map

export function slopeAt(x, z) {
  const e = 0.5;
  return Math.hypot(heightAt(x + e, z) - heightAt(x - e, z), heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
}

/** Unit surface normal [nx, ny, nz] (for vehicles later). */
export function normalAt(x, z) {
  const e = 0.5;
  const gx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), gz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
  const l = Math.hypot(gx, 1, gz);
  return [-gx / l, 1 / l, -gz / l];
}

// --- Regions and surfaces ------------------------------------------------------------------------------
/** The first region whose polygon contains the point (the last one is a full-map fallback). */
export function regionAt(x, z) {
  if (z > B.maxZ && z <= OPEN_SEA.maxZ) return MAP.regions.find(r => r.id === "ocean") ?? MAP.regions[MAP.regions.length - 1]; // the deep sea south of the atlas
  for (const r of MAP.regions) if (pointInPolygon(x, z, r.poly)) return r;
  return MAP.regions[MAP.regions.length - 1];
}

export const roads = () => MAP.roads;
export const bridges = () => MAP.bridges;
export const piers = () => MAP.buildings.filter(b => b.kind === "pier");

// Decks that finished village projects add at runtime (js/game/projects.js projectDecks): { id, x, z, w, d, ry, y } piers over water.
// They act exactly like the map's piers: walkable, a deck to stand on, not water for casting. Empty in tools and new games.
// A deck may slope: `y0` at its local -z end and `y1` at +z (the arched Island Bridge is a chain of such ramps), else `y` is flat.
let extraDecks = [];
export let decksVersion = 0; // counts changes of the extra decks (the boats' navigation field is rebuilt when it moves)
export function setExtraDecks(decks) {
  const next = decks.map(d => ({ ...d, kind: "pier" }));
  if (JSON.stringify(next) === JSON.stringify(extraDecks)) return; // unchanged: keep the walk grid
  extraDecks = next;
  decksVersion++;
  walk = null;
}

/** Distance to the nearest road/trail/path edge (negative on it). */
export function roadEdgeAt(x, z) { ensureHeights(); return bilinear(roadEdge, x, z); }

// Local-frame helpers for rotated rectangles (Three.js yaw: local +z -> world (sin ry, cos ry)).
const toLocal = (b, x, z) => {
  const dx = x - b.x, dz = z - b.z, c = Math.cos(b.ry), s = Math.sin(b.ry);
  return [dx * c - dz * s, dx * s + dz * c];
};

// Bridge decks follow the ground: they start at the terrain height at each end and arch up in the middle just
// enough to clear the water (no step where the planks meet the bank).
const bridgeShapes = {};
function bridgeShape(b) {
  if (!bridgeShapes[b.id]) {
    const dx = Math.sin(b.ry) * b.length / 2, dz = Math.cos(b.ry) * b.length / 2;
    const hA = heightAt(b.x - dx, b.z - dz), hB = heightAt(b.x + dx, b.z + dz); // A at local -z, B at local +z
    const surface = waterAt(b.x, b.z)?.surfaceY ?? -Infinity;
    bridgeShapes[b.id] = { hA, hB, arch: Math.max(0, surface + 0.7 - (hA + hB) / 2) };
  }
  return bridgeShapes[b.id];
}
/** Deck height of a bridge at local position `lz` along its length (-length/2 .. length/2). */
export function bridgeHeightAt(b, lz = 0) {
  const { hA, hB, arch } = bridgeShape(b), u = clamp(lz / b.length + 0.5, 0, 1), t = u * 2 - 1;
  return lerp(hA, hB, u) + arch * (1 - t * t);
}

/** The pier or bridge deck at a point: { kind, id, y } or null. `inset` shrinks the deck (walking margin). */
export function deckAt(x, z, inset = 0) {
  for (const b of MAP.buildings) {
    if (b.kind !== "pier") continue;
    const [lx, lz] = toLocal(b, x, z);
    if (Math.abs(lx) <= b.w / 2 - inset && Math.abs(lz) <= b.d / 2 - inset) return { kind: "pier", id: b.id, y: PIER_DECK_Y };
  }
  for (const b of extraDecks) {
    const [lx, lz] = toLocal(b, x, z);
    if (Math.abs(lx) <= b.w / 2 - inset && Math.abs(lz) <= b.d / 2 - inset) return { kind: "pier", id: b.id, y: b.y1 === undefined ? b.y ?? PIER_DECK_Y : lerp(b.y0, b.y1, clamp(lz / b.d + 0.5, 0, 1)) };
  }
  for (const b of MAP.bridges) {
    const [lx, lz] = toLocal(b, x, z);
    if (Math.abs(lx) <= b.width / 2 - inset && Math.abs(lz) <= b.length / 2 - inset) return { kind: "bridge", id: b.id, y: bridgeHeightAt(b, lz) };
  }
  return null;
}

/** Height a character stands at: the deck of a pier or bridge, otherwise the ground. */
// The walk grid (0.5 m cells) lets you stand up to ~0.15 m past a deck's edge; a small margin keeps you on the planks there
// instead of dropping to the lake bed.
export function standHeight(x, z) { return deckAt(x, z, -0.3)?.y ?? heightAt(x, z); }

/** Footstep surface: "wood" | "sand" | "path" | "grass" | "stone". */
export function surfaceAt(x, z) {
  if (deckAt(x, z)) return "wood";
  if (roadEdgeAt(x, z) <= 0.1) return "path";
  const biome = regionAt(x, z).biome;
  if (biome === "beach" || biome === "sea") return "sand";
  if (biome === "mountain" || slopeAt(x, z) > 0.8) return "stone";
  return "grass";
}

// --- Scatter -------------------------------------------------------------------------------------------
let noScatter = null; // Uint8Array SX*SZ: 1 = keep trees and rocks out (buildings, POIs, roads)
let noDetail = null; // Uint8Array SX*SZ: 1 = keep small ground detail out (building footprints + 1, piers)

function markNoScatter() {
  noScatter = new Uint8Array(SX * SZ);
  noDetail = new Uint8Array(SX * SZ);
  const mark = (x0, z0, x1, z1, test, into = noScatter) => {
    for (let iz = Math.max(0, Math.floor(z0 - Z0)); iz <= Math.min(SZ - 1, Math.ceil(z1 - Z0)); iz++)
      for (let ix = Math.max(0, Math.floor(x0 - X0)); ix <= Math.min(SX - 1, Math.ceil(x1 - X0)); ix++)
        if (test(X0 + ix + 0.5, Z0 + iz + 0.5)) into[iz * SX + ix] = 1;
  };
  for (const b of MAP.buildings) {
    const r = Math.hypot(b.w, b.d) / 2 + 2.5;
    mark(b.x - r, b.z - r, b.x + r, b.z + r, (x, z) => { const [lx, lz] = toLocal(b, x, z); return Math.abs(lx) < b.w / 2 + 2 && Math.abs(lz) < b.d / 2 + 2; });
    mark(b.x - r, b.z - r, b.x + r, b.z + r, (x, z) => { const [lx, lz] = toLocal(b, x, z); return Math.abs(lx) < b.w / 2 + 1 && Math.abs(lz) < b.d / 2 + 1.2; }, noDetail);
  }
  mark(-9.5, -9.5, 9.5, 9.5, () => true, noDetail); // the cobbled plaza
  for (const p of MAP.pois) mark(p.x - 2.6, p.z - 2.6, p.x + 2.6, p.z + 2.6, (x, z) => Math.hypot(x - p.x, z - p.z) < 2.5);
  for (const [, x, z, s, ry, w, d] of MAP.roadside) {
    const r = Math.hypot(w, d) * s / 2 + 1.5;
    const within = padding => (px, pz) => {
      const [lx, lz] = toLocal({ x, z, ry }, px, pz);
      return Math.abs(lx) < w * s / 2 + padding && Math.abs(lz) < d * s / 2 + padding;
    };
    mark(x - r, z - r, x + r, z + r, within(1.5));
    mark(x - r, z - r, x + r, z + r, within(0.35), noDetail);
  }
  for (let iz = 0; iz < SZ; iz++) for (let ix = 0; ix < SX; ix++) {
    // Cell centre: the road edge distance of the surrounding vertices (min) is a safe bound.
    const i = iz * NX + ix;
    if (Math.min(roadEdge[i], roadEdge[i + 1], roadEdge[i + NX], roadEdge[i + NX + 1]) < 1.9) noScatter[iz * SX + ix] = 1;
  }
}

function scatterOk(x, z, maxSlope) {
  ensureHeights();
  if (!noScatter) markNoScatter();
  const ix = Math.floor(x - X0), iz = Math.floor(z - Z0);
  if (ix < 1 || iz < 1 || ix >= SX - 1 || iz >= SZ - 1 || noScatter[iz * SX + ix]) return false;
  if (waterAt(x, z) || waterAt(x + 1.2, z) || waterAt(x - 1.2, z) || waterAt(x, z + 1.2) || waterAt(x, z - 1.2)) return false;
  if (heightAt(x, z) < -0.2) return false;
  return slopeAt(x, z) <= maxSlope;
}

const polygonArea = poly => Math.abs(poly.reduce((s, [x, z], i) => { const [x2, z2] = poly[(i + 1) % poly.length]; return s + (x * z2 - x2 * z); }, 0)) / 2;
const rounded = n => Math.round(n * 100) / 100;
const inStand = (x, z, [cx, cz, rx, rz]) => ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2 < 1;
const inGlade = (x, z, [cx, cz, r]) => Math.hypot(x - cx, z - cz) < r;

/** Woodland profile for local understory and tree types, without changing map or hunting region boundaries. */
export function woodlandAt(x, z) {
  return MAP.woodlandPatches.find(p => p.stands.some(s => inStand(x, z, s))
    && !inGlade(x, z, p.glade)
    && !p.exclude?.includes(regionAt(x, z).id));
}

function patchTree(patch, x, z, kind, scale) {
  if (!patch) return [scale, kind];
  const roll = hash2(Math.round(x * 100), Math.round(z * 100), 0x7ea);
  const localKind = patch.kinds[Math.floor(roll * patch.kinds.length)];
  if (localKind === "sapling") return [scale * 0.53, localKind];
  if (localKind === "oldOak") return [scale * 1.12, localKind];
  return [scale, localKind];
}

function scatterForests() {
  const trees = [], hash = new Map();
  const near = (x, z, r) => {
    const cx = Math.floor(x / 3), cz = Math.floor(z / 3);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++)
      for (const [tx, tz] of hash.get((cx + dx + 200) * 1000 + cz + dz + 200) ?? []) if (Math.hypot(x - tx, z - tz) < r) return true;
    return false;
  };
  const put = (x, z, s, kind) => {
    trees.push([rounded(x), rounded(z), rounded(s), kind]);
    const key = (Math.floor(x / 3) + 200) * 1000 + Math.floor(z / 3) + 200;
    if (!hash.has(key)) hash.set(key, []);
    hash.get(key).push([x, z]);
  };
  for (const f of MAP.forests) {
    const rng = mulberry(hashString(f.id) ^ 0x7ee5);
    const xs = f.poly.map(p => p[0]), zs = f.poly.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const want = Math.round((polygonArea(f.poly) * f.density) / 100);
    let made = 0;
    for (let tries = 0; made < want && tries < want * 6; tries++) {
      const x = lerp(x0, x1, rng()), z = lerp(z0, z1, rng());
      const kind = f.kinds[Math.floor(rng() * f.kinds.length)], scale = 0.85 + rng() * 0.5;
      if (!pointInPolygon(x, z, f.poly) || near(x, z, 1.9) || !scatterOk(x, z, 0.5)) continue;
      put(x, z, ...patchTree(woodlandAt(x, z), x, z, kind, scale));
      made++;
    }
  }
  // Alpine pines: dark, slim pines dotted over the Mountain Lake plateau and the lower slopes of the peaks.
  const rng = mulberry(0xa1b1);
  for (let z = -292; z < -196; z += 5) for (let x = -156; x < 156; x += 5) {
    const px = x + rng() * 5, pz = z + rng() * 5, roll = rng(), scale = 0.8 + rng() * 0.55;
    const r = regionAt(px, pz).id;
    if (r !== "mountainLake" && r !== "peaks" && r !== "highlands") continue;
    if (roll > (r === "mountainLake" ? 0.3 : 0.24) || near(px, pz, 2.2) || !scatterOk(px, pz, 0.45)) continue;
    if (waterAt(px + 3, pz) || waterAt(px - 3, pz) || waterAt(px, pz + 3) || waterAt(px, pz - 3)) continue; // open shores
    put(px, pz, ...patchTree(woodlandAt(px, pz), px, pz, "alpine", scale));
  }
  for (const [x, z, s, kind] of MAP.landmarkTrees) {
    if (!near(x, z, 2.4) && scatterOk(x, z, 0.5)) put(x, z, s, kind);
  }
  // Fill the stands in place, keeping a continuous trail verge and leaving enough room between trunks.
  for (const patch of MAP.woodlandPatches) {
    const rng = mulberry(hashString(patch.id) ^ 0x8bee);
    for (const [cx, cz, rx, rz] of patch.stands) {
      const target = Math.round(patch.extra / patch.stands.length);
      let made = 0;
      for (let tries = 0; made < target && tries < target * 20; tries++) {
        const x = cx + (rng() * 2 - 1) * rx, z = cz + (rng() * 2 - 1) * rz, scale = 0.82 + rng() * 0.53;
        if (woodlandAt(x, z) !== patch || near(x, z, 2.95) || roadEdgeAt(x, z) < 2.6 || !scatterOk(x, z, 0.49)) continue;
        if ([[-3, 0], [3, 0], [0, -3], [0, 3]].some(([dx, dz]) => waterAt(x + dx, z + dz))) continue;
        put(x, z, ...patchTree(patch, x, z, null, scale));
        made++;
      }
    }
  }
  return trees;
}

function scatterRocks() {
  const rocks = [], rng = mulberry(0x20c4);
  const odds = { forest: 0.045, mountain: 0.1, village: 0, meadow: 0.012, beach: 0.012, river: 0.03 };
  for (let i = 0; i < 6000; i++) {
    const x = lerp(B.minX + 2, B.maxX - 2, rng()), z = lerp(B.minZ + 2, B.maxZ - 2, rng()), roll = rng(), scale = 0.6 + rng() * 1.0;
    if (roll > (odds[regionAt(x, z).biome] ?? 0)) continue;
    if (!scatterOk(x, z, 0.9)) continue;
    rocks.push([Math.round(x * 100) / 100, Math.round(z * 100) / 100, Math.round(scale * 100) / 100]);
  }
  // Alpine boulders: the plateau and the peaks' feet are rocky, not a meadow.
  const rngB = mulberry(0xb0a1d);
  for (let z = -296; z < -200; z += 6) for (let x = -156; x < 156; x += 6) {
    const px = x + rngB() * 6, pz = z + rngB() * 6, roll = rngB(), scale = 0.7 + rngB() * 1.1;
    const r = regionAt(px, pz).id;
    if ((r !== "mountainLake" && r !== "peaks" && r !== "highlands") || roll > (r === "highlands" ? 0.3 : 0.2) || !scatterOk(px, pz, 0.8)) continue;
    rocks.push([Math.round(px * 100) / 100, Math.round(pz * 100) / 100, Math.round(scale * 100) / 100]);
  }
  for (const [x, z, s] of MAP.landmarkRocks) {
    const clear = ([tx, tz]) => Math.hypot(tx - x, tz - z) > 2.4;
    if (scatterOk(x, z, 0.62) && roadEdgeAt(x, z) > 2.4 && rocks.every(clear) && trees().every(clear)) {
      rocks.push([x, z, s]);
    }
  }
  return rocks;
}

// Signposts where trails and roads meet (solid: a post you walk around).
// Hunting hides (raised wooden blinds) in the hunting grounds: [x, z, yaw]. Placed on the nearest free, flat spot.
const HIDES = [[146, -92, -1.2], [-128, 4, 1.4], [138, 22, -1.9]];
// Region-specific solid decoration (overrides the biome odds): the heath has hay bales, the marsh has bog pools.
const REGION_DECOR = {
  farBank: { bush: 0.05, haybale: 0.08, stump: 0.004 },
  westmoor: { bush: 0.035, pool: 0.07, log: 0.006 },
};
const SIGNPOSTS = [[-30, -6], [0, -168], [-36, -194], [24, -222], [-60, -82], [-118, -106], [104, -20], [136, -22], [-96, 80], [-2, 80], [7, -130], [98, -106]];

/**
 * Solid decoration that is not a tree or a rock: bushes, fallen logs, stumps, driftwood and signposts.
 * [type, x, z, scale, yaw]. Deterministic; the walk grid blocks them and environment.js renders them.
 */
function scatterDecor() {
  const out = [], rng = mulberry(0xdec0);
  const treeHash = new Map();
  for (const [x, z] of trees()) {
    const key = (Math.floor(x / 4) + 100) * 1000 + Math.floor(z / 4) + 100;
    if (!treeHash.has(key)) treeHash.set(key, []);
    treeHash.get(key).push([x, z]);
  }
  const clear = (x, z, r) => {
    const cx = Math.floor(x / 4), cz = Math.floor(z / 4);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++)
      for (const [tx, tz] of treeHash.get((cx + dx + 100) * 1000 + cz + dz + 100) ?? []) if (Math.hypot(x - tx, z - tz) < r) return false;
    for (const [, ox, oz] of out) if (Math.abs(ox - x) < r && Math.abs(oz - z) < r) return false;
    return true;
  };
  // Signposts a few steps off the road at junctions.
  for (const [jx, jz] of SIGNPOSTS) {
    for (let a = 0; a < 8; a++) {
      const x = jx + Math.cos(a * 0.785 + 0.4) * 4.2, z = jz + Math.sin(a * 0.785 + 0.4) * 4.2;
      if (roadEdgeAt(x, z) < 0.9 || roadEdgeAt(x, z) > 2.2 || waterAt(x, z) || slopeAt(x, z) > 0.4) continue;
      out.push(["signpost", Math.round(x * 100) / 100, Math.round(z * 100) / 100, 1, Math.round(Math.atan2(jx - x, jz - z) * 100) / 100]);
      break;
    }
  }
  // Hides: a few steps off where they are drawn on the map, wherever the ground is free and flat.
  for (const [hx, hz, ry] of HIDES) {
    for (let a = 0; a < 24; a++) {
      const r = a === 0 ? 0 : 2 + a * 0.8, x = hx + Math.cos(a * 2.4) * r, z = hz + Math.sin(a * 2.4) * r;
      if (!scatterOk(x, z, 0.25) || !clear(x, z, 2.6) || roadEdgeAt(x, z) < 3) continue;
      out.push(["hide", Math.round(x * 100) / 100, Math.round(z * 100) / 100, 1, ry]);
      break;
    }
  }
  const odds = {
    forest: { bush: 0.12, log: 0.03, stump: 0.035 }, meadow: { bush: 0.035, log: 0, stump: 0.004 },
    village: { bush: 0.03, log: 0, stump: 0 }, river: { bush: 0.04, log: 0.01, stump: 0 }, beach: { driftwood: 0.035 }, mountain: { bush: 0.015 },
  };
  for (let z = B.minZ + 2; z < B.maxZ - 6; z += 4) for (let x = B.minX + 2; x < B.maxX - 6; x += 4) {
    const px = x + rng() * 4, pz = z + rng() * 4, roll = rng(), scale = 0.8 + rng() * 0.45, ry = Math.round(rng() * 628) / 100;
    const region = regionAt(px, pz);
    const o = REGION_DECOR[region.id] ?? odds[region.biome];
    if (!o) continue;
    let type = null, acc = 0;
    for (const [t, p] of Object.entries(o)) { acc += p; if (roll < acc) { type = t; break; } }
    if (!type) continue;
    if (type === "driftwood" && (pz < 66 || heightAt(px, pz) < 0.15)) continue;
    const flat = type === "bush" ? 0.5 : type === "pool" ? 0.14 : 0.35, room = type === "bush" ? 1.6 : type === "pool" ? 3.6 * scale : 2.2;
    if (!scatterOk(px, pz, flat) || !clear(px, pz, room)) continue;
    if (type === "pool" && (roadEdgeAt(px, pz) < 4 || !scatterOk(px + 2, pz, flat) || !scatterOk(px - 2, pz, flat) || !scatterOk(px, pz + 2, flat) || !scatterOk(px, pz - 2, flat))) continue;
    out.push([type, Math.round(px * 100) / 100, Math.round(pz * 100) / 100, Math.round(scale * 100) / 100, ry]);
  }
  return out;
}
let decorList = null;
/** Solid decoration: [type, x, z, scale, yaw] with type bush | log | stump | driftwood | signpost | haybale | pool | hide. */
export function decor() { ensureHeights(); return (decorList ??= scatterDecor()); }

/**
 * May small, walk-through ground detail (tufts, flowers, ferns, pebbles) go here? Keeps off water (by `water`
 * units), off roads (by `road` units; negative lets it onto the verge), off building footprints and the plaza.
 */
export function detailOk(x, z, { road = 0.35, water = 0.6, slope = 0.6 } = {}) {
  ensureHeights();
  if (!noScatter) markNoScatter();
  const ix = Math.floor(x - X0), iz = Math.floor(z - Z0);
  if (ix < 1 || iz < 1 || ix >= SX - 1 || iz >= SZ - 1 || noDetail[iz * SX + ix]) return false;
  if (bilinear(roadEdge, x, z) < road) return false;
  if (waterAt(x, z) || (water > 0 && (waterAt(x + water, z) || waterAt(x - water, z) || waterAt(x, z + water) || waterAt(x, z - water)))) return false;
  if (deckAt(x, z, -0.4)) return false;
  return slopeAt(x, z) <= slope;
}

/** Tree scatter from MAP.forests: [x, z, scale, kind]. Deterministic; collision and rendering share it. */
export function trees() { ensureHeights(); return (treeList ??= scatterForests()); }
/** Rock scatter in forests, mountains and the odd meadow: [x, z, scale]. */
export function rocks() { ensureHeights(); return (rockList ??= scatterRocks()); }

// --- Walk grid -----------------------------------------------------------------------------------------
/** Solid scenery that is not part of MAP: the notice board and the plaza lamps (see world.js). */
const extraSolids = { rects: [], circles: [] };
/** Solid circles that only exist at runtime (the Falls entrance once the Old Mine is open): [{ x, z, r }]. */
let dynamicCircles = [];
export function setDynamicSolids(circles) {
  if (JSON.stringify(circles) === JSON.stringify(dynamicCircles)) return; // unchanged: keep the walk grid
  dynamicCircles = circles;
  walk = null;
}
export function setSolids(rects, circles) { extraSolids.rects = rects; extraSolids.circles = circles; walk = null; }

function buildWalk() {
  ensureHeights();
  walk = new Uint8Array(WX * WZ);
  const cellIndex = (x, z) => [Math.floor((x - X0) / CELL), Math.floor((z - Z0) / CELL)];
  // Slope + border.
  for (let iz = 0; iz < WZ; iz++) for (let ix = 0; ix < WX; ix++) {
    const edge = ix < 2 || iz < 2 || ix >= WX - 2 || iz >= WZ - 2;
    walk[iz * WX + ix] = edge ? BLOCK.edge : steep[(iz >> 1) * SX + (ix >> 1)] ? BLOCK.steep : 0;
  }
  const eachCell = (x0, z0, x1, z1, fn) => {
    const [a, b] = cellIndex(x0, z0), [c, d] = cellIndex(x1, z1);
    for (let iz = Math.max(0, b); iz <= Math.min(WZ - 1, d); iz++) for (let ix = Math.max(0, a); ix <= Math.min(WX - 1, c); ix++)
      fn(ix, iz, X0 + (ix + 0.5) * CELL, Z0 + (iz + 0.5) * CELL);
  };
  // Water deeper than a wading depth.
  for (const w of WATER) {
    if (w.bbox) {
      eachCell(...w.bbox, (ix, iz, x, z) => { if (pointInPolygon(x, z, w.poly) && w.surfaceY - bilinear(grid, x, z) > WADE) walk[iz * WX + ix] |= BLOCK.water; });
    } else {
      const pts = w.path.points;
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
        eachCell(Math.min(ax, bx) - w.half, Math.min(az, bz) - w.half, Math.max(ax, bx) + w.half, Math.max(az, bz) + w.half, (ix, iz, x, z) => {
          if (walk[iz * WX + ix] & BLOCK.water) return;
          const d = nearestOnSegment(x, z, ax, az, bx, bz);
          if (d <= w.half && riverSurface(w, i, seg.t) - bilinear(grid, x, z) > WADE) walk[iz * WX + ix] |= BLOCK.water;
        });
      }
    }
  }
  const setRect = (b, hw, hd, flag) => {
    const r = Math.hypot(hw, hd);
    eachCell(b.x - r, b.z - r, b.x + r, b.z + r, (ix, iz, x, z) => { const [lx, lz] = toLocal(b, x, z); if (Math.abs(lx) <= hw && Math.abs(lz) <= hd) walk[iz * WX + ix] |= flag; });
  };
  const setCircle = (cx, cz, r, flag) => eachCell(cx - r, cz - r, cx + r, cz + r, (ix, iz, x, z) => { if (Math.hypot(x - cx, z - cz) <= r) walk[iz * WX + ix] |= flag; });
  for (const r of extraSolids.rects) setRect({ x: r.x, z: r.z, ry: r.ry ?? 0 }, r.w / 2 + 0.25, r.d / 2 + 0.25, BLOCK.prop);
  for (const c of extraSolids.circles) setCircle(c.x, c.z, c.r, BLOCK.prop);
  for (const c of dynamicCircles) setCircle(c.x, c.z, c.r, BLOCK.prop);
  // Building walls, their decor and the plaza furniture, all from decor.js (the same data the models are drawn from).
  // The walk grid only tests a cell centre, so objects get a small margin.
  for (const r of decorSolids()) setRect(r, r.w / 2 + (r.wall ? 0.25 : 0.2), r.d / 2 + (r.wall ? 0.25 : 0.2), r.wall ? BLOCK.building : BLOCK.prop);
  for (const [, x, z, s, ry, w, d] of MAP.roadside) setRect({ x, z, ry }, w * s / 2 + 0.18, d * s / 2 + 0.18, BLOCK.prop);
  for (const isl of MAP.islands ?? []) for (const [, x, z, , , r] of isl.props) if (r) setCircle(x, z, r, BLOCK.prop); // palms, the hut, the cairn, boulders
  for (const [x, z, s] of trees()) setCircle(x, z, 0.5 * s + 0.3, BLOCK.tree);
  for (const [x, z, s] of rocks()) setCircle(x, z, 0.85 * s + 0.25, BLOCK.rock);
  for (const [type, x, z, s, ry] of decor()) {
    if (type === "bush") setCircle(x, z, 0.62 * s, BLOCK.prop);
    else if (type === "stump") setCircle(x, z, 0.5 * s, BLOCK.prop);
    else if (type === "signpost") setCircle(x, z, 0.3, BLOCK.prop);
    else if (type === "haybale") setCircle(x, z, 0.75 * s, BLOCK.prop);
    else if (type === "pool") setCircle(x, z, 1.9 * s, BLOCK.water);
    else if (type === "hide") setCircle(x, z, 1.25, BLOCK.prop);
    else for (const t of [-0.55, 0.55]) setCircle(x + Math.cos(ry) * t * s, z - Math.sin(ry) * t * s, 0.36 * s, BLOCK.prop); // logs lie along local x
  }
  // Decks are walkable over water and across the banks.
  const clearDeck = (b, hw, hd) => {
    const r = Math.hypot(hw, hd);
    eachCell(b.x - r, b.z - r, b.x + r, b.z + r, (ix, iz, x, z) => {
      const [lx, lz] = toLocal(b, x, z);
      if (Math.abs(lx) <= hw && Math.abs(lz) <= hd) walk[iz * WX + ix] &= ~(BLOCK.water | BLOCK.steep);
    });
  };
  const decks = [...piers(), ...extraDecks];
  for (const b of decks) clearDeck(b, b.w / 2 - 0.2, b.d / 2 - 0.1);
  for (const b of MAP.bridges) clearDeck(b, b.width / 2 - 0.15, b.length / 2);
  // Pier sides are a wall: a deck stands above the bank, so you climb on only at its shore end (the end with the higher
  // ground). A 0.75 band (more than a cell diagonal) just outside both long sides and the water end is blocked, except
  // where it lies on another deck (a pier meeting its end platform).
  const onDeck = (x, z) => decks.some(d => { const [lx, lz] = toLocal(d, x, z); return Math.abs(lx) <= d.w / 2 - 0.2 && Math.abs(lz) <= d.d / 2 - 0.1; });
  for (const b of decks) {
    const hw = b.w / 2 - 0.2, hd = b.d / 2 - 0.1, band = 0.75, r = Math.hypot(hw + band, hd + band);
    const endH = sign => { const c = Math.cos(b.ry), s = Math.sin(b.ry), lz = sign * (hd + 1); return heightAt(b.x + lz * s, b.z + lz * c); };
    const shore = endH(1) > endH(-1) ? 1 : -1; // the open end
    eachCell(b.x - r, b.z - r, b.x + r, b.z + r, (ix, iz, x, z) => {
      const [lx, lz] = toLocal(b, x, z), ax = Math.abs(lx), az = Math.abs(lz);
      if (ax > hw + band || az > hd + band || (ax <= hw && az <= hd)) return;
      if (az > hd && Math.sign(lz) === shore && ax <= hw) return; // the shore end stays open
      if (!onDeck(x, z)) walk[iz * WX + ix] |= BLOCK.prop;
    });
  }
  // Railings: a thin wall along each side of every bridge, for the whole length of the deck (the ends stay open to the
  // road). A band half-thickness of 0.36 (just over half a cell diagonal) cannot be crossed between cell centres at any
  // bridge angle; a truck (radius 1.2) still fits between the walls of the 5-wide road bridges.
  for (const b of MAP.bridges) {
    const rail = b.width / 2 - 0.02, band = 0.36, r = Math.hypot(rail + band, b.length / 2);
    eachCell(b.x - r, b.z - r, b.x + r, b.z + r, (ix, iz, x, z) => {
      const [lx, lz] = toLocal(b, x, z);
      if (Math.abs(lz) <= b.length / 2 && Math.abs(Math.abs(lx) - rail) <= band) walk[iz * WX + ix] |= BLOCK.prop;
    });
  }
}

/** Is the land cell under (x, z) free? (Dynamic NPC circles are checked by world.js.) */
export function isLandWalkable(x, z) {
  if (!walk) buildWalk();
  const ix = Math.floor((x - X0) / CELL), iz = Math.floor((z - Z0) / CELL);
  return ix >= 0 && iz >= 0 && ix < WX && iz < WZ && walk[iz * WX + ix] === 0;
}

/** The raw walk grid (Uint8Array, row-major z then x) with its geometry, for tools (BFS, minimaps). */
export function walkGrid() { if (!walk) buildWalk(); return { data: walk, cell: CELL, width: WX, height: WZ, minX: X0, minZ: Z0 }; }

/** Force every lazy structure and report timings in ms. Safe to call again (returns the first timings). */
export function buildTerrain() {
  if (timings) return timings;
  const t0 = performance.now();
  ensureHeights();
  const t1 = performance.now();
  trees(); rocks(); decor();
  const t2 = performance.now();
  if (!walk) buildWalk();
  const t3 = performance.now();
  timings = { heightsMs: t1 - t0, scatterMs: t2 - t1, walkMs: t3 - t2, totalMs: t3 - t0, trees: treeList.length, rocks: rockList.length };
  return timings;
}
