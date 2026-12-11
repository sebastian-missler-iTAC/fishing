// The boat in the real sea, drawn: the player's boat (the same model builder as the boat for sale at the dock, `models.makeBoat`), the NPC
// fishing boats (smaller colour variants of it), the floating finds, and a pooled wake. Pure view code: it reads the state and the `sea` view
// from js/app/boating.js and never changes the game. No lights are added, removed or changed (a light change recompiles every material).
import * as THREE from "three";
import { BOAT } from "../game/boat.js";
import { waveHeight, bakeMeshes } from "./kit.js";

const UP = new THREE.Vector3(0, 1, 0);
const WAKE_QUADS = 40, WAKE_LIFE = 2.6;
const SHOW_NPC = 85, SHOW_FIND = 48;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

function recolor(boat, M, hull, trim) {
  const mats = new Map([[M.boatHull, M.boatHull.clone()], [M.boatTrim, M.boatTrim.clone()]]);
  mats.get(M.boatHull).color.set(hull);
  mats.get(M.boatTrim).color.set(trim);
  boat.traverse(o => { if (o.isMesh && mats.has(o.material)) o.material = mats.get(o.material); });
}

/** A little bottle, crate or driftwood plank with a pale ring of foam under it. Static meshes, baked into a few draw calls. */
function makeFind(kind, M) {
  const g = new THREE.Group(), mesh = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = false; g.add(m); return m;
  };
  if (kind === "bottle") {
    mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.62, 7), M.leafStill, 0, 0.1, 0, 0, 0, Math.PI / 2 - 0.35);
    mesh(new THREE.CylinderGeometry(0.06, 0.11, 0.22, 6), M.leafStill, 0.28, 0.2, 0, 0, 0, Math.PI / 2 - 0.35);
    mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 6), M.woodLight, 0.4, 0.26, 0, 0, 0, Math.PI / 2 - 0.35);
    mesh(new THREE.BoxGeometry(0.2, 0.012, 0.3), M.white, -0.04, 0.2, 0.0, 0, 0.4, 0);
  } else if (kind === "crate") {
    mesh(new THREE.BoxGeometry(0.9, 0.55, 0.7), M.wood, 0, 0.12, 0, 0, 0.3, 0.12);
    mesh(new THREE.BoxGeometry(0.96, 0.08, 0.12), M.woodDark, 0, 0.4, 0.18, 0, 0.3, 0.12);
    mesh(new THREE.BoxGeometry(0.96, 0.08, 0.12), M.woodDark, 0, 0.4, -0.18, 0, 0.3, 0.12);
    mesh(new THREE.BoxGeometry(0.1, 0.5, 0.74), M.woodDark, 0.3, 0.12, 0, 0, 0.3, 0.12);
  } else {
    mesh(new THREE.BoxGeometry(1.5, 0.12, 0.26), M.driftwood, 0, 0.04, 0, 0, 0.5, 0.05);
    mesh(new THREE.BoxGeometry(0.9, 0.1, 0.2), M.driftwood, 0.2, 0.08, 0.3, 0, -0.4, 0.04);
    mesh(new THREE.BoxGeometry(0.22, 0.18, 0.2), M.rope, -0.3, 0.16, 0.0, 0, 0.2, 0);
  }
  bakeMeshes(g);
  const ring = new THREE.Mesh(new THREE.CircleGeometry(0.95, 14).rotateX(-Math.PI / 2), M.foam);
  ring.position.y = -0.02; ring.renderOrder = 2;
  g.add(ring);
  return g;
}

