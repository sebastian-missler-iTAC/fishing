// Cloud shadows: a few large, soft, very faint dark patches that drift over the ground with the wind. They live in the world (no
// parallax, they slide over the terrain like everything else) and only show on clear days. One shared material with a radial
// gradient texture and per-vertex alpha, a handful of flat meshes that follow the ground, no lights, no shadow casting.
import * as THREE from "three";
import { heightAt, waterAt } from "../game/terrain.js";

const COUNT = 10, SEGS = 8, PERIOD = 110; // blobs wrap on a torus of this size around the player, far outside the picture
const FADE_FROM = 30, FADE_TO = 48; // the Chebyshev distance from the player where a blob fades out
const OPACITY = 0.14; // peak darkness of a blob centre
const SPEED = [1.0, 1.9]; // world units per second along the wind
const SIZE = [18, 40]; // diameter in world units
const LIFT = 0.1; // above the ground; polygonOffset keeps it from z-fighting on slopes
const GROUND_EVERY = 0.12; // seconds between ground-height refreshes of the vertices

const hash = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

function gradientTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d"), grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let i = 0; i <= 8; i++) { const u = i / 8; grad.addColorStop(u, `rgba(255,255,255,${(1 - smooth(0.3, 1, u)).toFixed(3)})`); }
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCloudShadows() {
  const group = new THREE.Group();
  group.name = "Cloud shadows";
  const material = new THREE.MeshBasicMaterial({
    map: gradientTexture(), color: "#1b2530", vertexColors: true, transparent: true, opacity: OPACITY, depthWrite: false, fog: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  material.customProgramCacheKey = () => "cloud-shadows";
  const verts = (SEGS + 1) ** 2;
  const blobs = Array.from({ length: COUNT }, (_, i) => {
    const geo = new THREE.PlaneGeometry(1, 1, SEGS, SEGS);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(verts * 4).fill(1), 4).setUsage(THREE.DynamicDrawUsage));
    const size = SIZE[0] + hash(i + 3) * (SIZE[1] - SIZE[0]);
    const mesh = new THREE.Mesh(geo, material);
    mesh.scale.set(size, 1, size * (0.8 + hash(i + 9) * 0.2)); // soft, nearly round patches (never stripes)
    mesh.renderOrder = 3; // after the terrain and the water bodies
    mesh.receiveShadow = mesh.castShadow = false;
    mesh.visible = false;
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.9 + 40 / size);
    group.add(mesh);
    // Spread over the torus on a jittered grid so they never bunch up.
    const col = i % 5, row = Math.floor(i / 5);
    return {
      mesh, geo, size, alpha: 0, ground: 0,
      speed: SPEED[0] + hash(i + 21) * (SPEED[1] - SPEED[0]), phase: hash(i + 33) * 6.28,
      x: (col + 0.25 + hash(i + 41) * 0.5) * (PERIOD / 5) - PERIOD / 2, z: (row + 0.25 + hash(i + 47) * 0.5) * (PERIOD / 2) - PERIOD / 2,
      placed: false,
    };
  });
  let dirX = 1, dirZ = 0, level = 0;

  /** `focus` {x, z}: the view centre. `wx, wz`: unit wind direction. `want`: 1 on a clear day, else 0 (eased in and out). */
  function update(dt, focus, wx, wz, want) {
    level += (want - level) * Math.min(1, dt / 2.5);
    group.visible = level > 0.01;
    if (!group.visible) return;
    dirX += (wx - dirX) * Math.min(1, dt / 4); dirZ += (wz - dirZ) * Math.min(1, dt / 4);
    const len = Math.hypot(dirX, dirZ) || 1, dx = dirX / len, dz = dirZ / len;
    for (const b of blobs) {
      if (!b.placed) { b.x += focus.x; b.z += focus.z; b.placed = true; }
      b.x += dx * b.speed * dt; b.z += dz * b.speed * dt;
      // Keep the blob within half a period of the player: it re-enters on the far side, faded out.
      b.x -= PERIOD * Math.round((b.x - focus.x) / PERIOD); b.z -= PERIOD * Math.round((b.z - focus.z) / PERIOD);
      const away = Math.max(Math.abs(b.x - focus.x), Math.abs(b.z - focus.z));
      const alpha = (1 - smooth(FADE_FROM, FADE_TO, away)) * level * (0.8 + 0.2 * Math.sin(b.phase + performance.now() * 0.00007));
      const show = alpha > 0.002;
      b.mesh.visible = show;
      if (!show) continue;
      b.mesh.position.set(b.x, 0, b.z);
      b.mesh.rotation.y = Math.atan2(-dz, dx) + 0.25 * Math.sin(b.phase);
      b.ground -= dt;
      const pos = b.geo.attributes.position, col = b.geo.attributes.color;
      if (b.ground <= 0 || b.alpha === 0) {
        b.ground = GROUND_EVERY;
        const cy = b.mesh.rotation.y, c = Math.cos(cy), s = Math.sin(cy);
        for (let i = 0; i < verts; i++) {
          const lx = pos.getX(i) * b.mesh.scale.x, lz = pos.getZ(i) * b.mesh.scale.z;
          const wxp = b.x + lx * c + lz * s, wzp = b.z - lx * s + lz * c; // three rotates a local point by +ry about Y
          const w = waterAt(wxp, wzp);
          pos.setY(i, (w ? w.surfaceY : heightAt(wxp, wzp)) + LIFT);
        }
        pos.needsUpdate = true;
      }
      if (Math.abs(b.alpha - alpha) > 0.0005) {
        for (let i = 0; i < verts; i++) col.setW(i, alpha);
        col.needsUpdate = true;
      }
      b.alpha = alpha;
    }
  }
  return { group, update };
}
