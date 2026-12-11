// Water of the open world: ponds and lakes as flat shapes with a soft shore foam ring, rivers as ribbons that follow
// their falling surface (flowing-water shader, whitewater in the gorge, a calm eddy), the Skyfall Falls with its
// stream, plunge-pool spray and sheet, and the sea with a gentle surf on the beach. Pure view code: it reads MAP and terrain.js.
import * as THREE from "three";
import { MAP } from "../game/map.js";
import { heightAt, islandOutline } from "../game/terrain.js";
import { mistSprite } from "./kit.js";

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const OCEAN = MAP.water.find(w => w.kind === "sea");
export const SEA_Y = OCEAN.surfaceY;

function flatMesh(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.receiveShadow = true;
  return m;
}

/** A strip along a polyline: inner edge at `from`, outer at `to` (distances along the left normal), alpha 1 -> 0. */
function foamStrip(points, closed, from, to, y, mat, alphaIn = 0.9) {
  const pos = [], col = [], index = [];
  const n = points.length, count = closed ? n : n - 1;
  // Resample so long edges still bend with the shore.
  const pts = [];
  for (let i = 0; i < count; i++) {
    const [ax, az] = points[i], [bx, bz] = points[(i + 1) % n], len = Math.hypot(bx - ax, bz - az), k = Math.max(1, Math.ceil(len / 3));
    for (let j = 0; j < k; j++) pts.push([lerp(ax, bx, j / k), lerp(az, bz, j / k)]);
  }
  if (!closed) pts.push(points[n - 1]);
  const m = pts.length;
  for (let i = 0; i < m; i++) {
    const [px, pz] = pts[closed ? (i + m - 1) % m : Math.max(0, i - 1)], [qx, qz] = pts[closed ? (i + 1) % m : Math.min(m - 1, i + 1)];
    const len = Math.hypot(qx - px, qz - pz) || 1, nx = -(qz - pz) / len, nz = (qx - px) / len, [x, z] = pts[i];
    pos.push(x + nx * from, y, z + nz * from, x + nx * to, y, z + nz * to);
    col.push(1, 1, 1, alphaIn, 1, 1, 1, 0);
    const a = 2 * i, b = 2 * ((i + 1) % m);
    if (closed || i < m - 1) { if (to > from) index.push(a, a + 1, b, a + 1, b + 1, b); else index.push(a, b, a + 1, a + 1, b, b + 1); } // wound to face up
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
  geo.setIndex(index);
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  return mesh;
}

const polygonArea = poly => poly.reduce((s, [x, z], i) => { const [x2, z2] = poly[(i + 1) % poly.length]; return s + (x * z2 - x2 * z); }, 0) / 2;

// --- Rivers -----------------------------------------------------------------------------------------------
const SEA_CLIP = 97.5; // the ribbon ends where the river meets the sea

/**
 * A water ribbon along `path`. `surface(i, t)` gives the water height, `flow(i, t, s)` -> [speed, foam, alpha].
 * Built in short pieces so each piece culls on its own.
 */
function ribbon(path, half, surface, flow, mat, lift = 0.03) {
  const sections = [];
  let s = 0;
  const seg = path.map((p, i) => i < path.length - 1 ? Math.hypot(path[i + 1][0] - p[0], path[i + 1][1] - p[1]) : 0);
  const dir = path.map((p, i) => { const q = path[Math.min(i + 1, path.length - 1)], o = path[Math.max(i - 1, 0)], l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1; return [(q[0] - o[0]) / l, (q[1] - o[1]) / l]; });
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1], len = seg[i], k = Math.max(1, Math.ceil(len / 3.2));
    const d0 = dir[i], d1 = dir[i + 1];
    for (let j = i === 0 ? 0 : 1; j <= k; j++) {
      const t = j / k, x = lerp(ax, bx, t), z = lerp(az, bz, t);
      if (z > SEA_CLIP) { i = path.length; break; }
      // Blend the direction between the joint directions so corners are mitred instead of kinked.
      let dx = lerp(d0[0], d1[0], t), dz = lerp(d0[1], d1[1], t);
      const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      sections.push({ x, z, nx: -dz, nz: dx, y: surface(i, t) + lift, flow: flow(i, t, s + len * t), v: s + len * t });
    }
    s += len;
  }
  const group = new THREE.Group();
  const PIECE = 7;
  for (let a = 0; a < sections.length - 1; a += PIECE - 1) {
    const slice = sections.slice(a, Math.min(sections.length, a + PIECE));
    if (slice.length < 2) continue;
    const pos = [], uv = [], fl = [], index = [];
    slice.forEach((c, i) => {
      for (const side of [-1, 1]) {
        pos.push(c.x + c.nx * half * side, c.y, c.z + c.nz * half * side);
        uv.push(side, c.v);
        fl.push(...c.flow);
      }
      if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute("aFlow", new THREE.Float32BufferAttribute(fl, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    geo.setIndex(index);
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;
    group.add(mesh);
  }
  return group;
}

function riverMeshes(w, mat) {
  const half = w.width / 2 + 0.25;
  // The Mountain River starts a few units upstream of its first path point, in the plunge pool under the falls.
  const lead = w.id === "mountainRiver" ? [[100, -231.4]] : [];
  const pts = [...lead, ...w.path], surf = [...lead.map(() => w.surfaceAt[0]), ...w.surfaceAt];
  const lens = pts.map((p, i) => (i < pts.length - 1 ? Math.hypot(pts[i + 1][0] - p[0], pts[i + 1][1] - p[1]) : 1));
  const ext = lead.length ? lens[0] : 0, total = lens.reduce((a, b) => a + b, 0) - 1 - ext;
  const surface = (i, t) => lerp(surf[i], surf[Math.min(i + 1, surf.length - 1)], t);
  const flow = (i, t, s) => {
    const grad = (surf[i] - surf[Math.min(i + 1, surf.length - 1)]) / lens[i];
    const f = Math.max(0, s - ext) / total, zone = w.zones?.find(z => f >= z.from - 0.02 && f <= z.to + 0.02);
    let speed = Math.min(2.4, 0.55 + grad * 26), foam = smooth(0.05, 0.12, grad) * 0.45;
    if (zone?.id === "falls") { speed = 1.9; foam = Math.max(foam, 1 - smooth(0, 16, s)); } // churned by the plunge
    if (zone?.id === "bend") { speed = 2.3; foam = Math.max(foam, 0.5); } // gorge rapids
    if (zone?.id === "eddy") { speed = 0.25; foam = 0; } // calm pools
    const z = lerp(pts[i][1], pts[Math.min(i + 1, pts.length - 1)][1], t);
    return [speed, foam, 1 - smooth(91, SEA_CLIP, z)];
  };
  const group = ribbon(pts, half, surface, flow, mat);
  if (!lead.length) group.add(springCap(pts[0], pts[1], half, surface(0, 0) + 0.03, flow(0, 0, 0), mat)); // the creek's spring
  return group;
}

/**
 * The round head of a river that starts at a spring: a half disc upstream of the first path point, so the water fills the
 * rounded end of its bed (waterAt already counts it) instead of stopping in a straight cut. The arc counts as bank (|uv.x| = 1)
 * for the shore foam, and the flow matches the first ribbon section so there is no seam.
 */
function springCap([x0, z0], [x1, z1], half, y, flowAt, mat) {
  const l = Math.hypot(x1 - x0, z1 - z0) || 1, ux = (x1 - x0) / l, uz = (z1 - z0) / l, nx = -uz, nz = ux, K = 14;
  const pos = [], uv = [], fl = [];
  const arc = k => { const a = -Math.PI / 2 + (k / K) * Math.PI, s = Math.sin(a), c = Math.cos(a); return [x0 + nx * half * s - ux * half * c, z0 + nz * half * s - uz * half * c, s, -half * c]; };
  for (let k = 0; k < K; k++) {
    const [ax, az, as, av] = arc(k), [bx, bz, bs, bv] = arc(k + 1), side = as + bs < 0 ? -1 : 1;
    // One triangle per slice: centre, then the arc (wound to face up like the ribbon).
    pos.push(x0, y, z0, ax, y, az, bx, y, bz);
    uv.push(0, 0, side, av, side, bv);
    for (let i = 0; i < 3; i++) fl.push(...flowAt);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("aFlow", new THREE.Float32BufferAttribute(fl, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  return mesh;
}

/** A decorative stream as one smooth ribbon (Catmull-Rom through the path, width and height per point, one draw call). */
function streamMesh(s, mat) {
  const P = s.path, n = P.length;
  const at = (arr, i, t) => lerp(arr[i], arr[Math.min(i + 1, n - 1)], t);
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const sections = [];
  let run = 0;
  for (let i = 0; i < n - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n - 1, i + 2)];
    const steps = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 0.9));
    for (let j = i ? 1 : 0; j <= steps; j++) {
      const t = j / steps, x = cr(p0[0], p1[0], p2[0], p3[0], t), z = cr(p0[1], p1[1], p2[1], p3[1], t);
      sections.push({ x, z, y: at(s.surfaceAt, i, t) + 0.04, half: at(s.halfAt, i, t) + 0.12 });
    }
  }
  const total = sections.reduce((a, c, k) => { c.v = k ? run += Math.hypot(c.x - sections[k - 1].x, c.z - sections[k - 1].z) : 0; return run; }, 0);
  const pos = [], uv = [], fl = [], index = [];
  sections.forEach((c, k) => {
    const a = sections[Math.max(0, k - 1)], b = sections[Math.min(sections.length - 1, k + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l, f = c.v / total;
    // Speeds up toward the lip, foamy only where it gathers (start blends into the lake, the end tumbles over).
    // Little foam on a narrow stream (its banks already foam), more only on the last stretch before the lip.
    const flow = [lerp(0.9, 2.4, f * f), 0.35 * smooth(0.7, 1, f), 0.4 + 0.6 * smooth(0, 0.1, f)];
    for (const side of [-1, 1]) {
      // Never hang over a drop: pull each edge in while the ground under it falls away (the cliff beside the falls).
      let h = c.half;
      while (h > 0.6 && heightAt(c.x + nx * h * side, c.z + nz * h * side) < c.y - 0.4) h -= 0.1;
      pos.push(c.x + nx * h * side, c.y, c.z + nz * h * side); uv.push(side, c.v); fl.push(...flow);
    }
    if (k) index.push(2 * k - 2, 2 * k - 1, 2 * k, 2 * k - 1, 2 * k + 1, 2 * k);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("aFlow", new THREE.Float32BufferAttribute(fl, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setIndex(index);
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  return mesh;
}

/** A soft foam disc (ellipse): vertex alpha 0.85 in the middle fading to 0 at the rim; same material as the shore foam. */
function foamDisc(cx, cz, rx, rz, y, mat) {
  const K = 18, pos = [cx, y, cz], col = [1, 1, 1, 0.55], index = [];
  for (let k = 0; k < K; k++) {
    const a = (k / K) * Math.PI * 2;
    pos.push(cx + Math.cos(a) * rx, y, cz + Math.sin(a) * rz);
    col.push(1, 1, 1, 0);
    index.push(0, 1 + ((k + 1) % K), 1 + k); // faces up
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
  geo.setIndex(index);
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  return mesh;
}

// --- Skyfall Falls ------------------------------------------------------------------------------------------
/** Terrain z (south of the lip) at which the cliff face reaches height y, found along the line x. */
function cliffZ(x, y, z0, z1) {
  let a = z0, b = z1; // heights fall from a to b
  for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (heightAt(x, m) > y) a = m; else b = m; }
  return (a + b) / 2;
}

function fallsMeshes(M) {
  const group = new THREE.Group();
  const fall = MAP.pois.find(p => p.id === "waterfall");
  const cx = 100, top = 13.45, bottom = 5.35, width = 4.4, cols = 8, rows = 14;
  const pos = [], uv = [], index = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    const u = c / cols, v = r / rows, x = cx + (u - 0.5) * width, y = lerp(top, bottom, v);
    // The sheet clings to the cliff face a little proud of it, bulging out where the water leaves the lip.
    const z = cliffZ(x, Math.min(y, 13.0), -233.5, -228.5) + 0.16 + 0.35 * (1 - smooth(0, 0.35, v)) + 0.08 * Math.sin(u * 9 + v * 4);
    pos.push(x, y, z); uv.push(u, v);
    if (r < rows && c < cols) { const a = r * (cols + 1) + c, b = a + 1, d = a + cols + 1, e = d + 1; index.push(a, d, b, b, d, e); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const sheet = new THREE.Mesh(geo, M.falls);
  sheet.renderOrder = 3;
  group.add(sheet);

  // The lake's outflow: one continuous ribbon from the lake's neck to the lip (the terrain carries a matching channel,
  // see carveStream), widening into the sheet, with soft foam on the lip and a churning pool at the foot.
  for (const s of MAP.streams ?? []) group.add(streamMesh(s, M.river));
  const lipY = top + 0.02, lipZ = MAP.streams?.[0]?.path.at(-1)[1] ?? -231.5;
  const lip = foamStrip([[cx - width / 2 - 0.1, lipZ], [cx, lipZ], [cx + width / 2 + 0.1, lipZ]], false, 0.15, -1.3, lipY + 0.06, M.shoreFoam, 0.85);
  group.add(lip);
  group.add(foamDisc(cx, -229.6, 3.6, 2.4, 5.2 + 0.09, M.shoreFoam));

  // Spray at the foot: drifting soft discs.
  const COUNT = 26, seeds = Array.from({ length: COUNT }, (_, i) => [Math.sin(i * 12.9) * 0.5 + 0.5, Math.sin(i * 7.7) * 0.5 + 0.5, i / COUNT]);
  const mistPos = new Float32Array(COUNT * 3), mistGeo = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(mistPos, 3));
  const mist = new THREE.Points(mistGeo, new THREE.PointsMaterial({ map: mistSprite(), color: "#ffffff", size: 78, sizeAttenuation: false, transparent: true, opacity: 0.5, depthWrite: false }));
  mist.frustumCulled = false;
  mist.renderOrder = 4;
  group.add(mist);
  const update = elapsed => {
    for (let i = 0; i < COUNT; i++) {
      const [a, b, p] = seeds[i], u = (elapsed * 0.22 + p) % 1;
      mistPos[i * 3] = cx + (a - 0.5) * 4.6 + Math.sin(elapsed * 0.7 + i) * 0.3;
      mistPos[i * 3 + 1] = bottom + 0.2 + u * 2.6;
      mistPos[i * 3 + 2] = -229.6 + b * 2.2 + u * 0.6;
    }
    mistGeo.attributes.position.needsUpdate = true;
    mist.material.opacity = 0.42;
  };
  group.userData = { at: { x: fall.x, z: fall.z } };
  return { group, update, at: { x: cx, z: -231 } };
}

// Refine the exact lake polygon without moving its shoreline or height. Shared edges subdivide
// to the same midpoints, so depth from the real terrain bed stays continuous across the facets.
function lakeGeometry(body) {
  const shape = new THREE.Shape(body.poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  const source = new THREE.ShapeGeometry(shape);
  const position = source.attributes.position, index = source.index;
  const vertices = [], depths = [], tints = [];
  const edgeLimit = body.kind === "pond" ? 2.4 : 3.8;
  const edgeSq = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
  const midpoint = (a, b) => [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
  const depthCache = new Map();
  function addTriangle(a, b, c) {
    const ab = edgeSq(a, b), bc = edgeSq(b, c), ca = edgeSq(c, a);
    if (Math.max(ab, bc, ca) > edgeLimit ** 2) {
      if (ab >= bc && ab >= ca) {
        const m = midpoint(a, b);
        addTriangle(a, m, c);
        addTriangle(m, b, c);
      } else if (bc >= ca) {
        const m = midpoint(b, c);
        addTriangle(a, b, m);
        addTriangle(a, m, c);
      } else {
        const m = midpoint(c, a);
        addTriangle(a, b, m);
        addTriangle(m, b, c);
      }
      return;
    }
    const tone = 0.052 * Math.sin((a[0] + b[0] + c[0]) * 15.92 + (a[1] + b[1] + c[1]) * 8.73);
    for (const [x, y] of [a, b, c]) {
      const key = `${x}:${y}`;
      if (!depthCache.has(key)) depthCache.set(key, Math.max(0, body.surfaceY - heightAt(x, -y)));
      depths.push(depthCache.get(key));
      tints.push(tone);
      vertices.push(x, y, 0);
    }
  }
  const point = i => [position.getX(i), position.getY(i)];
  for (let i = 0; i < index.count; i += 3) {
    addTriangle(point(index.getX(i)), point(index.getX(i + 1)), point(index.getX(i + 2)));
  }
  source.dispose();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("aWaterDepth", new THREE.Float32BufferAttribute(depths, 1));
  geometry.setAttribute("aWaterTone", new THREE.Float32BufferAttribute(tints, 1));
  geometry.computeVertexNormals();
  return geometry;
}

function shoreSeaGeometry() {
  const geometry = new THREE.PlaneGeometry(344, 60, 172, 30);
  const position = geometry.attributes.position;
  const depths = new Float32Array(position.count);
  for (let i = 0; i < depths.length; i++) {
    depths[i] = Math.max(0, SEA_Y - heightAt(position.getX(i), 112 - position.getY(i)));
  }
  geometry.setAttribute("aWaterDepth", new THREE.BufferAttribute(depths, 1));
  return geometry;
}
// --- The whole water system ---------------------------------------------------------------------------------
/** Builds every body of water. Returns { root, farSea, offshoreSea, update(elapsed, daylight, player) }. */
export function buildWater(M) {
  const root = new THREE.Group();
  for (const w of MAP.water) {
    if (w.kind === "sea") {
      // The open sea off the beach, plus a surf line along the coast (the polygon edge west to east).
      const sea = flatMesh(shoreSeaGeometry(), M.shoreSea, 0, SEA_Y, 112);
      root.add(sea);
      const coast = w.poly.filter(p => p[1] < 120).sort((a, b) => a[0] - b[0]);
      const surf = foamStrip(coast, false, 0.3, 4.2, SEA_Y + 0.13, M.surfFoam, 0.95);
      root.add(surf);
      const wash = foamStrip(coast, false, -0.2, 1.4, SEA_Y + 0.14, M.shoreFoam, 0.7); // the thin wash at the waterline
      root.add(wash);
      continue;
    }
    if (w.poly) {
      root.add(flatMesh(lakeGeometry(w), w.kind === "pond" ? M.worldPond : M.worldLake, 0, w.surfaceY + 0.02, 0));
      // Ring just outside the waterline: outward normal depends on the polygon's winding.
      const outward = polygonArea(w.poly) > 0 ? -1 : 1;
      root.add(foamStrip(w.poly, true, -0.3 * outward, 0.9 * outward, w.surfaceY + 0.05, M.shoreFoam, 0.85));
      continue;
    }
    root.add(riverMeshes(w, M.river));
  }
  // Surf round each islet: a wide soft wash on the water side of the shoreline and a thin line at the waterline.
  for (const isl of MAP.islands ?? []) {
    const ring = islandOutline(isl, 48); // clockwise, so the left normal points inland
    root.add(foamStrip(ring, true, 0.15, -1.4, SEA_Y + 0.1, M.isletSurfFoam, 0.9));
    root.add(foamStrip(ring, true, 0.05, -0.5, SEA_Y + 0.11, M.isletShoreFoam, 0.7));
  }
  const falls = fallsMeshes(M);
  root.add(falls.group);

  // The far sea follows the player; the offshore room has its own swell.
  const farSea = flatMesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshStandardMaterial({ color: "#407f92", roughness: 0.62 }), 0, SEA_Y - 0.9, 200);

  /** Foam gets dull at night (the shore materials are unlit); the spray only runs near the falls. */
  const update = (elapsed, daylight, player) => {
    const c = 0.3 + 0.7 * daylight;
    M.shoreFoam.color.setRGB(c, c * 0.96, c * 0.88);
    M.surfFoam.color.copy(M.shoreFoam.color);
    M.isletShoreFoam.color.copy(M.shoreFoam.color);
    M.isletSurfFoam.color.copy(M.shoreFoam.color);
    const near = Math.hypot(player.x - falls.at.x, player.z - falls.at.z) < 55;
    falls.group.visible = near;
    if (near) falls.update(elapsed);
  };
  return { root, farSea, update };
}
