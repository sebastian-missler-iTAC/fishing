// Shared low-poly kit: palette materials, cached geometries, a transform-stack builder, and a static
// batcher that merges many small parts into one mesh per material (keeps draw calls low).
import * as THREE from "three";
import { WATER_MARKS, WATER_DEPTH, setWaterPalette, stillWater } from "./waterStyle.js";

// Shared time uniform for shader-animated materials (water waves, wind sway).
export const TIME = { value: 0 };
// Wind gusts scale every swaying material (1 = the old constant sway). Driven by the living-world view.
export const WIND = { value: 1 };

function std(color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0, flatShading: true, ...extra });
}

/**
 * Shader patches shared by the scenery materials: wind sway (`fx.sway`).
 * Programs are cached by onBeforeCompile source, so every variant needs its own cache key.
 */
function applyFx(mat) {
  const fx = mat.userData.fx;
  mat.customProgramCacheKey = () => `fx:${fx.perVertex ? "vertexSway" : fx.sway.join(":")}`;
  mat.onBeforeCompile = shader => {
    const [amount, base] = fx.sway ?? [];
    const sway = fx.perVertex ? "aSway * vec3(0.01, 0.001, 0.001)" : `vec3(${base.toFixed(2)}, ${amount.toFixed(3)}, ${(amount * 0.6).toFixed(3)})`;
    shader.uniforms.uTime = TIME;
    shader.uniforms.uWind = WIND;
    // aGround is the ground height under the object (merged batches write it), so sway grows with height above the ground.
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nuniform float uTime;\nuniform float uWind;\nattribute float aGround;${fx.perVertex ? "\nattribute vec3 aSway;" : ""}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vec3 sway = ${sway};
        ${fx.perVertex ? "if (sway.y > 0.0 || sway.z > 0.0)" : ""} {
          float swayH = max(0.0, transformed.y - aGround - sway.x);
          float swayP = uTime * 1.6 + transformed.x * 0.35 + transformed.z * 0.27;
          transformed.x += sin(swayP) * sway.y * swayH * uWind;
          transformed.z += cos(swayP * 0.8) * sway.z * swayH * uWind;
        }`);
  };
  mat.needsUpdate = true;
  return mat;
}
const fxOf = mat => (mat.userData.fx ??= { sway: null });

/** Adds gentle wind sway to vertices above `base` height over the ground (see applyFx). */
function withSway(mat, amount, base = 0.4) {
  fxOf(mat).sway = [amount, base];
  return applyFx(mat);
}
// Cloth uses the same shadowless sway batch as grass, with its bend weight measured from a pinned edge.
const cloths = new WeakMap(), clothBoxes = new Map();
export function windCloth(material, pinnedEdge) {
  let cloth = cloths.get(material);
  if (!cloth) {
    cloth = withSway(material.clone(), 0.12, 0.02);
    cloth.userData.noShadow = true;
    cloths.set(material, cloth);
  }
  let box = clothBoxes.get(pinnedEdge);
  if (!box) {
    box = new THREE.BoxGeometry(1, 1, 1, 1, 3, 3);
    const pos = box.attributes.position;
    const weight = new Float32Array(pos.count);
    for (let i = 0; i < weight.length; i++) {
      const loose = pinnedEdge === "top" ? 0.5 - pos.getY(i) : 0.5 + pos.getZ(i);
      weight[i] = loose * loose;
    }
    box.setAttribute("clothWeight", new THREE.BufferAttribute(weight, 1));
    clothBoxes.set(pinnedEdge, box);
  }
  return { box, cloth };
}

// Wave model shared by the water shader and JS (boats/bobbers ride the same surface).
// Height ramps from `near` at the shore (z <= z0) to `far` out at sea (z >= z1). The coast runs along z ~ 94..97:
// a gentle surf on the beach, bigger swells beyond the docks.
export const SEA_WAVES = { freq: 0.42, near: 0.07, far: 0.55, z0: 95, z1: 126 };
// Weather multiplier on the sea swell (storms roughen it); shared by the shader and waveHeight().
export const WAVE_GAIN = { value: 1 };
// Deep Trench: its own rough sea with big, slower swells (its gain rises in storms).
export const TRENCH_GAIN = { value: 1 };
export const TRENCH_WAVES = { freq: 0.24, near: 1.1, far: 1.1, z0: 0, z1: 1, gain: TRENCH_GAIN };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function waveHeight(x, z, t, w = SEA_WAVES) {
  const f = w.freq, amp = (w.near + (w.far - w.near) * smooth(w.z0, w.z1, z)) * (w.gain ? w.gain.value : w === SEA_WAVES ? WAVE_GAIN.value : 1);
  return (Math.sin(x * f + t * 1.2) * 0.5 + Math.sin(z * f * 0.8 - t * 0.9) * 0.35 + Math.sin((x + z) * f * 1.7 + t * 1.9) * 0.15) * amp;
}

/**
 * Make a flat decal (foam ring, glow disc) ride the sea swell: the vertices get the same displacement as the sea shader, so the decal
 * is never swallowed by a crest (that made skerry and islet foam blink on and off). Works for any group scale (the offshore twin).
 */
export function rideSea(mat, key) {
  const f = SEA_WAVES.freq, n = v => v.toFixed(3), prevKey = mat.customProgramCacheKey?.bind(mat), prev = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => `${prevKey ? prevKey() : "ride"}:${key}`;
  mat.onBeforeCompile = (shader, renderer) => {
    prev?.call(mat, shader, renderer);
    shader.uniforms.uTime = TIME;
    shader.uniforms.uRideGain = WAVE_GAIN;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uRideGain;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vec4 rwp = modelMatrix * vec4(position, 1.0);
        float ramp = mix(${n(SEA_WAVES.near)}, ${n(SEA_WAVES.far)}, smoothstep(${n(SEA_WAVES.z0)}, ${n(SEA_WAVES.z1)}, rwp.z)) * uRideGain;
        float rw = sin(rwp.x * ${n(f)} + uTime * 1.2) * 0.5 + sin(rwp.z * ${n(f * 0.8)} - uTime * 0.9) * 0.35 + sin((rwp.x + rwp.z) * ${n(f * 1.7)} + uTime * 1.9) * 0.15;
        transformed.y += rw * ramp / length(modelMatrix[1].xyz);`);
  };
  return mat;
}

