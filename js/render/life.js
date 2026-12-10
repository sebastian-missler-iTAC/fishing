// Living-world view: villagers on their daily rounds, wildlife, wind, drifting leaves and chimney smoke.
// It only reads the frame produced by game/life.js (positions and behaviours) and pools the models it needs.
// Nothing outside ~55 units of the player is updated or shown (the game side already culls at 80).
import * as THREE from "three";
import { G, WIND, bakeMeshes, skipTinyShadows } from "./kit.js";
import * as models from "./models.js";
import { animatePerson, batchCyclistLegs, batchPerson, freezePerson, syncPerson } from "./models/people.js";
import { makeWorldPerson } from "./models/npcs.js";
import { makeDragonfly, makeFishJumpSplash, makeFrog, makeSongbirdFlock } from "./models/fauna.js";
import { animateVehicle, makeBike } from "./models/vehicles.js";
import { MAP } from "../game/map.js";
import { heightAt, normalAt, regionAt } from "../game/terrain.js";
import { cottageVariant, worldPoint } from "../game/decor.js";

const SHOW_RANGE = 55;
const TAU = Math.PI * 2;
const MAKERS = {
  songbirds: () => makeSongbirdFlock({ inWorld: true, perches: false }), frog: () => makeFrog(), dragonfly: () => makeDragonfly({ inWorld: true }),
  fishJump: () => makeFishJumpSplash(),
};
// Startled animals: the frog hops off, the rest take to the air. (Everything huntable lives in render/hunt.js.)
const FLEE_STATE = { frog: "run" };
const ACTIVITIES = new Set(["fish", "water", "paint", "nets", "watch", "hop", "hives", "carve"]);
const LOOKING = new Set(["paint", "watch"]);
const SHADOWLESS = new Set(["dragonfly", "fishJump", "songbirds"]);
// Villagers on screen (plus a small margin) are animated; everyone else is drawn as one frozen, merged copy, which saves
// the draw calls of their live props and shadows. NEAR_RANGE keeps the closest ones animated whatever the camera does.
const NEAR_RANGE = 9;
const SCREEN_MARGIN = 1.2; // in normalized screen units: 1 is the screen edge
const screenPoint = new THREE.Vector3();

/** Is this world point on screen (or just past its edge) for the camera as it was last rendered? */
export function inView(camera, x, y, z) {
  screenPoint.set(x, y + 0.9, z).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix);
  return Math.abs(screenPoint.x) < SCREEN_MARGIN && Math.abs(screenPoint.y) < SCREEN_MARGIN;
}

/** Should a person at (x, y, z) be animated? */
export function animateAt(camera, dist, x, y, z) {
  return dist < NEAR_RANGE || inView(camera, x, y, z);
}
const ANIMAL_RANGE = 12.7; // wildlife keeps its closer switch: the full animal models cost more draw calls
const STATIC_KINDS = new Set(["frog"]);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const wrap = (v, size) => ((v % size) + size) % size;
const UP = new THREE.Vector3(0, 1, 0);

const STATIC_MATERIAL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });

/** Merge every mesh of a posed object into one mesh per material, in the object's own space (a static look-alike). */
function mergeStatic(object) {
  object.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(object.matrixWorld).invert();
  const g = { pos: [], nor: [], col: [] };
  const normalMatrix = new THREE.Matrix3(), v = new THREE.Vector3(), m = new THREE.Matrix4();
  object.traverseVisible(mesh => {
    if (!mesh.isMesh || mesh.isInstancedMesh || !mesh.visible || Array.isArray(mesh.material) || mesh.material.transparent) return;
    const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    m.multiplyMatrices(inverse, mesh.matrixWorld);
    normalMatrix.getNormalMatrix(m);
    const P = geo.attributes.position, N = geo.attributes.normal, C = geo.attributes.color;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m);
      g.pos.push(v.x, v.y, v.z);
      if (N) { v.fromBufferAttribute(N, i).applyMatrix3(normalMatrix).normalize(); g.nor.push(v.x, v.y, v.z); } else g.nor.push(0, 1, 0);
      if (C) g.col.push(C.getX(i), C.getY(i), C.getZ(i));
      else g.col.push(mesh.material.color.r, mesh.material.color.g, mesh.material.color.b);
    }
  });
  const out = new THREE.Group();
  out.name = "far";
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(g.pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(g.nor, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(g.col, 3));
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, STATIC_MATERIAL);
  mesh.castShadow = mesh.receiveShadow = true;
  out.add(mesh);
  out.visible = false;
  return out;
}