export function createBoatWorld({ scene, M, models, SEA_Y, npcDefs, findDefs }) {
  const root = new THREE.Group();
  root.name = "Sea life";
  scene.add(root);

  // The player's boat.
  const mine = models.makeBoat(M, BOAT.scale);
  bakeMeshes(mine);
  mine.visible = false;
  root.add(mine);
  const DECK_Y = (mine.userData.deckY ?? 0.54) * BOAT.scale; // where the player stands, in the boat's frame (the model's deck top)
  const standAt = new THREE.Vector3(0, DECK_Y, -0.35 * BOAT.scale);

  // The NPC boats: the same builder, smaller, with their own hull colours.
  const npc = new Map(npcDefs.map(def => {
    const boat = models.makeBoat(M, def.scale);
    recolor(boat, M, def.hull, def.trim);
    bakeMeshes(boat);
    boat.traverse(o => { o.castShadow = false; });
    boat.visible = false;
    root.add(boat);
    return [def.id, { boat, x: 0, z: 0, heading: 0, init: false }];
  }));

  // Floating finds.
  const finds = new Map(findDefs.map(f => { const g = makeFind(f.kind, M); g.visible = false; root.add(g); return [f.id, { g, f }]; }));

  // The wake: one mesh of pooled quads (a V of foam behind the stern, a bow wave), vertex colours carry the fade.
  const wakeGeo = new THREE.BufferGeometry();
  const wakePos = new Float32Array(WAKE_QUADS * 4 * 3), wakeCol = new Float32Array(WAKE_QUADS * 4 * 4);
  const wakeIdx = [];
  for (let i = 0; i < WAKE_QUADS; i++) wakeIdx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  wakeGeo.setAttribute("position", new THREE.BufferAttribute(wakePos, 3));
  wakeGeo.setAttribute("color", new THREE.BufferAttribute(wakeCol, 4));
  wakeGeo.setIndex(wakeIdx);
  const wakeMat = new THREE.MeshBasicMaterial({ color: "#ffffff", vertexColors: true, transparent: true, depthWrite: false, fog: false });
  wakeMat.customProgramCacheKey = () => "boat-wake";
  const wake = new THREE.Mesh(wakeGeo, wakeMat);
  wake.frustumCulled = false; wake.renderOrder = 3;
  root.add(wake);
  const pool = Array.from({ length: WAKE_QUADS }, () => ({ age: WAKE_LIFE, x: 0, z: 0, vx: 0, vz: 0, size: 0, yaw: 0, a: 0 }));
  let cursor = 0, spawnClock = 0;
  const spawn = (x, z, vx, vz, size, yaw, a) => { Object.assign(pool[cursor++ % WAKE_QUADS], { age: 0, x, z, vx, vz, size, yaw, a }); };

  const tmp = new THREE.Vector3(), yawQ = new THREE.Quaternion();
  const place = (boat, x, z, heading, elapsed, k = 0.8, lean = 0) => {
    const d = 1.2, h = waveHeight(x, z, elapsed);
    const pitch = -Math.atan((waveHeight(x, z + d, elapsed) - waveHeight(x, z - d, elapsed)) / (2 * d)) * k;
    const roll = Math.atan((waveHeight(x + d, z, elapsed) - waveHeight(x - d, z, elapsed)) / (2 * d)) * k + lean;
    boat.position.set(x, SEA_Y - 0.12 + h, z);
    boat.rotation.set(pitch, heading, roll, "YXZ");
  };

  /**
   * Per frame. `sea` is boating.view(); `P` the player's rig (placed on the deck while aboard), `facing` the shown facing of the player.
   * Returns { aboard } so the scene knows the rig was placed.
   */
  function update({ sea, elapsed, dt, P, facing, hidden }) {
    root.visible = !!sea && !hidden;
    if (!root.visible) return { aboard: false };
    const b = sea.boat;
    mine.visible = !!b;
    let aboard = false;
    if (b) {
      const speed = sea.ride?.speed ?? 0, side = sea.ride?.side ?? 0, yaw = sea.ride?.yaw ?? 0;
      const lean = b.aboard ? Math.max(-0.14, Math.min(0.14, -(yaw * Math.abs(speed) * 0.018) + side * 0.02)) : 0;
      place(mine, b.x, b.z, b.heading, elapsed, 0.8, lean);
      // A gentle bob that grows a little with speed so a boat under way feels alive.
      mine.position.y += Math.sin(elapsed * 2.3) * 0.025 * (1 + Math.min(1, Math.abs(speed) / 9));
      mine.updateMatrixWorld(true);
      if (b.aboard) {
        aboard = true;
        P.root.position.copy(tmp.copy(standAt).applyMatrix4(mine.matrixWorld));
        P.root.quaternion.copy(mine.quaternion).multiply(yawQ.setFromAxisAngle(UP, wrap(facing - b.heading)));
      }
      // Wake: foam behind the stern while under way, a bow wave in front.
      spawnClock += dt;
      const sp = Math.abs(speed), sin = Math.sin(b.heading), cos = Math.cos(b.heading);
      if (sp > 1.0 && spawnClock > 0.07) {
        spawnClock = 0;
        const sx = b.x - sin * 2.3, sz = b.z - cos * 2.3, a = Math.min(0.55, 0.15 + sp * 0.05);
        spawn(sx, sz, 0, 0, 0.9 + sp * 0.07, b.heading, a);
        for (const s of [-1, 1]) spawn(sx + cos * s * 0.7, sz - sin * s * 0.7, cos * s * (0.35 + sp * 0.05), -sin * s * (0.35 + sp * 0.05), 0.5 + sp * 0.04, b.heading + s * 0.5, a * 0.9);
      }
      for (let i = 0; i < WAKE_QUADS; i++) {
        const q = pool[i], o = i * 4;
        q.age += dt;
        const u = q.age / WAKE_LIFE;
        if (u >= 1) { for (let v = 0; v < 4; v++) wakeCol[(o + v) * 4 + 3] = 0; for (let v = 0; v < 12; v++) wakePos[o * 3 + v] = 0; continue; }
        q.x += q.vx * dt; q.z += q.vz * dt;
        const s = q.size * (1 + u * 1.6), c = Math.cos(q.yaw), n = Math.sin(q.yaw), y = SEA_Y + 0.16 + waveHeight(q.x, q.z, elapsed);
        const corners = [[-s, -s * 1.5], [s, -s * 1.5], [s, s * 1.5], [-s, s * 1.5]];
        for (let v = 0; v < 4; v++) {
          const [lx, lz] = corners[v];
          wakePos[(o + v) * 3] = q.x + lx * c + lz * n; wakePos[(o + v) * 3 + 1] = y; wakePos[(o + v) * 3 + 2] = q.z - lx * n + lz * c;
          wakeCol[(o + v) * 4] = 1; wakeCol[(o + v) * 4 + 1] = 1; wakeCol[(o + v) * 4 + 2] = 1; wakeCol[(o + v) * 4 + 3] = q.a * (1 - u) * (1 - u);
        }
      }
      wakeGeo.attributes.position.needsUpdate = true;
      wakeGeo.attributes.color.needsUpdate = true;
    }

    // Other boats (smoothed: a push around the player must not snap them).
    const shown = new Set();
    for (const n of sea.npc) {
      const e = npc.get(n.id);
      if (!e) continue;
      shown.add(n.id);
      if (!e.init) { Object.assign(e, { x: n.x, z: n.z, heading: n.heading, init: true }); }
      const k = 1 - Math.exp(-dt * 5);
      e.x += (n.x - e.x) * k; e.z += (n.z - e.z) * k; e.heading += wrap(n.heading - e.heading) * k;
      place(e.boat, e.x, e.z, e.heading, elapsed + n.x * 0.1, 0.7);
      e.boat.visible = true;
    }
    for (const [id, e] of npc) if (!shown.has(id)) { e.boat.visible = false; e.init = false; }

    // Finds bob on the swell.
    for (const e of finds.values()) e.g.visible = false;
    for (const f of sea.finds) {
      const e = finds.get(f.id);
      if (!e || Math.hypot(f.x - sea.focus.x, f.z - sea.focus.z) > SHOW_FIND) continue;
      e.g.visible = true;
      e.g.position.set(f.x, SEA_Y - 0.02 + waveHeight(f.x, f.z, elapsed) + Math.sin(elapsed * 1.7 + f.x) * 0.04, f.z);
      e.g.rotation.y = elapsed * 0.2 + f.x;
    }
    return { aboard };
  }

  return { update, group: root };
}