/** Animated sea and trench water. The swell modifiers stay identical to waveHeight() and the deck/bobber physics. */
function water(color, { freq, near, far = near, z0 = 0, z1 = 1, crest = 0, gain = null, deep = 0, shore = false }) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: crest ? 0.62 : 0.25, metalness: 0.02, flatShading: true, transparent: true, opacity: 0.94 });
  const n = v => v.toFixed(3);
  mat.customProgramCacheKey = () => `world-wave:${freq}:${near}:${far}:${z0}:${z1}:${crest}:${deep}:${shore}`;
  mat.onBeforeCompile = shader => {
    shader.uniforms.uTime = TIME;
    shader.uniforms.uWaveGain = gain ?? (crest ? WAVE_GAIN : { value: 1 });
    if (shore) setWaterPalette(shader, "sea");
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        uniform float uTime, uWaveGain;
        varying float vWave;
        varying vec2 vXZ;
        ${shore ? "attribute float aWaterDepth; varying float vWaterDepth;" : ""}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float amp = mix(${n(near)}, ${n(far)}, smoothstep(${n(z0)}, ${n(z1)}, wp.z)) * uWaveGain;
        float w = sin(wp.x * ${n(freq)} + uTime * 1.2) * 0.5 + sin(wp.z * ${n(freq * 0.8)} - uTime * 0.9) * 0.35
                + sin((wp.x + wp.z) * ${n(freq * 1.7)} + uTime * 1.9) * 0.15;
        transformed.z += w * amp;
        vWave = w * smoothstep(0.05, 0.3, amp);
        vXZ = wp.xz;
        ${shore ? "vWaterDepth = aWaterDepth;" : ""}`);
    if (crest) {
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>
          uniform float uTime;
          varying float vWave;
          varying vec2 vXZ;
          ${WATER_MARKS}
          ${shore ? `varying float vWaterDepth; ${WATER_DEPTH}` : ""}`)
        .replace("#include <color_fragment>", `#include <color_fragment>
          vec2 uv = vec2((vXZ.x + vXZ.y * 0.37) * 0.44, vXZ.y * 0.76 - vXZ.x * 0.095);
          uv += vec2(uTime * 0.10, uTime * -0.07);
          float mark = waterMark(uv, length(fwidth(vXZ)) * 0.23, uTime);
          float ripple = sin(vXZ.x * 2.3 + uTime * 2.1) * sin(vXZ.y * 2.7 - uTime * 1.6)
            + 0.5 * sin((vXZ.x - vXZ.y) * 4.1 + uTime * 3.0);
          float capMask = smoothstep(0.6, 0.85, vWave) * smoothstep(0.50, 1.12, ripple);
          ${shore ? "vec3 paint = waterPigment(vXZ, vWaterDepth, 3.1);" : "vec3 paint = diffuseColor.rgb;"}
          paint *= 1.0 + vWave * ${n(0.10 + deep * 0.22)};
          float glint = mark * ${shore ? "smoothstep(0.13, 0.95, vWaterDepth) * 0.24" : n(deep ? 0.08 : 0.20)};
          ${shore ? "paint = mix(paint, uWaterGlint, glint);" : "paint = mix(paint, vec3(0.39, 0.63, 0.64), glint);"}
          diffuseColor.rgb = mix(paint, vec3(0.88, 0.91, 0.84), capMask * ${n(crest)});`);
    }
  };
  return mat;
}