function bakeAnimal(root, kind) {
  if (kind === "fishJump") return root; // its parts hide and show themselves
  const keep = new Set();
  root.traverse(o => { if (o !== root && o.isGroup) keep.add(o); });
  bakeMeshes(root, keep);
  if (SHADOWLESS.has(kind)) root.traverse(o => { if (o.isMesh) o.castShadow = false; });
  return root;
}

// Local chimney tops: [x, z, height above the base] per building kind (from models/buildings.js).
function chimneyPoints() {
  const points = [];
  for (const b of MAP.buildings) {
    let local = null;
    if (b.kind === "inn") local = [b.w * 0.35, -b.d * 0.18, 8.8];
    else if (b.kind === "garage") local = [b.w * 0.33, -b.d * 0.24, 6.1];
    else if (b.kind === "cottage") {
      const { style } = cottageVariant(b);
      local = [style.chimney * b.w * 0.28, -0.83, 3.03 + style.porch * 0.12 + 0.57 + 1.38 + 0.1];
    } else if (b.kind === "lodge" || b.kind === "hunterLodge") local = [b.w * 0.25, -b.d * 0.1, 5.6];
    if (!local) continue;
    const at = worldPoint(b, local[0], local[1]);
    points.push({ x: at.x, y: heightAt(b.x, b.z) + local[2], z: at.z, phase: (points.length * 0.37) % 1 });
  }
  return points;
}

/**
 * createLifeView(scene, materials) -> { update(args), events }.
 * update({ frame, player, dt, elapsed, focus, weather }) with frame from game/life.js (or null to hide everything).
 * events: [{ type: "splash" | "whistle", x, z }] produced during the last update, for the audio layer.
 */
