// Cosmetic, world-anchored pools. Two batches cover the small effects, independent of how many emitters are nearby.
import * as THREE from "three";
import { MAP } from "../game/map.js";
import { WORLD } from "../game/world.js";
import { PLAZA_FLOWERBEDS, cottageVariant, worldPoint } from "../game/decor.js";
import { heightAt, trees, waterAt } from "../game/terrain.js";
import { BUCKET_LENGTH_MS } from "../game/content.js";
import { windAngle } from "../game/weather.js";
import { Batch, G, Kit, waveHeight } from "./kit.js";

const TAU = Math.PI * 2;
const { cos, sin, floor, min, max } = Math;
const fraction = v => v - floor(v);
const hash = (x, z) => fraction(sin(x * 13.37 + z * 83.19) * 43758.5453);
const inside = (x, z, focus, radius) => (x - focus.x) ** 2 + (z - focus.z) ** 2 < radius ** 2;
const fade = u => min(1, u * 7, (1 - u) * 4);
const SEA_Y = MAP.water.find(body => body.kind === "sea").surfaceY;

const SMOKE = 0, MOTE = 1, LEAF = 2, SPARKLE = 3, RIPPLE = 4, FOAM = 5;
const SPRITE_LIMIT = 256;
const COLORS = Object.fromEntries(Object.entries({
  smoke: "#e9e3d8", firefly: "#ffe990", dust: "#ffeed0", leaf: "#c69042", leafDark: "#ae663c",
  petal: "#efa3bb", petalPale: "#ffd6db", glint: "#fff1d2", ripple: "#d8f1e8", foam: "#e9f8ec",
  gull: "#f7eedc", swallow: "#565766", honey: "#eeb052", rose: "#df8b9b",
}).map(([name, value]) => [name, new THREE.Color(value)]));