/**
 * Flowing river water: painted strokes track the channel; rapids and springs carry their own foam intensity.
 * Per-vertex aFlow gives speed, foam amount and opacity.
 */
function flowWater(color) {
  const mat = new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.94, depthWrite: false });
  mat.customProgramCacheKey = () => "world-painted-river";
  mat.onBeforeCompile = shader => {
    shader.uniforms.uTime = TIME;
    shader.uniforms.uRiverEdge = { value: new THREE.Color("#91b6a1") };
    shader.uniforms.uRiverFoam = { value: new THREE.Color("#e9f1d7") };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aFlow;\nvarying vec3 vFlow;\nvarying vec2 vRiverUV;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n vFlow = aFlow; vRiverUV = uv;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform float uTime;
        uniform vec3 uRiverEdge, uRiverFoam;
        varying vec3 vFlow;
        varying vec2 vRiverUV;
        ${WATER_MARKS}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float run = vRiverUV.y, crossBank = vRiverUV.x, time = uTime * vFlow.x;
        vec2 uv = vec2(run * 0.53 - time * 0.67 + crossBank * 0.86, crossBank * 3.5 + run * 0.086);
        float mark = waterMark(uv, length(fwidth(vRiverUV)) * 0.25, time);
        float ripple = sin(run * 1.86 - time * 2.0 + sin(crossBank * 4.0 + run * 0.35) * 1.6);
        float bank = smoothstep(0.46, 1.0, abs(crossBank));
        float lace = smoothstep(-0.36, 0.78, sin(run * 1.5 - time * 1.12) + 0.45 * cos(run * 3.84 + crossBank * 5.2));
        float foam = vFlow.y * (0.25 + 0.56 * smoothstep(0.24, 0.86, ripple) + 0.28 * mark)
          + bank * bank * (0.14 + 0.35 * vFlow.y) * lace;
        vec3 paint = mix(diffuseColor.rgb, uRiverEdge, bank * 0.77) * (1.0 + ripple * 0.052);
        diffuseColor.rgb = mix(paint, uRiverFoam, min(0.86, foam + mark * 0.32));
        diffuseColor.a = mix(diffuseColor.a, 1.0, foam * 0.66) * vFlow.z * (1.0 - smoothstep(0.84, 1.0, abs(crossBank)) * 0.46);`);
  };
  return mat;
}

/** The waterfall sheet: white streaks falling down the sheet (uv.x across 0..1, uv.y 0 at the lip .. 1 at the pool). */
function fallsWater() {
  const mat = new THREE.MeshStandardMaterial({ color: "#8fd0e0", roughness: 0.35, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
  mat.customProgramCacheKey = () => "fallsWater";
  mat.onBeforeCompile = shader => {
    shader.uniforms.uTime = TIME;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vFallUV;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n vFallUV = uv;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nvarying vec2 vFallUV;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        float col = floor(vFallUV.x * 16.0);
        float h = fract(sin(col * 12.9898) * 43758.5453);
        float band = fract(vFallUV.y * 2.2 - uTime * (0.9 + h * 0.8) + h * 5.0);
        float streak = smoothstep(0.0, 0.25, band) * (1.0 - smoothstep(0.45, 1.0, band));
        float edge = smoothstep(0.0, 0.12, vFallUV.x) * (1.0 - smoothstep(0.88, 1.0, vFallUV.x));
        float splash = smoothstep(0.78, 1.0, vFallUV.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.96, 0.99, 1.0), 0.28 + 0.55 * streak + splash * 0.45);
        diffuseColor.a *= edge * (0.78 + 0.22 * streak);`);
  };
  return mat;
}

/**
 * Soft foam along a shore (vertex colour alpha already carries the fade; uv.x = 0 at the waterline .. 1 outwards).
 * `surf` > 0 adds bands rolling in from the sea; `surf` 0 is a quiet lapping ring.
 */
