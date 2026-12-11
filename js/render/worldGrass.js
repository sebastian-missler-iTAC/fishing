import * as THREE from "three";
import { createRng } from "../game/rng.js";

import { detailOk, heightAt, regionAt, roadEdgeAt } from "../game/terrain.js";
import { shoreDistance, fieldsAt } from "./terrainChunks.js";

const kinds = {
  lawn: { capacity: 4400, blades: 5, height: .23, width: .075, root: 0x4a602f, tip: 0xa2b961 },
  meadow: { capacity: 3100, blades: 6, height: .48, width: .064, root: 0x42552b, tip: 0xb9c36c },
  dry: { capacity: 1150, blades: 5, height: .35, width: .055, root: 0x746135, tip: 0xd0b670 },
  flowers: { capacity: 400, blades: 4, height: .27, width: .073, root: 0x475e33, tip: 0x9caf61 },
  clover: { capacity: 350, blades: 4, height: .16, width: .072, root: 0x3c5631, tip: 0x82a85c },
  reeds: { capacity: 220, blades: 5, height: .84, width: .082, root: 0x50582f, tip: 0xafb366 },
};

const TILE = 8;
const GRID = 33;
const CACHE_TILES = 72;
const FOOTPRINTS = 5;
const BEND_RADIUS = 1.2;
const TAU = Math.PI * 2;
const surface = new Float32Array(12); // scratch: the terrain shader's surface fields at one point

function smooth(low, high, value) {
  const t = THREE.MathUtils.clamp((value - low) / (high - low), 0, 1);
  return t * t * (3 - 2 * t);
}

function hash(x, z, salt) {
  let bits = Math.imul(x + salt, 374761393) + Math.imul(z, 668265263);
  bits = Math.imul(bits ^ (bits >>> 13), 1274126177);
  return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296;
}

function patch(x, z, scale, salt) {
  x /= scale;
  z /= scale;
  const ix = Math.floor(x), iz = Math.floor(z);
  const u = smooth(0, 1, x - ix), v = smooth(0, 1, z - iz);
  const top = THREE.MathUtils.lerp(hash(ix, iz, salt), hash(ix + 1, iz, salt), u);
  const bottom = THREE.MathUtils.lerp(hash(ix, iz + 1, salt), hash(ix + 1, iz + 1, salt), u);
  return THREE.MathUtils.lerp(top, bottom, v);
}