function spritePool() {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  const attr = name => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(SPRITE_LIMIT * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(name, a);
    return a;
  };
  const origin = attr("aOrigin"), style = attr("aStyle"), tint = attr("aTint");
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: `
      attribute vec4 aOrigin, aStyle, aTint;
      varying vec2 vShape;
      varying vec4 vTint;
      varying float vKind;
      void main() {
        vec2 p = position.xy * aStyle.xy;
        float c = cos(aStyle.z), s = sin(aStyle.z);
        p = mat2(c, s, -s, c) * p;
        vec4 center = vec4(aOrigin.xyz, 1.0);
        vec4 view = aOrigin.w < 3.0
          ? modelViewMatrix * center + vec4(p, 0.0, 0.0)
          : modelViewMatrix * (center + vec4(p.x, 0.0, p.y, 0.0));
        gl_Position = projectionMatrix * view;
        vShape = position.xy;
        vTint = aTint;
        vKind = aOrigin.w;
      }`,
    fragmentShader: `
      varying vec2 vShape;
      varying vec4 vTint;
      varying float vKind;
      void main() {
        float r = length(vShape);
        float coverage;
        if (vKind < 0.5) {
          float edge = r + 0.05 * sin(11.0 * vShape.x + 5.0 * vShape.y);
          coverage = (1.0 - smoothstep(0.24, 1.0, edge)) * 0.8;
          coverage += 0.18 * (1.0 - smoothstep(0.18, 0.65, length(vShape + vec2(0.27, -0.22))));
        } else if (vKind < 1.5) {
          coverage = (1.0 - smoothstep(0.0, 1.0, r)) * 0.48 + (1.0 - smoothstep(0.12, 0.4, r)) * 0.52;
        } else if (vKind < 2.5) {
          coverage = 1.0 - smoothstep(0.9, 1.0, abs(vShape.x) + abs(vShape.y) * 0.55 + vShape.y * vShape.y * 0.45);
        } else if (vKind < 3.5) {
          coverage = (1.0 - smoothstep(0.03, 1.0, abs(vShape.x) + abs(vShape.y))) * 0.94;
        } else if (vKind < 4.5) {
          coverage = (1.0 - smoothstep(0.04, 0.12, abs(r - 0.72))) * (0.72 + vShape.x * 0.28);
        } else {
          float rims = length(vShape - vec2(0.42, 0.22));
          float specks = length(vShape + vec2(0.47, 0.32));
          coverage = max(0.72 * (1.0 - smoothstep(0.15, 0.67, r)), 1.0 - smoothstep(0.10, 0.31, rims));
          coverage = max(coverage, 0.65 * (1.0 - smoothstep(0.06, 0.25, specks)));
        }
        gl_FragColor = vec4(vTint.rgb, coverage * vTint.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = "Ambient particles and surface marks";
  mesh.frustumCulled = false;
  mesh.renderOrder = 4; // draw over the translucent water
  geo.instanceCount = 0;
  let count = 0;
  return {
    mesh,
    reset() { count = 0; },
    add(kind, x, y, z, sx, sy, angle, color, alpha) {
      if (count === SPRITE_LIMIT || alpha < 0.01) return;
      origin.setXYZW(count, x, y, z, kind);
      style.setXYZW(count, sx, sy, angle, 0);
      tint.setXYZW(count++, color.r, color.g, color.b, alpha);
    },
    finish() {
      geo.instanceCount = count;
      mesh.visible = count > 0;
      if (count) origin.needsUpdate = style.needsUpdate = tint.needsUpdate = true;
    },
  };
}

function wingPool() {
  // A low-poly pair of swept wings and a small body, along local +Z.
  const shape = [];
  for (const side of [-1, 1]) {
    shape.push(
      0, 0, 0.17, side * 0.34, 0, 0.24, side, 0, -0.12,
      0, 0, 0.17, side, 0, -0.12, side * 0.54, 0, -0.25,
      0, 0, 0.17, side * 0.54, 0, -0.25, 0, 0, -0.14,
    );
  }
  shape.push(-0.09, 0.016, 0, 0, 0.025, 0.31, 0.09, 0.016, 0, -0.09, 0.016, 0, 0.09, 0.016, 0, 0, 0.025, -0.39);
  const geo = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(shape, 3));
  const flap = new THREE.InstancedBufferAttribute(new Float32Array(24), 1).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("aFlap", flap);
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  material.customProgramCacheKey = () => "ambience:wing-beat";
  material.onBeforeCompile = shader => {
    shader.vertexShader = "attribute float aFlap;\n" + shader.vertexShader.replace("#include <begin_vertex>", `
      #include <begin_vertex>
      transformed.y += abs(transformed.x) * sin(aFlap);
      transformed.x *= cos(aFlap);
    `);
  };
  const mesh = new THREE.InstancedMesh(geo, material, flap.count);
  mesh.name = "Cosmetic flying silhouettes";
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(flap.count * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const pose = new THREE.Object3D();
  mesh.count = 0;
  return {
    mesh,
    reset() { mesh.count = 0; },
    add(x, y, z, heading, roll, width, length, beat, color) {
      if (mesh.count === flap.count) return;
      const i = mesh.count++;
      pose.position.set(x, y, z);
      pose.rotation.set(0, heading, roll, "YXZ");
      pose.scale.set(width, width, length);
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
      mesh.setColorAt(i, color);
      flap.setX(i, beat);
    },
    finish() {
      mesh.visible = mesh.count > 0;
      if (mesh.count) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = flap.needsUpdate = true;
    },
  };
}

function chimneySources() {
  return MAP.buildings.flatMap(b => {
    let point;
    if (b.kind === "home") point = [-0.32 * b.w, -0.17 * b.d, 6.56];
    if (b.kind === "bakery") point = [0.34 * b.w, -0.27 * b.d, 5.52];
    if (b.kind === "inn") point = [0.35 * b.w, -0.18 * b.d, 8.82];
    if (b.kind === "cottage") {
      const { style } = cottageVariant(b);
      point = [style.chimney * b.w * 0.28, -0.83, 5.1 + style.porch * 0.12];
    }
    if (!point) return [];
    const at = worldPoint(b, point[0], point[1]);
    return [{ ...at, y: heightAt(b.x, b.z) + point[2], phase: hash(at.x, at.z) }];
  });
}

function canopySources() {
  const canopy = [], dust = [];
  for (const [x, z, scale, kind] of trees()) {
    const seed = hash(x, z);
    if ((kind === "oak" || kind === "oldOak" || kind === "blossom") && seed < 0.65) {
      canopy.push({ x, z, scale, y: heightAt(x, z), phase: seed, blossom: kind === "blossom" });
    }
    // Small groups in gaps alongside trees give discontinuous shafts of lit dust.
    if (seed < 0.08 && z < -55) {
      const dx = x + 2.6 * scale, dz = z + 1.6 * scale;
      dust.push({ x: dx, z: dz, y: heightAt(dx, dz), phase: seed * 12.5 });
    }
  }
  return { canopy, dust };
}

const WATER_CELL = 4;
const WATER_GRID = {
  x: floor(MAP.bounds.minX / WATER_CELL), z: floor(MAP.bounds.minZ / WATER_CELL),
  width: Math.ceil((MAP.bounds.maxX - MAP.bounds.minX) / WATER_CELL),
  height: Math.ceil((MAP.bounds.maxZ - MAP.bounds.minZ) / WATER_CELL),
};
function waterSamples() {
  const grid = new Array(WATER_GRID.width * WATER_GRID.height);
  for (let r = 0; r < WATER_GRID.height; r++) for (let c = 0; c < WATER_GRID.width; c++) {
    const cx = c + WATER_GRID.x, cz = r + WATER_GRID.z;
    const x = (cx + 0.12 + hash(cx, cz) * 0.76) * WATER_CELL;
    const z = (cz + 0.12 + hash(cz, cx + 9) * 0.76) * WATER_CELL;
    const w = waterAt(x, z);
    if (w) grid[r * WATER_GRID.width + c] = { x, z, y: w.surfaceY, phase: hash(x, z), sea: w.kind === "sea", calm: w.kind !== "river" || w.zone === "eddy" };
  }
  return grid;
}

function foamSources() {
  const river = MAP.water.find(w => w.id === "mountainRiver");
  return river.path.slice(0, 6).map(([x, z], i) => {
    const [nx, nz] = river.path[i + 1];
    const length = Math.hypot(nx - x, nz - z);
    return { x, z, dx: (nx - x) / length, dz: (nz - z) / length, y: river.surfaceAt[i], slope: (river.surfaceAt[i + 1] - river.surfaceAt[i]) / length, phase: i * 0.17 };
  });
}

function distantBoat(materials, sailing) {
  const batch = new Batch(), k = new Kit(batch);
  k.part(G.sphere(1, 8, 5), sailing ? materials.boatTrim : materials.terracotta, [0, 0, 0], undefined, [0.66, 0.28, 1.55]);
  k.part(G.sphere(1, 8, 5), materials.woodLight, [0, 0.12, 0], undefined, [0.58, 0.19, 1.38]);
  if (sailing) {
    k.part(G.cyl(0.03, 0.045, 2.7, 5), materials.woodDark, [0, 1.5, 0.13]);
    const sail = new THREE.Shape();
    sail.moveTo(0.08, 0.5);
    sail.quadraticCurveTo(0.42, 0.42, 1.12, 0.5);
    sail.quadraticCurveTo(0.48, 1.39, 0.08, 2.69);
    sail.closePath();
    const canvas = new THREE.ExtrudeGeometry(sail, { depth: 0.03, bevelEnabled: false, curveSegments: 3 });
    k.part(canvas, materials.cream, [0, 0, 0.15], [0, -Math.PI / 2, 0]);
  } else {
    k.part(G.box(1.05, 0.08, 0.3), materials.woodDark, [0, 0.27, 0.11]);
    for (const side of [-1, 1]) {
      k.part(G.box(0.95, 0.04, 0.055), materials.woodDark, [side * 0.87, 0.36, -0.05], [0, side * 0.23, -side * 0.18]);
      k.part(G.box(0.29, 0.05, 0.16), materials.woodLight, [side * 1.36, 0.27, 0.06]);
    }
  }
  const boat = batch.build({ bake: true, castShadow: false, receiveShadow: false });
  // Each boat has an independent fog fade, using its one baked palette material.
  boat.traverse(o => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    o.material.transparent = true;
    o.material.depthWrite = false;
    o.renderOrder = 3;
  });
  return boat;
}

export function createAmbience(scene, materials) {
  const root = new THREE.Group();
  root.name = "Ambient motion";
  const particles = spritePool(), wings = wingPool();
  const boats = [distantBoat(materials, true), distantBoat(materials, false)];
  boats[0].name = "Decorative sailboat";
  boats[1].name = "Decorative rowing boat";
  root.add(particles.mesh, wings.mesh, ...boats);
  scene.add(root);
  const boatMaterials = boats.map(boat => boat.children.map(mesh => mesh.material));
  const chimneys = chimneySources(), { canopy, dust } = canopySources();
  const water = waterSamples(), foam = foamSources();
  const flowerbeds = [...PLAZA_FLOWERBEDS, [-45.5, 23], [43, -46], [-81, -72], [-73, -89], [-29, 82]]
    .map(([x, z]) => ({ x, z, y: heightAt(x, z) + 0.68, phase: hash(x, z) * TAU }));
  const meadows = [[-46, 26], [-29, 22], [-19, 10], [26, 28], [0, 44], [-84, -72], [-106, -69], [51, -230], [108, -28], [126, 16], [11, -144]]
    .map(([x, z]) => ({ x, z, y: heightAt(x, z) + 0.67, phase: hash(x, z) * TAU }));
  const flockLanes = [[-15, 11], [58, 35], [-92, -83], [0, -123], [51, -230], [102, -15], [-53, 87]];
  const gullOrbits = [[-3, 106, 10, 4.9], [9, 110, 8, 5.4], [-71, 105, 8, 5.7], [113, 96, 11, 6.1], [WORLD.offshore.cx, WORLD.offshore.cz, 10, 6]];
  const reducedMotion = globalThis.matchMedia("(prefers-reduced-motion: reduce)");
  let fleetTime = 0;

  function update(state, focus, elapsed, dt, weather, gust, lamps) {
    const area = state.player.area;
    const land = area === "land";
    root.visible = (land || area === "offshore") && !reducedMotion.matches;
    if (!root.visible) return;
    const bucket = floor(state.timeMs / BUCKET_LENGTH_MS) % 4;
    const dawn = bucket === 0, day = bucket === 1, dusk = bucket === 2, night = bucket === 3;
    const storm = weather === "storm", wet = storm || weather === "rain", fog = weather === "fog";
    const angle = windAngle(state.day, state.timeMs), wx = cos(angle), wz = sin(angle);
    const wind = 0.6 + gust;
    particles.reset();
    wings.reset();

    if (land) {
      // Soft puffs start small and opaque, spread with age and flatten in rain.
      const plume = dawn || dusk ? 6 : 4;
      for (const c of chimneys) {
        if (!inside(c.x, c.z, focus, 33)) continue;
        for (let i = 0; i < plume; i++) {
          const u = fraction(elapsed * 0.145 + c.phase + i / plume);
          const drift = u * wind * (wet ? 5.4 : 3.2);
          const wobble = sin(u * 7 + c.phase * TAU) * u * 0.26;
          const size = 0.13 + u * (wet ? 0.64 : 0.52);
          particles.add(SMOKE, c.x + wx * drift - wz * wobble, c.y + u * (wet ? 1.02 : 2.85), c.z + wz * drift + wx * wobble,
            size * (wet ? 1.32 : 1), size * (wet ? 0.54 : 1), u * 1.5, COLORS.smoke, (dawn || dusk ? 0.52 : 0.36) * fade(u));
        }
      }
      if (!wet && !night) {
        for (const f of flowerbeds) {
          if (!inside(f.x, f.z, focus, 23)) continue;
          for (let i = 0; i < 2; i++) {
            const a = elapsed * 1.09 + f.phase + i * 2.6;
            wings.add(f.x + 1.18 * sin(a), f.y + 0.24 * sin(a * 2.2), f.z + 0.72 * cos(a * 1.2),
              Math.atan2(1.18 * cos(a), -0.86 * sin(a * 1.2)), 0.16 * sin(a), 0.16, 0.30,
              0.95 * sin(elapsed * 18 + i), i ? COLORS.rose : COLORS.honey);
          }
        }
      }
      if (dusk && !wet) {
        for (const f of meadows) {
          if (!inside(f.x, f.z, focus, 25)) continue;
          for (let i = 0; i < 10; i++) {
            const a = elapsed * 0.51 + f.phase + i * 2.4, r = 1.3 + i * 0.31;
            const blink = 0.1 + 0.9 * max(0, sin(elapsed * 2.4 + i * 1.83 + f.phase)) ** 3;
            particles.add(MOTE, f.x + r * cos(a), f.y + 0.45 * sin(a * 1.4), f.z + r * sin(a), 0.115, 0.115, 0, COLORS.firefly, blink * (fog ? 0.24 : 0.92));
          }
        }
      }
      if ((dawn || day) && !wet && !fog) {
        for (const f of dust) {
          if (!inside(f.x, f.z, focus, 21)) continue;
          for (let i = 0; i < 4; i++) {
            const u = fraction(elapsed * 0.12 + i * 0.27 + f.phase);
            const phase = i * 2.4 + f.phase;
            particles.add(MOTE, f.x + u * 1.48 + 0.36 * cos(phase), f.y + 0.68 + u * 2.2, f.z + u * 0.82 + 0.37 * sin(phase),
              0.058, 0.058, 0, COLORS.dust, 0.50 * fade(u));
          }
        }
      }
      for (const f of canopy) {
        if (!inside(f.x, f.z, focus, 20)) continue;
        for (let i = 0; i < 2; i++) {
          const u = fraction(elapsed * (storm ? 0.28 : 0.15) + f.phase + i * 0.47);
          const a = f.phase * TAU + i * 2.4, tumble = elapsed * 2.2 + a, drift = u * (1.4 + wind);
          const size = f.blossom ? 0.079 : 0.12;
          const color = f.blossom ? (i ? COLORS.petal : COLORS.petalPale) : (i ? COLORS.leaf : COLORS.leafDark);
          particles.add(LEAF, f.x + cos(a) * f.scale + drift * wx + 0.38 * sin(tumble),
            f.y + (1 - u) * (f.blossom ? 3.1 : 4.4) * f.scale + 0.55, f.z + sin(a) * f.scale + drift * wz,
            size, size * (0.24 + 0.6 * Math.abs(cos(tumble))), tumble * 0.71, color, 0.86 * fade(u));
        }
      }
      if (!storm && !night) {
        for (let i = 0; i < flockLanes.length; i++) {
          const [x, z] = flockLanes[i];
          if (!inside(x, z, focus, 38)) continue;
          const cycle = (elapsed + i * 24 + 6) % 52;
          if (cycle > 13) continue;
          for (let j = 0; j < 5; j++) {
            const rank = floor((j + 1) / 2), side = j % 2 ? -1 : 1;
            const t = elapsed * 7.5 + j * 0.6;
            wings.add(x - 25 + cycle * 4.1 - rank * 1.35, 10 + Math.abs(z) * 0.015 + 0.24 * sin(t * 0.28), z - 8 + cycle * 0.82 + rank * side * 1.23,
              1.38, 0.09, 0.32, 0.42, 0.68 * sin(t), COLORS.swallow);
          }
        }
      }

      const col = floor(focus.x / WATER_CELL) - WATER_GRID.x, row = floor(focus.z / WATER_CELL) - WATER_GRID.z;
      for (let r = max(0, row - 5); r <= min(WATER_GRID.height - 1, row + 5); r++) {
        for (let c = max(0, col - 6); c <= min(WATER_GRID.width - 1, col + 6); c++) {
          const w = water[r * WATER_GRID.width + c];
          if (!w) continue;
          const y = w.y + (w.sea ? waveHeight(w.x, w.z, elapsed) : 0);
          if (!wet && !fog && !night) {
            const flash = max(0, sin(elapsed * 1.55 + w.phase * 31)) ** 3;
            particles.add(SPARKLE, w.x, y + 0.09, w.z, 0.29 + flash * 0.39, 0.098, -0.27, COLORS.glint, flash * (day ? 0.72 : 0.45));
          }
          if (w.calm && !w.sea && w.phase < 0.52 && !storm) {
            const u = fraction(elapsed / 16 + w.phase * 27);
            if (u < 0.19) {
              const radius = 0.13 + u * 4.4;
              particles.add(RIPPLE, w.x, y + 0.06, w.z, radius, radius, 0, COLORS.ripple, 0.64 * fade(u / 0.19));
            }
          }
        }
      }
      for (const f of foam) {
        if (!inside(f.x, f.z, focus, 27)) continue;
        for (let i = 0; i < 18; i++) {
          const u = fraction(elapsed * (f.phase ? 0.44 : 0.58) + f.phase + i * 0.38197), length = u * (f.phase ? 5.7 : 6.8);
          const offset = (hash(f.x, i) - 0.5) * 5.7;
          particles.add(FOAM, f.x + f.dx * length - f.dz * offset, f.y + f.slope * length + 0.055, f.z + f.dz * length + f.dx * offset,
            0.25 + 0.38 * u, 0.12 + 0.26 * u, Math.atan2(f.dz, f.dx), COLORS.foam, 0.68 * fade(u));
        }
      }
    }

    if (!storm && !night) {
      for (let i = 0; i < gullOrbits.length; i++) {
        const [x, z, radius, height] = gullOrbits[i];
        if (!inside(x, z, focus, 38)) continue;
        const a = elapsed * 0.31 + i * 2.38;
        wings.add(x + cos(a) * radius, height + 0.46 * sin(a * 1.65), z + sin(a) * radius, -a, 0.26, 0.62, 0.77,
          0.66 * max(0, sin(a * 1.8)) * sin(elapsed * 6.4 + i), COLORS.gull);
      }
    }
    if (!storm) fleetTime += dt;
    for (let i = 0; i < boats.length; i++) {
      const boat = boats[i];
      const x = (i ? -20 : 19) + cos(fleetTime * 0.074 + i) * 4.5, z = (i ? 112 : 116) + sin(fleetTime * 0.091 + i) * 2.5;
      boat.visible = land && inside(x, z, focus, 52);
      if (!boat.visible) continue;
      const alpha = (fog ? 0.18 : 1) * (night ? 0.65 : 1) * min(1, (52 - Math.hypot(x - focus.x, z - focus.z)) / 9);
      for (const material of boatMaterials[i]) material.opacity = alpha;
      if (!storm || !boat.userData.posed) {
        boat.position.set(x, SEA_Y + 0.10 + waveHeight(x, z, elapsed), z);
        boat.rotation.set(0, 1.38 - i * 1.74 + sin(fleetTime * 0.21) * 0.12, 0.07 * sin(fleetTime * 1.38 + i));
        boat.userData.posed = true;
      }
    }
    if (night) {
      const flicker = 0.96 + 0.038 * sin(elapsed * 5.4) + 0.028 * sin(elapsed * 8.7 + 1.2);
      materials.window.emissiveIntensity = lamps * 1.6 * flicker;
    }
    particles.finish();
    wings.finish();
  }
  return { update };
}