function shoreFoam(surf, rides = false) {
  const mat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, depthWrite: false, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  mat.customProgramCacheKey = () => `world-painted-shore:${surf}`;
  mat.onBeforeCompile = shader => {
    shader.uniforms.uTime = TIME;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vFoamW;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n vFoamW = (modelMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nvarying vec3 vFoamW;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        float edgeV = 1.0 - vColor.a;
        float q = vFoamW.x * 0.76 + vFoamW.z * 0.62;
        float tide = uTime * 0.69;
        float lap = 0.26 + 0.55 * smoothstep(-0.74, 0.61, sin(q * 1.15 - tide) + 0.41 * cos(q * 2.92 + tide * 0.61));
        float center = 0.2 + 0.065 * sin(q * 1.37 + tide) + 0.05 * cos(q * 3.26);
        float dist = abs(edgeV - center);
        float crest = 1.0 - smoothstep(0.01, 0.16 + fwidth(edgeV), dist);
        ${surf > 0 ? `float second = abs(edgeV - 0.57 - 0.13 * sin(q * 0.64 - tide));
        crest += (1.0 - smoothstep(0.013, 0.10 + fwidth(edgeV), second)) * 0.75;` : ""}
        diffuseColor.a *= lap * (0.25 + 0.8 * crest);`);
  };
  return rides ? rideSea(mat, `shoreFoam:${surf}`) : mat;
}

/** Spray at the foot of the waterfall: soft white discs (round sprite texture). */
function mistTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d"), grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, "rgba(255,255,255,0.9)"); grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function stripeTexture(a, b, n = 6) {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 32;
  const g = c.getContext("2d");
  g.fillStyle = a; g.fillRect(0, 0, 128, 32);
  g.fillStyle = b;
  for (let i = -1; i < n + 1; i++) {
    g.beginPath();
    const x = (i * 128) / n;
    g.moveTo(x, 32); g.lineTo(x + 64 / n, 32); g.lineTo(x + 64 / n + 16, 0); g.lineTo(x + 16, 0); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export const mistSprite = mistTexture;
export function createMaterials() {
  const M = {
    grass: std("#829c58"), grassDark: std("#6c8c50"), grassLight: std("#a0b772"), sand: std("#dec295"), sandWet: std("#b69a72"),
    path: std("#d8bf8e"), pathEdge: std("#c4a676"), soil: std("#7a5a3e"),
    wood: std("#a07955"), woodDark: std("#6e513c"), woodLight: std("#bf9c70"), plank: std("#c0986e"), plankDark: std("#a2825d"),
    stone: std("#a39a88"), stoneDark: std("#827a6e"), stoneLight: std("#c0b9a3"), moss: std("#7d914e"),
    cream: std("#eee0c2"), plaster: std("#e8d9bc"), terracotta: std("#be775c"), roofRed: std("#aa674f"), roofRedDark: std("#90594a"),
    roofGreen: std("#788352"), roofHome: std("#647e7c"), roofHomeDark: std("#536865"), roofGreenDark: std("#596348"), trunk: std("#785943"), birch: std("#ded8c4"), birchMark: std("#3f3a35"),
    leaf: [std("#779458"), std("#8ba65e"), std("#608250"), std("#a2b468")],
    leafStill: std("#779458"), // for greenery on buildings: must not sway
    pine: [std("#507565"), std("#628567")],
    pineDark: [std("#3d6252"), std("#52765a")], // alpine pines on the plateau
    fern: std("#5f8f4a"), beachGrass: std("#aab46c"), shrub: std("#5d7b4c"), heather: std("#a985b9"),
    mushroomTan: std("#c0986e"), driftwood: std("#cbbba0"),
    white: std("#f6f1e6"), red: std("#c9463d"), orange: std("#e8872e"), yellow: std("#f2cf5b"), blue: std("#4f7fb0"), black: std("#2e2925"),
    metal: std("#7d8288", { metalness: 0.4, roughness: 0.5 }), rope: std("#cdb58a"),
    pink: std("#dfa393"), lilac: std("#b69ad8"), petalWhite: std("#f4e8d3"), petalYellow: std("#f2d06b"),
    lily: std("#5f9a58"), reed: std("#7e9a4a"), reedTop: std("#785943"),
    window: new THREE.MeshStandardMaterial({ color: "#46586a", emissive: "#ffc46b", emissiveIntensity: 0, roughness: 0.3, flatShading: true }),
    lampGlass: new THREE.MeshStandardMaterial({ color: "#fff1c9", emissive: "#ffcf7a", emissiveIntensity: 0.2, roughness: 0.4 }),
    boatHull: std("#e6d9bb"), boatTrim: std("#517c7d"), sail: std("#f5ecd8", { side: THREE.DoubleSide }),
    lake: water("#5aa7b3", { freq: 0.9, near: 0.035 }),
    worldPond: stillWater("pond", TIME), worldLake: stillWater("lake", TIME),
    shoreSea: water("#407f92", { ...SEA_WAVES, crest: 0.85, shore: true }),
    river: flowWater("#5b9798"), falls: fallsWater(), shoreFoam: shoreFoam(0), surfFoam: shoreFoam(1), isletShoreFoam: shoreFoam(0, true), isletSurfFoam: shoreFoam(1, true), sea: water("#407f92", { ...SEA_WAVES, crest: 0.85 }),
    trenchSea: water("#1b3a50", { ...TRENCH_WAVES, crest: 1, deep: 1 }),
    trenchRock: std("#34383f"), trenchRockLight: std("#4c525a"), trenchRockWet: std("#262a30", { roughness: 0.5 }),
    steel: std("#8a3a30", { roughness: 0.6, metalness: 0.2 }), steelDark: std("#2a2c30", { roughness: 0.6, metalness: 0.3 }), steelLight: std("#d8d2c4", { roughness: 0.7 }),
    rust: std("#9a5a34"), tyre: std("#1e1e20"), deckSteel: std("#5c6268", { roughness: 0.8, metalness: 0.2 }),
    foam: new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.5, depthWrite: false }),
    skerryFoam: rideSea(new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.5, depthWrite: false }), "skerryFoam"),
    spot: new THREE.MeshBasicMaterial({ color: "#fff4d6", transparent: true, opacity: 0.45, depthWrite: false }),
    barrier: std("#ffffff", { map: stripeTexture("#f4efe4", "#d4463a") }),
    cone: std("#ec7a2c"),
  };
  // Leaves, reeds and grass sway in the wind (after merging, heights are world heights).
  M.leaf.forEach(m => withSway(m, 0.025, 1.2));
  M.pine.forEach(m => withSway(m, 0.015, 1.0));
  M.pineDark.forEach(m => withSway(m, 0.015, 1.0));
  withSway(M.fern, 0.12, 0.02); // same sway as the grass tufts, so they bake into one material
  withSway(M.beachGrass, 0.12, 0.02);
  withSway(M.reed, 0.09, 0.1);
  withSway(M.reedTop, 0.09, 0.1);
  withSway(M.grassLight, 0.12, 0.02);
  M.windCloth = windCloth;
  return M;
}

/** Flag a geometry as shared between many meshes: renderers that drop a model must not dispose it (scene.js disposeUnshared). */
export const markShared = g => { g.userData.shared = true; return g; };

/** Free the GPU buffers of geometry only this subtree owns (not `markShared` ones, not materials); call it when a model is dropped. */
export const disposeOwnGeometry = root => root.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });

// Geometry cache so identical primitives are shared.
const geoCache = new Map();
function cached(key, make) {
  let g = geoCache.get(key);
  if (!g) { g = make(); g.userData.shared = true; geoCache.set(key, g); }
  return g;
}
export const G = {
  box: (w, h, d) => cached(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)),
  cyl: (rt, rb, h, s = 8) => cached(`c${rt},${rb},${h},${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s)),
  cone: (r, h, s = 8) => cached(`k${r},${h},${s}`, () => new THREE.ConeGeometry(r, h, s)),
  sphere: (r, w = 10, h = 8) => cached(`s${r},${w},${h}`, () => new THREE.SphereGeometry(r, w, h)),
  ico: (r, d = 0) => cached(`i${r},${d}`, () => new THREE.IcosahedronGeometry(r, d)),
  dodeca: r => cached(`d${r}`, () => new THREE.DodecahedronGeometry(r, 0)),
  torus: (r, t, rs = 6, ts = 12) => cached(`t${r},${t},${rs},${ts}`, () => new THREE.TorusGeometry(r, t, rs, ts)),
  circle: (r, s = 16) => cached(`o${r},${s}`, () => new THREE.CircleGeometry(r, s).rotateX(-Math.PI / 2)),
};

const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
function compose(x, y, z, rx, ry, rz, sx, sy, sz) {
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
}

/** Transform-stack builder writing parts into a sink (Batch for static scenery, GroupSink for live objects). */
export class Kit {
  constructor(sink) { this.sink = sink; this.stack = [new THREE.Matrix4()]; }
  get top() { return this.stack[this.stack.length - 1]; }
  push(x = 0, y = 0, z = 0, ry = 0, s = 1, rx = 0, rz = 0) {
    this.stack.push(this.top.clone().multiply(compose(x, y, z, rx, ry, rz, s, s, s)));
    return this;
  }
  pop() { this.stack.pop(); return this; }
  /** part(geo, mat, [x,y,z], [rx,ry,rz], [sx,sy,sz]) */
  part(geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
    const sc = typeof s === "number" ? [s, s, s] : s;
    this.sink.add(geo, mat, this.top.clone().multiply(compose(p[0], p[1], p[2], r[0], r[1], r[2], sc[0], sc[1], sc[2])));
    return this;
  }
}

// Baked materials: plain flat-shaded palette materials are merged into one material per (roughness, metalness, sway)
// with the colour written into the vertices, so a chunk of scenery needs a handful of draw calls instead of ~40.
const bakedCache = new Map();
function bakeKey(mat) {
  if (!mat.isMeshStandardMaterial || mat.map || mat.transparent || mat.side !== THREE.FrontSide || !mat.flatShading || mat.emissive.getHex() !== 0 || mat.userData.noBake) return null;
  const sway = mat.userData.fx?.sway;
  return `${mat.roughness}:${mat.metalness}:${sway ? sway.join(":") : "-"}`;
}
function bakedMaterial(key, mat, perVertex = false) {
  let m = bakedCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: mat.roughness, metalness: mat.metalness, flatShading: true });
    const sway = mat.userData.fx?.sway;
    if (perVertex) {
      fxOf(m).perVertex = true;
      applyFx(m);
    } else if (sway) withSway(m, sway[0], sway[1]);
    bakedCache.set(key, m);
  }
  return m;
}