// A tuft reuses a handful of indexed, tapered strips. Flower petals and seed
// heads share the tuft's wind and trampling deformation.
function tuftGeometry(name, kind) {
  const random = createRng(983 + kind.tip);
  const root = new THREE.Color(kind.root);
  const tip = new THREE.Color(kind.tip);
  const positions = [], colors = [], normals = [], flexibility = [], accents = [], indices = [];

  function vertex(x, y, z, tint, bend, accent = 0) {
    positions.push(x, y, z);
    colors.push(tint.r, tint.g, tint.b);
    normals.push(0, 1, 0);
    flexibility.push(bend);
    accents.push(accent);
    return flexibility.length - 1;
  }

  function blade(x, z, height, width, angle, lean, base, end, accent = 0) {
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const sx = -dz * width / 2, sz = dx * width / 2;
    const middle = base.clone().lerp(end, .57);
    const i = vertex(x - sx * .65, -.025, z - sz * .65, base, 0, accent);
    vertex(x + sx * .65, -.025, z + sz * .65, base, 0, accent);
    vertex(x + dx * lean * .27 - sx, height * .48, z + dz * lean * .27 - sz, middle, .28, accent);
    vertex(x + dx * lean * .27 + sx, height * .48, z + dz * lean * .27 + sz, middle, .28, accent);
    vertex(x + dx * lean, height, z + dz * lean, end, 1, accent);
    indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2, i + 2, i + 3, i + 4);
  }

  for (let b = 0; b < kind.blades; b++) {
    const angle = b / kind.blades * TAU + random.range(-.45, .45);
    const offset = random.range(.012, .18);
    const end = tip.clone().multiplyScalar(random.range(.75, 1.14));
    const height = kind.height * random.range(.54, 1.15);
    blade(Math.cos(angle) * offset, Math.sin(angle) * offset,
      height, kind.width * random.range(.7, 1.2), angle, height * random.range(.25, .65), root, end);
  }

  function ornament(x, y, z, size, tint, middle, petals, rise) {
    const center = vertex(x, y + rise, z, middle, 1);
    for (let i = 0; i < petals; i++) {
      const angle = i / petals * TAU;
      const satellite = (theta, radius, dy) =>
        vertex(x + Math.cos(theta) * radius, y + dy, z + Math.sin(theta) * radius, tint, 1);
      const left = satellite(angle - .34, size * .72, 0);
      const peak = satellite(angle, size, rise * .28);
      const right = satellite(angle + .34, size * .72, 0);
      indices.push(center, left, peak, center, peak, right);
    }
  }

  if (name === "flowers") {
    const cream = new THREE.Color(0xffe6bc);
    const coral = new THREE.Color(0xe98981);
    const gold = new THREE.Color(0xe3aa54);
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * .115, z = (i % 2 - .5) * .11;
      const height = .29 + i * .08;
      blade(x, z, height, .025, 0, .032, root, tip);
      ornament(x + .032, height, z, .074 - i * .008, i === 1 ? coral : cream, gold, 5, .012);
    }
  }

  if (name === "clover") {
    const leaf = new THREE.Color(0x80ab67);
    const heart = new THREE.Color(0x9abb73);
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * .118, z = (i % 2 - .5) * .13;
      const height = .13 + .025 * i;
      blade(x, z, height, .018, 0, .02, root, tip);
      ornament(x + .02, height, z, .073, leaf, heart, 3, .022);
    }
  }

  if (name === "meadow" || name === "reeds") {
    const height = kind.height * 1.25;
    const stalk = new THREE.Color(name === "reeds" ? 0x8c633d : 0xb8a16c);
    const cap = new THREE.Color(name === "reeds" ? 0x614831 : 0xd8bc80);
    const accent = name === "meadow" ? 1 : 0;
    blade(0, 0, height, .022, 0, .10, root, stalk, accent);
    // Two crossed, tapered seed heads keep the silhouette visible at game height.
    blade(.10, 0, height + .105, .055, 0, .013, stalk, cap, accent);
    blade(.10, 0, height + .105, .055, Math.PI / 2, .013, stalk, cap, accent);
    for (let i = flexibility.length - 10; i < flexibility.length; i++) {
      positions[i * 3 + 1] = Math.max(height - .082, positions[i * 3 + 1]);
      flexibility[i] = 1;
    }
  }

  const mesh = new THREE.InstancedBufferGeometry();
  mesh.setIndex(indices);
  mesh.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  mesh.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  mesh.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  mesh.setAttribute("flexibility", new THREE.Float32BufferAttribute(flexibility, 1));
  mesh.setAttribute("accent", new THREE.Float32BufferAttribute(accents, 1));
  return mesh;
}

// The reach follows the picture, not the tier: `update` gets the ground footprint of the view (corner distance from the centre) and the
// plants fade out only beyond it, so a wide or tall window never shows grass popping in at its edges. The tier only sets the density
// (and the instance budget grows with the visible ground area, `areaScale`).
const TIERS = {
  high: { density: 1, shadows: true },
  low: { density: .42, shadows: false },
};
const FADE_MARGIN = 3.5; // world units beyond the footprint where the first plants start to thin out (camera lag, slopes)
const FADE_SPAN = 5; // width of the thinning band
const REF_AREA = 870; // visible ground area (units squared) the instance capacities were tuned for (a 16:9 window at the default zoom)
const MAX_SCALE = 3;
const GRASS_DENSITY = { village: .75, forest: .81, meadow: 1, river: .93, mountain: .55, beach: .13, sea: .55 };
const TERRAIN_DETAIL = { road: .18, water: 0, slope: .55 };

