// What village restoration projects look like in the world, stage by stage (rules and state: js/game/projects.js). Reads state
// only. Today: the Forest Lake Pier (stakes, half a deck, the finished pier) and the boarded Old Mine door in the
// western mountains (loosened boards, scaffolding, the open door with its lantern). The lighthouse and the island bridge have
// no world change yet.
import * as THREE from "three";
import { G, Kit, GroupSink, bakeMeshes } from "./kit.js";
import { buildBuilding } from "./models/buildings.js";
import { PROJECT_BY_ID } from "../game/content.js";
import { stageOf } from "../game/projects.js";
import { SECRET_YAW, secretSpot } from "../game/letters.js";
import { heightAt, PIER_DECK_Y } from "../game/terrain.js";

const { PI } = Math;
const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.88, ...extra });
const P = {
  wood: mat("#9a5c37"), woodDark: mat("#593b2d"), plank: mat("#b07a4a"), plankPale: mat("#c9a274"), rope: mat("#cdb58a"), hole: mat("#120d0a"),
  stone: mat("#8b8e86"), stoneDark: mat("#626760"), iron: mat("#5b6168", { metalness: 0.3, roughness: 0.6 }),
  lantern: new THREE.MeshStandardMaterial({ color: "#f4e3a0", emissive: "#ffcf66", emissiveIntensity: 0.9, flatShading: true }),
  lanternOff: mat("#9b8a5e"),
};

const disposeGroup = group => group.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });

export function createProjectsView(scene, M, secrets) {
  const root = new THREE.Group();
  root.name = "Projects";
  scene.add(root);
  const shown = new Map(); // project id -> { stage, group }

  function swap(id, stage, build) {
    if (shown.get(id)?.stage === stage) return;
    const old = shown.get(id);
    if (old?.group) { old.group.parent?.remove(old.group); disposeGroup(old.group); }
    let group = null;
    if (stage > 0) {
      group = new THREE.Group();
      group.name = `Project ${id} stage ${stage}`;
      build(new Kit(new GroupSink(group)), group, stage);
      bakeMeshes(group);
      root.add(group);
    }
    shown.set(id, { stage, group });
  }

  // --- Forest Lake Pier: world coordinates, the deck runs along +z from the north shore into the lake ------------------
  function buildPier(k, group, stage) {
    const { deck } = PROJECT_BY_ID.forestPier, last = PROJECT_BY_ID.forestPier.stages.length + 1;
    const z0 = deck.z - deck.d / 2, edge = deck.w / 2 - 0.17;
    const lift = (deck.y ?? PIER_DECK_Y) - PIER_DECK_Y; // the lake sits higher than the sea the pier model is built for
    group.position.y = lift;
    const post = (x, z, h = 2.5, y = -0.25) => k.part(G.cyl(0.14, 0.2, h, 7), (x + z) % 2 ? P.wood : P.woodDark, [x, y, z]);
    if (stage >= last) {
      buildBuilding(k, M, { kind: "pier", id: "lakePierBuilt", ...deck });
      // A lantern post at the far end, where you cast from.
      const ex = deck.x + deck.w / 2 - 0.2, ez = z0 + deck.d - 0.3;
      k.part(G.cyl(0.07, 0.09, 2.1, 6), P.woodDark, [ex, 1.5, ez]);
      k.part(G.box(0.26, 0.3, 0.26), P.lantern, [ex, 2.65, ez]);
      k.part(G.cone(0.22, 0.2, 4), P.woodDark, [ex, 2.9, ez], [0, PI / 4, 0]);
      return;
    }
    const half = stage >= 2 ? deck.d * 0.5 : 0;
    if (half) buildBuilding(k, M, { kind: "pier", id: "lakePierHalf", x: deck.x, z: z0 + half / 2, w: deck.w, d: half, ry: 0 });
    // Stakes: pairs every 3 units, the ones past the finished part stand alone with a rope between them.
    for (let z = z0 + (half ? half + 1.5 : 0.6); z <= z0 + deck.d - 0.2; z += 3) {
      for (const s of [-1, 1]) post(deck.x + s * edge, z, 2.3, -0.5);
      k.part(G.cyl(0.025, 0.025, deck.w - 0.3, 4), P.rope, [deck.x, 0.7, z], [0, 0, PI / 2]);
    }
    // A stack of planks and a coil of rope on the bank, waiting to be used.
    const bx = deck.x + 2.4, bz = z0 - 1.2, by = heightAt(bx, bz) - lift;
    for (let i = 0; i < 4; i++) k.part(G.box(1.4, 0.1, 0.34), i % 2 ? P.plankPale : P.plank, [bx, by + 0.07 + i * 0.11, bz], [0, 0.2 + (i % 2) * 0.08, 0]);
    k.part(G.torus(0.22, 0.07, 6, 10), P.rope, [bx + 1.2, by + 0.1, bz + 0.2], [PI / 2, 0, 0]);
  }

  // --- Old Mine door: local frame of the secret prop (front = +z toward the camera) --------------------------------
  const mineSpot = secretSpot("secret_old_mine");
  const mineRoot = new THREE.Group();
  mineRoot.name = "Project oldMine";
  if (mineSpot) {
    mineRoot.position.set(mineSpot.x, heightAt(mineSpot.x, mineSpot.z), mineSpot.z);
    mineRoot.rotation.y = SECRET_YAW;
    scene.add(mineRoot);
  }
  function buildMine(k, group, stage) {
    const last = PROJECT_BY_ID.oldMine.stages.length + 1;
    const rock = (x, z, s, m = P.stone) => k.part(G.ico(1), m, [x, s * 0.36, z], [0.2, x * 5 + z * 3, 0.1], [s, s * 0.7, s * 0.85]);
    if (stage >= last) {
      // The door stands open: the prop's boards are hidden (see below), the frame and a dark mouth are drawn here.
      for (const x of [-0.8, 0.8]) k.part(G.box(0.24, 1.8, 0.26), P.woodDark, [x, 0.9, 0]);
      k.part(G.box(2.1, 0.26, 0.3), P.woodDark, [0, 1.85, 0]);
      k.part(G.box(1.5, 1.6, 0.1), P.hole, [0, 0.82, -0.12]);
      for (const x of [-0.8, 0.8]) k.part(G.box(0.12, 0.12, 0.5), P.woodDark, [x * 0.97, 1.65, 0.2], [0.7, 0, 0]); // struts
      // Rails and sleepers out of the mouth.
      for (const x of [-0.3, 0.3]) k.part(G.box(0.06, 0.05, 1.9), P.iron, [x, 0.07, 1.0]);
      for (let i = 0; i < 5; i++) k.part(G.box(0.9, 0.05, 0.12), P.wood, [0, 0.03, 0.25 + i * 0.4]);
      // Lantern on a bracket by the left post, scaffolding left standing on the right.
      k.part(G.box(0.05, 0.05, 0.4), P.iron, [-1.0, 1.55, 0.22]);
      k.part(G.cyl(0.015, 0.015, 0.2, 4), P.iron, [-1.0, 1.43, 0.4]);
      k.part(G.box(0.2, 0.26, 0.2), P.lantern, [-1.0, 1.25, 0.4]);
      k.part(G.cone(0.16, 0.12, 4), P.iron, [-1.0, 1.44, 0.4], [0, PI / 4, 0]);
      for (const z of [0.5, 1.0]) k.part(G.cyl(0.05, 0.05, 2.2, 5), P.wood, [1.55, 1.1, z]);
      k.part(G.box(0.1, 0.1, 0.6), P.wood, [1.55, 1.6, 0.75]);
      k.part(G.box(0.55, 0.07, 0.9), P.plankPale, [1.4, 0.5, 0.75]);
      k.part(G.cyl(0.28, 0.3, 0.55, 8), P.wood, [-1.5, 0.28, 0.9]); // barrel
      for (const y of [0.15, 0.42]) k.part(G.torus(0.285, 0.015, 4, 10), P.iron, [-1.5, y, 0.9], [PI / 2, 0, 0]);
      rock(-1.5, 0.1, 0.5); rock(1.65, -0.1, 0.42, P.stoneDark);
      return;
    }
    // Boarded stages: the prop stays, loosened planks and tools are added in front of it.
    k.part(G.box(0.2, 1.3, 0.06), P.plank, [-0.5, 0.75, 0.22], [0, 0, 0.95]);
    k.part(G.box(0.18, 1.1, 0.06), P.plankPale, [0.35, 0.55, 0.25], [0.2, 0, -1.25]);
    for (let i = 0; i < 3; i++) k.part(G.box(1.3, 0.09, 0.3), i % 2 ? P.plank : P.plankPale, [1.65, 0.07 + i * 0.1, 0.55], [0, 0.35 + i * 0.05, 0]);
    k.part(G.cyl(0.02, 0.02, 0.9, 4), P.iron, [-1.35, 0.4, 0.7], [0.15, 0, 0.5]); // crowbar
    if (stage >= 2) {
      // Scaffolding: two frames, a plank platform, a ladder against the lintel and an unlit lantern waiting on the ground.
      for (const x of [-1.2, 1.2]) for (const z of [0.55, 1.35]) k.part(G.cyl(0.05, 0.05, 2.3, 5), P.wood, [x, 1.15, z]);
      for (const x of [-1.2, 1.2]) k.part(G.box(0.08, 0.08, 0.9), P.wood, [x, 1.0, 0.95]);
      k.part(G.box(2.6, 0.07, 0.8), P.plankPale, [0, 1.04, 0.95]);
      for (const z of [0.55, 1.35]) k.part(G.box(2.5, 0.07, 0.07), P.wood, [0, 1.9, z]);
      for (const x of [-0.12, 0.12]) k.part(G.box(0.05, 1.9, 0.05), P.wood, [x + 0.3, 0.95, 1.55], [-0.35, 0, 0]);
      for (let i = 0; i < 4; i++) { const y = 0.3 + i * 0.4; k.part(G.box(0.3, 0.04, 0.04), P.wood, [0.3, y, 1.55 - (y - 0.95) * 0.343]); }
      k.part(G.box(0.2, 0.26, 0.2), P.lanternOff, [-0.55, 1.2, 0.95]);
    }
  }

  /** Redraw what changed. The mine door's prop is hidden once the door is open (boards gone). */
  function set(state) {
    swap("forestPier", stageOf(state, "forestPier"), buildPier);
    const mineStage = stageOf(state, "oldMine");
    if (mineSpot) {
      swap("oldMine", mineStage, (k, group, stage) => { buildMine(k, group, stage); });
      const entry = shown.get("oldMine");
      if (entry.group && entry.group.parent !== mineRoot) mineRoot.add(entry.group);
      secrets.setPropVisible("secret_old_mine", mineStage < PROJECT_BY_ID.oldMine.stages.length + 1);
    }
  }
  return { set };
}