/**
 * Merges the meshes of a hand-built object (character rigs, boats, animated building parts) so it needs a few draw
 * calls instead of one per part. Meshes are merged per owner group and (baked or real) material; groups in `keep`
 * (the animated joints, referenced from outside) stay, everything else inside them is flattened into the nearest kept
 * ancestor. `skip` lists materials that must stay real (their colour is changed later).
 */
export function bakeMeshes(root, keep = new Set(), { skip = [] } = {}) {
  keep.add(root);
  const owners = new Map();
  const entryFor = (owner, mat, cast, recv) => {
    let map = owners.get(owner);
    if (!map) owners.set(owner, (map = new Map()));
    const bk = skip.includes(mat) ? null : bakeKey(mat), key = `${bk ?? "m" + mat.uuid}|${cast}${recv}`;
    let e = map.get(key);
    if (!e) map.set(key, (e = { mat, out: bk ? bakedMaterial(bk, mat) : mat, baked: !!bk, cast, recv, parts: [] }));
    return e;
  };
  const visit = (node, owner, m) => {
    for (const child of [...node.children]) {
      child.updateMatrix();
      if (child.isMesh && !child.isInstancedMesh && !Array.isArray(child.material) && child.visible) {
        entryFor(owner, child.material, child.castShadow, child.receiveShadow).parts.push([child.geometry, m.clone().multiply(child.matrix), child.material.color]);
        node.remove(child);
      } else if (keep.has(child)) visit(child, child, new THREE.Matrix4());
      else if (child.isGroup && child.visible) {
        visit(child, owner, m.clone().multiply(child.matrix));
        node.remove(child);
      }
    }
  };
  visit(root, root, new THREE.Matrix4());
  const normalMatrix = new THREE.Matrix3(), v = new THREE.Vector3();
  for (const [owner, entries] of owners) for (const e of entries.values()) {
    const flat = e.parts.map(([geo, m, color]) => [geo.index ? geo.toNonIndexed() : geo, m, color]);
    const count = flat.reduce((n, [g]) => n + g.attributes.position.count, 0);
    const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3);
    const col = e.baked ? new Float32Array(count * 3) : null, uv = e.baked ? null : new Float32Array(count * 2);
    let o = 0;
    for (const [g, m, color] of flat) {
      normalMatrix.getNormalMatrix(m);
      const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, T = g.attributes.artTint;
      for (let i = 0; i < P.count; i++, o++) {
        v.fromBufferAttribute(P, i).applyMatrix4(m);
        pos[o * 3] = v.x; pos[o * 3 + 1] = v.y; pos[o * 3 + 2] = v.z;
        if (N) v.fromBufferAttribute(N, i).applyMatrix3(normalMatrix).normalize(); else v.set(0, 1, 0);
        nor[o * 3] = v.x; nor[o * 3 + 1] = v.y; nor[o * 3 + 2] = v.z;
        if (col) { col[o * 3] = color.r * (T ? T.getX(i) : 1); col[o * 3 + 1] = color.g * (T ? T.getY(i) : 1); col[o * 3 + 2] = color.b * (T ? T.getZ(i) : 1); }
        if (uv && U) { uv[o * 2] = U.getX(i); uv[o * 2 + 1] = U.getY(i); }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    if (col) geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    if (uv) geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, e.out);
    mesh.castShadow = e.cast;
    mesh.receiveShadow = e.recv;
    owner.add(mesh);
  }
  return root;
}