function grassMaterial(uniforms) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.customProgramCacheKey = () => "world-grass-pigment-v1";
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `
      #include <common>
      attribute vec4 plant;
      attribute vec4 plantTint;
      attribute float flexibility;
      attribute float accent;
      uniform float grassTime;
      uniform vec2 grassCenter;
      uniform float grassRadius;
      uniform float grassFade;
      uniform float grassWind;
      uniform vec3 footsteps[${FOOTPRINTS}];
    `).replace("#include <color_vertex>", `
      #include <color_vertex>
      vColor.rgb *= plantTint.rgb;
    `).replace("#include <begin_vertex>", `
      vec2 fromCenter = plant.xz - grassCenter;
      float distanceToCenter = length(fromCenter);
      float fadeStart = grassRadius + fract(plantTint.w * 1.293) * grassFade * 0.5;
      float visiblePlant = 1.0 - smoothstep(fadeStart, fadeStart + grassFade * 0.5, distanceToCenter);
      visiblePlant *= mix(1.0, 1.0 - step(0.35, fract(plantTint.w * 1.71)), accent);
      float angle = plantTint.w;
      float c = cos(angle), s = sin(angle);
      vec3 transformed = vec3(c * position.x - s * position.z, position.y, s * position.x + c * position.z);
      transformed *= plant.w * visiblePlant;

      float wavePhase = dot(plant.xz, vec2(.37, .21)) - grassTime * 1.65;
      float wind = grassWind * (.073 * sin(wavePhase) + .022 * sin(wavePhase * 2.4 + angle));
      vec2 bend = vec2(0.0);
      float flatten = 0.0;
      if (distanceToCenter < 13.0) {
        for (int i = 0; i < ${FOOTPRINTS}; i++) {
          vec2 away = plant.xz - footsteps[i].xy;
          float d2 = dot(away, away);
          float press = (1.0 - smoothstep(.0324, ${BEND_RADIUS ** 2}, d2)) * footsteps[i].z;
          if (press > flatten) {
            flatten = press;
            bend = away * inversesqrt(max(d2, .0484)) * press;
          }
        }
      }
      transformed.xz += (vec2(wind, wind * .55) + bend * .46) *
                        flexibility * visiblePlant * plant.w;
      transformed.y *= 1.0 - .79 * flatten * flexibility;
      transformed += plant.xyz;
    `);
    // Shade both sides of the strip upwards like the soft lit face of a tuft.
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", `
      #include <normal_fragment_begin>
      normal *= faceDirection;
    `);
  };
  return material;
}

function buildTile(tx, tz) {
  const seed = Math.imul(tx, 1597334677) ^ Math.imul(tz, 3812015801) ^ 63531;
  const random = createRng(seed >>> 0);
  const x0 = tx * TILE, z0 = tz * TILE;
  const biomes = Array.from({ length: 9 }, (_, i) =>
    regionAt(x0 + i % 3 * TILE / 2, z0 + Math.floor(i / 3) * TILE / 2).biome);
  const densities = biomes.map(biome => GRASS_DENSITY[biome] ?? 0);
  const shoreEdges = biomes.map(biome => biome === "beach" ? 5.2 : 2.4);
  const blend = (values, ix, iz, u, v) => {
    const a = iz * 3 + ix, b = a + 3;
    return THREE.MathUtils.lerp(THREE.MathUtils.lerp(values[a], values[a + 1], u),
      THREE.MathUtils.lerp(values[b], values[b + 1], u), v);
  };
  const shore = shoreDistance(x0 + TILE / 2, z0 + TILE / 2);
  const nearShore = shore.d < TILE * 1.15;
  const buffers = Object.fromEntries(Object.keys(kinds).map(name => [name, []]));
  for (let i = 0; i < GRID * GRID; i++) {
    const fx = (i % GRID + random.next()) * 2 / GRID;
    const fz = (Math.floor(i / GRID) + random.next()) * 2 / GRID;
    const x = x0 + fx * TILE / 2, z = z0 + fz * TILE / 2;
    const ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz;
    const broad = patch(x, z, 7.2, 31);
    const small = patch(x, z, 2.1, 57);
    const warm = patch(x, z, 4.6, 79);
    const d = nearShore ? shoreDistance(x, z).d : 99;
    const bank = smooth(-.05, .37, d) * (1 - smooth(1.0, 2.15, d));
    let density = blend(densities, ix, iz, u, v) * smooth(.18, .52, small);
    if (nearShore) density *= smooth(.65, blend(shoreEdges, ix, iz, u, v), d);
    const reed = random.next() < bank * (.06 + .13 * broad);
    if (!reed && density < random.next()) continue;
    if (!detailOk(x, z, TERRAIN_DETAIL)) continue;
    // Sand, wet sand and dunes are bare ground: the same surface fields the terrain shader paints with decide, with a soft
    // falloff (sand starts to show at about -0.3) and a margin, so no blade stands on open sand. Reeds keep the freshwater bank.
    fieldsAt(x, z, heightAt(x, z), 0, surface);
    const bare = Math.max(surface[3], surface[4]);
    if (!reed && surface[7] > -.16 && random.next() < smooth(-.16, .15, surface[7]) * .88) continue;
    if (!reed || shore.kind === "sea") {
      if (bare > -0.3 || random.next() < smooth(-0.55, -0.3, bare) * 0.8) continue;
    }
    if (roadEdgeAt(x, z) < .45 || (roadEdgeAt(x, z) < .68 && random.next() < .72)) continue;
    const height = heightAt(x, z);
    if (height < -.15 || (z < -254 && height > 16.5)) continue;
    let name;
    if (reed) name = "reeds";
    else if (random.next() < smooth(.51, .82, warm) * .80) name = "dry";
    else if (random.next() < smooth(.56, .80, small) * .24) name = "flowers";
    else if (random.next() < smooth(.52, .78, warm) * smooth(.3, .64, small) * .35) name = "clover";
    else name = random.next() < smooth(.33, .71, broad + random.range(-.11, .11)) ? "meadow" : "lawn";
    const scale = random.range(.78, 1.28) * (.8 + .26 * small);
    const tint = random.range(.9, 1.08) * (.89 + broad * .24);
    buffers[name].push([
      x, height - .009, z, scale, tint * (.92 + warm * .23), tint, tint * (1.09 - warm * .16), random.range(0, TAU),
    ]);
  }

  return Object.fromEntries(Object.entries(buffers).map(([name, plants]) => {
    // A shuffled prefix thins the whole tile uniformly when detail is reduced.
    for (let i = plants.length - 1; i > 0; i--) {
      const j = Math.floor(random.next() * (i + 1));
      [plants[i], plants[j]] = [plants[j], plants[i]];
    }
    return [name, Float32Array.from(plants.flat())];
  }));
}

export function createWorldGrass() {
  const root = new THREE.Group();
  root.name = "World grass and shoreline plants";
  root.visible = false;
  const footsteps = Array.from({ length: FOOTPRINTS }, () => new THREE.Vector3());
  const uniforms = {
    grassTime: { value: 0 },
    grassCenter: { value: new THREE.Vector2() },
    grassRadius: { value: 1 },
    grassFade: { value: FADE_SPAN },
    grassWind: { value: 1 },
    footsteps: { value: footsteps },
  };
  const material = grassMaterial(uniforms);
  const batches = Object.entries(kinds).map(([name, kind]) => {
    const geometry = tuftGeometry(name, kind);
    const plant = new THREE.InstancedBufferAttribute(new Float32Array(kind.capacity * MAX_SCALE * 4), 4).setUsage(THREE.DynamicDrawUsage);
    const tint = new THREE.InstancedBufferAttribute(new Float32Array(kind.capacity * MAX_SCALE * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("plant", plant);
    geometry.setAttribute("plantTint", tint);
    geometry.instanceCount = 0;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.frustumCulled = false; // instances already selected in world space
    root.add(mesh);
    return { name, kind, geometry, mesh, plant, tint };
  });

  // Signed tile coordinates form stable keys. Capacity is independent of total world size.
  const cache = new Map(), frustum = new THREE.Frustum(), vp = new THREE.Matrix4(), bounds = new THREE.Box3();
  const recent = [];
  let previous = null, anchor = "", candidates = [], dirty = true;

  function updateFootprints(p, dt) {
    const recovery = Math.exp(-dt * 1.8);
    for (const mark of recent) mark.z *= recovery;
    while (recent.length && recent.at(-1).z < .05) recent.pop();
    if (p && previous) {
      const walked = Math.hypot(previous.x - p.x, previous.y - p.z);
      if (walked > 6) recent.length = 0;
      else if (walked > .65) {
        recent.unshift(previous.clone());
        recent.length = Math.min(FOOTPRINTS - 1, recent.length);
        previous = null;
      }
    }
    if (p && (!previous || Math.hypot(previous.x - p.x, previous.y - p.z) > 6)) previous = new THREE.Vector3(p.x, p.z, 1);
    if (!p) { previous = null; recent.length = 0; }
    footsteps[0].set(p?.x ?? 0, p?.z ?? 0, p ? 1 : 0);
    for (let i = 1; i < FOOTPRINTS; i++) {
      const mark = recent[i - 1];
      if (mark) footsteps[i].copy(mark);
      else footsteps[i].set(0, 0, 0);
    }
  }

  function findTiles(center, camera, radius) {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const tiles = [];
    for (let tz = Math.floor((center.z - radius) / TILE); tz <= Math.floor((center.z + radius) / TILE); tz++) {
      for (let tx = Math.floor((center.x - radius) / TILE); tx <= Math.floor((center.x + radius) / TILE); tx++) {
        const x = (tx + .5) * TILE, z = (tz + .5) * TILE;
        const distance = Math.hypot(x - center.x, z - center.z);
        if (distance > radius + TILE) continue;
        const y = heightAt(x, z);
        const span = TILE / 2 + 3;
        bounds.min.set(x - span, y - 10, z - span);
        bounds.max.set(x + span, y + 10, z + span);
        if (frustum.intersectsBox(bounds)) tiles.push({ tx, tz, id: `${tx},${tz}`, distance });
      }
    }
    return tiles.sort((a, b) => a.distance - b.distance);
  }

  function fillBuffers(tier, areaScale) {
    for (const { name, kind, geometry, mesh, plant, tint } of batches) {
      let count = 0;
      const limit = Math.floor(kind.capacity * tier.density * areaScale);
      for (const { id } of candidates) {
        const source = cache.get(id)?.[name];
        if (!source) continue;
        const take = Math.min(limit - count, Math.floor(source.length / 8 * tier.density));
        for (let index = 0; index < take; index++, count++) {
          const i = index * 8, o = count * 4;
          for (let k = 0; k < 4; k++) {
            plant.array[o + k] = source[i + k];
            tint.array[o + k] = source[i + k + 4];
          }
        }
        if (count === limit) break;
      }
      geometry.instanceCount = count;
      mesh.visible = count > 0;
      mesh.receiveShadow = tier.shadows;
      for (const buffer of [plant, tint]) {
        buffer.clearUpdateRanges();
        if (!count) continue;
        buffer.addUpdateRange(0, count * 4);
        buffer.needsUpdate = true;
      }
    }
  }

  /** `view`: { footprint, area } of the picture on the ground (scene.js `viewGround`): corner distance from the centre, and area. */
  function update({ p, center = p, camera, elapsed, dt, wind, quality, outdoors = true, view }) {
    const tier = TIERS[quality];
    const reach = (view?.footprint ?? 21) / (camera.zoom || 1) + FADE_MARGIN;
    const areaScale = Math.min(MAX_SCALE, Math.max(1, (view?.area ?? REF_AREA) / REF_AREA * 1.2));
    root.visible = !!(tier && outdoors && center);
    if (!root.visible) { previous = null; recent.length = 0; return; }
    uniforms.grassTime.value = elapsed;
    uniforms.grassCenter.value.set(center.x, center.z);
    uniforms.grassRadius.value = reach;
    uniforms.grassWind.value = Math.min(2.6, Math.max(.25, wind ?? 1));
    updateFootprints(p, dt);

    const bucket = `${Math.floor(center.x / 3)},${Math.floor(center.z / 3)},${quality},${Math.round(reach)},${camera.projectionMatrix.elements[0]},${camera.projectionMatrix.elements[5]}`;
    if (bucket !== anchor) {
      anchor = bucket;
      candidates = findTiles(center, camera, reach + FADE_SPAN);
      dirty = true;
      for (const { id } of candidates) if (cache.has(id)) {
        const tile = cache.get(id);
        cache.delete(id);
        cache.set(id, tile);
      }
    }

    // Allow time for other chunk streaming when the player teleports or reaches a new shore.
    let built = 0;
    for (const { id, tx, tz } of candidates) if (!cache.has(id)) {
      cache.set(id, buildTile(tx, tz));
      dirty = true;
      if (++built === 2) break;
    }
    while (cache.size > CACHE_TILES) cache.delete(cache.keys().next().value);
    if (dirty) { fillBuffers(tier, areaScale); dirty = false; }
  }

  function stats() {
    const blades = root.visible ? batches.reduce((sum, { name, kind, geometry }) =>
      sum + geometry.instanceCount * (kind.blades + (name === "meadow" || name === "reeds" ? 3 : 0)), 0) : 0;
    return { blades, tiles: cache.size };
  }

  return { root, update, stats };
}