export function createLifeView(scene, materials, camera) {
  const root = new THREE.Group();
  root.name = "Living world";
  scene.add(root);
  const events = [];
  const tmp = { m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), s: new THREE.Vector3(), e: new THREE.Euler(), c: new THREE.Color() };

  // --- Villagers ---------------------------------------------------------------------------------------
  const villagers = new Map();
  const shown = new Set();
  const easel = models.makeEasel();
  easel.visible = false;
  root.add(easel);

  const riderOptions = { vehicle: {
    kind: "bike", seat: new THREE.Vector3(),
    grips: [new THREE.Vector3(), new THREE.Vector3()],
    feet: [new THREE.Vector3(), new THREE.Vector3()],
  } };
  const bikeNormal = new THREE.Vector3(), bikeYaw = new THREE.Quaternion(), bikeTilt = new THREE.Quaternion();
  function seatCyclist(rig, bike) {
    const { seat, handlebar, pedals } = bike.userData;
    const scale = rig.root.scale.x;
    const rider = riderOptions.vehicle;
    rig.root.position.copy(seat.position).addScaledVector(UP, -rig.shape.waist * scale);
    rider.legScale = Math.min(1, 1 / scale);
    rider.seat.copy(seat.position).sub(rig.root.position).divideScalar(scale);
    for (let i = 0; i < 2; i++) {
      const side = i * 2 - 1;
      rider.grips[i].set(side * 0.237, 0.294, -0.096).applyQuaternion(handlebar.quaternion).add(handlebar.position);
      rider.feet[i].set(side * 0.158, 0.015, side * 0.117).applyQuaternion(pedals.quaternion).add(pedals.position);
      rider.grips[i].sub(rig.root.position).divideScalar(scale);
      rider.feet[i].sub(rig.root.position).divideScalar(scale);
    }
    animatePerson(rig, 0, "ride", riderOptions);
  }

  function villager(pose) {
    let v = villagers.get(pose.id);
    if (v) return v;
    const rig = makeWorldPerson(pose.outfit);
    let far;
    let model = rig.root;
    if (pose.vehicle === "bike") {
      model = makeBike(materials);
      const { handlebar, pedals, wheelFront, wheelRear } = model.userData;
      bakeMeshes(model, new Set([handlebar, pedals, wheelFront, wheelRear]));
      model.add(rig.root);
      seatCyclist(rig, model);
      far = mergeStatic(model);
      rig.root.position.set(0, 0, 0);
    } else {
      // Distant anglers still have the rod out, even when their joints aren't animated.
      if (pose.activity === "fish" && pose.outfit.startsWith("angler")) animatePerson(rig, 0, "fish");
      far = freezePerson(rig);
    }
    animatePerson(rig, 0);
    batchPerson(rig);
    if (pose.vehicle === "bike") {
      seatCyclist(rig, model);
      batchCyclistLegs(rig);
    }
    // The body's skin casts the shadow; small live props (tools, knees, shoes) skip theirs to save draw calls.
    rig.root.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) o.castShadow = false; });
    if (pose.vehicle === "bike") skipTinyShadows(model, 400); // wheel and frame silhouettes stay; spokes, cranks and bars skip
    model.name = pose.id;
    model.visible = false;
    root.add(model, far);
    v = { rig, model, far, look: 0, weight: 0, phase: villagers.size * 1.7 };
    villagers.set(pose.id, v);
    return v;
  }

  const jobOptions = { weight: 0 };
  function poseVillager(v, pose, player, dt, t) {
    const { rig } = v;
    const time = t + v.phase;
    const moving = pose.moving;
    const dx = player.x - pose.x, dz = player.z - pose.z, dist = Math.hypot(dx, dz);
    const near = animateAt(camera, dist, pose.x, pose.y, pose.z);
    const node = near ? v.model : v.far;
    const wasVisible = node.visible;
    v.model.visible = near;
    v.far.visible = !near;
    if (pose.vehicle === "bike") {
      node.position.set(pose.x, pose.y, pose.z);
      bikeNormal.fromArray(normalAt(pose.x, pose.z));
      bikeYaw.setFromAxisAngle(UP, pose.facing);
      bikeTilt.setFromUnitVectors(UP, bikeNormal).multiply(bikeYaw);
      node.quaternion.slerp(bikeTilt, wasVisible ? Math.min(1, dt * 12) : 1);
      if (near) {
        animateVehicle(v.model, { speed: pose.speed, dt });
        seatCyclist(rig, v.model);
        syncPerson(rig);
      }
      return;
    }
    if (!near) {
      v.far.position.set(pose.x, pose.y + (moving ? Math.abs(Math.sin(time * 7.8)) * 0.07 : 0), pose.z);
      v.far.rotation.set(0, pose.facing, moving ? Math.sin(time * 7.8) * 0.03 : 0);
      return;
    }
    rig.root.position.set(pose.x, pose.y, pose.z);
    rig.root.rotation.y = pose.facing;
    const jobId = !moving && ACTIVITIES.has(pose.activity) ? pose.activity : null;
    v.weight += ((jobId ? 1 : 0) - v.weight) * Math.min(1, dt * 4);
    const working = jobId && v.weight > 0.02;
    jobOptions.weight = v.weight;
    animatePerson(rig, time, working ? jobId : moving ? pose.activity : pose.activity === "talk" ? "talk" : "idle", jobOptions);
    let look = 0;
    if (dist < 6) {
      look = Math.atan2(dx, dz) - pose.facing;
      look = clamp(Math.atan2(Math.sin(look), Math.cos(look)), -1.0, 1.0);
    }
    if (working && LOOKING.has(jobId)) look *= 1 - v.weight * (dist < 4 ? 0.4 : 1);
    v.look += (look - v.look) * Math.min(1, dt * 5);
    rig.head.rotation.y += v.look;
    syncPerson(rig);
  }

  // --- Animals -------------------------------------------------------------------------------------------
  const free = new Map(); // kind -> idle models
  const live = new Map(); // id -> { kind, model }
  const seen = new Set();

  function acquire(pose) {
    let entry = live.get(pose.id);
    if (entry) return entry;
    const list = free.get(pose.kind) ?? [];
    free.set(pose.kind, list);
    entry = list.pop();
    if (!entry) {
      const model = bakeAnimal(MAKERS[pose.kind](), pose.kind);
      let far = null;
      if (STATIC_KINDS.has(pose.kind)) { model.update(0, 0, "idle"); far = mergeStatic(model); root.add(far); }
      root.add(model);
      entry = { kind: pose.kind, model, far };
    }
    live.set(pose.id, entry);
    if (pose.kind === "fishJump") {
      entry.model.reset();
      events.push({ type: "splash", x: pose.x, z: pose.z });
    }
    return entry;
  }

  function release(id, entry) {
    entry.model.visible = false;
    if (entry.far) entry.far.visible = false;
    free.get(entry.kind).push(entry);
    live.delete(id);
  }

  function poseAnimal(pose, player, dt, t) {
    const entry = acquire(pose);
    const { model, far } = entry;
    const moving = pose.behavior === "walk" || pose.behavior === "flee";
    if (far && (pose.x - player.x) ** 2 + (pose.z - player.z) ** 2 > ANIMAL_RANGE * ANIMAL_RANGE) {
      model.visible = false;
      far.visible = true;
      far.position.set(pose.x, pose.y + (moving ? Math.abs(Math.sin(t * 9 + pose.x)) * 0.12 : 0), pose.z);
      far.rotation.y = pose.facing ?? 0;
      return;
    }
    if (far) far.visible = false;
    model.visible = true;
    model.position.set(pose.x, pose.y, pose.z);
    model.rotation.y = pose.facing ?? 0;
    let state = pose.behavior ?? "idle";
    if (state === "flee") state = FLEE_STATE[pose.kind] ?? "fly";
    model.update(dt, t + (pose.x * 0.37), state);
  }

  // --- Wind, leaves and smoke ------------------------------------------------------------------------------
  const LEAVES = 44;
  const leafMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9, flatShading: true, side: THREE.DoubleSide });
  const leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 0.13), leafMat, LEAVES);
  const leafColors = ["#c98a3b", "#a3b04a", "#d7a847", "#8fa646", "#b8683a"];
  const leafSeeds = Array.from({ length: LEAVES }, (_, i) => ({ x: (i * 37.31) % 40, z: (i * 53.17) % 40, y: (i * 11.9) % 4.2, spin: 1.5 + (i % 5) * 0.6, phase: i * 0.83 }));
  leafSeeds.forEach((_, i) => leaves.setColorAt(i, tmp.c.set(leafColors[i % leafColors.length])));
  leaves.frustumCulled = false;
  leaves.count = 0;
  root.add(leaves);

  const chimneys = chimneyPoints();
  const PUFFS = 4;
  const smokeMat = new THREE.MeshStandardMaterial({ color: "#e9e4da", roughness: 1, flatShading: true, transparent: true, opacity: 0.5, depthWrite: false });
  const smoke = new THREE.InstancedMesh(G.ico(0.32, 0), smokeMat, chimneys.length * PUFFS);
  smoke.frustumCulled = false;
  smoke.count = 0;
  smoke.castShadow = false;
  root.add(smoke);

  let windDrift = 0;
  function updateWind(frame, focus, dt, t) {
    const wind = frame ? frame.wind : 0.24;
    WIND.value = 0.55 + wind * 1.7;
    windDrift += dt * (0.5 + wind * 2.6);
    // Leaves loosen from the forest canopy, so they only drift over forest ground and need a little wind.
    const forest = focus && regionAt(focus.x, focus.z).biome === "forest";
    const count = forest && frame ? Math.round(LEAVES * clamp((wind - 0.08) * 2.4, 0.25, 1)) : 0;
    leaves.count = count;
    for (let i = 0; i < count; i++) {
      const s = leafSeeds[i];
      const x = focus.x - 20 + wrap(s.x + windDrift * (1.1 + (i % 3) * 0.35), 40);
      const z = focus.z - 20 + wrap(s.z + windDrift * 0.45 + Math.sin(t * 0.6 + s.phase) * 0.8, 40);
      const fall = wrap(s.y - t * (0.28 + (i % 4) * 0.06), 4.2);
      tmp.p.set(x, heightAt(x, z) + 0.12 + fall + Math.sin(t * 1.4 + s.phase) * 0.12, z);
      tmp.e.set(t * s.spin + s.phase, t * s.spin * 0.6, t * s.spin * 0.4);
      tmp.q.setFromEuler(tmp.e);
      leaves.setMatrixAt(i, tmp.m.compose(tmp.p, tmp.q, tmp.s.setScalar(1)));
    }
    if (count) leaves.instanceMatrix.needsUpdate = true;

    let n = 0;
    if (focus) {
      for (const c of chimneys) {
        if ((c.x - focus.x) ** 2 + (c.z - focus.z) ** 2 > 45 * 45) continue;
        for (let k = 0; k < PUFFS; k++) {
          const u = (t * 0.16 + c.phase + k / PUFFS) % 1;
          const scale = (0.35 + u * 1.15) * Math.min(1, (1 - u) * 3);
          tmp.p.set(c.x + u * (1.2 + wind * 3.2) + Math.sin(u * 6 + k) * 0.18, c.y + u * 3.4, c.z - u * 0.4);
          smoke.setMatrixAt(n++, tmp.m.compose(tmp.p, tmp.q.identity(), tmp.s.setScalar(scale)));
        }
      }
    }
    smoke.count = n;
    if (n) smoke.instanceMatrix.needsUpdate = true;
  }

  function hideAll() {
    for (const v of villagers.values()) v.model.visible = v.far.visible = false;
    easel.visible = false;
    for (const [id, entry] of live) release(id, entry);
  }

  function update({ frame, player, dt, elapsed, focus }) {
    events.length = 0;
    if (!frame || player.area === "home") {
      hideAll();
      updateWind(null, null, dt, elapsed);
      return;
    }
    const near = pose => (pose.x - player.x) ** 2 + (pose.z - player.z) ** 2 < SHOW_RANGE * SHOW_RANGE;

    shown.clear();
    let painting = null;
    for (const pose of frame.villagers) {
      if (!near(pose)) continue;
      const v = villager(pose);
      shown.add(v);
      poseVillager(v, pose, player, dt, elapsed);
      if (pose.activity === "paint" && !pose.moving) painting = pose;
    }
    for (const v of villagers.values()) if (!shown.has(v)) v.model.visible = v.far.visible = false;
    easel.visible = !!painting;
    if (painting) {
      const f = painting.facing;
      easel.position.set(painting.x + Math.sin(f) * 0.95, painting.y, painting.z + Math.cos(f) * 0.95);
      easel.rotation.y = f + Math.PI;
    }

    seen.clear();
    for (const pose of frame.wildlife) {
      if (!near(pose) || !MAKERS[pose.kind]) continue;
      seen.add(pose.id);
      poseAnimal(pose, player, dt, elapsed);
    }
    for (const [id, entry] of live) if (!seen.has(id)) release(id, entry);
    for (const e of frame.events) events.push(e);
    updateWind(frame, focus, dt, elapsed);
  }

  return { update, events, get villagerCount() { return [...villagers.values()].filter(v => v.model.visible || v.far.visible).length; }, get animalCount() { return live.size; } };
}