// --- Flipbooks: far animals play a few baked frames of their walk or run instead of gliding as a statue ---------------
/** Poses with a movement loop worth playing on a baked far copy. */
export const CYCLE_POSES = new Set(["walk", "run", "wounded", "fly", "swim", "flop", "follow", "climb", "stalk"]);
const CYCLE_T0 = 0.037; // a phase where strides are under way, so the half-period mirror pose never looks like a match
const poseSignature = root => { const out = []; root.traverse(o => out.push(o.position.x, o.position.y, o.position.z, o.rotation.x, o.rotation.y, o.rotation.z, o.scale.y)); return out; };
/** The loop length (s) of a model whose update(dt, t, pose) is a pure function of t: the first return to its shape at CYCLE_T0. */
export function cyclePeriod(model, pose) {
  // Two samples a moment apart, so a pose passing the same spot in the other direction (half a stride later) is no match.
  const DT = 0.04, at = t => { model.update?.(0, t, pose); const a = poseSignature(model); model.update?.(0, t + DT, pose); return a.concat(poseSignature(model)); };
  const a = at(CYCLE_T0), ts = [], ds = [];
  for (let t = CYCLE_T0 + 0.12; t <= CYCLE_T0 + 3; t += 0.01) {
    const b = at(t);
    let d = 0;
    for (let i = 0; i < a.length; i++) d += (a[i] - b[i]) ** 2;
    ts.push(t - CYCLE_T0); ds.push(d);
  }
  // The first strong return (slow extras like a tail swing or breathing make shallow false dips); else the best one.
  const max = Math.max(...ds);
  if (!(max > 1e-9)) return 0; // a still pose: one frame
  for (let i = 1; i < ds.length - 1; i++) if (ds[i] <= ds[i - 1] && ds[i] <= ds[i + 1] && ds[i] < max * 0.03) return ts[i];
  return ts[ds.indexOf(Math.min(...ds))];
}
/**
 * A baked flipbook of one pose: a Group with 6-12 baked copies over one loop (only one visible at a time, so it costs
 * what one baked copy costs). `probe` is a fresh model to measure the loop on; `bakeAt(t)` returns a baked copy at time t.
 * Clones share the geometry; drive them with showCycle.
 */
