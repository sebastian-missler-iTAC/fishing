// Shared, texture-free marks for water. All tints are picked in sRGB and applied as linear material colours.
import * as THREE from "three";

export const WATER_MARKS = `
float waterHash(vec2 q) {
  vec3 a = fract(vec3(q.xyx) * 0.1031);
  a += dot(a, a.yzx + 33.33);
  return fract((a.x + a.y) * a.z);
}

// A small moving brush mark, staggered across cells with randomized length, curvature and gaps.
float waterMark(vec2 uv, float aa, float time) {
  uv.x += floor(uv.y) * 0.53;
  vec2 id = floor(uv);
  float seed = waterHash(id + 19.7);
  vec2 offset = vec2(waterHash(id - 7.3), waterHash(id + 32.8)) - 0.5;
  vec2 delta = fract(uv) - 0.5 - offset * vec2(0.22, 0.46);
  float along = abs(delta.x) / mix(0.14, 0.36, offset.x + 0.5);
  float width = mix(0.020, 0.065, seed) * max(0.0, 1.0 - along * along);
  delta.y += delta.x * (offset.y * 0.75 + 0.19);
  float across = abs(delta.y + (delta.x * delta.x - 0.06) * (seed - 0.2) * 0.95);
  float mark = (1.0 - smoothstep(width * 0.25, width + aa, across)) * (1.0 - smoothstep(0.68, 1.0, along));
  return mark * smoothstep(0.29, 0.72, seed) * (0.64 + 0.36 * sin(seed * 20.0 + time));
}
`;

export const WATER_DEPTH = `
uniform vec3 uWaterShoal, uWaterShallow, uWaterDeep, uWaterGlint;

vec3 waterPigment(vec2 p, float depth, float depthScale) {
  float wet = depth / depthScale;
  float grain = sin(p.x * 0.56 + p.y * 0.63) * cos(p.y * 1.05 - p.x * 0.35);
  wet += grain * 0.11 * smoothstep(0.0, 0.20, wet);
  vec3 paint = mix(uWaterShoal, uWaterShallow, smoothstep(0.04, 0.60, wet));
  paint = mix(paint, uWaterDeep, smoothstep(0.40, 1.05, wet));
  float pebbleAA = length(fwidth(p)) * 0.36;
  if (wet < 0.83) {
    vec2 grid = p * vec2(1.09, 0.78);
    vec2 id = floor(grid);
    float pebble = waterHash(id + 3.92);
    vec2 d = fract(grid) - 0.5 - (vec2(waterHash(id + 8.0), waterHash(id - 4.0)) - 0.5) * 0.43;
    float footprint = max(abs(d.x) * 0.88 + abs(d.y) * 0.48, abs(d.y) * 1.25);
    float stone = (1.0 - smoothstep(0.09, 0.18 + pebbleAA, footprint)) * smoothstep(0.68, 0.91, pebble);
    paint *= 1.0 - 0.25 * stone * (1.0 - smoothstep(0.34, 0.83, wet));
  }
  return paint;
}
`;

const palettes = {
  pond: ["#a6bd9a", "#78b29f", "#568f89", "#c5eacb"],
  lake: ["#a4bea7", "#72b5aa", "#3c7c8c", "#c5eadd"],
  sea: ["#7fc9b6", "#48a9a6", "#2f8298", "#c1ece0"],
};

export function setWaterPalette(shader, kind) {
  const [shoal, shallow, deep, glint] = palettes[kind];
  shader.uniforms.uWaterShoal = { value: new THREE.Color(shoal) };
  shader.uniforms.uWaterShallow = { value: new THREE.Color(shallow) };
  shader.uniforms.uWaterDeep = { value: new THREE.Color(deep) };
  shader.uniforms.uWaterGlint = { value: new THREE.Color(glint) };
}

export function stillWater(kind, time) {
  const material = new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.96 });
  material.customProgramCacheKey = () => `world-still-water-v2:${kind}`;
  material.onBeforeCompile = shader => {
    shader.uniforms.uWaterTime = time;
    setWaterPalette(shader, kind);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        attribute float aWaterDepth;
        attribute float aWaterTone;
        varying vec2 vStillXZ;
        varying float vStillDepth, vStillTone;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vStillXZ = (modelMatrix * vec4(position, 1.0)).xz;
        vStillDepth = aWaterDepth;
        vStillTone = aWaterTone;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec2 vStillXZ;
        varying float vStillDepth, vStillTone;
        uniform float uWaterTime;
        ${WATER_MARKS}
        ${WATER_DEPTH}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 p = vStillXZ;
        vec3 pigment = waterPigment(p, vStillDepth, 1.50) * (1.0 + vStillTone);
        vec2 uv = vec2((p.x + p.y * 0.43) * 0.42, p.y * 0.8 - p.x * 0.11);
        float drift = sin(p.x * 0.44 + p.y * 0.48 - uWaterTime * 0.62);
        uv += vec2(0.13, -0.043) * uWaterTime + vec2(0.09, 0.12) * drift;
        float mark = waterMark(uv, length(fwidth(p)) * 0.23, uWaterTime * 1.24);
        float phase = p.x * 1.23 + p.y * 1.13 + uWaterTime * 0.64 + 1.52 * drift;
        float swell = 0.040 * sin(phase) + 0.029 * drift;
        float glint = mark * (0.37 + 0.16 * drift) * smoothstep(0.12, 0.60, vStillDepth);

        // A short second lapping line in the shallows, using the interpolated bed depth.
        float lap = 0.22 + 0.058 * drift + 0.025 * sin(p.x * 1.88 - p.y * 1.62 + uWaterTime * 0.75);
        float rim = (1.0 - smoothstep(0.008, 0.034 + fwidth(vStillDepth) * 0.9, abs(vStillDepth - lap)))
          * smoothstep(-0.25, 0.91, sin(p.x * 0.93 - p.y * 0.87 + uWaterTime * 0.70));
        diffuseColor.rgb *= mix(pigment * (1.0 + swell), uWaterGlint,
          min(0.64, glint + rim * 0.55));
        diffuseColor.a *= mix(0.87, 1.0, smoothstep(0.04, 0.42, vStillDepth));`);
  };
  return material;
}
