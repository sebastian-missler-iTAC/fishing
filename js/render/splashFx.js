// Water splashes for the fishing line: a ring ripple that widens and fades, a second fainter ring a beat later and a few
// droplets that hop up and fall back. Used where the bobber lands, on a nibble, a bite, the hook-up, when the fish jumps and when
// it escapes or is lifted out. Pooled: a fixed set of ring meshes (only visible while alive) and ONE instanced droplet mesh,
// no lights, no shadows, so it never recompiles anything or adds draw calls to an idle scene.
import * as THREE from "three";

const RINGS = 10, DROPS = 36;
const GRAVITY = 9.5;
const KINDS = { // ring: radius it grows to, life in seconds; drops: count and launch speed
  land: { r: 1.5, life: 1.0, drops: 9, speed: 2.4, rings: 2 },
  nibble: { r: 0.6, life: 0.7, drops: 0, speed: 0, rings: 1 },
  bite: { r: 1.1, life: 0.85, drops: 5, speed: 1.9, rings: 1 },
  hook: { r: 1.8, life: 1.0, drops: 12, speed: 3.0, rings: 2 },
  jump: { r: 1.5, life: 0.9, drops: 10, speed: 2.8, rings: 2 },
  escape: { r: 2.0, life: 1.1, drops: 14, speed: 3.2, rings: 2 },
};

export function createSplashFx() {
  const group = new THREE.Group();
  group.name = "Water splashes";
  const ringGeo = new THREE.RingGeometry(0.88, 1, 40).rotateX(-Math.PI / 2);
  const baseMaterial = () => new THREE.MeshBasicMaterial({
    color: "#f3fbff", transparent: true, opacity: 0, depthWrite: false, fog: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
  const ringMat = baseMaterial();
  ringMat.customProgramCacheKey = () => "splash-ring";
  const rings = Array.from({ length: RINGS }, () => {
    const mesh = new THREE.Mesh(ringGeo, ringMat.clone());
    mesh.renderOrder = 6; mesh.visible = false; mesh.frustumCulled = false;
    group.add(mesh);
    return { mesh, age: 0, delay: 0, life: 1, r: 1, on: false };
  });
  const dropMat = new THREE.MeshBasicMaterial({ color: "#eaf8ff", transparent: true, opacity: 0.9, depthWrite: false, fog: false });
  dropMat.customProgramCacheKey = () => "splash-drop";
  const drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.07, 0), dropMat, DROPS);
  drops.renderOrder = 7; drops.frustumCulled = false; drops.visible = false;
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(drops);
  const pool = Array.from({ length: DROPS }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, y0: 0, s: 1 }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
  let ringCursor = 0, dropCursor = 0;

  /** A splash of `kind` at a point on the water surface; `tint` recolours the rings (golden for legends); `scale` widens it. */
  function trigger(kind, x, y, z, { scale = 1, tint = null } = {}) {
    const k = KINDS[kind] ?? KINDS.land;
    for (let i = 0; i < k.rings; i++) {
      const ring = rings[ringCursor++ % RINGS];
      Object.assign(ring, { age: 0, delay: i * 0.18, life: k.life * (1 + i * 0.15), r: k.r * scale * (1 - i * 0.25), on: true });
      ring.mesh.position.set(x, y + 0.03 + i * 0.002, z);
      ring.mesh.material.color.set(tint ?? "#f3fbff");
      ring.strength = i ? 0.55 : 0.9;
    }
    for (let i = 0; i < k.drops; i++) {
      const d = pool[dropCursor++ % DROPS], a = Math.random() * Math.PI * 2, out = (0.25 + Math.random() * 0.75) * k.speed * 0.45 * scale;
      Object.assign(d, { on: true, x, z, y: y + 0.05, y0: y, vx: Math.cos(a) * out, vz: Math.sin(a) * out, vy: k.speed * (0.7 + Math.random() * 0.6), s: 0.7 + Math.random() * 0.7 });
    }
  }

  function update(dt) {
    for (const ring of rings) {
      if (!ring.on) continue;
      ring.age += dt;
      const u = (ring.age - ring.delay) / ring.life;
      if (u >= 1) { ring.on = false; ring.mesh.visible = false; continue; }
      if (u < 0) { ring.mesh.visible = false; continue; }
      const e = 1 - (1 - u) * (1 - u); // eased out: fast at first, then settles
      ring.mesh.visible = true;
      ring.mesh.scale.setScalar(Math.max(0.05, ring.r * (0.12 + 0.88 * e)));
      ring.mesh.material.opacity = ring.strength * (1 - u) * Math.min(1, u * 14);
    }
    let any = false, i = 0;
    for (const d of pool) {
      if (d.on) {
        d.vy -= GRAVITY * dt; d.x += d.vx * dt; d.z += d.vz * dt; d.y += d.vy * dt;
        if (d.y < d.y0) { d.on = false; }
      }
      if (d.on) { any = true; pos.set(d.x, d.y, d.z); sc.setScalar(d.s); } else { pos.set(0, -999, 0); sc.setScalar(0.0001); }
      m.compose(pos, q, sc);
      drops.setMatrixAt(i++, m);
    }
    drops.visible = any;
    if (any) drops.instanceMatrix.needsUpdate = true;
  }

  return { group, trigger, update };
}