export function bakeCycle(probe, pose, bakeAt) {
  const period = CYCLE_POSES.has(pose) ? cyclePeriod(probe, pose) : 0, group = new THREE.Group();
  const n = period > 0 ? Math.min(12, Math.max(6, Math.round(period / 0.07))) : 1; // about 14 frames a second
  for (let i = 0; i < n; i++) { const f = bakeAt(CYCLE_T0 + (i * period) / n); f.visible = i === 0; group.add(f); }
  group.userData.period = period;
  return group;
}
/** Show the frame of a flipbook (from bakeCycle) for time t. */
export function showCycle(group, t) {
  const n = group.children.length, p = group.userData.period;
  if (!(p > 0) || n < 2) return;
  const i = Math.floor((((t / p) % 1) + 1) % 1 * n) % n;
  for (let j = 0; j < n; j++) group.children[j].visible = j === i;
}

/** Small separate meshes (shoes, spokes, cranks) add a shadow-pass draw call each for a shadow nobody can see: skip them. Skinned bodies keep theirs. */
export function skipTinyShadows(root, maxVerts = 100) {
  root.traverse(o => { if (o.isMesh && !o.isSkinnedMesh && o.geometry.attributes.position.count < maxVerts) o.castShadow = false; });
}

/** Collects static parts and merges them per material. `ground` is the ground height under the object being added. */
export class Batch {
  constructor() { this.byMat = new Map(); this.ground = 0; }
  add(geo, mat, matrix) {
    if (!this.byMat.has(mat)) this.byMat.set(mat, []);
    this.byMat.get(mat).push([geo, matrix, this.ground]);
  }
  /** Merged meshes. `bake`: collapse plain palette materials (see bakeKey). Returns a Group of meshes. */
  build({ castShadow = true, receiveShadow = true, noShadow = [], bake = false } = {}) {
    const group = new THREE.Group();
    const normalMatrix = new THREE.Matrix3();
    const v = new THREE.Vector3();
    const groups = new Map(); // output material -> [[mat, parts], ...]
    // Keep the original shadow policy for each sway preset (e.g. fern shares the shadowless grass preset).
    const shadowless = new Set();
    for (const mat of this.byMat.keys()) {
      if (mat.userData.noShadow || noShadow.includes(mat)) shadowless.add(bake ? bakeKey(mat) ?? mat : mat);
    }
    const swayKeys = new Map();
    const compatiblePresets = new Map();
    const movingKeys = new Set();
    const packedSways = new Map();
    if (bake) for (const mat of this.byMat.keys()) {
      const preset = bakeKey(mat);
      if (!preset) continue;
      const sway = mat.userData.fx?.sway;
      const [amount, base] = sway ?? [0, 0];
      // Use the same precision as the uniform material and leave out-of-range presets in their own batch.
      const packed = [Math.round(base * 100), Math.round(amount * 1000), Math.round(amount * 600)];
      if (packed.some(value => value < 0 || value > 255)) continue;
      packedSways.set(mat, packed);
      const key = `${mat.roughness}:${mat.metalness}:vertexSway:${shadowless.has(preset)}`;
      swayKeys.set(mat, key);
      if (!compatiblePresets.has(key)) compatiblePresets.set(key, new Set());
      compatiblePresets.get(key).add(preset);
      if (sway) movingKeys.add(key);
    }
    for (const [mat, parts] of this.byMat) {
      const key = bake ? bakeKey(mat) : null;
      const skipShadow = shadowless.has(key ?? mat);
      const swayKey = swayKeys.get(mat);
      // Stationary parts share the batch with swaying parts when their material and shadow policy match.
      const out = movingKeys.has(swayKey) && compatiblePresets.get(swayKey).size > 1
        ? bakedMaterial(swayKey, mat, true)
        : key ? bakedMaterial(key, mat) : mat;
      if (!groups.has(out)) groups.set(out, []);
      groups.get(out).push([mat, parts, !!key, skipShadow]);
    }
    for (const [out, sources] of groups) {
      let count = 0;
      const flat = [];
      const perVertex = out.userData.fx?.perVertex;
      for (const [mat, parts, baked] of sources) {
        const sway = perVertex ? packedSways.get(mat) : null;
        for (const [geo, m, ground] of parts) {
          const g = geo.index ? cached(geo.uuid + "ni", () => geo.toNonIndexed()) : geo;
          count += g.attributes.position.count;
          flat.push([g, m, ground, baked ? mat.color : null, sway]);
        }
      }
      const baked = sources[0][2], sways = perVertex || out.userData.fx?.sway;
      const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3);
      const uv = baked ? null : new Float32Array(count * 2), col = baked ? new Float32Array(count * 3) : null, gnd = sways ? new Float32Array(count) : null;
      const swayData = perVertex ? new Uint8Array(count * 3) : null;
      let o = 0;
      for (const [g, m, ground, color, sway] of flat) {
        normalMatrix.getNormalMatrix(m);
        const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, cloth = g.attributes.clothWeight, tint = g.attributes.artTint;
        for (let i = 0; i < P.count; i++, o++) {
          v.fromBufferAttribute(P, i).applyMatrix4(m);
          pos[o * 3] = v.x; pos[o * 3 + 1] = v.y; pos[o * 3 + 2] = v.z;
          v.fromBufferAttribute(N, i).applyMatrix3(normalMatrix).normalize();
          nor[o * 3] = v.x; nor[o * 3 + 1] = v.y; nor[o * 3 + 2] = v.z;
          if (uv && U) { uv[o * 2] = U.getX(i); uv[o * 2 + 1] = U.getY(i); }
          if (col) {
            col[o * 3] = color.r * (tint ? tint.getX(i) : 1);
            col[o * 3 + 1] = color.g * (tint ? tint.getY(i) : 1);
            col[o * 3 + 2] = color.b * (tint ? tint.getZ(i) : 1);
          }
          if (gnd) gnd[o] = cloth ? pos[o * 3 + 1] - 0.02 - cloth.getX(i) : ground;
          if (sway) swayData.set(sway, o * 3);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
      if (uv) geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      if (col) geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
      if (gnd) geo.setAttribute("aGround", new THREE.BufferAttribute(gnd, 1));
      if (swayData) geo.setAttribute("aSway", new THREE.BufferAttribute(swayData, 3));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, out);
      const skipShadow = sources[0][3];
      mesh.castShadow = castShadow && !skipShadow;
      if (skipShadow) mesh.userData.noShadow = true;
      mesh.receiveShadow = receiveShadow;
      group.add(mesh);
    }
    return group;
  }
}

/**
 * Static scenery merged per chunk: `place(x, z, fn)` queues a build closure on the chunk under (x, z); `build(key)`
 * runs a chunk's closures into its own Batch (one merged mesh per baked material) when the chunk is needed.
 * Pass { shadow: false } to batch small details without including them in the shadow pass.
 * Chunks cull individually and only nearby ones cast shadows (the caller toggles `castShadow`).
 */
export class ChunkedBatch {
  constructor(chunkOf) { this.chunkOf = chunkOf; this.queued = new Map(); this.details = new Map(); }
  place(x, z, fn, { shadow = true } = {}) {
    const key = this.chunkOf(x, z), entries = shadow ? this.queued : this.details;
    if (!entries.has(key)) entries.set(key, []);
    entries.get(key).push(fn);
  }
  has(key) { return this.queued.has(key) || this.details.has(key); }
  /**
   * Runs the chunk's closures as fn(kit, batch, ctx) and merges the result. `ctx.group` takes loose meshes and `ctx.dynamic`
   * animated objects. Returns { group, merged, dynamic }: group holds the merged meshes, `merged` (a Group) is inside it.
   */
  build(key, makeKit, options = {}) {
    const batch = new Batch(), kit = makeKit(batch), ctx = { group: new THREE.Group(), dynamic: [] };
    for (const fn of this.queued.get(key) ?? []) { kit.stack.length = 1; batch.ground = 0; fn(kit, batch, ctx); }
    const merged = batch.build({ bake: true, ...options });
    if (this.details.has(key)) {
      const detail = new Batch(), detailKit = makeKit(detail);
      for (const fn of this.details.get(key)) { detailKit.stack.length = 1; detail.ground = 0; fn(detailKit, detail, ctx); }
      const shadowsOff = detail.build({ bake: true, castShadow: false });
      for (const mesh of [...shadowsOff.children]) {
        mesh.userData.noShadow = true;
        merged.add(mesh);
      }
    }
    ctx.group.add(merged);
    return { group: ctx.group, merged, dynamic: ctx.dynamic };
  }
}

/** Sink that creates individual meshes in a group (for animated/dynamic objects). */
export class GroupSink {
  constructor(group, { castShadow = true } = {}) { this.group = group; this.castShadow = castShadow; }
  add(geo, mat, matrix) {
    const mesh = new THREE.Mesh(geo, mat);
    matrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
    mesh.castShadow = this.castShadow;
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }
}
